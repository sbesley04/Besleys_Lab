// Conway's Game of Life: the rules, the patterns worth keeping, and noticing
// when a world has settled. No React. Life.tsx draws it.

/** The small paper, which is also what every save from before sizes holds. */
export const COLS = 32;
export const ROWS = 24;
export const SIZES = { small: [32, 24], large: [80, 54] } as const;

export type Grid = boolean[]; // row by row

export interface GameState {
  cols: number;
  rows: number;
  /** Off one edge and back on at the other. Otherwise nothing lives outside. */
  wrap: boolean;
  grid: Grid;
  generation: number;
  running: boolean;
  /** How long each living cell has been there, and how lately each dead one
   *  went (-1 is just now). Only for drawing. */
  ages: number[];
  /** The population, a generation at a time, and a fingerprint of each. */
  counts: number[];
  seen: number[];
  /** Once it starts repeating: since when, and how long the loop is. */
  settled: { at: number; period: number } | null;
  /** What was on the paper when it was set going. */
  start: Grid | null;
  /** Nobody has touched it since. */
  untouched: boolean;
}

export type Action =
  | { type: "PAINT"; index: number; alive: boolean }
  | { type: "STAMP"; pattern: Pattern; col: number; row: number }
  | { type: "STEP"; times?: number }
  | { type: "PLAY" }
  | { type: "PAUSE" }
  | { type: "REWIND" }
  | { type: "CLEAR" }
  | { type: "WRAP"; wrap: boolean }
  | { type: "SCATTER"; density?: number; rng?: () => number }
  | { type: "LOAD"; state: GameState };

const FADE = -8;
const KEEP_COUNTS = 600;
/** The longest loop it can notice. */
export const LONGEST_LOOP = 64;

export function emptyGrid(cols = COLS, rows = ROWS): Grid {
  return Array<boolean>(cols * rows).fill(false);
}

/** One generation: born with three neighbors, stays with two or three. */
export function step(grid: Grid, cols = COLS, rows = ROWS, wrap = false): Grid {
  const next = emptyGrid(cols, rows);
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      let n = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (dx === 0 && dy === 0) continue;
        let nx = x + dx;
        let ny = y + dy;
        if (wrap) { nx = (nx + cols) % cols; ny = (ny + rows) % rows; }
        else if (nx < 0 || nx >= cols || ny < 0 || ny >= rows) continue;
        if (grid[ny * cols + nx]) n++;
      }
      next[y * cols + x] = grid[y * cols + x] ? n === 2 || n === 3 : n === 3;
    }
  }
  return next;
}

export function population(grid: Grid): number {
  let n = 0;
  for (const alive of grid) if (alive) n++;
  return n;
}

/** A number that two different worlds will all but never share. */
function fingerprint(grid: Grid): number {
  let a = 0x811c9dc5;
  let b = 0x9e3779b9;
  for (let i = 0; i < grid.length; i++) if (grid[i]) {
    a = Math.imul(a ^ i, 0x01000193);
    b = Math.imul(b ^ (i + 0x5bd1), 0x85ebca6b) ^ (b >>> 13);
  }
  return (a >>> 0) * 0x100000 + ((b >>> 0) & 0xfffff);
}

export function createWorld(cols: number = COLS, rows: number = ROWS, wrap = false, grid: Grid = emptyGrid(cols, rows)): GameState {
  return {
    cols, rows, wrap, grid, generation: 0, running: false,
    ages: grid.map((on) => (on ? 1 : FADE)), counts: [population(grid)], seen: [fingerprint(grid)],
    settled: null, start: null, untouched: true,
  };
}
export const createInitialState = (): GameState => createWorld();

// --- patterns ------------------------------------------------------------------

export interface Pattern { id: string; name: string; does: string; cells: string[] }

