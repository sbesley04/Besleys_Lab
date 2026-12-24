import type { CSSProperties } from "react";
import type { Phenotype } from "./engine";
import styles from "./garden.module.css";

// One plant, drawn the way a seed catalog would: a stem to scale, broad leaves
// if it needs water and thick narrow ones if it doesn't, and every petal there.

const GROUND = 168;
const BROAD = "M0 0C6-13 22-19 38-13 27-1 13 4 0 0Z";
const THICK = "M0 0C3-10 13-19 25-24 25-14 14-2 0 0Z";
const PETAL = "M0-4C-9-9-11-22-4.5-29-2-31.500 0-29 0-28 0-29 2-31.500 4.500-29 11-22 9-9 0-4Z";

/** Small lasting differences between plants, so a bed doesn't look stamped. */
const wobble = (id: number, k: number) => (((id * 73 + k * 151) % 97) / 97 - 0.5) * 2;

export default function Flower({ look, id }: { look: Phenotype; id: number }) {
  const stem = 34 + ((look.height - 0.75) / 1.4) * 82;
  const lean = wobble(id, 1) * 7;
  const [hx, hy] = [60 + lean, GROUND - stem];
  const leaves = 1 + Math.round(((look.height - 0.75) / 1.4) * 3);
  return (
    <svg viewBox="0 0 120 180" className={styles.flower} data-color={look.color} aria-hidden>
      <path className={styles.soil} d={`M22 ${GROUND}q38-7 76 0`} />
      <path className={styles.stem} d={`M60 ${GROUND}C${60 - lean} ${GROUND - stem * 0.4} ${hx - lean * 0.4} ${GROUND - stem * 0.7} ${hx} ${hy}`} />
      {Array.from({ length: leaves }, (_, i) => {
        const t = 0.14 + (i / leaves) * 0.62;
        const side = i % 2 ? -1 : 1;
        return (
          <g key={i} transform={`translate(${60 + lean * (t * t) - lean * t * (1 - t) * 0.8} ${GROUND - stem * t}) scale(${side * (1 - t * 0.35)} ${1 - t * 0.35}) rotate(${wobble(id, i + 3) * 9})`}>
            <path className={look.drought ? styles.thick : styles.leaf} d={look.drought ? THICK : BROAD} />
            <path className={styles.vein} d={look.drought ? "M2-2C9-9 16-16 22-21" : "M1-1C12-9 24-13 35-12.500"} />
          </g>
        );
      })}
      <g transform={`translate(${hx} ${hy}) rotate(${wobble(id, 9) * 18})`}>
        {Array.from({ length: look.petals }, (_, i) => (
          <g key={i} transform={`rotate(${(360 * i) / look.petals})`} style={{ "--i": i } as CSSProperties}>
            <path className={styles.petal} d={PETAL} />
            <path className={styles.vein} d="M0-9V-25M-2.500-10C-4-16-5-20-4.500-25M2.500-10C4-16 5-20 4.500-25" />
          </g>
        ))}
        <circle className={styles.eye} r="6" />
        {Array.from({ length: 9 }, (_, i) => <circle key={i} className={styles.dot} cx={Math.cos(i * 2.4) * Math.sqrt(i) * 1.55} cy={Math.sin(i * 2.4) * Math.sqrt(i) * 1.55} r="0.8" />)}
      </g>
    </svg>
  );
}
