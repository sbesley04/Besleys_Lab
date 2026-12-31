"use client";

import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { postResult, recordPlayed, recordWin, unlock } from "@/lib/arcade";
import { useDeck, useFelt } from "@/lib/useGear";
import { forThePage } from "@/lib/useHeldKeys";
import { readKept, useKeep } from "@/lib/useKept";
import { useRecord } from "@/lib/useRecord";
import { useStopwatch } from "@/lib/useStopwatch";
import GearPicker from "../_components/GearPicker";
import { Bar, Button, Choice, Ledger, Mat, Panel, Play, Side, clock } from "../_components/Play";
import SaveSlot from "../_components/SaveSlot";
import Cascade from "./Cascade";
import Table, { cardName } from "./Table";
import {
  advise, autoFinishStep, canAutoFinish, dealFreecell, dealKlondike, dealSpider, dealWinnable, drawStock, faceDownCount, follow,
  isJoker, keyOf, looksStuck, modeOf, type Idea, type Line, type Loc, type SolState, type Variant,
} from "./engine";
import styles from "./solitaire.module.css";

// Options, the clock, and the score sheet. Table.tsx moves the cards and
// engine.ts knows the rules.

const GAMES = [
  { value: "klondike" as const, label: "Klondike" },
  { value: "spider" as const, label: "Spider" },
  { value: "freecell" as const, label: "FreeCell" },
];
const DRAWS = [{ value: 1, label: "Draw 1" }, { value: 3, label: "Draw 3" }];
const SUITS = [{ value: 1, label: "1 suit" }, { value: 2, label: "2 suits" }, { value: 4, label: "4 suits" }];
const NAMES: Record<string, string> = {
  "klondike-1": "Klondike, draw 1", "klondike-3": "Klondike, draw 3",
  "spider-1": "Spider, 1 suit", "spider-2": "Spider, 2 suits", "spider-4": "Spider, 4 suits", freecell: "FreeCell",
};
const FINISH_MS = 85;
const FAIR_KEY = "bl:sol-fair";
const TALLY_KEY = "bl:sol-tally";

interface Tally {
  played: number; won: number; run: number;
  /** One was started and hasn't been won. Starting another ends the run. */
  open: boolean;
}
const NONE: Tally = { played: 0, won: 0, run: 0, open: false };

/** What a save slot holds. Older ones have no more than this either. */
export interface SavePayload { cur: SolState; usedUndo: boolean; comeback: boolean; elapsed: number }
const isSave = (v: unknown): v is SavePayload => {
  const cur = (v as SavePayload | null)?.cur;
  return !!cur && Array.isArray(cur.tableau) && Array.isArray(cur.foundations) && Array.isArray(cur.stock) && Array.isArray(cur.waste) && Array.isArray(cur.cells);
};

interface Game {
  cur: SolState;
  past: SolState[];
  usedUndo: boolean;
  /** Forty or more cards were still face down ten moves in. */
  comeback: boolean;
  deal: number;
}
type Step = { type: "deal"; state: SolState } | { type: "play"; state: SolState } | { type: "undo"; all?: boolean } | { type: "load"; save: SavePayload };

function reduce(game: Game, step: Step): Game {
  switch (step.type) {
    case "deal": return { cur: step.state, past: [], usedUndo: false, comeback: false, deal: game.deal + 1 };
    case "load": return { cur: step.save.cur, past: [], usedUndo: step.save.usedUndo, comeback: step.save.comeback, deal: game.deal + 1 };
    case "play": return { ...game, cur: step.state, past: [...game.past.slice(-499), game.cur], comeback: game.comeback || (step.state.moves >= 10 && faceDownCount(step.state) >= 40) };
    case "undo": {
      if (game.past.length === 0 || game.cur.won) return game;
      return { ...game, cur: step.all ? game.past[0] : game.past.at(-1)!, past: step.all ? [] : game.past.slice(0, -1), usedUndo: true };
    }
  }
}

