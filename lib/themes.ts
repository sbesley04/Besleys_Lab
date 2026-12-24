// The site palettes you can earn. The colours themselves live in
// app/globals.css under :root[data-theme=…]; this file is the list of names,
// what the terminal says about each, and how one gets applied.
//
// The choice is kept in localStorage rather than the wallet, because the
// script in app/layout.tsx has to read it before the first paint.

export const THEME_NAMES = [
  "blueprint", "forest", "copper", "frost", "sunset", "rose", "slate", "plum", "noir",
] as const;
export type ThemeName = (typeof THEME_NAMES)[number];

export const THEMES: Record<ThemeName, {
  title: string;
  /** What the terminal says when you put it on. */
  note: string;
  /** paper, ink, accent — checked against globals.css by the tests. */
  swatch: [string, string, string];
}> = {
  blueprint: { title: "Blueprint", note: "Blueprints unfurled. Mind the wet ink.", swatch: ["#16263e", "#dce8f5", "#7fb4e8"] },
  forest: { title: "Forest", note: "Field notebook open. Keep an eye on the margins.", swatch: ["#1c2a22", "#edf1d8", "#b7c970"] },
  copper: { title: "Copper", note: "Workshop lights on. The tools are where you left them.", swatch: ["#2b1d17", "#f5e7d1", "#e29a5b"] },
  frost: { title: "Frost", note: "Windows open. Your breath is showing.", swatch: ["#e8f1f2", "#203b44", "#2a6375"] },
  sunset: { title: "Sunset", note: "Last light through the blinds.", swatch: ["#f8e7dc", "#402b29", "#94463d"] },
  rose: { title: "Rose", note: "Pressed flowers between the pages.", swatch: ["#f8e9ee", "#482f3a", "#913d5c"] },
  slate: { title: "Slate", note: "Chalkboard wiped. Mostly.", swatch: ["#e8ecef", "#29363e", "#4b6879"] },
  plum: { title: "Plum", note: "Observatory log open. The sky is clear enough for notes.", swatch: ["#2c2034", "#f2e9f0", "#d9a7cc"] },
  noir: { title: "Noir", note: "It was a dark and stormy lab.", swatch: ["#151515", "#f4eee2", "#d3aa59"] },
};

export function isThemeName(value: unknown): value is ThemeName {
  return typeof value === "string" && (THEME_NAMES as readonly string[]).includes(value);
}

const LS_THEME = "bl:theme";
const LS_KEPT = "bl:themes-kept";
export const THEME_EVENT = "bl:theme-change";

/** The theme in use, or null for paper. */
export function currentTheme(): ThemeName | null {
  const t = document.documentElement.dataset.theme;
  return isThemeName(t) ? t : null;
}

export function applyTheme(theme: ThemeName | null) {
  keptThemes(); // first, while the old one is still there to be remembered
  const html = document.documentElement;
  if (theme) html.dataset.theme = theme;
  else delete html.dataset.theme;
  try {
    if (theme) localStorage.setItem(LS_THEME, theme);
    else localStorage.removeItem(LS_THEME);
  } catch {
    /* storage blocked: the theme lasts until the page reloads */
  }
  window.dispatchEvent(new Event(THEME_EVENT));
}

/**
 * Themes used to be free. Whatever this browser was wearing the first time it
 * met the new rules stays unlocked in it for good.
 */
export function keptThemes(): Set<string> {
  try {
    const raw = localStorage.getItem(LS_KEPT);
    if (raw !== null) return new Set(JSON.parse(raw) as string[]);
    const wearing = localStorage.getItem(LS_THEME);
    const kept = isThemeName(wearing) ? [wearing] : [];
    localStorage.setItem(LS_KEPT, JSON.stringify(kept));
    return new Set(kept);
  } catch {
    return new Set();
  }
}
