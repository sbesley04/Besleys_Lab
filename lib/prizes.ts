// ---------------------------------------------------------------------------
// The prize counter — everything zinc can buy. Pure data + pure pickers, so
// the wallet engine (and its tests) can import it without React or the DOM.
//
// Every prize does something. If one only sits there, it isn't finished.
//
// EXTEND HERE: append a Prize, with `does` saying what it changes. Kinds:
//   "decor"      — one-off; appears in the game room once owned. Add the
//                  drawing in app/games/_room/RoomScene.tsx, gated on the id,
//                  and whatever it does wherever that happens.
//   "upgrade"    — one-off; changes what wins pay (payFor in lib/wallet.ts).
//   "consumable" — buy as often as you like; resolves to a random outcome.
// Never rename an id — wallets store what they own by id.
// ---------------------------------------------------------------------------

import type { IconName } from "../app/_components/icons.ts";

export type PrizeKind = "decor" | "upgrade" | "consumable";

export interface Prize {
  id: string;
  name: string;
  desc: string;
  /** What owning it changes, in a few words. */
  does: string;
  price: number;
  kind: PrizeKind;
  icon: IconName;
}

export const PRIZES: Prize[] = [
  // --- consumables: the "random things" ---
  { id: "fortune-cookie", kind: "consumable", price: 10, icon: "cookie", name: "Fortune cookie", desc: "The slip inside knows where something is hidden.", does: "One clue to a real secret" },
  { id: "capsule", kind: "consumable", price: 40, icon: "capsule", name: "Capsule toy", desc: "Turn the crank, get a tiny thing for your cabinet of curiosities.", does: "10 Zn back if you already have it" },

  // --- upgrades ---
  { id: "piggy-bank", kind: "upgrade", price: 250, icon: "piggy", name: "Piggy bank", desc: "Rounds things up in your favour. Don't ask where it gets the difference.", does: "Every win pays 10% more" },
  { id: "coin-hopper", kind: "upgrade", price: 400, icon: "cog", name: "Coin hopper", desc: "Catches what falls out of the machine when you play the same game again.", does: "Repeat wins pay half, not a quarter" },

  // --- room decor ---
  { id: "lava-lamp", kind: "decor", price: 120, icon: "lamp", name: "Lava lamp", desc: "Sits on the desk and does its slow thing.", does: "Switches the room to evening" },
  { id: "neon-sign", kind: "decor", price: 180, icon: "bulb", name: "Neon sign", desc: "Hangs on the back wall. Buzzes faintly.", does: "Says whatever you like, up to 12 letters" },
  { id: "rug", kind: "decor", price: 220, icon: "rug", name: "Card-room rug", desc: "Ties the room together. Comes with a matching tablecloth.", does: "Green baize under every card game" },
  { id: "disco-ball", kind: "decor", price: 450, icon: "disco", name: "Mirror ball", desc: "Hangs from the ceiling and waits for good news.", does: "Lights up the screen when you win" },
  { id: "jukebox", kind: "decor", price: 650, icon: "note", name: "Jukebox", desc: "Three tunes, all written for one oscillator.", does: "Plays while you play" },
  { id: "aquarium", kind: "decor", price: 900, icon: "fish", name: "Aquarium", desc: "It arrives with a bladderfish in it. Nobody asked where that came from.", does: "A new fish for every different game you win" },
  { id: "golden-fleece", kind: "decor", price: 1500, icon: "sheep", name: "Golden fleece", desc: "The sheep's wool grows back gold. The sheep has no opinion about this.", does: "Shear it once a day for 15 Zn" },
];

export const PRIZES_BY_ID = new Map(PRIZES.map((p) => [p.id, p]));
export const DECOR_IDS = PRIZES.filter((p) => p.kind === "decor").map((p) => p.id);

// --- consumable outcomes -------------------------------------------------------

/** Every slip is a true clue to something on this site. The hidden
 *  achievements each have one, and the tests check that they do. */
export interface Fortune {
  text: string;
  /** The hidden achievement it points at, if it's one of those. */
  about?: string;
}

