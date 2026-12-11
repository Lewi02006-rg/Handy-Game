// Sky Dash – 3D-Endlos-Runner. Modelle stammen aus assets/skydash.glb (gebaut in Blender / Higgsfield 3D Jutsu).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SoundEngine } from './audio.js';
import {
  save, persist, SKINS, UPGRADES, UPGRADE_COSTS, MAX_LEVEL, DAILY,
  newMissionSet, missionText, missionReward, upgradeDuration, dailyPending, claimDaily,
} from './save.js';

{
const $ = id => document.getElementById(id);
const LANES = [-2, 0, 2];
const GRAVITY = 34, JUMP_V = 11.5;
const HERO_HX = 0.36, HERO_HZ = 0.32, HERO_H = 1.25, HERO_H_SLIDE = 0.55;
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const ease = t => t * t * (3 - 2 * t);
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const shuffle = arr => { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; };
const vibrate = ms => { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) { /* nicht unterstützt */ } };
const speedAt = d => Math.min(14 + d * 0.0042, 30);

const sfx = new SoundEngine();
sfx.sfxOn = save.sfx; sfx.musicOn = save.music;

// ---------------- Renderer & Szene ----------------
const canvas = $('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.95;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 460);
scene.add(camera);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.55;
scene.fog = new THREE.Fog(0xbfe3ff, 45, 170);

const hemi = new THREE.HemisphereLight(0xdff1ff, 0x6a8a5a, 0.8);
const sun = new THREE.DirectionalLight(0xfff2dd, 1.7);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 14, bottom: -12, near: 1, far: 60 });
sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03;
scene.add(hemi, sun, sun.target);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.4, 0.35, 1.25);
composer.addPass(bloom);
composer.addPass(new OutputPass());

// Himmel mit Farbverlauf + Sterne
const skyU = { top: { value: new THREE.Color(0x3d8ee6) }, bottom: { value: new THREE.Color(0xbfe3ff) } };
const sky = new THREE.Mesh(new THREE.SphereGeometry(420, 32, 16), new THREE.ShaderMaterial({
  uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false,
  vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: 'uniform vec3 top; uniform vec3 bottom; varying vec3 vP; void main(){ float h = clamp(vP.y * 1.7 + 0.12, 0.0, 1.0); gl_FragColor = vec4(mix(bottom, top, pow(h, 0.75)), 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
}));
sky.renderOrder = -10;
scene.add(sky);
{
  const n = 900, p = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const v = new THREE.Vector3(rand(-1, 1), rand(0.05, 1), rand(-1, 1)).normalize().multiplyScalar(400);
    p.set([v.x, v.y, v.z], i * 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  var stars = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
  sky.add(stars);
}

// Leuchttextur für Partikel
const glowTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
})();

function fresnelMat(color, strength = 1) {
  return new THREE.ShaderMaterial({
    uniforms: { c: { value: new THREE.Color(color) }, o: { value: strength } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform vec3 c; uniform float o; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.2); gl_FragColor = vec4(c * (f * 1.6 + 0.07) * o, 1.0);\n#include <colorspace_fragment>\n}',
  });
}

// ---------------- Partikel ----------------
class Particles {
  constructor(n, size) {
    this.n = n; this.i = 0;
    this.pos = new Float32Array(n * 3); this.col = new Float32Array(n * 3);
    this.vel = new Float32Array(n * 3); this.base = new Float32Array(n * 3);
    this.life = new Float32Array(n); this.max = new Float32Array(n); this.grav = new Float32Array(n);
    for (let k = 0; k < n; k++) this.pos[k * 3 + 1] = -9999;
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    this.points = new THREE.Points(this.geo, new THREE.PointsMaterial({
      size, map: glowTex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    this.points.frustumCulled = false;
    scene.add(this.points);
    this.c = new THREE.Color();
  }
  emit(x, y, z, count, color, { speed = 3, up = 1.5, life = 0.6, grav = 5, spread = 0.2, dir = null } = {}) {
    this.c.set(color);
    for (let j = 0; j < count; j++) {
      const k = this.i; this.i = (this.i + 1) % this.n;
      this.pos[k * 3] = x + rand(-spread, spread); this.pos[k * 3 + 1] = y + rand(-spread, spread); this.pos[k * 3 + 2] = z + rand(-spread, spread);
      const a = rand(0, Math.PI * 2), b = rand(-1, 1), s = speed * rand(0.4, 1), r = Math.sqrt(1 - b * b);
      this.vel[k * 3] = Math.cos(a) * r * s + (dir ? dir.x : 0);
      this.vel[k * 3 + 1] = b * s + up;
      this.vel[k * 3 + 2] = Math.sin(a) * r * s + (dir ? dir.z : 0);
      this.base[k * 3] = this.c.r; this.base[k * 3 + 1] = this.c.g; this.base[k * 3 + 2] = this.c.b;
      this.life[k] = this.max[k] = life * rand(0.6, 1.2); this.grav[k] = grav;
    }
  }
  update(dt) {
    for (let k = 0; k < this.n; k++) {
      if (this.life[k] <= 0) continue;
      this.life[k] -= dt;
      if (this.life[k] <= 0) { this.pos[k * 3 + 1] = -9999; this.col[k * 3] = this.col[k * 3 + 1] = this.col[k * 3 + 2] = 0; continue; }
      this.vel[k * 3 + 1] -= this.grav[k] * dt;
      this.pos[k * 3] += this.vel[k * 3] * dt; this.pos[k * 3 + 1] += this.vel[k * 3 + 1] * dt; this.pos[k * 3 + 2] += this.vel[k * 3 + 2] * dt;
      const f = this.life[k] / this.max[k];
      this.col[k * 3] = this.base[k * 3] * f; this.col[k * 3 + 1] = this.base[k * 3 + 1] * f; this.col[k * 3 + 2] = this.base[k * 3 + 2] * f;
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.color.needsUpdate = true;
  }
}
const fx = new Particles(420, 0.32);
const bigFx = new Particles(120, 0.9);

// Geschwindigkeitslinien (am Kamera-Rahmen befestigt)
const LINE_N = 46;
const lineData = [];
const linePos = new Float32Array(LINE_N * 6);
for (let i = 0; i < LINE_N; i++) {
  let x = rand(-5, 5), y = rand(-3.5, 3.5);
  if (Math.abs(x) < 1.6 && Math.abs(y) < 1.2) x += x < 0 ? -2 : 2;
  lineData.push({ x, y, z: rand(-45, -3), len: rand(1.5, 4) });
}
const lineGeo = new THREE.BufferGeometry();
lineGeo.setAttribute('position', new THREE.BufferAttribute(linePos, 3).setUsage(THREE.DynamicDrawUsage));
const speedLines = new THREE.LineSegments(lineGeo, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, fog: false }));
speedLines.frustumCulled = false;
camera.add(speedLines);

// ---------------- Assets ----------------
const proto = {};
const ASSET_KEYS = ['hero', 'coin', 'gem', 'barrier', 'arch', 'wall', 'spikeball', 'pu_magnet', 'pu_shield', 'pu_rocket',
  'track', 'tree_round', 'tree_pine', 'tree_blossom', 'rock', 'crystals', 'mushroom', 'cloud'];

function make(key, { cast = false, receive = false } = {}) {
  const o = proto[key].clone();
  o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1);
  o.traverse(m => { if (m.isMesh) { m.castShadow = cast; m.receiveShadow = receive; } });
  return o;
}

// Objekt-Pools, damit beim Laufen kein Müll entsteht
const pools = {};
function definePool(key, factory) { pools[key] = { free: [], factory }; }
function take(key) { const p = pools[key]; const o = p.free.pop() || p.factory(); o.visible = true; scene.add(o); return o; }
function give(key, o) { scene.remove(o); pools[key].free.push(o); }

const OB = {
  barrier: { hx: 0.85, hz: 0.22, y0: 0, y1: 0.82 },
  arch: { hx: 0.95, hz: 0.25, y0: 0.92, y1: 1.9 },
  wall: { hx: 0.85, hz: 0.62, y0: 0, y1: 2.8 },
  spikeball: { hx: 0.6, hz: 0.6, y0: 0.1, y1: 1.3 },
};
const PU_COLORS = { magnet: 0xff4466, shield: 0x3d8bff, rocket: 0xff8a1a };
const ICONS = {
  magnet: '<svg viewBox="0 0 24 24"><path d="M5 3h4v9a3 3 0 0 0 6 0V3h4v9a7 7 0 0 1-14 0Z"/></svg>',
  shield: '<svg viewBox="0 0 24 24"><path d="M12 2 4 5v6c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11V5Z"/></svg>',
  rocket: '<svg viewBox="0 0 24 24"><path fill-rule="evenodd" d="M12 2c3 2 5 6 5 10l2 3v4l-4-2H9l-4 2v-4l2-3c0-4 2-8 5-10Zm0 7a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z"/></svg>',
};

// ---------------- Welt ----------------
const tiles = [], islands = [], clouds = [];
let hero, heroRoot, heroTilt, heroParts = {}, shieldBubble, magnetRing, recordGate;
const obstacles = [], items = [];

function setupWorld() {
  definePool('barrier', () => make('barrier', { cast: true }));
  definePool('arch', () => make('arch', { cast: true }));
  definePool('wall', () => make('wall', { cast: true }));
  definePool('spikeball', () => {
    const g = new THREE.Group(), pivot = new THREE.Group(), m = make('spikeball', { cast: true });
    m.position.y = -0.7; pivot.position.y = 0.7; pivot.add(m); g.add(pivot); g.userData.pivot = pivot;
    return g;
  });
  definePool('coin', () => make('coin'));
  definePool('gem', () => { const g = make('gem'); g.scale.setScalar(1.2); return g; });
  for (const k of ['magnet', 'shield', 'rocket']) {
    definePool(k, () => {
      const g = new THREE.Group(), m = make('pu_' + k);
      m.scale.setScalar(1.35); if (k === 'rocket') m.position.y = -0.25;
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.6, 24, 16), fresnelMat(PU_COLORS[k], 1.3));
      g.add(m, b); g.userData.model = m;
      return g;
    });
  }

  for (let i = 0; i < 17; i++) { const t = make('track', { receive: true }); scene.add(t); tiles.push(t); }

  const decorKeys = ['tree_round', 'tree_pine', 'tree_blossom', 'tree_round', 'rock', 'crystals', 'mushroom'];
  for (let i = 0; i < 18; i++) {
    const g = new THREE.Group(), base = make('track'), s = rand(0.35, 0.75);
    base.scale.setScalar(s);
    const paths = base.getObjectByName('TRACK_paths'); if (paths) paths.visible = false;
    g.add(base);
    const n = 1 + Math.floor(rand(0, 3));
    for (let j = 0; j < n; j++) {
      const d = make(pick(decorKeys));
      d.position.set(rand(-2.2, 2.2) * s, 0, rand(-3.6, 3.6) * s);
      d.scale.setScalar(rand(0.9, 1.5)); d.rotation.y = rand(0, 6.28);
      g.add(d);
    }
    g.userData.phase = rand(0, 6.28);
    scene.add(g); islands.push(g);
  }
  for (let i = 0; i < 26; i++) { const c = make('cloud'); c.scale.setScalar(rand(2, 5)); scene.add(c); clouds.push(c); }

  // Held
  heroRoot = new THREE.Group(); heroTilt = new THREE.Group(); heroRoot.add(heroTilt);
  hero = make('hero', { cast: true }); heroTilt.add(hero);
  hero.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); heroParts[o.name] = o; } });
  // Drehpunkte für Animationen setzen (Flamme oben, Antennenkugel mittig)
  for (const [name, top] of [['HERO_flame', true], ['HERO_tip', false]]) {
    const m = heroParts[name]; if (!m) continue;
    m.geometry = m.geometry.clone(); m.geometry.computeBoundingBox();
    const bb = m.geometry.boundingBox, c = new THREE.Vector3(); bb.getCenter(c);
    if (top) c.y = bb.max.y;
    m.geometry.translate(-c.x, -c.y, -c.z); m.position.copy(c);
  }
  shieldBubble = new THREE.Mesh(new THREE.SphereGeometry(0.95, 32, 20), fresnelMat(0x55b4ff, 0.85));
  shieldBubble.position.y = 0.68; shieldBubble.visible = false; heroRoot.add(shieldBubble);
  magnetRing = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.035, 8, 48), new THREE.MeshBasicMaterial({ color: 0xff4466, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
  magnetRing.rotation.x = Math.PI / 2; magnetRing.position.y = 0.4; magnetRing.visible = false; heroRoot.add(magnetRing);
  scene.add(heroRoot);
  applySkin(save.skin);

  // Rekord-Linie
  recordGate = new THREE.Group();
  const gc = document.createElement('canvas'); gc.width = 4; gc.height = 64;
  const gg = gc.getContext('2d'), gr = gg.createLinearGradient(0, 64, 0, 0);
  gr.addColorStop(0, 'rgba(255,200,60,0.9)'); gr.addColorStop(1, 'rgba(255,200,60,0)');
  gg.fillStyle = gr; gg.fillRect(0, 0, 4, 64);
  const curtain = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 2.6), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(gc), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  curtain.position.y = 1.3;
  recordGate.add(curtain, makeLabel('REKORD', 3.4));
  scene.add(recordGate);
}

