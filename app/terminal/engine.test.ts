import { complete, displayPath, folderHref, listing, resolve, run, toCwd, type Tree } from "./engine.ts";
import { buildTree } from "./tree.ts";
import { games } from "../games/registry.ts";
import { demos } from "../lab/registry.ts";
import { isGameSpace } from "../../lib/gameSpace.ts";

let fail = 0;
const ok = (cond: boolean, name: string) => { if (!cond) { fail++; console.log("FAIL:", name); } };

const e = (name: string, href: string, desc = "") => ({ name, title: name.toUpperCase(), desc, href });
const tree: Tree = [
  { name: "blog", title: "Blog", desc: "writing", entries: [], note: "No posts yet." },
  { name: "lab", title: "Lab", desc: "demos", entries: [e("k-means", "/lab/k-means", "clustering"), e("svm", "/lab/svm"), e("shared", "/lab/shared")] },
  { name: "games", title: "Games", desc: "games", entries: [e("snake", "/games/snake"), e("solitaire", "/games/solitaire"), e("sudoku", "/games/sudoku"), e("shared", "/games/shared")] },
];
const rows = (r: { out: ReturnType<typeof listing> }) => r.out.flatMap((o) => (o.kind === "rows" ? o.rows : []));
const text = (r: { out: ReturnType<typeof listing> }) => r.out.flatMap((o) => (o.kind === "text" ? [o.text] : [])).join("\n");

// Listing
ok(rows(run(tree, "", "ls")).map((r) => r.name).join() === "blog/,lab/,games/", "ls at root lists every folder");
ok(rows(run(tree, "lab", "ls"))[0].dir === "", "a folder listing starts with a way back up");
ok(rows(run(tree, "lab", "ls -la")).length === 4, "ls ignores flags");
ok(rows(run(tree, "", "ls games")).length === 5 && run(tree, "", "ls games").cwd === "", "ls <folder> lists without moving");
ok(text(run(tree, "", "cd blog")).includes("No posts yet"), "a folder's note is printed");

// Moving
ok(run(tree, "", "cd lab").cwd === "lab", "cd enters a folder");
ok(run(tree, "", "cd lab/").cwd === "lab", "cd tolerates a trailing slash");
ok(run(tree, "", "CD LAB").cwd === "lab", "commands and paths ignore case");
ok(run(tree, "lab", "cd ..").cwd === "", "cd .. goes up");
ok(run(tree, "", "cd ..").cwd === "", "cd .. at the root stays put");
ok(run(tree, "lab", "cd").cwd === "" && run(tree, "lab", "cd ~").cwd === "", "cd and cd ~ go home");
ok(run(tree, "lab", "cd ../games").cwd === "games", "cd ../games crosses over");
ok(run(tree, "lab", "cd ~/games").cwd === "games", "cd ~/games is absolute");
ok(run(tree, "lab", "cd games").cwd === "games", "cd <sibling> is forgiven");
ok(run(tree, "lab", "cd nowhere").cwd === "lab" && text(run(tree, "lab", "cd nowhere")).includes("no folder"), "cd to nowhere stays and says so");
ok(text(run(tree, "lab", "cd svm")).includes("open svm"), "cd into a file suggests open");

// Opening
ok(run(tree, "lab", "open svm").open === "/lab/svm", "open works in the current folder");
ok(run(tree, "", "open lab/svm").open === "/lab/svm", "open takes a path");
ok(run(tree, "", "play snake").open === "/games/snake", "open finds a unique name from anywhere");
ok(run(tree, "", "open shared").open === undefined, "an ambiguous name is not guessed");
ok(run(tree, "lab", "open shared").open === "/lab/shared", "the current folder wins over an ambiguous name");
ok(run(tree, "", "open lab").cwd === "lab", "open on a folder enters it");
ok(run(tree, "", "open").open === undefined && text(run(tree, "", "open")).includes("open what"), "open alone asks what");
ok(run(tree, "", "snake").open === "/games/snake" && run(tree, "", "lab").cwd === "lab", "a bare name goes there");
ok(resolve(tree, "", "lab/svm/deeper") === null, "entries are leaves");

// The rest
ok(rows(run(tree, "", "find cluster"))[0].name === "lab/k-means", "find searches descriptions across folders");
ok(run(tree, "", "clear").clear === true && run(tree, "", "list").list === true, "clear and list signal the view");
ok(run(tree, "", "sudo").summon === true, "sudo opens the hidden terminal");
ok(run(tree, "lab", "   ").out.length === 0, "a blank line prints nothing");
ok(text(run(tree, "", "rm -rf /")).includes("command not found"), "unknown commands say so");
ok(run(tree, "lab", "pwd").out.length === 1 && displayPath("lab") === "~/lab" && displayPath("") === "~", "pwd prints the path");

// Completion
ok(complete(tree, "", "cd la").value === "cd lab/", "tab completes a folder");
ok(complete(tree, "lab", "open k").value === "open k-means ", "tab completes an entry");
ok(complete(tree, "", "open games/sn").value === "open games/snake ", "tab completes inside a path");
const amb = complete(tree, "games", "open s");
ok(amb.value === "open s" && amb.options.length === 4, "an ambiguous tab lists the options");
ok(complete(tree, "", "he").value === "help ", "tab completes a command");
ok(complete(tree, "", "cd zzz").value === "cd zzz", "tab with no match changes nothing");

// URLs
ok(toCwd(tree, "lab") === "lab" && toCwd(tree, "../etc") === "" && toCwd(tree, null) === "", "an unknown ?dir falls back to the root");
ok(folderHref("lab") === "/terminal?dir=lab" && folderHref("") === "/terminal", "folders have shareable URLs");

// The real tree
const real = buildTree([{ slug: "hello", title: "Hello", excerpt: null, publishedAt: new Date("2026-01-02T01:25:00Z") }], []);
const folder = (name: string) => real.find((f) => f.name === name)!;
ok(real.map((f) => f.name).join() === "blog,lab,games,library", "the four sections are the four folders");
ok(games.every((g) => folder("games").entries.some((x) => x.href === `/games/${g.slug}`)), "every registered game is reachable");
ok(demos.every((d) => folder("lab").entries.some((x) => x.href === `/lab/${d.slug}`)), "every registered demo is reachable");
ok(real.every((f) => new Set(f.entries.map((x) => x.name)).size === f.entries.length), "names are unique within a folder");
ok(folder("blog").entries[0].desc.endsWith("  Hello"), "a post without an excerpt falls back to its title");
ok(folder("blog").entries[0].desc.startsWith("2026-01-01  "), "a post is dated by the evening it went up in Georgia, not by UTC");
ok(buildTree(null, null)[0].note !== buildTree([], [])[0].note, "an outage does not read as an empty blog");

// The Grid's borders
ok(["/", "/games", "/games/tetris", "/backroom", "/backroom/x", "/login"].every(isGameSpace), "the Grid admits games, the back room, and sign-in");
ok(["/resume", "/lab/svm", "/blog/x", "/terminal", "/gamesx", "/about"].every((p) => !isGameSpace(p)), "the Grid admits nothing else");

console.log(fail ? `${fail} FAILED` : "ALL TERMINAL TESTS PASSED");
process.exit(fail ? 1 : 0);
