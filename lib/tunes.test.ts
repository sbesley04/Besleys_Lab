// Tests for the jukebox's sheet music — run: npm run test:tunes
import { TUNES, hertz, parsePart, score } from "./tunes.ts";

let fail = 0;
const ok = (cond: boolean, name: string) => {
  if (!cond) fail++;
  console.log(`${cond ? "PASS" : "FAIL"}  ${name}`);
};

ok(Math.abs(hertz("A4") - 440) < 1e-9, "A4 is 440");
ok(Math.abs(hertz("C4") - 261.6256) < 0.001, "C4 is middle C");
ok(TUNES.length === 3, "three tunes, as advertised");

for (const tune of TUNES) {
  for (const part of ["melody", "bass"] as const) {
    const bars = parsePart(tune[part]);
    const bad = bars.findIndex((bar) => bar.reduce((n, note) => n + note.length, 0) !== tune.bar);
    ok(bad === -1, `${tune.title}: every ${part} bar adds up${bad === -1 ? "" : ` (bar ${bad + 1} doesn't)`}`);
  }
  ok(parsePart(tune.melody).length === parsePart(tune.bass).length, `${tune.title}: both hands finish together`);
  const { notes, length } = score(tune);
  ok(notes.every((n, i) => i === 0 || n.at >= notes[i - 1].at), `${tune.title}: notes are in order`);
  ok(notes.every((n) => n.at + n.length <= length), `${tune.title}: nothing hangs over the end`);
  const seconds = length * tune.step;
  ok(seconds > 15 && seconds < 60, `${tune.title}: one time through is ${seconds.toFixed(0)}s`);
}

console.log(fail ? `\n${fail} failed` : "\nall passed");
process.exit(fail ? 1 : 0);
