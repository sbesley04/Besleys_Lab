import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { GRID_LOGS_PATH, publishedIn } from "@/lib/postSpace";
import GridText from "@/app/_components/eggs/GridText";
import styles from "@/app/blog/blog.module.css";

// The hidden blog: posts whose space is "grid". Linked only from the Konami
// space's menu and HUD, kept out of the sitemap, and marked noindex. Anyone
// with the URL can read it (Grid mode is a client-side skin, not a lock), so
// "hidden" means unlisted, not private.
export const metadata = {
  title: "Logs",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function GridLogsIndex() {
  const posts = await prisma.post
    .findMany({
      where: publishedIn("grid"),
      orderBy: { publishedAt: "desc" },
      select: { slug: true, title: true, excerpt: true, publishedAt: true },
    })
    .catch(() => null);

  return (
    <main className={styles.page}>
      <h1 className={styles.pageTitle}>
        <GridText paper="Logs" grid="System logs" />
      </h1>
      <p className={styles.intro}>
        <GridText
          paper="Notes that only surface on the other side of the Konami code."
          grid="Transmissions recorded inside the Grid. They don't exist on the paper side."
        />
      </p>

      {posts === null ? (
        <div className={`paper-card ${styles.statusCard}`} role="status">
          <p>The log archive could not be read just now. Try again in a moment.</p>
        </div>
      ) : posts.length === 0 ? (
        <div className={`paper-card ${styles.statusCard}`}>
          <p>No logs recorded yet. The first transmission is still being written.</p>
        </div>
      ) : (
        <ul className={styles.postList}>
          {posts.map((post) => (
            <li key={post.slug} className={styles.postItem}>
              <Link
                href={`${GRID_LOGS_PATH}/${post.slug}`}
                className={`paper-card ${styles.postCard} ${styles.postCardNoImage}`}
              >
                <div className={styles.postContent}>
                  <h2 className={styles.postTitle}>{post.title}</h2>
                  {post.publishedAt && (
                    <p className={styles.postMeta}>
                      <time dateTime={post.publishedAt.toISOString()}>
                        {post.publishedAt.toLocaleDateString(undefined, {
                          year: "numeric",
                          month: "long",
                          day: "numeric",
                        })}
                      </time>
                    </p>
                  )}
                  {post.excerpt && <p className={styles.excerpt}>{post.excerpt}</p>}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
