// Pure-logic tests for the Snake, 2048, and Game of Life engines. Run with:
//   npm run test:games   (node --experimental-strip-types)
// Excluded from the Next build via the "**/*.test.ts" tsconfig glob.
import { reducer as snakeReducer, createInitialState as snakeInit, placeFood, COLS as SC, FIG_EVERY, FIG_SCORE, FIG_TICKS, HEDGES, type GameState as SnakeState }
  from "./snake/engine.ts";
import { snakePath } from "./snake/path.ts";
import { collapseLine, applyMove, isGameOver, reducer as g2048Reducer, createInitialState as g2048Init, sizeOf, UNDOS, type Board, type Dir as SlideDir, type GameState as G2048 }
  from "./2048/engine.ts";
import { step, emptyGrid, containsGlider, reducer as lifeReducer, createInitialState as lifeInit, createWorld, withPattern, pack, unpack, population, turned, PATTERNS, GLIDER, COLS as LC, ROWS as LR, type GameState as LifeState } from "./life/engine.ts";
import { GAME_CATEGORY_ORDER, games } from "./registry.ts";

let fail = 0;
const ok = (c: boolean, n: string) => { if (!c) { fail++; console.log("FAIL:", n); } };

// ---------- SNAKE ----------
let s = snakeInit();
s = snakeReducer(s, { type: "START" });
ok(s.status === "running", "snake starts");
// moving right one tick: head advances, length preserved (no food in front)
const len0 = s.snake.length;
let s1 = snakeReducer(s, { type: "TICK" });
ok(s1.snake[0].x === s.snake[0].x + 1, "snake head moves right");
ok(s1.snake.length === len0, "snake length preserved when not eating");
// cannot reverse into itself: facing right, press left -> ignored
const s2 = snakeReducer(s, { type: "TURN", dir: "left" });
ok(s2.pendingDir === "right", "snake ignores 180 reversal");
// Two quick turns inside one tick: both land, one tick apart.
const uTurn = snakeReducer(snakeReducer(s, { type: "TURN", dir: "up" }), { type: "TURN", dir: "left" });
ok(uTurn.pendingDir === "up" && uTurn.queuedDir === "left", "snake buffers a second turn within a tick");
const uTurn1 = snakeReducer(uTurn, { type: "TICK" });
const uTurn2 = snakeReducer(uTurn1, { type: "TICK" });
ok(uTurn1.dir === "up" && uTurn2.dir === "left" && uTurn2.status === "running", "snake plays buffered turns on consecutive ticks");
const suicide = snakeReducer(snakeReducer(s, { type: "TURN", dir: "up" }), { type: "TURN", dir: "down" });
ok(suicide.queuedDir == null, "snake won't buffer a reversal of the pending turn");
// eating grows + scores: place food directly ahead of head
let eat: SnakeState = { ...s, food: { x: s.snake[0].x + 1, y: s.snake[0].y } };
let s3 = snakeReducer(eat, { type: "TICK" });
ok(s3.snake.length === len0 + 1, "snake grows when eating");
ok(s3.score === 1, "snake scores when eating");
// wall collision -> over (drive snake to right wall)
let wall: SnakeState = { ...s, snake: [{ x: SC - 1, y: 5 }, { x: SC - 2, y: 5 }], dir: "right", pendingDir: "right" };
ok(snakeReducer(wall, { type: "TICK" }).status === "over", "snake hits wall");
// self collision -> over
let body: SnakeState = { ...s, dir: "right", pendingDir: "down",
  snake: [{x:5,y:5},{x:5,y:6},{x:4,y:6},{x:4,y:5}] };
// pendingDir down: head (5,5)->(5,6) which is occupied by segment -> over
ok(snakeReducer(body, { type: "TICK" }).status === "over", "snake bites itself");

