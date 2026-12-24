"use client";

import { useEffect, useRef, useState } from "react";
import { OPTIMIZER_LABELS, SCHEDULE_LABELS, SURFACES_BY_KEY, type OptimizerKey, type ScheduleKey } from "@/app/lab/gradient-descent/engine";
import Terrain from "@/app/lab/_components/Terrain";
import { postResult, recordPlayed, recordWin, unlock } from "@/lib/arcade";
import { readKept, useKeep } from "@/lib/useKept";
import { useRecord } from "@/lib/useRecord";
import { Bar, Button, Choice, Ledger, Mat, Meter, Panel, Plate, Play, Side, Slider } from "../_components/Play";
import SaveSlot from "../_components/SaveSlot";
import { COURSES, aim, createGolf, golfScore, holeBudget, holeTolerance, holesOf, nextHole, retryHole, takeShot, type Course, type GolfDifficulty, type GolfState } from "./engine";
import styles from "./golf.module.css";

// Golf where the club is an optimizer and the swing is a run of descent. The
// surfaces and the optimizers are the gradient descent demo's own.

const W = 480;
const H = 360;
const COURSE_CHOICES = (Object.keys(COURSES) as Course[]).map((value) => ({ value, label: COURSES[value].name }));
const RULES = [
  { value: "field" as const, label: "Field", title: "Your first few steps are drawn before you swing" },
  { value: "grant" as const, label: "Grant review", title: "Smaller holes, less compute, and no aiming line" },
];
const CLUBS = (Object.keys(OPTIMIZER_LABELS) as OptimizerKey[]).map((value) => ({ value, label: OPTIMIZER_LABELS[value] }));
const GRIPS = (Object.keys(SCHEDULE_LABELS) as ScheduleKey[]).map((value) => ({ value, label: { constant: "Steady", step: "Steps", cosine: "Ease", warmup: "Warm-up" }[value], title: SCHEDULE_LABELS[value] }));

const par = (n: number) => (n === 0 ? "level par" : n < 0 ? `${-n} under par` : `${n} over par`);
const total = (list: number[]) => list.reduce((a, b) => a + b, 0);
const isGolfState = (v: unknown): v is GolfState => {
  const s = v as GolfState | null;
  return !!s && typeof s === "object" && !!s.ball && Array.isArray(s.ball.path) && Array.isArray(s.strokes) && Array.isArray(s.computeUsed) &&
    (s.difficulty === "field" || s.difficulty === "grant") && (s.course === undefined || s.course in COURSES) && typeof s.hole === "number" && s.hole < holesOf(s).length;
};

