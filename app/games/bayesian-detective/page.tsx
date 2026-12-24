import GameFrame from "../_components/GameFrame";
import { gamePage } from "../registry";
import BayesianDetective from "./BayesianDetective";

export const metadata = gamePage("bayesian-detective");
export default function Page() { return <GameFrame title="Bayesian Detective"><BayesianDetective /></GameFrame>; }
