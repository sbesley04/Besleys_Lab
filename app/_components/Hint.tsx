"use client";

import { usePathname } from "next/navigation";
import { useId, useLayoutEffect, useRef, useState } from "react";
import { HINTS } from "@/lib/hints";
import styles from "./hint.module.css";

// Wraps a page's title. Puts a ? beside it, and under it the page's hint from
// lib/hints.ts: open on your first visit, closed after that.
//
// The server can't know which visit it is, so it sends the hint open and a script
// in the layout marks <html data-hint-read> before anything is painted if it
// should be shut. That way the page below never jumps.

const KEY = "bl:hints";

function seen(id: string): boolean {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    const ids = Array.isArray(list) ? list : [];
    if (ids.includes(id)) return true;
    localStorage.setItem(KEY, JSON.stringify([...ids, id]));
    return false;
  } catch {
    // Storage blocked. Better to stay quiet than to open every single time.
    return true;
  }
}

export default function Hint({ children }: { children: React.ReactNode }) {
  const id = usePathname().slice(1);
  const hint = HINTS[id];
  const panel = useId();
  const [open, setOpen] = useState(true);
  const decided = useRef("");
  const ask = useRef<HTMLButtonElement>(null);

  useLayoutEffect(() => {
    if (!hint || decided.current === id) return;
    decided.current = id;
    setOpen(!seen(id));
    delete document.documentElement.dataset.hintRead;
  }, [hint, id]);

  if (!hint) return children;
  const row = ([label, what]: readonly [string, string]) => (
    <div key={label}><dt>{label}</dt><dd>{what}</dd></div>
  );
  return (
    <>
      <div className={styles.row}>
        {children}
        <button ref={ask} type="button" className={styles.ask} aria-expanded={open} aria-controls={panel} onClick={() => setOpen(!open)}>
          <span aria-hidden>?</span>
          <span className={styles.srOnly}>How this works</span>
        </button>
      </div>
      <div id={panel} className={styles.fold} data-open={open} inert={!open}>
        <div className={styles.clip}>
          <div className={styles.card}>
            <p className={styles.aim}>{hint.aim}</p>
            {hint.touch && <p className={styles.touch}>{hint.touch}</p>}
            {hint.keys && <dl className={`${styles.rows} ${styles.keys}`}>{hint.keys.map(row)}</dl>}
            {hint.notes && <dl className={styles.rows}>{hint.notes.map(row)}</dl>}
            {hint.tip && <p className={styles.tip}>{hint.tip}</p>}
            <button type="button" className={styles.close} onClick={() => { setOpen(false); ask.current?.focus({ preventScroll: true }); }}>Got it</button>
          </div>
        </div>
      </div>
    </>
  );
}
