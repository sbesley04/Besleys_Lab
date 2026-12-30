"use client";

import { useEffect, useState } from "react";
import { firstTime, postResult, recordPlayed, recordWin, unlock } from "@/lib/arcade";
import { useRecord } from "@/lib/useRecord";
import { Bar, Button, Choice, Ledger, Mat, Meter, Panel, Play, Side } from "../_components/Play";
import CopyLine from "../_components/CopyLine";
import { dailySeed, seededRng, todayString } from "../sudoku/engine";
import { CASES, DETECTIVE_MODES, chance, clueCost, initialBeliefs, makeCase, spread, updateBeliefs, type DetectiveCase, type DetectiveDifficulty } from "./engine";
import styles from "./detective.module.css";

// Buy evidence, watch the odds move, accuse one person. engine.ts writes the
// cases and does the arithmetic.

const MODES = (Object.keys(DETECTIVE_MODES) as DetectiveDifficulty[]).map((value) => ({
  value,
  label: { guided: "Guided", detective: "Detective", cold: "Cold case" }[value],
  title: { guided: "More to spend, and you're told how much each test can tell you", detective: "A fair budget", cold: "Less to spend, and the odds stay sealed until your second finding" }[value],
}));
const FILES = [
  { value: "new", label: "New case" },
  { value: "today", label: "Today's", title: "The same case for everyone today" },
  ...CASES.map((c, i) => ({ value: c.id, label: String(i + 1), title: `From the files: ${c.title}` })),
];
/** Nobody gets accused of a new case on a hunch. */
const NEEDED = 2;

const pct = (n: number) => (n > 0.995 && n < 1 ? "99%" : `${Math.round(n * 100)}%`);
const prettyDay = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString("en-US", { month: "long", day: "numeric" });

interface Score { cases: number; right: number; sure: number; run: number }
const NO_SCORE: Score = { cases: 0, right: 0, sure: 0, run: 0 };
const SCORE_KEY = "bl:detective";

function readScore(): Score {
  try {
    const s = JSON.parse(localStorage.getItem(SCORE_KEY) ?? "null");
    return s && typeof s.cases === "number" ? { ...NO_SCORE, ...s } : NO_SCORE;
  } catch {
    return NO_SCORE;
  }
}

function open(file: string): DetectiveCase {
  if (file === "new") return makeCase(Math.random);
  if (file === "today") return makeCase(seededRng(dailySeed(`case ${todayString()}`)), todayString());
  return CASES.find((c) => c.id === file)!;
}