function makeLabel(text, y) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128;
  const g = c.getContext('2d');
  g.font = '800 84px "Baloo 2", "Trebuchet MS", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 14; g.strokeStyle = '#d4530a'; g.strokeText(text, 256, 68);
  g.fillStyle = '#ffffff'; g.fillText(text, 256, 68);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthWrite: false, fog: false }));
  s.scale.set(3.2, 0.8, 1); s.position.y = y;
  return s;
}

function applySkin(id) {
  const s = SKINS.find(x => x.id === id) || SKINS[0];
  for (const n of ['HERO_body', 'HERO_handL', 'HERO_handR']) {
    const m = heroParts[n]?.material; if (!m) continue;
    m.color.setHex(s.body); m.metalness = s.metal ? 1 : 0; m.roughness = s.metal ? 0.22 : 0.3;
  }
  for (const n of ['HERO_band', 'HERO_ears', 'HERO_pack']) heroParts[n]?.material.color.setHex(s.accent);
  for (const n of ['HERO_eyes', 'HERO_ring']) { const m = heroParts[n]?.material; if (m) { m.color.setHex(s.glow); m.emissive.setHex(s.glow); } }
  const tip = heroParts.HERO_tip?.material; if (tip) { tip.color.setHex(s.tip); tip.emissive.setHex(s.tip); }
}

function placeIsland(g, z) {
  const side = Math.random() < 0.5 ? -1 : 1;
  g.position.set(side * rand(9, 30), rand(-8, 2.5), z);
  g.rotation.y = rand(0, 6.28);
  g.userData.baseY = g.position.y;
}
function placeCloud(c, z) {
  const side = Math.random() < 0.5 ? -1 : 1;
  const high = Math.random() < 0.3;
  c.position.set(side * rand(high ? 18 : 5, 50), high ? rand(8, 20) : rand(-18, -6), z);
  c.rotation.y = rand(0, 6.28);
}

function resetWorld() {
  for (const o of obstacles) give(o.type, o.mesh);
  for (const it of items) give(it.kind, it.m);
  obstacles.length = 0; items.length = 0;
  tiles.forEach((t, i) => { t.position.set(0, 0, 10 - i * 10); t.rotation.y = Math.random() < 0.5 ? 0 : Math.PI; });
  islands.forEach((g, i) => placeIsland(g, 30 - i * 11));
  clouds.forEach((c, i) => placeCloud(c, 40 - i * 8.5));
  run = newRun();
  heroRoot.position.set(0, 0, 0); heroRoot.rotation.set(0, 0, 0);
  heroTilt.rotation.set(0, 0, 0); heroTilt.scale.set(1, 1, 1);
  recordGate.position.set(0, 0, -save.bestDist);
  recordGate.visible = save.bestDist > 120;
  snapCamera = true;
}

// ---------------- Spielzustand ----------------
let state = 'loading';
let run;
let clock = 0, startBlend = 0, shake = 0, snapCamera = true, deathT = 0;
let quality = 'high', perfSamples = [], hintTimer = 0;

