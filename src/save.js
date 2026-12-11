// Spielstand, Shop-Daten und Missionen. Alles bleibt lokal im Browser (localStorage).

const KEY = 'skydash_save_v1';

export const SKINS = [
  { id: 'bolt',   name: 'Bolt',    body: 0xeef1fb, accent: 0xff6a14, glow: 0x33ffff, tip: 0xff3399, price: 0,     cur: 'coins' },
  { id: 'minzi',  name: 'Minzi',   body: 0xa8f0d2, accent: 0x7b4dff, glow: 0xff66cc, tip: 0xffe066, price: 1500,  cur: 'coins' },
  { id: 'sunset', name: 'Sunset',  body: 0xffc39a, accent: 0xe8344e, glow: 0xffd23f, tip: 0xff5a36, price: 4000,  cur: 'coins' },
  { id: 'nacht',  name: 'Nacht',   body: 0x26304f, accent: 0x29d3ff, glow: 0xff3df2, tip: 0x29d3ff, price: 8,     cur: 'gems'  },
  { id: 'gold',   name: 'Gold',    body: 0xffcc33, accent: 0x2a2a35, glow: 0xffffff, tip: 0xff3355, price: 25000, cur: 'coins', metal: true },
];

export const UPGRADES = [
  { id: 'magnet', name: 'Magnet',  desc: 'Zieht alle Münzen an',          base: 8,  per: 2.5 },
  { id: 'shield', name: 'Schild',  desc: 'Schützt vor einem Treffer',     base: 10, per: 3   },
  { id: 'rocket', name: 'Jetpack', desc: 'Flieg über alles hinweg',       base: 5,  per: 1.5 },
];
export const UPGRADE_COSTS = [300, 750, 1600, 3200, 6500];
export const MAX_LEVEL = UPGRADE_COSTS.length;

export const DAILY = [
  { coins: 100 }, { coins: 200 }, { coins: 300 }, { gems: 1 },
  { coins: 500 }, { coins: 800 }, { gems: 3 },
];

// Missionsvorlagen. run=true heisst "in einem Lauf" (Bestwert zählt), sonst wird summiert.
const TEMPLATES = [
  { type: 'coins',    run: true,  goal: L => 60 + 40 * L,   text: n => `Sammle ${n} Münzen in einem Lauf` },
  { type: 'dist',     run: true,  goal: L => 500 + 300 * L, text: n => `Laufe ${n} m in einem Lauf` },
  { type: 'score',    run: true,  goal: L => 1500 + 1500 * L, text: n => `Erreiche ${n} Punkte` },
  { type: 'combo',    run: true,  goal: L => 15 + 5 * L,    text: n => `Schaffe eine Münz-Combo von ${n}` },
  { type: 'nearmiss', run: true,  goal: L => 2 + L,         text: n => `${n} knappe Ausweicher in einem Lauf` },
  { type: 'nocoin',   run: true,  goal: L => 200 + 100 * L, text: n => `Laufe ${n} m ohne eine Münze` },
  { type: 'jumps',    run: false, goal: L => 20 + 10 * L,   text: n => `Springe ${n} Mal` },
  { type: 'slides',   run: false, goal: L => 15 + 8 * L,    text: n => `Rutsche ${n} Mal` },
  { type: 'powerups', run: false, goal: L => 3 + L,         text: n => `Sammle ${n} Power-ups` },
  { type: 'gems',     run: false, goal: L => 2 + Math.floor(L / 2), text: n => `Sammle ${n} Diamanten` },
];

function defaults() {
  return {
    coins: 0, gems: 3, best: 0, bestDist: 0, mult: 1, missionLevel: 0,
    upgrades: { magnet: 0, shield: 0, rocket: 0 },
    skins: ['bolt'], skin: 'bolt',
    missions: [],
    daily: { last: '', streak: 0 },
    sfx: true, music: true, quality: 'auto',
    totals: { runs: 0, coins: 0, dist: 0 },
  };
}

export const save = load();

function load() {
  let data = defaults();
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      data = Object.assign(data, parsed);
      data.upgrades = Object.assign(defaults().upgrades, parsed.upgrades || {});
      data.totals = Object.assign(defaults().totals, parsed.totals || {});
      data.daily = Object.assign(defaults().daily, parsed.daily || {});
    }
  } catch (e) { /* Speicher nicht verfügbar: mit Standardwerten spielen */ }
  if (!Array.isArray(data.missions) || data.missions.length !== 3) data.missions = newMissionSet(data.missionLevel);
  return data;
}

export function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* ignorieren */ }
}

export function newMissionSet(level) {
  const pool = TEMPLATES.slice();
  const out = [];
  while (out.length < 3) {
    const t = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
    out.push({ type: t.type, run: t.run, goal: t.goal(level), progress: 0, done: false });
  }
  return out;
}

export function missionText(m) {
  const t = TEMPLATES.find(x => x.type === m.type);
  return t ? t.text(m.goal) : m.type;
}

export function missionReward(level) { return 150 + 75 * level; }

export function upgradeDuration(id) {
  const u = UPGRADES.find(x => x.id === id);
  return u.base + u.per * (save.upgrades[id] || 0);
}

function localDate(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// Gibt den Belohnungstag (0..6) zurück, wenn heute noch nicht abgeholt wurde, sonst -1.
export function dailyPending() {
  const today = localDate(new Date());
  if (save.daily.last === today) return -1;
  const y = new Date(); y.setDate(y.getDate() - 1);
  const streak = save.daily.last === localDate(y) ? save.daily.streak % 7 : 0;
  return streak;
}

export function claimDaily() {
  const day = dailyPending();
  if (day < 0) return null;
  const r = DAILY[day];
  save.coins += r.coins || 0;
  save.gems += r.gems || 0;
  save.daily.last = localDate(new Date());
  save.daily.streak = day + 1;
  persist();
  return r;
}
