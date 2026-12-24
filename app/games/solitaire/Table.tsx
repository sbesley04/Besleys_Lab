"use client";

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent as Press } from "react";
import Icon from "@/app/_components/Icon";
import type { Deck } from "@/lib/decks";
import PlayingCard, { CardBack, deckVars } from "../_components/PlayingCard";
import { bestPlace, drawStock, isJoker, move, pickUp, type Card, type Idea, type Loc, type SolState } from "./engine";
import styles from "./solitaire.module.css";

// The cards. Drag them, or click one to pick it up and click where it goes;
// double-click sends it somewhere sensible. Whatever changes, every card slides
// from where it was to where it is, so undo and hints animate like moves do.

const RANK_NAMES = ["Joker", "Ace", "2", "3", "4", "5", "6", "7", "8", "9", "10", "Jack", "Queen", "King"];
const SUIT_NAMES = ["spades", "hearts", "diamonds", "clubs"];
const DRAG_PX = 6;
const FLIP_MS = 460;

export const cardName = (c: Card) => (isJoker(c) ? "Joker" : `${RANK_NAMES[c.rank]} of ${SUIT_NAMES[c.suit]}`);
const sameLoc = (a: Loc, b: Loc) => JSON.stringify(a) === JSON.stringify(b);
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Drop zones carry `data-drop="tableau-3"`; this turns one back into a Loc. */
function parseDrop(value: string | undefined): Loc | null {
  const [zone, n] = (value ?? "").split("-");
  const i = Number(n);
  if (!n || !Number.isInteger(i)) return null;
  if (zone === "tableau") return { zone, i, index: 0 };
  return zone === "foundation" || zone === "cell" ? { zone, i } : null;
}

/** Long columns fan tighter so a 20-card Spider run doesn't run off the page. */
function fanFor(pile: Card[]): number {
  return Math.max(0.28, Math.min(0.42, 5 / Math.max(1, pile.filter((c) => c.faceUp).length)));
}

type Spot = { x: number; y: number };
interface Drag { from: Loc; ids: number[]; pointerId: number; x0: number; y0: number; active: boolean; nodes: HTMLElement[] }

