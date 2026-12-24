"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./room.module.css";
import { unlock } from "@/lib/arcade";
import { baa, coinClink } from "@/lib/sound";
import { FLEECE_PAY, canShear, dayKey } from "@/lib/wallet";
import { useWallet, walletAct } from "@/lib/walletClient";

// The game room's residents: the Junimo that naps on the furniture and the
// sheep that stands on the floor. Both are easter eggs (see AGENTS.md); keep
// them.

// A small original moss sprite, very much asleep on the job.
export function Junimo() {
  return (
    <svg viewBox="0 0 38 36" width="38" height="36" aria-hidden>
      <path d="M18 9 C16 4 19 1 23 1" fill="none" stroke="#49683f" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M23 2 C29 1 30 6 25 8" fill="#88a953" stroke="#49683f" strokeWidth="1.1" />
      <path d="M5 27 C3 17 8 9 18 8 C29 8 35 17 33 27 C31 33 8 34 5 27Z" fill="#789a4d" stroke="#3e5d39" strokeWidth="1.6" />
      <path d="M8 20 C11 14 15 12 18 12 C24 12 28 15 30 20" fill="none" stroke="#b5cb76" strokeWidth="1" opacity=".85" />
      <ellipse cx="13.5" cy="21" rx="2.1" ry="1.35" fill="#253526" />
      <ellipse cx="23.5" cy="21" rx="2.1" ry="1.35" fill="#253526" />
      <path d="M15 26 Q18.5 28 22 26" fill="none" stroke="#253526" strokeWidth="1.25" strokeLinecap="round" />
      <circle cx="8" cy="27" r="1.2" fill="#d8ba62" opacity=".8" />
    </svg>
  );
}

// --- the sheep ---------------------------------------------------------------

const SHEAR_CLICKS = 5;
const LS_SHORN = "bl:sheep-shorn";
const today = () => dayKey(Date.now(), -new Date().getTimezoneOffset());

/** An old engraving of a ram. Five clicks shear it, and the wool is back the
 *  next day. With the golden fleece it pays, once a day, and the wallet keeps
 *  track of which day that was. */
export function Sheep() {
  const { wallet } = useWallet();
  const golden = (wallet?.owned["golden-fleece"] ?? 0) > 0;
  const [clicks, setClicks] = useState(0);
  const [shornHere, setShornHere] = useState(false);
  const [popping, setPopping] = useState(false);
  const [jeb, setJeb] = useState(false);
  const [shaking, setShaking] = useState(false);
  const shakeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const woolTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    try {
      // The date used to be saved as toDateString(); both mean today.
      setShornHere([today(), new Date().toDateString()].includes(localStorage.getItem(LS_SHORN) ?? ""));
      setJeb(localStorage.getItem("bl:jeb") === "1");
    } catch { /* storage blocked: a woolly sheep every visit */ }
    return () => {
      if (shakeTimer.current) clearTimeout(shakeTimer.current);
      if (woolTimer.current) clearTimeout(woolTimer.current);
    };
  }, []);

  // Buying the fleece regrows the wool on the spot, so there's something to shear.
  const shorn = golden && wallet ? !canShear(wallet, today()) : shornHere;
  const coat = golden ? "/engravings/ram-gold.webp" : "/engravings/ram.webp";

  function poke() {
    if (popping) return;
    if (shorn) {
      baa();
      return;
    }
    setShaking(true);
    if (shakeTimer.current) clearTimeout(shakeTimer.current);
    shakeTimer.current = setTimeout(() => setShaking(false), 320);
    const n = clicks + 1;
    setClicks(n);
    if (n < SHEAR_CLICKS) return;

    baa();
    setClicks(0);
    setPopping(true);
    setShornHere(true);
    woolTimer.current = setTimeout(() => setPopping(false), 700);
    unlock("egg-shear");
    try {
      localStorage.setItem(LS_SHORN, today());
    } catch { /* storage blocked */ }
    if (golden) void walletAct({ type: "shear" }).then((res) => { if (res.ok) coinClink(5); });
  }

  const label = shorn
    ? "A shorn ram. Its wool grows back tomorrow."
    : golden
      ? `A ram with a golden fleece. Shear it for ${FLEECE_PAY} zinc.`
      : "A ram, inexplicably";
  const bare = shorn || popping;
  return (
    <button type="button" className={`${styles.sheep} ${shaking ? styles.sheepShake : ""}`} onClick={poke} aria-label={label} title="baa">
      {/* eslint-disable-next-line @next/next/no-img-element -- two stacked cut-outs, already sized and compressed */}
      <img className={`ink-print ${jeb && !bare ? styles.jeb : ""}`} src={bare ? "/engravings/ram-shorn.webp" : coat} width={611} height={355} alt="" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {popping && <img className={`ink-print ${styles.fleece}`} src={coat} width={611} height={355} alt="" />}
    </button>
  );
}
