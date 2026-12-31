# Besley's Lab

The guide to this site: what it is, how it's built, and where it's going. If the
code and this file disagree, the code is right; fix this file in the same change.

Sam Besley's personal site. A résumé on the surface, and under it a workshop:
a blog, nine machine-learning demos you can put your hands on, a bookshelf, and
an arcade that remembers you. Next.js App Router, Prisma, NextAuth, hand-written
CSS Modules. No UI kit, chart library, or game engine. The one animation
dependency is `motion`, for the home hero only (`app/_components/home/HomeHero.tsx`).

## What it's for

Three kinds of people come here, and every change should help at least one
without getting in the way of the others.

1. **Someone deciding whether to hire or work with Sam.** They have ninety
   seconds. Home, projects, and résumé answer them without a click wasted.
2. **Someone who followed a link** to a post, a demo, or a game. That page has to
   stand on its own: one idea, clear in the first screen, working on a phone.
3. **Someone who stays.** For them the place gets deeper the longer they look:
   things unlock, the room fills up, a second site turns up under the first.

## What it should feel like

**A paper notebook kept by someone who builds things.** Cream stock, black ink,
graph paper, a margin note in pencil. Four rules follow from that:

- **Real over generated.** Pictures are antiques with a named maker and an open
  license, photographs Sam took, or drawings made in code. Never AI-generated
  images. Add every borrowed picture to `lib/artCredits.ts`, which the
  Collection page prints. Say who made it, when, and where it's from.
- **Motion answers something.** A card moves because you moved it; a curve moves
  because the algorithm did. Nothing drifts, wobbles, or bobs to look alive.
- **Everything does something.** A prize that only sits there, a hint that
  repeats the button beside it, a stat nobody acts on: cut it or make it work.
- **Tucked away, never locked away.** Secrets are extra. Nobody has to win to
  play, sign in to try, or guess to find the blog.

**Voice:** plain, short, a little dry. Say what a thing does. American spelling.
No emoji and no exclamation marks in the interface; `test:emoji` enforces the
first. Icons come from `app/_components/Icon.tsx`.

## Commands

```bash
npm run dev              # dev server
npm test                 # every engine suite: plain Node, no browser
npm run typecheck
npm run lint
npm run prisma:migrate   # after editing prisma/schema.prisma
```

**Work is done when all three checks pass and you have driven the change in a
browser**: a phone width, a dark theme (`data-theme="noir"`), and the Grid if it
shows up there. Tests prove the rules; only looking proves the page. To check a
game, win it, don't just load it.

## Map

```
app/
  page.tsx         home: hero, selected work, writing, the machine's line, pictures
  terminal/        the one nav tab for blog, lab, games, and library
  lab/             ML demos, one folder each, listed in registry.ts
    _components/   Plot, PointPlot, Field, Terrain, Transport, Exercises
  games/           the arcade, one folder per game, listed in registry.ts
    _room/         the game room at /games
    _components/   Play (the table every game and demo sits on), GameFrame,
                   PlayingCard, SaveSlot, GearPicker, CopyLine, WalletBar
    casino/ prizes/ collection/   slot machine, prize counter, everything unlocked
  blog/ backroom/  the two blogs (the second is drawn only on the Grid)
  library/         the bookshelf
  card/            draws the picture a shared link shows, one per page
  api/             route handlers; every query is scoped to the session user
  _components/     site-wide pieces; eggs/ holds the Grid and the cameos
lib/
  unlocks.ts       what winning opens          wallet.ts    zinc and win counts
  prizes.ts        what zinc buys              hints.ts     how to play, everywhere
  decks.ts boards.ts themes.ts                 artCredits.ts where the art is from
  corpus.ts        what the blog machine reads  posts.ts    the two blogs' filters
  arcade.ts        unlock(), recordWin(), postResult()
  share.ts         what a link looks like when pasted     dates.ts   dates, in Eastern
  featuredProjects.ts                          the work on home and /projects
assets/fonts/      the two faces share cards are drawn in
public/
  decks/ boards/ papers/ engravings/ plants/   the antique art, all WebP
```

## How things are built

**Rules in one file, screen in another.** Every game and demo has an `engine.ts`
(no React, no DOM, deterministic, `rng` and `now` passed in) and a component that
owns the loop, input, and drawing. `engine.test.ts` is a plain script with an
`ok(cond, name)` helper and a fail count; add it to `package.json` and to the
`test` chain. This is why the math can be trusted: gradients are checked against
finite differences, the slot machine's return is enumerated exactly, Minesweeper's
first click is swept over many seeds. Files that tests import use relative
imports with the `.ts` extension, not `@/`.

**Registries, not wiring.** Pages, menus, the terminal, the room, and save slots
read from registries. If adding something means editing five files that only list
things, build the registry instead.

