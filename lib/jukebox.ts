"use client";

// The jukebox. It lives outside any component, so a tune put on in the game
// room carries on into the games; <NowPlaying> in the root layout is the way to
// stop it from there. Notes come from lib/tunes.ts and are booked a couple of
// seconds ahead on the audio clock, which keeps time even in a slowed-down tab.

import { useSyncExternalStore } from "react";
import { audioContext } from "@/lib/sound";
import { TUNES, score, type Tune } from "@/lib/tunes";

const AHEAD = 2.5;
const VOLUME = 0.5;

let playing: Tune | null = null;
let out: GainNode | null = null;
let timer: ReturnType<typeof setInterval> | null = null;
const listeners = new Set<() => void>();

function announce(tune: Tune | null) {
  playing = tune;
  listeners.forEach((f) => f());
}

export function stopJukebox() {
  if (timer) clearInterval(timer);
  timer = null;
  if (out) {
    // Fade rather than cut, then let go of everything already booked.
    const [ending, now] = [out, out.context.currentTime];
    ending.gain.setValueAtTime(ending.gain.value, now);
    ending.gain.linearRampToValueAtTime(0, now + 0.15);
    setTimeout(() => ending.disconnect(), 300);
    out = null;
  }
  announce(null);
}

export function playJukebox(tune: Tune = TUNES[0]) {
  stopJukebox();
  const ac = audioContext();
  if (!ac) return;
  const bus = ac.createGain();
  bus.gain.value = VOLUME;
  bus.connect(ac.destination);
  out = bus;

  const { notes, length } = score(tune);
  let start = ac.currentTime + 0.12;
  let next = 0;
  const book = () => {
    for (;;) {
      if (next === notes.length) {
        next = 0;
        start += length * tune.step;
      }
      const note = notes[next];
      const at = start + note.at * tune.step;
      if (at > ac.currentTime + AHEAD) return;
      next++;
      // A tab that was asleep picks up where the tune would be by now.
      if (at < ac.currentTime - 0.05) continue;
      for (const pitch of note.pitches) pluck(ac, bus, pitch, at, note.length * tune.step, note.part === "melody" ? 0.13 : 0.06);
    }
  };
  book();
  timer = setInterval(book, 500);
  announce(tune);
}

/** One hammered string: a bright start that rings down. */
function pluck(ac: AudioContext, bus: GainNode, pitch: number, at: number, seconds: number, loud: number) {
  const ring = Math.max(0.28, seconds * 1.15);
  for (const [multiple, share] of [[1, 1], [2, 0.32], [3, 0.1]]) {
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = "triangle";
    osc.frequency.value = pitch * multiple;
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(loud * share, at + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, at + ring / multiple);
    osc.connect(g).connect(bus);
    osc.start(at);
    osc.stop(at + ring + 0.02);
  }
}

/** On, then the next one, then the next, then off. */
export function nextTune() {
  const i = playing ? TUNES.indexOf(playing) + 1 : 0;
  if (i < TUNES.length) playJukebox(TUNES[i]);
  else stopJukebox();
}

export function useJukebox(): Tune | null {
  return useSyncExternalStore(
    (f) => {
      listeners.add(f);
      return () => listeners.delete(f);
    },
    () => playing,
    () => null,
  );
}
