"use client";

import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import styles from "../lab.module.css";
import { Bar, Button, Choice, Dock, Mat, Panel, Play, Side, Slider } from "@/app/games/_components/Play";
import { useDemoVisit } from "../_components/useDemoVisit";
import Exercises from "../_components/Exercises";
import Field, { type Tint } from "../_components/Field";
import Plot, { Line } from "../_components/Plot";
import Terrain from "../_components/Terrain";
import Transport from "../_components/Transport";
import { SERIES, onPaper, pointerToData, power, type Scale } from "../_components/plot";
import plot from "../_components/plot.module.css";
import { unlock } from "@/lib/arcade";
import {
  BOTTOM, OPTIMIZER_LABELS, SURFACES, SURFACES_BY_KEY, blewUp, hasBottom, initOpt, stalled, stepOpt, stepsToBottom,
  type OptState, type OptimizerKey, type Surface,
} from "./engine";

// Three optimizers rolling down the same hill. The map can also answer the
// question the race can't: from which starts would this have worked?

const ALL: OptimizerKey[] = ["sgd", "momentum", "adam"];
const COLORS: Record<OptimizerKey, string> = { sgd: SERIES.blue, momentum: SERIES.violet, adam: SERIES.green };
const DASHES: Record<OptimizerKey, string | undefined> = { sgd: undefined, momentum: "9 4", adam: "2 5" };
const LONGEST = 600;

interface Runner {
  opt: OptState;
  loss: number[];
  /** The step it first reached the bottom on. */
  there: number | null;
}
type Race = Record<OptimizerKey, Runner>;

const place = (surface: Surface, at: readonly [number, number]): Race => {
  const one = (): Runner => ({ opt: initOpt(...at), loss: [surface.f(...at)], there: null });
  return { sgd: one(), momentum: one(), adam: one() };
};

function advance(race: Race, surface: Surface, lr: number, beta: number, times = 1): Race {
  const next = { ...race };
  for (const key of ALL) {
    let { opt, there } = race[key];
    const loss = race[key].loss.slice();
    for (let i = 0; i < times && !opt.diverged && opt.t < LONGEST; i++) {
      opt = stepOpt(opt, surface, key, lr, beta);
      const now = surface.f(opt.x, opt.y);
      if (!opt.diverged) loss.push(now);
      if (there === null && !opt.diverged && hasBottom(surface) && now < BOTTOM) there = opt.t;
    }
    next[key] = { opt, loss, there };
  }
  return next;
}

/** Nothing more will happen to this one. */
function finished({ opt }: Runner, surface: Surface): boolean {
  return opt.diverged || opt.t >= LONGEST || stalled(surface, opt);
}

function verdict(r: Runner, surface: Surface): string {
  if (r.opt.diverged) return blewUp(surface, r.opt) ? "blew up" : "rolled off";
  if (r.there !== null) return `${r.there} steps`;
  if (r.opt.t === 0) return "";
  return stalled(surface, r.opt) ? "stuck" : r.opt.t >= LONGEST ? "out of time" : "rolling";
}