function newRun() {
  return {
    z: 0, x: 0, y: 0, vy: 0, grounded: true, sliding: 0, queuedSlide: false, squash: 0,
    lane: 1, targetLane: 1, laneFrom: 1, laneChangeT: -9, stumbleT: -99,
    speed: 14, dist: 0, score: 0, coins: 0, gems: 0, combo: 0, comboT: 0, maxCombo: 0,
    mult: save.mult, magnet: 0, shield: 0, rocket: 0, rocketMax: 1, magnetMax: 1, shieldMax: 1, invuln: 0, slowmo: 0,
    nextRowZ: -45, nextPowerDist: rand(170, 260), nextGemDist: rand(300, 500), lastCoinDist: 0,
    revives: 0, recordBroken: save.bestDist < 120, dustT: 0, time: 0,
    stats: { jumps: 0, slides: 0, powerups: 0, nearmiss: 0, nocoin: 0 },
  };
}

// ---------------- Spawning ----------------
function addObstacle(type, lane, z) {
  const m = take(type);
  m.position.set(LANES[lane], 0, z);
  m.rotation.y = type === 'wall' ? (Math.random() < 0.5 ? 0 : Math.PI) : 0;
  obstacles.push({ type, lane, x: LANES[lane], z, mesh: m, passed: false, active: false, ...OB[type] });
}
function addItem(kind, x, y, z) {
  const m = take(kind);
  m.position.set(x, y, z);
  items.push({ kind, m, baseY: y, fly: false, phase: Math.random() * 6 });
}
function coinLine(L, z, y = 0.7, n = 5) { for (let i = 0; i < n; i++) addItem('coin', LANES[L], y, z + (i - (n - 1) / 2) * 2.2); }
function coinArc(L, z) { for (let i = 0; i < 7; i++) { const dz = (i - 3) * 1.5; addItem('coin', LANES[L], 0.7 + 1.6 * (1 - (dz / 4.5) ** 2), z + dz); } }
function pickType() { const r = Math.random(); return r < 0.36 ? 'barrier' : r < 0.66 ? 'arch' : 'wall'; }
function weighted(opts) {
  let sum = 0; for (const o of opts) sum += o[1];
  let r = Math.random() * sum;
  for (const o of opts) { r -= o[1]; if (r <= 0) return o[0]; }
  return opts[0][0];
}

function spawnRow(z) {
  const dist = -z, d = clamp(dist / 3000, 0, 1);
  const ln = shuffle([0, 1, 2]);
  let free = [], extra = 0;
  const pattern = dist < 120 ? 'single' : weighted([
    ['single', 1 - 0.5 * d], ['double', 0.25 + 0.6 * d], ['jumpAll', 0.1 + 0.1 * d], ['slideAll', 0.1 + 0.1 * d],
    ['mixed', 0.04 + 0.25 * d], ['spike', dist > 450 ? 0.14 + 0.25 * d : 0], ['coins', 0.12],
  ]);
  switch (pattern) {
    case 'single': {
      const type = pickType(); addObstacle(type, ln[0], z); free = [ln[1], ln[2]];
      if (type === 'barrier' && Math.random() < 0.55) coinArc(ln[0], z);
      else if (type === 'arch' && Math.random() < 0.5) coinLine(ln[0], z, 0.45, 3);
      else coinLine(pick(free), z);
      break;
    }
    case 'double':
      addObstacle(pickType(), ln[0], z); addObstacle(pickType(), ln[1], z);
      free = [ln[2]]; coinLine(ln[2], z, 0.7, 4);
      break;
    case 'jumpAll':
      for (const L of ln) addObstacle('barrier', L, z);
      coinArc(ln[0], z);
      break;
    case 'slideAll':
      for (const L of ln) addObstacle('arch', L, z);
      coinLine(ln[0], z, 0.45, 3);
      break;
    case 'mixed': {
      const types = shuffle(['barrier', 'arch', 'wall']);
      ln.forEach((L, i) => addObstacle(types[i], L, z));
      const bl = ln[types.indexOf('barrier')]; coinArc(bl, z);
      break;
    }
    case 'spike':
      z -= 10; extra = 10;
      addObstacle('spikeball', ln[0], z); free = [ln[1], ln[2]];
      coinLine(ln[1], z + 10, 0.7, 4);
      break;
    default: {
      let L = ln[0];
      for (let i = 0; i < 8; i++) { if (i === 4) L = clamp(L + (Math.random() < 0.5 ? -1 : 1), 0, 2); addItem('coin', LANES[L], 0.7, z + 6 - i * 2.2); }
      free = [0, 1, 2].filter(x => x !== L);
    }
  }
  if (free.length && dist > run.nextPowerDist) {
    run.nextPowerDist = dist + rand(280, 440);
    const k = weighted([['magnet', 0.4], ['shield', 0.33], ['rocket', 0.27]]);
    addItem(k, LANES[pick(free)], 1.0, z + 5);
  } else if (free.length && dist > run.nextGemDist) {
    run.nextGemDist = dist + rand(380, 720);
    addItem('gem', LANES[pick(free)], 0.9, z + 5);
  }
  return extra;
}

function spawnAhead() {
  while (run.nextRowZ > run.z - 150) {
    const extra = spawnRow(run.nextRowZ);
    const d = clamp(-run.nextRowZ / 3000, 0, 1);
    run.nextRowZ -= Math.max(11.5, speedAt(-run.nextRowZ) * (lerp(1.35, 0.8, d) + rand(0, 0.45))) + extra;
  }
}

// ---------------- Steuerung ----------------
function changeLane(dir) {
  const nl = clamp(run.targetLane + dir, 0, 2);
  if (nl === run.targetLane) { shake = Math.max(shake, 0.08); return; }
  run.laneFrom = run.targetLane; run.targetLane = nl; run.laneChangeT = run.time;
  sfx.lane();
}
function jump() {
  if (run.rocket > 0) return;
  if (!run.grounded) return;
  run.vy = JUMP_V; run.grounded = false; run.sliding = 0; run.queuedSlide = false;
  run.stats.jumps++; sfx.jump();
  fx.emit(run.x, 0.1, run.z, 8, 0xffffff, { speed: 2, up: 0.5, life: 0.4, grav: 2 });
}
function slide() {
  if (run.rocket > 0) return;
  if (!run.grounded) { run.vy = Math.min(run.vy, -24); run.queuedSlide = true; return; }
  if (run.sliding <= 0) { run.stats.slides++; sfx.slide(); }
  run.sliding = 0.75;
}
function input(dir) {
  if (state !== 'run') return;
  hideHint();
  if (dir === 'left') changeLane(-1);
  else if (dir === 'right') changeLane(1);
  else if (dir === 'up') jump();
  else if (dir === 'down') slide();
}

let touch = null;
window.addEventListener('pointerdown', e => {
  sfx.unlock();
  if (e.target !== canvas) return;
  touch = { x: e.clientX, y: e.clientY, id: e.pointerId, used: false };
});
window.addEventListener('pointermove', e => {
  if (!touch || touch.used || e.pointerId !== touch.id) return;
  const dx = e.clientX - touch.x, dy = e.clientY - touch.y;
  const th = Math.min(36, Math.max(18, innerWidth * 0.05));
  if (Math.hypot(dx, dy) > th) {
    touch.used = true;
    input(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
  }
});
window.addEventListener('pointerup', () => { touch = null; });
window.addEventListener('pointercancel', () => { touch = null; });
window.addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  const map = { arrowleft: 'left', a: 'left', arrowright: 'right', d: 'right', arrowup: 'up', w: 'up', ' ': 'up', arrowdown: 'down', s: 'down' };
  if (map[k]) { e.preventDefault(); sfx.unlock(); if (state === 'menu' && k === ' ') startRun(); else input(map[k]); }
  if ((k === 'p' || k === 'escape') && state === 'run') pauseGame();
});
document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'run') pauseGame(); });

// ---------------- Ablauf ----------------
function startRun() {
  if (state !== 'menu' && state !== 'over') return;
  sfx.unlock(); sfx.click();
  if (state === 'over') resetWorld();
  hideAllModals(); $('menu').classList.remove('show');
  $('hud').classList.remove('hidden');
  run = newRun();
  for (const m of save.missions) if (!m.run) m.base = m.progress;
  state = 'run'; startBlend = 0; perfSamples = [];
  sfx.intensity = 1;
  hintTimer = save.totals.runs < 3 ? 7 : 0;
  $('hint').style.opacity = hintTimer > 0 ? 1 : 0;
  updateHudStatic();
  popText('Los!');
}

