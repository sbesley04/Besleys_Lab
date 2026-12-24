import type { CSSProperties } from "react";
import { deckBack, deckSheet, sheetPosition, type Deck } from "@/lib/decks";
import styles from "./playingCard.module.css";

// A printed card face, for any card game. Put deckVars(deck) on the table once
// and every card on it is dealt from that deck; swapping decks repaints the
// lot without touching a single card.

export const RANKS = ["Joker", "A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
export const SUITS = ["♠", "♥", "♦", "♣"];

/** The deck as CSS variables, for the element that holds the cards. */
export function deckVars(deck: Deck): CSSProperties {
  return {
    "--deck-sheet": `url("${deckSheet(deck.id)}")`,
    "--deck-back": `url("${deckBack(deck.id)}")`,
    "--deck-paper": deck.ink.paper,
    "--deck-red": deck.ink.red,
    "--deck-black": deck.ink.black,
  } as CSSProperties;
}

/** Fills whatever card-shaped box it's in. Purely visual: name the card on the
 *  button around it. Rank 0 is the joker. */
export default function PlayingCard({ suit, rank }: { suit: number; rank: number }) {
  if (rank === 0) {
    return (
      <span className={`${styles.face} ${styles.joker}`} aria-hidden>
        <span className={styles.index}><span>Joker</span></span>
      </span>
    );
  }
  const { x, y } = sheetPosition(suit, rank);
  return (
    <span className={styles.face} style={{ backgroundPosition: `${x} ${y}` }} aria-hidden>
      {/* On a phone the printed corner is about eight pixels tall. This larger
          one covers it, and only shows on cards too narrow to read. */}
      <span className={`${styles.index} ${suit === 1 || suit === 2 ? styles.red : ""}`}>
        <span>{RANKS[rank]}</span>
        <span>{SUITS[suit]}</span>
      </span>
    </span>
  );
}

export function CardBack() {
  return <span className={styles.back} aria-hidden />;
}
