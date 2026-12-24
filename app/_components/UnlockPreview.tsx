import { boardById } from "@/lib/boards";
import { deckBack, deckById, deckPreview } from "@/lib/decks";
import { THEMES, isThemeName } from "@/lib/themes";
import type { Unlock } from "@/lib/unlocks";
import styles from "./unlockPreview.module.css";

// A small picture of an unlock: a pair of cards, a board, or a strip of paint.
// The toast and the Collection page both use it.

export default function UnlockPreview({ unlock, faces = 1, hidden = false }: {
  unlock: Pick<Unlock, "kind" | "id">;
  /** Up to three: a king, a queen, and a jack, where the decks differ most. */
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
        {[0, 50, 100].slice(0, faces).map((x) => (
          <span
            key={x}
            className={`${styles.card} ${styles.cardFace}`}
            style={{ backgroundImage: `url("${deckPreview(id)}")`, backgroundPosition: `${x}% 0` }}
          />
        ))}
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
