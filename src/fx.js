// ── Juice: particles, screen shake, full-screen flash, floating pop text ─────
// Engine-agnostic. The Game owns one ScreenFX; call update(dt) each frame and
// the draw helpers from the renderer.

class Particle {
  constructor(x, y, color, speed = 120, life = 1.0, size = 3) {
    const a  = Math.random() * Math.PI * 2;
    const sp = speed * (0.5 + Math.random() * 0.8);
    this.x = x; this.y = y;
    this.vx = Math.cos(a) * sp;
    this.vy = Math.sin(a) * sp;
    this.color = color;
    this.life  = life;
    this.decay = 1.8 + Math.random() * 0.8;
    this.r     = size * (0.6 + Math.random() * 0.6);
  }
  update(dt) {
    this.x += this.vx * dt; this.y += this.vy * dt;
    this.vx *= 0.86; this.vy *= 0.86;
    this.life -= dt * this.decay;
  }
}

class Pop {
  constructor(x, y, text, big) {
    this.x = x; this.y = y; this.text = text;
    this.life = 1.0; this.big = !!big;
  }
}

export class ScreenFX {
  constructor() {
    this.particles  = [];
    this.pops       = [];
    this.shockwaves = [];
    this.stomps     = [];   // ground crack visuals from boss stomp
    this.shakeX = 0; this.shakeY = 0;
    this._shakeMag = 0; this._shakeT = 0; this._shakeDur = 0;
    this.flashColor = 'rgba(255,255,255,0)';
    this._flashT = 0; this._flashMax = 0.25;

    // Footstep camera bob
    this.stepBobX   = 0;
    this.stepBobY   = 0;
    this._stepPhase = 0;
    this._stepAmp   = 0;    // current amplitude (0–1), eases in/out
    this._stepTarget= 0;    // 1 when walking, 0 when stopped
  }

  burst(x, y, color, count = 16, speed = 160, size = 3) {
    // Hard cap at 200 live particles — prevents explosion-spam from tanking framerate
    const slots = Math.min(count, Math.max(0, 200 - this.particles.length));
    for (let i = 0; i < slots; i++) this.particles.push(new Particle(x, y, color, speed, 1.0, size));
  }
  pop(x, y, text, big = false) { this.pops.push(new Pop(x, y, text, big)); }
  shake(mag, durMs) { this._shakeMag = mag; this._shakeDur = this._shakeT = durMs / 1000; }
  flash(color, durSec = 0.25) { this.flashColor = color; this._flashMax = durSec; this._flashT = durSec; }
  shockwave(x, y, maxR) { this.shockwaves.push({ x, y, r: 8, maxR, life: 1.0 }); }

  // Ground stomp: expanding cracks + a shockwave ring
  stomp(x, y, radius) {
    this.shockwaves.push({ x, y, r: 12, maxR: radius, life: 1.0 });
    // Store crack lines (N random rays from the stomp point)
    const cracks = [];
    const n = 8 + Math.floor(Math.random() * 5);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.4;
      const len = radius * (0.4 + Math.random() * 0.55);
      cracks.push({ a, len });
    }
    this.stomps.push({ x, y, radius, cracks, life: 1.0 });
  }

  // Footstep camera bob — call every frame with current walking state
  updateStep(isMoving, dt) {
    this._stepTarget = isMoving ? 1 : 0;
    // Ease in quickly, ease out slowly (gradual deceleration when stopping)
    const rate = isMoving ? 9 : 3.5;
    this._stepAmp += (this._stepTarget - this._stepAmp) * Math.min(1, dt * rate);
    if (this._stepAmp > 0.003) {
      this._stepPhase += dt * Math.PI * 5.6; // ~2.8 Hz, matches ~10fps walk cycle
    }
    const strength = 0.9;
    this.stepBobX = 0;
    this.stepBobY = Math.sin(this._stepPhase) * this._stepAmp * strength;
  }

  update(dt) {
    // Particles
    for (const p of this.particles) p.update(dt);
    this.particles = this.particles.filter(p => p.life > 0);
    // Pops drift upward and fade
    for (const p of this.pops) { p.y -= 26 * dt; p.life -= dt * 0.9; }
    this.pops = this.pops.filter(p => p.life > 0);
    // Shockwave rings expand outward then fade
    for (const s of this.shockwaves) {
      s.r    += (s.maxR - s.r) * Math.min(1, dt * 9);
      s.life -= dt * 1.6;
    }
    this.shockwaves = this.shockwaves.filter(s => s.life > 0);
    // Stomp cracks linger then fade
    for (const s of this.stomps) s.life -= dt * 0.55;
    this.stomps = this.stomps.filter(s => s.life > 0);
    // Shake
    if (this._shakeT > 0) {
      this._shakeT -= dt;
      const k = Math.max(0, this._shakeT / this._shakeDur) * this._shakeMag;
      this.shakeX = (Math.random() * 2 - 1) * k;
      this.shakeY = (Math.random() * 2 - 1) * k;
    } else { this.shakeX = this.shakeY = 0; }
    // Flash
    if (this._flashT > 0) this._flashT -= dt;
  }

  get flashAlpha() { return this._flashMax > 0 ? Math.max(0, this._flashT / this._flashMax) : 0; }
}
