import { games } from "../games/registry.ts";
import { demos } from "../lab/registry.ts";
import { isoDay } from "../../lib/dates.ts";
import type { Tree } from "./engine.ts";

// Fills the terminal's folders. Games and demos come from their registries, so
// adding one there is all it takes to make it show up here. Posts and books come
// from the database; null means the query failed, which reads differently from
// "nothing published yet".

export interface TreePost {
  slug: string;
  title: string;
  excerpt: string | null;
  publishedAt: Date | null;
}
export interface TreeBook {
  slug: string;
  title: string;
  author: string;
}

export function buildTree(posts: TreePost[] | null, books: TreeBook[] | null): Tree {
  return [
    {
      name: "blog",
      title: "Blog",
      desc: "Some of the work I've done in writing, and a space for new thoughts",
      entries: (posts ?? []).map((p) => ({
        name: p.slug,
        title: p.title,
        desc: [p.publishedAt && isoDay(p.publishedAt), p.excerpt || p.title].filter(Boolean).join("  "),
        href: `/blog/${p.slug}`,
      })),
      note:
        posts === null
          ? "The notebook could not be opened just now. Please try again in a moment."
          : posts.length === 0
            ? "No posts published yet. The first one is being written."
            : undefined,
    },
    {
      name: "lab",
      title: "Lab",
      desc: "Machine-learning concepts, rebuilt as things you can poke at",
      entries: demos.map((d) => ({ name: d.slug, title: d.title, desc: d.blurb, href: `/lab/${d.slug}` })),
    },
    {
      name: "games",
      title: "Games",
      desc: "A hand-built arcade, including the Hunger Games simulator",
      entries: [
        { name: "game-room", title: "The game room", desc: "Walk around the arcade and click the furniture", href: "/games" },
        ...games.map((g) => ({ name: g.slug, title: g.title, desc: g.blurb, href: `/games/${g.slug}` })),
        { name: "slot-machine", title: "Slot machine", desc: "Spend some zinc", href: "/games/casino" },
        { name: "prize-counter", title: "Prize counter", desc: "Spend some zinc more wisely", href: "/games/prizes" },
      ],
    },
    {
      name: "library",
      title: "Library",
      desc: "What I've been reading, with reviews",
      entries: [
        { name: "bookshelf", title: "The bookshelf", desc: "Browse every spine on the shelf", href: "/library" },
        ...(books ?? []).map((b) => ({ name: b.slug, title: b.title, desc: `${b.title}, ${b.author}`, href: `/library/${b.slug}` })),
      ],
      note: books === null ? "The card catalog is temporarily unavailable." : undefined,
    },
  ];
}
