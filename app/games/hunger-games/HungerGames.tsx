"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import Icon from "@/app/_components/Icon";
import type { IconName } from "@/app/_components/icons";
import { postResult, recordPlayed, recordWin, unlock } from "@/lib/arcade";
import { forThePage } from "@/lib/useHeldKeys";
import { readKept, useKeep } from "@/lib/useKept";
import { Bar, Button, Choice, Dock, Ledger, Mat, Meter, Panel, Play, Side, Veil, bringUp } from "../_components/Play";
import CopyLine from "../_components/CopyLine";
import SaveSlot from "../_components/SaveSlot";
import { dailySeed, todayString } from "../sudoku/engine";
import { GRID, PARACHUTES, TURN_HOURS, randomSeed, simulate, standingOf, type EventTag, type PlayerSnapshot, type SimResult } from "./engine";
import { MAX_PLAYERS, SAMPLE_ROSTER, blankPlayer, giftsProblem, rosterProblems, strangers, type Gift, type GiftKind, type RosterPlayer } from "./roster";
import ArenaMap from "./ArenaMap";
import Cast, { inHundred, useOdds } from "./Cast";
import SavedCasts from "./SavedCasts";
import styles from "./hungerGames.module.css";

// Pick a cast, back somebody, and watch. A run is a cast, a seed, and whatever
// you sent in, so the whole thing is worked out again from those three every
// time and the page only decides which turn to show.

type CastName = "usual" | "today" | "strangers" | "even" | "own";
const CASTS: { value: CastName; label: string; title: string }[] = [
  { value: "usual", label: "The usual fifteen", title: "The cast it came with" },
  { value: "today", label: "Today's", title: "The usual fifteen in one arena, the same for everyone today" },
  { value: "strangers", label: "Strangers", title: "Twenty-four people nobody has met" },
  { value: "even", label: "Even match", title: "Twenty-four with exactly the same numbers" },
];
const SPEEDS = [{ value: 1700, label: "Slow" }, { value: 900, label: "Steady" }, { value: 260, label: "Fast" }];
const GIFTS: { kind: GiftKind; label: string; icon: IconName; does: string }[] = [
  { kind: "medicine", label: "Medicine", icon: "bag", does: "40 health back, and every wound closed" },
  { kind: "blade", label: "A blade", icon: "swords", does: "Hits harder in every fight from here on" },
  { kind: "map", label: "A map", icon: "flag", does: "Heads for the middle for the next eight turns, away from the edge" },
];
const SEEN_KEY = "bl:hg-seen";
const MAX_SEED = 2_147_483_647;

interface Run {
  players: RosterPlayer[];
  seed: number;
  gifts: Gift[];
  backed: string | null;
  /** What the odds said when it started. */
  chance: number | null;
  turn: number;
  /** The furthest turn anyone has looked at. Gifts only go to the present. */
  front: number;
  day: string | null;
  /** From the profile page: already counted once. */
  replay?: boolean;
  /** How it was settled when it ended: did it count, or had they seen it before? */
  counted?: boolean;
}

export type SavePayload = { players: RosterPlayer[]; seed: number | null; turn?: number } & Partial<Omit<Run, "players" | "seed" | "turn">>;
const isSave = (s: unknown): s is SavePayload => {
  const v = s as SavePayload;
  return !!v && Array.isArray(v.players) && rosterProblems(v.players).length === 0 && (v.seed === null || (Number.isInteger(v.seed) && v.seed >= 0)) && !giftsProblem(v.gifts ?? [], v.players);
};
const runFrom = (s: SavePayload): Run | null => s.seed === null ? null : {
  players: s.players, seed: s.seed, gifts: s.gifts ?? [], backed: s.backed ?? null, chance: s.chance ?? null,
  turn: Math.max(0, s.turn ?? 0), front: Math.max(0, s.front ?? s.turn ?? 0), day: s.day ?? null, replay: s.replay, counted: s.counted,
};

/** One number for a cast and a seed, to tell whether you've watched it before. */
const printOf = (run: Run) => dailySeed(JSON.stringify([run.seed, run.players]));
function readSeen(): number[] {
  try { const list = JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]"); return Array.isArray(list) ? list : []; } catch { return []; }
}

