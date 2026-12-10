"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession, signOut } from "next-auth/react";
import { useOnGrid } from "@/lib/grid";
import { GRID_NAV } from "./eggs/gridNav";
import styles from "./siteHeader.module.css";

// Seeded so the Grid HUD reads as an already-running session, not 00:00:00.
const HUD_UPTIME_SEED = 3 * 3600 + 41 * 60 + 7;
function fmtUptime(s: number): string {
  const hh = String(Math.floor(s / 3600)).padStart(2, "0");
  const mm = String(Math.floor(s / 60) % 60).padStart(2, "0");
  const ss = String(s % 60).padStart(2, "0");
  return `${hh}:${mm}:${ss}`;
}

// Site-wide top bar: brand, primary navigation, and the account menu. Reads
// the session on the client; shows a sign-in link to guests and a profile
// dropdown to authenticated users (with an Admin link for staff).

// Blog, Lab, Games and Library live as folders inside the Terminal tab, so
// it counts as the current section anywhere under those four (`within`).
interface NavItem {
  href: string;
  label: string;
  description: string;
  within?: string[];
}

const NAV: NavItem[] = [
  {
    href: "/terminal",
    label: "Terminal",
    description: "Blog, lab, games & library",
    within: ["/blog", "/lab", "/games", "/library"],
  },
  { href: "/projects", label: "Projects", description: "Selected work" },
  { href: "/about", label: "About", description: "Meet Samuel" },
  { href: "/contact", label: "Contact", description: "Start a conversation" },
  { href: "/resume", label: "Resume", description: "Experience & skills" },
];

function isUnder(pathname: string | null, href: string): boolean {
  return pathname === href || !!pathname?.startsWith(`${href}/`);
}

/** How specifically the path matches an item (-1 = not at all). */
function matchLength(pathname: string | null, item: NavItem): number {
  return Math.max(
    -1,
    ...[item.href, ...(item.within ?? [])].filter((href) => isUnder(pathname, href)).map((href) => href.length),
  );
}

/** The current section: the most specific match, so /games/casino lights
 *  Casino rather than Programs on the Grid. */
function currentItem(pathname: string | null, items: NavItem[]): NavItem | undefined {
  let best: NavItem | undefined;
  let bestLength = -1;
  for (const item of items) {
    const length = matchLength(pathname, item);
    if (length > bestLength) {
      best = item;
      bestLength = length;
    }
  }
  return best;
}

