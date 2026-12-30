"use client";

import { useMemo, useState, type ReactNode } from "react";
import styles from "../lab.module.css";
import { Bar, Button, Choice, Dock, Ledger, Mat, Panel, Play, Side, Slider } from "@/app/games/_components/Play";
import { useDemoVisit } from "../_components/useDemoVisit";
import Exercises from "../_components/Exercises";
import Plot, { Line } from "../_components/Plot";
import PointPlot from "../_components/PointPlot";
import { SERIES, seededRng, stablePoint, type Scale } from "../_components/plot";
import { SPAN, at, chance, fitCurve, fitS, miss, sampleAnswers, samplePoints, tally, tilt, type Answer, type Penalty, type Shape, type XY } from "./engine";

// Two sheets, one idea: choose the curve that makes the data least surprising.
// On the first the answer is a number, on the second it's a yes or a no.

type Kind = "number" | "yesno";
const COUNT = 24;
const POWERS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const steps = (a: number, b: number, n = 160) => Array.from({ length: n + 1 }, (_, i) => a + (i / n) * (b - a));
const percent = (v: number) => `${Math.round(v * 100)}%`;

export default function Regression() {
  useDemoVisit("regression");
  const [kind, setKind] = useState<Kind>("number");
  const tabs = <Choice label="Predict" options={[{ value: "number", label: "A number" }, { value: "yesno", label: "Yes or no" }]} value={kind} onChange={setKind} />;
  return kind === "number" ? <NumberSheet tabs={tabs} /> : <YesNoSheet tabs={tabs} />;
}

/** One list for both sheets. Each only knows about its own part of it. */
function Tasks({ stray = false, overfit = false, cut = false }: { stray?: boolean; overfit?: boolean; cut?: boolean }) {
  return (
    <Exercises slug="regression" items={[
      { id: "stray", ask: "On Stray point, count plain misses instead of squares.", done: stray,
        shows: "Squaring makes one big mistake worth more than many small ones, so a single bad reading drags the whole line. Counted plainly, it's just one vote." },
      { id: "overfit", ask: "On Curve, get the solid points nearly right and the hollow ones badly wrong.", done: overfit,
        shows: "It threaded the points it could see and went wild in between. It never saw the hollow ones, which is why you can trust what they say." },
      { id: "cut", ask: "On Yes or no, move the cutoff until nobody is missed.", done: cut,
        shows: "Now count the false alarms that cost. The curve only gives you a chance. Where to cut is up to you, and it depends on which mistake is worse." },
    ]} />
  );
}

/** Every third point is kept back: drawn hollow, and never shown to the fit. */
type Held = XY & { held: boolean };
const deal = (shape: Shape, seed: number): Held[] => samplePoints(shape, COUNT, seededRng(seed)).map((p, i) => ({ ...stablePoint(p), held: i % 3 === 1 }));

