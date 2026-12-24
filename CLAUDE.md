# Besley's Lab — working notes

Personal site of Samuel Besley: blog, projects, digital library, an arcade of
browser games, and `/lab/*` — interactive machine-learning demos. The blog,
lab, games, and library are all reached through one nav tab, `/terminal`; the
Konami code turns the site into a game-only space with its own hidden blog. Next.js App
Router + Prisma + NextAuth. Built by hand; no UI framework, no chart library,
no game engine. The one animation dependency is `motion` (`motion/react`), used
only by the home hero's scroll effects (`app/_components/home/HomeHero.tsx`).

## Commands

```bash
npm run dev          # dev server
npm test             # all engine test suites (pure logic, no browser)
npm run typecheck    # tsc --noEmit
npm run lint         # next lint
npm run prisma:migrate   # after editing prisma/schema.prisma
```

Always run `npm test && npm run typecheck && npm run lint` before calling work
done.

## Aesthetic: "Paper Lab"

Cream parchment, ink-black type, rust/aged-green accents, graph paper, photos
taped in like prints, handwriting (Caveat) for margin notes. **Every color,
font, and shadow comes from a CSS variable in `app/globals.css`** — never
hardcode a hex in a component unless it's data-viz series color (those live in
`app/lab/_components/plot.ts`). Token-driven styling is what lets the two
secret themes work for free (see Easter eggs).

## Architecture

```
app/
  games/          arcade — registry.ts drives the hub; one folder per game
    _components/  GameFrame (page chrome), SaveSlot (save/load to account)
    registry.ts   ← add a game here + a folder; hub needs no edits
    ArcadeHub.tsx client hub: wallet bar + the game room + list + terminal + glider
    _room/        the game room: RoomScene (the SVG drawing), GameRoom (hit
                  areas, furniture "stations" → drawers of games), Residents
    casino/       slot machine — slots.ts is the pure engine (exact RTP test)
    prizes/       prize counter — spends zinc on lib/prizes.ts
  terminal/       the Terminal tab: engine.ts (commands, paths, completion),
                  tree.ts (folders from the registries + DB), Terminal.tsx
  backroom/       the hidden blog, drawn only on the Grid
  lab/            ML demos — same pattern, own registry (no index page)
    _components/  LabFrame, PointCanvas, Axes, Controls, plot.ts (scales/palette)
    registry.ts   ← add a demo here + a folder
  api/            route handlers; every query scoped to the session user
lib/
  posts.ts        the two blogs: PUBLIC_POSTS / BACKROOM_POSTS query filters
  gameSpace.ts    which paths exist on the Grid
  achievements.ts achievement definitions (single source of truth)
  arcade.ts       client-side progression: unlock(), recordPlayed(), postResult()
  saves.ts        save-payload rules; GAME_SLUGS derives from the registry
  sound.ts        tiny WebAudio effects (no audio assets)
  wallet.ts       zinc economy engine (pure): accrual, daily, spins, purchases
  walletServer.ts signed-in wallets: DB row, crypto rng, version-checked writes
  walletClient.ts useWallet() / walletAct(): server when signed in, localStorage for guests
  prizes.ts       prize-counter catalogue (decor, upgrades, consumables)
prisma/schema.prisma
```

### The engine/component split (important)

Every game and demo separates **pure logic** from **React**:

- `engine.ts` — no React, no DOM, deterministic, `rng` injectable as a
  parameter so tests can seed it. All rules live here.
- `Component.tsx` — owns the loop, input, and painting. A dumb router.
- `engine.test.ts` — plain `node --experimental-strip-types`, no test
  framework. Style: `const ok = (cond, name) => ...` then a `fail` counter and
  `process.exit(fail ? 1 : 0)`. Register the script in package.json and append
  it to the `test` chain.

This is why the engines are trustworthy: gradient math is checked against
finite differences, k-means inertia is asserted non-increasing, Minesweeper's
first-click safety is swept over 25 seeds, etc.

## Adding a game

1. Append to `app/games/registry.ts` (slug, title, blurb, renderer).
2. Create `app/games/<slug>/` with `engine.ts`, `engine.test.ts`,
   `<Name>.tsx`, `page.tsx` (wrap in `GameFrame`), `<name>.module.css`.
3. Add the test script to package.json and the `test` chain.
4. In the component: `recordPlayed("<slug>")` on mount, `postResult(...)` on
   finish, `unlock(...)` for achievements, `<SaveSlot>` if it has state worth
   keeping.
5. Add achievements to `lib/achievements.ts` and the slug to `LAB_RAT_SLUGS`
   in `lib/arcade.ts`.

Adding a `/lab` demo is the same shape with `LabFrame`, `useDemoVisit(slug)`,
and `LAB_DEMO_SLUGS`.

## The terminal

`/terminal` is the only way in from the nav to the blog, lab, games, and library.
Sam wants those **tucked away, not secret**: direct links work, and the folders
are clickable.

- `/blog` and `/lab` have no index page; `next.config.js` redirects them (307)
  to `/terminal?dir=…`. `/games` (the room) and `/library` (the shelf) are still
  pages, listed as `game-room` and `bookshelf` in their folders.
