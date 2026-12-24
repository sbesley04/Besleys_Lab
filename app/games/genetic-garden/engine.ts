export type Pigment = 0 | 1 | 2;
export type Vigor = 0 | 1 | 2;
export interface Genes {
  pigment: [Pigment, Pigment];
  vigor: [Vigor, Vigor];
  petals: [Vigor, Vigor];
  drought: [boolean, boolean];
}
export interface Plant {
  id: number;
  name: string;
  generation: number;
  genes: Genes;
  parents?: [number, number];
  mutations?: number;
}
export interface Phenotype { color: "white" | "rose" | "plum"; height: number; petals: number; drought: boolean }
type Color = Phenotype["color"];
/** What a buyer wants. Anything left out, they don't mind. */
export interface Order {
  id: string;
  title: string;
  /** 2 is a harder one. */
  tier: 1 | 2;
  color?: Color;
  petals?: [least: number, most: number];
  height?: [least: number, most: number];
  drought?: boolean;
}

// Only a cross fills an order. Some starting plants already look the part, so
// the page says "breed" and doesn't tick them off.
export const CONTRACTS: Order[] = [
  { id: "plum-seven", tier: 1, title: "Plum Exhibition", color: "plum", petals: [7, 9] },
  { id: "tall", tier: 1, title: "The Long Stem", height: [1.75, 9] },
  { id: "dry-white", tier: 1, title: "Drought Moon", color: "white", drought: true },
  { id: "white-nine", tier: 2, title: "Ninefold Moon", color: "white", petals: [9, 9] },
  { id: "plum-survivor", tier: 2, title: "Plum Prairie", color: "plum", height: [1.75, 9], drought: true },
  { id: "rose-balance", tier: 2, title: "Balanced Rose", color: "rose", petals: [8, 8], height: [1.4, 1.8] },
];

const within = (n: number, range?: [number, number]) => !range || (n >= range[0] - 1e-9 && n <= range[1] + 1e-9);
export function fits(order: Order, p: Phenotype): boolean {
  return (!order.color || order.color === p.color) && (order.drought === undefined || order.drought === p.drought) && within(p.petals, order.petals) && within(p.height, order.height);
}

const COLORS: Color[] = ["white", "rose", "plum"];
const HEIGHTS: [string, [number, number]][] = [["short", [0, 1.1]], ["middling", [1.4, 1.8]], ["tall", [1.75, 9]]];

/** An order the way it'd be written on a card. */
export function wants(order: Order): string {
  const size = HEIGHTS.find(([, r]) => r.join() === order.height?.join())?.[0];
  const petals = order.petals && (order.petals[0] === order.petals[1] ? `exactly ${order.petals[0]} petals` : order.petals[1] >= 9 ? `${order.petals[0]} or more petals` : `${order.petals[1]} petals or fewer`);
  const extra = [petals, order.drought && "drought hardy", order.drought === false && "thirsty"].filter(Boolean).join(", ");
  const looks = [size, order.color].filter(Boolean).join(", ");
  return `${looks ? `A ${looks} flower` : "Any flower"}${extra ? `, ${extra}` : ""}.`;
}

const BUYERS = ["The Chapel", "The Station Hotel", "A Wedding in June", "The Harbor Office", "The Quiet Library", "Miss Pell", "The County Fair", "The Lighthouse", "A Long Driveway", "The Tea Rooms", "Number Nine", "The Observatory", "A Christening", "The Night Nurse", "The Bandstand", "The Ferry"];

/** Six orders nobody has seen before: three easy, three hard. Every allele is
 *  somewhere in the starting beds, so any of them can be bred. */
export function makeOrders(rng: () => number = Math.random): Order[] {
  const pick = <T>(list: readonly T[]) => list[Math.floor(rng() * list.length)];
  const names = BUYERS.map((n) => [rng(), n] as const).sort((a, b) => a[0] - b[0]).map(([, n]) => n);
  const orders: Order[] = [];
  const seen = new Set<string>();
  while (orders.length < 6) {
    const tier = orders.length < 3 ? 1 : 2;
    const traits = ["color", "petals", "height", "drought"].map((t) => [rng(), t] as const).sort((a, b) => a[0] - b[0]).slice(0, tier === 1 ? 2 : 3).map(([, t]) => t);
    const order: Order = { id: `order-${orders.length}`, title: names[orders.length], tier };
    if (traits.includes("color")) order.color = pick(COLORS);
    if (traits.includes("petals")) order.petals = tier === 2 ? pick([[8, 8], [9, 9], [5, 5]] as const).slice() as [number, number] : pick([[7, 9], [5, 6]] as const).slice() as [number, number];
    if (traits.includes("height")) order.height = [...pick(HEIGHTS)[1]];
    if (traits.includes("drought")) order.drought = tier === 2 || rng() < 0.6;
    const key = wants(order);
    if (seen.has(key)) continue;
    seen.add(key);
    orders.push(order);
  }
  return orders;
}

export function phenotype(plant: Plant): Phenotype {
  const pigment = Math.max(...plant.genes.pigment);
  return {
    color: pigment === 2 ? "plum" : pigment === 1 ? "rose" : "white",
    height: 0.75 + (plant.genes.vigor[0] + plant.genes.vigor[1]) * 0.35,
    petals: 5 + plant.genes.petals[0] + plant.genes.petals[1],
    drought: plant.genes.drought[0] && plant.genes.drought[1],
  };
}

