"use client";

import { useCallback, useDeferredValue, useMemo, useState } from "react";
import styles from "../lab.module.css";
import { Bar, Button, Choice, Dock, Ledger, Mat, Panel, Play, Side, Slider } from "@/app/games/_components/Play";
import { useDemoVisit } from "../_components/useDemoVisit";
import Exercises from "../_components/Exercises";
import Field, { type Tint } from "../_components/Field";
import PointPlot from "../_components/PointPlot";
import { CLASS_COLORS, contours, seededRng, stablePoint } from "../_components/plot";
import Lift from "./Lift";
import { fit, right, sample, score, street, type KernelKind, type Labeled, type SetName } from "./engine";

// The widest street between two classes, refitted as fast as you can drag.

const DOMAIN = [-6, 6] as const;
const RANGE = [-4.1, 4.1] as const;
const SETS: { value: SetName | "blank"; label: string }[] = [
  { value: "apart", label: "Apart" }, { value: "mixed", label: "Mixed" }, { value: "rings", label: "Rings" }, { value: "moons", label: "Moons" }, { value: "corners", label: "Corners" }, { value: "blank", label: "Blank" },
];
const KERNELS: { value: KernelKind; label: string; title: string }[] = [
  { value: "linear", label: "None", title: "A straight street" },
  { value: "cubic", label: "Cubic", title: "Bends as a cubic can" },
  { value: "rbf", label: "RBF", title: "Every point is a bump, and they add up" },
];
const first = sample("apart", 44, seededRng(3)).map(stablePoint);

