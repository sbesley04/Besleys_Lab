// ---------------------------------------------------------------------------
// Snake engine: pure logic, no React, consumed by Snake.tsx via useReducer.
// The loop sends { type: "TICK" }.
//
// Three arenas: walls all round, open edges that come back on the other side,
// and a hedge garden. Fields added since the first saves are optional.
// ---------------------------------------------------------------------------

export const COLS = 20;
export const ROWS = 20;

export type Point = { x: number; y: number };
export type Dir = "up" | "down" | "left" | "right";
/** `won` is a full board, with nowhere left to put anything. */
export type Status = "idle" | "running" | "paused" | "over" | "won";
export type Arena = "walled" | "open" | "hedges";

/** Walls inside the garden: four corners and two beds. The middle rows, where
 *  the snake starts, are clear. */
export const HEDGES: Point[] = (() => {
  const out: Point[] = [];
  for (const [cx, sx] of [[4, 1], [15, -1]]) {
    for (const [cy, sy] of [[4, 1], [15, -1]]) {
      for (let i = 0; i < 4; i++) out.push({ x: cx + i * sx, y: cy });
      for (let i = 1; i < 4; i++) out.push({ x: cx, y: cy + i * sy });
    }
  }
  for (const y of [1, 18]) for (let x = 9; x <= 10; x++) out.push({ x, y });
  return out;
})();
export const hedgesIn = (arena: Arena | undefined): Point[] => (arena === "hedges" ? HEDGES : []);

export interface GameState {
  snake: Point[]; // head is index 0
  dir: Dir; // current heading
  pendingDir: Dir; // next heading, applied on TICK (prevents mid-tick reversal)
  /** A second turn typed within the same tick, applied on the tick after.
   *  Optional so saves from before it existed still load. */
  queuedDir?: Dir | null;
  food: Point;
  /** Almost always a rust dot — but 1 in 50 is a bladderfish worth 5. */
  foodKind: FoodKind;
  arena?: Arena;
  /** A fig, now and then. It's worth more, and it doesn't wait. */
  fig?: (Point & { left: number }) | null;
  /** Dots eaten, which is what brings the fig out. */
  eaten?: number;
  /** Where the tail was a tick ago, so the picture can slide. */
  wake?: Point;
  score: number;
  status: Status;
}

export type FoodKind = "dot" | "fish";
export const FISH_ODDS = 1 / 50;
export const FISH_SCORE = 5;
export const FIG_EVERY = 5;
export const FIG_TICKS = 45;
export const FIG_SCORE = 3;

export function rollFoodKind(rng: () => number = Math.random): FoodKind {
  return rng() < FISH_ODDS ? "fish" : "dot";
}

export type Action =
  | { type: "START"; arena?: Arena }
  | { type: "TICK" }
  | { type: "TURN"; dir: Dir }
  | { type: "TOGGLE_PAUSE" }
  | { type: "LOAD"; state: GameState }; // restore a saved game (comes back paused)

const DELTA: Record<Dir, Point> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

const OPPOSITE: Record<Dir, Dir> = {
  up: "down",
  down: "up",
  left: "right",
  right: "left",
};

function eq(a: Point, b: Point): boolean {
  return a.x === b.x && a.y === b.y;
}

/** A random cell with nothing on it. */
export function placeFood(snake: Point[], rng: () => number = Math.random, taken: Point[] = []): Point {
  const occupied = new Set([...snake, ...taken].map((p) => `${p.x},${p.y}`));
  const free: Point[] = [];
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (!occupied.has(`${x},${y}`)) free.push({ x, y });
    }
  }
  if (free.length === 0) return snake[0]; // the board is full
  return free[Math.floor(rng() * free.length)];
}

