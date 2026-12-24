import GameFrame from "../_components/GameFrame";
import { gamePage } from "../registry";
import Minesweeper from "./Minesweeper";

export const metadata = gamePage("minesweeper");

export default function MinesweeperPage() {
  return (
    <GameFrame title="Minesweeper">
      <Minesweeper />
    </GameFrame>
  );
}
