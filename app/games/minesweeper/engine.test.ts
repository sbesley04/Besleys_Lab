// Pure-logic tests for the Minesweeper and evolution engines. Run with:
//   npm run test:minesweeper   (node --experimental-strip-types)
import {
  createBoard, seedMines, reveal, toggleFlag, chord, neighbors, isWon,
  minesRemaining, progress, LEVELS, LEVELS_BY_KEY, type Board,
  deduce, seedFair, workThrough, clicksNeeded, dailyBoard, DAILY,
} from "./engine.ts";
import {
  createWorld, stepWorld, nextGeneration, runGeneration, energyCost,
  averageTraits, DEFAULT_PARAMS, TICKS_PER_GENERATION,
  GOALS, PLACES, familiesLeft, placeOf, reached,
} from "../evolution/engine.ts";

let fail = 0;
const ok = (c: boolean, n: string) => { if (!c) { fail++; console.log("FAIL:", n); } };

function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

// ---------- MINESWEEPER ----------
const beginner = LEVELS_BY_KEY.get("beginner")!;
let b = createBoard(beginner);
ok(b.cells.length === 81, "beginner board is 9x9");
ok(b.status === "idle" && !b.seeded, "board starts idle and unseeded");
ok(b.cells.every((c) => c.state === "hidden" && !c.mine), "board starts empty and hidden");
ok(minesRemaining(b) === 10, "mine counter starts at the mine count");

// Neighbors: corner has 3, edge 5, middle 8.
ok(neighbors(b, 0).length === 3, "corner cell has 3 neighbors");
ok(neighbors(b, 4).length === 5, "edge cell has 5 neighbors");
ok(neighbors(b, 40).length === 8, "middle cell has 8 neighbors");

// First click is always safe, and so is its whole neighbourhood.
for (let seed = 1; seed <= 25; seed++) {
  const fresh = createBoard(beginner);
  const opened = reveal(fresh, 40, seeded(seed));
  ok(!opened.cells[40].mine, `first click is never a mine (seed ${seed})`);
  ok(opened.status !== "lost", `first click never loses (seed ${seed})`);
  const safeZone = [40, ...neighbors(fresh, 40)];
  ok(safeZone.every((i) => !opened.cells[i].mine), `first-click neighbourhood is clear (seed ${seed})`);
  ok(opened.cells.filter((c) => c.mine).length === 10, `exactly 10 mines placed (seed ${seed})`);
}

// Finishing flags every mine for you, so who flagged them has to be remembered.
{
  const start = reveal(createBoard(beginner), 40, seeded(5));
  const finish = (from: Board) => from.cells.reduce((at, c, i) => (c.mine ? at : reveal(at, i)), from);
  const flagged = (skip = 0) => start.cells.reduce((at, c, i) => (c.mine && skip-- <= 0 ? toggleFlag(at, i) : at), start);
  const [none, most, all] = [finish(start), finish(flagged(1)), finish(flagged())];
  ok([none, most, all].every((d) => d.status === "won" && d.cells.every((c) => !c.mine || c.state === "flagged")), "every mine is flagged at the end");
  ok(!none.mapped && !most.mapped && all.mapped === true, "but only your own flags count as mapping it");
}

// Adjacency counts agree with the actual mine layout.
const seededBoard = seedMines(createBoard(beginner), 40, seeded(3));
let adjacencyOk = true;
seededBoard.cells.forEach((c, i) => {
  const actual = neighbors(seededBoard, i).filter((n) => seededBoard.cells[n].mine).length;
  if (c.adjacent !== actual) adjacencyOk = false;
});
ok(adjacencyOk, "adjacent counts match the mine layout");

// Flood fill: revealing a zero opens a region larger than one cell.
const zeroIdx = seededBoard.cells.findIndex((c) => !c.mine && c.adjacent === 0);
if (zeroIdx >= 0) {
  const flooded = reveal(seededBoard, zeroIdx, seeded(3));
  const openedCount = flooded.cells.filter((c) => c.state === "revealed").length;
  ok(openedCount > 1, "revealing a zero floods outward");
  ok(flooded.cells.every((c) => !(c.state === "revealed" && c.mine)), "flood never reveals a mine");
}

// Flags: toggle on/off, block reveals, and move the counter.
let flagged = toggleFlag(seededBoard, 0);
ok(flagged.cells[0].state === "flagged", "flag toggles on");
ok(minesRemaining(flagged) === 9, "flag decrements the counter");
ok(toggleFlag(flagged, 0).cells[0].state === "hidden", "flag toggles off");
ok(reveal(flagged, 0, seeded(1)).cells[0].state === "flagged", "flagged cells resist reveal");

// Hitting a mine loses and exposes the rest.
const mineIdx = seededBoard.cells.findIndex((c) => c.mine);
const lost = reveal(seededBoard, mineIdx, seeded(3));
ok(lost.status === "lost", "revealing a mine loses");
ok(lost.detonated === mineIdx, "the detonated cell is recorded");
ok(lost.cells.filter((c) => c.mine && c.state === "revealed").length === 10, "all mines shown on loss");
ok(reveal(lost, 0, seeded(3)) === lost, "a finished board ignores further reveals");

