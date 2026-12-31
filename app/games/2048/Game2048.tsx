"use client";

import { useEffect, useReducer, useRef, useState, type CSSProperties } from "react";
import { Bar, Button, Choice, Ledger, Mat, Pad, Panel, Plate, Play, Side, Veil } from "../_components/Play";
import SaveSlot from "../_components/SaveSlot";
import Icon from "@/app/_components/Icon";
import type { IconName } from "@/app/_components/icons";
import { unlock, recordPlayed, recordScore, recordWin } from "@/lib/arcade";
import { forThePage } from "@/lib/useHeldKeys";
import { useRecord } from "@/lib/useRecord";
import { useSwipe } from "@/lib/useSwipe";
import { summonZote } from "@/app/_components/eggs/ZoteHeckler";
import { SIZE, reducer, sizeOf, type Dir, type GameState, type Tile } from "./engine";
import styles from "./game2048.module.css";

// 2048, as a set of stamps. The rules are in engine.ts, which also keeps track
// of which stamp went where, so each one can slide to its new place.

const KEY_DIR: Record<string, Dir> = {
  ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down",
  a: "left", d: "right", w: "up", s: "down",
};
const SIZES = [
  { value: 4, label: "4 × 4", title: "The usual" },
  { value: 5, label: "5 × 5", title: "Room to plan, and worth less" },
] as const;

/** What's engraved on each stamp. They get grander. */
const ENGRAVED: Record<number, IconName> = {
  2: "sprout", 4: "flower", 8: "fruit", 16: "feather", 32: "fish", 64: "duck",
  128: "hare", 256: "sheep", 512: "elephant", 1024: "comet", 2048: "crown",
};

const BLANK: GameState = { board: Array<number>(SIZE * SIZE).fill(0), score: 0, status: "playing", won: false };
/** Where the best score was kept before there was one place for them all. */
const OLD_BEST = "bl:2048-best";

