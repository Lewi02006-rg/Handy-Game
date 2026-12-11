// Lagerfund – Spieldaten: Gegenstände, Seltenheiten, Bezirke, Bieter, Upgrades, Sammlungen.

export const RARITIES = [
  { id: 0, name: 'Schrott',     color: '#8b8f98', hex: 0x8b8f98, xp: 2 },
  { id: 1, name: 'Gewöhnlich',  color: '#e9ecf2', hex: 0xe9ecf2, xp: 5 },
  { id: 2, name: 'Selten',      color: '#3fa9ff', hex: 0x3fa9ff, xp: 12 },
  { id: 3, name: 'Episch',      color: '#b45cff', hex: 0xb45cff, xp: 30 },
  { id: 4, name: 'Legendär',    color: '#ffb21e', hex: 0xffb21e, xp: 80 },
];

export const CATS = {
  tech:   { name: 'Retro-Tech' },
  musik:  { name: 'Musik' },
  kunst:  { name: 'Kunst & Antik' },
  sport:  { name: 'Sport' },
  schatz: { name: 'Schätze' },
  fahr:   { name: 'Fahrzeuge' },
  moebel: { name: 'Möbel' },
  schrott:{ name: 'Krempel' },
};

// size: 's' = passt in Kisten/Koffer/Tresor, 'l' = steht frei im Raum
// fake: Wahrscheinlichkeit einer Fälschung (nur per Gutachten erkennbar)
// show: Skalierung für die große Fund-Präsentation
export const ITEMS = [
  // Krempel
  { id: 'tires',     name: 'Altreifen',            cat: 'schrott', r: 0, v: [5, 25],       size: 'l', show: 1.4 },
  { id: 'paint',     name: 'Farbeimer',            cat: 'schrott', r: 0, v: [2, 15],       size: 's', show: 2.2 },
  { id: 'papers',    name: 'Alte Akten',           cat: 'schrott', r: 0, v: [1, 12],       size: 's', show: 2.4 },
  // Gewöhnlich
  { id: 'phone',     name: 'Wählscheibentelefon',  cat: 'tech',    r: 1, v: [30, 95],      size: 's', show: 3.0 },
  { id: 'boombox',   name: 'Ghettoblaster',        cat: 'tech',    r: 1, v: [60, 180],     size: 's', show: 2.0 },
  { id: 'camera',    name: 'Sofortbildkamera',     cat: 'tech',    r: 1, v: [40, 140],     size: 's', show: 4.0 },
  { id: 'skate',     name: 'Skateboard',           cat: 'sport',   r: 1, v: [30, 110],     size: 'l', show: 1.6 },
  { id: 'gloves',    name: 'Boxhandschuhe',        cat: 'sport',   r: 1, v: [25, 85],      size: 's', show: 3.0 },
  { id: 'floorlamp', name: 'Stehlampe',            cat: 'moebel',  r: 1, v: [40, 120],     size: 'l', show: 0.8 },
  { id: 'records',   name: 'Plattenkiste',         cat: 'musik',   r: 1, v: [50, 220],     size: 's', show: 2.6 },
  // Selten
  { id: 'tv',        name: 'Röhrenfernseher',      cat: 'tech',    r: 2, v: [80, 260],     size: 'l', show: 1.2 },
  { id: 'console',   name: 'Retro-Konsole',        cat: 'tech',    r: 2, v: [120, 420],    size: 's', show: 2.4 },
  { id: 'bike',      name: 'Rennrad',              cat: 'fahr',    r: 2, v: [150, 520],    size: 'l', show: 0.9 },
  { id: 'trumpet',   name: 'Trompete',             cat: 'musik',   r: 2, v: [180, 520],    size: 's', show: 2.2 },
  { id: 'armchair',  name: 'Ohrensessel',          cat: 'moebel',  r: 2, v: [160, 480],    size: 'l', show: 1.0 },
  { id: 'sneakers',  name: 'Limitierte Sneaker',   cat: 'sport',   r: 2, v: [200, 720],    size: 's', show: 3.0 },
  { id: 'trophy',    name: 'Meisterpokal',         cat: 'sport',   r: 2, v: [120, 380],    size: 's', show: 2.4 },
  { id: 'globe',     name: 'Antiker Globus',       cat: 'kunst',   r: 2, v: [150, 460],    size: 's', show: 2.0, fake: 0.15 },
  { id: 'vase',      name: 'Porzellanvase',        cat: 'kunst',   r: 2, v: [120, 640],    size: 's', show: 2.0, fake: 0.3 },
  // Episch
  { id: 'guitar',    name: 'E-Gitarre',            cat: 'musik',   r: 3, v: [600, 2200],   size: 'l', show: 1.0 },
  { id: 'neon',      name: 'Neon-Schild',          cat: 'kunst',   r: 3, v: [400, 1400],   size: 'l', show: 1.8 },
  { id: 'arcade',    name: 'Arcade-Automat',       cat: 'tech',    r: 3, v: [900, 2800],   size: 'l', show: 0.62 },
  { id: 'jukebox',   name: 'Jukebox',              cat: 'musik',   r: 3, v: [1200, 3800],  size: 'l', show: 0.72 },
  { id: 'painting',  name: 'Ölgemälde',            cat: 'kunst',   r: 3, v: [300, 6000],   size: 'l', show: 1.4, fake: 0.35 },
  { id: 'bust',      name: 'Marmorbüste',          cat: 'kunst',   r: 3, v: [600, 2400],   size: 'l', show: 1.4, fake: 0.25 },
  { id: 'clock',     name: 'Standuhr',             cat: 'moebel',  r: 3, v: [700, 2600],   size: 'l', show: 0.56 },
  { id: 'watch',     name: 'Luxusuhr',             cat: 'schatz',  r: 3, v: [1500, 6000],  size: 's', show: 7.0, fake: 0.3 },
  { id: 'moto',      name: 'Oldtimer-Motorrad',    cat: 'fahr',    r: 3, v: [2500, 9000],  size: 'l', show: 0.6 },
  // Legendär
  { id: 'goldbars',  name: 'Goldbarren',           cat: 'schatz',  r: 4, v: [8000, 16000], size: 's', show: 3.2 },
  { id: 'ring',      name: 'Diamantring',          cat: 'schatz',  r: 4, v: [4000, 15000], size: 's', show: 7.0, fake: 0.25 },
  { id: 'treasure',  name: 'Piratenschatz',        cat: 'schatz',  r: 4, v: [10000, 30000],size: 'l', show: 1.3 },
  { id: 'armor',     name: 'Ritterrüstung',        cat: 'kunst',   r: 4, v: [6000, 20000], size: 'l', show: 0.6 },
];
export const ITEM = Object.fromEntries(ITEMS.map(i => [i.id, i]));

