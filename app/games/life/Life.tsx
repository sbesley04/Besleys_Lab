"use client";

import { useEffect, useReducer, useRef, useState } from "react";
import { recordPlayed, recordWin, unlock } from "@/lib/arcade";
import { forThePage } from "@/lib/useHeldKeys";
import { readKept, useKeep } from "@/lib/useKept";
import { useRecord } from "@/lib/useRecord";
import { useSheet, type Inks } from "@/lib/useSheet";
import { Bar, Button, Choice, Ledger, Mat, Panel, Play, Side } from "../_components/Play";
import SaveSlot from "../_components/SaveSlot";
import { GLIDER, PATTERNS, SIZES, containsGlider, createWorld, footprint, pack, population, reducer, turned, unpack, withPattern, type GameState, type Kept, type Pattern } from "./engine";
import styles from "./life.module.css";

// Conway's Game of Life on graph paper. Draw, or press a pattern onto the page,
// and set it going. The rules are in engine.ts.

const CELL = 10;
const GLIDER_KEY = "bl:glider";
type Size = keyof typeof SIZES;
const PAPERS = [{ value: "small" as Size, label: "Small", title: "32 by 24" }, { value: "large" as Size, label: "Large", title: "80 by 54" }];
const EDGES = [{ value: "wall", label: "Walls", title: "Nothing lives past the edge" }, { value: "wrap", label: "Wrap around", title: "Off one side and back on at the other" }];
// Milliseconds between frames, and generations in each.
const SPEEDS = [{ value: 0, label: "Slow", every: 260, by: 1 }, { value: 1, label: "Steady", every: 80, by: 1 }, { value: 2, label: "Fast", every: 33, by: 1 }, { value: 3, label: "Flat out", every: 33, by: 4 }];

const isKept = (v: unknown): v is Kept => unpack(v) !== null;