function die() {
  state = 'dying'; deathT = 0;
  run.vy = 7; run.grounded = false; run.sliding = 0;
  shake = 0.7; sfx.crash(); vibrate([60, 40, 120]);
  bigFx.emit(run.x, run.y + 0.7, run.z, 18, 0xffffff, { speed: 6, up: 2, life: 0.7, grav: 6, spread: 0.3 });
  fx.emit(run.x, run.y + 0.7, run.z, 30, 0xffaa33, { speed: 7, up: 3, life: 0.8, grav: 10 });
  sfx.intensity = 0;
}

function reviveCost() { return 1 << run.revives; }

let reviveTimer = 0;
function offerRevive() {
  state = 'revive'; reviveTimer = 5;
  $('reviveCost').textContent = reviveCost();
  $('revive').classList.add('show');
}
function doRevive() {
  const c = reviveCost();
  if (save.gems < c) { sfx.stumble(); toast('Nicht genug Diamanten'); return; }
  save.gems -= c; persist();
  run.revives++;
  $('revive').classList.remove('show');
  for (let i = obstacles.length - 1; i >= 0; i--) {
    const o = obstacles[i];
    if (o.z > run.z - 45) { give(o.type, o.mesh); obstacles.splice(i, 1); }
  }
  run.y = 0; run.vy = 0; run.grounded = true; run.invuln = 2.5;
  heroTilt.rotation.set(0, 0, 0);
  state = 'run'; sfx.intensity = 1; sfx.powerup();
  updateHudStatic(); popText('Weiter!');
}

function gameOver() {
  state = 'over';
  $('revive').classList.remove('show');
  const score = Math.floor(run.score), dist = Math.floor(run.dist);
  const isBest = score > save.best;
  save.best = Math.max(save.best, score);
  save.bestDist = Math.max(save.bestDist, dist);
  save.coins += run.coins;
  save.totals.runs++; save.totals.coins += run.coins; save.totals.dist += dist;
  checkMissions(true);
  let multUp = false;
  if (save.missions.every(m => m.done)) {
    save.mult++; save.missionLevel++; save.missions = newMissionSet(save.missionLevel); multUp = true;
  }
  persist();
  $('overScore').textContent = score.toLocaleString('de-DE');
  $('overCoins').textContent = run.coins;
  $('overDist').textContent = dist + ' m';
  $('overBest').textContent = save.best.toLocaleString('de-DE');
  $('overNew').classList.toggle('show', isBest && score > 0);
  $('overMissions').innerHTML = missionsHtml();
  $('over').classList.add('show');
  $('hud').classList.add('hidden');
  if (multUp) setTimeout(() => { toast(`Multiplikator jetzt x${save.mult}!`, 'Alle Missionen erfüllt – neue sind da'); sfx.mission(); }, 500);
  if (isBest && score > 0) sfx.mission();
}

function toMenu() {
  hideAllModals();
  if (state !== 'menu') resetWorld();
  state = 'menu'; sfx.intensity = 0;
  $('hud').classList.add('hidden');
  $('menu').classList.add('show');
  updateMenu();
}

function pauseGame() {
  if (state !== 'run') return;
  state = 'paused';
  $('pauseMissions').innerHTML = missionsHtml();
  $('pause').classList.add('show');
}
function resumeGame() {
  $('pause').classList.remove('show');
  state = 'run'; sfx.click();
}

// ---------------- Missionen ----------------
function statFor(type) {
  switch (type) {
    case 'coins': return run.coins;
    case 'dist': return Math.floor(run.dist);
    case 'score': return Math.floor(run.score);
    case 'combo': return run.maxCombo;
    case 'nearmiss': return run.stats.nearmiss;
    case 'nocoin': return Math.floor(run.stats.nocoin);
    case 'jumps': return run.stats.jumps;
    case 'slides': return run.stats.slides;
    case 'powerups': return run.stats.powerups;
    case 'gems': return run.gems;
  }
  return 0;
}
function checkMissions(final = false) {
  for (const m of save.missions) {
    if (m.done) continue;
    const s = statFor(m.type);
    const val = m.run ? Math.max(m.progress, s) : (m.base ?? m.progress) + s;
    if (val >= m.goal) {
      m.done = true; m.progress = m.goal;
      const r = missionReward(save.missionLevel);
      save.coins += r; persist();
      toast('Mission erfüllt!', `${missionText(m)} · +${r} Münzen`);
      sfx.mission(); vibrate(30);
    } else if (final || m.run) {
      if (m.run) m.progress = Math.max(m.progress, s); else if (final) m.progress = val;
    }
  }
}
function missionsHtml() {
  return save.missions.map(m => {
    const s = (state === 'run' || state === 'paused') && !m.done ? (m.run ? Math.max(m.progress, statFor(m.type)) : (m.base ?? m.progress) + statFor(m.type)) : m.progress;
    const p = clamp(s / m.goal, 0, 1);
    return `<div class="mission${m.done ? ' done' : ''}"><div class="t">${missionText(m)}<span>${m.done ? 'Erledigt' : Math.floor(Math.min(s, m.goal)) + ' / ' + m.goal}</span></div><div class="p"><i style="width:${p * 100}%"></i></div></div>`;
  }).join('');
}

// ---------------- Lauf-Update ----------------
const tmpV = new THREE.Vector3();
function collect(it) {
  const p = it.m.position;
  if (it.kind === 'coin') {
    run.coins++;
    run.combo = run.comboT > 0 ? run.combo + 1 : 1; run.comboT = 0.9;
    run.maxCombo = Math.max(run.maxCombo, run.combo);
    run.score += 10 * run.mult * (1 + Math.floor(run.combo / 10));
    run.lastCoinDist = run.dist;
    sfx.coin(run.combo);
    fx.emit(p.x, p.y, p.z, 6, 0xffc531, { speed: 2.5, up: 1, life: 0.35, grav: 2 });
    bumpPill('hudCoins');
  } else if (it.kind === 'gem') {
    run.gems++; save.gems++; persist();
    sfx.gem(); popText('+1 Diamant');
    fx.emit(p.x, p.y, p.z, 20, 0xff55ee, { speed: 4, up: 1.5, life: 0.6, grav: 3 });
    bumpPill('hudGems');
  } else {
    run.stats.powerups++;
    const dur = upgradeDuration(it.kind);
    if (it.kind === 'magnet') { run.magnet = run.magnetMax = dur; popText('Magnet!'); }
    if (it.kind === 'shield') { run.shield = run.shieldMax = dur; popText('Schild!'); }
    if (it.kind === 'rocket') startRocket(dur);
    sfx.powerup(); vibrate(25);
    bigFx.emit(p.x, p.y, p.z, 14, PU_COLORS[it.kind], { speed: 4, up: 1, life: 0.6, grav: 0 });
  }
}

function startRocket(dur) {
  run.rocket = run.rocketMax = dur;
  run.sliding = 0; run.queuedSlide = false;
  popText('Jetpack!');
  const range = speedAt(run.dist) * 1.35 * (dur + 1.4) + 15;
  for (let i = obstacles.length - 1; i >= 0; i--) {
    const o = obstacles[i];
    if (o.z < run.z + 1 && o.z > run.z - range) { give(o.type, o.mesh); obstacles.splice(i, 1); }
  }
  for (let i = items.length - 1; i >= 0; i--) {
    const it = items[i];
    if (it.m.position.z < run.z - 3 && it.m.position.z > run.z - range) { give(it.kind, it.m); items.splice(i, 1); }
  }
  let lane = run.targetLane;
  for (let zz = run.z - 14; zz > run.z - range + 25; zz -= 2.6) {
    if (Math.random() < 0.07) lane = clamp(lane + (Math.random() < 0.5 ? -1 : 1), 0, 2);
    addItem('coin', LANES[lane], 5.5, zz);
  }
  if (run.nextRowZ > run.z - range) run.nextRowZ = run.z - range;
}

function hit(o, idx) {
  if (run.shield > 0) {
    run.shield = 0; run.invuln = 1.2; shake = 0.4;
    sfx.shieldBreak(); vibrate(40); popText('Schild weg!');
    bigFx.emit(run.x, run.y + 0.7, run.z, 16, 0x55b4ff, { speed: 5, up: 1, life: 0.5, grav: 0 });
    fx.emit(o.x, 0.8, o.z, 24, 0xffffff, { speed: 6, up: 3, life: 0.6, grav: 10 });
    give(o.type, o.mesh); obstacles.splice(idx, 1);
    return;
  }
  const lateral = Math.abs(run.x - LANES[run.targetLane]) > 0.2 && o.lane === run.targetLane;
  if (lateral && run.time - run.stumbleT > 3.5) {
    run.stumbleT = run.time; run.targetLane = run.laneFrom; run.invuln = 0.6;
    run.combo = 0; shake = 0.35; sfx.stumble(); vibrate(40); popText('Autsch!');
    return;
  }
  die();
}

