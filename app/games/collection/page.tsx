import GameFrame from "../_components/GameFrame";
import { ART_CREDITS } from "@/lib/artCredits";
import Collection from "./Collection";
import styles from "./collection.module.css";

// Everything winning opens up, and where the old pictures came from. Decks,
// boards, and themes come from lib/unlocks.ts; nothing is listed here by hand.
export const metadata = {
  title: "Collection",
  description: "The card decks, game boards, and site themes you can earn in the arcade, and the antique art they came from.",
};

export default function CollectionPage() {
  return (
    <GameFrame title="Collection">
      <Collection />
      <section className={styles.section} aria-labelledby="credits">
        <h2 id="credits" className={styles.sectionTitle}>Where the pictures came from</h2>
        <p className={styles.sectionNote}>
          The art is old, out of copyright, and shared by the museums and libraries that look after it.
        </p>
        <ul className={styles.credits}>
          {ART_CREDITS.map((c) => (
            <li key={c.href}>
              <a href={c.href} target="_blank" rel="noreferrer">{c.title}</a>
              <span>{c.by}, {c.when}</span>
              <small>{c.from}</small>
            </li>
          ))}
        </ul>
      </section>
    </GameFrame>
  );
}
