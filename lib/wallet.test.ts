// Pure-logic tests for the zinc economy: the slot machine's odds, the wallet's
// accrual clock and actions, and the prize counter. Run with:
//   npm run test:wallet   (node --experimental-strip-types)
import {
  REELS, SYMBOLS, THREE_KIND, BETS, MAX_BET,
  evaluateLine, resolveStops, spin, exactReturn, symbolAt, payRow, rowOdds, CHERRY_PAYS, type SlotSymbol, type PayRow,
} from "../app/games/casino/slots.ts";
import {
  newWallet, normalizeWallet, accrue, applyAction, parseClientAction, dayKey, msToNextToken,
  winPay, payFor, equippedIn, needsBackfill, mergeWins, neonText, canShear, canClaimDaily,
  STARTING_BALANCE, RATE_PER_HOUR, CAP_HOURS, DAILY_BONUS, ACHIEVEMENT_BONUS, REPEAT_SHARE, HOPPER_REPEAT_SHARE,
  MAX_PAID_REPEATS, DUPLICATE_REFUND, FLEECE_PAY, DEFAULT_NEON, MAX_NEON_CHARS, type Wallet, type WalletAction,
} from "./wallet.ts";
import { PRIZES, PRIZES_BY_ID, CAPSULES, FORTUNES, pickCapsule, capsuleKey } from "./prizes.ts";

let fail = 0;
const ok = (c: boolean, n: string) => { if (!c) { fail++; console.log("FAIL:", n); } };

function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

const HOUR = 3_600_000;
const T0 = Date.UTC(2026, 8, 23, 12);
const TODAY = "2026-09-23";

// ---------- SLOTS: paytable ----------
const line = (...s: SlotSymbol[]) => evaluateLine(s);
ok(line("zinc", "zinc", "zinc").kind === "jackpot", "three zinc is the jackpot");
ok(line("zinc", "zinc", "zinc").multiplier === THREE_KIND.zinc, "jackpot pays the zinc line");
ok(line("seven", "seven", "seven").multiplier === THREE_KIND.seven, "three sevens");
ok(line("seven", "zinc", "seven").multiplier === THREE_KIND.seven, "zinc is wild in the middle");
ok(line("zinc", "zinc", "bell").multiplier === THREE_KIND.bell, "two wilds complete a bell line");
ok(line("zinc", "lemon", "bar").multiplier === 0, "wild can't bridge two different symbols");
ok(line("cherry", "lemon", "bar").multiplier === 1, "one leading cherry returns the stake");
ok(line("cherry", "cherry", "bar").multiplier === 4, "two leading cherries pay 4x");
ok(line("lemon", "cherry", "cherry").multiplier === 0, "cherries only count from the left");
ok(line("cherry", "zinc", "cherry").multiplier === THREE_KIND.cherry, "wild cherry line beats the cherry count");
ok(line("lemon", "bell", "bar").kind === "none", "a mixed line loses");

// Every stop of every reel is a real symbol, and every symbol appears.
ok(REELS.length === 3, "three reels");
ok(REELS.every((r) => r.every((s) => SYMBOLS.includes(s))), "reels only hold known symbols");
ok(SYMBOLS.every((s) => REELS.every((r) => r.includes(s))), "every symbol is on every reel");
ok(symbolAt(0, -1) === REELS[0][REELS[0].length - 1], "reel window wraps above the first stop");
ok(symbolAt(1, REELS[1].length) === REELS[1][0], "reel window wraps below the last stop");

// ---------- SLOTS: the house edge ----------
const { rtp, hitRate, jackpotOdds } = exactReturn();
ok(rtp > 0.9 && rtp < 0.98, `return-to-player in (90%, 98%) — got ${(rtp * 100).toFixed(2)}%`);
ok(hitRate > 0.18 && hitRate < 0.4, `hit rate feels alive — got ${(hitRate * 100).toFixed(1)}%`);
ok(jackpotOdds > 0 && jackpotOdds < 1 / 2000, "jackpot is possible but rare");