function nearMiss() {
  run.stats.nearmiss++;
  const b = 50 * run.mult;
  run.score += b; run.slowmo = 0.22;
  popText(`Knapp! +${b}`); sfx.nearMiss(); vibrate(15);
}

function updateRun(dt) {
  run.time += dt;
  const blend = Math.min(1, startBlend);
  const target = speedAt(run.dist) * (run.rocket > 0 ? 1.3 : 1);
  run.speed = damp(run.speed, target, 2, dt) * (0.35 + 0.65 * ease(blend));
  const prevZ = run.z;
  run.z -= run.speed * dt;
  run.dist = -run.z;
  run.score += run.speed * dt * run.mult;
  run.stats.nocoin = Math.max(run.stats.nocoin, run.dist - run.lastCoinDist);
  run.x = damp(run.x, LANES[run.targetLane], 16, dt);
  run.lane = Math.round(run.x / 2) + 1;

  // vertikal
  if (run.rocket > 0) {
    run.y = damp(run.y, 5.0, 4, dt); run.vy = 0; run.grounded = false;
  } else if (!run.grounded) {
    run.vy -= GRAVITY * dt; run.y += run.vy * dt;
    if (run.y <= 0) {
      run.y = 0; run.vy = 0; run.grounded = true; run.squash = 1; sfx.land();
      fx.emit(run.x, 0.1, run.z, 10, 0xffffff, { speed: 2.5, up: 0.4, life: 0.35, grav: 1 });
      if (run.queuedSlide) { run.queuedSlide = false; slide(); }
    }
  }
  if (run.sliding > 0) run.sliding -= dt;
  run.squash = Math.max(0, run.squash - dt * 5);

  // Timer
  run.invuln = Math.max(0, run.invuln - dt);
  if (run.comboT > 0) { run.comboT -= dt; if (run.comboT <= 0) run.combo = 0; }
  if (run.magnet > 0) run.magnet -= dt;
  if (run.shield > 0) run.shield -= dt;
  if (run.rocket > 0) {
    run.rocket -= dt;
    if (run.rocket <= 0) { run.rocket = 0; run.invuln = 1.6; run.grounded = false; run.vy = 0; }
  }
  if (hintTimer > 0) { hintTimer -= dt; if (hintTimer <= 0) hideHint(); }

  // Rekord-Linie
  if (!run.recordBroken && run.dist > save.bestDist) {
    run.recordBroken = true; popText('Neue Bestweite!'); sfx.mission();
    bigFx.emit(0, 1.5, run.z - 2, 30, 0xffc531, { speed: 6, up: 3, life: 1, grav: 4, spread: 2 });
  }

  spawnAhead();

  // Hindernisse
  const top = run.y + (run.sliding > 0 ? HERO_H_SLIDE : HERO_H);
  for (let i = obstacles.length - 1; i >= 0; i--) {
    const o = obstacles[i];
    if (o.type === 'spikeball') {
      if (!o.active && o.z > run.z - 40) o.active = true;
      if (o.active) { o.z += 7 * dt; o.mesh.position.z = o.z; o.mesh.userData.pivot.rotation.x += dt * 11; }
    }
    if (!o.passed && o.z - o.hz > run.z + HERO_HZ) {
      o.passed = true;
      if (state === 'run' && run.rocket <= 0 && o.lane === run.laneFrom && run.targetLane !== o.lane && run.time - run.laneChangeT < 0.5) nearMiss();
    }
    if (o.z > camera.position.z + 3) { give(o.type, o.mesh); obstacles.splice(i, 1); continue; }
    if (run.invuln > 0 || run.rocket > 0) continue;
    if (Math.abs(o.x - run.x) < o.hx + HERO_HX && Math.abs(o.z - run.z) < o.hz + HERO_HZ && run.y < o.y1 && top > o.y0) {
      hit(o, i);
      if (state !== 'run') return;
    }
  }

  // Münzen & Items
  const hy = run.y + (run.sliding > 0 ? 0.3 : 0.6);
  const dzHero = run.z - prevZ;
  for (let i = items.length - 1; i >= 0; i--) {
    const it = items[i], p = it.m.position;
    if (it.kind === 'coin') it.m.rotation.y = clock * 4 + it.phase * 0.2;
    else { it.m.rotation.y = clock * 1.6; p.y = it.baseY + Math.sin(clock * 3 + it.phase) * 0.12; }
    if (run.magnet > 0 && it.kind === 'coin' && !it.fly && p.z > run.z - 18 && p.z < run.z + 1) it.fly = true;
    if (it.fly) { p.z += dzHero; p.lerp(tmpV.set(run.x, hy, run.z), 1 - Math.exp(-dt * 12)); }
    if (Math.abs(p.x - run.x) < 0.85 && Math.abs(p.z - run.z) < 0.9 && p.y > run.y - 0.3 && p.y < run.y + (run.sliding > 0 ? 0.95 : 1.6)) {
      collect(it); give(it.kind, it.m); items.splice(i, 1); continue;
    }
    if (p.z > camera.position.z + 1) { give(it.kind, it.m); items.splice(i, 1); }
  }

  // Staub und Jetpack-Flamme
  run.dustT -= dt;
  if (run.dustT <= 0) {
    run.dustT = 0.05;
    if (run.rocket > 0) fx.emit(run.x, run.y + 0.25, run.z + 0.45, 2, 0xff8a1a, { speed: 0.8, up: -2.5, life: 0.28, grav: 0, dir: { x: 0, z: 1.5 } });
    else if (run.grounded && run.speed > 12) fx.emit(run.x + rand(-0.2, 0.2), 0.08, run.z + 0.3, 1, 0x9fd0ff, { speed: 0.6, up: 0.6, life: 0.3, grav: 1 });
  }

  checkMissions();

  // automatische Grafikanpassung
  if (save.quality === 'auto' && quality === 'high' && run.time > 1.5 && run.time < 7) {
    perfSamples.push(lastRealDt);
    if (perfSamples.length > 150) {
      const avg = perfSamples.reduce((a, b) => a + b, 0) / perfSamples.length;
      perfSamples = [];
      if (avg > 1 / 38) { applyQuality('low'); toast('Grafik angepasst', 'Für flüssigeres Spielen'); }
    }
  }
}

function updateDying(dt) {
  deathT += dt;
  run.vy -= GRAVITY * 0.6 * dt; run.y = Math.max(0, run.y + run.vy * dt);
  run.z += 3 * dt * Math.max(0, 1 - deathT);
  heroTilt.rotation.x -= dt * 7 * Math.max(0, 1 - deathT * 0.8);
  if (deathT > 1.2) {
    if (save.gems >= reviveCost() && run.revives < 3) offerRevive();
    else gameOver();
  }
}

