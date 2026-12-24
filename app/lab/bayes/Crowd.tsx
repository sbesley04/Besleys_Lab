"use client";

import { useEffect, useMemo, useRef, type CSSProperties } from "react";
import { useSheet } from "@/lib/useSheet";
import { seededRng } from "../_components/plot";
import styles from "../lab.module.css";

// Ten thousand people as dots. Test them and everyone who came back negative
// goes home, while the rest step forward until you can see who they are.

export const PEOPLE = 10000;
const [W, H] = [750, 480];
const [COLS, ROWS] = [125, 80];
const CELL = W / COLS;

/** How many are still here, or null before anyone has been tested. */
export type Left = { sick: number; well: number } | null;
type Spot = [x: number, y: number, size: number, show: number];

/** The biggest square everyone fits in, up to a size where they're easy to see. */
function rows(count: number) {
  let cell = Math.min(46, Math.sqrt((W * H) / Math.max(1, count)));
  while (Math.floor((W - 20) / cell) * Math.floor((H - 20) / cell) < count) cell *= 0.985;
  const across = Math.min(count, Math.max(1, Math.floor((W - 20) / cell)));
  return { cell, across, x: (W - across * cell) / 2, y: (H - Math.ceil(count / across) * cell) / 2 };
}

export default function Crowd({ sick, left, label }: { sick: number; left: Left; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  // Where each person stands, so that the sick are scattered about.
  const seat = useMemo(() => {
    const rng = seededRng(12);
    const s = Uint16Array.from({ length: PEOPLE }, (_, i) => i);
    for (let i = PEOPLE - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [s[i], s[j]] = [s[j], s[i]]; }
    return s;
  }, []);

  /** Where everybody is. The first `sick` of them are the sick ones. */
  const place = (who: Left) => {
    const grid = who && rows(who.sick + who.well);
    return (i: number): Spot => {
      const home: Spot = [((seat[i] % COLS) + 0.5) * CELL, (Math.floor(seat[i] / COLS) + 0.5) * CELL, CELL, 1];
      if (!who || !grid) return home;
      const n = i < sick ? (i < who.sick ? i : -1) : i - sick < who.well ? who.sick + i - sick : -1;
      if (n < 0) return [home[0], home[1], CELL, 0];
      return [grid.x + ((n % grid.across) + 0.5) * grid.cell, grid.y + (Math.floor(n / grid.across) + 0.5) * grid.cell, grid.cell, 1];
    };
  };

  const was = useRef<Left>(left);
  const walk = useRef<{ from: Left; t: number } | null>(null);
  const paint = useSheet(ref, W, H, (ctx, inks) => {
    const to = place(left);
    const from = walk.current ? place(walk.current.from) : to;
    const t = walk.current ? walk.current.t : 1;
    const k = t * t * (3 - 2 * t);
    for (const [first, end, color] of [[sick, PEOPLE, inks.data.blue], [0, sick, inks.data.rust]] as const) {
      ctx.fillStyle = color;
      for (let i = first; i < end; i++) {
        const [a, b] = [from(i), to(i)];
        const show = a[3] + (b[3] - a[3]) * k;
        if (show < 0.02) continue;
        const [x, y, size] = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
        ctx.globalAlpha = show * (i < sick || size > 8 ? 1 : 0.62);
        if (size < 8) { const d = size * (i < sick ? 0.9 : 0.55); ctx.fillRect(x - d / 2, y - d / 2, d, d); continue; }
        // Close enough now to be a person.
        ctx.beginPath();
        ctx.arc(x, y - size * 0.24, size * 0.15, 0, 7);
        ctx.fill();
        ctx.beginPath();
        ctx.roundRect(x - size * 0.21, y - size * 0.04, size * 0.42, size * 0.44, [size * 0.18, size * 0.18, size * 0.05, size * 0.05]);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  });

  // They walk when they're tested. A slider moves them straight there.
  const round = left === null ? 0 : 1;
  const crowded = `${round}:${left?.sick}:${left?.well}`;
  const slid = useRef(sick);
  useEffect(() => {
    const from = was.current;
    was.current = left;
    const same = slid.current === sick;
    slid.current = sick;
    if (!same || (from?.sick === left?.sick && from?.well === left?.well) || matchMedia("(prefers-reduced-motion: reduce)").matches) { walk.current = null; paint(); return; }
    const began = performance.now();
    walk.current = { from, t: 0 };
    let id = requestAnimationFrame(function go(time) {
      const t = Math.min(1, (time - began) / 900);
      walk.current = t < 1 ? { from, t } : null;
      paint();
      if (t < 1) id = requestAnimationFrame(go);
    });
    return () => { cancelAnimationFrame(id); walk.current = null; };
    // `crowded` says when the crowd changed; `left` is a new object every time.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [crowded, sick, paint]);

  return <canvas ref={ref} className={styles.sheet} style={{ "--shape": W / H } as CSSProperties} role="img" aria-label={label} />;
}
