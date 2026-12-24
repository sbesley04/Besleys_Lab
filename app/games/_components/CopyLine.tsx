"use client";

import { useEffect, useState } from "react";
import { Button } from "./Play";
import styles from "./play.module.css";

/** A result in one line, to send to somebody. It says exactly what it copies. */
export default function CopyLine({ line }: { line: string }) {
  const [said, setSaid] = useState<string | null>(null);
  useEffect(() => setSaid(null), [line]);
  return (
    <div className={styles.copy}>
      <p>{line}</p>
      <Button
        icon={said === "Copied" ? "check" : undefined}
        onClick={() => navigator.clipboard.writeText(line).then(() => setSaid("Copied"), () => setSaid("Select it instead"))}
      >
        <span role="status">{said ?? "Copy"}</span>
      </Button>
    </div>
  );
}
