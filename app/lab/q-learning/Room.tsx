"use client";

import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { SERIES } from "../_components/plot";
import { COLS, ROWS, best, over, type Cell, type Robot, type Room as Layout } from "./engine";
import styles from "./q-learning.module.css";

// The room from above, with what the robot thinks written on the floor.

const U = 60;
const at = (s: number) => [(s % COLS) * U + U / 2, Math.floor(s / COLS) * U + U / 2] as const;
const route = (path: readonly number[], shift = 0) => path.map((s) => at(s).map((v) => v + shift).join(",")).join(" ");
/** One wedge of a square for each move, starting from the top. */
const WEDGES = ["0,0 60,0 30,30", "60,0 60,60 30,30", "60,60 0,60 30,30", "0,60 0,0 30,30"];

export default function Room({ room, robot, plan, rival, every, walking, onPaint }: {
  room: Layout; robot: Robot; plan: readonly number[] | null;
  /** The path the other method settled on, for comparison. */
  rival: readonly number[] | null;
  /** Show all four numbers in a square and not only the best. */
  every: boolean;
  walking: boolean;
  onPaint: (square: number) => void;
}) {
  const [cursor, setCursor] = useState<number | null>(null);
  const last = useRef<number | null>(null);
  /** Where a finger came down. It might only be scrolling past. */
  const tap = useRef<number | null>(null);
  const most = Math.max(0.05, ...robot.q.flat().map(Math.abs));
  const tint = (v: number) => ({ fill: v >= 0 ? SERIES.green : SERIES.rust, fillOpacity: Number((0.62 * Math.sqrt(Math.min(1, Math.abs(v) / most))).toFixed(3)) });

  const square = (e: PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const [x, y] = [Math.floor(((e.clientX - r.left) / r.width) * COLS), Math.floor(((e.clientY - r.top) / r.height) * ROWS)];
    return x < 0 || y < 0 || x >= COLS || y >= ROWS ? null : y * COLS + x;
  };
  const paint = (s: number | null) => { if (s !== null && s !== last.current) { last.current = s; onPaint(s); } };

  const [rx, ry] = at(robot.at);
  return (
    <svg className={styles.room} viewBox={`0 0 ${COLS * U} ${ROWS * U}`} role="application" tabIndex={0}
      aria-label="The room from above. Arrow keys move a frame, and Enter puts down what you've picked."
      onPointerDown={(e) => { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); last.current = null; if (e.pointerType === "touch") tap.current = square(e); else paint(square(e)); }}
      onPointerMove={(e) => {
        // Off sideways into the next square: it's painting, not scrolling.
        if (tap.current !== null && square(e) !== tap.current) { paint(tap.current); tap.current = null; }
        if (e.buttons === 1 && last.current !== null) paint(square(e));
      }}
      onPointerUp={() => { paint(tap.current); tap.current = last.current = null; }}
      onPointerCancel={() => { tap.current = last.current = null; }}
      onBlur={() => setCursor(null)}
      onKeyDown={(e: KeyboardEvent) => {
        const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
        const from = cursor ?? room.start;
        if (way) {
          const x = Math.max(0, Math.min(COLS - 1, (from % COLS) + way[0]));
          const y = Math.max(0, Math.min(ROWS - 1, Math.floor(from / COLS) + way[1]));
          setCursor(y * COLS + x);
        } else if (e.key === "Enter" && cursor !== null) onPaint(cursor);
        else return;
        e.preventDefault();
        e.stopPropagation();
      }}>
      {room.cells.map((c, s) => (
        <g key={s} transform={`translate(${(s % COLS) * U} ${Math.floor(s / COLS) * U})`}>
          {c === "." && (every ? robot.q[s].map((v, a) => v !== 0 && <polygon key={a} points={WEDGES[a]} {...tint(v)} />) : robot.q[s].some(Boolean) && <rect width={U} height={U} {...tint(Math.max(...robot.q[s]))} />)}
          <rect width={U} height={U} className={styles.tile} />
          {c === "." && !every && robot.q[s].some(Boolean) && <path d="M0 -13L8 4H2.6V13H-2.6V4H-8Z" className={styles.arrow} transform={`translate(30 30) rotate(${best(robot.q[s]) * 90})`} />}
          {every && c === "." && robot.q[s].some(Boolean) && <path d="M0 0L60 60M60 0L0 60" className={styles.tile} />}
          <Thing cell={c} />
        </g>
      ))}
      <circle cx={at(room.start)[0]} cy={at(room.start)[1]} r={23} className={styles.start} />
      {rival && <polyline points={route(rival, 5)} className={styles.route} style={{ stroke: SERIES.violet }} strokeDasharray="2 9" />}
      {plan && <polyline points={route(plan)} className={styles.route} style={{ stroke: SERIES.blue }} />}
      {walking && robot.trail.length > 1 && <polyline points={route(robot.trail.slice(-14))} className={styles.trail} />}
      <g className={styles.robot} data-walking={(walking && robot.trail.length > 1) || undefined} style={{ transform: `translate(${rx}px, ${ry}px)` }}>
        <path d="M0 -17V-24" /><circle cy={-25} r={2.6} />
        <rect x={-15} y={-17} width={30} height={24} rx={5} />
        <circle cx={-6} cy={-6} r={3} className={styles.eye} /><circle cx={6} cy={-6} r={3} className={styles.eye} />
        <rect x={-16} y={9} width={32} height={8} rx={4} />
      </g>
      {cursor !== null && <rect className={styles.cursor} x={(cursor % COLS) * U + 2} y={Math.floor(cursor / COLS) * U + 2} width={U - 4} height={U - 4} />}
    </svg>
  );
}

function Thing({ cell }: { cell: Cell }) {
  if (cell === "#") return <><rect width={U} height={U} className={styles.wall} /><path d="M0 20H60M0 40H60M20 0V20M46 20V40M14 40V60M40 40V60" className={styles.mortar} /></>;
  if (cell === "X") return <><ellipse cx={30} cy={31} rx={23} ry={20} className={styles.pit} /><path d="M12 25C20 12 42 12 49 26" className={styles.lip} /></>;
  if (cell === "G") return <><path d="M20 51V9" className={styles.pole} /><path d="M21 10L47 19L21 28Z" style={{ fill: SERIES.green }} /></>;
  if (cell === "g") return <><path d="M25 45V21" className={styles.pole} /><path d="M26 22L41 27L26 32Z" style={{ fill: SERIES.gold }} /></>;
  return null;
}

/** Whether a robot could stand here. */
export const standable = (r: Layout, s: number) => r.cells[s] !== "#" && !over(r, s);
