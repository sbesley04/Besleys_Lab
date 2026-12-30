import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

// The one drawing behind every share card: the site's own (app/opengraph-image)
// and one for each game, demo, post, and book (app/card). It's rendered outside
// the page, so the variables in globals.css aren't available and the Paper Lab
// palette is repeated here on purpose, as it is in global-error.tsx.
export const SHARE_SIZE = { width: 1200, height: 630 };

const PAPER = "#F5F0E8";
const INK = "#1A1A1A";
const INK_SOFT = "#4A463E";
const ACCENT = "#74644F";
const LINE = "rgba(0, 0, 0, 0.12)";

// Read once per server, on the first card it draws.
let fonts: Promise<{ name: string; data: Buffer; weight: 400 | 600 }[]> | undefined;
function loadFonts() {
  return (fonts ??= Promise.all([
    readFile(join(process.cwd(), "assets/fonts/PlayfairDisplay-SemiBold.woff")),
    readFile(join(process.cwd(), "assets/fonts/Inter-Regular.woff")),
  ]).then(([display, body]) => [
    { name: "Display", data: display, weight: 600 as const },
    { name: "Body", data: body, weight: 400 as const },
  ]));
}

/** Long titles step down in size so three lines always fit. */
function titleSize(title: string): number {
  if (title.length <= 18) return 108;
  if (title.length <= 40) return 84;
  if (title.length <= 80) return 64;
  return 50;
}

function clip(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), max - 24)).trimEnd()}…`;
}

export async function drawShareImage(
  card: { kicker: string; title: string; line: string; left: string; right: string },
  headers?: Record<string, string>,
) {
  const title = clip(card.title, 130);
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 72,
          background: PAPER,
          color: INK,
          fontFamily: "Body",
          backgroundImage: `linear-gradient(${LINE} 1px, transparent 1px), linear-gradient(90deg, ${LINE} 1px, transparent 1px)`,
          backgroundSize: "40px 40px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 18, color: ACCENT, fontSize: 26, letterSpacing: 4 }}>
          <div style={{ width: 14, height: 14, borderRadius: 999, background: ACCENT }} />
          {card.kicker.toUpperCase()}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <div style={{ fontFamily: "Display", fontSize: titleSize(title), fontWeight: 600, letterSpacing: -1, lineHeight: 1.1 }}>{title}</div>
          <div style={{ fontSize: 36, color: INK_SOFT, lineHeight: 1.3, maxWidth: 980 }}>{clip(card.line, 150)}</div>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", borderTop: `2px solid ${LINE}`, paddingTop: 24, fontSize: 24, color: INK_SOFT }}>
          <span>{card.left}</span>
          <span>{card.right}</span>
        </div>
      </div>
    ),
    { ...SHARE_SIZE, headers, fonts: await loadFonts() },
  );
}