// The open board joins its edges, and the hedges are walls.
const edge: SnakeState = { ...snakeInit("open"), status: "running", snake: [{ x: SC - 1, y: 5 }, { x: SC - 2, y: 5 }], dir: "right", pendingDir: "right" };
const round = snakeReducer(edge, { type: "TICK" });
ok(round.status === "running" && round.snake[0].x === 0 && round.snake[0].y === 5, "open snake comes back on the other side");
const start = snakeInit("hedges");
ok(HEDGES.every((h) => h.y !== start.snake[0].y), "hedges leave the snake's first row clear");
ok(new Set(HEDGES.map((h) => `${h.x},${h.y}`)).size === HEDGES.length, "no hedge is planted twice");
const bump: SnakeState = { ...start, status: "running", snake: [{ x: HEDGES[0].x, y: HEDGES[0].y - 1 }, { x: HEDGES[0].x, y: HEDGES[0].y - 2 }], dir: "down", pendingDir: "down" };
ok(snakeReducer(bump, { type: "TICK" }).status === "over", "snake hits a hedge");
for (let i = 0; i < 400; i++) {
  const p = placeFood(start.snake, Math.random, HEDGES);
  if (HEDGES.some((h) => h.x === p.x && h.y === p.y)) { ok(false, "food never lands in a hedge"); break; }
}
// The fig: comes with every fifth apple, worth three, gone if you dawdle.
const fifth: SnakeState = { ...s, eaten: FIG_EVERY - 1, food: { x: s.snake[0].x + 1, y: s.snake[0].y } };
const figged = snakeReducer(fifth, { type: "TICK" });
ok(!!figged.fig && figged.fig.left === FIG_TICKS, "a fig comes with every fifth apple");
const near: SnakeState = { ...s, food: { x: 0, y: 0 }, fig: { x: s.snake[0].x + 1, y: s.snake[0].y, left: 9 } };
const figEaten = snakeReducer(near, { type: "TICK" });
ok(figEaten.score === FIG_SCORE && figEaten.fig === null && figEaten.snake.length === len0 + 1, "a fig is worth three and makes you longer");
ok(snakeReducer({ ...near, fig: { x: 0, y: 1, left: 1 } }, { type: "TICK" }).fig === null, "a fig doesn't wait");
// A full board is a win.
const all = Array.from({ length: SC * SC }, (_, i) => { const y = Math.floor(i / SC); return { x: y % 2 ? SC - 1 - (i % SC) : i % SC, y }; });
const full: SnakeState = { ...s, snake: all.slice(1), food: all[0], dir: "left", pendingDir: "left", fig: null };
ok(snakeReducer(full, { type: "TICK" }).status === "won", "filling the board wins");
// The drawing: ends short of the new cell, and in two pieces across an edge.
const at0 = snakePath(s1, 0).head;
const at1 = snakePath(s1, 1).head;
ok(at1.x - at0.x === 1 && at1.x === s1.snake[0].x + 0.5, "the drawn head slides one cell per step");
ok((snakePath(round, 0.5).d.match(/M/g) ?? []).length === 2, "a snake across the edge is drawn in two pieces");
ok((snakePath(s1, 0.5).d.match(/M/g) ?? []).length === 1, "and otherwise in one");
// A save from before arenas and figs.
const oldSnake = { snake: s.snake, dir: "right", pendingDir: "right", food: { x: 3, y: 3 }, score: 4, status: "running" } as unknown as SnakeState;
const oldBack = snakeReducer(s, { type: "LOAD", state: oldSnake });
ok(oldBack.status === "paused" && snakeReducer({ ...oldBack, status: "running" }, { type: "TICK" }).score === 4, "an old snake save plays on");

// ---------- 2048 ----------
ok(JSON.stringify(collapseLine([2,2,0,0]).line) === JSON.stringify([4,0,0,0]), "2048 merge pair");
ok(collapseLine([2,2,0,0]).gained === 4, "2048 merge scores 4");
ok(JSON.stringify(collapseLine([2,2,2,2]).line) === JSON.stringify([4,4,0,0]), "2048 double merge");
ok(JSON.stringify(collapseLine([4,4,2,2]).line) === JSON.stringify([8,4,0,0]), "2048 mixed merge");
ok(JSON.stringify(collapseLine([2,0,2,0]).line) === JSON.stringify([4,0,0,0]), "2048 slide+merge gap");
ok(JSON.stringify(collapseLine([2,4,8,16]).line) === JSON.stringify([2,4,8,16]), "2048 no-merge stays");
// applyMove left on a full board row-major
const b: Board = [2,2,0,0, 0,0,0,0, 4,0,4,0, 0,0,0,0];
const mv = applyMove(b, "left");
ok(mv.moved === true, "2048 applyMove detects movement");
ok(mv.board[0] === 4 && mv.board[8] === 8, "2048 applyMove merges rows left");
ok(JSON.stringify(mv.merged) === JSON.stringify([0, 8]), "2048 reports which cells merged");
const spun = g2048Reducer({ board: b, score: 0, status: "playing" as const, won: false }, { type: "MOVE", dir: "left" });
ok(spun.spawned != null && spun.board[spun.spawned] > 0 && (spun.moveCount ?? 0) === 1, "2048 reports the spawned cell and counts the move");
// no movement on already-collapsed
const settled: Board = [4,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0];
ok(applyMove(settled, "left").moved === false, "2048 no move when nothing slides");
// game over detection: checkerboard full, no merges
const over: Board = [2,4,2,4, 4,2,4,2, 2,4,2,4, 4,2,4,2];
ok(isGameOver(over) === true, "2048 detects game over");
ok(isGameOver(b) === false, "2048 not over with empties");
// reducer: illegal move returns same state (no spawn)
const st = { board: settled, score: 0, status: "playing" as const, won: false };
ok(g2048Reducer(st, { type: "MOVE", dir: "left" }) === st, "2048 illegal move is a no-op");