export default function LossSurfaceGolf() {
  const [game, setGame] = useState<GolfState>(() => createGolf());
  const [ready, setReady] = useState(false);
  const [club, setClub] = useState<OptimizerKey>("sgd");
  const [grip, setGrip] = useState<ScheduleKey>("constant");
  const [lr, setLr] = useState(0.12);
  const [momentum, setMomentum] = useState(0.8);
  const [steps, setSteps] = useState(18);
  // While a shot is rolling: the path it takes, and how far along it is.
  const [roll, setRoll] = useState<{ path: [number, number][]; at: number } | null>(null);
  const [beaten, setBeaten] = useState(false);

  const course = game.course ?? "front";
  const holes = holesOf(game);
  const hole = holes[game.hole];
  const surface = SURFACES_BY_KEY.get(hole.surface)!;
  const budget = holeBudget(hole, game.difficulty);
  const left = Math.max(0, budget - game.currentCompute);
  const most = Math.max(1, Math.min(60, left));
  const run = Math.min(steps, most);
  const tolerance = holeTolerance(hole, game.difficulty);
  const mode = `${game.difficulty}-${COURSES[course].mode}`;
  const best = useRecord("loss-surface-golf", mode, "few");
  const swinging = roll !== null;
  const resting = !swinging && game.status === "playing";

  const reported = useRef<GolfState | null>(null);
  useEffect(() => {
    recordPlayed("loss-surface-golf");
    const kept = readKept("loss-surface-golf", isGolfState);
    if (kept) setGame(kept);
    setReady(true);
  }, []);
  useKeep("loss-surface-golf", () => (!ready ? undefined : game.status === "complete" || total(game.strokes) + game.currentStrokes === 0 ? null : game));

  useEffect(() => {
    if (game.status !== "complete" || reported.current === game) return;
    reported.current = game;
    const strokes = total(game.strokes);
    recordWin("loss-surface-golf", game.difficulty);
    if (golfScore(game) < 0) unlock("golf-under-par");
    if (game.difficulty === "grant") unlock("golf-grant");
    postResult({ game: "loss-surface-golf", event: "win", mode, score: -golfScore(game), moves: strokes, meta: { compute: total(game.computeUsed) } });
    setBeaten(best.offer(strokes));
  }, [game, mode, best]);

  function restart(to: { course?: Course; difficulty?: GolfDifficulty } = {}) {
    setRoll(null);
    setBeaten(false);
    setGame(createGolf(to.difficulty ?? game.difficulty, to.course ?? course));
  }

  function swing() {
    if (!resting) return;
    const next = takeShot(game, club, grip, lr, momentum, run);
    const path = next.ball.path.slice(-(next.ball.diverged ? next.currentCompute - game.currentCompute : next.currentCompute - game.currentCompute + 1));
    setGame(next);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || path.length < 2) return;
    setRoll({ path, at: 0 });
  }

  // Roll the ball along the steps it took.
  const rolling = roll?.path;
  useEffect(() => {
    if (!rolling) return;
    const last = rolling.length - 1;
    const time = Math.min(1600, 260 + last * 45);
    let raf = 0;
    let from = 0;
    const tick = (now: number) => {
      from ||= now;
      const at = Math.min(1, (now - from) / time) * last;
      if (at >= last) setRoll(null);
      else { setRoll({ path: rolling, at }); raf = requestAnimationFrame(tick); }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [rolling]);

  const sx = (x: number) => ((x - surface.domain[0]) / (surface.domain[1] - surface.domain[0])) * W;
  const sy = (y: number) => H - ((y - surface.range[0]) / (surface.range[1] - surface.range[0])) * H;
  const line = (path: [number, number][]) => path.map(([x, y]) => `${sx(x).toFixed(1)},${sy(y).toFixed(1)}`).join(" ");
  const rx = Math.max(2, sx(tolerance) - sx(0));
  const ry = Math.max(2, sy(0) - sy(tolerance));

  let ball: [number, number] = [game.ball.x, game.ball.y];
  let path = game.ball.path;
  if (roll) {
    const i = Math.floor(roll.at);
    const [a, b] = [roll.path[i], roll.path[i + 1]];
    ball = [a[0] + (b[0] - a[0]) * (roll.at - i), a[1] + (b[1] - a[1]) * (roll.at - i)];
    path = [...path.slice(0, path.length - roll.path.length + i + 1), ball];
  }
  const ahead = resting && game.difficulty === "field" ? aim(game, club, grip, lr, momentum, run) : [];
  const gone = !swinging && game.ball.diverged;
  const away = Math.hypot(...ball);

  return (
    <Play>
      <Bar>
        <Choice label="Course" options={COURSE_CHOICES} value={course} onChange={(c) => restart({ course: c })} disabled={swinging} />
        <Choice label="Rules" options={RULES} value={game.difficulty} onChange={(difficulty) => restart({ difficulty })} disabled={swinging} />
        <Button icon="again" onClick={() => restart()} disabled={swinging}>New round</Button>
      </Bar>

      <Mat wide caption={surface.note}>
        <div className={styles.course}>
          <Plate>
            <div className={styles.view} role="img" aria-label={`Hole ${game.hole + 1}, ${hole.name}. The ball is ${away.toFixed(2)} from the hole.`}>
              <Terrain surface={surface} width={W} height={H} />
              <svg viewBox={`0 0 ${W} ${H}`} aria-hidden>
                <ellipse className={styles.green} cx={sx(0)} cy={sy(0)} rx={rx * 3.4 + 6} ry={ry * 3.4 + 6} />
                <ellipse className={styles.cup} cx={sx(0)} cy={sy(0)} rx={rx} ry={ry} />
                <path className={styles.pole} d={`M${sx(0)} ${sy(0)}v-34`} />
                <path className={styles.flag} d={`M${sx(0)} ${sy(0) - 34}l17 6-17 6z`} />
                <polyline className={styles.path} points={line(path)} />
                {path.map(([x, y], i) => <circle key={i} className={styles.stop} cx={sx(x)} cy={sy(y)} r="1.7" />)}
                {ahead.length > 1 && <polyline className={styles.aim} points={line(ahead)} />}
                {ahead.slice(1).map(([x, y], i) => <circle key={i} className={styles.aimDot} cx={sx(x)} cy={sy(y)} r="2.4" />)}
                {!gone && <circle className={styles.ball} cx={sx(ball[0])} cy={sy(ball[1])} r="5.5" />}
              </svg>
            </div>
          </Plate>
          <div className={styles.cardWrap}>
            <table className={styles.card}>
              <thead><tr><th scope="row">Hole</th>{holes.map((h, i) => <th key={h.key} scope="col" title={h.name} aria-current={i === game.hole && game.status !== "complete" ? "true" : undefined}>{i + 1}</th>)}<th scope="col">Total</th></tr></thead>
              <tbody>
                <tr><th scope="row">Par</th>{holes.map((h) => <td key={h.key}>{h.par}</td>)}<td>{total(holes.map((h) => h.par))}</td></tr>
                <tr><th scope="row">You</th>{holes.map((h, i) => {
                  const n = game.strokes[i] ?? (i === game.hole ? game.currentStrokes : 0);
                  return <td key={h.key} data-under={(game.strokes[i] ?? 99) < h.par || undefined}>{n || ""}</td>;
                })}<td>{total(game.strokes) + (game.status === "complete" ? 0 : game.currentStrokes) || ""}</td></tr>
              </tbody>
            </table>
          </div>
        </div>
      </Mat>

      <Side>
        {!swinging && game.status !== "playing" && <Panel title={{ complete: "Round finished", hole: "In the hole", failed: gone ? "Out of bounds" : "Out of compute" }[game.status]}>
          {game.status === "complete" && (
            <>
              <p className={styles.says} role="status">{total(game.strokes)} strokes, {par(golfScore(game))}, on {total(game.computeUsed)} steps of compute. {beaten ? "Your best round here." : ""}</p>
              <Button kind="primary" onClick={() => restart({ course: course === "front" ? "back" : "front" })}>Play the {course === "front" ? "back four" : "front five"}</Button>
            </>
          )}
          {game.status === "hole" && (
            <>
              <p className={styles.says} role="status">{game.currentStrokes} {game.currentStrokes === 1 ? "stroke" : "strokes"}, {par(game.currentStrokes - hole.par)}.</p>
              <Button kind="primary" onClick={() => setGame(nextHole)}>{game.hole === holes.length - 1 ? "Sign the card" : "Next hole"}</Button>
            </>
          )}
          {game.status === "failed" && (
            <>
              <p className={styles.says} role="status">{gone ? "Too hard: each step overshot by more than the last." : "It was still rolling."} Going again from the tee costs two strokes.</p>
              <Button kind="primary" onClick={() => setGame(retryHole)}>Back to the tee</Button>
            </>
          )}
        </Panel>}
        {(resting || swinging) && (
          <Panel title="Your shot">
            <Choice label="Club" options={CLUBS} value={club} onChange={setClub} disabled={!resting} />
            <Choice label="Swing" options={GRIPS} value={grip} onChange={setGrip} disabled={!resting} />
            <Slider label="Learning rate" value={lr} show={lr.toFixed(2)} min={0.01} max={0.7} step={0.01} onChange={setLr} disabled={!resting} />
            {club === "momentum" && <Slider label="Momentum" value={momentum} show={momentum.toFixed(2)} min={0} max={0.98} step={0.02} onChange={setMomentum} disabled={!resting} />}
            <Slider label="Steps" value={run} min={1} max={most} step={1} onChange={setSteps} disabled={!resting} />
            <Button kind="primary" icon="golf" onClick={swing} disabled={!resting}>Swing</Button>
            <Meter label="Compute left" value={left / budget} tone={left / budget < 0.25 ? "danger" : undefined} />
            <p className={styles.says}>{left} of {budget} steps of compute left on this hole.</p>
          </Panel>
        )}
        <Panel title={`Hole ${game.hole + 1}: ${hole.name}`}>
          <Ledger rows={[
            ["Par", hole.par],
            ["Stroke", game.currentStrokes + (resting ? 1 : 0)],
            ["To the hole", away.toFixed(2)],
            ["Hole is", tolerance.toFixed(2)],
            ["Best round", best.best ?? "–"],
          ]} />
        </Panel>
        <Panel>
          <SaveSlot<GolfState> game="loss-surface-golf" getState={() => game} onLoad={(s) => { if (s.status === "complete") reported.current = s; setRoll(null); setGame(s); }} validate={isGolfState} />
        </Panel>
      </Side>
    </Play>
  );
}
