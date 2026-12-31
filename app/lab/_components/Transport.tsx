"use client";

import { useEffect, useRef } from "react";
import { Button } from "@/app/games/_components/Play";
import { forThePage } from "@/lib/useHeldKeys";
import styles from "../lab.module.css";

// Run, one step, and back to the start. Space runs and pauses, S steps.

export default function Transport({ running, onRun, onStep, onReset, step = "Step", ready = true }: {
  running: boolean;
  onRun: () => void;
  onStep?: () => void;
  onReset?: () => void;
  step?: string;
  ready?: boolean;
}) {
  const latest = useRef({ onRun, onStep, ready, running });
  useEffect(() => { latest.current = { onRun, onStep, ready, running }; });
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const now = latest.current;
      if (forThePage(e) || !now.ready) return;
      if (e.code === "Space") {
        if (e.repeat || (e.target as HTMLElement).closest?.("button, a, summary")) return;
        e.preventDefault();
        now.onRun();
      }
      else if (e.key.toLowerCase() === "s" && !now.running) now.onStep?.();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  return (
    <div className={styles.transport} role="group" aria-label="Run it">
      <Button kind="primary" icon={running ? "pause" : "play"} disabled={!ready} onClick={onRun}>{running ? "Pause" : "Run"}</Button>
      {onStep && <Button icon="step" disabled={!ready || running} onClick={onStep}>{step}</Button>}
      {onReset && <Button kind="quiet" icon="again" onClick={onReset}>Reset</Button>}
    </div>
  );
}
