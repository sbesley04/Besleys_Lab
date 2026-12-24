import GameFrame from "../_components/GameFrame";
import { gamePage } from "../registry";
import HungerGames from "./HungerGames";

export const metadata = gamePage("hunger-games");

// The profile page links here with ?run= for a finished run and ?roster= for a
// saved cast.
export default async function HungerGamesPage({ searchParams }: { searchParams: Promise<{ run?: string; roster?: string }> }) {
  const { run, roster } = await searchParams;
  return (
    <GameFrame title="Hunger Games">
      <HungerGames initialRunId={run} initialRosterId={roster} />
    </GameFrame>
  );
}
