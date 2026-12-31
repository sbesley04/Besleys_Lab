// Pure-logic tests for the /lab demo engines. Run with:
//   npm run test:lab   (node --experimental-strip-types)
import {
  SURFACES, SURFACES_BY_KEY, initOpt, stepOpt, stepsToBottom, hasBottom, blewUp, stalled, BOTTOM, gradNorm, scheduleLr, type OptimizerKey,
} from "./gradient-descent/engine.ts";
import { TOTAL, averageFinal, descend, draw, rates, slope, valley } from "./lr-schedules/engine.ts";
import { assign, bestCost, inertia, kmeansInit, kmeansPlusPlus, sample, settle, start, type InitMode, updateCentroids } from "./k-means/engine.ts";
import { at as curveAt, chance, fitCurve, fitS, miss, sampleAnswers, samplePoints, tally, tilt } from "./regression/engine.ts";
import { fit as fitSVM, right, sample as sampleSVM, score, street } from "./svm/engine.ts";
import { begin, gradient, loss as netLoss, newNet, sample as sampleNet, solved, stuck, train, unit } from "./xor-net/engine.ts";
import { CASES, afterNegative, afterPositives, crowd, howCommon, percent, tenths, weight } from "./bayes/engine.ts";
import { COLS, ROOMS, ROWS, learn, newRobot, plan, shortest, success, type RoomName } from "./q-learning/engine.ts";
import { contours, heatRamp, makeScale, seededRng, stablePoint, ticks } from "./_components/plot.ts";

let fail = 0;
const ok = (c: boolean, n: string) => { if (!c) { fail++; console.log("FAIL:", n); } };
const near = (a: number, b: number, eps = 1e-6) => Math.abs(a - b) < eps;

const SLOPED = [[-2, -3], [-1, -1.2], [0, 0.4], [1, 1.1], [2, 3.2]].map(([x, y]) => ({ x, y }));

// ---------- shared plotting ----------
const sharedScale = makeScale(500, 320, [-2, 8], [-4, 6], 30);
ok(near(sharedScale.invX(sharedScale.x(3.25)), 3.25), "x scale round-trips");
ok(near(sharedScale.invY(sharedScale.y(-1.75)), -1.75), "y scale round-trips");
ok(ticks(-1, 1, 4).includes(0), "human-friendly ticks include zero");
ok(ticks(2, 2, 5).length === 1, "zero-span tick range stays finite");
for (const t of [-1, 0, 0.5, 1, 2]) {
  const color = heatRamp(t);
  ok(color.length === 3 && color.every((channel) => Number.isInteger(channel) && channel >= 0 && channel <= 255), `heat ramp returns a valid RGB color at ${t}`);
}
ok(heatRamp(-1).every((channel, i) => channel === heatRamp(0)[i]), "heat ramp clamps its low end");
ok(heatRamp(2).every((channel, i) => channel === heatRamp(1)[i]), "heat ramp clamps its high end");
const normalizedPoint = stablePoint({ x: 1 / 3, y: -2 / 7, label: 1 });
ok(normalizedPoint.x === 0.333333 && normalizedPoint.y === -0.285714, "generated points normalize for stable SVG hydration");
ok(normalizedPoint.label === 1, "point normalization preserves extra fields");

// ---------- gradient descent ----------
for (const s of SURFACES) {
  // Analytic gradient must match a central finite difference.
  const [x, y] = [0.7, -0.45];
  const h = 1e-5;
  const fdx = (s.f(x + h, y) - s.f(x - h, y)) / (2 * h);
  const fdy = (s.f(x, y + h) - s.f(x, y - h)) / (2 * h);
  const [gx, gy] = s.grad(x, y);
  ok(near(gx, fdx, 1e-4), `${s.key} grad x matches finite difference`);
  ok(near(gy, fdy, 1e-4), `${s.key} grad y matches finite difference`);
}
ok(SURFACES_BY_KEY.get("bowl")!.name === "Bowl", "surface lookup works");

const bowl = SURFACES_BY_KEY.get("bowl")!;
// Descent reduces loss and converges to the origin.
let st = initOpt(-3, 2);
const startLoss = bowl.f(st.x, st.y);
for (let i = 0; i < 300; i++) st = stepOpt(st, bowl, "sgd", 0.1, 0.9);
ok(bowl.f(st.x, st.y) < startLoss, "sgd reduces loss");
ok(Math.hypot(st.x, st.y) < 0.01, "sgd converges to the bowl minimum");
ok(st.path.length > 1 && !st.diverged, "sgd records a path and stays finite");
ok(gradNorm(bowl, st.x, st.y) < 0.05, "gradient vanishes at convergence");

