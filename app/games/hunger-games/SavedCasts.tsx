"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { Button, Panel } from "../_components/Play";
import { parseRosterJson, rosterProblems, rosterToJson, type RosterPlayer } from "./roster";
import styles from "./hungerGames.module.css";

// Keeping a cast: in your account if you're signed in, or as a file.

interface Saved { id: string; name: string; playerCount: number }

async function ask<T>(url: string, init: RequestInit | undefined, fallback: string): Promise<{ data?: T; error?: string }> {
  try {
    const res = await fetch(url, init);
    const data = await res.json().catch(() => ({}));
    return res.ok ? { data } : { error: data.error || fallback };
  } catch {
    return { error: `${fallback} Check your connection.` };
  }
}

export default function SavedCasts({ players, onLoad }: { players: RosterPlayer[]; onLoad: (players: RosterPlayer[]) => void }) {
  const signedIn = useSession().status === "authenticated";
  const [saved, setSaved] = useState<Saved[]>([]);
  const [name, setName] = useState("");
  const [said, setSaid] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);

  const refresh = useCallback(async () => {
    const { data } = await ask<Saved[]>("/api/rosters", undefined, "");
    if (data) setSaved(data);
  }, []);
  useEffect(() => { if (signedIn) void refresh(); }, [signedIn, refresh]);

  async function doing(work: () => Promise<string | null>) {
    setBusy(true);
    setSaid(await work());
    setBusy(false);
  }
  const save = () => doing(async () => {
    const label = name.trim();
    if (!label) return "Give the cast a name first.";
    const wrong = rosterProblems(players);
    if (wrong.length) return wrong[0];
    const { error } = await ask("/api/rosters", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: label, players }) }, "That didn't save.");
    if (error) return error;
    setName("");
    await refresh();
    return `Saved ${label}.`;
  });
  const load = (id: string) => doing(async () => {
    const { data, error } = await ask<{ name: string; players: RosterPlayer[] }>(`/api/rosters/${id}`, undefined, "That cast didn't load.");
    if (!data) return error ?? null;
    onLoad(data.players);
    return `${data.name} is on the cards.`;
  });
  const remove = (s: Saved) => doing(async () => {
    const { error } = await ask(`/api/rosters/${s.id}`, { method: "DELETE" }, "That didn't delete.");
    if (error) return error;
    await refresh();
    return `Deleted ${s.name}.`;
  });

  function download() {
    const url = URL.createObjectURL(new Blob([rosterToJson(players)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "hunger-games-roster.json";
    // Firefox needs the link in the page, and time to start before it's gone.
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }
  async function open(picked: File | undefined) {
    if (!picked) return;
    const { players: read, error } = parseRosterJson(await picked.text().catch(() => ""));
    if (read) onLoad(read);
    setSaid(read ? `Read ${read.length} tributes from the file.` : error ?? null);
  }

  return (
    <Panel title="Keep this cast">
      {signedIn ? (
        <form className={styles.saveAs} onSubmit={(e) => { e.preventDefault(); void save(); }}>
          <input value={name} maxLength={40} placeholder="Name it" aria-label="Name for this cast" onChange={(e) => setName(e.target.value)} />
          <Button type="submit" icon="save" disabled={busy}>Save</Button>
        </form>
      ) : <p className={styles.small}><Link href="/login?callbackUrl=/games/hunger-games">Sign in</Link> to keep casts and look back at finished runs.</p>}
      {saved.length > 0 && (
        <ul className={styles.saved}>
          {saved.map((s) => (
            <li key={s.id}>
              <button type="button" disabled={busy} onClick={() => load(s.id)}>{s.name}<span>{s.playerCount}</span></button>
              <Button kind="quiet" icon="cross" aria-label={`Delete ${s.name}`} disabled={busy} onClick={() => remove(s)} />
            </li>
          ))}
        </ul>
      )}
      <div className={styles.files}>
        <Button kind="quiet" onClick={download}>Download as a file</Button>
        <Button kind="quiet" onClick={() => file.current?.click()}>Open a file</Button>
        <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => { void open(e.target.files?.[0]); e.target.value = ""; }} />
      </div>
      {said && <p className={styles.small} role="status">{said}</p>}
    </Panel>
  );
}
