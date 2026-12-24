export interface Suspect { id: string; name: string; prior: number; note: string }
export interface Clue {
  id: string;
  label: string;
  finding: string;
  cost: number;
  /** How likely that finding is if each of them did it. */
  likelihood: Record<string, number>;
  /** What turned up instead, when the finding didn't. */
  instead?: string;
}
export interface DetectiveCase {
  id: string;
  title: string;
  setup: string;
  culprit: string;
  suspects: Suspect[];
  clues: Clue[];
}

export type DetectiveDifficulty = "guided" | "detective" | "cold";
export const DETECTIVE_MODES: Record<DetectiveDifficulty, { label: string; budget: number; costMultiplier: number; revealLikelihoods: boolean }> = {
  guided: { label: "Guided inquiry", budget: 125, costMultiplier: 0.85, revealLikelihoods: true },
  detective: { label: "Detective", budget: 100, costMultiplier: 1, revealLikelihoods: false },
  cold: { label: "Cold case", budget: 76, costMultiplier: 1.18, revealLikelihoods: false },
};

export const CASES: DetectiveCase[] = [
  {
    id: "greenhouse", title: "The Greenhouse Ledger",
    setup: "A rare seed ledger vanished during the evening watering round. Determine who removed it.",
    culprit: "mara",
    suspects: [
      { id: "mara", name: "Mara Vale", prior: 0.2, note: "A visiting botanist with temporary access." },
      { id: "olin", name: "Olin Reed", prior: 0.5, note: "The greenhouse keeper; usually alone after six." },
      { id: "ves", name: "Ves North", prior: 0.3, note: "An archivist who catalogued the ledger last week." },
    ],
    clues: [
      { id: "mud", label: "Analyze the mud", finding: "The sample contains imported volcanic grit.", cost: 22, likelihood: { mara: 0.82, olin: 0.18, ves: 0.12 } },
      { id: "lock", label: "Inspect the cabinet lock", finding: "The lock was opened cleanly with a cataloguing key.", cost: 26, likelihood: { mara: 0.25, olin: 0.45, ves: 0.78 } },
      { id: "pollen", label: "Test the coat pollen", finding: "Night-blooming cereus pollen is present.", cost: 18, likelihood: { mara: 0.72, olin: 0.5, ves: 0.08 } },
      { id: "clock", label: "Check the irrigation clock", finding: "The logged watering time was manually overwritten.", cost: 30, likelihood: { mara: 0.45, olin: 0.76, ves: 0.2 } },
    ],
  },
  {
    id: "observatory", title: "Signal from the Plum Observatory",
    setup: "Someone redirected the telescope during a once-a-year transit. Identify the operator before the data window closes.",
    culprit: "ida",
    suspects: [
      { id: "ida", name: "Ida Quill", prior: 0.25, note: "Designed the tracking software." },
      { id: "cal", name: "Cal Mercer", prior: 0.45, note: "Was scheduled on the telescope." },
      { id: "ren", name: "Ren Ash", prior: 0.3, note: "Maintains the mechanical drive." },
    ],
    clues: [
      { id: "log", label: "Recover the command log", finding: "The command used an undocumented software alias.", cost: 28, likelihood: { ida: 0.9, cal: 0.25, ren: 0.1 } },
      { id: "oil", label: "Sample the control oil", finding: "Fresh machine oil is on the override lever.", cost: 20, likelihood: { ida: 0.15, cal: 0.35, ren: 0.82 } },
      { id: "badge", label: "Audit badge entries", finding: "A shared service badge entered at 02:14.", cost: 16, likelihood: { ida: 0.55, cal: 0.42, ren: 0.48 } },
      { id: "note", label: "Examine the margin note", finding: "The coordinate shorthand matches the software documentation.", cost: 24, likelihood: { ida: 0.78, cal: 0.2, ren: 0.16 } },
    ],
  },
  {
    id: "specimen", title: "The Mislabelled Specimen",
    setup: "A preserved lake specimen was swapped for a common decoy before an external review. Four people handled the collection.",
    culprit: "niko",
    suspects: [
      { id: "niko", name: "Niko Bell", prior: 0.12, note: "A junior technician assigned to cold storage." },
      { id: "sela", name: "Sela Ward", prior: 0.38, note: "The collection curator and final signatory." },
      { id: "tomas", name: "Tomas Pike", prior: 0.3, note: "Transported the specimen from the lake." },
      { id: "june", name: "June Orra", prior: 0.2, note: "Photographed the collection for the review." },
    ],
    clues: [
      { id: "frost", label: "Read the freezer telemetry", finding: "The case was opened during the junior night shift.", cost: 18, likelihood: { niko: 0.82, sela: 0.24, tomas: 0.18, june: 0.2 } },
      { id: "label", label: "Analyze label adhesive", finding: "The replacement label came from the transport kit.", cost: 23, likelihood: { niko: 0.3, sela: 0.18, tomas: 0.75, june: 0.22 } },
      { id: "photo", label: "Enhance the intake photograph", finding: "The original jar was still present after transport.", cost: 27, likelihood: { niko: 0.72, sela: 0.44, tomas: 0.08, june: 0.58 } },
      { id: "print", label: "Dust the cabinet latch", finding: "A partial print is consistent with small nitrile gloves.", cost: 16, likelihood: { niko: 0.58, sela: 0.3, tomas: 0.26, june: 0.42 } },
      { id: "motive", label: "Audit accession corrections", finding: "Someone concealed an earlier logging mistake by the junior technician.", cost: 31, likelihood: { niko: 0.9, sela: 0.15, tomas: 0.12, june: 0.1 } },
    ],
  },
  {
    id: "server", title: "The Vanishing Training Run",
    setup: "A record-setting model disappeared hours before a demonstration. The deletion token was valid, but its owner is disputed.",
    culprit: "aoife",
    suspects: [
      { id: "aoife", name: "Aoife Lin", prior: 0.18, note: "Built the baseline model and opposed the demo." },
      { id: "ben", name: "Ben Rook", prior: 0.42, note: "Owned the production token used for deletion." },
      { id: "cy", name: "Cy Moss", prior: 0.25, note: "Maintained experiment tracking." },
      { id: "dev", name: "Dev Ives", prior: 0.15, note: "Prepared slides from the missing run." },
    ],
    clues: [
      { id: "token", label: "Trace the deletion token", finding: "The token was copied from an unlocked production shell.", cost: 16, likelihood: { aoife: 0.52, ben: 0.78, cy: 0.38, dev: 0.24 } },
      { id: "cache", label: "Recover the command cache", finding: "The command used an alias documented only in baseline notes.", cost: 25, likelihood: { aoife: 0.84, ben: 0.18, cy: 0.3, dev: 0.14 } },
      { id: "slides", label: "Inspect slide revision history", finding: "The suspicious chart was added after the run vanished.", cost: 21, likelihood: { aoife: 0.2, ben: 0.2, cy: 0.25, dev: 0.72 } },
      { id: "metrics", label: "Recompute held-out metrics", finding: "The record score came from data leakage in the new pipeline.", cost: 29, likelihood: { aoife: 0.76, ben: 0.32, cy: 0.6, dev: 0.22 } },
      { id: "door", label: "Check laboratory entry logs", finding: "Aoife entered nine minutes before the token was copied.", cost: 19, likelihood: { aoife: 0.74, ben: 0.28, cy: 0.2, dev: 0.18 } },
    ],
  },
];

