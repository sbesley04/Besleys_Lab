// ---------------------------------------------------------------------------
// What playing opens up. Winning games is the only way to get a deck, a board,
// or a theme; zinc can't buy them, and nothing here can be lost again.
//
// Pure data and pure functions. The wallet (lib/wallet.ts) stores the wins and
// calls newlyUnlocked() when one lands, so the server and a guest's browser
// always agree about what just opened.
//
// EXTEND HERE: append an entry. `rule` is all the engine needs; howTo() writes
// the instruction, and the Collection page, the terminal, and the line at the
// foot of every game pick it up by themselves.
// Never rename an id or raise a threshold: people already have these.
// ---------------------------------------------------------------------------

import { DECKS, DEFAULT_DECK } from "./decks.ts";
import { BOARDS, DEFAULT_BOARD } from "./boards.ts";
import { THEMES, type ThemeName } from "./themes.ts";

export type UnlockKind = "deck" | "snake" | "tetris" | "theme";

export type Rule =
  | { kind: "start" }
  /** `n` wins, counted together across `games`. */
  | { kind: "wins"; games: readonly string[]; n: number; noun: [one: string, many: string] }
  /** A win in `n` different games. */
  | { kind: "games"; n: number }
  /** Something that happened once. */
  | { kind: "flag"; flag: string };

export interface Unlock {
  kind: UnlockKind;
  id: string;
  title: string;
  rule: Rule;
  /** For the ones that don't say how: a riddle instead. */
  riddle?: string;
}

/** The part of a wallet that unlocks are judged on. */
export interface Progress {
  /** Lifetime wins per game slug. */
  wins: Record<string, number>;
  flags: Record<string, true>;
}

// Which games count as what. These mirror the categories in
// app/games/registry.ts, and the tests fail if the two drift apart.
export const CARD_GAMES = ["solitaire", "scoundrel"] as const;
export const LOGIC_GAMES = ["sudoku", "minesweeper", "loss-surface-golf", "bayesian-detective"] as const;
export const SIMULATIONS = ["hunger-games", "life", "evolution", "genetic-garden"] as const;
export const ARCADE_GAMES = ["tetris", "snake", "2048"] as const;
const ALL_GAMES: readonly string[] = [...CARD_GAMES, ...LOGIC_GAMES, ...SIMULATIONS, ...ARCADE_GAMES];

/** Set by winning a card game on the Grid. */
export const GRID_CARD_WIN = "grid-card-win";

const cardWins = (n: number): Rule => ({ kind: "wins", games: CARD_GAMES, n, noun: ["card game", "card games"] });
const logicWins = (n: number): Rule => ({ kind: "wins", games: LOGIC_GAMES, n, noun: ["logic game", "logic games"] });
const simWins = (n: number): Rule => ({ kind: "wins", games: SIMULATIONS, n, noun: ["simulation", "simulations"] });
const arcadeWins = (n: number): Rule => ({ kind: "wins", games: ARCADE_GAMES, n, noun: ["arcade game", "arcade games"] });
const snakeWins = (n: number): Rule => ({ kind: "wins", games: ["snake"], n, noun: ["game of Snake", "games of Snake"] });
const tetrisWins = (n: number): Rule => ({ kind: "wins", games: ["tetris"], n, noun: ["game of Tetris", "games of Tetris"] });
const START: Rule = { kind: "start" };

const DECK_RULES: Record<string, { rule: Rule; riddle?: string }> = {
  [DEFAULT_DECK]: { rule: START },
  dickens: { rule: cardWins(1) },
  menagerie: { rule: cardWins(3) },
  imperial: { rule: cardWins(6) },
  sea: { rule: cardWins(10) },
  transformation: { rule: cardWins(15) },
  minchiate: { rule: cardWins(25) },
  "light-cycle": {
    rule: { kind: "flag", flag: GRID_CARD_WIN },
    riddle: "The other side of the site deals its own cards. Beat it there and it lets you keep them.",
  },
};

const BOARD_RULES: Record<string, Rule> = {
  [`snake:${DEFAULT_BOARD}`]: START,
  "snake:fernery": snakeWins(3),
  "snake:tidepool": snakeWins(6),
  "snake:orchids": snakeWins(10),
  [`tetris:${DEFAULT_BOARD}`]: START,
  "tetris:tiles": tetrisWins(3),
  "tetris:damask": tetrisWins(6),
  "tetris:radiolaria": tetrisWins(10),
};

