"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import GrubJar from "@/app/_components/eggs/GrubJar";
import { complete, displayPath, folderHref, listing, run, toCwd, type Cwd, type Out, type Row, type Tree } from "./engine";
import styles from "./terminal.module.css";

// The terminal's screen: scrollback, prompt, and the list view. What a command
// means is engine.ts's business; this only prints results and keeps the URL in
// step (?dir= for the folder, ?view=list for the list).

interface Block {
  id: number;
  cwd: Cwd;
  /** The command echoed above the output; absent for the greeting. */
  cmd?: string;
  out: Out[];
}

const MAX_BLOCKS = 60;

function screenHref(cwd: Cwd, list: boolean): string {
  if (!list) return folderHref(cwd);
  return cwd ? `${folderHref(cwd)}&view=list` : "/terminal?view=list";
}

export default function Terminal({ tree }: { tree: Tree }) {
  const router = useRouter();
  const params = useSearchParams();
  const urlDir = toCwd(tree, params.get("dir"));
  const isList = params.get("view") === "list";

  const [cwd, setCwd] = useState<Cwd>(urlDir);
  const [blocks, setBlocks] = useState<Block[]>(() => [
    {
      id: 0,
      cwd: urlDir,
      cmd: "ls",
      out: [
        ...listing(tree, urlDir),
        { kind: "text", text: "Click anything above, or type help for the commands.", tone: "dim" },
      ],
    },
  ]);
  const [input, setInput] = useState("");
  const [past, setPast] = useState<string[]>([]);
  const [recall, setRecall] = useState<number | null>(null);

  const cwdRef = useRef<Cwd>(urlDir);
  const nextId = useRef(1);
  const lastTab = useRef("");
  const screenRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  function print(block: Omit<Block, "id">) {
    const id = nextId.current++;
    setBlocks((all) => [...all, { ...block, id }].slice(-MAX_BLOCKS));
  }

  // Browser back/forward, and links to /terminal?dir=… from the header. Moves
  // made here update cwdRef first, so they don't print twice.
  useEffect(() => {
    if (urlDir === cwdRef.current) return;
    const from = cwdRef.current;
    cwdRef.current = urlDir;
    setCwd(urlDir);
    print({ cwd: from, cmd: `cd ${displayPath(urlDir)}`, out: listing(tree, urlDir) });
  }, [urlDir, tree]);

  // Typing should just work where there is a keyboard. On touch screens focus
  // would throw the on-screen keyboard over the listing, so leave it alone.
  useEffect(() => {
    if (!isList && window.matchMedia("(pointer: fine)").matches) inputRef.current?.focus({ preventScroll: true });
  }, [isList]);

  // Show the newest output from its first line. The browser clamps this to the
  // bottom when the output is short enough to fit.
  useEffect(() => {
    const screen = screenRef.current;
    const last = screen?.lastElementChild;
    if (screen && last instanceof HTMLElement && blocks.length > 1) screen.scrollTop = last.offsetTop;
  }, [blocks]);

  function exec(raw: string) {
    const from = cwdRef.current;
    const result = run(tree, from, raw);
    if (result.clear) setBlocks([]);
    else print({ cwd: from, cmd: raw.trim(), out: result.out });

    if (result.cwd !== from) {
      cwdRef.current = result.cwd;
      setCwd(result.cwd);
      window.history.pushState(null, "", folderHref(result.cwd));
    }
    if (result.list) router.push(screenHref(result.cwd, true));
    if (result.summon) window.dispatchEvent(new Event("bl:open-terminal"));
    if (result.open) router.push(result.open);
  }

  function submit() {
    const cmd = input.trim();
    setInput("");
    setRecall(null);
    if (!cmd) return;
    setPast((all) => (all[all.length - 1] === cmd ? all : [...all, cmd].slice(-50)));
    exec(cmd);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      if (!past.length) return;
      event.preventDefault();
      // Nothing is newer than what's being typed.
      if (event.key === "ArrowDown" && recall === null) return;
      const at = recall ?? past.length;
      const next = event.key === "ArrowUp" ? Math.max(0, at - 1) : at + 1;
      if (next >= past.length) {
        setRecall(null);
        setInput("");
      } else {
        setRecall(next);
        setInput(past[next]);
      }
      return;
    }
    if (event.key !== "Tab" || event.shiftKey || !input.trim()) return;
    // Only hold on to Tab when it does something. A second press with nothing
    // new to offer moves focus on, so keyboard users are never trapped.
    const { value, options } = complete(tree, cwd, input);
    if (value === input && (!options.length || lastTab.current === input)) return;
    event.preventDefault();
    lastTab.current = value;
    setInput(value);
    if (value === input) print({ cwd, cmd: input, out: [{ kind: "text", text: options.join("   ") }] });
  }

  function stepInto(event: MouseEvent, row: Row) {
    if (row.dir === undefined || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    exec(row.dir === "" ? "cd .." : cwdRef.current ? `cd ~/${row.dir}` : `cd ${row.dir}`);
  }

  return (
    <>
      <header className={styles.header}>
        <div>
          <p className={styles.eyebrow}>Blog · Lab · Games · Library</p>
          <h1 className={styles.title}>Terminal</h1>
        </div>
        <nav className={styles.views} aria-label="View">
          <Link href={screenHref(cwd, false)} scroll={false} className={styles.view} aria-current={isList ? undefined : "true"}>
            Terminal
          </Link>
          <Link href={screenHref(cwd, true)} scroll={false} className={styles.view} aria-current={isList ? "true" : undefined}>
            List
          </Link>
        </nav>
      </header>

      {isList ? (
        <div className={styles.columns}>
          {tree.map((folder) => (
            <section key={folder.name} className={styles.column} aria-labelledby={`list-${folder.name}`}>
              <h2 id={`list-${folder.name}`} className={styles.columnTitle}>{folder.title}</h2>
              <ul className={styles.columnList}>
                {folder.entries.map((entry) => (
                  <li key={entry.name}>
                    <Link href={entry.href}>{entry.title}</Link>
                  </li>
                ))}
              </ul>
              {folder.note && <p className={styles.columnNote}>{folder.note}</p>}
            </section>
          ))}
        </div>
      ) : (
        <section className={styles.console} aria-label="Terminal">
          <div className={styles.screen} ref={screenRef} role="log" aria-label="Output" tabIndex={0}>
            {blocks.map((block) => (
              <div key={block.id} className={styles.block}>
                {block.cmd && (
                  <p className={styles.echo}>
                    <Prompt cwd={block.cwd} /> {block.cmd}
                  </p>
                )}
                {block.out.map((out, i) =>
                  out.kind === "text" ? (
                    <p key={i} className={out.tone === "dim" ? styles.dim : out.tone === "error" ? styles.error : styles.text}>
                      {out.text}
                    </p>
                  ) : (
                    <ul key={i} className={styles.rows}>
                      {out.rows.map((row) => (
                        <li key={row.name}>
                          <Link href={row.href} className={styles.row} onClick={(event) => stepInto(event, row)}>
                            <span className={row.dir === undefined ? styles.file : styles.dir}>{row.name}</span>
                            <span className={styles.desc}>{row.desc}</span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  ),
                )}
              </div>
            ))}
          </div>
          <form
            className={styles.promptRow}
            onSubmit={(event) => {
              event.preventDefault();
              submit();
            }}
          >
            <label htmlFor="terminal-input">
              <Prompt cwd={cwd} />
              <span className="sr-only"> command</span>
            </label>
            <input
              id="terminal-input"
              ref={inputRef}
              className={styles.input}
              value={input}
              onChange={(event) => {
                setInput(event.target.value);
                setRecall(null);
                lastTab.current = "";
              }}
              onKeyDown={onKeyDown}
              placeholder="type a command"
              autoComplete="off"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="go"
              // EggEffects ignores keys typed into fields; this one opts back in,
              // since the prompt usually has focus and the code should still work.
              data-konami="listen"
            />
          </form>
        </section>
      )}

      {cwd === "blog" && !isList && <GrubJar />}
    </>
  );
}

function Prompt({ cwd }: { cwd: Cwd }) {
  return (
    <span className={styles.prompt}>
      <span className={styles.host}>visitor@besleys-lab:</span>
      {displayPath(cwd)}$
    </span>
  );
}
