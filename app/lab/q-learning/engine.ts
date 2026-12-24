// ---------------------------------------------------------------------------
// Learning to cross a room by trial and error. No React.
//
// The robot has no map and no rules. It keeps one number for every move from
// every square: how well things tend to go after making it. Each step nudges
// that number toward what just happened plus what it expects next.
//
//     Q(s,a) ← Q(s,a) + α [ reward + γ·(what comes next) − Q(s,a) ]
//
// "What comes next" is the only thing the two methods disagree on. Q-learning
// uses the best move it knows from there. SARSA uses the one it will really
// make, wandering included.
// ---------------------------------------------------------------------------

export type Move = 0 | 1 | 2 | 3; // up, right, down, left
const WAY: readonly (readonly [number, number])[] = [[0, -1], [1, 0], [0, 1], [-1, 0]];

export const COLS = 10;
export const ROWS = 6;
/** Floor, wall, pit, the flag, and a little flag worth a third as much. */
export type Cell = "." | "#" | "X" | "G" | "g";
export interface Room { cells: Cell[]; start: number }

export const REWARD = { G: 1, g: 0.3, X: -1, step: -0.02 } as const;
export const LIMIT = 150;

const room = (...rows: string[]): Room => {
  const all = rows.join("");
  return { start: all.indexOf("S"), cells: [...all].map((c) => (c === "S" ? "." : c) as Cell) };
};

export const ROOMS = {
  rooms: room(
    "S..#......",
    "...#..XX..",
    ".#....X...",
    ".#.###..#.",
    "...#....#.",
    "..X..X..#G"),
  cliff: room(
    "..........",
    "..........",
    "..........",
    "..........",
    "..........",
    "SXXXXXXXXG"),
  // The little flag is so close that it only finds the other by wandering a lot.
  flags: room(
    "...##.....",
    "...##.....",
    ".g.S......",
    "........G.",
    "..........",
    "...###...."),
} as const satisfies Record<string, Room>;
export type RoomName = keyof typeof ROOMS;

export const blank = (): Room => ({ start: COLS * 2 + 1, cells: Array.from({ length: COLS * ROWS }, (_, i): Cell => (i === COLS * 3 - 2 ? "G" : ".")) });

export const over = (r: Room, s: number) => r.cells[s] === "G" || r.cells[s] === "g" || r.cells[s] === "X";

/** Where a move lands. Walls and edges leave you where you were. */
export function land(r: Room, s: number, a: Move): number {
  const x = (s % COLS) + WAY[a][0];
  const y = Math.floor(s / COLS) + WAY[a][1];
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return s;
  return r.cells[y * COLS + x] === "#" ? s : y * COLS + x;
}

export type Method = "q" | "sarsa";
export interface Habits {
  method: Method;
  /** How often it wanders instead of doing what it thinks best. */
  explore: number;
  /** How far each surprise moves its estimate. */
  rate: number;
  /** What a reward one step later is worth now. */
  patience: number;
  /** How often the floor sends it sideways. */
  slip: number;
}

export interface Try { reward: number; steps: number; end: Cell }
export interface Robot {
  q: number[][];
  at: number;
  /** The move it has already decided on. */
  next: Move | null;
  /** Where it has been this try. */
  trail: number[];
  reward: number;
  tries: Try[];
  count: number;
}

export const newRobot = (r: Room): Robot => ({ q: r.cells.map(() => [0, 0, 0, 0]), at: r.start, next: null, trail: [r.start], reward: 0, tries: [], count: 0 });

export function best(row: readonly number[], rng?: () => number): Move {
  const top = Math.max(...row);
  const ties = ([0, 1, 2, 3] as Move[]).filter((a) => row[a] === top);
  // Broken at random while it's learning, so it doesn't always drift one way.
  return ties[rng ? Math.floor(rng() * ties.length) : 0];
}
const choose = (row: number[], h: Habits, rng: () => number): Move => (rng() < h.explore ? (Math.floor(rng() * 4) as Move) : best(row, rng));

/** Carry on for this many steps, or until this many tries have ended. */
export function learn(robot: Robot, r: Room, h: Habits, rng: () => number, limit: { steps?: number; tries?: number }): Robot {
  const { steps = Infinity, tries = Infinity } = limit;
  const me: Robot = { ...robot, q: robot.q.map((row) => row.slice()), trail: robot.trail.slice(), tries: robot.tries.slice() };
  let ended = 0;
  for (let n = 0; n < steps && ended < tries; n++) {
    const s = me.at;
    const a = me.next ?? choose(me.q[s], h, rng);
    // On a slippery floor it sometimes goes left or right of where it meant.
    const way = rng() < h.slip ? (((a + (rng() < 0.5 ? 1 : 3)) % 4) as Move) : a;
    const s2 = land(r, s, way);
    const cell = r.cells[s2];
    const done = over(r, s2);
    const reward = done ? REWARD[cell as "G" | "g" | "X"] : REWARD.step;
    const a2 = done ? null : choose(me.q[s2], h, rng);
    const after = a2 === null ? 0 : h.method === "sarsa" ? me.q[s2][a2] : Math.max(...me.q[s2]);
    me.q[s][a] += h.rate * (reward + h.patience * after - me.q[s][a]);
    me.reward += reward;
    me.trail.push(s2);
    if (done || me.trail.length > LIMIT) {
      me.tries.push({ reward: me.reward, steps: me.trail.length - 1, end: cell });
      me.count++;
      me.at = r.start; me.next = null; me.trail = [r.start]; me.reward = 0;
      ended++;
    } else {
      me.at = s2;
      // SARSA must do what it said it would. Q-learning may think again.
      me.next = h.method === "sarsa" ? a2 : null;
    }
  }
  if (me.tries.length > 2000) me.tries = me.tries.slice(-2000);
  return me;
}

/** What it would do now with no wandering and a dry floor. */
export function plan(robot: Robot, r: Room): { path: number[]; end: Cell | null } {
  const path = [r.start];
  const seen = new Set(path);
  let s = r.start;
  while (!over(r, s)) {
    const row = robot.q[s];
    if (row.every((v) => v === 0)) return { path, end: null };
    s = land(r, s, best(row));
    // Going round in a circle means it has no plan yet.
    if (seen.has(s)) return { path, end: null };
    seen.add(s);
    path.push(s);
  }
  return { path, end: r.cells[s] };
}

/** The fewest steps to the big flag, or null if there's no way there. */
export function shortest(r: Room): number | null {
  let edge = [r.start];
  const seen = new Set(edge);
  for (let n = 0; edge.length; n++) {
    if (edge.some((s) => r.cells[s] === "G")) return n;
    const next: number[] = [];
    for (const s of edge) {
      if (over(r, s)) continue;
      for (const a of [0, 1, 2, 3] as Move[]) { const t = land(r, s, a); if (!seen.has(t)) { seen.add(t); next.push(t); } }
    }
    edge = next;
  }
  return null;
}

/** How often the last `window` tries reached the big flag. */
export function success(robot: Robot, window = 25): number {
  const last = robot.tries.slice(-window);
  return last.length ? last.filter((t) => t.end === "G").length / last.length : 0;
}
