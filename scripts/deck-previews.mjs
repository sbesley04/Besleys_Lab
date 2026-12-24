// Cuts the three cards the Collection page and the unlock toast show out of each
// deck's sheet, so neither has to download the whole deck. Run it after adding or
// changing a sheet in public/decks:
//
//   node scripts/deck-previews.mjs
//
// sharp comes with Next.

import { readdirSync } from "node:fs";
import sharp from "sharp";

const DIR = new URL("../public/decks/", import.meta.url).pathname;
// King of hearts, queen of spades, jack of diamonds: [row, column] on the sheet.
const CARDS = [[1, 12], [0, 11], [2, 10]];

for (const file of readdirSync(DIR)) {
  const id = file.match(/^([a-z-]+)\.webp$/)?.[1];
  if (!id || id === "joker" || /-(back|preview)$/.test(id)) continue;
  const sheet = sharp(DIR + file);
  const { width, height } = await sheet.metadata();
  const w = width / 13, h = height / 4;
  const cells = await Promise.all(CARDS.map(([row, col]) =>
    sheet.clone().extract({ left: Math.round(col * w), top: Math.round(row * h), width: Math.floor(w), height: Math.floor(h) }).toBuffer()));
  await sharp({ create: { width: Math.floor(w) * 3, height: Math.floor(h), channels: 4, background: "#0000" } })
    .composite(cells.map((input, i) => ({ input, left: i * Math.floor(w), top: 0 })))
    .webp({ quality: 82 })
    .toFile(`${DIR}${id}-preview.webp`);
  console.log(id);
}
