"use client";

import { useEffect, useRef, type RefObject } from "react";

export type SwipeDir = "up" | "down" | "left" | "right";

/**
 * Swipes on a board. `onSwipe` fires as soon as a finger has gone `min` pixels
 * one way, and again every `min` pixels after that, so a long drag is several
 * moves (or just the one, with `once`); `onTap` fires for a touch that went nowhere. Give the element
 * `touch-action: none`.
 */
export function useSwipe(ref: RefObject<HTMLElement | null>, onSwipe: (dir: SwipeDir) => void, { min = 28, once = false, onTap }: { min?: number; once?: boolean; onTap?: () => void } = {}) {
  const latest = useRef({ onSwipe, onTap });
  latest.current = { onSwipe, onTap };

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let from: { x: number; y: number; id: number } | null = null;
    let moved = false;
    const down = (e: PointerEvent) => {
      if (e.pointerType === "mouse" || (e.target as HTMLElement).closest("button, a")) return;
      from = { x: e.clientX, y: e.clientY, id: e.pointerId };
      moved = false;
    };
    const move = (e: PointerEvent) => {
      if (!from || e.pointerId !== from.id || (once && moved)) return;
      const dx = e.clientX - from.x;
      const dy = e.clientY - from.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < min) return;
      moved = true;
      from = { ...from, x: e.clientX, y: e.clientY };
      latest.current.onSwipe(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up");
    };
    const up = (e: PointerEvent) => {
      if (!from || e.pointerId !== from.id) return;
      from = null;
      if (!moved && e.type === "pointerup") latest.current.onTap?.();
    };
    el.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => {
      el.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
  }, [ref, min, once]);
}