// The tiles always say the same thing as the board.
const DIRS4: SlideDir[] = ["left", "up", "right", "down"];
let drift = "";
for (const size of [4, 5]) {
  let run: G2048 = g2048Init(Math.random, size);
  for (let i = 0; i < 600 && run.status === "playing"; i++) {
    run = g2048Reducer(run, { type: "MOVE", dir: DIRS4[Math.floor(Math.random() * 4)] });
    const live = run.tiles!.filter((t) => !t.gone);
    const drawn = Array<number>(size * size).fill(0);
    for (const t of live) drawn[t.cell] = t.v;
    if (JSON.stringify(drawn) !== JSON.stringify(run.board) || new Set(live.map((t) => t.id)).size !== live.length) drift = `${size} at move ${i}`;
  }
  ok(sizeOf(run.board) === size, `2048 keeps to ${size} across`);
}
ok(drift === "", `2048 tiles match the board ${drift}`);
// Taking moves back.
const u0 = g2048Reducer(g2048Init(), { type: "LOAD", state: { board: b, score: 12, status: "playing", won: false } });
const u1 = g2048Reducer(u0, { type: "MOVE", dir: "left" });
const u2 = g2048Reducer(u1, { type: "UNDO" });
ok(JSON.stringify(u2.board) === JSON.stringify(b) && u2.score === 12 && u2.undos === UNDOS - 1, "2048 takes a move back");
ok(g2048Reducer(u2, { type: "UNDO" }) === u2, "2048 has nothing further to take back");
let spent = u2;
for (let i = 0; i < UNDOS + 2; i++) spent = g2048Reducer(g2048Reducer(spent, { type: "MOVE", dir: i % 2 ? "right" : "left" }), { type: "UNDO" });
ok(spent.undos === 0, "2048 only takes back so many");
const stuck: G2048 = { board: over, score: 5, status: "over", won: false, undos: 1, past: [{ board: b, score: 1, won: false }] };
ok(g2048Reducer(stuck, { type: "UNDO" }).status === "playing", "2048 can take back the move that ended it");
// Taking back the merge that made 2048 can't earn it a second time.
const twoLeft = Array(16).fill(0); twoLeft[0] = twoLeft[1] = 1024;
const slideLeft = (s: G2048) => g2048Reducer(s, { type: "MOVE", dir: "left" });
const made = slideLeft(g2048Reducer(g2048Init(), { type: "LOAD", state: { board: twoLeft, score: 0, status: "playing", won: false } }));
const unmade = g2048Reducer(made, { type: "UNDO" });
ok(made.won && !unmade.board.includes(2048) && unmade.won && slideLeft(unmade).won, "2048 is only made once a game, undo or not");

// ---------- LIFE ----------
// Blinker oscillator: vertical 3 -> horizontal 3 -> vertical 3
let g = emptyGrid();
const set = (x:number,y:number) => { g[y*LC+x] = true; };
set(5,4); set(5,5); set(5,6); // vertical bar
const g1 = step(g);
// after one step should be horizontal: (4,5),(5,5),(6,5)
ok(g1[5*LC+4] && g1[5*LC+5] && g1[5*LC+6], "life blinker -> horizontal");
ok(!g1[4*LC+5] && !g1[6*LC+5], "life blinker old cells died");
const g2 = step(g1);
ok(g2[4*LC+5] && g2[5*LC+5] && g2[6*LC+5], "life blinker -> vertical (period 2)");
// Block still life: 2x2 stays
let bg = emptyGrid();
bg[2*LC+2]=true; bg[2*LC+3]=true; bg[3*LC+2]=true; bg[3*LC+3]=true;
const bs = step(bg);
ok(JSON.stringify(bs) === JSON.stringify(bg), "life block is stable");
// empty stays empty
ok(step(emptyGrid()).every((c)=>!c), "life empty stays empty");
// A dying colony stops the run.
let lone = emptyGrid();
lone[6*LC+6] = true;
const dies = lifeReducer({ ...createWorld(LC, LR, false, lone), generation: 4, running: true }, { type: "STEP" });
ok(!dies.running && dies.grid.every((c) => !c), "life pauses itself once everything dies");
const blinkerRuns = lifeReducer({ ...createWorld(LC, LR, false, g), running: true }, { type: "STEP" });
ok(blinkerRuns.running, "life keeps running while anything is alive");