// ---------------- Held-Animation ----------------
function updateHero(dt) {
  const p = heroParts;
  heroRoot.position.set(run.x, run.y, run.z);
  const running = state === 'run' || state === 'paused' || state === 'revive';
  const blend = state === 'menu' ? 0 : ease(Math.min(1, startBlend));
  if (state !== 'dying') heroRoot.rotation.y = Math.PI * blend;
  const bob = run.grounded && state !== 'dying' ? Math.sin(clock * (running ? 14 : 3)) * (running ? 0.05 : 0.07) : 0;
  hero.position.y = bob + (state === 'menu' ? 0.06 : 0);
  if (p.HERO_ring) p.HERO_ring.scale.setScalar(1 + Math.sin(clock * 10) * 0.08);
  if (p.HERO_tip) p.HERO_tip.scale.setScalar(1 + Math.sin(clock * 6) * 0.15);
  if (p.HERO_flame) {
    const big = run.rocket > 0 ? 3 : running ? 1.1 : 0.6;
    p.HERO_flame.scale.set(1 + (big - 1) * 0.3, big * rand(0.8, 1.2), 1 + (big - 1) * 0.3);
  }
  if (p.HERO_handL && p.HERO_handR) {
    if (running && run.grounded && run.sliding <= 0) {
      p.HERO_handL.position.set(0, 0, Math.sin(clock * 14) * 0.12);
      p.HERO_handR.position.set(0, 0, -Math.sin(clock * 14) * 0.12);
    } else if (state === 'menu') {
      p.HERO_handL.position.set(0, Math.sin(clock * 2) * 0.03, 0);
      p.HERO_handR.position.set(0, 0.12 + Math.sin(clock * 9) * 0.07, 0.02);
    } else {
      p.HERO_handL.position.set(0, 0.12, 0); p.HERO_handR.position.set(0, 0.12, 0);
    }
  }
  if (state === 'dying') return;
  const dx = LANES[run.targetLane] - run.x;
  heroTilt.rotation.z = damp(heroTilt.rotation.z, running ? clamp(dx * 0.2, -0.4, 0.4) : 0, 12, dt);
  let rx = 0;
  if (running) rx = run.rocket > 0 ? 0.5 : run.sliding > 0 ? -0.35 : run.grounded ? 0.16 : (run.vy > 0 ? -0.2 : 0.25);
  heroTilt.rotation.x = damp(heroTilt.rotation.x, rx, 10, dt);
  const sy = (run.sliding > 0 ? 0.55 : 1) * (1 - run.squash * 0.22);
  const sxz = 1 + (1 - sy) * 0.55;
  heroTilt.scale.set(damp(heroTilt.scale.x, sxz, 18, dt), damp(heroTilt.scale.y, sy, 18, dt), damp(heroTilt.scale.z, sxz, 18, dt));
  // Unverwundbar: blinken
  hero.visible = !(run.invuln > 0 && run.rocket <= 0 && Math.floor(clock * 14) % 2 === 0);
  shieldBubble.visible = run.shield > 0 && (run.shield > 2 || Math.floor(clock * 8) % 2 === 0);
  shieldBubble.rotation.y += dt;
  magnetRing.visible = run.magnet > 0;
  magnetRing.scale.setScalar(1 + Math.sin(clock * 8) * 0.1);
}

// ---------------- Welt-Update ----------------
const PAL = [
  { p: 0.00, top: 0x3d8ee6, bot: 0xbfe3ff, sun: 1.7, hemi: 0.8, sunC: 0xfff2dd, stars: 0, bloom: 0.4 },
  { p: 0.30, top: 0x3d8ee6, bot: 0xbfe3ff, sun: 1.7, hemi: 0.8, sunC: 0xfff2dd, stars: 0, bloom: 0.4 },
  { p: 0.40, top: 0x5566cc, bot: 0xffb27a, sun: 1.5, hemi: 0.65, sunC: 0xffa060, stars: 0.1, bloom: 0.55 },
  { p: 0.50, top: 0x0b1240, bot: 0x2e3470, sun: 0.45, hemi: 0.38, sunC: 0x8aa0ff, stars: 1, bloom: 0.85 },
  { p: 0.80, top: 0x0b1240, bot: 0x2e3470, sun: 0.45, hemi: 0.38, sunC: 0x8aa0ff, stars: 1, bloom: 0.85 },
  { p: 0.91, top: 0x7a6fd8, bot: 0xffc0d8, sun: 1.3, hemi: 0.6, sunC: 0xffd0e0, stars: 0.2, bloom: 0.55 },
  { p: 1.00, top: 0x3d8ee6, bot: 0xbfe3ff, sun: 1.7, hemi: 0.8, sunC: 0xfff2dd, stars: 0, bloom: 0.4 },
];
const cA = new THREE.Color(), cB = new THREE.Color();
function updateDayNight() {
  const ph = state === 'menu' ? 0 : ((run.dist + 0) / 3400) % 1;
  let i = 0; while (i < PAL.length - 2 && PAL[i + 1].p < ph) i++;
  const a = PAL[i], b = PAL[i + 1], t = ease(clamp((ph - a.p) / (b.p - a.p), 0, 1));
  skyU.top.value.copy(cA.setHex(a.top)).lerp(cB.setHex(b.top), t);
  skyU.bottom.value.copy(cA.setHex(a.bot)).lerp(cB.setHex(b.bot), t);
  scene.fog.color.copy(skyU.bottom.value);
  sun.intensity = lerp(a.sun, b.sun, t); hemi.intensity = lerp(a.hemi, b.hemi, t);
  sun.color.copy(cA.setHex(a.sunC)).lerp(cB.setHex(b.sunC), t);
  stars.material.opacity = lerp(a.stars, b.stars, t);
  bloom.strength = lerp(a.bloom, b.bloom, t);
  scene.environmentIntensity = 0.15 + 0.25 * (hemi.intensity / 0.8);
}

function updateWorld(dt) {
  const cz = camera.position.z;
  let minZ = Infinity; for (const t of tiles) minZ = Math.min(minZ, t.position.z);
  for (const t of tiles) {
    if (t.position.z - 6 > cz + 2) { t.position.z = minZ - 10; minZ = t.position.z; t.rotation.y = Math.random() < 0.5 ? 0 : Math.PI; }
  }
  let minI = Infinity; for (const g of islands) minI = Math.min(minI, g.position.z);
  for (const g of islands) {
    if (g.position.z > cz + 25) { placeIsland(g, minI - rand(8, 16)); minI = g.position.z; }
    g.position.y = g.userData.baseY + Math.sin(clock * 0.5 + g.userData.phase) * 0.4;
  }
  let minC = Infinity; for (const c of clouds) minC = Math.min(minC, c.position.z);
  for (const c of clouds) {
    if (c.position.z > cz + 30) { placeCloud(c, minC - rand(5, 12)); minC = c.position.z; }
    c.position.x += Math.sign(c.position.x) * dt * 0.3;
  }
  recordGate.children[1].position.y = 3.4 + Math.sin(clock * 2) * 0.1;
  sky.position.copy(camera.position);
  sun.position.set(heroRoot.position.x + 6, 16, heroRoot.position.z + 5);
  sun.target.position.set(heroRoot.position.x, 0, heroRoot.position.z - 6);

  // Geschwindigkeitslinien
  const sp = state === 'run' ? run.speed : 0;
  const op = state === 'run' ? clamp((sp - 19) / 12, 0, 1) * 0.35 + (run.rocket > 0 ? 0.35 : 0) : 0;
  speedLines.material.opacity = damp(speedLines.material.opacity, op, 5, dt);
  if (speedLines.material.opacity > 0.01) {
    for (let i = 0; i < LINE_N; i++) {
      const l = lineData[i];
      l.z += sp * 1.7 * dt;
      if (l.z > -2) l.z = rand(-48, -30);
      linePos.set([l.x, l.y, l.z, l.x, l.y, l.z - l.len], i * 6);
    }
    lineGeo.attributes.position.needsUpdate = true;
  }
}

// ---------------- Kamera ----------------
let baseFov = 60;
const camPos = new THREE.Vector3(), camLook = new THREE.Vector3(), lookCur = new THREE.Vector3();
const mPos = new THREE.Vector3(), mLook = new THREE.Vector3(), rPos = new THREE.Vector3(), rLook = new THREE.Vector3();
function updateCamera(dt, rdt) {
  const hp = heroRoot.position;
  const portrait = camera.aspect < 1;
  const a = 0.35 + Math.sin(clock * 0.25) * 0.25;
  const md = portrait ? 5.2 : 4.4;
  mPos.set(hp.x + Math.sin(a) * md, hp.y + (portrait ? 2.1 : 1.6), hp.z + Math.cos(a) * md);
  mLook.set(hp.x, hp.y + (portrait ? 1.75 : 0.8), hp.z);
  rPos.set(run.x * 0.55, 3.4 + run.y * 0.7, run.z + (portrait ? 7.0 : 6.8));
  rLook.set(run.x * 0.7, 1.1 + run.y * 0.65, run.z - 8);
  const b = state === 'menu' ? 0 : ease(Math.min(1, startBlend));
  camPos.lerpVectors(mPos, rPos, b); camLook.lerpVectors(mLook, rLook, b);
  if (snapCamera) { camera.position.copy(camPos); lookCur.copy(camLook); snapCamera = false; }
  camera.position.x = damp(camera.position.x, camPos.x, 9, dt);
  camera.position.y = damp(camera.position.y, camPos.y, 7, dt);
  camera.position.z = state === 'menu' ? damp(camera.position.z, camPos.z, 9, dt) : camPos.z;
  lookCur.x = damp(lookCur.x, camLook.x, 10, dt); lookCur.y = damp(lookCur.y, camLook.y, 8, dt); lookCur.z = camLook.z;
  if (shake > 0) {
    camera.position.x += rand(-1, 1) * shake * 0.35; camera.position.y += rand(-1, 1) * shake * 0.35;
    shake = Math.max(0, shake - rdt * 1.8);
  }
  camera.lookAt(lookCur);
  camera.rotation.z += (LANES[run.targetLane] - run.x) * -0.015 * b;
  const sf = state === 'run' ? clamp((run.speed - 14) / 16, 0, 1) : 0;
  const fov = baseFov + sf * 7 + (run.rocket > 0 ? 6 : 0);
  if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = damp(camera.fov, fov, 4, rdt); camera.updateProjectionMatrix(); }
}

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false); composer.setSize(w, h);
  camera.aspect = w / h;
  const deg = THREE.MathUtils.radToDeg;
  baseFov = camera.aspect < 1 ? clamp(deg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(33)) / camera.aspect)), 55, 80) : 58;
  camera.fov = baseFov;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);