function NumberSheet({ tabs }: { tabs: ReactNode }) {
  const [shape, setShape] = useState<Shape | "blank">("line");
  const [points, setPoints] = useState<Held[]>(() => deal("line", 3));
  const [degree, setDegree] = useState(1);
  const [calm, setCalm] = useState(0);
  const [penalty, setPenalty] = useState<Penalty>("squares");
  const [boxes, setBoxes] = useState(true);

  // The slider is a power of ten, with "none" at the bottom.
  const ridge = calm === 0 ? 0 : 10 ** (calm - 4);
  const seen = useMemo(() => points.filter((p) => !p.held), [points]);
  const kept = useMemo(() => points.filter((p) => p.held), [points]);
  const fit = useMemo(() => fitCurve(seen, degree, ridge, penalty), [seen, degree, ridge, penalty]);
  const byPower = useMemo(() => POWERS.map((d) => { const f = fitCurve(seen, d, ridge, penalty); return { seen: miss(f, seen), kept: miss(f, kept) }; }), [seen, kept, ridge, penalty]);
  const [near, far] = [miss(fit, seen), miss(fit, kept)];
  const bestPower = kept.length ? POWERS[byPower.reduce((b, e, i) => (e.kept < byPower[b].kept ? i : b), 0)] : 0;

  const start = (s: Shape | "blank", seed = 3) => {
    setShape(s);
    setPoints(s === "blank" ? [] : deal(s, seed));
    if (s === "stray") setDegree(1);
  };
  const say = seen.length < 2 ? "Click to put some points down."
    : degree === 1 && penalty === "squares" && ridge > 0 ? "Every miss is a square, but now a slope costs something too, so it settles for a flatter line and more area."
    : degree === 1 && penalty === "squares" ? "Every miss is a square. This is the line that makes their total area smallest."
    : degree === 1 ? "Every miss counts by its length alone, so a wild point can't shout."
    : kept.length && far > near * 2 ? `Off by ${near.toFixed(2)} on the points it saw, and ${far.toFixed(2)} on the ones it didn't.`
    : degree === bestPower ? "This is about as bendy as it should be: the hollow points agree."
    : `Powers of x up to ${degree}, fitted to the solid points only.`;

  const area = (s: Scale) => seen.map((p, i) => {
    const y = at(fit, p.x);
    const side = Math.abs(s.y(p.y) - s.y(y));
    // On whichever side of the point has the room.
    const x = s.x(p.x) + (p.x > 0 ? -side : 0);
    return penalty === "squares" && boxes
      ? <rect key={i} x={x} y={Math.min(s.y(p.y), s.y(y))} width={side} height={side} style={{ fill: SERIES.rust, stroke: SERIES.rust }} fillOpacity={0.13} strokeOpacity={0.55} />
      : <line key={i} x1={s.x(p.x)} x2={s.x(p.x)} y1={s.y(p.y)} y2={s.y(y)} style={{ stroke: SERIES.rust }} strokeWidth={2} opacity={0.6} />;
  });

  return (
    <Play>
      <Bar>
        {tabs}
        <Choice label="Points" options={[{ value: "line", label: "Line" }, { value: "curve", label: "Curve" }, { value: "stray", label: "Stray point" }, { value: "blank", label: "Blank" }]} value={shape} onChange={(s) => start(s)} />
      </Bar>
      <Mat wide caption={say}>
        <PointPlot domain={[-SPAN, SPAN]} range={[-4, 4]} equal leave={330} label="Points, and the curve fitted to them"
          points={points.map((p) => ({ ...p, color: SERIES.blue, hollow: p.held }))}
          onAdd={(p) => setPoints((all) => [...all, { ...p, held: all.length % 3 === 1 }])}
          onMove={(i, p) => setPoints((all) => all.map((q, j) => (j === i ? { ...q, ...p } : q)))}
          onRemove={(i) => setPoints((all) => all.filter((_, j) => j !== i))}>
          {(s) => seen.length > 0 && (
            <>
              {area(s)}
              <Line scale={s} points={steps(-SPAN, SPAN).map((x) => [x, Math.max(-60, Math.min(60, at(fit, x)))] as const)} color={SERIES.ink} width={2.8} />
            </>
          )}
        </PointPlot>
        <Dock>
          <p>{say}</p>
          <Button disabled={degree >= 11} onClick={() => setDegree(degree + 1)}>More bend</Button>
        </Dock>
      </Mat>
      <Side>
        <Panel>
          <Choice label="Add up" show options={[{ value: "squares", label: "Squares" }, { value: "absolute", label: "Plain misses" }]} value={penalty} onChange={setPenalty} />
          <Slider label="Highest power of x" value={degree} show={String(degree)} min={1} max={11} step={1} onChange={setDegree} />
          <Slider label="Charge for wiggling" value={calm} show={ridge === 0 ? "none" : ridge < 0.01 ? ridge.toFixed(3) : ridge.toFixed(ridge < 1 ? 2 : 0)} min={0} max={6} step={0.25} onChange={setCalm} />
          <label className={styles.check}><input type="checkbox" checked={boxes} disabled={penalty !== "squares"} onChange={(e) => setBoxes(e.target.checked)} />Draw the squares</label>
        </Panel>
        <Panel title="Typical miss, by power">
          <Plot domain={[0.5, 11.5]} range={[0, 2.5]} ratio={0.62} yTicks={3} xTicks={6} label="The typical miss on seen and unseen points for each power"
            over={(s) => <>{(["seen", "kept"] as const).map((k) => byPower[degree - 1][k] <= 2.5 && (
              <circle key={k} cx={s.x(degree)} cy={s.y(byPower[degree - 1][k])} r={5} style={k === "kept" ? { fill: "var(--paper)", stroke: SERIES.rust, strokeWidth: 2.2 } : { fill: SERIES.blue }} />
            ))}</>}>
            {(s) => (
              <>
                <Line scale={s} points={byPower.map((e, i) => [i + 1, Math.min(4, e.seen)] as const)} color={SERIES.blue} />
                {kept.length > 0 && <Line scale={s} points={byPower.map((e, i) => [i + 1, Math.min(4, e.kept)] as const)} color={SERIES.rust} dash="6 4" />}
              </>
            )}
          </Plot>
          <Ledger rows={[
            [<><i className={styles.dab} style={{ background: SERIES.blue }} />Solid, which it saw</>, seen.length ? near.toFixed(2) : ""],
            [<><i className={styles.dab} style={{ background: "transparent", boxShadow: `inset 0 0 0 2px ${SERIES.rust}` }} />Hollow, held back</>, kept.length ? far.toFixed(2) : ""],
            degree === 1 && ["Slope", tilt(fit).toFixed(2)],
          ]} />
          {shape !== "blank" && <div className={styles.transport}><Button icon="die" onClick={() => start(shape, Math.floor(Math.random() * 1e6))}>New points</Button></div>}
        </Panel>
        <Tasks stray={shape === "stray" && penalty === "absolute" && degree === 1}
          overfit={shape === "curve" && seen.length >= 8 && kept.length >= 4 && near < 0.6 && far > near * 2} />
      </Side>
    </Play>
  );
}

