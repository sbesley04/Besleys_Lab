# The antique overhaul — design

Approved by Sam on 2026-12-24 ("Build with antique art"), with one addition the
same day: the Markov blog machine should retrain on new posts, be much improved,
and be more prominent as a project.

## Why

The site is a handmade paper lab, but it was illustrated with generated images,
decorated with motion that didn't mean anything, and its arcade paid people for
waiting rather than playing. The prizes changed nothing. This pass makes the
imagery real, makes winning the thing that opens the place up, and makes every
hint earn its space.

## Goals

- No generated images anywhere. Everything drawn is either a real antique with
  an open licence and a named source, or a drawing made in code.
- Winning games visibly unlocks things you then use: decks, boards, themes.
- Zinc buys room pieces that do something.
- The room at `/games` looks like a place, and remembers your scores.
- The Konami jump is one continuous transformation of the page you're on.
- Hints appear once, then wait behind a `?`.
- One guide, `AGENTS.md`, says what the site is and where it's going.
- The Markov machine learns every new post the moment it's published.

## Non-goals and anti-goals

- No redesign of the paper look, the terminal, or the two-blog split.
- No database column changes. Progress lives in the wallet's JSON.
- Nobody loses anything: zinc, purchases, achievements, and the theme someone is
  using now all survive.
- Never gate playing a game. Only its dress is unlocked.

## Approaches

1. **Antique artwork** (picked). Real plates and playing cards from museum and
   library open-access collections. Richest, and true to a site about specimens
   and notebooks. Costs image weight and sourcing care.
2. **Clean line drawings.** Everything as SVG in the site's own hand. Lightest and
   easiest to theme, but twelve court cards per deck is a lot of drawing, and it
   would never look as good as an engraver's work.
3. **A mix** — antiques for cards and rewards, line drawings for small working
   icons. This is how the picked approach gets built: engravings are for looking
   at, icons are for reading at 16 pixels.

## 1. Art

**Decks.** Every deck ships as one sheet, `public/decks/<id>.webp`, 13 columns by
4 rows (A–K; spades, hearts, diamonds, clubs) with a matching back. All decks use
the same corner index, so any of them is readable fanned out in a tableau.

| Deck | From | Opens at |
|---|---|---|
| House | the English pattern, Charles Goodall & Son, London | from the start |
| Dickens | a Dickens character game, c. 1855 | 1 card win |
| Menagerie | Thomas Bewick's wood engravings, 1800 and 1809 | 3 |
| Imperial | *Jeu Impérial*, B. P. Grimaud, Paris, 1858 | 6 |
| Sea Forms | Ernst Haeckel, *Kunstformen der Natur*, 1904 | 10 |
| Transformation | a Belin transformation deck, Paris, late 1800s | 15 |
| Minchiate | a Florentine minchiate pack, 1600s | 25 |
| Light-Cycle | drawn for the Grid | win a card game on the Grid (hidden) |

A card win is any win at Solitaire (all variants) or Scoundrel.

**Rewards and characters.** Secret rewards, the grub, and the heckler become
engravings (Bewick, Rösel von Rosenhof). Theme papers and game boards become
antique papers. Library plants come from *Beautiful Leaved Plants*, 1864; shelf
objects are drawn.

**Icons.** One stroke-drawn set in `app/_components/Icon.tsx` replaces emoji in
the interface. Suits, chess-like glyphs, and typed arrows are text, not emoji, and
stay. The slot machine's reels use the same drawings.

**Motion.** Ambient decoration goes: drifting theme particles, wobble, idle
bobbing. Motion stays where it answers the visitor (a card moving, a drawer
opening) or shows an algorithm working.

**Credits.** `lib/artCredits.ts` lists every piece with maker, date, and source.
It feeds the Collection page, so the art is credited where people see it.

## 2. Progression

- **Unlocks** live in `lib/unlocks.ts`, pure and tested: decks, boards, themes,
  each with a rule and a progress function that prints things like "3 of 10 card
  wins". Themes keep working as `theme <name>`, now once earned.
- **The Collection** (`/games/collection`) shows it all: what you have, how far off
  the next one is, a riddle for hidden ones, and a tap to use it.
- **Zinc.** First win of the day in a game pays by difficulty (20–80). Later wins
  that day pay a quarter. Waiting pays 4 an hour, capped at 12 hours. Daily 40.
- **Prizes** each do something: change how the room behaves, improve a game's
  comforts, or make a sound. Anything already bought stays bought; retired
  upgrades are refunded in full, once.
- **Carry-over.** Signed-in win counts are filled in from saved results. Guests get
  credit for every game they've recorded a win in. The theme in use is
  grandfathered in.

## 3. The room

Redrawn from Sam's original layout: same vanishing point, same furniture, same
stations. Adds real depth (floorboards and walls that converge, contact shadows,
a lamp whose light falls on things) and life that comes from the player: best
scores on the cabinets, the equipped deck on the card table, purchases that work
when touched.

## 4. The Konami transition

The page's own ink lights up, and that light sweeps outward from the last place
you touched, turning paper into Grid as it passes. No blackout, no white flash,
under a second and a half. Leaving runs the sweep back in. Esc finishes at once;
reduced motion swaps in a single step. A phone enters by playing the code on the
cabinet joystick in the room.

## 5. Hints and docs

- `<Hint id>` shows its text the first time, then becomes a `?` that reopens it.
- Locked secrets are riddles that can be solved, never `???`.
- `AGENTS.md` is rewritten as the single guide. `CLAUDE.md` points at it.

## 6. The Markov blog machine

- **Always current.** Publishing, editing, unpublishing, or deleting a post marks
  the corpus stale, so the next visit trains on it. Only published main-blog
  posts are ever used.
- **A better writer.** Learns from clean prose (no code, links, or markup), keeps
  sentences and posts separate, starts where real sentences start, backs off to
  shorter context instead of stalling, and won't recite long runs verbatim.
- **Shows its work.** Writes a titled post one word at a time, shows the choices it
  had at each word, and marks which post each phrase was learned from.
- **Featured.** Second on `/projects`, on the home page with a line it wrote from
  the current posts, and linked at the foot of every blog post.

## Left to the builder

Exact prices, copy, sizes, drawing details, and file layout.
