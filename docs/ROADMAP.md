# Besley's Lab — roadmap

Ideas generated and triaged in planning sessions. **Everything under "Built"
is done and verified; everything below it was explicitly considered and not
started yet**, so nothing here needs re-deriving from scratch.

## Now — the Terminal redesign

The site keeps the Paper Lab look. The menu change, the Konami mode and the
answers to the design's open questions are below.

**Status:** the Terminal tab and List view are built (`app/terminal/`). The
header and footer point at it, and the item pages' back links (game, lab demo,
blog post, book, casino, prize counter) return to the matching Terminal folder.
The Konami games-only space is not started.

**Still linking to the old landing pages** (left alone so far, decide whether
they should point into the Terminal): the home page's section cards
(`HomeHero.tsx`) and its "all posts" link (`app/page.tsx`), prose links on
`/about`, `/projects` and `/profile`, the 404 page, the admin's "View the
public shelf", and the Grid HUD's program list (`GridHome.tsx`).

### Menu

- **Blog, Lab, Games and Library become one `Terminal` tab** in `SiteHeader`'s
  `NAV`. Projects, About, Contact and Resume stay as they are.
- **The Terminal is a paper-styled console**, not a dark one. It uses tokens
  only, so the `data-theme` variants and the Grid restyle work without extra
  rules. It has four folders: `blog/`, `lab/`, `games/`, `library/`. Each
  folder can be opened by clicking it or by typing `cd <folder>`, and `ls`
  lists what is inside.
- **Each old tab is its own folder; nothing is flattened into one list.**
  The tree:

  ```
  ~/
  ├── blog/          one entry per published post
  ├── lab/           one entry per demo (lab registry)
  ├── games/
  │   ├── arcade/        ┐
  │   ├── cards/         │ subfolders = GAME_CATEGORY_ORDER
  │   ├── logic/         │ in app/games/registry.ts
  │   ├── simulations/   ┘
  │   ├── casino         the slot machine (/games/casino)
  │   └── prizes         the prize counter (/games/prizes)
  └── library/
      ├── <bookcase>/    one subfolder per Bookcase row, in idx order
      └── …              each holds that case's published books
  ```

  `cd` moves between folders, `cd ..` goes back up, and `ls` lists the
  current folder. The prompt shows the current path, e.g. `~/games/cards $`.
  Only the leaves are links. Opening a folder never leaves the Terminal.
- **Library folder names** come from `Bookcase.name`, slugified (e.g.
  `Sci-Fi Shelf` → `sci-fi-shelf/`). A case with a blank name falls back to
  `case-<idx+1>/`, and two cases whose names slugify the same get a numeric
  suffix. Cases with no published books are hidden. A book links to
  `/library/<slug>?case=<idx>`, the same detail-page URL the bookshelf uses.
- **A List view** shows the same links as a plain list, grouped under the same
  folder headings. It is the accessible,
  no-typing route and the default on small screens.
- **Folder contents come from the existing sources.** `games/` reads
  `app/games/registry.ts` and `lab/` reads `app/lab/registry.ts`. `blog/` and
  `library/` read the same data as their index pages. A new game or demo then
  shows up in the Terminal without extra edits.

### Decisions

- **The old landing pages stay live but unlinked.** These are the game room at
  `/games`, the bookshelf at `/library`, the demo grid at `/lab` and the post
  list at `/blog`. Nothing is deleted and the URLs keep working. The Terminal
  links straight to items (`/blog/<slug>`, `/lab/<slug>`, `/games/<slug>`,
  `/library/<slug>`). The landing pages become hidden extras.
- **Games are reachable two ways.** The paper Terminal keeps a `games/` folder,
  and the Konami code is a second, themed way in.

### Konami mode → games-only space

↑↑↓↓←→←→BA swaps the whole site for a games-only space with its own separate
hidden blog. This grows out of the current Grid mode (`lib/grid.ts`,
`HyperspaceJump`, `GridHome`). The Grid rules in CLAUDE.md still apply:
everything is scoped to `:root[data-egg='tron']`, `setGrid()` stays the only
toggle, and the paper site stays pixel-identical.

### To resolve during the build

- **The game room is no longer linked, but it is where the arcade lives.** The
  room holds the zinc wallet bar, the doors to the casino and prize counter,
  prize decor, the Junimo and sheep, the Game of Life glider, and the `besley`
  secret terminal. The Terminal's `games/` folder therefore needs entries for
  the wallet, the casino and the prize counter. Prize decor and the room's
  residents are then only seen by visitors who find `/games` directly or come
  in through Konami mode. Possible fix: a `room` entry in `games/`, or the
  Konami space links to it.
