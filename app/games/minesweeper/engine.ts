// ---------------------------------------------------------------------------
// Minesweeper — pure logic, no React. Consumed by Minesweeper.tsx.
//
// Mines are placed on the *first click* rather than at deal time, with the
// clicked cell and its neighbours guaranteed safe — so no game is ever lost on
// move one, and every board opens with a usable region.
// ---------------------------------------------------------------------------

export type CellState = "hidden" | "revealed" | "flagged";
export type Status = "idle" | "playing" | "won" | "lost";

export interface Cell {
  mine: boolean;
  /** Adjacent mine count, computed once mines are placed. */
  adjacent: number;
  state: CellState;
}

export interface Board {
  cols: number;
  rows: number;
  mines: number;
  cells: Cell[];
  status: Status;
  /** Cell index that ended the game, for the "boom" highlight. */
  detonated: number | null;
  /** Mines placed yet? False until the first reveal. */
  seeded: boolean;
  /** On a won board: had the player flagged every mine? Winning flags the rest. */
  mapped?: boolean;
}

export interface Level {
  key: string;
  name: string;
  cols: number;
  rows: number;
  mines: number;
}

export const LEVELS: Level[] = [
  { key: "beginner", name: "Beginner", cols: 9, rows: 9, mines: 10 },
  { key: "intermediate", name: "Intermediate", cols: 16, rows: 16, mines: 40 },
  { key: "expert", name: "Expert", cols: 30, rows: 16, mines: 99 },
];

/** One board a day, the same for everybody. The first square is opened for you,
 *  since where you start would change where the mines go. */
export const DAILY: Level = { key: "daily", name: "Today's", cols: 16, rows: 16, mines: 40 };

export function dailyBoard(rng: () => number): Board {
  const start = Math.floor(DAILY.rows / 2) * DAILY.cols + DAILY.cols / 2;
  return reveal(createBoard(DAILY), start, rng, seedFair);
}

export const LEVELS_BY_KEY = new Map([...LEVELS, DAILY].map((l) => [l.key, l]));

export function createBoard(level: Level): Board {
  return {
    cols: level.cols,
    rows: level.rows,
    mines: level.mines,
    cells: Array.from({ length: level.cols * level.rows }, () => ({
      mine: false,
      adjacent: 0,
      state: "hidden" as CellState,
    })),
    status: "idle",
    detonated: null,
    seeded: false,
  };
}

/** Every square's neighbors, worked out once per board size. */
const NEIGHBORS = new Map<number, number[][]>();

export function neighbors(board: Pick<Board, "cols" | "rows">, i: number): number[] {
  const key = board.cols * 1000 + board.rows;
  let all = NEIGHBORS.get(key);
  if (!all) NEIGHBORS.set(key, (all = Array.from({ length: board.cols * board.rows }, (_, k) => findNeighbors(board, k))));
  return all[i];
}

function findNeighbors(board: Pick<Board, "cols" | "rows">, i: number): number[] {
  const c = i % board.cols;
  const r = Math.floor(i / board.cols);
  const out: number[] = [];
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const nc = c + dc;
      const nr = r + dr;
      if (nc < 0 || nc >= board.cols || nr < 0 || nr >= board.rows) continue;
      out.push(nr * board.cols + nc);
    }
  }
  return out;
}

/**
 * Place mines, keeping `safe` and its neighbours clear. Called on the first
 * reveal so the opening click always opens something.
 */
export function seedMines(board: Board, safe: number, rng: () => number = Math.random): Board {
  const next: Board = { ...board, cells: board.cells.map((c) => ({ ...c })), seeded: true };
  const forbidden = new Set([safe, ...neighbors(board, safe)]);

  const candidates: number[] = [];
  for (let i = 0; i < next.cells.length; i++) if (!forbidden.has(i)) candidates.push(i);

  // If the board is so small that the safe zone doesn't leave room, fall back
  // to keeping only the clicked cell clear.
  const pool = candidates.length >= next.mines
    ? candidates
    : next.cells.map((_, i) => i).filter((i) => i !== safe);

  // Partial Fisher–Yates: shuffle only as many as we need.
  const picked = pool.slice();
  for (let i = 0; i < next.mines && i < picked.length; i++) {
    const j = i + Math.floor(rng() * (picked.length - i));
    [picked[i], picked[j]] = [picked[j], picked[i]];
    next.cells[picked[i]].mine = true;
  }

  for (let i = 0; i < next.cells.length; i++) {
    next.cells[i].adjacent = neighbors(next, i).filter((n) => next.cells[n].mine).length;
  }
  return next;
}