const when = (turn: number) => `day ${Math.floor((turn * TURN_HOURS) / 24) + 1}, ${String((turn * TURN_HOURS) % 24).padStart(2, "0")}:00`;
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const nth = (n: number) => `${n}${n % 100 > 10 && n % 100 < 14 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"}`;

export default function HungerGames({ initialRunId, initialRosterId }: { initialRunId?: string; initialRosterId?: string }) {
  const { data: session, status } = useSession();
  const [cast, setCast] = useState<CastName>("usual");
  const [players, setPlayers] = useState<RosterPlayer[]>(SAMPLE_ROSTER);
  const [backed, setBacked] = useState<string | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const [seedText, setSeedText] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [run, setRun] = useState<Run | null>(null);
  const [playing, setPlaying] = useState(false);
  const [pace, setPace] = useState(900);
  const [picked, setPicked] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [looking, setLooking] = useState(false);
  const [ready, setReady] = useState(false);
  const odds = useOdds(players);
  const mat = useRef<HTMLDivElement>(null);

  const result = useMemo<SimResult | null>(
    () => (run ? simulate(run.players, run.seed, undefined, run.gifts) : null),
    // Moving through the turns doesn't change what happened.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [run?.players, run?.seed, run?.gifts],
  );
  const last = result ? result.snapshots.length - 1 : 0;
  const turn = Math.min(run?.turn ?? 0, last);
  const over = !!run && run.front >= last;
  const snap = result?.snapshots[turn];
  const mine = snap?.players.find((p) => p.name === run?.backed);

  const load = useCallback((s: SavePayload) => {
    const next = runFrom(s);
    setPlayers(s.players);
    setCast(next?.day ? "today" : JSON.stringify(s.players) === JSON.stringify(SAMPLE_ROSTER) ? "usual" : "own");
    setBacked(s.backed ?? null);
    setRun(next);
    setOpen(null); setErrors([]); setNote(null); setPicked(null); setPlaying(false); setLooking(false);
  }, []);

  useEffect(() => {
    recordPlayed("hunger-games");
    const kept = initialRunId || initialRosterId ? null : readKept("hunger-games", isSave);
    if (kept) load(kept);
    setReady(true);
  }, [initialRunId, initialRosterId, load]);
  const state = (): SavePayload => (run ? { ...run } : { players, seed: null, backed });
  useKeep("hunger-games", () => (!ready || run?.replay ? undefined : rosterProblems(run?.players ?? players).length ? null : state()));

  // The profile page links to a finished run, or to a saved cast.
  useEffect(() => {
    const url = initialRunId ? `/api/simulations/${initialRunId}` : initialRosterId ? `/api/rosters/${initialRosterId}` : null;
    if (!url || status === "loading") return;
    fetch(url).then(async (res) => {
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !isSave({ seed: null, ...data })) { setErrors([data.error || "That didn't load."]); return; }
      load(initialRunId ? { players: data.players, seed: data.seed, gifts: data.gifts, turn: 0, replay: true } : { players: data.players, seed: null });
      if (initialRunId) setPlaying(true);
    }).catch(() => setErrors(["That didn't load. Check your connection."]));
  }, [initialRunId, initialRosterId, status, load]);

  // --- before ---------------------------------------------------------------

  const names = [session?.user?.name, session?.user?.username].filter((n): n is string => typeof n === "string" && n.trim() !== "").map((n) => n.trim().toLowerCase());
  /** You, if you put yourself in, or if somebody has your name. Whole words
   *  only, so a two-letter handle can't claim Alice's win. */
  function isYou(p: RosterPlayer | undefined): boolean {
    if (!p) return false;
    const name = p.name.trim().toLowerCase();
    return !!p.you || names.some((n) => n === name || (n.split(/\s+/)[0].length >= 3 && n.split(/\s+/)[0] === name.split(/\s+/)[0]));
  }

  function pickCast(value: CastName) {
    setCast(value);
    setOpen(null); setBacked(null); setErrors([]);
    setPlayers(value === "strangers" || value === "even" ? strangers(Math.random, value === "even") : SAMPLE_ROSTER);
  }
  function edit(next: RosterPlayer[]) { setPlayers(next); setCast("own"); setErrors([]); }
  function change(index: number, set: Partial<RosterPlayer>) {
    if (set.name !== undefined && backed !== null && players[index].name === backed) setBacked(set.name);
    edit(players.map((p, i) => (i === index ? { ...p, ...set } : p)));
  }
  function remove(index: number) {
    if (players[index].name === backed) setBacked(null);
    setOpen(null);
    edit(players.filter((_, i) => i !== index));
  }
  function enter() {
    const at = players.findIndex(isYou);
    if (at >= 0) { setBacked(players[at].name); setOpen(at); return; }
    const taken = new Set(players.map((p) => p.name.trim().toLowerCase()));
    const first = session?.user?.name?.trim().split(/\s+/)[0] || "You";
    const name = [first, "You", "Yourself"].find((n) => !taken.has(n.toLowerCase())) ?? "";
    edit([...players, { ...blankPlayer(), name, you: true }]);
    setBacked(name);
    setOpen(players.length);
  }

  function start(seed?: number, from = players, who = backed, chance = odds?.[players.findIndex((p) => p.name === backed)] ?? null) {
    const wrong = rosterProblems(from);
    const typed = seedText.trim();
    if (seed === undefined && cast !== "today" && typed && !(/^\d+$/.test(typed) && Number(typed) <= MAX_SEED)) wrong.push("An arena number is a whole number, or leave it empty for any arena.");
    setErrors(wrong);
    if (wrong.length) { setOpen(null); return; }
    const day = cast === "today" && seed === undefined ? todayString() : null;
    setRun({ players: from, seed: seed ?? (day ? dailySeed(day) % 1_000_000 : typed ? Number(typed) : randomSeed()), gifts: [], backed: who, chance, turn: 0, front: 0, day });
    setPlaying(true); setOpen(null); setNote(null); setPicked(null); setLooking(false);
    requestAnimationFrame(() => bringUp(mat.current));
  }

  // --- during ---------------------------------------------------------------

  const show = (to: number) => setRun((r) => r && { ...r, turn: to, front: Math.max(r.front, to) });
  const chutes = run?.backed && !run.replay ? PARACHUTES[standingOf(run.chance ?? 0)] : 0;
  const left = chutes - (run?.gifts.length ?? 0);
  const canSend = !!run && !!mine?.alive && left > 0 && turn === run.front && !over;
  const has = (kind: GiftKind) => run?.gifts.some((g) => g.kind === kind) ?? false;

  function step(by: number) {
    if (!run || !result) return;
    const to = Math.max(0, Math.min(last, turn + by));
    show(to);
    if (by < 0 || !run.backed) return;
    // Stop when they need you: hurt with help still to send, or gone.
    const now = result.snapshots[to].players.find((p) => p.name === run.backed);
    const before = result.snapshots[turn].players.find((p) => p.name === run.backed);
    if (!now || !before?.alive || to >= last) return;
    if (!now.alive) { setPlaying(false); setNote(`${now.name} is dead. You can watch how it ends, or start again.`); }
    else if (to > run.front && now.health < 50 && before.health >= 50 && left > 0 && !has("medicine")) { setPlaying(false); setNote(`${now.name} is down to ${now.health}. This would be the time for medicine.`); }
    else setNote(null);
  }
  const stepping = useRef(step);
  useEffect(() => { stepping.current = step; });
  useEffect(() => {
    if (!playing) return;
    if (turn >= last) { setPlaying(false); return; }
    const id = setTimeout(() => stepping.current(1), pace);
    return () => clearTimeout(id);
  }, [playing, turn, last, pace]);

  function send(kind: GiftKind) {
    if (!canSend || has(kind)) return;
    setRun({ ...run!, gifts: [...run!.gifts, { turn: turn + 1, to: run!.backed!, kind }] });
    setNote(`${cap(GIFTS.find((g) => g.kind === kind)!.label)} is on its way down. It lands next turn.`);
  }

  // --- after ----------------------------------------------------------------

  // Only what you've watched counts, so nothing is given away early.
  useEffect(() => {
    if (!run || !result || run.replay) return;
    const early = result.snapshots.filter((s) => s.hour < 24 && s.turn <= run.front).reduce((n, s) => n + s.deaths.length, 0);
    if (early >= 6) unlock("hg-bloodbath");
  }, [run, result]);

  const settled = useRef<number | null>(null);
  useEffect(() => {
    if (!run || !result) { settled.current = null; return; }
    if (!over || run.replay || run.counted !== undefined) return;
    const print = printOf(run);
    if (settled.current === print) return;
    settled.current = print;
    // The same cast in the same arena ends the same way, so once is a win and
    // twice is a memory.
    const seen = readSeen();
    const fresh = !seen.includes(print);
    setRun((r) => r && { ...r, counted: fresh });
    if (!fresh) return;
    try { localStorage.setItem(SEEN_KEY, JSON.stringify([...seen, print].slice(-300))); } catch { /* storage blocked */ }
    if (isYou(run.players.find((p) => p.name === result.winner))) unlock("hg-sole-survivor");
    const won = run.backed !== null && run.backed === result.winner;
    const mode = standingOf(run.chance ?? 0);
    if (won) recordWin("hunger-games", mode);
    if (run.backed) postResult({ game: "hunger-games", event: won ? "win" : "deal", mode, moves: last, meta: { daily: !!run.day } });
    if (session?.user) {
      void fetch("/api/simulations", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ seed: run.seed, players: run.players, gifts: run.gifts, winner: result.winner, turns: last }),
      }).catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run, result, over]);

  const keys = useRef<(e: KeyboardEvent) => void>(() => {});
  useEffect(() => {
    keys.current = (e) => {
      if (!run || forThePage(e)) return;
      const key = e.key.toLowerCase();
      if (key === "p") setPlaying((v) => !v && turn < last);
      else if (key === "arrowright") { setPlaying(false); step(1); }
      else if (key === "arrowleft") { setPlaying(false); step(-1); }
      else return;
      e.preventDefault();
    };
  });
  useEffect(() => {
    const on = (e: KeyboardEvent) => keys.current(e);
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, []);

  const slot = <Panel><SaveSlot<SavePayload> game="hunger-games" getState={state} validate={isSave} onLoad={load} /></Panel>;

  if (!run || !result || !snap) {
    const chance = odds?.[players.findIndex((p) => p.name === backed)];
    const ask = backed ? <>Backing <b>{backed}</b>{chance !== undefined && `, ${inHundred(chance)}`}</> : "Pick somebody to back.";
    const go = <Button kind="primary" icon="play" disabled={!!backed && chance === undefined} onClick={() => start()}>{backed ? "Start" : "Just watch"}</Button>;
    return (
      <Play key="before">
        <Bar>
          <Choice label="Cast" options={cast === "own" ? [...CASTS, { value: "own" as const, label: "Your own" }] : CASTS} value={cast} onChange={pickCast} />
          {go}
        </Bar>
        <Mat wide style={{ alignContent: "start" }}>
          {errors.length > 0 && (
            <ul className={styles.wrong} role="alert">
              {errors.slice(0, 5).map((e) => <li key={e}>{e}</li>)}
              {errors.length > 5 && <li>And {errors.length - 5} more.</li>}
            </ul>
          )}
          <Cast players={players} odds={odds} backed={backed} open={open} onOpen={setOpen} onBack={setBacked} onChange={change} onRemove={remove} />
          <div className={styles.more}>
            <Button icon="flag" disabled={players.length >= MAX_PLAYERS && !players.some(isYou)} onClick={enter}>Put yourself in</Button>
            <Button disabled={players.length >= MAX_PLAYERS} onClick={() => { edit([...players, blankPlayer()]); setOpen(players.length); }}>Add somebody</Button>
          </div>
          <Dock><span>{ask}</span>{go}</Dock>
        </Mat>
        <Side>
          <Panel title="Your bet">
            <p className={styles.small}>{ask}</p>
            {backed && chance !== undefined && <>
              <Ledger rows={[["Parachutes", PARACHUTES[standingOf(chance)]]]} />
              <p className={styles.small}>{{ favorite: "A favorite. Everyone expects it, so you only get one thing to send.", contender: "A contender. You can send two things, and winning pays more.", longshot: "A long shot. You can send all three things, and winning pays the most." }[standingOf(chance)]}</p>
            </>}
          </Panel>
          <Panel title="The arena">
            {cast === "today"
              ? <p className={styles.small}>Everyone gets the same arena today. Compare notes afterward.</p>
              : <label className={styles.seed}>Arena number<input value={seedText} inputMode="numeric" placeholder="Any" onChange={(e) => setSeedText(e.target.value)} /></label>}
          </Panel>
          <SavedCasts players={players} onLoad={(p) => load({ players: p, seed: null })} />
          {slot}
        </Side>
      </Play>
    );
  }

  const won = run.backed !== null && result.winner === run.backed;
  const place = result.placements.find((p) => p.name === run.backed);
  const again = () => start(randomSeed(), run.players, run.backed, run.chance);
  const leave = () => { setRun(null); setPlaying(false); setNote(null); setPicked(null); setCast(run.day ? "today" : cast); };
  const ended = result.outcome === "winner" ? `${result.winner} wins` : result.outcome === "wipeout" ? "Nobody walks out" : "The Gamemakers call it a draw";
  const story = run.backed === null
    ? `${cap(when(last))}, after ${last} turns.`
    : won ? `You backed them at ${inHundred(run.chance ?? 0)}.` : `You backed ${run.backed}, who came ${nth(place?.place ?? 0)}. ${fate(result, run.backed)}`;
  const line = `Hunger Games, ${run.day ? `the arena for ${run.day}` : `arena ${run.seed}`}: ${run.backed ? `I backed ${run.backed} at ${inHundred(run.chance ?? 0)} and they ${won ? `won in ${last} turns` : `came ${nth(place?.place ?? 0)}`}.` : `${ended} in ${last} turns.`}`;
  const looked = snap.players.find((p) => p.name === picked && p.name !== run.backed);
  const weather = snap.weather.type === "clear" ? null : snap.weather.type.replace("_", " ");
  const playButton = <Button kind="primary" icon={playing ? "pause" : "play"} disabled={turn >= last} onClick={() => { setNote(null); setPlaying(!playing); }}>{playing ? "Pause" : "Play"}</Button>;
  const gifts = GIFTS.map((g) => (
    <Button key={g.kind} icon={has(g.kind) ? "check" : g.icon} title={g.does} disabled={!canSend || has(g.kind)} onClick={() => send(g.kind)}>{g.label}</Button>
  ));

  return (
    <Play key="watching">
      <Bar>
        <p className={styles.now} aria-live="polite">
          <b>{cap(when(turn))}</b>
          <span>{snap.aliveCount} left</span>
          {snap.isNight && <span><Icon name="moon" /> night</span>}
          {weather && <span>{weather}</span>}
          {snap.hazard && <span data-bad>{snap.hazard.kind}</span>}
          {snap.safeRadius < GRID && <span data-bad>{result.params.borderDisaster} closing in</span>}
        </p>
        <Button icon="pencil" onClick={leave}>Change the cast</Button>
      </Bar>

      <Mat wide caption={snap.safeRadius < GRID || run.front > result.params.ringStart ? `${result.params.borderDescription}.` : `${article(result.params.weatherRegion)} arena, number ${run.seed}. Nobody has said when the edge will start to move.`}>
        <div className={styles.watch} ref={mat}>
          <div className={styles.ground}>
            <div className={styles.frame}>
              <ArenaMap result={result} turn={turn} pace={pace} yours={run.backed} picked={picked} onPick={setPicked} />
              {over && turn === last && !looking && (
                <Veil title={ended} note={<>{story}{won && run.counted === false && " You had seen this arena before, so it doesn't pay twice."}</>}>
                  <Button kind="primary" icon="again" onClick={again}>Same cast, new arena</Button>
                  <Button onClick={leave}>Change the cast</Button>
                  <Button kind="quiet" onClick={() => setLooking(true)}>See the map</Button>
                </Veil>
              )}
            </div>
            <Timeline result={result} turn={turn} front={run.front} gifts={run.gifts} onTurn={(t) => { setPlaying(false); show(t); }} />
            <div className={styles.transport}>
              <Button icon="prev" aria-label="Back a turn" disabled={turn === 0} onClick={() => { setPlaying(false); step(-1); }} />
              <span className={styles.roomy}>{playButton}</span>
              <Button icon="step" aria-label="On a turn" disabled={turn >= last} onClick={() => { setPlaying(false); step(1); }} />
              <Choice label="Speed" options={SPEEDS} value={pace} onChange={setPace} />
              <Button icon="fast" aria-label="To the end" title="To the end" disabled={over} onClick={() => { setPlaying(false); setNote(null); show(last); }} />
            </div>
          </div>
          {over && turn === last ? <Standings result={result} yours={run.backed} onPick={setPicked} /> : <Feed snap={snap} yours={run.backed} onPick={setPicked} />}
        </div>
        <Dock>
          <span>{note ? note : mine ? <><b>{mine.name}</b>{mine.alive ? `, ${mine.health} health` : ", fallen"}</> : `${snap.aliveCount} left`}</span>
          {canSend && GIFTS.filter((g) => !has(g.kind)).map((g) => <Button key={g.kind} icon={g.icon} aria-label={`Send ${g.label.toLowerCase()}`} onClick={() => send(g.kind)} />)}
          {playButton}
        </Dock>
      </Mat>

      <Side>
        {mine && (
          <Panel title={mine.name}>
            <Person p={mine} snap={snap} />
            {chutes > 0 && !over && mine.alive && <>
              <div className={styles.gifts}>{gifts}</div>
              <p className={styles.small}>{left === 0 ? "That was everything you had to send." : turn < run.front ? "You can only send things to the present." : `${left === 1 ? "One parachute" : `${cap(["no", "one", "two", "three"][left])} parachutes`} left. They land at the start of the next turn.`}</p>
            </>}
            {note && <p className={styles.note} role="status">{note}</p>}
          </Panel>
        )}
        {looked && <Panel title={looked.name}><Person p={looked} snap={snap} /></Panel>}
        <Panel title="Still in it">
          <ul className={styles.roll}>
            {[...snap.players].filter((p) => p.alive).sort((a, b) => b.health - a.health || b.kills - a.kills).map((p) => (
              <li key={p.name}>
                <button type="button" aria-pressed={picked === p.name} data-yours={p.name === run.backed || undefined} onClick={() => setPicked(picked === p.name ? null : p.name)}>
                  <span>{p.name}</span>
                  {p.kills > 0 && <small>{p.kills} <Icon name="swords" label={p.kills === 1 ? "kill" : "kills"} /></small>}
                  <i aria-label={`${p.health} health`} data-low={p.health < 35 || undefined}><b style={{ width: `${p.health}%` }} /></i>
                </button>
              </li>
            ))}
          </ul>
        </Panel>
        {over && !run.replay && <Panel title="Tell somebody"><CopyLine line={line} /></Panel>}
        {!run.replay && slot}
      </Side>
    </Play>
  );
}