const THEME_RULES: Record<ThemeName, Rule> = {
  blueprint: logicWins(1),
  forest: simWins(1),
  copper: arcadeWins(3),
  frost: logicWins(5),
  sunset: arcadeWins(5),
  rose: { kind: "games", n: 4 },
  slate: logicWins(10),
  plum: simWins(5),
  noir: { kind: "games", n: 8 },
};

export const UNLOCKS: Unlock[] = [
  ...DECKS.map((d): Unlock => ({ kind: "deck", id: d.id, title: d.title, ...DECK_RULES[d.id] })),
  ...BOARDS.map((b): Unlock => ({ kind: b.game, id: b.id, title: b.title, rule: BOARD_RULES[`${b.game}:${b.id}`] })),
  ...(Object.keys(THEME_RULES) as ThemeName[]).map((id): Unlock => ({ kind: "theme", id, title: THEMES[id].title, rule: THEME_RULES[id] })),
];

const KEYED = new Map(UNLOCKS.map((u) => [`${u.kind}:${u.id}`, u]));
export const findUnlock = (kind: UnlockKind, id: string) => KEYED.get(`${kind}:${id}`);

/** How far along a rule is. `have` never runs past `need`. */
export function progressOf(rule: Rule, p: Progress): { have: number; need: number } {
  switch (rule.kind) {
    case "start":
      return { have: 1, need: 1 };
    case "wins":
      return { have: Math.min(rule.n, rule.games.reduce((sum, g) => sum + (p.wins[g] ?? 0), 0)), need: rule.n };
    case "games":
      return { have: Math.min(rule.n, Object.values(p.wins).filter((n) => n > 0).length), need: rule.n };
    case "flag":
      return { have: p.flags[rule.flag] ? 1 : 0, need: 1 };
  }
}

export function ruleMet(rule: Rule, p: Progress): boolean {
  const { have, need } = progressOf(rule, p);
  return have >= need;
}

export function isUnlocked(kind: UnlockKind, id: string, p: Progress): boolean {
  const u = findUnlock(kind, id);
  return !!u && ruleMet(u.rule, p);
}

/** Everything that opened between two states. */
export function newlyUnlocked(before: Progress, after: Progress): Unlock[] {
  return UNLOCKS.filter((u) => !ruleMet(u.rule, before) && ruleMet(u.rule, after));
}

/** The instruction, or the riddle if this one is a secret. */
export function howTo(u: Unlock): string {
  if (u.riddle) return u.riddle;
  switch (u.rule.kind) {
    case "start":
      return "Yours from the start.";
    case "wins":
      return `Win ${u.rule.n} ${u.rule.noun[u.rule.n === 1 ? 0 : 1]}.`;
    case "games":
      return `Win ${u.rule.n} different games.`;
    case "flag":
      return "Find it.";
  }
}

/** Does winning this game move the rule along? */
function counts(rule: Rule, game: string, p: Progress): boolean {
  if (rule.kind === "wins") return rule.games.includes(game);
  if (rule.kind === "games") return ALL_GAMES.includes(game) && !p.wins[game];
  return false;
}

/**
 * The next thing a win in `game` works towards: the locked one with the fewest
 * wins to go. Null once that game has nothing left to open.
 */
export function nextUnlock(game: string, p: Progress): { unlock: Unlock; have: number; need: number } | null {
  let best: { unlock: Unlock; have: number; need: number } | null = null;
  for (const unlock of UNLOCKS) {
    if (!counts(unlock.rule, game, p) || ruleMet(unlock.rule, p)) continue;
    const { have, need } = progressOf(unlock.rule, p);
    if (!best || need - have < best.need - best.have) best = { unlock, have, need };
  }
  return best;
}

const KIND_LABEL: Record<UnlockKind, string> = {
  deck: "deck",
  snake: "Snake board",
  tetris: "Tetris board",
  theme: "theme",
};
/** "Menagerie deck", "Fernery Snake board", "Copper theme". "The House Deck" is left alone. */
export function unlockName(u: Unlock): string {
  return u.title.endsWith("Deck") ? u.title : `${u.title} ${KIND_LABEL[u.kind]}`;
}
