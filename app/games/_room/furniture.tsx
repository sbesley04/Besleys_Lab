import type { ReactNode } from "react";
import Icon from "@/app/_components/Icon";
import type { IconName } from "@/app/_components/icons";
import { deckBack, deckSheet } from "@/lib/decks";
import { PRIZES } from "@/lib/prizes";
import styles from "./room.module.css";
import { FLOOR, P, WALL, along, flat, front, lay, pts, side, type Pt } from "./perspective";

// The furniture that's always in the room. Anything square-cornered is placed
// in room space and projected (perspective.ts); round things are drawn where
// they stand.

/** A turned or bent stick: an ink outline with wood inside it. */
export function Rod({ d, w, className = styles.wood }: { d: string; w: number; className?: string }) {
  return (
    <g className={styles.rod}>
      <path d={d} className={styles.rodInk} style={{ strokeWidth: w + 2.6 }} />
      <path d={d} className={className} style={{ strokeWidth: w }} />
    </g>
  );
}

/** A box standing in the room: the faces we can see from where we are. */
export function Box({ X, Y, k, className, shade = true }: {
  X: [number, number]; Y: [top: number, bottom: number]; k: [back: number, front: number]; className: string; shade?: boolean;
}) {
  const near = X[0] > 0 ? X[0] : X[1];
  const across = X[0] > 0 || X[1] < 0 ? side(near, Y[0], Y[1], k[0], k[1]) : null;
  return (
    <g>
      {across && <polygon className={className} points={across} />}
      {across && shade && <polygon className={styles.shade} points={across} />}
      {Y[0] > 0 && <polygon className={`${className} ${styles.lit}`} points={flat(X[0], X[1], Y[0], k[0], k[1])} />}
      {Y[1] < 0 && <polygon className={className} points={flat(X[0], X[1], Y[1], k[0], k[1])} />}
      <polygon className={className} points={front(X[0], X[1], Y[0], Y[1], k[1])} />
    </g>
  );
}

const Shadow = (p: { cx: number; cy: number; rx: number; ry: number }) => (
  <g className={styles.tint}><ellipse className={styles.shadow} {...p} /><ellipse fill="url(#room-hatch)" {...p} rx={p.rx * 0.9} ry={p.ry * 0.8} /></g>
);

// --- arcade cabinets ------------------------------------------------------------

const CAB_W = 114;
/** The side of a cabinet from top to floor, as [Y, k]: hood, screen, shelf, door. */
const CAB_SIDE: [number, number][] = [[-76, 1.12], [-38, 1.12], [-31, 1.06], [50, 1.03], [73, 1.2], [90, 1.2], [99, 1.12], [FLOOR, 1.12]];

export function ArcadeCabinet({ X, body, name, best, screen }: {
  X: number; body: "cabA" | "cabB"; name: string; best?: number; screen: "blocks" | "snake";
}) {
  const [L, R] = [X, X + CAB_W];
  const paint = styles[body];
  const face = (i: number, inset = 0) => {
    const [[Y0, k0], [Y1, k1]] = [CAB_SIDE[i], CAB_SIDE[i + 1]];
    return [P(L + inset, Y0, k0), P(R - inset, Y0, k0), P(R - inset, Y1, k1), P(L + inset, Y1, k1)] as const;
  };
  const on = (i: number, inset: number, w: number, h: number) => {
    const [tl, tr, , bl] = face(i, inset);
    return lay(tl, tr, bl, w, h);
  };
  const profile = pts(P(R, CAB_SIDE[0][0], 1), ...CAB_SIDE.map(([Y, k]) => P(R, Y, k)), P(R, FLOOR, 1));
  const [fx] = P((L + R) / 2, 0, 1.12);

  return (
    <g>
      <Shadow cx={fx + 8} cy={670} rx={82} ry={9} />
      <polygon className={paint} points={profile} />
      <polygon className={styles.shade} points={profile} />

      <polygon className={styles.dark} points={pts(...face(1))} />
      <polygon className={paint} points={pts(...face(0))} />
      <g transform={on(0, 6, 116, 42)}>
        <rect className={styles.marquee} x="0" y="5" width="116" height="32" rx="2" />
        <text className={styles.marqueeText} x="58" y="29" textAnchor="middle">{name}</text>
      </g>

      {/* the screen leans back a little, like the real ones */}
      <polygon className={styles.dark} points={pts(...face(2))} />
      <g transform={on(2, 8, 100, 86)}>
        <rect className={styles.bezel} x="0" y="2" width="100" height="82" rx="4" />
        <rect className={styles.screen} x="8" y="8" width="84" height="70" rx="9" />
        <text className={styles.hiScore} x="50" y="19" textAnchor="middle">{best ? `BEST ${best.toLocaleString("en-US")}` : "INSERT COIN"}</text>
        {screen === "blocks" ? <Blocks /> : <SnakeGame />}
        <path className={styles.gloss} d="M10 40V17q0-7 7-7h42Q28 18 10 40Z" />
      </g>

      {/* control shelf, seen from above */}
      <polygon className={paint} points={pts(...face(3))} />
      <polygon className={styles.shine} points={pts(...face(3))} />
      <g transform={on(3, 6, 120, 44)}>
        <ellipse className={styles.dark} cx="28" cy="27" rx="11" ry="6" />
        <ellipse className={styles.btnA} cx="70" cy="28" rx="7" ry="5" />
        <ellipse className={styles.btnB} cx="88" cy="22" rx="7" ry="5" />
        <ellipse className={styles.btnA} cx="106" cy="28" rx="7" ry="5" />
      </g>
      <Joystick x={P(L + 6 + (28 / 120) * (CAB_W - 12), 64, 1.14)[0]} />
      <polygon className={paint} points={pts(...face(4))} />
      <polygon className={styles.brassTrim} points={pts(...face(4))} />

      <polygon className={paint} points={pts(...face(6))} />
      <g transform={on(6, 0, 128, 158)}>
        <path className={styles.sideStripe} d="M0 96 128 40V62L0 118ZM0 128 128 72v8L0 136Z" />
        <rect className={styles.coinDoor} x="42" y="22" width="44" height="62" rx="2" />
        <rect className={styles.coinSlot} x="51" y="33" width="9" height="17" rx="1" />
        <rect className={styles.coinSlot} x="68" y="33" width="9" height="17" rx="1" />
        <path className={styles.line} d="M53 66h22M53 72h22" />
        <rect className={styles.dark} x="0" y="144" width="128" height="14" />
        <rect className={styles.hatch} x="0" y="100" width="128" height="58" />
      </g>
    </g>
  );
}

