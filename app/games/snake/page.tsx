import GameFrame from "../_components/GameFrame";
import { gamePage } from "../registry";
import Snake from "./Snake";

export const metadata = gamePage("snake");

export default function SnakePage() {
  return (
    <GameFrame title="Snake">
      <Snake />
    </GameFrame>
  );
}