function applyQuality(q) {
  quality = q;
  const dpr = window.devicePixelRatio || 1;
  const pr = q === 'high' ? Math.min(dpr, 2) : Math.min(dpr, 1.25);
  renderer.setPixelRatio(pr); composer.setPixelRatio(pr);
  sun.castShadow = q === 'high';
  resize();
}

// ---------------- HUD ----------------
let lastHud = {};
function setText(id, v) { if (lastHud[id] !== v) { lastHud[id] = v; $(id).textContent = v; } }
function bumpPill(id) { const el = $(id).parentElement; el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
function updateHudStatic() { lastHud = {}; setText('mult', 'x' + run.mult); $('powers').innerHTML = ''; }
function updateHud() {
  setText('score', Math.floor(run.score).toLocaleString('de-DE'));
  setText('dist', Math.floor(run.dist) + ' m');
  setText('hudCoins', String(run.coins));
  setText('hudGems', String(save.gems));
  const combo = run.combo >= 5 ? `Combo ${run.combo}` : '';
  setText('combo', combo); $('combo').classList.toggle('on', !!combo);
  const act = [['magnet', run.magnet, run.magnetMax], ['shield', run.shield, run.shieldMax], ['rocket', run.rocket, run.rocketMax]].filter(x => x[1] > 0);
  const key = act.map(a => a[0]).join();
  if (lastHud.pw !== key) {
    lastHud.pw = key;
    $('powers').innerHTML = act.map(a => `<div class="pw"><div class="icon" style="background:#${PU_COLORS[a[0]].toString(16).padStart(6, '0')}">${ICONS[a[0]]}</div><div class="track"><i data-pw="${a[0]}"></i></div></div>`).join('');
  }
  for (const a of act) { const el = $('powers').querySelector(`[data-pw="${a[0]}"]`); if (el) el.style.width = (a[1] / a[2] * 100) + '%'; }
}
function popText(t) { const el = $('pop'); el.textContent = t; el.classList.remove('go'); void el.offsetWidth; el.classList.add('go'); }
function hideHint() { if (hintTimer > 0 || $('hint').style.opacity !== '0') { hintTimer = 0; $('hint').style.opacity = 0; } }
let toastQ = [], toastBusy = false;
function toast(title, sub = '') { toastQ.push([title, sub]); if (!toastBusy) nextToast(); }
function nextToast() {
  const t = toastQ.shift(); const el = $('toast');
  if (!t) { toastBusy = false; return; }
  toastBusy = true; el.textContent = t[0];
  if (t[1]) { const s = document.createElement('small'); s.textContent = t[1]; el.appendChild(s); }
  el.classList.add('show');
  setTimeout(() => { el.classList.remove('show'); setTimeout(nextToast, 380); }, 2300);
}

// ---------------- Menü & Fenster ----------------
function updateMenu() {
  $('menuCoins').textContent = save.coins.toLocaleString('de-DE');
  $('menuGems').textContent = save.gems;
  $('menuBest').textContent = save.best.toLocaleString('de-DE');
  $('menuMult').textContent = 'x' + save.mult;
}
function hideAllModals() { for (const id of ['panelWrap', 'over', 'pause', 'revive']) $(id).classList.remove('show'); }

let panelMode = null, shopTab = 'upgrades';
function openPanel(mode) {
  sfx.unlock(); sfx.click();
  panelMode = mode;
  $('panelWrap').classList.add('show');
  renderPanel();
}
function closePanel() {
  $('panelWrap').classList.remove('show'); panelMode = null; sfx.click();
  if (state === 'menu') updateMenu();
  if (state === 'over') $('overMissions').innerHTML = missionsHtml();
}
function coinCost(n, cur) { return cur === 'gems' ? `<i class="ic-gem"></i>${n}` : `<i class="ic-coin"></i>${n.toLocaleString('de-DE')}`; }

function renderPanel() {
  const body = $('panelBody'), tabs = $('panelTabs');
  tabs.innerHTML = '';
  if (panelMode === 'missions') {
    $('panelTitle').textContent = 'Missionen';
    body.innerHTML = `<div class="mission-list">${missionsHtml()}</div>
      <p class="multbox">Erfülle alle drei für einen dauerhaft höheren Punkte-Multiplikator.<br>Jetzt <b>x${save.mult}</b> · Belohnung je Mission ${coinCost(missionReward(save.missionLevel), 'coins')}</p>`;
  } else if (panelMode === 'shop') {
    $('panelTitle').textContent = 'Shop';
    tabs.innerHTML = `<button data-tab="upgrades" class="${shopTab === 'upgrades' ? 'on' : ''}">Upgrades</button><button data-tab="skins" class="${shopTab === 'skins' ? 'on' : ''}">Skins</button>`;
    const wallet = `<p class="multbox">Du hast ${coinCost(save.coins, 'coins')} &nbsp; ${coinCost(save.gems, 'gems')}</p>`;
    if (shopTab === 'upgrades') {
      body.innerHTML = wallet + UPGRADES.map(u => {
        const lv = save.upgrades[u.id], max = lv >= MAX_LEVEL, cost = UPGRADE_COSTS[lv];
        const now = upgradeDuration(u.id);
        return `<div class="item"><div class="sw" style="background:#${PU_COLORS[u.id].toString(16).padStart(6, '0')}">${ICONS[u.id]}</div>
          <div class="info"><div class="name">${u.name}</div><div class="desc">${u.desc} · ${now} s${max ? '' : ` → ${now + u.per} s`}</div>
          <div class="lv">${Array.from({ length: MAX_LEVEL }, (_, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('')}</div></div>
          ${max ? '<button class="buy sel" disabled>Max</button>' : `<button class="buy${save.coins < cost ? ' off' : ''}" data-up="${u.id}">${coinCost(cost, 'coins')}</button>`}</div>`;
      }).join('');
    } else {
      body.innerHTML = wallet + SKINS.map(s => {
        const own = save.skins.includes(s.id), sel = save.skin === s.id;
        const afford = s.cur === 'gems' ? save.gems >= s.price : save.coins >= s.price;
        const col = '#' + s.body.toString(16).padStart(6, '0'), acc = '#' + s.accent.toString(16).padStart(6, '0'), glow = '#' + s.glow.toString(16).padStart(6, '0');
        return `<div class="item"><div class="skin-dot" style="background:radial-gradient(circle at 35% 30%, #fff8 0 12%, ${col} 45%);border:4px solid ${acc};--g:${glow}"></div>
          <div class="info"><div class="name">${s.name}</div><div class="desc">${own ? 'Freigeschaltet' : 'Neuer Look für Bolt'}</div></div>
          ${sel ? '<button class="buy sel" disabled>Gewählt</button>' : own ? `<button class="buy" data-skin="${s.id}">Wählen</button>` : `<button class="buy${afford ? '' : ' off'}" data-skin="${s.id}">${coinCost(s.price, s.cur)}</button>`}</div>`;
      }).join('');
    }
  } else if (panelMode === 'settings') {
    $('panelTitle').textContent = 'Einstellungen';
    body.innerHTML = `
      <div class="set">Soundeffekte <button class="toggle${save.sfx ? ' on' : ''}" data-set="sfx" aria-label="Soundeffekte"></button></div>
      <div class="set">Musik <button class="toggle${save.music ? ' on' : ''}" data-set="music" aria-label="Musik"></button></div>
      <div class="set">Grafik <div class="seg">${[['auto', 'Auto'], ['high', 'Hoch'], ['low', 'Niedrig']].map(([k, n]) => `<button data-q="${k}" class="${save.quality === k ? 'on' : ''}">${n}</button>`).join('')}</div></div>
      <p class="note">Steuerung: wischen – oder Pfeiltasten und Leertaste am Computer.<br>Dein Fortschritt wird nur auf diesem Gerät gespeichert.</p>`;
  } else if (panelMode === 'daily') {
    $('panelTitle').textContent = 'Tagesbonus';
    const day = dailyPending();
    body.innerHTML = `<div class="daily">${DAILY.map((r, i) => `<div class="day${i < day ? ' got' : ''}${i === day ? ' now' : ''}"><small>Tag ${i + 1}</small>${r.gems ? `<i class="ic-gem"></i>${r.gems}` : `<i class="ic-coin"></i>${r.coins}`}</div>`).join('')}</div>
      <p class="multbox">Komm jeden Tag wieder – die Belohnung wächst.</p>
      <button class="btn primary" data-claim="1">Abholen</button>`;
  }
}

$('panelBody').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.up) {
    const id = b.dataset.up, lv = save.upgrades[id], cost = UPGRADE_COSTS[lv];
    if (lv >= MAX_LEVEL) return;
    if (save.coins < cost) { sfx.stumble(); toast('Nicht genug Münzen'); return; }
    save.coins -= cost; save.upgrades[id]++; persist(); sfx.buy(); renderPanel();
  } else if (b.dataset.skin) {
    const s = SKINS.find(x => x.id === b.dataset.skin);
    if (!save.skins.includes(s.id)) {
      const have = s.cur === 'gems' ? save.gems : save.coins;
      if (have < s.price) { sfx.stumble(); toast(s.cur === 'gems' ? 'Nicht genug Diamanten' : 'Nicht genug Münzen'); return; }
      if (s.cur === 'gems') save.gems -= s.price; else save.coins -= s.price;
      save.skins.push(s.id); sfx.buy();
    } else sfx.click();
    save.skin = s.id; applySkin(s.id); persist(); renderPanel();
  } else if (b.dataset.set) {
    const k = b.dataset.set; save[k] = !save[k]; persist();
    if (k === 'sfx') sfx.sfxOn = save.sfx; else sfx.setMusic(save.music);
    sfx.click(); renderPanel();
  } else if (b.dataset.q) {
    save.quality = b.dataset.q; persist();
    applyQuality(save.quality === 'low' ? 'low' : 'high'); sfx.click(); renderPanel();
  } else if (b.dataset.claim) {
    const r = claimDaily();
    if (r) { sfx.buy(); toast('Tagesbonus!', r.gems ? `+${r.gems} Diamanten` : `+${r.coins} Münzen`); }
    closePanel();
  }
});
$('panelTabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { shopTab = b.dataset.tab; sfx.click(); renderPanel(); } });
$('panelClose').addEventListener('click', closePanel);
$('panelWrap').addEventListener('click', e => { if (e.target.id === 'panelWrap') closePanel(); });
$('playBtn').addEventListener('click', startRun);
$('missionsBtn').addEventListener('click', () => openPanel('missions'));
$('shopBtn').addEventListener('click', () => openPanel('shop'));
$('overShopBtn').addEventListener('click', () => openPanel('shop'));
$('settingsBtn').addEventListener('click', () => openPanel('settings'));
$('againBtn').addEventListener('click', startRun);
$('homeBtn').addEventListener('click', () => { sfx.click(); toMenu(); });
$('pauseBtn').addEventListener('click', () => { sfx.click(); pauseGame(); });
$('resumeBtn').addEventListener('click', resumeGame);
$('quitBtn').addEventListener('click', () => { $('pause').classList.remove('show'); gameOver(); });
$('reviveBtn').addEventListener('click', doRevive);
$('reviveSkip').addEventListener('click', () => { sfx.click(); gameOver(); });

// ---------------- Hauptschleife ----------------
let last = performance.now(), lastRealDt = 1 / 60;
function frame(now) {
  requestAnimationFrame(frame);
  const rdt = Math.min(0.05, (now - last) / 1000); last = now; lastRealDt = rdt;
  if (state === 'loading') return;
  clock += rdt;
  let dt = rdt;
  if (state === 'run' && run.slowmo > 0) { run.slowmo -= rdt; dt *= 0.4; }
  const frozen = state === 'paused' || state === 'revive';
  if (!frozen) {
    if (state === 'run') { startBlend += dt / 0.9; updateRun(dt); }
    else if (state === 'dying') updateDying(dt);
    updateHero(dt);
    updateWorld(dt);
    fx.update(dt); bigFx.update(dt);
    if (state === 'run' || state === 'dying') updateHud();
  }
  if (state === 'revive') {
    reviveTimer -= rdt;
    const n = Math.max(0, Math.ceil(reviveTimer));
    if ($('reviveCount').textContent !== String(n)) { $('reviveCount').textContent = n; if (n > 0) sfx.tick(); }
    $('reviveRing').style.strokeDashoffset = String(276.5 * (1 - reviveTimer / 5));
    if (reviveTimer <= 0) gameOver();
  }
  updateDayNight();
  updateCamera(frozen ? 0 : dt, rdt);
  if (quality === 'high') composer.render(); else renderer.render(scene, camera);
}

// ---------------- Start ----------------
// Lädt die GLB-Datei; wo ein Host .glb nicht ausliefert, dieselben Bytes als Base64 in JSON.
async function fetchWithProgress(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(url + ' ' + res.status);
  const total = +res.headers.get('content-length') || 0;
  if (!res.body || !total) return new Uint8Array(await res.arrayBuffer());
  const reader = res.body.getReader(), out = new Uint8Array(total);
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    out.set(value, got); got += value.length;
    $('loadbar').style.width = (got / total * 90) + '%';
  }
  return out.subarray(0, got);
}
async function loadModelBytes() {
  try {
    const b = await fetchWithProgress('assets/skydash.glb');
    if (b[0] === 0x67 && b[1] === 0x6c && b[2] === 0x54 && b[3] === 0x46) return b.slice().buffer;
  } catch (e) { /* weiter mit JSON */ }
  const j = JSON.parse(new TextDecoder().decode(await fetchWithProgress('assets/skydash-glb.json')));
  const bin = atob(j.glb), out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out.buffer;
}