export function clueCost(clue: Clue, difficulty: DetectiveDifficulty): number {
  return Math.ceil(clue.cost * DETECTIVE_MODES[difficulty].costMultiplier);
}

export function initialBeliefs(c: DetectiveCase): Record<string, number> {
  return Object.fromEntries(c.suspects.map((s) => [s.id, s.prior]));
}

/** Bayes' rule. A clue with `instead` came up the other way, which is evidence
 *  too: it's what each of them would have left the rest of the time. */
export function updateBeliefs(
  beliefs: Record<string, number>,
  clue: Clue,
): Record<string, number> {
  const weighted = Object.fromEntries(Object.keys(beliefs).map((id) => [id, beliefs[id] * chance(clue, id)]));
  const total = Object.values(weighted).reduce((a, b) => a + b, 0);
  if (total <= 0) return beliefs;
  return Object.fromEntries(Object.entries(weighted).map(([id, value]) => [id, value / total]));
}

/** How likely what turned up was, if `suspect` did it. */
export function chance(clue: Clue, suspect: string): number {
  const p = clue.likelihood[suspect] ?? 0;
  return clue.instead ? 1 - p : p;
}

/** How far apart a test pulls the suspects, before you know the answer: 1 tells
 *  you nothing. */
export function spread(clue: Clue): number {
  const p = Object.values(clue.likelihood);
  return Math.max(...p) / Math.max(0.01, Math.min(...p));
}

export function confidence(beliefs: Record<string, number>, suspect: string): number {
  return beliefs[suspect] ?? 0;
}

// ---------------------------------------------------------------------------
// New cases. The culprit is drawn from the odds you're shown, and each test
// comes up the way it would for that culprit, so the numbers on the page are
// the real ones: someone you're 80% sure of did it four times in five.
// ---------------------------------------------------------------------------

const NAMES = [
  "Ada Finch", "Barnaby Coil", "Clemence Ott", "Dorian Pell", "Edith Marsh", "Felix Thorne", "Greta Lund", "Hollis Wray", "Imogen Tarn", "Jonas Birch",
  "Kit Sorrel", "Lottie Vane", "Magnus Dell", "Nell Ashby", "Otto Reeve", "Pearl Quist", "Rufus Hale", "Sylvie Crane", "Theo Marl", "Una Frost",
];

