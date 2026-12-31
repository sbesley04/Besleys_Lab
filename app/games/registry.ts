import { shareCard } from "../../lib/share.ts";

// Single source of truth for the arcade. The hub page maps over this list, so
// adding a game is a one-line change here plus a folder at app/games/<slug>/.
//
// EXTEND HERE: when you add a game (DOM-based or, later, a 2D-engine game),
// append an entry. `renderer` is informational for now but lets the hub badge
// engine-based games differently down the line.
export interface GameMeta {
  slug: string;
  title: string;
  blurb: string;
  /** In-world copy shown on the Grid (the Konami egg). */
  gridBlurb: string;
  category: "arcade" | "cards" | "logic" | "simulations";
  renderer: "dom" | "canvas";
}

export const GAME_CATEGORY_LABELS: Record<GameMeta["category"], string> = {
  arcade: "Arcade classics",
  cards: "Card table",
  logic: "Logic & strategy",
  simulations: "Living systems",
};

export const GAME_CATEGORY_ORDER: GameMeta["category"][] = [
  "arcade",
  "cards",
  "logic",
  "simulations",
];

export const games: GameMeta[] = [
  {
    slug: "hunger-games",
    title: "Hunger Games Simulator",
    blurb: "Back a tribute, send them parachutes, and watch the arena decide. Cast it with anyone you like.",
    gridBlurb: "Back a program, drop it supplies, and watch the arena resolve.",
    category: "simulations",
    renderer: "dom",
  },
  {
    slug: "tetris",
    title: "Tetris",
    blurb: "Paper-grid tetrominoes, with a hold box and a 40-line sprint.",
    gridBlurb: "Falling data blocks. Hold one back, or race to forty lines.",
    category: "arcade",
    renderer: "dom",
  },
  {
    slug: "snake",
    title: "Snake",
    blurb: "Guide the ink line, eat the rust dots, don't bite yourself. Three gardens to do it in.",
    gridBlurb: "Guide the light trail, absorb the nodes, and don't cross yourself.",
    category: "arcade",
    renderer: "dom",
  },
  {
    slug: "2048",
    title: "2048",
    blurb: "Slide and merge the stamps until you make a 2048. There's an undo for when it goes wrong.",
    gridBlurb: "Slide and merge tiles. The glow intensifies as the numbers climb.",
    category: "arcade",
    renderer: "dom",
  },
  {
    slug: "life",
    title: "Game of Life",
    blurb: "Draw a pattern on the graph paper and see what becomes of it, or start from a famous one.",
    gridBlurb: "Seed a pattern on the grid and watch cellular logic propagate.",
    category: "simulations",
    renderer: "dom",
  },
  {
    slug: "solitaire",
    title: "Solitaire",
    blurb: "Klondike, Spider, and FreeCell. Fifty-two cards, on a good day.",
    gridBlurb: "Klondike, Spider, FreeCell. Fifty-two cards, on a good cycle.",
    category: "cards",
    renderer: "dom",
  },
  {
    slug: "sudoku",
    title: "Sudoku",
    blurb: "Pencil marks welcome. Four difficulties, a daily puzzle, and hints that say why.",
    gridBlurb: "Constraint solving by hand. Four difficulties and a daily seed.",
    category: "logic",
    renderer: "dom",
  },
  {
    slug: "minesweeper",
    title: "Minesweeper",
    blurb: "A pencil grid, hidden mines, and boards that never need a guess.",
    gridBlurb: "Hidden mines on a grid. Every one of them can be deduced.",
    category: "logic",
    renderer: "dom",
  },
  {
    slug: "evolution",
    title: "Evolution",
    blurb: "Creatures forage, breed, and mutate. You set the world and selection writes the rest.",
    gridBlurb: "Agents forage, breed, and mutate. You set the parameters and selection compiles the rest.",
    category: "simulations",
    renderer: "canvas",
  },
  {
    slug: "scoundrel",
    title: "Scoundrel",
    blurb: "A deck of cards becomes a dungeon. Look after your weapon and get through all forty-four.",
    gridBlurb: "A forty-four sector dungeon encoded in cards. Clear every hostile program.",
    category: "cards",
    renderer: "dom",
  },
  {
    slug: "loss-surface-golf",
    title: "Loss-Surface Golf",
    blurb: "Nine holes of gradient descent. Pick an optimizer, set the learning rate, and find the bottom.",
    gridBlurb: "Nine optimization fields. Converge with minimal compute.",
    category: "logic",
    renderer: "dom",
  },
  {
    slug: "bayesian-detective",
    title: "Bayesian Detective",
    blurb: "A new case every time, a small budget, and one accusation. Change your mind carefully.",
    gridBlurb: "Acquire evidence, update suspect probabilities, resolve the anomaly.",
    category: "logic",
    renderer: "dom",
  },
  {
    slug: "genetic-garden",
    title: "Genetic Garden",
    blurb: "Cross plants, uncover the genes they hide, and breed what each order asks for.",
    gridBlurb: "Combine plant genomes. Compile requested phenotypes across generations.",
    category: "simulations",
    renderer: "dom",
  },
];

/** A game page's title, description, and share card. */
export function gamePage(slug: string) {
  const { title, blurb } = games.find((g) => g.slug === slug)!;
  return { title, description: blurb, openGraph: shareCard("games", slug, title) };
}
