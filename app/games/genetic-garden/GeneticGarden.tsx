"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Icon from "@/app/_components/Icon";
import { postResult, recordPlayed, recordWin, unlock } from "@/lib/arcade";
import { readKept, useKeep } from "@/lib/useKept";
import { useRecord } from "@/lib/useRecord";
import { Bar, Button, Choice, Dock, Ledger, Mat, Panel, Play, Side } from "../_components/Play";
import SaveSlot from "../_components/SaveSlot";
import { CONTRACTS, chanceOf, crossPlants, genotypeLabel, makeOrders, matchingContracts, offspring, phenotype, starterPlants, wants, type Order, type Plant } from "./engine";
import Flower from "./Flower";
import styles from "./garden.module.css";

// Cross two plants, see what comes up, and fill the order book. engine.ts has
// the genetics; this is the bench and the beds.

const BEDS = 14;
const STARTERS = 6;
const BOOKS = [
  { value: "classic", label: "The catalog", title: "The same six orders every time" },
  { value: "new", label: "New orders", title: "Six orders written just now" },
];
const SLIPS = [
  { value: 0, label: "Never", title: "Children get exactly what their parents pass on" },
  { value: 0.05, label: "Sometimes", title: "One gene in twenty changes on the way" },
  { value: 0.12, label: "Often", title: "One gene in eight changes on the way" },
];

interface GardenState {
  plants: Plant[]; selected: number[]; completed: string[]; crosses: number; nextId: number; assayed: number[]; research: number; mutationRate: number;
  stableRun?: boolean;
  /** Left out for the catalogue, which is what every older save holds. */
  orders?: Order[];
}
const fresh = (orders?: Order[], mutationRate = 0.05): GardenState => ({ plants: starterPlants(), selected: [], completed: [], crosses: 0, nextId: STARTERS + 1, assayed: [], research: 6, mutationRate, stableRun: true, orders });
const isGardenState = (v: unknown): v is GardenState => {
  const s = v as GardenState;
  return !!s && typeof s === "object" && Array.isArray(s.plants) && Array.isArray(s.completed) && Array.isArray(s.assayed) && Array.isArray(s.selected) && typeof s.nextId === "number" && typeof s.mutationRate === "number" && (s.orders === undefined || Array.isArray(s.orders));
};
const pct = (p: number) => (p === 0 ? "no chance" : p < 0.01 ? "under 1%" : `${Math.round(p * 100)}%`);