// Winning: reveal every safe cell.
let winBoard: Board = seedMines(createBoard(beginner), 40, seeded(8));
for (let i = 0; i < winBoard.cells.length; i++) {
  if (!winBoard.cells[i].mine) winBoard = reveal(winBoard, i, seeded(8));
}
ok(winBoard.status === "won", "revealing every safe cell wins");
ok(isWon(winBoard), "isWon agrees");
ok(winBoard.cells.filter((c) => c.state === "flagged").length === 10, "win auto-flags the mines");
ok(progress(winBoard) === 1, "progress reaches 1 on a win");

// Chording: only fires when flags match the number, and can lose the game.
let chordBoard = seedMines(createBoard(beginner), 40, seeded(15));
const numIdx = chordBoard.cells.findIndex((c) => !c.mine && c.adjacent === 1);
if (numIdx >= 0) {
  chordBoard = reveal(chordBoard, numIdx, seeded(15));
  const before = chordBoard.cells.filter((c) => c.state === "revealed").length;
  ok(chord(chordBoard, numIdx, seeded(15)) === chordBoard, "chording without enough flags does nothing");
  const mineNeighbor = neighbors(chordBoard, numIdx).find((n) => chordBoard.cells[n].mine)!;
  const withFlag = toggleFlag(chordBoard, mineNeighbor);
  const chorded = chord(withFlag, numIdx, seeded(15));
  ok(chorded.cells.filter((c) => c.state === "revealed").length > before, "correct chord opens neighbours");
  ok(chorded.status !== "lost", "correct chord is safe");
  // Wrong flag → chording detonates.
  const safeNeighbor = neighbors(chordBoard, numIdx).find((n) => !chordBoard.cells[n].mine && chordBoard.cells[n].state === "hidden");
  if (safeNeighbor !== undefined) {
    const badFlag = toggleFlag(chordBoard, safeNeighbor);
    ok(chord(badFlag, numIdx, seeded(15)).status === "lost", "chording on a wrong flag loses");
  }
}
ok(LEVELS.length === 3 && LEVELS[2].mines === 99, "expert level has 99 mines");

// ---------- WORKING IT OUT ----------
// What deduce says is safe is safe, and what it says is a mine is a mine.
{
  let honest = true;
  let guessless = 0;
  for (let k = 0; k < 40; k++) {
    const rng = seeded(900 + k);
    const level = LEVELS[k % 2];
    const start = Math.floor(rng() * level.cols * level.rows);
    let open = reveal(createBoard(level), start, rng);
    for (let turn = 0; turn < 200 && open.status === "playing"; turn++) {
      const { safe, mines } = deduce(open);
      if (safe.some((i) => open.cells[i].mine) || mines.some((i) => !open.cells[i].mine)) honest = false;
      if (safe.length === 0) break;
      open = reveal(open, safe[0], rng);
    }
    const fair = seedFair(createBoard(level), start, rng);
    if (workThrough(fair, start).status === "won") guessless++;
    ok(fair.cells.filter((c) => c.mine).length === level.mines, `a fair board still has all its mines (${k})`);
    ok(!fair.cells[start].mine && fair.cells[start].adjacent === 0, `a fair board opens clear (${k})`);
    ok(fair.cells.every((c, i) => c.adjacent === neighbors(fair, i).filter((n) => fair.cells[n].mine).length), `fair numbers are right (${k})`);
  }
  ok(honest, "deduce never says anything untrue");
  ok(guessless === 40, "fair boards never need a guess");
}
{
  const expert = LEVELS_BY_KEY.get("expert")!;
  const fair = seedFair(createBoard(expert), 200, seeded(7));
  ok(workThrough(fair, 200).status === "won", "nor does a fair expert board");
  const n = clicksNeeded(fair);
  ok(n > 0 && n <= expert.cols * expert.rows - expert.mines, "the fewest clicks is a sensible number");
}
{
  const a = dailyBoard(seeded(5));
  const b2 = dailyBoard(seeded(5));
  ok(JSON.stringify(a) === JSON.stringify(b2), "today's board is the same for everyone");
  ok(a.status === "playing" && progress(a) > 0, "today's board starts open");
  ok(a.cells.filter((c) => c.mine).length === DAILY.mines, "today's board has all its mines");
}

// ---------- EVOLUTION ----------
const erng = seeded(4);
let w = createWorld(DEFAULT_PARAMS, 12, erng);
ok(w.creatures.length === 12, "world starts with the requested population");
ok(w.food.length === DEFAULT_PARAMS.foodCount, "food is scattered");
ok(w.creatures.every((c) => c.traits.speed === 1 && c.traits.size === 1), "founders are unmutated");
ok(w.generation === 1 && w.history.length === 0, "world starts at generation 1");

