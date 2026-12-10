"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  complete,
  formatPath,
  listSections,
  listing,
  nodeAt,
  run,
  type ListEntry,
  type OutLine,
  type TermDir,
  type TermPath,
} from "./engine";
import styles from "./terminal.module.css";

// The Terminal tab's UI: a paper console over engine.ts plus a List view of
// the same tree. All rules live in the engine; this file routes input,
// echoes commands, and paints the scrollback.

type View = "console" | "list";
const VIEW_KEY = "bl:terminal-view";
const MAX_BLOCKS = 200;

interface Block {
  id: number;
  /** null for the banner, which has no prompt. */
  prompt: string | null;
  command: string;
  lines: OutLine[];
}

interface Shell {
  cwd: TermPath;
  blocks: Block[];
  nextId: number;
}

const BANNER: OutLine[] = [
  { type: "text", text: "Besley's Lab — four folders, one desk.", tone: "accent" },
  { type: "text", text: "Click a folder or type cd <folder>. Type help for the rest.", tone: "dim" },
];

function initialShell(tree: TermDir, cwd: TermPath): Shell {
  const dir = nodeAt(tree, cwd) as TermDir;
  return {
    cwd,
    nextId: 2,
    blocks: [
      { id: 0, prompt: null, command: "", lines: BANNER },
      { id: 1, prompt: formatPath(cwd), command: "ls", lines: listing(dir, cwd) },
    ],
  };
}

export default function Terminal({ tree, initialPath }: { tree: TermDir; initialPath: TermPath }) {
  const router = useRouter();
  const [view, setView] = useState<View>("console");
  const [shell, setShell] = useState<Shell>(() => initialShell(tree, initialPath));
  const [input, setInput] = useState("");
  const [history, setHistory] = useState<string[]>([]);
  const historyIdx = useRef<number | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Remembered choice first; otherwise small screens start in the List view.
  // (The server always renders the console, so this runs after hydration.)
  useEffect(() => {
    let stored: string | null = null;
    try {
      stored = localStorage.getItem(VIEW_KEY);
    } catch { /* private mode */ }
    if (stored === "console" || stored === "list") setView(stored);
    else if (window.matchMedia("(max-width: 640px)").matches) setView("list");
  }, []);

  function chooseView(next: View) {
    setView(next);
    try {
      localStorage.setItem(VIEW_KEY, next);
    } catch { /* private mode */ }
  }

  // Keep the newest output in view.
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [shell.blocks]);

  /** Run commands in order, echoing each one, then navigate if one opened a page. */
  function execute(commands: string[]) {
    let { cwd, blocks, nextId } = shell;
    let navigate: string | undefined;
    for (const command of commands) {
      const prompt = formatPath(cwd);
      const result = run(tree, cwd, command);
      blocks = result.clear ? [] : [...blocks, { id: nextId++, prompt, command, lines: result.lines }];
      cwd = result.cwd;
      navigate ??= result.navigate;
    }
    setShell({ cwd, blocks: blocks.slice(-MAX_BLOCKS), nextId });
    if (navigate) router.push(navigate);
  }

  function openFolder(path: TermPath) {
    execute([`cd ${formatPath(path)}`, "ls"]);
    inputRef.current?.focus({ preventScroll: true });
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") {
      e.preventDefault();
      const command = input.trim();
      if (command) setHistory((h) => [...h.filter((c) => c !== command), command].slice(-50));
      historyIdx.current = null;
      setInput("");
      execute([command]);
    } else if (e.key === "Tab") {
      if (!input.trim()) return; // let Tab move focus out of an empty prompt
      e.preventDefault();
      const c = complete(tree, shell.cwd, input);
      setInput(c.input);
      if (c.options.length) {
        const offer: OutLine = { type: "text", text: c.options.join("   "), tone: "dim" };
        setShell((s) => ({
          ...s,
          nextId: s.nextId + 1,
          blocks: [...s.blocks, { id: s.nextId, prompt: formatPath(s.cwd), command: input, lines: [offer] }].slice(-MAX_BLOCKS),
        }));
      }
    } else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      if (!history.length) return;
      e.preventDefault();
      const last = history.length - 1;
      const cur = historyIdx.current;
      const next = e.key === "ArrowUp" ? (cur === null ? last : Math.max(0, cur - 1)) : cur === null ? null : cur + 1;
      if (next === null || next > last) {
        historyIdx.current = null;
        setInput("");
      } else {
        historyIdx.current = next;
        setInput(history[next]);
      }
    } else if (e.key === "l" && e.ctrlKey) {
      e.preventDefault();
      execute(["clear"]);
    }
  }

  const crumbs = [[] as TermPath, ...shell.cwd.map((_, i) => shell.cwd.slice(0, i + 1))];

  return (
    <section className={styles.desk} aria-label="Terminal">
      <div className={styles.toolbar}>
        <div className={styles.viewSwitch} role="group" aria-label="View">
          <button
            type="button"
            className={styles.viewButton}
            aria-pressed={view === "console"}
            onClick={() => chooseView("console")}
          >
            Console
          </button>
          <button
            type="button"
            className={styles.viewButton}
            aria-pressed={view === "list"}
            onClick={() => chooseView("list")}
          >
            List
          </button>
        </div>
        {view === "console" && (
          <nav className={styles.crumbs} aria-label="Current folder">
            {crumbs.map((path, i) => {
              const last = i === crumbs.length - 1;
              const label = i === 0 ? "~" : path[path.length - 1];
              return (
                <span key={path.join("/") || "~"} className={styles.crumb}>
                  {i > 0 && <span className={styles.crumbSep} aria-hidden="true">/</span>}
                  {last ? (
                    <span aria-current="location">{label}</span>
                  ) : (
                    <button type="button" className={styles.crumbButton} onClick={() => openFolder(path)}>
                      {label}
                    </button>
                  )}
                </span>
              );
            })}
          </nav>
        )}
      </div>

      {view === "console" ? (
        <div className={styles.console}>
          <div
            ref={scrollRef}
            className={styles.scroll}
            role="log"
            aria-live="polite"
            aria-label="Terminal output"
            onClick={(e) => {
              // Clicking empty paper focuses the prompt, unless selecting text.
              if (e.target === e.currentTarget && !window.getSelection()?.toString()) inputRef.current?.focus();
            }}
          >
            {shell.blocks.map((block) => (
              <div key={block.id} className={styles.block}>
                {block.prompt !== null && (
                  <div className={styles.echo}>
                    <span className={styles.prompt}>{block.prompt} $</span> {block.command}
                  </div>
                )}
                {block.lines.map((line, i) =>
                  line.type === "text" ? (
                    <div key={i} className={line.tone ? styles[line.tone] : styles.text}>
                      {line.text}
                    </div>
                  ) : (
                    <Listing key={i} entries={line.entries} onFolder={openFolder} />
                  ),
                )}
              </div>
            ))}
          </div>
          <label className={styles.inputRow}>
            <span className={styles.prompt}>{formatPath(shell.cwd)} $</span>
            <span className="sr-only">Terminal command</span>
            <input
              ref={inputRef}
              className={styles.input}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={onKeyDown}
              autoComplete="off"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="go"
            />
          </label>
        </div>
      ) : (
        <ListView tree={tree} />
      )}

      <p className={styles.marginNote} aria-hidden="true">
        psst — Tab finishes names
      </p>
    </section>
  );
}