function Joystick({ x }: { x: number }) {
  return (
    <g>
      <path className={styles.stick} d={`M${x} 477V459`} />
      <circle className={styles.red} cx={x} cy="455" r="6.5" />
      <circle className={styles.gleam} cx={x - 2} cy="453" r="1.8" />
    </g>
  );
}

function Blocks() {
  const at = (list: [number, number][], cls: string) => list.map(([x, y]) => <rect key={`${x}-${y}`} className={cls} x={26 + x * 8} y={24 + y * 8} width="8" height="8" />);
  return (
    <g className={styles.pixels}>
      <g className={styles.falling}>{at([[2, 0], [3, 0], [3, 1], [4, 1]], styles.px2)}</g>
      {at([[0, 5], [1, 5], [0, 4], [5, 5], [5, 4], [5, 3]], styles.px1)}
      {at([[2, 5], [3, 5], [1, 4]], styles.px3)}
    </g>
  );
}

function SnakeGame() {
  return (
    <g>
      <path className={styles.snakeLine} d="M20 66H52V46H76V32" />
      <circle className={styles.px3} cx="32" cy="38" r="3.4" />
    </g>
  );
}

// --- the frames between the cabinets and the corkboard -----------------------------

export function Frames({ minutes }: { minutes: number | null }) {
  const m = minutes ?? 610; // ten past ten, like the clocks in shop windows
  const hand = (turns: number, len: number) => {
    const a = turns * Math.PI * 2;
    return `M798 226L${(798 + Math.sin(a) * len).toFixed(1)} ${(226 - Math.cos(a) * len).toFixed(1)}`;
  };
  return (
    <g>
      <circle className={styles.wood} cx="798" cy="226" r="27" />
      <circle className={styles.cream} cx="798" cy="226" r="21" />
      <path className={styles.line} d="M798 208v4M798 240v4M780 226h4M812 226h4" />
      <path className={styles.clockHand} d={hand(m / 720, 11)} />
      <path className={styles.clockHand} d={hand((m % 60) / 60, 16)} style={{ strokeWidth: 1.4 }} />
      <circle className={styles.brass} cx="798" cy="226" r="2.4" />

      <rect className={styles.brass} x="760" y="268" width="76" height="100" />
      <rect className={styles.woodDark} x="764" y="272" width="68" height="92" />
      <rect className={styles.cream} x="769" y="277" width="58" height="82" />
      <rect className={styles.line} x="776" y="284" width="44" height="60" />
      <image className={styles.art} href="/engravings/owl.webp" x="777" y="291" width="42" height="46" />
      <path className={styles.line} d="M786 352h24" />
      <path className={`${styles.tint} ${styles.glassGleam}`} d="M769 277h40l-40 58Z" />
    </g>
  );
}

