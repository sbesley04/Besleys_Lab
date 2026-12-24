import styles from "./room.module.css";
import { CEILING, FLOOR, P, VIEW_H, VIEW_W, WALL, along, flat, front, pts, side } from "./perspective";
import { ArcadeCabinet, Chair, Corkboard, Desk, Frames, HangingPlant, PokerTable, PrizeCabinet, SlotMachine } from "./furniture";
import { Aquarium, DiscoBall, Jukebox, NeonSign, Rug } from "./decor";

// The game room, drawn. One SVG in a 1600×1000 box: the shell and the light
// here, the furniture in furniture.tsx, the things you can buy in decor.tsx.
// Pure presentation. GameRoom lays the clickable areas over the top in matching
// percentages (see STATIONS there).
//
// Colours are classes in room.module.css backed by --room-* tokens, so themes
// and the Grid restyle the whole room from CSS.

export type Station = "arcade" | "cards" | "logic" | "sims" | "casino" | "prizes" | "collection";

export { VIEW_H, VIEW_W };

/** The visitor's own things, as the room shows them. */
export interface RoomState {
  owned: ReadonlySet<string>;
  /** Best scores by game slug. */
  best: Record<string, number>;
  /** The deck on the table. */
  deck: string;
  neon: string;
  /** Different games won: one fish each. */
  gamesWon: number;
  /** Logic puzzles finished, noted on the corkboard. */
  solved: number;
  evening: boolean;
  /** Minutes past midnight, for the clock; null until it's known. */
  minutes: number | null;
}

export default function RoomScene({ hot, state }: { hot: Station | null; state: RoomState }) {
  const { owned, best } = state;
  const g = (station: Station) => `${styles.station} ${hot === station ? styles.stationHot : ""}`;

  return (
    <svg
      className={`${styles.scene} ${state.evening ? styles.evening : ""}`}
      viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
      role="img"
      aria-label="A panelled game room. Two arcade cabinets, a corkboard of puzzles, and a desk with a computer stand along the back wall. There's a prize counter on the left, a card table in front of it, and a slot machine on the right."
    >
      <defs>
        {/* Engraver's shading: fine parallel lines, crossed where it's darkest. */}
        <pattern id="room-hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(38)">
          <path className={styles.hatchLine} d="M0 0V5" />
        </pattern>
        <pattern id="room-cross" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(38)">
          <path className={styles.hatchLine} d="M0 0V5M0 0H5" />
        </pattern>
        <radialGradient id="room-lamp"><stop offset="0" stopColor="#fff3cf" stopOpacity="0.75" /><stop offset="0.5" stopColor="#ffe9b4" stopOpacity="0.22" /><stop offset="1" stopColor="#ffe9b4" stopOpacity="0" /></radialGradient>
        <radialGradient id="room-screen-glow"><stop offset="0" stopColor="#9df5e2" stopOpacity="0.6" /><stop offset="1" stopColor="#9df5e2" stopOpacity="0" /></radialGradient>
        <radialGradient id="room-lava-glow"><stop offset="0" stopColor="#ff86b4" stopOpacity="0.75" /><stop offset="1" stopColor="#ff86b4" stopOpacity="0" /></radialGradient>
        <linearGradient id="room-left" x1="0" x2="1"><stop offset="0" stopColor="#1c130a" stopOpacity="0.34" /><stop offset="1" stopColor="#1c130a" stopOpacity="0.1" /></linearGradient>
        <linearGradient id="room-right" x1="1" x2="0"><stop offset="0" stopColor="#1c130a" stopOpacity="0.22" /><stop offset="1" stopColor="#1c130a" stopOpacity="0.05" /></linearGradient>
        <linearGradient id="room-near" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#1c130a" stopOpacity="0.12" /><stop offset="0.25" stopColor="#1c130a" stopOpacity="0" /><stop offset="1" stopColor="#1c130a" stopOpacity="0.32" /></linearGradient>
        <linearGradient id="room-curve" x1="0" x2="1"><stop offset="0" stopColor="#000" stopOpacity="0.42" /><stop offset="0.3" stopColor="#fff" stopOpacity="0.2" /><stop offset="0.62" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity="0.36" /></linearGradient>
        <linearGradient id="room-glass" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity="0.34" /><stop offset="0.45" stopColor="#fff" stopOpacity="0.03" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
      </defs>

      <Shell />
      <Window />
      {owned.has("neon-sign") && <NeonSign text={state.neon} />}

      {/* --- back wall --------------------------------------------------- */}
      <g className={g("collection")}><Frames minutes={state.minutes} /></g>
      <g className={g("logic")}><Corkboard solved={state.solved} /></g>
      <HangingPlant />
      <g className={g("arcade")}>
        <ArcadeCabinet X={-300} body="cabA" name="TETRIS" best={best.tetris} screen="blocks" />
        <ArcadeCabinet X={-166} body="cabB" name="SNAKE" best={best.snake} screen="snake" />
      </g>
      {owned.has("aquarium") && <Aquarium fish={state.gamesWon + 1} />}
      <g className={g("sims")}><Desk lamp={owned.has("lava-lamp")} /></g>

      {/* --- left wall --------------------------------------------------- */}
      <g className={g("prizes")}><PrizeCabinet owned={owned} /></g>

      {/* --- right wall and the front of the room ------------------------ */}
      {owned.has("jukebox") && <Jukebox />}
      {owned.has("rug") && <Rug />}
      <g className={g("cards")}>
        <Chair />
        <PokerTable deck={state.deck} />
      </g>
      <g className={g("casino")}><SlotMachine /></g>
      <Lights lava={owned.has("lava-lamp")} />
      {owned.has("disco-ball") && <DiscoBall />}
    </svg>
  );
}

