// Lagerfund – Lagerraum-Auktionen in 3D. Modelle: assets/lagerfund.glb (gebaut in Blender / Higgsfield 3D Jutsu).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SoundEngine } from './audio.js';
import {
  RARITIES, CATS, ITEMS, ITEM, CONDITIONS, CONTAINERS, DISTRICTS, BIDDER_POOL, UPGRADES, SETS, TRENDS, BUYERS, levelXP, fmt,
} from './data.js';
import { save, persist, resetSave, invCap, addXP, completedSets, setBonus } from './save.js';

const $ = id => document.getElementById(id);
const V3 = THREE.Vector3;
const rand = (a, b) => a + Math.random() * (b - a);
const randi = (a, b) => Math.floor(rand(a, b + 1));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const shuffle = arr => { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; };
const wpick = (arr, w) => { let s = 0; for (const x of arr) s += w(x); let r = Math.random() * s; for (const x of arr) { r -= w(x); if (r <= 0) return x; } return arr[arr.length - 1]; };
const easeIO = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const easeOut = t => 1 - Math.pow(1 - t, 3);
const easeBack = t => { const c = 1.7; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
const lin = t => t;
const vibrate = ms => { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) { /* nicht unterstützt */ } };
const LEVEL_NAMES = ['Anfänger', 'Trödler', 'Schnäppchenjäger', 'Händler', 'Auktionsprofi', 'Schatzsucher', 'Lagerbaron', 'Legende'];
const lvlName = L => LEVEL_NAMES[Math.min(LEVEL_NAMES.length - 1, Math.floor((L - 1) / 2))];

const sfx = new SoundEngine();
sfx.sfxOn = save.sfx; sfx.musicOn = save.music;

// ======================================================================
// Renderer, Szene, Licht
// ======================================================================
const canvas = $('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(55, 1, 0.05, 300);
scene.add(camera);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.16;
scene.fog = new THREE.FogExp2(0x0a0f1e, 0.028);
scene.background = new THREE.Color(0x05070d);

const hemi = new THREE.HemisphereLight(0x5a74b0, 0x0b0d14, 0.55);
const moon = new THREE.DirectionalLight(0xa9c1ff, 0.7);
moon.position.set(-14, 22, 18);
moon.castShadow = true;
moon.shadow.mapSize.set(1024, 1024);
Object.assign(moon.shadow.camera, { left: -16, right: 16, top: 14, bottom: -10, near: 1, far: 70 });
moon.shadow.bias = -0.0006; moon.shadow.normalBias = 0.03;
scene.add(hemi, moon, moon.target);

// Feste Lichter (Anzahl ändert sich nie -> keine Shader-Neukompilierung auf dem Handy)
const facLight = new THREE.PointLight(0xffb86b, 9, 11, 1.6);
facLight.position.set(0, 3.25, 0.9);
const postLight = new THREE.PointLight(0x9cc3ff, 30, 22, 1.7);
const torch = new THREE.SpotLight(0xfff1d6, 0, 16, 0.36, 0.55, 1.3);
torch.castShadow = true;
torch.shadow.mapSize.set(512, 512);
torch.shadow.bias = -0.0008;
torch.shadow.autoUpdate = false;
const bulbA = new THREE.PointLight(0xffc27a, 0, 7, 1.5);
const bulbB = new THREE.PointLight(0xffc27a, 0, 7, 1.5);
const revealLight = new THREE.PointLight(0xffffff, 0, 4, 1.6);
scene.add(facLight, postLight, torch, torch.target, bulbA, bulbB, revealLight);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.55, 0.45, 1.0);
composer.addPass(bloom);
composer.addPass(new OutputPass());

// ---------------- Himmel ----------------
{
  const sky = new THREE.Mesh(new THREE.SphereGeometry(200, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec3 vP; void main(){ float h = clamp(vP.y, 0.0, 1.0); vec3 top = vec3(0.012,0.018,0.05); vec3 mid = vec3(0.04,0.05,0.12); vec3 hor = vec3(0.22,0.12,0.16); vec3 c = mix(hor, mid, smoothstep(0.0, 0.12, h)); c = mix(c, top, smoothstep(0.12, 0.6, h)); gl_FragColor = vec4(c, 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
  }));
  sky.renderOrder = -10;
  scene.add(sky);
  const n = 700, p = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const v = new V3(rand(-1, 1), rand(0.12, 1), rand(-1, 0.3)).normalize().multiplyScalar(190);
    p.set([v.x, v.y, v.z], i * 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xcfd8ff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0.7, fog: false, depthWrite: false })));
  // Mond
  const mc = document.createElement('canvas'); mc.width = mc.height = 128;
  const mx = mc.getContext('2d');
  const gr = mx.createRadialGradient(64, 64, 10, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,250,235,1)'); gr.addColorStop(0.32, 'rgba(255,248,230,1)'); gr.addColorStop(0.36, 'rgba(200,210,255,.35)'); gr.addColorStop(1, 'rgba(120,140,255,0)');
  mx.fillStyle = gr; mx.fillRect(0, 0, 128, 128);
  const moonSpr = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(mc), fog: false, depthWrite: false, transparent: true }));
  moonSpr.position.set(-60, 70, -120); moonSpr.scale.setScalar(26);
  moonSpr.material.color.setScalar(2.2);
  scene.add(moonSpr);
}

// Skyline mit beleuchteten Fenstern (eine Canvas-Textur)
function makeSkyline() {
  const W = 2048, H = 256, c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d');
  let px = 0;
  while (px < W) {
    const w = randi(40, 120), h = randi(50, 230);
    x.fillStyle = `rgb(${randi(8, 14)},${randi(10, 16)},${randi(20, 30)})`;
    x.fillRect(px, H - h, w, h);
    for (let wy = H - h + 8; wy < H - 6; wy += 10) for (let wx = px + 5; wx < px + w - 6; wx += 9) {
      if (Math.random() < 0.18) { x.fillStyle = Math.random() < 0.8 ? `rgba(255,${randi(170, 220)},${randi(90, 140)},${rand(0.5, 1)})` : 'rgba(150,200,255,.8)'; x.fillRect(wx, wy, 4, 5); }
    }
    if (Math.random() < 0.15) { x.fillStyle = '#ff3040'; x.fillRect(px + w / 2 - 2, H - h - 6, 4, 4); }
    px += w + randi(-10, 6);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(220, 27.5), new THREE.MeshBasicMaterial({ map: t, transparent: true, fog: false, depthWrite: false }));
  m.position.set(0, 12, -70);
  m.material.color.setScalar(1.4);
  scene.add(m);
}
makeSkyline();

