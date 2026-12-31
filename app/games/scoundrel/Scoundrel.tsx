"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { summonZote } from "@/app/_components/eggs/ZoteHeckler";
import Icon from "@/app/_components/Icon";
import type { IconName } from "@/app/_components/icons";
import { firstTime, postResult, recordPlayed, recordWin, unlock } from "@/lib/arcade";
import { useDeck, useFelt } from "@/lib/useGear";
import { forThePage } from "@/lib/useHeldKeys";
import { readKept, useKeep } from "@/lib/useKept";
import { useRecord } from "@/lib/useRecord";
import CopyLine from "../_components/CopyLine";
import GearPicker from "../_components/GearPicker";
import { Bar, Button, Choice, Ledger, Mat, Meter, Panel, Play, Side } from "../_components/Play";
import PlayingCard, { CardBack, deckVars } from "../_components/PlayingCard";
import SaveSlot from "../_components/SaveSlot";
import { RANK_GLYPHS, SUIT_GLYPHS, type Card } from "../solitaire/engine";
import { dailySeed, seededRng, todayString } from "../sudoku/engine";
import { DIFFICULTIES, cardKind, cardPower, createScoundrel, fleeRoom, monsterStrength, resolveCard, scoundrelScore, toCome, tonicHeal, type CombatChoice, type ScoundrelDifficulty, type ScoundrelState } from "./engine";
import styles from "./scoundrel.module.css";

// A dungeon in a deck of cards. The rules are in engine.ts. This lays out the
// room, says what each choice will cost before you make it, and what it cost.

const SUIT_NAMES = ["spades", "hearts", "diamonds", "clubs"];
const ICONS: Record<ReturnType<typeof cardKind>, IconName> = { monster: "skull", weapon: "swords", tonic: "flask" };
const RULES = (Object.keys(DIFFICULTIES) as ScoundrelDifficulty[]).map((value) => ({
  value, label: DIFFICULTIES[value].label,
  title: `You start with ${DIFFICULTIES[value].maxHealth} health`,
}));
const DUNGEONS = [{ value: "new", label: "New dungeon" }, { value: "today", label: "Today's", title: "The same cards for everyone today" }];

interface Run {
  state: ScoundrelState;
  /** Which card lies where. They keep their places as the others go. */
  slots: (number | null)[];
  /** What happened at each empty place. */
  left: (string | null)[];
  /** The date, on the daily one. */
  day?: string;
}

function begin(difficulty: ScoundrelDifficulty, day?: string, rng: () => number = day ? seededRng(dailySeed(`scoundrel ${day}`)) : Math.random): Run {
  const state = createScoundrel(rng, difficulty);
  return { state, slots: state.room.map((c) => c.id), left: [null, null, null, null], day };
}

/** Keep the cards that are still there where they were, and deal into the gaps. */
function lay(run: Run, state: ScoundrelState, note?: { slot: number; text: string }): Run {
  const dealt = state.roomsEntered !== run.state.roomsEntered || state.fledLastRoom !== run.state.fledLastRoom;
  const here = new Set(state.room.map((c) => c.id));
  const slots = run.slots.map((id) => (id !== null && here.has(id) ? id : null));
  const fresh = state.room.map((c) => c.id).filter((id) => !slots.includes(id));
  const left = dealt ? [null, null, null, null] : run.left.slice();
  if (note && !dealt) left[note.slot] = note.text;
  for (let i = 0; i < 4 && fresh.length; i++) if (slots[i] === null) slots[i] = fresh.shift()!;
  return { ...run, state, slots, left };
}

function outcome(before: ScoundrelState, after: ScoundrelState, card: Card): string {
  const change = after.health - before.health;
  if (cardKind(card) === "weapon") return `Armed: ${after.weapon}`;
  if (cardKind(card) === "tonic") return change > 0 ? `${change} healed` : "Poured away";
  return change < 0 ? `${-change} lost` : "Not a scratch";
}

const isScoundrelState = (v: unknown): v is ScoundrelState => {
  const s = v as ScoundrelState;
  return !!s && typeof s === "object" && Array.isArray(s.deck) && Array.isArray(s.room) && typeof s.health === "number" && s.difficulty in DIFFICULTIES && typeof s.tonicUsedThisRoom === "boolean";
};
const isRun = (v: unknown): v is Run => {
  const r = v as Run;
  return !!r && isScoundrelState(r.state) && Array.isArray(r.slots) && Array.isArray(r.left) && r.state.room.every((c) => r.slots.includes(c.id));
};

