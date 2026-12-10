import { GRID_LOGS_PATH } from "@/lib/postSpace";

// The games-only space's menu. While the Konami Grid is on, the header, the
// footer's Explore list and the HUD's sector strip show these instead of the
// paper site's sections. Other pages still open if visited directly — only
// the menus change.
export interface GridNavItem {
  href: string;
  label: string;
  description: string;
  /** Extra path prefixes that count as being in this section. */
  within?: string[];
}

export const GRID_NAV: GridNavItem[] = [
  { href: "/", label: "Programs", description: "Every game on the Grid", within: ["/games"] },
  { href: "/games/casino", label: "Casino", description: "Spend your zinc" },
  { href: "/games/prizes", label: "Prizes", description: "The prize counter" },
  { href: GRID_LOGS_PATH, label: "Logs", description: "Transmissions" },
];