/** Flood-fill empty regions outward from `start`. Mutates `cells` in place. */
function floodReveal(board: Board, start: number) {
  const stack = [start];
  while (stack.length > 0) {
    const i = stack.pop()!;
    const cell = board.cells[i];
    if (cell.state !== "hidden") continue;
    cell.state = "revealed";
    if (cell.adjacent === 0 && !cell.mine) {
      for (const n of neighbors(board, i)) {
        if (board.cells[n].state === "hidden") stack.push(n);
      }
    }
  }
}

/** Every non-mine cell revealed? */
export function isWon(board: Board): boolean {
  return board.cells.every((c) => c.mine || c.state === "revealed");
}

/** `seed` places the mines on the first click. Pass seedFair for a board that
 *  can be worked out without guessing. */
export function reveal(board: Board, i: number, rng: () => number = Math.random, seed: typeof seedMines = seedMines): Board {
  if (board.status === "won" || board.status === "lost") return board;
  if (board.cells[i].state !== "hidden") return board;

  let next: Board = board.seeded
    ? { ...board, cells: board.cells.map((c) => ({ ...c })) }
    : seed(board, i, rng);
  next.status = "playing";

  if (next.cells[i].mine) {
    next.cells[i].state = "revealed";
    // Reveal every other mine so the finished board reads clearly.
    next.cells.forEach((c) => {
      if (c.mine && c.state === "hidden") c.state = "revealed";
    });
    return { ...next, status: "lost", detonated: i };
  }

  floodReveal(next, i);
  if (isWon(next)) {
    const mapped = next.cells.every((c) => !c.mine || c.state === "flagged");
    // Auto-flag the remaining mines — the traditional finish.
    next.cells.forEach((c) => {
      if (c.mine) c.state = "flagged";
    });
    return { ...next, status: "won", mapped };
  }
  return next;
}

export function toggleFlag(board: Board, i: number): Board {
  if (board.status === "won" || board.status === "lost") return board;
  const cell = board.cells[i];
  if (cell.state === "revealed") return board;
  const cells = board.cells.map((c) => ({ ...c }));
  cells[i].state = cell.state === "flagged" ? "hidden" : "flagged";
  return { ...board, cells, status: board.status === "idle" ? "idle" : board.status };
}

/**
 * Chording: clicking a revealed number whose adjacent flag count matches it
 * reveals all its remaining hidden neighbours. The expert player's main verb —
 * and a fast way to lose if the flags are wrong.
 */
export function chord(board: Board, i: number, rng: () => number = Math.random): Board {
  const cell = board.cells[i];
  if (cell.state !== "revealed" || cell.adjacent === 0) return board;
  const ns = neighbors(board, i);
  const flags = ns.filter((n) => board.cells[n].state === "flagged").length;
  if (flags !== cell.adjacent) return board;

  let next = board;
  for (const n of ns) {
    if (next.cells[n].state === "hidden") next = reveal(next, n, rng);
    if (next.status === "lost") return next;
  }
  return next;
}

export function flagCount(board: Board): number {
  return board.cells.filter((c) => c.state === "flagged").length;
}

/** Mines minus flags — the traditional counter (can go negative). */
export function minesRemaining(board: Board): number {
  return board.mines - flagCount(board);
}

/** Fraction of safe cells uncovered, for the progress readout. */
export function progress(board: Board): number {
  const safe = board.cells.length - board.mines;
  const done = board.cells.filter((c) => !c.mine && c.state === "revealed").length;
  return safe === 0 ? 0 : done / safe;
}

// ---------------------------------------------------------------------------
// Working it out. `deduce` sees only what a player can see, and is used three
// ways: to show a stuck player where to look, to check that a board never needs
// a guess, and to repair one that does.
// ---------------------------------------------------------------------------

/** What the open numbers prove about the squares around them. Flags are not
 *  trusted: they're the player's opinion. */
