"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import Image from "next/image";
import Link from "next/link";
import Icon from "./Icon";
import UnlockPreview from "./UnlockPreview";
import { ZnCoin } from "@/app/games/_components/WalletBar";
import { ACHIEVEMENTS_BY_KEY } from "@/lib/achievements";
import { TOAST_EVENT, WIN_EVENT, forgetAccount, setArcadeAuth, syncLocalToServer, type WinDetail } from "@/lib/arcade";
import { putInUse } from "@/lib/equip";
import { secretArtifactForAchievement } from "@/lib/secretArtifacts";
import { unlockName, type Unlock } from "@/lib/unlocks";
import styles from "./toaster.module.css";

// The corner everything good shows up in, mounted once in the root layout:
// achievements, zinc for a win, and newly opened decks, boards, and themes,
// which can be put to use from here without leaving the game.
// Also reports the session to lib/arcadeAuth and carries a guest's progress
// over when they sign in.

type Toast = { id: number } & (
  | { type: "achievement"; key: string }
  | { type: "pay"; amount: number }
  | { type: "unlock"; unlock: Unlock }
);
type NewToast = Toast extends infer T ? (T extends Toast ? Omit<T, "id"> : never) : never;

/** How long each kind stays. An unlock has a button on it, so it waits. */
const STAY_MS: Record<Toast["type"], number> = { achievement: 5200, pay: 3200, unlock: 14_000 };

export default function AchievementToaster() {
  const { status } = useSession();
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(1);

  useEffect(() => {
    if (status === "loading") return;
    setArcadeAuth(status === "authenticated");
    if (status === "authenticated") syncLocalToServer();
    else forgetAccount();
  }, [status]);

  const dismiss = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  useEffect(() => {
    const timers = new Set<ReturnType<typeof setTimeout>>();
    function show(...fresh: NewToast[]) {
      const withIds = fresh.map((t) => ({ ...t, id: nextId.current++ }) as Toast);
      setToasts((t) => [...t, ...withIds].slice(-6));
      for (const t of withIds) {
        const timer = setTimeout(() => {
          timers.delete(timer);
          dismiss(t.id);
        }, STAY_MS[t.type]);
        timers.add(timer);
      }
    }
    function onAchievement(e: Event) {
      const keys = (e as CustomEvent<{ keys: string[] }>).detail?.keys ?? [];
      show(...keys.map((key) => ({ type: "achievement" as const, key })));
    }
    function onWin(e: Event) {
      const { amount, unlocked } = (e as CustomEvent<WinDetail>).detail;
      if (amount > 0) show({ type: "pay", amount });
      show(...unlocked.map((unlock) => ({ type: "unlock" as const, unlock })));
    }
    window.addEventListener(TOAST_EVENT, onAchievement);
    window.addEventListener(WIN_EVENT, onWin);
    return () => {
      window.removeEventListener(TOAST_EVENT, onAchievement);
      window.removeEventListener(WIN_EVENT, onWin);
      timers.forEach(clearTimeout);
    };
  }, [dismiss]);

  return (
    <div className={styles.stack} aria-live="polite">
      {toasts.map((t) => {
        if (t.type === "pay") {
          return (
            <div key={t.id} className={`paper-card ${styles.toast} ${styles.pay}`}>
              <ZnCoin size={24} /> <strong>+{t.amount}</strong> for the win
            </div>
          );
        }
        if (t.type === "unlock") return <UnlockToast key={t.id} unlock={t.unlock} onDone={() => dismiss(t.id)} />;
        const def = ACHIEVEMENTS_BY_KEY.get(t.key);
        if (!def) return null;
        const artifact = secretArtifactForAchievement(t.key);
        return (
          <div key={t.id} className={`paper-card ${styles.toast}`}>
            {artifact
              ? <Image className={styles.artifact} src={artifact.src} alt="" width={64} height={64} />
              : <Icon name={def.icon} size={34} className={styles.icon} />}
            <div>
              <p className={styles.kicker}>Achievement · +25 Zn</p>
              <p className={styles.title}>{def.title}</p>
              <p className={styles.text}>{def.desc}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function UnlockToast({ unlock, onDone }: { unlock: Unlock; onDone: () => void }) {
  const [message, setMessage] = useState<string | null>(null);
  async function use() {
    const error = await putInUse(unlock);
    if (error) setMessage(error);
    else onDone();
  }
  return (
    <div className={`paper-card ${styles.toast}`}>
      <UnlockPreview unlock={unlock} />
      <div>
        <p className={styles.kicker}>You opened something</p>
        <p className={styles.title}>{unlockName(unlock)}</p>
        <div className={styles.actions}>
          <button type="button" onClick={() => void use()}>Use it now</button>
          <Link href="/games/collection" onClick={onDone}>See the collection</Link>
        </div>
        {message && <p className={styles.text} role="alert">{message}</p>}
      </div>
      <button type="button" className={styles.close} onClick={onDone} aria-label="Dismiss"><Icon name="cross" size={16} /></button>
    </div>
  );
}