// The same deal on the server and in the browser; the real one comes after.
function fixedRng(): () => number {
  let s = 0x5eed;
  return () => (s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32;
}

function read<T>(key: string, otherwise: T): T {
  try { return (JSON.parse(localStorage.getItem(key) ?? "null") as T) ?? otherwise; } catch { return otherwise; }
}
function write(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage blocked */ }
}

export default function Solitaire() {
  const deck = useDeck();
  const felt = useFelt();
  const [game, dispatch] = useReducer(reduce, undefined, (): Game => ({ cur: dealKlondike(1, fixedRng(), false), past: [], usedUndo: false, comeback: false, deal: 0 }));
  const { cur } = game;
  const mode = modeOf(cur);
  const [ready, setReady] = useState(false);
  const [fair, setFair] = useState(true);
  const [hint, setHint] = useState<{ idea: Idea; line: Line | null } | null>(null);
  // One way this deal can be won, once somebody has found it.
  const line = useRef<Line | null>(null);
  const [lost, setLost] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [tallies, setTallies] = useState<Record<string, Tally>>({});
  const [broke, setBroke] = useState({ time: false, moves: false });
  const watch = useStopwatch(ready && cur.moves > 0 && !cur.won, 500);
  // Once these two shared a name, and it's the moves that were kept there.
  const time = useRecord("solitaire", mode, "low", false, `solitaire/${mode}/time`);
  const moves = useRecord("solitaire", mode, "few");
  const tally = tallies[mode] ?? NONE;

  const deal = useCallback((variant: Variant, option: number, winnable: boolean) => {
    const found = variant === "klondike" && winnable ? dealWinnable(option) : null;
    const state = found?.state ?? (variant === "spider" ? dealSpider(option) : variant === "freecell" ? dealFreecell() : dealKlondike(option));
    line.current = found?.line ?? null;
    setFinishing(false);
    setHint(null);
    watch.set(0);
    dispatch({ type: "deal", state });
    postResult({ game: "solitaire", mode: modeOf(state), event: "deal" });
    const deals = read("bl:sol-deals", 0) + 1;
    write("bl:sol-deals", deals);
    if (deals >= 100) unlock("sol-centurion");
  }, [watch]);

  useEffect(() => {
    recordPlayed("solitaire");
    const wanted = read(FAIR_KEY, true);
    setFair(wanted);
    setTallies(read(TALLY_KEY, {}));
    const kept = readKept("solitaire", isSave);
    if (kept) {
      counted.current = 1;
      dispatch({ type: "load", save: kept });
      watch.set(kept.elapsed);
    } else deal("klondike", 1, wanted);
    setReady(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const save = (): SavePayload => ({ cur, usedUndo: game.usedUndo, comeback: game.comeback, elapsed: watch.read() });
  useKeep("solitaire", () => (!ready ? undefined : cur.won || cur.moves === 0 ? null : save()));

  function score(change: (t: Tally) => Tally) {
    const next = { ...read<Record<string, Tally>>(TALLY_KEY, {}) };
    next[mode] = change(next[mode] ?? NONE);
    write(TALLY_KEY, next);
    setTallies(next);
  }

  // A deal counts as played from its first move. Until then you can deal again.
  const counted = useRef(-1);
  useEffect(() => setLost(false), [cur]);
  const play = useCallback((state: SolState) => { setHint(null); dispatch({ type: "play", state }); }, []);
  useEffect(() => {
    if (cur.moves !== 1 || counted.current === game.deal || game.usedUndo) return;
    counted.current = game.deal;
    score((t) => ({ ...t, played: t.played + 1, run: t.open ? 0 : t.run, open: true }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cur.moves, game.deal]);

  // The joker counts as found the moment it can be seen.
  const joker = cur.hasJoker && [...cur.waste, ...cur.tableau.flat()].some((c) => isJoker(c) && c.faceUp);
  useEffect(() => { if (joker) unlock("sol-card-53"); }, [joker]);

  const reported = useRef(-1);
  useEffect(() => {
    if (!cur.won || reported.current === game.deal) return;
    reported.current = game.deal;
    const timeMs = watch.read();
    recordWin("solitaire", mode);
    postResult({ game: "solitaire", mode, event: "win", timeMs, moves: cur.moves, meta: { assisted: cur.jokerUsed } });
    setBroke({ time: time.offer(Math.round(timeMs)), moves: moves.offer(cur.moves) });
    score((t) => ({ played: Math.max(t.played, t.won + 1), won: t.won + 1, run: t.run + 1, open: false }));
    if (!game.usedUndo) unlock("sol-clean-sweep");
    if (cur.variant === "klondike" && timeMs < 3 * 60_000) unlock("sol-speed-run");
    if (timeMs > 30 * 60_000) unlock("sol-thoughtful");
    if (mode === "klondike-3") unlock("sol-vegas");
    if (game.comeback) unlock("sol-comeback");
    const won = new Set([...read<string[]>("bl:sol-won-variants", []), cur.variant]);
    write("bl:sol-won-variants", [...won]);
    if (GAMES.every((g) => won.has(g.value))) unlock("sol-triple-crown");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cur.won, game.deal]);

  // Send the rest home, one at a time.
  useEffect(() => {
    if (!finishing) return;
    const next = autoFinishStep(cur);
    if (!next) { setFinishing(false); return; }
    const id = setTimeout(() => dispatch({ type: "play", state: next }), FINISH_MS);
    return () => clearTimeout(id);
  }, [finishing, cur]);

  const undo = () => { setFinishing(false); setHint(null); dispatch({ type: "undo" }); };
  const ask = () => {
    const next = advise(cur, line.current, Math.random, 60, new Set(game.past.map(keyOf)));
    line.current = next?.line ?? line.current;
    setHint(next);
    setLost(!next);
  };
  const draw = () => { const next = drawStock(cur); if (next && !finishing) play(next); };

  // Clicking a card or a button leaves it focused, where Space would press it
  // again. It should draw, unless that's how somebody is getting around.
  const pointed = useRef(false);
  const keys = useRef<(e: KeyboardEvent) => void>(() => {});
  useEffect(() => {
    keys.current = (e) => {
      const key = e.key.toLowerCase();
      const on = e.target as HTMLElement;
      if (["tab", "enter"].includes(key) || key.startsWith("arrow")) pointed.current = false;
      if (key === " " && pointed.current && on.matches("button, a, input[type='checkbox']")) on.blur();
      else if (forThePage(e)) return;
      if ((e.metaKey || e.ctrlKey) && key === "z") { e.preventDefault(); undo(); return; }
      if (key === "u") undo();
      else if (key === "h" && !cur.won && !finishing) ask();
      else if (key === " " && (pointed.current || !on.closest("button, a"))) { e.preventDefault(); draw(); }
    };
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => keys.current(e);
    const onPoint = () => { pointed.current = true; };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onPoint);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onPoint);
    };
  }, []);

  const finishable = useMemo(() => canAutoFinish(cur), [cur]);
  const stuck = useMemo(() => cur.moves > 0 && looksStuck(cur), [cur]);
  const option = cur.variant === "spider" ? cur.suits : cur.draw;
  const again = () => deal(cur.variant, option, fair);

  return (
    <Play>
      <Bar>
        <Choice label="Game" options={GAMES} value={cur.variant} onChange={(v) => deal(v, 1, fair)} />
        {cur.variant === "klondike" && <Choice label="Cards from the stock" options={DRAWS} value={cur.draw} onChange={(n) => deal("klondike", n, fair)} />}
        {cur.variant === "spider" && <Choice label="Suits" options={SUITS} value={cur.suits} onChange={(n) => deal("spider", n, fair)} />}
        {cur.variant === "klondike" && (
          <label className={styles.check}>
            <input type="checkbox" checked={fair} onChange={(e) => { setFair(e.target.checked); write(FAIR_KEY, e.target.checked); if (cur.moves === 0) deal("klondike", cur.draw, e.target.checked); }} />
            Deals that can be won
          </label>
        )}
        <Button icon="again" onClick={again}>New deal</Button>
      </Bar>

      <Mat wide felt={felt} style={{ alignContent: "start" }}>
        <div className={styles.stage}>
          <Table state={cur} deal={game.deal} deck={deck} hint={hint?.idea ?? null} frozen={cur.won || finishing} onPlay={play} />
          {cur.won && (
            <>
              <Cascade key={game.deal} piles={cur.foundations} deck={deck} />
              <div className={styles.won} role="status">
                <h2>You won</h2>
                <p>{NAMES[mode]}. {clock(watch.ms)}, {cur.moves} moves{cur.jokerUsed ? ", with some help from the Joker" : ""}.</p>
                {(broke.time || broke.moves) && tally.won > 1 && <p>{broke.time && broke.moves ? "Your fastest, and in the fewest moves." : broke.time ? "Your fastest yet." : "Your fewest moves yet."}</p>}
                <Button kind="primary" onClick={again}>Deal again</Button>
              </div>
            </>
          )}
        </div>
      </Mat>

      <Side>
        <Panel>
          <Ledger rows={[["Time", clock(watch.ms)], ["Moves", cur.moves]]} />
          <div className={styles.tools}>
            <Button icon="undo" onClick={undo} disabled={game.past.length === 0 || cur.won || finishing}>Undo</Button>
            <Button onClick={ask} disabled={cur.won || finishing}>Hint</Button>
            <Button kind="quiet" onClick={() => { setHint(null); dispatch({ type: "undo", all: true }); }} disabled={game.past.length === 0 || cur.won || finishing}>Start this deal over</Button>
          </div>
          {finishable && !finishing && <Button kind="primary" icon="fast" onClick={() => setFinishing(true)}>Send the rest home</Button>}
          {hint && (
            <div className={styles.hint} role="status">
              <p>{say(cur, hint.idea)} {hint.idea.why}</p>
              {hint.line && <p>This deal can still be won from here.</p>}
              <Button onClick={() => { const next = follow(cur, hint.idea); if (next) play(next); }}>Do that</Button>
            </div>
          )}
          {!hint && (stuck || lost) && <p className={styles.hint} role="status">There&apos;s nothing useful left to move. Undo a few, or deal again.</p>}
        </Panel>
        <Panel title={NAMES[mode]}>
          <Ledger rows={[
            ["Won", tally.played ? `${tally.won} of ${tally.played}` : "–"],
            tally.run > 1 && ["In a row", tally.run],
            ["Best time", time.best ? clock(time.best) : "–"],
            ["Fewest moves", moves.best ?? "–"],
          ]} />
        </Panel>
        <GearPicker slot="deck" />
        <Panel>
          <SaveSlot<SavePayload>
            game="solitaire"
            getState={save}
            onLoad={(s) => {
              // One saved after the last move shouldn't count as a second win.
              if (s.cur.won) reported.current = game.deal + 1;
              counted.current = game.deal + 1;
              setFinishing(false);
              setHint(null);
              dispatch({ type: "load", save: s });
              watch.set(s.elapsed);
            }}
            validate={isSave}
          />
        </Panel>
      </Side>
    </Play>
  );
}

/** A hint as a sentence. */
function say(state: SolState, { from, to }: Idea): string {
  if (from === "stock" || to === "stock") return state.variant === "spider" ? "Deal another row." : "Turn over the next card.";
  const at = (loc: Loc) => (loc.zone === "waste" ? state.waste.at(-1) : loc.zone === "cell" ? state.cells[loc.i] : loc.zone === "tableau" ? state.tableau[loc.i][loc.index] : undefined);
  const card = cardName(at(from)!);
  if (to.zone === "foundation") return `Send the ${card} home.`;
  if (to.zone === "cell") return `Put the ${card} in a free cell.`;
  const under = to.zone === "tableau" ? state.tableau[to.i].at(-1) : undefined;
  return under ? `Move the ${card} onto the ${cardName(under)}.` : `Move the ${card} to the empty column.`;
}