const article = (word: string) => `${/^[aeiou]/.test(word) ? "An" : "A"} ${word}`;

/** How somebody went, in a sentence. */
function fate(result: SimResult, name: string): string {
  const p = result.placements.find((q) => q.name === name);
  if (!p || p.deathTurn === null) return "Still standing at the end.";
  if (p.killedBy) return `Killed by ${p.killedBy} on ${when(p.deathTurn)}.`;
  const how = result.snapshots[p.deathTurn]?.players.find((q) => q.name === name)?.events.find((e) => e.tag === "died_ring" || e.tag === "died_hazard");
  return `Lost to the ${how?.about ?? "arena"} on ${when(p.deathTurn)}.`;
}

function Person({ p, snap }: { p: PlayerSnapshot; snap: SimResult["snapshots"][number] }) {
  const friends = p.ally === null ? [] : snap.players.filter((q) => q.name !== p.name && q.alive && q.ally === p.ally).map((q) => q.name);
  return (
    <>
      <Meter label={`${p.name}'s health`} value={p.health / 100} tone={p.health < 35 ? "danger" : undefined} />
      <Ledger rows={[["Health", p.alive ? p.health : "Fallen"], ["Kills", p.kills]]} />
      {p.alive && (
        <ul className={styles.facts}>
          <li>In {{ water: "the shallows", toxic_bog: "a toxic bog", swamp: "a swamp", plains: "open ground", forest: "the trees", hills: "the hills", mountain: "the mountains", desert: "the sand", ruins: "the ruins", cornucopia: "the Cornucopia" }[p.on]}</li>
          {friends.length > 0 && <li>With {friends.join(" and ")}</li>}
          {p.carrying.length > 0 && <li>Carrying {p.carrying.join(", ")}</li>}
          {p.injuries.length > 0 && <li>Hurt: {p.injuries.join("; ")}</li>}
        </ul>
      )}
    </>
  );
}

