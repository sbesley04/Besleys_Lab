"use client";

import Icon from "./Icon";
import { nextTune, stopJukebox, useJukebox } from "@/lib/jukebox";
import styles from "./nowPlaying.module.css";

// Shown on every page while the jukebox is on, because the jukebox itself is
// back in the game room and there has to be a way to stop it.
export default function NowPlaying() {
  const tune = useJukebox();
  if (!tune) return null;
  return (
    <aside className={styles.pill} aria-label="Jukebox">
      <Icon name="note" size={20} />
      <span><strong>{tune.title}</strong><small>{tune.by}</small></span>
      <button type="button" onClick={nextTune} aria-label="Next tune"><Icon name="step" size={18} /></button>
      <button type="button" onClick={stopJukebox} aria-label="Stop the music"><Icon name="cross" size={18} /></button>
    </aside>
  );
}
