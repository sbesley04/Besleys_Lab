import Link from "next/link";
import NextPrev from "@/app/_components/NextPrev";
import Image from "next/image";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { PUBLIC_POSTS } from "@/lib/posts";
import { getSession } from "@/lib/session";
import { isStaff } from "@/lib/validation";
import { renderMarkdown } from "@/lib/markdown";
import { shareCard } from "@/lib/share";
import type { Metadata } from "next";
import { isExternalImage } from "@/lib/images";
import { cache } from "react";
import styles from "../blog.module.css";

// Single post. Renders stored markdown to HTML on the server. Visitors only
// see published posts; signed-in staff can preview drafts (with a badge).
export const dynamic = "force-dynamic";

const getPost = cache((slug: string) =>
  prisma.post.findUnique({ where: { slug } }).catch(() => null),
);

const isPublic = (post: { published: boolean; channel: string }) =>
  post.published && post.channel === PUBLIC_POSTS.channel;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPost(slug);
  if (!post || !isPublic(post)) return { title: "Post" };
  return {
    title: post.title,
    description: post.excerpt ?? undefined,
    authors: [{ name: "Samuel Besley" }],
    openGraph: {
      ...shareCard("blog", post.slug, post.title),
      type: "article",
      ...(post.publishedAt ? { publishedTime: post.publishedAt.toISOString() } : {}),
      ...(post.coverImage ? { images: [{ url: post.coverImage }] } : {}),
    },
  };
}

export default async function PostPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  // On a DB error, fall through to notFound() rather than crashing the page.
  const post = await getPost(slug);
  if (!post) notFound();

  // Drafts and back-room posts have no public page here; staff can preview them.
  if (!isPublic(post)) {
    const session = await getSession();
    if (!isStaff(session?.user?.role)) notFound();
  }

  // A slug tie-breaker keeps adjacency stable when timestamps match.
  const published = isPublic(post) ? await prisma.post.findMany({
    where: PUBLIC_POSTS,
    orderBy: [{ publishedAt: "asc" }, { slug: "asc" }],
    select: { slug: true, title: true },
  }).catch(() => []) : [];
  const index = published.findIndex((item) => item.slug === slug);
  const destination = (item: (typeof published)[number] | undefined) =>
    item ? { href: `/blog/${item.slug}`, title: item.title } : undefined;
  const html = renderMarkdown(post.body);
  const words = post.body.split(/\s+/).length;

  return (
    <main className={styles.articlePage}>
      <Link href="/terminal?dir=blog" className={styles.backLink}>
        ← Blog
      </Link>
      <article>
        {!isPublic(post) && (
          <p className={styles.draftBadge}>
            {post.published ? "Back room post — not on this blog" : "Draft preview — not public"}
          </p>
        )}
        <h1 className={styles.articleTitle}>{post.title}</h1>
        <p className={styles.articleMeta}>
          {post.publishedAt && (
            <time dateTime={post.publishedAt.toISOString()}>
              {post.publishedAt.toLocaleDateString(undefined, {
                year: "numeric",
                month: "long",
                day: "numeric",
              })}
            </time>
          )}
          {post.publishedAt && " · "}
          {Math.max(1, Math.round(words / 200))} min read
        </p>
        {post.coverImage && (
          <div className={styles.cover}>
            <Image
              src={post.coverImage}
              alt={`${post.title} cover`}
              fill
              sizes="(max-width: 720px) 100vw, 700px"
              unoptimized={isExternalImage(post.coverImage)}
              style={{ objectFit: "cover" }}
              preload
            />
          </div>
        )}
        {html.trim() ? (
          <div className={`prose ${styles.prose}`} dangerouslySetInnerHTML={{ __html: html }} />
        ) : (
          <p className={styles.emptyBody}>This note is still being assembled.</p>
        )}
      </article>
      {isPublic(post) && (
        <p className={styles.machineNote}>
          The <Link href="/lab/markov-blog">Markov blog machine</Link> has read this one too. See what it made of it.
        </p>
      )}
      <NextPrev
        previous={index > 0 ? destination(published[index - 1]) : undefined}
        next={index >= 0 ? destination(published[index + 1]) : undefined}
        crossLink={{ href: "/terminal?dir=blog", title: "Back to all posts" }}
        label="Explore more posts"
      />
    </main>
  );
}
