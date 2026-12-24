import GameFrame from "../_components/GameFrame";
import { gamePage } from "../registry";
import LossSurfaceGolf from "./LossSurfaceGolf";

export const metadata = gamePage("loss-surface-golf");
export default function Page() { return <GameFrame title="Loss-Surface Golf"><LossSurfaceGolf /></GameFrame>; }