// The odds printed on the paytable have to add up to the return printed under it.
{
  const odds = rowOdds();
  const pays = (row: PayRow) => (row === "cherry-1" ? CHERRY_PAYS[1] : row === "cherry-2" ? CHERRY_PAYS[2] : THREE_KIND[row]);
  const rows = Object.keys(odds) as PayRow[];
  ok(Math.abs(rows.reduce((n, r) => n + odds[r], 0) - hitRate) < 1e-9, "paytable odds add up to the hit rate");
  ok(Math.abs(rows.reduce((n, r) => n + odds[r] * pays(r), 0) - rtp) < 1e-9, "paytable odds times pays give the return");
  ok(payRow(["zinc", "bell", "zinc"]) === "bell" && payRow(["cherry", "cherry", "bar"]) === "cherry-2" && payRow(["bar", "cherry", "cherry"]) === null, "each line pays on the right row");
}

// A long seeded simulation should land near the exact figure.
{
  const rng = seeded(7);
  let paid = 0;
  const N = 200_000;
  for (let i = 0; i < N; i++) paid += spin(1, rng).payout;
  ok(Math.abs(paid / N - rtp) < 0.05, `simulated RTP tracks the exact RTP (${(paid / N).toFixed(3)} vs ${rtp.toFixed(3)})`);
}

// resolveStops is what the reels animate to — the payline is the middle row.
{
  const r = resolveStops([3, 4, 5], 10);
  ok(r.window.every((col, i) => col[1] === r.line[i]), "payline is the middle row of the window");
  ok(r.payout === 10 * r.result.multiplier, "payout scales with the bet");
  ok(spin(5, () => 0.999999).stops.every((s, i) => s === REELS[i].length - 1), "rng near 1 stays on the strip");
}
ok(BETS.every((b) => b <= MAX_BET), "every bet chip is legal");

// ---------- WALLET: accrual ----------
let w = newWallet(T0);
ok(w.balance === STARTING_BALANCE, "new wallets start with the float");
ok(newWallet(T0, 4).balance === STARTING_BALANCE + 4 * ACHIEVEMENT_BONUS, "existing trophies are back-paid");

{
  const a = accrue(w, T0 + HOUR);
  ok(a.earned === RATE_PER_HOUR, "one hour pays the hourly rate");
  ok(a.wallet.accruedAt === T0 + HOUR, "clock advances exactly when the hour is paid");
  const half = accrue(w, T0 + HOUR / RATE_PER_HOUR / 2);
  ok(half.earned === 0 && half.wallet.accruedAt === T0, "half a token pays nothing and keeps the clock");
  // Many small visits must add up to the same as one long one.
  let chunked = w;
  let total = 0;
  for (let t = 1; t <= 60; t++) {
    const step = accrue(chunked, T0 + t * 77_000);
    chunked = step.wallet;
    total += step.earned;
  }
  ok(total === accrue(w, T0 + 60 * 77_000).earned, "frequent visits don't lose fractional tokens");
  const capped = accrue(w, T0 + 100 * HOUR);
  ok(capped.earned === RATE_PER_HOUR * CAP_HOURS, "time away is capped");
  ok(capped.wallet.accruedAt === T0 + 100 * HOUR, "capped time is forfeited, not banked");
  const back = accrue(w, T0 - HOUR);
  ok(back.earned === 0 && back.wallet.accruedAt === T0 - HOUR, "a clock that goes backwards just restarts");
  ok(msToNextToken(w, T0) === HOUR / RATE_PER_HOUR, "countdown to the next token");
}

// ---------- WALLET: actions ----------
const rng = seeded(42);
{
  const d1 = applyAction(w, { type: "daily" }, TODAY, rng);
  ok(d1.ok && d1.wallet.balance === STARTING_BALANCE + DAILY_BONUS, "daily bonus pays");
  const d2 = d1.ok ? applyAction(d1.wallet, { type: "daily" }, TODAY, rng) : d1;
  ok(!d2.ok, "daily bonus can't be claimed twice in a day");
  const d3 = d1.ok ? applyAction(d1.wallet, { type: "daily" }, "2026-09-24", rng) : d1;
  ok(d3.ok, "daily bonus comes back tomorrow");
}
/** Apply a run of actions, failing loudly if one is refused. */
function play(start: Wallet, ...actions: WalletAction[]): Wallet {
  return actions.reduce((cur, action) => {
    const res = applyAction(cur, action, TODAY, rng);
    ok(res.ok, `${action.type} is accepted`);
    return res.ok ? res.wallet : cur;
  }, start);
}
const winOf = (from: Wallet, game: string, mode?: string, day = TODAY) => {
  const res = applyAction(from, { type: "win", game, mode }, day, rng);
  if (!res.ok || res.outcome.type !== "win") throw new Error("a win was refused");
  return { wallet: res.wallet, amount: res.outcome.amount, unlocked: res.outcome.unlocked.map((u) => `${u.kind}:${u.id}`) };
};

