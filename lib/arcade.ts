// ---------------------------------------------------------------------------
// Client-side arcade progression helpers (imported by client components only —
// everything here touches localStorage / window).
//
// Achievements unlock instantly against a localStorage cache (so guests get
// the fun too), toast via a window CustomEvent that AchievementToaster
// listens for, and persist to /api/achievements when signed in. The POST is
// idempotent; guests never send it (see whenSignedIn below).
// ---------------------------------------------------------------------------

import { ACHIEVEMENTS_BY_KEY } from "@/lib/achievements";
import { whenAuthKnown } from "@/lib/arcadeAuth";
import { creditLocalAchievements, localProgress, walletAct } from "@/lib/walletClient";
import { owns } from "@/lib/wallet";
import type { Unlock } from "@/lib/unlocks";

/** What a guest unlocked here. Whoever signs in next gets these. */
const LS_UNLOCKED = "bl:achievements";
/** What the signed-in account unlocked here, kept apart so it can't pass to the
 *  next person on a shared computer. It only stops a repeat announcement: the
 *  record is on the server. */
const LS_ACCOUNT = "bl:achievements-account";
const SYNCED = "bl:synced";
const LS_PLAYED = "bl:played";
const LS_WINS = "bl:wins";

export const TOAST_EVENT = "bl:toast-achievement";
/** A win was paid: { amount, unlocked }. The toaster shows both. */
export const WIN_EVENT = "bl:win";
export interface WinDetail {
  amount: number;
  unlocked: Unlock[];
}
/** Good news on screen, for the mirror ball. */
export const CELEBRATE_EVENT = "bl:celebrate";

function readSet(key: string): Set<string> {
  try {
    const raw = localStorage.getItem(key);
    return new Set(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set();
  }
}

function writeSet(key: string, set: Set<string>) {
  try {
    localStorage.setItem(key, JSON.stringify([...set]));
  } catch {
    /* storage full/blocked — achievements just won't persist locally */
  }
}

// Guests can't persist results or achievements, so POSTing them only earned a
// 401 — one red console error per deal, win, and unlock. Sends wait until the
// session is known (lib/arcadeAuth.ts) and are dropped for guests.
export { setArcadeAuth } from "@/lib/arcadeAuth";

function whenSignedIn(send: () => void) {
  whenAuthKnown((signedIn) => {
    if (signedIn) send();
  });
}

/** Announced on this page, including any still waiting to hear who's playing. */
const announced = new Set<string>();

export function localUnlocked(): Set<string> {
  return new Set([...readSet(LS_UNLOCKED), ...readSet(LS_ACCOUNT), ...announced]);
}

/** Call when nobody is signed in: clears what belonged to the last account, and
 *  lets the next sign-in carry over what this guest earns. */
export function forgetAccount() {
  announced.clear();
  try {
    localStorage.removeItem(LS_ACCOUNT);
    sessionStorage.removeItem(SYNCED);
  } catch {
    /* storage blocked, so nothing was kept */
  }
}

/**
 * Unlock achievements by key. Dedupes against the local cache, fires the
 * toast event for anything new, and best-effort persists to the server.
 * Safe to call repeatedly with the same keys.
 */
export function unlock(...keys: string[]) {
  const known = keys.filter((k) => ACHIEVEMENTS_BY_KEY.has(k));
  if (known.length === 0) return;
  const have = localUnlocked();
  const fresh = known.filter((k) => !have.has(k));
  if (fresh.length === 0) return;
  fresh.forEach((k) => announced.add(k));

  window.dispatchEvent(new CustomEvent(TOAST_EVENT, { detail: { keys: fresh } }));

  // Zinc for the trophy: guests are paid into the local wallet here; for a
  // signed-in visitor /api/achievements pays it when the row is inserted. Pay
  // before writing the list, since a new wallet starts with zinc for all of it.
  whenAuthKnown((signedIn) => {
    if (!signedIn) creditLocalAchievements(fresh.length);
    const list = signedIn ? LS_ACCOUNT : LS_UNLOCKED;
    writeSet(list, new Set([...readSet(list), ...fresh]));
  });

  whenSignedIn(() => {
    fetch("/api/achievements", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ keys: fresh }),
    }).catch(() => {});
  });
}

/** Push every locally-unlocked achievement to the server (idempotent), and
 *  the wins that go with them, so anything earned as a guest attaches to the
 *  account on the next sign-in.
 *  Runs at most once per sign-in — re-uploading the whole set on every
 *  navigation is pure noise, and unlock() already writes through as it goes. */
