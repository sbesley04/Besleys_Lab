// Run with: npm run test:post-space   (node --experimental-strip-types)
import { parsePostSpace, postPath, publishedIn, POST_SPACES, POST_SPACE_LABELS } from "./postSpace.ts";

let fail = 0;
const ok = (c: boolean, n: string) => { if (!c) { fail++; console.log("FAIL:", n); } };

ok(parsePostSpace("grid") === "grid", "grid parses");
ok(parsePostSpace("paper") === "paper", "paper parses");
for (const junk of [undefined, null, "", "GRID", " grid", 1, true, {}, ["grid"]]) {
  ok(parsePostSpace(junk) === "paper", `junk ${JSON.stringify(junk)} defaults to the public blog`);
}
ok(postPath("paper", "hello") === "/blog/hello", "paper path");
ok(postPath("grid", "hello") === "/grid/logs/hello", "grid path");
ok(publishedIn("paper").space === "paper" && publishedIn("paper").published === true, "paper filter");
ok(publishedIn("grid").space === "grid", "grid filter");
ok(POST_SPACES.every((s) => POST_SPACE_LABELS[s]), "every space has an admin label");

if (fail) console.log(`${fail} post-space test(s) failed`);
else console.log("post space: all tests passed");
process.exit(fail ? 1 : 0);
