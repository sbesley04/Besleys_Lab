// Markdown down to the sentences in it: no headings, code blocks, tables,
// images, or bare links. One paragraph per blank-line-separated block. The
// Markov machine reads this, so anything that isn't writing would come back out
// as nonsense. Lists of references are the worst of it: they're all names, years,
// and page numbers, and there can be more of them than there is post.
import { marked, type Token, type Tokens } from "marked";

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", nbsp: " " };

function inline(tokens: Token[]): string {
  return tokens.map((t) => {
    if (t.type === "image" || t.type === "html") return "";
    if (t.type === "br") return "\n";
    if (t.type === "link" && /^(https?:|www\.)/i.test((t as Tokens.Link).text)) return "";
    if ("tokens" in t && t.tokens) return inline(t.tokens);
    return "text" in t ? String(t.text) : "";
  }).join("");
}

const LABEL = "(?:references?|works cited|bibliography|citations?|sources?|footnotes|endnotes|further reading|reading list)";
const BACK_MATTER = new RegExp(`^(?:\\W|\\d)*${LABEL}\\W*$`, "i");
/** The same list run into one paragraph, or onto the end of one:
 *  "Sources: Smith, John. Title. Press, 2018. · Doe, Ann. …" */
const RUN_ON = new RegExp(`(?:^|\\n)\\s*${LABEL}\\s*:[^]*$`, "i");

/** Everything but the back matter: from a heading like "References", or a line
 *  that's only that, to the next heading at least as big. */
function body(tokens: Token[]): Token[] {
  let skipping = 0;
  return tokens.filter((t) => {
    if (t.type === "heading") {
      const { depth, text } = t as Tokens.Heading;
      if (BACK_MATTER.test(text)) skipping = depth;
      else if (depth <= skipping) skipping = 0;
    } else if (!skipping && t.type === "paragraph" && BACK_MATTER.test(inline((t as Tokens.Paragraph).tokens))) skipping = 6;
    return !skipping;
  });
}

/** One entry from such a list, wherever it turned up. */
const isCitation = (line: string) =>
  /^\[\d+\]\s/.test(line)
  || /\bdoi(?:\.org|:)|\barXiv:\s?\d|\bRetrieved (?:from|\w+ \d)|\bet al\.\s*\(?\d{4}\)?\.\s/i.test(line)
  // Smith, J., & Doe, A. (2020). / Smith, John. "Title."
  || /^\p{Lu}[\p{L}'’-]+,\s+\p{Lu}[^()]{0,160}\((?:19|20)\d\d[a-z]?(?:,[^)]*)?\)\./u.test(line)
  // Smith, John. Title. Press, 2018.
  || /^\p{Lu}[\p{L}'’-]+,\s+\p{Lu}[^.]{0,60}\.\s.{0,240}(?:,\s(?:19|20)\d\d|\d[–-]\d+)\.?$/u.test(line);

/** Marks that point at the list: [1], [2, 5], (Smith et al., 2020). */
const POINTERS = /\s*\[\d+(?:\s*[,–-]\s*\d+)*\]|\s*\((?:see |e\.g\.,? )?\p{Lu}[^()]{1,80},\s(?:19|20)\d\d[a-z]?\)/gu;

function blocks(tokens: Token[]): string[] {
  return tokens.flatMap((t): string[] => {
    if (t.type === "paragraph" || t.type === "text") return [inline((t as Tokens.Paragraph).tokens ?? [t])];
    if (t.type === "blockquote") return blocks((t as Tokens.Blockquote).tokens);
    if (t.type === "list") return (t as Tokens.List).items.flatMap((item) => blocks(item.tokens));
    return [];
  });
}

export function cleanMarkdown(md: string): string {
  return blocks(body(marked.lexer(md)))
    .map((p) => p
      .replace(RUN_ON, "")
      .replace(/&(#39|\w+);/g, (whole, name: string) => ENTITIES[name] ?? whole)
      .replace(/https?:\/\/\S+/g, "")
      .replace(/\s+/g, " ")
      .trim())
    .filter((p) => p && !isCitation(p))
    .map((p) => p.replace(POINTERS, "").trim())
    .filter(Boolean)
    .join("\n\n");
}
