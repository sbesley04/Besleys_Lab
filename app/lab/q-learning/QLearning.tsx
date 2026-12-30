"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import styles from "../lab.module.css";
import { Bar, Button, Choice, Dock, Ledger, Mat, Panel, Play, Side, Slider } from "@/app/games/_components/Play";
import { unlock } from "@/lib/arcade";
import { useDemoVisit } from "../_components/useDemoVisit";
import Exercises from "../_components/Exercises";
import Plot, { Line } from "../_components/Plot";
import Transport from "../_components/Transport";
import { SERIES } from "../_components/plot";
import Room, { standable } from "./Room";
import { ROOMS, blank, learn, newRobot, plan, shortest, success, type Cell, type Habits, type Method, type RoomName } from "./engine";

// A robot learning a room by falling in things. The floor shows what it thinks
// of each square, which starts out as nothing at all.

const PLACES: { value: RoomName | "own"; label: string }[] = [
  { value: "rooms", label: "Rooms" }, { value: "cliff", label: "Cliff" }, { value: "flags", label: "Two flags" }, { value: "own", label: "Yours" },
];
const TOOLS: { value: Cell | "S"; label: string }[] = [
  { value: "#", label: "Wall" }, { value: "X", label: "Pit" }, { value: "G", label: "Flag" }, { value: ".", label: "Floor" }, { value: "S", label: "Start" },
];
const NAME: Record<Method, string> = { q: "Q-learning", sarsa: "SARSA" };
const OPEN: Habits = { method: "q", explore: 0.15, rate: 0.5, patience: 0.95, slip: 0 };