- **The folder and view live in the URL** (`?dir=lab`, `?view=list`), so back,
  forward, and links into a folder all work. Link to a folder with
  `/terminal?dir=<folder>`, never to `/blog` or `/lab`.
- What a command means lives in `engine.ts` and is tested in
  `engine.test.ts`. A new game or demo shows up from its registry by itself.
- Links that print in the terminal must stay real `<a>`s: the first listing is
  server-rendered, so the page works without typing (or JavaScript).
- The prompt carries `data-konami="listen"` so the Konami code works while it has
  focus; `EggEffects` ignores every other text field.
- This is not the hidden arcade terminal (`SecretTerminal.tsx`), which `sudo` or
  `besley` still opens.

## Two blogs

`Post.channel` is `"main"` or `"backroom"`, picked in the post form. **Every
public query must filter with `PUBLIC_POSTS` or `BACKROOM_POSTS` from
`lib/posts.ts`** — a bare `{ published: true }` leaks back-room posts onto the
paper site. The back room is unlisted and noindexed, not private: its posts are
in the page payload.

## Progression system

- **`Achievement`** (Prisma) — one row per user per key. Keys come from
  `lib/achievements.ts`; the API rejects unknown ones. Never rename a key.
- **`GameResult`** — one row per finished game: `event` is `"deal"` (started)
  or `"win"`, plus `mode` (variant/difficulty), `timeMs`, `moves`, `score`,
  and a small JSON `meta`. `/api/results` aggregates **in SQL** (`groupBy`) so
  a personal best survives any number of later games.
- **`lib/arcade.ts`** — `unlock()` writes to localStorage first (guests earn
  achievements too), fires the toast event, then POSTs. `syncLocalToServer()`
  flushes guest unlocks to the account once per browser session.
- Trophy case renders on `/profile`; hidden achievements show as `???`.

## The game room and zinc

`/games` is a room drawn in one-point perspective from Sam's sketch (VP at
800,400 in a 1600×1000 viewBox — keep new furniture aimed at it). Furniture is
grouped into **stations** (`STATIONS` in `_room/GameRoom.tsx`): each maps to
registry categories (opens a drawer of those games) or to a page (`href`). A
new game appears in its category's drawer automatically. Hit areas are HTML
buttons laid over the SVG in viewBox units, not SVG click handlers.

**Zinc (Zn)** is the arcade currency. Earned: 20/hr passively (12h cap), 50
daily, 15 for the first win per game per day (via `recordWin`), 25 per
achievement. Spent: the slot machine (`/games/casino`) and the prize counter
(`/games/prizes`).

- One engine, two homes: `applyAction()` in `lib/wallet.ts` runs on the
  server for signed-in users (`/api/wallet`, `Wallet` model) and in the
  browser for guests. Never add wallet logic outside the engine.
- Achievement zinc for signed-in users is credited by `/api/achievements` off
  rows actually inserted; clients can't request it (`parseClientAction`).
- Writes are optimistic-concurrency (`version`) with jittered retries — 20
  parallel spins conserve zinc exactly.
- The slot machine's return-to-player is computed exactly by enumeration
  and pinned to 90–98% in `lib/wallet.test.ts`. Retune strips/paytable and
  the test tells you if the house still has its edge. It's disclosed on the page.
- The slot machine calls `walletAct(..., { quiet: true })` and announces the
  balance after the reels land, so the win isn't spoiled early.
- **Adding a prize:** append to `lib/prizes.ts`. Decor also needs a drawing in
  `RoomScene.tsx` gated on `owned.has(id)`.

## Easter eggs and cameos (don't delete by accident)

