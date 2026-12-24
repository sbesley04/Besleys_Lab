"use client";

import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { useSheet, type Inks } from "@/lib/useSheet";
import type { SimResult } from "./engine";
import { VIEW, drawLand, drawScene, marksFor, spread, type Piece, type Scene } from "./drawArena";
import styles from "./hungerGames.module.css";

// The map, one turn at a time. Going forward a turn, the pieces walk to where
// they went; anything else puts them straight there.

function sceneAt(result: SimResult, turn: number, marks: Map<string, string>, yours: string | null, picked: string | null, big: number): Scene {
  const snapshot = result.snapshots[turn];
  const fell = new Set(snapshot.deaths);
  const here = snapshot.players.filter((p) => p.alive || fell.has(p.name));
  const pieces: Piece[] = spread(here.map((p) => ({
    name: p.name, mark: marks.get(p.name) ?? "?", x: p.x, y: p.y, alive: p.alive, health: p.health,
    fell: fell.has(p.name), yours: p.name === yours, picked: p.name === picked, named: snapshot.aliveCount <= 6,
  })), 24 * big);
  const bonds: [string, string][] = [];
  here.forEach((a, i) => here.slice(i + 1).forEach((b) => { if (a.ally !== null && a.ally === b.ally) bonds.push([a.name, b.name]); }));
  const fights = here.flatMap((p) => p.events.filter((e) => e.about && ["attacked_win", "betrayed_win", "defended"].includes(e.tag)).map((e): [string, string] => [p.name, e.about!]));
  const graves = result.snapshots.slice(0, turn).flatMap((s) => s.players.filter((p) => s.deaths.includes(p.name)));
  return { snapshot, params: result.params, pieces, bonds, fights, graves, big };
}

export default function ArenaMap({ result, turn, pace, yours, picked, onPick }: {
  result: SimResult;
  turn: number;
  /** Milliseconds a turn is on screen, so a walk never outlasts it. */
  pace: number;
  yours: string | null;
  picked: string | null;
  onPick: (name: string | null) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const land = useRef<{ key: string; arena: unknown; sheet: HTMLCanvasElement } | null>(null);
  const marks = useMemo(() => marksFor(result.placements.map((p) => p.name).sort()), [result]);
  const [big, setBig] = useState(1);
  useEffect(() => {
    const phone = matchMedia("(max-width: 520px)");
    const size = () => setBig(phone.matches ? 1.5 : 1);
    size();
    phone.addEventListener("change", size);
    return () => phone.removeEventListener("change", size);
  }, []);
  const scene = useMemo(() => sceneAt(result, turn, marks, yours, picked, big), [result, turn, marks, yours, picked, big]);
  const shown = useRef<Scene>(scene);
  const walking = useWalk(scene, shown, turn, pace, () => paint());

  const paint = useSheet(canvas, VIEW, VIEW, (ctx, inks: Inks) => {
    const scale = ctx.getTransform().a;
    const key = `${scale}|${inks.paper}|${inks.ink}|${inks.warm}|${inks.grid}`;
    if (land.current?.key !== key || land.current.arena !== result.arena) land.current = { key, arena: result.arena, sheet: drawLand(result.arena, inks, scale) };
    drawScene(ctx, inks, land.current.sheet, walking.current ? shown.current : scene);
  });

  function pick(e: React.PointerEvent<HTMLCanvasElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    const [x, y] = [((e.clientX - box.left) / box.width) * VIEW, ((e.clientY - box.top) / box.height) * VIEW];
    const near = scene.pieces.map((p) => ({ name: p.name, d: Math.hypot(p.x - x, p.y - y) })).sort((a, b) => a.d - b.d)[0];
    onPick(near && near.d < 30 * big && near.name !== picked ? near.name : null);
  }

  const { snapshot } = scene;
  return (
    <canvas ref={canvas} className={styles.map} role="img" onPointerDown={pick}
      aria-label={`The arena at turn ${turn}: ${snapshot.aliveCount} left${snapshot.safeRadius < 64 ? `, and the ${result.params.borderDisaster} closing in` : ""}`} />
  );
}

/** Walks the pieces from the last turn's places to this one's. */
function useWalk(scene: Scene, shown: RefObject<Scene>, turn: number, pace: number, paint: () => void) {
  const walking = useRef(false);
  const last = useRef(turn);
  const draw = useRef(paint);
  useEffect(() => { draw.current = paint; });
  useEffect(() => {
    const from = new Map(shown.current.pieces.map((p) => [p.name, p]));
    const step = turn - last.current === 1 && !matchMedia("(prefers-reduced-motion: reduce)").matches;
    last.current = turn;
    if (!step) { walking.current = false; shown.current = scene; draw.current(); return; }
    const takes = Math.min(420, pace * 0.7);
    const began = performance.now();
    let frame = 0;
    walking.current = true;
    const go = (now: number) => {
      const t = Math.min(1, Math.max(0, now - began) / takes);
      const k = t * t * (3 - 2 * t);
      shown.current = { ...scene, pieces: scene.pieces.map((p) => { const a = from.get(p.name) ?? p; return { ...p, x: a.x + (p.x - a.x) * k, y: a.y + (p.y - a.y) * k }; }) };
      walking.current = t < 1;
      draw.current();
      if (t < 1) frame = requestAnimationFrame(go);
    };
    // Before the browser shows the new turn, so nobody jumps ahead and back.
    go(began);
    return () => { cancelAnimationFrame(frame); walking.current = false; };
  }, [scene, turn, pace, shown]);
  return walking;
}
