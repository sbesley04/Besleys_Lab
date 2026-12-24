"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import Icon from "@/app/_components/Icon";
import { Button, Picker, Readout, Slider } from "../_components/Controls";
import { useDemoVisit } from "../_components/useDemoVisit";
import { CLUSTER_COLORS, seededRng } from "../_components/plot";
import lab from "../lab.module.css";
import { choices, isPunctuation, phrases, stats, train, writePost, type Source, type Word } from "./engine";
import styles from "./markov.module.css";

// The machine reads the blog, writes a post one word at a time, and shows what
// it was choosing between. Everything happens in the browser: the server only
// sends the posts.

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
  const [length, setLength] = useState<Length>("medium");
  const [seed, setSeed] = useState(firstSeed);
  /** Words on the page so far. Infinity is all of them. */
  const [shown, setShown] = useState(Infinity);
  const [picked, setPicked] = useState<number | null>(null);

  const model = useMemo(() => train(sources, memory), [sources, memory]);
  const facts = useMemo(() => stats(model), [model]);
  const post = useMemo(() => writePost(model, { length: LENGTHS[length] }, seededRng(seed)), [model, length, seed]);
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
    const timer = setTimeout(() => setShown((n) => n + 1), pace(shown));
    return () => clearTimeout(timer);
  }, [writing, shown]);

  // While it writes, follow along. After that, start on a word that was a real
  // decision so there's something to see.
  const interesting = useMemo(() => {
    const at = words.findIndex((w, i) => i > 2 && !isPunctuation(w.text) && choices(model, w.context).length >= 3);
    return at < 0 ? 0 : at;
  }, [model, words]);
  const focus = writing ? Math.max(0, shown - 1) : Math.min(picked ?? interesting, words.length - 1);

  function rewrite() {
    setSeed(Math.floor(Math.random() * 1e9));
    setPicked(null);
    setShown(window.matchMedia("(prefers-reduced-motion: reduce)").matches ? Infinity : 0);
  }
  function settle<T>(set: (v: T) => void) {
    return (v: T) => { set(v); setPicked(null); setShown(Infinity); };
  }
  function walk(e: React.KeyboardEvent) {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step || writing) return;
    e.preventDefault();
    setPicked(Math.max(0, Math.min(words.length - 1, focus + step)));
  }

  const posts = sources.filter((s) => s.slug !== null).length;
  const padded = sources.length > posts;
  let index = 0;

  return (
    <div className={lab.layout}>
      {fresh.length > 0 && (
        <p className={styles.fresh} role="status">
          New since you were last here: it has read {fresh.slice(0, 2).map((t) => `“${t}”`).join(" and ")}
          {fresh.length > 2 && ` and ${fresh.length - 2} more`}.
        </p>
      )}

      <div className={styles.desk}>
        <article className={styles.sheet} aria-busy={writing}>
          <h2 className={styles.title}>{post.title}</h2>
          <p className={styles.byline}>
            by the machine, which has read {posts === 0 ? "" : posts === 1 ? "the one post" : `all ${posts} posts`}
            {posts > 0 && " on this blog"}{posts > 0 && padded && " and "}{padded && (posts > 0 ? "a page of practice notes" : "a page of practice notes while it waits for the first post")}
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

        <aside className={styles.side}>
          <Choices words={words} at={focus} options={choices(model, words[focus]?.context ?? "")} live={!writing} />
          <section>
            <h3 className={lab.panelTitle}>Borrowed from</h3>
            <ul className={styles.lenders}>
              {lenders.slice(0, 6).map(({ source, share }) => {
                const { slug, title } = sources[source];
                return (
                  <li key={source} style={{ "--c": color(source) } as React.CSSProperties}>
                    {slug ? <Link href={`/blog/${slug}`}>{title}</Link> : <span>{title}</span>}
                    <span className={styles.share}>{Math.round(share * 100)}%</span>
                  </li>
                );
              })}
            </ul>
          </section>
        </aside>
      </div>

      <div className={lab.controls}>
        {writing
          ? <Button onClick={() => setShown(Infinity)}><Icon name="step" /> Finish it</Button>
          : <Button onClick={rewrite}><Icon name="again" /> Write another</Button>}
        <Picker label="Length" value={length} onChange={settle(setLength)}
          options={[{ value: "short", label: "Short" }, { value: "medium", label: "Medium" }, { value: "long", label: "Long" }]} />
      </div>
      <div className={lab.sliderGrid}>
        <Slider label="Memory" value={memory} onChange={settle(setMemory)} min={1} max={4} step={1}
          format={(v) => `${v} ${v === 1 ? "word" : "words"}`} />
      </div>
      <p className={lab.aside}>{VOICE[memory - 1]}</p>

      <div className={lab.readouts}>
        <Readout label="words read" value={facts.words.toLocaleString("en-US")} />
        <Readout label="different words" value={facts.vocabulary.toLocaleString("en-US")} />
        <Readout label="contexts with only one way to go" value={`${Math.round(facts.certain * 100)}%`} />
      </div>
      <p className={lab.note}>
        It never learns what anything means. It counts which word came after which, and rolls a weighted die. Watch the
        last number as you add memory: when nearly every context has only one way to go, it has stopped writing and
        started memorizing. That&rsquo;s overfitting. To keep it honest, it isn&rsquo;t allowed more than eight words in a
        row from one place, so when it&rsquo;s about to quote it forgets a word and picks again.
      </p>
      <p className={lab.note}>
        When a new post goes up on the blog, the machine has read it by the next visit.
      </p>
    </div>
  );
}