// --- the room itself ---------------------------------------------------------

const NEAR = 2.6;
const DADO = 96;
/** Real depth of the visible room in back-wall pixels, for spacing things
 *  along the side walls the same as on the back one. */
const DEPTH = 860;

function Shell() {
  const wall = [];
  for (let X = -WALL; X < WALL; X += 40) wall.push(front(X, X + 20, CEILING, DADO, 1));
  const sideWall = [];
  for (let d = 0; d < DEPTH; d += 40) {
    const [k0, k1] = [along(1, NEAR, d / DEPTH), along(1, NEAR, (d + 20) / DEPTH)];
    sideWall.push(side(-WALL, CEILING, DADO, k0, k1), side(WALL, CEILING, DADO, k0, k1));
  }

  // Wainscot: raised panels, each a frame with a lighter middle.
  const panels: string[] = [];
  for (let X = -WALL + 9; X < WALL - 10; X += 78) panels.push(front(X, X + 66, DADO + 20, FLOOR - 28, 1));
  for (let d = 12; d < DEPTH - 60; d += 78) {
    const [k0, k1] = [along(1, NEAR, d / DEPTH), along(1, NEAR, (d + 66) / DEPTH)];
    panels.push(side(-WALL, DADO + 20, FLOOR - 28, k0, k1), side(WALL, DADO + 20, FLOOR - 28, k0, k1));
  }

  // Floorboards run away from us; joints are staggered so it reads as a floor.
  const boards = [];
  for (let i = 0, X = -684; X < 684; X += 36, i++) boards.push({ X, tone: [0, 2, 1, 0, 1, 2, 2][(i * 5) % 7], cut: along(1, NEAR, ((i * 37) % 90) / 100 + 0.05) });

  const band = (Y0: number, Y1: number) => [side(-WALL, Y0, Y1, 1, NEAR), front(-WALL, WALL, Y0, Y1, 1), side(WALL, Y0, Y1, 1, NEAR)];

  return (
    <g>
      <polygon className={styles.ceiling} points={flat(-WALL, WALL, CEILING, 1, NEAR)} />
      <g className={styles.flat}>
        {[side(-WALL, CEILING, DADO, 1, NEAR), front(-WALL, WALL, CEILING, DADO, 1), side(WALL, CEILING, DADO, 1, NEAR)].map((p) => <polygon key={p} className={styles.wallpaper} points={p} />)}
        {[...wall, ...sideWall].map((p) => <polygon key={p} className={styles.stripe} points={p} />)}
        {band(DADO, FLOOR).map((p) => <polygon key={p} className={styles.wainscot} points={p} />)}
      </g>
      <g className={styles.fine}>
        {panels.map((p) => <polygon key={p} className={styles.panel} points={p} />)}
        {[...band(DADO - 6, DADO + 6), ...band(FLOOR - 16, FLOOR), ...band(CEILING, CEILING + 14)].map((p) => <polygon key={p} className={styles.moulding} points={p} />)}
      </g>

      <g className={styles.boards}>
        {boards.map(({ X, tone, cut }) => (
          <g key={X}>
            <polygon className={styles[`board${tone}`]} points={flat(X, X + 36, FLOOR, 1, NEAR)} />
            <path d={`M${P(X, FLOOR, cut).join(" ")}L${P(X + 36, FLOOR, cut).join(" ")}`} />
          </g>
        ))}
      </g>

      {/* shade: the corners, and the floor nearest us */}
      <g className={styles.tint}>
        <polygon fill="url(#room-left)" points={side(-WALL, CEILING, FLOOR, 1, NEAR)} />
        <polygon fill="url(#room-right)" points={side(WALL, CEILING, FLOOR, 1, NEAR)} />
        <polygon fill="url(#room-near)" points={flat(-WALL, WALL, FLOOR, 1, NEAR)} />
        <polygon fill="url(#room-hatch)" opacity="0.5" points={side(-WALL, CEILING, FLOOR, 1, NEAR)} />
        <polygon fill="url(#room-hatch)" opacity="0.45" points={front(-WALL, WALL, FLOOR - 24, FLOOR, 1)} />
      </g>
      <g className={styles.edges}>
        <path d={`M${P(-WALL, CEILING, 1).join(" ")}L${P(-WALL, FLOOR, 1).join(" ")}L${P(WALL, FLOOR, 1).join(" ")}L${P(WALL, CEILING, 1).join(" ")}Z`} />
        {[[-WALL, CEILING], [WALL, CEILING], [-WALL, FLOOR], [WALL, FLOOR]].map(([X, Y]) => (
          <path key={`${X}${Y}`} d={`M${P(X, Y, 1).join(" ")}L${P(X, Y, NEAR).join(" ")}`} />
        ))}
      </g>
    </g>
  );
}

