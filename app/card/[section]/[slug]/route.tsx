import { games } from "@/app/games/registry";
import { demos } from "@/app/lab/registry";
import { PUBLIC_POSTS } from "@/lib/posts";
import { prisma } from "@/lib/prisma";
import { SHARE_SECTIONS, isShareSection, type ShareSection } from "@/lib/share";
import { drawShareImage } from "@/lib/shareImage";

// The picture a pasted link shows: /card/<section>/<slug>. The words come from
// the registries and the database, never from the address, so nobody can use it
// to put their own sentence on Sam's letterhead. Drafts, unpublished books, and
// the back room have no card.

async function find(section: ShareSection, slug: string): Promise<{ title: string; line: string } | null> {
  switch (section) {
    case "games": {
      const game = games.find((g) => g.slug === slug);
      return game ? { title: game.title, line: game.blurb } : null;
    }
    case "lab": {
      const demo = demos.find((d) => d.slug === slug);
      return demo ? { title: demo.title, line: demo.blurb } : null;
    }
    case "blog": {
      const post = await prisma.post.findFirst({ where: { slug, ...PUBLIC_POSTS }, select: { title: true, excerpt: true } });
      return post ? { title: post.title, line: post.excerpt ?? "" } : null;
    }
    case "library": {
      const book = await prisma.book.findFirst({ where: { slug, published: true }, select: { title: true, author: true } });
      return book ? { title: book.title, line: book.author } : null;
    }
  }
}

export async function GET(_req: Request, { params }: { params: Promise<{ section: string; slug: string }> }) {
  const { section, slug } = await params;
  const card = isShareSection(section) ? await find(section, slug).catch(() => null) : null;
  if (!card || !isShareSection(section)) return new Response("Not found", { status: 404 });

  return drawShareImage(
    { kicker: SHARE_SECTIONS[section], ...card, left: "Besley’s Lab", right: "Samuel Besley" },
    // A day, not the default year: a post's title can change.
    { "Cache-Control": "public, max-age=86400, s-maxage=86400" },
  );
}