- **The `besley` secret terminal versus the new Terminal.** Either the new
  console takes over the hidden commands (`theme blueprint`, `synthesize`,
  `train`, `lake`, `jeb_`), or both coexist. The achievement keys must not
  change either way.
- **The hidden blog's storage.** Decide whether it uses a flag on the existing
  `Post` model or a separate source. If it needs a schema change, keep it
  SQLite-compatible (see the Vercel gotcha in CLAUDE.md).
- **Update CLAUDE.md** (architecture tree, Easter-egg table, Grid section) once
  the build lands.

## Built

**Games** (`app/games/`): Hunger Games simulator, Tetris, Snake, 2048, Game of
Life, Solitaire (Klondike draw-1/draw-3, Spider 1/2/4-suit, FreeCell), Sudoku
(4 difficulties + shared daily puzzle + streaks), Minesweeper (3 sizes,
chording, first-click-safe), Evolution sandbox, Scoundrel (3 difficulty modes),
Loss-Surface Golf (5 constrained holes), Bayesian Detective (4 cases, 3
investigation modes), and Genetic Garden (hidden genotypes, assays, mutation,
6 commissions). The Grid also contains a hidden first-to-three Light-Cycle
duel that is absent from the paper arcade.

**Lab** (`app/lab/`): gradient descent on a loss surface, learning-rate
schedules, k-means, SVM + kernel trick, linear vs. logistic regression, a 2-2-1
net learning XOR, Bayes' theorem, Markov chain trained on the blog, Q-learning
gridworld.

**Systems**: achievements + trophy case, per-account high scores/stats, the
easter eggs and cameos listed in CLAUDE.md. The `/games` hub is a drawn game
room; **zinc** currency (passive income, daily bonus, win/achievement
rewards) spent at a slot machine and a prize counter (decor that appears in
the room, income upgrades, fortune cookies, capsule toys).

## Next up — highest value per effort

The data model already supports these; they're mostly UI:

1. **Global leaderboards.** `GameResult` already stores every win with
   time/moves/score per user. "Fastest Klondike this week" is one query and one
   page. Highest value-per-effort item on this list.
2. **Daily challenge for every game.** Sudoku already has a date-seeded daily
   puzzle; extend the same trick to Solitaire (same deal for everyone), 2048,
   Snake. Pairs with leaderboards.
3. **Achievement rarity** — "4% of players have this" under each trophy. One
   `groupBy` over the Achievement table.
4. **Public profile pages** at `/u/<username>` — someone's trophy case and
   personal bests, linkable.
5. **Replays.** The Hunger Games sim is already deterministic from
   (seed, roster); record input sequences for Snake/Tetris to get shareable
   "watch this run" links.
6. **Game-of-the-week spotlight** on the hub, rotating by ISO week number.

## More games (considered, not built)

Chess vs. a minimax engine (+ mate-in-2 puzzles reusing the daily machinery),
Wordle (streak system already exists), Blackjack or Poker squares (the
solitaire card engine is reusable), typing test with a WPM history chart,
nonograms, dots and boxes, Breakout, Asteroids, falling-sand, boids, Hexcells.

## More lab demos (considered, not built)

Bias–variance tradeoff slider, decision tree / random forest boundary explorer,
k-NN boundary, backprop step-by-step, activation function playground,
convolution kernel explorer (using a farm photo), central limit theorem
sampler, p-hacking simulator, MCMC sampler, tokenizer visualizer, word
embeddings in 2D, attention heatmap, multi-armed bandit vs. the player.

## Beyond the arcade

Interactive ML demos are the strongest career signal on the site — keep
investing there. Also considered: a "now" page, reading stats for the library
(books/year, rating distribution), an RSS feed for the blog, site-wide search.

## Known loose ends

- **Sprites are placeholders.** Junimo, sheep, bladderfish, grub, and Zote are
  hand-rolled inline SVG. Sam plans to replace them with real pixel art.
- **Markov demo runs on its fallback corpus** until more blog posts are
  published; it retrains on real posts automatically once there are enough.
- **Signed-in persistence is untested end-to-end.** The achievement/score
  routes follow the same pattern as the existing save routes and the migration
  is applied, but no session has actually exercised them in a browser.
- **`/api/results` recent rows cap at 60** — used only for client-side daily
  streak math. Aggregates are unbounded (SQL `groupBy`), so this is fine.