/** A philodendron in a hanging pot, past the corkboard. */
export function HangingPlant() {
  return (
    <g>
      <path className={styles.line} d="M1108 184 1086 244M1108 184 1130 244" />
      <path className={styles.vine} d="M1092 250C1078 268 1088 288 1074 306M1108 250C1112 276 1100 292 1106 326M1124 250C1140 266 1130 290 1142 312" />
      {LEAVES.map(([x, y, turn, size]) => (
        <g key={`${x}-${y}`} transform={`translate(${x} ${y}) rotate(${turn}) scale(${size})`}>
          <path className={styles.leaf} d="M0 0C-9-3-10-13-3-14-1-14 0-12 0-11 0-12 1-14 3-14 10-13 9-3 0 0Z" transform="scale(1 -1)" />
          <path className={styles.line} d="M0 1V9" />
        </g>
      ))}
      <path className={styles.terracotta} d="M1082 240h52l-3 9h-2l-6 25h-30l-6-25h-2Z" />
      <path className={styles.line} d="M1087 249h42" />
    </g>
  );
}
const LEAVES: [x: number, y: number, turn: number, size: number][] = [
  [1096, 242, 150, 1], [1108, 240, 184, 1.1], [1120, 242, 214, 1], [1084, 246, 110, 0.9], [1132, 246, 250, 0.9],
  [1084, 264, 40, 0.9], [1083, 282, -30, 0.85], [1078, 296, 30, 0.8], [1074, 306, -8, 0.8],
  [1109, 284, 34, 0.9], [1103, 300, -34, 0.85], [1106, 324, 6, 0.85],
  [1133, 266, -36, 0.9], [1134, 288, 34, 0.85], [1142, 310, -12, 0.8],
];

// --- corkboard of logic puzzles ----------------------------------------------------

const Pin = ({ x, y }: { x: number; y: number }) => (
  <g><circle className={styles.red} cx={x} cy={y} r="3.6" /><circle className={styles.gleam} cx={x - 1} cy={y - 1} r="1" /></g>
);
const Note = ({ x, y, w, h, tilt, children }: { x: number; y: number; w: number; h: number; tilt: number; children: ReactNode }) => (
  <g transform={`translate(${x} ${y}) rotate(${tilt})`}>
    <rect className={`${styles.tint} ${styles.noteShadow}`} x="2.5" y="3.5" width={w} height={h} />
    <rect className={styles.cream} width={w} height={h} />
    {children}
    <Pin x={w / 2} y={3} />
  </g>
);

export function Corkboard({ solved }: { solved: number }) {
  return (
    <g>
      <rect className={`${styles.tint} ${styles.noteShadow}`} x="852" y="252" width="190" height="144" />
      <rect className={styles.wood} x="846" y="244" width="190" height="144" />
      <rect className={styles.cork} x="855" y="253" width="172" height="126" />
      <rect className={styles.speckle} x="855" y="253" width="172" height="126" />
      <Note x={864} y={262} w={56} h={58} tilt={-3}>
        <path className={styles.line} d="M5 9h46v46H5ZM20.3 9v46M35.7 9v46M5 24.3h46M5 39.7h46" />
        <text className={styles.tinyInk} x="9" y="21">5</text>
        <text className={styles.tinyInk} x="40" y="36">3</text>
        <text className={styles.tinyInk} x="24" y="52">8</text>
      </Note>
      <Note x={936} y={260} w={48} h={46} tilt={3}>
        <g className={styles.fine}>
          {[0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => (r + c) % 3 !== 0 && <rect key={`${r}${c}`} className={styles.metal} x={7 + c * 12} y={8 + r * 11} width="11" height="10" />))}
        </g>
        <path className={styles.flag} d="M24 28v-8l8 3-8 3" />
        <text className={styles.tinyInk} x="9" y="18">2</text>
      </Note>
      <Note x={990} y={288} w={34} h={58} tilt={-2}>
        <path className={styles.curve} d="M4 48c8 0 8-34 13-34s5 34 13 34" />
        <path className={styles.line} d="M4 50h26" />
      </Note>
      <Note x={872} y={330} w={62} h={40} tilt={2}>
        <ellipse className={styles.contour} cx="31" cy="23" rx="24" ry="13" />
        <ellipse className={styles.contour} cx="33" cy="23" rx="15" ry="8" />
        <ellipse className={styles.contour} cx="35" cy="23" rx="6" ry="3" />
        <path className={styles.flag} d="M35 23V9l9 4-9 4" />
      </Note>
      <text className={styles.hand} x="982" y="372" textAnchor="middle" transform="rotate(-4 982 372)">{solved ? `${solved} solved` : "think!"}</text>
    </g>
  );
}

// --- desk, computer, chair ---------------------------------------------------------

