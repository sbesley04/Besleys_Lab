# Roadmap

Rewritten December 2026, after the terminal change. It replaces the old arcade
and lab wish list, which is still in this file's git history.

## Where the site stands

Besley's Lab is two places:

- **The paper site** is the résumé: home, projects, about, contact, résumé. The
  blog, lab, games, and library sit behind one tab, the **terminal**, as folders
  you can type through, click through, or read as a plain list. Tucked away, not
  secret.
- **The Grid** is what the Konami code opens: only games, plus the **back room**,
  a second blog that appears nowhere else.

## Decided

- The original paper design stays; the nav is what changed.
- Blog, lab, games, and library are tucked away, not secret. Direct links to
  posts, demos, games, and books keep working.
- The Konami space is only games, plus its own hidden blog.

## Built this way, easy to change

Choices made while building, not yet confirmed:

- The game room and the bookshelf stay as pages. The lab grid and the blog index
  are gone; the terminal does their job.
- Games can be reached from both the terminal and the Grid.
- The back room is unlisted, not private.

## Next

In order:

1. **Write the first back-room post.** It's empty until then. In the post form,
   set Blog to "Back room".
2. **Watch whether people find things.** Vercel Analytics is already on the site.
   If visits to the lab or blog drop too far, the first fixes are to open the
   terminal in list view on phones, or to give one section its own tab again.
3. **Decide about the home page.** Its "What's inside" list still names Lab, Blog,
   Games, and Library, and links into the terminal's folders. Keep it as a
   signpost, or trim it so the terminal is the only way in.
4. **Retake the README screenshots** once the change is live.

## Loose ends

- **Sprites are placeholders.** The Junimo, sheep, bladderfish, grub, and Zote are
  hand-drawn SVG standing in for real pixel art.
- **The Grid needs a keyboard to enter.** Phones can leave it but not get in.
- **Production deploys run `prisma db push --accept-data-loss`**
  (`scripts/prepare-vercel.mjs`), so a schema change that drops or narrows a
  column deletes that data without asking. Only add columns until that changes.
