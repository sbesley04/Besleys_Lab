"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import styles from "./room.module.css";
import arcade from "../arcade.module.css";
import RoomScene, { VIEW_H, VIEW_W, type RoomState, type Station } from "./RoomScene";
import { Junimo, Sheep } from "./Residents";
import JoystickPad from "./JoystickPad";
import { GAME_CATEGORY_LABELS, games, type GameMeta } from "../registry";
import Icon from "@/app/_components/Icon";
import GridText from "@/app/_components/eggs/GridText";
import { nextTune, useJukebox } from "@/lib/jukebox";
import { useDeck } from "@/lib/useGear";
import { DEFAULT_NEON, MAX_NEON_CHARS } from "@/lib/wallet";
import { useWallet, walletAct } from "@/lib/walletClient";

// The arcade hub as a room you stand in. Each piece of furniture is a
// "station": the cabinets, the card table, the puzzle board, and the computer
// open a drawer of their games; the slot machine, the prize counter, and the
// frames on the wall are doors to their own pages. Hit areas are HTML
// buttons and links laid over the SVG in viewBox units turned into
// percentages, so they stay aligned at any size and keep real focus rings and
// labels.
//
// Things bought at the prize counter work here too: the lava lamp changes the
// light, the sign says what you tell it to, and the jukebox plays.

interface StationDef {
  id: Station;
  title: string;
  /** Handwritten tag in the room. */
  tag: string;
  gridTag: string;
  /** Hit box in viewBox units: x, y, w, h. */
  box: [number, number, number, number];
  /** Where the tag sits (viewBox units) and which way it leans. */
  tagAt: [number, number, number];
  categories?: GameMeta["category"][];
  href?: string;
  blurb: string;
}

export const STATIONS: StationDef[] = [
  {
    id: "arcade", title: "The cabinets", tag: "arcade classics", gridTag: "ARCADE.SYS",
    box: [462, 310, 284, 362], tagAt: [604, 712, -2], categories: ["arcade"],
    blurb: "Two coin-op cabinets humming against the wall. Quick games, high scores.",
  },
  {
    id: "collection", title: "Your collection", tag: "collection", gridTag: "ARCHIVE",
    box: [756, 196, 84, 176], tagAt: [812, 410, -1], href: "/games/collection",
    blurb: "Every deck, board, and theme, and how to earn the ones you haven't.",
  },
  {
    id: "logic", title: "The puzzle board", tag: "puzzles, pinned", gridTag: "LOGIC.BRD",
    box: [846, 244, 192, 146], tagAt: [942, 238, 2], categories: ["logic"],
    blurb: "Everything pinned to the cork is a problem somebody hasn't finished yet.",
  },
  {
    id: "sims", title: "The computer", tag: "simulations running", gridTag: "SIM.EXE",
    box: [824, 404, 256, 330], tagAt: [956, 776, -2], categories: ["simulations"],
    blurb: "Left running overnight. Populations evolve, gardens grow, tributes fall.",
  },
  {
    id: "cards", title: "The card table", tag: "card table", gridTag: "CARDS.DAT",
    box: [44, 700, 648, 278], tagAt: [150, 912, -4], categories: ["cards"],
    blurb: "Green felt, a few stacks of chips, and a deck that's seen things.",
  },
  {
    id: "prizes", title: "Prize counter", tag: "spend your zinc", gridTag: "EXCHANGE",
    box: [174, 206, 262, 490], tagAt: [292, 206, 9], href: "/games/prizes",
    blurb: "Trade zinc for things that change the room and the games.",
  },
  {
    id: "casino", title: "Slot machine", tag: "feeling lucky?", gridTag: "RNG.BET",
    box: [1252, 430, 274, 520], tagAt: [1492, 448, 4], href: "/games/casino",
    blurb: "Luck o' the Lab. Three reels, one payline, zinc is wild.",
  },
];

const LOGIC_GAMES = games.filter((g) => g.category === "logic").map((g) => g.slug);
const LS_EVENING = "bl:evening";

const pct = (v: number, of: number) => `${(v / of) * 100}%`;
const boxStyle = ([x, y, w, h]: StationDef["box"]) => ({
  left: pct(x, VIEW_W), top: pct(y, VIEW_H), width: pct(w, VIEW_W), height: pct(h, VIEW_H),
});