export function Desk({ lamp }: { lamp: boolean }) {
  const top: [number, number] = [104, 112];
  const screen = front(86, 176, 20, 84, 1.12);
  const [sx, sy] = P(86, 20, 1.12);
  return (
    <g>
      <Shadow cx={948} cy={672} rx={150} ry={10} />
      {/* knee hole, then the two pedestals of drawers */}
      <polygon className={styles.dark} points={front(30, 228, 112, FLOOR - 4, 1.03)} />
      {[[26, 82], [172, 232]].map(([a, b]) => (
        <g key={a}>
          <Box X={[a, b]} Y={[112, FLOOR]} k={[1.02, 1.14]} className={styles.wood} />
          {[0, 1, 2].map((i) => (
            <g key={i}>
              <polygon className={styles.woodLight} points={front(a + 5, b - 5, 118 + i * 39, 152 + i * 39, 1.14)} />
              <circle className={styles.brass} cx={P((a + b) / 2, 0, 1.14)[0]} cy={P(0, 135 + i * 39, 1.14)[1]} r="3.4" />
            </g>
          ))}
          <polygon className={styles.hatch} points={front(a, b, 190, FLOOR, 1.14)} />
        </g>
      ))}
      <Box X={[20, 238]} Y={top} k={[1.01, 1.17]} className={styles.woodDark} />

      {/* a terminal that's never been switched off */}
      <Box X={[100, 162]} Y={[92, 104]} k={[1.04, 1.12]} className={styles.putty} />
      <Box X={[80, 182]} Y={[12, 93]} k={[1.03, 1.12]} className={styles.putty} />
      <polygon className={styles.bezel} points={screen} />
      <g transform={`translate(${sx + 5} ${sy + 5})`}>
        <rect className={styles.screen} width="91" height="62" rx="7" />
        <g className={styles.colony}>
          {[[3, 1], [4, 2], [2, 3], [3, 3], [4, 3], [10, 2], [11, 2], [10, 3], [11, 3], [7, 5], [8, 5], [9, 5], [13, 5], [13, 6], [12, 6], [2, 6], [3, 6], [3, 7]].map(([x, y]) => (
            <rect key={`${x}-${y}`} x={3 + x * 5.5} y={4 + y * 6.2} width="4.6" height="5.2" />
          ))}
        </g>
        <path className={styles.gloss} d="M2 34V9q0-7 7-7h46Q20 10 2 34Z" />
      </g>
      <circle className={styles.led} cx={P(174, 0, 1.12)[0]} cy={P(0, 88, 1.12)[1]} r="2" />
      <polygon className={styles.putty} points={flat(98, 166, 103, 1.125, 1.16)} />
      <path className={styles.keys} d="M914 518h78M912 521.5h82" />

      {/* banker's lamp and a mug of pencils */}
      <ellipse className={styles.brass} cx="1046" cy="516" rx="15" ry="4" />
      <path className={styles.stem} d="M1046 515V474" />
      <path className={styles.shadeGreen} d="M1016 474q4-17 22-17h16q18 0 22 17Z" />
      <path className={styles.gleamLine} d="M1026 470q4-8 14-9" />
      <path className={styles.line} d="M850 500l-4-17M854 500l1-20M858 500l5-15" />
      <path className={styles.red} d="M842 499h22l-2 19h-18Z" />
      {lamp && <LavaLamp />}

      {/* a banker's swivel chair, pushed back */}
      <Shadow cx={952} cy={724} rx={66} ry={9} />
      <Rod d="M952 676V704M952 702L904 720M952 702L1000 720M952 704L952 728" w={7} />
      {[904, 952, 1000].map((x) => <circle key={x} className={styles.dark} cx={x} cy={x === 952 ? 730 : 722} r="4.5" />)}
      <Rod d="M918 652L906 586M935 654L930 580M952 655V578M969 654L974 580M986 652L998 586" w={5} />
      <path className={styles.woodLight} d="M898 660q54-15 108 0 6 9-3 14-51 13-102 0-9-5-3-14Z" />
      <path className={styles.wood} d="M892 590q-3-16 8-20 52-17 104 0 11 4 8 20-60-14-120 0Z" />
      <path className={styles.hatch} d="M900 668q52 12 104 0l-1 6q-51 13-102 0Z" />
    </g>
  );
}

function LavaLamp() {
  return (
    <g>
      <path className={styles.brass} d="M840 518h28l-5-15h-18Z" />
      <path className={styles.lavaGlass} d="M845 503q-7-24 2-46h14q9 22 2 46Z" />
      <ellipse className={`${styles.lava} ${styles.lavaA}`} cx="852" cy="492" rx="5.5" ry="7" />
      <ellipse className={`${styles.lava} ${styles.lavaB}`} cx="857" cy="474" rx="4" ry="5" />
      <path className={styles.brass} d="M846 457h16l-3-10h-10Z" />
    </g>
  );
}