// Energy cost rises steeply with size and speed — the tradeoff that drives it.
ok(energyCost({ speed: 2, size: 1, sense: 1 }) > energyCost({ speed: 1, size: 1, sense: 1 }), "faster costs more");
ok(energyCost({ speed: 1, size: 2, sense: 1 }) > energyCost({ speed: 1, size: 1, sense: 1 }), "bigger costs more");
// Doubling speed should roughly quadruple the movement term (v²), so the cost
// grows far faster than the trait itself.
const base1 = energyCost({ speed: 1, size: 1, sense: 0 });
const base2 = energyCost({ speed: 2, size: 1, sense: 0 });
ok(base2 >= 3.9 * base1, "speed cost is superlinear (≈v²)");
const big2 = energyCost({ speed: 1, size: 2, sense: 0 });
ok(big2 >= 7.9 * base1, "size cost is cubic");

// Ticking moves creatures and consumes food.
let ticked = w;
for (let i = 0; i < 40; i++) ticked = stepWorld(ticked, erng);
ok(ticked.tick === 40, "ticks accumulate");
ok(ticked.creatures.some((c, i) => c.x !== w.creatures[i].x || c.y !== w.creatures[i].y), "creatures move");
ok(ticked.food.some((f) => f.eaten), "some food gets eaten");
ok(
  ticked.creatures.every((c) => c.x >= 0 && c.x <= DEFAULT_PARAMS.fieldSize && c.y >= 0 && c.y <= DEFAULT_PARAMS.fieldSize),
  "creatures stay inside the field",
);

// Generations: survivors carry over, records accumulate.
let gen2 = nextGeneration(ticked, erng);
ok(gen2.generation === 2, "generation advances");
ok(gen2.history.length === 1, "a record is written per generation");
ok(gen2.tick === 0, "tick resets each generation");
ok(gen2.food.every((f) => !f.eaten), "food is replenished");
ok(gen2.creatures.every((c) => c.eaten === 0 && c.alive), "next generation starts fresh");

// Selection actually shifts traits over many generations with plentiful food.
let evo = createWorld({ ...DEFAULT_PARAMS, foodCount: 90, mutationRate: 0.18 }, 16, seeded(21));
for (let g = 0; g < 25 && !evo.extinct; g++) evo = runGeneration(evo, seeded(100 + g));
ok(evo.generation > 1, "simulation advances through generations");
ok(evo.history.length >= 1, "history records generations");
if (!evo.extinct) {
  const avg = averageTraits(evo.creatures);
  ok(avg.speed > 0 && avg.size > 0 && avg.sense > 0, "traits stay positive");
  ok(avg.speed <= 3 && avg.size <= 3 && avg.sense <= 3, "traits stay clamped in range");
  ok(evo.creatures.every((c) => c.traits.speed >= 0.25), "traits never collapse to zero");
}

// Starvation: no food at all must lead to extinction, not an infinite loop.
let starve = createWorld({ ...DEFAULT_PARAMS, foodCount: 0 }, 10, seeded(2));
for (let g = 0; g < 5 && !starve.extinct; g++) starve = runGeneration(starve, seeded(300 + g));
ok(starve.extinct, "no food leads to extinction");
ok(starve.creatures.length === 0, "extinct world has no creatures");

// Population is capped so the sim can't explode.
let boom = createWorld({ ...DEFAULT_PARAMS, foodCount: 400 }, 40, seeded(6));
for (let g = 0; g < 12; g++) boom = runGeneration(boom, seeded(400 + g));
ok(boom.creatures.length <= 220, "population stays under the cap");
ok(TICKS_PER_GENERATION > 0, "generation length is positive");

{
  // Every goal on the page can be bred somewhere on the page.
  const breed = (place: string, goal: string, within: number) => {
    const rng = seeded(41);
    let w = createWorld({ ...DEFAULT_PARAMS, mutationRate: 0.25, ...PLACES.find((p) => p.id === place)!.set }, 12, rng);
    const g = GOALS.find((x) => x.id === goal)!;
    while (w.generation < within && !w.extinct && !reached(g, w)) w = runGeneration(w, rng);
    ok(reached(g, w), `${goal} can be bred in ${place} within ${within} generations (got ${g.now(w).toFixed(2)} by ${w.generation})`);
    return w;
  };
  const fast = breed("meadow", "fast", 60);
  ok(familiesLeft(fast) < 12, "some families die out along the way");
  ok(fast.creatures.some((c) => (c.children ?? 0) > 0) && fast.creatures.every((c) => c.family !== undefined), "children belong to a family");
  breed("hunters", "big", 60);
  breed("winter", "tiny", 60);
  breed("famine", "keen", 90);
  ok(placeOf(DEFAULT_PARAMS) === "meadow" && placeOf({ ...DEFAULT_PARAMS, foodCount: 3 }) === "own", "a place is known by its settings");
}

console.log(fail === 0 ? "\nALL MINESWEEPER + EVOLUTION TESTS PASSED" : `\n${fail} failed`);
process.exit(fail ? 1 : 0);
