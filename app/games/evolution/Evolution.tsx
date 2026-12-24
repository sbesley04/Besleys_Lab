"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Icon from "@/app/_components/Icon";
import { recordPlayed, recordWin, unlock } from "@/lib/arcade";
import { forThePage } from "@/lib/useHeldKeys";
import { readKept, useKeep } from "@/lib/useKept";
import { useSheet } from "@/lib/useSheet";
import { Bar, Button, Choice, Ledger, Mat, Meter, Panel, Play, Side, Slider, Veil } from "../_components/Play";
import SaveSlot from "../_components/SaveSlot";
import { seededRng } from "../sudoku/engine";
import { DEFAULT_PARAMS, GOALS, PLACES, averageTraits, createWorld, dayIsOver, energyCost, familiesLeft, nextGeneration, placeOf, reached, runGeneration, stepWorld, type Creature, type GenerationRecord, type World, type WorldParams } from "./engine";
import { VIEW, drawAnimal, drawField, type Headings } from "./draw";
import styles from "./evolution.module.css";

// You set the place. Selection does the rest. The rules are in engine.ts and
// the animals are in draw.ts; this runs the clock and keeps the records.

const FOUNDERS = 12;
const GOAL_KEY = "bl:evo-goals";
const SPEEDS = [{ value: 1, label: "Slow" }, { value: 3, label: "Steady" }, { value: 10, label: "Fast" }];
const TRAITS = [["speed", "avgSpeed"], ["size", "avgSize"], ["sense", "avgSense"]] as const;

export interface SavePayload {
  world: World;
  /** Generations in which the place was changed. */
  marks?: number[];
}
const isSave = (s: unknown): s is SavePayload => {
  const w = (s as SavePayload)?.world;
  return !!w && Array.isArray(w.creatures) && Array.isArray(w.food) && Array.isArray(w.history) && typeof w.params?.foodCount === "number";
};

function advance(world: World, ticks: number): World {
  let w = world;
  for (let i = 0; i < ticks && !w.extinct; i++) {
    w = stepWorld(w);
    if (dayIsOver(w)) w = nextGeneration(w);
  }
  return w;
}

function reading(w: World): string {
  const { speed, size, sense } = averageTraits(w.creatures);
  if (w.generation < 4) return "They all start the same. Any difference you see later is one they came up with.";
  if (size > 1.5) return `Big is winning. ${w.params.predation ? "Anything a third larger can eat you, so nobody can afford to be small." : "It won't last without something to be afraid of."}`;
  if (speed > 1.6 && size < 0.8) return "Fast is winning, and they've shrunk to pay for it.";
  if (sense > 1.7) return "There's so little about that seeing it first is worth the cost.";
  if (speed > 1.4) return "Fast is winning. The first one to a meal gets it.";
  return "Nothing is winning yet. Give it a few more generations, or change the place.";
}

