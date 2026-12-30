"use client";

import { useCallback, useDeferredValue, useEffect, useMemo, useState } from "react";
import styles from "../lab.module.css";
import own from "./xor-net.module.css";
import { Bar, Button, Choice, Dock, Ledger, Mat, Panel, Play, Side, Slider } from "@/app/games/_components/Play";
import { unlock } from "@/lib/arcade";
import { useDemoVisit } from "../_components/useDemoVisit";
import Exercises from "../_components/Exercises";
import Field, { type Tint } from "../_components/Field";
import Plot, { Line } from "../_components/Plot";
import PointPlot from "../_components/PointPlot";
import Transport from "../_components/Transport";
import { CLASS_COLORS, SERIES, seededRng, stablePoint } from "../_components/plot";
import { begin, correct, loss, newNet, output, sample, solved, stuck, total, train, unit, type Bend, type Net, type Sample, type SetName } from "./engine";

// A network training in front of you, with every unit showing its own picture
// of the paper. The big sheet is what they add up to.

const EDGE = 1.6;
const PAPER = [-EDGE, EDGE] as const;
const SETS: { value: SetName | "own"; label: string }[] = [
  { value: "xor", label: "XOR" }, { value: "ring", label: "Ring" }, { value: "moons", label: "Moons" }, { value: "stripes", label: "Stripes" }, { value: "own", label: "Yours" },
];
const BENDS: { value: Bend; label: string; title: string }[] = [
  { value: "tanh", label: "Tanh", title: "A smooth step from one side of its line to the other" },
  { value: "relu", label: "ReLU", title: "Nothing on one side of its line, a ramp on the other" },
  { value: "none", label: "None", title: "No bend at all" },
];
const WIDTHS = [1, 2, 3, 4, 5, 6, 7, 8];
const COUNT = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight"];

const deal = (set: SetName | "own", seed: number) => (set === "own" ? [] : sample(set, seededRng(seed + 4)).map(stablePoint));
/** From strong blue, through bare paper, to strong red. */
const wash = (v: number): Tint => [v > 0 ? "rust" : "blue", 0.5 * Math.min(1, Math.abs(v))];

