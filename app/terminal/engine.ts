// The terminal's file system and command language. Pure: no React, no DOM, no
// database. app/terminal/tree.ts builds the Tree, Terminal.tsx draws whatever
// run() returns, and every rule about what a command means lives here.
//
// The tree is two levels deep on purpose: a root of folders, and entries that
// are links to pages that already exist elsewhere on the site.

export interface Entry {
  /** What you type. Unique within its folder. */
  name: string;
  /** What the list view shows. */
  title: string;
  desc: string;
  href: string;
}

export interface Folder {
  name: string;
  title: string;
  desc: string;
  entries: Entry[];
  /** Printed when there is something to explain (empty, or unavailable). */
  note?: string;
}

export type Tree = Folder[];

/** "" is the root (~); otherwise a folder name. */
export type Cwd = string;

export interface Row {
  name: string;
  desc: string;
  href: string;
  /** Set when the row is a folder to step into instead of a page to open. */
  dir?: Cwd;
}

export type Out =
  | { kind: "text"; text: string; tone?: "dim" | "error" }
  | { kind: "rows"; rows: Row[] };

export interface Result {
  cwd: Cwd;
  out: Out[];
  /** Navigate to this page. */
  open?: string;
  /** Switch to the list view. */
  list?: boolean;
  /** Wipe the scrollback. */
  clear?: boolean;
  /** Open the hidden arcade terminal. */
  summon?: boolean;
}

export const COMMANDS = [
  { name: "ls", usage: "ls [folder]", desc: "show what's in a folder" },
  { name: "cd", usage: "cd <folder>", desc: "go into a folder (cd .. goes back up)" },
  { name: "open", usage: "open <name>", desc: "open a post, demo, game, or book" },
  { name: "find", usage: "find <text>", desc: "search every folder" },
  { name: "list", usage: "list", desc: "switch to the plain list view" },
  { name: "pwd", usage: "pwd", desc: "print where you are" },
  { name: "clear", usage: "clear", desc: "wipe the screen" },
  { name: "help", usage: "help", desc: "this" },
] as const;

const OPENERS = new Set(["open", "cat", "run", "play", "read"]);

export function folderHref(cwd: Cwd): string {
  return cwd ? `/terminal?dir=${encodeURIComponent(cwd)}` : "/terminal";
}

export function displayPath(cwd: Cwd): string {
  return cwd ? `~/${cwd}` : "~";
}

/** Clamp an untrusted value (a query string) to a folder that exists. */
export function toCwd(tree: Tree, value: string | null | undefined): Cwd {
  return value && tree.some((f) => f.name === value) ? value : "";
}

/** Rows for a directory listing. */
export function listing(tree: Tree, cwd: Cwd): Out[] {
  if (!cwd) {
    return [
      {
        kind: "rows",
        rows: tree.map((f) => ({ name: `${f.name}/`, desc: f.desc, href: folderHref(f.name), dir: f.name })),
      },
    ];
  }
  const folder = tree.find((f) => f.name === cwd);
  if (!folder) return [];
  const out: Out[] = [
    {
      kind: "rows",
      rows: [
        { name: "../", desc: "back up", href: folderHref(""), dir: "" },
        ...folder.entries.map((e) => ({ name: e.name, desc: e.desc, href: e.href })),
      ],
    },
  ];
  if (folder.note) out.push({ kind: "text", text: folder.note, tone: "dim" });
  return out;
}

type Target = { dir: Cwd } | { entry: Entry };

/** Resolve a typed path. Returns null when nothing is there. */
export function resolve(tree: Tree, cwd: Cwd, raw: string): Target | null {
  let path = raw.trim().toLowerCase();
  let at: Cwd = cwd;
  if (path.startsWith("~") || path.startsWith("/")) {
    at = "";
    path = path.slice(1);
  }
  const parts = path.split("/").filter((p) => p && p !== ".");
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    if (part === "..") {
      at = "";
      continue;
    }
    if (!at) {
      const folder = tree.find((f) => f.name === part);
      if (!folder) return null;
      at = folder.name;
      continue;
    }
    const entry = tree.find((f) => f.name === at)?.entries.find((e) => e.name.toLowerCase() === part);
    // An entry is a leaf, so it can only be the last part of a path.
    return entry && i === parts.length - 1 ? { entry } : null;
  }
  return { dir: at };
}

/** Like resolve(), but `open tetris` works from anywhere if only one folder has it. */
function resolveLoosely(tree: Tree, cwd: Cwd, raw: string): Target | null {
  const exact = resolve(tree, cwd, raw);
  if (exact) return exact;
  const name = raw.trim().toLowerCase();
  const folder = tree.find((f) => f.name === name);
  if (folder) return { dir: folder.name };
  const hits = tree.flatMap((f) => f.entries.filter((e) => e.name.toLowerCase() === name));
  return hits.length === 1 ? { entry: hits[0] } : null;
}

