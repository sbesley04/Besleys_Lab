import { revalidateTag, unstable_cache } from "next/cache";
import { FALLBACK, isPunctuation, join, train, writeSentence, type Source } from "@/app/lab/markov-blog/engine";
import { PUBLIC_POSTS } from "./posts";
import { prisma } from "./prisma";
import { cleanMarkdown } from "./prose";

// What the Markov blog machine has read: every published post on the main blog.
//
// It's cached, and the posts API calls forgetCorpus() whenever a post is
// written, edited, or deleted, so the next visit anywhere trains on the new
// version. The timer only matters for posts changed some other way.

const TAG = "posts";
/** Newest first, whole posts, until this many characters. It all goes to the
 *  browser, where the model is trained. */
const MAX_CHARS = 120_000;
/** Below this there isn't enough to learn from, so it gets the stand-in too. */
const MIN_WORDS = 250;

const readPosts = unstable_cache(async (): Promise<Source[]> => {
  const posts = await prisma.post.findMany({
    where: PUBLIC_POSTS,
    select: { slug: true, title: true, body: true },
    orderBy: { publishedAt: "desc" },
    take: 200,
  });
  const read: Source[] = [];
  let room = MAX_CHARS;
  for (const { slug, title, body } of posts) {
    const text = cleanMarkdown(body).slice(0, room);
    if (!text) continue;
    read.push({ slug, title, text });
    room -= text.length;
  }
  return read;
}, ["markov-corpus"], { tags: [TAG], revalidate: 300 });

function padded(posts: Source[]): Source[] {
  const words = posts.reduce((n, p) => n + p.text.split(" ").length, 0);
  return words < MIN_WORDS ? [...posts, FALLBACK] : posts;
}

export async function getCorpus(): Promise<Source[]> {
  // A failed read isn't cached, so the next visit tries again.
  return padded(await readPosts().catch(() => []));
}

export interface MachineLines {
  lines: string[];
  /** Real posts read. */
  posts: number;
  /** There wasn't enough in them, so it read the practice notes too. */
  practice: boolean;
}

/** A few things the machine came up with, for the home page. Written afresh
 *  whenever a post changes, and every hour regardless. Throws if the posts
 *  can't be read, so that a bad minute isn't kept for an hour. */
export const getMachineLines = unstable_cache(async (): Promise<MachineLines> => {
  const posts = await readPosts();
  const sources = padded(posts);
  const model = train(sources, 2);
  const lines = new Set<string>();
  for (let tries = 0; tries < 200 && lines.size < 8; tries++) {
    const words = writeSentence(model, Math.random, 6);
    const length = words.filter((w) => !isPunctuation(w.text)).length;
    if (length >= 8 && length <= 22) lines.add(join(words));
  }
  return { lines: [...lines], posts: posts.length, practice: sources.length > posts.length };
}, ["markov-lines"], { tags: [TAG], revalidate: 3600 });

export function forgetCorpus() {
  revalidateTag(TAG, { expire: 0 });
}
