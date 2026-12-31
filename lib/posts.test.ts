// The rules a post's address and date follow. Run with `npm run test:posts`.
import { isoDay, longDate, shortDate } from "./dates.ts";
import { slugify } from "./slug.ts";

let fail = 0;
function ok(cond: boolean, name: string) {
  if (!cond) fail++;
  console.log((cond ? "ok   " : "FAIL ") + name);
}

ok(slugify("What I learned from 18,000 rentals") === "what-i-learned-from-18-000-rentals", "punctuation becomes one hyphen");
ok(slugify("Isn't it") === "isnt-it" && slugify("Isn\u2019t it") === "isnt-it", "both apostrophes close up");
ok(slugify("Café naïveté") === "cafe-naivete", "accents are dropped, not the letters under them");
ok(slugify("  --Hello--  ") === "hello", "no hyphens at either end");
ok(slugify("isn-t-it") === "isn-t-it", "an address already in use stays as it is");
ok(slugify("日記") === "" && slugify("!!!") === "", "a title with nothing usable comes back empty, for the route to refuse");

// 8:25 in the evening on the 29th in Georgia is already the 30th on the server.
const evening = new Date("2026-12-30T01:25:00Z");
ok(longDate(evening) === "December 29, 2026", "a post is dated by Sam's evening");
ok(shortDate(evening) === "Dec 29, 2026", "in the short form too");
ok(isoDay(evening) === "2026-12-29", "and in the terminal");
ok(isoDay(new Date("2026-07-01T03:59:00Z")) === "2026-06-30" && isoDay(new Date("2026-07-01T04:00:00Z")) === "2026-07-01", "daylight saving is counted");

console.log(fail === 0 ? "\nALL POST TESTS PASSED" : `\n${fail} FAILED`);
process.exit(fail ? 1 : 0);
