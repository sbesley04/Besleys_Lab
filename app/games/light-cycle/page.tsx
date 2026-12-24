import GameFrame from "../_components/GameFrame";
import LightCycle from "./LightCycle";

export const metadata = { title: "Light-Cycle", robots: { index: false, follow: false } };

export default function Page() {
  return <GameFrame title="Light-Cycle"><LightCycle /></GameFrame>;
}
