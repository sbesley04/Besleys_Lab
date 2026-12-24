# Antique Overhaul Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace generated imagery with real antiques, make winning unlock things worth using, and rebuild the room, the Konami jump, the hints, the Markov machine, and the guide around that.

**Architecture:** Pure rules stay in `lib/*.ts` with plain Node tests; components stay thin. Progress is JSON inside `Wallet.data`, so there is no schema change. Art ships as finished files in `public/`, with every source named in `lib/artCredits.ts`.

**Tech Stack:** Next.js 16.4 App Router, React 19, Prisma 5, CSS modules, no new runtime dependencies.

**Spec:** `docs/superpowers/specs/2026-12-24-antique-overhaul-design.md`

## Global Constraints

- No new runtime dependencies. No Prisma schema changes.
- Every colour, font, and shadow from a CSS variable in `app/globals.css`, except data-viz series and artwork.
- Grid styles scoped `:root[data-egg='tron']`; the cream site and its nine themes must not shift because of a Grid edit.
- Never rename an achievement key or a prize id. `applyAction()` is the only place zinc changes.
- Slot machine return-to-player stays within 90–98%.
- Public post queries use `PUBLIC_POSTS` / `BACKROOM_POSTS`. The corpus uses `PUBLIC_POSTS` only.
- Random content renders a fixed seed on the server. Ambient animation: transform/opacity only, paused under `html.bl-idle`, off under reduced motion.
- `npm test && npm run typecheck && npm run lint` before calling anything done.

## Review Focus

- A wallet saved before this change (no `wins`, `equipped`) loads with balance and purchases intact.
- An equipped id that no longer exists, or isn't unlocked, falls back to the default instead of drawing blank cards.
- A blog with no posts, one short post, or a post that is all code still gives the Markov machine something to say.
- Konami pressed twice quickly, Esc mid-sweep, or a hidden tab never leaves an overlay swallowing clicks.
- `localStorage` blocked: hints, themes, and guest progress degrade quietly.

---

### Task 1: Decks and art
**Files:** `public/decks/*`, `public/engravings/*`, `public/papers/*`, `lib/decks.ts`, `lib/artCredits.ts`, `lib/decks.test.ts`, `app/games/_components/PlayingCard.tsx`; Solitaire and Scoundrel render through it; delete `public/artifacts` generated files.
**Produces:** `DECKS: Deck[]`, `deckById(id?: string): Deck` (unknown → `house`), `sheetPosition(suit, rank): {x: string; y: string}`.
- [ ] Test: 8 decks, unique ids, sheet and back files exist, `deckById("nope").id === "house"`, corners of `sheetPosition`.
- [ ] Build sheets, render both games through `PlayingCard`, swap every generated image, delete them, commit.

### Task 2: Icons
**Files:** `app/_components/Icon.tsx`, every file that prints emoji.
**Produces:** `<Icon name size? />`, `IconName`.
- [ ] Test (`lib/noEmoji.test.ts`): no pictographic emoji in `app/` or `lib/` source.
- [ ] Draw the set, replace, commit.

### Task 3: Progression
**Files:** `lib/unlocks.ts`, `lib/unlocks.test.ts`, `lib/wallet.ts`, `lib/prizes.ts`, `lib/walletServer.ts`, `lib/arcade.ts`, `app/games/collection/*`.
**Produces:** `Wallet.wins`, `Wallet.best`, `Wallet.equipped`, `Wallet.flags`; actions `win {game, mode?, grid?}`, `score {game, score}`, `equip {slot, id}`, `shear`; `UNLOCKS`, `progressOf(unlock, wallet)`, `isUnlocked`, `newlyUnlocked(before, after)`.
- [ ] Tests: thresholds, hidden deck needs the Grid flag, equip refused while locked, old wallet migrates, win pay by mode, repeat wins pay a quarter and stop after ten a day.
- [ ] Build engine, server backfill, Collection page, themes gate, commit.

### Task 4: The room
**Files:** `app/games/_room/*`, `app/games/ArcadeHub.tsx`.
- [ ] Redraw to the same viewBox and station boxes; scores on cabinets, equipped deck on the table, working prizes; drive every station; commit.

### Task 5: Konami
**Files:** `app/_components/eggs/HyperspaceJump.tsx` (replaced by `InkSweep.tsx`), `lib/sound.ts`, `lib/konami.ts` + test, joystick in the room.
**Produces:** `advanceKonami(progress: number, key: string): number`.
- [ ] Tests for the code tracker, then sweep, joystick, Esc, reduced motion, watchdog; commit.

### Task 6: Hints
**Files:** `app/_components/Hint.tsx`, all help paragraphs, `lib/achievements.ts` riddles.
- [ ] Test: every hidden achievement has a riddle. Replace, commit.

### Task 7: Markov machine
**Files:** `lib/corpus.ts` + test, `app/lab/markov-blog/*`, `app/api/posts/**`, `lib/featuredProjects.ts`, `app/page.tsx`, `app/projects/page.tsx`, `app/blog/[slug]/page.tsx`.
**Produces:** `cleanMarkdown(md): string`, `train(posts, order): Model`, `writePost(model, opts, rng): WrittenPost`, `revalidatePosts(...)`.
- [ ] Tests: strips code/links, never crosses posts, starts at real starts, backs off, copy limit, empty corpus.
- [ ] Rebuild the page, wire revalidation, feature it, commit.

### Task 8: Docs and verification
**Files:** `AGENTS.md`, `CLAUDE.md`, `README.md`, `docs/ROADMAP.md`, `docs/screenshots/*`.
- [ ] Rewrite, run the full gate and a production build, drive the site on desktop, phone, Grid, and reduced motion, one fresh review of the branch, push.
