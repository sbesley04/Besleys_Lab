// ---------------------------------------------------------------------------
// Tetris engine: pure logic, no React, consumed by Tetris.tsx via useReducer.
// The board is 10 wide by 20 tall.
//
// Pieces come out of a bag: all seven, shuffled, then all seven again, so the
// long one is never more than twelve pieces away. A piece that touches down
// can still be slid for a moment before it sets.
//
// Fields added since the first saves are optional, and LOAD fills them in.
// ---------------------------------------------------------------------------

export const COLS = 10;
export const ROWS = 20;

// Cell holds either null (empty) or a tetromino key, used to look up its ink tone.
export type Cell = TetrominoKey | null;
export type Board = Cell[][];

export type TetrominoKey = "I" | "O" | "T" | "S" | "Z" | "J" | "L";

// Each shape is a list of rotation states; every state is a list of [row, col]
// offsets from the piece origin. Coordinates chosen so rotation stays compact.
const SHAPES: Record<TetrominoKey, number[][][]> = {
  I: [
    [[1, 0], [1, 1], [1, 2], [1, 3]],
    [[0, 2], [1, 2], [2, 2], [3, 2]],
    [[2, 0], [2, 1], [2, 2], [2, 3]],
    [[0, 1], [1, 1], [2, 1], [3, 1]],
  ],
  O: [
    [[0, 1], [0, 2], [1, 1], [1, 2]],
  ],
  T: [
    [[0, 1], [1, 0], [1, 1], [1, 2]],
    [[0, 1], [1, 1], [1, 2], [2, 1]],
    [[1, 0], [1, 1], [1, 2], [2, 1]],
    [[0, 1], [1, 0], [1, 1], [2, 1]],
  ],
  S: [
    [[0, 1], [0, 2], [1, 0], [1, 1]],
    [[0, 1], [1, 1], [1, 2], [2, 2]],
    [[1, 1], [1, 2], [2, 0], [2, 1]],
    [[0, 0], [1, 0], [1, 1], [2, 1]],
  ],
  Z: [
    [[0, 0], [0, 1], [1, 1], [1, 2]],
    [[0, 2], [1, 1], [1, 2], [2, 1]],
    [[1, 0], [1, 1], [2, 1], [2, 2]],
    [[0, 1], [1, 0], [1, 1], [2, 0]],
  ],
  J: [
    [[0, 0], [1, 0], [1, 1], [1, 2]],
    [[0, 1], [0, 2], [1, 1], [2, 1]],
    [[1, 0], [1, 1], [1, 2], [2, 2]],
    [[0, 1], [1, 1], [2, 0], [2, 1]],
  ],
  L: [
    [[0, 2], [1, 0], [1, 1], [1, 2]],
    [[0, 1], [1, 1], [2, 1], [2, 2]],
    [[1, 0], [1, 1], [1, 2], [2, 0]],
    [[0, 0], [0, 1], [1, 1], [2, 1]],
  ],
};

const KEYS: TetrominoKey[] = ["I", "O", "T", "S", "Z", "J", "L"];

export interface Piece {
  key: TetrominoKey;
  rotation: number;
  row: number; // origin row (can be negative while entering)
  col: number; // origin col
}

/** `won` only happens in a sprint: forty lines, against the clock. */
export type Status = "idle" | "running" | "paused" | "over" | "won";
export type Mode = "marathon" | "sprint";
export const SPRINT_LINES = 40;

/** What the last cleared rows were, for the flash and the caption. */
export interface Clear {
  rows: number[];
  label: string;
  /** Goes up by one each time, so the same clear twice still replays. */
  n: number;
}

export interface GameState {
  board: Board;
  piece: Piece | null;
  next: TetrominoKey;
  /** What comes after `next`. Always at least four. */
  queue?: TetrominoKey[];
  held?: TetrominoKey | null;
  /** Swapping is allowed once per piece. */
  holdUsed?: boolean;
  mode?: Mode;
  startLevel?: number;
  /** The piece is resting on something and sets on the next tick. */
  landed?: boolean;
  /** Slides made while resting, so a piece can't be kept up forever. */
  slides?: number;
  /** Clears in a row, and whether the last one was a four. */
  combo?: number;
  lastWasFour?: boolean;
  clear?: Clear | null;
  /** Counts gravity steps. The loop waits for this to change. */
  ticks?: number;
  score: number;
  lines: number;
  level: number;
  status: Status;
}

export type Action =
  | { type: "START"; mode?: Mode; level?: number }
  | { type: "TICK" }
  | { type: "MOVE"; dir: -1 | 1 }
  | { type: "ROTATE"; turn?: 1 | -1 }
  | { type: "HOLD" }
  | { type: "SOFT_DROP" }
  | { type: "HARD_DROP" }
  | { type: "TOGGLE_PAUSE" }
  | { type: "LOAD"; state: GameState }; // restore a saved game (comes back paused)

