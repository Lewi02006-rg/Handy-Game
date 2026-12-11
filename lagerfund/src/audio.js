// Alle Sounds und die Musik werden live mit WebAudio erzeugt – keine Audiodateien nötig.

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.sfxOn = true;
    this.musicOn = true;
    this.mode = 'calm'; // calm | tense
    this.timer = null;
  }

  unlock() {
    if (!this.ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AC();
        this.master = this.ctx.createGain(); this.master.gain.value = 0.75; this.master.connect(this.ctx.destination);
        this.sfx = this.ctx.createGain(); this.sfx.gain.value = 0.9; this.sfx.connect(this.master);
        this.mus = this.ctx.createGain(); this.mus.gain.value = this.musicOn ? 0.26 : 0; this.mus.connect(this.master);
        // kleiner Hall für die Musik
        this.verb = this.ctx.createConvolver();
        const len = this.ctx.sampleRate * 1.6, ir = this.ctx.createBuffer(2, len, this.ctx.sampleRate);
        for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
        this.verb.buffer = ir;
        const vg = this.ctx.createGain(); vg.gain.value = 0.35; this.verb.connect(vg); vg.connect(this.mus);
        const n = this.ctx.sampleRate;
        this.noiseBuf = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
        const d = this.noiseBuf.getChannelData(0);
        for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      } catch (e) { this.ctx = null; return; }
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    if (!this.timer) this.startMusic();
  }

  suspend() { if (this.ctx && this.ctx.state === 'running') this.ctx.suspend().catch(() => {}); }

  setMusic(on) {
    this.musicOn = on;
    if (this.mus) this.mus.gain.setTargetAtTime(on ? 0.26 : 0, this.ctx.currentTime, 0.1);
  }

  osc(freq, t, dur, { type = 'sine', vol = 0.2, slide = 0, bus = null, attack = 0.004 } = {}) {
    const c = this.ctx;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(bus || this.sfx);
    o.start(t); o.stop(t + dur + 0.05);
    return o;
  }

  noise(t, dur, { vol = 0.2, freq = 1500, slide = 0, type = 'lowpass', q = 1, bus = null, attack = 0 } = {}) {
    const c = this.ctx;
    const s = c.createBufferSource(); s.buffer = this.noiseBuf; s.loop = dur > 0.9;
    const f = c.createBiquadFilter(); f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(freq, t);
    if (slide) f.frequency.exponentialRampToValueAtTime(slide, t + dur);
    const g = c.createGain();
    if (attack) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); }
    else g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(bus || this.sfx);
    s.start(t, Math.random() * 0.3); s.stop(t + dur + 0.05);
  }

  ok() { return this.ctx && this.sfxOn; }
  get now() { return this.ctx.currentTime; }

  click() { if (this.ok()) { this.osc(1400, this.now, 0.04, { type: 'square', vol: 0.05 }); } }
  tab() { if (this.ok()) this.osc(900, this.now, 0.05, { type: 'triangle', vol: 0.08, slide: 1300 }); }
  torch() { if (this.ok()) { this.noise(this.now, 0.03, { vol: 0.3, freq: 4000, type: 'highpass' }); this.osc(2200, this.now, 0.02, { type: 'square', vol: 0.04 }); } }
  cut() {
    if (!this.ok()) return;
    const t = this.now;
    this.noise(t, 0.4, { vol: 0.25, freq: 900, slide: 3000, type: 'bandpass', q: 6 });
    this.osc(1800, t + 0.38, 0.5, { type: 'triangle', vol: 0.18, slide: 1500 });
    this.osc(2650, t + 0.38, 0.4, { type: 'sine', vol: 0.1 });
    this.noise(t + 0.38, 0.12, { vol: 0.4, freq: 5000, type: 'highpass' });
  }
  clank() { if (this.ok()) { const t = this.now; this.osc(420, t, 0.25, { type: 'triangle', vol: 0.15, slide: 300 }); this.osc(1260, t, 0.18, { type: 'sine', vol: 0.06 }); this.noise(t, 0.08, { vol: 0.3, freq: 2500 }); } }
  roll(dur = 1.6) {
    if (!this.ok()) return;
    const t = this.now;
    this.noise(t, dur, { vol: 0.28, freq: 380, slide: 900, type: 'bandpass', q: 1.2, attack: 0.08 });
    for (let i = 0; i < dur * 14; i++) this.noise(t + i / 14, 0.04, { vol: 0.12, freq: 1800, type: 'bandpass', q: 4 });
    this.osc(60, t + dur - 0.05, 0.3, { type: 'sine', vol: 0.3, slide: 40 });
  }
  buzz() { if (this.ok()) { const t = this.now; this.osc(110, t, 0.9, { type: 'sawtooth', vol: 0.03 }); this.noise(t, 0.2, { vol: 0.15, freq: 6000, type: 'highpass' }); } }
  bid(me) {
    if (!this.ok()) return;
    const t = this.now;
    if (me) { this.osc(660, t, 0.09, { type: 'square', vol: 0.07 }); this.osc(990, t + 0.07, 0.16, { type: 'square', vol: 0.07 }); }
    else this.osc(520, t, 0.12, { type: 'triangle', vol: 0.12, slide: 440 });
  }
  tick(stage) { if (this.ok()) { const t = this.now; this.noise(t, 0.09, { vol: 0.5, freq: 700, type: 'bandpass', q: 2 }); this.osc(180 + stage * 40, t, 0.1, { type: 'sine', vol: 0.2 }); } }
  gavel() {
    if (!this.ok()) return;
    const t = this.now;
    for (const dt of [0, 0.16]) { this.noise(t + dt, 0.12, { vol: 0.8, freq: 600, type: 'bandpass', q: 1.5 }); this.osc(150, t + dt, 0.15, { type: 'sine', vol: 0.4, slide: 80 }); }
  }
  win() {
    if (!this.ok()) return;
    const t = this.now + 0.25;
    [523, 659, 784, 1047].forEach((f, i) => this.osc(f, t + i * 0.09, 0.5, { type: 'triangle', vol: 0.12 }));
    this.osc(1568, t + 0.4, 0.8, { type: 'sine', vol: 0.06 });
  }
  lose() { if (this.ok()) { const t = this.now + 0.2; [392, 330, 262].forEach((f, i) => this.osc(f, t + i * 0.14, 0.35, { type: 'triangle', vol: 0.1 })); } }
  cardboard() { if (this.ok()) { const t = this.now; this.noise(t, 0.25, { vol: 0.35, freq: 1200, slide: 500, type: 'bandpass', q: 0.8 }); this.noise(t + 0.15, 0.3, { vol: 0.25, freq: 2400, slide: 700, type: 'bandpass', q: 0.8 }); } }
  creak() { if (this.ok()) { const t = this.now; this.osc(210, t, 0.5, { type: 'sawtooth', vol: 0.05, slide: 160 }); this.noise(t, 0.4, { vol: 0.15, freq: 500, type: 'bandpass', q: 8 }); this.noise(t + 0.45, 0.08, { vol: 0.3, freq: 300 }); } }
  latch() { if (this.ok()) { const t = this.now; this.osc(2000, t, 0.04, { type: 'square', vol: 0.06 }); this.osc(2600, t + 0.06, 0.04, { type: 'square', vol: 0.06 }); } }
  whoosh() { if (this.ok()) this.noise(this.now, 0.55, { vol: 0.35, freq: 400, slide: 2500, type: 'bandpass', q: 1, attack: 0.1 }); }
  dialTick() { if (this.ok()) this.noise(this.now, 0.025, { vol: 0.35, freq: 3500, type: 'bandpass', q: 6 }); }
  dialHit() { if (this.ok()) { const t = this.now; this.osc(1200, t, 0.06, { type: 'square', vol: 0.07 }); this.noise(t, 0.05, { vol: 0.5, freq: 2000, type: 'bandpass', q: 3 }); } }
  fail() { if (this.ok()) { const t = this.now; this.osc(140, t, 0.3, { type: 'square', vol: 0.08, slide: 90 }); } }
  safeOpen() {
    if (!this.ok()) return;
    const t = this.now;
    this.noise(t, 0.2, { vol: 0.5, freq: 400, type: 'bandpass', q: 2 });
    this.osc(90, t, 0.6, { type: 'sine', vol: 0.3, slide: 60 });
    this.osc(240, t + 0.1, 1.0, { type: 'sawtooth', vol: 0.03, slide: 200 });
  }
  reveal(r) {
    if (!this.ok()) return;
    const t = this.now;
    const base = [220, 262, 330, 392, 440][r];
    const n = 2 + r;
    for (let i = 0; i < n; i++) this.osc(base * Math.pow(2, i * 4 / 12), t + i * 0.07, 0.6, { type: 'triangle', vol: 0.1 });
    if (r >= 3) {
      this.noise(t, 1.2, { vol: 0.18, freq: 6000, type: 'highpass', attack: 0.3 });
      [1, 1.25, 1.5, 2].forEach((m, i) => this.osc(base * 4 * m, t + 0.3 + i * 0.08, 1.2, { type: 'sine', vol: 0.05 }));
    }
    if (r === 4) this.osc(55, t, 1.5, { type: 'sine', vol: 0.4 });
  }
  cash() {
    if (!this.ok()) return;
    const t = this.now;
    this.noise(t, 0.05, { vol: 0.3, freq: 3000, type: 'bandpass', q: 2 });
    this.osc(2093, t + 0.05, 0.5, { type: 'sine', vol: 0.1 });
    this.osc(2637, t + 0.05, 0.6, { type: 'sine', vol: 0.08 });
  }
  levelUp() { if (this.ok()) { const t = this.now; [523, 659, 784, 1047, 1319].forEach((f, i) => this.osc(f, t + i * 0.08, 0.6, { type: 'square', vol: 0.05 })); } }

  // ---------- Musik: ruhiger Lo-Fi-Groove, wird beim Bieten treibender ----------
  startMusic() {
    const c = this.ctx;
    const bpm = 84, step = 60 / bpm / 4;
    // Am7 – Fmaj7 – Cmaj7 – G6 (Akkorde als Frequenzen)
    const chords = [
      [220, 261.6, 329.6, 392], [174.6, 220, 261.6, 329.6],
      [130.8, 196, 246.9, 329.6], [196, 246.9, 293.7, 329.6],
    ];
    const bass = [110, 87.3, 65.4, 98];
    let i = 0, next = c.currentTime + 0.1;
    const sched = () => {
      while (next < c.currentTime + 0.25) {
        const bar = Math.floor(i / 16) % 4, s = i % 16, t = next;
        const tense = this.mode === 'tense';
        if (s === 0) chords[bar].forEach(f => this.pad(f, t, step * 15));
        if (s === 0 || s === 10 || (tense && s === 8)) this.bassNote(bass[bar], t, step * 3);
        // Kick + Snare (weich)
        if (s === 0 || s === 8 || (tense && (s === 4 || s === 12))) this.kick(t, tense ? 0.4 : 0.3);
        if (s === 4 || s === 12) this.snare(t);
        if (s % 2 === 0 || tense) this.hat(t, s % 4 === 2 ? 0.05 : 0.025);
        // kleine Melodie
        if ((s === 6 || s === 14) && Math.random() < 0.5) {
          const ch = chords[bar];
          this.osc(ch[Math.floor(Math.random() * 4)] * 2, t, step * 3, { type: 'triangle', vol: 0.04, bus: this.mus });
        }
        next += step * (s % 2 === 0 ? 1.08 : 0.92); // Swing
        i++;
      }
    };
    this.timer = setInterval(sched, 60);
  }
  pad(f, t, dur) {
    const c = this.ctx;
    for (const det of [-6, 6]) {
      const o = c.createOscillator(), g = c.createGain(), lp = c.createBiquadFilter();
      o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det;
      lp.type = 'lowpass'; lp.frequency.value = 900;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.018, t + 0.4);
      g.gain.linearRampToValueAtTime(0.0001, t + dur);
      o.connect(lp); lp.connect(g); g.connect(this.mus); g.connect(this.verb);
      o.start(t); o.stop(t + dur + 0.1);
    }
  }
  bassNote(f, t, dur) { this.osc(f / 2, t, dur, { type: 'triangle', vol: 0.16, bus: this.mus, attack: 0.01 }); }
  kick(t, vol) { this.osc(120, t, 0.25, { type: 'sine', vol, slide: 45, bus: this.mus }); }
  snare(t) { this.noise(t, 0.16, { vol: 0.09, freq: 1800, type: 'bandpass', q: 0.7, bus: this.mus }); }
  hat(t, vol) { this.noise(t, 0.04, { vol, freq: 8000, type: 'highpass', bus: this.mus }); }
}
