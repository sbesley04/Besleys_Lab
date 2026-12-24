"use client";

import Link from "next/link";
import { LEAVE_GRID_EVENT, useOnGrid } from "@/lib/grid";

// The footer's links. On the Grid only the arcade exists, plus a way out for
// anyone without an Esc key to press.
export default function FooterNavs() {
  const onGrid = useOnGrid();

  if (onGrid) {
    return (
      <div className="site-footer-navs">
        <nav aria-label="Explore" className="site-footer-nav">
          <span className="site-footer-label" aria-hidden="true">Arcade</span>
          <Link href="/">Programs</Link>
          <Link href="/games">Game room</Link>
          <Link href="/games/casino">Slot machine</Link>
          <Link href="/games/prizes">Prize counter</Link>
        </nav>
        <div className="site-footer-nav">
          <span className="site-footer-label" aria-hidden="true">Exit</span>
          <button type="button" className="grid-exit" onClick={() => window.dispatchEvent(new Event(LEAVE_GRID_EVENT))}>
            Leave the Grid (Esc)
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="site-footer-navs">
      <nav aria-label="Explore" className="site-footer-nav">
        <span className="site-footer-label" aria-hidden="true">Explore</span>
        <Link href="/projects">Projects</Link>
        <Link href="/terminal">Terminal</Link>
      </nav>
      <nav aria-label="More information" className="site-footer-nav">
        <span className="site-footer-label" aria-hidden="true">More</span>
        <Link href="/about">About</Link>
        <Link href="/contact">Contact</Link>
        <Link href="/resume">Resume</Link>
        <Link href="/privacy">Privacy</Link>
        <a href="https://github.com/sbesley04" target="_blank" rel="noopener noreferrer">
          GitHub<span aria-hidden="true"> ↗</span>
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
      </nav>
    </div>
  );
}
