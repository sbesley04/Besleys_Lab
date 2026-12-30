"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type CSSProperties, type KeyboardEvent } from "react";
import { Bar, Button, Choice, Dock, Ledger, Mat, Panel, Play, Side, Slider } from "@/app/games/_components/Play";
import lab from "../lab.module.css";
import { useDemoVisit } from "../_components/useDemoVisit";
import Exercises from "../_components/Exercises";
import { CLUSTER_COLORS, seededRng } from "../_components/plot";
import { choices, isPunctuation, phrases, stats, train, writePost, type Post, type Source, type Taste, type Word } from "./engine";
import styles from "./markov.module.css";

// The machine reads the blog, writes a post one word at a time, and shows what
// it was choosing between. Pick something else and it carries on from there.
// Everything happens in the browser: the server only sends the posts.

const LENGTHS = { short: 60, medium: 120, long: 240 };
type Length = keyof typeof LENGTHS;

const VOICE = [
  "One word of memory. It knows what tends to come next and nothing else.",
  "Two words. Phrases hold together, and the sentences wander off anyway.",
  "Three words. It sounds like the blog, and it's starting to repeat it.",
  "Four words. It hardly ever has a choice, so it mostly stitches quotes together.",
];

/** Slow enough to read the first few choices, then it gets going. */
const pace = (word: number) => (word < 10 ? 240 : 55);
const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const READ_KEY = "bl:markov-read";
const LOOK_AGAIN_MS = 60_000;

/** Titles of posts that weren't here on this browser's last visit. */
function useNewPosts(sources: Source[]): string[] {
  const [fresh, setFresh] = useState<string[]>([]);
  useEffect(() => {
    try {
      const posts = sources.filter((s) => s.slug !== null);
      const before: unknown = JSON.parse(localStorage.getItem(READ_KEY) ?? "null");
      localStorage.setItem(READ_KEY, JSON.stringify(posts.map((s) => s.slug)));
      const news = Array.isArray(before) ? posts.filter((s) => !before.includes(s.slug)).map((s) => s.title) : [];
      if (news.length) setFresh(news);
    } catch {
      // Storage blocked: it just doesn't point them out.
    }
  }, [sources]);
  return fresh;
}