**Tokens, not colors.** Every color, font, and shadow is a CSS variable from
`app/globals.css`; that's what lets nine themes and the Grid work without touching
components. Data has six of its own, `--data-blue` through `--data-teal`, which
are lighter on dark paper. Artwork is the only exception.

**One table.** Every game and demo is laid out with the pieces in
`app/games/_components/Play.tsx`, so somebody who knows one knows where things are
in the next: a bar of options across the top, the board on a mat, and a column of
numbers beside it. Look there before writing CSS.

| Piece | For |
|---|---|
| `Bar`, `Choice`, `Button`, `Slider` | options and controls |
| `Mat`, `Plate`, `Veil` | the board, its frame, and what covers it between games |
| `Side`, `Panel`, `Ledger`, `Meter` | the column beside it |
| `Dock` | on a phone the column is below the board, so what you need while looking at the board rides along the bottom. Its first child is a line of text |
| `Pad`, `TouchKeys` | thumbs. `useSwipe` reads swipes on the board |

**Every public page has a share card.** `gamePage()`, `demoPage()`, posts, and books
pass `shareCard(section, slug, title)` as their `openGraph`. The picture's words come
from the registry or the database, never from the address.

**Shared hooks**, all in `lib/`: `useSheet` draws on a canvas in the theme's inks
and redraws when the theme changes; `useRecord` keeps a personal best; `useResults`
reads past games; `useKept` picks up an unfinished game; `useHeldKeys` repeats a
held key, and `forThePage()` beside it tells a key meant for a slider or a text box from one
meant for the game; `useStopwatch` is the clock, and stops while the tab is hidden.

### Adding a game

1. Add it to `app/games/registry.ts` and make `app/games/<slug>/` with
   `engine.ts`, `engine.test.ts`, `<Name>.tsx`, `<name>.module.css`, and `page.tsx`
   wrapped in `GameFrame`, with `gamePage(slug)` for its metadata. Its drawer in the
   room and its terminal entry appear by themselves.
2. Call `recordPlayed(slug)` on mount, `recordWin(slug, mode)` on a win, and
   `postResult(...)` when it ends. Use `<SaveSlot>` if there's a state worth keeping.
3. Say what a win pays in `WIN_PAY` (`lib/wallet.ts`) and which group it counts
   toward in `lib/unlocks.ts`. Tests fail if the groups and the registry disagree.
4. Write its hint in `lib/hints.ts`. Tests fail without one.
5. Add achievements to `lib/achievements.ts` and the slug to `LAB_RAT_SLUGS`.

**A puzzle of the day** is the same for everyone: seed the engine with
`seededRng(dailySeed(...))` from `app/games/sudoku/engine.ts`, and offer the result
with `<CopyLine>`, which prints exactly what it copies. It counts as a win once, through
`firstTime()`: after that you know the answer. Sudoku, Minesweeper,
Scoundrel, Detective, and Hunger Games have one.

### Adding a lab demo

The same shape as a game, with `LabFrame`, `demoPage(slug)` for its metadata,
`useDemoVisit(slug)`, `LAB_DEMO_SLUGS`, and tests in `app/lab/_engines.test.ts`. Then:

- Draw with `Plot` (axes that fit the space), `PointPlot` (points you can add, drag,
  and throw away, by mouse, thumb, or keyboard), and `Field` (color behind them).
  `Transport` is run, step, and reset, with Space and S.
- Give it three `<Exercises>`. Each is something to do, ticks itself off when it's
  true, and only then says what you just saw. They're the lesson, so there's no
  other explaining on the page.
- **Measure before you claim.** Everything an exercise or a caption says has to be
  something the engine really does, over many seeds, with a test that says so. The
  old schedules demo said a constant rate orbits forever. Without noise it doesn't.

### Adding a deck, board, or prize

- **Deck:** one sheet at `public/decks/<id>.webp`, 13 columns (A to K) by 4 rows
  (spades, hearts, diamonds, clubs), plus `<id>-back.webp`. Every deck prints the
  same corner index, so any of them can be read fanned out. Run
  `node scripts/deck-previews.mjs`, add it to `lib/decks.ts`, then its rule to `lib/unlocks.ts`, then its source to
  `lib/artCredits.ts`.
- **Board or theme:** `lib/boards.ts` or `lib/themes.ts`, then the same two.
- **Prize:** `lib/prizes.ts`. `does` has to be a true sentence about something that
  changes. Decor also needs drawing in `_room/`.

## Progress

Playing opens things. Winning is the only way to get a deck, board, or theme;
zinc can't buy them, and nothing earned is ever taken back.

- **`lib/unlocks.ts`** holds the rules, `lib/wallet.ts` counts the wins.
  Both run on the server for people who are signed in and in the browser for
  guests, through the single `applyAction()`. Put no wallet logic anywhere else.