export default function BayesianDetective() {
  const [file, setFile] = useState("new");
  const [mode, setMode] = useState<DetectiveDifficulty>("detective");
  // The first one is fixed so that the server and the browser agree on it.
  const [current, setCurrent] = useState<DetectiveCase>(() => makeCase(seededRng(0xca5e)));
  const [used, setUsed] = useState<string[]>([]);
  const [accused, setAccused] = useState<string | null>(null);
  const [score, setScore] = useState<Score>(NO_SCORE);
  const longest = useRecord("bayesian-detective", "in-a-row", "high");

  const rules = DETECTIVE_MODES[mode];
  const found = used.map((id) => current.clues.find((c) => c.id === id)!);
  const spent = found.reduce((sum, c) => sum + clueCost(c, mode), 0);
  const budget = rules.budget - spent;
  // The odds after each finding, starting with what you were told.
  const history = found.reduce((all, clue) => [...all, updateBeliefs(all.at(-1)!, clue)], [initialBeliefs(current)]);
  const now = history.at(-1)!;
  const before = history.at(-2);
  const sealed = mode === "cold" && used.length < 2 && !accused;
  const drawn = file === "new" || file === "today";
  const ready = !drawn || used.length >= NEEDED;
  const right = accused === current.culprit;
  const culprit = current.suspects.find((s) => s.id === current.culprit)!;

  function begin(nextFile = file, nextMode = mode) {
    setFile(nextFile);
    setMode(nextMode);
    setCurrent(open(nextFile));
    setUsed([]);
    setAccused(null);
  }

  useEffect(() => {
    recordPlayed("bayesian-detective");
    setScore(readScore());
    setCurrent(open("new"));
  }, []);

  function investigate(id: string) {
    const clue = current.clues.find((c) => c.id === id)!;
    if (accused || used.includes(id) || clueCost(clue, mode) > budget) return;
    setUsed([...used, id]);
  }

  function accuse(id: string) {
    if (accused || !ready) return;
    setAccused(id);
    const correct = id === current.culprit;
    const sure = now[id];
    // A case you've closed before proves nothing the second time, whatever the rules.
    const fresh = file === "new" || firstTime("bl:cases-closed", current.id);
    if (fresh && drawn) {
      const next = { cases: score.cases + 1, right: score.right + (correct ? 1 : 0), sure: score.sure + sure, run: correct ? score.run + 1 : 0 };
      setScore(next);
      longest.offer(next.run);
      try { localStorage.setItem(SCORE_KEY, JSON.stringify(next)); } catch { /* storage blocked */ }
    }
    if (!correct) return;
    if (fresh) recordWin("bayesian-detective", mode);
    if (budget >= 50) unlock("bayes-frugal");
    if (mode === "cold") unlock("bayes-cold");
    postResult({ game: "bayesian-detective", event: "win", mode: `${mode}-${drawn ? file : current.id}`, score: budget, moves: used.length, meta: { confidence: sure } });
  }

  const some = (n: number) => `${n} ${n === 1 ? "test" : "tests"}`;

  return (
    <Play>
      <Bar>
        <Choice label="Case" options={FILES} value={file} onChange={(f) => begin(f)} />
        <Choice label="Rules" options={MODES} value={mode} onChange={(m) => begin(file, m)} />
        {file !== "new" && <Button icon="again" onClick={() => begin()}>Reopen</Button>}
      </Bar>

      <Mat wide>
        <header className={styles.brief}>
          <h2>{current.title}</h2>
          <p>{current.setup}</p>
        </header>

        <ul className={styles.suspects} aria-label="Suspects">
          {current.suspects.map((s) => {
            const p = now[s.id];
            const move = before ? p - before[s.id] : 0;
            const verdict = accused && (s.id === current.culprit ? "guilty" : s.id === accused ? "wrong" : "cleared");
            return (
              <li key={s.id} className={styles.suspect} data-verdict={verdict || undefined}>
                <span className={styles.seal} aria-hidden>{s.name[0]}</span>
                <h3>{s.name}</h3>
                <p>{s.note}</p>
                <div className={styles.odds}>
                  <strong>{sealed ? "Sealed" : pct(p)}</strong>
                  {!sealed && before && Math.abs(move) >= 0.005 && <span data-up={move > 0 || undefined}>{move > 0 ? "up" : "down"} {Math.round(Math.abs(move) * 100)}</span>}
                </div>
                <div className={styles.bar} role="img" aria-label={sealed ? "Odds sealed" : `${pct(p)} likely`}>
                  {!sealed && <i style={{ transform: `scaleX(${p})` }} />}
                  {!sealed && before && <b style={{ left: `${before[s.id] * 100}%` }} />}
                </div>
                {verdict ? <span className={styles.stamp}>{verdict === "guilty" ? "Did it" : verdict === "wrong" ? "Innocent" : "Cleared"}</span>
                  : <Button onClick={() => accuse(s.id)} disabled={!ready} aria-label={`Accuse ${s.name}`}>Accuse</Button>}
              </li>
            );
          })}
        </ul>

        <ul className={styles.tests} aria-label="Tests">
          {current.clues.map((clue) => {
            const cost = clueCost(clue, mode);
            const done = used.includes(clue.id);
            const open = done || accused !== null;
            const tells = spread(clue);
            return (
              <li key={clue.id} data-done={done || undefined}>
                <button type="button" onClick={() => investigate(clue.id)} disabled={open || cost > budget}>
                  <strong>{clue.label}</strong>
                  <span>{done ? clue.finding : accused ? `Would have found: ${clue.finding[0].toLowerCase()}${clue.finding.slice(1)}` : cost > budget ? `Costs ${cost}. You have ${budget}.` : `Costs ${cost}`}</span>
                  {!open && rules.revealLikelihoods && <small>{tells > 5 ? "Could settle a lot" : tells > 2.5 ? "Would help" : "Won't tell you much"}</small>}
                </button>
              </li>
            );
          })}
        </ul>
      </Mat>

      <Side>
        {accused && (
          <Panel title={right ? "Case closed" : "The wrong person"}>
            <p className={styles.says} role="status">
              {right ? `It was ${culprit.name}. You were ${pct(now[accused])} sure, after ${some(used.length)}.`
                : `It was ${culprit.name}. You had them at ${pct(now[culprit.id])}${now[accused] > 0.6 ? ", and the evidence did point the other way. That happens" : ""}.`}
            </p>
            {file === "today" && <CopyLine line={`Detective, ${prettyDay(current.id)}: ${right ? "right" : "wrong"}, ${pct(now[accused])} sure after ${some(used.length)}.`} />}
            <Button kind="primary" onClick={() => begin("new")}>Next case</Button>
          </Panel>
        )}
        <Panel>
          <Ledger rows={[["Left to spend", budget], ["Tests bought", used.length]]} />
          <Meter label="Left to spend" value={budget / rules.budget} tone={budget < 25 ? "danger" : undefined} />
          {!accused && <p className={styles.says}>{!ready ? `Buy ${used.length === 0 ? "two tests" : "one more test"} before you accuse anyone.` : "You get one accusation."}</p>}
        </Panel>
        {found.length > 0 && !sealed && (
          <Panel title="How telling it was">
            <ol className={styles.log}>
              {found.map((clue, k) => (
                <li key={clue.id}>
                  <p>{clue.finding}</p>
                  <dl>
                    {current.suspects.map((s) => (
                      <div key={s.id}>
                        <dt>{s.name.split(" ")[0]}</dt>
                        <dd><i style={{ transform: `scaleX(${chance(clue, s.id)})` }} /></dd>
                        <dd>{pct(chance(clue, s.id))}</dd>
                        <dd>{pct(history[k + 1][s.id])}</dd>
                      </div>
                    ))}
                  </dl>
                </li>
              ))}
            </ol>
            <p className={styles.says}>The bar is how often you&apos;d find that if they had done it. The last figure is what it left their odds at.</p>
          </Panel>
        )}
        {score.cases > 0 && (
          <Panel title="Your record">
            <Ledger rows={[["Closed", `${score.right} of ${score.cases}`], ["You expected", Math.round(score.sure * 10) / 10], ["In a row", score.run], ["Longest run", longest.best ?? 0]]} />
          </Panel>
        )}
      </Side>
    </Play>
  );
}