export const FORTUNES: Fortune[] = [
  { text: "One deal in a hundred holds fifty-three cards. Klondike keeps the extra one.", about: "sol-card-53" },
  { text: "The machine takes everything exactly once before it gives you a trophy for it.", about: "cas-ruin" },
  { text: "Patience and five taps will relieve a sheep of its coat.", about: "egg-shear" },
  { text: "Something small is humming at the bottom of the blog folder. It would like to be let out.", about: "egg-grubsong" },
  { text: "Type besley where the games are. Then ask the prompt to synthesize.", about: "egg-chemist" },
  { text: "The arcade terminal can be told to train. It learns too well.", about: "egg-overfit" },
  { text: "There is a lake the terminal knows by one short word.", about: "egg-rusty" },
  { text: "Some sheep still answer to an old name with an underscore after it.", about: "egg-jeb" },
  { text: "Up twice, down twice, then you can't make up your mind. Finish with B, A.", about: "egg-grid" },
  { text: "Draw five cells that walk by themselves and one will follow you home." },
  { text: "One pellet in fifty is a fish. The snake doesn't mind." },
  { text: "The Grid deals its own cards. Beat it there and it lets you keep them." },
  { text: "There is a second blog. The only door to it is on the Grid." },
  { text: "Lose badly enough and someone will come to tell you about it." },
  { text: "Eight different games will turn out the lights. Try theme noir after that." },
];

export type Rarity = "common" | "uncommon" | "rare";

export interface Capsule {
  id: string;
  name: string;
  /** Written on the card under it in the cabinet. */
  note: string;
  icon: IconName;
  rarity: Rarity;
}

/** Relative odds per capsule of each rarity. */
export const RARITY_WEIGHT: Record<Rarity, number> = { common: 6, uncommon: 3, rare: 1 };

export const CAPSULES: Capsule[] = [
  { id: "rubber-duck", name: "Rubber debugging duck", note: "Has heard every excuse.", icon: "duck", rarity: "common" },
  { id: "pet-rock", name: "Pet rock (named Gary)", note: "Low maintenance. Igneous.", icon: "rock", rarity: "common" },
  { id: "d20", name: "Loaded d20", note: "Rolls a 4. Loaded badly.", icon: "die", rarity: "common" },
  { id: "cheese-curd", name: "A single cheese curd", note: "Squeaked once. Not since.", icon: "cheese", rarity: "common" },
  { id: "zinc-crystal", name: "Zinc iodide crystal", note: "Keep dry. Keep really dry.", icon: "crystal", rarity: "uncommon" },
  { id: "mask-shard", name: "Mask shard", note: "Three more make a whole one.", icon: "mask", rarity: "uncommon" },
  { id: "peeper", name: "Peeper (dried)", note: "Still looks surprised.", icon: "fish", rarity: "uncommon" },
  { id: "owl-feather", name: "Owl feather", note: "Found, not taken.", icon: "feather", rarity: "uncommon" },
  { id: "framed-loss", name: "Framed loss curve", note: "The one run that converged.", icon: "chart", rarity: "rare" },
  { id: "stardrop", name: "Strange purple fruit", note: "Tastes like your favourite thing.", icon: "fruit", rarity: "rare" },
];

export const CAPSULES_BY_ID = new Map(CAPSULES.map((c) => [c.id, c]));

/** Key a capsule is stored under in `wallet.owned`. */
export const capsuleKey = (id: string) => `capsule:${id}`;

export function pickFortune(rng: () => number): Fortune {
  return FORTUNES[Math.min(FORTUNES.length - 1, Math.floor(rng() * FORTUNES.length))];
}

export function pickCapsule(rng: () => number): Capsule {
  const total = CAPSULES.reduce((sum, c) => sum + RARITY_WEIGHT[c.rarity], 0);
  let roll = rng() * total;
  for (const c of CAPSULES) {
    roll -= RARITY_WEIGHT[c.rarity];
    if (roll < 0) return c;
  }
  return CAPSULES[CAPSULES.length - 1];
}
