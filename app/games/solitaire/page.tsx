import GameFrame from "../_components/GameFrame";
import { gamePage } from "../registry";
import Solitaire from "./Solitaire";

export const metadata = gamePage("solitaire");

export default function SolitairePage() {
  return (
    <GameFrame title="Solitaire">
      <Solitaire />
    </GameFrame>
  );
}
