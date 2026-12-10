// Pure-logic tests for the Terminal tab's tree and shell. Run with:
//   npm run test:terminal   (node --experimental-strip-types)
import {
  buildTree,
  bookcaseFolderNames,
  complete,
  formatPath,
  initialCwd,
  libraryCases,
  listSections,
  nodeAt,
  resolvePath,
  run,
  slugifyName,
  tokenize,
  UNAVAILABLE,
  type TermDir,
  type TreeInput,
} from "./engine.ts";
import { GAME_CATEGORY_LABELS, GAME_CATEGORY_ORDER, games } from "../games/registry.ts";
import { demos } from "../lab/registry.ts";

let fail = 0;
const ok = (c: boolean, n: string) => { if (!c) { fail++; console.log("FAIL:", n); } };
const eq = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

const input: TreeInput = {
  posts: [
    { slug: "first-post", title: "First post" },
    { slug: "second", title: "Second" },
  ],
  demos: [{ slug: "k-means", title: "k-Means" }],
  games: [
    { slug: "snake", title: "Snake", category: "arcade" },
    { slug: "solitaire", title: "Solitaire", category: "cards" },
    { slug: "sudoku", title: "Sudoku", category: "logic" },
  ],
  gameCategories: [
    { key: "arcade", label: "Arcade classics" },
    { key: "cards", label: "Card table" },
    { key: "logic", label: "Logic & strategy" },
    { key: "simulations", label: "Living systems" },
  ],
  books: [
    { slug: "dune", title: "Dune", author: "Herbert", bookcase: 0 },
    { slug: "emma", title: "Emma", author: "Austen", bookcase: 2 },
    { slug: "ubik", title: "Ubik", author: "Dick", bookcase: 3 },
    { slug: "solaris", title: "Solaris", author: "Lem", bookcase: 0 },
  ],
  bookcases: [
    { idx: 0, name: "Sci-Fi Shelf" },
    { idx: 1, name: "Empty Case" },
    { idx: 2, name: "" },
    { idx: 3, name: "sci fi shelf" },
  ],
};
const root = buildTree(input);

// ---------- naming ----------
ok(slugifyName("Sci-Fi Shelf") === "sci-fi-shelf", "slugify basic");
ok(slugifyName("  Sam’s Café!! ") === "sams-cafe", "slugify strips apostrophes, accents, punctuation");
ok(slugifyName("***") === "", "slugify can come out empty");
const names = bookcaseFolderNames([{ idx: 3, name: "A" }, { idx: 0, name: "a" }, { idx: 1, name: "" }, { idx: 2, name: "?!" }]);
ok(names.get(0) === "a" && names.get(3) === "a-2", "duplicate names get numeric suffixes in idx order");
ok(names.get(1) === "case-2" && names.get(2) === "case-3", "blank or unslug-able names fall back to case-<idx+1>");
ok(eq(libraryCases([{ idx: 5, name: "X" }], [7, 5, 5]), [{ idx: 5, name: "X" }, { idx: 7, name: "" }]), "libraryCases: only cases with books, sorted, rowless cases unnamed");

// ---------- tree shape ----------
ok(eq(root.children.map((c) => c.name), ["blog", "lab", "games", "library"]), "four top-level folders, in order");
const gamesDir = nodeAt(root, ["games"]) as TermDir;
ok(eq(gamesDir.children.map((c) => c.name), ["arcade", "cards", "logic", "simulations", "casino", "prizes"]), "games: category folders then casino and prizes");
ok((nodeAt(root, ["games", "simulations"]) as TermDir).children.length === 0, "empty category is an empty folder");
const lib = nodeAt(root, ["library"]) as TermDir;
ok(eq(lib.children.map((c) => c.name), ["sci-fi-shelf", "case-3", "sci-fi-shelf-2"]), "library: one folder per case with books; blank → case-N; clash → -2; empty case hidden");
ok(eq((nodeAt(root, ["library", "sci-fi-shelf"]) as TermDir).children.map((c) => c.name), ["dune", "solaris"]), "books land in their bookcase folder");
const ubik = nodeAt(root, ["library", "sci-fi-shelf-2", "ubik"]);
ok(ubik?.kind === "file" && ubik.href === "/library/ubik?case=3", "book links carry their bookcase");
const snake = nodeAt(root, ["games", "arcade", "snake"]);
ok(snake?.kind === "file" && snake.href === "/games/snake", "game link");
ok(nodeAt(root, ["games", "casino"])?.kind === "file", "casino is a file in games/");