// Too large a learning rate diverges and is flagged.
let blown = initOpt(-3, 2);
for (let i = 0; i < 200; i++) blown = stepOpt(blown, bowl, "sgd", 1.9, 0.9);
ok(blown.diverged, "excessive learning rate is flagged as diverged");
ok(stepOpt(blown, bowl, "sgd", 1.9, 0.9) === blown, "diverged state is frozen");

// Momentum beats plain SGD through a ravine (same lr, same budget).
const ravine = SURFACES_BY_KEY.get("ravine")!;
let plain = initOpt(...ravine.start);
let mom = initOpt(...ravine.start);
for (let i = 0; i < 120; i++) {
  plain = stepOpt(plain, ravine, "sgd", 0.12, 0.9);
  mom = stepOpt(mom, ravine, "momentum", 0.12, 0.9);
}
ok(ravine.f(mom.x, mom.y) < ravine.f(plain.x, plain.y), "momentum outruns sgd in a ravine");

// Adam makes progress and applies bias correction (first step is not ~0).
let adam = initOpt(-3, 2);
const adam1 = stepOpt(adam, bowl, "adam", 0.1, 0.9);
ok(Math.abs(adam1.x - adam.x) > 0.05, "adam's first step is bias-corrected, not tiny");
for (let i = 0; i < 400; i++) adam = stepOpt(adam, bowl, "adam", 0.1, 0.9);
ok(bowl.f(adam.x, adam.y) < 0.01, "adam converges on the bowl");

// The quick walk behind the map of good starts agrees with the real one, step for step.
for (const s of SURFACES.filter(hasBottom)) for (const o of ["sgd", "momentum", "adam"] as OptimizerKey[]) {
  let slow = initOpt(...s.start);
  let found: number | null = null;
  for (let i = 0; i <= 400 && found === null && !slow.diverged; i++) {
    if (s.f(slow.x, slow.y) < BOTTOM) found = i;
    slow = stepOpt(slow, s, o, 0.12, 0.9);
  }
  ok(stepsToBottom(s, o, 0.12, 0.9, s.start) === found, `${o} on ${s.key}: the map agrees with the run (${found})`);
}
// What the exercises say about the ravine and the bumps has to be true.
{
  const steps = (o: OptimizerKey, lr: number, m = 0.9) => stepsToBottom(ravine, o, lr, m, ravine.start, 400) ?? Infinity;
  const tries = Array.from({ length: 100 }, (_, i) => 0.01 * 1.05 ** i);
  ok(Math.min(...tries.map((lr) => steps("sgd", lr))) >= 40, "plain SGD can't cross the ravine in under 40 steps");
  ok(steps("momentum", 0.25) < 40 && steps("adam", 0.3) < 40, "momentum and Adam can");
  const bumps = SURFACES_BY_KEY.get("bumpy")!;
  ok(stepsToBottom(bumps, "sgd", 0.12, 0.9, bumps.start) === null && stepsToBottom(bumps, "sgd", 0.12, 0.9, [1, 1]) !== null, "on Bumpy, the start decides");
}
// Leaving the map isn't always blowing up: on the saddle it's just downhill.
{
  const go = (key: string, o: OptimizerKey, lr: number, most = 600) => {
    const s = SURFACES_BY_KEY.get(key)!;
    let at = initOpt(...s.start);
    while (at.t < most && !at.diverged && !stalled(s, at)) at = stepOpt(at, s, o, lr, 0.9);
    return { s, at };
  };
  for (const o of ["sgd", "momentum", "adam"] as OptimizerKey[]) {
    const { s, at } = go("saddle", o, 0.12);
    ok(at.diverged && !blewUp(s, at) && s.f(at.x, at.y) < s.f(...s.start), `${o} rolls off the saddle without blowing up`);
  }
  for (const [key, lr] of [["bowl", 0.7], ["ravine", 0.4], ["saddle", 1.78]] as const) { const { s, at } = go(key, "sgd", lr); ok(blewUp(s, at), `SGD does blow up on ${key} at ${lr}`); }
  // The page stops at 600 steps, and so does the map of good starts.
  const long = go("ravine", "sgd", 0.05).at;
  ok(stalled(ravine, long) || long.t === 600, "a slow run ends");
  ok(stepsToBottom(ravine, "sgd", 0.05, 0.9, ravine.start, 250) === null && (stepsToBottom(ravine, "sgd", 0.05, 0.9, ravine.start, 600) ?? 0) > 250, "some starts need more than 250 steps, and the map has to wait for them");
  const { s, at } = go("banana", "sgd", 0.01);
  ok(at.t === 600 && !stalled(s, at) && s.f(at.x, at.y) > BOTTOM, "running out of steps isn't the same as stopping somewhere flat");
}

