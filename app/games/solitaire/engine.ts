// ---------------------------------------------------------------------------
// Solitaire engine — pure logic for three variants (Klondike draw-1/draw-3,
// Spider 1/2/4-suit, FreeCell), no React. Consumed by Solitaire.tsx.
//
// One state shape covers all variants; zones a variant doesn't use stay empty
// (waste is Klondike-only, cells are FreeCell-only). Moves go through move()
// with { zone, ... } locations so the UI stays a dumb click-router.
//
// Card 53: ~1 in 100 Klondike deals includes a Joker (rank 0). It's fully
// wild on the tableau — sits on anything, accepts anything — but can never
// reach a foundation, so the win condition (52 cards up) is unaffected.
// Touching it flips state.jokerUsed, which stamps the win as "assisted".
// ---------------------------------------------------------------------------

import { code, solve } from "./freecell.ts";

export type Variant = "klondike" | "spider" | "freecell";

export interface Card {
  id: number;
  suit: number; // 0 ♠, 1 ♥, 2 ♦, 3 ♣ — 4 = joker
  rank: number; // 1 (A) … 13 (K) — 0 = joker
  faceUp: boolean;
}

export const SUIT_GLYPHS = ["♠", "♥", "♦", "♣", "★"];
export const RANK_GLYPHS = ["Joker", "A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];

export const isJoker = (c: Card) => c.rank === 0;
export const isRed = (c: Card) => c.suit === 1 || c.suit === 2;

export interface SolState {
  variant: Variant;
  draw: number; // Klondike: cards per stock flip (1 or 3)
  suits: number; // Spider: 1, 2, or 4
  stock: Card[];
  waste: Card[];
  foundations: Card[][]; // K/FC: 4 suit piles. Spider: completed runs pile up here (8 to win)
  cells: (Card | null)[]; // FreeCell only
  tableau: Card[][];
  moves: number;
  won: boolean;
  hasJoker: boolean;
  jokerUsed: boolean;
}

export type Loc =
  | { zone: "waste" }
  | { zone: "foundation"; i: number }
  | { zone: "cell"; i: number }
  | { zone: "tableau"; i: number; index: number };

// --- deck building -----------------------------------------------------------

export function shuffle<T>(arr: T[], rng: () => number = Math.random): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function makeDeck(suits: number[], copies: number, startId: number): Card[] {
  const cards: Card[] = [];
  let id = startId;
  for (let c = 0; c < copies; c++) {
    for (const suit of suits) {
      for (let rank = 1; rank <= 13; rank++) {
        cards.push({ id: id++, suit, rank, faceUp: false });
      }
    }
  }
  return cards;
}

export const JOKER_ODDS = 1 / 100;

export function dealKlondike(draw: number, rng: () => number = Math.random, forceJoker?: boolean): SolState {
  let deck = makeDeck([0, 1, 2, 3], 1, 1);
  const hasJoker = forceJoker ?? rng() < JOKER_ODDS;
  if (hasJoker) deck.push({ id: 53, suit: 4, rank: 0, faceUp: false });
  deck = shuffle(deck, rng);

  const tableau: Card[][] = [];
  for (let i = 0; i < 7; i++) {
    const pile = deck.splice(0, i + 1);
    pile[pile.length - 1].faceUp = true;
    tableau.push(pile);
  }
  return {
    variant: "klondike",
    draw,
    suits: 4,
    stock: deck,
    waste: [],
    foundations: [[], [], [], []],
    cells: [],
    tableau,
    moves: 0,
    won: false,
    hasJoker,
    jokerUsed: false,
  };
}

export function dealSpider(suits: number, rng: () => number = Math.random): SolState {
  const suitSet = suits === 1 ? [0] : suits === 2 ? [0, 1] : [0, 1, 2, 3];
  let deck = shuffle(makeDeck(suitSet, 8 / suits, 1), rng); // always 104 cards

  const tableau: Card[][] = [];
  for (let i = 0; i < 10; i++) {
    const pile = deck.splice(0, i < 4 ? 6 : 5);
    pile[pile.length - 1].faceUp = true;
    tableau.push(pile);
  }
  return {
    variant: "spider",
    draw: 1,
    suits,
    stock: deck,
    waste: [],
    foundations: [],
    cells: [],
    tableau,
    moves: 0,
    won: false,
    hasJoker: false,
    jokerUsed: false,
  };
}

export function dealFreecell(rng: () => number = Math.random): SolState {
  const deck = shuffle(makeDeck([0, 1, 2, 3], 1, 1), rng).map((c) => ({ ...c, faceUp: true }));
  const tableau: Card[][] = Array.from({ length: 8 }, () => []);
  deck.forEach((c, i) => tableau[i % 8].push(c));
  return {
    variant: "freecell",
    draw: 1,
    suits: 4,
    stock: [],
    waste: [],
    foundations: [[], [], [], []],
    cells: [null, null, null, null],
    tableau,
    moves: 0,
    won: false,
    hasJoker: false,
    jokerUsed: false,
  };
}

// --- rules -------------------------------------------------------------------

/** Can `lower` sit on `upper` in the tableau? */
function stacks(variant: Variant, upper: Card, lower: Card): boolean {
  if (isJoker(upper) || isJoker(lower)) return true; // wild
  if (lower.rank !== upper.rank - 1) return false;
  if (variant === "spider") return true; // any suit descends
  return isRed(upper) !== isRed(lower); // alternating colors
}

/** Is pile.slice(index) a legal group to pick up? */
export function movableGroup(state: SolState, pile: Card[], index: number): Card[] | null {
  const group = pile.slice(index);
  if (group.length === 0 || group.some((c) => !c.faceUp)) return null;
  for (let i = 0; i + 1 < group.length; i++) {
    const a = group[i];
    const b = group[i + 1];
    if (!stacks(state.variant, a, b)) return null;
    // Spider groups must additionally be a single suit to travel together.
    if (state.variant === "spider" && a.suit !== b.suit) return null;
  }
  return group;
}

function canFoundation(pile: Card[], c: Card): boolean {
  if (isJoker(c)) return false;
  if (pile.length === 0) return c.rank === 1;
  const top = pile[pile.length - 1];
  return top.suit === c.suit && c.rank === top.rank + 1;
}

/** FreeCell supermove capacity: (1+free cells) × 2^(empty cols). */
function freecellCapacity(state: SolState, destIndex: number): number {
  const free = state.cells.filter((c) => c === null).length;
  let empties = 0;
  state.tableau.forEach((p, i) => {
    if (p.length === 0 && i !== destIndex) empties++;
  });
  return (1 + free) * 2 ** empties;
}

function faceDownCount(state: SolState): number {
  let n = 0;
  for (const pile of state.tableau) for (const c of pile) if (!c.faceUp) n++;
  return n;
}
export { faceDownCount };

// --- mutations (all return a fresh state, or null when illegal) --------------

function clone(state: SolState): SolState {
  return {
    ...state,
    stock: state.stock.slice(),
    waste: state.waste.slice(),
    foundations: state.foundations.map((p) => p.slice()),
    cells: state.cells.slice(),
    tableau: state.tableau.map((p) => p.slice()),
  };
}

function flipExposed(pile: Card[]) {
  const top = pile[pile.length - 1];
  if (top && !top.faceUp) pile[pile.length - 1] = { ...top, faceUp: true };
}

/** Spider: sweep any complete K→A single-suit face-up run to the foundations. */
function sweepSpiderRuns(state: SolState) {
  for (let i = 0; i < state.tableau.length; i++) {
    const pile = state.tableau[i];
    if (pile.length < 13) continue;
    const tail = pile.slice(-13);
    const isRun =
      tail.every((c) => c.faceUp && c.suit === tail[0].suit) &&
      tail.every((c, k) => c.rank === 13 - k);
    if (isRun) {
      state.foundations.push(pile.splice(pile.length - 13, 13));
      flipExposed(pile);
    }
  }
  if (state.foundations.length === 8) state.won = true;
}

function checkWin(state: SolState) {
  if (state.variant === "spider") return; // handled by sweepSpiderRuns
  const up = state.foundations.reduce((n, p) => n + p.length, 0);
  if (up === 52) state.won = true;
}

/** Klondike: flip `draw` cards to the waste; on empty stock, recycle waste.
 *  Spider: deal one card to every column (requires no empty columns). */
export function drawStock(state: SolState): SolState | null {
  if (state.won) return null;
  if (state.variant === "klondike") {
    const s = clone(state);
    if (s.stock.length === 0) {
      if (s.waste.length === 0) return null;
      s.stock = s.waste.reverse().map((c) => ({ ...c, faceUp: false }));
      s.waste = [];
    } else {
      const n = Math.min(s.draw, s.stock.length);
      for (let i = 0; i < n; i++) {
        const c = s.stock.pop()!;
        s.waste.push({ ...c, faceUp: true }); // revealing the joker is free; playing it flags jokerUsed
      }
    }
    s.moves++;
    return s;
  }
  if (state.variant === "spider") {
    if (state.stock.length === 0) return null;
    if (state.tableau.some((p) => p.length === 0)) return null; // classic rule
    const s = clone(state);
    for (const pile of s.tableau) {
      const c = s.stock.pop();
      if (c) pile.push({ ...c, faceUp: true });
    }
    s.moves++;
    sweepSpiderRuns(s);
    return s;
  }
  return null;
}

/** The cards a player would lift from `from`, or null if nothing legal is
 *  there. Exported so the UI can decide whether a press can become a drag. */
export function pickUp(state: SolState, from: Loc): Card[] | null {
  if (from.zone === "waste") {
    const c = state.waste[state.waste.length - 1];
    return c ? [c] : null;
  }
  if (from.zone === "cell") {
    const c = state.cells[from.i];
    return c ? [c] : null;
  }
  if (from.zone === "tableau") {
    return movableGroup(state, state.tableau[from.i] ?? [], from.index);
  }
  // Klondike lets a card come back down off a foundation (Windows rules) —
  // sometimes it's the only way to give a stranded red 5 somewhere to land.
  // FreeCell foundations are one-way, and Spider's hold finished runs.
  if (from.zone === "foundation" && state.variant === "klondike") {
    const pile = state.foundations[from.i] ?? [];
    const c = pile[pile.length - 1];
    return c ? [c] : null;
  }
  return null;
}

function removeFrom(state: SolState, from: Loc, count: number) {
  if (from.zone === "waste") state.waste.pop();
  else if (from.zone === "cell") state.cells[from.i] = null;
  else if (from.zone === "foundation") state.foundations[from.i].pop();
  else if (from.zone === "tableau") {
    state.tableau[from.i].splice(from.index, count);
    flipExposed(state.tableau[from.i]);
  }
}

export function move(state: SolState, from: Loc, to: Loc): SolState | null {
  if (state.won) return null;
  const group = pickUp(state, from);
  if (!group) return null;
  const single = group.length === 1 ? group[0] : null;

  if (to.zone === "foundation") {
    if (!single) return null;
    if (state.variant === "spider" || from.zone === "foundation") return null;
    const pile = state.foundations[to.i];
    if (!pile || !canFoundation(pile, single)) return null;
    const s = clone(state);
    removeFrom(s, from, 1);
    s.foundations[to.i].push(single);
    s.moves++;
    checkWin(s);
    return s;
  }

  if (to.zone === "cell") {
    if (state.variant !== "freecell" || !single) return null;
    if (state.cells[to.i] !== null) return null;
    if (from.zone === "cell" || from.zone === "foundation") return null;
    const s = clone(state);
    removeFrom(s, from, 1);
    s.cells[to.i] = single;
    s.moves++;
    return s;
  }

  if (to.zone === "tableau") {
    if (from.zone === "tableau" && from.i === to.i) return null;
    const dest = state.tableau[to.i];
    if (!dest) return null;
    const top = dest[dest.length - 1];

    if (top) {
      if (!top.faceUp || !stacks(state.variant, top, group[0])) return null;
    } else {
      // Lifting a whole column into another empty column changes nothing but
      // the move counter.
      if (from.zone === "tableau" && from.index === 0) return null;
      // Empty column rules: Klondike wants a King (or the Joker); Spider and
      // FreeCell take anything.
      if (state.variant === "klondike" && group[0].rank !== 13 && !isJoker(group[0])) return null;
    }
    if (state.variant === "freecell" && group.length > freecellCapacity(state, to.i)) return null;

    const s = clone(state);
    const touchesJoker = group.some(isJoker) || (top ? isJoker(top) : false);
    removeFrom(s, from, group.length);
    s.tableau[to.i].push(...group);
    s.moves++;
    if (touchesJoker) s.jokerUsed = true;
    if (s.variant === "spider") sweepSpiderRuns(s);
    return s;
  }

  return null;
}

/** Try to send a single card to any foundation (double-click convenience). */
export function autoToFoundation(state: SolState, from: Loc): SolState | null {
  for (let i = 0; i < state.foundations.length; i++) {
    const s = move(state, from, { zone: "foundation", i });
    if (s) return s;
  }
  return null;
}

// --- auto-finish ---------------------------------------------------------------

function rankAt(state: SolState, loc: Loc): number {
  if (loc.zone === "cell") return state.cells[loc.i]?.rank ?? 99;
  if (loc.zone === "tableau") return state.tableau[loc.i][loc.index]?.rank ?? 99;
  return 99;
}

/** One tidy step of the end-game cleanup: the lowest card that can go home
 *  from a free cell or a column top. Null when nothing can. */
export function autoFinishStep(state: SolState): SolState | null {
  if (state.won || state.variant === "spider") return null;
  const sources: Loc[] = [];
  state.cells.forEach((c, i) => { if (c) sources.push({ zone: "cell", i }); });
  state.tableau.forEach((p, i) => { if (p.length) sources.push({ zone: "tableau", i, index: p.length - 1 }); });
  sources.sort((a, b) => rankAt(state, a) - rankAt(state, b));
  for (const loc of sources) {
    const next = autoToFoundation(state, loc);
    if (next) return next;
  }
  return null;
}

/** True when nothing is hidden and repeatedly sending cards home wins — the
 *  point where making the player click 30 more times is just busywork. */
export function canAutoFinish(state: SolState): boolean {
  if (state.won || state.variant === "spider") return false;
  if (state.stock.length > 0 || state.waste.length > 0 || faceDownCount(state) > 0) return false;
  let s: SolState | null = state;
  for (let guard = 0; guard < 60 && s && !s.won; guard++) s = autoFinishStep(s);
  return !!s?.won;
}

/** Mode string used for high-score buckets ("klondike-3", "spider-2", ...). */
export function modeOf(state: SolState): string {
  if (state.variant === "klondike") return `klondike-${state.draw}`;
  if (state.variant === "spider") return `spider-${state.suits}`;
  return "freecell";
}

// --- advice --------------------------------------------------------------------
// What a decent player would look at next. The hint button uses it, and so does
// the dealer: a Klondike deal that decent play can win is one that can be won.

export interface Idea {
  from: Loc | "stock";
  to: Loc | "stock";
  /** Bigger is better. Drawing from the stock is always the last resort. */
  worth: number;
  why: string;
}

const STOCK: Idea = { from: "stock", to: "stock", worth: 20, why: "See what the stock has." };

/** Nothing will need this card later: both cards that could sit on it are up. */
function safeHome(state: SolState, c: Card): boolean {
  if (c.rank <= 2) return true;
  const up = (red: boolean) => {
    const tops = state.foundations.flatMap((p) => (p.length && isRed(p[0]) === red ? [p.length] : []));
    return tops.length < 2 ? 0 : Math.min(...tops);
  };
  return c.rank <= up(!isRed(c)) + 1;
}

/** Every move with a point to it, best first. */
export function ideas(state: SolState): Idea[] {
  if (state.won) return [];
  const { variant, tableau } = state;
  const list: Idea[] = [];
  const empty = tableau.findIndex((p) => p.length === 0);
  const kingWaits = variant !== "klondike" ||
    state.waste.at(-1)?.rank === 13 || tableau.some((p) => p.some((c, i) => i > 0 && c.faceUp && c.rank === 13));

  const home = (c: Card, from: Loc) => {
    const i = state.foundations.findIndex((p) => canFoundation(p, c));
    if (variant === "spider" || i < 0) return;
    const safe = safeHome(state, c);
    const at = from.zone === "tableau" ? tableau[from.i][from.index - 1] : undefined;
    list.push({ from, to: { zone: "foundation", i }, worth: safe ? 100 : at && !at.faceUp ? 76 : 50, why: safe ? "Nothing else will need it." : "It frees what's under it." });
  };

  if (variant === "klondike") {
    const c = state.waste.at(-1);
    if (c) {
      home(c, { zone: "waste" });
      tableau.forEach((p, i) => {
        const top = p.at(-1);
        if (top ? stacks(variant, top, c) : i === empty && (c.rank === 13 || isJoker(c))) {
          list.push({ from: { zone: "waste" }, to: { zone: "tableau", i, index: 0 }, worth: top ? 66 : 70, why: top ? "It gives you somewhere to build." : "A King is the only card that can start a column." });
        }
      });
    }
  }
  state.cells.forEach((c, i) => {
    if (!c) return;
    const from: Loc = { zone: "cell", i };
    home(c, from);
    tableau.forEach((p, j) => {
      const top = p.at(-1);
      if (top && stacks(variant, top, c)) list.push({ from, to: { zone: "tableau", i: j, index: 0 }, worth: 72, why: "It gives you the cell back." });
    });
  });

  tableau.forEach((pile, i) => {
    for (let index = pile.length - 1; index >= 0; index--) {
      const group = movableGroup(state, pile, index);
      if (!group) break;
      const from: Loc = { zone: "tableau", i, index };
      const c = group[0];
      if (group.length === 1) home(c, from);
      const above = pile[index - 1];
      const opens = above && !above.faceUp;
      // Already sitting on something it belongs on. Moving it only helps if the
      // card it leaves can go home.
      const settled = above?.faceUp && stacks(variant, above, c) && (variant !== "spider" || above.suit === c.suit);
      const frees = settled && variant !== "spider" && state.foundations.some((p) => canFoundation(p, above));
      if (settled && !frees) continue;
      if (variant === "freecell" && group.length > freecellCapacity(state, -1)) continue;
      tableau.forEach((p, j) => {
        if (j === i) return;
        const top = p.at(-1);
        if (top) {
          if (!top.faceUp || !stacks(variant, top, c)) return;
          const match = variant === "spider" && top.suit === c.suit;
          // One poor fit for another: a sideways step.
          if (variant === "spider" && !match && above?.faceUp && above.rank === c.rank + 1) return;
          if (index === 0 && !kingWaits) return;
          list.push({
            from, to: { zone: "tableau", i: j, index: 0 },
            worth: (opens ? 84 : index === 0 ? 64 : frees ? 48 : 58) + (match ? 9 : variant === "spider" ? -8 : 0),
            why: opens ? "It turns a card over." : index === 0 ? "It clears a column." : frees ? `It lets the ${RANK_GLYPHS[above.rank]} go home.` : match ? "Same suit, so they'll travel together." : "It uncovers what's under it.",
          });
        } else if (j === empty && above && (variant !== "freecell" || group.length <= freecellCapacity(state, j))) {
          if (variant === "klondike" ? c.rank === 13 || isJoker(c) : true) {
            list.push({ from, to: { zone: "tableau", i: j, index: 0 }, worth: opens ? (variant === "klondike" ? 82 : 46) : 32, why: opens ? "It turns a card over." : "It gets you down to the cards below." });
          }
        }
      });
      if (variant === "freecell" && group.length === 1 && above) {
        const cell = state.cells.indexOf(null);
        if (cell >= 0) list.push({ from, to: { zone: "cell", i: cell }, worth: 24, why: "It gets you down to the card below." });
      }
    }
  });
  if (drawable(state)) list.push(STOCK);
  return list.sort((a, b) => b.worth - a.worth);
}

function drawable(state: SolState): boolean {
  if (state.variant === "klondike") return state.stock.length + state.waste.length > 0;
  return state.variant === "spider" && state.stock.length > 0 && state.tableau.every((p) => p.length > 0);
}

export function follow(state: SolState, idea: Idea): SolState | null {
  return idea.from === "stock" || idea.to === "stock" ? drawStock(state) : move(state, idea.from, idea.to);
}

/** Which cards are where, and which way up. */
export function keyOf(state: SolState): string {
  const pile = (p: (Card | null)[]) => p.map((c) => (c ? (c.faceUp ? c.id : -c.id) : "")).join();
  return [state.stock, state.waste, state.cells, ...state.foundations, ...state.tableau].map(pile).join("/");
}

/** A game played through to a win: what was done at each position on the way.
 *  Hints follow it, so they never argue with each other. */
export type Line = Map<string, Idea>;

/** Play it out once, mostly sensibly. Null if that doesn't win. */
function playOut(start: SolState, rng: () => number): Line | null {
  let state = start;
  const steps: [SolState, Idea][] = [];
  let idle = 0; // draws since anything else happened
  for (let n = 0; n < 420; n++) {
    const list = ideas(state);
    if (list.length === 0) return null;
    let pick = list[0];
    if (pick.worth < 95) {
      // The better it looks the likelier it is, but nothing is certain.
      const weights = list.map((i) => (i.worth / 20) ** 3);
      let roll = rng() * weights.reduce((a, b) => a + b, 0);
      pick = list[weights.findIndex((w) => (roll -= w) < 0)] ?? pick;
    }
    idle = pick === STOCK ? idle + 1 : 0;
    if (idle > (state.stock.length + state.waste.length) / state.draw + 2) return null;
    const next = follow(state, pick);
    if (!next) return null;
    steps.push([state, pick]);
    if (next.won) return new Map(steps.map(([s, idea]) => [keyOf(s), idea]));
    state = next;
  }
  return null;
}

/** The same for FreeCell, where a search can find one. "lost" if there isn't any. */
function solveFreecell(start: SolState, most: number): Line | "lost" | null {
  const number = (c: Card) => code(c.suit, c.rank);
  const way = solve({
    columns: start.tableau.map((p) => p.map(number)),
    cells: start.cells.map((c) => (c ? number(c) : -1)),
    home: [0, 1, 2, 3].map((suit) => start.foundations.find((p) => p[0]?.suit === suit)?.length ?? 0),
  }, most);
  if (way === null || way === "lost") return way;
  const line: Line = new Map();
  let state = start;
  for (const { from, to, count } of way) {
    const at: Loc = from.zone === "cell" ? { zone: "cell", i: from.i } : { zone: "tableau", i: from.i, index: state.tableau[from.i].length - count };
    const card = at.zone === "tableau" ? state.tableau[at.i][at.index] : state.cells[at.i]!;
    const dest: Loc = to.zone === "home" ? { zone: "foundation", i: state.foundations.findIndex((p) => canFoundation(p, card)) }
      : to.zone === "cell" ? { zone: "cell", i: to.i } : { zone: "tableau", i: to.i, index: 0 };
    const why = to.zone === "home" ? (safeHome(state, card) ? "Nothing else will need it." : "It frees what's under it.")
      : from.zone === "cell" ? "It gives you the cell back."
      : from.zone === "column" && state.tableau[from.i].length === count ? "It clears a column."
      : "It gets you down to the card below.";
    const idea: Idea = { from: at, to: dest, worth: 90, why };
    const next = move(state, at, dest);
    if (!next) return null;
    line.set(keyOf(state), idea);
    state = next;
  }
  return line;
}

/** What to do next. With a `line`, it's the next step of a game that was won
 *  from here, so it can't be a wrong turn. Without one it's the best-looking
 *  move that doesn't go back to a position in `been`. Null if there's nothing
 *  to suggest. */
export function advise(
  state: SolState, known: Line | null = null, rng: () => number = Math.random, tries = 60, been: ReadonlySet<string> = new Set(),
): { idea: Idea; line: Line | null } | null {
  const next = known?.get(keyOf(state));
  if (next) return { idea: next, line: known };
  if (state.variant === "freecell" && tries > 0) {
    const line = solveFreecell(state, tries * 340);
    if (line === "lost") return null;
    if (line?.size) return { idea: line.get(keyOf(state))!, line };
  }
  if (state.variant === "klondike") {
    for (let i = 0; i < tries; i++) {
      const line = playOut(state, rng);
      if (line) return { idea: line.get(keyOf(state))!, line };
    }
  }
  const best = ideas(state).find((idea) => {
    const after = been.size > 0 ? follow(state, idea) : null;
    return !after || !been.has(keyOf(after));
  });
  return best && !(best === STOCK && looksStuck(state)) ? { idea: best, line: null } : null;
}

/** Been through the whole stock and there's still nothing worth doing. */
export function looksStuck(state: SolState): boolean {
  if (state.won) return false;
  if (state.variant !== "klondike") return ideas(state).length === 0;
  let s = state;
  const turns = Math.ceil((s.stock.length + s.waste.length) / s.draw) + 2;
  for (let i = 0; i <= turns; i++) {
    if (ideas(s)[0] !== STOCK && ideas(s).length > 0) return false;
    const next = drawStock(s);
    if (!next) return true;
    s = next;
  }
  return true;
}

/** A Klondike deal that has been won at least once, by playOut, just now, and
 *  how. Null if it runs out of tries, which it all but never does. */
export function dealWinnable(draw: number, rng: () => number = Math.random, forceJoker?: boolean, deals = 60, tries = 24): { state: SolState; line: Line } | null {
  const joker = forceJoker ?? rng() < JOKER_ODDS;
  for (let d = 0; d < deals; d++) {
    const state = dealKlondike(draw, rng, joker);
    for (let t = 0; t < tries; t++) {
      const line = playOut(state, rng);
      if (line) return { state, line };
    }
  }
  return null;
}

/** Where a double-click sends a card: home if it can, or else the best column. */
export function bestPlace(state: SolState, from: Loc): SolState | null {
  const group = pickUp(state, from);
  if (!group) return null;
  if (from.zone !== "foundation") {
    const up = group.length === 1 ? autoToFoundation(state, from) : null;
    if (up) return up;
  }
  const columns = state.tableau.map((p, i) => ({ i, top: p.at(-1) })).filter(({ i }) => !(from.zone === "tableau" && from.i === i));
  const fit = (top?: Card) => (!top ? 0 : state.variant === "spider" && top.suit === group[0].suit ? 2 : 1);
  for (const { i } of columns.sort((a, b) => fit(b.top) - fit(a.top))) {
    const next = move(state, from, { zone: "tableau", i, index: 0 });
    if (next) return next;
  }
  const cell = state.cells.indexOf(null);
  return cell >= 0 ? move(state, from, { zone: "cell", i: cell }) : null;
}
