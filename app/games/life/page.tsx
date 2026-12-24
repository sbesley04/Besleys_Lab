import GameFrame from "../_components/GameFrame";
import { gamePage } from "../registry";
import Life from "./Life";

export const metadata = gamePage("life");

export default function LifePage() {
  return (
    <GameFrame title="Game of Life">
      <Life />
    </GameFrame>
  );
}