export const CONDITIONS = [
  { name: 'Defekt',      f: 0.35, w: 1 },
  { name: 'Gebraucht',   f: 0.75, w: 3 },
  { name: 'Gut',         f: 1.0,  w: 4 },
  { name: 'Wie neu',     f: 1.35, w: 2 },
  { name: 'Originalverpackt', f: 1.8, w: 0.5 },
];

// Behälter: welche Gegenstände drin liegen können
export const CONTAINERS = {
  box:   { name: 'Umzugskarton', node: 'A_c_box',   slots: [1, 2], bias: 0,   tags: ['s'] },
  crate: { name: 'Holzkiste',    node: 'A_c_crate', slots: [1, 3], bias: 0.3, tags: ['s'] },
  suit:  { name: 'Koffer',       node: 'A_c_suit',  slots: [1, 2], bias: 0.6, tags: ['s'], prefer: ['watch', 'ring', 'papers', 'camera'] },
  trunk: { name: 'Überseetruhe', node: 'A_c_trunk', slots: [1, 3], bias: 0.9, tags: ['s'], prefer: ['globe', 'vase', 'trumpet', 'watch'] },
  safe:  { name: 'Tresor',       node: 'A_c_safe',  slots: [1, 2], bias: 2.0, tags: ['s'], prefer: ['goldbars', 'watch', 'ring', 'papers'] },
};

// Bezirke: höheres Level = wertvollere Lager
export const DISTRICTS = [
  { id: 'ind',   name: 'Industriegebiet', lvl: 1,  luck: 0.0, price: 1.0, sizes: [2, 2, 3],    tint: 0x7fa9ff, desc: 'Viel Krempel, ab und zu ein Glücksgriff.' },
  { id: 'hafen', name: 'Hafen',           lvl: 3,  luck: 0.5, price: 1.6, sizes: [2, 3, 3],    tint: 0x4fd6c7, desc: 'Seecontainer-Ware und Überseetruhen.' },
  { id: 'alt',   name: 'Altstadt',        lvl: 6,  luck: 1.1, price: 2.6, sizes: [3, 3, 4],    tint: 0xffb36b, desc: 'Antiquitäten, Kunst und Erbstücke.' },
  { id: 'villa', name: 'Villenviertel',   lvl: 10, luck: 1.9, price: 4.5, sizes: [3, 4, 4],    tint: 0xffd45e, desc: 'Nur für Profis. Hier liegt das große Geld.' },
];