export default function MarkovBlog({ sources: latest, firstSeed }: { sources: Source[]; firstSeed: number }) {
  useDemoVisit("markov-blog");
  const router = useRouter();

  // Coming back to a tab that's been open a while asks for the posts again, and
  // retrains only if one of them really changed.
  const [sources, setSources] = useState(latest);
  if (latest !== sources && JSON.stringify(latest) !== JSON.stringify(sources)) setSources(latest);
  useEffect(() => {
    let looked = Date.now();
    const look = () => {
      if (document.hidden || Date.now() - looked < LOOK_AGAIN_MS) return;
      looked = Date.now();
      router.refresh();
    };
    document.addEventListener("visibilitychange", look);
    return () => document.removeEventListener("visibilitychange", look);
  }, [router]);
  const fresh = useNewPosts(sources);

  const [memory, setMemory] = useState(2);
  const [taste, setTaste] = useState<Taste>("fair");
  const [length, setLength] = useState<Length>("medium");
  /** The dice, and what was already on the page when they were thrown. */
  const [draft, setDraft] = useState<{ seed: number; opening?: Post }>({ seed: firstSeed });
  /** Words on the page so far, and where it picked up from. Infinity is all of them. */
  const [typed, setTyped] = useState({ from: 0, shown: Infinity });
  const [picked, setPicked] = useState<number | null>(null);
  const [changed, setChanged] = useState(false);
  const shown = typed.shown;

  const model = useMemo(() => train(sources, memory), [sources, memory]);
  const facts = useMemo(() => stats(model), [model]);
  const post = useMemo(() => writePost(model, { length: LENGTHS[length], taste, opening: draft.opening }, seededRng(draft.seed)), [model, length, taste, draft]);
  const words = useMemo(() => post.paragraphs.flat(), [post]);

  // Which source each phrase of three or more words came from, and how much of
  // the post each source accounts for.
  const { owner, lenders } = useMemo(() => {
    const owner: (number | null)[] = [];
    const taken = new Map<number, number>();
    for (const paragraph of post.paragraphs) {
      for (const { start, end, source } of phrases(model, paragraph)) {
        const known = end - start >= 3;
        for (let i = start; i < end; i++) owner.push(known ? source : null);
        if (known) taken.set(source, (taken.get(source) ?? 0) + end - start);
      }
    }
    const lenders = [...taken].sort((a, b) => b[1] - a[1]).map(([source, n]) => ({ source, share: n / owner.length }));
    return { owner, lenders };
  }, [model, post]);
  const color = (source: number) => CLUSTER_COLORS[lenders.findIndex((l) => l.source === source) % CLUSTER_COLORS.length];

  const writing = shown < words.length;
  useEffect(() => {
    if (!writing) return;
    const timer = setTimeout(() => setTyped((t) => ({ ...t, shown: t.shown + 1 })), pace(shown - typed.from));
    return () => clearTimeout(timer);
  }, [writing, shown, typed.from]);

  // While it writes, follow along. After that, start on a word that was a real
  // decision so there's something to see.
  const interesting = useMemo(() => {
    const at = words.findIndex((w, i) => i > 2 && !isPunctuation(w.text) && choices(model, w.context).length >= 3);
    return at < 0 ? 0 : at;
  }, [model, words]);
  const focus = writing ? Math.max(0, shown - 1) : Math.min(picked ?? interesting, words.length - 1);

  const write = (from: number, opening?: Post) => {
    setDraft({ seed: Math.floor(Math.random() * 1e9), opening });
    setPicked(opening ? focus : null);
    setTyped({ from, shown: still() ? Infinity : from });
  };
  /** Start clean with the new settings, all of it at once. */
  const settle = <T,>(set: (v: T) => void) => (v: T) => {
    set(v); setPicked(null); setDraft({ seed: draft.seed }); setTyped({ from: 0, shown: Infinity });
  };
  /** Have it say something else here, and go on from there. */
  const swap = (word: string) => {
    let at = focus;
    const p = post.paragraphs.findIndex((x) => (at < x.length ? true : (at -= x.length, false)));
    const cut = [...post.paragraphs[p].slice(0, at), { text: word, context: words[focus].context }];
    setChanged(true);
    write(focus + 1, { title: post.title, paragraphs: [...post.paragraphs.slice(0, p), cut] });
  };
  const walk = (e: KeyboardEvent) => {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step || writing) return;
    e.preventDefault();
    setPicked(Math.max(0, Math.min(words.length - 1, focus + step)));
  };

  const posts = sources.filter((s) => s.slug !== null).length;
  const padded = sources.length > posts;
  let index = 0;
  const options = <Choices word={words[focus]} options={choices(model, words[focus]?.context ?? "", taste)} live={!writing} onPick={swap} />;

  return (
    <Play>
      <Bar>
        <Choice label="Length" value={length} onChange={settle(setLength)}
          options={[{ value: "short", label: "Short" }, { value: "medium", label: "Medium" }, { value: "long", label: "Long" }]} />
        {writing
          ? <Button icon="step" onClick={() => setTyped({ from: 0, shown: Infinity })}>Finish it</Button>
          : <Button kind="primary" icon="again" onClick={() => write(0)}>Write another</Button>}
      </Bar>
      <Mat wide caption={VOICE[memory - 1]}>
        <article className={styles.sheet} aria-busy={writing}>
          <h2 className={styles.title}>{post.title}</h2>
          <p className={styles.byline}>
            by the machine, which has read {posts === 0 ? "" : posts === 1 ? "the one post" : posts === 2 ? "both posts" : `all ${posts} posts`}
            {posts > 0 && " on this blog"}{posts > 0 && padded && " and "}{padded && (posts > 0 ? "a page of practice notes" : "a page of practice notes while it waits for the first post")}
            {fresh.length > 0 && <strong role="status">New to it since you were last here: {fresh.slice(0, 2).join(" and ")}{fresh.length > 2 && ` and ${fresh.length - 2} more`}.</strong>}
          </p>
          <div
            className={styles.text}
            role="group"
            tabIndex={0}
            aria-label="The post. Left and right arrows walk through it a word at a time."
            onKeyDown={walk}
            onClick={(e) => {
              const at = (e.target as HTMLElement).dataset.word;
              if (at && !writing) setPicked(Number(at));
            }}
          >
            {post.paragraphs.map((paragraph, p) => (
              <p key={p}>
                {paragraph.map((word, i) => {
                  const at = index++;
                  const source = owner[at];
                  return (
                    <Bit key={i} word={word} at={at} first={i === 0} hidden={at >= shown} on={at === focus}
                      color={source === null ? null : color(source)} joined={i > 0 && owner[at - 1] === source} />
                  );
                })}
              </p>
            ))}
          </div>
        </article>
        <Dock>{options}</Dock>
      </Mat>
      <Side>
        <div className={styles.beside}>{options}</div>
        <Panel title="How it writes">
          <Slider label="Memory" value={memory} show={`${memory} ${memory === 1 ? "word" : "words"}`} min={1} max={4} step={1} onChange={settle(setMemory)} />
          <p className={lab.small}>At each word, it goes with</p>
          <Choice label="At each word, it goes with" value={taste} onChange={settle(setTaste)} options={[
            { value: "safe", label: "Favorite", title: "Always the word it has seen most" },
            { value: "fair", label: "The odds", title: "Each as often as it has seen it" },
            { value: "wild", label: "Anything", title: "Whatever it has seen, all equally likely" },
          ]} />
        </Panel>
        <Panel title="Borrowed from">
          <ul className={styles.lenders}>
            {lenders.slice(0, 6).map(({ source, share }) => {
              const { slug, title } = sources[source];
              return (
                <li key={source} style={{ "--c": color(source) } as CSSProperties}>
                  {slug ? <Link href={`/blog/${slug}`}>{title}</Link> : <span>{title}</span>}
                  <span className={styles.share}>{Math.round(share * 100)}%</span>
                </li>
              );
            })}
          </ul>
          <p className={lab.small}>Left to itself, never more than eight words in a row from one place. When it&rsquo;s about to quote, it forgets a word and picks again.</p>
        </Panel>
        <Panel title="What it has read">
          <Ledger rows={[
            ["Words", facts.words.toLocaleString("en-US")],
            ["Different ones", facts.vocabulary.toLocaleString("en-US")],
            ["Times there's only one way to go on", `${Math.round(facts.certain * 100)}%`],
          ]} />
          <p className={lab.small}>When a new post goes up on the blog, it has read it by your next visit.</p>
        </Panel>
        <Exercises slug="markov-blog" items={[
          { id: "swap", ask: "Click a word in the post, then have it say something else.", done: changed,
            shows: "Everything after it changed. It has no plan and no idea where the sentence is going, only the last few words and what came after them before." },
          { id: "loop", ask: "Give it one word of memory and let it always go with its favorite.", done: memory === 1 && taste === "safe" && !writing,
            shows: "It goes round in circles, since the likeliest word keeps leading back to the same place. Big language models do this too, and it's why they roll dice." },
          { id: "quote", ask: "Turn its memory up until it hardly ever has a choice.", done: memory > 2 && facts.certain > 0.9,
            shows: "Nearly every context has only one way to go on. It has stopped writing and started memorizing, which is what overfitting is." },
        ]} />
      </Side>
    </Play>
  );
}