// --- prize counter (left wall) ------------------------------------------------------

/** What stands where. Bought things leave the shelf: they're in the room. */
const SHELVES: { Y: number; items: string[] }[] = [
  { Y: -26, items: ["disco-ball", "neon-sign", "jukebox", "golden-fleece"] },
  { Y: 36, items: ["aquarium", "lava-lamp", "coin-hopper", "rug"] },
  { Y: 98, items: ["capsule", "piggy-bank", "fortune-cookie"] },
];
const PRICE = new Map(PRIZES.map((p) => [p.id, p.price]));
const FOREVER = new Set(PRIZES.filter((p) => p.kind === "consumable").map((p) => p.id));

export function PrizeCabinet({ owned }: { owned: ReadonlySet<string> }) {
  const [far, near] = [1.1, 1.74];
  const [back, lip, counter] = [-WALL, -WALL + 24, -WALL + 58];
  const at = (u: number) => along(near, far, u);
  // The sign narrows as it goes away from us, so its lettering follows the
  // middle of the board rather than the top edge.
  const signTL = P(lip, -112, near), signBL = P(lip, -80, near);
  const signTR: Pt = [P(lip, 0, far)[0], signTL[1] + 96 * (near - far)];
  return (
    <g>
      <polygon className={styles.cabinetBack} points={side(back, -112, 98, near, far)} />
      <polygon className={styles.hatch} points={side(back, -112, 98, near, far)} />
      {SHELVES.map(({ Y, items }, row) => (
        <g key={Y}>
          {row < 2 && (
            <>
              <polygon className={Y > 0 ? styles.woodLight : styles.woodDark} points={flat(back, lip, Y, near, far)} />
              <polygon className={styles.wood} points={side(lip, Y, Y + 5, near, far)} />
            </>
          )}
          {row === 2 && (
            <>
              <polygon className={styles.woodLight} points={flat(back, counter, Y, near, far)} />
              <polygon className={styles.wood} points={side(counter, Y, FLOOR, near, far)} />
              {[0, 1, 2].map((i) => <polygon key={i} className={styles.woodLight} points={side(counter, Y + 26, FLOOR - 24, at(0.05 + i * 0.32), at(0.31 + i * 0.32))} />)}
              <polygon className={styles.woodDark} points={side(counter, Y, Y + 9, near, far)} />
              <polygon className={styles.hatch} points={side(counter, 170, FLOOR, near, far)} />
            </>
          )}
          {/* far ones first, so nearer things stand in front */}
          {items.map((id, i) => ({ id, u: (i + 0.55) / items.length })).reverse().map(({ id, u }) => {
            const k = at(u);
            const [x, y] = P(row === 2 ? back + 32 : back + 13, Y, k);
            const sold = owned.has(id) && !FOREVER.has(id);
            return (
              <g key={id} transform={`translate(${x} ${y}) scale(${(k * (row === 2 ? 0.86 : 0.68)).toFixed(3)})`}>
                {sold ? <Sold /> : <Toy id={id} />}
                {!sold && row === 2 && (
                  <g>
                    <rect className={styles.cream} x="-13" y="3" width="26" height="12" rx="1" />
                    <text className={styles.priceTag} x="0" y="12.5" textAnchor="middle">{PRICE.get(id)}</text>
                  </g>
                )}
              </g>
            );
          })}
        </g>
      ))}
      {/* the near end panel gives it its thickness */}
      <polygon className={styles.wood} points={front(back, lip, -112, 98, near)} />
      <polygon className={styles.wood} points={front(back, counter, 98, FLOOR, near)} />
      <polygon className={styles.shade} points={front(back, counter, 98, FLOOR, near)} />
      <polygon className={styles.wood} points={front(lip - 5, lip, -80, 98, far)} />
      <polygon className={styles.prizeSign} points={side(lip, -112, -80, near, far)} />
      <polygon className={styles.signLine} points={side(lip, -108, -84, along(near, far, 0.03), along(near, far, 0.97))} />
      <g transform={lay(signTL, signTR, signBL, 220, 56)}>
        <text className={styles.prizeSignText} x="110" y="39" textAnchor="middle">PRIZES</text>
      </g>
    </g>
  );
}

function Sold() {
  return (
    <g transform="rotate(-6)">
      <rect className={styles.cream} x="-15" y="-19" width="30" height="19" />
      <text className={styles.soldText} x="0" y="-6" textAnchor="middle">SOLD</text>
    </g>
  );
}

