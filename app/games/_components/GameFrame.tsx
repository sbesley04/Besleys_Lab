import Link from "next/link";
import Hint from "@/app/_components/Hint";
import NextUnlock from "./NextUnlock";
import styles from "./gameFrame.module.css";

// Shared chrome for a game page: a way back to the arcade, the title with its
// hint (lib/hints.ts), and what the next win opens.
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
          <Link href="/games" className={styles.backLink}>
            ← Arcade
          </Link>
        </nav>
        <Hint><h1 className={styles.title}>{title}</h1></Hint>
        <NextUnlock />
      </header>
      <div className={styles.content}>{children}</div>
    </main>
  );
}
