// Tiny WebAudio synth effects — no audio assets, just oscillators. Each call
// is wrapped in try/catch because autoplay policies can block the context
// until the user interacts; a silent failure is fine for garnish sounds.

export function audioContext(): AudioContext | null {
  try {
    const w = window as Window & {
      AudioContext?: typeof AudioContext;
      webkitAudioContext?: typeof AudioContext;
      __blAudio?: AudioContext;
    };
    const Ctor = w.AudioContext ?? w.webkitAudioContext;
    if (!Ctor) return null;
    const ac = (w.__blAudio ??= new Ctor());
    if (ac.state === "suspended") void ac.resume();
    return ac;
  } catch {
    return null;
  }
}

function tone(freq: number, start: number, dur: number, type: OscillatorType, gain = 0.08) {
  const ac = audioContext();
  if (!ac) return;
  const t = ac.currentTime + start;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

/** Soft underwater bloop — the bladderfish. */
export function bloop() {
  const ac = audioContext();
  if (!ac) return;
  const t = ac.currentTime;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(220, t);
  osc.frequency.exponentialRampToValueAtTime(520, t + 0.18);
  g.gain.setValueAtTime(0.12, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
  osc.connect(g).connect(ac.destination);
  osc.start(t);
  osc.stop(t + 0.3);
}

/** Happy little grub chirp. */
export function chirp() {
  tone(880, 0, 0.12, "square", 0.05);
  tone(1320, 0.1, 0.12, "square", 0.05);
  tone(1760, 0.2, 0.2, "square", 0.05);
}

/** A short "baa"-ish wobble for the sheep. */
export function baa() {
  const ac = audioContext();
  if (!ac) return;
  const t = ac.currentTime;
  const osc = ac.createOscillator();
  const vib = ac.createOscillator();
  const vibGain = ac.createGain();
  const g = ac.createGain();
  osc.type = "sawtooth";
  osc.frequency.setValueAtTime(180, t);
  vib.frequency.setValueAtTime(9, t);
  vibGain.gain.setValueAtTime(22, t);
  vib.connect(vibGain).connect(osc.frequency);
  g.gain.setValueAtTime(0.06, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
  osc.connect(g).connect(ac.destination);
  osc.start(t);
  vib.start(t);
  osc.stop(t + 0.55);
  vib.stop(t + 0.55);
}

/* --- The game room -------------------------------------------------------- */

/** A reel thunking to a stop. `i` (0–2) raises the pitch per reel. */
export function reelStop(i = 0) {
  tone(170 + i * 40, 0, 0.09, "square", 0.05);
  tone(90, 0, 0.12, "sine", 0.07);
}

/** A few coins landing in the tray. */
export function coinClink(count = 3) {
  for (let i = 0; i < Math.min(count, 12); i++) {
    tone(2100 + ((i * 373) % 700), i * 0.07, 0.12, "triangle", 0.035);
  }
}

/** Win fanfare — a rising arpeggio, longer for bigger wins. */
export function slotWin(level: "small" | "big" | "jackpot") {
  const notes = level === "jackpot" ? [523, 659, 784, 1047, 784, 1047, 1319] : level === "big" ? [523, 659, 784, 1047] : [659, 784];
  notes.forEach((f, i) => tone(f, i * 0.11, 0.22, "square", 0.045));
  if (level !== "small") coinClink(level === "jackpot" ? 12 : 6);
}

/* --- Onto the Grid and back -------------------------------------------------
   Three short cues for inkSweep.ts, which passes in its own timings so the two
   can't drift apart:
     inkLight(s)   the page's ink catching: a glass chord swelling as it spreads
     inkArrive(s)  the sweep passing overhead, then the chime of landing
     inkLeave(s)   the same air drawn back in, settling on a low note
   They share one compressed bus with a small plate reverb. Everything is booked
   on the audio clock and every node has a stop time. */

type WarpBus = {
  ac: AudioContext;
  /** Direct path into the compressor. */
  dry: GainNode;
  /** Reverb send — feed it via `send()`. */
  wet: GainNode;
  /** Shared white-noise table; every air/impact layer plays a slice of it. */
  noise: AudioBuffer;
};

// Cached per AudioContext: the impulse response and the noise table together
// cost ~400k Math.random() calls, which is fine once and silly on every jump.
let busCache: WarpBus | null = null;

/** A block of white noise we loop and window with gain envelopes. Generating
    it once and re-reading it from random offsets is far cheaper than building
    a bespoke buffer per burst, and the random offset keeps repeated jumps from
    reusing an identical whoosh grain (the ear picks that up instantly). */
function whiteNoise(ac: AudioContext, seconds: number): AudioBuffer {
  const n = Math.max(1, Math.floor(ac.sampleRate * seconds));
  const buf = ac.createBuffer(1, n, ac.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}

/** Poor-man's plate: exponentially decaying noise as a convolution impulse.
    `decay` above ~3 keeps the tail from sounding like a gated hall; the two
    channels are generated independently so the tail is stereo-wide for free. */
function impulse(ac: AudioContext, seconds: number, decay: number): AudioBuffer {
  const n = Math.max(1, Math.floor(ac.sampleRate * seconds));
  const buf = ac.createBuffer(2, n, ac.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < n; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, decay);
    }
  }
  return buf;
}

function warpBus(ac: AudioContext): WarpBus | null {
  try {
    if (busCache && busCache.ac === ac) return busCache;

    // The impact stacks a sub, a body tone, a click and a noise blast inside
    // the same 10ms; summed raw that sails past 0dBFS and crunches. A gentle
    // 4:1 with a fast attack catches the peaks and glues the layers while
    // still letting the boom read as louder than the riser before it.
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -8;
    comp.knee.value = 10;
    comp.ratio.value = 4;
    comp.attack.value = 0.006;
    comp.release.value = 0.25;

    // Master trim. This fires unprompted for someone who just typed a konami
    // code at whatever volume they had set for something else — aim for
    // "felt in the chest", not "hurts".
    const master = ac.createGain();
    master.gain.value = 0.8;
    comp.connect(master).connect(ac.destination);

    const dry = ac.createGain();
    dry.gain.value = 1;
    dry.connect(comp);

    // Send bus is pre-darkened before the convolver: a raw white impulse
    // reverb hisses, and rolling off above ~3.8kHz turns that hiss into the
    // cyan shimmer the Grid wants. Cheaper here than filtering the wet output.
    const conv = ac.createConvolver();
    conv.buffer = impulse(ac, 1.9, 3.6);
    const damp = ac.createBiquadFilter();
    damp.type = "lowpass";
    damp.frequency.value = 3800;
    const wet = ac.createGain();
    wet.gain.value = 0.9;
    wet.connect(damp).connect(conv).connect(comp);

    busCache = { ac, dry, wet, noise: whiteNoise(ac, 2) };
    return busCache;
  } catch {
    return null;
  }
}

/** One pitch-swept oscillator plus its own gain, wired to `dest` and given a
    hard stop time. Gain starts at silence so the caller can write whatever
    envelope it wants on top; frequency ramps exponentially because pitch is
    perceived logarithmically (a linear sweep sounds like it stalls at the top). */
function sweep(
  ac: AudioContext,
  dest: AudioNode,
  type: OscillatorType,
  f0: number,
  f1: number,
  t: number,
  rampEnd: number,
  stop: number,
  detune = 0,
): { osc: OscillatorNode; g: GainNode } {
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.detune.value = detune;
  osc.frequency.setValueAtTime(Math.max(1, f0), t);
  osc.frequency.exponentialRampToValueAtTime(Math.max(1, f1), rampEnd);
  g.gain.setValueAtTime(0.0001, t);
  osc.connect(g).connect(dest);
  osc.start(t);
  osc.stop(stop);
  return { osc, g };
}

/** A finite slice of the shared noise table into `dest`. */
function noiseVoice(bus: WarpBus, dest: AudioNode, t: number, dur: number) {
  const src = bus.ac.createBufferSource();
  src.buffer = bus.noise;
  src.loop = true;
  src.connect(dest);
  src.start(t, Math.random() * Math.max(0, bus.noise.duration - 0.25));
  src.stop(t + dur);
}

/** Tap `from` into the plate at `amount`. */
function send(bus: WarpBus, from: AudioNode, amount: number) {
  const g = bus.ac.createGain();
  g.gain.value = amount;
  from.connect(g).connect(bus.wet);
}

/** Air moving past: filtered noise whose pitch goes from `f0` to `f1`. */
function rush(bus: WarpBus, t: number, seconds: number, f0: number, f1: number, level: number) {
  const { ac } = bus;
  const bp = ac.createBiquadFilter();
  bp.type = "bandpass";
  bp.Q.value = 0.9;
  bp.frequency.setValueAtTime(f0, t);
  bp.frequency.exponentialRampToValueAtTime(f1, t + seconds);
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(level, t + seconds * 0.45);
  g.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
  bp.connect(g).connect(bus.dry);
  noiseVoice(bus, bp, t, seconds + 0.05);
  send(bus, g, 0.5);
}

/** The ink catching. Fifths, each entering a little after the last. */
export function inkLight(seconds: number) {
  try {
    const ac = audioContext();
    const bus = ac && warpBus(ac);
    if (!ac || !bus) return;
    const t = ac.currentTime;
    for (const [i, f] of [330, 495, 742.5, 990].entries()) {
      const at = t + (i / 4) * seconds;
      const n = sweep(ac, bus.dry, "sine", f, f * 1.004, at, at + seconds, at + seconds + 0.7, i * 3);
      n.g.gain.exponentialRampToValueAtTime(0.045, at + seconds * 0.6);
      n.g.gain.exponentialRampToValueAtTime(0.0001, at + seconds + 0.6);
      send(bus, n.g, 0.7);
    }
  } catch {
    /* Garnish: an audio failure never reaches the page. */
  }
}

/** The Grid sweeping out: a swell under rising air, then the landing chime. */
export function inkArrive(seconds: number) {
  try {
    const ac = audioContext();
    const bus = ac && warpBus(ac);
    if (!ac || !bus) return;
    const t = ac.currentTime;
    rush(bus, t, seconds, 260, 4200, 0.2);
    const swell = sweep(ac, bus.dry, "sine", 48, 82, t, t + seconds * 0.8, t + seconds + 0.5);
    swell.g.gain.exponentialRampToValueAtTime(0.42, t + seconds * 0.7);
    swell.g.gain.exponentialRampToValueAtTime(0.0001, t + seconds + 0.45);
    landing(ac, bus, t + seconds * 0.72);
  } catch {
    /* see inkLight */
  }
}

/** The Grid drawing back in. */
export function inkLeave(seconds: number) {
  try {
    const ac = audioContext();
    const bus = ac && warpBus(ac);
    if (!ac || !bus) return;
    const t = ac.currentTime;
    rush(bus, t, seconds, 3600, 240, 0.17);
    for (const [i, f] of [660, 495, 330].entries()) {
      const at = t + i * seconds * 0.3;
      const n = sweep(ac, bus.dry, "triangle", f, f * 0.985, at, at + 0.7, at + 0.85);
      n.g.gain.linearRampToValueAtTime(0.05, at + 0.02);
      n.g.gain.exponentialRampToValueAtTime(0.0001, at + 0.75);
      send(bus, n.g, 0.6);
    }
  } catch {
    /* see inkLight */
  }
}

/** The chime you land on, over a settling low pad and mostly into the plate,
    so the arrival has a room rather than ending dead. Settles in ~1.2s. */
function landing(ac: AudioContext, bus: WarpBus, t: number) {
  // Ground settling — a soft, slowly sagging sub pad under the chime. Slow
  // attack (55ms) so it never reads as a second impact.
  const pad = sweep(ac, bus.dry, "sine", 46, 33, t, t + 0.9, t + 1.35);
  pad.g.gain.linearRampToValueAtTime(0.28, t + 0.055);
  pad.g.gain.exponentialRampToValueAtTime(0.0001, t + 1.2);

  // The chime. Each note is a pair a few cents apart so it shimmers instead
  // of sitting still; the sag from f to f*0.997 is a slight downward drift
  // that makes it sound like it's coming to rest.
  const notes: Array<[freq: number, at: number, dur: number, level: number]> = [
    [660, 0, 0.95, 0.075],
    [990, 0.08, 1.15, 0.06],
    [1320, 0.16, 0.7, 0.035],
  ];
  for (const [f, at, dur, level] of notes) {
    for (const cents of [-4, +4]) {
      const n = sweep(
        ac, bus.dry, f > 1000 ? "sine" : "triangle",
        f, f * 0.997, t + at, t + at + dur, t + at + dur + 0.1, cents,
      );
      n.g.gain.linearRampToValueAtTime(level, t + at + 0.012);
      n.g.gain.exponentialRampToValueAtTime(0.0001, t + at + dur);
      send(bus, n.g, 0.85);
    }
  }

  // Rez sparkle: a very short high noise chirp, almost entirely wet, so the
  // plate catches it and it dissolves into the tail.
  const bp = ac.createBiquadFilter();
  bp.type = "bandpass";
  bp.Q.value = 2.2;
  bp.frequency.setValueAtTime(3200, t);
  bp.frequency.exponentialRampToValueAtTime(7200, t + 0.3);
  const spark = ac.createGain();
  spark.gain.setValueAtTime(0.0001, t);
  spark.gain.linearRampToValueAtTime(0.09, t + 0.02);
  spark.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
  bp.connect(spark).connect(bus.dry);
  noiseVoice(bus, bp, t, 0.36);
  send(bus, spark, 1.0);
}
