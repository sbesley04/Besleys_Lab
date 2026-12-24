import { cardKind, createScoundrel, fleeRoom, makeDungeon, resolveCard, scoundrelScore, toCome, tonicHeal, type CombatChoice, type ScoundrelDifficulty, type ScoundrelState } from "./scoundrel/engine.ts";
import { initialCycleState, startNextRound, tickCycle, turnCycle, turnRival, type CycleState } from "./light-cycle/engine.ts";
import { COURSES, aim, createGolf, golfScore, holeBudget, holeTolerance, nextHole, takeShot, type Course, type GolfDifficulty } from "./loss-surface-golf/engine.ts";
import { CASES, DETECTIVE_MODES, chance, clueCost, initialBeliefs, makeCase, updateBeliefs } from "./bayesian-detective/engine.ts";
import { CONTRACTS, chanceOf, crossPlants, fits, makeOrders, matchingContracts, offspring, phenotype, starterPlants, wants } from "./genetic-garden/engine.ts";

let fail = 0;
const ok = (condition: boolean, name: string) => { if (!condition) { fail++; console.log("FAIL:", name); } };
const seeded = (seed: number) => { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32); };

// Scoundrel
ok(makeDungeon(seeded(1)).length === 44, "scoundrel builds a 44-card dungeon");
let sc = createScoundrel(seeded(2));
ok(sc.room.length === 4 && sc.deck.length === 40, "scoundrel deals a four-card room");
const fled = fleeRoom(sc);
ok(fled.room.length === 4 && fled.fledLastRoom, "scoundrel can flee one full room");
ok(fleeRoom(fled) === fled, "scoundrel cannot flee twice in succession");
const tonic: ScoundrelState = { ...sc, health: 5, room: [{ id: 100, suit: 1, rank: 7, faceUp: true }], deck: [] };
ok(resolveCard(tonic, 100).health === 12, "scoundrel tonic restores health");
const twoTonics: ScoundrelState = { ...sc, health: 4, room: [{ id: 101, suit: 1, rank: 5, faceUp: true }, { id: 102, suit: 1, rank: 6, faceUp: true }, { id: 104, suit: 2, rank: 3, faceUp: true }, { id: 105, suit: 0, rank: 3, faceUp: true }], deck: [] };
const afterTonic = resolveCard(twoTonics, 101);
const secondTonic = resolveCard(afterTonic, 102);
ok(secondTonic.health === afterTonic.health && !secondTonic.room.some((c) => c.id === 102), "scoundrel discards a second tonic in the same room without healing");
ok(tonicHeal(afterTonic, afterTonic.room.find((c) => c.id === 102)!) === 0, "scoundrel reports a spent tonic heals nothing");
// Two hearts left after the room's tonic is spent used to be a softlock: the
// room couldn't refill (needs one card) or be fled (needs four).
const strandedHearts: ScoundrelState = { ...sc, health: 10, tonicUsedThisRoom: true, fledLastRoom: false, room: [{ id: 106, suit: 1, rank: 4, faceUp: true }, { id: 107, suit: 1, rank: 8, faceUp: true }], deck: [{ id: 108, suit: 0, rank: 2, faceUp: true }, { id: 109, suit: 3, rank: 3, faceUp: true }, { id: 110, suit: 2, rank: 5, faceUp: true }] };
const unstuck = resolveCard(strandedHearts, 106);
ok(unstuck.room.length === 4 && !unstuck.tonicUsedThisRoom, "scoundrel never strands a room of spent tonics");
const fullHealth: ScoundrelState = { ...sc, health: 20, room: [{ id: 111, suit: 1, rank: 9, faceUp: true }, { id: 112, suit: 0, rank: 2, faceUp: true }], deck: [] };
ok(resolveCard(fullHealth, 111).room.length === 1, "scoundrel lets a tonic be discarded at full health");
// With the deck spent, clearing down to one card must not open a phantom room.
const endgame: ScoundrelState = { ...sc, roomsEntered: 9, tonicUsedThisRoom: true, room: [{ id: 113, suit: 0, rank: 2, faceUp: true }, { id: 114, suit: 3, rank: 2, faceUp: true }], deck: [] };
const lastCard = resolveCard(endgame, 113, "bare");
ok(lastCard.roomsEntered === 9 && lastCard.tonicUsedThisRoom, "scoundrel's final card stays in the same room");
ok(resolveCard(lastCard, 114, "bare").status === "won", "scoundrel is won when the last card is cleared");
const monster: ScoundrelState = { ...sc, weapon: 10, room: [{ id: 103, suit: 0, rank: 2, faceUp: true }], deck: [] };
ok(resolveCard(monster, 103, "bare").weapon === 10, "scoundrel bare-handed combat preserves weapon durability");
ok(createScoundrel(seeded(3), "damned").health < createScoundrel(seeded(3), "apprentice").health, "scoundrel difficulty changes starting health");
ok(resolveCard({ ...monster, weapon: 5 }, 103).weapon === 4, "a fight takes one off the weapon");
{
  const all = toCome({ ...sc, deck: makeDungeon(seeded(5)) });
  ok(all.monsters === 26 && all.weapons === 9 && all.tonics === 9 && all.worst === 14 && all.sharpest === 10, "still to come counts the whole deck");
  const none = toCome({ ...sc, deck: [] });
  ok(none.monsters + none.worst + none.weapons + none.sharpest + none.tonics === 0, "and an empty one");
}
{
  // Someone who only thinks one room ahead has to be able to get out, and more
  // often on the easy setting. Nobody could, for a while.
  const worth = (s: ScoundrelState) => (s.status === "won" ? 1e4 : s.status === "lost" ? -1e4 : 0) + s.health + s.weapon * s.weapon * 0.18;
  const escapes = (difficulty: ScoundrelDifficulty, runs: number) => {
    const rng = seeded(77);
    let out = 0;
    for (let k = 0; k < runs; k++) {
      let s = createScoundrel(rng, difficulty);
      while (s.status === "playing") {
        let top: { v: number; s: ScoundrelState } | null = null;
        const look = (t: ScoundrelState) => {
          if (t.status !== "playing" || t.roomsEntered !== s.roomsEntered) { if (!top || worth(t) > top.v) top = { v: worth(t), s: t }; return; }
          for (const c of t.room) for (const how of (cardKind(c) === "monster" && t.weapon ? ["weapon", "bare"] : ["weapon"]) as CombatChoice[]) look(resolveCard(t, c.id, how));
        };
        look(s);
        const best = top as unknown as { v: number; s: ScoundrelState };
        const ran = best.v < worth(s) - 24 ? fleeRoom(s) : s;
        s = ran === s ? best.s : ran;
      }
      if (s.status === "won") { out++; ok(scoundrelScore(s) > 0, "an escape scores"); }
    }
    return out / runs;
  };
  const [easy, mid, hard] = [escapes("apprentice", 60), escapes("scoundrel", 60), escapes("damned", 60)];
  console.log(`  scoundrel escapes: ${easy.toFixed(2)}, ${mid.toFixed(2)}, ${hard.toFixed(2)}`);
  ok(easy > 0.5 && mid > 0.2 && hard > 0.02 && easy > mid && mid > hard, "the dungeon can be survived, and gets harder");
}

