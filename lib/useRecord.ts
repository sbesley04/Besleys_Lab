"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useResults } from "@/lib/useResults";
import { useWallet } from "@/lib/walletClient";

// Personal bests by game and mode. They're kept in this browser so that guests
// have them too, and read from the account as well for anyone signed in. (The
// one best score per game that the room's cabinets show goes to the wallet,
// through recordScore.)

const KEY = "bl:records";

function readAll(): Record<string, number> {
  try {
    const all: unknown = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    return all && typeof all === "object" ? (all as Record<string, number>) : {};
  } catch {
    return {};
  }
}

/**
 * `better` is "high" for scores, "low" for times, and "few" for moves. `offer(n)` keeps n if it
 * beats the record and says whether it did; the first one always does. `best` is
 * null until the page has mounted, so it's safe to render on the server.
 * `cabinet` also counts the score on that game's cabinet in the room, which
 * follows an account from one browser to the next.
 * `id` is what it's kept under. Two records for one mode need two names.
 */
export function useRecord(game: string, mode: string, better: "high" | "low" | "few", cabinet = false, id = `${game}/${mode}`) {
  const { wallet } = useWallet();
  const account = useResults(game)?.byMode[mode];
  const [here, setHere] = useState<number | null>(null);

  useEffect(() => {
    const kept = readAll()[id];
    setHere(typeof kept === "number" ? kept : null);
  }, [id]);

  const known = [here, better === "high" ? account?.bestScore : better === "low" ? account?.bestTimeMs : account?.fewestMoves, cabinet ? wallet?.best[game] : null]
    .filter((n): n is number => typeof n === "number" && n > 0);
  const best = known.length === 0 ? here : better === "high" ? Math.max(...known) : Math.min(...known);

  const offer = useCallback((n: number): boolean => {
    const all = readAll();
    const old = [best, all[id]].filter((v): v is number => typeof v === "number");
    if (old.some((v) => (better === "high" ? n <= v : n >= v))) return false;
    try {
      localStorage.setItem(KEY, JSON.stringify({ ...all, [id]: n }));
    } catch {
      /* storage blocked: it lasts until the page reloads */
    }
    setHere(n);
    return true;
  }, [id, better, best]);

  return useMemo(() => ({ best, offer }), [best, offer]);
}
