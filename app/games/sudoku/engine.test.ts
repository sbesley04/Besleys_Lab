// Pure-logic tests for the sudoku engine. Run with:
//   npm run test:sudoku   (node --experimental-strip-types)
import {
  generate, generateFull, solve, solveCount, isLegal, isSolved,
  seededRng, dailySeed, streakEndingToday, currentStreak, todayString, CLUE_TARGETS, DIFFICULTIES, nextStep, needs, candidates, type Grid,
} from "./engine.ts";

let fail = 0;
const ok = (c: boolean, n: string) => { if (!c) { fail++; console.log("FAIL:", n); } };

function validComplete(g: Grid): boolean {
  if (g.length !== 81 || g.some((v) => v < 1 || v > 9)) return false;
  for (let i = 0; i < 81; i++) {
    const v = g[i];
    const t = g.slice();
    t[i] = 0;
    if (!isLegal(t, i, v)) return false;
  }
  return true;
}

// Full-grid generation is valid and seeded-deterministic.
const full = generateFull(seededRng(42));
ok(validComplete(full), "generateFull produces a valid grid");
ok(JSON.stringify(generateFull(seededRng(42))) === JSON.stringify(full), "same seed, same grid");
ok(JSON.stringify(generateFull(seededRng(43))) !== JSON.stringify(full), "different seed, different grid");

// Puzzles: unique solution, matches stated solution, near clue target.
for (const diff of ["easy", "expert"] as const) {
  const p = generate(diff, seededRng(7));
  ok(solveCount(p.puzzle, 2) === 1, `${diff} puzzle has a unique solution`);
  const solved = solve(p.puzzle);
  ok(!!solved && JSON.stringify(solved) === JSON.stringify(p.solution), `${diff} solver matches solution`);
  ok(p.clues === p.puzzle.filter((v) => v !== 0).length, `${diff} clue count is accurate`);
  ok(p.clues >= CLUE_TARGETS[diff], `${diff} has at least the target clues`);
  ok(p.puzzle.every((v, i) => v === 0 || v === p.solution[i]), `${diff} givens agree with solution`);
}
const easy = generate("easy", seededRng(9));
const expert = generate("expert", seededRng(9));
ok(easy.clues > expert.clues, "easy keeps more clues than expert");

// Daily seed is stable per date string.
ok(dailySeed("2026-07-20") === dailySeed("2026-07-20"), "daily seed stable");
ok(dailySeed("2026-07-20") !== dailySeed("2026-07-21"), "daily seed varies by day");

// isSolved.
const p = generate("easy", seededRng(3));
ok(isSolved(p.solution, p.solution), "solution counts as solved");
ok(!isSolved(p.puzzle, p.solution), "unfinished grid is not solved");

// Streaks.
const today = todayString(new Date("2026-07-20T12:00:00"));
const dates = new Set(["2026-07-20", "2026-07-19", "2026-07-18", "2026-07-15"]);
ok(streakEndingToday(dates, today) === 3, "streak counts consecutive days");
ok(streakEndingToday(new Set(["2026-07-19"]), today) === 0, "streak requires today");
// The displayed streak survives until the day after it would break.
ok(currentStreak(dates, today) === 3, "current streak matches when today is solved");
ok(currentStreak(new Set(["2026-07-19", "2026-07-18"]), today) === 2, "yesterday's streak still counts before today's solve");
ok(currentStreak(new Set(["2026-07-18"]), today) === 0, "a two-day gap ends the streak");

// Hints: every step offered is the right digit, for as long as they last.
{
  const kinds: Record<string, number> = {};
  let right = true;
  let told = true;
  for (let k = 0; k < 40; k++) {
    const { puzzle, solution } = generate(DIFFICULTIES[k % 4], seededRng(500 + k));
    const grid = puzzle.slice();
    for (let step = nextStep(grid); step; step = nextStep(grid)) {
      if (grid[step.cell] !== 0 || solution[step.cell] !== step.value) right = false;
      if (step.why === "place" && !step.unit) told = false;
      grid[step.cell] = step.value;
    }
    const n = needs(puzzle);
    kinds[n] = (kinds[n] ?? 0) + 1;
    ok((n === "more") === grid.includes(0), `needs agrees with nextStep (${k})`);
  }
  ok(right, "every hint is correct");
  ok(told, "every hint says where to look");
  ok((kinds.singles ?? 0) > 10 && Object.keys(kinds).length > 2, "puzzles ask for different things");
}
ok(nextStep(solve(generate("easy", seededRng(4)).puzzle)!) === null, "a full grid has no next step");
ok(candidates(Array(81).fill(0)).every((m) => m === 511), "anything goes on an empty grid");

console.log(fail === 0 ? "\nALL SUDOKU ENGINE TESTS PASSED" : `\n${fail} failed`);
process.exit(fail ? 1 : 0);