// ---------- lr schedules ----------
{
  const [gx, gy] = slope(0.7, -0.9);
  const h = 1e-5;
  ok(near(gx, (valley(0.7 + h, -0.9) - valley(0.7 - h, -0.9)) / (2 * h), 1e-4) && near(gy, (valley(0.7, -0.9 + h) - valley(0.7, -0.9 - h)) / (2 * h), 1e-4), "the valley's slope matches a finite difference");
  const end = (k: "constant" | "step" | "cosine" | "warmup", peak: number, noise: number) => averageFinal(rates(k, peak), noise);
  ok(end("cosine", 0.3, 0.6).loss < end("step", 0.3, 0.6).loss && end("step", 0.3, 0.6).loss < end("constant", 0.3, 0.6).loss, "with noise, easing off beats a constant rate");
  ok(end("constant", 0.3, 0).loss < end("cosine", 0.3, 0).loss, "without noise, it doesn't");
  ok(end("warmup", 0.4, 0.6).survived === 1 && (["constant", "step", "cosine"] as const).every((k) => end(k, 0.4, 0.6).survived === 0), "only warmup survives a high peak");
  let mine = draw(rates("cosine", 0.3), { t: 0, rate: 0 }, { t: 10, rate: 0.4 });
  mine = draw(mine, { t: 10, rate: 0.4 }, { t: 40, rate: 0.4 });
  mine = draw(mine, { t: 110, rate: 0.06 }, { t: 40, rate: 0.4 });
  mine = draw(mine, { t: 110, rate: 0.06 }, { t: 159, rate: 0 });
  ok(mine.length === TOTAL && mine.every((r) => r >= 0) && near(mine[159], 0) && near(mine[25], 0.4), "drawing sets the steps it passes over, in either direction");
  const drawn = averageFinal(mine, 0.6);
  ok(drawn.survived > 0.9 && drawn.loss < end("cosine", 0.3, 0.6).loss, `a drawn schedule can beat them all (${drawn.loss.toFixed(4)}, ${drawn.survived})`);
  ok(JSON.stringify(descend(mine, 0.6, 3)) === JSON.stringify(descend(mine, 0.6, 3)), "the same seed gives the same run");
}

ok(scheduleLr("constant", 0.1, 0, 100) === 0.1, "constant schedule is flat");
ok(scheduleLr("constant", 0.1, 99, 100) === 0.1, "constant stays flat at the end");
ok(near(scheduleLr("cosine", 0.1, 0, 100), 0.1, 1e-9), "cosine starts at the base rate");
ok(scheduleLr("cosine", 0.1, 100, 100) < 1e-9, "cosine anneals to zero");
ok(scheduleLr("step", 0.1, 0, 100) === 0.1, "step decay starts at base");
ok(scheduleLr("step", 0.1, 99, 100) < 0.1, "step decay drops over time");
ok(scheduleLr("warmup", 0.1, 0, 100) < 1e-9, "warmup starts near zero");
ok(scheduleLr("warmup", 0.1, 15, 100) > 0.09, "warmup reaches the peak rate");
ok(scheduleLr("warmup", 0.1, 100, 100) < 1e-9, "warmup anneals back down");
// Monotonic decay for cosine.
let prev = Infinity;
let monotone = true;
for (let t = 0; t <= 100; t += 5) {
  const v = scheduleLr("cosine", 0.1, t, 100);
  if (v > prev + 1e-12) monotone = false;
  prev = v;
}
ok(monotone, "cosine decreases monotonically");

