// What a link to one page looks like when it's pasted somewhere. A page that
// sets its own `openGraph` replaces the layout's whole block, picture included,
// so everything a card needs is repeated here instead of half-inherited. Title
// and description fall through from the page's own metadata.
//
// The picture is drawn by app/card/[section]/[slug]/route.tsx.

export const SHARE_SECTIONS = { games: "Arcade", lab: "Lab", blog: "Blog", library: "Library" } as const;
export type ShareSection = keyof typeof SHARE_SECTIONS;

export function isShareSection(value: string): value is ShareSection {
  return Object.hasOwn(SHARE_SECTIONS, value);
}

export function shareCard(section: ShareSection, slug: string, title: string) {
  return {
    siteName: "Besley's Lab",
    type: "website" as const,
    images: [
      { url: `/card/${section}/${encodeURIComponent(slug)}`, width: 1200, height: 630, type: "image/png", alt: `${title}, from Besley's Lab` },
    ],
  };
}
