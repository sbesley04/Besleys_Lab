"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Icon from "@/app/_components/Icon";
import UnlockPreview from "@/app/_components/UnlockPreview";
import { ACHIEVEMENTS } from "@/lib/achievements";
import { localUnlocked } from "@/lib/arcade";
import { boardById } from "@/lib/boards";
import { deckById } from "@/lib/decks";
import { putInUse } from "@/lib/equip";
import { THEMES, THEME_EVENT, applyTheme, currentTheme, isThemeName, keptThemes, type ThemeName } from "@/lib/themes";
import { UNLOCKS, howTo, progressOf, ruleMet, type Unlock, type UnlockKind } from "@/lib/unlocks";
import { equippedIn, type Wallet } from "@/lib/wallet";
import { useWallet } from "@/lib/walletClient";
import styles from "./collection.module.css";

const SECTIONS: { kind: UnlockKind; title: string; note: string }[] = [
  { kind: "deck", title: "Card decks", note: "Dealt in Solitaire and Scoundrel." },
  { kind: "snake", title: "Snake boards", note: "What the snake crawls over." },
  { kind: "tetris", title: "Tetris boards", note: "What's papered behind the well." },
  { kind: "theme", title: "Themes", note: "New paint for the whole site." },
];

const SECRETS = ACHIEVEMENTS.filter((a) => a.hidden);

function about(u: Unlock): string {
  if (u.kind === "deck") return deckById(u.id).note;
  if (u.kind === "theme") return isThemeName(u.id) ? THEMES[u.id].note : "";
  return boardById(u.kind, u.id).from;
}

export default function Collection() {
  const { wallet, signedIn } = useWallet();
  const [theme, setTheme] = useState<ThemeName | null>(null);
  const [kept, setKept] = useState<ReadonlySet<string>>(new Set());
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const sync = () => setTheme(currentTheme());
    sync();
    setKept(keptThemes());
    window.addEventListener(THEME_EVENT, sync);
    return () => window.removeEventListener(THEME_EVENT, sync);
  }, []);

  const isOpen = (u: Unlock) => (wallet ? ruleMet(u.rule, wallet) : u.rule.kind === "start") || (u.kind === "theme" && kept.has(u.id));
  const inUse = (u: Unlock) => (u.kind === "theme" ? theme === u.id : wallet ? equippedIn(wallet, u.kind) === u.id : false);
  const opened = UNLOCKS.filter(isOpen).length;

  async function use(u: Unlock) {
    setError(await putInUse(u));
  }

  return (
    <div>
      <p className={styles.lede}>
        Winning games opens these, and once something&rsquo;s open it&rsquo;s yours for good.{" "}
        <strong>{opened} of {UNLOCKS.length}</strong> so far.
      </p>
      {error && <p className={styles.error} role="alert">{error}</p>}

      {SECTIONS.map(({ kind, title, note }) => (
        <section key={kind} className={styles.section} aria-labelledby={`collection-${kind}`}>
          <h2 id={`collection-${kind}`} className={styles.sectionTitle}>{title}</h2>
          <p className={styles.sectionNote}>{note}</p>
          <ul className={`${styles.grid} ${kind === "deck" ? styles.decks : kind === "theme" ? "" : styles.boards}`}>
            {kind === "theme" && (
              <li className={styles.item}>
                <span className={styles.preview} aria-hidden><span className={styles.paperSwatch} /></span>
                <h3 className={styles.name}>Paper</h3>
                <p className={styles.about}>How the site comes.</p>
                <Use inUse={theme === null} label="Paper theme" onUse={() => applyTheme(null)} />
              </li>
            )}
            {UNLOCKS.filter((u) => u.kind === kind).map((u) => {
              const open = isOpen(u);
              const secret = !open && !!u.riddle;
              return (
                <li key={u.id} className={`${styles.item} ${open ? "" : styles.locked}`}>
                  <span className={styles.preview}><UnlockPreview unlock={u} faces={3} hidden={secret} /></span>
                  <h3 className={styles.name}>{secret ? "A secret" : u.title}</h3>
                  {open ? (
                    <>
                      <p className={styles.about}>{about(u)}</p>
                      <Use inUse={inUse(u)} label={u.title} onUse={() => void use(u)} />
                    </>
                  ) : (
                    <HowTo unlock={u} wallet={wallet} />
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      <Secrets signedIn={signedIn} />
    </div>
  );
}

function Use({ inUse, label, onUse }: { inUse: boolean; label: string; onUse: () => void }) {
  return (
    <button type="button" className={styles.use} aria-pressed={inUse} aria-label={`${inUse ? "In use" : "Use this"}: ${label}`} onClick={onUse}>
      {inUse ? <><Icon name="check" /> In use</> : "Use this"}
    </button>
  );
}

function HowTo({ unlock, wallet }: { unlock: Unlock; wallet: Wallet | null }) {
  const { have, need } = progressOf(unlock.rule, wallet ?? { wins: {}, flags: {} });
  return (
    <>
      <p className={styles.about}>{howTo(unlock)}</p>
      {!unlock.riddle && (
        <p className={styles.progress}>
          <span className={styles.bar} aria-hidden><span style={{ width: `${(have / need) * 100}%` }} /></span>
          {have} of {need}
        </p>
      )}
    </>
  );
}

/** The hidden achievements, as riddles until they're solved. */
function Secrets({ signedIn }: { signedIn: boolean }) {
  const [found, setFound] = useState<ReadonlySet<string>>(new Set());

  useEffect(() => {
    setFound(localUnlocked());
    if (!signedIn) return;
    let live = true;
    fetch("/api/achievements")
      .then((res) => (res.ok ? res.json() : []))
      .then((rows: { key: string }[]) => {
        if (live) setFound(new Set([...localUnlocked(), ...rows.map((r) => r.key)]));
      })
      .catch(() => { /* offline: this browser's own list will do */ });
    return () => { live = false; };
  }, [signedIn]);

  return (
    <section className={styles.section} aria-labelledby="secrets">
      <h2 id="secrets" className={styles.sectionTitle}>
        Secrets <span className={styles.count}>{SECRETS.filter((a) => found.has(a.key)).length} of {SECRETS.length} found</span>
      </h2>
      <p className={styles.sectionNote}>
        Every riddle has an answer somewhere on this site. Stuck? The{" "}
        <Link href="/games/prizes">fortune cookies</Link> know more than they let on.
      </p>
      <ul className={styles.secrets}>
        {SECRETS.map((a) => {
          const solved = found.has(a.key);
          return (
            <li key={a.key} className={solved ? styles.solved : undefined}>
              <Icon name={solved ? a.icon : "question"} size={26} />
              <p>{solved ? <><strong>{a.title}</strong> {a.desc}</> : a.riddle}</p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