function Bit({ word, at, first, hidden, on, color, joined }: {
  word: Word; at: number; first: boolean; hidden: boolean; on: boolean; color: string | null; joined: boolean;
}) {
  const space = first || isPunctuation(word.text) ? "" : " ";
  const line = color ? { "--c": color } as React.CSSProperties : undefined;
  return (
    <>
      {/* The gap belongs to the phrase when the phrase carries on across it. */}
      {space && <span className={joined && color ? styles.phrase : undefined} style={line} data-hidden={hidden || undefined}>{space}</span>}
      <span data-word={at} data-hidden={hidden || undefined} style={line}
        className={`${styles.word} ${color ? styles.phrase : ""} ${on ? styles.on : ""}`}>{word.text}</span>
    </>
  );
}

function Choices({ words, at, options, live }: { words: Word[]; at: number; options: { word: string; share: number }[]; live: boolean }) {
  const word = words[at];
  if (!word) return null;
  const context = word.context.split(" ").filter((w) => w && w !== "^");
  // The one it took is always in the list, even when it was a long shot.
  const top = options.slice(0, 5);
  const took = options.find((o) => o.word === word.text);
  if (took && !top.includes(took)) top.splice(4, 1, took);
  const rest = options.length - top.length;
  return (
    <section aria-live={live ? "polite" : "off"} className={styles.choices}>
      <h3 className={lab.panelTitle}>{context.length ? <>After “{context.join(" ")}”</> : "To start a sentence"}</h3>
      {options.length === 1
        ? <p className={styles.only}>It has only ever seen “{word.text}”.</p>
        : (
          <ol className={styles.bars}>
            {top.map((o) => (
              <li key={o.word} data-took={o === took || undefined}>
                <span className={styles.option}>{o.word}</span>
                <span className={styles.bar}><i style={{ transform: `scaleX(${o.share / options[0].share})` }} /></span>
                <span className={styles.share}>{o.share < 0.01 ? "<1" : Math.round(o.share * 100)}%</span>
              </li>
            ))}
          </ol>
        )}
      {rest > 0 && <p className={styles.rest}>and {rest} other {rest === 1 ? "word" : "words"}</p>}
    </section>
  );
}
