// Alle Sounds und die Musik werden live mit WebAudio erzeugt – keine Audiodateien nötig.

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.sfxOn = true;
    this.musicOn = true;
    this.intensity = 0; // 0 = Menü, 1 = im Lauf
    this.timer = null;
  }

  unlock() {
    if (!this.ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AC();
        this.master = this.ctx.createGain(); this.master.gain.value = 0.7; this.master.connect(this.ctx.destination);
        this.sfx = this.ctx.createGain(); this.sfx.gain.value = 0.9; this.sfx.connect(this.master);
        this.mus = this.ctx.createGain(); this.mus.gain.value = this.musicOn ? 0.3 : 0; this.mus.connect(this.master);
        const len = this.ctx.sampleRate;
        this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const d = this.noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      } catch (e) { this.ctx = null; return; }
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    if (!this.timer) this.startMusic();
  }

  setMusic(on) {
    this.musicOn = on;
    if (this.mus) this.mus.gain.setTargetAtTime(on ? 0.3 : 0, this.ctx.currentTime, 0.1);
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
  }

  noise(t, dur, { vol = 0.2, freq = 1500, slide = 0, type = 'lowpass', q = 1, bus = null } = {}) {
    const c = this.ctx;
    const s = c.createBufferSource(); s.buffer = this.noiseBuf;
    const f = c.createBiquadFilter(); f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(freq, t);
    if (slide) f.frequency.exponentialRampToValueAtTime(slide, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(bus || this.sfx);
    s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
  }

  ok() { return this.ctx && this.sfxOn; }
  get now() { return this.ctx.currentTime; }

  coin(combo) {
    if (!this.ok()) return;
    const f = 988 * Math.pow(2, Math.min(combo, 24) / 24);
    this.osc(f, this.now, 0.07, { type: 'square', vol: 0.07 });
    this.osc(f * 1.5, this.now + 0.05, 0.16, { type: 'square', vol: 0.06 });
  }
  gem() {
    if (!this.ok()) return;
    [1319, 1661, 1976, 2637].forEach((f, i) => this.osc(f, this.now + i * 0.05, 0.25, { type: 'triangle', vol: 0.12 }));
  }
  jump() { if (this.ok()) this.osc(300, this.now, 0.18, { type: 'square', vol: 0.06, slide: 720 }); }
  slide() { if (this.ok()) this.noise(this.now, 0.25, { vol: 0.25, freq: 3000, slide: 400, type: 'bandpass', q: 2 }); }
  land() { if (this.ok()) this.noise(this.now, 0.08, { vol: 0.12, freq: 600 }); }
  lane() { if (this.ok()) this.noise(this.now, 0.1, { vol: 0.1, freq: 1800, slide: 4000, type: 'bandpass', q: 3 }); }
  stumble() {
    if (!this.ok()) return;
    this.osc(160, this.now, 0.2, { type: 'sawtooth', vol: 0.15, slide: 70 });
    this.noise(this.now, 0.15, { vol: 0.25, freq: 800 });
  }
  crash() {
    if (!this.ok()) return;
    this.noise(this.now, 0.6, { vol: 0.5, freq: 2500, slide: 120 });
    this.osc(220, this.now, 0.6, { type: 'sawtooth', vol: 0.18, slide: 40 });
  }
  shieldBreak() {
    if (!this.ok()) return;
    this.noise(this.now, 0.4, { vol: 0.35, freq: 6000, slide: 900, type: 'highpass' });
    this.osc(880, this.now, 0.3, { type: 'triangle', vol: 0.12, slide: 220 });
  }
  powerup() {
    if (!this.ok()) return;
    [523, 659, 784, 1047, 1319].forEach((f, i) => this.osc(f, this.now + i * 0.06, 0.2, { type: 'square', vol: 0.07 }));
  }
  nearMiss() {
    if (!this.ok()) return;
    this.noise(this.now, 0.3, { vol: 0.25, freq: 500, slide: 5000, type: 'bandpass', q: 4 });
    this.osc(1200, this.now + 0.05, 0.15, { type: 'triangle', vol: 0.08, slide: 1800 });
  }
  mission() {
    if (!this.ok()) return;
    [784, 988, 1175, 1568].forEach((f, i) => this.osc(f, this.now + i * 0.09, 0.3, { type: 'triangle', vol: 0.12 }));
  }
  click() { if (this.ok()) this.osc(660, this.now, 0.06, { type: 'triangle', vol: 0.1 }); }
  buy() {
    if (!this.ok()) return;
    [660, 880, 1320].forEach((f, i) => this.osc(f, this.now + i * 0.07, 0.18, { type: 'square', vol: 0.07 }));
  }
  tick() { if (this.ok()) this.osc(1000, this.now, 0.05, { type: 'square', vol: 0.05 }); }

  // ---------- Musik: kleiner Sequencer mit Bass, Arpeggio und Drums ----------
  startMusic() {
    if (!this.ctx || this.timer) return;
    this.step = 0;
    this.next = this.ctx.currentTime + 0.1;
    this.timer = setInterval(() => this.schedule(), 30);
  }

  schedule() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const spb = 60 / 118 / 4; // Sechzehntel bei 118 BPM
    while (this.next < this.ctx.currentTime + 0.15) {
      this.playStep(this.step, this.next);
      this.next += spb;
      this.step++;
    }
  }

  playStep(step, t) {
    if (!this.musicOn) return;
    // C - Am - F - G, je ein Takt
    const chords = [[60, 64, 67, 72], [57, 60, 64, 69], [53, 57, 60, 65], [55, 59, 62, 67]];
    const bar = Math.floor(step / 16) % 4;
    const s = step % 16;
    const ch = chords[bar];
    const hz = n => 440 * Math.pow(2, (n - 69) / 12);
    const bus = this.mus;
    // Arpeggio
    const arp = [0, 1, 2, 3, 2, 1, 2, 3, 0, 1, 2, 3, 3, 2, 1, 2];
    this.osc(hz(ch[arp[s]] + 12), t, 0.12, { type: 'square', vol: 0.035 + 0.015 * this.intensity, bus });
    // Bass
    if (s % 4 === 0 || (this.intensity > 0.5 && s % 4 === 3 && s !== 15)) {
      this.osc(hz(ch[0] - 24), t, 0.22, { type: 'triangle', vol: 0.22, bus });
    }
    // Melodie-Glocken jede halbe Note im Lauf
    if (this.intensity > 0.5 && s === 6 && bar % 2 === 0) this.osc(hz(ch[2] + 24), t, 0.5, { type: 'sine', vol: 0.05, bus });
    if (this.intensity > 0.5) {
      if (s % 8 === 0) this.osc(150, t, 0.18, { type: 'sine', vol: 0.5, slide: 45, bus }); // Kick
      if (s % 8 === 4) this.noise(t, 0.16, { vol: 0.18, freq: 1800, type: 'bandpass', q: 0.8, bus }); // Snare
      if (s % 2 === 1) this.noise(t, 0.04, { vol: 0.06, freq: 8000, type: 'highpass', bus }); // Hi-Hat
    }
  }
}