/** The ones people have been passing around since 1970. */
export const PATTERNS: Pattern[] = [
  { id: "r-pentomino", name: "R-pentomino", does: "Five cells that stay busy for hundreds of generations", cells: [".OO", "OO.", ".O."] },
  { id: "acorn", name: "Acorn", does: "Seven cells that take thousands of generations to finish, given room", cells: [".O.....", "...O...", "OO..OOO"] },
  { id: "diehard", name: "Diehard", does: "Looks busy, then vanishes completely after 130", cells: ["......O.", "OO......", ".O...OOO"] },
  { id: "pulsar", name: "Pulsar", does: "Beats every three", cells: ["..OOO...OOO..", ".............", "O....O.O....O", "O....O.O....O", "O....O.O....O", "..OOO...OOO..", ".............", "..OOO...OOO..", "O....O.O....O", "O....O.O....O", "O....O.O....O", ".............", "..OOO...OOO.."] },
  { id: "pentadecathlon", name: "Pentadecathlon", does: "Breathes every fifteen", cells: ["..O....O..", "OO.OOOO.OO", "..O....O.."] },
  { id: "spaceship", name: "Spaceship", does: "Flies in a straight line", cells: [".O..O", "O....", "O...O", "OOOO."] },
  { id: "gun", name: "Gosper's gun", does: "Fires something every thirty generations", cells: [
    "........................O...........", "......................O.O...........", "............OO......OO............OO",
    "...........O...O....OO............OO", "OO........O.....O...OO..............", "OO........O...O.OO....O.O...........",
    "..........O.....O.......O...........", "...........O...O....................", "............OO......................",
  ] },
];
/** Joins the rest once you've drawn it yourself. */
export const GLIDER: Pattern = { id: "glider", name: "Glider", does: "Walks across the page", cells: [".O.", "..O", "OOO"] };

export function turned(p: Pattern): Pattern {
  const w = p.cells[0].length;
  return { ...p, cells: Array.from({ length: w }, (_, x) => p.cells.map((row) => row[x]).reverse().join("")) };
}

/** Which squares a pattern covers when it's centered on one. */
export function footprint(p: Pattern, col: number, row: number, cols: number, rows: number): number[] {
  const left = col - Math.floor(p.cells[0].length / 2);
  const top = row - Math.floor(p.cells.length / 2);
  return p.cells.flatMap((line, y) => [...line].flatMap((c, x) => {
    const [px, py] = [left + x, top + y];
    return c === "O" && px >= 0 && px < cols && py >= 0 && py < rows ? [py * cols + px] : [];
  }));
}

/** A world with one pattern in the middle of it. */
export function withPattern(p: Pattern, cols: number, rows: number, wrap = false): GameState {
  const grid = emptyGrid(cols, rows);
  for (const i of footprint(p, Math.floor(cols / 2), Math.floor(rows / 2), cols, rows)) grid[i] = true;
  return createWorld(cols, rows, wrap, grid);
}

// --- keeping it ------------------------------------------------------------------

export interface Kept { cols: number; rows: number; wrap: boolean; generation: number; live: number[] }
export const pack = (s: GameState): Kept => ({ cols: s.cols, rows: s.rows, wrap: s.wrap, generation: s.generation, live: s.grid.flatMap((on, i) => (on ? [i] : [])) });

/** Reads a kept world, or a save from when it was one size and a list of cells. */
export function unpack(v: unknown): GameState | null {
  const s = v as Partial<Kept> & { grid?: unknown };
  if (!s || typeof s !== "object") return null;
  const generation = typeof s.generation === "number" ? s.generation : 0;
  if (Array.isArray(s.grid)) {
    if (s.grid.length !== COLS * ROWS) return null;
    return { ...createWorld(COLS, ROWS, false, s.grid.map(Boolean)), generation, untouched: false };
  }
  if (!Object.values(SIZES).some(([c, r]) => c === s.cols && r === s.rows) || !Array.isArray(s.live)) return null;
  const grid = emptyGrid(s.cols, s.rows);
  for (const i of s.live) if (Number.isInteger(i) && i >= 0 && i < grid.length) grid[i] = true;
  return { ...createWorld(s.cols, s.rows, !!s.wrap, grid), generation, untouched: false };
}

// --- Glider detection --------------------------------------------------------
// A glider occupies a 3x3 box in one of two canonical phases (the other two
// phases are rotations/reflections of these). We precompute every rotation and
// mirror once, then scan the grid for an exact match whose surrounding ring is
// empty — so a glider embedded in a blob doesn't count, a drawn one does.

type Mask = boolean[]; // 9 cells, row-major 3x3

const GLIDER_PHASES: string[] = [
  ".X." + "..X" + "XXX",
  "X.X" + ".XX" + ".X.",
];

function rot(m: Mask): Mask {
  const r: Mask = Array(9).fill(false);
  for (let y = 0; y < 3; y++)
    for (let x = 0; x < 3; x++) r[x * 3 + (2 - y)] = m[y * 3 + x];
  return r;
}
function mirror(m: Mask): Mask {
  const r: Mask = Array(9).fill(false);
  for (let y = 0; y < 3; y++)
    for (let x = 0; x < 3; x++) r[y * 3 + (2 - x)] = m[y * 3 + x];
  return r;
}

