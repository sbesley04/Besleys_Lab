// The way onto the Grid and back.
//
// In:   the page's own ink lights up, outward from wherever you last touched it
//       (CHARGE). Then the Grid itself sweeps out from the same spot, turning
//       the page over as it passes (SWEEP).
// Out:  the Grid draws back into that spot, and the ink left on the paper cools
//       from cyan to black.
//
// It's one continuous picture: never a black screen, never a white one. The
// sweep is a View Transition, so what appears inside the circle is the real
// next page, already running. Browsers without them get the lit ink and then
// the change.
//
// Nothing here can strand the page. The two elements it adds ignore the
// pointer, and `finally` is the only way out: it takes them off whatever
// happened, and makes sure the change itself went through.

import { flushSync } from "react-dom";
import { crossingTo, setGrid } from "@/lib/grid";
import { inkArrive, inkLeave, inkLight } from "@/lib/sound";

const CHARGE = 360;
const SWEEP = { in: 880, out: 640 };
const COOL = 620;
const EASE = "cubic-bezier(0.55, 0.06, 0.22, 1)";
/** Longest to hold the old picture while the next page loads. */
const PATIENCE = 900;

interface Run {
  cancelled: boolean;
  transition: ViewTransition | null;
}
let running: Run | null = null;

export const isSweeping = () => running !== null;

/** Stop where it is and be on paper, now. */
export function bailOut() {
  if (running) {
    running.cancelled = true;
    running.transition?.skipTransition();
  }
  setGrid(false);
}

const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

/** GridBorder may be moving us to another page. Timers, not frames: nothing is
 *  painted while a view transition waits for its new picture. */
async function arrived(run: Run) {
  const giveUp = Date.now() + PATIENCE;
  while (!run.cancelled && crossingTo() !== null && Date.now() < giveUp) await wait(16);
  await wait(16);
}

function layer(className: string): HTMLElement {
  const el = document.createElement("div");
  el.className = className;
  el.setAttribute("aria-hidden", "true");
  document.body.append(el);
  return el;
}

type Point = readonly [x: number, y: number];

export async function sweep(on: boolean, from: Point) {
  if (running) return;
  const run: Run = { cancelled: false, transition: null };
  running = run;
  const root = document.documentElement;
  const [x, y] = from;
  const reach = Math.ceil(Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))) + 40;
  const circle = (r: number) => `circle(${r}px at ${x}px ${y}px)`;
  const added: HTMLElement[] = [];
  let changed = false;

  const change = async () => {
    // Esc may have beaten us here.
    if (run.cancelled) return;
    changed = true;
    flushSync(() => setGrid(on));
    await arrived(run);
    if (run.cancelled) return;
    if (on) added.splice(0).forEach((el) => el.remove());
    else added.push(layer("ink-light"));
    added.push(layer("ink-front"));
  };

  try {
    if (on) {
      inkLight(CHARGE / 1000);
      const light = layer("ink-light");
      added.push(light);
      light.animate({ clipPath: [circle(0), circle(reach)] }, { duration: CHARGE, easing: "ease-in", fill: "both" });
      await wait(CHARGE);
      if (run.cancelled) return;
    }

    const duration = on ? SWEEP.in : SWEEP.out;
    if (typeof document.startViewTransition !== "function") {
      await change();
      return;
    }
    root.style.setProperty("--sweep-x", `${x}px`);
    root.style.setProperty("--sweep-y", `${y}px`);
    root.classList.add("bl-sweep", on ? "bl-sweep-in" : "bl-sweep-out");
    run.transition = document.startViewTransition(change);
    run.transition.ready.then(() => {
      (on ? inkArrive : inkLeave)(duration / 1000);
      // The circle and its bright edge move by the same property on two
      // elements, so they're drawn from the same number on every frame.
      const radius = { "--ink-r": on ? ["0px", `${reach}px`] : [`${reach}px`, "0px"] } as PropertyIndexedKeyframes;
      const timing = { duration, easing: EASE, fill: "both" as const };
      root.animate(radius, { ...timing, pseudoElement: on ? "::view-transition-new(root)" : "::view-transition-old(root)" });
      document.querySelector(".ink-front")?.animate(radius, timing);
      if (!on) {
        document.querySelector(".ink-light")?.animate({ opacity: [1, 0] }, { duration: COOL, delay: duration * 0.45, easing: "ease-out", fill: "both" });
      }
    }).catch(() => {
      /* skipped: a hidden tab, or Esc. The change below still counts. */
    });
    await run.transition.finished;
  } catch {
    /* the picture failed, not the change */
  } finally {
    if (!changed && !run.cancelled) setGrid(on);
    root.classList.remove("bl-sweep", "bl-sweep-in", "bl-sweep-out");
    root.style.removeProperty("--sweep-x");
    root.style.removeProperty("--sweep-y");
    document.querySelectorAll(".ink-light, .ink-front").forEach((el) => el.remove());
    running = null;
  }
}
