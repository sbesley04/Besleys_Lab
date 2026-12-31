"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import styles from "../lab.module.css";
import { Bar, Button, Dock, Mat, Panel, Play, Side, Slider } from "@/app/games/_components/Play";
import { useDemoVisit } from "../_components/useDemoVisit";
import Exercises from "../_components/Exercises";
import Plot, { EndLabels, Line } from "../_components/Plot";
import Terrain from "../_components/Terrain";
import Transport from "../_components/Transport";
import { SERIES, clamp, pointerToData, power, type Scale } from "../_components/plot";
import plot from "../_components/plot.module.css";
import { SCHEDULE_LABELS, type Surface } from "../gradient-descent/engine";
import { SCHEDULES, START, TOTAL, averageFinal, descend, draw, rates, slope, valley, type RunKey } from "./engine";

// Four schedules and one of your own, down the same noisy valley. Everything is
// worked out at once, so the sliders answer straight away; Run only replays it.

const NAMES: Record<RunKey, string> = { ...SCHEDULE_LABELS, warmup: "Warmup, then cosine", yours: "Yours" };
const COLORS: Record<RunKey, string> = { constant: SERIES.ink, step: SERIES.blue, cosine: SERIES.rust, warmup: SERIES.green, yours: SERIES.violet };
const DASHES: Record<RunKey, string | undefined> = { constant: undefined, step: "10 4", cosine: "2 5", warmup: "12 4 2 4", yours: undefined };
const TOP = 0.8;
const NOTES: Record<RunKey, string> = {
  constant: "One rate from start to finish. Quick enough to get there is too quick to settle, so the noise keeps knocking it about.",
  step: "Cut the rate every so often. Each cut lets it settle a little further down.",
  cosine: "Ease from the full rate to nothing. Big steps while there's ground to cover, small ones at the end.",
  warmup: "Start at nothing, climb to the peak, then ease off. The careful start gets it down off the steep wall first.",
  yours: "Yours. Draw on the chart to change it.",
};

const SURFACE: Surface = { key: "valley", name: "Valley", note: "", f: valley, grad: slope, domain: [-5, 2], range: [-2.4, 2.4], start: [...START], divergesAbove: 0.33 };
const log = (v: number) => Math.log10(clamp(v, 1e-4, 1e2));

/** The average of a few steps either side, in log space, to see past the noise. */
function smooth(loss: number[]): [number, number][] {
  return loss.map((_, i) => {
    const near = loss.slice(Math.max(0, i - 4), i + 5);
    return [i, near.reduce((n, v) => n + log(v), 0) / near.length];
  });
}