| Where | What |
|---|---|
| Anywhere | Konami code → hyperspace jump into **the Grid** — see the section below |
| The Grid home | Hidden **Light-Cycle** program; unavailable outside Grid mode |
| `/games` | Type `besley` → secret terminal. `theme blueprint` unlocks the dark theme; `synthesize`, `train`, `lake`, `jeb_` are unlisted and grant hidden achievements |
| Solitaire | ~1/100 Klondike deals contain a Joker (rank 0, wild, can't reach a foundation); playing it stamps the win "assisted" |
| Game of Life | Draw a real glider → permanent drifting glider on the arcade hub |
| `/games` room | Junimo napping on a random piece of furniture; sheep on the floor shears after 5 clicks (the golden-fleece prize regilds it) |
| Snake | 1/50 food pellets is a bladderfish (worth 5, plays a bloop) |
| Terminal, `blog/` folder | Grub in a jar below the console — click to free it |
| Any bad loss | Zote the Mighty recites a Precept (~30% chance) |

Sprites are hand-rolled inline SVG placeholders — Sam intends to replace them.

## "The Grid" — the Konami mode

↑↑↓↓←→←→BA anywhere fires a hyperspace jump into a Tron skin. Session-only.
Konami again reverses it, Esc bails instantly, `prefers-reduced-motion` snaps
without the cinematic. First entry grants the hidden `egg-grid` achievement.

**The Grid is only games.** `GridBorder.tsx` sends any page outside
`lib/gameSpace.ts` to the Grid's home, and puts you back where you jumped from
when you leave. The header, footer, and sector strip swap to arcade links there;
the strip's `back_room` is the only link to the hidden blog. Touch visitors have
no Esc key, so keep an exit button on screen.

```
lib/grid.ts          setGrid() is the ONLY way to toggle. Fires `bl:egg-change`
                     and grants the achievement. useOnGrid() subscribes.
<GridText paper grid>   swaps a string per mode   (app/_components/eggs/)
<GridSwitch paper grid> swaps a whole subtree     — app/page.tsx uses it to
                        replace the paper home with GridHome
GridHome.tsx         the Iron Man/JARVIS HUD landing: reticle, live telemetry,
                     arcade programs as lock-on targets. Arcade-first by design.
HyperspaceJump.tsx   the cinematic. Fixed-step sim decoupled from rAF.
lib/sound.ts         warp* — layered sub/engine/noise/plate through one
                     compressed bus.
```

**Styling lives in three global files, in cascade order:** `globals.css`
(tokens + jump + component restyles) → `_styles/grid-motion.css` (ambient
background layers) → `_styles/grid-hud.css` (the HUD landing). Later files
override earlier ones at equal specificity — that's deliberate, so the
background layers are tuned from grid-motion rather than by editing globals.
Per-game re-skins live in each game's own `*.module.css`.

**Rules for touching any of this:**

- **Everything must be scoped `:root[data-egg='tron']`** (or
  `:global(:root[data-egg='tron'])` in a module). Never change a base rule to
  get a Grid effect — the cream site and its nine `data-theme` variants must
  stay pixel-identical.
- **Overriding a positioned pseudo-element?** Check what `inset` the base rule
  set. The grid floor silently never rendered for weeks because the Grid rule
  overrode `bottom` while `top: 0` from the base `inset: 0` kept winning, and
  over-constrained boxes drop `bottom`.
- **The jump's timeline is owned by `HyperspaceJump.tsx`** and passed into
  `warpCharge(rise)` / `warpDown(fall)`. Don't re-declare beat times in
  sound.ts; two hardcoded copies drifted 260ms apart once already.
- **`cleanup()` is the single teardown path** and the end check sits in a
  `finally`. The overlay is `z-index: 9000` with `pointer-events: auto`, so
  anything that skips teardown makes the whole site unclickable. A wall-clock
  watchdog also *completes* the jump if rAF never fires (hidden tab).
- **Ambient animation:** transform/opacity only, must pause under
  `html.bl-idle` (set by EggEffects on `visibilitychange`) and stop entirely
  under `prefers-reduced-motion`.
- **Michroma has only a 400 weight** — asking for 600 gives you smeared
  faux-bold. And keep the heading bloom off small text; body copy gets
  `text-shadow: none`.

## Gotchas learned the hard way

- **SSR/hydration:** anything random (card deals, puzzle generation, creature
  spawns) must render a *fixed-seed* placeholder on the server and swap to a
  real random one in a mount effect. Otherwise hydration mismatches.
- **`reactStrictMode: true`** — state updater functions are invoked twice in
  dev. Never call `setState` inside another `setState` updater; updaters must
  be pure. This silently double-counted epochs in the XOR demo until it was
  found. Keep values that advance together in one state object.
- **Freeze end-of-game timers.** Displaying `won ? 0 : now - startedAt` shows
  `0:00` on the win banner. Capture a `finalElapsed` when the game ends.
- **SVG overlays must be clipped.** `.plotSvg` uses `overflow: visible` so axis
  labels aren't cut off; fit lines and margin bands therefore spill across the
  page unless clipped (`PointCanvas` has a `clipPath` for the underlay).
- **Don't render >1000 marks as DOM/SVG nodes.** The Bayes demo shipped 1 MB of
  HTML as 10,000 `<rect>`s; painting to a canvas took it to 17 KB.
- **`distDir` is `.next.nosync` locally** because iCloud corrupts `.next`
  mid-session (symptom: sudden MODULE_NOT_FOUND / login breaking).
- **Vercel deploy** runs `scripts/prepare-vercel.mjs`, which rewrites the
  Prisma datasource sqlite → postgresql *in the build container only*. Keep
  the datasource block line-anchored and SQLite-compatible (no enums, no
  scalar lists — JSON goes in `String` columns).
- **Only production builds touch the database** (`db push` + seed, gated on
  `VERCEL_ENV`). Previews share production's database, so a preview of a branch
  that adds a column can't use it until the branch is merged. Don't loosen the
  gate: a preview push once dropped another branch's column.
- **Verifying in the browser:** background tabs are timer-throttled, so
  animation-driven demos look frozen. Front the tab (`tabs_select`) before
  timing anything.

## Testing philosophy

Engine tests are the safety net; browser checks prove the wiring. When
verifying a game, actually drive it (a constraint solver won a Minesweeper
board to exercise the win path) rather than asserting the page renders.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