// ---------- k-means ----------
// Three well-separated blobs should be recovered exactly.
const rng = seededRng(11);
const blobs: { x: number; y: number }[] = [];
const centers = [[-3, -3], [3, -2], [0, 3]];
for (const [cx, cy] of centers) {
  for (let i = 0; i < 25; i++) {
    blobs.push({ x: cx + (rng() - 0.5) * 0.9, y: cy + (rng() - 0.5) * 0.9 });
  }
}
let cents = kmeansPlusPlus(blobs, 3, seededRng(5));
let labels = assign(blobs, cents);
for (let i = 0; i < 30; i++) {
  cents = updateCentroids(blobs, assign(blobs, cents), 3);
  labels = assign(blobs, cents);
}
const groups = new Set(labels.map((l, i) => `${l}-${Math.round(blobs[i].x)}`));
ok(new Set(labels).size === 3, "k-means finds three clusters");
ok(groups.size === 3, "each blob maps to one cluster");
ok(inertia(blobs, labels, cents) < 12, "inertia is small for separated blobs");

// Inertia never increases across an iteration.
let c2 = kmeansInit(blobs, 4, seededRng(3));
let last = Infinity;
let nonIncreasing = true;
for (let i = 0; i < 15; i++) {
  const a = assign(blobs, c2);
  const cur = inertia(blobs, a, c2);
  if (cur > last + 1e-9) nonIncreasing = false;
  last = cur;
  c2 = updateCentroids(blobs, a, 4);
}
ok(nonIncreasing, "k-means inertia never increases");
ok(kmeansPlusPlus(blobs, 3, seededRng(5)).length === 3, "k-means++ returns k centroids");
// Empty cluster handling: k > distinct points must not produce NaN centroids.
const tiny = [{ x: 1, y: 1 }, { x: 1, y: 1 }];
const tinyC = updateCentroids(tiny, assign(tiny, kmeansInit(tiny, 3, seededRng(1))), 3);
ok(tinyC.every((c) => Number.isFinite(c.x) && Number.isFinite(c.y)), "empty clusters stay finite");
{
  // What the page and its exercises say.
  const four = sample("blobs", seededRng(3));
  const target = bestCost(four.points, four.groups, seededRng(1));
  const run = (mode: InitMode, seed: number) => settle(four.points, start(four.points, four.groups, mode, seededRng(seed)));
  const runs = (mode: InitMode) => Array.from({ length: 60 }, (_, i) => run(mode, i + 1).cost);
  const stuck = (mode: InitMode) => runs(mode).filter((c) => c > target * 1.05).length;
  ok([...runs("plusplus"), ...runs("random"), ...runs("bad")].every((c) => c >= target * 0.999), "no run beats the best of many");
  ok(stuck("bad") > 0 && stuck("plusplus") < stuck("bad"), `starting in a corner gets stuck more (${stuck("bad")} of 60) than spreading out (${stuck("plusplus")})`);
  const byK = [1, 2, 3, 4, 5, 6, 7].map((k) => bestCost(four.points, k, seededRng(2)));
  ok(byK.every((c, i) => i === 0 || c <= byK[i - 1] * 1.001), "another cluster never costs more");
  const gain = (k: number) => byK[k - 2] - byK[k - 1];
  ok(gain(four.groups) > 3 * gain(four.groups + 1), "and the curve bends at the real number of groups");
  const done = run("plusplus", 1);
  ok(JSON.stringify(assign(four.points, done.centers)) === JSON.stringify(done.labels), "finished means nobody wants to move");
  const twoMoons = sample("moons", seededRng(5));
  ok(twoMoons.groups === 2 && settle(twoMoons.points, start(twoMoons.points, 2, "plusplus", seededRng(1))).labels.length === twoMoons.points.length, "moons come in twos");
}

