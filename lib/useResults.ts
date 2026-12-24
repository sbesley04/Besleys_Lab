"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";

export interface Results {
  byMode: Record<string, { deals: number; wins: number; bestTimeMs: number | null; fewestMoves: number | null; bestScore: number }>;
  recent: { mode: string; event: string; meta: string; createdAt: string }[];
}

// One request per game per account, shared by everything on the page that asks.
const asked = new Map<string, Promise<Results | null>>();

/** A signed-in player's finished games, from /api/results. Null for guests, and
 *  until it arrives. */
export function useResults(game: string): Results | null {
  const { data: session } = useSession();
  const who = session?.user?.email ?? null;
  const [results, setResults] = useState<Results | null>(null);

  useEffect(() => {
    if (!who) return;
    const id = `${who} ${game}`;
    let ask = asked.get(id);
    if (!ask) {
      ask = fetch(`/api/results?game=${encodeURIComponent(game)}`).then((r) => (r.ok ? r.json() : null)).catch(() => null);
      asked.set(id, ask);
    }
    let here = true;
    ask.then((r) => { if (here) setResults(r); });
    return () => {
      here = false;
      asked.delete(id); // games will have been played by the next visit
    };
  }, [who, game]);

  return who ? results : null;
}