// The real registries: every game lands in exactly one category folder.
const real = buildTree({
  posts: [],
  demos,
  games,
  gameCategories: GAME_CATEGORY_ORDER.map((key) => ({ key, label: GAME_CATEGORY_LABELS[key] })),
  books: [],
  bookcases: [],
});
const realGameFiles = (nodeAt(real, ["games"]) as TermDir).children
  .filter((c): c is TermDir => c.kind === "dir")
  .flatMap((d) => d.children.map((c) => c.name));
ok(realGameFiles.length === games.length && games.every((g) => realGameFiles.includes(g.slug)), "every registry game appears once");
ok((nodeAt(real, ["lab"]) as TermDir).children.length === demos.length, "every lab demo appears");

// Outages.
const down = buildTree({ ...input, posts: null, books: null });
ok((nodeAt(down, ["blog"]) as TermDir).error === UNAVAILABLE, "blog outage flagged");
ok((nodeAt(down, ["library"]) as TermDir).error === UNAVAILABLE, "library outage flagged");
ok(run(down, [], "ls blog").lines[0].type === "text", "ls on an unreadable folder reports the outage");

// ---------- paths ----------
ok(formatPath([]) === "~" && formatPath(["games", "cards"]) === "~/games/cards", "formatPath");
ok(eq(resolvePath(root, [], "games/cards"), ["games", "cards"]), "relative path");
ok(eq(resolvePath(root, ["games", "cards"], ".."), ["games"]), "..");
ok(eq(resolvePath(root, ["games", "cards"], "../../lab"), ["lab"]), "../../");
ok(eq(resolvePath(root, ["games"], "~"), []), "~");
ok(eq(resolvePath(root, ["games"], "~/blog/"), ["blog"]), "~/ with trailing slash");
ok(eq(resolvePath(root, ["games"], "/library"), ["library"]), "leading / is root");
ok(eq(resolvePath(root, [], "GAMES/Cards"), ["games", "cards"]), "case-insensitive");
ok(eq(resolvePath(root, [], ".."), []), ".. at root stays at root");
ok(resolvePath(root, [], "nope") === null, "missing path");
ok(resolvePath(root, [], "games/casino/x") === null, "cannot walk through a file");
ok(eq(initialCwd(root, "games/cards"), ["games", "cards"]), "deep link to a folder");
ok(eq(initialCwd(root, "games/casino"), []), "deep link to a file falls back to ~");
ok(eq(initialCwd(root, "bogus"), []), "bad deep link falls back to ~");
ok(eq(tokenize(`open "two words"  x`), ["open", "two words", "x"]), "tokenize quotes");

