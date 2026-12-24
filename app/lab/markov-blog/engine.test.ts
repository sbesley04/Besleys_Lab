// The Markov blog machine. Run with: npm run test:markov
import { cleanMarkdown } from "../../../lib/prose.ts";
import { seededRng } from "../_components/plot.ts";
import { FALLBACK, choices, join, phrases, sentences, stats, train, writePost, writeSentence, type Source } from "./engine.ts";

let fail = 0;
const ok = (cond: unknown, name: string) => {
  if (!cond) { fail++; console.log(`FAIL: ${name}`); }
};
const same = (a: unknown, b: unknown, name: string) => ok(JSON.stringify(a) === JSON.stringify(b), `${name}: ${JSON.stringify(a)}`);

// ---------- what it reads ----------
const md = `# A heading

First *real* line, with [a link](https://a.b) and \`npm test\`.
Still the first. It&#39;s fine &amp; good.

\`\`\`js
const nope = "code";
\`\`\`

- An item
- Another **item**

![alt text](x.png)

| a | b |
|---|---|
| c | d |

> Quoted words. https://example.com/bare

<div>html</div>`;
const clean = cleanMarkdown(md);
same(clean.split("\n\n"), ["First real line, with a link and npm test. Still the first. It's fine & good.", "An item", "Another item", "Quoted words."], "keeps the prose and nothing else");
same(cleanMarkdown("```\nonly code\n```"), "", "a post that's all code has nothing to read");
same(cleanMarkdown(""), "", "neither does an empty one");
const cited = cleanMarkdown(`# Farms

Barns are red [1]. Nobody agrees why [2, 3] (Miller & Oates, 2019). I asked (twice).

Smith, J., & Doe, A. (2020). *The red barn*. Barn Press.

## Works Cited

- Oates, B. "Paint." 2011.
- [2] Miller, C. Why red? doi:10.1000/182

### Online

More of the same.

## What I think

Rust is cheap, and red hides it.`);
same(cited.split("\n\n"), ["Barns are red. Nobody agrees why. I asked (twice).", "Rust is cheap, and red hides it."], "leaves out references and the marks that point at them");
same(cleanMarkdown("I like it.\n\n**References:**\n\n1. Somebody, A. Something."), "I like it.", "even when the heading is only bold");
same(cleanMarkdown("In 2020 I read Sources of the Self, by Taylor (it's long)."), "In 2020 I read Sources of the Self, by Taylor (it's long).", "a sentence about a book is still a sentence");
{
  // One run-on paragraph, the way the real posts end.
  const post = 'The last thing I had to say about it.\n\n*Sources: Adler, Mona C., dir. Harbor. Lantern, 2023. · Quist, Johan. "Quiet and Loud." Journal of Rooms 6, no. 3 (1969): 167–191.*';
  ok(cleanMarkdown(post) === "The last thing I had to say about it.", "a run-on Sources paragraph is dropped whole");
  ok(cleanMarkdown("It ended there.\n**Works cited:** Quist, Johan. Rooms. Tern Press, 2018.") === "It ended there.", "even when it's tacked onto the last paragraph");
  ok(cleanMarkdown("One.\n\nSource: a harbor survey.\n\nTwo.") === "One.\n\nTwo.", "a caption's source goes and what follows it stays");
  ok(cleanMarkdown("Before.\n\nQuist, Johan. Rooms and Other Rooms. Tern Press, 2018.\n\nAfter.") === "Before.\n\nAfter.", "a book reference on its own is dropped");
  const prose = "Sources close to me say otherwise. My references: none of them picked up, in 2018 or since.";
  ok(cleanMarkdown(prose) === prose, "a sentence that only talks about sources is kept");
}

same(sentences("Version 3.5 is out, e.g. today. Nice! Is it good? I think so"),
  [["Version", "3.5", "is", "out", ",", "e.g.", "today", "."], ["Is", "it", "good", "?"], ["I", "think", "so", "."]],
  "splits sentences where they really end");
same(sentences("All 48,000 of them, 3 cost $1,250.50"), [["All", "48,000", "of", "them", ",", "3", "cost", "$1,250.50", "."]], "keeps big numbers whole");
same(sentences("Here's the list:"), [["Here's", "the", "list", "."]], "a dangling colon becomes a full stop");
same(sentences("Wait... what? He said “no” (twice)."), [["Wait", "…", "what", "?"], ["He", "said", "no", "twice", "."]], "drops quotes and brackets that could end up unpaired");