// Light-cycle simultaneous collision rules
let cycle = { ...initialCycleState(), status: "running" as const };
ok(turnCycle(cycle, "left") === cycle, "light-cycle blocks instant reversal");
const doubleTurn = turnCycle(turnCycle(cycle, "up"), "left");
ok(doubleTurn.pendingDir === "up" && doubleTurn.queuedDir === "left", "light-cycle buffers a second turn inside one tick");
ok(tickCycle(doubleTurn).pendingDir === "left", "light-cycle applies the buffered turn on the next tick");
const wall: CycleState = { ...cycle, player: [{ x: 27, y: 4 }], playerDir: "right", pendingDir: "right", ai: [{ x: 10, y: 10 }], aiDir: "left" };
ok(tickCycle(wall).status === "ai", "light-cycle player crashes at arena wall");
const roundTwo = startNextRound({ ...tickCycle(wall), aiScore: 1 });
ok(roundTwo.status === "running" && roundTwo.round === 2 && roundTwo.aiScore === 1, "light-cycle starts a new round while preserving match score");
ok(startNextRound(roundTwo) === roundTwo, "light-cycle start control cannot reset a live round");

{
  let duel = startNextRound(initialCycleState("standard", true));
  ok(turnRival(duel, "right") === duel || turnRival(duel, "right").aiPending === "left", "the second rider can't reverse either");
  duel = tickCycle(turnRival(turnRival(duel, "up"), "right"));
  ok(duel.aiDir === "up" && duel.aiPending === "right", "the second rider's quick double turn is kept");
  ok(tickCycle(duel).ai[0].x === duel.ai[0].x + 1, "and taken on the next tick");
  ok(turnRival(startNextRound(initialCycleState()), "up").aiDir === "left", "nobody steers the machine's cycle");
}

