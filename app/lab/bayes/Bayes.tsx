"use client";

import { useMemo, useState } from "react";
import styles from "../lab.module.css";
import { Bar, Button, Choice, Dock, Ledger, Mat, Panel, Play, Side, Slider } from "@/app/games/_components/Play";
import { useDemoVisit } from "../_components/useDemoVisit";
import Exercises from "../_components/Exercises";
import Plot, { Line } from "../_components/Plot";
import { SERIES, power } from "../_components/plot";
import Crowd, { PEOPLE } from "./Crowd";
import { CASES, afterNegative, afterPositives, crowd, howCommon, percent, tenths, weight, type Test } from "./engine";

// Guess, then count. The formula never appears: it's only people.

const MOST = 4;
const number = (n: number) => n.toLocaleString("en-US");
const people = (n: number) => `${number(n)} ${n === 1 ? "person" : "people"}`;

export default function Bayes() {
  useDemoVisit("bayes");
  const [which, setWhich] = useState(CASES[0].key);
  const [common, setCommon] = useState(CASES[0].common);
  const [test, setTest] = useState<Test>({ catches: CASES[0].catches, clears: CASES[0].clears });
  /** Rounds of testing so far. */
  const [times, setTimes] = useState(0);
  const [guess, setGuess] = useState(50);
  /** What they said before they saw. */
  const [said, setSaid] = useState<number | null>(null);

  const setup = CASES.find((c) => c.key === which)!;
  const sick = Math.round(PEOPLE * common);
  const left = useMemo(() => (times === 0 ? null : crowd(PEOPLE, common, test, times)), [common, test, times]);
  const chance = afterPositives(common, test, times);
  const curve = (n: number) => Array.from({ length: 81 }, (_, i) => { const e = -3 + (i / 80) * 3; return [e, afterPositives(Math.min(0.999, 10 ** e), test, n)] as const; });
  const sameTest = test.catches === setup.catches && test.clears === setup.clears;

  const pick = (key: string) => {
    const c = CASES.find((x) => x.key === key)!;
    setWhich(key); setCommon(c.common); setTest({ catches: c.catches, clears: c.clears }); setTimes(0); setSaid(null);
  };
  const go = () => { if (times === 0) setSaid(guess); setTimes(times + 1); };

  const total = left ? left.sick + left.well : PEOPLE;
  const say = left === null ? `${number(PEOPLE)} people, and ${sick === 1 ? "one is" : `${number(sick)} are`} sick. You're one of the crowd, and you test positive. How worried should you be?`
    : total === 0 ? "Nobody in ten thousand tests positive that many times."
    : times === 1 ? `${people(total)} tested positive, and ${left.sick === 0 ? "none" : number(left.sick)} of them ${left.sick === 1 ? "is" : "are"} sick. ${said === null ? "" : `You said ${said}%. It's ${percent(chance)}.`}`
    : `${people(total)} positive ${times === 2 ? "twice" : `${times} times`} running. Now it's ${percent(chance)}.`;
  const next = times === 0 ? "Test everyone" : "Test these again";

  return (
    <Play>
      <Bar>
        <Choice label="Case" options={CASES.map((c) => ({ value: c.key, label: c.name }))} value={which} onChange={pick} />
        <div className={styles.transport}>
          <Button kind="primary" icon={times === 0 ? "play" : "step"} disabled={times >= MOST || total === 0} onClick={go}>{next}</Button>
          <Button kind="quiet" icon="again" disabled={times === 0} onClick={() => { setTimes(0); setSaid(null); }}>Start over</Button>
        </div>
      </Bar>
      <Mat wide caption={say}>
        <Crowd sick={sick} left={left} label={say} />
        <Dock>
          <p>{say}</p>
          <Button kind="primary" disabled={times >= MOST || total === 0} onClick={go}>{next}</Button>
        </Dock>
      </Mat>
      <Side>
        <Panel title={times === 0 ? "Before you look" : "If you test positive"}>
          {times === 0
            ? <Slider label="Your guess: the chance you're sick" value={guess} show={`${guess}%`} min={0} max={100} step={1} onChange={setGuess} />
            : <Ledger rows={[
              said !== null && ["You guessed", `${said}%`],
              [times === 1 ? "The chance you're sick" : `After ${times} positives`, percent(chance)],
              ["After one negative instead", percent(afterNegative(common, test))],
            ]} />}
          <p className={styles.small}><i className={styles.dab} style={{ background: SERIES.rust }} />Sick&ensp;<i className={styles.dab} style={{ background: SERIES.blue }} />Healthy</p>
        </Panel>
        <Panel title="The disease and the test">
          <Slider label="How common it is" value={Math.log10(common)} show={howCommon(common)} min={-3} max={-0.18} step={0.02} onChange={(e) => setCommon(Math.max(0.001, Number((10 ** e).toPrecision(2))))} />
          <Slider label="Of the sick, it catches" value={test.catches * 100} show={tenths(test.catches)} min={50} max={99.9} step={0.1} onChange={(v) => setTest({ ...test, catches: v / 100 })} />
          <Slider label="Of the healthy, it clears" value={test.clears * 100} show={tenths(test.clears)} min={50} max={99.9} step={0.1} onChange={(v) => setTest({ ...test, clears: v / 100 })} />
        </Panel>
        {times > 0 && (
          <Panel title="The same test, on everyone else">
            <Plot domain={[-3, 0]} range={[0, 1]} ratio={0.62} xTicks={3} yTicks={3} xFormat={(e) => (e === 0 ? "all" : `1 in ${power(-e)}`)} yFormat={(v) => `${Math.round(v * 100)}%`}
              yLabel="Chance you're sick" xLabel="How common it is" label="The chance a positive is right, by how common the disease is"
              over={(s) => <circle cx={s.x(Math.log10(common))} cy={s.y(chance)} r={6} style={{ fill: SERIES.rust }} />}>
              {(s) => (
                <>
                  {times > 1 && <Line scale={s} points={curve(1)} color={SERIES.rust} width={1.4} opacity={0.45} />}
                  <Line scale={s} points={curve(times)} color={SERIES.rust} width={2.6} />
                </>
              )}
            </Plot>
            <p className={styles.small}>Every positive multiplies the odds by {weight(test) >= 100 ? Math.round(weight(test)) : weight(test).toFixed(1)}, whatever they were.</p>
          </Panel>
        )}
        <Exercises slug="bayes" items={[
          { id: "guess", ask: "Set a guess, then test everyone.", done: said !== null,
            shows: "Most people guess high. The test is hardly ever wrong about one person, but nearly everybody is healthy, and a few mistakes in a crowd that size outnumber the sick." },
          { id: "again", ask: "On Rare, get past 90% sure.", done: which === "rare" && sameTest && common === setup.common && times > 1 && chance > 0.9,
            shows: "The answer to the first test became the starting point for the second. That's all updating is. It does count on the two tests going wrong for different reasons." },
          { id: "prior", ask: "On any case but Has symptoms, make one positive mean better than even odds. Leave the test alone.", done: which !== "symptoms" && sameTest && times === 1 && common !== setup.common && chance > 0.5,
            shows: "Same test, different crowd. It's why a doctor asks about symptoms first: whoever has them comes from a crowd where it's common." },
        ]} />
      </Side>
    </Play>
  );
}
