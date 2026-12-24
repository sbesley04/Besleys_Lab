"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { CELEBRATE_EVENT } from "@/lib/arcade";
import styles from "./celebration.module.css";

// The mirror ball's light: spots that sweep the page for a moment after a win,
// for anyone who owns the ball. Never in the way of a click, and never shown
// to people who asked for less motion.

const LASTS_MS = 3600;
/** Spots in rings round the ball, like the real thing. Fixed, not random. */
const SPOTS = Array.from({ length: 48 }, (_, i) => {
  const ring = i % 4;
  const turn = (Math.floor(i / 4) / 12) * 360 + ring * 13;
  return { turn, out: 14 + ring * 17, size: 14 + ring * 9, tint: i % 3 };
});

export default function Celebration() {
  const [run, setRun] = useState(0);
  const [on, setOn] = useState(false);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    function light() {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      clearTimeout(timer);
      setRun((n) => n + 1);
      setOn(true);
      timer = setTimeout(() => setOn(false), LASTS_MS);
    }
    window.addEventListener(CELEBRATE_EVENT, light);
    return () => {
      clearTimeout(timer);
      window.removeEventListener(CELEBRATE_EVENT, light);
    };
  }, []);

  if (!on) return null;
  return (
    <div key={run} className={styles.lights} aria-hidden>
      <div className={styles.turning}>
        {SPOTS.map((s, i) => (
          <i
            key={i}
            className={styles[`tint${s.tint}`]}
            style={{ "--turn": `${s.turn}deg`, "--out": `${s.out}vmax`, "--size": `${s.size}px` } as CSSProperties}
          />
        ))}
      </div>
    </div>
  );
}
