import GameFrame from "../_components/GameFrame";
import { gamePage } from "../registry";
import Evolution from "./Evolution";

export const metadata = gamePage("evolution");

export default function EvolutionPage() {
  return (
    <GameFrame title="Evolution">
      <Evolution />
    </GameFrame>
  );
}