// ---------- WALLET: what a win pays ----------
ok(winPay("minesweeper", "expert") > winPay("minesweeper", "intermediate"), "harder pays more");
ok(winPay("minesweeper", "intermediate") > winPay("minesweeper", "beginner"), "and medium beats easy");
ok(winPay("solitaire", "spider-4") > winPay("solitaire", "klondike-1"), "four-suit Spider beats draw-one Klondike");
ok(winPay("sudoku", "toString") === winPay("sudoku") && winPay("sudoku", "impossible") === winPay("sudoku"), "a made-up mode pays the least");
ok(winPay("tetris") > RATE_PER_HOUR * 4, "one win beats hours of waiting");
{
  const first = winOf(w, "tetris");
  ok(first.amount === winPay("tetris") && first.wallet.balance === STARTING_BALANCE + first.amount, "the first win of the day pays in full");
  const second = winOf(first.wallet, "tetris");
  ok(second.amount === Math.floor(winPay("tetris") * REPEAT_SHARE), "a repeat pays a quarter");
  ok(winOf(second.wallet, "snake").amount === winPay("snake"), "a different game pays in full");
  ok(winOf(second.wallet, "tetris", undefined, "2026-09-24").amount === winPay("tetris"), "full pay comes back tomorrow");
  ok(second.wallet.wins.tetris === 2, "lifetime wins keep counting");

  let grind = first.wallet;
  for (let i = 0; i < MAX_PAID_REPEATS; i++) grind = winOf(grind, "tetris").wallet;
  const dry = winOf(grind, "tetris");
  ok(dry.amount === 0, "grinding one game stops paying");
  ok(dry.wallet.wins.tetris === grind.wins.tetris + 1, "but the win still counts");

  const hopper = { ...first.wallet, owned: { "coin-hopper": 1 } };
  ok(payFor(hopper, "tetris", undefined, TODAY) === Math.floor(winPay("tetris") * HOPPER_REPEAT_SHARE), "coin hopper pays repeats at half");
  ok(payFor({ ...w, owned: { "piggy-bank": 1 } }, "2048", undefined, TODAY) === 66, "piggy bank adds a tenth");
  ok(payFor({ ...w, owned: { "coin-hopper": 1 } }, "tetris", undefined, TODAY) === winPay("tetris"), "coin hopper leaves first wins alone");
}

// ---------- WALLET: what a win opens ----------
{
  const one = winOf(w, "scoundrel");
  ok(one.unlocked.includes("deck:dickens"), "the first card win opens a deck, and the outcome says so");
  const two = winOf(one.wallet, "solitaire");
  ok(two.unlocked.length === 0, "nothing opens at two card wins");
  ok(winOf(two.wallet, "solitaire").unlocked.includes("deck:menagerie"), "both card games count towards the next deck");

  ok(equippedIn(w, "deck") === "house", "everyone starts with the house deck");
  const early = applyAction(w, { type: "equip", slot: "deck", id: "dickens" }, TODAY, rng);
  ok(!early.ok && early.error.includes("Win 1 card game"), "a locked deck can't be used, and it says how to get it");
  ok(!applyAction(w, { type: "equip", slot: "deck", id: "tarot" }, TODAY, rng).ok, "nor one that doesn't exist");
  ok(!applyAction(w, { type: "equip", slot: "deck", id: "graph" }, TODAY, rng).ok, "nor a board in the deck slot");
  const worn = play(one.wallet, { type: "equip", slot: "deck", id: "dickens" });
  ok(equippedIn(worn, "deck") === "dickens", "an earned deck can be used");
  ok(equippedIn({ ...worn, wins: {} }, "deck") === "house", "a deck you no longer qualify for falls back, not crashes");
  ok(normalizeWallet({ ...worn, equipped: { deck: "gone", snake: 7 } }, T0).equipped.deck === "house", "a deck that was removed falls back too");

  const grid = applyAction(w, { type: "win", game: "solitaire", grid: true }, TODAY, rng);
  ok(grid.ok && grid.outcome.type === "win" && grid.outcome.unlocked.some((u) => u.id === "light-cycle"), "winning at cards on the Grid opens the Light-Cycle deck");
  const notCards = applyAction(w, { type: "win", game: "snake", grid: true }, TODAY, rng);
  ok(notCards.ok && Object.keys(notCards.wallet.flags).length === 0, "winning anything else there doesn't");
}
{
  const s1 = play(w, { type: "score", game: "snake", score: 12 });
  ok(s1.best.snake === 12 && play(s1, { type: "score", game: "snake", score: 5 }).best.snake === 12, "best scores only go up");
  ok(s1.balance === w.balance, "a score isn't a payday");
}

