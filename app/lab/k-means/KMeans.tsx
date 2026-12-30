"use client";

import { useCallback, useDeferredValue, useEffect, useMemo, useState } from "react";
import styles from "../lab.module.css";
import { Bar, Button, Choice, Dock, Ledger, Mat, Panel, Play, Side } from "@/app/games/_components/Play";
import { useDemoVisit } from "../_components/useDemoVisit";
import Exercises from "../_components/Exercises";
import Field, { type Tint } from "../_components/Field";
import Plot, { Line } from "../_components/Plot";
import PointPlot, { type PlotPoint } from "../_components/PointPlot";
import Transport from "../_components/Transport";
import { CLUSTER_COLORS, SERIES, seededRng, stablePoint } from "../_components/plot";
import type { DataInk } from "@/lib/useSheet";
import { assign, bestCost, converged, inertia, kmeansPlusPlus, sample, settle, start, updateCentroids, type Dataset, type InitMode, type Pt } from "./engine";

// k-means one half-step at a time. Watching it alternate is the lesson, and so
// is watching it finish, sure of itself, somewhere wrong.

const DOMAIN = [-6, 6] as const;
const RANGE = [-4.2, 4.2] as const;
const INKS: DataInk[] = ["blue", "rust", "green", "gold", "violet", "teal"];
const KS = [1, 2, 3, 4, 5, 6];
/** This much worse than the best start is a different, worse answer. */
const STUCK = 1.1;
const SETS: { value: Dataset | "blank"; label: string }[] = [
  { value: "blobs", label: "Blobs" }, { value: "uneven", label: "Uneven" }, { value: "moons", label: "Moons" }, { value: "rings", label: "Rings" }, { value: "blank", label: "Blank" },
];
const INITS: { value: InitMode; label: string; title: string }[] = [
  { value: "plusplus", label: "Spread", title: "k-means++: each center starts far from the others" },
  { value: "random", label: "Random", title: "Each center starts on a point picked at random" },
  { value: "bad", label: "Corner", title: "All of them start together in a corner" },
];

interface Fit { centers: Pt[]; labels: number[] | null; next: "assign" | "update"; rounds: number; settled: boolean; trail: Pt[][] }

const begin = (points: Pt[], k: number, mode: InitMode, seed: number): Fit => {
  const centers = points.length ? start(points, k, mode, seededRng(seed * 31 + 7)) : [];
  return { centers, labels: null, next: "assign", rounds: 0, settled: false, trail: [centers] };
};

function step(fit: Fit, points: Pt[]): Fit {
  if (fit.settled || fit.centers.length === 0) return fit;
  if (fit.next === "assign") {
    const labels = assign(points, fit.centers);
    return { ...fit, labels, next: "update", settled: fit.labels !== null && converged(labels, fit.labels) };
  }
  const centers = updateCentroids(points, fit.labels!, fit.centers.length, fit.centers);
  return { ...fit, centers, next: "assign", rounds: fit.rounds + 1, trail: [...fit.trail, centers] };
}

const first = (() => { const s = sample("blobs", seededRng(977)); return { ...s, points: s.points.map(stablePoint) }; })();

