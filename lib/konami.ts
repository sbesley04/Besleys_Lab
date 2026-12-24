// The code that opens the Grid. Pure: EggEffects.tsx listens to the keyboard
// (and to the arcade cabinets' joysticks) and feeds each press through here.

export const KONAMI = [
  "ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown",
  "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight",
  "b", "a",
] as const;

/** Fired on window by anything that isn't a keyboard: detail is { key }. */
export const KONAMI_KEY_EVENT = "bl:konami-key";

/**
 * How much of the code has been entered after one more key. A wrong key falls
 * back to the longest start of the code the latest presses still spell, so an
 * extra ↑ at the beginning doesn't throw the rest away. Equal to
 * KONAMI.length when the code is complete.
 */
export function advanceKonami(progress: number, key: string): number {
  const k = key.length === 1 ? key.toLowerCase() : key;
  const entered = [...KONAMI.slice(0, progress), k];
  for (let n = Math.min(entered.length, KONAMI.length); n > 0; n--) {
    if (KONAMI.slice(0, n).every((want, i) => want === entered[entered.length - n + i])) return n;
  }
  return 0;
}