// ---------- regression ----------
{
  const f = fitCurve([-4, -2, 0, 2, 4].map((x) => ({ x, y: 2 * x + 1 })), 1);
  ok(near(tilt(f), 2, 1e-6) && near(curveAt(f, 0), 1, 1e-6), "a straight fit recovers the line");
  const cubic = (x: number) => 0.1 * x ** 3 - x + 0.5;
  const g = fitCurve([-4.5, -3, -1, 0, 1, 2.5, 4].map((x) => ({ x, y: cubic(x) })), 3);
  ok([-4, -0.5, 3].every((x) => near(curveAt(g, x), cubic(x), 1e-5)), "a cubic fit recovers a cubic");
  ok(Number.isFinite(curveAt(fitCurve([{ x: 2, y: 0 }, { x: 2, y: 5 }], 1), 3)) && Number.isFinite(curveAt(fitCurve([{ x: 1, y: 1 }], 11), 3)), "too little to go on gives no NaN");
  const pts = samplePoints("curve", 24, seededRng(3));
  const total = (c: ReturnType<typeof fitCurve>) => pts.reduce((n, p) => n + (p.y - curveAt(c, p.x)) ** 2, 0);
  const best = fitCurve(pts, 4);
  ok([0, 1, 2, 3, 4].every((i) => [-0.02, 0.02].every((d) => total({ ...best, c: best.c.map((v, j) => (j === i ? v + d : v)) }) > total(best))), "nudging any part of the fit makes it worse");
  const by = [1, 3, 5, 7, 9, 11].map((d) => miss(fitCurve(pts, d), pts));
  ok(by.every((m, i) => i === 0 || m <= by[i - 1] + 1e-9), "more freedom never fits the seen points worse");
  const wiggle = (r: number) => fitCurve(pts, 9, r).c.slice(1).reduce((n, v) => n + v * v, 0);
  ok(wiggle(10) < wiggle(0.1) && wiggle(0.1) < wiggle(0), "charging for wiggles buys fewer of them");
  const [free, charged] = [fitCurve(SLOPED, 1), fitCurve(SLOPED, 1, 100)];
  ok(Math.abs(tilt(charged)) < Math.abs(tilt(free)) && miss(charged, SLOPED) > miss(free, SLOPED), "charging a straight line flattens it, and it misses by more");
  // What the exercises say.
  let dragged = 0, fooled = 0;
  for (let i = 1; i <= 10; i++) {
    const stray = samplePoints("stray", 24, seededRng(i));
    if (Math.abs(tilt(fitCurve(stray, 1, 0, "absolute")) - 0.55) < Math.abs(tilt(fitCurve(stray, 1)) - 0.55)) dragged++;
    const all = samplePoints("curve", 24, seededRng(i));
    const [seen, held] = [all.filter((_, j) => j % 3 !== 1), all.filter((_, j) => j % 3 === 1)];
    if ([9, 10, 11].some((d) => { const c = fitCurve(seen, d); return miss(c, seen) < 0.6 && miss(c, held) > 2 * miss(c, seen); })) fooled++;
  }
  ok(dragged >= 9, `a stray point drags squares more than plain misses (${dragged} of 10)`);
  ok(fooled >= 8, `enough bends memorize the points (${fooled} of 10)`);
}
{
  const apart = [-3, -2.5, -2, -1.5].map((x) => ({ x, yes: false })).concat([1.5, 2, 2.5, 3].map((x) => ({ x, yes: true })));
  const s = fitS(apart);
  ok(Number.isFinite(s.w) && chance(s, -2.5) < 0.1 && chance(s, 2.5) > 0.9, "two clean groups get a steep S and not an infinite one");
  const people = sampleAnswers(40, seededRng(4));
  const t = fitS(people, 0);
  // At the best fit, the chances add up to the number who really passed.
  ok(near(people.reduce((n, p) => n + chance(t, p.x), 0), people.filter((p) => p.yes).length, 1e-4), "the chances add up to the count");
  ok(near(people.reduce((n, p) => n + (chance(t, p.x) - (p.yes ? 1 : 0)) * p.x, 0), 0, 1e-3), "and the slope is where it should be");
  const strict = tally(t, people, 0.9), loose = tally(t, people, 0.05);
  ok(strict.missed >= loose.missed && strict.alarm <= loose.alarm && strict.hit + strict.missed + strict.alarm + strict.clear === 40, "a lower cutoff trades misses for false alarms");
  ok(chance(t, -1e4) >= 0 && chance(t, 1e4) <= 1, "a chance stays between 0 and 1");
}

// ---------- contour lines ----------
{
  const s = makeScale(400, 300, [-4, 4], [-3, 3], 0);
  const [ring] = contours((x, y) => Math.hypot(x, y), s, [2]);
  ok((ring.match(/M/g) ?? []).length === 1 && ring.endsWith("Z"), "a circle is one closed line");
  const pts = ring.slice(1, -1).split("L").map((p) => p.split(" ").map(Number));
  ok(pts.length > 40 && pts.every(([x, y]) => near(Math.hypot(x - 200, y - 150), 100, 1)), "and it's round");
  const [flat] = contours((x) => x, s, [1]);
  ok((flat.match(/M/g) ?? []).length === 1 && !flat.includes("Z") && near(Number(flat.slice(1).split(" ")[0]), 250, 0.6), "a straight one is open and in the right place");
  ok(contours(() => 1, s, [0])[0] === "", "no crossing, no line");
}