- **Zinc (Zn)** comes from playing. The first win in a game each day pays 20 to 80
  by difficulty, and repeats pay a quarter. Also 40 a day for showing up, 25 per
  achievement, and 4 an hour while away, for up to 12 hours. Playing once should
  always beat waiting overnight; keep it that way when tuning.
- **Never rename** an achievement key, prize id, deck id, or flag, and never raise
  a threshold. People already have these. A stored wallet from any older version
  has to load whole: `normalizeWallet()` and `mergeWins()` do that, with tests.
- An id someone hasn't earned, or that no longer exists, falls back to the plain
  one. Read it through `equippedIn()`, or `useDeck()` and `useBoard()` in a game.
- Progress lives in the `Wallet.data` JSON column. New progress needs no migration.
- Achievement zinc for signed-in people is credited by `/api/achievements` from
  rows it really inserted. `parseClientAction` drops any request to claim it.
- Open the wallet before adding an `Achievement` row (`withWallet(id, null)`). A new
  wallet pays for every row it finds, so the other order can pay twice.
- What a guest unlocks goes to whoever signs in next. What an account unlocks is
  kept under its own key and cleared at sign-out, so it can't.
- Wallet writes check a version and retry, so parallel spins conserve zinc.
- The slot machine's return is pinned between 90% and 98%, and printed on the
  machine. It announces a win after the reels stop, not before.
- `GameResult` keeps one row per finished game; `/api/results` aggregates in SQL.

## The room

`/games` is drawn in one-point perspective from Sam's sketch. The vanishing point
is (800, 400) in a 1600 by 1000 view. Place things with the helpers in
`_room/perspective.ts` instead of by eye. Furniture is grouped into `STATIONS`
(`GameRoom.tsx`); each opens a drawer of games or goes to a page. Hit areas are
HTML buttons laid over the drawing, so they work with a keyboard.

The room reflects the player: best scores on the cabinets, the deck in use on the
table, a fish for every different game won. New furniture should do the same.

## Hints

`lib/hints.ts` has one entry per game and demo: the aim, only the controls the
screen doesn't show, and the thing you'd tell a friend after watching them lose.
`<Hint>` opens it on the first visit and keeps it behind a `?` afterward. Don't
print instructions anywhere else on the page.

Secrets get a riddle that can be solved, never `???`. Each hidden achievement also
has a fortune cookie that gives it away, and a test checks that.

## The blog machine

`/lab/markov-blog` is a language model small enough to watch think, and it's a
featured project. It trains in the browser on every published main-blog post.

- `getCorpus()` in `lib/corpus.ts` is the only way it gets text. It's cached, and
  **every route that changes a post must call `forgetCorpus()`** so the next visit
  has read it. It must never see drafts or the back room.
- `lib/prose.ts` strips code, tables, links, and headings first, so it learns
  sentences and not markup.
- It drops reference lists and citations as well.
- It never quotes more than eight words in a row from one post, unless the reader
  swaps in the ninth.
- Changing a word keeps everything before it and writes the rest again, through
  `writePost({ opening })`.
- With too few posts it also reads a page of practice notes, and says so.

## The terminal and the two blogs

`/terminal` is the only way in from the nav to the blog, lab, games, and library.

- The folder and view live in the URL (`?dir=lab`, `?view=list`). `/blog` and `/lab`
  redirect there; `/games` and `/library` are still pages.
- What a command means lives in `terminal/engine.ts`. Listings are real links and
  the first one is rendered on the server, so it works without typing.
- `sudo` anywhere, or `besley` on `/games`, opens a different, hidden terminal
  (`eggs/SecretTerminal.tsx`).

`Post.channel` is `"main"` or `"backroom"`. **Every public query filters with
`PUBLIC_POSTS` or `BACKROOM_POSTS` from `lib/posts.ts`.** A bare
`{ published: true }` leaks back-room posts. The back room is unlisted and not
indexed, but it isn't private.

## The Grid

The Konami code, typed anywhere or played on a cabinet's joystick in the room,
turns the site into a place that is only games, with its own hidden blog. It lasts
for the session. The code again or an exit button sweeps you back; Esc drops you
out at once.

- **`eggs/inkSweep.ts` owns the way in and out.** The page's ink lights up from
  where you last touched it, then the Grid sweeps out from the same spot. It's one
  picture throughout: no black frame, no white one. Cleanup happens only in its
  `finally`, and nothing it adds may take pointer events, so a failure can't leave
  the page unclickable.
- `setGrid()` in `lib/grid.ts` is the only switch. To leave from a button, fire
  `LEAVE_GRID_EVENT`. Phones have no Esc, so the way out is in their menu too.
