import GridSwitch from "@/app/_components/eggs/GridSwitch";
import { prisma } from "@/lib/prisma";
import { BACKROOM_POSTS } from "@/lib/posts";
import { renderMarkdown } from "@/lib/markdown";
import styles from "./backroom.module.css";

// The other blog. It opens only on the Grid, nothing on the paper site links to
// it, and it reads differently on purpose: no index and no article pages, just
// one running log, newest first, with a permalink per entry. Written from the
// normal post form with the blog set to "Back room".
//
// Tucked away, not private: the posts are in the page's payload for anyone who
// looks. Don't publish anything here that needs to stay secret.
export const metadata = { title: "Back room", robots: { index: false, follow: false } };

export const dynamic = "force-dynamic";

export default async function BackroomPage() {
  const posts = await prisma.post
    .findMany({
      where: BACKROOM_POSTS,
      orderBy: [{ publishedAt: "desc" }, { slug: "asc" }],
      select: { slug: true, title: true, body: true, publishedAt: true },
    })
    .catch(() => null);

  return (
    <GridSwitch
      paper={
        <main className="system-page">
          <h1 className={styles.shutTitle}>This door is shut</h1>
          <p className={styles.shutText}>It only opens from the other side.</p>
        </main>
      }
      grid={
        <main className={styles.room}>
          <header className={styles.header}>
            <p className={styles.kicker}>~/back_room · unlisted</p>
            <h1 className={styles.title}>Back room</h1>
          </header>

          {posts === null ? (
            <p className={styles.empty}>Signal lost. Try again in a moment.</p>
          ) : posts.length === 0 ? (
            <p className={styles.empty}>Nothing logged yet.</p>
          ) : (
            <ol className={styles.log}>
              {posts.map((post, i) => (
                <li key={post.slug} id={post.slug} className={styles.entry}>
                  <p className={styles.stamp}>
                    <a href={`#${post.slug}`}>LOG {String(posts.length - i).padStart(3, "0")}</a>
                    {post.publishedAt && (
                      <time dateTime={post.publishedAt.toISOString()}>
                        {post.publishedAt.toISOString().slice(0, 16).replace("T", " ")}
                      </time>
                    )}
                  </p>
                  <h2 className={styles.entryTitle}>{post.title}</h2>
                  <div className="prose" dangerouslySetInnerHTML={{ __html: renderMarkdown(post.body) }} />
                </li>
              ))}
            </ol>
          )}
        </main>
      }
    />
  );
}