export function starterPlants(): Plant[] {
  return [
    { id: 1, name: "Field White", generation: 0, genes: { pigment: [0, 0], vigor: [0, 1], petals: [0, 1], drought: [true, false] } },
    { id: 2, name: "Rust Rose", generation: 0, genes: { pigment: [1, 1], vigor: [1, 2], petals: [1, 1], drought: [false, false] } },
    { id: 3, name: "Plum Star", generation: 0, genes: { pigment: [2, 1], vigor: [1, 1], petals: [1, 2], drought: [false, true] } },
    { id: 4, name: "Prairie Stock", generation: 0, genes: { pigment: [0, 0], vigor: [2, 2], petals: [0, 1], drought: [true, true] } },
    { id: 5, name: "Dusky Seven", generation: 0, genes: { pigment: [1, 2], vigor: [0, 2], petals: [2, 2], drought: [false, true] } },
    { id: 6, name: "Dry Rose", generation: 0, genes: { pigment: [1, 0], vigor: [1, 1], petals: [1, 0], drought: [true, true] } },
  ];
}

function inherit<T>(a: [T, T], b: [T, T], rng: () => number): [T, T] {
  return [a[Math.floor(rng() * 2)], b[Math.floor(rng() * 2)]];
}
function mutateLevel(value: Vigor, rng: () => number, rate: number): [Vigor, boolean] {
  if (rng() >= rate) return [value, false];
  const delta = rng() < 0.5 ? -1 : 1;
  return [Math.max(0, Math.min(2, value + delta)) as Vigor, true];
}
function mutatePair(pair: [Vigor, Vigor], rng: () => number, rate: number): [[Vigor, Vigor], number] {
  const a = mutateLevel(pair[0], rng, rate); const b = mutateLevel(pair[1], rng, rate);
  return [[a[0], b[0]], Number(a[1]) + Number(b[1])];
}

export function crossPlants(a: Plant, b: Plant, id: number, rng: () => number = Math.random, mutationRate = 0): Plant {
  const pigmentBase = inherit(a.genes.pigment, b.genes.pigment, rng);
  const vigorBase = inherit(a.genes.vigor, b.genes.vigor, rng);
  const petalsBase = inherit(a.genes.petals, b.genes.petals, rng);
  const drought = inherit(a.genes.drought, b.genes.drought, rng);
  const pigment = mutatePair(pigmentBase, rng, mutationRate);
  const vigor = mutatePair(vigorBase, rng, mutationRate);
  const petals = mutatePair(petalsBase, rng, mutationRate);
  let droughtMutations = 0;
  for (let i = 0; i < 2; i++) if (rng() < mutationRate) { drought[i] = !drought[i]; droughtMutations++; }
  return {
    id, name: `Cross ${id}`, generation: Math.max(a.generation, b.generation) + 1,
    parents: [a.id, b.id], mutations: pigment[1] + vigor[1] + petals[1] + droughtMutations,
    genes: { pigment: pigment[0] as [Pigment, Pigment], vigor: vigor[0], petals: petals[0], drought },
  };
}

export function genotypeLabel(plant: Plant): string {
  const p = plant.genes.pigment.join("");
  const v = plant.genes.vigor.join("");
  const petals = plant.genes.petals.join("");
  const drought = plant.genes.drought.map((x) => x ? "D" : "d").join("");
  return `P:${p} · H:${v} · N:${petals} · ${drought}`;
}

export function matchingContracts(plant: Plant, orders: Order[] = CONTRACTS): string[] {
  const p = phenotype(plant);
  return orders.filter((c) => fits(c, p)).map((c) => c.id);
}

// --- odds ----------------------------------------------------------------------

/** What a gene pair can hand down, and how likely each is, slips included. */
function handDown(pair: readonly number[], rate: number): number[] {
  const out = [0, 0, 0];
  for (const allele of pair) {
    out[allele] += (1 - rate) / 2;
    out[Math.max(0, allele - 1)] += rate / 4;
    out[Math.min(2, allele + 1)] += rate / 4;
  }
  return out;
}

/** How often each look turns up when these two are crossed: the Punnett square,
 *  with every gene at once. */
export function offspring(a: Plant, b: Plant, mutationRate = 0): { look: Phenotype; p: number }[] {
  const both = (x: number[], y: number[]) => x.flatMap((p, i) => y.map((q, j) => [i, j, p * q] as const)).filter(([, , p]) => p > 0);
  const colors = [0, 0, 0];
  for (const [i, j, p] of both(handDown(a.genes.pigment, mutationRate), handDown(b.genes.pigment, mutationRate))) colors[Math.max(i, j)] += p;
  const sums = (x: number[], y: number[]) => both(x, y).reduce((out, [i, j, p]) => { out[i + j] += p; return out; }, [0, 0, 0, 0, 0]);
  const heights = sums(handDown(a.genes.vigor, mutationRate), handDown(b.genes.vigor, mutationRate));
  const petals = sums(handDown(a.genes.petals, mutationRate), handDown(b.genes.petals, mutationRate));
  const dry = (g: [boolean, boolean]) => g.reduce((n, x) => n + (x ? 1 - mutationRate : mutationRate) / 2, 0);
  const hardy = dry(a.genes.drought) * dry(b.genes.drought);
  const out: { look: Phenotype; p: number }[] = [];
  colors.forEach((pc, c) => heights.forEach((ph, h) => petals.forEach((pn, n) => [hardy, 1 - hardy].forEach((pd, d) => {
    const p = pc * ph * pn * pd;
    if (p > 0) out.push({ p, look: { color: COLORS[c], height: 0.75 + h * 0.35, petals: 5 + n, drought: d === 0 } });
  }))));
  return out;
}

/** The chance that one cross of these two fills an order. */
export function chanceOf(order: Order, looks: { look: Phenotype; p: number }[]): number {
  return looks.reduce((sum, { look, p }) => sum + (fits(order, look) ? p : 0), 0);
}
