// Every game and lab explains itself. Run with: npm run test:hints
import { games } from "../app/games/registry.ts";
import { demos } from "../app/lab/registry.ts";
import { ACHIEVEMENTS } from "./achievements.ts";
import { HINTS } from "./hints.ts";

let fail = 0;
const ok = (cond: unknown, name: string) => {
  if (!cond) { fail++; console.log(`FAIL: ${name}`); }
};

const pages = [...games.map((g) => `games/${g.slug}`), ...demos.map((d) => `lab/${d.slug}`)];
for (const page of pages) ok(HINTS[page], `${page} has a hint`);
for (const id of Object.keys(HINTS)) ok(pages.includes(id) || id === "games/light-cycle", `${id} is a real page`);
for (const [id, h] of Object.entries(HINTS)) {
  ok(h.aim.length <= 200, `${id}: the aim is short enough to read (${h.aim.length})`);
  ok((h.keys?.length ?? 0) + (h.notes?.length ?? 0) <= 6, `${id}: six rows at most`);
}
for (const a of ACHIEVEMENTS.filter((x) => x.hidden)) {
  ok(a.riddle, `${a.key} has a riddle`);
  ok(!a.riddle?.toLowerCase().includes(a.title.toLowerCase()), `${a.key}: the riddle doesn't say the answer`);
}

console.log(fail ? `${fail} failed` : "hints: all passed");
process.exit(fail ? 1 : 0);