const TAG_ICON: [EventTag[], IconName][] = [
  [["died", "died_hazard", "died_ring"], "skull"],
  [["gift", "sponsor"], "capsule"],
  [["attacked_win", "betrayed_win", "defended"], "swords"],
  [["survived_hit"], "burst"],
  [["hazard", "ring"], "flame"],
  [["ally"], "clover"],
  [["cache"], "bag"],
];
const iconFor = (tags: EventTag[]) => TAG_ICON.find(([of]) => of.some((t) => tags.includes(t)))?.[1];

/** What happened this turn: the dead, then yours, then everyone who did anything. */
function Feed({ snap, yours, onPick }: { snap: SimResult["snapshots"][number]; yours: string | null; onPick: (name: string) => void }) {
  const told = snap.players.filter((p) => p.dialogue !== null);
  const rank = (p: PlayerSnapshot) => (!p.alive ? 0 : p.name === yours ? 1 : 2);
  const loud = told.filter((p) => p.tags.length > 0 || p.name === yours).sort((a, b) => rank(a) - rank(b));
  const quiet = told.filter((p) => !loud.includes(p));
  const item = (p: PlayerSnapshot) => {
    const icon = iconFor(p.tags);
    return (
      <li key={p.name} data-fell={!p.alive || undefined} data-yours={p.name === yours || undefined}>
        <span aria-hidden>{icon && <Icon name={icon} />}</span>
        <p><button type="button" onClick={() => onPick(p.name)}>{p.name}</button><br />{p.dialogue}</p>
      </li>
    );
  };
  return (
    <section className={styles.feed} aria-label={`What happened on ${when(snap.turn)}`}>
      <h2>{snap.turn === 0 ? "They step off the plates" : "This turn"}</h2>
      {loud.length > 0 ? <ul>{loud.map(item)}</ul> : <p className={styles.small}>Nobody met anybody.</p>}
      {quiet.length > 0 && <details><summary>{quiet.length === 1 ? "One other keeps" : `${quiet.length} ${loud.length ? "others keep" : "keep"}`} out of trouble</summary><ul>{quiet.map(item)}</ul></details>}
    </section>
  );
}