export function createInitialState(arena: Arena = "walled"): GameState {
  const start: Point[] = [
    { x: 8, y: 10 },
    { x: 7, y: 10 },
    { x: 6, y: 10 },
  ];
  return {
    snake: start,
    dir: "right",
    pendingDir: "right",
    queuedDir: null,
    food: { x: 14, y: 10 },
    foodKind: "dot",
    arena,
    fig: null,
    eaten: 0,
    wake: { x: 5, y: 10 },
    score: 0,
    status: "idle",
  };
}

export function reducer(state: GameState, action: Action): GameState {
  switch (action.type) {
    case "LOAD":
      // Come back paused so the snake doesn't move the instant it loads.
      // (Older saves predate foodKind — default it.)
      return {
        ...action.state,
        foodKind: action.state.foodKind ?? "dot",
        queuedDir: action.state.queuedDir ?? null,
        status: action.state.status === "running" ? "paused" : action.state.status,
      };

    case "START":
      return { ...createInitialState(action.arena ?? state.arena), status: "running" };

    case "TOGGLE_PAUSE":
      if (state.status === "running") return { ...state, status: "paused" };
      if (state.status === "paused") return { ...state, status: "running" };
      return state;

    case "TURN": {
      if (state.status !== "running") return state;
      // A turn is already waiting for this tick: buffer one more behind it.
      // Checking the second key against the old heading used to swallow a
      // quick "up, left" as a reversal, so tight U-turns were impossible.
      if (state.pendingDir !== state.dir) {
        if (action.dir === state.pendingDir || action.dir === OPPOSITE[state.pendingDir]) return state;
        return { ...state, queuedDir: action.dir };
      }
      // Ignore reversals relative to the *committed* direction.
      if (action.dir === OPPOSITE[state.dir]) return state;
      return { ...state, pendingDir: action.dir };
    }

    case "TICK": {
      if (state.status !== "running") return state;

      const dir = state.pendingDir;
      const delta = DELTA[dir];
      const head = state.snake[0];
      const hedges = hedgesIn(state.arena);
      let next: Point = { x: head.x + delta.x, y: head.y + delta.y };

      if (state.arena === "open") {
        next = { x: (next.x + COLS) % COLS, y: (next.y + ROWS) % ROWS };
      } else if (next.x < 0 || next.x >= COLS || next.y < 0 || next.y >= ROWS) {
        return { ...state, dir, status: "over" };
      }

      const eating = eq(next, state.food);
      const eatingFig = !!state.fig && eq(next, state.fig);
      // The tail cell is vacated this tick unless we're growing, so running
      // into where the tail was is allowed when not eating.
      const wake = state.snake[state.snake.length - 1];
      const body = eating || eatingFig ? state.snake : state.snake.slice(0, -1);
      if (body.some((p) => eq(p, next)) || hedges.some((p) => eq(p, next))) {
        return { ...state, dir, status: "over" };
      }

      const snake = [next, ...body];
      const moved: GameState = { ...state, snake, wake, dir, pendingDir: state.queuedDir ?? dir, queuedDir: null };
      if (snake.length + hedges.length >= COLS * ROWS) {
        return { ...moved, score: state.score + 1, status: "won" };
      }

      if (eatingFig) return { ...moved, fig: null, score: state.score + FIG_SCORE };
      const left = (state.fig?.left ?? 0) - 1;
      const fig = state.fig && left > 0 ? { ...state.fig, left } : null;
      if (!eating) return { ...moved, fig };

      const eaten = (state.eaten ?? 0) + 1;
      const food = placeFood(snake, Math.random, fig ? [...hedges, fig] : hedges);
      const ripe = !fig && eaten % FIG_EVERY === 0 && snake.length + hedges.length < COLS * ROWS - 4;
      return {
        ...moved,
        food,
        foodKind: rollFoodKind(),
        eaten,
        fig: ripe ? { ...placeFood(snake, Math.random, [...hedges, food]), left: FIG_TICKS } : fig,
        score: state.score + (state.foodKind === "fish" ? FISH_SCORE : 1),
      };
    }

    default:
      return state;
  }
}
