import type { Metadata } from "next";
import { Playfair_Display, Inter, Caveat, Michroma, IBM_Plex_Mono } from "next/font/google";
import Providers from "./providers";
import SiteHeader from "./_components/SiteHeader";
import SiteFooter from "./_components/SiteFooter";
import GridBorder from "./_components/eggs/GridBorder";
import Celebration from "./_components/Celebration";
import NowPlaying from "./_components/NowPlaying";
import AchievementToaster from "./_components/AchievementToaster";
import EggEffects from "./_components/eggs/EggEffects";
import ZoteHeckler from "./_components/eggs/ZoteHeckler";
import SecretTerminal from "./_components/eggs/SecretTerminal";
import "./globals.css";
// Grid-only global styles (scoped under :root[data-egg='tron']).
import "./_styles/grid-motion.css";
import "./_styles/grid-hud.css";
import { Analytics } from "@vercel/analytics/next";

// next/font self-hosts the fonts and exposes them as CSS variables that
// globals.css references (--font-display / --font-body / --font-hand).
const playfair = Playfair_Display({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-display",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-body",
  display: "swap",
});

// Handwriting face for photo captions and margin notes.
const caveat = Caveat({
  subsets: ["latin"],
  weight: ["500", "600"],
  variable: "--font-hand",
  display: "swap",
});

// Neither of these is on a plain page, so the browser fetches them when something
// asks for them instead of on every visit. Michroma is the Grid's display face.
// IBM Plex Mono is the Grid's body, and the terminal's and the games' numbers.
const michroma = Michroma({
  subsets: ["latin"],
  weight: ["400"],
  variable: "--font-grid-display",
  display: "swap",
  preload: false,
});

const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-grid-body",
  display: "swap",
  preload: false,
});

// SEO + social sharing defaults. Child pages set their own `title` and
// `description`, which flow into the template and Open Graph tags. Set
// NEXT_PUBLIC_SITE_URL in production so absolute OG URLs resolve; without it,
// Vercel's own name for the production domain is better than localhost.
const vercelHost = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || (vercelHost ? `https://${vercelHost}` : "http://localhost:3000");

// The site answers at its own domain and at a vercel.app one, so each page names
// its real address for search engines. Not while the setting itself is the
// vercel.app one, which would name the copy.
const canonical = siteUrl.endsWith(".vercel.app") ? undefined : { canonical: "./" };

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  alternates: canonical,
  title: {
    default: "Besley's Lab — data science, full-stack, and fun experiments",
    template: "%s — Besley's Lab",
  },
  description:
    "The personal site of Samuel Besley: data science and ML projects, writing, and a small arcade — including a fully playable Hunger Games simulator.",
  openGraph: {
    siteName: "Besley's Lab",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // suppressHydrationWarning: the inline script below sets data-theme on
    // <html> before hydration, which React would otherwise flag in dev.
    <html
      lang="en"
      className={`${playfair.variable} ${inter.variable} ${caveat.variable} ${michroma.variable} ${plexMono.variable}`}
      suppressHydrationWarning
    >
      <body>
        {/* Before first paint: the saved theme, the Grid, and whether this page's
            hint has been read (Hint.tsx), so none of them flash or jump. A plain
            script on purpose: next/script waits for Next's own code to load,
            even with beforeInteractive, which is after the page is painted. */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{var t=localStorage.getItem('bl:theme');if(t)document.documentElement.dataset.theme=t;var e=sessionStorage.getItem('bl:egg');if(e)document.documentElement.dataset.egg=e;if((localStorage.getItem('bl:hints')||'').includes(JSON.stringify(location.pathname.slice(1))))document.documentElement.dataset.hintRead='';}catch(e){document.documentElement.dataset.hintRead='';}",
          }}
        />
        <Providers>
          {/* #bl-stage::before carries one of the Grid's background layers. */}
          <div id="bl-stage">
            <a href="#main-content" className="skip-link">
              Skip to main content
            </a>
            <SiteHeader />
            <div id="main-content" className="site-content" tabIndex={-1}>
              {children}
            </div>
            <SiteFooter />
          </div>
          <AchievementToaster />
          <Celebration />
          <NowPlaying />
          <EggEffects />
          <ZoteHeckler />
          <SecretTerminal />
          <GridBorder />
        </Providers>
        <Analytics />
      </body>
    </html>
  );
}