// Glider detection: canonical phase, a rotated step of it, and non-gliders.
let gl = emptyGrid();
// .X. / ..X / XXX at (10,10)
gl[10*LC+11]=true; gl[11*LC+12]=true; gl[12*LC+10]=true; gl[12*LC+11]=true; gl[12*LC+12]=true;
ok(containsGlider(gl), "life glider detected");
ok(containsGlider(step(gl)), "life glider still detected next phase");
ok(!containsGlider(emptyGrid()), "life empty grid has no glider");
let blob = emptyGrid();
for (let y = 10; y < 13; y++) for (let x = 10; x < 13; x++) blob[y*LC+x] = true;
ok(!containsGlider(blob), "life 3x3 blob is not a glider");
let crowded = gl.slice();
crowded[9*LC+10] = true; // live cell in the isolation ring
ok(!containsGlider(crowded), "life crowded glider doesn't count");
let painted = lifeReducer(lifeInit(), { type: "PAINT", index: 12, alive: true });
ok(painted.grid[12], "life paint makes a cell alive");
painted = lifeReducer(painted, { type: "PAINT", index: 12, alive: false });
ok(!painted.grid[12], "life paint can erase a cell");
{
  // Every pattern does what its label says.
  const named = (id: string) => PATTERNS.find((p) => p.id === id)!;
  const run = (w: LifeState, times: number) => lifeReducer(w, { type: "STEP", times });
  const hard = withPattern(named("diehard"), 80, 54);
  ok(population(run(hard, 129).grid) > 0 && population(run(hard, 130).grid) === 0, "diehard is gone at exactly 130");
  ok(run(withPattern(named("pulsar"), 32, 24), 10).settled?.period === 3, "the pulsar beats every three");
  ok(run(withPattern(named("pentadecathlon"), 32, 24), 40).settled?.period === 15, "the pentadecathlon every fifteen");
  ok(run(withPattern(named("spaceship"), 80, 54, true), 60).settled === null && population(run(withPattern(named("spaceship"), 80, 54, true), 400).grid) === 9, "a spaceship on wrapped paper flies on forever");
  const busy = run(withPattern(named("r-pentomino"), 80, 54), 300);
  ok(!busy.settled && busy.counts.length === 301, "the r-pentomino is still busy at 300");
  const gun = run(withPattern(named("gun"), 80, 54), 60);
  ok(population(gun.grid) >= 36 + 5, "the gun has fired by 60");
  ok(containsGlider(withPattern(GLIDER, 80, 54).grid, 80, 54), "a glider is a glider on the large paper too");
  ok(turned(turned(turned(turned(named("acorn"))))).cells.join() === named("acorn").cells.join(), "four turns bring a pattern back");
  const block = run(lifeReducer(lifeReducer(createWorld(32, 24), { type: "STAMP", pattern: { id: "", name: "", does: "", cells: ["OO", "OO"] }, col: 5, row: 5 }), { type: "PLAY" }), 3);
  ok(block.settled?.at === 0 && block.settled.period === 1 && block.running, "a still life settles at once, and the clock keeps going");
  const back = lifeReducer(busy, { type: "REWIND" });
  ok(back.generation === 0 && population(back.grid) === 5, "back to the start is the drawing it began with");
  const old = unpack({ grid: gl, generation: 12, running: true });
  ok(!!old && old.cols === 32 && old.generation === 12 && population(old.grid) === 5, "a save from before there were sizes still opens");
  const again = unpack(JSON.parse(JSON.stringify(pack(gun))));
  ok(!!again && again.grid.join() === gun.grid.join() && again.generation === 60, "a kept world comes back the same");
  ok(unpack({ cols: 9000, rows: 9000, live: [] }) === null && unpack(null) === null && unpack({ grid: [true] }) === null, "nonsense isn't a world");
}

// Snake bladderfish: fish is worth 5 and food kind rerolls after eating.
let fishy: SnakeState = { ...s, food: { x: s.snake[0].x + 1, y: s.snake[0].y }, foodKind: "fish" };
let ate = snakeReducer(fishy, { type: "TICK" });
ok(ate.score === 5, "snake bladderfish scores 5");
ok(ate.foodKind === "dot" || ate.foodKind === "fish", "snake rerolls food kind");

// ---------- ARCADE CATALOGUE ----------
ok(new Set(games.map((game) => game.slug)).size === games.length, "arcade slugs are unique");
ok(games.every((game) => GAME_CATEGORY_ORDER.includes(game.category)), "every game has a visible catalogue category");

console.log(fail === 0 ? "\nALL GAME ENGINE TESTS PASSED" : `\n${fail} failed`);
process.exit(fail?1:0);