// Boden: nasser Asphalt + Parkmarkierungen
function makeGround() {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const x = c.getContext('2d');
  x.fillStyle = '#26282e'; x.fillRect(0, 0, 512, 512);
  const id = x.getImageData(0, 0, 512, 512);
  for (let i = 0; i < id.data.length; i += 4) { const n = Math.random() * 26 - 13; id.data[i] += n; id.data[i + 1] += n; id.data[i + 2] += n + 2; }
  x.putImageData(id, 0, 0);
  for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(0,0,0,${rand(0.05, 0.18)})`; x.beginPath(); x.ellipse(rand(0, 512), rand(0, 512), rand(10, 60), rand(6, 30), rand(0, 3), 0, 7); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(26, 26); t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  const rc = document.createElement('canvas'); rc.width = rc.height = 128;
  const rx = rc.getContext('2d'); rx.fillStyle = '#8a8a8a'; rx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 60; i++) { rx.fillStyle = `rgba(20,20,20,${rand(0.3, 0.8)})`; rx.beginPath(); rx.ellipse(rand(0, 128), rand(0, 128), rand(4, 22), rand(3, 12), rand(0, 3), 0, 7); rx.fill(); }
  const rt = new THREE.CanvasTexture(rc); rt.wrapS = rt.wrapT = THREE.RepeatWrapping; rt.repeat.set(9, 9);
  const g = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), new THREE.MeshStandardMaterial({ map: t, roughness: 1, roughnessMap: rt, metalness: 0.0, envMapIntensity: 2.5 }));
  g.rotation.x = -Math.PI / 2; g.receiveShadow = true;
  scene.add(g);
  // Markierungen
  const mc = document.createElement('canvas'); mc.width = 1024; mc.height = 256;
  const m = mc.getContext('2d');
  m.strokeStyle = 'rgba(255,205,60,.85)'; m.lineWidth = 6;
  for (let i = 0; i <= 7; i++) { const px = i * 1024 / 7; m.beginPath(); m.moveTo(px, 0); m.lineTo(px, 150); m.stroke(); }
  m.strokeStyle = 'rgba(235,235,235,.5)'; m.setLineDash([30, 24]); m.lineWidth = 5;
  m.beginPath(); m.moveTo(0, 210); m.lineTo(1024, 210); m.stroke();
  const mt = new THREE.CanvasTexture(mc); mt.colorSpace = THREE.SRGBColorSpace; mt.anisotropy = 4;
  const mk = new THREE.Mesh(new THREE.PlaneGeometry(30.8, 7.7), new THREE.MeshStandardMaterial({ map: mt, transparent: true, roughness: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  mk.rotation.x = -Math.PI / 2; mk.position.set(0, 0.005, 3.85 + 0.3);
  mk.receiveShadow = true;
  scene.add(mk);
}
makeGround();

// ======================================================================
// Modelle
// ======================================================================
const A = {};        // Vorlagen nach Name
const BOX = {};      // Bounding-Box je Vorlage (lokal)
const THUMB = {};    // Vorschaubilder der Gegenstände (data-URL)

async function loadModelBytes() {
  try {
    const r = await fetch('assets/lagerfund.glb');
    if (r.ok) { const b = await r.arrayBuffer(); if (b.byteLength > 1000) return b; }
  } catch (e) { /* Fallback unten */ }
  const r = await fetch('assets/lagerfund-glb.json');
  const j = await r.json();
  const bin = atob(j.data), u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return u.buffer;
}

function clone(name) {
  const o = A[name].clone(true);
  return o;
}

// ======================================================================
// Hof (Lagerhalle bei Nacht)
// ======================================================================
const yard = new THREE.Group();
scene.add(yard);
const MOD_W = 4.4;
let mainDoor, mainLock, plateTex, plateCtx;
const doors = [];

function numberPlate(num) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const x = c.getContext('2d');
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const draw = n => {
    x.fillStyle = '#f2f2ee'; x.fillRect(0, 0, 256, 128);
    x.fillStyle = '#16181d'; x.font = 'bold 92px Bebas, Impact, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(String(n), 128, 70);
    t.needsUpdate = true;
  };
  draw(num);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.64, 0.32), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }));
  m.position.set(0, 3.28, 0.056);
  return { mesh: m, draw };
}

function buildYard() {
  const nums = [112, 113, 114, 115, 116, 117, 118];
  const mass = new THREE.MeshStandardMaterial({ color: 0x24272f, roughness: 0.95 });
  for (let i = -3; i <= 3; i++) {
    const g = new THREE.Group();
    g.position.x = i * MOD_W;
    const fac = clone('A_fac'); g.add(fac);
    const door = clone('A_door'); g.add(door);
    const plate = numberPlate(nums[i + 3]); g.add(plate.mesh);
    if (i === 0) { mainDoor = door; plateCtx = plate; }
    doors.push(door);
    yard.add(g);
  }
  // Baukörper hinter den Fassaden
  const L = new THREE.Mesh(new THREE.BoxGeometry(13.2, 3.7, 12), mass);
  L.position.set(-2.2 - 6.6, 1.85, -6.3);
  const R = L.clone(); R.position.x = 2.2 + 6.6;
  const T = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.62, 12), mass); T.position.set(0, 3.39, -6.3);
  for (const m of [L, R, T]) { m.castShadow = m.receiveShadow = true; yard.add(m); }
  // Vorhängeschloss am Haupttor
  mainLock = clone('A_padlock');
  mainLock.position.set(1.22, 0.13, 0.05);
  mainDoor.add(mainLock);
  // Transporter, Laternen, Kram
  const van = clone('A_van'); van.position.set(-6.2, 0, 7.2); van.rotation.y = 0.42; yard.add(van);
  const p1 = clone('A_lamppost'); p1.position.set(7.6, 0, 6.2); p1.rotation.y = Math.PI * 0.82; yard.add(p1);
  const p2 = clone('A_lamppost'); p2.position.set(-12.5, 0, 6); p2.rotation.y = -0.2; yard.add(p2);
  p1.updateMatrixWorld(true);
  const head = p1.getObjectByName('post_light');
  const hp = new V3(); new THREE.Box3().setFromObject(head).getCenter(hp);
  postLight.position.copy(hp).add(new V3(0, -0.25, 0));
  const cones = [[3.4, 4.6], [4.1, 5.3], [-2.8, 9.5]];
  for (const [cx, cz] of cones) { const c = clone('A_cone'); c.position.set(cx, 0, cz); c.rotation.y = rand(0, 6); yard.add(c); }
  const pal = clone('A_pallet'); pal.position.set(-11.2, 0, 2.6); pal.rotation.y = 0.2; yard.add(pal);
  const pal2 = clone('A_pallet'); pal2.position.set(-11.2, 0.13, 2.6); pal2.rotation.y = 0.5; yard.add(pal2);
  const pal3 = clone('A_pallet'); pal3.position.set(10.8, 0, 2.4); pal3.rotation.y = -0.3; yard.add(pal3);
  const tires = clone('I_tires'); tires.position.set(11.6, 0, 3.8); yard.add(tires);
  const tr2 = clone('A_c_box'); tr2.position.set(10.6, 0.13, 2.5); tr2.rotation.y = 0.4; yard.add(tr2);
}

// ======================================================================
// Lagerabteil (Innenraum)
// ======================================================================
let unitGroup = null;       // aktuelles Innenleben
let unitPick = [];          // Meshes, die man antippen kann
let unitSolids = [];        // Meshes für den Taschenlampen-Strahl
let cur = null;             // aktuelle Auktion (Daten)
const markers = [];

// Staub im Raum
const dust = (() => {
  const n = 260, p = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) p.set([rand(-1.9, 1.9), rand(0.1, 2.9), rand(-8, 0)], i * 3);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const x = c.getContext('2d'); const gr = x.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 32, 32);
  const pts = new THREE.Points(g, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(c), size: 0.03, color: 0xffe6c0, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }));
  pts.visible = false;
  scene.add(pts);
  return pts;
})();

// Sichtbarer Lichtkegel der Taschenlampe
const beamCone = (() => {
  const g = new THREE.CylinderGeometry(0.02, 2.4, 7, 32, 1, true);
  g.translate(0, -3.5, 0); g.rotateX(-Math.PI / 2); // Spitze im Ursprung, zeigt nach -Z
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { op: { value: 0 } },
    vertexShader: 'varying float vZ; varying vec3 vN; varying vec3 vV; void main(){ vZ = clamp(position.z / 7.0, 0.0, 1.0); vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform float op; varying float vZ; varying vec3 vN; varying vec3 vV; void main(){ float edge = pow(abs(dot(vN, vV)), 1.5); float a = op * (1.0 - vZ) * (1.0 - vZ) * edge * 0.22; gl_FragColor = vec4(vec3(1.0,0.93,0.8) * a, a);\n}',
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.renderOrder = 5;
  mesh.frustumCulled = false;
  camera.add(mesh);
  mesh.position.set(0.18, -0.22, -0.1);
  return mesh;
})();

// Fund-Effekt: Lichtsäule + Ring + Funken
const fx = (() => {
  const grp = new THREE.Group(); grp.visible = false;
  const col = { value: new THREE.Color(1, 1, 1) }, op = { value: 0 }, time = { value: 0 };
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 4, 32, 1, true), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { col, op, time },
    vertexShader: 'varying vec2 vU; varying vec3 vN; varying vec3 vV; void main(){ vU = uv; vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform vec3 col; uniform float op; uniform float time; varying vec2 vU; varying vec3 vN; varying vec3 vV; void main(){ float e = pow(abs(dot(vN,vV)), 2.0); float f = pow(1.0 - vU.y, 1.6); float s = 0.7 + 0.3*sin(vU.x*40.0 + time*3.0 + vU.y*10.0); float a = op * e * f * s; gl_FragColor = vec4(col * a * 2.2, a); }',
  }));
  beam.position.y = 2;
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.62, 48), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { col, op, time },
    vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 col; uniform float op; uniform float time; varying vec2 vU; void main(){ float r = length(vU - 0.5) * 2.0; float a = op * smoothstep(0.45, 0.75, r) * smoothstep(1.0, 0.8, r) * (0.6 + 0.4*sin(time*6.0)); gl_FragColor = vec4(col*a*2.0, a); }',
  }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.01;
  const n = 90, pos = new Float32Array(n * 3), seed = [];
  for (let i = 0; i < n; i++) { seed.push([rand(0, 6.28), rand(0.05, 0.5), rand(0, 1), rand(0.4, 1.2)]); }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const sc = document.createElement('canvas'); sc.width = sc.height = 32;
  const sx = sc.getContext('2d'); const gr = sx.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,255,255,.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); sx.fillStyle = gr; sx.fillRect(0, 0, 32, 32);
  const sparks = new THREE.Points(pg, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(sc), size: 0.07, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xffffff }));
  sparks.frustumCulled = false;
  grp.add(beam, ring, sparks);
  scene.add(grp);
  return {
    grp, col, op, time, sparks,
    show(pos3, rarity, base) {
      const c = new THREE.Color(RARITIES[rarity].hex);
      col.value.copy(c);
      sparks.material.color.copy(c).multiplyScalar(2);
      grp.position.set(pos3.x, base, pos3.z);
      grp.visible = true;
      beam.scale.set(1, 0.6 + rarity * 0.25, 1);
      beam.position.y = 2 * beam.scale.y;
      revealLight.color.copy(c);
      revealLight.position.set(pos3.x, pos3.y + 0.5, pos3.z + 0.9);
      anim(0.5, k => { op.value = k * (0.5 + rarity * 0.18); revealLight.intensity = k * (1.2 + rarity * 1.1); }, easeOut);
    },
    hide() {
      const o0 = op.value, l0 = revealLight.intensity;
      return anim(0.35, k => { op.value = o0 * (1 - k); revealLight.intensity = l0 * (1 - k); }).then(() => { grp.visible = false; });
    },
    update(dt) {
      if (!grp.visible) return;
      time.value += dt;
      const a = pg.attributes.position.array;
      for (let i = 0; i < n; i++) {
        const s = seed[i]; s[2] = (s[2] + dt * s[3] * 0.5) % 1;
        const ang = s[0] + time.value * 0.8, rr = s[1] * (1 - s[2] * 0.5);
        a[i * 3] = Math.cos(ang) * rr; a[i * 3 + 1] = s[2] * 3.2; a[i * 3 + 2] = Math.sin(ang) * rr;
      }
      pg.attributes.position.needsUpdate = true;
      sparks.material.opacity = op.value * 1.4;
    },
  };
})();

// Markierungsringe unter antippbaren Dingen
const markerGeo = new THREE.RingGeometry(0.42, 0.5, 40);
function makeMarker(o, color) {
  const m = new THREE.Mesh(markerGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  m.rotation.x = -Math.PI / 2;
  const s = Math.max(o.fw, o.fd) * 0.85 + 0.2;
  m.scale.setScalar(s);
  m.position.set(o.x, (o.y || 0) + 0.015, o.z);
  m.renderOrder = 3;
  m.userData.phase = Math.random() * 6;
  return m;
}

// ======================================================================
// Zufalls-Generator: Abteile und Gegenstände
// ======================================================================
const RAR_W = [40, 34, 18, 6.5, 1.5];

function rollRarity(luck, bias = 0) {
  const w = RAR_W.map((x, r) => x * Math.exp((luck + bias) * (r - 1) * 0.55));
  return wpick([0, 1, 2, 3, 4], r => w[r]);
}

function makeItem(defId, dist) {
  const def = ITEM[defId];
  const cond = wpick(CONDITIONS, c => c.w * (def.r === 0 && c.f > 1.2 ? 0.2 : 1));
  const base = lerp(def.v[0], def.v[1], Math.pow(Math.random(), 1.5)) * (1 + dist.luck * 0.12);
  const fake = !!def.fake && Math.random() < def.fake;
  const est = Math.max(1, Math.round(base * cond.f));
  const value = fake ? Math.max(1, Math.round(est * rand(0.03, 0.08))) : est;
  return { uid: save.uid++, id: defId, cond: cond.name, est, value, fake, appraised: false };
}

function rollItem(dist, size, bias = 0, prefer = null) {
  if (prefer && Math.random() < 0.35) {
    const cand = prefer.filter(id => ITEM[id].r <= 2 + Math.floor(dist.luck + bias));
    if (cand.length) return makeItem(pick(cand), dist);
  }
  for (let tries = 0; tries < 20; tries++) {
    const r = rollRarity(dist.luck, bias);
    const pool = ITEMS.filter(i => i.r === r && (size === '*' || i.size === size));
    if (pool.length) return makeItem(pick(pool).id, dist);
  }
  return makeItem(size === 'l' ? 'tires' : 'paint', dist);
}

const FLAVOR = {
  good: ['Mieter seit sechs Jahren verschwunden – angeblich ein Sammler.', 'Das Schloss ist teuer. Wer schützt hier was?', 'Nachlass eines alten Antiquitätenhändlers.', 'Gerüchte über einen Tresor im Abteil…'],
  mid: ['Miete drei Monate im Rückstand.', 'Ein Umzug, der nie zu Ende ging.', 'Staubig, aber ordentlich gestapelt.', 'Abteil einer aufgelösten WG.'],
  bad: ['Riecht nach Keller und Altöl.', 'Der Verwalter rollt mit den Augen.', 'Sieht nach Sperrmüll aus.', 'Feuchtigkeitsschaden an der Tür.'],
};

function genUnit(dist) {
  const size = pick(dist.sizes);
  const roll = Math.random();
  const tier = roll < 0.07 ? 'jackpot' : roll < 0.3 ? 'bad' : roll < 0.8 ? 'mid' : 'good';
  const tierBias = { jackpot: 1.4, good: 0.55, mid: 0, bad: -0.9 }[tier];
  const nObj = randi(2 + size, 3 + size * 2);
  const objs = [];
  for (let i = 0; i < nObj; i++) {
    const r = Math.random();
    if (r < 0.42) {
      const type = wpick(Object.keys(CONTAINERS), t => ({ box: 5, crate: 3, suit: 2, trunk: 1.4, safe: 0.25 + 0.2 * dist.luck + (tier === 'jackpot' ? 1.2 : 0) })[t]);
      const cd = CONTAINERS[type];
      const n = randi(cd.slots[0], cd.slots[1]);
      const items = [];
      for (let k = 0; k < n; k++) items.push(rollItem(dist, 's', tierBias + cd.bias, cd.prefer));
      objs.push({ kind: 'cont', type, items });
    } else if (r < 0.58) {
      const it = rollItem(dist, 'l', tierBias + 0.2);
      const tall = BOX['I_' + it.id].max.y > 1.16;
      objs.push({ kind: tall ? 'item' : 'tarp', item: it });
    } else if (r < 0.82) {
      objs.push({ kind: 'item', item: rollItem(dist, 'l', tierBias) });
    } else {
      objs.push({ kind: 'item', item: rollItem(dist, 's', tierBias - 0.3) });
    }
  }
  if (tier === 'jackpot' && !objs.some(o => allItems(o).some(i => ITEM[i.id].r >= 3))) {
    objs.push({ kind: 'cont', type: 'safe', items: [rollItem(dist, 's', 2.2, ['goldbars', 'watch', 'ring'])] });
  }
  const unit = {
    no: randi(101, 499), dist: dist.id, size, tier, objs, shelves: [],
    flavor: pick(FLAVOR[Math.random() < 0.75 ? (tier === 'jackpot' ? 'good' : tier) : pick(['good', 'mid', 'bad'])]),
    status: 'open',
  };
  layoutUnit(unit);
  unit.value = unit.objs.reduce((s, o) => s + allItems(o).reduce((a, i) => a + i.value, 0), 0);
  // was die Konkurrenz sieht: große Dinge genau, Behälter grob
  const visible = unit.objs.reduce((s, o) => s + (o.kind === 'item' ? o.item.est : o.kind === 'tarp' ? 350 * dist.price : 260 * dist.price), 0);
  const nB = randi(2, Math.min(4, 2 + Math.floor(size / 2) + (dist.luck > 1 ? 1 : 0)));
  unit.bidders = shuffle([...BIDDER_POOL]).slice(0, nB).map(b => {
    const perceived = b.style === 'hai' ? unit.value * 0.7 + visible * 0.3 : visible * 0.6 + unit.value * 0.4;
    const f = { vorsichtig: rand(0.3, 0.6), sammlerin: rand(0.5, 0.95), angeber: rand(0.45, 1.15), hai: rand(0.7, 0.92) }[b.style];
    return { ...b, max: Math.round(Math.max(60, perceived * f * rand(0.85, 1.15))) };
  });
  unit.start = Math.max(25 * Math.round(dist.price * 2), roundTo(Math.min(...unit.bidders.map(b => b.max)) * rand(0.15, 0.35), 25));
  return unit;
}

const allItems = o => o.kind === 'cont' ? o.items : [o.item];
const roundTo = (v, s) => Math.max(s, Math.round(v / s) * s);

// Platzierung im Raum (Draufsicht-Rechtecke, kein Überlappen)
function footprint(name, rot) {
  const b = BOX[name];
  const c = Math.abs(Math.cos(rot)), s = Math.abs(Math.sin(rot));
  const w = b.max.x - b.min.x, d = b.max.z - b.min.z;
  return { w: w * c + d * s, d: w * s + d * c, h: b.max.y - b.min.y, cx: (b.max.x + b.min.x) / 2, cz: (b.max.z + b.min.z) / 2 };
}

function layoutUnit(u) {
  const depth = u.size * 2;
  const xMin = -1.85, xMax = 1.85, zMin = -depth + 0.15, zMax = -0.55;
  const rects = [];
  const free = (x, z, w, d, m = 0.06) => {
    if (x - w / 2 < xMin || x + w / 2 > xMax || z - d / 2 < zMin || z + d / 2 > zMax) return false;
    return rects.every(r => Math.abs(r.x - x) * 2 >= r.w + w + m * 2 || Math.abs(r.z - z) * 2 >= r.d + d + m * 2);
  };
  // Regale an den Wänden
  const nShelf = Math.random() < 0.75 ? randi(1, Math.min(2, u.size - 1) + 1) : 0;
  const shelfSlots = [];
  for (let i = 0; i < nShelf; i++) {
    for (let t = 0; t < 20; t++) {
      const side = Math.random() < 0.5 ? -1 : 1;
      const z = rand(zMin + 1, zMax - 1.2);
      const x = side * (2 - 0.3);
      if (!free(x, z, 0.58, 1.9, 0.1)) continue;
      rects.push({ x, z, w: 0.58, d: 1.9 });
      u.shelves.push({ x, z, rot: side < 0 ? Math.PI / 2 : -Math.PI / 2 });
      for (const y of [0.135, 0.835, 1.535]) for (const dz of [-0.5, 0.45]) shelfSlots.push({ x: x - side * 0.02, y, z: z + dz, side });
      break;
    }
  }
  shuffle(shelfSlots);
  // Große Dinge zuerst
  const nameOf = o => o.kind === 'cont' ? CONTAINERS[o.type].node : o.kind === 'tarp' ? 'A_c_tarp' : 'I_' + o.item.id;
  const order = [...u.objs].sort((a, b) => { const fa = footprint(nameOf(a), 0), fb = footprint(nameOf(b), 0); return fb.w * fb.d - fa.w * fa.d; });
  const placed = [];
  for (const o of order) {
    const name = nameOf(o);
    const small = (o.kind === 'item' && ITEM[o.item.id].size === 's') || (o.kind === 'cont' && (o.type === 'box' || o.type === 'suit'));
    let ok = false;
    // kleine Sachen gern ins Regal
    if (small && shelfSlots.length && Math.random() < 0.55) {
      const fp = footprint(name, 0);
      const slotIdx = shelfSlots.findIndex(s => fp.h < (s.y > 1.4 ? 0.5 : 0.62) && fp.w < 0.95);
      if (slotIdx >= 0) {
        const s = shelfSlots.splice(slotIdx, 1)[0];
        const rot = s.side < 0 ? Math.PI / 2 : -Math.PI / 2;
        const fpr = footprint(name, rot);
        Object.assign(o, { x: s.x - fpr.cx, y: s.y, z: s.z - fpr.cz, rot, fw: fpr.w, fd: fpr.d, fh: fpr.h });
        ok = true;
      }
    }
    for (let t = 0; t < 120 && !ok; t++) {
      const tall = footprint(name, 0).h > 1.4;
      let rot = (Math.random() < 0.5 ? 0 : rand(-0.35, 0.35));
      if (o.kind === 'cont' && Math.random() < 0.3) rot = rand(-1, 1);
      const fp = footprint(name, rot);
      const z = tall && t < 60 ? rand(zMin + fp.d / 2, zMin + depth * 0.45) : rand(zMin + fp.d / 2, zMax - fp.d / 2);
      const x = rand(xMin + fp.w / 2, xMax - fp.w / 2);
      // Mittelgang vorne frei halten
      if (z > -1.6 && Math.abs(x) < 0.55 + fp.w / 2) continue;
      if (!free(x, z, fp.w, fp.d)) continue;
      rects.push({ x, z, w: fp.w, d: fp.d });
      // Mittelpunkt der Box auf (x,z) legen
      Object.assign(o, { x: x - (fp.cx * Math.cos(rot) + fp.cz * Math.sin(rot)), y: 0, z: z - (-fp.cx * Math.sin(rot) + fp.cz * Math.cos(rot)), rot, fw: fp.w, fd: fp.d, fh: fp.h, px: x, pz: z });
      ok = true;
    }
    if (ok) placed.push(o);
  }
  // Kartons auf große Kisten stapeln
  for (const o of placed) {
    if (o.kind === 'cont' && o.type === 'box' && o.y === 0 && Math.random() < 0.4) {
      const base = placed.find(b => b !== o && b.kind === 'cont' && (b.type === 'crate' || b.type === 'trunk') && !b.under && b.y === 0);
      if (base) {
        const idx = rects.findIndex(r => Math.abs(r.x - o.px) < 1e-6 && Math.abs(r.z - o.pz) < 1e-6);
        if (idx >= 0) rects.splice(idx, 1);
        Object.assign(o, { x: base.px, z: base.pz, y: base.fh, rot: base.rot + rand(-0.3, 0.3) });
        base.under = true;
      }
    }
  }
  u.objs = placed;
}

// 3D-Aufbau eines Abteils aus den Daten
function buildUnit(u) {
  if (unitGroup) disposeUnit();
  unitGroup = new THREE.Group();
  unitPick = []; unitSolids = [];
  const n = u.size;
  for (let i = 0; i < n; i++) { const s = clone('A_seg'); s.position.z = -2 * i; unitGroup.add(s); s.traverse(m => m.isMesh && unitSolids.push(m)); }
  const back = clone('A_back'); back.position.z = -2 * n - 0.08; unitGroup.add(back); back.traverse(m => m.isMesh && unitSolids.push(m));
  const lamps = [];
  const nl = Math.max(1, Math.floor(n / 2));
  for (let i = 0; i < nl; i++) { const l = clone('A_lamp'); l.position.z = -2 * n * (i + 0.5) / nl; unitGroup.add(l); lamps.push(l); }
  u.lampZ = lamps.map(l => l.position.z);
  for (const s of u.shelves) { const m = clone('A_shelf'); m.position.set(s.x, 0, s.z); m.rotation.y = s.rot; unitGroup.add(m); m.traverse(k => k.isMesh && unitSolids.push(k)); }
  for (const o of u.objs) {
    o.done = o.done || false;
    let root;
    if (o.kind === 'cont') root = clone(CONTAINERS[o.type].node);
    else if (o.kind === 'item') root = clone('I_' + o.item.id);
    else {
      root = new THREE.Group();
      const item = clone('I_' + o.item.id);
      const fpT = footprint('A_c_tarp', 0), fpI = footprint('I_' + o.item.id, 0);
      item.position.set(fpT.cx - fpI.cx, 0, fpT.cz - fpI.cz);
      const tarp = clone('A_c_tarp');
      tarp.traverse(m => { if (m.isMesh) { m.material = m.material.clone(); m.material.transparent = true; m.material.userData.own = true; } });
      root.add(item, tarp);
      o.tarpMesh = tarp; o.under = item;
    }
    root.position.set(o.x, o.y || 0, o.z);
    root.rotation.y = o.rot || 0;
    root.userData.obj = o;
    o.mesh = root;
    unitGroup.add(root);
    root.traverse(m => { if (m.isMesh) { unitPick.push(m); unitSolids.push(m); } });
    // Mittelpunkt für Kamera / Taschenlampe
    root.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(root);
    o.center = bb.getCenter(new V3()); o.dim = bb.getSize(new V3());
    if (o.kind === 'cont' && o.type === 'box' && Math.random() < 0.4) { const t = root.getObjectByName('cbox_tape'); if (t) t.visible = false; }
  }
  scene.add(unitGroup);
  dust.visible = true;
}

function disposeUnit() {
  if (!unitGroup) return;
  scene.remove(unitGroup);
  unitGroup.traverse(m => { if (m.isMesh && m.material && m.material.userData.own) m.material.dispose(); });
  unitGroup = null; unitPick = []; unitSolids = [];
  for (const m of markers) { scene.remove(m); m.material.dispose(); }
  markers.length = 0;
  dust.visible = false;
}

// ======================================================================
// Tweens & Kamera
// ======================================================================
const tweens = [];
function anim(dur, fn, ease = easeIO) {
  return new Promise(res => { fn(0, 0); tweens.push({ t: 0, dur, fn, ease, res }); });
}
const wait = s => anim(s, () => {}, lin);
function updateTweens(dt) {
  for (let i = tweens.length - 1; i >= 0; i--) {
    const tw = tweens[i];
    tw.t += dt;
    const k = Math.min(1, tw.t / tw.dur);
    tw.fn(tw.ease(k), k);
    if (k >= 1) { tweens.splice(i, 1); tw.res(); }
  }
}

const rig = { pos: new V3(5.5, 2.1, 10), look: new V3(0, 1.6, 0), k: 2.2, yaw: 0, pitch: 0, yawT: 0, pitchT: 0, sway: 1 };
const curLook = new V3(0, 1.6, 0);
function setCam(pos, look, k = 2.4, sway = 0) { rig.pos.copy(pos); rig.look.copy(look); rig.k = k; rig.sway = sway; }
function camHub() { setCam(new V3(5.2, 2.05, 9.6), new V3(0.4, 1.7, 0), 1.6, 1); rig.yawT = 0; rig.pitchT = 0; }
function camPeek() { setCam(new V3(0.15, 1.6, 2.7), new V3(0, 1.0, -cur.size), 2.2, 0.15); }
function camBid() { setCam(new V3(1.9, 1.85, 5.6), new V3(0, 1.05, -cur.size * 0.6), 2, 0.4); }
function camLoot() { setCam(new V3(0, 2.35, 0.6), new V3(0, 0.55, -cur.size * 1.2), 2.2, 0.15); }
function camFocus(c, size) {
  const dist = clamp(0.55 + size * 1.25, 0.95, 2.9);
  const p = new V3(clamp(c.x * 0.45, -1.5, 1.5), clamp(c.y + 0.45 + size * 0.25, 0.7, 2.6), Math.min(c.z + dist, 1.2));
  setCam(p, c.clone(), 3.2, 0.05);
  rig.yawT = 0; rig.pitchT = 0;
}

const _dir = new V3(), _tmp = new V3();
let swayT = 0;
function updateCamera(dt) {
  swayT += dt;
  const sp = rig.pos.clone();
  sp.x += Math.sin(swayT * 0.25) * 0.35 * rig.sway;
  sp.y += Math.sin(swayT * 0.37) * 0.08 * rig.sway;
  camera.position.x = damp(camera.position.x, sp.x, rig.k, dt);
  camera.position.y = damp(camera.position.y, sp.y, rig.k, dt);
  camera.position.z = damp(camera.position.z, sp.z, rig.k, dt);
  curLook.x = damp(curLook.x, rig.look.x, rig.k * 1.2, dt);
  curLook.y = damp(curLook.y, rig.look.y, rig.k * 1.2, dt);
  curLook.z = damp(curLook.z, rig.look.z, rig.k * 1.2, dt);
  rig.yaw = damp(rig.yaw, rig.yawT, 6, dt);
  rig.pitch = damp(rig.pitch, rig.pitchT, 6, dt);
  _dir.subVectors(curLook, camera.position);
  _dir.applyAxisAngle(new V3(0, 1, 0), rig.yaw);
  const len = _dir.length();
  _dir.y += rig.pitch * len;
  camera.lookAt(_tmp.copy(camera.position).add(_dir));
}

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, w * h > 600000 ? 1.5 : 2);
  renderer.setPixelRatio(dpr);
  renderer.setSize(w, h, false);
  composer.setPixelRatio(dpr);
  composer.setSize(w, h);
  bloom.resolution.set(w * 0.5, h * 0.5);
  camera.aspect = w / h;
  // Hochformat: horizontales Sichtfeld nicht zu eng werden lassen
  const hfov = 46 * Math.PI / 180;
  camera.fov = camera.aspect < 1 ? clamp(2 * Math.atan(Math.tan(hfov / 2) / camera.aspect) * 180 / Math.PI, 55, 82) : 55;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);

// ======================================================================
// UI-Helfer
// ======================================================================
let toastT = 0;
function toast(msg, ms = 2200) {
  const t = $('toast'); t.innerHTML = msg; t.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), ms);
}
const show = (id, on = true) => $(id).classList.toggle('hidden', !on);

let shownMoney = save.money;
function updateTop(bump = false) {
  $('money').textContent = fmt(Math.round(shownMoney));
  $('lvl').textContent = save.level;
  $('lvlName').textContent = lvlName(save.level);
  const need = levelXP(save.level);
  $('xpRing').style.strokeDashoffset = 106.8 * (1 - clamp(save.xp / need, 0, 1));
  if (bump) { const m = document.querySelector('.money'); m.classList.remove('bump'); void m.offsetWidth; m.classList.add('bump'); }
}
function addMoney(n) {
  save.money += n;
  const from = shownMoney, to = save.money;
  anim(0.8, k => { shownMoney = lerp(from, to, k); updateTop(); }, easeOut);
  updateTop(n > 0);
  persist();
}

function floatText(txt, x, y, neg = false) {
  const d = document.createElement('div');
  d.className = 'floater' + (neg ? ' neg' : '');
  d.textContent = txt; d.style.left = x + 'px'; d.style.top = y + 'px';
  $('floaters').appendChild(d);
  setTimeout(() => d.remove(), 1500);
}

function project(v) {
  const p = v.clone().project(camera);
  return { x: (p.x * 0.5 + 0.5) * window.innerWidth, y: (-p.y * 0.5 + 0.5) * window.innerHeight, vis: p.z < 1 && p.z > -1 };
}

// Fenster
let sheetOpen = null;
function openSheet(title, tabs, tab, render) {
  sheetOpen = { title, tabs, tab, render };
  $('sheetTitle').textContent = title;
  const tb = $('sheetTabs'); tb.innerHTML = '';
  if (tabs) for (const [id, label] of tabs) {
    const b = document.createElement('button'); b.textContent = label; b.className = id === tab ? 'on' : '';
    b.onclick = () => { sfx.tab(); sheetOpen.tab = id; openSheet(title, tabs, id, render); };
    tb.appendChild(b);
  }
  $('sheetFoot').innerHTML = '';
  $('sheetBody').innerHTML = '';
  render($('sheetBody'), tab, $('sheetFoot'));
  $('sheet').classList.add('show');
}
function refreshSheet() { if (sheetOpen) openSheet(sheetOpen.title, sheetOpen.tabs, sheetOpen.tab, sheetOpen.render); }
function closeSheet() { $('sheet').classList.remove('show'); sheetOpen = null; refreshHub(); }
$('sheetClose').onclick = () => { sfx.click(); if (sheetOpen && sheetOpen.onClose) sheetOpen.onClose(); else closeSheet(); };

let dlgResolve = null;
function dialog(html, buttons) {
  $('dlgBody').innerHTML = html;
  const bb = $('dlgBtns'); bb.innerHTML = '';
  return new Promise(res => {
    dlgResolve = res;
    for (const row of buttons) {
      const wrap = Array.isArray(row) ? document.createElement('div') : bb;
      if (Array.isArray(row)) { wrap.className = 'row'; bb.appendChild(wrap); }
      for (const b of (Array.isArray(row) ? row : [row])) {
        const el = document.createElement('button');
        el.className = 'btn ' + (b.cls || '');
        el.innerHTML = b.label;
        if (b.disabled) el.disabled = true;
        el.onclick = () => { sfx.click(); if (b.keep) { b.onClick && b.onClick(); return; } closeDialog(); res(b.id); };
        wrap.appendChild(el);
      }
    }
    $('dialog').classList.add('show');
  });
}
function closeDialog() { $('dialog').classList.remove('show'); dlgResolve = null; }

const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
const rarStyle = r => `--rc:${RARITIES[r].color}`;
const valueOf = it => it.appraised ? it.value : it.est;

function priceFactor(it) {
  const def = ITEM[it.id];
  let f = setBonus(def.cat);
  if (save.trend && TRENDS[save.trend] && TRENDS[save.trend].cat === def.cat) f *= TRENDS[save.trend].f;
  return f;
}

// ======================================================================
// Spielablauf
// ======================================================================
let state = 'loading';
let busy = false;

function districtOf(u) { return DISTRICTS.find(d => d.id === u.dist); }

function genDay() {
  const unlocked = DISTRICTS.filter(d => d.lvl <= save.level);
  const messie = completedSets().some(s => s.id === 'krempel') ? 1 : 0;
  const n = Math.min(8, 3 + save.up.net + messie);
  const list = [];
  const used = new Set();
  for (let i = 0; i < n; i++) {
    const d = wpick(unlocked, x => 1 + DISTRICTS.indexOf(x) * 1.6);
    const u = genUnit(d);
    while (used.has(u.no)) u.no = randi(101, 499);
    used.add(u.no);
    list.push(u);
  }
  save.auctions = list;
  save.trend = Math.random() < 0.6 ? randi(2, TRENDS.length - 1) : null;
  persist();
}

function refreshHub() {
  updateTop();
  $('dayLbl').textContent = 'Tag ' + save.day;
  const open = (save.auctions || []).filter(a => a.status === 'open').length;
  $('auctionSub').textContent = open ? `${open} Abteil${open === 1 ? '' : 'e'} heute` : 'Tag beenden';
  $('invSub').textContent = `${save.inv.length}/${invCap()}`;
  $('bookSub').textContent = `${Object.keys(save.found).length}/${ITEMS.length}`;
  const affordable = UPGRADES.filter(u => save.up[u.id] < 5 && save.money >= u.costs[save.up[u.id]]).length;
  $('upSub').textContent = affordable ? `${affordable} verfügbar` : ' ';
  const tr = save.trend && TRENDS[save.trend];
  $('trendLbl').textContent = tr ? '📈 ' + tr.text : '';
  show('trendLbl', !!tr);
}

function goHub() {
  state = 'hub';
  busy = false;
  for (const id of ['peekUI', 'bidUI', 'lootUI', 'reveal', 'safeUI']) show(id, false);
  $('tags').innerHTML = '';
  $('tags').classList.remove('hidden');
  $('hub').classList.add('show');
  show('topbar', true);
  sfx.mode = 'calm';
  closeDoor();
  torch.intensity = 0; beamCone.material.uniforms.op.value = 0;
  bulbA.intensity = bulbB.intensity = 0;
  camHub();
  setMoon(1, 1.5);
  refreshHub();
}

function setMoon(v, dur = 1) {
  const m0 = moon.intensity, h0 = hemi.intensity;
  anim(dur, k => { moon.intensity = lerp(m0, 0.7 * v, k); hemi.intensity = lerp(h0, 0.55 * (0.35 + 0.65 * v), k); });
}

function closeDoor() {
  if (!mainDoor) return;
  const y0 = mainDoor.position.y;
  if (y0 > 0.01) {
    anim(1.2, k => { mainDoor.position.y = y0 * (1 - k); mainDoor.scale.y = 1 - (y0 / 2.8) * 0.92 * (1 - k); }).then(() => { disposeUnit(); });
  } else disposeUnit();
  mainLock.visible = true;
  mainLock.position.set(1.22, 0.13, 0.05); mainLock.rotation.set(0, 0, 0);
}

// ---------------- Auktionsliste ----------------
const SIZE_NAME = { 2: 'Klein · 8 m²', 3: 'Mittel · 12 m²', 4: 'Groß · 16 m²' };
function openAuctions() {
  if (!save.auctions) genDay();
  openSheet('Auktionen', null, null, (body, _, foot) => {
    const tr = save.trend && TRENDS[save.trend];
    if (tr) body.appendChild(el('div', 'trend-box', '📈 <b>Markt heute:</b> ' + tr.text));
    for (const u of save.auctions) {
      const d = districtOf(u);
      const card = el('div', 'unit' + (u.status !== 'open' ? ' done' : ''));
      card.style.setProperty('--dc', '#' + d.tint.toString(16).padStart(6, '0'));
      const stars = save.up.net >= 1 ? starsFor(u) : '';
      card.innerHTML = `
        <div class="door"><b>${u.no}</b><i></i></div>
        <div>
          <h4>Abteil ${u.no}</h4>
          <div class="meta"><span class="chip d" style="background:#${d.tint.toString(16).padStart(6, '0')}">${d.name}</span><span class="chip">${SIZE_NAME[u.size]}</span><span class="chip">${u.bidders.length} Bieter</span>${stars ? `<span class="chip stars" title="Insider-Tipp">${stars}</span>` : ''}</div>
          <div class="flavor">„${u.flavor}"</div>
          <div class="act"><div class="start">Startgebot<b>${fmt(u.start)}</b></div></div>
        </div>`;
      if (u.status === 'open') {
        const b = el('button', 'btn primary small', 'Besichtigen');
        b.onclick = () => { sfx.click(); startPeek(u); };
        if (save.money < u.start) { b.disabled = true; b.textContent = 'Zu wenig Geld'; }
        card.querySelector('.act').appendChild(b);
      } else {
        card.appendChild(el('div', 'stamp ' + u.status, u.status === 'won' ? 'Gewonnen' : 'Verpasst'));
      }
      body.appendChild(card);
    }
    for (const d of DISTRICTS) if (d.lvl > save.level) {
      body.appendChild(el('div', 'locked', `<div class="lock">🔒</div><div><b>${d.name}</b> · ab Ruf-Stufe ${d.lvl}<br>${d.desc}</div>`));
    }
    const open = save.auctions.filter(a => a.status === 'open').length;
    const end = el('button', 'btn ' + (open ? '' : 'primary'), open ? 'Tag beenden (Rest verfällt)' : 'Nächster Tag');
    end.onclick = () => { sfx.click(); nextDay(); };
    foot.appendChild(end);
  });
}
function starsFor(u) {
  const q = { bad: 1, mid: 2, good: 3, jackpot: 3 }[u.tier];
  const noise = save.up.net >= 3 ? 0 : (Math.random() < 0.3 ? pick([-1, 1]) : 0);
  const s = clamp(q + noise, 1, 3);
  return '★'.repeat(s) + '☆'.repeat(3 - s);
}
function nextDay() {
  save.day++;
  genDay();
  closeSheet();
  toast(`☀️ Tag ${save.day} – neue Abteile sind da!`);
  refreshHub();
}

// ---------------- Besichtigung ----------------
let peek = null;
async function startPeek(u) {
  cur = u;
  closeSheet();
  $('hub').classList.remove('show');
  state = 'peek'; busy = true;
  sfx.unlock();
  plateCtx.draw(u.no);
  buildUnit(u);
  for (const o of u.objs) { o.spot = 0; o.spotted = false; o.noise = rand(-1, 1); }
  $('peekUnit').textContent = `Abteil ${u.no} · ${districtOf(u).name}`;
  $('peekTitle').textContent = 'Schloss knacken…';
  $('estVal').textContent = '? €'; $('estSub').textContent = '0 Dinge entdeckt';
  $('peekTimer').style.width = '100%';
  show('peekUI', true); show('peekHint', false); show('peekSkip', false);
  setCam(new V3(0.9, 0.9, 2.2), new V3(1.1, 0.35, 0), 2.6, 0);
  await wait(0.9);
  // Schloss aufknipsen
  sfx.cut(); vibrate(30);
  await wait(0.42);
  const lp = mainLock.position.clone();
  await anim(0.5, k => { mainLock.position.set(lp.x + k * 0.1, lp.y - k * (lp.y + 0.04) + Math.sin(k * 3.1) * 0.08, lp.z + k * 0.25); mainLock.rotation.z = k * 2.4; mainLock.rotation.x = k * 1.2; }, lin);
  sfx.clank();
  await wait(0.2);
  // Tor hochrollen
  camPeek();
  sfx.roll(1.5);
  await anim(1.5, k => { mainDoor.position.y = 2.75 * k; mainDoor.scale.y = 1 - 0.92 * k; }, easeIO);
  mainLock.visible = false;
  // Dunkel – Taschenlampe an
  setMoon(0.05, 0.6);
  sfx.torch();
  torch.position.copy(camera.position);
  torch.target.position.set(0, 0.6, -u.size);
  torch.angle = 0.3 + save.up.lamp * 0.035;
  torch.shadow.autoUpdate = true;
  anim(0.25, k => { torch.intensity = 38 * k; beamCone.material.uniforms.op.value = k; });
  $('peekTitle').textContent = 'Leuchte ins Abteil!';
  show('peekHint', !!save.tutorial); show('peekSkip', true);
  peek = { t: 0, dur: 7 + save.up.lamp * 1.6, aim: new V3(0, 0.6, -u.size), aimT: new V3(0, 0.6, -u.size), found: 0 };
  busy = false;
}

const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
function aimTorch(px, py) {
  ndc.set(px / window.innerWidth * 2 - 1, -(py / window.innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hit = ray.intersectObjects(unitSolids, false)[0];
  if (hit) peek.aimT.copy(hit.point);
  else peek.aimT.copy(ray.ray.at(6, new V3()));
  rig.yawT = clamp(-ndc.x * 0.32, -0.32, 0.32);
  rig.pitchT = clamp(ndc.y * 0.18, -0.15, 0.2);
}

function updatePeek(dt) {
  if (!peek || busy) return;
  peek.t += dt;
  peek.aim.lerp(peek.aimT, 1 - Math.exp(-10 * dt));
  torch.position.copy(camera.position).add(new V3(0.15, -0.2, 0).applyQuaternion(camera.quaternion));
  torch.target.position.copy(peek.aim);
  // Lichtkegel ausrichten
  beamCone.lookAt(peek.aim);
  const cosA = Math.cos(torch.angle * 0.9);
  const tdir = peek.aim.clone().sub(torch.position).normalize();
  for (const o of cur.objs) {
    if (o.spotted) continue;
    const v = o.center.clone().sub(torch.position);
    const d = v.length(); v.normalize();
    if (v.dot(tdir) > cosA && d < 11) {
      o.spot += dt;
      if (o.spot > 0.3) spotObj(o);
    }
  }
  const left = 1 - peek.t / peek.dur;
  $('peekTimer').style.width = (clamp(left, 0, 1) * 100) + '%';
  if (left <= 0) endPeek();
}

function objLabel(o) {
  const eye = save.up.eye;
  if (o.kind === 'cont') return { name: CONTAINERS[o.type].name, sub: o.type === 'safe' ? 'Verschlossen!' : 'Inhalt unbekannt', r: o.type === 'safe' ? 3 : null };
  if (o.kind === 'tarp') return { name: 'Unter einer Plane', sub: eye >= 4 ? RARITIES[ITEM[o.item.id].r].name + '?' : 'Etwas Großes', r: eye >= 4 ? ITEM[o.item.id].r : null };
  const def = ITEM[o.item.id];
  const [lo, hi] = estRange(o.item, o.noise);
  return { name: def.name, sub: `${fmtK(lo)} – ${fmtK(hi)}`, r: eye >= 1 ? def.r : null };
}
const fmtK = v => v >= 10000 ? Math.round(v / 1000) + 'k €' : v >= 1000 ? (v / 1000).toFixed(1).replace('.', ',') + 'k €' : Math.round(v) + ' €';
function estRange(it, noise) {
  const acc = 0.6 - save.up.eye * 0.1;
  const c = it.est * (1 + noise * acc * 0.6);
  return [c * (1 - acc * 0.5), c * (1 + acc * 0.5)];
}

function spotObj(o) {
  o.spotted = true;
  peek.found++;
  sfx.latch();
  const lb = objLabel(o);
  const t = el('div', 'tag', `${lb.name}<em>${lb.sub}</em>`);
  if (lb.r !== null) t.style.setProperty('--rc', RARITIES[lb.r].color);
  $('tags').appendChild(t);
  o.tag = t;
  updateEstimate();
}

function unitEstimate(u) {
  const d = districtOf(u);
  let lo = 0, hi = 0;
  for (const o of u.objs) {
    if (o.spotted && o.kind === 'item') { const [a, b] = estRange(o.item, o.noise); lo += a; hi += b; }
    else if (o.spotted && o.kind === 'cont') { const big = o.type === 'safe' ? 6 : o.type === 'trunk' ? 2 : 1; lo += 10 * d.price * big; hi += 420 * d.price * big * (1 + d.luck); }
    else if (o.spotted) { lo += 40 * d.price; hi += 900 * d.price * (1 + d.luck); }
    else { hi += 150 * d.price; }
  }
  return [lo, hi];
}
function updateEstimate() {
  const [lo, hi] = unitEstimate(cur);
  $('estVal').textContent = `${fmtK(lo)} – ${fmtK(hi)}`;
  $('estSub').textContent = `${peek ? peek.found : 0} von ${cur.objs.length} Dingen entdeckt`;
}

function updateTags() {
  if (!cur) return;
  // Schilder nicht übereinander stapeln: von unten nach oben einsortieren und nach oben ausweichen
  const list = [];
  for (const o of cur.objs) {
    if (!o.tag) continue;
    const p = project(o.center.clone().add(new V3(0, o.dim.y * 0.5 + 0.08, 0)));
    if (!o.tagW) { o.tagW = o.tag.offsetWidth || 110; o.tagH = o.tag.offsetHeight || 34; }
    list.push({ o, x: p.x, y: p.y, vis: p.vis });
  }
  list.sort((a, b) => b.y - a.y);
  const placed = [];
  for (const t of list) {
    let y = t.y;
    for (let it = 0; it < 8; it++) {
      const hit = placed.find(q => Math.abs(q.x - t.x) < (q.w + t.o.tagW) / 2 + 4 && Math.abs(q.y - y) < (q.h + t.o.tagH) / 2 + 3);
      if (!hit) break;
      y = hit.y - (hit.h + t.o.tagH) / 2 - 4;
    }
    placed.push({ x: t.x, y, w: t.o.tagW, h: t.o.tagH });
    t.o.tag.style.left = t.x + 'px'; t.o.tag.style.top = y + 'px';
    t.o.tag.style.display = t.vis ? '' : 'none';
  }
}

async function endPeek() {
  if (!peek) return;
  peek = null; busy = true;
  sfx.torch();
  torch.shadow.autoUpdate = false;
  anim(0.4, k => { torch.intensity = 38 * (1 - k); beamCone.material.uniforms.op.value = 1 - k; });
  show('peekUI', false);
  rig.yawT = 0; rig.pitchT = 0;
  // Ein bisschen Restlicht vom Hof, damit man beim Bieten etwas sieht
  setMoon(0.6, 0.8);
  anim(0.8, k => { bulbA.intensity = 1.2 * k; bulbA.position.set(0, 2.4, -cur.size * 0.8); });
  await wait(0.3);
  startBidding();
}

// ---------------- Bieten ----------------
let bid = null;
const incFor = p => p < 500 ? 25 : p < 2000 ? 50 : p < 5000 ? 100 : p < 20000 ? 250 : 500;
const STAGE_T = [2.8, 1.6, 1.6];
const STAGE_TXT = ['Wer bietet mehr?', 'Zum Ersten…', 'Zum Zweiten…'];

function startBidding() {
  state = 'bid';
  $('tags').classList.add('hidden');
  sfx.mode = 'tense';
  camBid();
  const [lo, hi] = unitEstimate(cur);
  $('bidUnit').textContent = `Abteil ${cur.no} · ${districtOf(cur).name}`;
  $('bidEst').textContent = `${fmtK(lo)} – ${fmtK(hi)}`;
  bid = {
    price: cur.start, leader: null, stage: 0, t: 0, over: false,
    ai: cur.bidders.map(b => ({ ...b, out: false, plan: null })),
  };
  const box = $('bidders'); box.innerHTML = '';
  bid.ai.forEach((b, i) => {
    const hint = save.up.net >= 2 ? `<small>Limit ~${fmtK(b.max * rand(0.85, 1.15))}</small>` : `<small>${styleName(b.style)}</small>`;
    const d = el('div', 'bidder', `<div class="av" style="background:${b.color}">${b.name[0]}</div><div>${b.name}${hint}</div>`);
    d.id = 'bd' + i; box.appendChild(d);
  });
  $('callout').textContent = 'Startgebot ' + fmt(cur.start);
  $('callout').className = 'callout';
  updateBidUI();
  show('bidUI', true);
  busy = false;
  if (save.tutorial) toast('Biete mit. Wenn keiner mehr bietet, fällt der Hammer!', 2800);
}
const styleName = s => ({ vorsichtig: 'Vorsichtig', sammlerin: 'Sammlerin', angeber: 'Hitzkopf', hai: 'Profi' })[s];

function updateBidUI() {
  const next = bid.leader === null ? bid.price : bid.price + incFor(bid.price);
  $('bidPrice').textContent = fmt(bid.price);
  const ld = $('bidLeader');
  ld.textContent = bid.leader === null ? '—' : bid.leader === 'me' ? 'Du!' : bid.ai[bid.leader].name;
  ld.className = bid.leader === 'me' ? 'me' : '';
  $('bidNext').textContent = fmt(next);
  const jump = incFor(bid.price) * 5;
  $('jumpInc').textContent = fmtK(jump).replace(' €', '');
  const leading = bid.leader === 'me';
  $('bidBtn').disabled = leading || save.money < next || bid.over;
  $('bidJump').disabled = leading || save.money < bid.price + jump || bid.over || bid.leader === null;
  $('bidOut').disabled = bid.over;
  bid.ai.forEach((b, i) => {
    const d = $('bd' + i);
    d.classList.toggle('out', b.out);
    d.classList.toggle('lead', bid.leader === i);
  });
}

function placeBid(who, amount) {
  bid.price = amount;
  bid.leader = who;
  bid.stage = 0; bid.t = 0;
  for (const b of bid.ai) b.plan = null;
  const p = $('bidPrice'); p.classList.remove('flash'); void p.offsetWidth; p.classList.add('flash');
  $('callout').textContent = who === 'me' ? 'Du bietest ' + fmt(amount) + '!' : bid.ai[who].name + ' bietet ' + fmt(amount);
  $('callout').className = 'callout';
  sfx.bid(who === 'me');
  if (who !== 'me') {
    const d = $('bd' + who); d.classList.remove('pop'); void d.offsetWidth; d.classList.add('pop');
    if (Math.random() < 0.35) say(who, pick(bid.ai[who].quote.slice(0, 2)));
    vibrate(15);
  }
  updateBidUI();
}

function say(i, txt) {
  const d = $('bd' + i); if (!d) return;
  d.querySelector('.say')?.remove();
  const s = el('div', 'say', txt); d.appendChild(s);
  setTimeout(() => s.remove(), 1600);
}

function updateBid(dt) {
  if (!bid || bid.over) return;
  bid.t += dt;
  // KI-Bieter planen ihren Einsatz
  const next = bid.leader === null ? bid.price : bid.price + incFor(bid.price);
  for (let i = 0; i < bid.ai.length; i++) {
    const b = bid.ai[i];
    if (b.out || bid.leader === i) continue;
    if (b.plan === null) {
      if (b.max < next) {
        b.out = true;
        if (Math.random() < 0.5) say(i, b.quote[2] && b.style !== 'angeber' ? pick(['Ich bin raus.', 'Zu viel.', 'Nee.']) : 'Pff.');
        updateBidUI();
        continue;
      }
      const s = b.style;
      // Profis bieten gern spät, Hitzköpfe sofort
      if (s === 'hai') b.plan = { stage: Math.random() < 0.7 ? randi(1, 2) : 0, at: rand(0.3, 1.3) };
      else if (s === 'angeber') b.plan = { stage: 0, at: rand(0.25, 1.1) };
      else if (s === 'vorsichtig') b.plan = { stage: randi(0, 2), at: rand(0.6, 1.4) };
      else b.plan = { stage: randi(0, 1), at: rand(0.4, 1.4) };
    }
  }
  // wer zuerst dran ist, bietet
  let firstI = -1, firstScore = 1e9;
  for (let i = 0; i < bid.ai.length; i++) {
    const b = bid.ai[i];
    if (b.out || !b.plan || bid.leader === i) continue;
    const score = b.plan.stage * 10 + b.plan.at;
    if (score < firstScore) { firstScore = score; firstI = i; }
  }
  if (firstI >= 0) {
    const b = bid.ai[firstI];
    if (bid.stage > b.plan.stage || (bid.stage === b.plan.stage && bid.t >= Math.min(b.plan.at, STAGE_T[bid.stage] - 0.15))) {
      placeBid(firstI, next);
      return;
    }
  }
  // Auktionator
  const st = STAGE_T[bid.stage];
  $('callBar').style.width = ((bid.stage + bid.t / st) / 3 * 100) + '%';
  if (bid.t >= st) {
    bid.stage++; bid.t = 0;
    if (bid.stage >= 3) { finishBid(); return; }
    $('callout').textContent = STAGE_TXT[bid.stage];
    $('callout').className = 'callout' + (bid.stage === 2 ? ' hot' : '');
    sfx.tick(bid.stage);
    if (bid.stage === 2) vibrate(20);
  }
}

$('bidBtn').onclick = () => {
  if (!bid || bid.over || bid.leader === 'me') return;
  sfx.unlock();
  const next = bid.leader === null ? bid.price : bid.price + incFor(bid.price);
  if (save.money < next) return;
  placeBid('me', next);
};
$('bidJump').onclick = () => {
  if (!bid || bid.over || bid.leader === 'me' || bid.leader === null) return;
  const amt = bid.price + incFor(bid.price) * 5;
  if (save.money < amt) return;
  placeBid('me', amt);
  // Sprunggebot schüchtert ein
  bid.ai.forEach((b, i) => { if (!b.out && b.style !== 'angeber' && bid.price > b.max * 0.7 && Math.random() < 0.45) { b.out = true; say(i, 'Wow… ich passe.'); } });
  updateBidUI();
};
$('bidOut').onclick = () => {
  if (!bid || bid.over) return;
  sfx.click();
  // ohne den Spieler läuft die Auktion schnell zu Ende
  bid.meOut = true;
  bid.over = true;
  let price = bid.price, leader = bid.leader === 'me' ? null : bid.leader;
  const act = bid.ai.map((b, i) => ({ b, i })).filter(x => !x.b.out).sort((a, b) => b.b.max - a.b.max);
  if (act.length) { leader = act[0].i; if (act[1]) price = Math.max(price, Math.min(act[0].b.max, act[1].b.max + incFor(act[1].b.max))); }
  if (leader === null) { lostAuction(null, 0); return; }
  bid.leader = leader; bid.price = price;
  lostAuction(leader, price);
};

function finishBid() {
  bid.over = true;
  $('callBar').style.width = '100%';
  sfx.gavel(); vibrate([40, 60, 40]);
  if (bid.leader === 'me') {
    $('callout').textContent = 'VERKAUFT – an dich!';
    $('callout').className = 'callout sold';
    updateBidUI();
    sfx.win();
    setTimeout(() => wonAuction(bid.price), 1300);
  } else if (bid.leader === null) {
    $('callout').textContent = 'Keine Gebote – zurückgezogen';
    lostAuction(null, 0);
  } else {
    $('callout').textContent = 'VERKAUFT an ' + bid.ai[bid.leader].name;
    $('callout').className = 'callout';
    updateBidUI();
    lostAuction(bid.leader, bid.price);
  }
}

function lostAuction(leader, price) {
  sfx.lose();
  cur.status = 'lost';
  persist();
  const who = leader === null ? null : bid.ai[leader].name;
  setTimeout(async () => {
    if (state !== 'bid') return;
    const est = cur.objs.reduce((s, o) => s + allItems(o).reduce((a, i) => a + i.est, 0), 0);
    const diff = est - price;
    const msg = who
      ? `<div class="detail"><p>${who} hat Abteil ${cur.no} für</p><div class="bigval">${fmt(price)}</div><p>ersteigert. Später erfährst du:</p><h3>Inhalt ≈ ${fmt(est)}</h3><p style="color:${diff >= 0 ? 'var(--green)' : 'var(--red)'}">${diff >= 0 ? `${who} hat ${fmt(diff)} Gewinn gemacht.` : `${who} hat ${fmt(-diff)} verloren!`}</p></div>`
      : `<div class="detail"><h3>Zurückgezogen</h3><p>Niemand wollte Abteil ${cur.no}.</p></div>`;
    await dialog(msg, [{ id: 'ok', label: 'Weiter', cls: 'primary' }]);
    show('bidUI', false);
    bid = null;
    goHub();
    openAuctions();
  }, 1400);
}

function wonAuction(price) {
  addMoney(-price);
  save.stats.units++; save.stats.spent += price;
  cur.status = 'won';
  cur.paid = price;
  persist();
  show('bidUI', false);
  bid = null;
  startLoot();
}

// ---------------- Ausräumen ----------------
let loot = null;
function startLoot() {
  state = 'loot';
  sfx.mode = 'calm';
  $('tags').innerHTML = '';
  $('tags').classList.remove('hidden');
  for (const o of cur.objs) o.tag = null;
  loot = { paid: cur.paid, found: 0, items: [], focus: null };
  setMoon(0, 0.5);
  camLoot();
  // Licht flackert an
  const lamps = [];
  unitGroup.traverse(m => { if (m.name === 'lamp_bulb') lamps.push(m); });
  sfx.buzz();
  const flick = [0, 1, 0, 1, 0.2, 1];
  let i = 0;
  const step = () => {
    const v = flick[i++];
    bulbA.position.set(0, 2.2, cur.lampZ[0]);
    bulbB.position.set(0, 2.2, cur.lampZ[1] !== undefined ? cur.lampZ[1] : cur.lampZ[0] - 0.5);
    bulbA.intensity = 5.5 * v; bulbB.intensity = (cur.lampZ[1] !== undefined ? 5.5 : 1.5) * v;
    if (i < flick.length) setTimeout(step, 70 + Math.random() * 90);
  };
  step();
  for (const o of cur.objs) {
    const best = Math.max(...allItems(o).map(it => ITEM[it.id].r));
    const color = save.up.eye >= 3 ? RARITIES[best].hex : 0xffffff;
    const m = makeMarker(o.kind === 'tarp' ? { ...o, fw: o.fw * 0.75, fd: o.fd * 0.75 } : o, color);
    m.position.set(o.center.x, 0.015, o.center.z);
    if (o.y > 0) { m.position.y = o.center.y + o.dim.y / 2 + 0.02; m.scale.multiplyScalar(0.55); }
    o.marker = m; markers.push(m); scene.add(m);
  }
  show('lootUI', true); show('lootDone', false); show('lootBack', false);
  show('lootHint', true);
  updateLootUI();
}

function updateLootUI() {
  $('lootPaid').textContent = fmt(loot.paid);
  $('lootFound').textContent = fmt(loot.found);
  const pr = loot.found - loot.paid;
  const pe = $('lootProfit'); pe.textContent = (pr >= 0 ? '+' : '') + fmt(pr); pe.className = pr >= 0 ? 'pos' : 'neg';
  const left = cur.objs.filter(o => !o.done).length;
  $('lootLeft').textContent = left ? `${left} übrig` : 'Alles durchsucht!';
  show('lootDone', left === 0);
}

async function openObj(o) {
  if (busy || o.done) return;
  busy = true;
  show('lootHint', false);
  sfx.click();
  const size = Math.max(o.dim.x, o.dim.y, o.dim.z);
  camFocus(o.center.clone(), Math.max(size, o.kind === 'cont' ? 0.6 : size));
  await wait(0.55);
  if (o.marker) anim(0.3, k => { o.marker.material.opacity = 0.6 * (1 - k); });
  let items = [];
  if (o.kind === 'tarp') {
    sfx.whoosh();
    const t = o.tarpMesh;
    await anim(0.7, k => { t.position.y = k * 1.6; t.position.z = k * 1.2; t.rotation.x = -k * 1.2; t.traverse(m => { if (m.isMesh) m.material.opacity = 1 - k; }); }, easeIO);
    t.visible = false;
    items = [{ it: o.item, standalone: o.under }];
  } else if (o.kind === 'item') {
    items = [{ it: o.item, standalone: o.mesh }];
  } else {
    if (o.type === 'safe') {
      const ok = await safeGame(o);
      if (!ok) { o.done = true; finishObj(o); return; }
    }
    await openAnim(o);
    items = o.items.map(it => ({ it }));
  }
  for (const x of items) await revealItem(x.it, o, x.standalone);
  o.done = true;
  finishObj(o);
}

function finishObj(o) {
  if (o.marker) o.marker.visible = false;
  camLoot();
  updateLootUI();
  busy = false;
  if (!cur.objs.some(x => !x.done)) { setTimeout(() => toast('Abteil leer geräumt! Tippe auf „Abschließen"'), 500); }
}

async function openAnim(o) {
  const r = o.mesh;
  const g = n => r.getObjectByName(n);
  if (o.type === 'box') {
    sfx.cardboard();
    const tape = g('cbox_tape'); if (tape) tape.visible = false;
    const fl = [['cbox_flapF', 'x', 3.5], ['cbox_flapB', 'x', -3.5], ['cbox_flapL', 'z', 3.5], ['cbox_flapR', 'z', -3.5]];
    await anim(0.6, k => { for (const [n, ax, v] of fl) { const m = g(n); if (m) m.rotation[ax] = v * k; } }, easeBack);
  } else if (o.type === 'crate') {
    sfx.creak();
    const lid = g('ccrate_lid');
    await anim(0.7, k => { lid.rotation.x = -1.9 * k; }, easeOut);
  } else if (o.type === 'suit') {
    sfx.latch(); await wait(0.15); sfx.creak();
    const lid = g('csuit_lid');
    await anim(0.6, k => { lid.rotation.x = -1.85 * k; }, easeOut);
  } else if (o.type === 'trunk') {
    sfx.creak();
    const lid = g('ctrunk_lid');
    await anim(0.8, k => { lid.rotation.x = -1.95 * k; }, easeOut);
  } else if (o.type === 'safe') {
    sfx.safeOpen();
    const door = g('csafe_door');
    await anim(0.9, k => { door.rotation.y = -1.75 * k; }, easeOut);
  }
}

// Gegenstand präsentieren
async function revealItem(it, o, standalone) {
  const def = ITEM[it.id];
  let mesh, basePos, baseY;
  if (standalone) {
    mesh = standalone;
    mesh.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(mesh);
    basePos = bb.getCenter(new V3()); baseY = bb.min.y;
    const sz = bb.getSize(new V3());
    camFocus(basePos.clone().add(new V3(0, -sz.y * 0.28, 0)), Math.max(sz.x, sz.y, sz.z) * 1.1);
  } else {
    mesh = clone('I_' + it.id);
    const b = BOX['I_' + it.id];
    const maxDim = Math.max(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z);
    const s = clamp(0.42 / maxDim, 0.5, 6);
    const top = o.center.clone(); top.y = o.center.y + o.dim.y / 2;
    const target = top.clone().add(new V3(0, 0.32, 0.05));
    mesh.scale.setScalar(0.01);
    mesh.position.copy(top);
    scene.add(mesh);
    camFocus(target.clone().add(new V3(0, -0.2, 0)), 0.6);
    const cy = (b.max.y + b.min.y) / 2 * s;
    await anim(0.6, k => {
      mesh.scale.setScalar(Math.max(0.01, s * k));
      mesh.position.set(top.x, lerp(top.y, target.y - cy, k), top.z + 0.05 * k);
    }, easeBack);
    basePos = target; baseY = o.center.y - o.dim.y / 2;
    spinners.add(mesh);
  }
  fx.show(basePos, def.r, baseY);
  sfx.reveal(def.r);
  if (def.r >= 3) vibrate(def.r === 4 ? [60, 40, 120] : 50);
  const isNew = !save.found[it.id];
  save.found[it.id] = (save.found[it.id] || 0) + 1;
  save.stats.items++;
  if (!save.bestFind || it.est > save.bestFind.est) save.bestFind = { id: it.id, est: it.est };
  loot.items.push(it);
  loot.found += it.est;
  // Karte
  const rv = $('reveal');
  rv.className = 'r' + def.r;
  rv.querySelector('.card').style.setProperty('--rc', RARITIES[def.r].color);
  $('revRarity').textContent = RARITIES[def.r].name;
  $('revName').textContent = def.name;
  $('revCond').textContent = 'Zustand: ' + it.cond + (def.fake ? ' · Echtheit ungeprüft' : '');
  $('revVal').textContent = '≈ ' + fmt(it.est);
  show('revNew', isNew);
  const card = rv.querySelector('.card');
  card.style.animation = 'none'; void card.offsetWidth; card.style.animation = '';
  const sh = rv.querySelector('.shine'); sh.style.animation = 'none'; void sh.offsetWidth; sh.style.animation = '';
  show('reveal', true);
  updateLootUI();
  await waitTap();
  show('reveal', false);
  sfx.cash();
  const sp = project(basePos);
  floatText('+' + fmt(it.est), sp.x, sp.y - 40);
  fx.hide();
  // wegfliegen
  const p0 = mesh.position.clone(), s0 = mesh.scale.x;
  const dest = camera.position.clone().add(new V3(0, 1.2, 0.6));
  if (standalone) {
    await anim(0.5, k => { mesh.scale.setScalar(Math.max(0.001, 1 - k)); mesh.position.y = p0.y + k * 0.6; }, easeIO);
    mesh.visible = false;
  } else {
    await anim(0.45, k => { mesh.position.lerpVectors(p0, dest, k); mesh.scale.setScalar(s0 * (1 - k * 0.9)); }, easeIO);
    scene.remove(mesh);
    spinners.delete(mesh);
  }
}

const spinners = new Set();
let tapResolve = null;
function waitTap() { return new Promise(res => { setTimeout(() => { tapResolve = res; }, 350); }); }
$('reveal').addEventListener('pointerdown', () => { if (tapResolve) { const r = tapResolve; tapResolve = null; r(); } });

// ---------------- Tresor-Minispiel ----------------
function arcPath(a0, a1, r) {
  const p = a => [Math.sin(a) * r, -Math.cos(a) * r];
  const [x0, y0] = p(a0), [x1, y1] = p(a1);
  return `M ${x0} ${y0} A ${r} ${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${x1} ${y1}`;
}
{
  const g = $('safeTicks');
  for (let i = 0; i < 40; i++) {
    const a = i / 40 * Math.PI * 2, r0 = i % 5 === 0 ? 80 : 86;
    const l = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    l.setAttribute('x1', Math.sin(a) * r0); l.setAttribute('y1', -Math.cos(a) * r0);
    l.setAttribute('x2', Math.sin(a) * 94); l.setAttribute('y2', -Math.cos(a) * 94);
    g.appendChild(l);
  }
}
let safe = null;
function safeGame(o) {
  return new Promise(res => {
    const dial = o.mesh.getObjectByName('csafe_dial');
    safe = { o, dial, stage: 0, miss: 0, ang: 0, dir: 1, speed: 2.6, zone: 0, width: 0, res, lock: false };
    newZone();
    for (let i = 0; i < 3; i++) $('pin' + i).className = '';
    $('safeMiss').textContent = '0/3';
    show('safeUI', true);
    // Kamera auf das Zahlenschloss
    const c = o.center.clone(); c.y += 0.12;
    setCam(new V3(c.x * 0.6, c.y + 0.25, c.z + 1.15), c, 3.5, 0);
  });
}
function newZone() {
  const w = (34 + save.up.pick * 7 - safe.stage * 6) * Math.PI / 180;
  const z = (safe.ang + safe.dir * rand(1.4, 4.6) + Math.PI * 4) % (Math.PI * 2);
  safe.zone = z; safe.width = w;
  $('safeZone').setAttribute('d', arcPath(z - w / 2, z + w / 2, 100));
  safe.speed = (2.4 + safe.stage * 0.7) * (1 - save.up.pick * 0.06);
}
function updateSafe(dt) {
  if (!safe || safe.lock) return;
  const prev = safe.ang;
  safe.ang = (safe.ang + safe.dir * safe.speed * dt + Math.PI * 2) % (Math.PI * 2);
  $('safeNeedle').setAttribute('transform', `rotate(${safe.ang * 180 / Math.PI})`);
  if (safe.dial) safe.dial.rotation.z = -safe.ang;
  if (Math.floor(prev * 6) !== Math.floor(safe.ang * 6)) sfx.dialTick();
}
function safeTap() {
  if (!safe || safe.lock) return;
  let d = Math.abs(safe.ang - safe.zone); d = Math.min(d, Math.PI * 2 - d);
  if (d <= safe.width / 2 + 0.03) {
    sfx.dialHit(); vibrate(20);
    $('pin' + safe.stage).className = 'on';
    safe.stage++;
    safe.dir *= -1;
    if (safe.stage >= 3) {
      safe.lock = true;
      save.stats.safes++;
      setTimeout(() => { show('safeUI', false); const r = safe.res; safe = null; r(true); }, 450);
      return;
    }
    newZone();
  } else {
    sfx.fail(); vibrate(60);
    safe.miss++;
    $('safeMiss').textContent = safe.miss + '/3';
    const dl = document.querySelector('.dial'); dl.classList.remove('miss'); void dl.offsetWidth; dl.classList.add('miss');
    if (safe.miss >= 3) {
      safe.lock = true;
      setTimeout(async () => {
        show('safeUI', false);
        const fee = roundTo(120 + districtOf(cur).price * 90 + rand(0, 80), 10);
        const r = await dialog(`<div class="detail"><h3>Zu viele Fehlversuche</h3><p>Der Tresor blockiert. Ein Schlüsseldienst kann ihn öffnen.</p><div class="bigval">${fmt(fee)}</div></div>`,
          [{ id: 'pay', label: `Schlüsseldienst rufen (${fmt(fee)})`, cls: 'primary', disabled: save.money < fee }, { id: 'no', label: 'Zu lassen (Inhalt verloren)', cls: 'ghost' }]);
        const res = safe.res; safe = null;
        if (r === 'pay') { addMoney(-fee); loot.paid += fee; updateLootUI(); res(true); }
        else { toast('Der Tresor bleibt zu…'); res(false); }
      }, 500);
    }
  }
}
$('safeTap').onclick = e => { e.stopPropagation(); safeTap(); };

// ---------------- Abschluss ----------------
$('lootDone').onclick = () => { sfx.click(); finishLoot(); };
function finishLoot() {
  if (busy) return;
  const found = loot.found, paid = loot.paid, profit = found - paid;
  const xp = Math.round(loot.items.reduce((s, it) => s + RARITIES[ITEM[it.id].r].xp, 0) + Math.max(0, profit) / 25 + 10);
  const lvBefore = save.level;
  const ups = addXP(xp);
  if (profit > save.stats.bestProfit) save.stats.bestProfit = profit;
  persist();
  const items = loot.items;
  show('lootUI', false);
  openSheet('Abteil ' + cur.no, null, null, (body, _, foot) => {
    body.appendChild(el('div', 'sum-top', `<small>Gewinn (geschätzt)</small><div class="big ${profit >= 0 ? 'pos' : 'neg'}">${profit >= 0 ? '+' : ''}${fmt(profit)}</div>`));
    body.appendChild(el('div', 'sum-row', `<span>Bezahlt</span><b>${fmt(paid)}</b>`));
    body.appendChild(el('div', 'sum-row', `<span>Fundwert</span><b>${fmt(found)}</b>`));
    body.appendChild(el('div', 'xpline', `+${xp} Ruf${ups ? ` · Stufe ${save.level} erreicht!` : ''}`));
    const grid = el('div', 'inv-grid');
    for (const it of [...items].sort((a, b) => b.est - a.est)) grid.appendChild(itemTile(it));
    body.appendChild(grid);
    const room = invCap() - save.inv.length;
    const store = el('button', 'btn primary', room >= items.length ? 'Ins Lager bringen' : `Ins Lager (${Math.max(0, room)} Platz, Rest Pfandhaus)`);
    store.onclick = () => { sfx.click(); bankItems(items, false); };
    const sell = el('button', 'btn', `Alles sofort verkaufen<small>${fmt(items.reduce((s, it) => s + pawnPrice(it), 0))}</small>`);
    sell.onclick = () => { sfx.click(); bankItems(items, true); };
    foot.append(sell, store);
  });
  sheetOpen.onClose = () => bankItems(items, false);
  if (ups) {
    setTimeout(() => {
      sfx.levelUp();
      const unlocked = DISTRICTS.filter(d => d.lvl > lvBefore && d.lvl <= save.level);
      toast(`⭐ Ruf-Stufe ${save.level}!` + (unlocked.length ? ` Neuer Bezirk: ${unlocked.map(d => d.name).join(', ')}` : ''), 3500);
    }, 600);
  }
}

function bankItems(items, sellAll) {
  let pawned = 0;
  for (const it of items) {
    if (!sellAll && save.inv.length < invCap()) save.inv.push(it);
    else { const p = pawnPrice(it); pawned += p; save.stats.earned += p; }
  }
  if (pawned) { addMoney(pawned); sfx.cash(); toast(`Pfandhaus zahlt ${fmt(pawned)}`); }
  loot = null;
  persist();
  sheetOpen = null;
  $('sheet').classList.remove('show');
  goHub();
}

// ======================================================================
// Lager, Verkauf, Gutachten
// ======================================================================
const pawnPrice = it => Math.max(1, Math.round(it.value * 0.45 * priceFactor(it)));
const appraiseFee = it => Math.max(20, roundTo(it.est * 0.04, 5));

function itemTile(it, onClick) {
  const def = ITEM[it.id];
  const d = el('div', 'it');
  d.setAttribute('style', rarStyle(def.r));
  const hot = save.trend && TRENDS[save.trend] && TRENDS[save.trend].cat === def.cat;
  d.innerHTML = `<img src="${THUMB[it.id] || ''}" alt=""><div class="nm">${def.name}</div><div class="vl">${it.appraised ? '' : '≈ '}${fmtK(valueOf(it))}</div>` +
    (it.appraised ? `<span class="badge ${it.fake ? 'fake' : ''}">${it.fake ? 'FAKE' : 'ECHT'}</span>` : '') + (hot ? '<span class="badge hot">📈</span>' : '');
  if (onClick) d.onclick = () => { sfx.click(); onClick(it); };
  return d;
}

function openInventory() {
  openSheet('Lager', [['all', 'Alle'], ['val', 'Wertvoll'], ['junk', 'Krempel']], 'all', (body, tab, foot) => {
    let list = [...save.inv].sort((a, b) => valueOf(b) - valueOf(a));
    if (tab === 'val') list = list.filter(it => ITEM[it.id].r >= 2);
    if (tab === 'junk') list = list.filter(it => ITEM[it.id].r <= 1);
    const total = save.inv.reduce((s, it) => s + valueOf(it), 0);
    body.appendChild(el('div', 'inv-head', `<span>Platz <b>${save.inv.length}/${invCap()}</b></span><span>Lagerwert <b>≈ ${fmt(total)}</b></span>`));
    if (!list.length) body.appendChild(el('div', 'empty', save.inv.length ? 'Hier ist nichts.' : 'Dein Lager ist leer.<br>Ersteigere ein Abteil!'));
    const grid = el('div', 'inv-grid');
    for (const it of list) grid.appendChild(itemTile(it, itemDetail));
    body.appendChild(grid);
    const junk = save.inv.filter(it => ITEM[it.id].r === 0);
    if (junk.length) {
      const b = el('button', 'btn', `Krempel verkaufen (${junk.length}) · ${fmt(junk.reduce((s, it) => s + pawnPrice(it), 0))}`);
      b.onclick = () => {
        sfx.cash();
        const sum = junk.reduce((s, it) => s + pawnPrice(it), 0);
        save.inv = save.inv.filter(it => ITEM[it.id].r !== 0);
        save.stats.earned += sum;
        addMoney(sum); refreshSheet();
      };
      foot.appendChild(b);
    }
  });
}

async function itemDetail(it) {
  const def = ITEM[it.id];
  const fee = appraiseFee(it);
  const canAppraise = !it.appraised && (def.fake || def.r >= 2);
  const info = it.appraised ? (it.fake ? '<p style="color:var(--red)">❌ Gutachten: <b>Fälschung</b></p>' : '<p style="color:var(--green)">✅ Gutachten: <b>Echt</b> – Käufer zahlen mehr</p>') : (def.fake ? '<p>⚠️ Echtheit ungeprüft – Käufer sind misstrauisch</p>' : '');
  const r = await dialog(`<div class="detail"><img src="${THUMB[it.id]}" alt=""><div class="rar" style="color:${RARITIES[def.r].color}">${RARITIES[def.r].name}</div><h3>${def.name}</h3><p>${CATS[def.cat].name} · Zustand: ${it.cond}</p>${info}<div class="bigval">${it.appraised ? '' : '≈ '}${fmt(valueOf(it))}</div></div>`, [
    { id: 'sell', label: 'Verkaufen – Käufer suchen', cls: 'primary' },
    [{ id: 'appr', label: canAppraise ? `Gutachten ${fmt(fee)}` : 'Gutachten –', disabled: !canAppraise || save.money < fee }, { id: 'pawn', label: `Pfandhaus ${fmt(pawnPrice(it))}` }],
    { id: 'close', label: 'Zurück', cls: 'ghost' },
  ]);
  if (r === 'appr') {
    addMoney(-fee);
    it.appraised = true;
    persist();
    sfx.latch();
    await wait(0.2);
    if (it.fake) { sfx.lose(); toast('❌ Fälschung! Nur ' + fmt(it.value) + ' wert.'); }
    else { sfx.win(); toast('✅ Echt! Zertifikat ausgestellt.'); }
    refreshSheet();
    itemDetail(it);
  } else if (r === 'pawn') {
    sellItem(it, pawnPrice(it));
  } else if (r === 'sell') {
    haggle(it);
  }
}

function sellItem(it, price) {
  save.inv = save.inv.filter(x => x.uid !== it.uid);
  save.stats.earned += price;
  addMoney(price);
  sfx.cash();
  toast(`Verkauft: ${ITEM[it.id].name} für ${fmt(price)}`);
  refreshSheet();
}

function makeOffer(it) {
  const trust = it.appraised ? (it.fake ? 1 : 1.12) : (ITEM[it.id].fake ? 0.8 : 0.92);
  return Math.max(1, Math.round(it.value * rand(0.62, 0.86) * (1 + save.up.talk * 0.05) * trust * priceFactor(it)));
}

async function haggle(it) {
  const def = ITEM[it.id];
  let buyer = { name: pick(BUYERS), color: pick(['#ffb23f', '#5aa7ff', '#ff6fb0', '#4fe3a7', '#c58bff']), offer: makeOffer(it), mood: 1, tries: 0 };
  for (;;) {
    const html = `<div class="detail"><img src="${THUMB[it.id]}" alt="" style="width:96px;height:96px"><h3 style="font-size:28px">${def.name}</h3><p>Dein Schätzwert: ${it.appraised ? '' : '≈ '}${fmt(valueOf(it))}</p></div>
      <div class="buyer"><div class="av" style="background:${buyer.color}">${buyer.name.split(' ').pop()[0]}</div><div class="bub">${buyer.name} bietet<b>${fmt(buyer.offer)}</b><div class="mood"><i style="width:${buyer.mood * 100}%"></i></div></div></div>`;
    const r = await dialog(html, [
      { id: 'ok', label: `Annehmen · ${fmt(buyer.offer)}`, cls: 'green' },
      [{ id: 'more', label: 'Mehr verlangen' }, { id: 'next', label: 'Nächster Käufer' }],
      { id: 'close', label: 'Abbrechen', cls: 'ghost' },
    ]);
    if (r === 'ok') { sellItem(it, buyer.offer); return; }
    if (r === 'close') return;
    if (r === 'next') { buyer = { name: pick(BUYERS), color: pick(['#ffb23f', '#5aa7ff', '#ff6fb0', '#4fe3a7', '#c58bff']), offer: makeOffer(it), mood: 1, tries: 0 }; continue; }
    // nachverhandeln
    buyer.tries++;
    const p = 0.62 + save.up.talk * 0.06 - buyer.tries * 0.14 - (buyer.offer > it.value * 1.05 ? 0.3 : 0);
    if (Math.random() < p) {
      buyer.offer = Math.round(buyer.offer * rand(1.06, 1.16));
      buyer.mood = Math.max(0.15, buyer.mood - 0.2);
      sfx.bid(true);
      toast(`„Na gut… ${fmt(buyer.offer)}."`);
    } else {
      buyer.mood -= 0.45;
      sfx.fail();
      if (buyer.mood <= 0.05) {
        toast(`${buyer.name} ist gegangen.`);
        buyer = { name: pick(BUYERS), color: pick(['#ffb23f', '#5aa7ff', '#ff6fb0', '#4fe3a7', '#c58bff']), offer: makeOffer(it), mood: 1, tries: 0 };
      } else {
        buyer.offer = Math.round(buyer.offer * rand(0.94, 0.99));
        toast('„Mehr ist nicht drin."');
      }
    }
  }
}

