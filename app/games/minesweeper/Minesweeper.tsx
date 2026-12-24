"use client";

import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKey } from "react";
import { Bar, Button, Choice, Ledger, Mat, Panel, Play, Side, clock } from "../_components/Play";
import CopyLine from "../_components/CopyLine";
import Icon from "@/app/_components/Icon";
import { firstTime, postResult, recordPlayed, recordWin, unlock } from "@/lib/arcade";
import { useRecord } from "@/lib/useRecord";
import { useStopwatch } from "@/lib/useStopwatch";
import { summonZote } from "@/app/_components/eggs/ZoteHeckler";
import { dailySeed, seededRng, todayString } from "../sudoku/engine";
import {
  DAILY, LEVELS, LEVELS_BY_KEY, chord, clicksNeeded, createBoard, dailyBoard, deduce, minesRemaining, progress, reveal, seedFair, toggleFlag,
  type Board,
} from "./engine";
import styles from "./minesweeper.module.css";

// Minesweeper on graph paper. The rules, and the reasoning that makes sure a
// board never needs a guess, are in engine.ts.

const CHOICES = [...LEVELS.map((l) => ({ value: l.key, label: l.name })), { value: DAILY.key, label: DAILY.name, title: "The same board for everyone today" }];
const LONG_PRESS = 350;
const prettyDay = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString("en-US", { month: "long", day: "numeric" });

interface Nudge { cell: number; says: string }

