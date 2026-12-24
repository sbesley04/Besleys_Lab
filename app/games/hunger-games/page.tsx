import GameFrame from "../_components/GameFrame";
import HungerGames from "./HungerGames";

export const metadata = {
  title: "Hunger Games",
  description:
    "Back a tribute, send them three parachutes at most, and watch an arena play out turn by turn on a hand-inked map.",
};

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