export default function GeneticGarden() {
  const [garden, setGarden] = useState<GardenState>(() => fresh());
  const [ready, setReady] = useState(false);
  const orders = garden.orders ?? CONTRACTS;
  const mode = garden.orders ? "orders" : "advanced-catalogue";
  const best = useRecord("genetic-garden", mode, "few");
  const done = garden.completed.length === orders.length;
  const reported = useRef(false);

  useEffect(() => {
    recordPlayed("genetic-garden");
    const kept = readKept("genetic-garden", isGardenState);
    if (kept) setGarden(kept);
    setReady(true);
  }, []);
  useKeep("genetic-garden", () => (!ready ? undefined : done || garden.crosses === 0 ? null : garden));

  const chosen = garden.selected.map((id) => garden.plants.find((p) => p.id === id)).filter((p): p is Plant => !!p);
  const known = (p: Plant) => garden.assayed.includes(p.id);
  const pair = chosen.length === 2;
  const full = garden.plants.length >= BEDS;
  const odds = useMemo(() => (pair && chosen.every((p) => garden.assayed.includes(p.id)) ? offspring(chosen[0], chosen[1], garden.mutationRate) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [garden.selected, garden.assayed, garden.mutationRate]);

  const start = (to: string) => { reported.current = false; setGarden(fresh(to === "new" ? makeOrders() : undefined, garden.mutationRate)); };
  const select = (id: number) => setGarden((g) => ({ ...g, selected: g.selected.includes(id) ? g.selected.filter((n) => n !== id) : [...g.selected.slice(-1), id] }));

  function cross() {
    if (!pair || full) return;
    const child = crossPlants(chosen[0], chosen[1], garden.nextId, Math.random, garden.mutationRate);
    const completed = [...new Set([...garden.completed, ...matchingContracts(child, orders)])];
    const next: GardenState = { ...garden, plants: [...garden.plants, child], completed, crosses: garden.crosses + 1, nextId: garden.nextId + 1, stableRun: (garden.stableRun ?? false) && garden.mutationRate === 0 };
    setGarden(next);
    if (completed.length < orders.length || reported.current) return;
    reported.current = true;
    recordWin("genetic-garden");
    if (!garden.orders) {
      unlock("garden-catalogue");
      if (next.stableRun) unlock("garden-stable");
    }
    postResult({ game: "genetic-garden", event: "win", mode, score: Math.max(0, 2000 - next.crosses * 35 + next.research * 20), moves: next.crosses, meta: { mutationRate: next.mutationRate } });
    best.offer(next.crosses);
  }

  const assay = (id: number) => setGarden((g) => (g.research <= 0 || g.assayed.includes(id) ? g : { ...g, assayed: [...g.assayed, id], research: g.research - 1 }));
  const pull = (id: number) => setGarden((g) => ({ ...g, plants: g.plants.filter((p) => p.id !== id), selected: g.selected.filter((n) => n !== id), assayed: g.assayed.filter((n) => n !== id) }));

  const bench = chosen.length === 0 ? "Pick two plants to cross." : chosen.length === 1 ? `${chosen[0].name}, and one more.` : `${chosen[0].name} with ${chosen[1].name}.`;

  return (
    <Play>
      <Bar>
        <Choice label="Orders" options={BOOKS} value={garden.orders ? "new" : "classic"} onChange={start} />
        <Choice label="Mutations" show options={SLIPS} value={garden.mutationRate} onChange={(mutationRate) => setGarden((g) => ({ ...g, mutationRate }))} />
        <Button icon="again" onClick={() => start(garden.orders ? "new" : "classic")}>Start over</Button>
      </Bar>

      <Mat wide caption={`${garden.plants.length} of ${BEDS} beds planted`} style={{ alignContent: "start" }}>
        <ul className={styles.beds}>
          {garden.plants.map((plant) => {
            const look = phenotype(plant);
            const filled = plant.generation > 0 ? orders.filter((o) => matchingContracts(plant, [o]).length) : [];
            return (
              <li key={plant.id} className={styles.bed} data-new={plant.generation > 0 || undefined}>
                <button type="button" aria-pressed={garden.selected.includes(plant.id)} onClick={() => select(plant.id)}>
                  <Flower look={look} id={plant.id} />
                  <strong>{plant.name}</strong>
                  <span>{look.color}, {look.petals} petals</span>
                  <span>{look.height.toFixed(2)} tall, {look.drought ? "hardy" : "thirsty"}</span>
                  {known(plant) && <code>{genotypeLabel(plant)}</code>}
                </button>
                {filled.length > 0 && <em title={filled.map((o) => o.title).join(", ")}><Icon name="check" label={`Fills ${filled.map((o) => o.title).join(" and ")}`} /></em>}
                {plant.id > STARTERS && <button type="button" className={styles.pull} onClick={() => pull(plant.id)} aria-label={`Dig up ${plant.name}`} title="Dig it up"><Icon name="cross" /></button>}
              </li>
            );
          })}
        </ul>
        <Dock>
          <span>{full ? "Every bed is taken. Dig something up." : bench}</span>
          <Button kind="primary" icon="flower" disabled={!pair || full} onClick={cross}>Cross them</Button>
        </Dock>
      </Mat>

      <Side>
        {done && (
          <Panel title="Every order filled">
            <p className={styles.says} role="status">{garden.crosses} crosses. {best.best === garden.crosses ? "That's your best." : `Your best is ${best.best}.`}</p>
            <Button kind="primary" onClick={() => start("new")}>Take new orders</Button>
          </Panel>
        )}
        <Panel title="On the bench">
          <p className={styles.says} role="status">{bench}</p>
          <Button kind="primary" icon="flower" disabled={!pair || full} onClick={cross}>Cross them</Button>
          {full && <p className={styles.says}>Every bed is taken. Dig something up first.</p>}
          {chosen.filter((p) => !known(p)).map((p) => <Button key={p.id} disabled={garden.research <= 0} onClick={() => assay(p.id)}>Assay {p.name}</Button>)}
          <Ledger rows={[["Assays left", garden.research], ["Crosses", garden.crosses], ["Fewest", best.best ?? "–"]]} />
        </Panel>
        <Panel title="Orders">
          <ul className={styles.orders}>
            {orders.map((order) => {
              const filled = garden.completed.includes(order.id);
              const p = odds && !filled ? chanceOf(order, odds) : null;
              return (
                <li key={order.id} data-done={filled || undefined}>
                  <strong>{order.title}</strong>
                  <span>{wants(order)}</span>
                  {filled ? <b><Icon name="check" label="Filled" /></b> : p !== null && <b data-likely={p > 0 || undefined}>{pct(p)}</b>}
                </li>
              );
            })}
          </ul>
          <p className={styles.says}>{odds ? "The figures are the chance that one cross fills each order." : "Assay both plants on the bench to see the odds."}</p>
        </Panel>
        <Panel>
          <SaveSlot<GardenState> game="genetic-garden" getState={() => garden} validate={isGardenState}
            onLoad={(s) => { reported.current = s.completed.length === (s.orders ?? CONTRACTS).length; setGarden({ ...s, stableRun: s.stableRun ?? false }); }} />
        </Panel>
      </Side>
    </Play>
  );
}