export default function XorNet() {
  useDemoVisit("xor-net");
  const [set, setSet] = useState<SetName | "own">("xor");
  const [data, setData] = useState<Sample[]>(() => deal("xor", 1));
  const [units, setUnits] = useState(2);
  const [bend, setBend] = useState<Bend>("tanh");
  const [seed, setSeed] = useState(8);
  const [t, setT] = useState(() => begin(newNet(2, "tanh", seededRng(8 * 13))));
  const [lr, setLr] = useState(0.5);
  const [running, setRunning] = useState(false);
  const [look, setLook] = useState<number | null>(null);
  const [brush, setBrush] = useState(0);
  const { net } = t;

  const restart = (over: Partial<{ units: number; bend: Bend; seed: number }> = {}) => {
    setRunning(false);
    setLook(null);
    setT(begin(newNet(over.units ?? units, over.bend ?? bend, seededRng((over.seed ?? seed) * 13))));
  };
  const pick = (next: SetName | "own", from = 1) => { setSet(next); setData(deal(next, from)); restart(); };
  /** Your points now, whatever they started as. */
  const edit = (next: Sample[]) => { setData(next); setSet("own"); };

  const ready = data.some((d) => d.label) && data.some((d) => !d.label);
  const done = solved(net, data);
  const lost = stuck(t, data);
  const right = correct(net, data);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setT((was) => train(was, data, lr, 4)), 50);
    return () => clearInterval(id);
  }, [running, data, lr]);
  useEffect(() => { if (done || lost) setRunning(false); }, [done, lost]);
  // The other patterns don't count: this one is the point.
  useEffect(() => { if (done && set === "xor") unlock("lab-xor"); }, [done, set]);

  const shown = useDeferredValue(net);
  const seen = look !== null && look < net.w.length ? look : null;
  const big = useCallback((x: number, y: number): Tint => wash(seen !== null && seen < shown.w.length ? unit(shown, seen, x, y) : 2 * output(shown, x, y) - 1), [shown, seen]);

  /** Once it's over, running it again starts from the same weights. */
  const run = () => { if (done || lost) restart(); setRunning(!running); };

  const lines = net.w.length;
  const say = !ready ? "It needs at least one point of each color."
    : seen !== null ? `What unit ${seen + 1} sees: one straight line, and which side of it you're on.`
    : done ? `Solved in ${t.epoch} rounds. ${bend === "none" ? "" : lines === 1 ? "One line was enough." : `${COUNT[lines]} straight lines, bent into one answer.`}`
    : lost && bend === "none" ? "Stuck. With no bend, any number of units still adds up to one straight line."
    : lost && set === "xor" && lines > 1 ? "Stuck, though this many units could do it. It started somewhere unlucky: try new weights."
    : lost ? `Stuck at ${right} of ${data.length}. ${lines === 1 ? "One unit is one straight line." : "It may need more lines."}`
    : t.epoch === 0 ? "Untrained: the weights are random, and so is the answer."
    : `${right} of ${data.length} right after ${t.epoch} rounds.`;

  return (
    <Play>
      <Bar>
        <Choice label="Points" options={SETS} value={set} onChange={(s) => pick(s)} />
        <Transport running={running} ready={ready} onRun={run} onStep={done || lost ? undefined : () => setT(train(t, data, lr))} onReset={() => restart()} />
      </Bar>
      <Mat wide caption={say}>
        <div className={own.bench}>
          <Diagram net={shown} look={seen} onLook={setLook} />
          <PointPlot domain={PAPER} range={PAPER} equal leave={330} xTicks={3} yTicks={3} label={seen === null ? "What the network says about every spot on the paper" : `What unit ${seen + 1} sees`}
            points={data.map((d) => ({ ...d, color: CLASS_COLORS[d.label], ring: t.epoch > 0 && (total(net, d.x, d.y) > 0 ? 1 : 0) !== d.label }))} radius={set === "xor" ? 9 : 6}
            back={() => <Field at={big} domain={PAPER} range={PAPER} across={90} down={90} />}
            onAdd={(p) => edit([...data, { ...p, label: brush }])}
            onMove={(i, p) => edit(data.map((d, j) => (j === i ? { ...d, ...p } : d)))}
            onRemove={(i) => edit(data.filter((_, j) => j !== i))}>
            {(s) => net.w.map(([a, b, c], i) => {
              // Where this unit's sum is zero, drawn well past the paper's edge.
              const size = Math.hypot(a, b);
              if (size < 1e-3) return null;
              const [px, py] = [(-a * c) / (size * size), (-b * c) / (size * size)];
              const ends = [-6, 6].map((k) => [px - (b / size) * k, py + (a / size) * k] as const);
              return <Line key={i} scale={s} points={ends} color="var(--ink)" width={seen === i ? 2.6 : 1.3} dash={seen === i ? undefined : "6 5"} opacity={seen === null || seen === i ? 0.75 : 0.25} />;
            })}
          </PointPlot>
        </div>
        <Dock>
          <p>{say}</p>
          <Button kind="primary" icon={running ? "pause" : "play"} disabled={!ready} onClick={run}>{running ? "Pause" : "Run"}</Button>
        </Dock>
      </Mat>
      <Side>
        <Panel>
          <Slider label="Hidden units" value={units} show={String(units)} min={WIDTHS[0]} max={WIDTHS[WIDTHS.length - 1]} step={1} onChange={(u) => { setUnits(u); restart({ units: u }); }} />
          <Choice label="Bend" show options={BENDS} value={bend} onChange={(b) => { setBend(b); restart({ bend: b }); }} />
          <Slider label="Learning rate" value={lr} show={lr.toFixed(1)} min={0.1} max={3} step={0.1} onChange={setLr} />
          <div className={styles.transport}>
            <Button icon="die" onClick={() => { setSeed(seed + 1); restart({ seed: seed + 1 }); }}>New weights</Button>
          </div>
        </Panel>
        <Panel title="Loss">
          <Plot domain={[0, Math.max(200, t.epoch)]} range={[0, 0.9]} ratio={0.5} xTicks={4} yTicks={3} label="Loss by round">
            {(s) => (
              <>
                <line x1={0} x2={s.width} y1={s.y(Math.LN2)} y2={s.y(Math.LN2)} stroke="var(--ink)" strokeDasharray="3 4" opacity={0.6} />
                <Line scale={s} points={t.losses} color={SERIES.violet} width={2.2} />
              </>
            )}
          </Plot>
          <Ledger rows={[["Loss", ready ? loss(net, data).toFixed(3) : ""], ["Right", ready ? `${right} of ${data.length}` : ""]]} />
          <p className={styles.small}>The dashed line is what a coin toss scores.</p>
        </Panel>
        {shown.w.length === 2 && ready && <Folded net={shown} data={data} />}
        <Panel title="Your own points">
          <Choice label="New points are" value={brush} onChange={setBrush} options={[0, 1].map((v) => ({ value: v, label: <><i className={styles.dab} style={{ background: CLASS_COLORS[v] }} />{v ? "Red" : "Blue"}</> }))} />
        </Panel>
        <Exercises slug="xor-net" items={[
          { id: "one", ask: "Try XOR with one hidden unit, until it gives up.", done: set === "xor" && net.w.length === 1 && lost,
            shows: "One unit draws one straight line, and no straight line puts red on one side and blue on the other. It took the field years to get over this." },
          { id: "two", ask: "Now solve it with two.", done: set === "xor" && net.w.length === 2 && done,
            shows: "Look at the folded paper. The units moved two of the same color together, and there one line is enough. Nobody told it to: that's what training found." },
          { id: "ring", ask: "Solve Ring with as few units as you can.", done: set === "ring" && done && net.w.length === 3,
            shows: "Three, and it makes a triangle. Two straight lines can't fence anything in." },
        ]} />
      </Side>
    </Play>
  );
}