// ---------- WALLET: prizes that do things ----------
{
  ok(!applyAction(w, { type: "neon", text: "HELLO" }, TODAY, rng).ok, "no sign, no message");
  const signed = { ...w, owned: { "neon-sign": 1 } };
  ok(play(signed, { type: "neon", text: "  good   boy! " }).neon === "GOOD BOY!", "the sign spells what you type");
  ok(neonText("<script>alert(1)</script>").length <= MAX_NEON_CHARS && !/[<>]/.test(neonText("<b>hi</b>")), "and only what it can spell");
  ok(neonText("   ") === DEFAULT_NEON && neonText(null) === DEFAULT_NEON, "an empty sign goes back to its own words");

  ok(!canShear(w, TODAY) && !applyAction(w, { type: "shear" }, TODAY, rng).ok, "ordinary wool isn't worth anything");
  const gold = { ...w, owned: { "golden-fleece": 1 } };
  const shorn = play(gold, { type: "shear" });
  ok(shorn.balance === gold.balance + FLEECE_PAY, "golden wool is");
  ok(!applyAction(shorn, { type: "shear" }, TODAY, rng).ok && canShear(shorn, "2026-09-24"), "once a day");
}

// ---------- WALLET: old wallets and carried progress ----------
{
  // Exactly what the previous version stored.
  const old = {
    balance: 731, accruedAt: T0, dailyOn: "2026-09-22", winDay: TODAY, winGames: ["tetris", "sudoku"],
    owned: { "lava-lamp": 1, "coin-hopper": 1, "capsule:d20": 2 },
    stats: { earned: 900, wagered: 50, won: 20, spent: 139, spins: 5, biggestWin: 20 },
  };
  const n = normalizeWallet(old, T0 + 1);
  ok(n.balance === 731 + 400 && n.dailyOn === "2026-09-22" && n.accruedAt === T0, "an old wallet keeps its money and its clock, and gets the coin hopper's price back");
  ok(normalizeWallet(n, T0 + 1).balance === n.balance && n.owned["coin-hopper"] === 1, "once, and keeps the hopper");
  ok(n.owned["lava-lamp"] === 1 && n.owned["capsule:d20"] === 2 && n.stats.spins === 5, "and everything it owned");
  ok(payFor(n, "tetris", undefined, TODAY) < winPay("tetris"), "games already won today still count as repeats");
  ok(n.wins.tetris === 1 && n.wins.sudoku === 1, "and as wins");
  ok(needsBackfill(old) && !needsBackfill(n) && !needsBackfill(null), "only a wallet from before wins were counted asks for a backfill");
  ok(equippedIn(n, "deck") === "house" && n.neon === DEFAULT_NEON, "new fields start at their defaults");
  ok(JSON.stringify(normalizeWallet(JSON.parse(JSON.stringify(n)), T0 + 2)) === JSON.stringify(n), "a wallet survives being saved and read back");

  const merged = mergeWins({ ...n, wins: { tetris: 5 } }, { tetris: 2, solitaire: 3 });
  ok(merged.wins.tetris === 5 && merged.wins.solitaire === 3, "merging keeps the larger count");

  const carried = applyAction(w, { type: "carry", wins: { solitaire: 3 }, flags: ["grid-card-win", "made-up"] }, TODAY, rng);
  ok(carried.ok && carried.wallet.wins.solitaire === 3 && carried.wallet.balance === w.balance, "a guest's wins come along, without paying again");
  ok(carried.ok && carried.outcome.type === "carry" && carried.outcome.unlocked.length === 3, "with what they had opened");
  ok(carried.ok && !("made-up" in carried.wallet.flags), "unknown flags don't");
}
{
  const r = applyAction(w, { type: "achievements", count: 3 }, TODAY, rng);
  ok(r.ok && r.wallet.balance === STARTING_BALANCE + 3 * ACHIEVEMENT_BONUS, "achievements pay per unlock");
}

