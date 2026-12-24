import GameFrame from "../_components/GameFrame";
import { gamePage } from "../registry";
import Game2048 from "./Game2048";

export const metadata = gamePage("2048");

export default function Page2048() {
  return (
    <GameFrame title="2048">
      <Game2048 />
    </GameFrame>
  );
}
