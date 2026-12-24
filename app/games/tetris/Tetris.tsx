"use client";

import { useCallback, useEffect, useReducer, useRef, useState, type CSSProperties } from "react";
import { Bar, Button, Choice, Ledger, Mat, Panel, Plate, Play, Side, TouchKeys, Veil, bringUp, clock } from "../_components/Play";
import GearPicker from "../_components/GearPicker";
import SaveSlot from "../_components/SaveSlot";
import { unlock, recordPlayed, recordScore, recordWin } from "@/lib/arcade";
import { useBoard } from "@/lib/useGear";
import { forThePage, useHeldKeys } from "@/lib/useHeldKeys";
import { useRecord } from "@/lib/useRecord";
import { useStopwatch } from "@/lib/useStopwatch";
import { useSwipe } from "@/lib/useSwipe";
import { summonZote } from "@/app/_components/eggs/ZoteHeckler";
import {
  COLS, SPRINT_LINES, cellsFor, createInitialState, ghostPiece, gravityIntervalMs, reducer, renderBoard,
  type GameState, type Mode, type TetrominoKey,
} from "./engine";
import styles from "./tetris.module.css";

// Tetris on a CSS grid. The rules are in engine.ts; this owns the clock, the
// keys, and the picture. One timeout at a time drives gravity, and it starts
// over whenever the engine says a step has passed.

const LEVELS = [1, 5, 9].map((value) => ({ value, label: value }));
const MODES = [
  { value: "marathon", label: "Marathon", title: "As long as you can" },
  { value: "sprint", label: `${SPRINT_LINES} lines`, title: "As fast as you can" },
] as const;

/** Sprint times are kept in the save next to the game. */
type Save = GameState & { ms?: number };

