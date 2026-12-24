"use client";

import Link from "next/link";
import { useState } from "react";
import home from "@/app/home.module.css";
import type { MachineLines } from "@/lib/corpus";
import styles from "./machineLine.module.css";

// Something the Markov machine wrote from the current posts, out of the few the
// server picked. The page works the same without it.

export default function MachineLine({ lines, posts, practice }: MachineLines) {
  const [at, setAt] = useState(0);
  const read = posts === 0 ? "" : posts === 1 ? "the one post on this blog" : posts === 2 ? "both posts on this blog" : `all ${posts} posts on this blog`;
  return (
    <section className={home.section} aria-labelledby="machine-title">
      <div className={home.sectionHead}>
        <h2 id="machine-title" className={home.sectionTitle}>The blog machine</h2>
        <Link href="/lab/markov-blog" className={home.sectionLink}>
          Watch it write <span aria-hidden="true">→</span>
        </Link>
      </div>
      <figure className={styles.figure} aria-live="polite">
        <blockquote key={at} className={styles.line}>“{lines[at]}”</blockquote>
        <figcaption className={styles.caption}>
          I didn&rsquo;t write that. A Markov chain did, after reading{" "}
          {[read, practice && "a page of practice notes"].filter(Boolean).join(" and ")}.
          {lines.length > 1 && (
            <button type="button" className={styles.more} onClick={() => setAt((at + 1) % lines.length)}>
              Let it try again
            </button>
          )}
        </figcaption>
      </figure>
    </section>
  );
}