export const BIDDER_POOL = [
  { name: 'Rudi',   style: 'vorsichtig', color: '#5aa7ff', quote: ['Zu teuer für Krempel.', 'Ich bin raus.', 'Na gut, einmal noch.'] },
  { name: 'Moni',   style: 'sammlerin',  color: '#ff6fb0', quote: ['Ich hab da was gesehen…', 'Das will ich!', 'Mein Bauch sagt ja.'] },
  { name: 'Kalle',  style: 'angeber',    color: '#ffb23f', quote: ['Ha! Mehr!', 'Das ist meins!', 'Kleingeld!'] },
  { name: 'Viktor', style: 'hai',        color: '#4fe3a7', quote: ['Interessant.', 'Ich kenne den Wert.', 'Kalkuliert.'] },
  { name: 'Jasmin', style: 'sammlerin',  color: '#c58bff', quote: ['Oh, ein Schätzchen?', 'Das passt in meinen Laden.', 'Ich steige ein.'] },
  { name: 'Bodo',   style: 'vorsichtig', color: '#9ad35a', quote: ['Hm…', 'Mal sehen.', 'Das reicht mir.'] },
  { name: 'Ferhat', style: 'hai',        color: '#ff7a5c', quote: ['Ich biete.', 'Ruhig bleiben.', 'Sicher ist sicher.'] },
  { name: 'Gisela', style: 'angeber',    color: '#ffe066', quote: ['Ich hab Zeit und Geld!', 'Nicht mit mir!', 'Höher!'] },
];

export const UPGRADES = [
  { id: 'lamp',  name: 'Taschenlampe',    desc: 'Länger besichtigen, breiterer Lichtkegel',  costs: [400, 1200, 3500, 9000, 22000] },
  { id: 'eye',   name: 'Gutachter-Auge',  desc: 'Genauere Schätzung, erkennt Seltenheit',    costs: [600, 1800, 5000, 12000, 30000] },
  { id: 'talk',  name: 'Verhandlung',     desc: 'Bessere Angebote beim Verkauf',              costs: [500, 1500, 4200, 10000, 26000] },
  { id: 'net',   name: 'Kontakte',        desc: 'Mehr Auktionen am Tag, Bieter-Infos',        costs: [800, 2400, 6500, 16000, 38000] },
  { id: 'pick',  name: 'Schlosser-Set',   desc: 'Tresore leichter knacken',                   costs: [500, 1400, 3800, 9500, 24000] },
  { id: 'van',   name: 'Transporter',     desc: 'Mehr Platz im Lager (+6 je Stufe)',          costs: [700, 2000, 5500, 14000, 32000] },
];

export const SETS = [
  { id: 'tech',   name: 'Retro-Tech',     items: ['phone', 'boombox', 'camera', 'tv', 'console', 'arcade'], bonus: '+10 % Verkaufspreis für Retro-Tech', cat: 'tech' },
  { id: 'musik',  name: 'Bühne frei',     items: ['records', 'trumpet', 'guitar', 'jukebox'],             bonus: '+10 % Verkaufspreis für Musik', cat: 'musik' },
  { id: 'kunst',  name: 'Museumsreif',    items: ['vase', 'globe', 'painting', 'bust', 'neon', 'armor'],  bonus: '+10 % Verkaufspreis für Kunst & Antik', cat: 'kunst' },
  { id: 'sport',  name: 'Champion',       items: ['skate', 'gloves', 'sneakers', 'trophy'],               bonus: '+10 % Verkaufspreis für Sport', cat: 'sport' },
  { id: 'wohnen', name: 'Gute Stube',     items: ['floorlamp', 'armchair', 'clock'],                      bonus: '+10 % Verkaufspreis für Möbel', cat: 'moebel' },
  { id: 'fahr',   name: 'Benzin im Blut', items: ['bike', 'moto'],                                        bonus: '+10 % Verkaufspreis für Fahrzeuge', cat: 'fahr' },
  { id: 'schatz', name: 'Schatzjäger',    items: ['watch', 'ring', 'goldbars', 'treasure'],               bonus: '+10 % auf alles', cat: '*' },
  { id: 'krempel',name: 'Messie',         items: ['tires', 'paint', 'papers'],                            bonus: '+1 Auktion pro Tag', cat: null },
];

export const TRENDS = [
  null, null,
  { cat: 'tech',   text: 'Retro-Welle: Tech-Fundstücke +40 %', f: 1.4 },
  { cat: 'musik',  text: 'Festival-Saison: Musik +40 %',        f: 1.4 },
  { cat: 'kunst',  text: 'Kunstmesse: Kunst & Antik +35 %',     f: 1.35 },
  { cat: 'sport',  text: 'Sportsommer: Sport +40 %',            f: 1.4 },
  { cat: 'moebel', text: 'Vintage-Boom: Möbel +40 %',           f: 1.4 },
  { cat: 'fahr',   text: 'Oldtimer-Treffen: Fahrzeuge +35 %',   f: 1.35 },
  { cat: 'schatz', text: 'Goldpreis steigt: Schätze +25 %',     f: 1.25 },
];

export const BUYERS = ['Herr Albers', 'Frau Yilmaz', 'Trödel-Tom', 'Sammler Krüger', 'Frau Novak', 'Antik Weber', 'Retro-Ralf', 'Lady Liesl', 'Dr. Brandt', 'Hipster Henni'];

export const levelXP = L => Math.round(120 * Math.pow(L, 1.55));

export const fmt = n => {
  n = Math.round(n);
  const s = Math.abs(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return (n < 0 ? '−' : '') + s + ' €';
};
