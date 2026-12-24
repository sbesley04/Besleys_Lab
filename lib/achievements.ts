// ---------------------------------------------------------------------------
// Achievement registry — the single source of truth for every unlockable.
// Shared by the API route (key validation), the client hook (unlock + toast),
// and the profile trophy case (rendering, locked/hidden states).
//
// `hidden` achievements show their riddle instead of what to do until they're
// unlocked. Every hidden one needs a riddle; the tests insist.
// EXTEND HERE: append a definition and start calling unlock("your-key") from
// a game. Never reuse or rename a key — rows in the DB reference it.
// ---------------------------------------------------------------------------

import type { IconName } from "../app/_components/icons.ts";

export interface AchievementDef {
  key: string;
  title: string;
  desc: string;
  /** Game slug, or "meta" for site-wide, or "secret" for easter eggs. */
  game: string;
  /** Shows its riddle, not its title, until unlocked. */
  hidden?: boolean;
  /** A true clue that doesn't give it away. */
  riddle?: string;
  icon: IconName;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  // --- Solitaire ---
  { key: "sol-clean-sweep", game: "solitaire", icon: "broom", title: "Clean Sweep", desc: "Win a solitaire game without using undo." },
  { key: "sol-speed-run", game: "solitaire", icon: "clock", title: "Speed Run", desc: "Win Klondike in under 3 minutes." },
  { key: "sol-thoughtful", game: "solitaire", icon: "tortoise", title: "Thoughtful", desc: "Win a game that took over 30 minutes." },
  { key: "sol-vegas", game: "solitaire", icon: "cards", title: "Vegas Rules", desc: "Win a Klondike draw-3 game." },
  { key: "sol-triple-crown", game: "solitaire", icon: "crown", title: "Triple Crown", desc: "Win at least once in Klondike, Spider, and FreeCell." },
  { key: "sol-comeback", game: "solitaire", icon: "flame", title: "Comeback", desc: "Win after having 40+ cards still face-down mid-game." },
  { key: "sol-centurion", game: "solitaire", icon: "hundred", title: "Centurion", desc: "Deal 100 solitaire games, win or lose." },
  { key: "sol-card-53", game: "solitaire", icon: "joker", title: "The 53rd Card", desc: "Find the card that shouldn't exist.", hidden: true,
    riddle: "One deal in a hundred has a guest in it." },

  // --- Sudoku ---
  { key: "sud-no-notes", game: "sudoku", icon: "no-pencil", title: "No Notes", desc: "Solve a puzzle without using pencil marks." },
  { key: "sud-flawless", game: "sudoku", icon: "sparkle", title: "Flawless", desc: "Solve a puzzle with zero wrong entries." },
  { key: "sud-ascension", game: "sudoku", icon: "ladder", title: "Ascension", desc: "Solve at least one puzzle on every difficulty." },
  { key: "sud-daily-habit", game: "sudoku", icon: "calendar", title: "Daily Habit", desc: "Keep a 7-day daily-puzzle streak." },
  { key: "sud-under-pressure", game: "sudoku", icon: "bolt", title: "Under Pressure", desc: "Solve an easy puzzle in under 3 minutes." },
  { key: "sud-long-game", game: "sudoku", icon: "hourglass", title: "The Long Game", desc: "Solve an expert puzzle with no hints." },

  // --- Minesweeper ---
  { key: "mine-first-sweep", game: "minesweeper", icon: "flag", title: "All Clear", desc: "Sweep a board without hitting a mine." },
  { key: "mine-expert", game: "minesweeper", icon: "mine", title: "Bomb Disposal", desc: "Clear an expert board — all 99 of them." },
  { key: "mine-speed", game: "minesweeper", icon: "bolt", title: "Steady Hands", desc: "Sweep a beginner board in under 15 seconds." },
  { key: "mine-cartographer", game: "minesweeper", icon: "map", title: "Cartographer", desc: "Win with every single mine correctly flagged." },

  // --- Evolution ---
  { key: "evo-dynasty", game: "evolution", icon: "helix", title: "Dynasty", desc: "Keep a population alive for 25 generations." },
  { key: "evo-deep-time", game: "evolution", icon: "hourglass", title: "Deep Time", desc: "Reach generation 100 without extinction." },
  { key: "evo-extinction", game: "evolution", icon: "comet", title: "Mass Extinction", desc: "Wipe out an entire population. It happens." },
  { key: "evo-cheetah", game: "evolution", icon: "hare", title: "Built for Speed", desc: "Evolve an average speed of 2.0 or higher." },
  { key: "evo-titan", game: "evolution", icon: "elephant", title: "Titan", desc: "Evolve an average size of 2.0 or higher." },

