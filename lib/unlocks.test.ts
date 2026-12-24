// The catalogues that progression is built from: decks, boards, themes, what
// opens them, and the clues to the hidden things. Mostly these catch a new
// entry that was only half added. Run with: npm run test:unlocks
import { existsSync, readFileSync } from "node:fs";
import { games } from "../app/games/registry.ts";
import { ICONS } from "../app/_components/icons.ts";
import { ACHIEVEMENTS, WIN_TROPHIES } from "./achievements.ts";
import { ART_CREDITS } from "./artCredits.ts";
import { BOARDS, boardById, boardsFor } from "./boards.ts";
import { DECKS, deckBack, deckById, deckPreview, deckSheet, sheetPosition, JOKER_SRC } from "./decks.ts";
import { CAPSULES, FORTUNES, PRIZES } from "./prizes.ts";
import { THEME_NAMES, THEMES } from "./themes.ts";
import {
  ARCADE_GAMES, CARD_GAMES, LOGIC_GAMES, SIMULATIONS, UNLOCKS, GRID_CARD_WIN,
  findUnlock, howTo, isUnlocked, newlyUnlocked, nextUnlock, progressOf, unlockName, type Progress,
} from "./unlocks.ts";

let fail = 0;
const ok = (c: boolean, n: string) => { if (!c) { fail++; console.log("FAIL:", n); } };
const inPublic = (src: string) => existsSync(new URL(`../public${src}`, import.meta.url));
const unique = (list: string[]) => new Set(list).size === list.length;
const same = (a: readonly string[], b: readonly string[]) => [...a].sort().join() === [...b].sort().join();

// ---------- the artwork is really there ----------
ok(DECKS.length === 8 && unique(DECKS.map((d) => d.id)), "eight decks, no two alike");
for (const d of DECKS) ok(inPublic(deckSheet(d.id)) && inPublic(deckBack(d.id)) && inPublic(deckPreview(d.id)), `${d.id} has a sheet, a back, and a preview`);
ok(inPublic(JOKER_SRC), "the joker is in the box");
ok(deckById("nope").id === "house" && deckById(null).id === "house", "an unknown deck is the house deck");
ok(sheetPosition(0, 1).x === "0%" && sheetPosition(0, 1).y === "0%", "ace of spades is the first card on the sheet");
ok(sheetPosition(3, 13).x === "100%" && sheetPosition(3, 13).y === "100%", "king of clubs is the last");
for (const b of BOARDS) ok(!b.src || inPublic(b.src), `${b.id} board has its picture`);
ok(unique(BOARDS.map((b) => `${b.game}:${b.id}`)), "board ids are unique within a game");
ok(boardById("snake", "tiles").id === "graph", "a Tetris board isn't a Snake board");
ok(boardsFor("snake").length > 1 && boardsFor("tetris").length > 1, "both games have boards to earn");

const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
for (const t of THEME_NAMES) {
  const block = css.slice(css.indexOf(`:root[data-theme='${t}'] {`)).split("}")[0].toLowerCase();
  const token = (name: string) => block.match(new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`))?.[1];
  ok(THEMES[t].swatch.join() === [token("paper"), token("ink"), token("accent")].join(), `${t}'s swatch is the paint in globals.css`);
}

const credited = new Set(ART_CREDITS.flatMap((c) => c.used));
for (const src of [...DECKS.map((d) => deckSheet(d.id)), ...BOARDS.flatMap((b) => (b.src ? [b.src] : []))]) {
  ok(credited.has(src), `${src} is credited`);
}
for (const src of credited) ok(inPublic(src), `the credit for ${src} is for a file we have`);

// ---------- the rules ----------
const inCategory = (c: string) => games.filter((g) => g.category === c).map((g) => g.slug);
ok(same(CARD_GAMES, inCategory("cards")), "card games match the registry");
ok(same(LOGIC_GAMES, inCategory("logic")), "logic games match the registry");
ok(same(SIMULATIONS, inCategory("simulations")), "simulations match the registry");
ok(same(ARCADE_GAMES, inCategory("arcade")), "arcade games match the registry");

ok(UNLOCKS.every((u) => u.rule !== undefined), "everything on the shelf has a rule");
ok(unique(UNLOCKS.map((u) => `${u.kind}:${u.id}`)) && unique(UNLOCKS.map(unlockName)), "unlocks have ids and names of their own");
ok(UNLOCKS.every((u) => howTo(u).length > 0 && !howTo(u).includes("?")), "every one says how, or hints at it");

const none: Progress = { wins: {}, flags: {} };
ok(isUnlocked("deck", "house", none) && isUnlocked("snake", "graph", none) && isUnlocked("tetris", "graph", none), "you start with something in every slot");
ok(!isUnlocked("deck", "dickens", none) && !isUnlocked("deck", "nope", none), "and nothing else");
ok(isUnlocked("theme", "rose", { ...none, wins: { tetris: 1, snake: 1, sudoku: 1, solitaire: 1 } }), "Rose is for four different games");
ok(!isUnlocked("theme", "rose", { ...none, wins: { tetris: 40 } }), "not for one game forty times");
ok(isUnlocked("deck", "light-cycle", { wins: {}, flags: { [GRID_CARD_WIN]: true } }), "the Light-Cycle deck is for winning on the Grid");
ok(findUnlock("deck", "minchiate")!.rule.kind === "wins" && progressOf(findUnlock("deck", "minchiate")!.rule, { ...none, wins: { solitaire: 99 } }).have === 25, "progress stops at the goal");
ok(newlyUnlocked(none, { ...none, wins: { solitaire: 3 } }).map((u) => u.id).join() === "dickens,menagerie", "three wins at once open both decks");

// A player who only ever wins one game is always told what's next, until there's nothing.
for (const { slug } of games) {
  const wins: Record<string, number> = {};
  let told = 0;
  for (let i = 0; i < 60; i++) {
    const next = nextUnlock(slug, { wins, flags: {} });
    if (next) {
      told++;
      ok(next.have < next.need, `${slug}: what's next isn't already open`);
    }
    wins[slug] = (wins[slug] ?? 0) + 1;
  }
  ok(told > 0, `winning ${slug} works towards something`);
  ok(nextUnlock(slug, { wins, flags: {} }) === null, `${slug} runs out in the end`);
}

ok(nextUnlock("prizes", none) === null, "pages that aren't games don't count towards anything");

// ---------- the hidden things ----------
const hidden = ACHIEVEMENTS.filter((a) => a.hidden);
for (const a of hidden) {
  ok(!!a.riddle && !a.riddle.includes("???"), `${a.key} has a riddle`);
  ok(FORTUNES.some((f) => f.about === a.key), `a fortune cookie knows about ${a.key}`);
}
ok(FORTUNES.every((f) => !f.about || hidden.some((a) => a.key === f.about)), "no cookie points at something that isn't hidden");
ok(Object.keys(WIN_TROPHIES).every((k) => ACHIEVEMENTS.some((a) => a.key === k)), "win trophies are real achievements");
ok(Object.values(WIN_TROPHIES).every((slug) => games.some((g) => g.slug === slug)), "for real games");

const icons = new Set(Object.keys(ICONS));
ok([...ACHIEVEMENTS, ...PRIZES, ...CAPSULES].every((x) => icons.has(x.icon)), "every trophy, prize, and capsule has a drawn icon");

console.log(fail ? `${fail} unlock test(s) failed` : "unlocks: all tests passed");
process.exit(fail ? 1 : 0);
