"use client";

import { useEffect, useRef } from "react";

// Keeps an unfinished game in this browser, so that closing the page doesn't
// lose it. Save slots (SaveSlot.tsx) are the other thing: one you choose to
// make, that follows your account.

const keyFor = (game: string) => `bl:now:${game}`;

/** The game left on the table, if there is one and it still makes sense. */
export function readKept<T>(game: string, valid: (state: unknown) => state is T): T | null {
  try {
    const state: unknown = JSON.parse(localStorage.getItem(keyFor(game)) ?? "null");
    return valid(state) ? state : null;
  } catch {
    return null;
  }
}

/** `get` returns what to keep, null to clear it, or undefined to leave whatever
 *  is there alone (before the page has looked, for one). */
export function useKeep(game: string, get: () => unknown) {
  const latest = useRef(get);
  useEffect(() => { latest.current = get; });

  useEffect(() => {
    function write() {
      const state = latest.current();
      if (state === undefined) return;
      try {
        if (state === null) localStorage.removeItem(keyFor(game));
        else localStorage.setItem(keyFor(game), JSON.stringify(state));
      } catch {
        /* storage blocked or full: the game just won't be here next time */
      }
    }
    const id = setInterval(write, 5000);
    window.addEventListener("pagehide", write);
    document.addEventListener("visibilitychange", write);
    return () => {
      clearInterval(id);
      window.removeEventListener("pagehide", write);
      document.removeEventListener("visibilitychange", write);
      write();
    };
  }, [game]);
}