export default function Game2048() {
  // The board is random, so it's dealt after mount and not on the server.
  const [state, dispatch] = useReducer(reducer, BLANK);
  const stateRef = useRef(state);
  stateRef.current = state;
  const boardRef = useRef<HTMLDivElement>(null);
  const size = sizeOf(state.board);
  const best = useRecord("2048", String(size), "high", size === SIZE);
  // Set by the move that makes 2048, cleared by pressing on.
  const [reached, setReached] = useState(false);

  const dealt = useRef(false);
  useEffect(() => {
    if (dealt.current) return;
    dealt.current = true;
    dispatch({ type: "START" });
    recordPlayed("2048");
  }, []);

  const { offer } = best;
  useEffect(() => {
    try {
      const old = Number(localStorage.getItem(OLD_BEST));
      if (old > 0 && size === SIZE) offer(old);
    } catch { /* storage blocked */ }
  }, [offer, size]);

  const before = useRef(state);
  useEffect(() => {
    const was = before.current;
    before.current = state;
    if (was === state) return;
    if (state.score > 0) offer(state.score);
    const classic = size === SIZE;
    if (classic && state.board.includes(2048)) unlock("g2048-namesake");
    if (classic && state.board.includes(4096)) unlock("g2048-overachiever");
    // The merge that makes the first one, once per board.
    if (state.won && !was.won && state.moveCount === (was.moveCount ?? 0) + 1 && was.board.length === state.board.length) {
      recordWin("2048", classic ? undefined : "roomy");
      setReached(true);
    }
    if (state.status === "over" && was.status !== "over") {
      if (classic) recordScore("2048", state.score);
      if (state.score < 400) summonZote("score");
    }
  }, [state, size, offer]);

  const deal = (n: number = size) => { setReached(false); dispatch({ type: "START", size: n }); };
  const slide = (dir: Dir) => { if (!reached) dispatch({ type: "MOVE", dir }); };
  const undo = () => { setReached(false); dispatch({ type: "UNDO" }); };

  const act = useRef({ slide, undo });
  act.current = { slide, undo };
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key.toLowerCase() === "z" && (e.metaKey || e.ctrlKey) && !e.shiftKey) {
        e.preventDefault();
        act.current.undo();
        return;
      }
      if (forThePage(e)) return;
      const dir = KEY_DIR[e.key] ?? KEY_DIR[e.key.toLowerCase()];
      if (dir) {
        e.preventDefault();
        act.current.slide(dir);
      } else if (e.key.toLowerCase() === "u") act.current.undo();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  useSwipe(boardRef, slide, { min: 24, once: true });

  const undos = state.undos ?? 0;
  const canUndo = undos > 0 && (state.past?.length ?? 0) > 0;
  const top = Math.max(...state.board);

  return (
    <Play>
      <Bar>
        <Choice label="Board" options={SIZES} value={size as 4 | 5} onChange={deal} />
        <Button icon="undo" onClick={undo} disabled={!canUndo}>Undo ({undos} left)</Button>
        <Button icon="again" onClick={() => deal()}>New game</Button>
      </Bar>

      <Mat>
        <div className={styles.size}>
          <Plate>
            <div
              ref={boardRef}
              className={styles.board}
              style={{ "--n": size } as CSSProperties}
              role="img"
              aria-label={`2048 board, score ${state.score}${state.status === "over" ? ", game over" : ""}. ${rows(state.board, size)}`}
            >
              {state.board.map((_, i) => <span key={`s${i}`} className={styles.slot} style={place(i, size)} />)}
              {[...(state.tiles ?? [])].sort((a, b) => a.id - b.id).map((t) => <Stamp key={t.id} tile={t} size={size} move={state.moveCount ?? 0} />)}
            </div>
            {reached && (
              <Veil title="2048" note="That's the one. The board is still good for more.">
                <Button kind="primary" onClick={() => setReached(false)}>Keep going</Button>
                <Button onClick={() => deal()}>New game</Button>
              </Veil>
            )}
            {!reached && state.status === "over" && (
              <Veil title="No moves left" note={`You got to ${top}, for ${state.score.toLocaleString()} points.`}>
                {canUndo && <Button icon="undo" onClick={undo}>Take that back</Button>}
                <Button kind="primary" onClick={() => deal()}>Play again</Button>
              </Veil>
            )}
          </Plate>
        </div>
        <Pad label="Slide the tiles" verb="Slide" onPress={slide} />
      </Mat>

      <Side>
        <Panel>
          <Ledger rows={[
            ["Score", state.score.toLocaleString()],
            ["Best", Math.max(best.best ?? 0, state.score).toLocaleString()],
            ["Highest stamp", top || "–"],
            ["Moves", state.moveCount ?? 0],
          ]} />
        </Panel>
        <Panel>
          <SaveSlot<GameState>
            game="2048"
            getState={() => stateRef.current}
            onLoad={(s) => { setReached(false); dispatch({ type: "LOAD", state: s }); }}
            validate={(s): s is GameState => {
              const saved = (s as GameState | null)?.board;
              return Array.isArray(saved) && (saved.length === 16 || saved.length === 25);
            }}
          />
        </Panel>
      </Side>
    </Play>
  );
}

const place = (cell: number, size: number) => ({ "--r": Math.floor(cell / size), "--c": cell % size }) as CSSProperties;
const rows = (board: number[], size: number) =>
  Array.from({ length: size }, (_, r) => `Row ${r + 1}: ${board.slice(r * size, (r + 1) * size).map((v) => v || "empty").join(", ")}`).join(". ");

function Stamp({ tile, size, move }: { tile: Tile; size: number; move: number }) {
  const { v, cell, gone } = tile;
  const state = gone ? styles.gone : tile.merged === move && move > 0 ? styles.merged : tile.born === move ? styles.born : "";
  return (
    <div className={`${styles.tile} ${styles[v > 2048 ? "vbig" : `v${v}`]} ${state}`} style={place(cell, size)}>
      {/* Keyed by the merge, so doubling twice in a row presses twice. */}
      <div key={tile.merged ?? 0}><Icon name={ENGRAVED[v] ?? "infinity"} /><b>{v}</b></div>
    </div>
  );
}