export default function SiteHeader() {
  const { data: session, status } = useSession();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const barRef = useRef<HTMLElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const navToggleRef = useRef<HTMLButtonElement>(null);
  const profileButtonRef = useRef<HTMLButtonElement>(null);

  // Grid HUD: a live-ish telemetry readout that only exists on the Grid.
  const onGrid = useOnGrid();
  const [uptime, setUptime] = useState(HUD_UPTIME_SEED);
  useEffect(() => {
    if (!onGrid) return;
    const id = setInterval(() => setUptime((u) => u + 1), 1000);
    return () => clearInterval(id);
  }, [onGrid]);
  const sector = pathname === "/" ? "ROOT" : (pathname?.split("/")[1] || "ROOT").toUpperCase();

  // Close the dropdown on outside click or Escape.
  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
      if (barRef.current && !barRef.current.contains(e.target as Node)) setNavOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        if (navOpen) {
          setNavOpen(false);
          navToggleRef.current?.focus();
        } else if (open) {
          setOpen(false);
          profileButtonRef.current?.focus();
        }
      }
    }
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [navOpen, open]);

  // The header persists between App Router navigations. Make sure a disclosure
  // opened on one route cannot arrive open on the next one (including browser
  // back/forward navigations that did not originate from one of our links).
  useEffect(() => {
    setOpen(false);
    setNavOpen(false);
  }, [pathname]);

  // Publish the bar's live height as --header-h (globals.css carries a static
  // fallback) so anything pinned under the sticky header — the home hero's
  // portrait, anchor scroll-padding — stays correct when the bar wraps.
  useEffect(() => {
    const bar = barRef.current;
    if (!bar || typeof ResizeObserver === "undefined") return;
    const root = document.documentElement;
    const publish = () => root.style.setProperty("--header-h", `${Math.round(bar.offsetHeight)}px`);
    publish();
    const observer = new ResizeObserver(publish);
    observer.observe(bar);
    return () => {
      observer.disconnect();
      root.style.removeProperty("--header-h");
    };
  }, []);

  const user = session?.user;
  const isStaff = user?.role === "ADMIN" || user?.role === "EDITOR";
  const handle = user?.username || user?.name || user?.email || "";
  const initial = (user?.username || user?.name || user?.email || "?").charAt(0);
  // On the Grid the site is a games-only space: only its menu shows.
  const items = onGrid ? GRID_NAV : NAV;
  const currentSection = currentItem(pathname, items);

  return (
    <header className={styles.bar} ref={barRef}>
      <Link href="/" className={styles.brand} aria-label="Besley's Lab, home">
        Besley&rsquo;s Lab
      </Link>

      <button
        ref={navToggleRef}
        type="button"
        className={styles.navToggle}
        aria-expanded={navOpen}
        aria-controls="primary-navigation"
        aria-label={`${navOpen ? "Close" : "Open"} primary navigation${currentSection ? `; current section: ${currentSection.label}` : ""}`}
        onClick={() => {
          setNavOpen((shown) => !shown);
          setOpen(false);
        }}
      >
        <span>{navOpen ? "Close" : "Menu"}</span>
        {currentSection && <span className={styles.toggleSection}>{currentSection.label}</span>}
        <span className={`${styles.toggleChevron} ${navOpen ? styles.toggleChevronOpen : ""}`} aria-hidden="true">
          ⌄
        </span>
      </button>

      <nav id="primary-navigation" className={`${styles.nav} ${navOpen ? styles.navOpen : ""}`} aria-label="Primary">
        <span className={styles.navIntro} aria-hidden="true">Explore the lab</span>
        {items.map((item) => {
          const active = item === currentSection;
          const exact = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={active ? styles.navLinkActive : styles.navLink}
              aria-current={active ? (exact ? "page" : "location") : undefined}
              onClick={() => setNavOpen(false)}
            >
              <span className={styles.navLabel}>{item.label}</span>
              <span className={styles.navDescription}>{item.description}</span>
            </Link>
          );
        })}
      </nav>

      <div className={styles.right}>
        {onGrid && (
          <span className="grid-hud" aria-hidden="true">
            <span className="grid-hud__dot" />
            SYS:NOMINAL
            <span className="grid-hud__sep">·</span>
            {sector}
            <span className="grid-hud__sep">·</span>
            UP {fmtUptime(uptime)}
          </span>
        )}
        {status === "loading" ? (
          <span className={styles.accountPlaceholder} aria-hidden="true">
            <span />
            <i />
          </span>
        ) : user ? (
          <div className={styles.profileWrap} ref={wrapRef}>
            <button
              ref={profileButtonRef}
              type="button"
              className={styles.profileButton}
              onClick={() => {
                setOpen((o) => !o);
                setNavOpen(false);
              }}
              aria-expanded={open}
              aria-controls="account-navigation"
              aria-label={`${open ? "Close" : "Open"} account menu for ${handle}`}
            >
              <span className={styles.avatar} aria-hidden="true">{initial}</span>
              <span className={styles.handle}>{handle}</span>
            </button>

            {open && (
              <div className={styles.menu} id="account-navigation">
                <div className={styles.menuHeader}>
                  <div className={styles.menuName}>{user.username || user.name || "Account"}</div>
                  <div className={styles.menuMeta}>{user.email}</div>
                  <span className={styles.roleTag}>{user.role}</span>
                </div>

                <Link href="/profile" className={styles.menuItem} onClick={() => setOpen(false)}>
                  Dashboard
                </Link>
                {isStaff && (
                  <Link href="/admin" className={styles.menuItem} onClick={() => setOpen(false)}>
                    Admin
                  </Link>
                )}
                <button
                  type="button"
                  className={styles.menuItem}
                  onClick={() => signOut({ callbackUrl: "/" })}
                >
                  Sign out
                </button>
              </div>
            )}
          </div>
        ) : (
          <Link
            href={`/login${pathname && pathname !== "/" ? `?callbackUrl=${encodeURIComponent(pathname)}` : ""}`}
            className={styles.link}
          >
            Sign in
          </Link>
        )}
      </div>
    </header>
  );
}