function Listing({ entries, onFolder }: { entries: ListEntry[]; onFolder: (path: TermPath) => void }) {
  return (
    <ul className={styles.listing}>
      {entries.map((e) => (
        <li key={e.path.join("/")} className={styles.entry}>
          {e.kind === "dir" ? (
            <button type="button" className={styles.dirName} onClick={() => onFolder(e.path)}>
              {e.name}/
            </button>
          ) : (
            <Link href={e.href!} className={styles.fileName}>
              {e.name}
            </Link>
          )}
          <span className={styles.entryTitle}>{e.title}</span>
        </li>
      ))}
    </ul>
  );
}

function ListView({ tree }: { tree: TermDir }) {
  const sections = listSections(tree);
  return (
    <div className={styles.list}>
      {sections.map((s) => (
        <section key={s.path.join("/")} className={styles.listSection} aria-labelledby={`ls-${s.path.join("-")}`}>
          <h2 id={`ls-${s.path.join("-")}`} className={styles.listHeading}>
            {s.trail.join(" / ")}
            <span className={styles.listPath}>{formatPath(s.path)}</span>
          </h2>
          {s.error ? (
            <p className={styles.error}>{s.error}</p>
          ) : s.files.length === 0 ? (
            <p className={styles.dim}>Nothing here yet.</p>
          ) : (
            <ul className={styles.listLinks}>
              {s.files.map((f) => (
                <li key={f.href}>
                  <Link href={f.href}>{f.title}</Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </div>
  );
}
