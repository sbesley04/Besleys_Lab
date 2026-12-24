"use client";

import { useState } from "react";
import Icon from "@/app/_components/Icon";
import { KONAMI, KONAMI_KEY_EVENT, advanceKonami } from "@/lib/konami";
import { reelStop } from "@/lib/sound";
import styles from "./joystickPad.module.css";

// The joystick, off its cabinet. It's how someone with no arrow keys gets to
// the Grid: every press goes out as KONAMI_KEY_EVENT, and EggEffects treats it
// like the key. The lamps show how much of the code is right so far.

const STICK = [
  { key: "ArrowUp", label: "Up", turn: -90, area: "up" },
  { key: "ArrowLeft", label: "Left", turn: 180, area: "left" },
  { key: "ArrowRight", label: "Right", turn: 0, area: "right" },
  { key: "ArrowDown", label: "Down", turn: 90, area: "down" },
];

export default function JoystickPad({ onClose }: { onClose: () => void }) {
  const [lit, setLit] = useState(0);

  function press(key: string) {
    const next = advanceKonami(lit, key);
    reelStop(next);
    setLit(next === KONAMI.length ? 0 : next);
    window.dispatchEvent(new CustomEvent(KONAMI_KEY_EVENT, { detail: { key } }));
  }

  return (
    <section className={`paper-card ${styles.pad}`} aria-label="Joystick">
      <div className={styles.words}>
        <h2>The stick comes off in your hand</h2>
        <p>
          Under the shelf somebody has scratched <em>up, up, down, down,</em> and then the wood is worn smooth.
        </p>
        <p className={styles.lamps} role="status" aria-label={`${lit} of ${KONAMI.length} lamps lit`}>
          {KONAMI.map((_, i) => <i key={i} className={i < lit ? styles.on : undefined} />)}
        </p>
      </div>
      <div className={styles.controls}>
        <div className={styles.stick}>
          {STICK.map(({ key, label, turn, area }) => (
            <button key={key} type="button" style={{ gridArea: area }} onClick={() => press(key)} aria-label={label}>
              <span style={{ rotate: `${turn}deg` }}><Icon name="play" size={20} /></span>
            </button>
          ))}
        </div>
        <div className={styles.buttons}>
          <button type="button" onClick={() => press("b")}>B</button>
          <button type="button" onClick={() => press("a")}>A</button>
        </div>
      </div>
      <button type="button" className={styles.close} onClick={onClose} aria-label="Put the joystick back"><Icon name="cross" size={18} /></button>
    </section>
  );
}
