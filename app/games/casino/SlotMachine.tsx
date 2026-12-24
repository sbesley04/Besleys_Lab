"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import styles from "./casino.module.css";
import WalletBar, { fmt } from "../_components/WalletBar";
import { Ledger, Mat, Panel, Play, Side } from "../_components/Play";
import {
  BETS, CHERRY_PAYS, MAX_BET, REELS, THREE_KIND, SYMBOL_LABEL,
  exactReturn, payRow, rowOdds, type PayRow, type SlotSymbol, type SpinResult,
} from "./slots";
import { announceWallet, useWallet, walletAct } from "@/lib/walletClient";
import { CURRENCY, DAILY_BONUS, type Wallet } from "@/lib/wallet";
import { unlock } from "@/lib/arcade";
import { forThePage } from "@/lib/useHeldKeys";
import { coinClink, reelStop, slotWin } from "@/lib/sound";
import Icon from "@/app/_components/Icon";

// The slot machine's face. The spin itself is resolved elsewhere (the server
// for signed-in visitors, lib/walletClient for guests); this component only
// turns the reels to the stops it was handed and then says what they paid.
//
// Each reel draws its strip COPIES times. It rests in the second copy; a spin
// runs forward into the fourth, so it visibly goes around, then moves back to
// the same cell in the second copy with the transition off.

const COPIES = 5;
const STRIP = REELS[0].length;
const SPIN_MS = [1100, 1500, 1900];
const TEN = 10;
/** A win this many times the bet interrupts a run of ten. */
const BIG = 10;

const PAYS: { row: PayRow; line: SlotSymbol[]; pays: number }[] = [
  ...(Object.entries(THREE_KIND) as [SlotSymbol, number][]).map(([s, pays]) => ({ row: s, line: [s, s, s], pays })),
  { row: "cherry-2" as const, line: ["cherry", "cherry"] as SlotSymbol[], pays: CHERRY_PAYS[2] },
  { row: "cherry-1" as const, line: ["cherry"] as SlotSymbol[], pays: CHERRY_PAYS[1] },
].sort((a, b) => b.pays - a.pays);

export function SymbolFace({ symbol }: { symbol: SlotSymbol }) {
  switch (symbol) {
    case "zinc":
      return <span className={styles.znTile} aria-label="Zinc"><small>30</small>Zn</span>;
    case "seven":
      return <span className={styles.seven} aria-label="Seven">7</span>;
    case "bar":
      return <span className={styles.bar} aria-label="Bar">BAR</span>;
    default:
      return <Icon name={symbol} className={`${styles.fruit} ${styles[symbol]}`} label={SYMBOL_LABEL[symbol]} size="100%" />;
  }
}

