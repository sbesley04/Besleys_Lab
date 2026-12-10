// The Terminal tab's shell: a folder tree of the site's sections and a tiny
// command interpreter over it. Pure — no React, no DOM, no database — so the
// tree rules and every command are covered by engine.test.ts.
//
// The page (page.tsx) gathers posts, books and the two registries, calls
// buildTree(), and hands the resulting plain-JSON tree to Terminal.tsx.

export interface TermFile {
  kind: "file";
  name: string;
  /** Human title shown beside the name (and as the List view's link text). */
  title: string;
  href: string;
}

export interface TermDir {
  kind: "dir";
  name: string;
  /** Heading for the List view, e.g. "Card table". */
  title: string;
  children: TermNode[];
  /** Shown instead of "(empty)" when the folder's source could not be read. */
  error?: string;
}

export type TermNode = TermFile | TermDir;
/** A location: folder names from the root. [] is ~. */
export type TermPath = string[];

// --- building the tree ---------------------------------------------------------

/** Lowercase, hyphenated, filesystem-ish: "Sci-Fi Shelf" → "sci-fi-shelf". */
export function slugifyName(s: string): string {
  return s
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export interface BookcaseInput {
  idx: number;
  name: string;
}

/**
 * Folder names for bookcases, in idx order. A blank (or unslug-able) name
 * falls back to case-<idx+1>; a name already taken gets -2, -3, ….
 * Returns a map from bookcase idx to folder name.
 */
export function bookcaseFolderNames(cases: BookcaseInput[]): Map<number, string> {
  const out = new Map<number, string>();
  const taken = new Set<string>();
  for (const c of [...cases].sort((a, b) => a.idx - b.idx)) {
    const base = slugifyName(c.name) || `case-${c.idx + 1}`;
    let name = base;
    for (let n = 2; taken.has(name); n++) name = `${base}-${n}`;
    taken.add(name);
    out.set(c.idx, name);
  }
  return out;
}

/**
 * The bookcases that get a folder: those holding at least one published book.
 * Names come from the Bookcase rows; a case with books but no row is unnamed.
 */
export function libraryCases(
  rows: BookcaseInput[],
  bookCaseIndexes: number[],
): BookcaseInput[] {
  const named = new Map(rows.map((r) => [r.idx, r.name]));
  return [...new Set(bookCaseIndexes)]
    .sort((a, b) => a - b)
    .map((idx) => ({ idx, name: named.get(idx) ?? "" }));
}

export interface TreeInput {
  /** null = the source could not be read (database outage). */
  posts: { slug: string; title: string }[] | null;
  demos: { slug: string; title: string }[];
  games: { slug: string; title: string; category: string }[];
  /** Game categories in display order, each becoming a folder under games/. */
  gameCategories: { key: string; label: string }[];
  books: { slug: string; title: string; author: string; bookcase: number }[] | null;
  bookcases: BookcaseInput[];
}

export const UNAVAILABLE = "could not be read just now — try again in a moment";

export function buildTree(input: TreeInput): TermDir {
  const blog: TermDir = {
    kind: "dir",
    name: "blog",
    title: "Blog",
    children: (input.posts ?? []).map((p) => ({
      kind: "file",
      name: p.slug,
      title: p.title,
      href: `/blog/${p.slug}`,
    })),
    ...(input.posts === null ? { error: UNAVAILABLE } : {}),
  };

  const lab: TermDir = {
    kind: "dir",
    name: "lab",
    title: "Lab",
    children: input.demos.map((d) => ({
      kind: "file",
      name: d.slug,
      title: d.title,
      href: `/lab/${d.slug}`,
    })),
  };

  const games: TermDir = {
    kind: "dir",
    name: "games",
    title: "Games",
    children: [
      ...input.gameCategories.map(
        (cat): TermDir => ({
          kind: "dir",
          name: cat.key,
          title: cat.label,
          children: input.games
            .filter((g) => g.category === cat.key)
            .map((g) => ({ kind: "file", name: g.slug, title: g.title, href: `/games/${g.slug}` })),
        }),
      ),
      { kind: "file", name: "casino", title: "The slot machine", href: "/games/casino" },
      { kind: "file", name: "prizes", title: "The prize counter", href: "/games/prizes" },
    ],
  };

  const books = input.books ?? [];
  const cases = libraryCases(input.bookcases, books.map((b) => b.bookcase));
  const folderNames = bookcaseFolderNames(cases);
  const library: TermDir = {
    kind: "dir",
    name: "library",
    title: "Library",
    children: cases.map(
      (c): TermDir => ({
        kind: "dir",
        name: folderNames.get(c.idx)!,
        title: c.name || `Bookcase ${c.idx + 1}`,
        children: books
          .filter((b) => b.bookcase === c.idx)
          .map((b) => ({
            kind: "file",
            name: b.slug,
            title: `${b.title} — ${b.author}`,
            href: `/library/${b.slug}?case=${c.idx}`,
          })),
      }),
    ),
    ...(input.books === null ? { error: UNAVAILABLE } : {}),
  };

  return { kind: "dir", name: "~", title: "Home", children: [blog, lab, games, library] };
}

// --- paths ---------------------------------------------------------------------

export function formatPath(path: TermPath): string {
  return path.length ? `~/${path.join("/")}` : "~";
}

/** The node at an absolute path, or null. */
export function nodeAt(root: TermDir, path: TermPath): TermNode | null {
  let node: TermNode = root;
  for (const part of path) {
    if (node.kind !== "dir") return null;
    const next: TermNode | undefined = node.children.find((c) => c.name === part);
    if (!next) return null;
    node = next;
  }
  return node;
}

/**
 * Resolve a typed path against cwd. Understands ~, /, ., .., a/b, trailing
 * slashes, and is case-insensitive. Returns the canonical absolute path, or
 * null when any step does not exist (or walks through a file).
 */
export function resolvePath(root: TermDir, cwd: TermPath, arg: string): TermPath | null {
  let path: TermPath;
  let rest = arg.trim();
  if (rest === "~" || rest.startsWith("~/")) {
    path = [];
    rest = rest.slice(1);
  } else if (rest.startsWith("/")) {
    path = [];
  } else {
    path = [...cwd];
  }
  for (const raw of rest.split("/")) {
    const part = raw.toLowerCase();
    if (part === "" || part === ".") continue;
    if (part === "..") {
      path.pop();
      continue;
    }
    const here = nodeAt(root, path);
    if (!here || here.kind !== "dir") return null;
    const next = here.children.find((c) => c.name.toLowerCase() === part);
    if (!next) return null;
    path.push(next.name);
  }
  return nodeAt(root, path) ? path : null;
}

/** For ?path=games/cards deep links: the folder if it exists, else ~. */
export function initialCwd(root: TermDir, raw: string | undefined | null): TermPath {
  if (!raw) return [];
  const path = resolvePath(root, [], raw);
  return path && nodeAt(root, path)?.kind === "dir" ? path : [];
}

// --- commands ------------------------------------------------------------------

export interface ListEntry {
  name: string;
  kind: "dir" | "file";
  title: string;
  /** Absolute path of the entry (dirs are cd targets, files open). */
  path: TermPath;
  href?: string;
}

export type OutLine =
  | { type: "text"; text: string; tone?: "dim" | "error" | "accent" }
  | { type: "listing"; entries: ListEntry[] };

export interface CmdResult {
  cwd: TermPath;
  lines: OutLine[];
  /** Set when the command opens a page. */
  navigate?: string;
  /** `clear` wipes the scrollback. */
  clear?: boolean;
}

export const COMMANDS = ["cd", "clear", "help", "ls", "open", "pwd"] as const;

export const HELP: string[] = [
  "ls [folder]     list a folder",
  "cd <folder>     move into a folder (cd .. goes up, cd ~ goes home)",
  "open <name>     open a page (typing just the name works too)",
  "pwd             print where you are",
  "clear           clear the screen",
  "Tab completes names; ↑ and ↓ recall earlier commands.",
];

export function listing(dir: TermDir, path: TermPath): OutLine[] {
  if (dir.error) return [{ type: "text", text: `${dir.name}: ${dir.error}`, tone: "error" }];
  if (dir.children.length === 0) return [{ type: "text", text: "(empty)", tone: "dim" }];
  return [
    {
      type: "listing",
      entries: dir.children.map((c) => ({
        name: c.name,
        kind: c.kind,
        title: c.title,
        path: [...path, c.name],
        ...(c.kind === "file" ? { href: c.href } : {}),
      })),
    },
  ];
}

const err = (cwd: TermPath, text: string): CmdResult => ({
  cwd,
  lines: [{ type: "text", text, tone: "error" }],
});

/** Split on whitespace, keeping "quoted names" together. */
export function tokenize(input: string): string[] {
  const out: string[] = [];
  const re = /"([^"]*)"|'([^']*)'|(\S+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(input))) out.push(m[1] ?? m[2] ?? m[3]);
  return out;
}

