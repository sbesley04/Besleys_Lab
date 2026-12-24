"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { LEAVE_GRID_EVENT, isOnGrid, setGrid } from "@/lib/grid";
import { KONAMI, KONAMI_KEY_EVENT, advanceKonami } from "@/lib/konami";
import { bailOut, isSweeping, sweep } from "./inkSweep";

// Site-wide easter-egg listeners, mounted once in the root layout.
//
// 1. The Konami code, ↑↑↓↓←→←→BA, from the keyboard or from an arcade
//    cabinet's joystick (KONAMI_KEY_EVENT). It opens the Grid, and entered
//    again it closes it. inkSweep.ts is the transition; under
//    prefers-reduced-motion the change just happens.
// 2. Esc on the Grid goes straight back to paper, cutting any transition short.
// 3. `sudo` typed anywhere opens the hidden terminal.
// 4. html.bl-idle while the tab is hidden, which pauses ambient animation.
//
// The saved theme and Grid flag are restored before first paint by the script
// in layout.tsx, so that isn't repeated here.

/** Past this many keys it's clearly the code and not someone scrolling. */
const COMMITTED = 3;

const wantsLessMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function isTyping(target: HTMLElement | null): boolean {
  return target?.tagName === "INPUT" || target?.tagName === "TEXTAREA" || !!target?.isContentEditable;
}

export default function EggEffects() {
  const router = useRouter();

  useEffect(() => {
    let progress = 0;
    let sudoBuffer = "";
    let touched: [number, number] | null = null;

    function cross(on: boolean) {
      if (isSweeping()) return;
      if (wantsLessMotion()) setGrid(on);
      else void sweep(on, touched ?? [window.innerWidth / 2, window.innerHeight / 2]);
    }

    /** One more key of the code. True when it was part of the code. */
    function enter(key: string): boolean {
      progress = advanceKonami(progress, key);
      // The Grid's home is where most pages land, so have it ready.
      if (progress === COMMITTED && !isOnGrid()) router.prefetch("/");
      if (progress === KONAMI.length) {
        progress = 0;
        cross(!isOnGrid());
        return true;
      }
      return progress >= COMMITTED;
    }

    function onKey(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      if (e.key === "Escape" && !isTyping(target) && (isOnGrid() || isSweeping())) {
        bailOut();
        return;
      }
      // Never listen while someone is writing: arrows and then "ba" is a
      // plausible thing to type into a comment. The terminal's prompt opts in
      // (data-konami), since it nearly always has focus there.
      if (isTyping(target) && target?.dataset.konami !== "listen") {
        progress = 0;
        return;
      }
      if (e.key.length === 1 && !isTyping(target)) {
        sudoBuffer = (sudoBuffer + e.key.toLowerCase()).slice(-4);
        if (sudoBuffer === "sudo") {
          sudoBuffer = "";
          window.dispatchEvent(new Event("bl:open-terminal"));
        }
      }
      // Keep the page still under the arrows once it's clearly the code.
      if (enter(e.key) && e.key.startsWith("Arrow")) e.preventDefault();
    }

    const onStick = (e: Event) => void enter((e as CustomEvent<{ key: string }>).detail.key);
    const onPointer = (e: PointerEvent) => { touched = [e.clientX, e.clientY]; };
    const onLeave = () => { if (isOnGrid()) cross(false); };
    const onVisibility = () => document.documentElement.classList.toggle("bl-idle", document.hidden);
    onVisibility();

    window.addEventListener("keydown", onKey);
    window.addEventListener(KONAMI_KEY_EVENT, onStick);
    window.addEventListener("pointerdown", onPointer, { passive: true });
    window.addEventListener(LEAVE_GRID_EVENT, onLeave);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(KONAMI_KEY_EVENT, onStick);
      window.removeEventListener("pointerdown", onPointer);
      window.removeEventListener(LEAVE_GRID_EVENT, onLeave);
      document.removeEventListener("visibilitychange", onVisibility);
      document.documentElement.classList.remove("bl-idle");
    };
  }, [router]);

  return null;
}
