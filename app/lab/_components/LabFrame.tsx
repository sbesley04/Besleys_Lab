import Link from "next/link";
import Hint from "@/app/_components/Hint";
import NextPrev from "@/app/_components/NextPrev";
import { demos } from "../registry";
import styles from "../lab.module.css";

// Shared chrome for a demo: the way back, the title with its hint, the one line
// it's there to teach, and the demos either side. The bench itself is laid out
// with the games' table (app/games/_components/Play.tsx).

const RELATED: Record<string, { href: string; title: string }> = {
  "gradient-descent": { href: "/games/loss-surface-golf", title: "Play Loss-Surface Golf" },
  "lr-schedules": { href: "/games/loss-surface-golf", title: "Play Loss-Surface Golf" },
  bayes: { href: "/games/bayesian-detective", title: "Play Bayesian Detective" },
  "markov-blog": { href: "/blog", title: "Read the real blog" },
};

export default function LabFrame({ slug, title, takeaway, children }: {
  slug: string; title: string; takeaway: string; children: React.ReactNode;
}) {
  const index = demos.findIndex((demo) => demo.slug === slug);
  const beside = (offset: number) => {
    const demo = demos[(index + offset + demos.length) % demos.length];
    return { href: `/lab/${demo.slug}`, title: demo.title };
  };
  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <nav aria-label="Breadcrumb"><Link href="/terminal?dir=lab" className={styles.back}>← Lab</Link></nav>
        <Hint><h1 className={styles.title}>{title}</h1></Hint>
        <p className={styles.takeaway}>{takeaway}</p>
      </header>
      {children}
      {index >= 0 && <NextPrev previous={beside(-1)} next={beside(1)} crossLink={RELATED[slug]} label="Explore more labs" />}
    </main>
  );
}
