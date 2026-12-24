"use client";

import { Fragment, useEffect, useMemo, useState } from "react";
import Icon from "@/app/_components/Icon";
import { Button, Meter, Slider } from "../_components/Play";
import { PARACHUTES, personalityOf, standingOf, tally, type Personality } from "./engine";
import { marksFor } from "./drawArena";
import { MAX_NAME_LENGTH, MIN_PLAYERS, STAT_KEYS, STAT_LABELS, statMax, type RosterPlayer } from "./roster";
import styles from "./hungerGames.module.css";

// The cast, as cards. Open one to change them or to back them. The odds are
// not a formula: the page plays a few hundred arenas in the background and
// counts who walked out.

export const KINDS: Record<Personality, { label: string; does: string }> = {
  predator: { label: "Predator", does: "Fights well and goes looking for it." },
  career: { label: "Career", does: "Trained for this, and knows it." },
  ghost: { label: "Ghost", does: "Stays out of sight and starts nothing." },
  survivor: { label: "Survivor", does: "Lives off the land and dodges what's coming." },
  hunter: { label: "Hunter", does: "Starts fights, including the ones they'll lose." },
  default: { label: "Drifter", does: "Keeps moving and hopes." },
};

const GAMES = 240;
const BATCH = 8;

/** Each one's chance of winning, from 0 to 1, or null while it's still a guess. */
export function useOdds(players: RosterPlayer[]): number[] | null {
  const key = JSON.stringify(players.map((p) => [p.district, p.stats]));
  const [odds, setOdds] = useState<{ key: string; chances: number[] } | null>(null);
  useEffect(() => {
    const field = (JSON.parse(key) as [number, RosterPlayer["stats"]][]).map(([district, stats]) => ({ name: "", district, stats }));
    if (field.length < MIN_PLAYERS) return;
    const wins = field.map(() => 0);
    let played = 0;
    let timer = setTimeout(function more() {
      tally(field, BATCH, played).forEach((n, i) => { wins[i] += n; });
      played += BATCH;
      if (played % 48 === 0 || played >= GAMES) setOdds({ key, chances: wins.map((w) => w / played) });
      if (played < GAMES) timer = setTimeout(more, 0);
    }, 300);
    return () => clearTimeout(timer);
  }, [key]);
  return odds?.key === key ? odds.chances : null;
}

export function inHundred(chance: number): string {
  const n = Math.round(chance * 100);
  return n < 1 ? "under 1 in 100" : `${n} in 100`;
}

export default function Cast({ players, odds, backed, open, onOpen, onBack, onChange, onRemove }: {
  players: RosterPlayer[];
  odds: number[] | null;
  backed: string | null;
  open: number | null;
  onOpen: (index: number | null) => void;
  onBack: (name: string | null) => void;
  onChange: (index: number, set: Partial<RosterPlayer>) => void;
  onRemove: (index: number) => void;
}) {
  const marks = useMemo(() => marksFor(players.map((p) => p.name)), [players]);
  const best = Math.max(0.01, ...(odds ?? []));
  return (
    <ul className={styles.cast}>
      {players.map((p, i) => {
        const mine = backed !== null && p.name === backed;
        const kind = KINDS[personalityOf(p)];
        return (
          <Fragment key={i}>
            <li>
              <button type="button" className={styles.card} aria-expanded={open === i} data-backed={mine || undefined} onClick={() => onOpen(open === i ? null : i)}>
                <span className={styles.mark} aria-hidden>{marks.get(p.name)}</span>
                <b>{p.name || "No name yet"}</b>
                <span className={styles.sort}><abbr title={`District ${p.district}`}>D{p.district}</abbr>, {kind.label.toLowerCase()}</span>
                <span className={styles.bars} aria-hidden>{STAT_KEYS.map((k) => <i key={k} style={{ height: `${(p.stats[k] / statMax(k)) * 100}%` }} />)}</span>
                <span className={styles.chance}>{odds ? inHundred(odds[i]) : "working it out"}</span>
                <span className={styles.odds} aria-hidden><i style={{ transform: `scaleX(${odds ? odds[i] / best : 0})` }} /></span>
                {mine && <span className={styles.flag}><Icon name="flag" /> Yours</span>}
              </button>
            </li>
            {open === i && (
              <li className={styles.editor}>
                <Editor player={p} index={i} chance={odds?.[i]} mine={mine} onChange={(set) => onChange(i, set)} />
                <div className={styles.editorActions}>
                  <Button kind="primary" icon="flag" disabled={!p.name.trim()} onClick={() => { onBack(mine ? null : p.name); onOpen(null); }}>{mine ? "Stop backing them" : `Back ${p.name || "them"}`}</Button>
                  <Button disabled={players.length <= MIN_PLAYERS} onClick={() => onRemove(i)}>Take them out</Button>
                  <Button kind="quiet" onClick={() => onOpen(null)}>Close</Button>
                </div>
              </li>
            )}
          </Fragment>
        );
      })}
    </ul>
  );
}

function Editor({ player, index, chance, mine, onChange }: { player: RosterPlayer; index: number; chance?: number; mine: boolean; onChange: (set: Partial<RosterPlayer>) => void }) {
  const kind = KINDS[personalityOf(player)];
  const sends = chance === undefined ? null : PARACHUTES[standingOf(chance)];
  return (
    <>
      <div className={styles.who}>
        <label>Name<input value={player.name} maxLength={MAX_NAME_LENGTH} placeholder={`Tribute ${index + 1}`} aria-invalid={!player.name.trim()} onChange={(e) => onChange({ name: e.target.value })} /></label>
        <label>District
          <select value={player.district} onChange={(e) => onChange({ district: Number(e.target.value) })}>
            {Array.from({ length: 12 }, (_, d) => <option key={d} value={d + 1}>{d + 1}</option>)}
          </select>
        </label>
        <p><b>{kind.label}.</b> {kind.does}{sends !== null && !mine && ` Back them and you can send ${sends === 1 ? "one parachute" : `${sends} parachutes`}.`}</p>
        {chance !== undefined && <Meter label="Chance of winning" value={chance} />}
      </div>
      <div className={styles.stats}>
        {STAT_KEYS.map((k) => <Slider key={k} label={STAT_LABELS[k]} value={player.stats[k]} min={0} max={statMax(k)} step={1} onChange={(v) => onChange({ stats: { ...player.stats, [k]: v } })} />)}
      </div>
    </>
  );
}