// ---------------- Sammlung ----------------
function openBook() {
  openSheet('Sammlung', [['sets', 'Sets'], ['stats', 'Statistik']], 'sets', (body, tab) => {
    if (tab === 'stats') {
      const s = save.stats;
      const best = save.bestFind ? `${ITEM[save.bestFind.id].name} (${fmtK(save.bestFind.est)})` : '—';
      body.appendChild(el('div', 'stats', [
        ['Abteile ersteigert', s.units], ['Gegenstände gefunden', s.items], ['Ausgegeben', fmt(s.spent)], ['Eingenommen', fmt(s.earned)],
        ['Tresore geknackt', s.safes], ['Bester Gewinn', fmt(s.bestProfit)], ['Tag', save.day], ['Ruf-Stufe', save.level],
      ].map(([a, b]) => `<div class="stat"><small>${a}</small><b>${b}</b></div>`).join('')));
      body.appendChild(el('div', 'stat', `<small>Bester Fund</small><b>${best}</b>`));
      return;
    }
    for (const set of SETS) {
      const have = set.items.filter(id => save.found[id]).length;
      const full = have === set.items.length;
      const box = el('div', 'set' + (full ? ' full' : ''));
      box.appendChild(el('div', 'set-head', `<h4>${full ? '🏆 ' : ''}${set.name}</h4><span>${have}/${set.items.length}</span>`));
      const grid = el('div', 'inv-grid');
      for (const id of set.items) {
        const def = ITEM[id];
        const d = el('div', 'it' + (save.found[id] ? '' : ' unk'));
        d.setAttribute('style', rarStyle(def.r));
        d.innerHTML = `<img src="${THUMB[id] || ''}" alt=""><div class="nm">${save.found[id] ? def.name : '???'}</div>`;
        grid.appendChild(d);
      }
      box.appendChild(grid);
      box.appendChild(el('div', 'bonus', (full ? '✅ Aktiv: ' : 'Bonus: ') + set.bonus));
      body.appendChild(box);
    }
  });
}