// Loss-surface golf
let golf = createGolf();
golf = takeShot(golf, "sgd", "constant", 0.2, 0, 80);
ok(golf.status === "hole", "golf sinks the calibration bowl with a sensible shot");
let exhausted = createGolf("grant");
exhausted = takeShot(exhausted, "sgd", "constant", 0.01, 0, 999);
ok(exhausted.status === "failed", "golf enforces the compute allocation");
const diverged = takeShot(createGolf(), "sgd", "constant", 0.7, 0, 60);
ok(diverged.ball.diverged && diverged.currentCompute < 60, "golf charges only evaluations actually run before divergence");
const poisoned = { ...createGolf(), activeOptimizer: "momentum" as const, ball: { ...createGolf().ball, vx: 99, vy: -99, sx: 50, sy: 50, t: 30 } };
const switched = takeShot(poisoned, "adam", "constant", 0.02, 0, 1);
const cleanSwitch = takeShot({ ...poisoned, activeOptimizer: null }, "adam", "constant", 0.02, 0, 1);
ok(Math.abs(switched.ball.x - cleanSwitch.ball.x) < 1e-10 && Math.abs(switched.ball.y - cleanSwitch.ball.y) < 1e-10, "golf resets incompatible optimizer state when methods change");

// Every hole can be made in par by somebody lucky, on both sets of rules.
{
  const rng = seeded(77);
  const pick = <T,>(list: readonly T[]) => list[Math.floor(rng() * list.length)];
  for (const course of Object.keys(COURSES) as Course[]) for (const rules of ["field", "grant"] as GolfDifficulty[]) {
    let round = createGolf(rules, course);
    for (const hole of COURSES[course].holes) {
      let made: typeof round | null = null;
      for (let tries = 0; tries < 4000 && !made; tries++) {
        let g = round;
        for (let shot = 0; shot < hole.par && g.status === "playing"; shot++) {
          g = takeShot(g, pick(["sgd", "momentum", "adam"] as const), pick(["constant", "step", "cosine", "warmup"] as const), 0.01 + rng() * 0.69, Math.floor(rng() * 50) / 50, 1 + Math.floor(rng() * 60));
        }
        if (g.status === "hole") made = g;
      }
      ok(made !== null, `${course} ${hole.key} can be made in par on ${rules} rules`);
      if (made) round = nextHole(made);
    }
    ok(round.status === "complete" && golfScore(round) <= 0, `${course} course finishes on ${rules} rules`);
  }
}
{
  const g = createGolf();
  const line = aim(g, "momentum", "cosine", 0.1, 0.8, 30);
  const hit = takeShot(g, "momentum", "cosine", 0.1, 0.8, 30).ball.path;
  ok(line.length === 6 && line.every(([x, y], i) => Math.hypot(x - hit[i][0], y - hit[i][1]) < 1e-12), "the aiming line is where the ball goes");
  ok(holeBudget(COURSES.back.holes[0], "grant") < holeBudget(COURSES.back.holes[0], "field") && holeTolerance(COURSES.back.holes[0], "grant") < holeTolerance(COURSES.back.holes[0], "field"), "grant rules are tighter on the back too");
  const { course: _, ...old } = createGolf();
  ok(takeShot(old, "sgd", "constant", 0.2, 0, 80).status === "hole", "a round saved before the back four still plays");
}

