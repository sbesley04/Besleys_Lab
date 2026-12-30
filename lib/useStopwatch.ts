"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

/**
 * A stopwatch that runs while `running` is true and keeps its count while it
 * isn't, or while the tab is hidden. `ms` updates every `every` milliseconds, for showing; `read()` is
 * exact, for recording.
 */
export function useStopwatch(running: boolean, every = 100) {
  const [ms, setMs] = useState(0);
  const kept = useRef(0);
  const since = useRef<number | null>(null);

  const read = useCallback(() => kept.current + (since.current === null ? 0 : performance.now() - since.current), []);
  const set = useCallback((to = 0) => {
    kept.current = to;
    if (since.current !== null) since.current = performance.now();
    setMs(to);
  }, []);

  useEffect(() => {
    if (!running) return;
    const go = () => { since.current = document.hidden ? null : performance.now(); };
    const onHide = () => { kept.current = read(); go(); };
    go();
    const id = setInterval(() => setMs(read()), every);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onHide);
      kept.current = read();
      since.current = null;
      setMs(kept.current);
    };
  }, [running, every, read]);

  return useMemo(() => ({ ms, read, set }), [ms, read, set]);
}