/** Every unit as a small picture of what it sees, wired up by weight. */
function Diagram({ net, look, onLook }: { net: Net; look: number | null; onLook: (i: number | null) => void }) {
  const n = net.w.length;
  const row = (i: number) => ((i + 0.5) / n) * 100;
  const views = useMemo(() => net.w.map((_, i) => (x: number, y: number) => wash(unit(net, i, x, y))), [net]);
  const wire = (w: number) => ({ stroke: w >= 0 ? SERIES.rust : SERIES.blue, strokeWidth: Number(Math.min(7, 0.5 + Math.abs(w) * 1.1).toFixed(2)) });
  return (
    <div className={own.diagram} data-many={n > 5 || undefined}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
        {net.w.map((w, i) => [30, 70].map((y, k) => <line key={`${i}${k}`} x1={12} y1={y} x2={56} y2={row(i)} {...wire(w[k])} />))}
        {net.w.map((_, i) => <line key={i} x1={56} y1={row(i)} x2={100} y2={50} {...wire(net.v[i])} />)}
      </svg>
      <span className={own.input} style={{ top: "30%" }}>across</span>
      <span className={own.input} style={{ top: "70%" }}>up</span>
      {net.w.map((_, i) => (
        <button key={i} type="button" className={own.unit} style={{ top: `${row(i)}%` }} aria-pressed={look === i} aria-label={`Unit ${i + 1}: show what it sees`} onClick={() => onLook(look === i ? null : i)}>
          <Field at={views[i]} domain={PAPER} range={PAPER} across={28} down={28} />
        </button>
      ))}
    </div>
  );
}

const RULES = [-1.6, -1.2, -0.8, -0.4, 0, 0.4, 0.8, 1.2, 1.6];
const ALONG = Array.from({ length: 33 }, (_, i) => -EDGE + (i / 32) * 2 * EDGE);

/** With two units, everything the last layer gets to see fits on a sheet: the
 *  same graph paper, folded by the hidden layer. */
function Folded({ net, data }: { net: Net; data: readonly Sample[] }) {
  const to = (x: number, y: number) => [unit(net, 0, x, y), unit(net, 1, x, y)] as const;
  const reach = net.bend === "tanh" ? 1.12 : Math.max(0.5, ...[[-1, -1], [-1, 1], [1, -1], [1, 1]].flatMap(([a, b]) => to(a * EDGE, b * EDGE).map(Math.abs))) * 1.08;
  const least = net.bend === "relu" ? -0.12 * reach : -reach;
  const [a, b, c] = net.v;
  const size = Math.hypot(a, b) || 1;
  const foot = [(-a * c) / (size * size), (-b * c) / (size * size)];
  return (
    <Panel title="The paper, as the last layer sees it">
      <Plot domain={[least, reach]} range={[least, reach]} ratio={0.86} xTicks={3} yTicks={3} grid={false} xLabel="Unit 1" yLabel="Unit 2" label="The points after the hidden layer has moved them, and the one line that's left to draw"
        over={(s) => data.map((d, i) => { const [x, y] = to(d.x, d.y); return <circle key={i} className={own.moved} r={data.length > 12 ? 4 : 7} style={{ fill: CLASS_COLORS[d.label], transform: `translate(${s.x(x).toFixed(1)}px, ${s.y(y).toFixed(1)}px)` }} />; })}>
        {(s) => (
          <>
            {RULES.map((r) => [
              <Line key={`a${r}`} scale={s} points={ALONG.map((k) => to(k, r))} color="var(--ink)" width={0.8} opacity={0.4} />,
              <Line key={`b${r}`} scale={s} points={ALONG.map((k) => to(r, k))} color="var(--ink)" width={0.8} opacity={0.4} />,
            ])}
            <Line scale={s} points={[-9, 9].map((k) => [foot[0] - (b / size) * k * reach, foot[1] + (a / size) * k * reach] as const)} color="var(--ink)" width={2.6} />
          </>
        )}
      </Plot>
    </Panel>
  );
}
