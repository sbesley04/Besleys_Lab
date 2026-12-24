"use client";

import { useSyncExternalStore } from "react";
import { DEFAULT_DECK, GRID_DECK, deckById, type Deck } from "@/lib/decks";
import { DEFAULT_BOARD, boardById, type Board, type BoardGame } from "@/lib/boards";
import { useOnGrid } from "@/lib/grid";
import { LS_GEAR, WALLET_EVENT, gearInMemory, type Gear } from "@/lib/walletClient";

// The deck, boards, and tablecloth in use, for the games. Every wallet update
// copies them to localStorage, and this reads the copy, so a game is dressed
// from its first painted frame instead of changing decks when the wallet lands.

const PLAIN: Gear = { deck: DEFAULT_DECK, snake: DEFAULT_BOARD, tetris: DEFAULT_BOARD, felt: false };

let raw: string | null = null;
let gear = PLAIN;
function read(): Gear {
  let next: string | null = null;
  try {
    next = localStorage.getItem(LS_GEAR);
  } catch {
    /* storage blocked */
  }
  next ??= gearInMemory();
  if (next !== raw) {
    raw = next;
    try {
      gear = next ? { ...PLAIN, ...(JSON.parse(next) as Partial<Gear>) } : PLAIN;
    } catch {
      gear = PLAIN;
    }
  }
  return gear;
}

function subscribe(onChange: () => void) {
  window.addEventListener(WALLET_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(WALLET_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function useGear(): Gear {
  return useSyncExternalStore(subscribe, read, () => PLAIN);
}

/** The deck to deal from. The Grid always deals its own. */
export function useDeck(): Deck {
  const { deck } = useGear();
  return deckById(useOnGrid() ? GRID_DECK : deck);
}

export function useBoard(game: BoardGame): Board {
  return boardById(game, useGear()[game]);
}

/** Does this visitor own the rug, and so the green tablecloth? */
export function useFelt(): boolean {
  return useGear().felt;
}
