"use client";

import { useCallback, useEffect, useReducer, useRef, useState, type CSSProperties } from "react";
import { Bar, Button, Choice, Ledger, Mat, Pad, Panel, Plate, Play, Side, Veil, bringUp } from "../_components/Play";
import GearPicker from "../_components/GearPicker";
import SaveSlot from "../_components/SaveSlot";
import { unlock, recordPlayed, recordScore, recordWin } from "@/lib/arcade";
import { useBoard } from "@/lib/useGear";
import { bloop } from "@/lib/sound";
import { forThePage } from "@/lib/useHeldKeys";
import { useRecord } from "@/lib/useRecord";
import { useSwipe } from "@/lib/useSwipe";
import { summonZote } from "@/app/_components/eggs/ZoteHeckler";
import { COLS, FIG_TICKS, FISH_SCORE, HEDGES, ROWS, createInitialState, reducer, type Arena, type Dir, type GameState } from "./engine";
import { snakePath } from "./path";
import styles from "./snake.module.css";

// Snake, drawn as one line on an SVG the size of the board. The rules step from
// cell to cell in engine.ts; between steps a frame loop slides the drawing
// along the path (path.ts), so it moves like a snake and not like a list.

const PACES = [
  { value: "slow", label: "Slow", step: 175, floor: 110 },
  { value: "steady", label: "Steady", step: 130, floor: 70 },
  { value: "quick", label: "Quick", step: 92, floor: 52 },
] as const;
type Pace = (typeof PACES)[number]["value"];

const ARENAS: { value: Arena; label: string; title: string }[] = [
  { value: "walled", label: "Walled", title: "Don't touch the edge" },
  { value: "open", label: "Open", title: "Leave one side and come back on the other" },
  { value: "hedges", label: "Hedges", title: "Walls inside as well" },
];

const KEY_DIR: Record<string, Dir> = {
  ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right",
  w: "up", s: "down", a: "left", d: "right",
};
const FACING: Record<Dir, number> = { right: 0, down: 90, left: 180, up: 270 };

