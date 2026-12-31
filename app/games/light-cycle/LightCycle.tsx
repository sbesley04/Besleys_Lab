"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useOnGrid } from "@/lib/grid";
import { forThePage } from "@/lib/useHeldKeys";
import { useRecord } from "@/lib/useRecord";
import { useSwipe } from "@/lib/useSwipe";
import { Bar, Button, Choice, Ledger, Mat, Pad, Panel, Plate, Play, Side, Veil, bringUp } from "../_components/Play";
import { COLS, ROWS, WINS_TO_MATCH, initialCycleState, startNextRound, tickCycle, turnCycle, turnRival, type CycleState, type Dir, type Point } from "./engine";
import styles from "./lightCycle.module.css";

// Exists only on the Grid. The rules are in engine.ts; this draws two ribbons
// of light on a canvas and slides the heads between ticks.

const ARROWS: Record<string, Dir> = { ArrowUp: "up", ArrowRight: "right", ArrowDown: "down", ArrowLeft: "left" };
const LETTERS: Record<string, Dir> = { w: "up", d: "right", s: "down", a: "left" };
const RIVALS = [
  { value: "standard", label: "Standard" },
  { value: "expert", label: "Expert" },
  { value: "duel", label: "A friend", title: "One keyboard: arrows against W, A, S, D" },
];
const CELL = 22;
const INK = { player: "#7df9ff", ai: "#ff3ca0" } as const;

const pace = (s: CycleState) => {
  const expert = s.difficulty === "expert";
  return Math.max(expert ? 58 : 68, (expert ? 94 : 108) - Math.floor(s.ticks / 12) * 3);
};

/** One trail, newest point first. `slide` runs 0 to 1 as the head crosses its
 *  square; `gone` runs 0 to 1 as a wrecked one comes apart. */
