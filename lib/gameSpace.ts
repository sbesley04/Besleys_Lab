// Which pages exist while the site is on the Grid. The Konami code turns the
// whole site into a game space, so everything that isn't a game, the back room,
// or needed to sign in and save progress is out of bounds in there.
// Pure, so app/terminal/engine.test.ts can pin the borders.

/** Hidden posts: only rendered on the Grid. */
export const BACKROOM_PATH = "/backroom";

// /admin is allowed so staff who jump in mid-edit aren't thrown off a form.
const GAME_SPACE = ["/games", BACKROOM_PATH, "/login", "/signup", "/profile", "/admin"];

export function isGameSpace(pathname: string): boolean {
  return pathname === "/" || GAME_SPACE.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}