const error = (text: string): Out => ({ kind: "text", text, tone: "error" });

export function run(tree: Tree, cwd: Cwd, raw: string): Result {
  const input = raw.trim();
  const [first = "", ...rest] = input.split(/\s+/);
  const cmd = first.toLowerCase();
  const arg = rest.join(" ");
  const stay = (...out: Out[]): Result => ({ cwd, out });
  const enter = (dir: Cwd): Result => ({ cwd: dir, out: listing(tree, dir) });

  if (!cmd) return stay();

  if (cmd === "ls" || cmd === "dir") {
    // Flags are accepted and ignored: `ls -la` is muscle memory.
    const path = rest.filter((r) => !r.startsWith("-")).join(" ");
    const target = resolveLoosely(tree, cwd, path);
    if (!target) return stay(error(`ls: nothing called "${path}" here`));
    if ("entry" in target) {
      const { name, desc, href } = target.entry;
      return stay({ kind: "rows", rows: [{ name, desc, href }] });
    }
    return stay(...listing(tree, target.dir));
  }

  if (cmd === "cd") {
    if (!arg) return enter("");
    const target = resolveLoosely(tree, cwd, arg);
    if (!target) return stay(error(`cd: no folder called "${arg}"`));
    if ("entry" in target) return stay(error(`cd: ${target.entry.name} is not a folder. Try: open ${target.entry.name}`));
    return enter(target.dir);
  }

  if (OPENERS.has(cmd)) {
    if (!arg) return stay(error(`${cmd}: open what? Try: open ${tree.find((f) => f.name === cwd)?.entries[0]?.name ?? "tetris"}`));
    const target = resolveLoosely(tree, cwd, arg);
    if (!target) return stay(error(`${cmd}: nothing called "${arg}". Try: find ${arg}`));
    if ("dir" in target) return enter(target.dir);
    return { cwd, out: [{ kind: "text", text: `opening ${target.entry.title}…`, tone: "dim" }], open: target.entry.href };
  }

  if (cmd === "find" || cmd === "grep" || cmd === "search") {
    if (!arg) return stay(error(`${cmd}: search for what?`));
    const q = arg.toLowerCase();
    const rows = tree.flatMap((f) =>
      f.entries
        .filter((e) => `${e.name} ${e.title} ${e.desc}`.toLowerCase().includes(q))
        .map((e) => ({ name: `${f.name}/${e.name}`, desc: e.desc, href: e.href })),
    );
    return rows.length ? stay({ kind: "rows", rows }) : stay({ kind: "text", text: `no matches for "${arg}"`, tone: "dim" });
  }

  switch (cmd) {
    case "help":
    case "?":
      return stay(
        ...COMMANDS.map((c): Out => ({ kind: "text", text: `${c.usage.padEnd(14)}${c.desc}` })),
        { kind: "text", text: "Everything printed here can also be clicked.", tone: "dim" },
      );
    case "pwd":
      return stay({ kind: "text", text: displayPath(cwd) });
    case "clear":
    case "cls":
      return { cwd, out: [], clear: true };
    case "list":
      return { cwd, out: [], list: true };
    case "sudo":
    case "besley":
      return { cwd, out: [], summon: true };
  }

  // A bare name is a request to go there.
  const bare = resolveLoosely(tree, cwd, input);
  if (bare) {
    return "dir" in bare
      ? enter(bare.dir)
      : { cwd, out: [{ kind: "text", text: `opening ${bare.entry.title}…`, tone: "dim" }], open: bare.entry.href };
  }
  return stay(error(`${first}: command not found. Try help.`));
}

/** Tab completion: the completed input, plus the candidates when it's ambiguous. */
export function complete(tree: Tree, cwd: Cwd, input: string): { value: string; options: string[] } {
  const none = { value: input, options: [] };
  const space = input.search(/\s\S*$/);
  const head = space < 0 ? "" : input.slice(0, space + 1);
  const word = input.slice(head.length);

  let prefix = "";
  let pool: string[];
  if (!head.trim()) {
    pool = COMMANDS.map((c) => c.name);
  } else {
    const slash = word.lastIndexOf("/");
    prefix = word.slice(0, slash + 1);
    const at = prefix ? resolve(tree, cwd, prefix) : { dir: cwd };
    if (!at || !("dir" in at)) return none;
    pool = at.dir
      ? (tree.find((f) => f.name === at.dir)?.entries.map((e) => e.name) ?? [])
      : tree.map((f) => `${f.name}/`);
  }

  const stem = word.slice(prefix.length).toLowerCase();
  const options = pool.filter((p) => p.toLowerCase().startsWith(stem));
  if (!options.length) return none;
  let shared = options[0];
  for (const o of options) while (!o.startsWith(shared)) shared = shared.slice(0, -1);
  const done = options.length === 1 && !shared.endsWith("/");
  return { value: `${head}${prefix}${shared}${done ? " " : ""}`, options: options.length > 1 ? options : [] };
}
