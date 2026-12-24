// ---------------------------------------------------------------------------
// The Markov blog machine: a word-level chain trained on blog posts. Pure
// logic, no React.
//
// A context is the last few words. The model stores every word that ever
// followed each context, for every length from one word up to `memory`, and
// writes by picking among them in proportion. Each sentence starts from the
// START mark, so it opens the way real sentences open, and nothing is ever
// learned across the gap between two sentences or two posts.
// ---------------------------------------------------------------------------

export interface Source {
  /** null for the stand-in text, which has no page to link to. */
  slug: string | null;
  title: string;
  text: string;
}

export interface Model {
  memory: number;
  sources: Source[];
  /** context (lowercase) → next word → times seen */
  next: Map<string, Map<string, number>>;
  /** Everything read, in order, START marks included. */
  read: string[];
  /** Which source each read word came from. */
  from: number[];
  /** lowercase word → where it was read */
  where: Map<string, number[]>;
}

export interface Word {
  text: string;
  /** The context it was picked from. Look it up with choices(). */
  context: string;
}

/** A run of words that stands word for word in one of the sources. */
export interface Phrase { start: number; end: number; source: number }

export interface Post { title: string; paragraphs: Word[][] }

const START = "^";
const TERMINAL = /^[.!?]$/;
const PUNCTUATION = /^[.!?,;:…]$/;
const TOKEN = /(\$?\d{1,3}(?:,\d{3})+(?:\.\d+)?%?|\$?[\p{L}\p{N}]+(?:['’.\-/&@+#][\p{L}\p{N}]+)*[%+#]*)|(\.{3}|…)|([.!?])|([,;:])|(—|–|\s-+\s)/gu;

const low = (word: string) => word.toLowerCase();

/** A paragraph as sentences, each a list of words and punctuation. */
export function sentences(paragraph: string): string[][] {
  const out: string[][] = [];
  let now: string[] = [];
  const close = () => {
    while (now.length && /^[,;:—…]$/.test(now[now.length - 1])) now.pop();
    if (now.length && !TERMINAL.test(now[now.length - 1])) now.push(".");
    if (now.length > 2) out.push(now);
    now = [];
  };
  for (const m of paragraph.matchAll(TOKEN)) {
    const [text, word, dots, stop, comma] = m;
    const rest = paragraph.slice(m.index + text.length);
    if (word) now.push(word);
    else if (!now.length) continue;
    else if (stop) {
      // "e.g. this": a stop the sentence carries on after belongs to the word.
      if (stop === "." && /^["'”’)\]]*\s+\p{Ll}/u.test(rest)) now[now.length - 1] += ".";
      else { now.push(stop); close(); }
    } else if (dots) {
      now.push("…");
      if (!/^["'”’)\]]*\s+\p{Ll}/u.test(rest)) close();
    } else now.push(comma ?? "—");
  }
  close();
  return out;
}

export function train(sources: Source[], memory: number): Model {
  const model: Model = { memory, sources, next: new Map(), read: [], from: [], where: new Map() };
  sources.forEach((source, s) => {
    for (const paragraph of source.text.split(/\n+/)) {
      for (const sentence of sentences(paragraph)) {
        const words = [START, ...sentence];
        words.forEach((word, i) => {
          const at = model.read.push(word) - 1;
          model.from.push(s);
          if (i === 0) return;
          const seen = model.where.get(low(word));
          if (seen) seen.push(at); else model.where.set(low(word), [at]);
          for (let k = 1; k <= Math.min(memory, i); k++) {
            const key = words.slice(i - k, i).map(low).join(" ");
            let after = model.next.get(key);
            if (!after) model.next.set(key, after = new Map());
            after.set(word, (after.get(word) ?? 0) + 1);
          }
        });
      }
    }
  });
  return model;
}

/** How it chooses: always the likeliest, as often as it has seen each, or any of
 *  them with no favorites. */
export type Taste = "safe" | "fair" | "wild";

/** The same counts, weighted to taste. */
function weigh(after: Map<string, number>, taste: Taste): Map<string, number> {
  if (taste === "fair") return new Map(after);
  const most = Math.max(...after.values());
  return new Map([...after].map(([word, n]) => [word, taste === "wild" ? 1 : n === most ? 1 : 1e-6]));
}

/** What might come after a context, likeliest first. */
export function choices(model: Model, context: string, taste: Taste = "fair"): { word: string; share: number }[] {
  const seen = model.next.get(context);
  if (!seen) return [];
  const after = weigh(seen, taste);
  let total = 0;
  for (const n of after.values()) total += n;
  return [...after].sort((a, b) => b[1] - a[1]).map(([word, n]) => ({ word, share: n / total }));
}

function pick(options: Map<string, number>, rng: () => number): string {
  let total = 0;
  for (const n of options.values()) total += n;
  let r = rng() * total;
  let last = "";
  for (const [word, n] of options) {
    last = word;
    if ((r -= n) < 0) break;
  }
  return last;
}

/** How many of the last words stand in a row in something it read. Follows a
 *  quotation back through the sentence before, but doesn't count the STARTs. */
function copied(model: Model, words: string[]): number {
  let longest = 0;
  for (const at of model.where.get(low(words[words.length - 1])) ?? []) {
    let n = 1;
    for (let i = 1; i < words.length && i <= at; i++) {
      const word = words[words.length - 1 - i];
      if (low(model.read[at - i]) !== low(word)) break;
      if (word !== START) n++;
    }
    longest = Math.max(longest, n);
  }
  return longest;
}

const LONG = 34;
const TOO_LONG = 55;

/** One sentence. `copyLimit` is the most words it may take in a row from one
 *  place. Rather than go over, it forgets a word of context and picks again; if
 *  there's still only one thing to say, it scraps the sentence and starts over.
 *  `before` is what it has just written, with a START ahead of each sentence.
 *  `given` is how this one has to begin. */
export function writeSentence(model: Model, rng: () => number, copyLimit: number, before: string[] = [], taste: Taste = "fair", given: Word[] = []): Word[] {
  for (let tries = 0; tries < 60; tries++) {
    const sentence = attempt(model, rng, copyLimit, before, false, taste, given);
    if (sentence) return sentence;
  }
  return attempt(model, rng, copyLimit, before, true, taste, given)!;
}

/** Null if it could only go on by copying, unless `settle`: then it stops there. */
function attempt(model: Model, rng: () => number, copyLimit: number, before: string[], settle: boolean, taste: Taste, given: Word[]): Word[] | null {
  const out: Word[] = [...given];
  const words: string[] = given.map((w) => w.text);
  if (words.length && TERMINAL.test(words[words.length - 1])) return out;
  while (model.next.size > 0) {
    let chosen: Word | null = null;
    for (let k = Math.min(model.memory, words.length + 1); k >= 1 && !chosen; k--) {
      const context = [START, ...words].slice(-k).map(low).join(" ");
      const options = weigh(model.next.get(context) ?? new Map(), taste);
      // Running long: finish if there's any way to.
      if (words.length >= LONG) {
        const stops = [...options].filter(([w]) => TERMINAL.test(w));
        if (stops.length) return [...out, { text: pick(new Map(stops), rng), context }];
      }
      while (options.size > 0) {
        const text = pick(options, rng);
        if (TERMINAL.test(text) || copied(model, [...before, START, ...words, text]) <= copyLimit) { chosen = { text, context }; break; }
        options.delete(text);
      }
    }
    if (!chosen) return settle ? [...out, { text: ".", context: "" }] : null;
    out.push(chosen);
    words.push(chosen.text);
    if (TERMINAL.test(chosen.text)) break;
    if (words.length >= TOO_LONG) return [...out, { text: ".", context: "" }];
  }
  return out;
}

const SMALL = new Set("a an and are as at be but by for from had has have how i if in into is it its my not of on or our so than that the their them then there these they this to was we were what when which who why will with you your about after all also because been before can could did do does just like more most much now only other out over really some such up very would".split(" "));

/** A title nobody has used, built from the titles it has read. */
function writeTitle(model: Model, body: Word[][], rng: () => number): string {
  const titles = model.sources.filter((s) => s.slug !== null).map((s) => s.title);
  const taken = new Set(titles.map(low));
  const chain = train(titles.map((title) => ({ slug: null, title, text: title })), 1);
  for (let i = 0; i < 30 && titles.length > 2; i++) {
    const words = writeSentence(chain, rng, 3).slice(0, -1);
    const title = join(words);
    if (words.length >= 2 && words.length <= 9 && !taken.has(low(title)) && !SMALL.has(low(words[words.length - 1].text))) return title;
  }
  // Too few titles to learn from: name it after what it keeps bringing up.
  const counts = new Map<string, number>();
  for (const { text } of body.flat()) {
    if (text.length > 4 && /^\p{L}+$/u.test(text) && !SMALL.has(low(text))) counts.set(low(text), (counts.get(low(text)) ?? 0) + 1);
  }
  const [first, second] = [...counts].sort((a, b) => b[1] - a[1] || b[0].length - a[0].length).map(([w]) => w);
  if (!first) return "Untitled";
  return second ? `On ${first} and ${second}` : `On ${first}`;
}

export interface Order {
  /** About how many words. */
  length: number;
  copyLimit?: number;
  taste?: Taste;
  /** Carry on from here. The last paragraph may stop in the middle of a sentence. */
  opening?: Post;
}

/** A whole post. */
export function writePost(model: Model, { length, copyLimit = 8, taste = "fair", opening }: Order, rng: () => number = Math.random): Post {
  const paragraphs: Word[][] = opening?.paragraphs.slice(0, -1) ?? [];
  let started = opening?.paragraphs.at(-1) ?? [];
  let written = paragraphs.flat().length;
  let before: string[] = [];
  while (written < length || started.length) {
    // Whole sentences already in this paragraph stay. A loose end is finished.
    const cut = started.findLastIndex((w, i) => TERMINAL.test(w.text) && i < started.length - 1) + 1;
    const paragraph: Word[] = started.slice(0, cut);
    let given = started.slice(cut);
    written += cut;
    if (cut) before = [START, ...paragraph.map((w) => w.text)].slice(-40);
    started = [];
    for (let left = 2 + Math.floor(rng() * 3); left > 0 && (written < length || given.length); left--) {
      const sentence = writeSentence(model, rng, copyLimit, before, taste, given);
      given = [];
      if (sentence.length === 0) return { title: "Untitled", paragraphs };
      paragraph.push(...sentence);
      before = [...before, START, ...sentence.map((w) => w.text)].slice(-40);
      written += sentence.length;
    }
    paragraphs.push(paragraph);
  }
  return { title: opening?.title ?? writeTitle(model, paragraphs, rng), paragraphs };
}

/** Cut a paragraph into the longest runs that stand in a source. */
export function phrases(model: Model, words: Word[]): Phrase[] {
  const out: Phrase[] = [];
  for (let start = 0; start < words.length;) {
    let best = { start, end: start + 1, source: 0 };
    for (const at of model.where.get(low(words[start].text)) ?? []) {
      let n = 1;
      while (start + n < words.length && low(model.read[at + n] ?? START) === low(words[start + n].text)) n++;
      if (n > best.end - start || best.end - start === 1) best = { start, end: start + n, source: model.from[at] };
    }
    out.push(best);
    start = best.end;
  }
  return out;
}

/** Whether a word sits against the one before it. */
export const isPunctuation = (text: string) => PUNCTUATION.test(text);

export function join(words: Word[]): string {
  return words.map(({ text }, i) => (i === 0 || isPunctuation(text) ? text : ` ${text}`)).join("");
}

export interface Stats {
  words: number;
  vocabulary: number;
  /** Share of full-length contexts that only ever led to one word. */
  certain: number;
}

export function stats(model: Model): Stats {
  let contexts = 0;
  let certain = 0;
  for (const [context, after] of model.next) {
    if (context.split(" ").length !== model.memory) continue;
    contexts++;
    if (after.size === 1) certain++;
  }
  return {
    words: model.read.filter((w) => /[\p{L}\p{N}]/u.test(w)).length,
    vocabulary: model.where.size,
    certain: contexts ? certain / contexts : 0,
  };
}

/** Read alongside the posts until there are enough of them. */
export const FALLBACK: Source = {
  slug: null,
  title: "a page of practice notes",
  text: `
The lab is quiet in the morning, which is when the best debugging happens.
A model is only as good as the question you asked it, and most of the work is in the asking.
I keep a notebook of things that did not work, because the failures are more useful than the wins.
Data is never clean. Every project here started as a small experiment that got out of hand.
Building software by hand is slower, and the work is better for it.
The arcade began as a single game of Tetris on a rainy afternoon.
The best question in the lab is the one that makes the model look silly.
Most of the bugs in the arcade are small, and the small ones take all afternoon.
A small experiment is the best kind, because you can throw it away in the morning.
The model did not work, and the notebook says why.
I keep a small arcade in the lab for the afternoon when the data is never going to be clean.
`.trim().replaceAll("\n", "\n\n"),
};