// Days: the browser says what time zone it's in, so it can't be trusted to go back.
{
  let cur: Wallet = { ...w, balance: 0 };
  let paid = 0;
  for (let i = 0; i < 60; i++) {
    const day = i % 2 ? "2026-09-22" : "2026-09-24";
    for (const action of [{ type: "daily" }, { type: "win", game: "tetris" }] as const) {
      const res = applyAction(cur, action, day, rng);
      if (res.ok) { paid += res.wallet.balance - cur.balance; cur = res.wallet; }
    }
  }
  ok(paid < DAILY_BONUS + winPay("tetris") * 5, "switching time zones doesn't make new days");
  ok(cur.winDay === "2026-09-24" && canClaimDaily(cur, "2026-09-25"), "and tomorrow still comes");
  ok(canClaimDaily({ ...w, dailyOn: "2031-01-01" }, "2026-09-23"), "a clock that was years ahead doesn't lock anyone out");
}

// Spins: balance is conserved exactly (balance' = balance - bet + payout).
{
  let cur: Wallet = { ...w, balance: 10_000 };
  let conserved = true;
  const r2 = seeded(99);
  for (let i = 0; i < 500; i++) {
    const res = applyAction(cur, { type: "spin", bet: 10 }, TODAY, r2);
    if (!res.ok || res.outcome.type !== "spin") { conserved = false; break; }
    if (res.wallet.balance !== cur.balance - 10 + res.outcome.spin.payout) conserved = false;
    cur = res.wallet;
  }
  ok(conserved, "every spin conserves zinc");
  ok(cur.stats.spins === 500 && cur.stats.wagered === 5000, "spin stats accumulate");
  ok(!applyAction({ ...w, balance: 4 }, { type: "spin", bet: 5 }, TODAY, rng).ok, "can't bet more than you have");
  ok(!applyAction(w, { type: "spin", bet: 0 }, TODAY, rng).ok, "zero bets are refused");
  ok(!applyAction({ ...w, balance: 10_000 }, { type: "spin", bet: MAX_BET + 1 }, TODAY, rng).ok, "over-max bets are refused");
  ok(!applyAction(w, { type: "spin", bet: 2.5 }, TODAY, rng).ok, "fractional bets are refused");
}

