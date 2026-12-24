"use client";

import { useEffect, useRef, useState } from "react";
import Icon from "@/app/_components/Icon";
import { Panel } from "@/app/games/_components/Play";
import { unlock } from "@/lib/arcade";
import { demos } from "../registry";
import styles from "./exercises.module.css";

// Things to try, which tick themselves off when you've done them and only then
// say what you just saw. Each demo watches for its own: pass `done` as soon as
// it's true, and it stays done from then on.

export interface Exercise {
  id: string;
  ask: string;
  done: boolean;
  /** What it shows. Kept back until it's done. */
  shows: string;
}

const KEY = "bl:lab-done";

function readDone(): Record<string, string[]> {
  try {
    const all: unknown = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    return all && typeof all === "object" ? Object.fromEntries(Object.entries(all).filter(([, v]) => Array.isArray(v))) : {};
  } catch {
    return {};
  }
}

export default function Exercises({ slug, items }: { slug: string; items: Exercise[] }) {
  const [done, setDone] = useState<string[]>([]);
  const fresh = useRef(new Set<string>());

  useEffect(() => { setDone(readDone()[slug] ?? []); }, [slug]);

  const now = items.filter((i) => i.done).map((i) => i.id).join();
  useEffect(() => {
    if (!now) return;
    const all = readDone();
    const had = all[slug] ?? [];
    const added = now.split(",").filter((id) => !had.includes(id));
    if (added.length === 0) return;
    added.forEach((id) => fresh.current.add(id));
    all[slug] = [...had, ...added];
    try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* It still ticks for now. */ }
    setDone(all[slug]);
    if (items.every((i) => all[slug].includes(i.id))) unlock("lab-worked");
    if (demos.every((d) => (all[d.slug]?.length ?? 0) >= 3)) unlock("lab-full-marks");
  }, [now, slug, items]);

  return (
    <Panel title="Try this">
      <ol className={styles.list} aria-live="polite">
        {items.map((i) => {
          const ticked = done.includes(i.id);
          return (
            <li key={i.id} data-done={ticked || undefined} data-fresh={fresh.current.has(i.id) || undefined}>
              <span className={styles.box}>{ticked && <Icon name="check" size={13} label="Done" />}</span>
              <div>
                <p>{i.ask}</p>
                {ticked && <p className={styles.shows}>{i.shows}</p>}
              </div>
            </li>
          );
        })}
      </ol>
    </Panel>
  );
}
