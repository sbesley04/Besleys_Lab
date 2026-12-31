"use client";

import { useEffect, useId, useMemo, useRef, useState, type ReactNode, type SVGProps } from "react";
import { makeScale, pointerToData, ticks, type Scale } from "./plot";
import styles from "./plot.module.css";

// A sheet of graph paper with axes. It measures the space it's given and draws
// at that size, so a label is as readable on a phone as on a desk. Everything
// passed to it is a function of the scale:
//
//   <Plot domain={[0, 10]} range={[0, 1]} label="Loss by step">
//     {(s) => <Line scale={s} points={…} color={SERIES.blue} />}
//   </Plot>
//
// `children` are clipped to the box; `over` isn't, for labels that may run past
// it; `back` goes under everything (a canvas: see Field.tsx and Terrain.tsx).

const FIRST = 744;

export default function Plot({
  domain, range, ratio = 0.62, equal = false, leave, label, xLabel, yLabel, xTicks = 6, yTicks = 5,
  xFormat = plain, yFormat = plain, grid = true, bare = false, gutter = 0, back, children, over, svg, holds,
}: {
  domain: readonly [number, number];
  range: readonly [number, number];
  /** Height as a share of the width. */
  ratio?: number;
  /** One unit across is one unit up. The ratio then comes from the data. */
  equal?: boolean;
  /** Keep the plot this many pixels shorter than the window. */
  leave?: number;
  label: string;
  xLabel?: string;
  yLabel?: string;
  xTicks?: number;
  yTicks?: number;
  xFormat?: (v: number) => string;
  yFormat?: (v: number) => string;
  grid?: boolean;
  /** No axes at all, only the box. */
  bare?: boolean;
  /** Room on the right for <EndLabels>. A phone has none to spare. */
  gutter?: number;
  back?: (scale: Scale) => ReactNode;
  children?: (scale: Scale) => ReactNode;
  over?: (scale: Scale) => ReactNode;
  /** Handlers and roles for the drawing, if it can be worked. */
  svg?: (scale: Scale) => SVGProps<SVGSVGElement>;
  /** Whether a finger that lands here has hold of something, so that the page
   *  mustn't scroll under it. */
  holds?: (at: { x: number; y: number }, scale: Scale) => boolean;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const drawing = useRef<SVGSVGElement>(null);
  const clip = `plot-${useId()}`;
  const [room, setRoom] = useState<{ w: number; h: number }>({ w: FIRST, h: Infinity });

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const fit = () => setRoom((was) => {
      const now = { w: Math.round(el.clientWidth), h: leave === undefined ? Infinity : Math.max(280, innerHeight - leave) };
      return now.w === 0 || (now.w === was.w && now.h === was.h) ? was : now;
    });
    const watch = new ResizeObserver(fit);
    watch.observe(el);
    window.addEventListener("resize", fit);
    return () => { watch.disconnect(); window.removeEventListener("resize", fit); };
  }, [leave]);

  const [d0, d1] = domain;
  const [r0, r1] = range;
  const scale = useMemo(() => {
    const m = bare
      ? { left: 0, right: 0, top: 0, bottom: 0 }
      : { left: 46, right: room.w < 520 ? 14 : 14 + gutter, top: yLabel ? 30 : 14, bottom: xLabel ? 44 : 28 };
    const across = m.left + m.right;
    const up = m.top + m.bottom;
    const share = equal ? (r1 - r0) / (d1 - d0) : room.w < 480 && !bare && leave === undefined ? Math.max(ratio, 0.52) : ratio;
    let width = room.w;
    let height = equal ? (width - across) * share + up : width * share;
    if (height > room.h) {
      height = room.h;
      if (equal) width = (height - up) / share + across;
    }
    return makeScale(Math.round(width), Math.round(height), [d0, d1], [r0, r1], m);
  }, [room, d0, d1, r0, r1, ratio, equal, bare, gutter, leave, xLabel, yLabel]);

  // React listens for touches without the right to stop a scroll, so this one
  // listens for itself.
  const latest = useRef({ holds, scale });
  useEffect(() => { latest.current = { holds, scale }; });
  const canHold = Boolean(holds);
  useEffect(() => {
    const el = drawing.current;
    if (!el || !canHold) return;
    const start = (e: TouchEvent) => {
      const { holds, scale } = latest.current;
      if (e.touches.length === 1 && holds?.(pointerToData(e.touches[0], el, scale), scale)) e.preventDefault();
    };
    el.addEventListener("touchstart", start, { passive: false });
    return () => el.removeEventListener("touchstart", start);
  }, [canHold]);

  const { box, width, height } = scale;
  const xs = bare ? [] : ticks(d0, d1, Math.min(xTicks, Math.max(2, Math.floor(box.w / 64))));
  const ys = bare ? [] : ticks(r0, r1, Math.min(yTicks, Math.max(2, Math.floor(box.h / 34))));
  const pct = (n: number, of: number) => `${(n / of) * 100}%`;

  return (
    <div ref={wrap} className={styles.wrap}>
      <div className={styles.sheet} style={{ maxWidth: width, aspectRatio: `${width} / ${height}` }}>
        {back && (
          <div className={styles.back} style={{ left: pct(box.x, width), top: pct(box.y, height), width: pct(box.w, width), height: pct(box.h, height) }}>
            {back(scale)}
          </div>
        )}
        <svg ref={drawing} className={styles.svg} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label} {...svg?.(scale)}>
          <defs><clipPath id={clip}><rect x={box.x} y={box.y} width={box.w} height={box.h} /></clipPath></defs>
          <g aria-hidden>
            {grid && xs.map((t) => <line key={`x${t}`} className={styles.rule} x1={scale.x(t)} x2={scale.x(t)} y1={box.y} y2={box.y + box.h} />)}
            {grid && ys.map((t) => <line key={`y${t}`} className={styles.rule} x1={box.x} x2={box.x + box.w} y1={scale.y(t)} y2={scale.y(t)} />)}
          </g>
          <g clipPath={`url(#${clip})`}>{children?.(scale)}</g>
          <g aria-hidden>
            <rect className={styles.frame} x={box.x} y={box.y} width={box.w} height={box.h} />
            {xs.map((t) => <text key={`x${t}`} x={scale.x(t)} y={box.y + box.h + 17} textAnchor="middle">{xFormat(t)}</text>)}
            {ys.map((t) => <text key={`y${t}`} x={box.x - 8} y={scale.y(t) + 4} textAnchor="end">{yFormat(t)}</text>)}
            {xLabel && !bare && <text x={box.x + box.w / 2} y={height - 6} textAnchor="middle">{xLabel}</text>}
            {yLabel && !bare && <text x={box.x} y={18}>{yLabel}</text>}
          </g>
          {over?.(scale)}
        </svg>
      </div>
    </div>
  );
}

