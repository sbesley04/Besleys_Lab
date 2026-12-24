import ArcadeHub from "./ArcadeHub";
import styles from "./arcade.module.css";
import GridText from "@/app/_components/eggs/GridText";

// Arcade hub: a game room you click around in (ArcadeHub → _room/GameRoom, a
// client component because the room has… residents, and a wallet). Still
// driven entirely by ./registry — a new game shows up in the drawer of the
// furniture matching its category, with no edits here.
export const metadata = {
  title: "Games",
  description: "Browser games, strategy challenges, card games, and interactive simulations from Besley’s Lab.",
};

export default function GamesPage() {
  return (
    <main className={styles.hubPage}>
      <header className={styles.hubHeader}>
        <span className={styles.hubKicker}>
          <GridText paper="Playable experiments" grid="Executable programs" />
        </span>
        <h1 className={styles.hubTitle}>
          <GridText paper="Arcade" grid="The Arcade Sector" />
        </h1>
        <p className={styles.hubIntro}>
          <GridText
            paper="Welcome to the game room. Win at anything in here and it pays zinc, which buys things for the room. Keep winning and it opens new decks, boards, and themes."
            grid="Programs available for execution. Select a sector and initialize a run."
          />
        </p>
      </header>

      <ArcadeHub />
    </main>
  );
}
