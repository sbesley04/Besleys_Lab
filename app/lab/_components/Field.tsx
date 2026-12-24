"use client";

import { memo, useRef } from "react";
import { useSheet, type DataInk } from "@/lib/useSheet";

// What a model thinks of every spot on the paper, as a wash of color. Sampled on
// a coarse lattice and smoothed, unless `hard`, which keeps the borders sharp.

/** An ink and how strong it is, from 0 to 1. */
export type Tint = readonly [ink: DataInk, strength: number];

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

function Field({ at, domain, range, across = 120, down = 80, hard = false }: {
  at: (x: number, y: number) => Tint;
  domain: readonly [number, number];
  range: readonly [number, number];
  across?: number;
  down?: number;
  hard?: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useSheet(ref, across, down, (ctx, inks) => {
    const small = document.createElement("canvas");
    small.width = across;
    small.height = down;
    const pen = small.getContext("2d")!;
    const img = pen.createImageData(across, down);
    const colors = Object.fromEntries(Object.entries(inks.data).map(([name, hex]) => [name, rgb(hex)]));
    for (let j = 0, k = 0; j < down; j++) for (let i = 0; i < across; i++, k += 4) {
      const x = domain[0] + ((i + 0.5) / across) * (domain[1] - domain[0]);
      const y = range[1] - ((j + 0.5) / down) * (range[1] - range[0]);
      const [ink, strength] = at(x, y);
      const c = colors[ink];
      img.data[k] = c[0]; img.data[k + 1] = c[1]; img.data[k + 2] = c[2];
      img.data[k + 3] = Math.round(255 * Math.min(1, Math.max(0, strength)));
    }
    pen.putImageData(img, 0, 0);
    ctx.imageSmoothingEnabled = !hard;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(small, 0, 0, across, down);
  });
  return <canvas ref={ref} aria-hidden style={{ display: "block", width: "100%", height: "100%" }} />;
}

// It repaints whenever it renders, so it only renders when something changed.
export default memo(Field);
