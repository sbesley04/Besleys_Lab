// Tests for the code that opens the Grid — run: npm run test:konami
import { KONAMI, advanceKonami } from "./konami.ts";

let fail = 0;
const ok = (cond: boolean, name: string) => {
  if (!cond) fail++;
  console.log(`${cond ? "PASS" : "FAIL"}  ${name}`);
};
const enter = (keys: readonly string[], from = 0) => keys.reduce(advanceKonami, from);
const [U, D, L, R] = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"];

ok(KONAMI.length === 10, "ten keys");
ok(enter(KONAMI) === 10, "the whole code completes");
ok(KONAMI.every((_, i) => enter(KONAMI.slice(0, i)) === i), "it counts up one key at a time");
ok(enter([U, U, D, D, L, R, L, R, "B", "A"]) === 10, "caps lock doesn't matter");
ok(enter([U, ...KONAMI]) === 10, "one ↑ too many still works");
ok(enter([U, U, U, U, U, D]) === 3, "any number of extra ↑s still works");
ok(enter([U, U, D, U, ...KONAMI.slice(1)]) === 10, "starting over halfway works");
ok(enter([U, U, D, D, L, R, L, R, "b", "x"]) === 0, "a wrong key clears it");
ok(enter([U, U, D, D, L, R, L, R, "a", "b"]) === 0, "A before B doesn't count");
ok(enter([U, U, D, D, L, U]) === 1, "a wrong ↑ counts as the first of a new try");
ok(enter(["x", "Shift", " ", "b", "a"]) === 0, "ordinary typing goes nowhere");

console.log(fail ? `\n${fail} failed` : "\nall passed");
process.exit(fail ? 1 : 0);