function Standings({ result, yours, onPick }: { result: SimResult; yours: string | null; onPick: (name: string) => void }) {
  return (
    <section className={styles.feed} aria-label="How they placed">
      <h2>How they placed</h2>
      <ol className={styles.places}>
        {result.placements.map((p) => (
          <li key={p.name} data-yours={p.name === yours || undefined}>
            <b>{p.place}</b>
            <p><button type="button" onClick={() => onPick(p.name)}>{p.name}</button>{p.kills > 0 && <small> {p.kills} <Icon name="swords" label={p.kills === 1 ? "kill" : "kills"} /></small>}<br /><span>{p.deathTurn === null ? "Walked out" : fate(result, p.name)}</span></p>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** How many were left, turn by turn, as far as you've watched. Drag along it. */
function Timeline({ result, turn, front, gifts, onTurn }: { result: SimResult; turn: number; front: number; gifts: Gift[]; onTurn: (turn: number) => void }) {
  const W = 400;
  const H = 34;
  const span = Math.max(12, front);
  const all = result.snapshots[0].aliveCount;
  const x = (t: number) => (t / span) * W;
  const y = (n: number) => H - 2 - (n / all) * (H - 6);
  let path = `M0 ${y(all)}`;
  for (let t = 1; t <= front; t++) path += `H${x(t).toFixed(1)}V${y(result.snapshots[t].aliveCount).toFixed(1)}`;
  const snap = result.snapshots[turn];
  return (
    <div className={styles.timeline}>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden>
        <path className={styles.under} d={`${path}V${H}H0Z`} />
        <path className={styles.count} d={path} />
        {gifts.filter((g) => g.turn <= front).map((g) => <line key={g.kind} className={styles.sent} x1={x(g.turn)} x2={x(g.turn)} y1="0" y2={H} />)}
        <line className={styles.here} x1={x(turn)} x2={x(turn)} y1="0" y2={H} />
      </svg>
      <input type="range" min={0} max={span} value={turn} onChange={(e) => onTurn(Math.min(front, Number(e.target.value)))} aria-label="Turn" aria-valuetext={`${when(turn)}, ${snap.aliveCount} left`} />
    </div>
  );
}
