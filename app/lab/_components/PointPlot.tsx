"use client";

import { useId, useRef, useState, type ComponentProps, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import Plot from "./Plot";
import { onPaper, pointerToData, type Scale } from "./plot";
import styles from "./plot.module.css";

// Graph paper you can put points on. Click to add one, drag to move it, drag it
// off the paper to be rid of it. With the keyboard: arrows move a crosshair,
// Enter adds or picks up, Delete removes. The page keeps the points.
//
// A thumb has two jobs here. On a point it drags; on bare paper it might only be
// scrolling past, so nothing is put down until it lifts without having moved on.

export interface PlotPoint {
  x: number; y: number; color: string;
  ring?: boolean; faint?: boolean; hollow?: boolean;
  /** Something the algorithm put there and not a piece of data. It glides. */
  center?: boolean;
}
type XY = { x: number; y: number };

/** How far past the edge, in pixels, counts as thrown away. */
const OFF = 16;
/** How near a fingertip has to be to have meant a point. */
const FINGER = 22;

export default function PointPlot({ points, onAdd, onMove, onRemove, radius = 6, over, ...plot }: Omit<ComponentProps<typeof Plot>, "svg"> & {
  points: readonly PlotPoint[];
  /** Say where the new one went if it isn't the last in the list. */
  onAdd?: (p: XY) => number | void;
  onMove?: (index: number, p: XY) => void;
  onRemove?: (index: number) => void;
  radius?: number;
}) {
  const [held, setHeld] = useState<number | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [cursor, setCursor] = useState<XY | null>(null);
  /** Picked up with the keyboard. */
  const [picked, setPicked] = useState<number | null>(null);
  const moved = useRef(false);
  /** Where a finger came down on bare paper. */
  const tap = useRef<XY | null>(null);
  const help = useId();

  const nearest = (p: XY, s: Scale, reach: number) => {
    let best = -1;
    let closest = reach;
    points.forEach((q, i) => {
      const d = Math.hypot(s.x(q.x) - s.x(p.x), s.y(q.y) - s.y(p.y));
      if (d <= closest) { closest = d; best = i; }
    });
    return best;
  };

  const outside = (e: PointerEvent<SVGSVGElement>, s: Scale) => {
    const r = e.currentTarget.getBoundingClientRect();
    const k = r.width / s.width;
    const [x, y] = [(e.clientX - r.left) / k, (e.clientY - r.top) / k];
    return x < s.box.x - OFF || y < s.box.y - OFF || x > s.box.x + s.box.w + OFF || y > s.box.y + s.box.h + OFF;
  };

  const svg = (s: Scale) => ({
    role: "application",
    tabIndex: 0,
    "aria-describedby": help,
    className: `${styles.svg} ${styles.workable} ${styles.passable} ${onMove ? styles.canGrab : ""}`,
    onPointerDown(e: PointerEvent<SVGSVGElement>) {
      if (e.button !== 0 && e.button !== 2) return;
      const p = pointerToData(e, e.currentTarget, s);
      const hit = nearest(p, s, e.pointerType === "touch" ? FINGER : radius + 5);
      if (hit >= 0 && (e.altKey || e.button === 2)) { onRemove?.(hit); return; }
      if (e.button !== 0) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      moved.current = false;
      if (hit >= 0) { if (onMove) setHeld(hit); return; }
      if (!onAdd || outside(e, s)) return;
      if (e.pointerType === "touch") { tap.current = onPaper(p, s); return; }
      // The new one is already in your hand.
      const added = onAdd(onPaper(p, s)) ?? points.length;
      if (onMove) setHeld(added);
    },
    onPointerMove(e: PointerEvent<SVGSVGElement>) {
      if (tap.current) {
        const p = pointerToData(e, e.currentTarget, s);
        if (Math.hypot(s.x(p.x) - s.x(tap.current.x), s.y(p.y) - s.y(tap.current.y)) > OFF) tap.current = null;
        return;
      }
      if (held === null || !onMove) return;
      moved.current = true;
      setLeaving(Boolean(onRemove) && outside(e, s));
      onMove(held, onPaper(pointerToData(e, e.currentTarget, s), s));
    },
    onPointerUp(e: PointerEvent<SVGSVGElement>) {
      if (tap.current) onAdd?.(tap.current);
      tap.current = null;
      if (held !== null && moved.current && onRemove && outside(e, s)) onRemove(held);
      setHeld(null);
      setLeaving(false);
    },
    onPointerCancel() { tap.current = null; setHeld(null); setLeaving(false); },
    onContextMenu(e: { preventDefault: () => void }) { e.preventDefault(); },
    onBlur() { setCursor(null); setPicked(null); },
    onKeyDown(e: KeyboardEvent<SVGSVGElement>) {
      const part = e.shiftKey ? 10 : 40;
      const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowDown: [0, -1], ArrowUp: [0, 1] }[e.key];
      const at = cursor ?? { x: (s.domain[0] + s.domain[1]) / 2, y: (s.range[0] + s.range[1]) / 2 };
      const under = picked ?? nearest(at, s, 14);
      if (way) {
        const next = onPaper({ x: at.x + (way[0] * (s.domain[1] - s.domain[0])) / part, y: at.y + (way[1] * (s.range[1] - s.range[0])) / part }, s);
        setCursor(next);
        if (picked !== null) onMove?.(picked, next);
      } else if (e.key === "Enter" || e.key === " ") {
        if (picked !== null) setPicked(null);
        else if (under >= 0 && onMove) { setPicked(under); setCursor({ x: points[under].x, y: points[under].y }); }
        else onAdd?.(at);
      } else if ((e.key === "Delete" || e.key === "Backspace") && under >= 0) {
        onRemove?.(under);
        setPicked(null);
      } else if (e.key === "Escape" && picked !== null) setPicked(null);
      else return;
      e.preventDefault();
      e.stopPropagation();
    },
  });

  return (
    <>
      <Plot {...plot} svg={svg} holds={onMove && ((p, s) => nearest(p, s, FINGER) >= 0)} over={(s): ReactNode => (
        <>
          {points.map((p, i) => (
            <g key={i} opacity={leaving && held === i ? 0.3 : p.faint ? 0.4 : 1}>
              {p.center && (
                <rect className={styles.center} data-held={held === i || undefined} x={-9} y={-9} width={18} height={18}
                  style={{ fill: p.color, transform: `translate(${s.x(p.x).toFixed(1)}px, ${s.y(p.y).toFixed(1)}px) rotate(45deg)` }} />
              )}
              {p.ring && <circle cx={s.x(p.x)} cy={s.y(p.y)} r={radius + 5} className={styles.cursor} />}
              {!p.center && <circle className={styles.dot} data-held={held === i || undefined} cx={s.x(p.x)} cy={s.y(p.y)} r={held === i ? radius + 2 : radius}
                style={p.hollow ? { fill: "var(--paper)", stroke: p.color, strokeWidth: 2.2 } : { fill: p.color }} />}
            </g>
          ))}
          {over?.(s)}
          {cursor && (
            <g className={styles.cursor} pointerEvents="none">
              <circle cx={s.x(cursor.x)} cy={s.y(cursor.y)} r={picked !== null ? 13 : 8} />
              <path d={`M${s.x(cursor.x) - 12} ${s.y(cursor.y)}h24M${s.x(cursor.x)} ${s.y(cursor.y) - 12}v24`} />
            </g>
          )}
        </>
      )} />
      <span id={help} className="sr-only">
        Arrow keys move a crosshair, further with Shift. Enter adds a point, or picks up the one under it so the arrows move that. Delete removes it. Escape lets go.
      </span>
    </>
  );
}