/** Small versions of what's for sale, drawn standing on (0, 0). */
function Toy({ id }: { id: string }) {
  switch (id) {
    case "disco-ball":
      return <g><path className={styles.wood} d="M-9 0h18l-4-6h-10Z" /><circle className={styles.metal} cy="-19" r="14" /><path className={styles.line} d="M-14-19h28M-12-27h24M-12-11h24M0-33v28M-7-31q-6 12 0 24M7-31q6 12 0 24" /></g>;
    case "neon-sign":
      return <g><rect className={styles.dark} x="-19" y="-26" width="38" height="26" rx="2" /><path className={styles.neonTiny} d="M-12-9v-9l7 9v-9M1-18h-2v9h6M9-18v9" /></g>;
    case "jukebox":
      return <g><path className={styles.red} d="M-13 0v-22q0-16 13-16t13 16V0Z" /><path className={styles.brass} d="M-8-17v-5q0-11 8-11t8 11v5Z" /><path className={styles.line} d="M-8-11H8M-8-6H8" /></g>;
    case "golden-fleece":
      return <g><path className={styles.gold} d="M-16-4q-6-8 2-12-2-9 8-8 6-8 13-1 9-2 9 7 7 5 0 12-3 8-11 5-8 5-13-1-6 2-8-2Z" /><path className={styles.line} d="M-8-15q4-4 7 0M2-17q4-4 7 0M-4-7q4-4 7 0" /></g>;
    case "aquarium":
      return <g><path className={styles.tank} d="M-15-5q-8-14 3-24h24q11 10 3 24-15 9-30 0Z" /><path className={styles.fishA} d="M-7-15q6-6 12 0l4-4v8l-4-4q-6 6-12 0Z" /></g>;
    case "lava-lamp":
      return <g><path className={styles.brass} d="M-9 0H9L6-10H-6Z" /><path className={styles.lavaGlass} d="M-6-10q-4-14 1-26H5q5 12 1 26Z" /><circle className={styles.lava} cy="-18" r="4" /><path className={styles.brass} d="M-5-36H5L3-42h-6Z" /></g>;
    case "coin-hopper":
      return <g><path className={styles.steel} d="M-15-32h30L5-14v14H-5v-14Z" /><ellipse className={styles.brass} cy="-32" rx="15" ry="4.5" /></g>;
    case "rug":
      return <g><rect className={styles.red} x="-19" y="-15" width="34" height="15" /><path className={styles.line} d="M-13-15V0M-9-15V0M6-15V0M10-15V0" /><circle className={styles.rugEnd} cx="15" cy="-7.5" r="7.5" /><path className={styles.line} d="M15-7.5q3-3 3 1t-6 2-3-8 9 0" /></g>;
    case "capsule":
      return <g><path className={styles.red} d="M-14 0h28l-3-20h-22Z" /><circle className={styles.tank} cy="-33" r="16" />{[[-7, -26, "red"], [1, -25, "btnB"], [8, -28, "gold"], [-3, -33, "gold"], [5, -36, "red"], [-9, -35, "btnB"]].map(([x, y, c]) => <circle key={`${x}`} className={styles[c as string]} cx={x} cy={y} r="4" />)}<path className={styles.red} d="M-8-48H8l-3-5H-5Z" /><circle className={styles.metal} cy="-11" r="4" /></g>;
    case "piggy-bank":
      return <g><path className={styles.pink} d="M-9-3v-6M8-3v-6" /><ellipse className={styles.pink} cy="-14" rx="16" ry="11" /><path className={styles.pink} d="M-10-4h5v4h-5ZM5-4h5v4H5ZM8-24l7-4-1 8Z" /><ellipse className={styles.pink} cx="16" cy="-13" rx="4" ry="5" /><path className={styles.line} d="M-4-24h7" /><circle className={styles.dot} cx="9" cy="-17" r="1.3" /></g>;
    default: // fortune cookies, in a jar
      return <g><path className={styles.tank} d="M-15-2v-26q0-5 5-5h20q5 0 5 5v26q-15 4-30 0Z" />{[[-6, -8], [5, -7], [0, -15], [-7, -20], [7, -18]].map(([x, y]) => <path key={`${x}${y}`} className={styles.gold} d={`M${x - 6} ${y + 3}q6-12 12 0-3 2-6-1-3 3-6 1Z`} />)}<path className={styles.woodDark} d="M-13-33h26v-5h-26Z" /></g>;
  }
}

// --- card table and chair -------------------------------------------------------------

export function Chair() {
  return (
    <g>
      <Shadow cx={628} cy={918} rx={80} ry={12} />
      <Rod d="M590 836L570 914M668 836L690 914M600 838L604 896M656 838L652 896M580 880H680" w={8} />
      <Rod d="M584 822L572 752M606 828L600 744M628 830V742M650 828L656 744M672 822L684 752" w={6} />
      <path className={styles.woodLight} d="M572 818q56-17 112 0 8 11-4 18-52 13-104 0-12-7-4-18Z" />
      <path className={styles.hatch} d="M574 832q54 12 108 0l-2 5q-52 12-104 0Z" />
      <path className={styles.wood} d="M556 766q-5-26 12-32 60-20 120 0 17 6 12 32-10 3-12-5-60-16-120 0-2 8-12 5Z" />
    </g>
  );
}