/** A sash window in the right wall. It's dark out when the room is. */
function Window() {
  const [k0, k1] = [1.14, 1.52];
  const [top, bottom] = [-162, -6];
  const at = (u: number) => along(k0, k1, u);
  const pane = (u0: number, u1: number, v0: number, v1: number) => {
    const Y = (v: number) => top + (bottom - top) * v;
    return side(WALL, Y(v0), Y(v1), at(u0), at(u1));
  };
  const [mx, my] = P(WALL, -118, at(0.62));
  return (
    <g>
      <polygon className={styles.sash} points={side(WALL, top - 12, bottom + 8, at(-0.1), at(1.08))} />
      <polygon className={styles.sky} points={pane(0, 1, 0, 1)} />
      <g className={styles.night}>
        <polygon className={styles.nightSky} points={pane(0, 1, 0, 1)} />
        <ellipse className={styles.moon} cx={mx} cy={my} rx="11" ry="15" />
        {[[0.2, 0.14], [0.36, 0.4], [0.16, 0.62], [0.84, 0.3], [0.78, 0.7], [0.5, 0.78]].map(([u, v]) => {
          const [x, y] = P(WALL, top + (bottom - top) * v, at(u));
          return <circle key={`${u}`} className={styles.star} cx={x} cy={y} r="1.6" />;
        })}
      </g>
      <g className={styles.sashBars}>
        <polygon points={pane(0.48, 0.53, 0, 1)} />
        {[0.25, 0.48, 0.74].map((v) => <polygon key={v} points={pane(0, 1, v, v + (v === 0.48 ? 0.05 : 0.025))} />)}
      </g>
      <polygon className={styles.sash} points={pts(P(WALL - 16, bottom + 8, at(-0.14)), P(WALL - 16, bottom + 8, at(1.12)), P(WALL, bottom + 8, at(1.12)), P(WALL, bottom + 8, at(-0.14)))} />
      <polygon className={styles.sash} points={side(WALL - 16, bottom + 8, bottom + 16, at(-0.14), at(1.12))} />
    </g>
  );
}

/** The ceiling lamp and everything light does. In the evening a blue shade
 *  comes down over the room and the glows come up through it. */
function Lights({ lava }: { lava: boolean }) {
  return (
    <g>
      <g className={styles.tint}>
        {[[60, 138], [150, 228]].map(([a, b]) => <polygon key={a} className={styles.daylight} points={pts(P(a, FLOOR, 1.42), P(b, FLOOR, 1.42), P(b - 44, FLOOR, 1.86), P(a - 44, FLOOR, 1.86))} />)}
        <rect className={styles.dusk} x="0" y="0" width={VIEW_W} height={VIEW_H} />
        <ellipse className={styles.lampPool} cx="800" cy="150" rx="520" ry="330" fill="url(#room-lamp)" />
        <g className={styles.glows}>
          <ellipse cx="528" cy="425" rx="130" ry="120" fill="url(#room-screen-glow)" />
          <ellipse cx="680" cy="425" rx="130" ry="120" fill="url(#room-screen-glow)" />
          <ellipse cx="945" cy="470" rx="130" ry="100" fill="url(#room-screen-glow)" />
          <ellipse cx="330" cy="770" rx="420" ry="150" fill="url(#room-lamp)" />
          {lava && <ellipse cx="854" cy="478" rx="150" ry="130" fill="url(#room-lava-glow)" />}
        </g>
      </g>
      {/* an opal schoolhouse lamp on a brass stem */}
      <path className={styles.stem} d="M800 0V46" />
      <path className={styles.brass} d="M783 46h34l6 12h-46Z" />
      <path className={styles.opal} d="M778 58h44c22 12 28 40 6 58q-28 14-56 0c-22-18-16-46 6-58Z" />
      <path className={styles.line} d="M764 88q36 12 72 0" />
    </g>
  );
}