export default function SlotMachine() {
  const { wallet } = useWallet();
  const [bet, setBet] = useState<number>(5);
  const [spinning, setSpinning] = useState(false);
  // Where each reel rests (a cell in its repeated strip) and whether the move
  // there is animated.
  const [pos, setPos] = useState<number[]>(() => [STRIP + 1, STRIP + 7, STRIP + 15]);
  const [moving, setMoving] = useState(false);
  const [landed, setLanded] = useState<boolean[]>([true, true, true]);
  const [result, setResult] = useState<SpinResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pulled, setPulled] = useState(false);
  /** Spins left in a run of ten, after the one that's turning. */
  const [more, setMore] = useState(0);
  const [spins, setSpins] = useState<{ bet: number; payout: number }[]>([]);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  // State lags a render behind, and a double-click mustn't start two spins.
  const busy = useRef(false);
  /** Ends the spin that's turning, right now. */
  const settle = useRef<(() => void) | null>(null);
  /** The wallet as it will be once the reels stop, if they haven't yet. */
  const owed = useRef<Wallet | null>(null);

  const house = useMemo(() => exactReturn(), []);
  const odds = useMemo(() => rowOdds(), []);

  useEffect(() => () => {
    timers.current.forEach(clearTimeout);
    // Walking away mid-spin still leaves you with what it paid.
    if (owed.current) announceWallet(owed.current);
  }, []);

  const spin = useCallback(async () => {
    if (busy.current || !wallet) return;
    if (bet > wallet.balance) {
      setMore(0);
      setError(wallet.balance === 0 ? "Out of zinc." : "Not enough zinc for that bet.");
      return;
    }
    busy.current = true;
    const later = (ms: number, fn: () => void) => timers.current.push(setTimeout(fn, ms));
    setError(null);
    setResult(null);
    setSpinning(true);
    setPulled(true);
    later(380, () => setPulled(false));

    const res = await walletAct({ type: "spin", bet }, { quiet: true });
    if (!res.ok || res.outcome?.type !== "spin") {
      setError(res.ok ? "The machine jammed. Try again." : res.error);
      if (res.wallet) announceWallet(res.wallet);
      setMore(0);
      setSpinning(false);
      busy.current = false;
      return;
    }
    const outcome = res.outcome.spin;
    const settled = res.wallet;
    // The bet leaves the wallet now; the win waits for the reels.
    announceWallet({ ...settled, balance: settled.balance - outcome.payout });
    owed.current = settled;

    const finish = () => {
      timers.current.forEach(clearTimeout);
      timers.current = [];
      settle.current = null;
      owed.current = null;
      setPulled(false);
      // Back to the second copy, with nothing to see.
      setMoving(false);
      setLanded([true, true, true]);
      setPos(outcome.stops.map((s) => s + STRIP));
      setResult(outcome);
      setSpinning(false);
      busy.current = false;
      announceWallet(settled);
      setSpins((all) => [...all, { bet: outcome.bet, payout: outcome.payout }]);

      const { kind, multiplier } = outcome.result;
      if (kind === "jackpot") slotWin("jackpot");
      else if (multiplier >= 10) slotWin("big");
      else if (outcome.payout > outcome.bet) slotWin("small");
      else if (outcome.payout > 0) coinClink(1);
      if (multiplier >= BIG) setMore(0);

      unlock("cas-first-spin");
      if (outcome.bet >= MAX_BET) unlock("cas-high-roller");
      if (kind === "three" || kind === "jackpot") unlock("cas-three");
      if (kind === "jackpot") unlock("cas-jackpot");
      if (settled.balance === 0) unlock("cas-ruin");
    };
    settle.current = () => { reelStop(2); finish(); };

    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { later(250, finish); return; }
    setLanded([false, false, false]);
    setMoving(true);
    setPos(outcome.stops.map((s) => s + STRIP * 3));
    outcome.stops.forEach((_, i) => later(SPIN_MS[i], () => {
      reelStop(i);
      setLanded((l) => l.map((v, j) => j === i || v));
    }));
    later(SPIN_MS[2] + 120, finish);
  }, [bet, wallet]);

  /** The lever, the big button, and Space all do this: start, or hurry up. */
  const pull = useCallback(() => {
    if (settle.current) settle.current();
    else void spin();
  }, [spin]);

  // A run of ten: the next one starts once you've had time to read the last.
  useEffect(() => {
    if (more === 0 || spinning || !result) return;
    const id = setTimeout(() => { setMore(more - 1); void spin(); }, result.payout > 0 ? 900 : 350);
    return () => clearTimeout(id);
  }, [more, spinning, result, spin]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.code !== "Space" || e.repeat || forThePage(e)) return;
      if ((e.target as HTMLElement)?.tagName === "BUTTON") return;
      e.preventDefault();
      pull();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pull]);

  // Keep the chosen chip affordable when the balance drops.
  useEffect(() => {
    if (!wallet || spinning || bet <= wallet.balance) return;
    const fits = [...BETS].reverse().find((b) => b <= wallet.balance);
    if (fits) setBet(fits);
  }, [wallet, bet, spinning]);

  const paid = result?.payout ?? 0;
  const row = result ? payRow(result.line) : null;
  // Which reels made the win: all three, or the cherries from the left.
  const lit = row === null ? 0 : row === "cherry-1" ? 1 : row === "cherry-2" ? 2 : 3;
  const broke = wallet !== null && wallet.balance < BETS[0];
  const says = error ?? (spinning ? "Good luck"
    : result?.result.kind === "jackpot" ? `Jackpot, ${fmt(paid)}`
    : result && paid > 0 ? result.result.label
    : result ? "Nothing this time"
    : broke ? "Out of zinc" : "Pull the lever");

  return (
    <Play>
      <div className={styles.wallet}>
        <WalletBar links={[{ href: "/games/prizes", label: "Prize counter →" }]} />
      </div>
      <Mat>
        <div className={`${styles.machine} ${result?.result.kind === "jackpot" ? styles.jackpot : ""}`}>
          <span className={`${styles.beacon} ${spinning || paid > 0 ? styles.beaconOn : ""}`} aria-hidden />
          <div className={styles.sign}>
            <span className={styles.signSmall}>Luck o&apos; the</span>
            <span className={styles.signBig}>LAB</span>
          </div>

          <div className={styles.window}>
            <span className="sr-only" aria-live="polite" aria-atomic>
              {result ? `${result.line.map((s) => SYMBOL_LABEL[s]).join(", ")}. ${says}${paid > 0 ? `, pays ${fmt(paid)}` : ""}.` : ""}
            </span>
            {REELS.map((strip, i) => (
              <div key={i} className={`${styles.reel} ${landed[i] ? "" : styles.reelBlur}`} aria-hidden>
                <div
                  className={styles.strip}
                  style={{
                    transform: `translateY(calc(var(--cell) * ${-(pos[i] - 1)}))`,
                    transition: moving ? `transform ${SPIN_MS[i]}ms cubic-bezier(0.15, 0.6, 0.25, 1.02)` : "none",
                  }}
                >
                  {Array.from({ length: COPIES }, (_, c) => strip.map((sym, j) => (
                    <div key={`${c}-${j}`} className={styles.cell}><SymbolFace symbol={sym} /></div>
                  )))}
                </div>
                {i < lit && <span className={styles.lit} />}
              </div>
            ))}
            <span className={styles.payline} aria-hidden />
          </div>

          <p className={`${styles.led} ${paid > 0 ? styles.ledWin : ""}`} role={error ? "alert" : undefined}>{says}</p>
          <dl className={styles.meters}>
            <div><dt>Credit</dt><dd>{wallet ? fmt(wallet.balance) : "0"}</dd></div>
            <div><dt>Bet</dt><dd>{bet}</dd></div>
            <div><dt>Paid</dt><dd>{fmt(paid)}</dd></div>
          </dl>

          <div className={styles.chips} role="radiogroup" aria-label="Bet">
            {BETS.map((b) => (
              <button key={b} type="button" role="radio" aria-checked={bet === b} className={styles.chip}
                onClick={() => setBet(b)} disabled={spinning || more > 0 || (wallet !== null && b > wallet.balance)}>
                {b}
              </button>
            ))}
          </div>
          <div className={styles.controls}>
            <button type="button" className={styles.spin} onClick={pull} disabled={!wallet || (broke && !spinning)}>
              {spinning ? "Stop the reels" : `Spin for ${bet}`}
            </button>
            <button type="button" className={styles.ten} onClick={() => { if (more > 0) setMore(0); else { setMore(TEN - 1); if (!spinning) void spin(); } }} disabled={!wallet || broke}
              title={`Ten spins in a row. It stops early if one pays ${BIG} times the bet.`}>
              {more > 0 ? `${more} to go` : "Ten spins"}
            </button>
          </div>

          <div className={styles.tray} aria-hidden>
            {paid > 0 && result && Array.from({ length: Math.min(12, result.result.multiplier) }, (_, i) => (
              <span key={`${spins.length}-${i}`} className={styles.trayCoin} style={{ left: `${10 + ((i * 37) % 80)}%`, animationDelay: `${i * 60}ms` }} />
            ))}
          </div>

          <button type="button" className={`${styles.lever} ${pulled ? styles.leverPulled : ""}`} onClick={pull} disabled={!wallet || (broke && !spinning)} aria-label={spinning ? "Stop the reels" : "Pull the lever"}>
            <span className={styles.leverKnob} />
          </button>
        </div>
      </Mat>

      <Side>
        {broke && (
          <Panel title="Out of zinc">
            <p className={styles.small}>Win any game to earn some back. The first win in each one pays full price every day, and there&apos;s {DAILY_BONUS} a day just for turning up.</p>
          </Panel>
        )}
        <Panel title="What it pays">
          <table className={styles.pays}>
            <thead><tr><th scope="col">Middle row</th><th scope="col">For {bet}</th><th scope="col">1 in</th></tr></thead>
            <tbody>
              {PAYS.map((p) => (
                <tr key={p.row} data-hit={p.row === row || undefined}>
                  <td>{p.line.map((s, i) => <SymbolFace key={i} symbol={s} />)}{p.line.length < 3 && <small>first</small>}</td>
                  <td>{fmt(p.pays * bet)}</td>
                  <td>{fmt(Math.round(1 / odds[p.row]))}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className={styles.small}>
            {CURRENCY.symbol} stands in for anything. For every 100 you put in, the machine gives back {(house.rtp * 100).toFixed(1)} in the long run. The house always wins, slowly.
          </p>
        </Panel>
        {spins.length > 0 && <Visit spins={spins} rtp={house.rtp} />}
        {wallet && wallet.stats.spins > 0 && (
          <Panel title="Since you started">
            <Ledger rows={[["Spins", fmt(wallet.stats.spins)], ["Put in", fmt(wallet.stats.wagered)], ["Paid out", fmt(wallet.stats.won)], ["Best spin", fmt(wallet.stats.biggestWin)]]} />
          </Panel>
        )}
      </Side>
    </Play>
  );
}

/** You against the odds: what you're up or down, and what you'd expect to be. */
function Visit({ spins, rtp }: { spins: { bet: number; payout: number }[]; rtp: number }) {
  const W = 240;
  const H = 92;
  let net = 0;
  let due = 0;
  const line = [{ net: 0, due: 0 }, ...spins.map((s) => ({ net: (net += s.payout - s.bet), due: (due -= s.bet * (1 - rtp)) }))];
  const high = Math.max(1, ...line.map((p) => p.net));
  const low = Math.min(-1, ...line.map((p) => Math.min(p.net, p.due)));
  const x = (i: number) => (i / Math.max(10, line.length - 1)) * W;
  const y = (v: number) => 4 + ((high - v) / (high - low)) * (H - 8);
  const path = (of: "net" | "due") => line.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(p[of]).toFixed(1)}`).join("");
  const average = Math.round(-due);
  return (
    <Panel title="This visit">
      <svg className={styles.visit} viewBox={`0 0 ${W} ${H}`} role="img" aria-label="What you're up or down, spin by spin, with the average as a dashed line">
        <line x1="0" x2={W} y1={y(0)} y2={y(0)} />
        <path data-due d={path("due")} />
        <path d={path("net")} />
        <circle cx={x(line.length - 1)} cy={y(net)} r="3.5" />
      </svg>
      <p className={styles.small}>
        {net === 0 ? "Even" : net > 0 ? `Up ${fmt(net)}` : `Down ${fmt(-net)}`} after {spins.length === 1 ? "one spin" : `${spins.length} spins`}. The dashed line is the average: {average === 0 ? "about even" : `down ${fmt(average)}`} by now.
      </p>
    </Panel>
  );
}