/** One card lying on the table: turned first, then laid down flat. */
function Laid({ x, y, turn, children }: { x: number; y: number; turn: number; children: ReactNode }) {
  return <g transform={`translate(${x} ${y}) scale(1 0.44) rotate(${turn})`}>{children}</g>;
}

const CARD = { w: 58, h: 81 };
function CardFace({ sheet, suit, rank }: { sheet: string; suit: number; rank: number }) {
  const { w, h } = CARD;
  return (
    <>
      <rect className={styles.cream} x={-w / 2} y={-h / 2} width={w} height={h} rx="4" />
      <svg className={styles.art} x={-w / 2} y={-h / 2} width={w} height={h} viewBox={`${(rank - 1) * w} ${suit * h} ${w} ${h}`}>
        <image href={sheet} width={w * 13} height={h * 4} preserveAspectRatio="none" />
      </svg>
      <rect className={styles.cardEdge} x={-w / 2} y={-h / 2} width={w} height={h} rx="4" />
    </>
  );
}

const CHIPS: [x: number, y: number, tone: string, n: number][] = [
  [178, 754, "red", 5], [206, 766, "chipBlue", 3], [452, 748, "chipBlue", 4], [482, 760, "brass", 6], [424, 766, "red", 2],
];

export function PokerTable({ deck }: { deck: string }) {
  const { w, h } = CARD;
  const feet: Pt[] = [[222, 954], [438, 954], [286, 972], [374, 972]];
  return (
    <g>
      <Shadow cx={330} cy={960} rx={210} ry={24} />
      {/* a turned pedestal on four feet */}
      {feet.map(([x, y]) => <Rod key={x} d={`M330 908Q${(x + 330) / 2} ${y - 42} ${x} ${y}`} w={15} className={styles.woodDark} />)}
      <path className={styles.wood} d="M296 812h68q6 12-6 20 12 24 4 46-14 20-14 34h-36q0-14-14-34-8-22 4-46-12-8-6-20Z" />
      <path className={styles.line} d="M302 832h56M298 878h64M312 902h36" />
      <path className={styles.hatch} d="M338 812h26q6 12-6 20 12 24 4 46-14 20-14 34h-14Z" />

      <path className={styles.woodDark} d="M46 768v16c0 38 127 66 284 66s284-28 284-66v-16Z" />
      <path className={styles.hatch} d="M46 768v16c0 38 127 66 284 66s284-28 284-66v-16Z" />
      <ellipse className={styles.wood} cx="330" cy="768" rx="284" ry="66" />
      <ellipse className={styles.woodLight} cx="330" cy="765" rx="272" ry="61" />
      <ellipse className={styles.felt} cx="330" cy="766" rx="242" ry="51" />
      <g className={styles.tint}><path className={styles.feltShade} d="M88 766a242 51 0 0 1 484 0 242 46 0 0 0-484 0Z" /></g>
      <ellipse className={styles.feltLine} cx="330" cy="767" rx="186" ry="36" />

      {/* the pack in use, and a hand from it */}
      <Laid x={272} y={764} turn={-14}>
        {[10, 7.5, 5, 2.5].map((lift) => <rect key={lift} className={styles.cream} x={-w / 2} y={-h / 2 + lift} width={w} height={h} rx="4" />)}
        <image className={styles.art} href={deckBack(deck)} x={-w / 2} y={-h / 2} width={w} height={h} preserveAspectRatio="none" />
        <rect className={styles.cardEdge} x={-w / 2} y={-h / 2} width={w} height={h} rx="4" />
      </Laid>
      {([[336, 780, -16, 0, 1], [364, 776, 2, 1, 13], [394, 779, 19, 3, 12]] as const).map(([x, y, turn, suit, rank]) => (
        <Laid key={x} x={x} y={y} turn={turn}><CardFace sheet={deckSheet(deck)} suit={suit} rank={rank} /></Laid>
      ))}

      {CHIPS.map(([x, y, tone, n]) => (
        <g key={x}>
          <g className={styles.tint}><ellipse className={styles.shadow} cx={x + 4} cy={y + 3} rx="15" ry="6" /></g>
          {Array.from({ length: n }, (_, j) => <ellipse key={j} className={styles[tone]} cx={x} cy={y - j * 4.4} rx="13" ry="5" />)}
          <ellipse className={styles.chipFace} cx={x} cy={y - (n - 1) * 4.4} rx="7.5" ry="2.7" />
        </g>
      ))}
    </g>
  );
}

// --- slot machine ------------------------------------------------------------------------