const lot = (seed: number) => sampleAnswers(40, seededRng(seed)).map((p) => ({ ...p, x: Math.round(p.x * 100) / 100 }));
/** A little up or down, so that points in a row don't hide each other. */
const jog = (i: number) => (((i * 7) % 5) - 2) * 0.022;

function YesNoSheet({ tabs }: { tabs: ReactNode }) {
  const [points, setPoints] = useState<Answer[]>(() => lot(4));
  const [cut, setCut] = useState(0.5);
  const [straight, setStraight] = useState(false);
  const fit = useMemo(() => fitS(points), [points]);
  const line = useMemo(() => fitCurve(points.map((p) => ({ x: p.x - 5, y: p.yes ? 1 : 0 })), 1), [points]);
  const t = tally(fit, points, cut);
  const yeses = t.hit + t.missed;
  /** Where the curve crosses the cutoff. */
  const edge = (Math.log(cut / (1 - cut)) - fit.b) / fit.w;
  const both = yeses > 0 && yeses < points.length;

  const say = !both ? "It needs some of each: put a few at the top and a few at the bottom."
    : straight ? "A straight line runs past certain at one end and below impossible at the other. The S can't."
    : `Say yes past ${edge.toFixed(1)} hours: ${t.missed} missed, ${t.alarm} false ${t.alarm === 1 ? "alarm" : "alarms"}.`;

  return (
    <Play>
      <Bar>
        {tabs}
        <p className={styles.small}>Forty people, how long each one practiced, and whether they passed.</p>
      </Bar>
      <Mat wide caption={say}>
        <PointPlot domain={[0, 10]} range={[-0.25, 1.25]} ratio={0.62} leave={330} label="Who passed, by hours of practice, and the S-curve fitted to them"
          yTicks={5} yFormat={percent} yLabel="Chance of passing" xLabel="Hours of practice"
          points={points.map((p, i) => ({ x: p.x, y: (p.yes ? 1 : 0) + jog(i), color: p.yes ? SERIES.rust : SERIES.blue, ring: both && chance(fit, p.x) >= cut !== p.yes }))}
          onAdd={(p) => setPoints((all) => [...all, { x: p.x, yes: p.y > 0.5 }])}
          onMove={(i, p) => setPoints((all) => all.map((q, j) => (j === i ? { x: p.x, yes: p.y > 0.5 } : q)))}
          onRemove={(i) => setPoints((all) => all.filter((_, j) => j !== i))}>
          {(s) => both && (
            <>
              <rect x={s.x(edge)} y={0} width={Math.max(0, s.width - s.x(edge))} height={s.height} style={{ fill: SERIES.rust }} opacity={0.09} />
              <line x1={s.x(edge)} x2={s.x(edge)} y1={s.y(cut)} y2={s.height} stroke="var(--ink)" strokeDasharray="5 5" />
              <line x1={0} x2={s.x(edge)} y1={s.y(cut)} y2={s.y(cut)} stroke="var(--ink)" strokeDasharray="5 5" />
              {straight && <Line scale={s} points={[[0, at(line, -5)], [10, at(line, 5)]]} color={SERIES.green} dash="10 5" />}
              <Line scale={s} points={steps(0, 10).map((x) => [x, chance(fit, x)] as const)} color={SERIES.ink} width={2.8} />
              <circle cx={s.x(edge)} cy={s.y(cut)} r={5} fill="var(--ink)" />
            </>
          )}
        </PointPlot>
        <Dock>
          <p>{say}</p>
          <Button icon="die" onClick={() => setPoints(lot(Math.floor(Math.random() * 1e6)))}>New people</Button>
        </Dock>
      </Mat>
      <Side>
        <Panel>
          <Slider label="Say yes at" value={cut} show={percent(cut)} min={0.02} max={0.98} step={0.01} onChange={setCut} />
          <label className={styles.check}><input type="checkbox" checked={straight} onChange={(e) => setStraight(e.target.checked)} />Compare a straight line</label>
        </Panel>
        <Panel title="How the cutoff does">
          <table className={styles.tally}>
            <thead><tr><td /><th scope="col">Passed</th><th scope="col">Failed</th></tr></thead>
            <tbody>
              <tr><th scope="row">Said yes</th><td>{t.hit}</td><td data-wrong>{t.alarm}<small>false alarms</small></td></tr>
              <tr><th scope="row">Said no</th><td data-wrong>{t.missed}<small>missed</small></td><td>{t.clear}</td></tr>
            </tbody>
          </table>
          <Ledger rows={[
            ["Right", points.length ? percent((t.hit + t.clear) / points.length) : ""],
            both && ["Even odds at", `${(-fit.b / fit.w).toFixed(1)} hours`],
            both && ["Each hour multiplies the odds by", Math.exp(fit.w).toFixed(1)],
          ]} />
          <div className={styles.transport}><Button icon="die" onClick={() => setPoints(lot(Math.floor(Math.random() * 1e6)))}>New people</Button></div>
        </Panel>
        <Tasks cut={both && yeses >= 8 && t.missed === 0 && t.alarm > 0 && cut !== 0.5} />
      </Side>
    </Play>
  );
}
