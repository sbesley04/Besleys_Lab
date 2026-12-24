// Markdown down to the sentences in it: no headings, code blocks, tables,
// images, or bare links. One paragraph per blank-line-separated block. The
// Markov machine reads this, so anything that isn't writing would come back out
// as nonsense.
import { marked, type Token, type Tokens } from "marked";

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", nbsp: " " };

function inline(tokens: Token[]): string {
  return tokens.map((t) => {
    if (t.type === "image" || t.type === "html") return "";
    if (t.type === "br") return " ";
    if (t.type === "link" && /^(https?:|www\.)/i.test((t as Tokens.Link).text)) return "";
    if ("tokens" in t && t.tokens) return inline(t.tokens);
    return "text" in t ? String(t.text) : "";
  }).join("");
}

function blocks(tokens: Token[]): string[] {
  return tokens.flatMap((t): string[] => {
    if (t.type === "paragraph" || t.type === "text") return [inline((t as Tokens.Paragraph).tokens ?? [t])];
    if (t.type === "blockquote") return blocks((t as Tokens.Blockquote).tokens);
    if (t.type === "list") return (t as Tokens.List).items.flatMap((item) => blocks(item.tokens));
    return [];
  });
}

export function cleanMarkdown(md: string): string {
  return blocks(marked.lexer(md))
    .map((p) => p
      .replace(/&(#39|\w+);/g, (whole, name: string) => ENTITIES[name] ?? whole)
      .replace(/https?:\/\/\S+/g, "")
      .replace(/\s+/g, " ")
      .trim())
    .filter(Boolean)
    .join("\n\n");
}
