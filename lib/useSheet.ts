"use client";

import { useCallback, useEffect, useRef, type RefObject } from "react";

// Drawing on a canvas with the site's own inks. The canvas keeps its shape,
// stays sharp at any size, and is drawn again when the paper changes color.

export interface Inks {
  ink: string; soft: string; paper: string; deep: string; line: string; accent: string; warm: string; danger: string;
  /** The lab's data series, which are always six-digit hex. */
  data: Record<DataInk, string>;
  grid: boolean;
}
export const DATA_INKS = ["blue", "rust", "green", "gold", "violet", "teal"] as const;
export type DataInk = (typeof DATA_INKS)[number];

function inksOf(el: Element): Inks {
  const css = getComputedStyle(el);
  const get = (name: string) => css.getPropertyValue(name).trim();
  return {
    ink: get("--ink"), soft: get("--ink-soft"), paper: get("--paper"), deep: get("--paper-deep"), line: get("--line"),
    accent: get("--accent"), warm: get("--accent-warm"), danger: get("--danger"),
    data: Object.fromEntries(DATA_INKS.map((name) => [name, get(`--data-${name}`)])) as Record<DataInk, string>, grid: document.documentElement.dataset.egg === "tron",
  };
}

/** `draw` gets a clear sheet `width` by `height` in its own units. It runs after
 *  every render, and again when you call what this returns. */
export function useSheet(ref: RefObject<HTMLCanvasElement | null>, width: number, height: number, draw: (ctx: CanvasRenderingContext2D, inks: Inks) => void) {
  const latest = useRef(draw);
  const inks = useRef<Inks | null>(null);

  const paint = useCallback(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || canvas.clientWidth === 0) return;
    const scale = (canvas.clientWidth / width) * Math.min(devicePixelRatio || 1, 2);
    const [w, h] = [Math.round(width * scale), Math.round(height * scale)];
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, width, height);
    inks.current ??= inksOf(canvas);
    latest.current(ctx, inks.current);
  }, [ref, width, height]);

  useEffect(() => { latest.current = draw; paint(); });

  useEffect(() => {
    const again = () => { inks.current = null; paint(); };
    const size = new ResizeObserver(paint);
    if (ref.current) size.observe(ref.current);
    const theme = new MutationObserver(again);
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "data-egg", "class", "style"] });
    return () => { size.disconnect(); theme.disconnect(); };
  }, [ref, paint]);

  return paint;
}