export default function QLearning() {
  useDemoVisit("q-learning");
  const [place, setPlace] = useState<RoomName | "own">("rooms");
  const [room, setRoom] = useState<typeof ROOMS.rooms | ReturnType<typeof blank>>(ROOMS.rooms);
  const [habits, setHabits] = useState(OPEN);
  const [robot, setRobot] = useState(() => newRobot(ROOMS.rooms));
  const [running, setRunning] = useState(false);
  const [fast, setFast] = useState(0);
  const [every, setEvery] = useState(false);
  const [tool, setTool] = useState<Cell | "S">("#");
  /** What the other method settled on in this room. */
  const [rival, setRival] = useState<{ method: Method; path: number[] } | null>(null);

  // The dice are rolled outside the state updater, which React may run twice.
  const now = useRef({ robot, room, habits });
  useEffect(() => { now.current = { robot, room, habits }; });
  const go = (limit: { steps?: number; tries?: number }) => {
    const n = now.current;
    const next = learn(n.robot, n.room, n.habits, Math.random, limit);
    now.current = { ...n, robot: next };
    setRobot(next);
  };
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => go({ steps: fast ? 40 : 1 }), fast ? 50 : 140);
    return () => clearInterval(id);
  }, [running, fast]);

  const mind = useMemo(() => plan(robot, room), [robot, room]);
  const fewest = useMemo(() => shortest(room), [room]);
  const there = mind.end === "G";
  const steps = mind.path.length - 1;
  const rate = success(robot);

  useEffect(() => { if (there && robot.count >= 20) unlock("lab-policy"); }, [there, robot.count]);

  const restart = (r = room) => { setRobot(newRobot(r)); };
  const move = (p: RoomName | "own") => {
    const r = p === "own" ? blank() : ROOMS[p];
    // A new room gets a new robot, and a new robot starts out on Q-learning. SARSA
    // left on from the cliff makes the big flag mostly a matter of luck.
    setPlace(p); setRoom(r); setRival(null); setRunning(false); setHabits({ ...habits, method: "q" }); restart(r);
  };
  const swap = (method: Method) => {
    if (method === habits.method) return;
    if (there) setRival({ method: habits.method, path: mind.path });
    setHabits({ ...habits, method });
    restart();
  };
  /** Change a square. What it has learned stays, so you can watch it catch up. */
  const paint = (s: number) => {
    if (tool === "S" ? !standable(room, s) : s === room.start) return;
    const next = tool === "S" ? { ...room, start: s } : { ...room, cells: room.cells.map((c, i) => (i === s ? tool : c)) };
    setPlace("own"); setRoom(next); setRival(null);
    if (tool === "S" || !standable(next, robot.at)) setRobot({ ...robot, at: next.start, next: null, trail: [next.start], reward: 0 });
  };

  const say = fewest === null ? "There's no way to the flag from here."
    : robot.count === 0 && robot.trail.length === 1 ? "It has no map and no idea. Every arrow will be something it found out."
    : there && rival && rival.path.length !== mind.path.length ? `${NAME[habits.method]} takes ${steps} steps, ${NAME[rival.method]} took ${rival.path.length - 1}. The dotted line is the other one.`
    : there && steps === fewest ? `It knows the way: ${steps} steps, and there's no shorter one.`
    : there ? `It gets there in ${steps} steps. ${fewest} would do.`
    : mind.end === "g" ? "It found the little flag and it's happy with that."
    : robot.count < 3 ? "It's falling in things. Every fall is written down."
    : "It has reached some of the room and is still working out the rest.";

  const averaged = useMemo(() => {
    const t = robot.tries;
    const each = Math.max(1, Math.floor(t.length / 160));
    const out: [number, number][] = [];
    for (let i = 0; i < t.length; i += each) { const near = t.slice(Math.max(0, i - 12), i + 13); out.push([robot.count - t.length + i + 1, near.reduce((n, x) => n + x.reward, 0) / near.length]); }
    return out;
  }, [robot.tries, robot.count]);
  const set = (h: Partial<Habits>) => setHabits({ ...habits, ...h });

  return (
    <Play>
      <Bar>
        <Choice label="Room" options={PLACES} value={place} onChange={move} />
        <Transport running={running} onRun={() => setRunning(!running)} onStep={() => go({ steps: 1 })} onReset={() => { setRunning(false); restart(); }} />
      </Bar>
      <Mat wide caption={say}>
        <Room room={room} robot={robot} plan={there || mind.end === "g" ? mind.path : null} rival={rival?.path ?? null} every={every} walking={running && !fast} onPaint={paint} />
        <Dock>
          <p>{say}</p>
          <Button kind="primary" icon={running ? "pause" : "play"} onClick={() => setRunning(!running)}>{running ? "Pause" : "Run"}</Button>
        </Dock>
      </Mat>
      <Side>
        <Panel>
          <Choice label="Speed" show options={[{ value: 0, label: "Walk" }, { value: 1, label: "Rush" }]} value={fast} onChange={setFast} />
          <Choice label="Learns by" options={[{ value: "q", label: "Q-learning", title: "Plans as if it will always do its best from here on" }, { value: "sarsa", label: "SARSA", title: "Plans for what it will really do, wandering included" }]} value={habits.method} onChange={swap} />
          <Slider label="Wandering, ε" value={habits.explore} show={`${Math.round(habits.explore * 100)}%`} min={0} max={1} step={0.05} onChange={(explore) => set({ explore })} />
          <Slider label="Learning rate, α" value={habits.rate} show={habits.rate.toFixed(2)} min={0.05} max={1} step={0.05} onChange={(r) => set({ rate: r })} />
          <Slider label="Patience, γ" value={habits.patience} show={habits.patience.toFixed(2)} min={0.5} max={1} step={0.01} onChange={(patience) => set({ patience })} />
          <Slider label="Slippery floor" value={habits.slip} show={habits.slip === 0 ? "dry" : `${Math.round(habits.slip * 100)}%`} min={0} max={0.4} step={0.05} onChange={(slip) => set({ slip })} />
        </Panel>
        <Panel title="How it's going">
          <Plot domain={[0, Math.max(40, robot.count)]} range={[Math.min(-1.6, ...averaged.map(([, v]) => v * 1.05)), 1.1]} ratio={0.5} xTicks={4} yTicks={3} label="Reward for each try, averaged over the ones around it">
            {(s) => <Line scale={s} points={averaged} color={SERIES.blue} />}
          </Plot>
          <Ledger rows={[["Tries", robot.count], ["Reached the flag lately", robot.count ? `${Math.round(rate * 100)}%` : ""]]} />
          <div className={styles.transport}><Button icon="fast" onClick={() => go({ tries: 100 })}>100 tries</Button></div>
          <label className={styles.check}><input type="checkbox" checked={every} onChange={(e) => setEvery(e.target.checked)} />Show what it thinks of every move</label>
        </Panel>
        <Panel title="Rebuild the room">
          <Choice label="Put down" options={TOOLS} value={tool} onChange={setTool} />
        </Panel>
        <Exercises slug="q-learning" items={[
          { id: "learn", ask: "Train it until it knows the way through Rooms.", done: place === "rooms" && there,
            shows: "The shading spread backwards from the flag. The square beside it got good first, then the one beside that, and nobody ever told it where to go." },
          { id: "cliff", ask: "On Cliff, train it one way, then switch how it learns and train it again.",
            done: place === "cliff" && there && rival !== null && robot.count >= 100 && (habits.method === "sarsa" ? steps > rival.path.length - 1 : steps < rival.path.length - 1),
            shows: "Q-learning walks the edge, because it plans as if it will never put a foot wrong. SARSA knows it sometimes does, and leaves room." },
          { id: "flags", ask: "On Two flags it settles for the little one. Get it to find the big one.", done: place === "flags" && there,
            shows: "It had something good, so it stopped looking. Wandering costs it at first, and it's the only way to learn that there was better." },
        ]} />
      </Side>
    </Play>
  );
}
