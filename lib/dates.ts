// Dates on the page are Sam's dates. The server runs on UTC, so a post published
// in the evening in Georgia would otherwise be dated tomorrow.

const timeZone = "America/New_York";

const long = new Intl.DateTimeFormat("en-US", { timeZone, month: "long", day: "numeric", year: "numeric" });
const short = new Intl.DateTimeFormat("en-US", { timeZone, month: "short", day: "numeric", year: "numeric" });
const sortable = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" });

/** December 29, 2026 */
export const longDate = (d: Date) => long.format(d);
/** Dec 29, 2026 */
export const shortDate = (d: Date) => short.format(d);
/** 2026-12-29 */
export const isoDay = (d: Date) => sortable.format(d);