export default function Life() {
  const [state, dispatch] = useReducer(reducer, undefined, () => withPattern(PATTERNS[0], ...SIZES.large));
  const [ready, setReady] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [stamp, setStamp] = useState<Pattern | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const [cursor, setCursor] = useState<number | null>(null);
  const [foundGlider, setFoundGlider] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawing = useRef<{ alive: boolean; at: number } | null>(null);
  const longest = useRecord("life", "ten-cells", "high");
  const { cols, rows, grid, generation, running, settled } = state;
  const alive = population(grid);
  const size: Size = cols === SIZES.small[0] ? "small" : "large";
  const began = state.start ? population(state.start) : alive;
  const counting = state.untouched && began > 0 && began <= 10;

  useEffect(() => {
    recordPlayed("life");
    try { setFoundGlider(localStorage.getItem(GLIDER_KEY) === "1"); } catch { /* it stays hidden */ }
    const kept = unpack(readKept("life", isKept));
    if (kept) dispatch({ type: "LOAD", state: kept });
    else if (innerWidth < 700) dispatch({ type: "LOAD", state: withPattern(PATTERNS[0], ...SIZES.small) });
    setReady(true);
  }, []);
  useKeep("life", () => (!ready ? undefined : pack(state)));

  useEffect(() => {
    if (!running) return;
    const { every, by } = SPEEDS[speed];
    const id = setInterval(() => { if (!document.hidden) dispatch({ type: "STEP", times: by }); }, every);
    return () => clearInterval(id);
  }, [running, speed]);

  // A thousand generations wins it. A glider moves in on the arcade page.
  const last = useRef(generation);
  useEffect(() => {
    if (last.current < 1000 && generation >= 1000 && generation - last.current < 10 && alive > 0) {
      unlock("life-immortalist");
      // Once per run: on the step over the line, not on a loaded save.
      recordWin("life");
    }
    last.current = generation;
    if (alive >= 5 && alive <= 24 && containsGlider(grid, cols, rows)) {
      unlock("life-gliderwright");
      setFoundGlider(true);
      try { localStorage.setItem(GLIDER_KEY, "1"); } catch { /* cosmetic */ }
    }
  }, [grid, generation, alive, cols, rows]);

  // How long ten cells or fewer lasted before they started repeating.
  const told = useRef<number | null>(null);
  useEffect(() => {
    if (!settled) { told.current = null; return; }
    if (told.current === settled.at || !counting || settled.at === 0) return;
    told.current = settled.at;
    longest.offer(settled.at);
  }, [settled, counting, longest]);

  // Colors: new cells bright, old ones settling into ink, and a stain where one was.
  useSheet(canvas, cols * CELL, rows * CELL, (ctx: CanvasRenderingContext2D, inks: Inks) => {
    ctx.fillStyle = inks.paper;
    ctx.fillRect(0, 0, cols * CELL, rows * CELL);
    ctx.strokeStyle = inks.ink;
    for (const [every, faint] of [[1, 0.07], [5, 0.1]]) {
      ctx.globalAlpha = faint;
      ctx.beginPath();
      for (let x = every; x < cols; x += every) { ctx.moveTo(x * CELL, 0); ctx.lineTo(x * CELL, rows * CELL); }
      for (let y = every; y < rows; y += every) { ctx.moveTo(0, y * CELL); ctx.lineTo(cols * CELL, y * CELL); }
      ctx.stroke();
    }
    const square = (i: number, inset: number) => ctx.fillRect((i % cols) * CELL + inset, Math.floor(i / cols) * CELL + inset, CELL - inset * 2, CELL - inset * 2);
    ctx.fillStyle = inks.warm;
    state.ages.forEach((age, i) => { if (age < 0 && age > -8) { ctx.globalAlpha = 0.035 * (8 + age); square(i, 0.5); } });
    state.ages.forEach((age, i) => {
      if (age <= 0) return;
      ctx.globalAlpha = 1;
      ctx.fillStyle = inks.ink;
      square(i, 0.8);
      if (age < 7) { ctx.globalAlpha = 1 - age / 8; ctx.fillStyle = inks.warm; square(i, 0.8); }
    });
    const spot = over ?? cursor;
    if (spot !== null) {
      ctx.globalAlpha = 0.45;
      ctx.fillStyle = inks.accent;
      if (stamp) for (const i of footprint(stamp, spot % cols, Math.floor(spot / cols), cols, rows)) square(i, 0.8);
      ctx.globalAlpha = 1;
      ctx.strokeStyle = inks.accent;
      ctx.lineWidth = 1.5;
      if (!stamp) ctx.strokeRect((spot % cols) * CELL + 0.75, Math.floor(spot / cols) * CELL + 0.75, CELL - 1.5, CELL - 1.5);
      ctx.lineWidth = 1;
    }
    ctx.globalAlpha = 1;
  });

  function indexAt(e: React.PointerEvent<HTMLCanvasElement>): number | null {
    const box = e.currentTarget.getBoundingClientRect();
    const x = Math.floor(((e.clientX - box.left) / box.width) * cols);
    const y = Math.floor(((e.clientY - box.top) / box.height) * rows);
    return x >= 0 && x < cols && y >= 0 && y < rows ? y * cols + x : null;
  }
  const press = (i: number) => { if (stamp) dispatch({ type: "STAMP", pattern: stamp, col: i % cols, row: Math.floor(i / cols) }); };

  function down(e: React.PointerEvent<HTMLCanvasElement>) {
    const i = indexAt(e);
    if (e.button !== 0 || i === null) return;
    setCursor(null);
    if (stamp) { press(i); return; }
    e.currentTarget.setPointerCapture(e.pointerId);
    drawing.current = { alive: !grid[i], at: i };
    dispatch({ type: "PAINT", index: i, alive: !grid[i] });
  }
  function move(e: React.PointerEvent<HTMLCanvasElement>) {
    const i = indexAt(e);
    if (e.pointerType === "mouse") setOver(i);
    const line = drawing.current;
    if (!line || i === null || i === line.at) return;
    // Join the dots: a quick stroke skips squares.
    const [x0, y0, x1, y1] = [line.at % cols, Math.floor(line.at / cols), i % cols, Math.floor(i / cols)];
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let k = 1; k <= n; k++) dispatch({ type: "PAINT", index: Math.round(y0 + ((y1 - y0) * k) / n) * cols + Math.round(x0 + ((x1 - x0) * k) / n), alive: line.alive });
    line.at = i;
  }

  function onKey(e: React.KeyboardEvent) {
    const by = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
    const at = cursor ?? Math.floor(rows / 2) * cols + Math.floor(cols / 2);
    if (by) {
      const [x, y] = [Math.min(cols - 1, Math.max(0, (at % cols) + by[0])), Math.min(rows - 1, Math.max(0, Math.floor(at / cols) + by[1]))];
      setOver(null);
      setCursor(y * cols + x);
    } else if (e.key === "Enter" || e.key === " ") {
      setCursor(at);
      if (stamp) press(at); else dispatch({ type: "PAINT", index: at, alive: !grid[at] });
    } else return;
    e.preventDefault();
  }

  const keys = useRef<(e: KeyboardEvent) => void>(() => {});
  useEffect(() => {
    keys.current = (e) => {
      if (forThePage(e) || e.target === canvas.current && (e.key === " " || e.key === "Enter")) return;
      const key = e.key.toLowerCase();
      if (key === "p") dispatch({ type: running ? "PAUSE" : "PLAY" });
      else if (key === "n") dispatch({ type: "STEP" });
      else if (key === "r" && stamp) setStamp(turned(stamp));
      else if (key === "escape") setStamp(null);
      else return;
      e.preventDefault();
    };
  });
  useEffect(() => {
    const on = (e: KeyboardEvent) => keys.current(e);
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, []);

  const says = alive === 0 ? (generation > 0 ? `Everything had died by generation ${generation.toLocaleString("en-US")}.` : "Blank paper. Draw something.")
    : settled ? (settled.period === 1 ? `Nothing has changed since generation ${settled.at.toLocaleString("en-US")}.` : `Since generation ${settled.at.toLocaleString("en-US")} it has repeated every ${settled.period}.`)
    : stamp ? `Press the ${stamp.name.toLowerCase()} anywhere on the paper.`
    : running ? "Still changing." : generation === 0 ? (alive === 5 ? "Five cells. Press Play." : "Ready when you are.") : "Paused. You can draw on it.";

  return (
    <Play>
      <Bar>
        <Choice label="Paper" show options={PAPERS} value={size} onChange={(v) => dispatch({ type: "LOAD", state: createWorld(SIZES[v][0], SIZES[v][1], state.wrap) })} />
        <Choice label="Edges" options={EDGES} value={state.wrap ? "wrap" : "wall"} onChange={(v) => dispatch({ type: "WRAP", wrap: v === "wrap" })} />
        <Button icon="again" onClick={() => dispatch({ type: "CLEAR" })} disabled={alive === 0 && generation === 0}>Clear the page</Button>
      </Bar>

      <Mat wide caption={says}>
        <canvas ref={canvas} className={styles.paper} style={{ aspectRatio: `${cols} / ${rows}` }} tabIndex={0} role="application"
          aria-label={`Game of Life, ${cols} by ${rows}. Arrow keys move, Space ${stamp ? "presses the pattern" : "draws or erases"}.`}
          onPointerDown={down} onPointerMove={move} onPointerUp={() => { drawing.current = null; }} onPointerCancel={() => { drawing.current = null; }}
          onPointerLeave={() => setOver(null)} onKeyDown={onKey} onBlur={() => setCursor(null)} />
        <p className="sr-only" role="status">{cursor === null ? says : `Row ${Math.floor(cursor / cols) + 1}, column ${(cursor % cols) + 1}, ${grid[cursor] ? "alive" : "empty"}`}</p>
        <div className={styles.transport}>
          <Button kind="primary" icon={running ? "pause" : "play"} disabled={alive === 0} onClick={() => dispatch({ type: running ? "PAUSE" : "PLAY" })}>{running ? "Pause" : "Play"}</Button>
          <Button icon="step" disabled={running || alive === 0} onClick={() => dispatch({ type: "STEP" })}>One step</Button>
          <Button icon="undo" disabled={!state.start || generation === 0} onClick={() => dispatch({ type: "REWIND" })}>Back to the start</Button>
          <Choice label="Speed" options={SPEEDS} value={speed} onChange={setSpeed} />
        </div>
      </Mat>

      <Side>
        <Panel>
          <Ledger rows={[["Generation", generation.toLocaleString("en-US")], ["Alive", alive.toLocaleString("en-US")]]} />
          <Counts counts={state.counts} />
        </Panel>
        <Panel title="Patterns">
          <div className={styles.patterns}>
            {[...PATTERNS, ...(foundGlider ? [GLIDER] : [])].map((p) => (
              <button key={p.id} type="button" aria-pressed={stamp?.id === p.id} title={p.does} onClick={() => setStamp(stamp?.id === p.id ? null : p)}>
                <Picture pattern={stamp?.id === p.id ? stamp : p} /><span>{p.name}</span>
              </button>
            ))}
          </div>
          <p className={styles.says}>{stamp ? `${stamp.does}.` : foundGlider ? "Pick one, then press it onto the page." : "One is missing. It joins them if you draw it yourself."}</p>
          {stamp ? <Button icon="again" onClick={() => setStamp(turned(stamp))}>Turn it</Button>
            : <Button icon="die" onClick={() => dispatch({ type: "SCATTER" })}>Scatter some</Button>}
        </Panel>
        <Panel title="Ten cells">
          <p className={styles.says}>Draw ten or fewer and see how long they go before they start repeating.</p>
          <Ledger rows={[counting && generation > 0 && ["This one", settled ? settled.at.toLocaleString("en-US") : `${generation.toLocaleString("en-US")}…`], ["Longest", longest.best?.toLocaleString("en-US") ?? "–"]]} />
        </Panel>
        <Panel>
          <SaveSlot<Kept> game="life" getState={() => pack(state)} validate={isKept} onLoad={(kept) => { const s = unpack(kept); if (s) dispatch({ type: "LOAD", state: s }); }} />
        </Panel>
      </Side>
    </Play>
  );
}

function Picture({ pattern }: { pattern: Pattern }) {
  const [w, h] = [pattern.cells[0].length, pattern.cells.length];
  return (
    <svg viewBox={`0 0 ${w} ${h}`} aria-hidden style={{ width: Math.min(74, w * 6) }}>
      {pattern.cells.flatMap((line, y) => [...line].map((c, x) => c === "O" && <rect key={`${x} ${y}`} x={x + 0.06} y={y + 0.06} width="0.88" height="0.88" />))}
    </svg>
  );
}

/** How many were alive, over the last few hundred generations. */
function Counts({ counts }: { counts: number[] }) {
  if (counts.length < 3) return null;
  const most = Math.max(...counts, 1);
  const at = (n: number, i: number) => `${((i / (counts.length - 1)) * 240).toFixed(1)} ${(58 - (n / most) * 52).toFixed(1)}`;
  return (
    <svg viewBox="0 0 240 60" className={styles.counts} role="img" aria-label={`Population, most ${most}`}>
      <path className={styles.under} d={`M0 60L${counts.map(at).join("L")}L240 60Z`} />
      <path d={`M${counts.map(at).join("L")}`} />
    </svg>
  );
}
