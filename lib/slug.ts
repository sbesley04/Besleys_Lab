// Turn a title into a URL-safe slug. Deterministic and dependency-free. The
// blog editor shows the address with this too, so the preview is the real one.
export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "") // strip accents
    .replace(/['\u2019]/g, "") // "isn't" is one word
    .replace(/[^a-z0-9]+/g, "-") // non-alphanumerics → hyphen
    .replace(/^-+|-+$/g, "") // trim leading/trailing hyphens
    .replace(/-{2,}/g, "-"); // collapse repeats
}

/** What to say when nothing in a title or slug survives: a title in Japanese,
 *  say. Saving it would give the page no address at all. */
export const EMPTY_SLUG = "Add a slug in plain letters or numbers. This one leaves nothing for the web address.";
