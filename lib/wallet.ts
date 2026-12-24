// ---------------------------------------------------------------------------
// The wallet — zinc (Zn), the arcade's house currency. Pure rules only: no
// React, no DOM, no Prisma. `now` and `rng` are always parameters.
//
// The same `applyAction()` runs in two places:
//   • the server (/api/wallet) for signed-in visitors — the database row is
//     the source of truth and spins use a crypto rng, so a balance can't be
//     edited from devtools;
//   • the browser (lib/walletClient.ts) for guests, persisted to localStorage.
//
// How zinc comes in:
//   wins     — winPay(game, mode): 20 to 80, by how hard the game was. The
//              first win in each game each day pays in full, repeats a quarter.
//   daily    — DAILY_BONUS once per calendar day
//   trophies — ACHIEVEMENT_BONUS per achievement unlocked
//   passive  — RATE_PER_HOUR while you're away, up to CAP_HOURS. A tip, not a
//              wage: playing one game always beats waiting overnight.
// and goes out through the slot machine and the prize counter.
//
// The wallet also remembers what you've won, because that is what opens decks,
// boards, and themes (lib/unlocks.ts), and which of them you're using.
// ---------------------------------------------------------------------------

import { spin, isValidBet, type SpinResult } from "../app/games/casino/slots.ts";
import { DEFAULT_BOARD } from "./boards.ts";
import { DEFAULT_DECK } from "./decks.ts";
import { GRID_CARD_WIN, CARD_GAMES, findUnlock, isUnlocked, newlyUnlocked, howTo, type Unlock } from "./unlocks.ts";
import { PRIZES_BY_ID, capsuleKey, pickCapsule, pickFortune, type Capsule, type Prize } from "./prizes.ts";

export const CURRENCY = { name: "zinc", symbol: "Zn" } as const;

export const STARTING_BALANCE = 100;
export const RATE_PER_HOUR = 4;
export const CAP_HOURS = 12;
export const DAILY_BONUS = 40;
export const ACHIEVEMENT_BONUS = 25;
/** What the same game pays again on the same day, as a share of the full win. */
export const REPEAT_SHARE = 0.25;
export const HOPPER_REPEAT_SHARE = 0.5;
/** Repeats past this many a day still count as wins; they just don't pay. */
export const MAX_PAID_REPEATS = 10;
/** The piggy bank's cut, on every win. */
export const PIGGY_BONUS = 0.1;
/** Back from the capsule machine when it drops one you have. */
export const DUPLICATE_REFUND = 10;
/** One shearing of the golden sheep, once a day. */
export const FLEECE_PAY = 15;
export const MAX_NEON_CHARS = 12;
export const DEFAULT_NEON = "OPEN LATE";
/** Refuse to grow past this — keeps the Int column and the UI sane. */
export const MAX_BALANCE = 1_000_000_000;

const HOUR = 3_600_000;

/** Full pay for a win: one number, or one per mode with a `default`. */
const WIN_PAY: Record<string, number | ({ default: number } & Record<string, number>)> = {
  solitaire: { default: 40, "klondike-1": 40, "klondike-3": 50, "spider-1": 40, "spider-2": 60, "spider-4": 80, freecell: 50 },
  scoundrel: { default: 40, apprentice: 40, scoundrel: 60, damned: 80 },
  sudoku: { default: 20, easy: 20, medium: 35, hard: 60, expert: 80, daily: 50 },
  minesweeper: { default: 20, beginner: 20, intermediate: 45, expert: 80, daily: 50 },
  "loss-surface-golf": { default: 35, grant: 60 },
  "bayesian-detective": { default: 30, cold: 50 },
  "2048": { default: 60, roomy: 30 },
  "genetic-garden": 45,
  tetris: 30,
  evolution: 25,
  snake: 20,
  life: 20,
  "hunger-games": { default: 20, favorite: 20, contender: 35, longshot: 60 },
};

/** What a win is worth before repeats and the piggy bank. Unknown modes pay the least. */
export function winPay(game: string, mode?: string): number {
  const pay = WIN_PAY[game] ?? 20;
  if (typeof pay === "number") return pay;
  return mode !== undefined && Object.hasOwn(pay, mode) ? pay[mode] : pay.default;
}

export type Slot = "deck" | "snake" | "tetris";
const SLOT_DEFAULT: Record<Slot, string> = { deck: DEFAULT_DECK, snake: DEFAULT_BOARD, tetris: DEFAULT_BOARD };
export const isSlot = (v: unknown): v is Slot => typeof v === "string" && Object.hasOwn(SLOT_DEFAULT, v);

