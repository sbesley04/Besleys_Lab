"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Bar, Button, Choice, Ledger, Mat, Panel, Play, Side, clock } from "../_components/Play";
import CopyLine from "../_components/CopyLine";
import SaveSlot from "../_components/SaveSlot";
import Icon from "@/app/_components/Icon";
import { firstTime, postResult, recordPlayed, recordWin, unlock } from "@/lib/arcade";
import { forThePage } from "@/lib/useHeldKeys";
import { readKept, useKeep } from "@/lib/useKept";
import { useRecord } from "@/lib/useRecord";
import { useResults } from "@/lib/useResults";
import { useStopwatch } from "@/lib/useStopwatch";
import {
  DIFFICULTIES, candidates, currentStreak, dailySeed, generate, isSolved, needs, nextStep, peers, seededRng, streakEndingToday, todayString,
  type Difficulty, type Grid, type Step,
} from "./engine";
import styles from "./sudoku.module.css";

// Sudoku on squared paper: printed clues, your digits in pen, pencil marks. The
// generator and the reasoning behind the hints are in engine.ts.

interface Game {
  puzzle: Grid;
  solution: Grid;
  difficulty: Difficulty;
  daily: string | null; // YYYY-MM-DD when this is the daily puzzle
}

export interface SavePayload {
  game: Game;
  entries: Grid;
  notes: number[]; // bitmask per cell (bit v-1 = candidate v)
  mistakes: number;
  hints: number;
  notesUsed: boolean;
  elapsed: number;
}

type Marks = Pick<SavePayload, "entries" | "notes">;
interface Table extends Omit<SavePayload, "elapsed"> { past: Marks[]; future: Marks[] }

const NAMES: Record<Difficulty, string> = { easy: "Easy", medium: "Medium", hard: "Hard", expert: "Expert" };
const CHOICES = [...DIFFICULTIES.map((d) => ({ value: d as string, label: NAMES[d] })), { value: "daily", label: "Today's", title: "The same puzzle for everyone today" }];
const NEEDS = { singles: "Single", lines: "Line", pairs: "Pair", more: "Past pairs" };
const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const UNDO_LIMIT = 200;

const prettyDay = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString("en-US", { month: "long", day: "numeric" });
const some = (n: number, one: string) => `${n === 0 ? "no" : n} ${n === 1 ? one : `${one}s`}`;
const place = (i: number) => `row ${Math.floor(i / 9) + 1}, column ${(i % 9) + 1}`;

const isSave = (s: unknown): s is SavePayload =>
  !!s && typeof s === "object" &&
  Array.isArray((s as SavePayload).entries) && (s as SavePayload).entries.length === 81 &&
  Array.isArray((s as SavePayload).notes) && (s as SavePayload).notes.length === 81 &&
  !!(s as SavePayload).game?.solution;

const lay = (game: Game): Table => ({ game, entries: game.puzzle.slice(), notes: Array(81).fill(0), mistakes: 0, hints: 0, notesUsed: false, past: [], future: [] });

function deal(kind: string): Table {
  const daily = kind === "daily" ? todayString() : null;
  const difficulty = daily ? "medium" : (kind as Difficulty);
  const { puzzle, solution } = generate(difficulty, daily ? seededRng(dailySeed(daily)) : Math.random);
  return lay({ puzzle, solution, difficulty, daily });
}

/** Write a digit (or 0 to rub it out), and clear that pencil mark around it. */
function write(t: Table, i: number, v: number): Table {
  if (t.game.puzzle[i] !== 0 || (t.entries[i] === v && (v !== 0 || t.notes[i] === 0))) return t;
  const entries = t.entries.slice();
  const notes = t.notes.slice();
  entries[i] = v;
  notes[i] = 0;
  if (v !== 0) for (const j of peers(i)) notes[j] &= ~(1 << (v - 1));
  return { ...step(t, { entries, notes }), mistakes: t.mistakes + (v !== 0 && v !== t.game.solution[i] ? 1 : 0) };
}