// ---------- what it learns ----------
const posts: Source[] = [
  { slug: "farm", title: "Notes from the farm", text: "The cows wake up early. The cows eat before I do. I walk to the barn and the dog walks with me. The dog knows the way to the barn." },
  { slug: "code", title: "Notes from the terminal", text: "The code runs before I do. I walk to the terminal and the bug walks with me. The bug knows the way to the code. The model eats early." },
  { slug: "maps", title: "Maps from the attic", text: "The map knows the way. I read the map before the dog does. The attic is early and the barn is late." },
  { slug: "rain", title: "Rain on the terminal", text: "The rain eats the map. I walk before the rain wakes up. The way to the attic is late and the rain knows it." },
];
for (const memory of [1, 2, 3, 4]) {
  const model = train(posts, memory);
  const starts = new Set(posts.flatMap((p) => sentences(p.text)).map((s) => s[0]));
  const pairs = new Set(posts.flatMap((p) => sentences(p.text)).flatMap((s) => s.slice(1).map((w, i) => `${s[i]} ${w}`.toLowerCase())));
  for (let seed = 0; seed < 60; seed++) {
    const s = writeSentence(model, seededRng(seed), 6).map((w) => w.text);
    ok(starts.has(s[0]), `memory ${memory}: opens like a real sentence (${s[0]})`);
    ok(/^[.!?]$/.test(s[s.length - 1]), `memory ${memory}: finishes`);
    ok(s.slice(1).every((w, i) => pairs.has(`${s[i]} ${w}`.toLowerCase())), `memory ${memory}: only joins words it has seen together`);
  }
}
const two = train(posts, 2);
ok(!two.next.has("do. i") && !two.next.has(". i"), "never learns across a sentence break");
same(choices(two, "before i"), [{ word: "do", share: 1 }], "knows what followed");
const opening = choices(two, "^");
ok(Math.abs(opening.reduce((n, c) => n + c.share, 0) - 1) < 1e-9, "shares add up to one");
ok(opening[0].word === "The", "the most common choice comes first");

// ---------- it doesn't recite ----------
let recited = 0;
for (let seed = 0; seed < 80; seed++) {
  const s = writeSentence(train(posts, 4), seededRng(seed), 5);
  for (const p of phrases(two, s)) if (p.end - p.start > 7) recited++;
}
ok(recited === 0, `memory 4 breaks off before it recites (${recited})`);
const one = train([{ slug: "a", title: "A", text: "There is exactly one thing that this blog has ever managed to say out loud." }], 3);
same(join(writeSentence(one, seededRng(1), 4)), "There is exactly one.", "with one thing to say, it stops at the limit");