export default function Tetris() {
  const board = useBoard("tetris");
  const [state, dispatch] = useReducer(reducer, undefined, () => createInitialState());
  const [mode, setMode] = useState<Mode>("marathon");
  const [level, setLevel] = useState(1);
  const [beaten, setBeaten] = useState(false);
  const stateRef = useRef(state);
  stateRef.current = state;
  const wellRef = useRef<HTMLDivElement>(null);

  const running = state.status === "running";
  const watch = useStopwatch(running);
  const best = useRecord("tetris", "marathon", "high", true);
  const fastest = useRecord("tetris", "sprint", "low");

  // The first pieces are random, so the server can't draw them.
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); recordPlayed("tetris"); }, []);

  const start = useCallback((m = mode, l = level) => {
    setBeaten(false);
    watch.set(0);
    bringUp(wellRef.current);
    dispatch({ type: "START", mode: m, level: m === "sprint" ? 1 : l });
  }, [mode, level, watch]);
  const pause = () => dispatch({ type: "TOGGLE_PAUSE" });

  // What a finished game is worth. Driven by changes, so a loaded save (which
  // arrives paused) can't claim anything twice.
  const before = useRef(state);
  useEffect(() => {
    const was = before.current;
    before.current = state;
    if (was === state) return;
    if (was.status === "running") {
      if (state.lines - was.lines >= 4) unlock("tet-tetris");
      if (state.lines >= 10 && was.lines < 10) recordWin("tetris");
    }
    if (state.level >= 10) unlock("tet-marathon");
    if (was.status === state.status) return;
    if (state.status === "won") setBeaten(fastest.offer(Math.round(watch.read())));
    if (state.status === "over") {
      recordScore("tetris", state.score);
      if (state.mode !== "sprint") setBeaten(best.offer(state.score));
      if (state.level === 1 && state.score < 300) summonZote("general");
    }
  }, [state, best, fastest, watch]);

  // A resting piece gets at least 400 ms, however fast the level.
  useEffect(() => {
    if (!running) return;
    const id = setTimeout(() => dispatch({ type: "TICK" }), Math.max(state.landed ? 400 : 0, gravityIntervalMs(state.level)));
    return () => clearTimeout(id);
  }, [running, state.ticks, state.landed, state.level]);

  // Leaving the tab pauses it, so you don't come back to a buried stack.
  useEffect(() => {
    const onHide = () => { if (document.hidden && stateRef.current.status === "running") dispatch({ type: "TOGGLE_PAUSE" }); };
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, []);

  const left = () => dispatch({ type: "MOVE", dir: -1 });
  const right = () => dispatch({ type: "MOVE", dir: 1 });
  const down = () => dispatch({ type: "SOFT_DROP" });
  const turn = () => dispatch({ type: "ROTATE" });
  const back = () => dispatch({ type: "ROTATE", turn: -1 });
  const hold = () => dispatch({ type: "HOLD" });
  const drop = () => dispatch({ type: "HARD_DROP" });
  useHeldKeys(running, {
    ArrowLeft: left, a: left, ArrowRight: right, d: right, ArrowDown: down, s: down,
    ArrowUp: turn, w: turn, x: turn, z: back, c: hold, Shift: hold, " ": drop,
  }, ["ArrowLeft", "a", "ArrowRight", "d", "ArrowDown", "s"]);

  // Enter starts and P pauses, whether or not a game is on.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (forThePage(e) || e.repeat) return;
      if (e.key.toLowerCase() === "p") dispatch({ type: "TOGGLE_PAUSE" });
      if (e.key === "Enter" && !(e.target as HTMLElement).closest("button, a") && !["running", "paused"].includes(stateRef.current.status)) start();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [start]);

  useSwipe(wellRef, (dir) => ({ left, right, down, up: hold })[dir](), { min: 26, onTap: turn });

  const view = renderBoard(state);
  const ghost = running ? ghostPiece(state) : null;
  const ghostCells = new Set(ghost ? cellsFor(ghost).map(([r, c]) => r * COLS + c) : []);
  const sprint = (state.status === "idle" ? mode : state.mode) === "sprint";
  const between = state.status !== "running" && state.status !== "paused";

  return (
    <Play>
      <Bar>
        <Choice label="Game" options={MODES} value={between ? mode : state.mode ?? "marathon"} onChange={setMode} disabled={!between} />
        {!sprint && <Choice label="Start at level" show options={LEVELS} value={between ? level : state.startLevel ?? 1} onChange={setLevel} disabled={!between} />}
        <Button icon={state.status === "paused" ? "play" : "pause"} onClick={pause} disabled={between}>{state.status === "paused" ? "Resume" : "Pause"}</Button>
      </Bar>

      <Mat caption={board.src && `${board.title}. ${board.from}.`}>
        <div className={styles.table} ref={wellRef}>
          <div className={styles.hold} data-used={state.holdUsed || undefined}>
            <span>Hold</span>
            <Small piece={state.held ?? null} />
          </div>
          <Plate>
            <div
              className={styles.board}
              role="img"
              aria-label={`Tetris board. Score ${state.score}, ${state.lines} lines, level ${state.level}, ${state.status}.`}
              data-art={board.src ? board.id : undefined}
              style={board.src ? ({ "--board-art": `url("${board.src}")` } as CSSProperties) : undefined}
            >
              {view.flat().map((cell, i) => (
                <div key={i} className={cell ? `${styles.block} ${styles[cell]}` : ghost && ghostCells.has(i) ? `${styles.ghost} ${styles[ghost.key]}` : undefined} />
              ))}
              {state.clear && (
                <div key={state.clear.n} className={styles.clear} aria-hidden>
                  {state.clear.rows.map((r) => <span key={r} style={{ "--row": r } as CSSProperties} />)}
                  <b style={{ "--row": state.clear.rows[0] } as CSSProperties}>{state.clear.label}</b>
                </div>
              )}
            </div>
            {state.status === "idle" && (
              <Veil title={mode === "sprint" ? `${SPRINT_LINES} lines` : "Tetris"}>
                <Button kind="primary" onClick={() => start()}>Start</Button>
              </Veil>
            )}
            {state.status === "paused" && <Veil title="Paused"><Button kind="primary" onClick={pause}>Resume</Button></Veil>}
            {state.status === "over" && (
              <Veil title="Topped out" note={state.mode === "sprint" ? `${SPRINT_LINES - state.lines} lines short.` : beaten ? "Your best yet." : `Your best is ${best.best?.toLocaleString() ?? 0}.`}>
                <Button kind="primary" onClick={() => start()}>Play again</Button>
              </Veil>
            )}
            {state.status === "won" && (
              <Veil title={clock(watch.ms, true)} note={beaten ? "Your fastest yet." : `Your fastest is ${clock(fastest.best ?? 0, true)}.`}>
                <Button kind="primary" onClick={() => start()}>Again</Button>
              </Veil>
            )}
          </Plate>
          {/* Phones only: the ledger is under the board there. */}
          <span className={styles.tally} aria-hidden>{sprint ? clock(watch.ms) : state.score.toLocaleString()}</span>
          <div className={styles.next}>
            <span>Next</span>
            {[state.next, ...(state.queue ?? []).slice(0, 3)].map((key, i) => <Small key={i} piece={mounted ? key : null} />)}
          </div>
        </div>
        <TouchKeys label="Tetris controls">
          <Button onClick={back} aria-label="Turn left" icon="undo" />
          <Button onClick={hold}>Hold</Button>
          <Button onClick={drop}>Drop</Button>
          <Button onClick={turn} aria-label="Turn right" icon="again" />
        </TouchKeys>
      </Mat>

      <Side>
        <Panel>
          <Ledger rows={sprint ? [
            ["Time", clock(watch.ms, true)],
            ["Lines left", Math.max(0, SPRINT_LINES - state.lines)],
            ["Fastest", fastest.best === null ? "–" : clock(fastest.best, true)],
          ] : [
            ["Score", state.score.toLocaleString()],
            ["Lines", state.lines],
            ["Level", between ? level : state.level],
            ["Best", Math.max(best.best ?? 0, state.score).toLocaleString()],
          ]} />
        </Panel>
        <GearPicker slot="tetris" />
        <Panel>
          <SaveSlot<Save>
            game="tetris"
            getState={() => ({ ...stateRef.current, ms: watch.read() })}
            onLoad={({ ms, ...saved }) => { dispatch({ type: "LOAD", state: saved }); watch.set(ms ?? 0); }}
            validate={(s): s is Save => !!s && typeof s === "object" && Array.isArray((s as GameState).board) && "score" in s}
          />
        </Panel>
      </Side>
    </Play>
  );
}

/** A piece on its own, in its own little box. */
function Small({ piece }: { piece: TetrominoKey | null }) {
  const cells = piece ? cellsFor({ key: piece, rotation: 0, row: 0, col: 0 }) : [];
  // Center it: pieces are two, three, or four wide.
  const left = Math.min(...cells.map(([, c]) => c), 4);
  const wide = Math.max(...cells.map(([, c]) => c), 0) - left + 1;
  const top = Math.min(...cells.map(([r]) => r), 4);
  const high = Math.max(...cells.map(([r]) => r), 0) - top + 1;
  return (
    <div className={styles.small} role="img" aria-label={piece ?? "empty"}>
      {piece && (
        <div style={{ "--w": wide, "--h": high } as CSSProperties}>
          {cells.map(([r, c]) => <span key={`${r}${c}`} className={`${styles.block} ${styles[piece]}`} style={{ gridArea: `${r - top + 1} / ${c - left + 1}` }} />)}
        </div>
      )}
    </div>
  );
}
