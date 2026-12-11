// Spielstand – bleibt lokal auf dem Gerät (localStorage).
import { UPGRADES, SETS, levelXP } from './data.js';

const KEY = 'lagerfund_save_v1';

function defaults() {
  return {
    money: 1500,
    xp: 0,
    level: 1,
    day: 1,
    inv: [],          // { uid, id, value, cond, appraised, fake, found(Tag) }
    found: {},        // id -> Anzahl gefunden (Sammelbuch)
    bestFind: null,   // { id, value }
    stats: { units: 0, spent: 0, earned: 0, items: 0, safes: 0, bestProfit: 0 },
    up: Object.fromEntries(UPGRADES.map(u => [u.id, 0])),
    auctions: null,   // Tagesangebot
    trend: null,
    sfx: true,
    music: true,
    tutorial: true,
    uid: 1,
  };
}

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const d = defaults();
      const s = JSON.parse(raw);
      return { ...d, ...s, stats: { ...d.stats, ...s.stats }, up: { ...d.up, ...s.up } };
    }
  } catch (e) { /* kaputter Spielstand -> neu anfangen */ }
  return defaults();
}

export const save = load();

export function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* Speicher voll oder gesperrt */ }
}

export function resetSave() {
  const d = defaults();
  for (const k of Object.keys(save)) delete save[k];
  Object.assign(save, d);
  persist();
}

export const invCap = () => 12 + save.up.van * 6;

export function addXP(n) {
  save.xp += n;
  let ups = 0;
  while (save.xp >= levelXP(save.level)) { save.xp -= levelXP(save.level); save.level++; ups++; }
  return ups;
}

export function completedSets() {
  return SETS.filter(s => s.items.every(id => save.found[id]));
}

// Preisfaktor aus Sammlungs-Boni
export function setBonus(cat) {
  let f = 1;
  for (const s of completedSets()) if (s.cat === cat || s.cat === '*') f += 0.1;
  return f;
}