function Bit({ word, at, first, hidden, on, color, joined }: {
  word: Word; at: number; first: boolean; hidden: boolean; on: boolean; color: string | null; joined: boolean;
}) {
  const space = first || isPunctuation(word.text) ? "" : " ";
  const line = color ? { "--c": color } as CSSProperties : undefined;
  return (
    <>
      {/* The gap belongs to the phrase when the phrase carries on across it. */}
      {space && <span className={joined && color ? styles.phrase : undefined} style={line} data-hidden={hidden || undefined}>{space}</span>}
      <span data-word={at} data-hidden={hidden || undefined} style={line}
        className={`${styles.word} ${color ? styles.phrase : ""} ${on ? styles.on : ""}`}>{word.text}</span>
    </>
  );
}

function Choices({ word, options, live, onPick }: { word?: Word; options: { word: string; share: number }[]; live: boolean; onPick: (word: string) => void }) {
  if (!word) return null;
  const context = word.context.split(" ").filter((w) => w && w !== "^");
  // The one it took is always in the list, even when it was a long shot.
  const top = options.slice(0, 6);
  const took = options.find((o) => o.word === word.text);
  if (took && !top.includes(took)) top.splice(5, 1, took);
  // A phone has room for three and the one it took, so it leaves out more.
  const rest = { wide: options.length - top.length, narrow: options.length - Math.min(top.length, 3 + Number(!!took && top.indexOf(took) >= 3)) };
  return (
    <section aria-live={live ? "polite" : "off"} className={styles.choices}>
      <h2>{context.length ? <>After “{context.join(" ")}”</> : "To start a sentence"}</h2>
      {options.length < 2
        ? <p className={styles.only}>{options.length ? <>It has only ever seen “{word.text}”.</> : "It ran out of room and stopped here."}</p>
        : (
          <ol className={styles.bars}>
            {top.map((o) => (
              <li key={o.word}>
                <button type="button" data-took={o === took || undefined} disabled={!live || o === took} onClick={() => onPick(o.word)}
                  aria-label={o === took ? `${o.word}, which it chose` : `Say “${o.word}” instead`}>
                  <span className={styles.option}>{o.word}</span>
                  <span className={styles.bar}><i style={{ transform: `scaleX(${(o.share / options[0].share).toFixed(3)})` }} /></span>
                  <span className={styles.share}>{o.share < 0.01 ? "<1" : Math.round(o.share * 100)}%</span>
                </button>
              </li>
            ))}
          </ol>
        )}
      {(["wide", "narrow"] as const).map((w) => rest[w] > 0 && <p key={w} className={`${styles.rest} ${styles[w]}`}>and {rest[w]} other {rest[w] === 1 ? "word" : "words"}</p>)}
    </section>
  );
}