// --- helpers ----------------------------------------------------------------

function emptyBoard(): Board {
  return Array.from({ length: ROWS }, () => Array<Cell>(COLS).fill(null));
}

/** All seven, shuffled. */
export function bag(rng: () => number = Math.random): TetrominoKey[] {
  const out = [...KEYS];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Take the next piece off the queue, topping it up from a new bag. */
function advance(state: GameState): { next: TetrominoKey; queue: TetrominoKey[] } {
  let queue = state.queue ?? [];
  if (queue.length < 5) queue = [...queue, ...bag()];
  return { next: queue[0], queue: queue.slice(1) };
}

export function cellsFor(piece: Piece): [number, number][] {
  const states = SHAPES[piece.key];
  const offsets = states[piece.rotation % states.length];
  return offsets.map(([r, c]) => [piece.row + r, piece.col + c]);
}

function collides(board: Board, piece: Piece): boolean {
  return cellsFor(piece).some(([r, c]) => {
    if (c < 0 || c >= COLS || r >= ROWS) return true; // walls / floor
    if (r < 0) return false; // still entering from the top
    return board[r][c] !== null; // overlaps a settled block
  });
}

function spawn(key: TetrominoKey): Piece {
  // Spawn fully visible at the top-center. If this position already collides
  // (board filled to the top), the caller treats it as game over.
  return { key, rotation: 0, row: 0, col: 3 };
}

function lockAndClear(board: Board, piece: Piece): { board: Board; cleared: number; rows: number[] } {
  const next = board.map((row) => row.slice());
  for (const [r, c] of cellsFor(piece)) {
    if (r >= 0 && r < ROWS && c >= 0 && c < COLS) next[r][c] = piece.key;
  }
  const kept = next.filter((row) => row.some((cell) => cell === null));
  const cleared = ROWS - kept.length;
  const rows = next.flatMap((row, r) => (row.every((cell) => cell !== null) ? [r] : []));
  const padding = Array.from({ length: cleared }, () => Array<Cell>(COLS).fill(null));
  return { board: [...padding, ...kept], cleared, rows };
}

// Standard line-clear scoring, scaled by level.
const LINE_SCORE = [0, 100, 300, 500, 800];

export function gravityIntervalMs(level: number): number {
  // Speeds up as levels climb; floored so it never gets impossible.
  return Math.max(120, 800 - (level - 1) * 70);
}

// --- reducer ----------------------------------------------------------------

export function createInitialState(rng: () => number = Math.random): GameState {
  const [next, ...queue] = bag(rng);
  return {
    board: emptyBoard(),
    piece: null,
    next,
    queue,
    held: null,
    holdUsed: false,
    mode: "marathon",
    startLevel: 1,
    landed: false,
    slides: 0,
    combo: 0,
    lastWasFour: false,
    clear: null,
    ticks: 0,
    score: 0,
    lines: 0,
    level: 1,
    status: "idle",
  };
}

const CLEAR_NAMES = ["", "Single", "Double", "Triple", "Tetris"];

/** Settle the active piece, clear lines, and bring in the next piece. */
function settle(state: GameState, piece: Piece): GameState {
  const { board, cleared, rows } = lockAndClear(state.board, piece);
  const lines = state.lines + cleared;
  const level = Math.max(state.startLevel ?? 1, Math.floor(lines / 10) + 1);

  // A four straight after a four is worth half again, and every clear after
  // the first in a row adds a little.
  const combo = cleared > 0 ? (state.combo ?? 0) + 1 : 0;
  const four = cleared === 4;
  const backToBack = four && !!state.lastWasFour;
  const gained = (LINE_SCORE[cleared] * (backToBack ? 1.5 : 1) + (combo > 1 ? 50 * (combo - 1) : 0)) * state.level;
  const label = [backToBack ? "Tetris again" : CLEAR_NAMES[cleared], combo > 1 ? `${combo} in a row` : ""].filter(Boolean).join(", ");

  const settled: GameState = {
    ...state, board, lines, level, combo,
    score: state.score + gained,
    lastWasFour: cleared > 0 ? four : state.lastWasFour,
    clear: cleared > 0 ? { rows, label, n: (state.clear?.n ?? 0) + 1 } : state.clear,
    holdUsed: false,
  };
  if (state.mode === "sprint" && lines >= SPRINT_LINES) return { ...settled, piece: null, status: "won" };
  return enter(settled, state.next, advance(state));
}

/** Put a new piece at the top. If there's no room for it, that's the game. */
function enter(state: GameState, key: TetrominoKey, line: { next: TetrominoKey; queue: TetrominoKey[] }): GameState {
  const piece = spawn(key);
  return {
    ...state, ...line, piece, landed: false, slides: 0, ticks: (state.ticks ?? 0) + 1,
    status: collides(state.board, piece) ? "over" : state.status,
  };
}

const MAX_SLIDES = 12;
/** The piece has moved: if it was resting, it gets a little longer. */
function nudge(state: GameState, piece: Piece): GameState {
  if (!state.landed) return { ...state, piece };
  const slides = (state.slides ?? 0) + 1;
  return slides > MAX_SLIDES ? { ...state, piece, slides } : { ...state, piece, slides, landed: false, ticks: (state.ticks ?? 0) + 1 };
}

export function reducer(state: GameState, action: Action): GameState {
  switch (action.type) {
    case "LOAD":
      // Come back paused so the piece doesn't drop the instant it loads, with
      // anything an older save doesn't have.
      return {
        ...createInitialState(),
        ...action.state,
        status: action.state.status === "running" ? "paused" : action.state.status,
      };

    case "START": {
      const fresh = state.status === "idle" ? state : createInitialState();
      const level = action.level ?? 1;
      return enter(
        { ...createInitialState(), mode: action.mode ?? "marathon", startLevel: level, level, status: "running" },
        fresh.next, advance(fresh),
      );
    }

    case "TOGGLE_PAUSE": {
      if (state.status === "running") return { ...state, status: "paused" };
      if (state.status === "paused") return { ...state, status: "running" };
      return state;
    }

    case "TICK":
    case "SOFT_DROP": {
      if (state.status !== "running" || !state.piece) return state;
      const moved = { ...state.piece, row: state.piece.row + 1 };
      const ticks = (state.ticks ?? 0) + 1;
      if (collides(state.board, moved)) {
        // Holding the down key shouldn't take away the moment to slide.
        if (action.type === "SOFT_DROP" && state.landed) return state;
        return state.landed ? settle(state, state.piece) : { ...state, landed: true, ticks };
      }
      const bonus = action.type === "SOFT_DROP" ? 1 : 0;
      return { ...state, piece: moved, landed: false, score: state.score + bonus, ticks };
    }

    case "MOVE": {
      if (state.status !== "running" || !state.piece) return state;
      const moved = { ...state.piece, col: state.piece.col + action.dir };
      return collides(state.board, moved) ? state : nudge(state, moved);
    }

    case "ROTATE": {
      if (state.status !== "running" || !state.piece) return state;
      const states = SHAPES[state.piece.key].length;
      const rotated = { ...state.piece, rotation: (state.piece.rotation + (action.turn ?? 1) + states) % states };
      // Try it in place, then a step or two to either side, then the same from
      // higher up, so a piece can turn against a wall, the floor, or its
      // neighbors. The long one needs two rows to stand up.
      for (const dr of state.piece.key === "I" ? [0, -1, -2] : [0, -1]) {
        for (const dc of [0, -1, 1, -2, 2]) {
          const candidate = { ...rotated, row: rotated.row + dr, col: rotated.col + dc };
          if (!collides(state.board, candidate)) return nudge(state, candidate);
        }
      }
      return state;
    }

    case "HOLD": {
      if (state.status !== "running" || !state.piece || state.holdUsed) return state;
      const out = { ...state, held: state.piece.key, holdUsed: true };
      return state.held
        ? enter(out, state.held, { next: state.next, queue: state.queue ?? [] })
        : enter(out, state.next, advance(state));
    }

    case "HARD_DROP": {
      if (state.status !== "running" || !state.piece) return state;
      const dropped = ghostPiece(state)!;
      return settle({ ...state, score: state.score + (dropped.row - state.piece.row) * 2 }, dropped);
    }

    default:
      return state;
  }
}

/** Where the active piece would land on a hard drop — drawn as a ghost so
 *  the player can aim instead of guessing. Null when there's no piece. */
export function ghostPiece(state: GameState): Piece | null {
  if (!state.piece) return null;
  let dropped = state.piece;
  while (!collides(state.board, { ...dropped, row: dropped.row + 1 })) {
    dropped = { ...dropped, row: dropped.row + 1 };
  }
  return dropped;
}

/** Merge the settled board with the active piece for rendering. */
export function renderBoard(state: GameState): Board {
  const view = state.board.map((row) => row.slice());
  if (state.piece) {
    for (const [r, c] of cellsFor(state.piece)) {
      if (r >= 0 && r < ROWS && c >= 0 && c < COLS) view[r][c] = state.piece.key;
    }
  }
  return view;
}
