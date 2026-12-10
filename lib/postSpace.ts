// Which blog a post belongs to. "paper" posts are the public blog (/blog, the
// Terminal, the home page, the sitemap, the Markov demo). "grid" posts are the
// hidden blog that only the Konami space lists, at /grid/logs. Stored as a
// plain String on Post (SQLite has no enums). Pure — no Prisma import — so the
// rules are tested in postSpace.test.ts.

export const POST_SPACES = ["paper", "grid"] as const;
export type PostSpace = (typeof POST_SPACES)[number];

export const POST_SPACE_LABELS: Record<PostSpace, string> = {
  paper: "Public blog",
  grid: "Hidden Grid logs",
};

/** Anything that isn't exactly "grid" is the public blog — the safe default. */
export function parsePostSpace(value: unknown): PostSpace {
  return value === "grid" ? "grid" : "paper";
}

export const GRID_LOGS_PATH = "/grid/logs";

/** Where a post is read. Each blog only serves its own posts. */
export function postPath(space: PostSpace, slug: string): string {
  return space === "grid" ? `${GRID_LOGS_PATH}/${slug}` : `/blog/${slug}`;
}

/** Prisma `where` for one blog's public posts. */
export function publishedIn(space: PostSpace) {
  return { published: true, space } as const;
}