// ---------- whole posts ----------
for (let seed = 0; seed < 40; seed++) {
  const post = writePost(two, { length: 80 }, seededRng(seed));
  const n = post.paragraphs.flat().length;
  ok(n >= 80 && n < 140, `about the length asked for (${n})`);
  ok(post.title && !posts.some((p) => p.title === post.title), `a title nobody used (${post.title})`);
  for (const p of post.paragraphs) {
    const cut = phrases(two, p);
    ok(cut[0].start === 0 && cut.every((c, i) => c.end === (cut[i + 1]?.start ?? p.length)), "phrases cover the paragraph with no gaps");
    ok(cut.every((c) => posts[c.source].text.replace(/\W+/g, " ").toLowerCase().includes(join(p.slice(c.start, c.end)).replace(/\W+/g, " ").trim().toLowerCase())), "each phrase really is in the post it's credited to");
  }
}
same(writePost(two, { length: 60 }, seededRng(7)), writePost(two, { length: 60 }, seededRng(7)), "the same seed writes the same post");
same(writePost(train([], 2), { length: 60 }, seededRng(1)).paragraphs, [], "nothing to read, nothing written");
const standIn = writePost(train([FALLBACK], 2), { length: 60 }, seededRng(3));
ok(standIn.paragraphs.length > 0 && standIn.title.startsWith("On "), `the stand-in is enough to write from (${standIn.title})`);
// The page says it never takes more than eight words in a row from one place.
// Hardest with little to read, and across the end of a sentence.
const plain = (text: string) => text.toLowerCase().match(/[\p{L}\p{N}'’]+/gu) ?? [];
function longestQuote(written: string[], read: string[]): number {
  let best = 0;
  for (let i = 0; i < written.length; i++) for (let j = 0; j < read.length; j++) {
    let n = 0;
    while (i + n < written.length && written[i + n] === read[j + n]) n++;
    best = Math.max(best, n);
  }
  return best;
}
for (const read of [[FALLBACK], [posts[0], FALLBACK], posts]) for (const memory of [1, 2, 3, 4]) {
  const model = train(read, memory);
  const quotes = Array.from({ length: 25 }, (_, seed) => {
    const words = plain(writePost(model, { length: 100 }, seededRng(seed)).paragraphs.map((p) => join(p)).join(" "));
    return Math.max(...read.map((s) => longestQuote(words, plain(s.text))));
  });
  ok(Math.max(...quotes) <= 8, `memory ${memory}, ${read.length} to read: at most eight words in a row (${Math.max(...quotes)})`);
}
ok(stats(train(posts, 1)).certain < stats(train(posts, 4)).certain, "more memory, fewer choices");
ok(join([{ text: "Well", context: "" }, { text: ",", context: "" }, { text: "yes", context: "" }, { text: ".", context: "" }]) === "Well, yes.", "punctuation sits against its word");

// ---------- to taste ----------
{
  const m = train(posts, 1);
  const fair = choices(m, "the"), safe = choices(m, "the", "safe"), wild = choices(m, "the", "wild");
  ok(safe[0].share > fair[0].share && wild.every((c) => Math.abs(c.share - 1 / wild.length) < 1e-9), "safe backs the favorite, and wild has none");
  ok([fair, safe, wild].every((o) => Math.abs(o.reduce((n, c) => n + c.share, 0) - 1) < 1e-9), "and the shares still add up");
  // The exercise says that playing safe goes round in circles.
  const kinds = (taste: "safe" | "fair") => { let n = 0; for (let s = 0; s < 20; s++) { const w = writePost(train([FALLBACK], 1), { length: 120, taste }, seededRng(s)).paragraphs.flat(); n += new Set(w.map((x) => x.text)).size / w.length; } return n / 20; };
  ok(kinds("safe") < kinds("fair") * 0.85, `playing safe repeats itself (${kinds("safe").toFixed(2)} new words in one, ${kinds("fair").toFixed(2)} by the dice)`);
}

// ---------- carrying on from a different word ----------
for (let seed = 0; seed < 60; seed++) {
  const post = writePost(two, { length: 70 }, seededRng(seed));
  const p = seed % post.paragraphs.length;
  const i = Math.floor(seededRng(seed + 99)() * post.paragraphs[p].length);
  const word = post.paragraphs[p][i];
  for (const other of choices(two, word.context).filter((c) => c.word !== word.text).slice(0, 2)) {
    const opening = { title: post.title, paragraphs: [...post.paragraphs.slice(0, p), [...post.paragraphs[p].slice(0, i), { text: other.word, context: word.context }]] };
    const next = writePost(two, { length: 70, opening }, seededRng(seed + 1));
    const [was, now] = [opening.paragraphs.flat(), next.paragraphs.flat()];
    same(now.slice(0, was.length), was, "keeps every word up to the one you changed");
    ok(next.title === post.title && now.length >= 70 && now.length < 150 && /^[.!?]$/.test(now[now.length - 1].text), `and finishes the post (${now.length})`);
  }
}

// ---------- a long blog stays quick ----------
const big = Array.from({ length: 150 }, (_, i) => ({ slug: `p${i}`, title: `Post ${i} about things`, text: posts.map((p) => p.text).join(" ").replace(/dog|bug|map/g, (w) => `${w}${i % 17}`) }));
const t0 = performance.now();
writePost(train(big, 3), { length: 240 }, seededRng(1));
ok(performance.now() - t0 < 1500, `trains and writes on 120k characters in ${Math.round(performance.now() - t0)}ms`);

console.log(fail ? `${fail} failed` : "markov: all passed");
process.exit(fail ? 1 : 0);
