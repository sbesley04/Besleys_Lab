"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { useSheet, type Inks } from "@/lib/useSheet";
import { score, type Labeled, type Machine } from "./engine";
import styles from "../lab.module.css";

// The same sheet of paper, tipped up so you can see it from the side. Every
// spot stands as high as the machine scores it, and the flat sheet through the
// middle is the cut: above it is one class, below it the other. This is what a
// kernel buys, and why a flat cut in here can be a ring down there.

const W = 720;
const H = 470;
const [NX, NY] = [36, 24];
const TOP = 2.2;
type Corner = readonly [x: number, y: number, z: number];

export default function Lift({ machine, points, domain, range }: {
  machine: Machine; points: readonly Labeled[]; domain: readonly [number, number]; range: readonly [number, number];
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [turn, setTurn] = useState(-0.5);
  const [pitch, setPitch] = useState(0.42);
  // It starts flat, as you left it, and tips up.
  const [up, setUp] = useState(0);
  const grab = useRef<{ x: number; y: number; turn: number; pitch: number } | null>(null);

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { setUp(1); return; }
    const from = performance.now();
    let id = requestAnimationFrame(function tip(now) {
      const t = Math.min(1, (now - from) / 900);
      setUp(1 - (1 - t) ** 3);
      if (t < 1) id = requestAnimationFrame(tip);
    });
    return () => cancelAnimationFrame(id);
  }, []);

  const z = useMemo(() => {
    const at = (x: number, y: number) => TOP * Math.tanh(score(machine, x, y) / 1.6);
    const mesh = Array.from({ length: NY + 1 }, (_, j) => Array.from({ length: NX + 1 }, (_, i): Corner => {
      const x = domain[0] + (i / NX) * (domain[1] - domain[0]);
      const y = range[0] + (j / NY) * (range[1] - range[0]);
      return [x, y, at(x, y)];
    }));
    return { mesh, dots: points.map((p): Corner => [p.x, p.y, at(p.x, p.y)]) };
  }, [machine, points, domain, range]);

  useSheet(ref, W, H, (ctx, inks: Inks) => {
    const yaw = turn * up;
    const tip = Math.PI / 2 + (pitch - Math.PI / 2) * up;
    const [c, s, sin, cos] = [Math.cos(yaw), Math.sin(yaw), Math.sin(tip), Math.cos(tip)];
    // Turned, its corners reach further out, so step back a little.
    const k = 57 - 11 * up;
    const at = ([x, y, h]: Corner): [number, number] => [W / 2 + (x * c - y * s) * k, H / 2 + 14 * up - ((x * s + y * c) * sin + h * up * cos) * k];
    const depth = ([x, y]: Corner) => x * s + y * c;
    const shape = (corners: readonly Corner[]) => {
      ctx.beginPath();
      corners.forEach((p, i) => { const [a, b] = at(p); if (i) ctx.lineTo(a, b); else ctx.moveTo(a, b); });
      ctx.closePath();
    };

    const quads: { corners: Corner[]; h: number; far: number }[] = [];
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const corners = [z.mesh[j][i], z.mesh[j][i + 1], z.mesh[j + 1][i + 1], z.mesh[j + 1][i]];
      quads.push({ corners, h: corners.reduce((n, p) => n + p[2], 0) / 4, far: corners.reduce((n, p) => n + depth(p), 0) });
    }
    quads.sort((a, b) => b.far - a.far);
    const color = (above: boolean) => (above ? inks.data.rust : inks.data.blue);
    const layer = (above: boolean) => {
      for (const q of quads) {
        if (q.h > 0 !== above) continue;
        shape(q.corners);
        ctx.globalAlpha = 0.16 + 0.2 * Math.abs(q.h / TOP);
        ctx.fillStyle = color(above);
        ctx.fill();
        ctx.globalAlpha = 0.32;
        ctx.strokeStyle = color(above);
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      points.map((p, i) => ({ p, d: z.dots[i] })).filter(({ d }) => d[2] > 0 === above).sort((a, b) => depth(b.d) - depth(a.d)).forEach(({ p, d }) => {
        const [x, y] = at(d);
        const [fx, fy] = at([d[0], d[1], 0]);
        ctx.strokeStyle = inks.soft;
        ctx.lineWidth = 1;
        ctx.globalAlpha = 0.5;
        ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(x, y); ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.beginPath(); ctx.arc(x, y, 6, 0, 7);
        ctx.fillStyle = p.label ? inks.data.rust : inks.data.blue;
        ctx.fill();
        ctx.strokeStyle = inks.paper;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      });
    };

    // Seen from above, whatever is under the cut is behind it.
    layer(false);
    const [x0, x1] = domain;
    const [y0, y1] = range;
    shape([[x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0]]);
    ctx.globalAlpha = 0.5 * up;
    ctx.fillStyle = inks.paper;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = inks.ink;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    layer(true);
  });

  const spin = (t: number, p: number) => { setTurn(t); setPitch(Math.max(0.08, Math.min(1.45, p))); };
  return (
    <canvas ref={ref} className={`${styles.sheet} ${styles.turns}`} style={{ "--shape": W / H } as CSSProperties} tabIndex={0} role="application"
      aria-label="The paper tipped on its side, each spot as high as its score. Drag or use the arrow keys to turn it."
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); grab.current = { x: e.clientX, y: e.clientY, turn, pitch }; }}
      onPointerMove={(e) => { const g = grab.current; if (g) spin(g.turn + (e.clientX - g.x) / 160, g.pitch + (e.clientY - g.y) / 200); }}
      onPointerUp={() => { grab.current = null; }} onPointerCancel={() => { grab.current = null; }}
      onKeyDown={(e) => {
        const way = { ArrowLeft: [-0.12, 0], ArrowRight: [0.12, 0], ArrowUp: [0, -0.08], ArrowDown: [0, 0.08] }[e.key];
        if (way) { e.preventDefault(); spin(turn + way[0], pitch + way[1]); }
      }} />
  );
}
