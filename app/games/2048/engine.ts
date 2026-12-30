// ---------------------------------------------------------------------------
// 2048 engine: pure logic, no React. The board is a flat array of numbers, row
// by row, 0 for empty: 16 of them on the usual board and 25 on the roomy one.
// Every move is "slide a line toward its first cell", with the lines read off
// in whichever direction.
//
// `tiles` is the same board as things that move. Each keeps its id from the
// slide that made it to the merge that ends it, so the page can slide it.
// ---------------------------------------------------------------------------

export const SIZE = 4;
export type Board = number[];
export type Dir = "left" | "right" | "up" | "down";
export type Status = "playing" | "over";

export interface Tile {
  id: number;
  v: number;
  cell: number;
  /** The move it appeared on, and the last one it merged on. */
  born: number;
  merged?: number;
  /** Swallowed on this move. Drawn once more, sliding under its twin. */
  gone?: boolean;
}

export interface GameState {
  board: Board;
  score: number;
  status: Status;
  won: boolean; // reached 2048 at least once (play continues)
  /** Everything from here on is optional, so older saves still load. */
  merged?: number[];
  spawned?: number | null;
  moveCount?: number;
  tiles?: Tile[];
  /** Where the last few moves started from, newest last. */
  past?: Pick<GameState, "board" | "score" | "won" | "tiles">[];
  /** Moves you may still take back. */
  undos?: number;
}

export const UNDOS = 3;
export const sizeOf = (board: Board) => Math.round(Math.sqrt(board.length));

export type Action =
  | { type: "START"; size?: number }
  | { type: "MOVE"; dir: Dir }
  | { type: "UNDO" }
  | { type: "LOAD"; state: GameState }; // restore a saved game

const emptyBoard = (size: number): Board => Array<number>(size * size).fill(0);

/** Tiles for a board that arrived without any. */
export function tilesFor(board: Board, move = 0): Tile[] {
  return board.flatMap((v, cell) => (v ? [{ id: cell + 1, v, cell, born: move }] : []));
}

/** Slide+merge a single line toward index 0. Returns the new line, the points,
 *  and which output slots came from a merge (for the pop animation). */
export function collapseLine(line: number[]): { line: number[]; gained: number; merged: number[] } {
  const tiles = line.filter((n) => n !== 0);
  const out: number[] = [];
  const merged: number[] = [];
  let gained = 0;
  for (let i = 0; i < tiles.length; i++) {
    if (i + 1 < tiles.length && tiles[i] === tiles[i + 1]) {
      const value = tiles[i] * 2;
      merged.push(out.length);
      out.push(value);
      gained += value;
      i++; // skip the consumed partner
    } else {
      out.push(tiles[i]);
    }
  }
  while (out.length < line.length) out.push(0);
  return { line: out, gained, merged };
}

// Extract the four lines for a direction, each ordered so index 0 is where
// tiles slide toward. Returns the cell indices that make up each line.
function lineIndices(dir: Dir, SIZE: number): number[][] {
  const lines: number[][] = [];
  for (let i = 0; i < SIZE; i++) {
    const idx: number[] = [];
    for (let j = 0; j < SIZE; j++) {
      let r: number, c: number;
      if (dir === "left") {
        r = i; c = j;
      } else if (dir === "right") {
        r = i; c = SIZE - 1 - j;
      } else if (dir === "up") {
        r = j; c = i;
      } else {
        r = SIZE - 1 - j; c = i;
      }
      idx.push(r * SIZE + c);
    }
    lines.push(idx);
  }
  return lines;
}

/** Apply a move without spawning. Returns the resulting board, points, and
 *  whether anything moved. Exposed for testing. */
export function applyMove(board: Board, dir: Dir): { board: Board; gained: number; moved: boolean; merged: number[] } {
  const next = board.slice();
  const merged: number[] = [];
  let gained = 0;
  let moved = false;
  for (const idx of lineIndices(dir, sizeOf(board))) {
    const line = idx.map((i) => board[i]);
    const { line: collapsed, gained: g, merged: slots } = collapseLine(line);
    gained += g;
    for (const slot of slots) merged.push(idx[slot]);
    idx.forEach((cellIndex, k) => {
      if (next[cellIndex] !== collapsed[k]) moved = true;
      next[cellIndex] = collapsed[k];
    });
  }
  return { board: next, gained, moved, merged };
}