export default function Minesweeper() {
  const [levelKey, setLevelKey] = useState("beginner");
  const [fair, setFair] = useState(true);
  const [flagging, setFlagging] = useState(false);
  const [board, setBoard] = useState<Board>(() => createBoard(LEVELS[0]));
  const [clicks, setClicks] = useState(0);
  const [nudge, setNudge] = useState<Nudge | null>(null);
  const [nudges, setNudges] = useState(0);
  const [begun, setBegun] = useState(false);
  const [beaten, setBeaten] = useState(false);
  const [at, setAt] = useState(0); // the square the keyboard is on
  const [day, setDay] = useState("");
  const boardRef = useRef<HTMLDivElement>(null);

  const level = LEVELS_BY_KEY.get(levelKey)!;
  const playing = board.status === "playing" && begun;
  const done = board.status === "won" || board.status === "lost";
  const watch = useStopwatch(playing);
  const best = useRecord("minesweeper", levelKey, "low");

  useEffect(() => recordPlayed("minesweeper"), []);

  function deal(key = levelKey) {
    const today = todayString();
    setLevelKey(key);
    setDay(today);
    setBoard(key === "daily" ? dailyBoard(seededRng(dailySeed(`mines ${today}`))) : createBoard(LEVELS_BY_KEY.get(key)!));
    setClicks(0);
    setNudge(null);
    setNudges(0);
    setBegun(false);
    setBeaten(false);
    setAt(0);
    watch.set(0);
  }

  // Everything a player does to the board goes through here.
  function play(move: (b: Board) => Board, click = true) {
    if (done) return;
    const next = move(board);
    if (next === board) return;
    if (!begun) {
      setBegun(true);
      postResult({ game: "minesweeper", mode: levelKey, event: "deal" });
    }
    setNudge(null);
    if (click) setClicks((n) => n + 1);
    setBoard(next);
  }
  const open = (i: number) => play((b) => (b.cells[i].state === "revealed" ? chord(b, i) : reveal(b, i, Math.random, fair ? seedFair : undefined)));
  const flag = (i: number) => play((b) => toggleFlag(b, i), false);

  // Once per finished board.
  const finished = useRef<Board | null>(null);
  useEffect(() => {
    if (!done || finished.current === board) return;
    finished.current = board;
    const timeMs = Math.round(watch.read());
    if (board.status === "lost") {
      if (progress(board) < 0.12) summonZote("general");
      return;
    }
    postResult({ game: "minesweeper", mode: levelKey, event: "win", timeMs, moves: clicks });
    // Today's board counts the first time. After that you know where they are.
    const counts = levelKey !== "daily" || firstTime("bl:mines-daily", day);
    if (counts) recordWin("minesweeper", levelKey);
    unlock("mine-first-sweep");
    if (levelKey === "expert") unlock("mine-expert");
    if (board.cells.every((c) => !c.mine || c.state === "flagged")) unlock("mine-cartographer");
    if (nudges > 0 || !counts) return;
    if (levelKey === "beginner" && timeMs < 15_000) unlock("mine-speed");
    setBeaten(best.offer(timeMs));
  }, [done, board, levelKey, day, clicks, nudges, best, watch]);

  /** Point at one square the open numbers have already settled. */
  function help() {
    const { safe, mines } = deduce(board);
    const hidden = safe.filter((i) => board.cells[i].state === "hidden");
    const wrong = safe.find((i) => board.cells[i].state === "flagged");
    const unflagged = mines.filter((i) => board.cells[i].state === "hidden");
    setNudges((n) => n + 1);
    if (wrong !== undefined) setNudge({ cell: wrong, says: "That flag is on a safe square." });
    else if (hidden.length > 0) setNudge({ cell: hidden[0], says: "That one is safe. The numbers around it prove it." });
    else if (unflagged.length > 0) setNudge({ cell: unflagged[0], says: "That one has to be a mine." });
    else setNudge({ cell: -1, says: "Nothing is certain from here. This one is a guess." });
  }

  // --- pointers: click opens, right-click or a long press flags ---
  const press = useRef<{ timer?: ReturnType<typeof setTimeout>; x: number; y: number; done: boolean; at: number }>({ x: 0, y: 0, done: false, at: 0 });
  const cellOf = (t: EventTarget) => {
    const el = (t as HTMLElement).closest<HTMLElement>("[data-i]");
    return el ? Number(el.dataset.i) : null;
  };
  const letGo = () => clearTimeout(press.current.timer);
  useEffect(() => letGo, []);

  function onKey(e: ReactKey) {
    const row = Math.floor(at / board.cols);
    const col = at % board.cols;
    const go = (r: number, c: number) => {
      e.preventDefault();
      const next = Math.max(0, Math.min(board.rows - 1, r)) * board.cols + Math.max(0, Math.min(board.cols - 1, c));
      setAt(next);
      boardRef.current?.querySelector<HTMLElement>(`[data-i="${next}"]`)?.focus();
    };
    if (e.key === "ArrowUp") go(row - 1, col);
    else if (e.key === "ArrowDown") go(row + 1, col);
    else if (e.key === "ArrowLeft") go(row, col - 1);
    else if (e.key === "ArrowRight") go(row, col + 1);
    else if (e.key.toLowerCase() === "f") { e.preventDefault(); flag(at); }
  }

  const par = board.status === "won" ? clicksNeeded(board) : 0;

  return (
    <Play>
      <Bar>
        <Choice label="Board" options={CHOICES} value={levelKey} onChange={deal} />
        {levelKey !== "daily" && (
          <label className={styles.check}>
            <input type="checkbox" checked={fair} onChange={(e) => { setFair(e.target.checked); if (!begun) deal(); }} disabled={playing} />
            Never needs a guess
          </label>
        )}
        <Button icon="again" onClick={() => deal()}>{levelKey === "daily" ? "Start over" : "New board"}</Button>
      </Bar>

      <Mat wide>
        <div className={styles.fit}>
          <div className={styles.scroll} style={{ "--cols": board.cols, "--rows": board.rows } as CSSProperties}>
            <div
              ref={boardRef}
              className={styles.board}
              role="grid"
              aria-label={`Minesweeper, ${board.cols} by ${board.rows}, ${board.mines} mines`}
              data-over={done || undefined}
              onKeyDown={onKey}
              onContextMenu={(e) => {
                e.preventDefault();
                const i = cellOf(e.target);
                // Android sends this at the end of a long press as well.
                if (i !== null && performance.now() - press.current.at > 900) flag(i);
              }}
              onPointerDown={(e) => {
                const i = cellOf(e.target);
                press.current.done = false;
                if (i === null || e.pointerType === "mouse") return;
                Object.assign(press.current, { x: e.clientX, y: e.clientY });
                press.current.timer = setTimeout(() => {
                  press.current.done = true;
                  press.current.at = performance.now();
                  navigator.vibrate?.(12);
                  if (flagging) open(i); else flag(i);
                }, LONG_PRESS);
              }}
              onPointerMove={(e) => { if (Math.hypot(e.clientX - press.current.x, e.clientY - press.current.y) > 10) letGo(); }}
              onPointerUp={letGo}
              onPointerCancel={letGo}
              onPointerLeave={letGo}
              onClick={(e) => {
                const i = cellOf(e.target);
                if (i === null || press.current.done) return;
                setAt(i);
                if (flagging && board.cells[i].state !== "revealed") flag(i); else open(i);
              }}
            >
              {Array.from({ length: board.rows }, (_, r) => (
                <div key={r} role="row" className={styles.row}>
                  {board.cells.slice(r * board.cols, (r + 1) * board.cols).map((cell, c) => {
                    const i = r * board.cols + c;
                    const open = cell.state === "revealed";
                    // After a loss, a flag that wasn't on a mine is the first
                    // thing you want to see.
                    const wrong = board.status === "lost" && cell.state === "flagged" && !cell.mine;
                    const what = wrong ? "flagged, wrongly" : cell.state === "flagged" ? "flagged" : !open ? "hidden" : cell.mine ? "mine" : `${cell.adjacent || "no"} mines near`;
                    return (
                      <button
                        key={c}
                        type="button"
                        role="gridcell"
                        data-i={i}
                        tabIndex={i === at ? 0 : -1}
                        className={`${styles.cell} ${open ? styles.open : ""} ${open && !cell.mine && cell.adjacent ? styles[`n${cell.adjacent}`] : ""}`}
                        data-is={wrong ? "wrong" : cell.state === "flagged" ? "flag" : board.detonated === i ? "boom" : open && cell.mine ? "mine" : undefined}
                        data-nudge={nudge?.cell === i || undefined}
                        aria-label={`Row ${r + 1}, column ${c + 1}: ${what}`}
                      >
                        {cell.state === "flagged" ? <Icon name={wrong ? "cross" : "flag"} size="68%" />
                          : open && cell.mine ? <Icon name="mine" size="72%" />
                          : open && cell.adjacent ? cell.adjacent : null}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className={styles.modes}>
          <Choice label="A tap" show options={[{ value: "open", label: "Opens" }, { value: "flag", label: "Flags" }]} value={flagging ? "flag" : "open"} onChange={(v) => setFlagging(v === "flag")} />
        </div>
      </Mat>

      <Side>
        <Panel>
          <Ledger rows={[
            ["Mines left", minesRemaining(board)],
            ["Time", clock(watch.ms)],
            ["Opened", `${Math.round(progress(board) * 100)}%`],
            ["Best", best.best === null ? "–" : clock(best.best, true)],
          ]} />
          {!done && <Button icon="bulb" onClick={help} disabled={board.status !== "playing"}>Nudge</Button>}
          {nudge && <p className={styles.says} role="status">{nudge.says}</p>}
        </Panel>
        {board.status === "won" && (
          <Panel title="Swept">
            <p className={styles.says} role="status">
              {level.name} board in {clock(watch.ms, true)}. {beaten ? "Your fastest yet. " : ""}
              You used {clicks} {clicks === 1 ? "click" : "clicks"}, and {par} would have done it.
              {nudges > 0 ? ` With ${nudges} ${nudges === 1 ? "nudge" : "nudges"}, so it isn't in the records.` : ""}
            </p>
            {levelKey === "daily" && <CopyLine line={`Minesweeper, ${prettyDay(day)}: ${clock(watch.ms)}, ${clicks} clicks${nudges ? `, ${nudges} ${nudges === 1 ? "nudge" : "nudges"}` : ""}.`} />}
            <Button kind="primary" onClick={() => deal(levelKey === "daily" ? "intermediate" : levelKey)}>Another</Button>
          </Panel>
        )}
        {board.status === "lost" && (
          <Panel title="Boom">
            <p className={styles.says} role="status">
              {fair || levelKey === "daily" ? "There was a way to know. " : ""}
              You had opened {Math.round(progress(board) * 100)}% of it.
            </p>
            <Button kind="primary" onClick={() => deal()}>{levelKey === "daily" ? "Try it again" : "New board"}</Button>
          </Panel>
        )}
      </Side>
    </Play>
  );
}