  // --- The Lab ---
  { key: "lab-visitor", game: "lab", icon: "microscope", title: "Lab Notebook", desc: "Try every experiment on the bench." },
  { key: "lab-diverged", game: "lab", icon: "rising", title: "Diverged", desc: "Blow up a training run with too high a learning rate." },
  { key: "lab-xor", game: "lab", icon: "net", title: "Hidden Layer", desc: "Train the little network until it actually solves XOR." },
  { key: "lab-policy", game: "lab", icon: "map", title: "Optimal Policy", desc: "Train the robot until it knows the way to the flag." },
  { key: "lab-worked", game: "lab", icon: "check", title: "Show Your Work", desc: "Finish all three exercises for one experiment." },
  { key: "lab-full-marks", game: "lab", icon: "trophy", title: "Full Marks", desc: "Finish the exercises for every experiment on the bench." },

  // --- Tetris ---
  { key: "tet-tetris", game: "tetris", icon: "block", title: "Tetris!", desc: "Clear four lines at once." },
  { key: "tet-marathon", game: "tetris", icon: "runner", title: "Marathon", desc: "Reach level 10." },

  // --- Snake ---
  { key: "snk-ouroboros", game: "snake", icon: "snake", title: "Ouroboros", desc: "Fill a quarter of the board with your own body." },

  // --- 2048 ---
  { key: "g2048-namesake", game: "2048", icon: "tile", title: "The Namesake", desc: "Make the 2048 tile." },
  { key: "g2048-overachiever", game: "2048", icon: "rocket", title: "Overachiever", desc: "Reach 4096." },

  // --- Game of Life ---
  { key: "life-immortalist", game: "life", icon: "infinity", title: "Immortalist", desc: "Run a pattern still alive after 1,000 generations." },
  { key: "life-gliderwright", game: "life", icon: "glider", title: "Gliderwright", desc: "Draw a working glider from scratch." },

  // --- Hunger Games ---
  { key: "hg-sole-survivor", game: "hunger-games", icon: "trophy", title: "Sole Survivor", desc: "A tribute named after you wins the arena." },
  { key: "hg-bloodbath", game: "hunger-games", icon: "drop", title: "Bloodbath", desc: "Six or more tributes fall on day one." },

  // --- New arcade cabinets ---
  { key: "scd-escape", game: "scoundrel", icon: "shield", title: "Forty-Four Floors", desc: "Survive the entire Scoundrel dungeon." },
  { key: "scd-damned", game: "scoundrel", icon: "flame", title: "The Damned Walk Out", desc: "Escape the dungeon on The Damned difficulty." },
  { key: "golf-under-par", game: "loss-surface-golf", icon: "golf", title: "Gradient Caddie", desc: "Complete the loss-surface course under par." },
  { key: "golf-grant", game: "loss-surface-golf", icon: "target", title: "Grant Approved", desc: "Complete the course under Grant Review constraints." },
  { key: "bayes-frugal", game: "bayesian-detective", icon: "magnifier", title: "Probable Cause", desc: "Close a case with at least 50 inquiry points remaining." },
  { key: "bayes-cold", game: "bayesian-detective", icon: "snowflake", title: "Cold Case", desc: "Close a case with sealed priors and the cold-case budget." },
  { key: "garden-catalogue", game: "genetic-garden", icon: "flower", title: "True Breeder", desc: "Complete every commission in the seed catalog." },
  { key: "garden-stable", game: "genetic-garden", icon: "sprout", title: "No Happy Accidents", desc: "Complete the seed catalog with mutations set to never." },

  // --- Casino & prize counter ---
  { key: "cas-first-spin", game: "casino", icon: "lever", title: "Pull the Lever", desc: "Spin the slot machine." },
  { key: "cas-three", game: "casino", icon: "cherry", title: "Three in a Row", desc: "Land any three-of-a-kind." },
  { key: "cas-high-roller", game: "casino", icon: "coins", title: "High Roller", desc: "Bet the house maximum on a single spin." },
  { key: "cas-jackpot", game: "casino", icon: "zinc", title: "Zn Zn Zn", desc: "Hit the zinc jackpot." },
  { key: "cas-ruin", game: "casino", icon: "hole", title: "Gambler's Ruin", desc: "Spin your wallet all the way down to zero.", hidden: true,
    riddle: "The machine gives you something for losing everything. Once." },
  { key: "shop-first", game: "casino", icon: "bag", title: "Retail Therapy", desc: "Buy something from the prize counter." },
  { key: "shop-decorator", game: "casino", icon: "sofa", title: "Interior Decorator", desc: "Furnish the game room with every piece of decor." },
  { key: "shop-capsules", game: "casino", icon: "capsule", title: "Complete Set", desc: "Collect every capsule toy." },