export default function GameRoom() {
  const { wallet } = useWallet();
  const deck = useDeck();
  const tune = useJukebox();
  const [hot, setHot] = useState<Station | null>(null);
  const [open, setOpen] = useState<Station | null>(null);
  const [editing, setEditing] = useState<"sign" | "stick" | null>(null);
  const [evening, setEvening] = useState(false);
  const [minutes, setMinutes] = useState<number | null>(null);
  const drawerRef = useRef<HTMLDivElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);

  const owned = useMemo(
    () => new Set(Object.entries(wallet?.owned ?? {}).filter(([, n]) => n > 0).map(([id]) => id)),
    [wallet],
  );

  // On a phone the room is wider than the screen; start looking at the middle.
  useEffect(() => {
    const el = scrollerRef.current;
    if (el && el.scrollWidth > el.clientWidth) el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
  }, []);

  // The lamp stays how it was left, and the clock tells the real time. Both
  // wait for the browser so the server's drawing matches the first one here.
  useEffect(() => {
    try {
      setEvening(localStorage.getItem(LS_EVENING) === "1");
    } catch { /* storage blocked: daytime */ }
    const tick = () => {
      const now = new Date();
      setMinutes(now.getHours() * 60 + now.getMinutes());
    };
    tick();
    const timer = setInterval(tick, 20_000);
    return () => clearInterval(timer);
  }, []);

  function toggleEvening() {
    const next = !evening;
    setEvening(next);
    try {
      localStorage.setItem(LS_EVENING, next ? "1" : "0");
    } catch { /* storage blocked */ }
  }

  const hasLamp = owned.has("lava-lamp");
  const state: RoomState = {
    owned,
    best: wallet?.best ?? {},
    deck: deck.id,
    neon: wallet?.neon ?? DEFAULT_NEON,
    gamesWon: Object.keys(wallet?.wins ?? {}).length,
    solved: LOGIC_GAMES.reduce((n, g) => n + (wallet?.wins[g] ?? 0), 0),
    evening: hasLamp && evening,
    minutes,
  };

  // --- the Junimo naps behind a random station, and moves when disturbed ----
  const [junimo, setJunimo] = useState<{ at: Station; left: number } | null>(null);
  const [junimoAwake, setJunimoAwake] = useState(false);
  const scurry = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    const napSpots = STATIONS.filter((s) => s.id !== "cards");
    const pick = napSpots[Math.floor(Math.random() * napSpots.length)];
    setJunimo({ at: pick.id, left: 20 + Math.random() * 60 });
    return () => {
      if (scurry.current) clearTimeout(scurry.current);
    };
  }, []);

  function disturb(id: Station) {
    setHot(id);
    if (!junimo || junimo.at !== id || junimoAwake) return;
    setJunimoAwake(true);
    scurry.current = setTimeout(() => {
      const others = STATIONS.filter((s) => s.id !== id && s.id !== "cards");
      const next = others[Math.floor(Math.random() * others.length)];
      setJunimo({ at: next.id, left: 20 + Math.random() * 60 });
      setJunimoAwake(false);
    }, 620);
  }

  // Bring whatever just opened into view once it has rendered.
  const reveal = () =>
    requestAnimationFrame(() => drawerRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }));

  function toggle(id: Station) {
    setEditing(null);
    setOpen((cur) => (cur === id ? null : id));
    reveal();
  }

  function edit(what: "sign" | "stick") {
    setOpen(null);
    setEditing((cur) => (cur === what ? null : what));
    reveal();
  }

  const openDef = STATIONS.find((s) => s.id === open) ?? null;
  const junimoDef = junimo ? STATIONS.find((s) => s.id === junimo.at) : null;

  return (
    <div className={styles.wrap}>
      <div className={styles.scroller} ref={scrollerRef}>
        <div className={styles.room} onMouseLeave={() => setHot(null)}>
          <RoomScene hot={hot ?? open} state={state} />

          {/* handwritten tags */}
          {STATIONS.map((s) => (
            <span
              key={`tag-${s.id}`}
              className={`${styles.tag} ${hot === s.id || open === s.id ? styles.tagHot : ""}`}
              style={{ left: pct(s.tagAt[0], VIEW_W), top: pct(s.tagAt[1], VIEW_H), rotate: `${s.tagAt[2]}deg` }}
              aria-hidden
            >
              <GridText paper={s.tag} grid={s.gridTag} />
            </span>
          ))}

          {junimo && junimoDef && (
            <span
              className={`${styles.junimoSpot} ${junimoAwake ? arcade.junimoAwake : ""}`}
              style={{
                left: `calc(${pct(junimoDef.box[0] + (junimoDef.box[2] * junimo.left) / 100, VIEW_W)} - 15px)`,
                top: `calc(${pct(junimoDef.box[1], VIEW_H)} - 16px)`,
              }}
              aria-hidden
            >
              <Junimo />
            </span>
          )}

          {/* hit areas */}
          {STATIONS.map((s) => {
            const count = s.categories ? games.filter((g) => s.categories!.includes(g.category)).length : 0;
            const common = {
              className: styles.hit,
              style: boxStyle(s.box),
              onMouseEnter: () => disturb(s.id),
              onFocus: () => disturb(s.id),
              onBlur: () => setHot(null),
            };
            return s.href ? (
              <Link key={s.id} href={s.href} {...common} aria-label={`${s.title}. ${s.blurb}`} />
            ) : (
              <button
                key={s.id}
                type="button"
                {...common}
                onClick={() => toggle(s.id)}
                aria-expanded={open === s.id}
                aria-controls="room-drawer"
                aria-label={`${s.title}: ${count} game${count === 1 ? "" : "s"}`}
              />
            );
          })}

          {/* things that do something where they stand */}
          {[492, 645].map((x) => (
            <button
              key={x} type="button" className={`${styles.hit} ${styles.small}`} style={boxStyle([x - 22, 442, 44, 44])}
              onClick={() => edit("stick")} aria-expanded={editing === "stick"} aria-label="A loose joystick"
            />
          ))}
          {hasLamp && (
            <button
              type="button" className={`${styles.hit} ${styles.small}`} style={boxStyle([834, 444, 40, 76])}
              onClick={toggleEvening} aria-pressed={evening} aria-label="Lava lamp: evening light"
            />
          )}
          {owned.has("neon-sign") && (
            <button
              type="button" className={styles.hit} style={boxStyle([474, 212, 262, 78])}
              onClick={() => edit("sign")} aria-expanded={editing === "sign"} aria-label="Neon sign: change what it says"
            />
          )}
          {owned.has("jukebox") && (
            <button type="button" className={styles.hit} style={boxStyle([1142, 482, 116, 212])} onClick={nextTune} aria-label={tune ? `Jukebox: playing ${tune.title}. Next.` : "Jukebox: play a tune"} />
          )}

          <div className={styles.sheepSpot}>
            <Sheep />
          </div>
        </div>
      </div>

      <div className={styles.under}>
        <p className={styles.hint}>
          <GridText
            paper="Every piece of furniture has something in it."
            grid="Select an object to enumerate its programs."
          />
        </p>
        <div className={styles.switches}>
          {hasLamp && (
            <button type="button" onClick={toggleEvening} aria-pressed={evening}><Icon name="lamp" /> Evening</button>
          )}
          {owned.has("neon-sign") && (
            <button type="button" onClick={() => edit("sign")} aria-expanded={editing === "sign"}><Icon name="pencil" /> Change the sign</button>
          )}
          {owned.has("jukebox") && (
            <button type="button" onClick={nextTune}><Icon name="note" /> {tune ? "Next tune" : "Play a tune"}</button>
          )}
        </div>
      </div>

      <div id="room-drawer" ref={drawerRef} className={styles.drawerAnchor}>
        {editing === "stick" && <JoystickPad onClose={() => setEditing(null)} />}
        {editing === "sign" && <SignForm text={state.neon} onDone={() => setEditing(null)} />}
        {openDef && openDef.categories && (
          <section className={`paper-card ${styles.drawer}`} aria-label={openDef.title}>
            <header className={styles.drawerHead}>
              <div>
                <span className={styles.drawerKicker}>
                  {openDef.categories.map((c) => GAME_CATEGORY_LABELS[c]).join(" · ")}
                </span>
                <h2 className={styles.drawerTitle}>{openDef.title}</h2>
                <p className={styles.drawerBlurb}>{openDef.blurb}</p>
              </div>
              <button type="button" className={styles.drawerClose} onClick={() => setOpen(null)} aria-label="Close">
                <Icon name="cross" size={18} />
              </button>
            </header>
            <div className={arcade.grid}>
              {games
                .filter((g) => openDef.categories!.includes(g.category))
                .map((game) => (
                  <Link key={game.slug} href={`/games/${game.slug}`} className={`paper-card ${arcade.card}`}>
                    <span className={arcade.cardTopline}>
                      <GridText paper="Play in browser" grid="Executable" />
                    </span>
                    <h3 className={arcade.cardTitle}>{game.title}</h3>
                    <p className={arcade.cardBlurb}>
                      <GridText paper={game.blurb} grid={game.gridBlurb} />
                    </p>
                    <Record best={state.best[game.slug]} wins={wallet?.wins[game.slug]} />
                    <span className={arcade.cardArrow} aria-hidden>→</span>
                  </Link>
                ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

/** What this visitor has done in a game, on its card. Nothing until there is something. */
function Record({ best, wins }: { best?: number; wins?: number }) {
  if (!best && !wins) return null;
  return (
    <span className={styles.cardStats}>
      {best ? <span>Best {best.toLocaleString("en-US")}</span> : null}
      {wins ? <span>Won {wins === 1 ? "once" : `${wins} times`}</span> : null}
    </span>
  );
}

function SignForm({ text, onDone }: { text: string; onDone: () => void }) {
  const [draft, setDraft] = useState(text);
  const [error, setError] = useState<string | null>(null);
  async function save(e: FormEvent) {
    e.preventDefault();
    const res = await walletAct({ type: "neon", text: draft });
    if (res.ok) onDone();
    else setError(res.error);
  }
  return (
    <form className={`paper-card ${styles.neonForm}`} onSubmit={save}>
      <label>
        The sign says
        <input value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={MAX_NEON_CHARS} autoFocus autoComplete="off" />
      </label>
      <button type="submit" className="button-primary">Light it up</button>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
