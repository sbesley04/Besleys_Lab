import { prisma } from "@/lib/prisma";
import { publishedIn } from "@/lib/postSpace";
import { requestOrigin } from "@/lib/baseUrl";
import { games } from "@/app/games/registry";
import { demos } from "@/app/lab/registry";

// Sitemap served from a route handler (see robots.txt/route.ts for why this
// isn't app/sitemap.ts): static pages plus published blog posts and books.
// URLs use the requesting host so the sitemap is valid on every domain the
// site answers on (Google requires sitemap URLs to match the sitemap's host).
//
// Game and demo URLs are derived from the registries so a new entry is indexed
// without anyone remembering to edit this list (it drifted to 5 of 13 games and
// zero lab demos before this was wired up).
export const dynamic = "force-dynamic";

const STATIC_PATHS = ["", "/about", "/projects", "/blog", "/lab", "/games", "/library", "/contact", "/resume", "/privacy"];

const REGISTRY_PATHS = [
  ...games.map((g) => `/games/${g.slug}`),
  ...demos.map((d) => `/lab/${d.slug}`),
];

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export async function GET(): Promise<Response> {
  const base = await requestOrigin();

  // Content queries shouldn't break the sitemap if the DB is unreachable.
  const [posts, books] = await Promise.all([
    prisma.post
      .findMany({ where: publishedIn("paper"), select: { slug: true, updatedAt: true } })
      .catch(() => []),
    prisma.book
      .findMany({ where: { published: true }, select: { slug: true, updatedAt: true } })
      .catch(() => []),
  ]);

  const urls = [
    ...[...STATIC_PATHS, ...REGISTRY_PATHS].map((p) => `  <url><loc>${esc(`${base}${p}`)}</loc></url>`),
    ...posts.map(
      (p) =>
        `  <url><loc>${esc(`${base}/blog/${p.slug}`)}</loc><lastmod>${p.updatedAt.toISOString()}</lastmod></url>`,
    ),
    ...books.map(
      (b) =>
        `  <url><loc>${esc(`${base}/library/${b.slug}`)}</loc><lastmod>${b.updatedAt.toISOString()}</lastmod></url>`,
    ),
  ].join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
  return new Response(xml, { headers: { "Content-Type": "application/xml" } });
}