  // --- Site-wide ---
  { key: "meta-lab-rat", game: "meta", icon: "rat", title: "Lab Rat", desc: "Play every game in the arcade at least once." },
  { key: "meta-night-shift", game: "meta", icon: "moon", title: "Night Shift", desc: "Play any game between 2am and 5am." },
  { key: "meta-renaissance", game: "meta", icon: "palette", title: "Renaissance Scientist", desc: "Hold a win in four different games." },
  { key: "meta-anniversary", game: "meta", icon: "cake", title: "One Year In", desc: "Visit on the anniversary of your account." },

  // --- Easter eggs (all hidden) ---
  { key: "egg-shear", game: "secret", icon: "sheep", title: "Just Shear Luck", desc: "Shear the sheep from the Arcade page.", hidden: true,
    riddle: "It has been warm in the arcade, and someone is still wearing wool." },
  { key: "egg-grubsong", game: "secret", icon: "jar", title: "Grubsong", desc: "Free a small friend from a jar.", hidden: true,
    riddle: "Something is humming at the bottom of the blog folder." },
  { key: "egg-chemist", game: "secret", icon: "flask", title: "Zinc & Iodine", desc: "Reproduce a classic synthesis in the terminal.", hidden: true,
    riddle: "Two elements and a drop of water. The arcade terminal has a crucible." },
  { key: "egg-overfit", game: "secret", icon: "chart", title: "Suspiciously Low Loss", desc: "Train a model that learned a little too well.", hidden: true,
    riddle: "The arcade terminal can train a model. Don't believe the accuracy." },
  { key: "egg-rusty", game: "secret", icon: "antlers", title: "The Lake Is Calling", desc: "Ask the terminal about a certain lake.", hidden: true,
    riddle: "The arcade terminal knows a quiet place with a mill beside it." },
  { key: "egg-jeb", game: "secret", icon: "rainbow", title: "jeb_", desc: "An old name tag still works here.", hidden: true,
    riddle: "An old name, an underscore, and every color of wool." },
  { key: "egg-grid", game: "secret", icon: "grid", title: "End of Line", desc: "Take the whole site to the Grid.", hidden: true,
    riddle: "Up, up, and you know the rest. Hold on to something." },
];

/** Achievements that can't be had without winning that game. Used to give
 *  accounts from before wins were counted the credit they'd earned. */
export const WIN_TROPHIES: Record<string, string> = {
  "g2048-namesake": "2048",
  "life-immortalist": "life",
  "evo-dynasty": "evolution",
  "hg-sole-survivor": "hunger-games",
  "tet-marathon": "tetris",
  "snk-ouroboros": "snake",
};

export const ACHIEVEMENT_KEYS = new Set(ACHIEVEMENTS.map((a) => a.key));
export const ACHIEVEMENTS_BY_KEY = new Map(ACHIEVEMENTS.map((a) => [a.key, a]));

/** Display sections for the trophy case, in render order. */
export const ACHIEVEMENT_SECTIONS: { game: string; label: string }[] = [
  { game: "solitaire", label: "Solitaire" },
  { game: "sudoku", label: "Sudoku" },
  { game: "minesweeper", label: "Minesweeper" },
  { game: "evolution", label: "Evolution" },
  { game: "lab", label: "The Lab" },
  { game: "tetris", label: "Tetris" },
  { game: "snake", label: "Snake" },
  { game: "2048", label: "2048" },
  { game: "life", label: "Game of Life" },
  { game: "hunger-games", label: "Hunger Games" },
  { game: "scoundrel", label: "Scoundrel" },
  { game: "loss-surface-golf", label: "Loss-Surface Golf" },
  { game: "bayesian-detective", label: "Bayesian Detective" },
  { game: "genetic-garden", label: "Genetic Garden" },
  { game: "casino", label: "Casino & Prize Counter" },
  { game: "meta", label: "Around the Lab" },
  { game: "secret", label: "Secrets" },
];
