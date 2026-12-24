import styles from "./room.module.css";
import { Box } from "./furniture";
import { FLOOR, P, flat, front, pts } from "./perspective";

// The things you can buy for the room (lib/prizes.ts), drawn in place. Each is
// only mounted once it's owned.

export function NeonSign({ text }: { text: string }) {
  // Long messages squeeze up; short ones are left alone.
  const tight = text.length > 8 ? { textLength: 270, lengthAdjust: "spacingAndGlyphs" as const } : {};
  return (
    <g className={styles.neon}>
      <text className={styles.neonHalo} x="604" y="262" textAnchor="middle" {...tight}>{text}</text>
      <text className={styles.neonText} x="604" y="262" textAnchor="middle" {...tight}>{text}</text>
      <path className={styles.neonTube} d="M500 282H708" />
      <path className={styles.line} d="M520 282V300M688 282V300" />
    </g>
  );
}

export function DiscoBall() {
  const [x, y, r] = [1064, 112, 36];
  return (
    <g>
      <path className={styles.stem} d={`M${x} 0V${y - r}`} />
      <circle className={styles.metal} cx={x} cy={y} r={r} />
      <g className={styles.mirrors}>
        {[-24, -12, 0, 12, 24].map((d) => <path key={d} d={`M${x - Math.sqrt(r * r - d * d)} ${y + d}H${x + Math.sqrt(r * r - d * d)}`} />)}
        {[8, 18, 28].map((rx) => <ellipse key={rx} cx={x} cy={y} rx={rx} ry={r} />)}
      </g>
      <circle className={`${styles.tint} ${styles.volume}`} cx={x} cy={y} r={r} />
      <path className={styles.gleam} d={`M${x - 15} ${y - 24}l4 9 9 4-9 4-4 9-4-9-9-4 9-4Z`} />
    </g>
  );
}

const SCHOOL: [x: number, y: number, size: number, tone: 1 | 2 | 3, flip: 1 | -1][] = [
  [26, 34, 1.25, 1, 1], [56, 22, 0.8, 2, -1], [62, 48, 0.9, 3, 1], [18, 56, 0.7, 2, 1], [44, 38, 0.7, 3, -1], [70, 32, 0.7, 1, -1],
  [34, 16, 0.6, 3, 1], [50, 60, 0.65, 1, -1], [12, 20, 0.6, 2, 1], [72, 60, 0.55, 2, -1], [38, 50, 0.55, 1, 1], [60, 12, 0.5, 3, -1], [24, 46, 0.5, 3, 1], [48, 28, 0.5, 2, 1],
];

/** The bladderfish it came with, and one more for every different game won. */
export function Aquarium({ fish }: { fish: number }) {
  const [x, y] = P(248, 66, 1.09);
  return (
    <g>
      <Box X={[248, 326]} Y={[140, FLOOR]} k={[1.01, 1.09]} className={styles.woodDark} />
      <polygon className={styles.wood} points={front(255, 319, 150, 228, 1.09)} />
      <Box X={[248, 326]} Y={[66, 140]} k={[1.01, 1.09]} className={styles.tank} shade={false} />
      <polygon className={styles.water} points={pts(P(248, 74, 1.09), P(326, 74, 1.09), P(326, 140, 1.09), P(248, 140, 1.09))} />
      <g transform={`translate(${x} ${y})`}>
        <path className={styles.gravel} d="M0 81v-8q20-7 42-3t43 1v10Z" />
        <path className={styles.weed} d="M10 74q-7-15 1-27t0-22M18 74q6-12 0-24M74 73q-7-13 1-26t-1-18" />
        {SCHOOL.slice(0, fish).map(([fx, fy, size, tone, flip]) => (
          <g key={`${fx}-${fy}`} transform={`translate(${fx} ${fy}) scale(${size * flip} ${size})`}>
            <g className={styles.swim} style={{ animationDelay: `${-fx / 9}s` }}>
              <path className={styles[["", "fishA", "fishB", "fishC"][tone]]} d="M-9 0q8-9 17 0l5-5v10l-5-5q-9 9-17 0Z" />
              <circle className={styles.dot} cx="-4" cy="-1" r="1.2" />
            </g>
          </g>
        ))}
      </g>
      <polygon className={`${styles.tint} ${styles.glassGleam}`} points={pts(P(248, 66, 1.09), P(290, 66, 1.09), P(248, 128, 1.09))} />
    </g>
  );
}

export function Jukebox() {
  return (
    <g>
      <g className={styles.tint}><ellipse className={styles.shadow} cx="1206" cy="694" rx="62" ry="9" /></g>
      <path className={styles.red} d="M1158 688l-14-8V552q0-52 36-66l22 0Z" />
      <path className={styles.shade} d="M1158 688l-14-8V552q0-52 36-66l22 0Z" />
      <path className={styles.red} d="M1156 692V560q0-76 50-76t50 76v132Z" />
      <path className={styles.volume} d="M1156 692V560q0-76 50-76t50 76v132Z" />
      <path className={styles.jukeTube} d="M1164 690V562q0-69 42-69t42 69v128" />
      <path className={styles.dark} d="M1174 596v-32q0-56 32-56t32 56v32Z" />
      {/* the record that's on */}
      <ellipse className={styles.record} cx="1206" cy="572" rx="25" ry="17" />
      <ellipse className={styles.red} cx="1206" cy="572" rx="8" ry="5.5" />
      <path className={styles.stem} d="M1230 538l-12 24" />
      <rect className={styles.cream} x="1172" y="602" width="68" height="24" rx="2" />
      <path className={styles.line} d="M1178 610h24M1178 617h24M1210 610h24M1210 617h24" />
      <path className={styles.brass} d="M1174 636h64v44h-64Z" />
      <path className={styles.grille} d="M1182 636v44M1190 636v44M1198 636v44M1206 636v44M1214 636v44M1222 636v44M1230 636v44" />
    </g>
  );
}

/** A Turkey carpet, laid under the table before the table arrives. */
export function Rug() {
  const at = (inset: number) => flat(-344 + inset, -20 - inset, FLOOR, 1.72 + inset / 130, 2.44 - inset / 85);
  return (
    <g>
      <polygon className={styles.rugBorder} points={at(0)} />
      <polygon className={styles.rugBand} points={at(8)} />
      <polygon className={styles.red} points={at(22)} />
      <polygon className={styles.rugLine} points={at(28)} />
      <g className={styles.rugFringe}>
        {Array.from({ length: 28 }, (_, i) => {
          const X = -340 + i * 11.7;
          const [ax, ay] = P(X, FLOOR, 2.44);
          return <path key={i} d={`M${ax} ${ay}l-1 9`} />;
        })}
      </g>
    </g>
  );
}