// ---------------- Upgrades ----------------
function openUpgrades() {
  openSheet('Upgrades', null, null, body => {
    for (const u of UPGRADES) {
      const lv = save.up[u.id];
      const cost = u.costs[lv];
      const d = el('div', 'up', `<div><h4>${u.name}</h4><p>${u.desc}</p><div class="pips">${[0, 1, 2, 3, 4].map(i => `<i class="${i < lv ? 'on' : ''}"></i>`).join('')}</div></div>`);
      const b = el('button', 'btn ' + (lv < 5 ? 'gold' : ''), lv < 5 ? fmt(cost) : 'MAX');
      b.disabled = lv >= 5 || save.money < cost;
      b.onclick = () => {
        sfx.levelUp();
        addMoney(-cost);
        save.up[u.id]++;
        persist();
        toast(`${u.name} → Stufe ${save.up[u.id]}`);
        refreshSheet();
      };
      d.appendChild(b);
      body.appendChild(d);
    }
  });
}

// ---------------- Einstellungen ----------------
function openSettings() {
  openSheet('Einstellungen', null, null, body => {
    const tog = (label, key, fn) => {
      const d = el('div', 'toggle', `<span>${label}</span><div class="sw ${save[key] ? 'on' : ''}"></div>`);
      d.onclick = () => { save[key] = !save[key]; fn(save[key]); persist(); sfx.click(); refreshSheet(); };
      body.appendChild(d);
    };
    tog('Soundeffekte', 'sfx', v => { sfx.sfxOn = v; });
    tog('Musik', 'music', v => sfx.setMusic(v));
    tog('Tipps anzeigen', 'tutorial', () => {});
    const r = el('button', 'btn ghost', 'Spielstand zurücksetzen');
    r.onclick = async () => {
      const a = await dialog('<div class="detail"><h3>Wirklich?</h3><p>Geld, Lager, Sammlung und Upgrades werden gelöscht.</p></div>', [{ id: 'yes', label: 'Ja, alles löschen', cls: 'primary' }, { id: 'no', label: 'Abbrechen', cls: 'ghost' }]);
      if (a === 'yes') { resetSave(); shownMoney = save.money; genDay(); closeSheet(); toast('Neuer Spielstand'); }
    };
    body.appendChild(r);
    body.appendChild(el('div', 'credits', 'Lagerfund · 3D-Modelle gebaut in Blender (Higgsfield 3D Jutsu)<br>three.js (MIT) · Schriften: Bebas Neue & Rubik (SIL OFL)'));
  });
}

