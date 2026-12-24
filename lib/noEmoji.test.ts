// The site draws its own icons (app/_components/Icon.tsx). This fails if a
// colour emoji creeps back in. Text symbols are fine: arrows, card suits,
// check marks, anything a font prints in the ink colour. Run with:
//   npm run test:emoji
import { readdirSync, readFileSync } from "node:fs";

const ROOT = new URL("../", import.meta.url);
/** Drawn in colour by default, or forced to be by the selector after them. */
const EMOJI = /\p{Emoji_Presentation}|\p{Extended_Pictographic}\uFE0F/u;

let fail = 0;
for (const dir of ["app", "lib", "prisma"]) {
  for (const file of readdirSync(new URL(dir, ROOT), { recursive: true }) as string[]) {
    if (!/\.(tsx?|css)$/.test(file)) continue;
    readFileSync(new URL(`${dir}/${file}`, ROOT), "utf8").split("\n").forEach((line, i) => {
      if (EMOJI.test(line)) {
        fail++;
        console.log(`FAIL: ${dir}/${file}:${i + 1} ${line.trim().slice(0, 90)}`);
      }
    });
  }
}
console.log(fail ? `${fail} emoji found; use <Icon> instead` : "no emoji: all icons are drawn");
process.exit(fail ? 1 : 0);
