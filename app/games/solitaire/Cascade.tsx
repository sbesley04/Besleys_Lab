"use client";

import { useEffect, useRef } from "react";
import { deckSheet, type Deck } from "@/lib/decks";
import type { Card } from "./engine";
import styles from "./solitaire.module.css";

// What a finished game of solitaire has done since 1990: the cards jump off
// their piles and bounce away, and leave a trail.

interface Flier { img: HTMLCanvasElement; x: number; y: number; vx: number; vy: number }

export default function Cascade({ piles, deck }: { piles: Card[][]; deck: Deck }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d");
    const box = canvas.parentElement!;
    if (!ctx || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const base = box.getBoundingClientRect();
    const from = [...box.querySelectorAll("[data-foundation], [data-stock]")].map((n) => n.getBoundingClientRect());
    const size = box.querySelector(`.${styles.card}`)?.getBoundingClientRect();
    if (from.length === 0 || !size) return;
    const dpr = Math.min(2, devicePixelRatio);
    const [W, H, w, h] = [base.width, base.height, size.width, size.height];
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.scale(dpr, dpr);

    // Kings first, a pile at a time across.
    const queue: { card: Card; pile: number }[] = [];
    for (let k = 1; k <= 13; k++) piles.forEach((p, i) => { const card = p.at(-k); if (card) queue.push({ card, pile: i }); });
    queue.splice(56);

    const sheet = new Image();
    let raf = 0;
    let gone = false;
    sheet.onload = () => {
      if (gone) return;
      const [cw, ch] = [sheet.width / 13, sheet.height / 4];
      const print = (c: Card) => {
        const img = document.createElement("canvas");
        img.width = w * dpr;
        img.height = h * dpr;
        const g = img.getContext("2d")!;
        g.scale(dpr, dpr);
        g.beginPath();
        g.roundRect(0.5, 0.5, w - 1, h - 1, w * 0.075);
        g.save();
        g.clip();
        g.drawImage(sheet, (c.rank - 1) * cw, Math.min(3, c.suit) * ch, cw, ch, 0, 0, w, h);
        g.restore();
        g.strokeStyle = "rgba(27, 35, 42, 0.45)";
        g.stroke();
        return img;
      };
      const flying: Flier[] = [];
      let last = 0;
      let wait = 0;
      const tick = (now: number) => {
        const dt = Math.min(2.5, last ? (now - last) / 16.7 : 1);
        last = now;
        wait -= dt;
        if (wait <= 0 && queue.length) {
          const { card, pile } = queue.shift()!;
          const at = from[from.length - piles.length + pile] ?? from.at(-1)!;
          flying.push({ img: print(card), x: at.left - base.left, y: at.top - base.top, vx: (Math.random() < 0.72 ? -1 : 1) * (1.6 + Math.random() * 4.2), vy: -Math.random() * 4 });
          wait = 9;
        }
        for (let i = flying.length - 1; i >= 0; i--) {
          const f = flying[i];
          f.vy += 0.42 * dt;
          f.x += f.vx * dt;
          f.y += f.vy * dt;
          if (f.y > H - h) { f.y = H - h; f.vy *= -0.8; }
          ctx.drawImage(f.img, f.x, f.y, w, h);
          if (f.x < -w || f.x > W) flying.splice(i, 1);
        }
        if (queue.length || flying.length) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    };
    sheet.src = deckSheet(deck.id);
    return () => { gone = true; cancelAnimationFrame(raf); };
    // Once, for the game that was just won.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <canvas ref={ref} className={styles.cascade} aria-hidden />;
}