// Prize counter.
{
  const rich: Wallet = { ...w, balance: 100_000 };
  const lamp = applyAction(rich, { type: "buy", id: "lava-lamp" }, TODAY, rng);
  ok(lamp.ok && lamp.wallet.owned["lava-lamp"] === 1, "buying decor adds it to the wallet");
  ok(lamp.ok && lamp.wallet.balance === 100_000 - PRIZES_BY_ID.get("lava-lamp")!.price, "decor costs its price");
  ok(lamp.ok && !applyAction(lamp.wallet, { type: "buy", id: "lava-lamp" }, TODAY, rng).ok, "decor can only be bought once");
  ok(!applyAction(w, { type: "buy", id: "golden-fleece" }, TODAY, rng).ok, "can't buy what you can't afford");
  ok(!applyAction(rich, { type: "buy", id: "yacht" }, TODAY, rng).ok, "unknown prizes are refused");

  const cookie = applyAction(rich, { type: "buy", id: "fortune-cookie" }, TODAY, rng);
  ok(cookie.ok && cookie.outcome.type === "buy" && FORTUNES.some((f) => f.text === (cookie.outcome as { fortune?: string }).fortune), "fortune cookies contain a fortune");
  const again = cookie.ok ? applyAction(cookie.wallet, { type: "buy", id: "fortune-cookie" }, TODAY, rng) : cookie;
  ok(again.ok && again.wallet.owned["fortune-cookie"] === 2, "consumables can be bought repeatedly");

  let cw = rich;
  const seen = new Set<string>();
  let refundsRight = true;
  for (let i = 0; i < 400; i++) {
    const res = applyAction(cw, { type: "buy", id: "capsule" }, TODAY, rng);
    if (res.ok && res.outcome.type === "buy" && res.outcome.capsule) {
      const had = seen.has(res.outcome.capsule.id);
      const price = PRIZES_BY_ID.get("capsule")!.price;
      refundsRight &&= cw.balance - res.wallet.balance === (had ? price - DUPLICATE_REFUND : price);
      seen.add(res.outcome.capsule.id);
    }
    if (res.ok) cw = res.wallet;
  }
  ok(seen.size === CAPSULES.length, "every capsule toy can drop");
  ok(refundsRight, "a duplicate gives some of the price back, and only a duplicate");
  ok(CAPSULES.every((c) => (cw.owned[capsuleKey(c.id)] ?? 0) > 0), "capsules are stored under capsule keys");

  // Rarity actually matters.
  const r3 = seeded(5);
  const counts: Record<string, number> = {};
  for (let i = 0; i < 20_000; i++) {
    const c = pickCapsule(r3);
    counts[c.rarity] = (counts[c.rarity] ?? 0) + 1;
  }
  ok((counts.common ?? 0) > (counts.uncommon ?? 0) && (counts.uncommon ?? 0) > (counts.rare ?? 0), "commons beat uncommons beat rares");
}
ok(new Set(PRIZES.map((p) => p.id)).size === PRIZES.length, "prize ids are unique");
ok(PRIZES.every((p) => p.price > 0 && Number.isInteger(p.price)), "prize prices are positive integers");
ok(PRIZES.every((p) => p.does.length > 0), "every prize says what it does");

// ---------- WALLET: parsing untrusted input ----------
ok(parseClientAction({ type: "achievements", count: 1000 }) === null, "clients can't mint achievement bonuses");
ok(parseClientAction({ type: "spin", bet: -5 }) === null, "negative bets don't parse");
ok(parseClientAction({ type: "spin", bet: 25 })?.type === "spin", "a real bet parses");
ok(parseClientAction({ type: "win", game: "tetris", mode: 4, grid: "yes" })?.type === "win", "a win with junk extras still parses");
ok(JSON.stringify(parseClientAction({ type: "win", game: "tetris", mode: 4, grid: "yes" })) === '{"type":"win","game":"tetris"}', "without the junk");
ok(parseClientAction({ type: "equip", slot: "hat", id: "house" }) === null, "there's no slot for a hat");
ok(parseClientAction({ type: "score", game: "snake", score: -1 }) === null, "scores are positive");
{
  const c = parseClientAction({ type: "carry", wins: { tetris: 1e9, junk: "x" }, flags: "grid-card-win" });
  ok(c?.type === "carry" && c.wins.tetris === 999 && !("junk" in c.wins) && c.flags.length === 0, "carried wins are capped and cleaned");
}
ok(parseClientAction(null) === null && parseClientAction("spin") === null, "junk bodies don't parse");
{
  const n = normalizeWallet({ balance: -50, owned: { "lava-lamp": 2, junk: "x" }, stats: { spins: 3.7 } }, T0);
  ok(n.balance === 0, "negative balances clamp to zero");
  ok(n.owned["lava-lamp"] === 2 && !("junk" in n.owned), "owned map is sanitised");
  ok(n.stats.spins === 3 && n.accruedAt === T0, "stats floor and a missing clock starts now");
  ok(normalizeWallet("garbage", T0).balance === STARTING_BALANCE, "unparseable wallets start fresh");
}
ok(dayKey(Date.UTC(2026, 8, 23, 23, 30), 0) === "2026-09-23", "day key in UTC");
ok(dayKey(Date.UTC(2026, 8, 23, 23, 30), 60) === "2026-09-24", "day key respects the visitor's offset");

console.log(fail ? `${fail} wallet test(s) failed` : "wallet: all tests passed");
process.exit(fail ? 1 : 0);
