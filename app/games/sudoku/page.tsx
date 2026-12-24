import GameFrame from "../_components/GameFrame";
import { gamePage } from "../registry";
import Sudoku from "./Sudoku";

export const metadata = gamePage("sudoku");

export default function SudokuPage() {
  return (
    <GameFrame title="Sudoku">
      <Sudoku />
    </GameFrame>
  );
}