- `GridBorder.tsx` keeps you inside the paths in `lib/gameSpace.ts` and puts you
  back where you were when you leave.
- **Scope every style to `:root[data-egg='tron']`.** Never edit a base rule for
  the Grid's sake: the paper site and its nine themes must not change. Order is
  `globals.css`, then `_styles/grid-motion.css`, then `_styles/grid-hud.css`.
- Swap words with `<GridText>` and whole sections with `<GridSwitch>`.
- Michroma has only a 400 weight. Don't glow body text.

## Things hidden here

Don't remove these by accident.

| Where | What |
|---|---|
| Anywhere | The Konami code opens the Grid |
| The Grid's home | Light-Cycle, which exists nowhere else, and the back room |
| The Grid, any card game | Its own deck. Win with it and you keep it |
| `/games` | Type `besley`. The terminal there knows `synthesize`, `train`, `lake`, `jeb_`, and `theme <name>` |
| `/games` | A Junimo asleep on the furniture; a sheep that can be sheared in five clicks |
| Solitaire | One Klondike deal in a hundred holds a Joker: wild, and can't go to a foundation |
| Game of Life | Draw a glider and one follows you to the arcade |
| Snake | One pellet in fifty is a bladderfish, worth five |
| Terminal, `blog/` | A grub in a jar |
| A bad loss | Sometimes a beetle arrives to comment |

## Learned the hard way

- **Random content needs a fixed seed on the server** and a real one after mount,
  or hydration breaks. So does a long decimal in an inline style: round it.
- **Never set state inside a state updater.** Strict mode runs updaters twice, and
  it once double-counted epochs. Keep values that move together in one object.
- **Freeze the clock when a game ends,** or the win banner reads 0:00.
- **More than about 1,000 marks go on a canvas**, through `useSheet`. One demo
  shipped 1 MB of `<rect>`s.
- **A page's `openGraph` replaces the layout's whole block,** picture included. Build
  it with `shareCard()`.
- **The server's clock is UTC.** Print dates with `lib/dates.ts`, or an evening post is
  dated tomorrow.
- **A link inside a sentence is underlined,** by `p > a:not([class])`. A flex button
  swallows the space before its arrow, so those have a `gap`.
- **`/resume` prints.** Anything new that sits around the page needs `no-print`.
- **Uploads only work in development.** Production serves the files it was built with,
  so the forms ask for a path there (`CAN_UPLOAD` in `lib/images.ts`).
- **Sessions carry a stamp of the password.** Changing one signs out the rest, so sign
  back in after changing it. Return `{}` from the session callback to mean signed out;
  a session without a user still counts as signed in in the browser.
- **Never call a parent's `setState` while a child renders.** Work the value out
  where it's needed, or do it in an effect.
- **Overriding a positioned layer?** Check which `inset` the base rule set. An
  over-constrained box silently ignores `bottom`.
- **Ambient motion** is transform and opacity only, pauses under `html.bl-idle`,
  and stops for `prefers-reduced-motion`.
- **`distDir` is `.next.nosync` locally,** because iCloud corrupts `.next`.
- **`scripts/prepare-vercel.mjs` rewrites the database provider** from SQLite to
  Postgres in the build container. Keep the schema SQLite-compatible (no enums or
  scalar lists; JSON goes in `String`).
- **Only production builds touch the database.** Previews share it. Production
  runs `db push --accept-data-loss`, so only ever add columns.
- **Background tabs throttle timers.** Bring the tab forward before timing
  anything.

## Where it's going

The direction, so that small decisions add up. These are proposals until Sam picks
them up; the working list is in `docs/ROADMAP.md`.

**One place, not five sections.** The best things here happen where parts touch:
the machine reads the blog, a win changes the room, a book could explain a demo.
Prefer a link between two things that exist over a sixth thing.

1. **Let the writing and the demos point at each other.** Each demo gets a short
   post on what it taught Sam, and each post that mentions an idea links to where
   you can touch it. Ninety seconds in a demo should end somewhere worth reading.
2. **Give the machine a sibling.** A tiny attention model, trained in the browser on
   the same posts, writing beside the Markov chain. Same corpus, same page layout,
   and the difference between them is the lesson.
3. **A reason to come back tomorrow.** Five games have a puzzle of the day now. Put
   today's in one place, on the room's table, so there's somewhere to look first. No
   streak guilt and no notifications.
4. **Let the room keep going.** Seasons outside the window, new decks as good sources
   turn up, a shelf for things found on the Grid. Each has to come from something
   the player did.
5. **Make the Grid worth staying on.** Games that only make sense there, and writing
   in the back room that isn't anywhere else.

**What would make it worse:** a feed, a popup, a chatbot, a login wall, a
leaderboard that ranks strangers, a currency you can buy, a dashboard for its own
sake, a page that exists because sites have one.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