// ---------- commands ----------
let r = run(root, [], "cd games");
ok(eq(r.cwd, ["games"]) && r.lines.length === 0, "cd into folder");
r = run(root, ["games"], "cd cards");
ok(eq(r.cwd, ["games", "cards"]), "cd relative");
r = run(root, ["games", "cards"], "cd");
ok(eq(r.cwd, []), "bare cd goes home");
r = run(root, [], "cd nowhere");
ok(eq(r.cwd, []) && r.lines[0].type === "text" && r.lines[0].tone === "error", "cd to missing folder errors and stays");
r = run(root, ["games"], "cd casino");
ok(eq(r.cwd, ["games"]) && r.lines[0].type === "text" && /not a folder/.test(r.lines[0].text), "cd into a file errors");
r = run(root, [], "ls");
ok(r.lines[0].type === "listing" && r.lines[0].entries.length === 4 && r.lines[0].entries.every((e) => e.kind === "dir"), "ls at root lists four folders");
r = run(root, [], "ls games/cards");
ok(r.lines[0].type === "listing" && r.lines[0].entries[0].href === "/games/solitaire" && eq(r.lines[0].entries[0].path, ["games", "cards", "solitaire"]), "ls with a path, entries carry href and path");
r = run(root, [], "ls games/simulations");
ok(r.lines[0].type === "text" && r.lines[0].text === "(empty)", "ls on an empty folder");
r = run(root, [], "ls zzz");
ok(r.lines[0].type === "text" && r.lines[0].tone === "error", "ls missing folder errors");
r = run(root, ["games", "arcade"], "open snake");
ok(r.navigate === "/games/snake" && eq(r.cwd, ["games", "arcade"]), "open a file navigates, cwd unchanged");
r = run(root, [], "open games");
ok(eq(r.cwd, ["games"]) && r.lines[0].type === "listing" && !r.navigate, "open a folder walks in and lists it");
r = run(root, ["games", "arcade"], "snake");
ok(r.navigate === "/games/snake", "bare name opens");
r = run(root, [], "library/case-3/emma");
ok(r.navigate === "/library/emma?case=2", "bare path opens");
r = run(root, [], "rm -rf /");
ok(r.lines[0].type === "text" && /command not found/.test(r.lines[0].text), "unknown command");
r = run(root, [], "open");
ok(r.lines[0].type === "text" && r.lines[0].tone === "error", "open with no argument errors");
ok(run(root, [], "clear").clear === true, "clear");
ok(run(root, ["lab"], "pwd").lines[0].type === "text", "pwd prints");
ok(run(root, [], "HELP").lines.length > 3, "commands are case-insensitive");
ok(eq(run(root, ["lab"], "   ").cwd, ["lab"]) && run(root, [], "").lines.length === 0, "blank input is a no-op");

// ---------- completion ----------
let c = complete(root, [], "cd ga");
ok(c.input === "cd games/" && c.options.length === 0, "complete folder with trailing slash");
c = complete(root, [], "cd games/ca");
ok(c.input === "cd games/ca" && eq(c.options, ["cards/", "casino"]), "ambiguous: offers both, no change when nothing shared");
c = complete(root, [], "cd games/car");
ok(c.input === "cd games/cards/", "nested completion");
c = complete(root, ["games", "arcade"], "open sn");
ok(c.input === "open snake", "file completes without slash");
c = complete(root, [], "l");
ok(c.input === "l" && c.options.includes("ls ") && c.options.includes("lab/") && c.options.includes("library/"), "first word offers commands and names");
c = complete(root, [], "cl");
ok(c.input === "clear ", "unique command completes with a space");
c = complete(root, [], "cd lib");
ok(c.input === "cd library/", "lib → library/");
c = complete(root, [], "cd library/s");
ok(c.input === "cd library/sci-fi-shelf" && c.options.length === 2, "extends to the shared prefix");
c = complete(root, [], "cd xyz/a");
ok(c.input === "cd xyz/a" && c.options.length === 0, "completion in a missing folder is a no-op");

// ---------- list view ----------
const sections = listSections(root);
ok(eq(sections.map((s) => s.path.join("/")), [
  "blog",
  "lab",
  "games",
  "games/arcade",
  "games/cards",
  "games/logic",
  "games/simulations",
  "library/sci-fi-shelf",
  "library/case-3",
  "library/sci-fi-shelf-2",
]), "list sections in tree order, grouped by folder");
ok(eq(sections.find((s) => s.path.join("/") === "games/cards")!.trail, ["Games", "Card table"]), "section heading trail");
ok(eq(sections.find((s) => s.path.join("/") === "library/case-3")!.trail, ["Library", "Bookcase 3"]), "unnamed bookcase heading");
ok(listSections(down).some((s) => s.path.join("/") === "blog" && s.error === UNAVAILABLE), "outage shows in list view");

if (fail) console.log(`${fail} terminal test(s) failed`);
else console.log("terminal engine: all tests passed");
process.exit(fail ? 1 : 0);
