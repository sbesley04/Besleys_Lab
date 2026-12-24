import GameFrame from "../_components/GameFrame";
import { gamePage } from "../registry";
import Scoundrel from "./Scoundrel";

export const metadata = gamePage("scoundrel");

export default function Page() {
  return <GameFrame title="Scoundrel"><Scoundrel /></GameFrame>;
}
