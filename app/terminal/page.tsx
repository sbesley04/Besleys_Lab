import { prisma } from "@/lib/prisma";
import { publishedIn } from "@/lib/postSpace";
import { GAME_CATEGORY_LABELS, GAME_CATEGORY_ORDER, games } from "@/app/games/registry";
import { demos } from "@/app/lab/registry";
import { buildTree, initialCwd } from "./engine";
import Terminal from "./Terminal";
import styles from "./terminal.module.css";

// The Terminal tab: Blog, Lab, Games and Library as folders in a paper
// console, plus a List view of the same links. The tree is built here on the
// server from the same sources as the old landing pages, so a new post, book,
// game or demo shows up without touching this file. ?path=games/cards opens
// the console in that folder (the item pages' back links use it).
export const metadata = {
  title: "Terminal",
  description: "Browse the blog, lab demos, games and library as folders.",
};

export const dynamic = "force-dynamic";

export default async function TerminalPage({
  searchParams,
}: {
  searchParams?: Promise<{ path?: string | string[] }>;
}) {
  const query = await searchParams;
  const [posts, books, bookcases] = await Promise.all([
    prisma.post
      .findMany({
        where: publishedIn("paper"),
        orderBy: { publishedAt: "desc" },
        select: { slug: true, title: true },
      })
      .catch(() => null),
    prisma.book
      .findMany({
        where: { published: true },
        orderBy: [{ bookcase: "asc" }, { shelf: "asc" }, { position: "asc" }],
        select: { slug: true, title: true, author: true, bookcase: true },
      })
      .catch(() => null),
    prisma.bookcase.findMany({ select: { idx: true, name: true } }).catch(() => []),
  ]);

  const tree = buildTree({
    posts,
    demos,
    games,
    gameCategories: GAME_CATEGORY_ORDER.map((key) => ({ key, label: GAME_CATEGORY_LABELS[key] })),
    books,
    bookcases,
  });
  const rawPath = Array.isArray(query?.path) ? query.path[0] : query?.path;

  return (
    <main className={styles.page}>
      <h1 className={styles.pageTitle}>Terminal</h1>
      <p className={styles.intro}>
        The blog, the lab, the arcade and the library, filed as folders. Click your way in, or type
        like it&rsquo;s 1983.
      </p>
      <Terminal tree={tree} initialPath={initialCwd(tree, rawPath)} />
    </main>
  );
}
