"use client";

import { useEffect, useRef } from "react";

/** Is this key press meant for something on the page and not for the game? A
 *  slider only wants the keys that move it, and a checkbox only Space. */
export function forThePage(e: KeyboardEvent): boolean {
  if (e.metaKey || e.ctrlKey || e.altKey) return true;
  const on = e.target as HTMLElement | null;
  if (on?.matches?.("input[type='range']")) return /^(Arrow|Page|Home|End)/.test(e.key);
  if (on?.matches?.("input[type='checkbox']")) return e.key === " ";
  return !!on?.closest?.("input, select, textarea, [contenteditable='true'], [role='dialog']");
}

/**
 * Keys that repeat while held, at a pace the game picks. The keyboard's own
 * repeat waits half a second and then stutters, which is no way to play Tetris.
 * `keys` maps a key (as in KeyboardEvent.key, lower case for letters) to what it
 * does; the ones in `repeat` go on doing it after `delay`, every `rate` ms.
 */
export function useHeldKeys(on: boolean, keys: Record<string, () => void>, repeat: readonly string[], { delay = 160, rate = 45 } = {}) {
  const latest = useRef(keys);
  latest.current = keys;
  const repeats = useRef(repeat);
  repeats.current = repeat;

  useEffect(() => {
    if (!on) return;
    const held = new Map<string, ReturnType<typeof setTimeout>>();
    const stop = (key: string) => {
      clearTimeout(held.get(key));
      held.delete(key);
    };
    const name = (e: KeyboardEvent) => (e.key.length === 1 ? e.key.toLowerCase() : e.key);
    function down(e: KeyboardEvent) {
      const key = name(e);
      if (!Object.hasOwn(latest.current, key) || forThePage(e)) return;
      e.preventDefault();
      if (e.repeat || held.has(key)) return;
      latest.current[key]();
      if (!repeats.current.includes(key)) return;
      const again = () => {
        latest.current[key]?.();
        held.set(key, setTimeout(again, rate));
      };
      held.set(key, setTimeout(again, delay));
    }
    const up = (e: KeyboardEvent) => stop(name(e));
    const clear = () => [...held.keys()].forEach(stop);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", clear);
    return () => {
      clear();
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", clear);
    };
  }, [on, delay, rate]);
}
