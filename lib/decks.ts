// ---------------------------------------------------------------------------
// The card decks. Each one ships as two files in public/decks:
//
//   <id>.webp       13 columns (A–K) × 4 rows (♠ ♥ ♦ ♣), 260×364 per card
//   <id>-back.webp  one card back, same size
//
// Every deck prints the same corner index in the same place, so all of them
// stay readable fanned out in a tableau. The browser never slices anything: a
// card is the whole sheet as a background, moved to the right cell.
//
// Suits are numbered like the engines number them: 0 ♠, 1 ♥, 2 ♦, 3 ♣.
// When a deck opens is decided in lib/unlocks.ts, not here.
//
// The hex values are the printers' own inks, matched to the artwork, so they
// deliberately don't follow the site theme.
// ---------------------------------------------------------------------------

export interface Deck {
  id: string;
  title: string;
  /** Who made the original, for the Collection page. */
  from: string;
  /** One line on what you're looking at. */
  note: string;
  ink: { red: string; black: string; paper: string };
}

export const DECKS: Deck[] = [
  {
    id: "house",
    title: "The House Deck",
    from: "The English pattern, Charles Goodall & Son, London",
    note: "The court cards everyone pictures when they picture cards.",
    ink: { red: "#b32d23", black: "#1d1a17", paper: "#fffcf3" },
  },
  {
    id: "dickens",
    title: "Dickens",
    from: "A Dickens character game, about 1855",
    note: "Mr Pickwick holds hearts, Quilp holds spades, and Bill Sikes brought the dog.",
    ink: { red: "#b4382a", black: "#262019", paper: "#f7efdb" },
  },
  {
    id: "menagerie",
    title: "Menagerie",
    from: "Thomas Bewick's wood engravings, 1800 and 1809",
    note: "Farmyard hearts, night-time spades, faraway diamonds, woodland clubs.",
    ink: { red: "#a33a22", black: "#241e17", paper: "#f5ecd6" },
  },
  {
    id: "imperial",
    title: "Imperial",
    from: "Jeu Impérial, B. P. Grimaud, Paris, 1858",
    note: "Napoleon III and Empress Eugénie, four outfits each.",
    ink: { red: "#c23a22", black: "#23201c", paper: "#faf4e8" },
  },
  {
    id: "sea",
    title: "Sea Forms",
    from: "Ernst Haeckel, Kunstformen der Natur, 1904",
    note: "Medusae, anemones, and radiolaria sitting for their portraits.",
    ink: { red: "#c04a2c", black: "#12333a", paper: "#f3f1e4" },
  },
  {
    id: "transformation",
    title: "Transformation",
    from: "A Belin transformation deck, Paris, late 1800s",
    note: "Someone drew a whole scene around every pip without moving one.",
    ink: { red: "#b8392b", black: "#211e1b", paper: "#f5eee0" },
  },
  {
    id: "minchiate",
    title: "Minchiate",
    from: "A Florentine minchiate pack, 1600s",
    note: "Swords, cups, coins, and batons, from before the suits settled down.",
    ink: { red: "#bb3f24", black: "#2a251d", paper: "#f3e9d0" },
  },
  {
    id: "light-cycle",
    title: "Light-Cycle",
    from: "Drawn for the Grid",
    note: "What the Grid deals. Win with it there and you can carry it out.",
    ink: { red: "#ff8a3d", black: "#7df4ff", paper: "#04090d" },
  },
];

export const DEFAULT_DECK = "house";
/** The Grid always deals this one. */
export const GRID_DECK = "light-cycle";

const BY_ID = new Map(DECKS.map((d) => [d.id, d]));

/** A deck by id. Anything unknown is the house deck, never a blank card. */
export function deckById(id?: string | null): Deck {
  return BY_ID.get(id ?? DEFAULT_DECK) ?? BY_ID.get(DEFAULT_DECK)!;
}

export const deckSheet = (id: string) => `/decks/${id}.webp`;
/** Its king, queen, and jack, side by side (scripts/deck-previews.mjs). */
export const deckPreview = (id: string) => `/decks/${id}-preview.webp`;
export const deckBack = (id: string) => `/decks/${id}-back.webp`;
export const JOKER_SRC = "/decks/joker.webp";

/** `background-position` of one card on a sheet sized 1300% × 400%. */
export function sheetPosition(suit: number, rank: number): { x: string; y: string } {
  const col = Math.min(12, Math.max(0, rank - 1));
  const row = Math.min(3, Math.max(0, suit));
  return { x: `${Number(((col / 12) * 100).toFixed(4))}%`, y: `${Number(((row / 3) * 100).toFixed(4))}%` };
}