export interface WalletStats {
  earned: number;
  wagered: number;
  won: number;
  spent: number;
  spins: number;
  biggestWin: number;
}

export interface Wallet {
  balance: number;
  /** Epoch ms the passive-income clock has been paid up to. */
  accruedAt: number;
  /** Local calendar day (YYYY-MM-DD) the daily bonus was last claimed. */
  dailyOn: string | null;
  /** Day the counts below belong to. */
  winDay: string | null;
  /** Game slug → wins on that day. */
  winsToday: Record<string, number>;
  /** Game slug → lifetime wins. What unlocks are judged on. */
  wins: Record<string, number>;
  /** Game slug → best score, shown on the cabinets. */
  best: Record<string, number>;
  /** One-off things that happened, like winning at cards on the Grid. */
  flags: Record<string, true>;
  /** What's in use. Read it through equippedIn(), which checks it's earned. */
  equipped: Record<Slot, string>;
  /** Prize id (or capsule key) → how many owned. */
  owned: Record<string, number>;
  /** What the neon sign says, once there is one. */
  neon: string;
  /** Local day the golden sheep was last sheared. */
  shornOn: string | null;
  stats: WalletStats;
}

export function newWallet(now: number, achievementsAlreadyUnlocked = 0): Wallet {
  const backpay = Math.max(0, Math.floor(achievementsAlreadyUnlocked)) * ACHIEVEMENT_BONUS;
  return {
    balance: STARTING_BALANCE + backpay,
    accruedAt: now,
    dailyOn: null,
    winDay: null,
    winsToday: {},
    wins: {},
    best: {},
    flags: {},
    equipped: { ...SLOT_DEFAULT },
    owned: {},
    neon: DEFAULT_NEON,
    shornOn: null,
    stats: { earned: STARTING_BALANCE + backpay, wagered: 0, won: 0, spent: 0, spins: 0, biggestWin: 0 },
  };
}

const RETIRED_UPGRADES = ["piggy-bank", "coin-hopper"];

const int = (v: unknown, fallback = 0) =>
  typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.floor(v)) : fallback;

/** A `{ key: positive integer }` map with anything else dropped. */
function counts(raw: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const [k, v] of Object.entries(raw).slice(0, 256)) {
    const n = int(v);
    if (n > 0 && k.length <= 64) out[k] = n;
  }
  return out;
}