async function boot() {
  applyQuality(save.quality === 'low' ? 'low' : 'high');
  const loader = new GLTFLoader();
  let gltf;
  try {
    gltf = await loader.parseAsync(await loadModelBytes(), './');
  } catch (err) {
    $('loadtxt').textContent = 'Laden fehlgeschlagen – bitte neu laden.';
    console.error(err); return;
  }
  for (const k of ASSET_KEYS) {
    const o = gltf.scene.getObjectByName('ASSET_' + k);
    if (!o) { console.warn('Fehlendes Asset', k); continue; }
    proto[k] = o;
  }
  // Farben für den Spiel-Look nachschärfen (Materialien werden von allen Kopien geteilt)
  const tint = { M_path_stone: 0xd7b27e, M_grass: 0x56c24a, M_dirt: 0x9a6440, M_dirt_dark: 0x6e4630, M_leaf: 0x4cbf45, M_leaf_dark: 0x2f9a4c, M_rock_grey: 0xb4b3bd };
  gltf.scene.traverse(o => { if (o.isMesh && tint[o.material.name] !== undefined) o.material.color.setHex(tint[o.material.name]); });
  setupWorld();
  run = newRun();
  resetWorld();
  $('loadbar').style.width = '100%';
  // Shader vorkompilieren, damit der erste Lauf nicht ruckelt
  for (const k of ['barrier', 'arch', 'wall', 'spikeball', 'coin', 'gem', 'magnet', 'shield', 'rocket']) give(k, take(k));
  const warm = [];
  for (const k of ['barrier', 'arch', 'wall', 'spikeball', 'coin', 'gem', 'magnet', 'shield', 'rocket']) { const o = take(k); o.position.set(0, -50, -20); warm.push([k, o]); }
  renderer.compile(scene, camera);
  for (const [k, o] of warm) give(k, o);
  setTimeout(() => {
    $('loading').classList.remove('show');
    state = 'menu';
    toMenu();
    if (dailyPending() >= 0) setTimeout(() => openPanel('daily'), 600);
  }, 250);
  requestAnimationFrame(frame);
}
boot();

// Zum Testen in der Konsole
window.__skydash = { get state() { return state; }, get run() { return run; }, save, startRun, input };
}
