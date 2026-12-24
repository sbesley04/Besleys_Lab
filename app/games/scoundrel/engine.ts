import { shuffle, type Card } from "../solitaire/engine.ts";

export type ScoundrelStatus = "playing" | "won" | "lost";
export type ScoundrelDifficulty = "apprentice" | "scoundrel" | "damned";
export type CombatChoice = "weapon" | "bare";

export interface DifficultyRules {
  label: string;
  maxHealth: number;
  tonicCap: number;
  monsterBonus: number;
  /** What every armed fight takes off your weapon. */
  wear: number;
  scoreMultiplier: number;
}

// Set by measurement: a player who thinks one room ahead gets out about 7 times
// in 10 as an Apprentice, 4 as a Scoundrel, and 1 or 2 among the Damned. The
// first version of these numbers couldn't be survived at all.
export const DIFFICULTIES: Record<ScoundrelDifficulty, DifficultyRules> = {
  apprentice: { label: "Apprentice", maxHealth: 60, tonicCap: 10, monsterBonus: 0, wear: 1, scoreMultiplier: 0.75 },
  scoundrel: { label: "Scoundrel", maxHealth: 45, tonicCap: 10, monsterBonus: 0, wear: 1, scoreMultiplier: 1 },
  damned: { label: "The Damned", maxHealth: 34, tonicCap: 10, monsterBonus: 0, wear: 1, scoreMultiplier: 1.5 },
};

export interface ScoundrelState {
  deck: Card[];
  room: Card[];
  health: number;
  weapon: number;
  cleared: number;
  fledLastRoom: boolean;
  tonicUsedThisRoom: boolean;
  roomsEntered: number;
  damageTaken: number;
  monstersDefeated: number;
  difficulty: ScoundrelDifficulty;
  status: ScoundrelStatus;
}

export function cardPower(card: Card): number {
  return card.rank === 1 ? 14 : card.rank;
}

export function cardKind(card: Card): "monster" | "weapon" | "tonic" {
  if (card.suit === 0 || card.suit === 3) return "monster";
  return card.suit === 2 ? "weapon" : "tonic";
}

export function makeDungeon(rng: () => number = Math.random): Card[] {
  const cards: Card[] = [];
  let id = 1;
  for (let suit = 0; suit < 4; suit++) {
    const max = suit === 1 || suit === 2 ? 10 : 13;
    const min = suit === 1 || suit === 2 ? 2 : 1;
    for (let rank = min; rank <= max; rank++) cards.push({ id: id++, suit, rank, faceUp: true });
  }
  return shuffle(cards, rng);
}

function refill(state: ScoundrelState): ScoundrelState {
  const deck = state.deck.slice();
  const room = state.room.slice();
  while (room.length < 4 && deck.length > 0) room.push(deck.shift()!);
  const status = room.length === 0 && deck.length === 0 ? "won" : state.status;
  // Only a room that actually gained cards is a new room. With the deck spent,
  // the last card used to "enter" a phantom room — bumping the depth counter
  // and handing back a second tonic.
  const newRoom = room.length > state.room.length;
  return {
    ...state, deck, room, status,
    tonicUsedThisRoom: newRoom ? false : state.tonicUsedThisRoom,
    roomsEntered: newRoom ? state.roomsEntered + 1 : state.roomsEntered,
  };
}

export function createScoundrel(
  rng: () => number = Math.random,
  difficulty: ScoundrelDifficulty = "scoundrel",
): ScoundrelState {
  const rules = DIFFICULTIES[difficulty];
  return refill({
    deck: makeDungeon(rng), room: [], health: rules.maxHealth, weapon: 0,
    cleared: 0, fledLastRoom: false, tonicUsedThisRoom: false,
    roomsEntered: 0, damageTaken: 0, monstersDefeated: 0,
    difficulty, status: "playing",
  });
}

/** What a monster hits for. */
export function monsterStrength(state: ScoundrelState, card: Card): number {
  return cardPower(card) + DIFFICULTIES[state.difficulty].monsterBonus;
}

export function resolveCard(
  state: ScoundrelState,
  cardId: number,
  combat: CombatChoice = "weapon",
): ScoundrelState {
  if (state.status !== "playing") return state;
  const card = state.room.find((c) => c.id === cardId);
  if (!card) return state;
  const kind = cardKind(card);

  const rules = DIFFICULTIES[state.difficulty];
  const power = cardPower(card);
  let health = state.health;
  let weapon = state.weapon;
  let damage = 0;
  if (kind === "monster") {
    const monster = monsterStrength(state, card);
    damage = combat === "weapon" ? Math.max(0, monster - weapon) : monster;
    health -= damage;
    if (combat === "weapon" && weapon > 0) weapon = Math.max(0, weapon - rules.wear);
  } else if (kind === "weapon") {
    weapon = power;
  } else if (!state.tonicUsedThisRoom) {
    health = Math.min(rules.maxHealth, health + Math.min(power, rules.tonicCap));
  }
  // A second tonic in the same room is simply discarded (the classic rule).
  // Refusing it outright could strand two hearts in a room that can neither
  // refill (it needs to be down to one card) nor be fled (it needs four).

  const next: ScoundrelState = {
    ...state, health, weapon,
    room: state.room.filter((c) => c.id !== cardId),
    cleared: state.cleared + 1,
    fledLastRoom: false,
    tonicUsedThisRoom: state.tonicUsedThisRoom || kind === "tonic",
    damageTaken: state.damageTaken + damage,
    monstersDefeated: state.monstersDefeated + (kind === "monster" ? 1 : 0),
    status: health <= 0 ? "lost" : state.status,
  };
  if (next.status !== "playing") return next;
  return next.room.length <= 1 ? refill(next) : next;
}

export function fleeRoom(state: ScoundrelState): ScoundrelState {
  if (state.status !== "playing" || state.fledLastRoom || state.room.length < 4) return state;
  return refill({ ...state, deck: [...state.deck, ...state.room], room: [], fledLastRoom: true });
}

/** Health a tonic would actually restore right now (0 when it'd be discarded). */
export function tonicHeal(state: ScoundrelState, card: Card): number {
  if (cardKind(card) !== "tonic" || state.tonicUsedThisRoom) return 0;
  const rules = DIFFICULTIES[state.difficulty];
  return Math.max(0, Math.min(rules.maxHealth, state.health + Math.min(cardPower(card), rules.tonicCap)) - state.health);
}

export function scoundrelScore(state: ScoundrelState): number {
  const rules = DIFFICULTIES[state.difficulty];
  const health = (Math.max(0, state.health) / rules.maxHealth) * 240;
  return Math.max(0, Math.round((state.cleared * 4 + health + state.weapon * 3) * rules.scoreMultiplier));
}

/** What the deck still holds, which anyone keeping count would know. */
export function toCome(state: ScoundrelState) {
  const kinds = { monster: [] as number[], weapon: [] as number[], tonic: [] as number[] };
  for (const c of state.deck) kinds[cardKind(c)].push(cardPower(c));
  return {
    monsters: kinds.monster.length,
    worst: Math.max(0, ...kinds.monster) + (kinds.monster.length ? DIFFICULTIES[state.difficulty].monsterBonus : 0),
    weapons: kinds.weapon.length,
    sharpest: Math.max(0, ...kinds.weapon),
    tonics: kinds.tonic.length,
  };
}
