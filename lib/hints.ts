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
    aim: "Fill a row to clear it. Four at once is worth the most. 40 lines is a race against the clock.",
    keys: [["↑ or X", "turn right"], ["Z", "turn left"], ["Space", "drop all the way"], ["C or Shift", "hold a piece for later"], ["P", "pause"]],
    touch: "Drag to move, tap to turn, and swipe up to hold.",
    tip: "Keep one column at the edge empty and hold the long piece until you need it.",
  },
  "games/snake": {
    aim: "Eat the dots. Don't bite yourself, or a wall if the garden has any.",
    keys: [["Arrows or WASD", "steer"], ["P", "pause"], ["Enter", "start"]],
    touch: "Swipe to steer, or use the pad.",
    notes: [["A fig", "turns up now and then. It's worth more and it doesn't wait."]],
    tip: "Once you're long, sweep back and forth and keep a way out.",
  },
  "games/2048": {
    aim: "Slide the tiles. Two the same become one worth double. Make 2048.",
    keys: [["Arrows or WASD", "slide everything"], ["U", "take a move back"]],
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
    keys: [["Double-click", "sends a card to its best place"], ["Space", "draw or deal"], ["H", "a hint, and why"], ["U", "undo"]],
    notes: [
      ["Spider", "a finished King to Ace run of one suit clears itself. Fill every column before you deal more."],
      ["FreeCell", "the more empty cells and columns you have, the more cards you can move at once"],
    ],
    tip: "Turn over face-down cards before anything else.",
  },
  "games/sudoku": {
    aim: "Every row, column, and box holds 1 to 9 once each. Pick a square and then a digit, or a digit and then its squares.",
    keys: [["1 to 9", "write, or pencil it in with Shift"], ["N", "switch to the pencil"], ["H", "a hint, and why"], ["U", "undo"]],
    tip: "Look for the digit that's already placed most often. Its last few spots are the easy ones.",
  },
  "games/minesweeper": {
    aim: "Open every square that isn't a mine. A number says how many mines touch it.",
    keys: [["Right-click or F", "flag"], ["Arrows", "move around, then Enter opens"]],
    touch: "Tap to open. Press and hold to flag, or set taps to flag.",
    notes: [["Pick a number", "to open the rest around it, once you've flagged that many"], ["Never needs a guess", "means there's always a square you can be sure of"]],
    tip: "Two numbers side by side often settle a square that neither one can alone.",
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
      ["Steps", "how long it rolls. They come out of your budget."],
      ["Dotted line", "the first few steps of the shot you've set up"],
      ["Back four", "are four harder surfaces, on the menu above the map"],
    ],
    tip: "Drive with momentum, then putt with a small learning rate.",
  },
  "games/bayesian-detective": {
    aim: "Buy evidence, watch the odds move, and accuse someone before your budget runs out. Every new case is a different one.",
    notes: [["Guided", "says how much each test is likely to tell you before you pay for it"], ["Cold case", "keeps the odds sealed until your second test"]],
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
    touch: "Swipe to steer.",
    notes: [["A friend", "takes W, A, S, and D while you keep the arrows"]],
    tip: "It speeds up as the trails grow. Take the open space early.",
  },

  "lab/gradient-descent": {
    aim: "Click anywhere on the map to start rolling downhill from there. Three optimizers race, or you can watch one.",
    keys: [["Space", "run or pause"], ["S", "one step"], ["Arrows", "move the start, once you've clicked the map"]],
    notes: [["Color", "cream is low and rust is high. Where the lines bunch up, it's steep."]],
    tip: "Raise the learning rate a little at a time until it breaks.",
  },
  "lab/lr-schedules": {
    aim: "Four copies of the same run, and only the learning rate's schedule differs. Draw on the chart to enter one of your own.",
    keys: [["Space", "run or pause"], ["Arrows", "move a pencil, once you've clicked the chart. Enter puts it down and picks it up."]],
    tip: "One run is mostly luck. The ranking averages forty of them.",
  },
  "lab/k-means": {
    aim: "Step through and watch the points pick a side, then the centers move to the middle of whoever picked them.",
    keys: [["Space", "run or pause"], ["S", "one step"], ["Arrows", "pick a spot. Enter adds a point or picks one up, and Delete removes it."]],
    notes: [["Click", "adds a point. Drag one off the paper to take it away."], ["A center", "can be dragged too, to start it somewhere worse"]],
    tip: "Start it from a corner a few times. It will be sure of itself, and wrong.",
  },
  "lab/svm": {
    aim: "Drag the points and watch the street between them. When no straight line will do, bend the paper.",
    keys: [["Arrows", "pick a spot. Enter adds a point or picks one up, and Delete removes it."]],
    notes: [["Click", "adds a point. Drag one off the paper to take it away."], ["Ringed points", "are the only ones holding the street up"], ["From the side", "shows the bent paper, and the flat cut through it"]],
    tip: "Move a ringed point, then move any other one.",
  },
  "lab/regression": {
    aim: "Drag the points and watch the curve answer. One sheet guesses a number and the other a yes or no.",
    keys: [["Arrows", "pick a spot. Enter adds a point or picks one up, and Delete removes it."]],
    notes: [["Click", "adds a point. Drag one off the paper to take it away."], ["Hollow points", "are kept from the fit, to test it on"]],
    tip: "Give it more bend than it needs, and watch the hollow points instead of the filled ones.",
  },
  "lab/xor-net": {
    aim: "Press Run and watch the units pick something to look for. Nothing happens for a while, and then everything does.",
    keys: [["Space", "run or pause"], ["S", "one step"]],
    notes: [["Click a unit", "to see what it has learned to look for"], ["Yours", "starts with a blank sheet. Put the points where you like."]],
    tip: "Start it over a few times. Some starts solve it quickly and some never do.",
  },
  "lab/bayes": {
    aim: "Guess how worried a positive test should make you, then test ten thousand people and count.",
    tip: "Leave the test alone and change only how common the disease is. Same test, different answer.",
  },
  "lab/markov-blog": {
    aim: "It has read every post on this blog, and it makes up another one a word at a time.",
    keys: [["Arrows", "walk through the words, once you've clicked one"]],
    notes: [
      ["Click a word", "to see what else it might have said. Pick one of those and it goes on from there."],
      ["Memory", "how many words back it looks. Short is nonsense, long is nearly quoting."],
      ["Underlined", "came word for word from a post, in that post's color"],
    ],
    tip: "Two words of memory is the sweet spot.",
  },
  "lab/q-learning": {
    aim: "Press Run. The robot gets 1 at the flag, loses 1 in a pit, and loses a little for every step. Nobody tells it anything else.",
    keys: [["Space", "run or pause"], ["S", "one step"]],
    notes: [
      ["Wandering", "at 0 it never tries anything new, and at 100% it never uses what it knows"],
      ["The room", "is yours to rebuild. Pick a piece and paint, even while it runs."],
    ],
    tip: "Watch the shading spread backwards from the flag. That's the whole trick.",
  },
};
