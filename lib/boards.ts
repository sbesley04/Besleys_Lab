// The boards Snake and Tetris can be played on. Same idea as lib/decks.ts:
// this file says what exists, lib/unlocks.ts says when each one opens.
//
// The plain graph-paper board has no artwork; it's drawn in CSS.

export type BoardGame = "snake" | "tetris";

export interface Board {
  id: string;
  game: BoardGame;
  title: string;
  from: string;
  /** Missing on the plain board. */
  src?: string;
}

export const DEFAULT_BOARD = "graph";

export const BOARDS: Board[] = [
  { id: "graph", game: "snake", title: "Graph paper", from: "Off the pad on the desk" },
  { id: "fernery", game: "snake", title: "Fernery", from: "Haeckel, plate 92, 1904", src: "/boards/fernery.webp" },
  { id: "tidepool", game: "snake", title: "Tide pool", from: "Haeckel, plate 49, 1904", src: "/boards/tidepool.webp" },
  { id: "orchids", game: "snake", title: "Orchid house", from: "Haeckel, plate 74, 1904", src: "/boards/orchids.webp" },

  { id: "graph", game: "tetris", title: "Graph paper", from: "Off the pad on the desk" },
  { id: "tiles", game: "tetris", title: "Domino paper", from: "Block-printed paper, 1715–25", src: "/boards/tiles.webp" },
  { id: "damask", game: "tetris", title: "Peony damask", from: "Machine-printed wallpaper, 1875–99", src: "/boards/damask.webp" },
  { id: "radiolaria", game: "tetris", title: "Radiolaria", from: "Haeckel, Kunstformen der Natur, 1904", src: "/boards/radiolaria.webp" },
];

export const boardsFor = (game: BoardGame) => BOARDS.filter((b) => b.game === game);

/** A board by id, or that game's graph paper if the id means nothing. */
export function boardById(game: BoardGame, id?: string | null): Board {
  const all = boardsFor(game);
  return all.find((b) => b.id === id) ?? all[0];
}