export async function syncLocalToServer() {
  try {
    if (sessionStorage.getItem(SYNCED) === "1") return;
    sessionStorage.setItem(SYNCED, "1");
  } catch {
    /* storage blocked — fall through and sync anyway */
  }
  const progress = localProgress();
  if (Object.keys(progress.wins).length > 0 || progress.flags.length > 0) {
    // Finish this first. Whichever request arrives first opens the wallet, and
    // two at once could each pay for the same achievements.
    await walletAct({ type: "carry", ...progress });
  }
  const local = [...readSet(LS_UNLOCKED)];
  for (let i = 0; i < local.length; i += 20) {
    fetch("/api/achievements", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ keys: local.slice(i, i + 20) }),
    }).catch(() => {});
  }
}

/** Every game slug that counts toward Lab Rat. Kept in sync with the arcade
 *  registry by the arcade test suite. */
export const LAB_RAT_SLUGS = [
  "hunger-games", "tetris", "snake", "2048", "life",
  "solitaire", "sudoku", "minesweeper", "evolution", "scoundrel",
  "loss-surface-golf", "bayesian-detective", "genetic-garden",
];

/** Every /lab demo slug that counts toward the Lab Notebook achievement. */
export const LAB_DEMO_SLUGS = [
  "gradient-descent", "lr-schedules", "k-means", "svm", "regression",
  "xor-net", "bayes", "markov-blog", "q-learning",
];

/** Call when a /lab demo mounts: tracks the Lab Notebook achievement. */
export function recordDemoVisit(slug: string) {
  const seen = readSet("bl:demos");
  seen.add(slug);
  writeSet("bl:demos", seen);
  if (LAB_DEMO_SLUGS.every((s) => seen.has(s))) unlock("lab-visitor");
}

/** Call once when a game screen mounts: tracks Lab Rat + Night Shift. */
export function recordPlayed(slug: string) {
  const played = readSet(LS_PLAYED);
  played.add(slug);
  writeSet(LS_PLAYED, played);
  if (LAB_RAT_SLUGS.every((s) => played.has(s))) unlock("meta-lab-rat");

  const hour = new Date().getHours();
  if (hour >= 2 && hour < 5) unlock("meta-night-shift");
}

/**
 * Call once per won game. Pays the win, counts it towards decks, boards, and
 * themes, announces both, and tracks Renaissance Scientist (wins in 4 games).
 * `mode` is the difficulty or variant; harder ones pay more (WIN_PAY in
 * lib/wallet.ts).
 */
export function recordWin(slug: string, mode?: string) {
  // Read straight off <html>: lib/grid.ts imports this file.
  const grid = document.documentElement.dataset.egg === "tron";
  void walletAct({ type: "win", game: slug, mode, grid }).then((res) => {
    if (!res.ok || res.outcome?.type !== "win") return;
    const detail: WinDetail = { amount: res.outcome.amount, unlocked: res.outcome.unlocked };
    window.dispatchEvent(new CustomEvent(WIN_EVENT, { detail }));
    if (owns(res.wallet, "disco-ball")) window.dispatchEvent(new Event(CELEBRATE_EVENT));
    if (Object.keys(res.wallet.wins).length >= 4) unlock("meta-renaissance");
  });
  // Guests only: an account keeps its own count, and this list goes to whoever
  // signs in here next.
  whenAuthKnown((signedIn) => {
    if (signedIn) return;
    const wins = readSet(LS_WINS);
    wins.add(slug);
    writeSet(LS_WINS, wins);
    if (wins.size >= 4) unlock("meta-renaissance");
  });
}

/** Has this browser seen `id` before? For puzzles whose answer never changes,
 *  so solving one again doesn't count as another win. */
export function firstTime(list: string, id: string): boolean {
  const seen = readSet(list);
  if (seen.has(id)) return false;
  writeSet(list, seen.add(id));
  return true;
}

/** Call when a scored game ends. The cabinets show the best one. */
export function recordScore(slug: string, score: number) {
  if (score > 0) void walletAct({ type: "score", game: slug, score });
}

/** Best-effort game-result recording (high scores / stats). Signed-in only. */
export function postResult(r: {
  game: string;
  mode?: string;
  event?: "deal" | "win";
  score?: number;
  timeMs?: number;
  moves?: number;
  meta?: unknown;
}) {
  whenSignedIn(() => {
    fetch("/api/results", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(r),
    }).catch(() => {});
  });
}
