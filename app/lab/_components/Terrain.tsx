"use client";

import { useEffect, useReducer, useRef } from "react";
import type { Surface } from "../gradient-descent/engine";
import { heatRamp } from "./plot";

// A loss surface drawn the way an atlas draws hills: tinted by height, shaded
// as if the light came from the top left, with a contour line at each level.
// It stretches to fill whatever it's put in.

const DPR = 2;
const LEVELS = 14;

export default function Terrain({ surface, width = 480, height = 360, className }: {
  surface: Surface; width?: number; height?: number; className?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [skin, repaint] = useReducer((n: number) => n + 1, 0);

  useEffect(() => {
    window.addEventListener("bl:egg-change", repaint);
    return () => window.removeEventListener("bl:egg-change", repaint);
  }, []);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const w = (canvas.width = width * DPR);
    const h = (canvas.height = height * DPR);
    const grid = document.documentElement.dataset.egg === "tron";
    const [x0, x1] = surface.domain;
    const [y0, y1] = surface.range;
    const at = (px: number, py: number): [number, number] => [x0 + ((px + 0.5) / w) * (x1 - x0), y1 - ((py + 0.5) / h) * (y1 - y0)];

    const f = new Float32Array(w * h);
    let lo = Infinity;
    let hi = -Infinity;
    for (let py = 0, i = 0; py < h; py++) for (let px = 0; px < w; px++, i++) {
      const v = (f[i] = surface.f(...at(px, py)));
      if (v < lo) lo = v;
      if (v > hi) hi = v;
    }
    const span = hi - lo || 1;
    // The square root spreads the levels out near the bottom, where it matters.
    // The array rounds, so the lowest point can come out a hair under `lo`.
    for (let i = 0; i < f.length; i++) f[i] = Math.sqrt(Math.max(0, f[i] - lo) / span);

    const img = ctx.createImageData(w, h);
    for (let py = 0, i = 0; py < h; py++) for (let px = 0; px < w; px++, i++) {
      const [r, g, b] = heatRamp(f[i], grid);
      const [gx, gy] = surface.grad(...at(px, py));
      const steep = Math.hypot(gx, gy);
      // Lit from the top left: slopes that face it are lighter.
      const light = steep === 0 ? 0 : (((gx - gy) / steep) * Math.min(1, steep / (span * 0.35))) * 0.11;
      const level = Math.floor(f[i] * LEVELS);
      const line = (px >= DPR && Math.floor(f[i - DPR] * LEVELS) !== level) || (py >= DPR && Math.floor(f[i - w * DPR] * LEVELS) !== level);
      const k = (1 + light) * (line ? 0.72 : 1);
      img.data[i * 4] = r * k;
      img.data[i * 4 + 1] = g * k;
      img.data[i * 4 + 2] = b * k;
      img.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }, [surface, width, height, skin]);

  return <canvas ref={ref} className={className} style={{ display: "block", width: "100%", height: "100%" }} aria-hidden="true" />;
}
