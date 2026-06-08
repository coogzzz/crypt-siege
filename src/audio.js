export const Audio = {
  ctx: null,

  init()   { if (this.ctx) return; this.ctx = new (window.AudioContext || window.webkitAudioContext)(); },
  resume() { if (this.ctx?.state === 'suspended') this.ctx.resume(); },

  _tone({ freq = 440, type = 'sine', dur = 0.1, gain = 0.18, freqEnd = null, delay = 0 }) {
    if (!this.ctx) return;
    const t   = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g   = this.ctx.createGain();
    osc.connect(g); g.connect(this.ctx.destination);
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (freqEnd) osc.frequency.linearRampToValueAtTime(freqEnd, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.start(t); osc.stop(t + dur);
  },

  // UI
  blip()    { this._tone({ freq: 660, type: 'square',   dur: 0.06, gain: 0.08 }); },
  select()  { [330, 440, 660].forEach((f, i) => this._tone({ freq: f, type: 'triangle', dur: 0.14, gain: 0.10, delay: i * 0.055 })); },

  // Combat — player
  swing()   { this._tone({ freq: 480, freqEnd: 280, type: 'sawtooth', dur: 0.10, gain: 0.12 }); },
  playerHurt() {
    this._tone({ freq: 180, freqEnd: 80, type: 'square', dur: 0.22, gain: 0.20 });
    this._tone({ freq: 90,  freqEnd: 50, type: 'sine',   dur: 0.28, gain: 0.12, delay: 0.04 });
  },

  // Combat — enemies
  enemyHit()  { this._tone({ freq: 320, freqEnd: 160, type: 'sawtooth', dur: 0.12, gain: 0.14 }); },
  enemyDeath() {
    this._tone({ freq: 240, freqEnd: 80,  type: 'sawtooth', dur: 0.18, gain: 0.16 });
    this._tone({ freq: 160, freqEnd: 60,  type: 'square',   dur: 0.22, gain: 0.10, delay: 0.05 });
  },
  bossRoar() {
    [100, 80, 60].forEach((f, i) => this._tone({ freq: f, type: 'sawtooth', dur: 0.5, gain: 0.20, delay: i * 0.12 }));
  },
  bossPhase2() {
    this._tone({ freq: 60,  type: 'sawtooth', dur: 0.8, gain: 0.22 });
    this._tone({ freq: 440, freqEnd: 880, type: 'triangle', dur: 0.6, gain: 0.14, delay: 0.2 });
  },

  // Loot
  lootDrop()   { this._tone({ freq: 880, type: 'triangle', dur: 0.18, gain: 0.10 }); },
  lootPickup() { [660, 880, 1100].forEach((f, i) => this._tone({ freq: f, type: 'triangle', dur: 0.16, gain: 0.09, delay: i * 0.04 })); },

  // FX abilities — each has a distinct satisfying sound
  voidPulse() {
    // Deep WHOMP + rising harmonic — powerful, satisfying
    this._tone({ freq: 60,  freqEnd: 30,  type: 'sine',     dur: 0.55, gain: 0.28 });
    this._tone({ freq: 220, freqEnd: 440, type: 'triangle', dur: 0.35, gain: 0.18, delay: 0.05 });
    this._tone({ freq: 880, freqEnd: 440, type: 'triangle', dur: 0.25, gain: 0.10, delay: 0.12 });
  },
  necromancer() {
    // Eerie rising choir
    [110, 165, 220].forEach((f, i) => this._tone({ freq: f, freqEnd: f * 1.5, type: 'sine', dur: 0.6, gain: 0.14, delay: i * 0.09 }));
  },
  poisonCloud() {
    // Bubbling acid hiss
    this._tone({ freq: 200, freqEnd: 100, type: 'sawtooth', dur: 0.3, gain: 0.12 });
    this._tone({ freq: 400, freqEnd: 200, type: 'sawtooth', dur: 0.2, gain: 0.08, delay: 0.1 });
  },
  freezeBlast() {
    // Crystalline chime cascade — cold and sharp
    [1200, 900, 600, 400].forEach((f, i) => this._tone({ freq: f, freqEnd: f * 0.7, type: 'triangle', dur: 0.3, gain: 0.12, delay: i * 0.05 }));
  },
  healPool() {
    // Warm ascending bell
    [440, 550, 660, 880].forEach((f, i) => this._tone({ freq: f, type: 'sine', dur: 0.4, gain: 0.11, delay: i * 0.06 }));
  },
  meteorStrike() {
    // Distant rumble + sharp impact × 3
    this._tone({ freq: 80,  freqEnd: 40,  type: 'sawtooth', dur: 0.6, gain: 0.22 });
    [0.15, 0.30, 0.48].forEach(d => {
      this._tone({ freq: 200, freqEnd: 60, type: 'sawtooth', dur: 0.25, gain: 0.16, delay: d });
      this._tone({ freq: 600, freqEnd: 200, type: 'square', dur: 0.12, gain: 0.10, delay: d + 0.04 });
    });
  },
  chainLightning() {
    // Sharp electric crackle cascade
    [1800, 1400, 1100, 900, 700, 550].forEach((f, i) =>
      this._tone({ freq: f, freqEnd: f * 0.5, type: 'square', dur: 0.14, gain: 0.10, delay: i * 0.045 }));
  },
  earthquake() {
    // Deep rolling bass rumble + low crack
    [55, 45, 38].forEach((f, i) => this._tone({ freq: f, type: 'sawtooth', dur: 0.7, gain: 0.24, delay: i * 0.1 }));
    this._tone({ freq: 120, freqEnd: 40, type: 'sawtooth', dur: 0.4, gain: 0.18, delay: 0.15 });
  },
  perkUnlock() {
    // Triumphant fanfare — new perk available!
    [523, 659, 784, 1047].forEach((f, i) => this._tone({ freq: f, type: 'triangle', dur: 0.22, gain: 0.14, delay: i * 0.05 }));
  },
  perkBuy() {
    [880, 1100, 1320].forEach((f, i) => this._tone({ freq: f, type: 'triangle', dur: 0.18, gain: 0.12, delay: i * 0.04 }));
  },
  pause() { this._tone({ freq: 300, freqEnd: 200, type: 'square', dur: 0.12, gain: 0.08 }); },
  forge() {
    // Metallic clang + resonant ring — crafting something powerful
    this._tone({ freq: 180, freqEnd: 120, type: 'sawtooth', dur: 0.18, gain: 0.20 });
    this._tone({ freq: 900, freqEnd: 600, type: 'triangle', dur: 0.35, gain: 0.12, delay: 0.04 });
    this._tone({ freq: 1200, freqEnd: 800, type: 'triangle', dur: 0.25, gain: 0.08, delay: 0.12 });
  },
  shardPickup() {
    // Crystalline chime — gem fragments
    [1400, 1100, 900].forEach((f, i) => this._tone({ freq: f, freqEnd: f * 0.8, type: 'triangle', dur: 0.18, gain: 0.08, delay: i * 0.04 }));
  },

  // Wave / progression
  waveClear() { [392, 523, 659, 784, 1047].forEach((f, i) => this._tone({ freq: f, type: 'triangle', dur: 0.35, gain: 0.14, delay: i * 0.06 })); },
  waveStart() { [220, 330].forEach((f, i) => this._tone({ freq: f, type: 'square', dur: 0.25, gain: 0.12, delay: i * 0.08 })); },
  victory()   { [523, 659, 784, 1047, 1319].forEach((f, i) => this._tone({ freq: f, type: 'triangle', dur: 0.5, gain: 0.16, delay: i * 0.07 })); },
  fail()      { [300, 220, 160].forEach((f, i) => this._tone({ freq: f, type: 'square', dur: 0.4, gain: 0.14, delay: i * 0.1 })); },
};
