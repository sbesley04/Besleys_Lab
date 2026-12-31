// Curated, code-defined project highlights. Shared by /projects (full
// dossiers) and the home page (selected work) so the two never drift.
// Always present — no database required.

import type { ProjectCategory } from "./projectCategories";

export interface FeaturedProject {
  slug: string;
  title: string;
  period: string;
  /** Which /projects section it appears under. */
  category: ProjectCategory;
  /** One sentence for the home page: what it does and what came of it. */
  summary: string;
  description: string;
  tech: string[];
  links: { label: string; href: string; external?: boolean }[];
  mark: string;
  /** CSS color for the dossier stripe — one of the --dossier-* tokens. */
  accent: string;
}

export const featuredProjects: FeaturedProject[] = [
  {
    slug: "epstracked",
    title: "EpsTracked — document analysis dashboard",
    category: "data-science",
    period: "Spring 2026 · CS/QTM/LING 329",
    summary: "An NLP pipeline and the dashboard for it: 2,599 events and 515 entities pulled out of 787 document threads.",
    description:
      "Full-stack NLP application for exploring events and entities extracted from the publicly released Epstein document corpus. A Python pipeline classified 2,599 events across 787 document threads and surfaced 515 unique entities; a React/TypeScript multi-view dashboard makes the corpus searchable.",
    tech: ["Python", "Transformers", "NLP", "React", "TypeScript", "Vercel"],
    links: [{ label: "Live app", href: "https://eps-tracked.vercel.app", external: true }],
    mark: "NLP",
    accent: "var(--dossier-slate)",
  },
  {
    slug: "markov-blog",
    title: "The Markov blog machine",
    category: "data-science",
    period: "Always learning",
    summary: "A language model small enough to watch think. It reads this blog and writes a new post a word at a time.",
    description:
      "A language model small enough to watch think. It reads every post on this blog, trains itself in your browser, and writes a new one a word at a time, showing the choices it had at each word and which post taught it every phrase. Change a word and it goes on from there. Publish something and it has read it by the next visit.",
    tech: ["TypeScript", "Language modeling", "React"],
    links: [{ label: "Watch it write", href: "/lab/markov-blog" }],
    mark: "P(w)",
    accent: "var(--dossier-moss)",
  },
  {
    slug: "nyc-airbnb",
    title: "NYC Airbnb price prediction",
    category: "data-science",
    period: "Spring 2026 · QTM 347",
    summary: "Prices 48,000+ listings to within about $60 on average, using how they're named as well as where they are.",
    description:
      "Price model over 48,000+ NYC listings combining structured features with NLP signals mined from listing names (luxury keywords, capitalization ratio, word statistics). Benchmarked OLS, Ridge, LASSO, and Random Forest, reaching an R² of 0.53 and a mean error of about $60. The text features added real signal beyond location and room type.",
    tech: ["Python", "scikit-learn", "pandas", "Feature engineering"],
    links: [],
    mark: "48K",
    accent: "var(--dossier-clay)",
  },
  {
    slug: "hunger-games",
    title: "Hunger Games simulator",
    category: "other",
    period: "Ongoing lab experiment",
    summary: "A seeded battle-royale simulator you can play: weather, alliances, betrayals, and a map that's new every time.",
    description:
      "A deterministic arena you can play. Back a tribute and send them parachutes while weather, alliances, and betrayals play out turn by turn on a hand-inked map that's different every time. It started life as a Python prototype and is now a TypeScript engine. Bring your own roster.",
    tech: ["TypeScript", "Simulation", "Procedural generation", "React"],
    links: [{ label: "Run it in the arcade", href: "/games/hunger-games" }],
    mark: "SIM",
    accent: "var(--dossier-moss)",
  },
  {
    slug: "this-website",
    title: "This website",
    category: "full-stack",
    period: "Ongoing",
    summary: "Next.js, Prisma, and hand-written CSS, with every game and demo engine tested on its own.",
    description:
      "The lab itself: Next.js App Router, Prisma, and NextAuth with role-based admin, a markdown blog with live-preview editor, an arcade with per-user save states, and the photo-notebook design system you're looking at.",
    tech: ["Next.js", "TypeScript", "Prisma", "NextAuth"],
    links: [
      { label: "Read the code", href: "https://github.com/sbesley04/Besleys_Lab", external: true },
      { label: "Read the about page", href: "/about" },
    ],
    mark: "LAB",
    accent: "var(--dossier-bark)",
  },
];