export function emptyCells(board: Board): number[] {
  const cells: number[] = [];
  board.forEach((v, i) => {
    if (v === 0) cells.push(i);
  });
  return cells;
}

/** Add a 2 (90%) or 4 (10%) to a random empty cell. rng injectable for tests. */
export function spawn(board: Board, rng: () => number = Math.random): Board {
  return spawnAt(board, rng).board;
}

/** As spawn(), but also says which cell appeared. */
export function spawnAt(board: Board, rng: () => number = Math.random): { board: Board; cell: number | null } {
  const cells = emptyCells(board);
  if (cells.length === 0) return { board, cell: null };
  const cell = cells[Math.floor(rng() * cells.length)];
  const next = board.slice();
  next[cell] = rng() < 0.9 ? 2 : 4;
  return { board: next, cell };
}

/** No moves remain when the board is full and no neighbors are equal. */
export function isGameOver(board: Board): boolean {
  if (emptyCells(board).length > 0) return false;
  const SIZE = sizeOf(board);
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      const v = board[r * SIZE + c];
      if (c + 1 < SIZE && board[r * SIZE + c + 1] === v) return false;
      if (r + 1 < SIZE && board[(r + 1) * SIZE + c] === v) return false;
    }
  }
  return true;
}

/** The same move, as tiles. */
function slideTiles(tiles: Tile[], dir: Dir, size: number, move: number): Tile[] {
  const at = new Map(tiles.filter((t) => !t.gone).map((t) => [t.cell, t]));
  const out: Tile[] = [];
  for (const line of lineIndices(dir, size)) {
    let slot = 0;
    let last: Tile | null = null; // the one still free to merge
    for (const cell of line) {
      const tile = at.get(cell);
      if (!tile) continue;
      if (last && last.v === tile.v) {
        out.push({ ...tile, cell: last.cell, gone: true });
        last.v *= 2;
        last.merged = move;
        last = null;
      } else {
        last = { ...tile, cell: line[slot++] };
        out.push(last);
      }
    }
  }
  return out;
}

export function createInitialState(rng: () => number = Math.random, size = SIZE): GameState {
  const board = spawn(spawn(emptyBoard(size), rng), rng);
  return {
    board, score: 0, status: "playing", won: false, merged: [], spawned: null, moveCount: 0,
    tiles: tilesFor(board), past: [], undos: UNDOS,
  };
}

export function reducer(state: GameState, action: Action): GameState {
  switch (action.type) {
    case "START":
      return createInitialState(Math.random, action.size ?? sizeOf(state.board));

    case "LOAD":
      return { undos: UNDOS, past: [], tiles: tilesFor(action.state.board), ...action.state };

    case "UNDO": {
      const past = state.past ?? [];
      const back = past[past.length - 1];
      if (!back || !state.undos) return state;
      return {
        // Having made 2048 can't be taken back, or it could be made again.
        ...state, ...back, won: state.won || back.won, status: "playing", past: past.slice(0, -1), undos: state.undos - 1,
        tiles: (back.tiles ?? tilesFor(back.board)).filter((t) => !t.gone).map((t) => ({ ...t, merged: undefined })),
        merged: [], spawned: null, moveCount: (state.moveCount ?? 0) + 1,
      };
    }

    case "MOVE": {
      if (state.status !== "playing") return state;
      const { board, gained, moved, merged } = applyMove(state.board, action.dir);
      if (!moved) return state; // illegal move — no spawn, no change

      const { board: withSpawn, cell } = spawnAt(board);
      const move = (state.moveCount ?? 0) + 1;
      const was = state.tiles ?? tilesFor(state.board);
      const tiles = slideTiles(was, action.dir, sizeOf(board), move);
      if (cell !== null) {
        tiles.push({ id: Math.max(0, ...was.map((t) => t.id)) + 1, v: withSpawn[cell], cell, born: move });
      }
      return {
        ...state,
        board: withSpawn, tiles, merged, spawned: cell, moveCount: move,
        score: state.score + gained,
        won: state.won || withSpawn.includes(2048),
        status: isGameOver(withSpawn) ? "over" : "playing",
        past: [...(state.past ?? []), { board: state.board, score: state.score, won: state.won, tiles: was }].slice(-UNDOS),
      };
    }

    default:
      return state;
  }
}
