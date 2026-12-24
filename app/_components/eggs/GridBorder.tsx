"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { crossingTo, setCrossing, useOnGrid } from "@/lib/grid";
import { BACKROOM_PATH, isGameSpace } from "@/lib/gameSpace";

// Keeps the Grid a game space. Jumping in from (or wandering onto) a page that
// isn't part of it lands you on the Grid's home; leaving puts you back on the
// page you jumped from. Which pages count is lib/gameSpace.ts.
export default function GridBorder() {
  const onGrid = useOnGrid();
  const pathname = usePathname();
  const router = useRouter();
  const wasOnGrid = useRef(false);
  const cameFrom = useRef<string | null>(null);

  useEffect(() => {
    crossingTo(); // forgets the crossing once we've arrived
    function move(to: string) {
      setCrossing(to);
      router.replace(to);
    }
    if (onGrid) {
      wasOnGrid.current = true;
      if (!isGameSpace(pathname)) {
        cameFrom.current ??= pathname + window.location.search;
        move("/");
      }
      return;
    }
    if (!wasOnGrid.current) return;
    wasOnGrid.current = false;
    const back = cameFrom.current;
    cameFrom.current = null;
    if (pathname === BACKROOM_PATH) move(back ?? "/");
    // Esc can get here before the trip to the Grid's home has finished.
    else if (back && (pathname === "/" || crossingTo() !== null)) move(back);
  }, [onGrid, pathname, router]);

  return null;
}