function pencilIn(t: Table, i: number, v: number): Table {
  if (t.entries[i] !== 0) return t;
  const notes = t.notes.slice();
  notes[i] ^= 1 << (v - 1);
  return { ...step(t, { entries: t.entries, notes }), notesUsed: true };
}

const step = (t: Table, next: Marks): Table =>
  ({ ...t, ...next, past: [...t.past, { entries: t.entries, notes: t.notes }].slice(-UNDO_LIMIT), future: [] });

function undo(t: Table): Table {
  const back = t.past.at(-1);
  return back ? { ...t, ...back, past: t.past.slice(0, -1), future: [...t.future, { entries: t.entries, notes: t.notes }] } : t;
}
function redo(t: Table): Table {
  const next = t.future.at(-1);
  return next ? { ...t, ...next, future: t.future.slice(0, -1), past: [...t.past, { entries: t.entries, notes: t.notes }] } : t;
}

/** Dates solved in this browser. */
function days(key: string, add?: string): Set<string> {
  try {
    const set = new Set<string>(JSON.parse(localStorage.getItem(key) ?? "[]"));
    if (add) localStorage.setItem(key, JSON.stringify([...set.add(add)].slice(-400)));
    return set;
  } catch {
    return new Set(add ? [add] : []);
  }
}

interface Help { cell: number; says: string; value: number | null }

function explain(t: Table): Help {
  const wrong = t.entries.findIndex((v, i) => v !== 0 && v !== t.game.solution[i]);
  if (wrong >= 0) return { cell: wrong, says: `The ${t.entries[wrong]} in ${place(wrong)} is wrong. Start there.`, value: null };
  const s: Step | null = nextStep(t.entries);
  if (!s) {
    const cell = t.entries.indexOf(0);
    return { cell, says: "No simple step from here. You'd have to try something and see, so here's a square to start from.", value: t.game.solution[cell] };
  }
  const first = s.after === "line" ? "Once you see which line a digit is stuck to in its box, " : s.after === "pair" ? "Two squares nearby can only hold the same two digits. With those spoken for, " : "";
  const then = s.why === "square" ? "only one digit still fits this square." : `this is the only square in its ${s.unit} that can take a ${s.value}.`;
  const says = first + then;
  return { cell: s.cell, says: says[0].toUpperCase() + says.slice(1), value: s.value };
}