export default function Table({ state, deal, deck, hint, frozen, onPlay }: {
  state: SolState;
  /** Changes with every new deal, so that the cards are dealt and not just there. */
  deal: number;
  deck: Deck;
  hint: Idea | null;
  frozen: boolean;
  onPlay: (next: SolState) => void;
}) {
  const [selected, setSelected] = useState<Loc | null>(null);
  const [turning, setTurning] = useState<ReadonlySet<number>>(() => new Set());
  const root = useRef<HTMLDivElement>(null);
  const nodes = useRef(new Map<number, HTMLElement>());
  const seen = useRef<{ deal: number; state: SolState; at: Map<number, Spot>; stock: Spot | null } | null>(null);
  const drag = useRef<Drag | null>(null);
  const quietUntil = useRef(0);

  // --- motion ------------------------------------------------------------------

  /** Where every card is, measured from the table so that scrolling is no matter. */
  function spots(): Map<number, Spot> {
    const base = root.current!.getBoundingClientRect();
    const at = new Map<number, Spot>();
    nodes.current.forEach((node, id) => {
      const r = node.getBoundingClientRect();
      at.set(id, { x: r.left - base.left, y: r.top - base.top });
    });
    return at;
  }

  function slide(from: (id: number) => Spot | undefined, to: Map<number, Spot>, options: (id: number) => KeyframeAnimationOptions) {
    if (calm()) return;
    to.forEach((end, id) => {
      const start = from(id);
      const node = nodes.current.get(id);
      if (!start || !node || Math.abs(start.x - end.x) + Math.abs(start.y - end.y) < 2) return;
      node.animate(
        [{ transform: `translate(${start.x - end.x}px, ${start.y - end.y}px)`, zIndex: 20 }, { transform: "none", zIndex: 20 }],
        { duration: 300, easing: "cubic-bezier(.2,.82,.22,1)", fill: "backwards", ...options(id) },
      );
    });
  }

  // Before paint, so a moved card never shows at the far end first.
  useLayoutEffect(() => {
    const before = seen.current;
    const at = spots();
    const stockNode = root.current!.querySelector<HTMLElement>("[data-stock]");
    const base = root.current!.getBoundingClientRect();
    const stock = stockNode ? { x: stockNode.getBoundingClientRect().left - base.left, y: stockNode.getBoundingClientRect().top - base.top } : null;
    seen.current = { deal, state, at, stock };
    if (!before || before.state === state) return;

    if (before.deal !== deal) {
      // A new deal comes off the stock, a card at a time across the columns.
      const order = new Map<number, number>();
      const depth = Math.max(...state.tableau.map((p) => p.length));
      for (let row = 0; row < depth; row++) for (const p of state.tableau) if (p[row]) order.set(p[row].id, order.size);
      const origin = stock ?? { x: base.width / 2, y: -40 };
      slide((id) => (order.has(id) ? origin : undefined), at, (id) => ({ duration: 340, delay: (order.get(id) ?? 0) * 13 }));
      return;
    }
    // A card with no last place was under the top of the stock.
    const fresh = [...at.keys()].filter((id) => !before.at.has(id));
    slide((id) => before.at.get(id) ?? stock ?? undefined, at, (id) => ({ delay: Math.max(0, fresh.indexOf(id)) * 28 }));

    const down = new Set([...before.state.tableau.flat(), ...before.state.stock].filter((c) => !c.faceUp).map((c) => c.id));
    const turned = [...state.tableau.flat(), ...state.waste].filter((c) => c.faceUp && down.has(c.id)).map((c) => c.id);
    if (turned.length === 0) return;
    setTurning(new Set(turned));
    const id = setTimeout(() => setTurning(new Set()), FLIP_MS);
    return () => clearTimeout(id);
  }, [state, deal]);

  // Whatever changed, nothing is in hand any more.
  useEffect(() => setSelected(null), [state, frozen]);

  // --- playing -----------------------------------------------------------------

  function play(next: SolState | null): boolean {
    if (!next) return false;
    onPlay(next);
    return true;
  }
  const latest = useRef({ state, play });
  latest.current = { state, play };

  function click(loc: Loc) {
    if (frozen) return;
    if (selected) {
      const to: Loc = loc.zone === "tableau" ? { ...loc, index: 0 } : loc;
      if (play(move(state, selected, to))) return;
      if (sameLoc(selected, loc)) return setSelected(null);
    }
    setSelected(pickUp(state, loc) ? loc : null);
  }

  /** An empty slot, a face-down card, or the open cloth under a column. */
  function clickSpace(to: Loc) {
    if (frozen || !selected) return;
    if (!play(move(state, selected, to))) setSelected(null);
  }

  function isHeld(loc: Loc): boolean {
    if (!selected) return false;
    if (selected.zone === "tableau" && loc.zone === "tableau") return selected.i === loc.i && loc.index >= selected.index;
    return sameLoc(selected, loc);
  }

  // --- dragging ----------------------------------------------------------------
  // The lifted cards follow the pointer through inline transforms, with no
  // renders on the way. A press that never travels stays a click.

  function press(e: Press, loc: Loc) {
    if (e.button !== 0 || !e.isPrimary || frozen) return;
    const group = pickUp(state, loc);
    if (group) drag.current = { from: loc, ids: group.map((c) => c.id), pointerId: e.pointerId, x0: e.clientX, y0: e.clientY, active: false, nodes: [] };
  }

  useEffect(() => {
    const letGo = (d: Drag) => d.nodes.forEach((n) => { n.style.transform = ""; delete n.dataset.dragging; });

    /** Every zone the card is over, the one under the pointer first. */
    function zonesUnder(x: number, y: number, lead: DOMRect): Loc[] {
      return [...root.current!.querySelectorAll<HTMLElement>("[data-drop]")]
        .map((zone) => {
          const r = zone.getBoundingClientRect();
          const inside = x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
          const over = Math.max(0, Math.min(r.right, lead.right) - Math.max(r.left, lead.left)) * Math.max(0, Math.min(r.bottom, lead.bottom) - Math.max(r.top, lead.top));
          return { loc: parseDrop(zone.dataset.drop), score: (inside ? 1e9 : 0) + over };
        })
        .filter((z): z is { loc: Loc; score: number } => z.loc !== null && z.score > 0)
        .sort((a, b) => b.score - a.score)
        .map((z) => z.loc);
    }

    function onMove(e: PointerEvent) {
      const d = drag.current;
      if (!d || e.pointerId !== d.pointerId) return;
      const [dx, dy] = [e.clientX - d.x0, e.clientY - d.y0];
      if (!d.active) {
        if (Math.hypot(dx, dy) < DRAG_PX) return;
        d.active = true;
        d.nodes = d.ids.map((id) => nodes.current.get(id)).filter((n): n is HTMLElement => !!n);
        for (const n of d.nodes) n.dataset.dragging = "true";
        setSelected(null);
      }
      for (const n of d.nodes) n.style.transform = `translate(${dx}px, ${dy}px)`;
    }

    function onUp(e: PointerEvent) {
      const d = drag.current;
      if (!d || e.pointerId !== d.pointerId) return;
      drag.current = null;
      if (!d.active) return;
      // The click that follows belongs to the drag, not the table.
      quietUntil.current = performance.now() + 300;
      const at = spots();
      const target = zonesUnder(e.clientX, e.clientY, d.nodes[0].getBoundingClientRect())
        .map((to) => move(latest.current.state, d.from, to)).find(Boolean);
      letGo(d);
      if (target) {
        // They set off from under the pointer.
        if (seen.current) for (const id of d.ids) seen.current.at.set(id, at.get(id)!);
        latest.current.play(target);
      } else {
        const home = spots();
        slide((id) => (d.ids.includes(id) ? at.get(id) : undefined), home, () => ({}));
      }
    }

    // Letting go outside the window must not leave a card stranded.
    function onCancel() {
      if (drag.current?.active) letGo(drag.current);
      drag.current = null;
    }
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
    window.addEventListener("blur", onCancel);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
      window.removeEventListener("blur", onCancel);
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setSelected(null); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // --- drawing -----------------------------------------------------------------

  const keep = (id: number) => (node: HTMLElement | null) => {
    if (node) nodes.current.set(id, node);
    else nodes.current.delete(id);
  };
  const tip = (loc: Loc | "stock") => {
    if (!hint) return undefined;
    const is = (h: Loc | "stock") => (h === "stock" || loc === "stock" ? h === loc : h.zone === loc.zone && (h.zone === "waste" || (loc.zone !== "waste" && h.i === loc.i)));
    const last = loc !== "stock" && loc.zone === "tableau" && loc.index === (state.tableau[loc.i].length || 1) - 1;
    if (hint.from !== "stock" && loc !== "stock" && hint.from.zone === "tableau" && loc.zone === "tableau" && hint.from.i === loc.i) return loc.index >= hint.from.index ? "from" : undefined;
    if (is(hint.from)) return "from";
    return is(hint.to) && (loc === "stock" || loc.zone !== "tableau" || last) ? "to" : undefined;
  };

  function face(c: Card, loc: Loc, className = "", style?: CSSProperties) {
    return (
      <button
        key={c.id}
        ref={keep(c.id)}
        type="button"
        className={`${styles.card} ${c.faceUp ? "" : styles.faceDown} ${isJoker(c) && c.faceUp ? styles.jokerCard : ""} ${isHeld(loc) ? styles.selected : ""} ${turning.has(c.id) ? styles.flipping : ""} ${className}`}
        style={style}
        data-hint={tip(loc)}
        tabIndex={c.faceUp ? 0 : -1}
        aria-disabled={!c.faceUp || undefined}
        aria-pressed={c.faceUp ? isHeld(loc) : undefined}
        aria-label={c.faceUp ? cardName(c) : "Face-down card"}
        onPointerDown={c.faceUp ? (e) => press(e, loc) : undefined}
        onClick={() => (c.faceUp ? click(loc) : loc.zone === "tableau" && clickSpace({ ...loc, index: 0 }))}
        onDoubleClick={() => { if (c.faceUp && !frozen) play(bestPlace(state, loc)); }}
      >
        {c.faceUp ? <PlayingCard suit={c.suit} rank={c.rank} /> : <CardBack />}
      </button>
    );
  }

  const spider = state.variant === "spider";
  const cols = state.tableau.length;
  const top = state.stock.at(-1);
  const left = spider ? Math.ceil(state.stock.length / 10) : state.stock.length;
  const fan = state.waste.slice(state.draw === 3 ? -3 : -1);
  const runs = state.foundations;
  const lastRun = spider ? runs.at(-1)?.[0] : undefined;

  return (
    <div
      ref={root}
      className={`${styles.table} ${spider ? styles.tableSpider : ""}`}
      style={{ ...deckVars(deck), "--cols": cols } as CSSProperties}
      onClickCapture={(e) => { if (performance.now() < quietUntil.current) { e.stopPropagation(); e.preventDefault(); } }}
    >
      <div className={styles.topRow}>
        {state.variant !== "freecell" && (
          <div className={styles.zone} data-stock style={{ gridColumn: 1 }}>
            {top ? (
              <button ref={keep(top.id)} type="button" className={`${styles.card} ${styles.faceDown} ${state.stock.length > 1 ? styles.stockStack : ""}`} data-hint={tip("stock")}
                onClick={() => !frozen && play(drawStock(state))} aria-label={spider ? `Stock: ${left} ${left === 1 ? "deal" : "deals"} left` : `Stock: ${left} ${left === 1 ? "card" : "cards"}`}>
                <CardBack />
                <span className={styles.count} aria-hidden>{spider ? `${left}×` : left}</span>
              </button>
            ) : spider ? <span className={styles.slot} role="img" aria-label="The stock is empty" /> : (
              <button type="button" className={styles.slot} data-hint={tip("stock")} onClick={() => !frozen && play(drawStock(state))} aria-label="Turn the waste pile over" disabled={state.waste.length === 0}><Icon name="again" /></button>
            )}
          </div>
        )}
        {state.variant === "klondike" && (
          <div className={styles.waste} style={{ gridColumn: "2 / span 2" }}>
            {fan.length === 0 && <span className={styles.slot} role="img" aria-label="The waste pile is empty" />}
            {fan.map((c, k) => {
              const style = { "--fan-i": k } as CSSProperties;
              return k === fan.length - 1 ? face(c, { zone: "waste" }, styles.fanCard, style)
                : <div key={c.id} ref={keep(c.id)} className={`${styles.card} ${styles.fanCard}`} style={style} aria-hidden><PlayingCard suit={c.suit} rank={c.rank} /></div>;
            })}
          </div>
        )}
        {state.cells.map((c, i) => (
          <div key={i} className={styles.zone} data-drop={`cell-${i}`} style={{ gridColumn: i + 1 }}>
            {c ? face(c, { zone: "cell", i }) : <button type="button" className={styles.slot} data-hint={tip({ zone: "cell", i })} onClick={() => clickSpace({ zone: "cell", i })} aria-label={`Free cell ${i + 1}`} />}
          </div>
        ))}
        {spider ? (
          <div className={styles.zone} style={{ gridColumn: cols }}>
            {lastRun ? (
              <div ref={keep(lastRun.id)} className={styles.card} role="img" aria-label={`${runs.length} of 8 runs complete`}>
                <PlayingCard suit={lastRun.suit} rank={lastRun.rank} />
                <span className={styles.count} aria-hidden>{runs.length}/8</span>
              </div>
            ) : <span className={styles.slot} role="img" aria-label="No runs finished yet, of 8">0/8</span>}
          </div>
        ) : runs.map((pile, i) => {
          const c = pile.at(-1);
          const loc: Loc = { zone: "foundation", i };
          return (
            <div key={i} className={styles.zone} data-drop={`foundation-${i}`} data-foundation style={{ gridColumn: cols - runs.length + i + 1 }}>
              {c ? face(c, loc) : <button type="button" className={styles.slot} data-hint={tip(loc)} onClick={() => clickSpace(loc)} aria-label={`Empty foundation ${i + 1}`}>A</button>}
            </div>
          );
        })}
      </div>

      <div className={styles.columns}>
        {state.tableau.map((pile, i) => {
          const loc = (index: number): Loc => ({ zone: "tableau", i, index });
          return (
            <div key={i} className={styles.pile} data-drop={`tableau-${i}`} style={{ "--fan": fanFor(pile) } as CSSProperties} onClick={(e) => { if (e.target === e.currentTarget) clickSpace(loc(0)); }}>
              {pile.length === 0 && <button type="button" className={styles.slot} data-hint={tip(loc(0))} onClick={() => clickSpace(loc(0))} aria-label={`Empty column ${i + 1}`} />}
              {pile.map((c, j) => face(c, loc(j), j === 0 ? "" : pile[j - 1].faceUp ? styles.stacked : styles.stackedTight))}
            </div>
          );
        })}
      </div>
    </div>
  );
}
