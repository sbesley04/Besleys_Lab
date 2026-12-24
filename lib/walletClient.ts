// ---------------------------------------------------------------------------
// Browser side of the zinc wallet (client components only).
//
//   signed in → every action is a POST to /api/wallet; the server decides.
//   guest     → the same engine (lib/wallet.ts) runs here against
//               localStorage. Guests get the full fun; it just lives in
//               one browser.
//
// Every change is broadcast as WALLET_EVENT with the fresh wallet, so the
// counter on the wall, the slot machine, and the prize counter all agree
// without refetching.
// ---------------------------------------------------------------------------

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { WIN_TROPHIES } from "@/lib/achievements";
import { whenAuthKnown } from "@/lib/arcadeAuth";
import {
  accrue, applyAction, dayKey, equippedIn, mergeWins, needsBackfill, newWallet, normalizeWallet, owns,
  type Outcome, type Wallet, type WalletAction,
} from "@/lib/wallet";

const LS_WALLET = "bl:wallet";
export const WALLET_EVENT = "bl:wallet-change";
/** What's in use, copied out so the next page can dress itself before the
 *  wallet has answered. lib/useGear.ts reads it. */
export const LS_GEAR = "bl:gear";
export interface Gear {
  deck: string;
  snake: string;
  tetris: string;
  /** Owns the card-room rug, so card tables wear the matching cloth. */
  felt: boolean;
}

export type ActResult =
  | { ok: true; wallet: Wallet; outcome: Outcome | null; accrued: number }
  | { ok: false; error: string; wallet: Wallet | null };

const tz = () => -new Date().getTimezoneOffset();

/** The newest wallet this page has seen, so a component that mounts late
 *  doesn't start blank. */
let latest: { signedIn: boolean; wallet: Wallet } | null = null;

/** What useGear() reads when there's no storage to keep it in. */
let gearHere: string | null = null;
export const gearInMemory = () => gearHere;

function broadcast(wallet: Wallet) {
  if (latest) latest = { ...latest, wallet };
  const gear: Gear = {
    deck: equippedIn(wallet, "deck"),
    snake: equippedIn(wallet, "snake"),
    tetris: equippedIn(wallet, "tetris"),
    felt: owns(wallet, "rug"),
  };
  gearHere = JSON.stringify(gear);
  try {
    localStorage.setItem(LS_GEAR, gearHere);
  } catch {
    /* storage blocked: it lasts as long as the page */
  }
  window.dispatchEvent(new CustomEvent(WALLET_EVENT, { detail: { wallet } }));
}

/** Show a wallet on every counter on the page without changing anything.
 *  The slot machine uses it to hold back a win until the reels land. */
export const announceWallet = broadcast;

// --- guest wallet (localStorage) ------------------------------------------------

function localList(key: string): string[] {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(list) ? list.filter((v): v is string => typeof v === "string") : [];
  } catch {
    return [];
  }
}

/** One win for every game this browser remembers winning before wallets
 *  counted them. */
function pastLocalWins(): Record<string, number> {
  const games = [...localList("bl:wins"), ...localList("bl:achievements").map((key) => WIN_TROPHIES[key])];
  return Object.fromEntries(games.filter(Boolean).map((g) => [g, 1]));
}

function loadLocal(now: number): Wallet {
  try {
    const raw = localStorage.getItem(LS_WALLET);
    if (raw) {
      const data: unknown = JSON.parse(raw);
      const wallet = normalizeWallet(data, now);
      return needsBackfill(data) ? mergeWins(wallet, pastLocalWins()) : wallet;
    }
  } catch {
    /* blocked or corrupt — start fresh */
  }
  return mergeWins(newWallet(now, localList("bl:achievements").length), pastLocalWins());
}

/** What a guest won in this browser, to bring along when they sign in. */
export function localProgress(): { wins: Record<string, number>; flags: string[] } {
  const { wins, flags } = loadLocal(Date.now());
  return { wins, flags: Object.keys(flags) };
}

function saveLocal(w: Wallet) {
  try {
    localStorage.setItem(LS_WALLET, JSON.stringify(w));
  } catch {
    /* storage blocked — the wallet lasts as long as the page */
  }
}

