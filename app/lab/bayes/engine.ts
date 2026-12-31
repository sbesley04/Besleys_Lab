// ---------------------------------------------------------------------------
// What a positive test means. No React.
//
// Of everyone who tests positive, some are sick and were caught, and some are
// healthy and unlucky. The chance you're sick is just how many of the first
// kind there are among them all.
// ---------------------------------------------------------------------------

export interface Test {
  /** Of the sick, how many it catches. */
  catches: number;
  /** Of the healthy, how many it clears. */
  clears: number;
}

/** The chance of being sick after this many positives in a row. */
export function afterPositives(common: number, t: Test, times = 1): number {
  const sick = common * t.catches ** times;
  const well = (1 - common) * (1 - t.clears) ** times;
  return sick + well === 0 ? 0 : sick / (sick + well);
}

/** The chance of being sick after a negative. */
export function afterNegative(common: number, t: Test): number {
  const sick = common * (1 - t.catches);
  const well = (1 - common) * t.clears;
  return sick + well === 0 ? 0 : sick / (sick + well);
}

/** How many times over a positive multiplies the odds. */
export const weight = (t: Test) => (t.clears >= 1 ? Infinity : t.catches / (1 - t.clears));

/** Who would be left out of a crowd after testing this many times and sending
 *  the negatives home each time. Whole people, so each count is rounded. */
export function crowd(size: number, common: number, t: Test, times: number): { sick: number; well: number } {
  const sick = Math.round(size * common);
  return { sick: Math.round(sick * t.catches ** times), well: Math.round((size - sick) * (1 - t.clears) ** times) };
}

export interface Case extends Test { key: string; name: string; common: number }
export const CASES: Case[] = [
  { key: "rare", name: "Rare", common: 0.001, catches: 0.99, clears: 0.99 },
  { key: "screening", name: "Screening", common: 0.008, catches: 0.9, clears: 0.93 },
  { key: "textbook", name: "Textbook", common: 0.01, catches: 0.99, clears: 0.95 },
  { key: "symptoms", name: "Has symptoms", common: 0.4, catches: 0.9, clears: 0.9 },
];

export function percent(v: number): string {
  if (v > 0 && v < 0.001) return "under 0.1%";
  if (v > 0.999 && v < 1) return "over 99.9%";
  return `${v < 0.1 || v > 0.99 ? Number((v * 100).toFixed(1)) : Math.round(v * 100)}%`;
}

/** Every tenth of a percent, for a dial where each one counts. */
export const tenths = (v: number) => `${Number((v * 100).toFixed(1))}%`;

/** "1 in 1,000" for the rare, a percentage once that reads better. */
export const howCommon = (v: number) => (v < 0.095 ? `1 in ${Math.round(1 / v).toLocaleString("en-US")}` : percent(v));
