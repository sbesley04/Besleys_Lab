import type { ButtonHTMLAttributes, CSSProperties, ReactNode } from "react";
import Icon from "@/app/_components/Icon";
import type { IconName } from "@/app/_components/icons";
import styles from "./play.module.css";

// The table every game is played on: a bar of options across the top, the board
// mounted in the middle of a mat, and a column of numbers and controls beside
// it. On a phone the column drops below. Use these pieces before writing new
// CSS, so that a player who knows one game knows where things are in the next.
//
//   <Play>
//     <Bar><Choice …/><Button icon="again">New game</Button></Bar>
//     <Mat caption="Fernery, from Haeckel, 1904">
//       <Plate>…the board… {over && <Veil title="Game over">…</Veil>}</Plate>
//     </Mat>
//     <Side><Ledger rows={[["Score", 120]]} /> …</Side>
//   </Play>

export function Play({ children }: { children: ReactNode }) {
  return <div className={styles.play}>{children}</div>;
}

export function Bar({ children }: { children: ReactNode }) {
  return <div className={styles.bar}>{children}</div>;
}

/** The surface the board sits on. `wide` is for boards that want all of it. */
export function Mat({ children, caption, wide = false, felt = false, style }: {
  children: ReactNode; caption?: ReactNode; wide?: boolean; felt?: boolean; style?: CSSProperties;
}) {
  return (
    <figure className={`${styles.mat} ${wide ? styles.wide : ""}`} data-felt={felt || undefined} style={style}>
      {children}
      {caption && <figcaption className={styles.caption}>{caption}</figcaption>}
    </figure>
  );
}

/** A mounted board: a thin frame that <Veil> can cover. */
export function Plate({ children }: { children: ReactNode }) {
  return <div className={styles.plate}>{children}</div>;
}

/** Covers the board before, between, and after games. */
export function Veil({ title, note, children }: { title: string; note?: ReactNode; children?: ReactNode }) {
  return (
    <div className={styles.veil} role="status">
      <h2>{title}</h2>
      {note && <p>{note}</p>}
      {children && <div className={styles.veilActions}>{children}</div>}
    </div>
  );
}

/** On a phone the column is below the board, out of sight. What you need to
 *  press while you look at the board can go here, last in the mat, and it stays
 *  at the bottom of the screen. The first child is the line of text. */
export function Dock({ children }: { children: ReactNode }) {
  return <div className={styles.dock} data-dock>{children}</div>;
}

export function Side({ children }: { children: ReactNode }) {
  return <aside className={styles.side}>{children}</aside>;
}

export function Panel({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className={styles.panel}>
      {title && <h2 className={styles.panelTitle}>{title}</h2>}
      {children}
    </section>
  );
}

/** Numbers the way an account book sets them: label, dots, figure. */
export function Ledger({ rows }: { rows: (readonly [label: ReactNode, value: ReactNode] | false | null | undefined)[] }) {
  return (
    <dl className={styles.ledger}>
      {rows.map((row, i) => row && <div key={i}><dt>{row[0]}</dt><dd>{row[1]}</dd></div>)}
    </dl>
  );
}

export function Button({ kind = "plain", icon, children, className = "", ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & {
  /** `primary` is the one thing to press; `quiet` has no border. */
  kind?: "primary" | "plain" | "quiet";
  icon?: IconName;
}) {
  return (
    <button type="button" className={`${styles.button} ${styles[kind]} ${className}`} {...rest}>
      {icon && <Icon name={icon} />}
      {children}
    </button>
  );
}

/** Pick one of a few. Say what they are with `label`; `show` prints it too. */
export function Choice<T extends string | number>({ label, show = false, options, value, onChange, disabled }: {
  label: string;
  show?: boolean;
  options: readonly { value: T; label: ReactNode; title?: string }[];
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
}) {
  return (
    <div className={styles.choice}>
      {show && <span aria-hidden>{label}</span>}
      <div role="group" aria-label={label}>
        {options.map((o) => (
          <button key={o.value} type="button" aria-pressed={o.value === value} title={o.title} disabled={disabled} onClick={() => onChange(o.value)}>
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** A dial from `min` to `max`. `show` is what to print for the value. */
export function Slider({ label, value, show = String(value), min, max, step, onChange, disabled }: {
  label: string; value: number; show?: string; min: number; max: number; step: number; onChange: (n: number) => void; disabled?: boolean;
}) {
  return (
    <label className={styles.slider}>
      <span>{label}</span><b>{show}</b>
      <input type="range" min={min} max={max} step={step} value={value} aria-valuetext={show} disabled={disabled} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}

/** A bar that fills. `value` runs from 0 to 1. */
export function Meter({ label, value, tone }: { label: string; value: number; tone?: "danger" }) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
  return (
    <div className={styles.meter} data-tone={tone} role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
      <span style={{ transform: `scaleX(${pct / 100})` }} />
    </div>
  );
}

/** Buttons for thumbs. Hidden from anyone with a mouse. */
export function TouchKeys({ children, label }: { children: ReactNode; label: string }) {
  return <div className={styles.touch} role="group" aria-label={label}>{children}</div>;
}

const ARROWS = [["up", "↑"], ["left", "←"], ["down", "↓"], ["right", "→"]] as const;

/** Four arrows, for steering without a keyboard. */
export function Pad({ label, verb, onPress, disabled }: {
  label: string; verb: string; onPress: (dir: "up" | "down" | "left" | "right") => void; disabled?: boolean;
}) {
  return (
    <div className={`${styles.touch} ${styles.pad}`} role="group" aria-label={label}>
      {ARROWS.map(([dir, arrow]) => (
        // On the way down, not on release: steering can't wait for a click.
        <Button key={dir} style={{ gridArea: dir }} aria-label={`${verb} ${dir}`} disabled={disabled}
          onPointerDown={(e) => { e.preventDefault(); onPress(dir); }}
          onClick={(e) => { if (e.detail === 0) onPress(dir); }}>
          {arrow}
        </Button>
      ))}
    </div>
  );
}

/** Scroll the mat into view if part of it is off the screen. Call it when a
 *  game starts that you can't look away from. */
export function bringUp(inside: Element | null) {
  const mat = inside?.closest("figure");
  if (!mat) return;
  const { top, bottom, height } = mat.getBoundingClientRect();
  if (top >= 0 && bottom <= innerHeight) return;
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  mat.scrollIntoView({ block: height > innerHeight ? "start" : "center", behavior: calm ? "auto" : "smooth" });
}

/** Minutes and seconds, as on a stopwatch; tenths under a minute if asked. */
export function clock(ms: number, tenths = false): string {
  const s = Math.max(0, ms) / 1000;
  const whole = Math.floor(s);
  const end = `${String(whole % 60).padStart(2, "0")}${tenths ? `.${Math.floor((s * 10) % 10)}` : ""}`;
  return `${Math.floor(whole / 60)}:${end}`;
}