export default function Evolution() {
  const [world, setWorld] = useState<World>(() => createWorld(DEFAULT_PARAMS, FOUNDERS, seededRng(1)));
  const [marks, setMarks] = useState<number[]>([]);
  const [running, setRunning] = useState(false);
  const [speed, setSpeed] = useState(3);
  const [chosen, setChosen] = useState<number | null>(null);
  const [goals, setGoals] = useState<string[]>([]);
  const [ready, setReady] = useState(false);
  const live = useRef(world);
  const seen = useRef<Headings>(new Map());
  const canvas = useRef<HTMLCanvasElement>(null);
  const { params } = world;

  const show = (w: World) => { live.current = w; setWorld(w); };

  useEffect(() => {
    recordPlayed("evolution");
    const kept = readKept("evolution", isSave);
    live.current = kept?.world ?? createWorld(DEFAULT_PARAMS, FOUNDERS);
    setWorld(live.current);
    setMarks(kept?.marks ?? []);
    try { setGoals(JSON.parse(localStorage.getItem(GOAL_KEY) ?? "[]")); } catch { /* none yet */ }
    setReady(true);
  }, []);
  useKeep("evolution", () => (!ready ? undefined : world.extinct || world.generation < 2 ? null : { world: live.current, marks }));

  const paint = useSheet(canvas, VIEW, VIEW, (ctx, inks) => drawField(ctx, inks, live.current, seen.current, chosen));

  // The field is drawn every frame. The numbers beside it only need telling a
  // few times a second, and at the end of each generation.
  useEffect(() => {
    if (!running) return;
    let frame = 0;
    let told = 0;
    const loop = (now: number) => {
      const before = live.current.generation;
      live.current = advance(live.current, speed);
      paint();
      if (live.current.generation !== before || now - told > 160) { told = now; setWorld(live.current); }
      if (live.current.extinct) setRunning(false);
      else frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(frame); setWorld(live.current); };
  }, [running, speed, paint]);

  // Records: how long they lasted, and what they turned into.
  const last = useRef(world.generation);
  useEffect(() => {
    const g = world.generation;
    if (!world.extinct && last.current < 25 && g >= 25 && g - last.current <= 10) recordWin("evolution");
    last.current = g;
    if (world.extinct) { unlock("evo-extinction"); return; }
    if (g >= 25) unlock("evo-dynasty");
    if (g >= 100) unlock("evo-deep-time");
    if (reached(GOALS[1], world)) unlock("evo-cheetah");
    if (reached(GOALS[2], world)) unlock("evo-titan");
    const fresh = GOALS.filter((goal) => !goals.includes(goal.id) && reached(goal, world)).map((goal) => goal.id);
    if (!ready || fresh.length === 0) return;
    const all = [...goals, ...fresh];
    setGoals(all);
    try { localStorage.setItem(GOAL_KEY, JSON.stringify(all)); } catch { /* until the page closes */ }
  }, [world, goals, ready]);

  function change(set: Partial<WorldParams>) {
    show({ ...live.current, params: { ...live.current.params, ...set } });
    const g = live.current.generation;
    if (g > 1) setMarks((m) => (m.at(-1) === g ? m : [...m, g]));
  }
  function restart() {
    seen.current.clear();
    setRunning(false);
    setChosen(null);
    setMarks([]);
    show(createWorld(live.current.params, FOUNDERS));
  }
  function skip(generations: number) {
    let w = live.current;
    for (let i = 0; i < generations && !w.extinct; i++) w = runGeneration(w);
    seen.current.clear();
    show(w);
  }
  function pick(e: React.PointerEvent<HTMLCanvasElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    const [x, y] = [((e.clientX - box.left) / box.width) * params.fieldSize, ((e.clientY - box.top) / box.height) * params.fieldSize];
    const near = live.current.creatures.filter((c) => c.alive).map((c) => [Math.hypot(c.x - x, c.y - y), c.id]).sort((a, b) => a[0] - b[0])[0];
    setChosen(near && near[0] < 6 ? near[1] : null);
  }

  const keys = useRef<(e: KeyboardEvent) => void>(() => {});
  useEffect(() => {
    keys.current = (e) => {
      if (forThePage(e) || live.current.extinct) return;
      const key = e.key.toLowerCase();
      if (key === "p") setRunning((r) => !r);
      else if (key === "n" && !running) skip(1);
      else return;
      e.preventDefault();
    };
  });
  useEffect(() => {
    const on = (e: KeyboardEvent) => keys.current(e);
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, []);

  const alive = world.creatures.filter((c) => c.alive).length;
  const one = world.creatures.find((c) => c.id === chosen);
  const place = placeOf(params);

  return (
    <Play>
      <Bar>
        <Choice label="Place" options={[...PLACES.map((p) => ({ value: p.id, label: p.label, title: p.says })), ...(place === "own" ? [{ value: "own", label: "Your own" }] : [])]}
          value={place} onChange={(id) => { const to = PLACES.find((p) => p.id === id); if (to) change(to.set); }} />
        <Button icon="again" onClick={restart}>Start over</Button>
      </Bar>

      <Mat wide caption={reading(world)}>
        <div className={styles.scene}>
          <div className={styles.ground}>
            <div className={styles.field}>
              <canvas ref={canvas} role="img" aria-label={`${alive} creatures looking for food, generation ${world.generation}`} onPointerDown={pick} />
              {world.extinct && (
                <Veil title="Nobody left" note={`They lasted ${world.generation - 1} generations. Give them more to eat, or more energy to go and find it.`}>
                  <Button kind="primary" onClick={restart}>Start over</Button>
                </Veil>
              )}
            </div>
            <div className={styles.transport}>
              <Button kind="primary" icon={running ? "pause" : "play"} disabled={world.extinct} onClick={() => setRunning(!running)}>{running ? "Pause" : "Run"}</Button>
              <Choice label="Speed" options={SPEEDS} value={speed} onChange={setSpeed} />
              <Button icon="step" disabled={running || world.extinct} onClick={() => skip(1)}>Skip 1</Button>
              <Button icon="fast" disabled={running || world.extinct} onClick={() => skip(10)}>Skip 10</Button>
            </div>
          </div>
          <div className={styles.charts}>
            <Traits history={world.history} marks={marks} />
            <Numbers history={world.history} />
            <Cloud creatures={world.creatures} chosen={chosen} />
          </div>
        </div>
      </Mat>

      <Side>
        <Panel>
          <Ledger rows={[["Generation", world.generation], ["Alive", alive], world.creatures[0]?.family !== undefined && ["Families left", `${familiesLeft(world)} of ${FOUNDERS}`]]} />
        </Panel>
        {one && <Panel title={one.alive ? `Number ${one.id}` : `Number ${one.id}, dead`}>
          <Portrait creature={one} />
          <Ledger rows={[["Speed", one.traits.speed.toFixed(2)], ["Size", one.traits.size.toFixed(2)], ["Sense", one.traits.sense.toFixed(2)], ["Costs a step", energyCost(one.traits).toFixed(2)], ["Meals today", one.eaten], ["Born", one.born === 0 ? "A founder" : `Gen ${one.born}`], one.children !== undefined && ["Children", one.children]]} />
          <Meter label="Energy left" value={one.energy / params.energyBudget} tone={one.energy < params.energyBudget * 0.25 ? "danger" : undefined} />
        </Panel>}
        <Panel title="The place">
          <Slider label="Food" value={params.foodCount} min={0} max={140} step={1} onChange={(foodCount) => change({ foodCount })} />
          <Slider label="Energy each" value={params.energyBudget} min={200} max={1400} step={20} onChange={(energyBudget) => change({ energyBudget })} />
          <Slider label="Mutation" value={params.mutationRate} show={`${Math.round(params.mutationRate * 100)}%`} min={0} max={0.4} step={0.01} onChange={(mutationRate) => change({ mutationRate })} />
          <Choice label="Do they eat each other" options={[{ value: "no", label: "Peaceful" }, { value: "yes", label: "Hunters" }]} value={params.predation ? "yes" : "no"} onChange={(v) => change({ predation: v === "yes" })} />
        </Panel>
        <Panel title="See if you can breed">
          <ul className={styles.goals}>
            {GOALS.map((g) => {
              const now = g.now(world);
              return (
                <li key={g.id} data-done={goals.includes(g.id) || undefined}>
                  <span>{goals.includes(g.id) && <Icon name="check" label="Done" />}{g.label}</span>
                  <b>{g.id === "last" ? `${Math.min(now, g.target)} of ${g.target}` : `${now.toFixed(2)}, want ${g.target}${g.below ? " or less" : ""}`}</b>
                </li>
              );
            })}
          </ul>
        </Panel>
        <Panel>
          <SaveSlot<SavePayload> game="evolution" getState={() => ({ world: live.current, marks })} validate={isSave}
            onLoad={(s) => { setRunning(false); setChosen(null); seen.current.clear(); setMarks(s.marks ?? []); last.current = s.world.generation; show(s.world); }} />
        </Panel>
      </Side>
    </Play>
  );
}

// --- the charts --------------------------------------------------------------

const W = 240;
const LAST = 120;

function Traits({ history, marks }: { history: GenerationRecord[]; marks: number[] }) {
  const h = history.slice(-LAST);
  const H = 120;
  const top = Math.max(1.5, ...h.flatMap((r) => [r.avgSpeed, r.avgSize, r.avgSense])) * 1.06;
  const right = W - 44;
  const x = (g: number) => (h.length < 2 ? 0 : ((g - h[0].generation) / (h.length - 1)) * right);
  const y = (v: number) => H - (v / top) * H;
  const end = h.at(-1);
  // Keep the names at the end of the lines from sitting on each other.
  const names = useMemo(() => {
    if (!end) return [];
    const at = TRAITS.map(([name, key]) => ({ name, y: y(end[key]) })).sort((a, b) => a.y - b.y);
    for (let i = 1; i < at.length; i++) at[i].y = Math.max(at[i].y, at[i - 1].y + 13);
    const spill = Math.max(0, at[2].y - (H - 2));
    return at.map((n) => ({ ...n, y: n.y - spill }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [end, top]);
  return (
    <figure>
      <figcaption>Average traits{h.length > 1 && <span>gen {h[0].generation} to {end!.generation}</span>}</figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={end ? `Speed ${end.avgSpeed.toFixed(2)}, size ${end.avgSize.toFixed(2)}, sense ${end.avgSense.toFixed(2)}` : "Nothing to show yet"}>
        <line className={styles.start} x1="0" x2={right} y1={y(1)} y2={y(1)} />
        {marks.filter((g) => h.length > 1 && g >= h[0].generation && g <= end!.generation).map((g) => <line key={g} className={styles.mark} x1={x(g)} x2={x(g)} y1="0" y2={H}><title>You changed the place here</title></line>)}
        {h.length > 1 && TRAITS.map(([name, key]) => <polyline key={name} data-trait={name} points={h.map((r) => `${x(r.generation).toFixed(1)},${y(r[key]).toFixed(1)}`).join(" ")} />)}
        {names.map((n) => <text key={n.name} data-trait={n.name} x={h.length > 1 ? right + 6 : 6} y={n.y + 4}>{n.name}</text>)}
      </svg>
    </figure>
  );
}

function Numbers({ history }: { history: GenerationRecord[] }) {
  const h = history.slice(-LAST);
  const most = Math.max(20, ...h.map((r) => r.population));
  const at = (r: GenerationRecord, i: number) => `${((i / Math.max(1, h.length - 1)) * W).toFixed(1)} ${(52 - (r.population / most) * 48).toFixed(1)}`;
  return (
    <figure>
      <figcaption>How many{h.length > 0 && <span>most {Math.max(...h.map((r) => r.population))}</span>}</figcaption>
      <svg viewBox={`0 0 ${W} 54`} role="img" aria-label={`Population, ${h.at(-1)?.population ?? FOUNDERS} at the last count`}>
        {h.length > 1 && <><path className={styles.under} d={`M0 54L${h.map(at).join("L")}L${W} 54Z`} /><path className={styles.count} d={`M${h.map(at).join("L")}`} /></>}
      </svg>
    </figure>
  );
}

/** Everyone at once: the averages hide a split. */
function Cloud({ creatures, chosen }: { creatures: Creature[]; chosen: number | null }) {
  const H = 116;
  return (
    <figure>
      <figcaption>Everyone</figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Each creature's speed against its size">
        <path className={styles.axis} d={`M12 0V${H - 14}H${W}`} />
        <text x={W} y={H - 2} textAnchor="end">faster</text>
        <text transform={`translate(8 ${H - 16}) rotate(-90)`}>bigger</text>
        {creatures.filter((c) => c.alive).map((c) => <circle key={c.id} data-chosen={c.id === chosen || undefined} cx={12 + (c.traits.speed / 3) * (W - 18)} cy={H - 14 - (c.traits.size / 3) * (H - 20)} r={c.id === chosen ? 4.5 : 2.4} />)}
      </svg>
    </figure>
  );
}

function Portrait({ creature }: { creature: Creature }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useSheet(ref, 200, 76, (ctx, inks) => drawAnimal(ctx, inks, creature, 108, 38, 0, 2.3));
  return <canvas ref={ref} className={styles.portrait} aria-hidden />;
}
