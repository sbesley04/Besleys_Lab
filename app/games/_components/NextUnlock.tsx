"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useWallet } from "@/lib/walletClient";
import { nextUnlock, unlockName, type Rule } from "@/lib/unlocks";
import styles from "./gameFrame.module.css";

// The line under a game's title: what the next win here works towards. It
// holds its height before the wallet loads so the game doesn't jump.

function counted(rule: Rule, have: number, need: number): string {
  if (rule.kind === "wins") return `${have} of ${need} ${rule.noun[need === 1 ? 0 : 1]} won`;
  if (rule.kind === "games") return `${have} of ${need} different games won`;
  return "";
}

/** Pages in the arcade that aren't games, so nothing there is won. */
const NOT_GAMES = new Set(["casino", "prizes", "collection"]);

export default function NextUnlock() {
  const { wallet } = useWallet();
  const slug = usePathname().split("/")[2] ?? "";
  if (NOT_GAMES.has(slug)) return null;
  const next = wallet ? nextUnlock(slug, wallet) : null;
  return (
    <p className={styles.next}>
      {next && (
        <>
          Next up: <Link href="/games/collection">{unlockName(next.unlock)}</Link>
          <span className={styles.nextCount}>{counted(next.unlock.rule, next.have, next.need)}</span>
        </>
      )}
      {wallet && !next && (wallet.wins[slug] ?? 0) > 0 && (
        <>Won {wallet.wins[slug]} {wallet.wins[slug] === 1 ? "time" : "times"}. Nothing left to open here.</>
      )}
    </p>
  );
}
