"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

/**
 * A stopwatch that runs while `running` is true and keeps its count while it
 * isn't. `ms` updates every `every` milliseconds, for showing; `read()` is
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
    since.current = performance.now();
    const id = setInterval(() => setMs(read()), every);
    return () => {
      clearInterval(id);
      kept.current = read();
      since.current = null;
      setMs(kept.current);
    };
  }, [running, every, read]);

  return useMemo(() => ({ ms, read, set }), [ms, read, set]);
}