export default function KMeans() {
  useDemoVisit("k-means");
  const [set, setSet] = useState<Dataset | "blank">("blobs");
  const [data, setData] = useState(first);
  const { points, groups } = data;
  const [k, setK] = useState(3);
  const [mode, setMode] = useState<InitMode>("plusplus");
  const [seed, setSeed] = useState(1);
  const [fit, setFit] = useState<Fit>(() => begin(first.points, 3, "plusplus", 1));
  const [running, setRunning] = useState(false);

  const restart = (over: Partial<{ points: Pt[]; k: number; mode: InitMode; seed: number }> = {}) => {
    setRunning(false);
    setFit(begin(over.points ?? points, over.k ?? k, over.mode ?? mode, over.seed ?? seed));
  };
  const deal = (kind: Dataset | "blank", from = Math.floor(Math.random() * 1e6)) => {
    const next = kind === "blank" ? { points: [], groups: 0 } : sample(kind, seededRng(from));
    setSet(kind);
    setData(next);
    restart({ points: next.points });
  };

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setFit((f) => step(f, points)), 550);
    return () => clearInterval(id);
  }, [running, points]);
  useEffect(() => { if (fit.settled) setRunning(false); }, [fit.settled]);

  /** The data moved under it: keep the centers, and let it carry on. */
  const edit = (next: Pt[]) => {
    setData({ points: next, groups });
    setFit((f) => (f.centers.length < k
      ? begin(next, Math.min(k, next.length), mode, seed)
      : { ...f, labels: f.labels && assign(next, f.centers), next: f.labels ? "update" : "assign", settled: false }));
  };

  // What the answer ought to cost, and how often this way of starting misses it.
  const slow = useDeferredValue(points);
  const costs = useMemo(() => (slow.length < 6 ? null : KS.map((n) => bestCost(slow, n, seededRng(5), 12))), [slow]);
  const misses = useMemo(() => {
    if (!costs) return 0;
    let n = 0;
    for (let i = 0; i < 60; i++) if (settle(slow, start(slow, k, mode, seededRng(i * 31 + 7))).cost > costs[k - 1] * STUCK) n++;
    return n;
  }, [slow, costs, k, mode]);

  const cost = fit.labels ? inertia(points, fit.labels, fit.centers) : null;
  const stuck = fit.settled && cost !== null && costs !== null && cost > costs[k - 1] * STUCK;
  const run = () => { if (fit.settled) restart(); setRunning(!running); };
  const many = () => {
    setRunning(false);
    let best = settle(points, kmeansPlusPlus(points, k, seededRng(1)));
    for (let i = 2; i <= 20; i++) { const r = settle(points, kmeansPlusPlus(points, k, seededRng(i))); if (r.cost < best.cost) best = r; }
    setFit({ centers: best.centers, labels: best.labels, next: "assign", rounds: best.rounds, settled: true, trail: [best.centers] });
  };

  const zones = useCallback((x: number, y: number): Tint => [INKS[assign([{ x, y }], fit.centers)[0]], 0.17], [fit.centers]);
  const color = (i: number) => (fit.labels && fit.labels[i] !== undefined ? CLUSTER_COLORS[fit.labels[i]] : "color-mix(in srgb, var(--ink) 55%, var(--paper))");
  const marks: PlotPoint[] = [
    ...fit.centers.map((c, i) => ({ ...c, color: CLUSTER_COLORS[i], center: true })),
    ...points.map((p, i) => ({ ...p, color: color(i) })),
  ];
  const n = fit.centers.length;

  const say = points.length < k ? "Click to put some points down."
    : stuck ? `Finished, ${Math.round((cost! / costs![k - 1] - 1) * 100)}% worse than it could be. No single step can improve it, so it stops.`
    : fit.settled ? "Finished: nobody changed sides, so the centers have nowhere to go."
    : fit.labels === null ? "Next, every point joins its nearest center."
    : fit.next === "update" ? "Next, each center moves to the middle of the points that joined it."
    : "Next, every point looks again for its nearest center.";

  return (
    <Play>
      <Bar>
        <Choice label="Points" options={SETS} value={set} onChange={(s) => deal(s)} />
        <Transport running={running} ready={points.length >= k} onRun={run} step={fit.next === "assign" ? "Assign" : "Move"}
          onStep={fit.settled ? undefined : () => setFit((f) => step(f, points))} onReset={() => restart()} />
      </Bar>
      <Mat wide caption={say}>
        <PointPlot domain={DOMAIN} range={RANGE} equal leave={330} label="Points on graph paper, and the centers k-means has given them" points={marks}
          back={() => fit.labels && n > 0 && <Field at={zones} domain={DOMAIN} range={RANGE} across={240} down={168} hard />}
          onAdd={(p) => {
            edit([...points, p]);
            // Until there are enough points, each one brings a center with it, and those are listed first.
            return (n < k ? Math.min(k, points.length + 1) : n) + points.length;
          }}
          onMove={(i, p) => {
            if (i >= n) edit(points.map((q, j) => (j === i - n ? p : q)));
            else setFit((f) => {
              const centers = f.centers.map((c, j) => (j === i ? p : c));
              return { ...f, centers, labels: f.labels && assign(points, centers), next: f.labels ? "update" : "assign", settled: false, trail: [centers] };
            });
          }}
          onRemove={(i) => { if (i >= n) edit(points.filter((_, j) => j !== i - n)); }}
        >
          {(s) => (
            <>
              {fit.labels && points.map((p, i) => {
                const c = fit.centers[fit.labels![i]];
                return c && <line key={i} x1={s.x(p.x)} y1={s.y(p.y)} x2={s.x(c.x)} y2={s.y(c.y)} stroke={color(i)} strokeWidth={1} opacity={0.35} />;
              })}
              {fit.centers.map((_, i) => <Line key={i} scale={s} points={fit.trail.map((c) => [c[i]?.x ?? 0, c[i]?.y ?? 0] as const)} color={CLUSTER_COLORS[i]} dash="3 4" />)}
            </>
          )}
        </PointPlot>
        <Dock>
          <p>{say}</p>
          <Button kind="primary" icon={running ? "pause" : "play"} disabled={points.length < k} onClick={run}>{running ? "Pause" : "Run"}</Button>
        </Dock>
      </Mat>
      <Side>
        <Panel title="How many clusters">
          <Choice label="Clusters" options={KS.map((v) => ({ value: v, label: v }))} value={k} onChange={(v) => { setK(v); restart({ k: v }); }} />
          <Plot domain={[0.6, 6.4]} range={[0, (costs?.[0] ?? 1) * 1.08]} ratio={0.6} xTicks={6} yTicks={3} yLabel="Cost, by number of clusters" label="The best cost found for each number of clusters"
            over={(s) => (
              <>
                {costs?.map((c, i) => <circle key={i} cx={s.x(i + 1)} cy={s.y(c)} r={i + 1 === k ? 5.5 : 3.5} style={{ fill: i + 1 === k ? SERIES.rust : SERIES.ink }} />)}
                {cost !== null && costs && <circle cx={s.x(k)} cy={s.y(Math.min(cost, costs[0] * 1.05))} r={5.5} fill="none" stroke={SERIES.rust} strokeWidth={2} />}
              </>
            )}>
            {(s) => costs && <Line scale={s} points={costs.map((c, i) => [i + 1, c] as const)} color={SERIES.ink} width={1.6} />}
          </Plot>
          <Ledger rows={[["Rounds", fit.rounds], ["Cost now", cost === null ? "" : cost.toFixed(0)], ["Best known", costs ? costs[k - 1].toFixed(0) : ""]]} />
        </Panel>
        <Panel title="Where the centers start">
          <Choice label="Start" options={INITS} value={mode} onChange={(m) => { setMode(m); restart({ mode: m }); }} />
          <p className={styles.small}>{costs ? `Started this way 60 times, it got stuck ${misses === 0 ? "in none of them" : misses === 1 ? "once" : `${misses} times`}.` : "It needs a few more points."}</p>
          <div className={styles.transport}>
            <Button icon="die" disabled={points.length < k} onClick={() => { setSeed(seed + 1); restart({ seed: seed + 1 }); }}>New start</Button>
            <Button disabled={points.length < k} onClick={many} title="Start 20 times and keep the cheapest answer">Best of 20</Button>
            {set !== "blank" && <Button kind="quiet" onClick={() => deal(set)}>New points</Button>}
          </div>
        </Panel>
        <Exercises slug="k-means" items={[
          { id: "elbow", ask: "Pick the number of clusters the curve bends at, and get a good answer there.", done: set === "blobs" && fit.settled && !stuck && k === groups && costs !== null,
            shows: "More clusters always cost less, so the cost alone can't choose for you. The bend is where one more stops being worth it." },
          { id: "stuck", ask: "Now get it to finish on a bad answer there.", done: stuck,
            shows: "Every step it took was an improvement, right up until none was left. Finished isn't the same as right, which is why people run it several times." },
          { id: "shapes", ask: "Let it finish on Moons or Rings.", done: (set === "moons" || set === "rings") && fit.settled && n > 1,
            shows: "It can only cut the paper with straight lines, halfway between centers. You see two shapes. All it ever looks for is middles." },
        ]} />
      </Side>
    </Play>
  );
}
