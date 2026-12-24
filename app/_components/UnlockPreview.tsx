import { boardById } from "@/lib/boards";
import { deckBack, deckById, deckSheet, sheetPosition } from "@/lib/decks";
import { THEMES, isThemeName } from "@/lib/themes";
import type { Unlock } from "@/lib/unlocks";
import styles from "./unlockPreview.module.css";

// A small picture of an unlock: a pair of cards, a board, or a strip of paint.
// The toast and the Collection page both use it.

/** Show these faces, in order, for as many as `faces` asks. King and queen
 *  first: they're where the decks differ most. */
const SHOW: [suit: number, rank: number][] = [[1, 13], [0, 12], [2, 11]];

export default function UnlockPreview({ unlock, faces = 1, hidden = false }: {
  unlock: Pick<Unlock, "kind" | "id">;
  faces?: number;
  /** Draw the shape and nothing else, for secrets. */
  hidden?: boolean;
}) {
  if (hidden) return <span className={`${styles.cards} ${styles.secret}`} aria-hidden><span className={styles.card}>?</span></span>;

  if (unlock.kind === "deck") {
    const { id } = deckById(unlock.id);
    return (
      <span className={styles.cards} aria-hidden>
        <span className={styles.card} style={{ backgroundImage: `url("${deckBack(id)}")` }} />
        {SHOW.slice(0, faces).map(([suit, rank]) => {
          const { x, y } = sheetPosition(suit, rank);
          return (
            <span
              key={`${suit}-${rank}`}
              className={`${styles.card} ${styles.cardFace}`}
              style={{ backgroundImage: `url("${deckSheet(id)}")`, backgroundPosition: `${x} ${y}` }}
            />
          );
        })}
      </span>
    );
  }

  if (unlock.kind === "theme") {
    const swatch = isThemeName(unlock.id) ? THEMES[unlock.id].swatch : [];
    return (
      <span className={styles.paint} aria-hidden>
        {swatch.map((colour) => <span key={colour} style={{ background: colour }} />)}
      </span>
    );
  }

  const { src } = boardById(unlock.kind, unlock.id);
  return (
    <span
      className={`${styles.board} ${unlock.kind === "tetris" ? styles.tall : ""}`}
      style={src ? { backgroundImage: `url("${src}")` } : undefined}
      aria-hidden
    />
  );
}
