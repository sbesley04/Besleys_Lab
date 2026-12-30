# Roadmap

What's done, what's next, and what's loose. `AGENTS.md` says what the site is and
the direction it's heading; this is the list to work from.

## Done in December 2026: the antique overhaul

- Generated images are gone. Cards, papers, plants, and rewards are real antiques,
  credited on the Collection page.
- Winning games opens decks, boards, and themes. Zinc comes from playing more than
  from waiting, and every prize does something.
- The game room was redrawn and shows your scores, deck, and purchases.
- The Konami code sweeps the Grid across the page, and phones can enter it from the
  cabinet joystick.
- Every game and demo has one hint, which leaves once you've read it.
- The Markov machine reads each new post as it's published, writes a post word by
  word, and is a featured project.

The design is in `docs/superpowers/specs/2026-12-24-antique-overhaul-design.md`.

### Then every game and demo was rebuilt

- They share one table, so controls are in the same place everywhere and phones get
  a bar with what matters while you're looking at the board.
- New ways to play: hold and a 40-line sprint in Tetris, gardens in Snake, undo and
  5×5 in 2048, boards that never need a guess in Minesweeper, winnable deals in
  Solitaire, a back four in Golf, a new case every time in Detective, a friend on
  the same keyboard in Light-Cycle, and a tribute to back in Hunger Games.
- Five games have a puzzle of the day, with a line to copy.
- Every demo has three exercises that tick themselves off, and only then say what
  you saw.

### Then the whole site was gone over

- Home, projects, and the résumé say what each piece of work was and how it turned
  out. The résumé prints on two pages.
- Every post, book, game, and demo has its own picture when a link to it is shared.
- Pages load less: two typefaces wait until something uses them, and photos inside
  posts come at the size of the screen.
- Problems with accounts, posts, and the library were found by trying them, and
  fixed.

## Next

1. **Publish a few posts.** The Markov machine gets better with each one. Until it
   has about 250 words it leans on a page of practice notes, and says so.
2. **Write the first back-room post.** In the post form, set Blog to "Back room".
3. **Check the analytics after a month.** If visits to the lab or blog drop too far,
   open the terminal in list view on phones, or give one section its own tab again.
4. **Pick from "Where it's going"** in `AGENTS.md`. The posts that go with each demo
   are the cheapest and do the most for a visitor.

## Loose ends

- **Photos can't be uploaded from the live site.** The forms ask for a path or an
  address instead. Vercel Blob would fix it; `app/api/upload/route.ts` says where.
- **The two newest jobs on the résumé have no detail yet.**
- **Two cameos are still drawn in code:** the Junimo and the bladderfish. The
  others are engravings now.
- **The Calvin and Hobbes bookend is a product photo** with its background still in
  it, so it looks dark on the shelf. A cut-out would fix that.
- **Production deploys run `prisma db push --accept-data-loss`**
  (`scripts/prepare-vercel.mjs`), so a schema change that drops or narrows a column
  deletes that data without asking. Only add columns until that changes.
