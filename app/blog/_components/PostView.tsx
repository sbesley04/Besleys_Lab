import Link from "next/link";
import NextPrev from "@/app/_components/NextPrev";
import Image from "next/image";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { isStaff } from "@/lib/validation";
import { renderMarkdown } from "@/lib/markdown";
import type { Metadata } from "next";
import { isExternalImage } from "@/lib/images";
import { parsePostSpace, postPath, publishedIn, type PostSpace } from "@/lib/postSpace";
import { cache } from "react";
import styles from "../blog.module.css";

// A single post, shared by the public blog (/blog/<slug>) and the hidden Grid
// logs (/grid/logs/<slug>). Renders stored markdown to HTML on the server.
// Visitors only see published posts in the right blog; signed-in staff can
// preview drafts (with a badge).

const getPost = cache((slug: string) =>
  prisma.post.findUnique({ where: { slug } }).catch(() => null),
);

export async function postMetadata(space: PostSpace, slug: string): Promise<Metadata> {
  const post = await getPost(slug);
  const hidden: Metadata = space === "grid" ? { robots: { index: false, follow: false } } : {};
  if (!post || !post.published || parsePostSpace(post.space) !== space) return { title: "Post", ...hidden };
  return {
    ...hidden,
    title: post.title,
    description: post.excerpt ?? undefined,
    authors: [{ name: "Samuel Besley" }],
    openGraph: {
      title: post.title,
      description: post.excerpt ?? undefined,
      type: "article",
      ...(post.publishedAt ? { publishedTime: post.publishedAt.toISOString() } : {}),
      ...(post.coverImage ? { images: [{ url: post.coverImage }] } : {}),
    },
  };
}

export default async function PostView({
  space,
  slug,
  back,
  moreLabel,
}: {
  space: PostSpace;
  slug: string;
  /** The way back to this blog's index. */
  back: { href: string; label: string; crossTitle: string };
  moreLabel: string;
}) {
  // On a DB error, fall through to notFound() rather than crashing the page.
  const post = await getPost(slug);
  // Each blog only serves its own posts: a hidden log 404s at /blog/<slug>.
  if (!post || parsePostSpace(post.space) !== space) notFound();

  // Draft preview is staff-only.
  if (!post.published) {
    const session = await getSession();
    if (!isStaff(session?.user?.role)) notFound();
  }

  // A slug tie-breaker keeps adjacency stable when timestamps match.
  const published = post.published ? await prisma.post.findMany({
    where: publishedIn(space),
    orderBy: [{ publishedAt: "asc" }, { slug: "asc" }],
    select: { slug: true, title: true },
  }).catch(() => []) : [];
  const index = published.findIndex((item) => item.slug === slug);
  const destination = (item: (typeof published)[number] | undefined) =>
    item ? { href: postPath(space, item.slug), title: item.title } : undefined;
  const html = renderMarkdown(post.body);
  const words = post.body.split(/\s+/).length;

  return (
    <main className={styles.articlePage}>
      <Link href={back.href} className={styles.backLink}>
        ← {back.label}
      </Link>
      <article>
        {!post.published && (
          <p className={styles.draftBadge}>
            Draft preview — not public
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
      <NextPrev
        previous={index > 0 ? destination(published[index - 1]) : undefined}
        next={index >= 0 ? destination(published[index + 1]) : undefined}
        crossLink={{ href: back.href, title: back.crossTitle }}
        label={moreLabel}
      />
    </main>
  );
}