export default function Sudoku() {
  // The server and the browser have to draw the same first puzzle, so it comes
  // from a fixed seed. The real one is dealt after mount.
  const [table, setTable] = useState<Table>(() => {
    const { puzzle, solution } = generate("easy", seededRng(0x5eed));
    return lay({ puzzle, solution, difficulty: "easy", daily: null });
  });
  const [ready, setReady] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  const [held, setHeld] = useState(0); // a digit picked up before a square
  const [pencil, setPencil] = useState(false);
  const [marking, setMarking] = useState(true); // show wrong digits as they're written
  const [paused, setPaused] = useState(false);
  const [help, setHelp] = useState<Help | null>(null);
  const [beaten, setBeaten] = useState(false);
  const [streak, setStreak] = useState(0);

  const { game, entries, notes, mistakes, hints, notesUsed } = table;
  const solved = isSolved(entries, game.solution);
  const mode = game.daily ? "daily" : game.difficulty;
  const watch = useStopwatch(ready && !solved && !paused, 250);
  const best = useRecord("sudoku", mode, "low");
  const results = useResults("sudoku");
  const asks = useMemo(() => needs(game.puzzle), [game.puzzle]);

  const solvedGame = useRef<Game | null>(null);
  const boardRef = useRef<HTMLDivElement>(null);

  function put(t: Table, elapsed = 0) {
    if (isSolved(t.entries, t.game.solution)) solvedGame.current = t.game; // it counted when it was solved
    setTable(t);
    setSelected(null);
    setHeld(0);
    setPencil(false);
    setPaused(false);
    setHelp(null);
    setBeaten(false);
    watch.set(elapsed);
    setReady(true);
  }
  function begin(kind: string) {
    setReady(false);
    // Let the page paint first: a hard one takes a moment to make.
    setTimeout(() => put(deal(kind)), 30);
  }

  const first = useRef(true);
  useEffect(() => {
    if (!first.current) return;
    first.current = false;
    recordPlayed("sudoku");
    try { setMarking(localStorage.getItem("bl:sudoku-marks") !== "off"); } catch { /* storage blocked */ }
    const kept = readKept("sudoku", isSave);
    // Yesterday's daily isn't today's any more, but a half-done one is still worth finishing.
    if (kept) put({ ...kept, past: [], future: [] }, kept.elapsed);
    else begin("easy");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const save = (): SavePayload => ({ game, entries, notes, mistakes, hints, notesUsed, elapsed: watch.read() });
  useKeep("sudoku", () => (!ready ? undefined : solved || table.past.length + mistakes + hints === 0 && entries.every((v, i) => v === game.puzzle[i]) ? null : save()));

  useEffect(() => {
    if (solved) return;
    const onHide = () => { if (document.hidden) setPaused(true); };
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, [solved]);

  // The daily streak, from this browser and the account.
  useEffect(() => {
    const dates = days("bl:sudoku-daily");
    for (const r of results?.recent ?? []) {
      if (r.mode !== "daily" || r.event !== "win") continue;
      try {
        const date: unknown = JSON.parse(r.meta)?.date;
        if (typeof date === "string") dates.add(date);
      } catch { /* an odd row */ }
    }
    setStreak(currentStreak(dates, todayString()));
  }, [results, solved]);

  const live = ready && !solved && !paused;
  const fixed = (i: number) => game.puzzle[i] !== 0;

  function enter(i: number, v: number, marks = pencil) {
    if (!live || fixed(i)) return;
    setHelp(null);
    setTable((t) => (marks && v !== 0 ? pencilIn(t, i, v) : write(t, i, v)));
  }
  function press(v: number, marks = pencil) {
    if (selected !== null && !fixed(selected)) enter(selected, v, marks);
    else { setHeld((h) => (h === v ? 0 : v)); setSelected(null); }
  }
  function touch(i: number) {
    if (held && !fixed(i)) enter(i, entries[i] === held ? 0 : held);
    else { setHeld(0); setSelected((s) => (s === i && held === 0 ? null : i)); }
  }
  function ask() {
    if (!live) return;
    const found = explain(table);
    setTable((t) => ({ ...t, hints: t.hints + 1 }));
    setHelp(found);
    setHeld(0);
    setSelected(found.cell);
  }
  function pencilAll() {
    if (!live) return;
    setHelp(null);
    setTable((t) => ({ ...step(t, { entries: t.entries, notes: candidates(t.entries) }), notesUsed: true }));
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key.toLowerCase() === "z" && (e.metaKey || e.ctrlKey) && live) {
        e.preventDefault();
        setHelp(null);
        setTable(e.shiftKey ? redo : undo);
        return;
      }
      if (forThePage(e) || !live) return;
      const digit = /^(?:Digit|Numpad)([1-9])$/.exec(e.code)?.[1];
      if (digit) { e.preventDefault(); press(Number(digit), pencil !== e.shiftKey); }
      else if (["Backspace", "Delete", "0"].includes(e.key)) { e.preventDefault(); if (selected !== null) enter(selected, 0); }
      else if (e.key.toLowerCase() === "n") setPencil((p) => !p);
      else if (e.key.toLowerCase() === "u") { setHelp(null); setTable(undo); }
      else if (e.key.toLowerCase() === "h") ask();
      else if (e.key === "Escape") { setSelected(null); setHeld(0); }
      else if (e.key.startsWith("Arrow")) {
        e.preventDefault();
        const s = selected ?? 40;
        const [row, col] = [Math.floor(s / 9), s % 9];
        const next = selected === null ? 40
          : e.key === "ArrowUp" ? ((row + 8) % 9) * 9 + col
          : e.key === "ArrowDown" ? ((row + 1) % 9) * 9 + col
          : e.key === "ArrowLeft" ? row * 9 + ((col + 8) % 9)
          : row * 9 + ((col + 1) % 9);
        setHeld(0);
        setSelected(next);
        boardRef.current?.querySelectorAll<HTMLElement>("button")[next]?.focus({ preventScroll: true });
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // Once per puzzle.
  useEffect(() => {
    if (!solved || solvedGame.current === game) return;
    solvedGame.current = game;
    const timeMs = Math.round(watch.read());
    setSelected(null);
    setHeld(0);
    setHelp(null);
    // Today's counts the first time. After that you know where they all go.
    const counts = !game.daily || firstTime("bl:sudoku-daily", game.daily);
    postResult({ game: "sudoku", mode, event: "win", timeMs: counts ? timeMs : undefined, meta: { mistakes, hints, notesUsed, date: game.daily ?? undefined } });
    if (counts) recordWin("sudoku", mode);
    setBeaten(false);
    if (hints === 0 && counts) setBeaten(best.offer(timeMs));

    if (!notesUsed) unlock("sud-no-notes");
    if (mistakes === 0) unlock("sud-flawless");
    if (game.difficulty === "easy" && !game.daily && timeMs < 3 * 60_000) unlock("sud-under-pressure");
    if (game.difficulty === "expert" && hints === 0) unlock("sud-long-game");
    if (game.daily) {
      if (streakEndingToday(days("bl:sudoku-daily", game.daily), game.daily) >= 7) unlock("sud-daily-habit");
    } else {
      const done = days("bl:sudoku-diffs", game.difficulty);
      if (DIFFICULTIES.every((d) => done.has(d))) unlock("sud-ascension");
    }
  }, [solved, game, mode, mistakes, hints, notesUsed, best, watch]);

  const lit = held || (selected !== null ? entries[selected] : 0);
  const near = useMemo(() => new Set(selected === null ? [] : peers(selected)), [selected]);
  const placed = DIGITS.map((d) => entries.filter((v) => v === d).length);
  const left = entries.filter((v) => v === 0).length;

  return (
    <Play>
      <Bar>
        <Choice label="Puzzle" options={CHOICES} value={mode} onChange={begin} disabled={!ready} />
        <label className={styles.check}>
          <input type="checkbox" checked={marking} onChange={(e) => {
            setMarking(e.target.checked);
            try { localStorage.setItem("bl:sudoku-marks", e.target.checked ? "on" : "off"); } catch { /* storage blocked */ }
          }} />
          Mark mistakes
        </label>
        <Button icon={paused ? "play" : "pause"} onClick={() => setPaused((p) => !p)} disabled={!ready || solved}>{paused ? "Go on" : "Pause"}</Button>
      </Bar>

      <Mat wide>
        <div className={styles.table}>
          <div ref={boardRef} className={styles.board} role="group" aria-label="Sudoku" aria-busy={!ready} data-covered={!ready || paused || undefined} data-solved={solved || undefined}>
            {entries.map((v, i) => {
              const wrong = marking && v !== 0 && v !== game.solution[i];
              const marks = DIGITS.filter((d) => notes[i] & (1 << (d - 1)));
              return (
                <button
                  key={i}
                  type="button"
                  className={styles.cell}
                  tabIndex={i === (selected ?? 0) ? 0 : -1}
                  onClick={() => touch(i)}
                  disabled={!ready || paused}
                  aria-pressed={selected === i}
                  data-given={fixed(i) || undefined}
                  data-near={near.has(i) || undefined}
                  data-same={(lit !== 0 && v === lit) || undefined}
                  data-wrong={wrong || undefined}
                  data-help={help?.cell === i || undefined}
                  aria-label={`Row ${Math.floor(i / 9) + 1}, column ${(i % 9) + 1}: ${
                    v !== 0 ? `${v}${fixed(i) ? ", printed" : wrong ? ", wrong" : ""}` : marks.length > 0 ? `pencil ${marks.join(", ")}` : "empty"
                  }`}
                >
                  {v !== 0 ? v : marks.length > 0 && (
                    <span className={styles.notes} aria-hidden>
                      {DIGITS.map((d) => <span key={d} data-lit={d === lit || undefined}>{marks.includes(d) ? d : ""}</span>)}
                    </span>
                  )}
                </button>
              );
            })}
            {(!ready || paused) && (
              <div className={styles.cover} role="status">
                <p>{ready ? "Paused" : "Setting a puzzle"}</p>
                {ready && <Button kind="primary" onClick={() => setPaused(false)}>Go on</Button>}
              </div>
            )}
          </div>

          <div className={styles.pad}>
            <div className={styles.digits} role="group" aria-label={pencil ? "Pencil in" : "Write"} data-pencil={pencil || undefined}>
              {DIGITS.map((d) => (
                <button key={d} type="button" onClick={() => press(d)} disabled={!live} aria-pressed={held === d} data-spent={placed[d - 1] >= 9 || undefined}
                  aria-label={`${d}, ${placed[d - 1] >= 9 ? "all placed" : `${9 - placed[d - 1]} to go`}`}>
                  {d}<small aria-hidden>{9 - placed[d - 1] > 0 ? 9 - placed[d - 1] : ""}</small>
                </button>
              ))}
            </div>
            <div className={styles.tools}>
              <Button icon="pencil" aria-pressed={pencil} kind={pencil ? "primary" : "plain"} onClick={() => setPencil((p) => !p)} disabled={!live}>Pencil</Button>
              <Button icon="undo" onClick={() => { setHelp(null); setTable(undo); }} disabled={!live || table.past.length === 0}>Undo</Button>
              <Button icon="broom" onClick={() => selected !== null && enter(selected, 0)} disabled={!live || selected === null || fixed(selected) || (entries[selected] === 0 && notes[selected] === 0)}>Erase</Button>
              <Button icon="bulb" onClick={ask} disabled={!live}>Hint</Button>
            </div>
          </div>
        </div>
      </Mat>

      <Side>
        {help && (
          <Panel title="Hint">
            <p className={styles.says} role="status">{help.says}</p>
            {help.value !== null && <Button kind="primary" onClick={() => { const { cell, value } = help; enter(cell, value!, false); }}>Write the {help.value}</Button>}
          </Panel>
        )}
        {solved && ready && (
          <Panel title="Solved">
            <p className={styles.says} role="status">
              {game.daily ? "Today's puzzle" : NAMES[game.difficulty]} in {clock(watch.ms)}, with {some(mistakes, "mistake")} and {some(hints, "hint")}. {beaten ? "Your fastest yet." : ""}
            </p>
            {game.daily && <CopyLine line={`Sudoku, ${prettyDay(game.daily)}: ${clock(watch.ms)}, ${some(mistakes, "mistake")}, ${some(hints, "hint")}.`} />}
            <Button kind="primary" onClick={() => begin(game.daily ? "medium" : game.difficulty)}>Another</Button>
          </Panel>
        )}
        <Panel>
          <Ledger rows={[
            ["Time", clock(watch.ms)],
            ["Squares left", left],
            marking && ["Mistakes", mistakes],
            ["Hints", hints],
            ["Best", best.best === null ? "–" : clock(best.best)],
            ["Hardest step", NEEDS[asks]],
            streak > 0 && ["Days in a row", streak],
          ]} />
          {live && <Button kind="quiet" onClick={pencilAll}>Pencil in everything</Button>}
        </Panel>
        <Panel>
          <SaveSlot<SavePayload> game="sudoku" getState={save} onLoad={(p) => put({ ...p, past: [], future: [] }, p.elapsed)} validate={isSave} />
        </Panel>
      </Side>
    </Play>
  );
}