const REELS: [IconName | "Zn", string][][] = [
  [["cherry", "cherry"], ["Zn", ""], ["bell", "bell"]],
  [["clover", "clover"], ["Zn", ""], ["lemon", "lemon"]],
  [["bell", "bell"], ["Zn", ""], ["cherry", "cherry"]],
];
const COINS: [number, number, number][] = [[1238, 950, -8], [1262, 962, 6], [1222, 968, 0], [1290, 954, 12], [1310, 968, -5], [1504, 958, 4]];

export function SlotMachine() {
  return (
    <g>
      <Shadow cx={1372} cy={944} rx={160} ry={20} />
      {/* its own cabinet, with drawers of zinc */}
      <Box X={[214, 304]} Y={[166, FLOOR]} k={[2, 2.24]} className={styles.wood} />
      <g transform="translate(1279 772)">
        <rect className={styles.woodLight} x="16" y="20" width="170" height="54" />
        <rect className={styles.woodLight} x="16" y="86" width="170" height="54" />
        <circle className={styles.brass} cx="101" cy="47" r="7" /><circle className={styles.brass} cx="101" cy="113" r="7" />
        <rect className={styles.hatch} x="0" y="96" width="202" height="70" />
      </g>

      <g transform="translate(1276 452)">
        {/* cast-iron body with a rounded crown */}
        <path className={styles.slotSide} d="M8 92Q8 4 104 4L78 14Q-24 14-24 100V304L8 320Z" />
        <path className={styles.shade} d="M8 92Q8 4 104 4L78 14Q-24 14-24 100V304L8 320Z" />
        <path className={styles.slotBody} d="M4 320V92Q4 2 104 2t100 90v228Z" />
        <path className={styles.volume} d="M4 320V92Q4 2 104 2t100 90v228Z" />
        <path className={styles.slotSign} d="M24 88Q24 18 104 18t80 70Z" />
        <path className={styles.signLine} d="M31 82Q34 25 104 25t73 57Z" />
        <text className={styles.slotSignText} x="104" y="50" textAnchor="middle">LUCK O&apos; THE</text>
        <text className={styles.slotSignBig} x="104" y="76" textAnchor="middle">LAB</text>
        <circle className={styles.beacon} cx="104" cy="-8" r="11" />
        <path className={styles.brass} d="M90 6h28l-3-8H93Z" />

        {/* reels */}
        <rect className={styles.brass} x="16" y="98" width="176" height="104" rx="6" />
        <rect className={styles.dark} x="23" y="105" width="162" height="90" rx="3" />
        {REELS.map((reel, i) => (
          <g key={i} transform={`translate(${28 + i * 52} 108)`}>
            <rect className={styles.cream} width="48" height="84" />
            {reel.map(([sym, tone], j) =>
              sym === "Zn"
                ? <text key={j} className={styles.reelZn} x="24" y="51" textAnchor="middle">Zn</text>
                : <g key={j} className={styles[tone]}><Icon name={sym} x={14} y={j ? 63 : -1} size={20} /></g>,
            )}
            <rect className={`${styles.tint} ${styles.reelShade}`} width="48" height="84" />
          </g>
        ))}
        <path className={styles.payline} d="M18 150h172" />
        <path className={styles.red} d="M10 143l10 7-10 7ZM198 143l-10 7 10 7Z" />

        <rect className={styles.cream} x="16" y="210" width="176" height="42" />
        <text className={styles.payText} x="104" y="228" textAnchor="middle">Zn Zn Zn pays 250</text>
        <text className={styles.payText} x="104" y="245" textAnchor="middle">7 7 7 pays 100</text>

        <path className={styles.brass} d="M44 262h120l12 46q-72 14-144 0Z" />
        <path className={styles.dark} d="M56 270h96l8 30q-56 9-112 0Z" />
        {[[80, 299], [98, 302], [118, 301], [134, 297], [108, 295], [90, 294]].map(([x, y]) => <ellipse key={x} className={styles.gold} cx={x} cy={y} rx="11" ry="4" />)}

        {/* the arm */}
        <rect className={styles.brass} x="204" y="196" width="17" height="50" rx="4" />
        <Rod d="M212 220Q228 170 234 104" w={7} className={styles.metal} />
        <circle className={styles.red} cx="235" cy="94" r="14" />
        <circle className={styles.gleam} cx="231" cy="89" r="4" />
      </g>
      {COINS.map(([x, y, turn]) => (
        <g key={x} transform={`rotate(${turn} ${x} ${y})`}>
          <ellipse className={styles.gold} cx={x} cy={y} rx="13" ry="5.5" /><ellipse className={styles.line} cx={x} cy={y} rx="8.5" ry="3.3" />
        </g>
      ))}
    </g>
  );
}
