import { prisma } from "@/lib/prisma";
import { PUBLIC_POSTS } from "@/lib/posts";
import { buildTree } from "./tree";
import Terminal from "./Terminal";
import styles from "./terminal.module.css";

// The way into the blog, lab, games, and library. /blog and /lab redirect here
// (next.config.js); their individual pages, the game room, and the bookshelf
// are untouched. Which folder and which view are open lives in the URL, so
// every state can be linked to and the first screen is server-rendered.
export const metadata = {
  title: "Terminal",
  description: "Browse the blog, machine-learning lab, games, and library from a terminal, or as a plain list.",
};

export const dynamic = "force-dynamic";

export default async function TerminalPage() {
  const [posts, books] = await Promise.all([
    prisma.post
      .findMany({
        where: PUBLIC_POSTS,
        orderBy: { publishedAt: "desc" },
        select: { slug: true, title: true, excerpt: true, publishedAt: true },
      })
      .catch(() => null),
    prisma.book
      .findMany({
        where: { published: true },
        orderBy: { title: "asc" },
        select: { slug: true, title: true, author: true },
      })
      .catch(() => null),
  ]);

  return (
    <main className={styles.page}>
      <Terminal tree={buildTree(posts, books)} />
    </main>
  );
}
