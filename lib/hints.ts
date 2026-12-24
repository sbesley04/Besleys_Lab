// How to play, for every game and lab, in one place. <Hint> shows a page's
// hint the first time someone visits and keeps it behind a ? after that.
//
// EXTEND HERE: a new game or lab needs an entry, keyed by its path. Say the aim
// in a sentence, then only what the screen doesn't already show. `keys` is for
// people with a keyboard and `touch` for people without; `notes` is for
// everybody. `tip` is the thing you'd tell a friend after watching them lose.

type Row = readonly [label: string, what: string];

export interface HintDef {
  aim: string;
  keys?: Row[];
  touch?: string;
  notes?: Row[];
  tip?: string;
}

export const HINTS: Record<string, HintDef> = {
  "games/hunger-games": {
    aim: "Back one tribute and get them out alive. The longer their odds, the more parachutes you can send them and the more a win pays.",
    keys: [["P", "play or pause"], ["← →", "back or on a turn"]],
    notes: [
      ["Medicine", "gives back 40 health"],
      ["A blade", "counts in every fight, so send it early"],
      ["A map", "keeps them in the middle for eight turns, away from the closing edge"],
    ],
    tip: "Open a card to change somebody. Combat decides fights, killer instinct starts them, and survival finds the food.",
  },
  "games/tetris": {
    aim: "Fill a row to clear it. Four at once is worth the most.",
    keys: [["← →", "move"], ["↑", "rotate"], ["↓", "drop faster"], ["Space", "drop all the way"], ["P", "pause"]],
    tip: "Keep one column at the edge empty and wait for the long piece.",
  },
  "games/snake": {
    aim: "Eat the dots. Don't hit a wall or yourself.",
    keys: [["Arrows or WASD", "steer"], ["P", "pause"], ["Enter", "start"]],
    tip: "Once you're long, sweep back and forth and keep a way out.",
  },
  "games/2048": {
    aim: "Slide the tiles. Two the same become one worth double. Make 2048.",
    keys: [["Arrows or WASD", "slide everything"]],
    touch: "Swipe the board, or use the pad.",
    tip: "Pick a corner for your biggest tile and never move it out.",
  },
  "games/life": {
    aim: "Draw some cells, press Play, and see what lives. A cell stays alive with two or three neighbors, and an empty one comes alive with exactly three.",
    keys: [["Arrows", "move around the paper"], ["Space", "draw or erase"], ["P", "play or pause"], ["N", "one step"], ["R", "turn the pattern you're holding"]],
    notes: [["Winning", "is having something alive after a thousand generations"]],
    tip: "Five cells in the right shape will walk across the page by themselves.",
  },
  "games/solitaire": {
    aim: "Sort the whole deck. Drag a card, or pick it and then pick where it goes.",
    notes: [
      ["Double-click", "sends a card home. You can bring it back."],
      ["Spider", "a finished King to Ace run of one suit clears itself. Fill every column before you deal more."],
      ["FreeCell", "the more empty cells and columns you have, the more cards you can move at once"],
    ],
    tip: "Turn over face-down cards before anything else.",
  },
  "games/sudoku": {
    aim: "Every row, column, and box holds 1 to 9 once each.",
    keys: [["1–9", "write"], ["N", "pencil marks"], ["Arrows", "move"]],
    tip: "Look for the digit that's already placed most often. Its last few spots are the easy ones.",
  },
  "games/minesweeper": {
    aim: "Open every square that isn't a mine. A number says how many mines touch it.",
    keys: [["Click", "open"], ["Right-click", "flag"]],
    touch: "Tap to open. Press and hold to flag.",
    notes: [["Pick a number", "to open the rest around it, once you've flagged that many"]],
    tip: "The first square you open is always safe.",
  },
  "games/evolution": {
    aim: "Set the world and watch the creatures change to fit it. Each generation, no food means death, one meal means survival, and two means a slightly different child.",
    notes: [
      ["Fast", "reaches more food but burns energy with the square of its speed"],
      ["Big", "burns with the cube of its size"],
      ["Reading them", "a long tail is speed, big eyes are sense. Press one to follow it."],
    ],
    keys: [["P", "run or pause"], ["N", "skip a generation"]],
    tip: "There's no best creature, only one that fits. Change the food and they'll chase it.",
  },
  "games/scoundrel": {
    aim: "Get through all 44 cards alive. Clear three of the four in a room and the last one follows you into the next.",
    notes: [
      ["Hearts", "heal, but only the first in each room"],
      ["Diamonds", "are weapons. Each fight takes one off."],
      ["Spades & clubs", "are monsters. A weapon blocks its own number and you take the rest."],
      ["Running", "sends the whole room to the bottom. Never twice in a row."],
    ],
    keys: [["1 to 4", "face that card. Hold Shift for bare hands."], ["R", "run"]],
    tip: "Fight the weak ones bare-handed and save a good weapon. Today's dungeon is the same for everyone.",
  },
  "games/loss-surface-golf": {
    aim: "Get the ball to the lowest point of each surface in as few shots as you can. A shot is a run of gradient descent, and you choose the optimizer.",
    notes: [
      ["Learning rate", "how hard you hit it. Too hard and it flies off."],
      ["Evaluations", "how long it rolls. They come out of your budget."],
    ],
    tip: "Drive with momentum, then putt with a small learning rate.",
  },
  "games/bayesian-detective": {
    aim: "Buy evidence, watch the odds move, and accuse someone before your budget runs out.",
    tip: "Good evidence is evidence that would look very different if someone else did it. The price has nothing to do with it.",
  },
  "games/genetic-garden": {
    aim: "Pick two plants, cross them, and breed what each order asks for. Your starting plants don't count.",
    notes: [
      ["Plum", "is dominant and can hide white"],
      ["Drought hardy", "needs two copies"],
      ["Assay", "shows exactly what a plant can pass on. With both parents done, each order shows its odds."],
    ],
    tip: "If a trait vanishes in the children, cross two of them. It may come back.",
  },
  "games/light-cycle": {
    aim: "Don't touch a wall or a trail. Make the other rider do it first.",
    keys: [["Arrows or WASD", "steer"], ["Space", "start a round"]],
    tip: "It speeds up as the trails grow. Take the open space early.",
  },

  "lab/gradient-descent": {
    aim: "Click anywhere on the surface to start rolling downhill from there.",
    keys: [["Arrows", "move the start when the surface has focus"]],
    notes: [["Color", "cream is low loss and rust is high. Where the lines bunch up, it's steep."]],
    tip: "Raise the learning rate a little at a time until it breaks.",
  },
  "lab/lr-schedules": {
    aim: "Press Run. Four copies of the same run race, and only the learning rate schedule differs.",
    tip: "Push the peak rate up and see which ones survive it.",
  },
  "lab/k-means": {
    aim: "Step through and watch the points pick a side, then the centers move to the middle of whoever picked them.",
    keys: [["Click", "add a point"], ["Alt-click", "remove one"], ["Arrows", "pick a spot, then Enter or Delete"]],
    touch: "Tap to add a point. Drag to move one.",
    tip: "Start it from “Bad corner” a few times. It will be sure of itself, and wrong.",
  },
  "lab/svm": {
    aim: "Drag the points and watch the street between them.",
    keys: [["Arrows", "move a point when the plot has focus"]],
    tip: "Move a circled point, then move any other one. Only the circled ones matter.",
  },
  "lab/regression": {
    aim: "Drag the points and watch the line answer.",
    keys: [["Arrows", "move a point when the plot has focus"]],
    tip: "Put one point very far away and see how much say it gets.",
  },
  "lab/xor-net": {
    aim: "Press Run and watch the hidden weights. Nothing happens for a while, and then everything does.",
    tip: "Reset it a few times. Some starts solve it in a few hundred epochs and some stall for thousands.",
  },
  "lab/bayes": {
    aim: "Slide how common the disease is, and see what a positive test means now.",
    tip: "Leave the test alone and change only the prevalence. Same test, different answer.",
  },
  "lab/markov-blog": {
    aim: "It has read every post on this blog. Press Write and it makes up another one, a word at a time.",
    notes: [
      ["Memory", "how many words back it looks. Short is nonsense, long is nearly quoting."],
      ["Any word", "can be picked to see what else it might have said, and which post taught it that"],
    ],
    tip: "Two words of memory is the sweet spot.",
  },
  "lab/q-learning": {
    aim: "Press Run. The robot gets +1 at the flag, −1 in a pit, and loses a little for every step. Nobody tells it anything else.",
    notes: [
      ["ε at 0", "it never explores, and settles for the first thing that works"],
      ["ε at 1", "it never uses what it learned"],
    ],
    tip: "Watch the shading spread backwards from the flag. That's the whole trick.",
  },
};