/** Trim a neon message to what the sign can spell. Empty means the default. */
export function neonText(raw: unknown): string {
  if (typeof raw !== "string") return DEFAULT_NEON;
  const text = raw.toUpperCase().replace(/[^A-Z0-9 !?&.'-]/g, "").replace(/\s+/g, " ").trim();
  return text.slice(0, MAX_NEON_CHARS).trim() || DEFAULT_NEON;
}

/**
 * Parse anything (a DB JSON column, localStorage) into a well-formed wallet.
 * Wallets from before wins were counted come through whole: their `winGames`
 * list becomes one win each today, and needsBackfill() says they still want
 * their history looked up. The two upgrades that used to raise what waiting pays
 * do something else now, so an old wallet gets their price back and keeps them.
 */
export function normalizeWallet(raw: unknown, now: number): Wallet {
  if (!raw || typeof raw !== "object") return newWallet(now);
  const r = raw as Partial<Wallet> & { stats?: Partial<WalletStats>; winGames?: unknown };
  const owned = counts(r.owned);
  const winsToday = counts(r.winsToday);
  if (!r.winsToday && Array.isArray(r.winGames)) {
    for (const g of r.winGames.slice(0, 64)) if (typeof g === "string" && g.length <= 64) winsToday[g] = 1;
  }
  const flags: Record<string, true> = {};
  for (const [k, v] of Object.entries(r.flags ?? {}).slice(0, 64)) if (v === true && k.length <= 64) flags[k] = true;
  const equipped = { ...SLOT_DEFAULT };
  for (const slot of Object.keys(SLOT_DEFAULT) as Slot[]) {
    const id = (r.equipped as Partial<Record<Slot, unknown>> | undefined)?.[slot];
    if (typeof id === "string" && findUnlock(slot, id)) equipped[slot] = id;
  }
  const s: Partial<WalletStats> = r.stats ?? {};
  const refund = needsBackfill(raw)
    ? RETIRED_UPGRADES.reduce((sum, id) => sum + (owned[id] ? PRIZES_BY_ID.get(id)!.price : 0), 0)
    : 0;
  return {
    balance: Math.min(MAX_BALANCE, int(r.balance, STARTING_BALANCE) + refund),
    accruedAt: typeof r.accruedAt === "number" && Number.isFinite(r.accruedAt) ? r.accruedAt : now,
    dailyOn: typeof r.dailyOn === "string" ? r.dailyOn : null,
    winDay: typeof r.winDay === "string" ? r.winDay : null,
    winsToday,
    wins: counts(r.wins ?? winsToday),
    best: counts(r.best),
    flags,
    equipped,
    owned,
    neon: neonText(r.neon),
    shornOn: typeof r.shornOn === "string" ? r.shornOn : null,
    stats: {
      earned: int(s.earned), wagered: int(s.wagered), won: int(s.won),
      spent: Math.max(0, int(s.spent) - refund), spins: int(s.spins), biggestWin: int(s.biggestWin),
    },
  };
}

export const owns = (w: Wallet, id: string) => (w.owned[id] ?? 0) > 0;

/** What's in use in a slot, or the plain one if the wallet hasn't earned it. */
export function equippedIn(w: Wallet, slot: Slot): string {
  return isUnlocked(slot, w.equipped[slot], w) ? w.equipped[slot] : SLOT_DEFAULT[slot];
}

/** True for a stored wallet from before wins were counted. */
export function needsBackfill(raw: unknown): boolean {
  return !!raw && typeof raw === "object" && !("wins" in raw);
}

/** Take the larger of what the wallet has and what the records say, per game. */
export function mergeWins(w: Wallet, wins: Record<string, number>): Wallet {
  const next = { ...w.wins };
  let changed = false;
  for (const [g, n] of Object.entries(counts(wins))) {
    if (n > (next[g] ?? 0)) {
      next[g] = n;
      changed = true;
    }
  }
  return changed ? { ...w, wins: next } : w;
}

/** The whole-number pay for the next win in `game` today. */
export function payFor(w: Wallet, game: string, mode: string | undefined, today: string): number {
  const already = isNewDay(w.winDay, today) ? 0 : (w.winsToday[game] ?? 0);
  if (already > MAX_PAID_REPEATS) return 0;
  const share = already === 0 ? 1 : owns(w, "coin-hopper") ? HOPPER_REPEAT_SHARE : REPEAT_SHARE;
  return Math.floor(winPay(game, mode) * share * (owns(w, "piggy-bank") ? 1 + PIGGY_BONUS : 1));
}

/** YYYY-MM-DD in the given UTC offset (minutes east, like -getTimezoneOffset()). */
export function dayKey(now: number, offsetMinutes = 0): string {
  return new Date(now + offsetMinutes * 60_000).toISOString().slice(0, 10);
}

/**
 * Is `today` a new day to a wallet that last did something on `last`? Later
 * days only: the time zone comes from the browser, and going back and forth
 * would make every trip a new day. Zones can be two dates apart at most, so a
 * `last` further ahead than that came from a clock that has since been fixed.
 */
export function isNewDay(last: string | null, today: string): boolean {
  return !last || today > last || Date.parse(last) - Date.parse(today) > 48 * HOUR;
}

function credit(w: Wallet, amount: number): Wallet {
  const add = Math.max(0, Math.min(Math.floor(amount), MAX_BALANCE - w.balance));
  return { ...w, balance: w.balance + add, stats: { ...w.stats, earned: w.stats.earned + add } };
}

/**
 * Pay out passive income up to `now`. Whole tokens only; the fractional
 * remainder stays on the clock so nothing leaks between visits. Time away
 * beyond the cap is forfeited.
 */
export function accrue(w: Wallet, now: number): { wallet: Wallet; earned: number } {
  // A clock that went backwards (device time changed) just restarts the meter.
  if (now < w.accruedAt) return { wallet: { ...w, accruedAt: now }, earned: 0 };

  const rate = RATE_PER_HOUR;
  const capMs = CAP_HOURS * HOUR;
  const elapsed = now - w.accruedAt;
  const payable = Math.min(elapsed, capMs);
  const earned = Math.floor((payable * rate) / HOUR);

  let accruedAt: number;
  if (elapsed >= capMs) accruedAt = now; // capped: the rest is forfeited
  else accruedAt = w.accruedAt + Math.ceil((earned * HOUR) / rate);
  if (accruedAt > now) accruedAt = now;

  return { wallet: { ...credit(w, earned), accruedAt }, earned };
}

/** Milliseconds until the next whole token accrues (for a countdown). */
export function msToNextToken(w: Wallet, now: number): number {
  const per = HOUR / RATE_PER_HOUR;
  const into = Math.max(0, now - w.accruedAt) % per;
  return Math.ceil(per - into);
}

export const canClaimDaily = (w: Wallet, today: string) => isNewDay(w.dailyOn, today);
export const canShear = (w: Wallet, today: string) => owns(w, "golden-fleece") && isNewDay(w.shornOn, today);

// --- actions -------------------------------------------------------------------

export type WalletAction =
  | { type: "daily" }
  | { type: "win"; game: string; mode?: string; grid?: boolean }
  | { type: "score"; game: string; score: number }
  | { type: "equip"; slot: Slot; id: string }
  | { type: "neon"; text: string }
  | { type: "shear" }
  /** What a guest had won in this browser, brought along when they sign in. */
  | { type: "carry"; wins: Record<string, number>; flags: string[] }
  | { type: "spin"; bet: number }
  | { type: "buy"; id: string }
  /** Server/local internal only — never accepted from a request body. */
  | { type: "achievements"; count: number };

export type Outcome =
  | { type: "daily"; amount: number }
  | { type: "win"; amount: number; game: string; unlocked: Unlock[] }
  | { type: "score"; best: number }
  | { type: "equip" }
  | { type: "neon" }
  | { type: "shear"; amount: number }
  | { type: "carry"; unlocked: Unlock[] }
  | { type: "spin"; spin: SpinResult }
  | { type: "buy"; prize: Prize; fortune?: string; capsule?: Capsule; duplicate?: boolean; refund?: number }
  | { type: "achievements"; amount: number };

export type ActionResult = { ok: true; wallet: Wallet; outcome: Outcome } | { ok: false; error: string };

/**
 * Apply one action. Callers accrue first (so the balance is current), then
 * apply, then persist. `today` is the visitor's local calendar day.
 */
export function applyAction(w: Wallet, action: WalletAction, today: string, rng: () => number): ActionResult {
  switch (action.type) {
    case "daily": {
      if (!canClaimDaily(w, today)) return { ok: false, error: "Already claimed today — come back tomorrow." };
      const next = credit({ ...w, dailyOn: today }, DAILY_BONUS);
      return { ok: true, wallet: next, outcome: { type: "daily", amount: next.balance - w.balance } };
    }

    case "win": {
      const { game } = action;
      const fresh = isNewDay(w.winDay, today);
      const todays = fresh ? {} : w.winsToday;
      const flags = action.grid && (CARD_GAMES as readonly string[]).includes(game)
        ? { ...w.flags, [GRID_CARD_WIN]: true as const }
        : w.flags;
      const next = credit(
        {
          ...w, flags, winDay: fresh ? today : w.winDay,
          winsToday: { ...todays, [game]: (todays[game] ?? 0) + 1 },
          wins: { ...w.wins, [game]: (w.wins[game] ?? 0) + 1 },
        },
        payFor(w, game, action.mode, today),
      );
      return {
        ok: true, wallet: next,
        outcome: { type: "win", game, amount: next.balance - w.balance, unlocked: newlyUnlocked(w, next) },
      };
    }

    case "score": {
      const score = int(action.score);
      const best = w.best[action.game] ?? 0;
      if (score <= best) return { ok: true, wallet: w, outcome: { type: "score", best } };
      return { ok: true, wallet: { ...w, best: { ...w.best, [action.game]: score } }, outcome: { type: "score", best: score } };
    }

    case "equip": {
      const unlock = findUnlock(action.slot, action.id);
      if (!unlock) return { ok: false, error: "There's nothing by that name on the shelf." };
      if (!isUnlocked(action.slot, action.id, w)) return { ok: false, error: `Not yet. ${howTo(unlock)}` };
      return { ok: true, wallet: { ...w, equipped: { ...w.equipped, [action.slot]: action.id } }, outcome: { type: "equip" } };
    }

    case "neon": {
      if (!owns(w, "neon-sign")) return { ok: false, error: "There's no sign on the wall yet." };
      return { ok: true, wallet: { ...w, neon: neonText(action.text) }, outcome: { type: "neon" } };
    }

    case "shear": {
      if (!canShear(w, today)) return { ok: false, error: "The wool needs a night to grow back." };
      const next = credit({ ...w, shornOn: today }, FLEECE_PAY);
      return { ok: true, wallet: next, outcome: { type: "shear", amount: next.balance - w.balance } };
    }

    case "carry": {
      const merged = mergeWins(w, action.wins);
      const next = action.flags.includes(GRID_CARD_WIN) && !merged.flags[GRID_CARD_WIN]
        ? { ...merged, flags: { ...merged.flags, [GRID_CARD_WIN]: true as const } }
        : merged;
      return { ok: true, wallet: next, outcome: { type: "carry", unlocked: newlyUnlocked(w, next) } };
    }

    case "achievements": {
      const next = credit(w, Math.max(0, Math.floor(action.count)) * ACHIEVEMENT_BONUS);
      return { ok: true, wallet: next, outcome: { type: "achievements", amount: next.balance - w.balance } };
    }

    case "spin": {
      if (!isValidBet(action.bet)) return { ok: false, error: "That's not a bet the machine takes." };
      if (action.bet > w.balance) return { ok: false, error: "Not enough zinc for that bet." };
      const result = spin(action.bet, rng);
      const afterBet = w.balance - action.bet;
      const payout = Math.min(result.payout, MAX_BALANCE - afterBet);
      const stats = {
        ...w.stats,
        wagered: w.stats.wagered + action.bet,
        won: w.stats.won + payout,
        spins: w.stats.spins + 1,
        biggestWin: Math.max(w.stats.biggestWin, payout),
      };
      return {
        ok: true,
        wallet: { ...w, balance: afterBet + payout, stats },
        outcome: { type: "spin", spin: { ...result, payout } },
      };
    }

    case "buy": {
      const prize = PRIZES_BY_ID.get(action.id);
      if (!prize) return { ok: false, error: "The counter doesn't stock that." };
      if (prize.kind !== "consumable" && owns(w, prize.id)) return { ok: false, error: "You already own that." };
      if (prize.price > w.balance) return { ok: false, error: "Not enough zinc." };

      const owned = { ...w.owned, [prize.id]: (w.owned[prize.id] ?? 0) + 1 };
      const outcome: Outcome = { type: "buy", prize };
      if (prize.id === "fortune-cookie") outcome.fortune = pickFortune(rng).text;
      if (prize.id === "capsule") {
        const capsule = pickCapsule(rng);
        const key = capsuleKey(capsule.id);
        outcome.capsule = capsule;
        outcome.duplicate = (owned[key] ?? 0) > 0;
        if (outcome.duplicate) outcome.refund = DUPLICATE_REFUND;
        owned[key] = (owned[key] ?? 0) + 1;
      }
      // A refund is a discount, not income, so it comes off `spent`.
      const cost = prize.price - (outcome.refund ?? 0);
      const stats = { ...w.stats, spent: w.stats.spent + cost };
      return { ok: true, wallet: { ...w, balance: w.balance - cost, owned, stats }, outcome };
    }
  }
}

const isSlug = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.length <= 64;
/** Far past the last unlock, short of anything silly. */
const MAX_CARRIED_WINS = 999;

/** Parse an untrusted request body into a client-allowed action. */
export function parseClientAction(body: unknown): WalletAction | null {
  if (!body || typeof body !== "object") return null;
  const b = body as Record<string, unknown>;
  switch (b.type) {
    case "daily":
      return { type: "daily" };
    case "win": {
      if (!isSlug(b.game)) return null;
      const action: WalletAction = { type: "win", game: b.game };
      if (isSlug(b.mode)) action.mode = b.mode;
      if (b.grid === true) action.grid = true;
      return action;
    }
    case "score":
      return isSlug(b.game) && typeof b.score === "number" && b.score > 0 && b.score <= MAX_BALANCE
        ? { type: "score", game: b.game, score: Math.floor(b.score) }
        : null;
    case "equip":
      return isSlot(b.slot) && isSlug(b.id) ? { type: "equip", slot: b.slot, id: b.id } : null;
    case "neon":
      return typeof b.text === "string" && b.text.length <= 64 ? { type: "neon", text: b.text } : null;
    case "shear":
      return { type: "shear" };
    case "carry": {
      const wins = counts(b.wins);
      for (const g of Object.keys(wins)) wins[g] = Math.min(wins[g], MAX_CARRIED_WINS);
      return { type: "carry", wins, flags: Array.isArray(b.flags) ? b.flags.filter(isSlug).slice(0, 16) : [] };
    }
    case "spin":
      return isValidBet(b.bet) ? { type: "spin", bet: b.bet } : null;
    case "buy":
      return typeof b.id === "string" && b.id.length <= 64 ? { type: "buy", id: b.id } : null;
    default:
      return null;
  }
}