// ---------- svm ----------
{
  const six = [
    { x: -2, y: -2, label: 0 }, { x: -2.5, y: -1.4, label: 0 }, { x: -1.6, y: -2.6, label: 0 },
    { x: 2, y: 2, label: 1 }, { x: 2.4, y: 1.5, label: 1 }, { x: 1.7, y: 2.7, label: 1 },
  ];
  const linear = { kind: "linear", gamma: 1 } as const;
  const m = fitSVM(six, linear, 100);
  ok(right(m, six) === 6, "svm separates two clean groups");
  // The rules every trained machine has to obey: nobody inside the street
  // unless they're paying the full price, and the pushes cancel out.
  for (const set of ["apart", "mixed", "rings", "moons", "corners"] as const) for (const k of [linear, { kind: "cubic", gamma: 1 }, { kind: "rbf", gamma: 0.5 }] as const) {
    const pts = sampleSVM(set, 44, seededRng(12));
    const t = fitSVM(pts, k, 2);
    ok(Math.abs(t.support.reduce((n, s) => n + s.push, 0)) < 1e-6, `${k.kind} on ${set}: the pushes balance`);
    const paying = new Map(t.support.map((s) => [s.index, s.capped]));
    ok(pts.every((p, i) => {
      const inside = 1 - (p.label ? 1 : -1) * score(t, p.x, p.y);
      return paying.get(i) === true ? inside > -0.01 : paying.has(i) ? Math.abs(inside) < 0.01 : inside < 0.01;
    }), `${k.kind} on ${set}: every point is where its push says`);
  }
  // Two points: the street runs the whole way between them.
  const two = fitSVM([{ x: -1, y: 0, label: 0 }, { x: 2, y: 0, label: 1 }], linear, 100);
  ok(near(street(two)!, 3, 0.01) && near(score(two, 0.5, 1), 0, 0.01), "the widest street between two points is the gap between them");
  // Taking away a point that holds nothing up changes nothing.
  const all = sampleSVM("apart", 44, seededRng(3));
  const before = fitSVM(all, linear, 1);
  const spare = all.findIndex((_, i) => !before.support.some((s) => s.index === i));
  const after = fitSVM(all.filter((_, i) => i !== spare), linear, 1);
  ok([[0, 0], [2, 1], [-3, 2]].every(([x, y]) => near(score(before, x, y), score(after, x, y), 0.01)), "only the ringed points matter");
  ok(fitSVM(all.filter((p) => p.label), linear, 1).support.length === 0, "one class alone has no street");
  // What the exercises promise.
  const rings = sampleSVM("rings", 44, seededRng(3));
  ok(right(fitSVM(rings, linear, 100), rings) < 44 && right(fitSVM(rings, { kind: "rbf", gamma: 0.3 }, 1), rings) === 44, "rings need a kernel");
  let fooled = 0;
  for (let i = 1; i <= 10; i++) {
    const t = fitSVM(sampleSVM("mixed", 44, seededRng(i * 77)), { kind: "rbf", gamma: 20 }, 100);
    const fresh = sampleSVM("mixed", 400, seededRng(i * 77 + 500));
    if (right(t, sampleSVM("mixed", 44, seededRng(i * 77))) === 44 && right(t, fresh) / 400 < 0.8) fooled++;
  }
  ok(fooled >= 9, `a sharp enough kernel memorizes (${fooled} of 10)`);
}

