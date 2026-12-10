import Link from "next/link";
import { terminalHref } from "@/app/terminal/engine";
import styles from "./gameFrame.module.css";

// Shared chrome for a single game page: a back link to the Terminal's games/
// folder (the arcade room is no longer linked) and the
// title, with the game itself as children. Keeps every game page consistent
// and makes new ones trivial to add.
export default function GameFrame({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <main className={styles.frame}>
      <header className={styles.header}>
        <nav aria-label="Breadcrumb">
          <Link href={terminalHref("games")} className={styles.backLink}>
            ← Games
          </Link>
        </nav>
        <span className={styles.kicker}>Playable experiment</span>
        <h1 className={styles.title}>{title}</h1>
      </header>
      <div className={styles.content}>{children}</div>
    </main>
  );
}