export default function Snake() {
  const board = useBoard("snake");
  const [state, dispatch] = useReducer(reducer, undefined, () => createInitialState());
  const [arena, setArena] = useState<Arena>("walled");
  const [pace, setPace] = useState<Pace>("steady");
  const [beaten, setBeaten] = useState(false);
  const stateRef = useRef(state);
  stateRef.current = state;
  const boardRef = useRef<HTMLDivElement>(null);
  const best = useRecord("snake", `${state.arena ?? "walled"}`, "high", (state.arena ?? "walled") === "walled");

  const running = state.status === "running";
  const between = state.status !== "running" && state.status !== "paused";
  const { step, floor } = PACES.find((p) => p.value === pace)!;
  const speed = Math.max(floor, step - state.snake.length * 2);

  useEffect(() => recordPlayed("snake"), []);

  const before = useRef(state);
  useEffect(() => {
    const was = before.current;
    before.current = state;
    if (was === state) return;
    if (was.status === "running") {
      if (was.foodKind === "fish" && state.score === was.score + FISH_SCORE) bloop(); // that was no dot
      // Once per crossing: a save loaded past ten arrives paused and doesn't pay.
      if (state.score >= 10 && was.score < 10) recordWin("snake");
    }
    if (state.snake.length >= (COLS * ROWS) / 4) unlock("snk-ouroboros");
    if (state.status === was.status) return;
    if (state.status === "over" || state.status === "won") {
      recordScore("snake", state.score);
      setBeaten(best.offer(state.score));
      if (state.score <= 2) summonZote("score");
    }
  }, [state, best]);

  const start = useCallback(() => {
    setBeaten(false);
    bringUp(boardRef.current);
    dispatch({ type: "START", arena });
  }, [arena]);
  const steer = useCallback((dir: Dir) => dispatch({ type: "TURN", dir }), []);
  const pause = () => dispatch({ type: "TOGGLE_PAUSE" });

  // One clock for both: it steps the game when a step is due, and slides the
  // drawing in between.
  const parts = useRef<{ body: (SVGPathElement | null)[]; head: SVGGElement | null }>({ body: [], head: null });
  const draw = useCallback((t: number) => {
    const { d, head, tails } = snakePath(stateRef.current, t);
    const lines = [d, d, d, tails[0], tails[1]];
    parts.current.body.forEach((el, i) => el?.setAttribute("d", lines[i]));
    parts.current.head?.setAttribute("transform", `translate(${head.x} ${head.y}) rotate(${FACING[stateRef.current.dir]})`);
  }, []);
  const stepAt = useRef(0);
  const asked = useRef<GameState | null>(null);
  useEffect(() => {
    if (!running) return;
    const slide = !matchMedia("(prefers-reduced-motion: reduce)").matches;
    stepAt.current = performance.now();
    let frame = requestAnimationFrame(function loop(now) {
      frame = requestAnimationFrame(loop);
      // The last step hasn't reached the page yet.
      if (asked.current === stateRef.current) return;
      if (now - stepAt.current >= speed) {
        // Don't try to catch up after a stall: a frozen page shouldn't kill you.
        stepAt.current = now - stepAt.current > speed * 2 ? now : stepAt.current + speed;
        asked.current = stateRef.current;
        dispatch({ type: "TICK" });
      } else if (slide) {
        draw(Math.max(0, (now - stepAt.current) / speed));
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [running, speed, draw]);
  // After every step: the start of the slide while moving, the end when stopped.
  useEffect(() => {
    const slide = running && !matchMedia("(prefers-reduced-motion: reduce)").matches;
    draw(slide ? Math.min(1, (performance.now() - stepAt.current) / speed) : 1);
  }, [state, running, speed, draw]);

  useEffect(() => {
    const onHide = () => { if (document.hidden && stateRef.current.status === "running") dispatch({ type: "TOGGLE_PAUSE" }); };
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (forThePage(e)) return;
      const { status } = stateRef.current;
      if (e.key === "Enter" && status !== "running" && status !== "paused") {
        if (!(e.target as HTMLElement).closest("button, a")) start();
        return;
      }
      if (e.key.toLowerCase() === "p" && !e.repeat) dispatch({ type: "TOGGLE_PAUSE" });
      // The arrows are only taken mid-game. The rest of the time they scroll.
      const dir = KEY_DIR[e.key] ?? KEY_DIR[e.key.toLowerCase()];
      if (dir && status === "running") {
        e.preventDefault();
        steer(dir);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [start, steer]);
  useSwipe(boardRef, steer, { min: 20 });

  // Before a game, show the arena that's picked.
  const shown = state.status === "idle" ? arena : state.arena ?? "walled";
  const line = (i: number) => (el: SVGPathElement | null) => { parts.current.body[i] = el; };

  return (
    <Play>
      <Bar>
        <Choice label="Garden" options={ARENAS} value={between ? arena : shown} onChange={setArena} disabled={!between} />
        <Choice label="Pace" options={PACES} value={pace} onChange={setPace} disabled={!between} />
        <Button icon={state.status === "paused" ? "play" : "pause"} onClick={pause} disabled={between}>{state.status === "paused" ? "Resume" : "Pause"}</Button>
      </Bar>

      <Mat caption={board.src && `${board.title}. ${board.from}.`}>
        <div className={styles.size}>
          <Plate>
            <div
              ref={boardRef}
              className={styles.board}
              role="img"
              aria-label={`Snake board. Score ${state.score}. Snake length ${state.snake.length}. ${state.status}.`}
              data-art={board.src ? board.id : undefined}
              data-arena={shown}
              style={board.src ? ({ "--board-art": `url("${board.src}")` } as CSSProperties) : undefined}
            >
              <svg viewBox={`0 0 ${COLS} ${ROWS}`} aria-hidden>
                {shown === "hedges" && HEDGES.map((p) => (
                  <g key={`${p.x},${p.y}`} className={styles.hedge} transform={`translate(${p.x} ${p.y})`}>
                    <rect width="1" height="1" />
                    <path d="M.2 .45q.15-.25.3 0M.55 .75q.15-.25.3 0M.15 .85q.12-.2.24 0M.6 .3q.12-.2.24 0" />
                  </g>
                ))}
                <g transform={`translate(${state.food.x + 0.5} ${state.food.y + 0.5})`}>
                  {state.foodKind === "fish" ? <Bladderfish /> : <Apple />}
                </g>
                {state.fig && (
                  <g transform={`translate(${state.fig.x + 0.5} ${state.fig.y + 0.5})`} className={styles.fig}>
                    <circle r=".62" pathLength={FIG_TICKS} strokeDasharray={`${state.fig.left} ${FIG_TICKS}`} transform="rotate(-90)" />
                    <path d="M0-.42Q.06-.2.3-.02Q.42.36 0 .42Q-.42.36-.3-.02Q-.06-.2 0-.42Z" />
                    <path className={styles.figRib} d="M0-.3V.36M.02-.2Q.22.1.16.34M-.02-.2Q-.22.1-.16.34" />
                  </g>
                )}
                <g className={styles.snake} data-over={state.status === "over" || undefined}>
                  <path ref={line(0)} className={styles.outline} />
                  <path ref={line(1)} className={styles.body} />
                  <path ref={line(2)} className={styles.scales} />
                  <path ref={line(3)} className={styles.taper} />
                  <path ref={line(4)} className={styles.tip} />
                  <g ref={(el) => { parts.current.head = el; }}>
                    <path className={styles.tongue} d="M.5 0H.86M.86 0l.16-.1M.86 0l.16.1" />
                    <path className={styles.head} d="M-.3-.42Q.2-.5.5-.2Q.6 0 .5.2Q.2.5-.3.42Z" />
                    <circle className={styles.eye} cx=".16" cy="-.23" r=".11" /><circle className={styles.eye} cx=".16" cy=".23" r=".11" />
                    <circle className={styles.pupil} cx=".19" cy="-.23" r=".05" /><circle className={styles.pupil} cx=".19" cy=".23" r=".05" />
                  </g>
                </g>
              </svg>
            </div>
            {state.status === "idle" && <Veil title="Snake"><Button kind="primary" onClick={start}>Start</Button></Veil>}
            {state.status === "paused" && <Veil title="Paused"><Button kind="primary" onClick={pause}>Resume</Button></Veil>}
            {(state.status === "over" || state.status === "won") && (
              <Veil
                title={state.status === "won" ? "Nowhere left to go" : `${state.score} ${state.score === 1 ? "point" : "points"}`}
                note={beaten ? "Your best yet." : `Your best here is ${best.best ?? 0}.`}
              >
                <Button kind="primary" onClick={start}>Play again</Button>
              </Veil>
            )}
          </Plate>
        </div>
        <Pad label="Steer" verb="Steer" onPress={steer} disabled={!running} />
      </Mat>

      <Side>
        <Panel>
          <Ledger rows={[
            ["Score", state.score],
            ["Length", state.snake.length],
            ["Best", Math.max(best.best ?? 0, state.score)],
          ]} />
        </Panel>
        <Panel title="What it eats">
          <ul className={styles.menu}>
            <li><svg viewBox="-.6 -.6 1.2 1.2" aria-hidden><Apple /></svg> Apple <b>1</b></li>
            <li><svg viewBox="-.6 -.6 1.2 1.2" aria-hidden className={styles.fig}><path d="M0-.42Q.06-.2.3-.02Q.42.36 0 .42Q-.42.36-.3-.02Q-.06-.2 0-.42Z" /></svg> Fig, while it lasts <b>3</b></li>
          </ul>
        </Panel>
        <GearPicker slot="snake" />
        <Panel>
          <SaveSlot<GameState>
            game="snake"
            getState={() => stateRef.current}
            onLoad={(s) => dispatch({ type: "LOAD", state: s })}
            validate={(s): s is GameState => !!s && typeof s === "object" && Array.isArray((s as GameState).snake) && "food" in s}
          />
        </Panel>
      </Side>
    </Play>
  );
}

function Apple() {
  return (
    <g className={styles.apple}>
      <path d="M0-.2Q.2-.36.38-.16Q.48.14.2.4Q.08.46 0 .4Q-.08.46-.2.4Q-.48.14-.38-.16Q-.2-.36 0-.2Z" />
      <path className={styles.stalk} d="M0-.2Q0-.36.08-.46" />
      <path className={styles.leaf} d="M.04-.34Q.2-.5.34-.4Q.22-.26.04-.34Z" />
    </g>
  );
}

// A rare visitor from a wetter biome. Worth five, and it knows it.
function Bladderfish() {
  return (
    <svg x="-.55" y="-.55" width="1.1" height="1.1" viewBox="0 0 20 20" className={styles.fish}>
      <ellipse cx="9" cy="10" rx="6.5" ry="5.5" />
      <ellipse cx="9" cy="8.2" rx="3.4" ry="2.2" className={styles.shine} />
      <path d="M15 10L19 7V13Z" />
      <circle cx="6.4" cy="9.4" r="1.1" className={styles.pupil} />
    </svg>
  );
}
