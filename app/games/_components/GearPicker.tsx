"use client";

import { useState } from "react";
import Link from "next/link";
import UnlockPreview from "@/app/_components/UnlockPreview";
import { putInUse } from "@/lib/equip";
import { useOnGrid } from "@/lib/grid";
import { UNLOCKS, isUnlocked } from "@/lib/unlocks";
import { equippedIn, type Slot } from "@/lib/wallet";
import { useWallet } from "@/lib/walletClient";
import styles from "./play.module.css";

// The decks or boards you've won, to change without leaving the game. Nothing
// shows until there's a choice to make. The Grid deals its own.

export default function GearPicker({ slot }: { slot: Slot }) {
  const { wallet } = useWallet();
  const onGrid = useOnGrid();
  const [error, setError] = useState<string | null>(null);
  if (!wallet || onGrid) return null;
  const mine = UNLOCKS.filter((u) => u.kind === slot && isUnlocked(u.kind, u.id, wallet));
  if (mine.length < 2) return null;
  const inUse = equippedIn(wallet, slot);

  return (
    <section className={styles.panel}>
      <h2 className={styles.panelTitle}>{slot === "deck" ? "Your decks" : "Your boards"}</h2>
      <div className={styles.gear}>
        {mine.map((u) => (
          <button
            key={u.id}
            type="button"
            title={u.title}
            aria-label={u.title}
            aria-pressed={u.id === inUse}
            onClick={async () => setError(await putInUse(u))}
          >
            <UnlockPreview unlock={u} />
          </button>
        ))}
      </div>
      {error && <p className={styles.note} role="status">{error}</p>}
      <p className={styles.note}><Link href="/games/collection">See the rest</Link></p>
    </section>
  );
}
