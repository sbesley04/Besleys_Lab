"use client";

import { useEffect, useReducer, useRef, useState, type CSSProperties } from "react";
import styles from "./tetris.module.css";
import SaveSlot from "../_components/SaveSlot";
import { unlock, recordPlayed, recordScore, recordWin } from "@/lib/arcade";
import { useBoard } from "@/lib/useGear";
import { summonZote } from "@/app/_components/eggs/ZoteHeckler";
import {
  reducer,
  createInitialState,
  renderBoard,
  gravityIntervalMs,
  cellsFor,
  ghostPiece,
  type Cell,
  type GameState,
  type TetrominoKey,
} from "./engine";

// Tetris rendered with a CSS grid (no canvas, no engine). React holds only the
// view; all rules live in engine.ts. The game loop is a single interval that
// dispatches TICK at a level-dependent cadence.

const PIECE_CLASS: Record<TetrominoKey, string> = {
  I: styles.I,
  O: styles.O,
  T: styles.T,
  S: styles.S,
  Z: styles.Z,
  J: styles.J,
  L: styles.L,
};

export default function Tetris() {
  const board = useBoard("tetris");
  const [state, dispatch] = useReducer(reducer, undefined, createInitialState);
  const stateRef = useRef(state);
  stateRef.current = state;

  // The initial next-piece is random, so its preview differs between server
  // and client markup; render it only after mount to avoid the mismatch.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  useEffect(() => recordPlayed("tetris"), []);

  // Progression + cameo hooks, driven by state transitions.
  const prevLines = useRef(state.lines);
  const prevLines10 = useRef(state.lines);
  const prevStatus = useRef(state.status);
  useEffect(() => {
    // Four lines in one settle. Both states must be mid-run so a loaded save
    // (which arrives paused) can't fake the jump.
    if (state.lines - prevLines.current >= 4 && state.status === "running" && prevStatus.current === "running") {
      unlock("tet-tetris");
    }
    prevLines.current = state.lines;

    if (state.level >= 10) unlock("tet-marathon");
    // Once per crossing: a save loaded past ten arrives paused and doesn't pay.
    if (state.lines >= 10 && prevLines10.current < 10 && state.status === "running") recordWin("tetris");
    prevLines10.current = state.lines;

    if (state.status === "over" && prevStatus.current !== "over") {
      recordScore("tetris", state.score);
      if (state.level === 1 && state.score < 300) summonZote("general");
    }
    prevStatus.current = state.status;
  }, [state]);

  // --- Gravity loop: re-armed whenever level or status changes. ---
  useEffect(() => {
    if (state.status !== "running") return;
    const id = setInterval(() => dispatch({ type: "TICK" }), gravityIntervalMs(state.level));
    return () => clearInterval(id);
  }, [state.status, state.level]);

  // Switching tabs used to leave the game running (throttled to one tick a
  // second in the background), so you'd come back to a buried stack.
  useEffect(() => {
    function onVisibility() {
      if (document.hidden && stateRef.current.status === "running") dispatch({ type: "TOGGLE_PAUSE" });
    }
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  // --- Keyboard controls. ---
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      if (target?.closest("input, select, textarea, [contenteditable='true']")) return;
      const status = stateRef.current.status;
      if (e.key === "Enter" && (status === "idle" || status === "over")) {
        dispatch({ type: "START" });
        return;
      }
      if (e.key === "p" || e.key === "P") {
        dispatch({ type: "TOGGLE_PAUSE" });
        return;
      }
      if (status !== "running") return;

      switch (e.key) {
        case "ArrowLeft":
        case "a":
        case "A":
          e.preventDefault();
          dispatch({ type: "MOVE", dir: -1 });
          break;
        case "ArrowRight":
        case "d":
        case "D":
          e.preventDefault();
          dispatch({ type: "MOVE", dir: 1 });
          break;
        case "ArrowDown":
        case "s":
        case "S":
          e.preventDefault();
          dispatch({ type: "SOFT_DROP" });
          break;
        case "ArrowUp":
        case "w":
        case "W":
          e.preventDefault();
          dispatch({ type: "ROTATE" });
          break;
        case " ":
          e.preventDefault();
          dispatch({ type: "HARD_DROP" });
          break;
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const view = renderBoard(state);
  const ghost = state.status === "running" ? ghostPiece(state) : null;
  const ghostCells = new Set(ghost ? cellsFor(ghost).map(([r, c]) => r * 10 + c) : []);

  return (
    <div className={styles.layout}>
      <div className={styles.boardWrap}>
        <div
          className={styles.board}
          role="img"
          aria-label={`Tetris board. Score ${state.score}, ${state.lines} lines, level ${state.level}, ${state.status}.`}
          data-art={board.src ? board.id : undefined}
          style={board.src ? ({ "--board-art": `url("${board.src}")` } as CSSProperties) : undefined}
        >
          {view.flatMap((row, r) =>
            row.map((cell, c) => (
              <div
                key={`${r}-${c}`}
                className={`${styles.cell} ${
                  cell
                    ? `${styles.filled} ${PIECE_CLASS[cell]}`
                    : ghost && ghostCells.has(r * 10 + c)
                      ? `${styles.ghost} ${PIECE_CLASS[ghost.key]}`
                      : ""
                }`}
              />
            )),
          )}
        </div>

        {state.status !== "running" && (
          <div className={styles.overlay}>
            <div className={styles.overlayInner}>
              <h2>
                {state.status === "over"
                  ? "Game over"
                  : state.status === "paused"
                    ? "Paused"
                    : "Tetris"}
              </h2>
              {state.status === "paused" ? (
                <button type="button" className={styles.button} onClick={() => dispatch({ type: "TOGGLE_PAUSE" })}>
                  Resume
                </button>
              ) : (
                <button type="button" className={styles.button} onClick={() => dispatch({ type: "START" })}>
                  {state.status === "over" ? "Play again" : "Start"}
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      <aside className={styles.sidebar}>
        <div className={styles.panel}>
          <h3>Score</h3>
          <div className={styles.stat}>{state.score}</div>
        </div>
        <div className={styles.panel}>
          <h3>Lines / Level</h3>
          <div className={styles.stat}>
            {state.lines} / {state.level}
          </div>
        </div>
        <div className={styles.panel}>
          <h3>Next</h3>
          {mounted && <NextPreview piece={state.next} />}
        </div>
        <div className={styles.touchControls} aria-label="Tetris controls">
          <button type="button" onClick={() => dispatch({ type: "ROTATE" })} aria-label="Rotate">↻</button>
          <button type="button" onClick={() => dispatch({ type: "MOVE", dir: -1 })} aria-label="Move left">←</button>
          <button type="button" onClick={() => dispatch({ type: "SOFT_DROP" })} aria-label="Soft drop">↓</button>
          <button type="button" onClick={() => dispatch({ type: "MOVE", dir: 1 })} aria-label="Move right">→</button>
          <button type="button" className={styles.hardDrop} onClick={() => dispatch({ type: "HARD_DROP" })} aria-label="Hard drop">Hard drop</button>
          <button type="button" className={styles.pauseControl} onClick={() => dispatch({ type: "TOGGLE_PAUSE" })} disabled={state.status === "idle" || state.status === "over"}>
            {state.status === "paused" ? "Resume" : "Pause"}
          </button>
        </div>
        <p className={styles.help}>
          Arrows or WASD move and rotate · space hard drops · P pauses
        </p>
        <SaveSlot<GameState>
          game="tetris"
          getState={() => stateRef.current}
          onLoad={(s) => dispatch({ type: "LOAD", state: s })}
          validate={(s): s is GameState =>
            !!s && typeof s === "object" && Array.isArray((s as GameState).board) && "score" in s
          }
        />
      </aside>
    </div>
  );
}

// Mini 4×4 preview of the upcoming piece.
function NextPreview({ piece }: { piece: TetrominoKey }) {
  const cells = cellsFor({ key: piece, rotation: 0, row: 0, col: 0 });
  const filled = new Set(cells.map(([r, c]) => `${r}-${c}`));
  const grid: Cell[] = [];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      grid.push(filled.has(`${r}-${c}`) ? piece : null);
    }
  }
  return (
    <div className={styles.nextGrid} role="img" aria-label={`Next piece: ${piece}`}>
      {grid.map((cell, i) => (
        <div
          key={i}
          className={`${styles.nextCell} ${cell ? `${styles.filled} ${PIECE_CLASS[cell]}` : ""}`}
        />
      ))}
    </div>
  );
}
