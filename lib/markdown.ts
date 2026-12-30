import { marked, Renderer } from "marked";

function escapeAttribute(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function safeUrl(value: string, image = false): string | null {
  const href = value.trim();
  if (!href || /[\u0000-\u001f\u007f]/.test(href)) return null;

  if (href.startsWith("#")) return image ? null : href;
  if (href.startsWith("/") && !href.startsWith("//")) return href;
  if (!image && (href.startsWith("./") || href.startsWith("../"))) return href;

  try {
    const parsed = new URL(href);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") return href;
    if (!image && parsed.protocol === "mailto:") return href;
  } catch {
    return null;
  }

  return null;
}

const renderer = new Renderer();

// Markdown is intentionally not an HTML escape hatch. This removes script,
// iframe, event-handler and other raw HTML tokens before they reach the page.
renderer.html = () => "";

renderer.link = (href, title, text) => {
  const url = safeUrl(href);
  if (!url) return text;
  const external = /^https?:\/\//i.test(url);
  const titleAttribute = title ? ` title="${escapeAttribute(title)}"` : "";
  const relAttribute = external ? ' rel="noopener noreferrer"' : "";
  return `<a href="${escapeAttribute(url)}"${titleAttribute}${relAttribute}>${text}</a>`;
};

renderer.image = (href, title, text) => {
  const url = safeUrl(href, true);
  if (!url) return "";
  const titleAttribute = title ? ` title="${escapeAttribute(title)}"` : "";
  return `<img src="${escapeAttribute(url)}"${responsive(url)} alt="${escapeAttribute(text)}"${titleAttribute} loading="lazy" decoding="async">`;
};

// Photos come straight off a camera, so the site's own go through the same
// resizer next/image uses. The widths have to be ones it's configured for (the
// defaults). Vector and animated files, and anything from elsewhere, are left be.
const WIDTHS = [640, 828, 1200, 1920];
function responsive(url: string): string {
  if (!/^\/[^?#]+\.(jpe?g|png|webp|avif)$/i.test(url)) return "";
  // Markdown may already hold %20 for a space; don't escape it twice.
  let file = url;
  try {
    file = decodeURI(url);
  } catch {
    return "";
  }
  const srcset = WIDTHS.map((w) => `/_next/image?url=${encodeURIComponent(encodeURI(file))}&amp;w=${w}&amp;q=75 ${w}w`).join(", ");
  return ` srcset="${srcset}" sizes="(max-width: 748px) 92vw, 700px"`;
}

// Long code and wide tables scroll inside their own box. A box that scrolls has
// to take focus, or the keyboard can't reach the end of a line.
const drawCode = renderer.code;
renderer.code = function (...args) {
  return drawCode.apply(this, args).replace(/^<pre>/, '<pre tabindex="0">');
};
const drawTable = renderer.table;
renderer.table = function (...args) {
  return `<div class="prose-table" role="region" aria-label="Table" tabindex="0">${drawTable.apply(this, args)}</div>\n`;
};

/** Render the site's small Markdown dialect without permitting executable HTML. */
export function renderMarkdown(source: string): string {
  return marked.parse(source, { async: false, renderer }) as string;
}