const THEFTS = [
  { title: "The Orchid That Wasn't There", setup: "A blue orchid was dug out of its pot in the glasshouse overnight. The pot was left behind." },
  { title: "Eleven Butterflies", setup: "The museum's drawer of swallowtails holds twelve. This morning it held eleven." },
  { title: "The Missing Tide Table", setup: "Somebody tore August out of the harbor master's book, and the boats go out on Friday." },
  { title: "A Quiet Orrery", setup: "Saturn has been unscrewed from the brass orrery in the reading room." },
  { title: "The Prize Marrow", setup: "The winning marrow was gone from the tent before the judges had finished their tea." },
  { title: "One Sheet Short", setup: "The engraver's last proof of the great fern plate has walked out of the print shop." },
  { title: "The Wrong Violin", setup: "The violin in the case is a good copy. It wasn't a copy on Tuesday." },
  { title: "Sixpence in the Pudding", setup: "The old coin that goes in the pudding every year is not in the pudding." },
];

// A habit, the test that looks for it, and what the test says either way.
const HABITS = [
  { id: "mud", habit: "walks in across the north field", test: "Look at the doormat", yes: "Fresh mud, from the north field.", no: "The mat is clean and dry." },
  { id: "ink", habit: "writes in green ink", test: "Test the smudge on the desk", yes: "It's green ink.", no: "Soot from the lamp, nothing more." },
  { id: "pipe", habit: "smokes a pipe", test: "Smell the curtains", yes: "Pipe smoke, a few hours old.", no: "Dust and lavender." },
  { id: "left", habit: "is left-handed", test: "Study the scratches on the lock", yes: "Made by someone left-handed.", no: "Made by someone right-handed." },
  { id: "tall", habit: "never needs the library ladder", test: "Dust the top shelf", yes: "Fingerprints, and no sign of the ladder.", no: "The ladder was dragged over to reach it." },
  { id: "key", habit: "has a key to the side door", test: "Check the side door", yes: "Unlocked with a key.", no: "Forced, and not neatly." },
  { id: "dog", habit: "feeds the dog", test: "Ask if the dog barked", yes: "Not once.", no: "For a full minute, a little after one." },
  { id: "late", habit: "sits up reading until all hours", test: "Ask the neighbors about lights", yes: "A lamp was lit well after midnight.", no: "The house was dark by eleven." },
  { id: "debt", habit: "owes money in town", test: "Write to the pawnbroker", yes: "Somebody came in asking about prices.", no: "Nobody has been in all week." },
  { id: "french", habit: "learned French abroad", test: "Read the note in the grate", yes: "What's left of it is in French.", no: "What's left of it is in English." },
  { id: "bicycle", habit: "goes everywhere by bicycle", test: "Walk the lane", yes: "One bicycle track, out and back.", no: "Footprints only." },
];

export function makeCase(rng: () => number, id = "new"): DetectiveCase {
  const take = <T,>(from: readonly T[], n: number): T[] => {
    const left = from.slice();
    return Array.from({ length: n }, () => left.splice(Math.floor(rng() * left.length), 1)[0]);
  };
  const between = (lo: number, hi: number) => lo + rng() * (hi - lo);
  const round = (n: number) => Math.round(n * 100) / 100;

  const count = 3 + Math.floor(rng() * 3);
  const names = take(NAMES, count);
  const ids = names.map((n) => n.split(" ")[0].toLowerCase());
  const tests = take(HABITS, 6);
  // Everyone gets two or three habits, and every test is about somebody but
  // never about everybody.
  const has = new Map(tests.map((t) => [t.id, new Set<string>()]));
  for (const who of ids) for (const t of take(tests, 2 + Math.floor(rng() * 2))) has.get(t.id)!.add(who);
  for (const t of tests) {
    const set = has.get(t.id)!;
    if (set.size === 0) set.add(take(ids, 1)[0]);
    if (set.size === count) set.delete(take(ids, 1)[0]);
  }

  const weights = ids.map(() => between(1, 3));
  const sum = weights.reduce((a, b) => a + b, 0);
  const priors = weights.map((w) => round(w / sum));
  priors[0] = round(priors[0] + 1 - priors.reduce((a, b) => a + b, 0));
  let roll = rng();
  let who = priors.findIndex((p) => (roll -= p) < 0);
  if (who < 0) who = count - 1;
  const culprit = ids[who];

  const clues = tests.map((t): Clue => {
    const likelihood = Object.fromEntries(ids.map((s) => [s, round(has.get(t.id)!.has(s) ? between(0.7, 0.92) : between(0.08, 0.34))]));
    const found = rng() < likelihood[culprit];
    return { id: t.id, label: t.test, finding: found ? t.yes : t.no, cost: Math.round(between(14, 30)), likelihood, ...(found ? {} : { instead: t.no }) };
  });

  const list = (parts: string[]) => (parts.length < 2 ? parts.join("") : `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`);
  return {
    id, culprit, clues,
    ...take(THEFTS, 1)[0],
    suspects: ids.map((s, i) => {
      const habits = tests.filter((t) => has.get(t.id)!.has(s)).map((t) => t.habit);
      const note = habits.length > 0 ? list(habits) : "keeps to themselves";
      return { id: s, name: names[i], prior: priors[i], note: `${note[0].toUpperCase()}${note.slice(1)}.` };
    }),
  };
}
