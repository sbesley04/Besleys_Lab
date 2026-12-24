import Image from "next/image";
import styles from "../library.module.css";
import { DECOR_LABELS, type DecorKind } from "@/lib/library";

// What stands on the shelves between the books. The potted plants are cut from
// hand-coloured plates in "Beautiful Leaved Plants" (1864); the cactus and the
// instruments are drawn here in the same ink and wash. Credits for the plates
// are in lib/artCredits.ts.
//
// The colours below are the artwork's own paint, not the site's palette.

export function Bookend({ side }: { side: "left" | "right" }) {
  return (
    <span
      aria-hidden
      className={`${styles.bookend} ${side === "left" ? styles.bookendLeft : styles.bookendRight}`}
    />
  );
}

/** Kind → plate, with the size it stands on the shelf. */
const PLATES: Partial<Record<DecorKind, { w: number; h: number }>> = {
  "snake-plant": { w: 100, h: 189 },
  pothos: { w: 132, h: 171 },
  bonsai: { w: 121, h: 159 },
  monstera: { w: 121, h: 192 },
  fern: { w: 118, h: 193 },
  "hanging-philodendron": { w: 113, h: 193 },
};

const INK = "#33271d";
const line = { fill: "none", stroke: INK, strokeWidth: 1.3, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const fine = { ...line, strokeWidth: 0.8, opacity: 0.6 } as const;

/** A clay pot with the shade side hatched. */
function Pot({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  const foot = w * 0.14;
  return (
    <g>
      <path d={`M${x + 3} ${y + 8}L${x + foot} ${y + h}H${x + w - foot}L${x + w - 3} ${y + 8}Z`} fill="#b5673f" />
      <path d={`M${x + w * 0.62} ${y + 8}L${x + w * 0.6} ${y + h}H${x + w - foot}L${x + w - 3} ${y + 8}Z`} fill="#8f4a2b" opacity="0.7" />
      <rect x={x} y={y} width={w} height="9" rx="1.5" fill="#c67a4e" />
      <path d={`M${x + 3} ${y + 9}L${x + foot} ${y + h}H${x + w - foot}L${x + w - 3} ${y + 9}`} {...line} />
      <rect x={x} y={y} width={w} height="9" rx="1.5" {...line} />
      <path d={`M${x + 5} ${y + 12}H${x + w - 5}M${x + w * 0.7} ${y + 17}l6 -2M${x + w * 0.69} ${y + 22}l6.5 -2M${x + w * 0.68} ${y + 27}l6 -2`} {...fine} />
    </g>
  );
}

function Cactus() {
  return (
    <svg aria-hidden className={styles.decor} width="74" height="124" viewBox="0 0 74 124">
      <Pot x={14} y={84} w={46} h={38} />
      <path d="M24 85C17 74 16 52 23 38 28 29 46 29 51 38 58 52 57 74 50 85Z" fill="#7d9159" />
      <path d="M41 32c9 3 14 14 14 28 0 10-2 19-5 25H40c5-14 6-38 1-53Z" fill="#54683f" opacity="0.75" />
      <path d="M24 85C17 74 16 52 23 38 28 29 46 29 51 38 58 52 57 74 50 85" {...line} />
      <path d="M31 85C27 70 27 47 32 33M37 85V31M43 85c4-15 4-38-1-52" {...fine} />
      <path d="M20 50l-4-2M20 50l-4 2M19 62l-4-2M19 62l-4 2M21 74l-4-1M55 50l4-2M55 50l4 2M55.5 62l4-2M55.5 62l4 2M53 74l4-1M30 44l-2-3M30 44l2-3M29 57l-2-3M29 57l2-3M29.5 70l-2-3M29.5 70l2-3M44 44l-2-3M44 44l2-3M45 57l-2-3M45 57l2-3M45 70l-2-3M45 70l2-3M37 50l-2-3M37 50l2-3M37 64l-2-3M37 64l2-3M37 78l-2-3M37 78l2-3" {...line} strokeWidth="0.9" />
      <path d="M37 31C28 28 26 20 28 14c4 1 6 4 7 8-1-6 0-10 3-13 3 3 4 8 3 13 1-4 3-7 7-8 2 7-1 14-11 17Z" fill="#c9656b" fillOpacity="0.9" stroke={INK} strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M37 29v-9M33 27l-2-6M41 27l2-6" {...fine} />
    </svg>
  );
}

/** Rings, a small earth, and a turned stand. */
function Armillary() {
  const brass = "#c39a4a";
  const ring = (d: string, width = 4.6) => (
    <>
      <path d={d} fill="none" stroke={INK} strokeWidth={width + 2} />
      <path d={d} fill="none" stroke={brass} strokeWidth={width} />
      <path d={d} fill="none" stroke="#ecd596" strokeWidth="1" opacity="0.8" transform="translate(-0.8 -0.8)" />
    </>
  );
  return (
    <svg aria-hidden className={styles.decor} width="126" height="190" viewBox="0 0 126 190">
      {/* the stand */}
      <path d="M59 122h8l1 14 5 4-4 5 1 18 4 6H52l4-6 1-18-4-5 5-4Z" fill={brass} stroke={INK} strokeWidth="1.3" strokeLinejoin="round" />
      <path d="M36 187c0-9 9-17 27-18 18 1 27 9 27 18Z" fill={brass} stroke={INK} strokeWidth="1.3" strokeLinejoin="round" />
      <path d="M66 123l1 13M68 146l1 17M72 172c8 2 13 7 14 14H74c1-6 0-10-2-14Z" fill="#8a6527" stroke="none" opacity="0.65" />
      <path d="M53 140h20M54 145h18M43 178c12-4 28-4 40 0" {...fine} />
      {/* far halves of the rings */}
      <path d="M11 72C11 61 34 52 63 52s52 9 52 20" fill="none" stroke={INK} strokeWidth="5.6" />
      <path d="M11 72C11 61 34 52 63 52s52 9 52 20" fill="none" stroke="#8f6c2e" strokeWidth="3.8" />
      {/* the earth */}
      <circle cx="63" cy="72" r="13" fill="#7f9aa0" />
      <path d="M55 63c5-1 9 1 8 5s-6 3-7 7-5 0-5-4 1-7 4-8ZM67 74c4-1 7 1 6 5s-5 5-7 3-2-7 1-8Z" fill="#8a9458" />
      <path d="M66 59.5a13 13 0 0 1 0 25c5-7 5-18 0-25Z" fill={INK} opacity="0.28" />
      <circle cx="63" cy="72" r="13" {...line} />
      <path d="M50 72c8 4 18 4 26 0M63 59c-5 8-5 18 0 26" {...fine} />
      <path d="M31 22 95 122" {...line} strokeWidth="1.8" />
      {/* the rings */}
      {ring("M63 20a52 52 0 1 0 .1 0Z")}
      {ring("M63 20c17 0 26 23 26 52s-9 52-26 52-26-23-26-52 9-52 26-52Z", 2.6)}
      {ring("M22 103C31 113 62 96 84 74S112 32 103 40", 2.8)}
      {ring("M11 72c0 11 23 20 52 20s52-9 52-20", 3.8)}
      <path d="M20 81l1.5-4M31 86l1-4M44 89.5l.7-4M57 91.5v-4M70 91.5v-4M83 89.5l-.7-4M95 86l-1-4M106 81l-1.5-4" {...line} strokeWidth="0.9" />
      <circle cx="63" cy="16" r="4" fill={brass} stroke={INK} strokeWidth="1.3" />
    </svg>
  );
}

/** An enamel mug of pens, a pencil, a brush, and a steel rule. */
function PenMug() {
  return (
    <svg aria-hidden className={styles.decor} width="112" height="150" viewBox="0 0 112 150">
      {/* rule */}
      <path d="M59 88 68 8l12 1.5L71 90Z" fill="#b9bab0" stroke={INK} strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M67.5 16l5 .6M66.7 23l3 .4M65.9 30l5 .6M65.1 37l3 .4M64.3 44l5 .6M63.5 51l3 .4M62.7 58l5 .6M61.9 65l3 .4M61.1 72l5 .6" {...line} strokeWidth="0.8" />
      {/* pencil */}
      <path d="M41 88 26 25l4-11 7 8.5L52 88Z" fill="#d9a83f" stroke={INK} strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M26 25l4-11 7 8.5-3.5 1.3-3.2-.2Z" fill="#ecd3a4" stroke={INK} strokeWidth="1" strokeLinejoin="round" />
      <path d="M28.7 17.6 30 14l2.3 2.8Z" fill={INK} />
      <path d="M30.5 24.5 45.5 88" {...fine} />
      {/* brush */}
      <path d="M24 88 16 46l5-1L32 88Z" fill="#7c4a2c" stroke={INK} strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M15.3 46 13.7 36l6.5-1.3 1.7 10Z" fill="#b8b3a4" stroke={INK} strokeWidth="1.1" strokeLinejoin="round" />
      <path d="M13.7 36C10 27 12 20 13 14c5 6 8 12 7.2 20.7Z" fill="#4a3a2d" stroke={INK} strokeWidth="1.1" strokeLinejoin="round" />
      {/* dip pen */}
      <path d="M52 88 54 34l5 .2L59 88Z" fill="#7a2f2a" stroke={INK} strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M54 34c-1-8 0-14 3-20 2 6 3 12 2 20.2Z" fill="#b8b3a4" stroke={INK} strokeWidth="1.1" strokeLinejoin="round" />
      <path d="M56.7 17v9" {...line} strokeWidth="0.8" />
      {/* mug */}
      <path d="M83 98c17-4 22 6 18 18-3 9-11 14-20 13" fill="none" stroke={INK} strokeWidth="8" strokeLinecap="round" />
      <path d="M83 98c17-4 22 6 18 18-3 9-11 14-20 13" fill="none" stroke="#e8e2d0" strokeWidth="5.4" strokeLinecap="round" />
      <path d="M13 82h72l-2 60c0 4-3 6-7 6H22c-4 0-7-2-7-6Z" fill="#ece6d6" />
      <path d="M62 82h23l-2 60c0 4-3 6-7 6H60c4-20 4-44 2-66Z" fill="#a89f89" opacity="0.55" />
      <path d="M13 82h72l-2 60c0 4-3 6-7 6H22c-4 0-7-2-7-6Z" {...line} />
      <rect x="10.5" y="79" width="77" height="6" rx="3" fill="#2f4a63" stroke={INK} strokeWidth="1.2" />
      <path d="M69 95l9-2M69 102l9-2M69 109l9-2M69 116l9-2M68 123l9-2M67 130l9-2M66 137l9-2" {...fine} />
      <path d="M24 137c-1-1-1-6 2-7s6 2 5 5-4 4-7 2Z" fill={INK} opacity="0.8" />
    </svg>
  );
}

/** A storm lantern, lit, with a sprig of eucalyptus leaning on it. */
function LanternStems() {
  const leaves = [[92, 156, -30], [110, 143, 28], [88, 134, -34], [108, 120, 30], [87, 111, -36], [106, 97, 32], [88, 88, -34], [104, 75, 34], [90, 67, -28]];
  return (
    <svg aria-hidden className={styles.decor} width="126" height="190" viewBox="0 0 126 190">
      <path d="M96 188C104 150 96 110 97 58" {...line} strokeWidth="1.8" stroke="#4d5a3a" />
      {leaves.map(([x, y, turn], i) => (
        <g key={y} transform={`rotate(${turn} ${x} ${y})`}>
          <ellipse cx={x} cy={y} rx={12 - i * 0.6} ry={7 - i * 0.3} fill={i % 2 ? "#8ea088" : "#73886e"} stroke={INK} strokeWidth="1" />
          <path d={`M${x - 9 + i * 0.5} ${y}h${18 - i}`} {...fine} />
        </g>
      ))}
      {/* the bail */}
      <path d="M21 88C8 40 24 12 46 12s38 28 25 76" {...line} strokeWidth="2.2" />
      {/* cap and chimney */}
      <path d="M36 32h20l4 14H32Z" fill="#7d3a2c" stroke={INK} strokeWidth="1.3" strokeLinejoin="round" />
      <path d="M30 46h32l5 14H25Z" fill="#96493a" stroke={INK} strokeWidth="1.3" strokeLinejoin="round" />
      <path d="M50 33l3 12M54 47l5 12M49 47l2 12" {...fine} />
      {/* globe */}
      <path d="M29 60h34c10 14 11 42 2 64H27C18 102 19 74 29 60Z" fill="#f3dfa2" fillOpacity="0.78" />
      <ellipse cx="46" cy="100" rx="15" ry="20" fill="#f9efc6" />
      <path d="M46 78c8 11 10 17 7 25-2 6-12 6-14 0-3-8-1-14 7-25Z" fill="#e39a3b" stroke="#a65a22" strokeWidth="1" />
      <path d="M46 91c3 5 4 8 3 12-1 3-5 3-6 0-1-4 0-7 3-12Z" fill="#fbe9ab" />
      <path d="M41 109h10v15H41Z" fill="#8a6a3a" stroke={INK} strokeWidth="1" />
      <path d="M29 60h34c10 14 11 42 2 64H27C18 102 19 74 29 60Z" {...line} />
      <path d="M31 68c-5 12-5 30-2 45" fill="none" stroke="#fffaf0" strokeWidth="2.2" strokeLinecap="round" opacity="0.9" />
      <path d="M20 92h52M24 74h44M23 110h46" {...line} strokeWidth="1" opacity="0.8" />
      {/* side tubes and tank */}
      <path d="M21 58c-6 24-6 48-1 76M71 58c6 24 6 48 1 76" {...line} strokeWidth="5" />
      <path d="M21 58c-6 24-6 48-1 76M71 58c6 24 6 48 1 76" fill="none" stroke="#96493a" strokeWidth="2.8" strokeLinecap="round" />
      <path d="M24 124h44l3 12H21Z" fill="#7d3a2c" stroke={INK} strokeWidth="1.3" strokeLinejoin="round" />
      <path d="M12 142c0-4 4-7 9-7h50c5 0 9 3 9 7l4 40c0 4-3 6-7 6H15c-4 0-7-2-7-6Z" fill="#96493a" />
      <path d="M57 135h14c5 0 9 3 9 7l4 40c0 4-3 6-7 6H56c4-16 4-36 1-53Z" fill="#6b2f23" opacity="0.7" />
      <path d="M12 142c0-4 4-7 9-7h50c5 0 9 3 9 7l4 40c0 4-3 6-7 6H15c-4 0-7-2-7-6Z" {...line} />
      <path d="M11 152h70M9 178h74M64 158l12-2M65 164l12-2M65 170l12-2" {...fine} />
      <circle cx="26" cy="145" r="4.5" fill="#c39a4a" stroke={INK} strokeWidth="1.2" />
    </svg>
  );
}

/** Whatever stands on a shelf, by its stored kind. The kinds are names from the
 *  database and predate the plates, so a "monstera" is now a caladium. */
export function Decor({ kind }: { kind: DecorKind | string }) {
  switch (kind) {
    case "cactus":
      return <Cactus />;
    case "armillary":
      return <Armillary />;
    case "pen-mug":
      return <PenMug />;
    case "lantern-stems":
      return <LanternStems />;
    case "calvin-hobbes-bookends":
      return (
        <Image
          className={`${styles.decor} ${styles.calvinHobbesBookends}`}
          src="/artifacts/calvin-hobbes-bookends.png"
          alt=""
          aria-hidden="true"
          width={800}
          height={500}
        />
      );
  }
  const plate = PLATES[kind as DecorKind];
  if (!plate) return null;
  return (
    <Image
      className={styles.decor}
      src={`/plants/${kind}.webp`}
      width={plate.w}
      height={plate.h}
      alt=""
      title={DECOR_LABELS[kind as DecorKind]}
    />
  );
}