function openPath(root: TermDir, cwd: TermPath, path: TermPath): CmdResult {
  const node = nodeAt(root, path)!;
  if (node.kind === "file") {
    return { cwd, lines: [{ type: "text", text: `opening ${node.title}…`, tone: "dim" }], navigate: node.href };
  }
  // "Opening" a folder walks into it and shows what's there.
  return { cwd: path, lines: listing(node, path) };
}

export function run(root: TermDir, cwd: TermPath, input: string): CmdResult {
  const [cmd, ...args] = tokenize(input);
  if (!cmd) return { cwd, lines: [] };
  const name = cmd.toLowerCase();
  const arg = args.join(" ");

  switch (name) {
    case "help":
    case "?":
      return { cwd, lines: HELP.map((text) => ({ type: "text", text })) };
    case "clear":
      return { cwd, lines: [], clear: true };
    case "pwd":
      return { cwd, lines: [{ type: "text", text: formatPath(cwd) }] };
    case "ls":
    case "dir": {
      const path = arg ? resolvePath(root, cwd, arg) : cwd;
      if (!path) return err(cwd, `ls: ${arg}: no such folder`);
      const node = nodeAt(root, path)!;
      if (node.kind === "file") return { cwd, lines: [{ type: "listing", entries: [{ name: node.name, kind: "file", title: node.title, path, href: node.href }] }] };
      return { cwd, lines: listing(node, path) };
    }
    case "cd": {
      if (!arg) return { cwd: [], lines: [] };
      const path = resolvePath(root, cwd, arg);
      if (!path) return err(cwd, `cd: ${arg}: no such folder`);
      if (nodeAt(root, path)!.kind === "file") return err(cwd, `cd: ${arg}: not a folder — try open ${arg}`);
      return { cwd: path, lines: [] };
    }
    case "open": {
      if (!arg) return err(cwd, "open: which one? (try ls)");
      const path = resolvePath(root, cwd, arg);
      if (!path) return err(cwd, `open: ${arg}: not found`);
      return openPath(root, cwd, path);
    }
    default: {
      // A bare name (or path) opens it, so `snake` or `games/cards` just work.
      const path = resolvePath(root, cwd, input.trim());
      if (path && path.length) return openPath(root, cwd, path);
      return err(cwd, `${cmd}: command not found — type help`);
    }
  }
}