// New cases: well made, and honest about their odds.
{
  const rng = seeded(4242);
  let sane = true;
  let careful = 0;
  let guessing = 0;
  let sure = 0;
  const N = 2000;
  for (let k = 0; k < N; k++) {
    const c = makeCase(rng);
    const ids = c.suspects.map((s) => s.id);
    if (new Set(ids).size !== ids.length || !ids.includes(c.culprit) || c.clues.length !== 6) sane = false;
    if (Math.abs(c.suspects.reduce((a, s) => a + s.prior, 0) - 1) > 1e-9 || c.suspects.some((s) => s.prior <= 0)) sane = false;
    if (c.clues.some((q) => ids.some((id) => !(chance(q, id) > 0 && chance(q, id) < 1)))) sane = false;
    // Buy everything the budget allows, cheapest first, then name the likeliest.
    let beliefs = initialBeliefs(c);
    const first = ids.reduce((a, b) => (beliefs[b] > beliefs[a] ? b : a));
    let budget = DETECTIVE_MODES.detective.budget;
    for (const q of [...c.clues].sort((a, b) => a.cost - b.cost)) {
      if (clueCost(q, "detective") > budget) break;
      budget -= clueCost(q, "detective");
      beliefs = updateBeliefs(beliefs, q);
    }
    const best = ids.reduce((a, b) => (beliefs[b] > beliefs[a] ? b : a));
    sure += beliefs[best];
    if (best === c.culprit) careful++;
    if (first === c.culprit) guessing++;
  }
  ok(sane, "generated cases are well formed");
  ok(Math.abs(careful / N - sure / N) < 0.03, `the odds are honest (${(sure / N).toFixed(2)} sure, right ${(careful / N).toFixed(2)})`);
  ok(careful / N > 0.68 && guessing / N < 0.5, `evidence beats guessing (${(careful / N).toFixed(2)} against ${(guessing / N).toFixed(2)})`);
  console.log(`  cases: careful ${(careful / N).toFixed(2)}, guessing ${(guessing / N).toFixed(2)}, sure ${(sure / N).toFixed(2)}`);
}

// Bayesian detective
const c = CASES[0];
const before = initialBeliefs(c);
const after = updateBeliefs(before, c.clues[0]);
ok(Math.abs(Object.values(after).reduce((a, b) => a + b, 0) - 1) < 1e-10, "detective posteriors normalize");
ok(after.mara > before.mara, "diagnostic clue raises supported suspect probability");
ok(CASES.length === 4 && CASES[2].suspects.length === 4, "detective includes advanced four-suspect cases");
ok(clueCost(c.clues[0], "cold") > clueCost(c.clues[0], "guided"), "detective difficulty changes evidence costs");

// Genetic garden
const starters = starterPlants();
const child = crossPlants(starters[0], starters[3], 7, () => 0);
ok(phenotype(child).color === "white", "garden offspring inherits pigment alleles");
ok(phenotype(child).drought, "garden recessive drought trait requires two alleles");
ok(matchingContracts(child).includes("dry-white"), "garden detects completed phenotype contract");
const mutant = crossPlants(starters[0], starters[3], 8, () => 0, 1);
ok((mutant.mutations ?? 0) > 0, "garden mutation pressure alters inherited alleles");
{
  // The odds it prints against ten thousand real crosses, slips and all.
  const rng = seeded(4);
  for (const [i, j, rate] of [[2, 4, 0], [0, 4, 0.05], [1, 2, 0.12]] as const) {
    const looks = offspring(starters[i], starters[j], rate);
    ok(Math.abs(looks.reduce((n, l) => n + l.p, 0) - 1) < 1e-9, "the odds add up to one");
    const hits = new Map(CONTRACTS.map((c) => [c.id, 0]));
    for (let n = 0; n < 10000; n++) for (const id of matchingContracts(crossPlants(starters[i], starters[j], 9, rng, rate))) hits.set(id, hits.get(id)! + 1);
    for (const c of CONTRACTS) ok(Math.abs(chanceOf(c, looks) - hits.get(c.id)! / 10000) < 0.02, `odds for ${c.id} at ${rate}: ${chanceOf(c, looks).toFixed(3)} against ${hits.get(c.id)! / 10000}`);
  }
  // Any order it writes can be grown, from the plants you start with.
  const every = [0, 1, 2].flatMap((c) => [0, 1, 2, 3, 4].flatMap((h) => [0, 1, 2, 3, 4].flatMap((n) => [true, false].map((drought) => ({ color: (["white", "rose", "plum"] as const)[c], height: 0.75 + h * 0.35, petals: 5 + n, drought })))));
  for (let k = 0; k < 200; k++) {
    const orders = makeOrders(rng);
    ok(orders.length === 6 && new Set(orders.map(wants)).size === 6 && new Set(orders.map((o) => o.title)).size === 6, "six different orders");
    ok(orders.every((o) => every.some((look) => fits(o, look))), "each of them possible");
  }
  ok(wants(CONTRACTS[4]) === "A tall, plum flower, drought hardy." && wants(CONTRACTS[1]) === "A tall flower.", "orders read like sentences");
}
ok(CONTRACTS.length === 6 && matchingContracts(starters[4]).includes("plum-seven"), "advanced garden commissions extend the starter genetics");

console.log(fail === 0 ? "\nALL NEW GAME ENGINE TESTS PASSED" : `\n${fail} failed`);
process.exit(fail ? 1 : 0);