export default function Scoundrel() {
  const deck = useDeck();
  const felt = useFelt();
  const [run, setRun] = useState<Run>(() => begin("scoundrel", undefined, seededRng(0x5c0d)));
  const [ready, setReady] = useState(false);
  const [record, setRecord] = useState(false);
  const { state, day } = run;
  const rules = DIFFICULTIES[state.difficulty];
  const over = state.status !== "playing";
  const best = useRecord("scoundrel", state.difficulty, "high");
  const reported = useRef<ScoundrelState | null>(null);
  const left = useMemo(() => toCome(state), [state]);
  const remaining = state.deck.length + state.room.length;
  const canRun = !over && !state.fledLastRoom && state.room.length === 4;

  const start = (difficulty = state.difficulty, today = !!day) => { setRecord(false); setRun(begin(difficulty, today ? todayString() : undefined)); };

  useEffect(() => {
    recordPlayed("scoundrel");
    setRun(readKept("scoundrel", isRun) ?? begin("scoundrel"));
    setReady(true);
  }, []);
  useKeep("scoundrel", () => (!ready ? undefined : over || state.cleared + state.roomsEntered < 2 ? null : run));

  useEffect(() => {
    if (state.status === "playing" || reported.current === state) return;
    reported.current = state;
    if (state.status === "lost") {
      if (state.roomsEntered <= 3) summonZote("general"); // dying this early is exactly his business
      return;
    }
    // Today's dungeon counts the first time. After that you know what's coming.
    const counts = !day || firstTime("bl:scoundrel-daily", day);
    if (counts) recordWin("scoundrel", state.difficulty);
    unlock("scd-escape");
    if (state.difficulty === "damned") unlock("scd-damned");
    postResult({ game: "scoundrel", event: "win", mode: state.difficulty, score: scoundrelScore(state), moves: state.cleared, meta: { damage: state.damageTaken, rooms: state.roomsEntered, daily: !!day } });
    setRecord(counts && best.offer(scoundrelScore(state)));
  }, [state, day, best]);

  function face(card: Card, choice: CombatChoice) {
    const next = resolveCard(state, card.id, choice);
    if (next !== state) setRun(lay(run, next, { slot: run.slots.indexOf(card.id), text: outcome(state, next, card) }));
  }
  const flee = () => { if (canRun) setRun(lay({ ...run, slots: [null, null, null, null] }, fleeRoom(state))); };

  const keys = useRef<(e: KeyboardEvent) => void>(() => {});
  useEffect(() => {
    keys.current = (e) => {
      if (forThePage(e) || over) return;
      const n = Number(e.code.replace("Digit", "")) - 1;
      const card = state.room.find((c) => c.id === run.slots[n]);
      if (card) { e.preventDefault(); face(card, e.shiftKey || state.weapon === 0 ? "bare" : "weapon"); }
      else if (e.key.toLowerCase() === "r") flee();
    };
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => keys.current(e);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const points = scoundrelScore(state);

  return (
    <Play>
      <Bar>
        <Choice label="Dungeon" options={DUNGEONS} value={day ? "today" : "new"} onChange={(v) => start(state.difficulty, v === "today")} />
        <Choice label="Difficulty" options={RULES} value={state.difficulty} onChange={(d) => start(d)} />
        <Button icon="again" onClick={() => start()}>Start over</Button>
      </Bar>

      <Mat wide felt={felt}>
        <div className={styles.depth} role="img" aria-label={`${44 - remaining} of 44 cards behind you`}>
          {Array.from({ length: 44 }, (_, i) => <i key={i} data-done={i < 44 - remaining || undefined} />)}
        </div>
        <div className={styles.vitals}>
          <span>Health <b>{Math.max(0, state.health)}</b></span><span>Weapon <b>{state.weapon || "none"}</b></span>
          <Button onClick={flee} disabled={!canRun}>Run</Button>
        </div>
        <div className={styles.table}>
          <ol className={styles.room} style={deckVars(deck)} aria-label={`Room ${state.roomsEntered}`}>
            {run.slots.map((id, i) => {
              const card = state.room.find((c) => c.id === id);
              return (
                <li key={i} className={styles.slot}>
                  {card ? <Fight key={card.id} card={card} state={state} place={i} onFace={(choice) => face(card, choice)} />
                    : <div className={styles.gone}><span>{run.left[i]}</span></div>}
                </li>
              );
            })}
          </ol>
          {over && (
            <div className={styles.end} role="status">
              <h2>{state.status === "won" ? "You got out" : `You died in room ${state.roomsEntered}`}</h2>
              <p>{state.status === "won" ? `${points} points, with ${state.health} health to spare.${record ? " Your best yet." : ""}` : `${state.monstersDefeated} monsters down, ${remaining} cards to go.`}</p>
              {day && <CopyLine line={`Scoundrel, ${new Date(`${day}T12:00:00`).toLocaleDateString("en-US", { month: "long", day: "numeric" })}: ${state.status === "won" ? `out with ${state.health} health, ${points} points` : `died in room ${state.roomsEntered}, ${remaining} cards short`}.`} />}
              <Button kind="primary" onClick={() => start(state.difficulty, false)}>Go down again</Button>
            </div>
          )}
        </div>
      </Mat>

      <Side>
        <div className={styles.beside}><Panel>
          <Ledger rows={[["Health", `${Math.max(0, state.health)} of ${rules.maxHealth}`]]} />
          <Meter label="Health" value={state.health / rules.maxHealth} tone={state.health <= rules.maxHealth * 0.3 ? "danger" : undefined} />
          <Ledger rows={[["Weapon", state.weapon || "None"]]} />
          <Meter label="Weapon" value={state.weapon / 10} />
          <Button onClick={flee} disabled={!canRun}>Run</Button>
          {!over && !canRun && <p className={styles.says}>{state.fledLastRoom ? "You ran from the last one. You have to face this." : "You've started. You can't run now."}</p>}
        </Panel></div>
        <Panel title="Still to come">
          <Ledger rows={[
            ["Monsters", left.monsters ? `${left.monsters}, up to ${left.worst}` : "None"],
            ["Weapons", left.weapons ? `${left.weapons}, up to ${left.sharpest}` : "None"],
            ["Tonics", left.tonics || "None"],
          ]} />
        </Panel>
        <Panel>
          <Ledger rows={[["Room", state.roomsEntered], ["Best escape", best.best ?? "–"]]} />
        </Panel>
        <GearPicker slot="deck" />
        <Panel>
          <SaveSlot<ScoundrelState> game="scoundrel" getState={() => state} validate={isScoundrelState}
            onLoad={(s) => { if (s.status !== "playing") reported.current = s; setRun({ state: s, slots: [0, 1, 2, 3].map((i) => s.room[i]?.id ?? null), left: [null, null, null, null] }); }} />
        </Panel>
      </Side>
    </Play>
  );
}

function Fight({ card, state, place, onFace }: { card: Card; state: ScoundrelState; place: number; onFace: (choice: CombatChoice) => void }) {
  const kind = cardKind(card);
  const name = `${RANK_GLYPHS[card.rank]} of ${SUIT_NAMES[card.suit]}`;
  const over = state.status !== "playing";
  const strength = kind === "monster" ? monsterStrength(state, card) : cardPower(card);
  const armed = Math.max(0, strength - state.weapon);
  const heal = tonicHeal(state, card);
  const cost = (n: number) => (n === 0 ? "no damage" : n >= state.health ? "you die" : `lose ${n}`);

  return (
    <>
      <div className={styles.card} style={{ animationDelay: `${place * 60}ms` }} role="img" aria-label={`${name}, a ${kind}, strength ${strength}`}>
        <div className={styles.front}><PlayingCard suit={card.suit} rank={card.rank} /></div>
        <div className={styles.behind}><CardBack /></div>
      </div>
      <p className={styles.tag} aria-hidden><Icon name={ICONS[kind]} /><strong>{strength}</strong> {SUIT_GLYPHS[card.suit]} {kind}</p>
      <div className={styles.acts}>
        {kind === "monster" ? (
          <>
            <Button disabled={over || state.weapon === 0} onClick={() => onFace("weapon")} data-fatal={(state.weapon > 0 && armed >= state.health) || undefined} aria-label={`Fight the ${name} with your weapon: ${cost(armed)}`}>
              <span>Weapon</span> <small>{state.weapon ? cost(armed) : "none"}</small>
            </Button>
            <Button disabled={over} onClick={() => onFace("bare")} data-fatal={strength >= state.health || undefined} aria-label={`Fight the ${name} bare-handed: ${cost(strength)}`}>
              <span>Bare hands</span> <small>{cost(strength)}</small>
            </Button>
          </>
        ) : kind === "weapon" ? (
          <Button disabled={over} onClick={() => onFace("weapon")} aria-label={`Take the ${name} as your weapon`}><span>Take it</span> <small>{state.weapon ? `${state.weapon} to ${strength}` : `strength ${strength}`}</small></Button>
        ) : (
          <Button disabled={over} onClick={() => onFace("weapon")} aria-label={`Use the ${name}: ${heal ? `heal ${heal}` : "no effect"}`}><span>{heal ? "Drink" : "Pour away"}</span> <small>{heal ? `heal ${heal}` : state.tonicUsedThisRoom ? "one a room" : "you're well"}</small></Button>
        )}
      </div>
    </>
  );
}