// --- tab completion --------------------------------------------------------------

function commonPrefix(words: string[]): string {
  if (!words.length) return "";
  let p = words[0];
  for (const w of words) while (!w.toLowerCase().startsWith(p.toLowerCase())) p = p.slice(0, -1);
  return p;
}

export interface Completion {
  /** The new input line. */
  input: string;
  /** When several names match, they're offered here (empty when unique/none). */
  options: string[];
}

/**
 * Complete the last word of the input: a command name when it's the first
 * word, otherwise a path. Folders complete with a trailing slash.
 */
export function complete(root: TermDir, cwd: TermPath, input: string): Completion {
  const lead = input.match(/^\s*/)![0];
  const body = input.slice(lead.length);
  const space = body.lastIndexOf(" ");
  const isFirstWord = space === -1;
  const before = isFirstWord ? lead : input.slice(0, lead.length + space + 1);
  const word = isFirstWord ? body : body.slice(space + 1);

  let candidates: { name: string; suffix: string }[];
  let dirPart = "";
  if (isFirstWord && !word.includes("/")) {
    // Commands, plus names in cwd (a bare name opens).
    const here = nodeAt(root, cwd) as TermDir;
    candidates = [
      ...COMMANDS.map((c) => ({ name: c, suffix: " " })),
      ...here.children.map((c) => ({ name: c.name, suffix: c.kind === "dir" ? "/" : "" })),
    ];
  } else {
    const slash = word.lastIndexOf("/");
    dirPart = slash === -1 ? "" : word.slice(0, slash + 1);
    const base = dirPart ? resolvePath(root, cwd, dirPart) : cwd;
    const dir = base && nodeAt(root, base);
    if (!dir || dir.kind !== "dir") return { input, options: [] };
    candidates = dir.children.map((c) => ({ name: c.name, suffix: c.kind === "dir" ? "/" : "" }));
  }

  const prefix = word.slice(dirPart.length).toLowerCase();
  const matches = candidates.filter((c) => c.name.toLowerCase().startsWith(prefix));
  if (matches.length === 0) return { input, options: [] };
  if (matches.length === 1) {
    return { input: `${before}${dirPart}${matches[0].name}${matches[0].suffix}`, options: [] };
  }
  const shared = commonPrefix(matches.map((m) => m.name));
  return {
    input: `${before}${dirPart}${shared.length > prefix.length ? shared : word.slice(dirPart.length)}`,
    options: matches.map((m) => m.name + m.suffix),
  };
}

// --- List view -----------------------------------------------------------------

export interface ListSection {
  /** Heading trail, e.g. ["Games", "Card table"]. */
  trail: string[];
  path: TermPath;
  files: TermFile[];
  error?: string;
}

/** Every folder that directly holds files (or failed to load), in tree order. */
export function listSections(root: TermDir): ListSection[] {
  const out: ListSection[] = [];
  const walk = (dir: TermDir, trail: string[], path: TermPath) => {
    const files = dir.children.filter((c): c is TermFile => c.kind === "file");
    if (path.length && (files.length || dir.error || dir.children.length === 0)) {
      out.push({ trail, path, files, ...(dir.error ? { error: dir.error } : {}) });
    }
    for (const c of dir.children) {
      if (c.kind === "dir") walk(c, [...trail, c.title], [...path, c.name]);
    }
  };
  walk(root, [], []);
  return out;
}

// --- links into the Terminal ------------------------------------------------------

/** A link that opens the Terminal in a folder, e.g. terminalHref("games/cards"). */
export function terminalHref(path?: string): string {
  return path ? `/terminal?path=${path.split("/").map(encodeURIComponent).join("/")}` : "/terminal";
}