// ---------- xor net ----------
{
  const pts = sampleNet("moons", seededRng(5));
  for (const bend of ["tanh", "relu", "none"] as const) {
    const net = newNet(4, bend, seededRng(9));
    const g = gradient(net, pts);
    const h = 1e-5;
    const nudged = (d: number, i: number, j: number) => ({ ...net, w: net.w.map((r, a) => r.map((v, b) => (a === i && b === j ? v + d : v))) });
    const nudgedOut = (d: number, i: number) => ({ ...net, v: net.v.map((v, a) => (a === i ? v + d : v)) });
    ok(net.w.every((r, i) => r.every((_, j) => near(g.w[i][j], (netLoss(nudged(h, i, j), pts) - netLoss(nudged(-h, i, j), pts)) / (2 * h), 1e-4)))
      && net.v.every((_, i) => near(g.v[i], (netLoss(nudgedOut(h, i), pts) - netLoss(nudgedOut(-h, i), pts)) / (2 * h), 1e-5)), `${bend}: every gradient matches a finite difference`);
  }
  const xor = sampleNet("xor", seededRng(1));
  const ring = sampleNet("ring", seededRng(5));
  /** Of ten starts, how many solve it. */
  const wins = (data: typeof xor, units: number, bend: "tanh" | "relu" | "none", rounds: number) => Array.from({ length: 10 }, (_, s) => {
    let t = begin(newNet(units, bend, seededRng(s * 13 + 13)));
    while (t.epoch < rounds && !solved(t.net, data)) t = train(t, data, 1, 50);
    return Number(solved(t.net, data));
  }).reduce((a, b) => a + b, 0);
  ok(wins(xor, 2, "tanh", 600) >= 5 && wins(xor, 4, "tanh", 600) >= 9, "two units can solve xor, and four nearly always do");
  ok(wins(xor, 1, "tanh", 800) === 0 && wins(xor, 6, "none", 800) === 0, "one unit can't, nor can any number without a bend");
  ok(wins(ring, 2, "tanh", 800) === 0 && wins(ring, 3, "tanh", 800) >= 7, "it takes three lines to fence a ring");
  let one = begin(newNet(1, "tanh", seededRng(39)));
  while (one.epoch < 4000 && !stuck(one, xor)) one = train(one, xor, 0.5, 4);
  ok(one.epoch < 3000, `with one unit it gives up and says so (after ${one.epoch})`);
  const page = train(begin(newNet(2, "tanh", seededRng(8 * 13))), xor, 0.5, 400);
  ok(solved(page.net, xor), "the weights the page opens with do solve xor");
  // Whichever pair it is, a solved net has put exactly one of them together.
  let [folds, once] = [0, 0];
  for (let s = 1; s <= 60; s++) {
    let t = begin(newNet(2, "tanh", seededRng(s * 13)));
    while (!solved(t.net, xor) && !stuck(t, xor) && t.epoch < 4000) t = train(t, xor, 0.5, 4);
    if (!solved(t.net, xor)) continue;
    folds++;
    const apart = (a: number, b: number) => Math.hypot(...[0, 1].map((i) => unit(t.net, i, xor[a].x, xor[a].y) - unit(t.net, i, xor[b].x, xor[b].y)));
    once += Number((apart(1, 2) < 0.1) !== (apart(0, 3) < 0.1));
  }
  ok(folds > 20 && once === folds, `two units solve it by putting one pair of a color together (${once} of ${folds})`);
  ok(train(page, xor, 3, 3000).losses.length <= 1200 && page.losses[0][0] === 0, "a long run keeps its beginning and stays short");
  const wild = train(begin(newNet(8, "relu", seededRng(2))), ring, 3, 500);
  ok(wild.net.w.flat().concat(wild.net.v).every(Number.isFinite), "too fast doesn't turn to NaN");
}

// ---------- bayes ----------
{
  const t = { catches: 0.99, clears: 0.95 };
  ok(near(afterPositives(0.01, t), 0.0099 / (0.0099 + 0.0495), 1e-12), "one positive matches the textbook sixth");
  ok(near(afterPositives(0.01, t, 2), afterPositives(afterPositives(0.01, t), t), 1e-12), "testing twice is updating twice");
  ok(afterPositives(0, t) === 0 && afterPositives(0, { catches: 1, clears: 1 }) === 0 && afterPositives(1, t) === 1, "certainty stays certain");
  const [odds, then] = [0.01, afterPositives(0.01, t)].map((v) => v / (1 - v));
  ok(near(then / odds, weight(t), 1e-9), "a positive multiplies the odds by its weight");
  ok(near(0.01, afterPositives(0.01, t) * (0.0099 + 0.0495) + afterNegative(0.01, t) * (1 - 0.0099 - 0.0495), 1e-12), "positives and negatives average back to where you started");
  for (const c of CASES) {
    const one = crowd(10000, c.common, c, 1);
    ok(near(one.sick / (one.sick + one.well), afterPositives(c.common, c), 0.02), `${c.name}: the crowd you can count agrees with the arithmetic`);
  }
  ok(crowd(10000, 0.001, CASES[0], 1).well === 100, "a rare disease and a good test still leave a hundred false alarms");
  ok(afterPositives(0.001, CASES[0]) < 0.1 && afterPositives(0.001, CASES[0], 2) > 0.9, "on Rare, one positive isn't enough and two are");
  ok(tenths(0.986) === "98.6%" && tenths(0.99) === "99%" && tenths(0.999) === "99.9%", "a dial shows every tenth");
  ok(howCommon(0.001) === "1 in 1,000" && howCommon(0.4) === "40%" && percent(0.0902) === "9%", "numbers read the way people say them");
}

