import GameFrame from "../_components/GameFrame";
import { gamePage } from "../registry";
import GeneticGarden from "./GeneticGarden";

export const metadata = gamePage("genetic-garden");
export default function Page() { return <GameFrame title="Genetic Garden"><GeneticGarden /></GameFrame>; }