function drawTrail(ctx: CanvasRenderingContext2D, trail: Point[], color: string, slide: number, gone: number) {
  const at = (p: Point): [number, number] => [(p.x + 0.5) * CELL, (p.y + 0.5) * CELL];
  const [hx, hy] = at(trail[0]);
  const [nx, ny] = trail[1] ? at(trail[1]) : [hx, hy];
  const head: [number, number] = [nx + (hx - nx) * slide, ny + (hy - ny) * slide];
  ctx.save();
  ctx.strokeStyle = ctx.fillStyle = ctx.shadowColor = color;
  if (gone > 0) {
    // Blocks that shrink and drift off the line, tail last.
    trail.forEach((p, i) => {
      const t = Math.max(0, Math.min(1, gone * 1.7 - (i / trail.length) * 0.7));
      const size = CELL * 0.55 * (1 - t);
      if (size <= 0) return;
      const [x, y] = at(p);
      const lean = ((i * 7919) % 13) - 6;
      ctx.globalAlpha = 1 - t;
      ctx.fillRect(x - size / 2 + lean * t * 1.6, y - size / 2 + (((i * 104729) % 11) - 5) * t * 1.6, size, size);
    });
    ctx.restore();
    return;
  }
  ctx.lineJoin = ctx.lineCap = "round";
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(...head);
    for (const p of trail.slice(1)) ctx.lineTo(...at(p));
    ctx.stroke();
  };
  ctx.globalAlpha = 0.28; ctx.lineWidth = CELL * 0.7; path();
  ctx.globalAlpha = 1; ctx.lineWidth = CELL * 0.26; ctx.shadowBlur = 14; path();
  ctx.fillStyle = "#fff"; ctx.shadowBlur = 18;
  ctx.beginPath(); ctx.arc(...head, CELL * 0.3, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export default function LightCycle() {
  const onGrid = useOnGrid();
  if (!onGrid) {
    return (
      <div className={styles.offline}>
        <h2>Nothing runs here</h2>
        <p>This one needs the Grid. The way in is older than the web, and you type it with your arrow keys.</p>
      </div>
    );
  }
  return <Arena />;
}

function Arena() {
  const [state, setState] = useState<CycleState>(() => initialCycleState());
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const won = useRecord("light-cycle", "matches", "high");
  // Leaving the tab holds the round, so you don't come back to a crash.
  const [held, setHeld] = useState(false);
  const running = state.status === "running";
  const rival = state.duel ? "duel" : state.difficulty;

  const start = useCallback(() => {
    bringUp(canvasRef.current);
    setHeld(false);
    setState((s) => startNextRound(s));
  }, []);
  useEffect(() => {
    const onHide = () => { if (document.hidden) setHeld(running); };
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, [running]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (forThePage(e)) return;
      const arrow = ARROWS[e.key];
      const letter = LETTERS[e.key.toLowerCase()];
      if (arrow) { e.preventDefault(); setState((s) => turnCycle(s, arrow)); }
      else if (letter) { e.preventDefault(); setState((s) => (s.duel ? turnRival(s, letter) : turnCycle(s, letter))); }
      else if (e.code === "Space" && !(e.target as HTMLElement).closest("button, a")) { e.preventDefault(); if (!e.repeat) start(); }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [start]);

  // The clock. Each tick asks for the next one.
  const tickedAt = useRef(0);
  useEffect(() => {
    tickedAt.current = performance.now();
    if (!running || held) return;
    const id = setTimeout(() => setState(tickCycle), pace(state));
    return () => clearTimeout(id);
  }, [running, held, state]);

  useEffect(() => {
    if (state.matchWinner === "player" && !state.duel) won.offer((won.best ?? 0) + 1);
    // Once per match: the winner is set on the tick that decides it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.matchWinner]);

  // The picture. It runs while something is moving, and stops when nothing is.
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    const draw = (now: number) => {
      const since = Math.max(0, now - tickedAt.current);
      const over = state.status !== "running" && state.status !== "idle";
      const slide = running && !held && !calm ? Math.min(1, since / pace(state)) : 1;
      const gone = over ? (calm ? 1 : Math.min(1, since / 700)) : 0;
      ctx.setTransform(2, 0, 0, 2, 0, 0);
      ctx.clearRect(0, 0, COLS * CELL, ROWS * CELL);
      ctx.strokeStyle = "rgba(125, 249, 255, 0.09)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 1; x < COLS; x++) { ctx.moveTo(x * CELL, 0); ctx.lineTo(x * CELL, ROWS * CELL); }
      for (let y = 1; y < ROWS; y++) { ctx.moveTo(0, y * CELL); ctx.lineTo(COLS * CELL, y * CELL); }
      ctx.stroke();
      drawTrail(ctx, state.player, INK.player, slide, state.status === "ai" || state.status === "draw" ? gone : 0);
      drawTrail(ctx, state.ai, INK.ai, slide, state.status === "player" || state.status === "draw" ? gone : 0);
      if ((running && !held) || (over && gone < 1)) raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [state, running, held]);

  const steer = (dir: Dir) => setState((s) => turnCycle(s, dir));
  useSwipe(canvasRef, steer, { min: 18 });

  const them = state.duel ? "Magenta" : "The machine";
  const title = state.matchWinner ? (state.matchWinner === "player" ? (state.duel ? "Match to cyan" : "You win the match") : `${them} wins the match`)
    : state.status === "player" ? (state.duel ? "Round to cyan" : "Your round")
    : state.status === "ai" ? `Round to ${state.duel ? "magenta" : "the machine"}`
    : state.status === "draw" ? "Both down" : "Light-Cycle";

  return (
    <Play>
      <Bar>
        <Choice label="Rider" show options={RIVALS} value={rival} disabled={running}
          onChange={(v) => setState(v === "duel" ? initialCycleState("standard", true) : initialCycleState(v as CycleState["difficulty"]))} />
        <span className={styles.score}>
          <Pips name={state.duel ? "Cyan" : "You"} n={state.playerScore} tone="player" />
          <Pips name={state.duel ? "Magenta" : "Machine"} n={state.aiScore} tone="ai" />
        </span>
      </Bar>
      <Mat wide>
        <div className={styles.arena}>
          <Plate>
            <canvas ref={canvasRef} width={COLS * CELL * 2} height={ROWS * CELL * 2} className={styles.board} role="img"
              aria-label={`Arena. You ${state.playerScore}, ${them.toLowerCase()} ${state.aiScore}. ${running ? `Round ${state.round}` : title}.`} />
            {running && held && <Veil title="Held" note="It waited for you."><Button kind="primary" onClick={start}>Go on</Button></Veil>}
            {!running && (
              <Veil title={title} note={state.status === "idle" ? `Leave a wall behind you. First to ${WINS_TO_MATCH} rounds.${state.duel ? " Cyan steers with the arrows, magenta with W, A, S, D." : ""}` : `${state.playerScore} to ${state.aiScore}`}>
                <Button kind="primary" onClick={start}>{state.matchWinner ? "New match" : state.status === "idle" ? "Ride" : "Next round"}</Button>
              </Veil>
            )}
          </Plate>
        </div>
        <Pad label="Steering" verb="Steer" onPress={steer} disabled={!running || held} />
      </Mat>
      <Side>
        <Panel>
          <Ledger rows={[
            ["Round", state.round],
            ["Your trail", state.player.length],
            ["Theirs", state.ai.length],
            ["Speed", `${(1000 / pace(state)).toFixed(0)} a second`],
            ["Matches won", won.best ?? 0],
          ]} />
        </Panel>
      </Side>
    </Play>
  );
}

function Pips({ name, n, tone }: { name: string; n: number; tone: "player" | "ai" }) {
  return (
    <span className={styles.pips} data-tone={tone} role="img" aria-label={`${name}: ${n} of ${WINS_TO_MATCH} rounds`}>
      {name}{Array.from({ length: WINS_TO_MATCH }, (_, i) => <i key={i} data-on={i < n || undefined} />)}
    </span>
  );
}