function actLocal(action: WalletAction | null): ActResult {
  const now = Date.now();
  const { wallet, earned } = accrue(loadLocal(now), now);
  if (!action) {
    saveLocal(wallet);
    return { ok: true, wallet, outcome: null, accrued: earned };
  }
  const res = applyAction(wallet, action, dayKey(now, tz()), Math.random);
  const next = res.ok ? res.wallet : wallet;
  saveLocal(next);
  return res.ok
    ? { ok: true, wallet: next, outcome: res.outcome, accrued: earned }
    : { ok: false, error: res.error, wallet: next };
}

/** Guests only: pay achievement zinc into the local wallet. */
export function creditLocalAchievements(count: number) {
  if (count <= 0) return;
  const res = actLocal({ type: "achievements", count });
  if (res.wallet) broadcast(res.wallet);
}

// --- signed-in wallet (server) ---------------------------------------------------

async function actServer(action: WalletAction | null): Promise<ActResult> {
  try {
    const res = await fetch("/api/wallet", action
      ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...action, tz: tz() }) }
      : { cache: "no-store" });
    const data = await res.json();
    if (!res.ok) return { ok: false, error: data?.error ?? "The wallet didn't answer.", wallet: null };
    return data.ok
      ? { ok: true, wallet: data.wallet, outcome: data.outcome ?? null, accrued: data.accrued ?? 0 }
      : { ok: false, error: data.error, wallet: data.wallet ?? null };
  } catch {
    return { ok: false, error: "Couldn't reach the counter — check your connection.", wallet: null };
  }
}

// --- public API --------------------------------------------------------------------

/**
 * Apply an action (or `null` to just collect passive income and read).
 * `quiet` skips the broadcast — the caller will announceWallet() when ready.
 */
export function walletAct(action: WalletAction | null, { quiet = false } = {}): Promise<ActResult> {
  return new Promise((resolve) => {
    whenAuthKnown((signedIn) => resolve(actAs(signedIn, action, quiet)));
  });
}

async function actAs(signedIn: boolean, action: WalletAction | null, quiet = false): Promise<ActResult> {
  const res = signedIn ? await actServer(action) : actLocal(action);
  if (res.wallet) {
    latest = { signedIn, wallet: res.wallet };
    if (!quiet) broadcast(res.wallet);
  }
  return res;
}

/** Several components on a page want the wallet at once; they share one read. */
let reading: { signedIn: boolean; result: Promise<ActResult> } | null = null;
function readWallet(signedIn: boolean): Promise<ActResult> {
  if (reading?.signedIn !== signedIn) {
    const mine = { signedIn, result: actAs(signedIn, null) };
    reading = mine;
    void mine.result.finally(() => {
      if (reading === mine) reading = null;
    });
  }
  return reading!.result;
}

/**
 * The live wallet. `accrued` is how much passive income the first read on
 * this page collected — the "while you were away" number.
 */
export function useWallet() {
  const { status } = useSession();
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [accrued, setAccrued] = useState(0);

  useEffect(() => {
    function onChange(e: Event) {
      const next = (e as CustomEvent<{ wallet: Wallet }>).detail?.wallet;
      if (next) setWallet(next);
    }
    window.addEventListener(WALLET_EVENT, onChange);
    return () => window.removeEventListener(WALLET_EVENT, onChange);
  }, []);

  // (Re)load whenever the session settles or changes hands.
  useEffect(() => {
    if (status === "loading") return;
    let live = true;
    // Straight from useSession rather than whenAuthKnown: on a sign-in this
    // effect can run before the toaster has told lib/arcadeAuth.
    const signedIn = status === "authenticated";
    if (latest?.signedIn === signedIn) setWallet(latest.wallet);
    void readWallet(signedIn).then((res) => {
      if (live && res.ok) setAccrued(res.accrued);
    });
    // Guests: another tab spending zinc should show up here too.
    // Read-only on purpose: writing back would ping-pong between tabs.
    function onStorage(e: StorageEvent) {
      if (e.key !== LS_WALLET || !e.newValue || signedIn) return;
      try {
        setWallet(normalizeWallet(JSON.parse(e.newValue), Date.now()));
      } catch {
        /* ignore a half-written value */
      }
    }
    window.addEventListener("storage", onStorage);
    return () => {
      live = false;
      window.removeEventListener("storage", onStorage);
    };
  }, [status]);

  return { wallet, accrued, signedIn: status === "authenticated" };
}
