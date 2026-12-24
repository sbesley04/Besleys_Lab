// Pure-logic tests for the Tetris engine. No test framework needed:
//   node --experimental-strip-types app/games/tetris/engine.test.ts
// Exits non-zero if any assertion fails.
import {
  reducer,
  createInitialState,
  renderBoard,
  cellsFor,
  gravityIntervalMs,
  ghostPiece,
  bag,
  SPRINT_LINES,
  COLS,
  ROWS,
  type GameState,
} from "./engine.ts";

let pass = 0;
let fail = 0;
function check(name: string, cond: boolean) {
  if (cond) pass++;
  else {
    fail++;
    console.log("FAIL:", name);
  }
}

// --- setup / movement ---
let s = createInitialState();
check("board dimensions", s.board.length === ROWS && s.board[0].length === COLS);
check("starts idle", s.status === "idle");

s = reducer(s, { type: "START" });
check("running after start", s.status === "running" && s.piece !== null);

let left = s;
for (let i = 0; i < 20; i++) left = reducer(left, { type: "MOVE", dir: -1 });
check("stops at left wall", cellsFor(left.piece!).every(([, c]) => c >= 0));

let right = s;
for (let i = 0; i < 20; i++) right = reducer(right, { type: "MOVE", dir: 1 });
check("stops at right wall", cellsFor(right.piece!).every(([, c]) => c < COLS));

// --- hard drop locks + spawns ---
const dropped = reducer(s, { type: "HARD_DROP" });
check("hard drop locks 4 cells", dropped.board.flat().filter((x) => x !== null).length === 4);
check("hard drop spawns next", dropped.piece !== null && dropped.status === "running");
check("hard drop awards points", dropped.score > 0);

// --- rotation ---
let t = { ...createInitialState(), next: "T" as const };
t = reducer(t, { type: "START" });
check("rotate advances state", reducer(t, { type: "ROTATE" }).piece!.rotation !== t.piece!.rotation);

// --- line clear ---
// Fill the bottom row except column 9, then drop a vertical I into column 9.
// Vertical I (rotation 1) sits at column offset 2, so origin col = 9 - 2 = 7.
const board = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
for (let c = 0; c < COLS - 1; c++) board[ROWS - 1][c] = "O";
const lc = {
  ...createInitialState(),
  board,
  piece: { key: "I", rotation: 1, row: ROWS - 4, col: 7 },
  status: "running",
  next: "O",
} as GameState;
const afterClear = reducer(lc, { type: "HARD_DROP" });
check("clears a completed line", afterClear.lines === 1 && afterClear.score >= 100);

// --- ghost piece ---
const g0 = { ...createInitialState(), piece: { key: "O", rotation: 0, row: 0, col: 3 }, status: "running" } as GameState;
const ghost = ghostPiece(g0)!;
const ghostDropped = reducer(g0, { type: "HARD_DROP" });
check("ghost sits where a hard drop lands", cellsFor(ghost).every(([r, c]) => ghostDropped.board[r][c] === "O"));
check("ghost reaches the floor on an empty board", Math.max(...cellsFor(ghost).map(([r]) => r)) === ROWS - 1);

// --- misc ---
check("gravity speeds up by level", gravityIntervalMs(1) > gravityIntervalMs(5));
check("renderBoard merges active piece", renderBoard(s).flat().filter((x) => x !== null).length === 4);

// --- the bag ---
const seen: string[] = [];
let b = reducer(createInitialState(), { type: "START" });
for (let i = 0; i < 70; i++) {
  seen.push(b.piece!.key);
  // Take the piece off the top without ever filling the board.
  b = { ...reducer({ ...b, board: createInitialState().board }, { type: "HARD_DROP" }), status: "running" };
}
check("every seven pieces are the seven shapes", Array.from({ length: 10 }, (_, i) => new Set(seen.slice(i * 7, i * 7 + 7)).size).every((n) => n === 7));
check("the queue always has four to show", (b.queue?.length ?? 0) >= 4);
check("a bag is all seven", new Set(bag()).size === 7);

// --- hold ---
const h1 = reducer({ ...createInitialState(), next: "T", queue: ["I", "O", "S", "Z", "J"] }, { type: "START" });
const h2 = reducer(h1, { type: "HOLD" });
check("hold puts the piece away and brings in the next", h2.held === "T" && h2.piece!.key === "I");
check("hold works once per piece", reducer(h2, { type: "HOLD" }) === h2);
const h3 = reducer(reducer(h2, { type: "HARD_DROP" }), { type: "HOLD" });
check("hold again swaps them", h3.piece!.key === "T" && h3.held === "O" && h3.piece!.row === 0);
check("a swap doesn't use up the queue", h3.next === "S");

// --- setting ---
const floor = { ...createInitialState(), piece: { key: "O", rotation: 0, row: ROWS - 2, col: 3 }, status: "running" } as GameState;
const rest = reducer(floor, { type: "TICK" });
check("a piece rests before it sets", rest.landed === true && rest.piece!.key === "O");
check("and sets on the next tick", reducer(rest, { type: "TICK" }).board[ROWS - 1][4] === "O");
check("sliding buys time", reducer(rest, { type: "MOVE", dir: 1 }).landed === false);
let stall = rest;
for (let i = 0; i < 40; i++) stall = reducer(reducer(stall, { type: "MOVE", dir: i % 2 ? 1 : -1 }), { type: "TICK" });
check("but not forever", stall.board.flat().some((c) => c !== null));

// --- turning ---
check("turns both ways", reducer(t, { type: "ROTATE", turn: -1 }).piece!.rotation === 3);
const flat = { ...floor, piece: { key: "I", rotation: 0, row: ROWS - 2, col: 3 } } as GameState;
check("the long piece can stand up off the floor", reducer(flat, { type: "ROTATE" }).piece!.rotation === 1);

// --- scoring ---
const well = (rows: number) => createInitialState().board.map((row, r) => row.map((_, c) => (r >= ROWS - rows && c < COLS - 1 ? "O" : null))) as GameState["board"];
const stand = { key: "I", rotation: 1, row: ROWS - 4, col: 7 };
const four = reducer({ ...createInitialState(), board: well(4), piece: stand, status: "running" } as GameState, { type: "HARD_DROP" });
check("four at once is a Tetris", four.lines === 4 && four.score === 800 && four.clear?.label === "Tetris" && four.clear.rows.length === 4);
const again = reducer({ ...four, board: well(4), piece: stand } as GameState, { type: "HARD_DROP" });
check("a second one is worth more", again.score - four.score > 800);
check("starting high doesn't lower the level", reducer({ ...createInitialState(), board: well(1), piece: stand, startLevel: 5, level: 5, status: "running" } as GameState, { type: "HARD_DROP" }).level === 5);

// --- sprint ---
const sprint = reducer({ ...createInitialState(), mode: "sprint", lines: SPRINT_LINES - 1, board: well(1), piece: stand, status: "running" } as GameState, { type: "HARD_DROP" });
check("a sprint ends at forty lines", sprint.status === "won" && sprint.lines === SPRINT_LINES);

// --- saves from before any of this ---
const old = { board: well(1), piece: stand, next: "O", score: 120, lines: 12, level: 2, status: "running" } as GameState;
const loaded = reducer(old, { type: "LOAD", state: old });
check("an old save loads paused and whole", loaded.status === "paused" && loaded.score === 120 && loaded.queue!.length >= 4);
check("and plays on", reducer({ ...loaded, status: "running" }, { type: "HARD_DROP" }).lines === 13);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