// ---------- q-learning ----------
{
  const habits = { method: "q", explore: 0.15, rate: 0.5, patience: 0.95, slip: 0 } as const;
  const trained = (name: RoomName, h: object, tries: number, seed: number) => learn(newRobot(ROOMS[name]), ROOMS[name], { ...habits, ...h }, seededRng(seed * 31), { tries });
  const seeds = Array.from({ length: 10 }, (_, i) => i + 1);
  for (const [name, r] of Object.entries(ROOMS)) ok(r.cells.length === COLS * ROWS && r.cells[r.start] === "." && shortest(r) !== null, `${name} is whole and has a way through`);
  ok(plan(newRobot(ROOMS.rooms), ROOMS.rooms).end === null, "an untrained robot has no plan");
  const bots = seeds.map((i) => trained("rooms", {}, 300, i));
  ok(bots.every((b) => { const p = plan(b, ROOMS.rooms); return p.end === "G" && p.path.length - 1 === shortest(ROOMS.rooms); }), "it finds the shortest way through the rooms, every time");
  ok(bots.every((b) => b.count === 300 && success(b, 50) > 0.6), "and mostly gets there while still wandering");
  ok(bots.every((b) => plan(b, ROOMS.rooms).path.every((s) => ROOMS.rooms.cells[s] !== "#" && ROOMS.rooms.cells[s] !== "X")), "its way goes through nothing solid");
  // One update, by hand: into a pit from beside it.
  const cliff = ROOMS.cliff;
  let one = newRobot(cliff);
  while (one.count === 0) one = learn(one, cliff, { ...habits, explore: 1 }, seededRng(4), { tries: 1 });
  ok(one.q.flat().every((v) => v <= 0 && v >= -1) && one.q.flat().includes(-0.5), "falling in once moves one number halfway to minus one");
  // What the exercises say.
  const len = (m: "q" | "sarsa") => seeds.map((i) => plan(trained("cliff", { method: m }, 600, i), cliff)).filter((p) => p.end === "G").map((p) => p.path.length - 1);
  const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
  const [bold, careful] = [len("q"), len("sarsa")];
  ok(bold.length >= 9 && careful.length >= 6 && mean(bold) < mean(careful) - 1, `on the cliff Q-learning goes along the edge and SARSA stays back (${mean(bold)}, ${mean(careful).toFixed(1)})`);
  ok(seeds.every((i) => plan(trained("flags", {}, 300, i), ROOMS.flags).end === "g"), "with a little wandering it settles for the little flag");
  ok(seeds.filter((i) => plan(trained("flags", { explore: 0.9 }, 300, i), ROOMS.flags).end === "G").length >= 9, "with a lot it finds the big one");
  // Why a new room goes back to Q-learning: looked at every hundred tries, as you would.
  const finds = (method: "q" | "sarsa") => seeds.filter((i) => {
    const rng = seededRng(i * 31);
    let bot = newRobot(ROOMS.flags);
    for (let n = 0; n < 10; n++) { bot = learn(bot, ROOMS.flags, { ...habits, method, explore: 1 }, rng, { tries: 100 }); if (plan(bot, ROOMS.flags).end === "G") return true; }
    return false;
  }).length;
  ok(finds("q") === 10 && finds("sarsa") < 6, `SARSA mostly can't, however much it wanders (${finds("sarsa")} of 10)`);
  const before = JSON.stringify(bots[0]);
  learn(bots[0], ROOMS.rooms, habits, seededRng(1), { steps: 50 });
  ok(JSON.stringify(bots[0]) === before, "learning leaves the robot it was given alone");
}

console.log(fail === 0 ? "\nALL LAB ENGINE TESTS PASSED" : `\n${fail} failed`);
process.exit(fail ? 1 : 0);