export function deduce(board: Board): { safe: number[]; mines: number[] } {
  const known = new Map<number, "safe" | "mine">();
  const open: { cells: number[]; adjacent: number }[] = [];
  board.cells.forEach((cell, i) => {
    if (cell.state !== "revealed" || cell.mine) return;
    const cells = neighbors(board, i).filter((n) => board.cells[n].state !== "revealed");
    if (cells.length > 0) open.push({ cells, adjacent: cell.adjacent });
  });

  // Each number is a promise: this many mines among these squares. Compare
  // every pair that shares squares until nothing more comes of it.
  for (let again = true; again; ) {
    again = false;
    const mark = (cells: Iterable<number>, as: "safe" | "mine") => {
      for (const i of cells) if (!known.has(i)) { known.set(i, as); again = true; }
    };
    const facts: { cells: Set<number>; count: number }[] = [];
    const touching = new Map<number, number[]>();
    for (const { cells, adjacent } of open) {
      const rest = cells.filter((i) => !known.has(i));
      if (rest.length === 0) continue;
      const count = adjacent - cells.filter((i) => known.get(i) === "mine").length;
      if (count === 0) mark(rest, "safe");
      else if (count === rest.length) mark(rest, "mine");
      else {
        for (const i of rest) touching.set(i, [...(touching.get(i) ?? []), facts.length]);
        facts.push({ cells: new Set(rest), count });
      }
    }
    if (again) continue;
    facts.forEach((a, ai) => {
      const near = new Set([...a.cells].flatMap((i) => touching.get(i)!));
      for (const bi of near) {
        if (bi === ai) continue;
        const b = facts[bi];
        const only = [...b.cells].filter((i) => !a.cells.has(i));
        // b has exactly as many more mines than a as it has squares of its own:
        // those are all mines, and a has none outside what they share.
        if (b.count - a.count === only.length) {
          mark(only, "mine");
          mark([...a.cells].filter((i) => !b.cells.has(i)), "safe");
        }
      }
    });
    if (again) continue;
    // Last, the number on the counter.
    const hidden = board.cells.flatMap((c, i) => (c.state !== "revealed" && !known.has(i) ? [i] : []));
    const left = board.mines - [...known.values()].filter((k) => k === "mine").length;
    if (hidden.length > 0 && left === 0) mark(hidden, "safe");
    else if (hidden.length > 0 && left === hidden.length) mark(hidden, "mine");
  }

  const safe: number[] = [];
  const mines: number[] = [];
  for (const [i, as] of known) (as === "safe" ? safe : mines).push(i);
  return { safe, mines };
}

/** Play a seeded board from `start` using only `deduce`. Returns how it ends. */
export function workThrough(board: Board, start: number): Board {
  let b = reveal({ ...board, cells: board.cells.map((c) => ({ ...c, state: "hidden" as CellState })), status: "playing" }, start);
  while (b.status === "playing") {
    const { safe } = deduce(b);
    if (safe.length === 0) return b;
    // Opened in place: a copy per square is most of the work on a big board.
    b = { ...b, cells: b.cells.map((c) => ({ ...c })) };
    for (const i of safe) floodReveal(b, i);
    if (isWon(b)) b.status = "won";
  }
  return b;
}

/**
 * Mines that never leave a guess, from `safe` outward. It deals a board, plays
 * it, and wherever it gets stuck moves one mine off the edge of what's open and
 * tries again. If `tries` run out, the last board is as good as it gets.
 */
export function seedFair(board: Board, safe: number, rng: () => number = Math.random, tries = 400): Board {
  let seeded = seedMines(board, safe, rng);
  const clear = new Set([safe, ...neighbors(board, safe)]);
  const pick = (from: number[]) => from[Math.floor(rng() * from.length)];
  for (let t = 0; t < tries; t++) {
    const end = workThrough(seeded, safe);
    if (end.status === "won") return seeded;
    const unopened = end.cells.flatMap((c, i) => (c.state !== "revealed" ? [i] : []));
    const onEdge = (i: number) => neighbors(end, i).some((n) => end.cells[n].state === "revealed");
    const from = pick(unopened.filter((i) => end.cells[i].mine && onEdge(i)))
      ?? pick(unopened.filter((i) => end.cells[i].mine));
    const spots = end.cells.flatMap((c, i) => (!c.mine && !clear.has(i) && i !== from ? [i] : []));
    const inside = spots.filter((i) => end.cells[i].state !== "revealed" && !onEdge(i));
    const to = pick(inside.length > 0 && rng() < 0.7 ? inside : spots);
    if (from === undefined || to === undefined) break;
    const cells = seeded.cells.map((c, i) => ({ ...c, mine: i === from ? false : i === to ? true : c.mine }));
    seeded = { ...seeded, cells };
    for (const i of new Set([from, to, ...neighbors(seeded, from), ...neighbors(seeded, to)])) {
      cells[i].adjacent = neighbors(seeded, i).filter((n) => cells[n].mine).length;
    }
  }
  return seeded;
}

/** The fewest left clicks that clear a board: one for every blank region, and
 *  one for every number that no region opens. */
export function clicksNeeded(board: Board): number {
  const b: Board = { ...board, cells: board.cells.map((c) => ({ ...c, state: "hidden" as CellState })) };
  let clicks = 0;
  const open = (i: number) => { floodReveal(b, i); clicks++; };
  b.cells.forEach((c, i) => { if (!c.mine && c.adjacent === 0 && c.state === "hidden") open(i); });
  b.cells.forEach((c, i) => { if (!c.mine && c.state === "hidden") open(i); });
  return clicks;
}