function plain(v: number): string {
  return String(Math.round(v * 1000) / 1000).replace("-", "−");
}

export function Line({ points, scale, color, width = 2, dash, opacity }: {
  points: readonly (readonly [number, number])[]; scale: Scale; color: string; width?: number;
  /** A pattern of its own, for charts where color alone would have to tell lines apart. */
  dash?: string; opacity?: number;
}) {
  if (points.length < 2) return null;
  return (
    <polyline points={points.map(([x, y]) => `${scale.x(x).toFixed(1)},${scale.y(y).toFixed(1)}`).join(" ")}
      fill="none" stroke={color} strokeWidth={width} strokeLinejoin="round" strokeLinecap="round" strokeDasharray={dash} opacity={opacity} />
  );
}

/** Names in the gutter, level with the ends of their lines but moved apart so
 *  that none overlap. */
export function EndLabels({ scale, items, gap = 16 }: {
  scale: Scale; gap?: number;
  items: { key: string; y: number; text: string; color: string; strong?: boolean }[];
}) {
  const placed = items.map((i) => ({ ...i, at: scale.y(i.y) })).sort((a, b) => a.at - b.at);
  for (let i = 1; i < placed.length; i++) placed[i].at = Math.max(placed[i].at, placed[i - 1].at + gap);
  const floor = scale.box.y + scale.box.h - 4;
  for (let i = placed.length - 1; i >= 0; i--) placed[i].at = Math.min(placed[i].at, floor - (placed.length - 1 - i) * gap);
  return placed.map((i) => (
    <text key={i.key} className={styles.name} x={scale.box.x + scale.box.w + 8} y={i.at + 4} style={{ fill: i.color, fontWeight: i.strong ? 700 : 500 }}>{i.text}</text>
  ));
}