export default function LrSchedules() {
  useDemoVisit("lr-schedules");
  const [peak, setPeak] = useState(0.3);
  const [noise, setNoise] = useState(0.6);
  const [seed, setSeed] = useState(4);
  const [mine, setMine] = useState<number[] | null>(null);
  const [focus, setFocus] = useState<RunKey>("cosine");
  const [t, setT] = useState(TOTAL);
  const [running, setRunning] = useState(false);
  const pencil = useRef<{ t: number; rate: number } | null>(null);
  /** The pencil for someone at a keyboard: where it is, and whether it's down. */
  const [hand, setHand] = useState<{ t: number; rate: number; down: boolean } | null>(null);

  const keys: RunKey[] = useMemo(() => (mine ? [...SCHEDULES, "yours"] : SCHEDULES), [mine]);
  const lr = useMemo(() => {
    const all = Object.fromEntries(SCHEDULES.map((k) => [k, rates(k, peak)])) as Record<RunKey, number[]>;
    if (mine) all.yours = mine;
    return all;
  }, [peak, mine]);
  const runs = useMemo(() => Object.fromEntries(keys.map((k) => [k, descend(lr[k], noise, seed)])) as Record<RunKey, ReturnType<typeof descend>>, [keys, lr, noise, seed]);
  const finals = useMemo(() => Object.fromEntries(keys.map((k) => [k, averageFinal(lr[k], noise)])) as Record<RunKey, ReturnType<typeof averageFinal>>, [keys, lr, noise]);
  const lost = (k: RunKey) => finals[k].survived < 0.5;
  const ranked = [...keys].sort((a, b) => Number(lost(a)) - Number(lost(b)) || finals[a].loss - finals[b].loss);
  const best = ranked[0];

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setT((n) => Math.min(TOTAL, n + 1)), 35);
    return () => clearInterval(id);
  }, [running]);
  useEffect(() => { if (t >= TOTAL) setRunning(false); }, [t]);
  const run = () => { if (!running && t >= TOTAL) setT(0); setRunning(!running); };

  /** Draw from one spot to the next, on yours or on a copy of the one in front. */
  const rule = (from: { t: number; rate: number }, to: { t: number; rate: number }) => {
    setMine(draw(mine ?? lr[focus], from, to));
    setFocus("yours");
    setT(TOTAL);
    setRunning(false);
  };

  const sketch = (s: Scale) => ({
    role: "application",
    tabIndex: 0,
    className: `${plot.svg} ${plot.workable}`,
    onBlur() { setHand(null); },
    onKeyDown(e: KeyboardEvent<SVGSVGElement>) {
      const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowDown: [0, -1], ArrowUp: [0, 1] }[e.key];
      const at = hand ?? { t: 0, rate: clamp(lr[focus][0], 0, TOP), down: false };
      if (way) {
        const part = e.shiftKey ? 10 : 40;
        const to = { ...at, t: clamp(at.t + (way[0] * TOTAL) / part, 0, TOTAL - 1), rate: clamp(at.rate + (way[1] * TOP) / part, 0, TOP) };
        setHand(to);
        if (at.down) rule(at, to);
      } else if (e.key === "Enter") {
        setHand({ ...at, down: !at.down });
        if (!at.down) rule(at, at);
      } else if (e.key === "Escape" && hand?.down) setHand({ ...hand, down: false });
      else return;
      e.preventDefault();
      e.stopPropagation();
    },
    onPointerDown(e: PointerEvent<SVGSVGElement>) {
      const p = pointerToData(e, e.currentTarget, s);
      if (p.x < -3 || p.x > TOTAL + 3) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      const at = { t: clamp(p.x, 0, TOTAL - 1), rate: clamp(p.y, 0, TOP) };
      pencil.current = at;
      setHand(null);
      rule(at, at);
    },
    onPointerMove(e: PointerEvent<SVGSVGElement>) {
      const from = pencil.current;
      if (!from) return;
      const p = pointerToData(e, e.currentTarget, s);
      const at = { t: clamp(p.x, 0, TOTAL - 1), rate: clamp(p.y, 0, TOP) };
      pencil.current = at;
      setMine((m) => m && draw(m, from, at));
    },
    onPointerUp() { pencil.current = null; },
    onPointerCancel() { pencil.current = null; },
  });

  const survivors = SCHEDULES.filter((k) => !lost(k));
  const say = survivors.length === 0 ? "Nothing gets down from here at this rate."
    : lost(focus) ? `${NAMES[focus]} blew up. Its first steps threw it out of the valley.`
    : NOTES[focus];

  return (
    <Play>
      <Bar>
        <p className={styles.small}>{TOTAL} steps each, from the same start, with the same noise. Only the learning rate differs.</p>
        <Transport running={running} onRun={run} />
      </Bar>
      <Mat wide caption={say}>
        <Plot domain={[0, TOTAL]} range={[0, TOP]} ratio={0.3} gutter={140} yTicks={4} yLabel="Learning rate" svg={sketch}
          label="The learning rate at each step for every schedule. Draw on it to make your own: arrow keys move a pencil, further with Shift, and Enter puts it down or picks it up."
          over={(s) => (
            <>
              {!mine && <text x={s.x(TOTAL) - 12} y={s.y(TOP) + 22} textAnchor="end">Draw your own on here</text>}
              {hand && (
                <g className={plot.cursor} pointerEvents="none">
                  <circle cx={s.x(hand.t)} cy={s.y(hand.rate)} r={hand.down ? 5 : 8} style={hand.down ? { fill: COLORS.yours } : undefined} />
                  <path d={`M${s.x(hand.t) - 12} ${s.y(hand.rate)}h24M${s.x(hand.t)} ${s.y(hand.rate) - 12}v24`} />
                </g>
              )}
            </>
          )}>
          {(s) => (
            <>
              {keys.map((k) => <Line key={k} scale={s} points={lr[k].map((r, i) => [i, r] as const)} color={COLORS[k]} dash={DASHES[k]} width={k === focus ? 3 : 1.8} opacity={k === focus ? 1 : 0.55} />)}
              {t < TOTAL && <line x1={s.x(t)} x2={s.x(t)} y1={0} y2={s.height} stroke="var(--ink)" strokeDasharray="3 3" />}
            </>
          )}
        </Plot>
        <Plot domain={[0, TOTAL]} range={[-3, 1]} ratio={0.38} gutter={140} yTicks={4} yFormat={power} yLabel="Loss" xLabel="Step" label="Loss at each step for every schedule, on a log scale"
          over={(s) => t >= TOTAL && s.width - s.box.w > 100 && (
            <EndLabels scale={s} items={keys.filter((k) => !runs[k].blewUp).map((k) => ({ key: k, y: smooth(runs[k].loss).at(-1)![1], text: NAMES[k], color: COLORS[k], strong: k === focus }))} />
          )}>
          {(s) => keys.map((k) => <Line key={k} scale={s} points={smooth(runs[k].loss).slice(0, t + 1)} color={COLORS[k]} dash={DASHES[k]} width={k === focus ? 3 : 1.8} opacity={k === focus ? 1 : 0.55} />)}
        </Plot>
        <Dock>
          <p>{say}</p>
          <Button kind="primary" icon={running ? "pause" : "play"} onClick={run}>{running ? "Pause" : "Run"}</Button>
        </Dock>
      </Mat>
      <Side>
        <Panel>
          <Slider label="Peak learning rate" value={peak} show={peak.toFixed(2)} min={0.02} max={TOP} step={0.01} onChange={setPeak} />
          <Slider label="Noise in each gradient" value={noise} show={noise === 0 ? "none" : noise.toFixed(1)} min={0} max={1} step={0.1} onChange={setNoise} />
        </Panel>
        <Panel title="Where they end up">
          <ul className={styles.racers}>
            {ranked.map((k) => (
              <li key={k}>
                <button type="button" aria-pressed={focus === k} onClick={() => setFocus(k)}>
                  <i style={{ background: COLORS[k] }} />{NAMES[k]}<b>{lost(k) ? "blew up" : finals[k].loss.toFixed(3)}</b>
                </button>
              </li>
            ))}
          </ul>
          <p className={styles.small}>Final loss, averaged over 40 runs. The chart shows one of them.</p>
          <div className={styles.transport}>
            <Button icon="die" onClick={() => setSeed(seed + 1)}>Another run</Button>
            {mine && <Button kind="quiet" onClick={() => { setMine(null); if (focus === "yours") setFocus("cosine"); }}>Clear yours</Button>}
          </div>
        </Panel>
        <Panel title="The way down">
          <Plot domain={SURFACE.domain} range={SURFACE.range} ratio={0.62} bare label={`The path ${NAMES[focus]} took down the valley`}
            back={(s) => <Terrain surface={SURFACE} width={Math.round(s.box.w)} height={Math.round(s.box.h)} />}
            over={(s) => { const [x, y] = runs[focus].path[Math.min(t, runs[focus].path.length - 1)]; return <circle cx={s.x(x)} cy={s.y(y)} r={5} style={{ fill: COLORS[focus] }} stroke="var(--paper)" strokeWidth={1.5} />; }}>
            {(s) => (
              <>
                <Line scale={s} points={runs[focus].path.slice(0, t + 1)} color="var(--paper)" width={4} opacity={0.6} />
                <Line scale={s} points={runs[focus].path.slice(0, t + 1)} color={COLORS[focus]} width={1.6} />
              </>
            )}
          </Plot>
        </Panel>
        <Exercises slug="lr-schedules" items={[
          { id: "warmup", ask: "Raise the peak until only one of the four survives.", done: survivors.length === 1,
            shows: "Warmup. The valley is steepest where they start, so a rate that's fine at the bottom is too much for the first step." },
          { id: "quiet", ask: "Turn the noise off and see who wins.", done: noise === 0,
            shows: "The constant one, at any rate it survives. With exact gradients there's nothing to settle, and slowing down only wastes steps. It's the noise that makes schedules worth having." },
          { id: "beat", ask: "Draw a schedule that beats all four.", done: best === "yours" && !lost("yours"),
            shows: "Get up to speed as soon as it's off the wall, come down early, and finish on a long tail of small steps. People spend weeks searching for shapes like that one." },
        ]} />
      </Side>
    </Play>
  );
}