const GLIDER_MASKS: Mask[] = (() => {
  const seen = new Map<string, Mask>();
  for (const phase of GLIDER_PHASES) {
    let m: Mask = phase.split("").map((c) => c === "X");
    for (let flip = 0; flip < 2; flip++) {
      for (let i = 0; i < 4; i++) {
        seen.set(m.map((b) => (b ? "X" : ".")).join(""), m);
        m = rot(m);
      }
      m = mirror(m);
    }
  }
  return [...seen.values()];
})();

/** True when the grid contains an isolated glider (any phase/orientation). */
export function containsGlider(grid: Grid, COLS = 32, ROWS = Math.round(grid.length / COLS)): boolean {
  const at = (x: number, y: number): boolean =>
    x >= 0 && x < COLS && y >= 0 && y < ROWS ? grid[y * COLS + x] : false;

  for (let y0 = 0; y0 <= ROWS - 3; y0++) {
    for (let x0 = 0; x0 <= COLS - 3; x0++) {
      mask: for (const m of GLIDER_MASKS) {
        for (let y = 0; y < 3; y++)
          for (let x = 0; x < 3; x++)
            if (at(x0 + x, y0 + y) !== m[y * 3 + x]) continue mask;
        // Core matches — the one-cell ring around it must be dead.
        for (let x = -1; x <= 3; x++)
          if (at(x0 + x, y0 - 1) || at(x0 + x, y0 + 3)) continue mask;
        for (let y = 0; y < 3; y++)
          if (at(x0 - 1, y0 + y) || at(x0 + 3, y0 + y)) continue mask;
        return true;
      }
    }
  }
  return false;
}

/** Edited by hand: whatever it had worked out about itself no longer holds. */
function edited(state: GameState, grid: Grid): GameState {
  return {
    ...state, grid, ages: grid.map((on, i) => (on ? Math.max(1, state.ages[i]) : state.ages[i] > 0 ? FADE : state.ages[i])),
    counts: [...state.counts.slice(0, -1), population(grid)], seen: [fingerprint(grid)], settled: null, untouched: state.generation === 0,
  };
}

function stepOnce(state: GameState): GameState {
  const grid = step(state.grid, state.cols, state.rows, state.wrap);
  const generation = state.generation + 1;
  const count = population(grid);
  const print = fingerprint(grid);
  let settled = state.settled;
  if (!settled) {
    const back = state.seen.lastIndexOf(print);
    if (back >= 0) settled = { at: generation - (state.seen.length - back), period: state.seen.length - back };
  }
  return {
    ...state, grid, generation, settled,
    ages: grid.map((on, i) => (on ? (state.grid[i] ? Math.min(state.ages[i] + 1, 999) : 1) : state.grid[i] ? -1 : Math.max(FADE, state.ages[i] - 1))),
    counts: [...state.counts, count].slice(-KEEP_COUNTS), seen: [...state.seen, print].slice(-LONGEST_LOOP),
    start: state.generation === 0 ? state.grid : state.start,
    // A colony that dies out stops the clock.
    running: count > 0 && state.running,
  };
}

export function reducer(state: GameState, action: Action): GameState {
  switch (action.type) {
    case "LOAD":
      return { ...action.state, running: false };
    case "PAINT": {
      if (action.index < 0 || action.index >= state.grid.length || state.grid[action.index] === action.alive) return state;
      const grid = state.grid.slice();
      grid[action.index] = action.alive;
      return edited(state, grid);
    }
    case "STAMP": {
      const grid = state.grid.slice();
      for (const i of footprint(action.pattern, action.col, action.row, state.cols, state.rows)) grid[i] = true;
      return edited(state, grid);
    }
    case "STEP": {
      let next = state;
      for (let i = 0; i < (action.times ?? 1); i++) next = stepOnce(next);
      return next;
    }
    case "PLAY":
      return population(state.grid) > 0 ? { ...state, running: true } : state;
    case "PAUSE":
      return { ...state, running: false };
    case "REWIND":
      return state.start ? createWorld(state.cols, state.rows, state.wrap, state.start) : state;
    case "CLEAR":
      return createWorld(state.cols, state.rows, state.wrap);
    case "WRAP":
      return { ...state, wrap: action.wrap, seen: [], settled: null, untouched: state.generation === 0 };
    case "SCATTER": {
      const rng = action.rng ?? Math.random;
      return createWorld(state.cols, state.rows, state.wrap, state.grid.map(() => rng() < (action.density ?? 0.28)));
    }
    default:
      return state;
  }
}