export default function GradientDescent() {
  useDemoVisit("gradient-descent");
  const [key, setKey] = useState("bowl");
  const surface = SURFACES_BY_KEY.get(key)!;
  const [rate, setRate] = useState(Math.log10(0.12));
  const lr = Number((10 ** rate).toPrecision(2));
  const [beta, setBeta] = useState(0.9);
  const [who, setWho] = useState<OptimizerKey | "all">("all");
  const [start, setStart] = useState<readonly [number, number]>(surface.start);
  const [race, setRace] = useState<Race>(() => place(surface, surface.start));
  const [running, setRunning] = useState(false);
  const [showMap, setShowMap] = useState(false);

  const active = useMemo(() => (who === "all" ? ALL : [who]), [who]);
  const over = active.every((k) => finished(race[k], surface));
  const step = race[active[0]].opt.t;

  const begin = useCallback((at: readonly [number, number], on = surface) => {
    setStart(at);
    setRace(place(on, at));
  }, [surface]);

  useEffect(() => {
    if (!running || over) return;
    const id = setInterval(() => setRace((r) => advance(r, surface, lr, beta)), 50);
    return () => clearInterval(id);
  }, [running, over, surface, lr, beta]);
  useEffect(() => { if (over) setRunning(false); }, [over]);

  const blown = active.some((k) => blewUp(surface, race[k].opt));
  useEffect(() => { if (blown) unlock("lab-diverged"); }, [blown]);

  const run = () => {
    if (over) setRace(place(surface, start));
    setRunning(!running);
  };

  // Which starts reach the bottom, for one optimizer. It lags the sliders a
  // little so that they never do.
  const mapFor = who === "all" ? "sgd" : who;
  const slow = useDeferredValue(useMemo(() => ({ surface, mapFor, lr, beta }), [surface, mapFor, lr, beta]));
  const good = useCallback((x: number, y: number): Tint => ["blue", stepsToBottom(slow.surface, slow.mapFor, slow.lr, slow.beta, [x, y], LONGEST) === null ? 0.52 : 0], [slow]);
  const mapOn = showMap && hasBottom(surface);

  const say = (() => {
    const [r] = active.map((k) => race[k]);
    if (step === 0) return surface.note;
    const lost = active.filter((k) => blewUp(surface, race[k].opt));
    if (lost.length === active.length) return "Blew up: each step landed further up the far side than the last.";
    if (active.every((k) => race[k].opt.diverged && !lost.includes(k))) return "Rolled off the map. A saddle falls away forever, so there's no bottom to stop at.";
    if (active.length === 1) {
      const [was, is] = [r.loss.at(-2)!, r.loss.at(-1)!];
      return r.there !== null ? `${OPTIMIZER_LABELS[active[0]]} reached the bottom in ${r.there} steps.`
        : stalled(surface, r.opt) ? "Stopped where the ground is flat, which isn't the bottom."
        : over ? `Out of time after ${LONGEST} steps, with the loss at ${is.toFixed(3)}.`
        : `Loss ${is.toFixed(3)}, and ${is > was ? "rising" : "falling"}.`;
    }
    const first = active.filter((k) => race[k].there !== null).sort((a, b) => race[a].there! - race[b].there!)[0];
    const also = lost.length ? ` ${lost.map((k) => OPTIMIZER_LABELS[k]).join(" and ")} blew up.` : "";
    if (first) return `${OPTIMIZER_LABELS[first]} got to the bottom first, in ${race[first].there} steps.${also}`;
    if (also) return also.trim();
    if (!over || !hasBottom(surface)) return surface.note;
    return active.every((k) => stalled(surface, race[k].opt)) ? "All of them stopped somewhere flat that isn't the bottom." : `None of them got to the bottom in ${LONGEST} steps.`;
  })();

  const thumb = useRef(false);
  const svg = (s: Scale) => ({
    role: "application",
    tabIndex: 0,
    className: `${plot.svg} ${plot.workable} ${plot.passable}`,
    onPointerDown(e: PointerEvent<SVGSVGElement>) {
      e.currentTarget.setPointerCapture(e.pointerId);
      // A thumb might only be scrolling past, so wait and see.
      thumb.current = e.pointerType === "touch";
      if (thumb.current) return;
      const p = onPaper(pointerToData(e, e.currentTarget, s), s);
      begin([p.x, p.y]);
    },
    onPointerMove(e: PointerEvent<SVGSVGElement>) {
      if (thumb.current || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
      const p = onPaper(pointerToData(e, e.currentTarget, s), s);
      begin([p.x, p.y]);
    },
    onPointerUp(e: PointerEvent<SVGSVGElement>) {
      if (thumb.current) { const p = onPaper(pointerToData(e, e.currentTarget, s), s); begin([p.x, p.y]); }
      setRunning(true);
    },
    onKeyDown(e: KeyboardEvent<SVGSVGElement>) {
      const part = e.shiftKey ? 10 : 40;
      const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowDown: [0, -1], ArrowUp: [0, 1] }[e.key];
      if (!way) return;
      e.preventDefault();
      const p = onPaper({ x: start[0] + (way[0] * (s.domain[1] - s.domain[0])) / part, y: start[1] + (way[1] * (s.range[1] - s.range[0])) / part }, s);
      setRunning(false);
      begin([p.x, p.y]);
    },
  });

  const longest = Math.max(20, ...active.map((k) => race[k].loss.length - 1));
  const log = (v: number) => Math.log10(Math.min(1e2, Math.max(1e-4, v)));

  return (
    <Play>
      <Bar>
        <Choice label="Surface" value={key} options={SURFACES.map((s) => ({ value: s.key, label: s.name }))}
          onChange={(k) => { const next = SURFACES_BY_KEY.get(k)!; setKey(k); setRunning(false); begin(next.start, next); }} />
        <Transport running={running} onRun={run} onStep={over ? undefined : () => setRace((r) => advance(r, surface, lr, beta))}
          onReset={() => { setRunning(false); begin(start); }} />
      </Bar>
      <Mat wide caption={say}>
        <Plot domain={surface.domain} range={surface.range} leave={330} ratio={0.66} grid={false} svg={svg}
          label={`${surface.name}: a map of the loss. Click to start from a spot, or move it with the arrow keys.`}
          back={(s) => (
            <>
              <Terrain surface={surface} width={Math.round(s.box.w / 2)} height={Math.round(s.box.h / 2)} />
              {mapOn && <div className={styles.cover}><Field at={good} domain={surface.domain} range={surface.range} across={72} down={48} hard /></div>}
            </>
          )}
          over={(s) => (
            <g pointerEvents="none">
              {active.map((k) => {
                const { x, y, diverged } = race[k].opt;
                if (diverged) return null;
                return <circle key={k} cx={s.x(x)} cy={s.y(y)} r={7} style={{ fill: COLORS[k] }} stroke="var(--paper)" strokeWidth={2} />;
              })}
              <circle cx={s.x(start[0])} cy={s.y(start[1])} r={4} fill="var(--paper)" stroke="var(--ink)" strokeWidth={1.5} />
            </g>
          )}>
          {(s) => active.map((k) => (
            <g key={k}>
              <Line scale={s} points={race[k].opt.path} color="var(--paper)" width={5} opacity={0.65} />
              <Line scale={s} points={race[k].opt.path} color={COLORS[k]} width={2.5} />
            </g>
          ))}
        </Plot>
        <Dock>
          <p>{step === 0 ? "Tap the map to start from there." : say}</p>
          <Button kind="primary" icon={running ? "pause" : "play"} onClick={run}>{running ? "Pause" : "Run"}</Button>
        </Dock>
      </Mat>
      <Side>
        <Panel>
          <Slider label="Learning rate" value={rate} show={String(lr)} min={-2} max={0.25} step={0.01} onChange={setRate} />
          <Slider label="Momentum" value={beta} show={beta.toFixed(2)} min={0} max={0.98} step={0.01} onChange={setBeta} disabled={who === "sgd" || who === "adam"} />
        </Panel>
        <Panel title={hasBottom(surface) ? "To the bottom" : "Who's where"}>
          <ul className={styles.racers}>
            {ALL.map((k) => (
              <li key={k} data-off={!active.includes(k) || undefined}>
                <button type="button" aria-pressed={who === k} onClick={() => setWho(who === k ? "all" : k)} title={who === k ? "Race all three" : `Only ${OPTIMIZER_LABELS[k]}`}>
                  <i style={{ background: COLORS[k] }} />{OPTIMIZER_LABELS[k]}<b>{active.includes(k) ? verdict(race[k], surface) : ""}</b>
                </button>
              </li>
            ))}
          </ul>
          <Plot domain={[0, longest]} range={[-4, 2]} ratio={0.66} label="Loss at each step, on a log scale" xTicks={3} yTicks={3} yLabel="Loss" yFormat={power}>
            {(s) => active.map((k) => <Line key={k} scale={s} points={race[k].loss.map((v, i) => [i, log(v)] as const)} color={COLORS[k]} dash={DASHES[k]} />)}
          </Plot>
          <label className={styles.check}>
            <input type="checkbox" checked={mapOn} disabled={!hasBottom(surface)} onChange={(e) => setShowMap(e.target.checked)} />
            Shade the starts {OPTIMIZER_LABELS[mapFor]} fails from
          </label>
        </Panel>
        <Exercises slug="gradient-descent" items={[
          { id: "blow", ask: "Turn the learning rate up until a run blows up.", done: blown,
            shows: "Each step is the slope times the rate. Past a point it clears the valley and lands somewhere steeper, so the next one is bigger still." },
          { id: "ravine", ask: "From where it starts you off, reach the bottom of the Ravine in under 40 steps.", done: key === "ravine" && start[0] === surface.start[0] && start[1] === surface.start[1] && active.some((k) => race[k].there !== null && race[k].there! < 40),
            shows: "Plain SGD can't, from there. A rate that's quick along the valley bounces off its walls. Momentum lets the bounces cancel, and Adam scales each direction separately." },
          { id: "bumpy", ask: "Find a start on Bumpy that rolls to the very bottom.", done: key === "bumpy" && active.some((k) => race[k].there !== null),
            shows: "Going downhill only ever finds the nearest dip. Where you start decides which one that is, so people start several times." },
        ]} />
      </Side>
    </Play>
  );
}