// ======================================================================
// Eingabe
// ======================================================================
let ptr = null;
canvas.addEventListener('pointerdown', e => {
  sfx.unlock();
  ptr = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: false, id: e.pointerId };
  if (state === 'peek' && peek) { aimTorch(e.clientX, e.clientY); if (save.tutorial) show('peekHint', false); }
});
window.addEventListener('pointermove', e => {
  if (!ptr || e.pointerId !== ptr.id) return;
  const dx = e.clientX - ptr.x, dy = e.clientY - ptr.y;
  ptr.x = e.clientX; ptr.y = e.clientY;
  if (Math.hypot(e.clientX - ptr.sx, e.clientY - ptr.sy) > 10) ptr.moved = true;
  if (state === 'peek' && peek) aimTorch(e.clientX, e.clientY);
  else if (state === 'loot' && !busy) {
    rig.yawT = clamp(rig.yawT + dx * 0.005, -0.75, 0.75);
    rig.pitchT = clamp(rig.pitchT - dy * 0.003, -0.4, 0.3);
  }
});
window.addEventListener('pointerup', e => {
  if (!ptr || e.pointerId !== ptr.id) return;
  const p = ptr; ptr = null;
  if (p.moved) return;
  if (state === 'loot' && !busy && e.target === canvas) tapLoot(e.clientX, e.clientY);
});
function tapLoot(x, y) {
  ndc.set(x / window.innerWidth * 2 - 1, -(y / window.innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hits = ray.intersectObjects(unitPick, false);
  for (const h of hits) {
    let o = h.object;
    while (o && !o.userData.obj) o = o.parent;
    if (o && !o.userData.obj.done) { openObj(o.userData.obj); return; }
    if (o) return;
  }
  // nichts getroffen: nächstes Objekt in Fingernähe (großzügig fürs Handy)
  let best = null, bd = 60;
  for (const ob of cur.objs) {
    if (ob.done) continue;
    const p = project(ob.center);
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bd && p.vis) { bd = d; best = ob; }
  }
  if (best) openObj(best);
}

$('auctionBtn').onclick = () => {
  sfx.unlock(); sfx.click();
  const open = (save.auctions || []).filter(a => a.status === 'open').length;
  if (!open && save.auctions) { nextDay(); openAuctions(); return; }
  openAuctions();
};
$('invBtn').onclick = () => { sfx.unlock(); sfx.click(); openInventory(); };
$('bookBtn').onclick = () => { sfx.unlock(); sfx.click(); openBook(); };
$('upBtn').onclick = () => { sfx.unlock(); sfx.click(); openUpgrades(); };
$('settingsBtn').onclick = () => { sfx.unlock(); sfx.click(); openSettings(); };
$('peekSkip').onclick = () => { sfx.click(); endPeek(); };

// Android-Zurück-Taste (aus der App-Hülle aufgerufen)
window.onAppBack = () => {
  if ($('dialog').classList.contains('show')) { if (dlgResolve) { const r = dlgResolve; closeDialog(); r('close'); } return 'ok'; }
  if (sheetOpen) { if (sheetOpen.onClose) sheetOpen.onClose(); else closeSheet(); return 'ok'; }
  if (state === 'hub') return 'exit';
  if (state === 'peek' && peek) { endPeek(); return 'ok'; }
  return 'ok';
};
window.onAppPause = () => { persist(); sfx.suspend(); };
document.addEventListener('visibilitychange', () => { if (document.hidden) { persist(); sfx.suspend(); } });

// ======================================================================
// Vorschaubilder der Gegenstände
// ======================================================================
async function makeThumbs() {
  const S = 160;
  const c = document.createElement('canvas'); c.width = c.height = S;
  let r2;
  try { r2 = new THREE.WebGLRenderer({ canvas: c, alpha: true, antialias: true, preserveDrawingBuffer: true }); }
  catch (e) { return; }
  r2.outputColorSpace = THREE.SRGBColorSpace;
  r2.toneMapping = THREE.ACESFilmicToneMapping;
  r2.toneMappingExposure = 1.1;
  r2.setSize(S, S, false);
  const sc = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(r2);
  sc.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  sc.environmentIntensity = 0.8;
  const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(2, 3, 4);
  const rim = new THREE.DirectionalLight(0x9fc0ff, 1.4); rim.position.set(-3, 2, -3);
  sc.add(key, rim, new THREE.AmbientLight(0xffffff, 0.3));
  const cam = new THREE.PerspectiveCamera(30, 1, 0.01, 50);
  for (const def of ITEMS) {
    const m = A['I_' + def.id].clone(true);
    sc.add(m);
    m.rotation.y = -0.45;
    m.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(m);
    const ctr = bb.getCenter(new V3()), sz = bb.getSize(new V3());
    const rad = sz.length() / 2;
    const dist = rad / Math.sin(15 * Math.PI / 180) * 1.02;
    cam.position.copy(ctr).add(new V3(0, 0.35, 1).normalize().multiplyScalar(dist));
    cam.lookAt(ctr);
    r2.render(sc, cam);
    THUMB[def.id] = c.toDataURL('image/png');
    sc.remove(m);
    await new Promise(r => setTimeout(r, 0));
  }
  pm.dispose();
  r2.dispose();
  r2.forceContextLoss();
}

// ======================================================================
// Hauptschleife
// ======================================================================
const clock = new THREE.Clock();
let flickT = 0;
function loop() {
  requestAnimationFrame(loop);
  const dt = Math.min(clock.getDelta(), 0.05);
  updateTweens(dt);
  if (state === 'peek') updatePeek(dt);
  if (state === 'bid') updateBid(dt);
  updateSafe(dt);
  updateCamera(dt);
  updateTags();
  fx.update(dt);
  for (const m of markers) { m.userData.phase += dt * 3; m.material.opacity = m.visible ? 0.35 + 0.3 * Math.sin(m.userData.phase) : 0; }
  // drehende Fundstücke
  for (const o of spinners) o.rotation.y += dt * 0.9;
  if (dust.visible) dust.rotation.y = Math.sin(clock.elapsedTime * 0.05) * 0.02;
  // flackernde Hof-Lampe
  flickT -= dt;
  if (flickT < 0) { flickT = rand(0.05, Math.random() < 0.1 ? 0.15 : 3); facLight.intensity = Math.random() < 0.15 ? rand(2, 6) : 9; }
  composer.render();
}

// ======================================================================
// Start
// ======================================================================
async function init() {
  resize();
  const setP = (p, t) => { $('loadbar').style.width = p + '%'; if (t) $('loadtxt').textContent = t; };
  setP(10, 'Lade Lagerhalle…');
  const loader = new GLTFLoader();
  let gltf;
  try {
    gltf = await loader.parseAsync(await loadModelBytes(), './');
  } catch (e) {
    $('loadtxt').textContent = 'Fehler beim Laden der Modelle: ' + e.message;
    throw e;
  }
  setP(55, 'Sortiere Fundstücke…');
  for (const r of [...gltf.scene.children]) {
    r.position.set(0, 0, 0);
    r.traverse(o => {
      if (o.isMesh) {
        o.castShadow = true; o.receiveShadow = true;
        const m = o.material;
        if (m && m.emissive && m.emissiveIntensity > 1) m.toneMapped = true;
      }
    });
    r.updateMatrixWorld(true);
    BOX[r.name] = new THREE.Box3().setFromObject(r);
    A[r.name] = r;
  }
  // Glas & Bildschirme etwas leuchten lassen
  for (const r of Object.values(A)) r.traverse(o => {
    if (!o.isMesh) return;
    const n = o.material.name;
    if (n === 'L_glass_dark') { o.material.roughness = 0.1; o.material.metalness = 0.5; }
    if (/^L_lamp_warm$/.test(n)) o.material.emissiveIntensity = Math.min(o.material.emissiveIntensity, 4);
  });
  buildYard();
  setP(70, 'Fotografiere Fundstücke…');
  await makeThumbs();
  setP(95, 'Fast fertig…');
  if (!save.auctions) genDay();
  shownMoney = save.money;
  camera.position.set(9, 3, 16);
  camHub();
  renderer.compile(scene, camera);
  setP(100);
  loop();
  setTimeout(() => {
    $('loading').classList.add('fade');
    setTimeout(() => $('loading').classList.remove('show'), 650);
    goHub();
    if (save.tutorial && save.stats.units === 0) setTimeout(() => toast('Willkommen! Tippe auf „Auktionen", um dein erstes Abteil zu ersteigern.', 3800), 900);
  }, 250);
}

window.__lf = { save, get state() { return state; }, get cur() { return cur; }, startPeek: u => startPeek(u), endPeek, openObj: o => openObj(o), get bid() { return bid; }, get safe() { return safe; }, safeTap, finishLoot, get busy() { return busy; }, openInventory, openBook, openUpgrades, openAuctions, scene, camera };
init();