export default function SVM() {
  useDemoVisit("svm");
  const [set, setSet] = useState<SetName | "blank">("apart");
  const [seed, setSeed] = useState(3);
  const [points, setPoints] = useState<Labeled[]>(first);
  const [brush, setBrush] = useState(0);
  const [strict, setStrict] = useState(0);
  const [reach, setReach] = useState(-0.5);
  const [kind, setKind] = useState<KernelKind>("linear");
  const [side, setSide] = useState(false);
  /** How far points that hold nothing up have been dragged. */
  const [idle, setIdle] = useState(0);

  const C = 10 ** strict;
  const gamma = 10 ** reach;
  const machine = useMemo(() => fit(points, { kind, gamma }, C), [points, kind, gamma, C]);
  const holding = useMemo(() => new Set(machine.support.map((s) => s.index)), [machine]);
  const slow = useDeferredValue(machine);
  const wash = useCallback((x: number, y: number): Tint => { const s = score(slow, x, y); return [s > 0 ? "rust" : "blue", 0.05 + 0.2 * Math.min(1, Math.abs(s))]; }, [slow]);

  // Points it never saw, from the same place as the ones it did.
  const fresh = useMemo(() => (set === "blank" ? [] : sample(set, 400, seededRng(seed + 500))), [set, seed]);
  const fits = points.length > 0 ? right(machine, points) : 0;
  const holds = fresh.length > 0 && machine.support.length > 0 ? right(slow, fresh) / fresh.length : null;
  const width = street(machine);
  const ready = machine.support.length > 0;

  const deal = (next: SetName | "blank", from = seed) => {
    setSet(next);
    setSeed(from);
    setPoints(next === "blank" ? [] : sample(next, 44, seededRng(from)));
  };

  const missed = points.length - fits;
  const say = !ready ? "It needs at least one point of each color."
    : side ? "Each spot is as high as its score. The flat sheet is the cut."
    : kind === "linear" && (set === "rings" || set === "corners") ? "No straight street gets through this. Give it a kernel."
    : missed === 0 ? `Everything is on its own side. ${machine.support.length} points are holding the street up.`
    : `${missed} on the wrong side. It pays for each one, and C sets the price.`;

  return (
    <Play>
      <Bar>
        <Choice label="Points" options={SETS} value={set} onChange={(s) => deal(s)} />
        <Choice label="View" options={[{ value: 0, label: "From above" }, { value: 1, label: "From the side" }]} value={side ? 1 : 0} onChange={(v) => setSide(v === 1)} disabled={!ready} />
      </Bar>
      <Mat wide caption={say}>
        {side && ready ? <Lift machine={machine} points={points} domain={DOMAIN} range={RANGE} /> : (
          <PointPlot domain={DOMAIN} range={RANGE} equal leave={330} label="Two classes of points, and the street between them"
            points={points.map((p, i) => ({ ...p, color: CLASS_COLORS[p.label], ring: holding.has(i) }))}
            back={() => ready && <Field at={wash} domain={DOMAIN} range={RANGE} />}
            onAdd={(p) => setPoints((all) => [...all, { ...p, label: brush }])}
            onMove={(i, p) => {
              if (!holding.has(i) && points[i]) setIdle((d) => d + Math.hypot(p.x - points[i].x, p.y - points[i].y));
              setPoints((all) => all.map((q, j) => (j === i ? { ...q, ...p } : q)));
            }}
            onRemove={(i) => setPoints((all) => all.filter((_, j) => j !== i))}>
            {(s) => {
              if (!ready) return null;
              const [kerb, cut, other] = contours((x, y) => score(machine, x, y), s, [-1, 0, 1]);
              return (
                <g fill="none" stroke="var(--ink)" strokeLinecap="round">
                  <path d={kerb + other} strokeWidth={1.3} strokeDasharray="6 5" />
                  <path d={cut} strokeWidth={2.6} />
                </g>
              );
            }}
          </PointPlot>
        )}
        <Dock>
          <p>{say}</p>
          <Button onClick={() => setBrush(1 - brush)}><i className={styles.dab} style={{ background: CLASS_COLORS[brush] }} />Adding {brush ? "red" : "blue"}</Button>
        </Dock>
      </Mat>
      <Side>
        <Panel>
          <Choice label="Kernel" show options={KERNELS} value={kind} onChange={setKind} />
          <Slider label="C, the price of a miss" value={strict} show={C < 1 ? C.toFixed(2) : C.toFixed(C < 10 ? 1 : 0)} min={-1.5} max={2} step={0.05} onChange={setStrict} />
          <Slider label="γ, how fast a point's reach fades" value={reach} show={gamma.toFixed(gamma < 1 ? 2 : 1)} min={-1.5} max={1.3} step={0.05} onChange={setReach} disabled={kind !== "rbf"} />
        </Panel>
        <Panel title="How it does">
          <Ledger rows={[
            ["These points", points.length ? `${Math.round((fits / points.length) * 100)}%` : ""],
            fresh.length > 0 && ["400 new ones", holds === null ? "" : `${Math.round(holds * 100)}%`],
            ["Holding it up", ready ? `${machine.support.length} of ${points.length}` : ""],
            width !== null && ["Street width", width.toFixed(2)],
          ]} />
        </Panel>
        <Panel title="Adding points">
          <Choice label="New points are" value={brush} onChange={setBrush} options={[0, 1].map((v) => ({ value: v, label: <><i className={styles.dab} style={{ background: CLASS_COLORS[v] }} />{v ? "Red" : "Blue"}</> }))} />
          {set !== "blank" && <div className={styles.transport}><Button icon="die" onClick={() => deal(set, Math.floor(Math.random() * 1e6))}>New points</Button></div>}
        </Panel>
        <Exercises slug="svm" items={[
          { id: "idle", ask: "Drag a point that has no ring around it.", done: idle > 0.8,
            shows: "Nothing happened. Only the ringed ones hold the street up, and you could throw the rest away and get the same answer." },
          { id: "rings", ask: "Get every point right on Rings.", done: set === "rings" && ready && missed === 0,
            shows: "No straight line can. Look at it from the side: the kernel lifts the paper, and up there a flat cut is enough. Seen from above, that cut is a circle." },
          { id: "learned", ask: "On Mixed, get every point right and still do badly on new ones.", done: set === "mixed" && ready && missed === 0 && holds !== null && holds < 0.8,
            shows: "It drew an island around each point. That's memorizing. A wider street gets a few of these wrong and more of the next ones right." },
        ]} />
      </Side>
    </Play>
  );
}
