import { CONFIG }     from './config.js';
import { Storage }    from './storage.js';
import { ENEMY_STATE } from './entities.js';
import { TILE }        from './map.js';
import { TOTAL_WAVES } from './waves.js';
import { Sprites, weaponIconKey, ravenIconCoords, ANIM } from './sprites.js';
import { DIFFICULTY_TIERS, TIER_IDS }   from './tiers.js';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx    = canvas.getContext('2d');
    this._time  = 0;

    this.camX = 0;
    this.camY = 0;

    const saved = Storage.getNum('fontscale', NaN);
    this._fontScaleIdx = Number.isInteger(saved)
      ? Math.max(0, Math.min(CONFIG.FONT_SCALES.length - 1, saved))
      : CONFIG.FONT_SCALE_DEFAULT;
  }

  // ── Font ──────────────────────────────────────────────────────────────────
  get fontScale()      { return CONFIG.FONT_SCALES[this._fontScaleIdx].mult; }
  get fontScaleLabel() { return CONFIG.FONT_SCALES[this._fontScaleIdx].label; }
  cycleFontScale(dir) {
    const n = CONFIG.FONT_SCALES.length;
    this._fontScaleIdx = (this._fontScaleIdx + dir + n) % n;
    Storage.set('fontscale', this._fontScaleIdx);
    return this.fontScaleLabel;
  }
  _f(px, fam = "'VT323', monospace") { return `${Math.round(px * this.fontScale)}px ${fam}`; }

  // ── Helpers ────────────────────────────────────────────────────────────────
  _glow(color, blur = 16) { this.ctx.shadowColor = color; this.ctx.shadowBlur = blur; }
  _noGlow()               { this.ctx.shadowBlur = 0; }
  _circle(x, y, r)        { this.ctx.beginPath(); this.ctx.arc(x, y, r, 0, Math.PI * 2); }

  // Wrap text to fit within width, return array of lines
  _wrapText(text, maxWidth) {
    const ctx = this.ctx;
    const words = text.split(' ');
    const lines = [];
    let line = '';

    for (let i = 0; i < words.length; i++) {
      const testLine = line + (line ? ' ' : '') + words[i];
      const m = ctx.measureText(testLine);
      if (m.width > maxWidth && line) {
        lines.push(line);
        line = words[i];
      } else {
        line = testLine;
      }
    }
    if (line) lines.push(line);
    return lines;
  }

  // ── Camera ────────────────────────────────────────────────────────────────
  updateCamera(px, py, mapW, mapH) {
    const vw = this.canvas.width, vh = this.canvas.height;
    const tx = px - vw / 2, ty = py - vh / 2;
    this.camX += (tx - this.camX) * 0.13;
    this.camY += (ty - this.camY) * 0.13;
    this.camX = Math.max(0, Math.min(Math.max(0, mapW - vw), this.camX));
    this.camY = Math.max(0, Math.min(Math.max(0, mapH - vh), this.camY));
  }

  snapCamera(px, py, mapW, mapH) {
    const vw = this.canvas.width, vh = this.canvas.height;
    this.camX = Math.max(0, Math.min(Math.max(0, mapW - vw), px - vw / 2));
    this.camY = Math.max(0, Math.min(Math.max(0, mapH - vh), py - vh / 2));
  }

  // ── Frame setup ────────────────────────────────────────────────────────────
  clear() {
    this.ctx.fillStyle = CONFIG.BG;
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
  }

  beginWorld(fx) {
    this.ctx.save();
    this.ctx.translate(
      -Math.round(this.camX) + (fx ? fx.shakeX + fx.stepBobX : 0),
      -Math.round(this.camY) + (fx ? fx.shakeY + fx.stepBobY : 0)
    );
  }
  endWorld() { this.ctx.restore(); }

  // ── Dungeon tiles (improved stone look) ────────────────────────────────────
  drawTiles(dunMap) {
    const { ctx, canvas } = this;
    const TS = dunMap.tileSize;
    const startTX = Math.max(0, Math.floor(this.camX / TS) - 1);
    const startTY = Math.max(0, Math.floor(this.camY / TS) - 1);
    const endTX   = Math.min(dunMap.cols - 1, Math.ceil((this.camX + canvas.width)  / TS) + 1);
    const endTY   = Math.min(dunMap.rows - 1, Math.ceil((this.camY + canvas.height) / TS) + 1);

    // Pass 0: visible wall tiles (those bordering a floor tile)
    for (let ty = startTY; ty <= endTY; ty++) {
      for (let tx = startTX; tx <= endTX; tx++) {
        if (dunMap.tiles[ty][tx] !== TILE.WALL) continue;
        const adjFloor = (
          (ty > 0 && dunMap.tiles[ty - 1][tx] === TILE.FLOOR) ||
          (ty < dunMap.rows - 1 && dunMap.tiles[ty + 1][tx] === TILE.FLOOR) ||
          (tx > 0 && dunMap.tiles[ty][tx - 1] === TILE.FLOOR) ||
          (tx < dunMap.cols - 1 && dunMap.tiles[ty][tx + 1] === TILE.FLOOR)
        );
        if (!adjFloor) continue;
        const wx = tx * TS, wy = ty * TS;
        const v  = ((tx * 7919 ^ ty * 6353) & 0x1F) / 0x1F;
        // Dark stone base
        const br = Math.round(0x12 + v * 8);
        const bg = Math.round(0x0e + v * 6);
        const bb = Math.round(0x1c + v * 10);
        ctx.fillStyle = `rgb(${br},${bg},${bb})`;
        ctx.fillRect(wx, wy, TS, TS);
        // Mortar lines (horizontal every half-tile, offset alternating rows)
        ctx.strokeStyle = 'rgba(0,0,0,0.35)';
        ctx.lineWidth   = 1;
        const brickH = TS / 2;
        const off    = (ty % 2) * TS / 2;
        for (let bRow = 0; bRow <= 2; bRow++) {
          ctx.beginPath();
          ctx.moveTo(wx, wy + bRow * brickH);
          ctx.lineTo(wx + TS, wy + bRow * brickH);
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.moveTo(wx + off % TS, wy); ctx.lineTo(wx + off % TS, wy + TS);
        ctx.stroke();
        // Top-cap highlight (where wall face meets floor above)
        if (ty < dunMap.rows - 1 && dunMap.tiles[ty + 1][tx] === TILE.FLOOR) {
          ctx.fillStyle = '#3a3060';
          ctx.fillRect(wx, wy + TS - 5, TS, 5);
        }
      }
    }

    // Pass 1: floor tiles with stone texture or procedural fallback
    const tileImg = Sprites.get('tileset_floor');
    for (let ty = startTY; ty <= endTY; ty++) {
      for (let tx = startTX; tx <= endTX; tx++) {
        if (dunMap.tiles[ty][tx] !== TILE.FLOOR) continue;
        const wx = tx * TS, wy = ty * TS;

        if (tileImg) {
          // Crop a 64×64 patch from the tileset; vary which patch per tile for variety
          const patchCol = ((tx * 7 + ty * 3) & 1);  // 0 or 1 → two columns in the 128-wide sheet
          ctx.drawImage(tileImg, patchCol * 64, 0, 64, 64, wx, wy, TS, TS);
          // Subtle dark overlay for depth variation
          const v = ((tx * 1234 ^ ty * 5678) & 0x1F) / 0x1F;
          ctx.fillStyle = `rgba(0,0,0,${0.08 + v * 0.12})`;
          ctx.fillRect(wx, wy, TS, TS);
        } else {
          // Per-tile deterministic color variation for stone texture
          const v   = ((tx * 1234 ^ ty * 5678) & 0x1F) / 0x1F;  // 0..1
          const r   = Math.round(0x16 + v * 10);
          const g   = Math.round(0x12 + v *  8);
          const b   = Math.round(0x20 + v * 14);
          ctx.fillStyle = `rgb(${r},${g},${b})`;
          ctx.fillRect(wx, wy, TS, TS);

          // Subtle tile grid
          ctx.strokeStyle = 'rgba(0,0,0,0.18)';
          ctx.lineWidth   = 0.5;
          ctx.strokeRect(wx + 0.5, wy + 0.5, TS - 1, TS - 1);
        }
      }
    }

    // Pass 2: wall shadows and top-face edges
    for (let ty = startTY; ty <= endTY; ty++) {
      for (let tx = startTX; tx <= endTX; tx++) {
        if (dunMap.tiles[ty][tx] !== TILE.FLOOR) continue;
        const wx = tx * TS, wy = ty * TS;

        const topWall    = ty === 0 || dunMap.tiles[ty - 1][tx] !== TILE.FLOOR;
        const leftWall   = tx === 0 || dunMap.tiles[ty][tx - 1] !== TILE.FLOOR;
        const rightWall  = tx === dunMap.cols - 1 || dunMap.tiles[ty][tx + 1] !== TILE.FLOOR;
        const bottomWall = ty === dunMap.rows - 1  || dunMap.tiles[ty + 1][tx] !== TILE.FLOOR;

        if (topWall) {
          // Bright stone ledge at top edge (wall face catching light)
          ctx.fillStyle = '#2e2858';
          ctx.fillRect(wx, wy, TS, 3);
          // Deep shadow below ledge
          ctx.fillStyle = 'rgba(0,0,0,0.55)';
          ctx.fillRect(wx, wy + 3, TS, 10);
        }
        if (leftWall) {
          ctx.fillStyle = '#221e44';
          ctx.fillRect(wx, wy, 3, TS);
          ctx.fillStyle = 'rgba(0,0,0,0.35)';
          ctx.fillRect(wx + 3, wy, 8, TS);
        }
        if (rightWall) {
          ctx.fillStyle = 'rgba(0,0,0,0.18)';
          ctx.fillRect(wx + TS - 8, wy, 8, TS);
        }
        if (bottomWall) {
          ctx.fillStyle = 'rgba(0,0,0,0.12)';
          ctx.fillRect(wx, wy + TS - 6, TS, 6);
        }
      }
    }

    // Torch glow at each room center — gradient cached, only alpha pulsed
    const pulse = 0.82 + 0.18 * Math.sin(this._time * 2.8);
    for (const room of dunMap.rooms) {
      const cx  = (room.x + room.w / 2) * TS;
      const cy  = (room.y + room.h / 2) * TS;
      const rad = Math.max(room.w, room.h) * TS * 0.85;
      // Cache gradient on the room object to avoid recreating each frame
      if (!room._grad || room._gradCx !== cx) {
        room._grad   = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
        room._grad.addColorStop(0,   'rgba(255,145,35,0.10)');
        room._grad.addColorStop(0.5, 'rgba(255,100,10,0.04)');
        room._grad.addColorStop(1,   'rgba(0,0,0,0)');
        room._gradCx = cx;
      }
      ctx.globalAlpha = pulse;
      ctx.fillStyle   = room._grad;
      ctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
      ctx.globalAlpha = 1;
    }
  }

  // ── Dungeon decorations: pillars, torches, blood pools ────────────────────
  drawDecorations(dunMap) {
    if (!dunMap) return;
    const { ctx, canvas } = this;
    const vx0 = this.camX - 120, vy0 = this.camY - 120;
    const vx1 = this.camX + canvas.width + 120, vy1 = this.camY + canvas.height + 120;

    // Blood pools (drawn on the floor, subtle)
    for (const b of dunMap.bloodPools) {
      ctx.save();
      ctx.globalAlpha = 0.28;
      ctx.fillStyle   = '#8B0000';
      ctx.beginPath();
      ctx.ellipse(b.x, b.y, b.r, b.r * 0.65, Math.sin(b.x * 0.7) * Math.PI * 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Stone pillars — 2×2 tile columns rendered as cylinders
    const pulse = 0.82 + 0.18 * Math.sin(this._time * 2.8);
    for (const p of dunMap.pillars) {
      if (p.x < vx0 || p.x > vx1 || p.y < vy0 || p.y > vy1) continue;
      ctx.save();
      const TS = dunMap.tileSize;
      const r  = TS * 0.88; // visual radius
      // Shadow beneath pillar
      ctx.globalAlpha = 0.4;
      ctx.fillStyle   = '#000';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + r * 0.35, r * 0.7, r * 0.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      // Stone cylinder body
      const grad = ctx.createRadialGradient(p.x - r * 0.25, p.y - r * 0.2, r * 0.1, p.x, p.y, r);
      grad.addColorStop(0, '#4a4068');
      grad.addColorStop(0.6, '#26203a');
      grad.addColorStop(1, '#0d0a14');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
      // Stone crack highlights
      ctx.strokeStyle = 'rgba(255,255,255,0.07)';
      ctx.lineWidth   = 1;
      ctx.beginPath();
      ctx.moveTo(p.x - r * 0.15, p.y - r * 0.7);
      ctx.lineTo(p.x - r * 0.05, p.y + r * 0.6);
      ctx.stroke();
      // Glowing top cap
      ctx.fillStyle = '#554488';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y - r * 0.9, r * 0.62, r * 0.18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Spike traps — floor pressure plates that periodically arm
    if (dunMap.spikeTraps) {
      for (const trap of dunMap.spikeTraps) {
        ctx.save();
        if (trap.active) {
          // Spikes extended — glowing danger
          const pulse = 0.7 + 0.3 * Math.sin(this._time * 14 + trap.x * 0.02);
          ctx.globalAlpha = 0.92;
          this._glow('#FF3010', 14 * pulse);
          // Spike tips radiating outward
          const n = 8;
          for (let i = 0; i < n; i++) {
            const a  = (i / n) * Math.PI * 2;
            const bx = trap.x + Math.cos(a) * 8;
            const by = trap.y + Math.sin(a) * 8;
            const ex = trap.x + Math.cos(a) * trap.r;
            const ey = trap.y + Math.sin(a) * trap.r;
            // spike triangle
            const la = a + Math.PI / (n * 2), ra = a - Math.PI / (n * 2);
            ctx.fillStyle = '#CC1A00';
            ctx.beginPath();
            ctx.moveTo(ex, ey);
            ctx.lineTo(trap.x + Math.cos(la) * 10, trap.y + Math.sin(la) * 10);
            ctx.lineTo(trap.x + Math.cos(ra) * 10, trap.y + Math.sin(ra) * 10);
            ctx.closePath();
            ctx.fill();
          }
          // Center plate
          ctx.fillStyle = `rgba(200,30,10,${0.6 * pulse})`;
          this._circle(trap.x, trap.y, 9);
          ctx.fill();
          this._noGlow();
        } else {
          // Retracted — subtle stone pressure plate hint
          ctx.globalAlpha = 0.55;
          ctx.fillStyle = '#4a3828';
          this._circle(trap.x, trap.y, trap.r * 0.78);
          ctx.fill();
          // Crosshair groove
          ctx.strokeStyle = '#6a5040';
          ctx.lineWidth   = 1.5;
          ctx.beginPath();
          ctx.moveTo(trap.x - trap.r * 0.55, trap.y); ctx.lineTo(trap.x + trap.r * 0.55, trap.y);
          ctx.moveTo(trap.x, trap.y - trap.r * 0.55); ctx.lineTo(trap.x, trap.y + trap.r * 0.55);
          ctx.stroke();
          // Small spike nubs
          const n = 4;
          for (let i = 0; i < n; i++) {
            const a = (i / n) * Math.PI * 2;
            ctx.fillStyle = '#7a5a40';
            this._circle(trap.x + Math.cos(a) * 10, trap.y + Math.sin(a) * 10, 2.5);
            ctx.fill();
          }
        }
        ctx.restore();
      }
    }

    // Torches — small glowing flame orbs on wall-edge floor tiles
    for (const t of dunMap.torches) {
      if (t.x < vx0 || t.x > vx1 || t.y < vy0 || t.y > vy1) continue;
      ctx.save();
      const flicker = 0.75 + 0.25 * Math.sin(this._time * 11 + t.x * 0.03 + t.y * 0.07);
      const glow    = 0.85 + 0.15 * Math.sin(this._time * 7  + t.x * 0.05);
      // Outer glow
      const grad = ctx.createRadialGradient(t.x, t.y, 0, t.x, t.y, 22 * flicker);
      grad.addColorStop(0, `rgba(255,160,30,${0.30 * flicker})`);
      grad.addColorStop(0.5, `rgba(255,100,10,${0.12 * flicker})`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(t.x - 25, t.y - 25, 50, 50);
      // Flame dot
      ctx.fillStyle = `rgba(255,${Math.round(130 + 60 * glow)},20,${0.9 * flicker})`;
      ctx.beginPath();
      ctx.arc(t.x, t.y - 2, 3.5 * flicker, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(255,240,180,${0.8 * flicker})`;
      ctx.beginPath();
      ctx.arc(t.x, t.y - 3, 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // ── Loot drops ─────────────────────────────────────────────────────────────
  drawLootDrops(loots) {
    const { ctx } = this;
    for (const drop of loots) {
      if (drop.dead) continue;
      const alpha  = drop.lifetime < 3 ? drop.lifetime / 3 : 1;
      const rColor = CONFIG.RARITY[drop.item.rarity]?.color ?? '#aaa';
      const dy     = drop.drawY;
      const pulse  = 0.8 + 0.2 * Math.sin(drop.phase * 1.3);

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(drop.x, dy);
      // Rarity-scaled size with glow — bigger & more impressive for rare drops
      const RARITY_SIZE = { COMMON: 10, UNCOMMON: 13, RARE: 17, EPIC: 22, LEGENDARY: 28 };
      const s = RARITY_SIZE[drop.item.rarity] ?? 10;
      const RARITY_GLOW = { COMMON: 0, UNCOMMON: 5, RARE: 10, EPIC: 16, LEGENDARY: 24 };
      const glow = RARITY_GLOW[drop.item.rarity] ?? 0;

      // Outer glow ring for Rare+
      if (glow > 0) {
        this._glow(rColor, glow);
        ctx.strokeStyle = rColor;
        ctx.lineWidth   = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, -(s + 4)); ctx.lineTo(s + 4, 0); ctx.lineTo(0, s + 4); ctx.lineTo(-(s + 4), 0);
        ctx.closePath();
        ctx.stroke();
        this._noGlow();
      }

      ctx.fillStyle = rColor;
      ctx.beginPath();
      ctx.moveTo(0, -s); ctx.lineTo(s, 0); ctx.lineTo(0, s); ctx.lineTo(-s, 0);
      ctx.closePath();
      ctx.fill();

      // Icon inside — use Raven Fantasy spritesheet if loaded, else fallback
      const ravenSheet = Sprites.get('raven_icons');
      const iconSz     = Math.round(s * 1.6);
      if (ravenSheet && drop.item.kind !== 'ARTIFACT') {
        const { x: rx, y: ry } = ravenIconCoords(drop.item);
        ctx.globalAlpha = alpha * 0.92;
        ctx.drawImage(ravenSheet, rx, ry, 32, 32, -iconSz / 2, -iconSz / 2, iconSz, iconSz);
      } else {
        const iconKey = drop.item.kind === 'WEAPON' ? weaponIconKey(drop.item.type) : 'icon_armor';
        const icon    = Sprites.get(iconKey);
        if (icon) {
          ctx.globalAlpha = alpha * 0.92;
          ctx.drawImage(icon, -iconSz / 2, -iconSz / 2, iconSz, iconSz);
        }
      }
      this._noGlow();
      ctx.restore();
    }
  }

  // ── Projectiles ────────────────────────────────────────────────────────────
  drawProjectiles(projectiles) {
    const { ctx } = this;
    for (const p of projectiles) {
      if (p.dead) continue;
      ctx.save();
      if (p.owner === 'player') {
        // Magic bolt — outer orb + bright core (no shadowBlur)
        ctx.fillStyle = p.color;
        this._circle(p.x, p.y, p.size);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        this._circle(p.x, p.y, p.size * 0.4);
        ctx.fill();
      } else {
        ctx.fillStyle = p.color;
        this._circle(p.x, p.y, p.size);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  // ── Enemies ────────────────────────────────────────────────────────────────
  drawEnemies(enemies) {
    const { ctx, canvas } = this;
    // Viewport bounds for culling (add generous margin so sprites near edges aren't clipped)
    const vx0 = this.camX - 180, vy0 = this.camY - 180;
    const vx1 = this.camX + canvas.width + 180, vy1 = this.camY + canvas.height + 180;

    for (const e of enemies) {
      if (e.dead && e.deathTimer <= 0) continue;
      // Frustum cull — skip enemies clearly off-screen
      if (e.x < vx0 || e.x > vx1 || e.y < vy0 || e.y > vy1) continue;

      const alpha       = e.dead ? e.deathTimer / 0.45 : 1;
      const isTelegraph = e.state === ENEMY_STATE.TELEGRAPHING;
      const flashT      = e.hitFlashTimer / 0.18;
      const p2Flash     = e.phase2FlashTimer > 0 ? e.phase2FlashTimer / 0.7 : 0;

      let color = e.type === 'GRUNT'    ? CONFIG.C_GRUNT  :
                  e.type === 'RANGED'  ? CONFIG.C_RANGED :
                  e.type === 'FAST'    ? CONFIG.C_FAST   :
                  e.type === 'SKELETON'? '#D8D0C0'       : CONFIG.C_BOSS;
      if (e.inPhase2 && e.isBoss) color = '#FF2020';

      ctx.save();
      ctx.globalAlpha = alpha;

      if (isTelegraph) {
        // ── Skyrim-style attack telegraph ────────────────────────────────
        // progress 0→1 over the telegraph window; precise dodge window is last 30%
        const telegraphMax = e.telegraphTimeFull ?? e.typeDef?.telegraphTime ?? e.telegraphTime ?? 0.5;
        const progress = Math.max(0, Math.min(1, 1 - (e.telegraphTimer / telegraphMax)));
        const inDodgeWindow = progress > 0.70; // last 30% = swing is imminent

        // 1. Weapon pull-back: line growing opposite to facing direction
        const pullAngle = e.facingAngle + Math.PI;
        const pullLen   = 14 + progress * 28;
        ctx.save();
        ctx.globalAlpha = alpha * 0.85;
        ctx.strokeStyle = inDodgeWindow ? '#FF2020' : '#FF8020';
        ctx.lineWidth   = 2.5 + progress * 2;
        ctx.lineCap     = 'round';
        ctx.beginPath();
        ctx.moveTo(e.x, e.y);
        ctx.lineTo(e.x + Math.cos(pullAngle) * pullLen, e.y + Math.sin(pullAngle) * pullLen);
        ctx.stroke();
        ctx.restore();

        // 2. Attack arc — danger zone sweeps into position as swing charges up
        const arcAngle = e.typeDef?.arc ?? 0.8;
        ctx.save();
        ctx.globalAlpha = alpha * (inDodgeWindow ? 0.42 : 0.18 + progress * 0.20);
        ctx.fillStyle   = inDodgeWindow ? '#FF1010' : '#FF6020';
        ctx.beginPath();
        ctx.moveTo(e.x, e.y);
        ctx.arc(e.x, e.y, e.attackRange * 0.95,
          e.facingAngle - arcAngle / 2,
          e.facingAngle + arcAngle / 2);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        // 3. Urgency flash ring — pulses fast when in dodge window
        if (inDodgeWindow) {
          const flickerRate = 22;
          const flicker = 0.5 + 0.5 * Math.sin(this._time * flickerRate);
          ctx.save();
          ctx.globalAlpha = alpha * flicker * 0.55;
          ctx.strokeStyle = '#FF0000';
          ctx.lineWidth   = 3;
          this._circle(e.x, e.y, e.size + 6 + flicker * 4);
          ctx.stroke();
          ctx.restore();
        }

        ctx.globalAlpha = alpha;
      }

      // No per-enemy shadow glow in the hot loop — use plain fill color only
      ctx.fillStyle = color;

      if (e.type === 'BOSS_LICH') {
        // ── Void Lich — PRE-BAKED deep void boss ─────────────────────────
        const lichTable = e.inPhase2 ? ANIM.lich_rage : ANIM.lich;
        const lichAnim  = lichTable[e.anim] ?? lichTable.idle;
        const lichSheet = Sprites.get(lichAnim.key);
        const LICH_SZ   = 280;
        ctx.save();
        ctx.translate(e.x, e.y);
        if (e.animFlipX) ctx.scale(-1, 1);
        if (lichSheet) {
          const frame = Math.min(Math.floor(e.animFrame), lichAnim.frames - 1);
          ctx.drawImage(lichSheet, frame * 100, 0, 100, 100,
            -LICH_SZ / 2, -LICH_SZ * 0.65, LICH_SZ, LICH_SZ);
          if (flashT > 0) {
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = flashT * 0.45;
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(-LICH_SZ / 2, -LICH_SZ * 0.65, LICH_SZ, LICH_SZ);
            ctx.globalCompositeOperation = 'source-over';
            ctx.globalAlpha = alpha;
          }
        } else {
          ctx.fillStyle = '#CC44FF'; this._circle(0, 0, e.size); ctx.fill();
        }
        ctx.restore();
        // Phase 2: crackling void aura
        if (e.inPhase2) {
          ctx.strokeStyle = '#CC44FF';
          ctx.lineWidth   = 2.5;
          this._circle(e.x, e.y, e.size + 8 + 4 * Math.sin(this._time * 7));
          ctx.stroke();
        }
      } else if (e.isBoss) {
        // ── Stone Golem — uses PRE-BAKED offscreen canvas, zero filter cost ──
        const bossAnim  = e.inPhase2 ? (ANIM.boss_rage[e.anim] ?? ANIM.boss_rage.idle)
                                     : (ANIM.boss[e.anim]      ?? ANIM.boss.idle);
        const bossSheet = Sprites.get(bossAnim.key);
        const BOSS_SZ   = 280;
        ctx.save();
        ctx.translate(e.x, e.y);
        if (e.animFlipX) ctx.scale(-1, 1);
        if (bossSheet) {
          const frame = Math.min(Math.floor(e.animFrame), bossAnim.frames - 1);
          ctx.drawImage(bossSheet, frame * 100, 0, 100, 100,
            -BOSS_SZ / 2, -BOSS_SZ * 0.65, BOSS_SZ, BOSS_SZ);
          // Lightweight hit-flash: white screen-blend rect (no ctx.filter)
          if (flashT > 0) {
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = flashT * 0.45;
            ctx.fillStyle   = '#FFFFFF';
            ctx.fillRect(-BOSS_SZ / 2, -BOSS_SZ * 0.65, BOSS_SZ, BOSS_SZ);
            ctx.globalCompositeOperation = 'source-over';
            ctx.globalAlpha = alpha;
          }
        } else {
          const s = e.size;
          ctx.beginPath();
          for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2 - Math.PI / 8;
            i === 0 ? ctx.moveTo(s * Math.cos(a), s * Math.sin(a))
                    : ctx.lineTo(s * Math.cos(a), s * Math.sin(a));
          }
          ctx.closePath(); ctx.fill();
        }
        ctx.restore();
        // Phase 2 aura ring
        if (e.inPhase2) {
          ctx.strokeStyle = '#FF2020';
          ctx.lineWidth   = 3;
          this._circle(e.x, e.y, e.size + 6 + 3 * Math.sin(this._time * 6));
          ctx.stroke();
        }
      } else if (e.type === 'SKELETON') {
        // ── Skeleton — uses PRE-BAKED bone-white canvas, zero filter cost ──
        const sklAnim  = ANIM.skeleton[e.anim] ?? ANIM.skeleton.idle;
        const sklSheet = Sprites.get(sklAnim.key);
        const SKL_SZ   = 118;
        ctx.save();
        ctx.translate(e.x, e.y);
        if (e.animFlipX) ctx.scale(-1, 1);
        if (sklSheet) {
          const frame = Math.min(Math.floor(e.animFrame), sklAnim.frames - 1);
          ctx.drawImage(sklSheet, frame * 100, 0, 100, 100,
            -SKL_SZ / 2, -SKL_SZ * 0.6, SKL_SZ, SKL_SZ);
          if (flashT > 0) {
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = flashT * 0.5;
            ctx.fillStyle   = '#FFFFFF';
            ctx.fillRect(-SKL_SZ / 2, -SKL_SZ * 0.6, SKL_SZ, SKL_SZ);
            ctx.globalCompositeOperation = 'source-over';
            ctx.globalAlpha = alpha;
          }
        } else {
          this._circle(0, 0, e.size); ctx.fill();
        }
        ctx.restore();
      } else if (e.type === 'FAST') {
        // Wraith — PRE-BAKED yellow-ghost orc sprite
        const wraithAnim  = ANIM.wraith[e.anim] ?? ANIM.wraith.idle;
        const wraithSheet = Sprites.get(wraithAnim.key);
        const WR_SZ = 120;
        ctx.save();
        ctx.translate(e.x, e.y);
        if (e.animFlipX) ctx.scale(-1, 1);
        if (wraithSheet) {
          const frame = Math.min(Math.floor(e.animFrame), wraithAnim.frames - 1);
          ctx.drawImage(wraithSheet, frame * 100, 0, 100, 100, -WR_SZ / 2, -WR_SZ * 0.6, WR_SZ, WR_SZ);
          if (flashT > 0) {
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = flashT * 0.5;
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(-WR_SZ / 2, -WR_SZ * 0.6, WR_SZ, WR_SZ);
            ctx.globalCompositeOperation = 'source-over';
            ctx.globalAlpha = alpha;
          }
        } else {
          ctx.fillStyle = CONFIG.C_FAST; this._circle(0, 0, e.size); ctx.fill();
        }
        ctx.restore();
        // Speed trail — flickering shadow behind wraith
        ctx.globalAlpha = alpha * 0.22;
        ctx.fillStyle = CONFIG.C_FAST;
        this._circle(e.x - Math.cos(e.facingAngle) * 18, e.y - Math.sin(e.facingAngle) * 18, e.size * 0.7);
        ctx.fill();
        ctx.globalAlpha = alpha;
      } else if (e.type === 'RANGED') {
        // Archer — PRE-BAKED icy-blue orc sprite
        const archAnim  = ANIM.archer[e.anim] ?? ANIM.archer.idle;
        const archSheet = Sprites.get(archAnim.key);
        const AR_SZ = 118;
        ctx.save();
        ctx.translate(e.x, e.y);
        if (e.animFlipX) ctx.scale(-1, 1);
        if (archSheet) {
          const frame = Math.min(Math.floor(e.animFrame), archAnim.frames - 1);
          ctx.drawImage(archSheet, frame * 100, 0, 100, 100, -AR_SZ / 2, -AR_SZ * 0.6, AR_SZ, AR_SZ);
          if (flashT > 0) {
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = flashT * 0.45;
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(-AR_SZ / 2, -AR_SZ * 0.6, AR_SZ, AR_SZ);
            ctx.globalCompositeOperation = 'source-over';
            ctx.globalAlpha = alpha;
          }
        } else {
          ctx.fillStyle = CONFIG.C_RANGED; this._circle(0, 0, e.size); ctx.fill();
        }
        ctx.restore();
      } else if (e.type === 'SUMMONER') {
        // ── Summoner — PRE-BAKED purple orc ──────────────────────────────
        const sumAnim  = ANIM.summoner[e.anim] ?? ANIM.summoner.idle;
        const sumSheet = Sprites.get(sumAnim.key);
        const SUM_SZ   = 130;
        ctx.save();
        ctx.translate(e.x, e.y);
        if (e.animFlipX) ctx.scale(-1, 1);
        if (sumSheet) {
          const frame = Math.min(Math.floor(e.animFrame), sumAnim.frames - 1);
          ctx.drawImage(sumSheet, frame * 100, 0, 100, 100,
            -SUM_SZ / 2, -SUM_SZ * 0.6, SUM_SZ, SUM_SZ);
          if (flashT > 0) {
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = flashT * 0.45;
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(-SUM_SZ / 2, -SUM_SZ * 0.6, SUM_SZ, SUM_SZ);
            ctx.globalCompositeOperation = 'source-over';
            ctx.globalAlpha = alpha;
          }
        } else {
          ctx.fillStyle = '#CC44FF'; this._circle(0, 0, e.size); ctx.fill();
        }
        ctx.restore();
        // Telegraph glow — brightens as summon cooldown approaches 0
        if (!e.dead && e._summonCooldown !== undefined) {
          const urgency = Math.max(0, 1 - e._summonCooldown / 2.5);
          if (urgency > 0) {
            ctx.save();
            ctx.globalAlpha = urgency * 0.55;
            ctx.strokeStyle = '#CC44FF';
            ctx.lineWidth   = 2 + urgency * 3;
            this._circle(e.x, e.y, e.size + 10 + urgency * 8);
            ctx.stroke();
            ctx.restore();
          }
        }
      } else if (e.type === 'HEALER') {
        // ── Healer Shaman — PRE-BAKED green orc ──────────────────────────
        const healAnim  = ANIM.healer[e.anim] ?? ANIM.healer.idle;
        const healSheet = Sprites.get(healAnim.key);
        const HEAL_SZ   = 130;
        ctx.save();
        ctx.translate(e.x, e.y);
        if (e.animFlipX) ctx.scale(-1, 1);
        if (healSheet) {
          const frame = Math.min(Math.floor(e.animFrame), healAnim.frames - 1);
          ctx.drawImage(healSheet, frame * 100, 0, 100, 100,
            -HEAL_SZ / 2, -HEAL_SZ * 0.6, HEAL_SZ, HEAL_SZ);
          if (flashT > 0) {
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = flashT * 0.45;
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(-HEAL_SZ / 2, -HEAL_SZ * 0.6, HEAL_SZ, HEAL_SZ);
            ctx.globalCompositeOperation = 'source-over';
            ctx.globalAlpha = alpha;
          }
        } else {
          ctx.fillStyle = '#50FF80'; this._circle(0, 0, e.size); ctx.fill();
        }
        ctx.restore();
        // Heal radius ring (pulsing green)
        if (!e.dead) {
          ctx.save();
          ctx.globalAlpha = 0.18 + 0.08 * Math.sin(this._time * 3);
          ctx.strokeStyle = '#50FF80';
          ctx.lineWidth   = 1.5;
          this._circle(e.x, e.y, e.typeDef?.healRadius ?? 115);
          ctx.stroke();
          ctx.restore();
        }
      } else if (e.type === 'GRUNT') {
        const orcCfg   = ANIM.orc[e.anim] ?? ANIM.orc.idle;
        const orcSheet = Sprites.get(orcCfg.key);
        const DRAW_SZ  = 148;
        ctx.save();
        ctx.translate(e.x, e.y);
        if (e.animFlipX) ctx.scale(-1, 1);
        if (orcSheet) {
          const frame = Math.min(Math.floor(e.animFrame), orcCfg.frames - 1);
          ctx.drawImage(orcSheet, frame * 100, 0, 100, 100,
            -DRAW_SZ / 2, -DRAW_SZ * 0.6, DRAW_SZ, DRAW_SZ);
          if (flashT > 0) {
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = flashT * 0.45;
            ctx.fillStyle   = '#FFFFFF';
            ctx.fillRect(-DRAW_SZ / 2, -DRAW_SZ * 0.6, DRAW_SZ, DRAW_SZ);
            ctx.globalCompositeOperation = 'source-over';
            ctx.globalAlpha = alpha;
          }
        } else {
          this._circle(0, 0, e.size); ctx.fill();
        }
        ctx.restore();
      } else if (e.type === 'SHIELDED') {
        // Guardian — PRE-BAKED steel-grey orc sprite
        const guardAnim  = ANIM.guardian[e.anim] ?? ANIM.guardian.idle;
        const guardSheet = Sprites.get(guardAnim.key);
        const GD_SZ = 148;
        ctx.save();
        ctx.translate(e.x, e.y);
        if (e.animFlipX) ctx.scale(-1, 1);
        if (guardSheet) {
          const frame = Math.min(Math.floor(e.animFrame), guardAnim.frames - 1);
          ctx.drawImage(guardSheet, frame * 100, 0, 100, 100, -GD_SZ / 2, -GD_SZ * 0.6, GD_SZ, GD_SZ);
          if (flashT > 0) {
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = flashT * 0.45;
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(-GD_SZ / 2, -GD_SZ * 0.6, GD_SZ, GD_SZ);
            ctx.globalCompositeOperation = 'source-over';
            ctx.globalAlpha = alpha;
          }
        } else {
          ctx.fillStyle = '#AAAAFF'; this._circle(0, 0, e.size); ctx.fill();
        }
        ctx.restore();
      } else if (e.type === 'MIRROR') {
        // Mirror Knight — PRE-BAKED silver-reflective orc
        const mCfg   = ANIM.mirror[e.anim] ?? ANIM.mirror.idle;
        const mSheet = Sprites.get(mCfg.key);
        const MR_SZ  = 148;
        ctx.save();
        ctx.translate(e.x, e.y);
        if (e.animFlipX) ctx.scale(-1, 1);
        if (mSheet) {
          const frame = Math.min(Math.floor(e.animFrame), mCfg.frames - 1);
          ctx.drawImage(mSheet, frame * 100, 0, 100, 100, -MR_SZ / 2, -MR_SZ * 0.6, MR_SZ, MR_SZ);
          if (flashT > 0) {
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = flashT * 0.6;
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(-MR_SZ / 2, -MR_SZ * 0.6, MR_SZ, MR_SZ);
            ctx.globalCompositeOperation = 'source-over';
            ctx.globalAlpha = alpha;
          }
        } else {
          ctx.fillStyle = '#EEEECC'; this._circle(0, 0, e.size); ctx.fill();
        }
        ctx.restore();
        // Reflective shimmer ring
        if (!e.dead) {
          ctx.save();
          ctx.globalAlpha = 0.4 + 0.25 * Math.sin(this._time * 8);
          ctx.strokeStyle = '#E8E8FF';
          ctx.lineWidth   = 2;
          this._circle(e.x, e.y, e.size + 8);
          ctx.stroke();
          ctx.restore();
        }
      } else if (e.type === 'SPELLCASTER') {
        // Void Hexer — PRE-BAKED cerulean blue orc
        const hCfg   = ANIM.hexer[e.anim] ?? ANIM.hexer.idle;
        const hSheet = Sprites.get(hCfg.key);
        const HX_SZ  = 130;
        ctx.save();
        ctx.translate(e.x, e.y);
        if (e.animFlipX) ctx.scale(-1, 1);
        if (hSheet) {
          const frame = Math.min(Math.floor(e.animFrame), hCfg.frames - 1);
          ctx.drawImage(hSheet, frame * 100, 0, 100, 100, -HX_SZ / 2, -HX_SZ * 0.6, HX_SZ, HX_SZ);
          if (flashT > 0) {
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = flashT * 0.45;
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(-HX_SZ / 2, -HX_SZ * 0.6, HX_SZ, HX_SZ);
            ctx.globalCompositeOperation = 'source-over';
            ctx.globalAlpha = alpha;
          }
        } else {
          ctx.fillStyle = '#44AAFF'; this._circle(0, 0, e.size); ctx.fill();
        }
        ctx.restore();
      } else if (e.type === 'BERSERKER_ENEMY') {
        // Blood Berserker — PRE-BAKED red-orange rage orc
        const bCfg   = ANIM.berserker[e.anim] ?? ANIM.berserker.idle;
        const bSheet = Sprites.get(bCfg.key);
        const BS_SZ  = 148;
        ctx.save();
        ctx.translate(e.x, e.y);
        if (e.animFlipX) ctx.scale(-1, 1);
        if (bSheet) {
          const frame = Math.min(Math.floor(e.animFrame), bCfg.frames - 1);
          ctx.drawImage(bSheet, frame * 100, 0, 100, 100, -BS_SZ / 2, -BS_SZ * 0.6, BS_SZ, BS_SZ);
          if (flashT > 0) {
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = flashT * 0.5;
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(-BS_SZ / 2, -BS_SZ * 0.6, BS_SZ, BS_SZ);
            ctx.globalCompositeOperation = 'source-over';
            ctx.globalAlpha = alpha;
          }
        } else {
          ctx.fillStyle = '#FF3000'; this._circle(0, 0, e.size); ctx.fill();
        }
        ctx.restore();
        // Berserk aura when triggered
        if (e._berserkTriggered && !e.dead) {
          ctx.save();
          ctx.globalAlpha = 0.35 + 0.2 * Math.abs(Math.sin(this._time * 12));
          ctx.strokeStyle = '#FF4400';
          ctx.lineWidth   = 3;
          this._circle(e.x, e.y, e.size + 7 + 3 * Math.abs(Math.sin(this._time * 9)));
          ctx.stroke();
          ctx.restore();
        }
      } else if (e.type === 'THIEF') {
        // Crypt Thief — PRE-BAKED dark charcoal orc
        const tCfg   = ANIM.thief[e.anim] ?? ANIM.thief.idle;
        const tSheet = Sprites.get(tCfg.key);
        const TH_SZ  = 120;
        ctx.save();
        ctx.translate(e.x, e.y);
        if (e.animFlipX) ctx.scale(-1, 1);
        if (tSheet) {
          const frame = Math.min(Math.floor(e.animFrame), tCfg.frames - 1);
          ctx.drawImage(tSheet, frame * 100, 0, 100, 100, -TH_SZ / 2, -TH_SZ * 0.6, TH_SZ, TH_SZ);
          if (flashT > 0) {
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = flashT * 0.4;
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(-TH_SZ / 2, -TH_SZ * 0.6, TH_SZ, TH_SZ);
            ctx.globalCompositeOperation = 'source-over';
            ctx.globalAlpha = alpha;
          }
        } else {
          ctx.fillStyle = '#446644'; this._circle(0, 0, e.size); ctx.fill();
        }
        ctx.restore();
      } else if (e.type === 'PHASE') {
        // Phase Wraith — PRE-BAKED translucent cyan orc; extra ghostly while phasing
        const pCfg   = ANIM.phase[e.anim] ?? ANIM.phase.idle;
        const pSheet = Sprites.get(pCfg.key);
        const PH_SZ  = 120;
        ctx.save();
        ctx.translate(e.x, e.y);
        if (e.animFlipX) ctx.scale(-1, 1);
        if (e._isPhasing) ctx.globalAlpha = alpha * 0.35;
        if (pSheet) {
          const frame = Math.min(Math.floor(e.animFrame), pCfg.frames - 1);
          ctx.drawImage(pSheet, frame * 100, 0, 100, 100, -PH_SZ / 2, -PH_SZ * 0.6, PH_SZ, PH_SZ);
          if (flashT > 0 && !e._isPhasing) {
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = flashT * 0.4;
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(-PH_SZ / 2, -PH_SZ * 0.6, PH_SZ, PH_SZ);
            ctx.globalCompositeOperation = 'source-over';
          }
        } else {
          ctx.fillStyle = '#00FFCC'; this._circle(0, 0, e.size); ctx.fill();
        }
        ctx.restore();
        // Phase shimmer
        if (e._isPhasing && !e.dead) {
          ctx.save();
          ctx.globalAlpha = 0.25 + 0.15 * Math.sin(this._time * 15);
          ctx.strokeStyle = '#00FFCC';
          ctx.lineWidth   = 1.5;
          this._circle(e.x, e.y, e.size + 10 + 5 * Math.sin(this._time * 12));
          ctx.stroke();
          ctx.restore();
        }
      } else {
        this._circle(e.x, e.y, e.size);
        ctx.fill();
      }

      // ── Shield arc (Crypt Guardian) ───────────────────────────────────────
      if (e._shieldHp > 0 && !e.dead) {
        const shieldMax  = e.typeDef?.shieldHp || 3;
        const shieldFrac = e._shieldHp / shieldMax;
        const sa = e.facingAngle - 0.95, ea = e.facingAngle + 0.95;
        ctx.save();
        ctx.globalAlpha = 0.75 * shieldFrac;
        ctx.strokeStyle = `hsl(220,100%,${55 + 15 * Math.sin(this._time * 9)}%)`;
        ctx.lineWidth   = 5;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.size + 11, sa, ea);
        ctx.stroke();
        // Pip dots for remaining shield charges
        for (let si = 0; si < e._shieldHp; si++) {
          const a = e.facingAngle - 0.35 + si * 0.35;
          ctx.fillStyle = '#80BBFF';
          this._circle(e.x + Math.cos(a) * (e.size + 14), e.y + Math.sin(a) * (e.size + 14), 3);
          ctx.fill();
        }
        ctx.restore();
      }

      // ── Elite ring ───────────────────────────────────────────────────────
      if (e.isElite && !e.dead) {
        const eliteCol = e.type === 'SKELETON' ? '#A0E8FF'
                       : e.type === 'FAST'     ? '#FF80FF' : '#FFD040';
        const ring = e.size + 9 + 2.5 * Math.sin(this._time * 5.5);
        ctx.save();
        ctx.globalAlpha = 0.85;
        ctx.strokeStyle = eliteCol;
        ctx.lineWidth   = 2.5;
        this._circle(e.x, e.y, ring);
        ctx.stroke();
        // ★ crown
        ctx.font      = '13px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = eliteCol;
        ctx.fillText('★', e.x, e.y - e.size - 10);
        ctx.restore();
      }

      if (!e.dead && e.hp < e.maxHp) {
        const bw = e.size * 2.8, bh = 4;
        const bx = e.x - bw / 2, by = e.y - e.size - 10;
        const pct = e.hp / e.maxHp;
        ctx.fillStyle = CONFIG.C_HP_BG;
        ctx.fillRect(bx, by, bw, bh);
        ctx.fillStyle = pct > 0.5 ? '#50D050' : pct > 0.25 ? '#D0A030' : CONFIG.C_HP_BAR;
        ctx.fillRect(bx, by, bw * pct, bh);
        // Burn bar overlay
        if (e._burnTimer > 0) {
          ctx.save();
          ctx.globalAlpha = 0.7;
          ctx.fillStyle   = '#FF6020';
          ctx.fillRect(bx, by - 4, bw * Math.min(1, e._burnTimer / 3), 3);
          ctx.restore();
        }
      }

      // ── OSRS-style overhead prayer/special indicator ─────────────────────
      if (!e.dead) {
        const yOff = e.y - e.size - 22;
        // Immune phase (adds phase): gold shield icon + IMMUNE text
        if (e._addsPhaseImmune) {
          ctx.save();
          ctx.textAlign = 'center';
          ctx.font = this._f(11);
          const pulse = 0.7 + 0.3 * Math.sin(this._time * 8);
          ctx.globalAlpha = pulse;
          ctx.fillStyle = '#FFD040';
          ctx.fillText('🛡 IMMUNE', e.x, yOff);
          ctx.globalAlpha = alpha;
          ctx.restore();
        }
        // Special attack incoming (OSRS "skull" overhead)
        if (e._specialWarning > 0) {
          ctx.save();
          ctx.textAlign = 'center';
          ctx.font = this._f(13);
          const flash = e._specialWarning % 0.25 < 0.125;
          ctx.fillStyle = flash ? '#FF2020' : '#FF8020';
          const icon = e._specialType === 'BOULDER' ? '🪨' :
                       e._specialType === 'CAGE'    ? '💀' :
                       e._specialType === 'BARRAGE' ? '⚡' : '⚠';
          ctx.fillText(icon, e.x, yOff - (e._addsPhaseImmune ? 16 : 0));
          ctx.restore();
        }
        // Melee/ranged overhead icon (like OSRS protect prayer indicator on enemies)
        if (e.isBoss && e.state === 'TELEGRAPHING') {
          ctx.save();
          ctx.textAlign = 'center';
          ctx.font = this._f(14);
          const atkIcon = e.projectileSpeed > 0 ? '🏹' : '⚔';
          ctx.fillStyle = '#FFFFFF';
          ctx.globalAlpha = 0.9;
          ctx.fillText(atkIcon, e.x, yOff - 16);
          ctx.restore();
        }
      }

      if (e.type === 'RANGED' && !e.dead) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(
          e.x + Math.cos(e.facingAngle) * (e.size + 3),
          e.y + Math.sin(e.facingAngle) * (e.size + 3),
          2.5, 0, Math.PI * 2
        );
        ctx.fill();
      }

      ctx.restore();
    }
  }

  // ── Player ─────────────────────────────────────────────────────────────────
  drawPlayer(player) {
    if (player.dead) return;
    const { ctx } = this;
    const { x, y, size, facing } = player;
    const wpn = player.activeWeapon;

    // Invuln blink
    if (player.isInvuln && Math.floor(this._time * 14) % 2 === 0) return;

    // ── Attack arc / beam overlay (world-space, drawn before the sprite) ────
    if (player.attackAnimTimer > 0) {
      const prog = player.attackAnimTimer / CONFIG.ATTACK_ANIM_DUR;
      ctx.save();
      switch (wpn.style ?? 'SWEEP') {
        case 'SWEEP':
          ctx.globalAlpha = prog * 0.40;
          ctx.fillStyle   = CONFIG.C_PLAYER;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.arc(x, y, wpn.range, facing - wpn.arc, facing + wpn.arc);
          ctx.closePath();
          ctx.fill();
          break;
        case 'STAB': {
          const stabLen = wpn.range * (0.4 + prog * 0.6);
          ctx.globalAlpha = prog * 0.85;
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth   = 3 * prog;
          ctx.beginPath();
          ctx.moveTo(x + Math.cos(facing) * size, y + Math.sin(facing) * size);
          ctx.lineTo(x + Math.cos(facing) * stabLen, y + Math.sin(facing) * stabLen);
          ctx.stroke();
          break;
        }
        case 'CLEAVE':
          ctx.globalAlpha = prog * 0.50;
          ctx.fillStyle   = CONFIG.C_ACCENT_2;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.arc(x, y, wpn.range, facing - wpn.arc, facing + wpn.arc);
          ctx.closePath();
          ctx.fill();
          ctx.globalAlpha = prog * 0.70;
          ctx.strokeStyle = CONFIG.C_ACCENT_2;
          ctx.lineWidth   = 3;
          ctx.beginPath();
          ctx.arc(x, y, wpn.range, facing - wpn.arc, facing + wpn.arc);
          ctx.stroke();
          break;
        case 'BOLT':
          ctx.globalAlpha = prog * 0.6;
          ctx.strokeStyle = '#80CCFF';
          ctx.lineWidth   = 4 * prog;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + Math.cos(facing) * 60, y + Math.sin(facing) * 60);
          ctx.stroke();
          break;
      }
      ctx.restore();
    }

    // ── Sprite drawing ────────────────────────────────────────────────────────
    const animCfg = ANIM.player[player.anim] ?? ANIM.player.idle;
    const sheet   = Sprites.get(animCfg.key);
    const DRAW_SZ = 158;  // visual size in pixels (sprite is 100×100)

    // Dash ghost — blue afterimage behind the player
    if (player.isDashing && sheet) {
      const frame = Math.min(Math.floor(player.animFrame), animCfg.frames - 1);
      ctx.save();
      ctx.globalAlpha = 0.28;
      ctx.translate(x - player._dashVx * 0.04, y - player._dashVy * 0.04);
      if (player.animFlipX) ctx.scale(-1, 1);
      ctx.filter = 'brightness(3) saturate(0) hue-rotate(200deg)';
      ctx.drawImage(sheet, frame * 100, 0, 100, 100, -DRAW_SZ / 2, -DRAW_SZ * 0.6, DRAW_SZ, DRAW_SZ);
      ctx.filter = 'none';
      ctx.restore();
    }

    ctx.save();
    if (sheet) {
      const frame = Math.min(Math.floor(player.animFrame), animCfg.frames - 1);
      ctx.translate(x, y);
      if (player.animFlipX) ctx.scale(-1, 1);
      // Hurt / attack flash via brightness filter
      if (player.flashTimer > 0) {
        ctx.filter = `brightness(${1 + (player.flashTimer / 0.22) * 2.5}) saturate(0.4) sepia(1) hue-rotate(-20deg)`;
      }
      ctx.drawImage(sheet, frame * 100, 0, 100, 100,
        -DRAW_SZ / 2, -DRAW_SZ * 0.6, DRAW_SZ, DRAW_SZ);
      ctx.filter = 'none';
    } else {
      // Fallback: glowing circle
      this._glow(player.flashTimer > 0 ? '#FF4040' : CONFIG.C_PLAYER,
                 player.flashTimer > 0 ? 22 : 18);
      ctx.fillStyle = player.flashTimer > 0
        ? `rgba(255,80,80,${player.flashTimer / 0.22})` : CONFIG.C_PLAYER;
      this._circle(x, y, size);
      ctx.fill();
      this._noGlow();
    }
    ctx.restore();

    // ── Attack effect sprite overlay (from split-effect sheets) ────────────
    if (player.attackAnimTimer > 0 && player.anim.startsWith('attack')) {
      const fxKey = player.anim === 'attack1' ? 'sol_atk1_fx' :
                    player.anim === 'attack2' ? 'sol_atk2_fx' :
                    player.anim === 'attack3' ? 'sol_atk3_fx' : null;
      const fxSheet = fxKey ? Sprites.get(fxKey) : null;
      if (fxSheet) {
        const fxCfg = ANIM.player[player.anim];
        const frame = Math.min(Math.floor(player.animFrame), (fxCfg?.frames ?? 6) - 1);
        ctx.save();
        ctx.globalAlpha = (player.attackAnimTimer / CONFIG.ATTACK_ANIM_DUR) * 0.9;
        ctx.translate(x, y);
        if (player.animFlipX) ctx.scale(-1, 1);
        ctx.drawImage(fxSheet, frame * 100, 0, 100, 100,
          -DRAW_SZ / 2, -DRAW_SZ * 0.6, DRAW_SZ, DRAW_SZ);
        ctx.restore();
      }
    }

    // Facing indicator dot (always drawn, helps aim feedback)
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    const dotDist = size + 10;
    ctx.beginPath();
    ctx.arc(x + Math.cos(facing) * dotDist, y + Math.sin(facing) * dotDist, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // ── HP bar above player ────────────────────────────────────────────────
    const hpFrac = Math.max(0, player.hp / player.maxHp);
    const hpBarW = 44, hpBarH = 5;
    const hpBarX = x - hpBarW / 2;
    const hpBarY = y - 88;   // above the sprite top
    ctx.save();
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(hpBarX - 1, hpBarY - 1, hpBarW + 2, hpBarH + 2);
    ctx.fillStyle = hpFrac > 0.5 ? '#50D050' : hpFrac > 0.25 ? '#D0A030' : '#FF3020';
    ctx.fillRect(hpBarX, hpBarY, hpBarW * hpFrac, hpBarH);
    // Invuln = cyan tint
    if (player.isInvuln) {
      ctx.globalAlpha = 0.4;
      ctx.fillStyle = '#44CCFF';
      ctx.fillRect(hpBarX, hpBarY, hpBarW, hpBarH);
    }
    ctx.restore();
  }

  // ── FX ─────────────────────────────────────────────────────────────────────
  drawWorldFX(fx) {
    const { ctx } = this;

    // Boss stomp ground cracks
    for (const s of fx.stomps) {
      ctx.save();
      ctx.globalAlpha = s.life * 0.85;
      this._glow('#FF6010', 8);
      ctx.strokeStyle = '#FF6010';
      for (const c of s.cracks) {
        const progress = 1 - s.life * 0.5; // cracks grow as life fades
        const drawLen  = c.len * Math.min(1, progress * 2.5);
        ctx.lineWidth  = 1.5 + s.life * 1.5;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(
          s.x + Math.cos(c.a) * drawLen,
          s.y + Math.sin(c.a) * drawLen
        );
        ctx.stroke();
      }
      // Central burst dot
      ctx.fillStyle = `rgba(255,100,20,${s.life * 0.6})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 8 * s.life, 0, Math.PI * 2);
      ctx.fill();
      this._noGlow();
      ctx.restore();
    }

    // Shockwave rings (world-space)
    for (const s of fx.shockwaves) {
      ctx.save();
      ctx.globalAlpha = s.life * 0.75;
      this._glow('#80CCFF', 18);
      ctx.strokeStyle = '#80CCFF';
      ctx.lineWidth   = 3 + s.life * 2;
      this._circle(s.x, s.y, s.r);
      ctx.stroke();
      // Inner ring
      ctx.globalAlpha = s.life * 0.30;
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth   = 1;
      this._circle(s.x, s.y, s.r * 0.75);
      ctx.stroke();
      this._noGlow();
      ctx.restore();
    }

    // Particles
    for (const p of fx.particles) {
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
      ctx.fillStyle   = p.color;
      ctx.fillRect(p.x - p.r / 2, p.y - p.r / 2, p.r, p.r);
    }
    ctx.globalAlpha = 1;

    // Floating damage numbers
    ctx.textAlign = 'center';
    for (const p of fx.pops) {
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
      ctx.font        = this._f(p.big ? 30 : 20);
      ctx.fillStyle   = p.big ? CONFIG.C_ACCENT_2 : CONFIG.C_HUD;
      ctx.fillText(p.text, p.x, p.y);
    }
    ctx.globalAlpha = 1;
  }

  drawScreenFX(fx) {
    const a = fx.flashAlpha;
    if (a <= 0) return;
    const { ctx, canvas } = this;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle   = fx.flashColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
  }

  // ── Danger vignette (low HP) ───────────────────────────────────────────────
  drawVignette(player) {
    if (!player) return;
    const hpFrac = player.hp / player.maxHp;
    if (hpFrac >= 0.65) return;
    const { ctx, canvas } = this;
    const intensity = (0.65 - hpFrac) / 0.65;          // 0→1 as HP drops
    const pulse     = 0.5 + 0.5 * Math.sin(this._time * (2.5 + intensity * 5));
    const alpha     = intensity * 0.62 * (0.65 + 0.35 * pulse);
    const cx = canvas.width / 2, cy = canvas.height / 2;
    const innerR = Math.min(canvas.width, canvas.height) * (0.20 + intensity * 0.10);
    const outerR = Math.max(canvas.width, canvas.height) * 0.8;
    const grad = ctx.createRadialGradient(cx, cy, innerR, cx, cy, outerR);
    grad.addColorStop(0, 'rgba(140,0,0,0)');
    grad.addColorStop(1, `rgba(200,0,0,${alpha})`);
    ctx.save();
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
  }

  // ── HUD ────────────────────────────────────────────────────────────────────
  drawHUD(player, waveNum, enemyCount, notifications, combo, waveModifier, lives = 3) {
    const { ctx, canvas } = this;
    const cx = canvas.width / 2;

    // ── HP bar (top-left) — font-scale aware ─────────────────────────────────
    const _fs  = this.fontScale;
    const barW = Math.round(180 * Math.min(1.2, _fs)), barH = 14;
    const bx = 20, by = Math.round(16 * _fs);
    const pct = Math.max(0, player.hp / player.maxHp);
    ctx.fillStyle = CONFIG.C_HP_BG;
    ctx.fillRect(bx, by, barW, barH);
    ctx.fillStyle = pct > 0.5 ? '#50D050' : pct > 0.25 ? '#D0A030' : CONFIG.C_HP_BAR;
    ctx.fillRect(bx, by, barW * pct, barH);
    ctx.strokeStyle = '#554466'; ctx.lineWidth = 1;
    ctx.strokeRect(bx, by, barW, barH);

    ctx.textAlign = 'left';
    ctx.font      = this._f(16);
    ctx.fillStyle = CONFIG.C_HUD_DIM;
    ctx.fillText(`HP  ${player.hp} / ${player.maxHp}`, bx, by + barH + 16);

    // ── XP progress bar ────────────────────────────────────────────────────
    const xpFrac   = Math.min(1, player.xpPool / Math.max(1, player.xpToNext));
    const xpPulse  = xpFrac > 0.85 ? (0.7 + 0.3 * Math.sin(this._time * 10)) : 1;
    const xpY      = by + barH + 28;
    ctx.fillStyle  = '#1a0a2a';
    ctx.fillRect(bx, xpY, barW, 5);
    ctx.fillStyle  = xpFrac > 0.85 ? `rgba(100,255,160,${xpPulse})` : '#3a8a60';
    ctx.fillRect(bx, xpY, barW * xpFrac, 5);
    ctx.font       = this._f(11);
    ctx.fillStyle  = CONFIG.C_HUD_DIM;
    ctx.fillText(`LVL ${player.level}`, bx, xpY + 14);
    ctx.textAlign  = 'right';
    ctx.fillStyle  = xpFrac > 0.85 ? '#60FFA0' : '#443355';
    ctx.fillText(xpFrac > 0.85 ? 'PERK READY' : `${player.xpPool}/${player.xpToNext} XP`,
      bx + barW, xpY + 14);
    ctx.textAlign  = 'left';

    // Armor info — truncate name to avoid cutoff
    const aRarity  = CONFIG.RARITY[player.armor.rarity]?.color ?? '#aaa';
    ctx.font       = this._f(12);
    ctx.fillStyle  = aRarity;
    const armLabel = `⛨ ${player.armor.name}`;
    ctx.fillText(armLabel, bx, by + barH + 48);

    // Active weapon name — truncated
    const wRarity  = CONFIG.RARITY[player.activeWeapon?.rarity]?.color ?? '#aaa';
    ctx.fillStyle  = wRarity;
    const wpnLabel = `⚔ ${player.activeWeapon?.name ?? '—'}`;
    ctx.fillText(wpnLabel, bx, by + barH + 62);

    // ── Lives (hearts, below weapon label) ──────────────────────────────────
    ctx.font       = this._f(14);
    ctx.textAlign  = 'left';
    let livesStr   = '';
    for (let i = 0; i < 3; i++) livesStr += i < lives ? '❤ ' : '♡ ';
    ctx.fillStyle  = lives > 1 ? '#FF4466' : '#FF8800';
    if (lives === 0) ctx.fillStyle = '#444444';
    ctx.fillText(livesStr.trim(), bx, by + barH + 78);

    // ── Wave info (top-center) ────────────────────────────────────────────────
    ctx.textAlign = 'center';
    ctx.font      = this._f(20);
    ctx.fillStyle = CONFIG.C_HUD;
    // All top HUD positions scaled with font so elements don't overlap at large sizes
    const fs = this.fontScale;
    ctx.fillText(`WAVE  ${waveNum} / ${TOTAL_WAVES}`, cx, Math.round(28 * fs));
    ctx.font      = this._f(16);
    ctx.fillStyle = enemyCount > 0 ? CONFIG.C_DANGER : '#50D050';
    ctx.fillText(enemyCount > 0 ? `${enemyCount} enemies remain` : 'Clear!', cx, Math.round(48 * fs));

    // Wave modifier badge
    if (waveModifier) {
      const badgeY = Math.round(54 * fs);
      const badgeW = 160, badgeH = 18;
      const bx2    = cx - badgeW / 2;
      ctx.fillStyle = `${waveModifier.color}22`;
      ctx.fillRect(bx2, badgeY, badgeW, badgeH);
      ctx.strokeStyle = waveModifier.color;
      ctx.lineWidth   = 1;
      ctx.strokeRect(bx2, badgeY, badgeW, badgeH);
      ctx.font      = this._f(12);
      ctx.fillStyle = waveModifier.color;
      ctx.fillText(`${waveModifier.label}  —  ${waveModifier.desc}`, cx, badgeY + 13);
    }

    // ── Gold / Shards / XP (top-right) ───────────────────────────────────────
    ctx.textAlign = 'right';
    ctx.font      = this._f(20);
    ctx.fillStyle = CONFIG.C_GOLD;
    ctx.fillText(`⚙ ${player.gold}`, canvas.width - 16, Math.round(28 * fs));
    ctx.font      = this._f(11);
    ctx.fillStyle = '#664400';
    ctx.fillText('GOLD', canvas.width - 16, Math.round(40 * fs));
    ctx.font      = this._f(18);
    ctx.fillStyle = '#88FFFF';
    ctx.fillText(`◆ ${player.shards}`, canvas.width - 16, Math.round(56 * fs));
    ctx.font      = this._f(11);
    ctx.fillStyle = '#336666';
    ctx.fillText('SHARDS  (forge)', canvas.width - 16, Math.round(68 * fs));
    ctx.font      = this._f(13);
    ctx.fillStyle = CONFIG.C_HUD_DIM;
    ctx.fillText(`XP  ${player.xp}`, canvas.width - 16, Math.round(84 * fs));

    // ── Dash cooldown (small bar above weapon slots) ──────────────────────────
    this._drawDashBar(player);

    // ── Weapon slots (bottom-center) ──────────────────────────────────────────
    this._drawWeaponSlots(player);

    // ── Artifact cooldowns ────────────────────────────────────────────────────
    this._drawArtifact2Bar(player);
    this._drawArtifactBar(player);

    // ── Kill-streak combo ─────────────────────────────────────────────────────
    if (combo) this._drawCombo(combo);

    // ── Notifications ─────────────────────────────────────────────────────────
    if (notifications?.length > 0) {
      ctx.textAlign = 'center';
      const startY = canvas.height - 130;
      for (let i = 0; i < Math.min(notifications.length, 3); i++) {
        const n   = notifications[notifications.length - 1 - i];
        const age = n.age / n.maxAge;
        ctx.globalAlpha = age > 0.8 ? 1 : age / 0.8;
        ctx.font        = this._f(16);
        ctx.fillStyle   = CONFIG.RARITY[n.rarity]?.color ?? CONFIG.C_HUD;
        ctx.fillText(n.text, cx, startY - i * 22);
      }
      ctx.globalAlpha = 1;
    }
  }

  _drawDashBar(player) {
    const { ctx, canvas } = this;
    const ready = player.dashCooldown <= 0;
    const frac  = ready ? 1 : 1 - (player.dashCooldown / player.dashMaxCool);
    const barW  = 72, barH = 5;
    const bx    = canvas.width / 2 - barW / 2;
    const by    = canvas.height - 148;

    ctx.save();
    ctx.fillStyle = '#0e0a1a';
    ctx.fillRect(bx, by, barW, barH);
    const dashCol = ready
      ? (Math.floor(this._time * 3) % 2 === 0 ? '#60A0FF' : '#3070CC')
      : '#223388';
    ctx.fillStyle = dashCol;
    ctx.fillRect(bx, by, barW * Math.min(1, frac), barH);
    ctx.strokeStyle = ready ? '#60A0FF' : '#221144';
    ctx.lineWidth   = 1;
    ctx.strokeRect(bx, by, barW, barH);
    ctx.textAlign  = 'center';
    ctx.font       = this._f(10);
    ctx.fillStyle  = ready ? '#60A0FF' : CONFIG.C_HUD_DIM;
    ctx.fillText(ready ? 'DASH  READY' : `DASH  ${player.dashCooldown.toFixed(1)}s`, canvas.width / 2, by - 3);
    ctx.font       = this._f(9);
    ctx.fillStyle  = '#443355';
    ctx.fillText('[SHIFT]', canvas.width / 2, by + barH + 10);
    ctx.restore();
  }

  _drawWeaponSlots(player) {
    const { ctx, canvas } = this;
    const slotW = 52, slotH = 52, gap = 12;
    const totalW = slotW * 2 + gap;
    const startX = (canvas.width - totalW) / 2;
    const slotY  = canvas.height - slotH - 22;

    for (let i = 0; i < 2; i++) {
      const sx    = startX + i * (slotW + gap);
      const wpn   = i === 0 ? player.weapon : player.weapon2;
      const isAct = player.activeSlot === i;

      ctx.save();
      // Slot background
      ctx.fillStyle = isAct ? 'rgba(90,200,255,0.12)' : 'rgba(0,0,0,0.40)';
      ctx.fillRect(sx, slotY, slotW, slotH);

      // Border
      if (isAct) {
        this._glow(CONFIG.C_ACCENT, 10);
        ctx.strokeStyle = CONFIG.C_ACCENT;
        ctx.lineWidth   = 2;
      } else {
        ctx.strokeStyle = '#443355';
        ctx.lineWidth   = 1;
      }
      ctx.strokeRect(sx, slotY, slotW, slotH);
      this._noGlow();

      if (wpn) {
        // Weapon icon sprite
        const icon = Sprites.get(weaponIconKey(wpn.type));
        if (icon) {
          const pad = 9;
          ctx.drawImage(icon, sx + pad, slotY + pad, slotW - pad * 2, slotH - pad * 2);
        } else {
          // Fallback: weapon initial
          ctx.textAlign  = 'center';
          ctx.font       = this._f(22);
          const rc       = CONFIG.RARITY[wpn.rarity]?.color ?? '#aaa';
          ctx.fillStyle  = isAct ? rc : 'rgba(180,160,200,0.5)';
          ctx.fillText(wpn.type[0], sx + slotW / 2, slotY + slotH / 2 + 8);
        }

        // Rarity pip + enchantment dots
        const rarCol = CONFIG.RARITY[wpn.rarity]?.color ?? '#aaa';
        ctx.fillStyle = rarCol;
        ctx.fillRect(sx + 4, slotY + slotH - 5, slotW - 8, 3);
        // Tiny diamond per enchantment
        const encs = wpn.enchantments || [];
        for (let ei = 0; ei < encs.length; ei++) {
          const ex = sx + 8 + ei * 10;
          const ey = slotY + slotH - 12;
          ctx.fillStyle = encs[ei].color ?? '#fff';
          ctx.beginPath();
          ctx.moveTo(ex, ey - 4); ctx.lineTo(ex + 4, ey);
          ctx.lineTo(ex, ey + 4); ctx.lineTo(ex - 4, ey);
          ctx.closePath(); ctx.fill();
        }

        // Weapon name below slot
        ctx.textAlign  = 'center';
        ctx.font       = this._f(11);
        ctx.fillStyle  = isAct ? CONFIG.C_HUD : CONFIG.C_HUD_DIM;
        ctx.fillText(wpn.name, sx + slotW / 2, slotY + slotH + 13);

        // Weapon class label (SWORD, DAGGER, AXE, STAFF / RANGED)
        const classLabel = wpn.style === 'BOLT' ? '✦ RANGED' :
                           wpn.style === 'STAB' ? '🗡 DAGGER' :
                           wpn.style === 'CLEAVE' ? '🪓 AXE' : '⚔ SWORD';
        ctx.font       = this._f(9);
        ctx.fillStyle  = isAct ? CONFIG.C_ACCENT : '#443355';
        ctx.fillText(classLabel, sx + slotW / 2, slotY + slotH + 24);
      } else {
        // Empty slot
        ctx.textAlign  = 'center';
        ctx.font       = this._f(11);
        ctx.fillStyle  = '#332244';
        ctx.fillText('empty', sx + slotW / 2, slotY + slotH / 2 + 5);
      }

      // Slot number
      ctx.textAlign  = 'left';
      ctx.font       = this._f(11);
      ctx.fillStyle  = isAct ? CONFIG.C_ACCENT : '#443355';
      ctx.fillText(`${i + 1}`, sx + 4, slotY + 13);

      // Attack cooldown bar on active slot
      if (isAct) {
        const cdFrac = 1 - (player.attackTimer / Math.max(0.01, player.attackCooldown));
        ctx.fillStyle = '#221133';
        ctx.fillRect(sx, slotY + slotH + 1, slotW, 3);
        ctx.fillStyle = CONFIG.C_ACCENT;
        ctx.fillRect(sx, slotY + slotH + 1, slotW * Math.min(1, cdFrac), 3);
      }

      ctx.restore();
    }

    // Q hint + weapon count
    ctx.textAlign  = 'center';
    ctx.font       = this._f(11);
    ctx.fillStyle  = '#443355';
    const slot2Label = player.weapon2 ? `[Q] swap  ·  pick up better gear to fill slots` : `[Q] swap  ·  pick up a weapon for slot 2`;
    ctx.fillText(slot2Label, canvas.width / 2, canvas.height - 6);
  }

  _drawCombo(combo) {
    if (!combo || combo.count < 2) return;
    const { ctx, canvas } = this;
    const cx    = canvas.width / 2;
    const frac  = Math.max(0, combo.timer / 2.5);
    const alpha = frac < 0.25 ? frac / 0.25 : 1;

    const color = combo.count >= 8 ? '#FF2080'
                : combo.count >= 5 ? '#FFD040'
                : combo.count >= 3 ? '#FF8020'
                : CONFIG.C_ACCENT;

    const textSize = 24 + Math.min(combo.count - 2, 8) * 2;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textAlign   = 'center';
    this._glow(color, 18);
    ctx.font      = this._f(textSize);
    ctx.fillStyle = color;
    ctx.fillText(`${combo.count}× COMBO`, cx, 90);
    this._noGlow();

    // Decay bar under the text
    const barW = 72, barH = 3;
    const bx   = cx - barW / 2;
    const by   = 95;
    ctx.globalAlpha = alpha * 0.6;
    ctx.fillStyle   = '#221133';
    ctx.fillRect(bx, by, barW, barH);
    ctx.fillStyle   = color;
    ctx.fillRect(bx, by, barW * frac, barH);
    ctx.restore();
  }

  _drawArtifactBar(player) {
    const { ctx, canvas } = this;
    const ready = player.artifactCooldown <= 0;
    const frac  = ready ? 1 : 1 - (player.artifactCooldown / player.artifactMaxCool);
    const barW  = 110, barH = 8;
    const bx    = canvas.width / 2 - barW / 2;
    const by    = canvas.height - 105;

    ctx.save();
    ctx.fillStyle = '#1a0a2a';
    ctx.fillRect(bx, by, barW, barH);
    ctx.fillStyle = ready
      ? (Math.floor(this._time * 3) % 2 === 0 ? '#80CCFF' : '#40AACC')
      : '#2244AA';
    ctx.fillRect(bx, by, barW * frac, barH);
    ctx.strokeStyle = ready ? '#80CCFF' : '#332255';
    ctx.lineWidth   = 1;
    ctx.strokeRect(bx, by, barW, barH);

    ctx.textAlign  = 'center';
    ctx.font       = this._f(11);
    ctx.fillStyle  = ready ? '#80CCFF' : CONFIG.C_HUD_DIM;
    const label    = ready ? 'SHOCKWAVE  READY' : `SHOCKWAVE  ${player.artifactCooldown.toFixed(1)}s`;
    ctx.fillText(label, canvas.width / 2, by - 3);
    ctx.font       = this._f(10);
    ctx.fillStyle  = '#443355';
    ctx.fillText('[E] / RMB', canvas.width / 2, by + barH + 12);
    ctx.restore();
  }

  // ── Boss HP bar ────────────────────────────────────────────────────────────
  drawBossBar(boss) {
    if (!boss || boss.dead) return;
    const { ctx, canvas } = this;
    const bw = Math.min(500, canvas.width * 0.55);
    const bh = 18, bx = (canvas.width - bw) / 2, by = canvas.height - 42;
    const pct = boss.hp / boss.maxHp;

    ctx.fillStyle = '#1a0a1a';
    ctx.fillRect(bx - 2, by - 2, bw + 4, bh + 4);
    ctx.fillStyle = CONFIG.C_HP_BG;
    ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle = boss.inPhase2 ? '#FF3020' : CONFIG.C_BOSS;
    ctx.fillRect(bx, by, bw * pct, bh);
    ctx.strokeStyle = '#AA6622'; ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 2]); ctx.strokeRect(bx, by, bw, bh); ctx.setLineDash([]);
    ctx.strokeStyle = '#FF8888'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(bx + bw * 0.5, by); ctx.lineTo(bx + bw * 0.5, by + bh); ctx.stroke();

    ctx.textAlign = 'center';
    ctx.font      = this._f(16);
    ctx.fillStyle = CONFIG.C_HUD;
    ctx.fillText(boss.name + (boss.inPhase2 ? '  [PHASE 2]' : ''), canvas.width / 2, by - 6);
  }

  // ── Minimap ────────────────────────────────────────────────────────────────
  drawMinimap(dunMap, player, enemies) {
    const { ctx, canvas } = this;
    const mW    = 160;
    const mH    = Math.round(mW * dunMap.rows / dunMap.cols);
    const mX    = canvas.width - mW - 14;
    const mY    = 68;
    const scaleX = mW / dunMap.worldW;
    const scaleY = mH / dunMap.worldH;
    const TS     = dunMap.tileSize;

    ctx.save();
    ctx.globalAlpha = 0.72;

    ctx.fillStyle = '#0a0810';
    ctx.fillRect(mX, mY, mW, mH);

    ctx.fillStyle = '#2a2040';
    for (const room of dunMap.rooms) {
      ctx.fillRect(
        mX + room.x * TS * scaleX,
        mY + room.y * TS * scaleY,
        room.w * TS * scaleX,
        room.h * TS * scaleY
      );
    }
    for (let ty = 0; ty < dunMap.rows; ty++) {
      for (let tx = 0; tx < dunMap.cols; tx++) {
        if (dunMap.tiles[ty][tx] !== TILE.FLOOR) continue;
        const inRoom = dunMap.rooms.some(r => tx >= r.x && tx < r.x + r.w && ty >= r.y && ty < r.y + r.h);
        if (inRoom) continue;
        const pw = Math.max(1, TS * scaleX), ph = Math.max(1, TS * scaleY);
        ctx.fillRect(mX + tx * TS * scaleX, mY + ty * TS * scaleY, pw, ph);
      }
    }

    ctx.fillStyle = '#FF5050';
    for (const e of enemies) {
      if (e.dead) continue;
      ctx.fillRect(mX + e.x * scaleX - 1.5, mY + e.y * scaleY - 1.5, 3, 3);
    }

    this._glow(CONFIG.C_PLAYER, 4);
    ctx.fillStyle = CONFIG.C_PLAYER;
    ctx.fillRect(mX + player.x * scaleX - 2.5, mY + player.y * scaleY - 2.5, 5, 5);
    this._noGlow();

    ctx.strokeStyle = 'rgba(255,255,255,0.3)';
    ctx.lineWidth   = 1;
    ctx.strokeRect(
      mX + this.camX * scaleX, mY + this.camY * scaleY,
      canvas.width * scaleX, canvas.height * scaleY
    );

    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#554466';
    ctx.lineWidth   = 1;
    ctx.strokeRect(mX, mY, mW, mH);

    ctx.restore();
  }

  // ── State overlays ─────────────────────────────────────────────────────────
  drawTitle() {
    const { ctx, canvas } = this;
    const cx = canvas.width / 2, cy = canvas.height / 2;

    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(canvas.width, canvas.height) * 0.7);
    grad.addColorStop(0, 'rgba(30,10,40,0.0)');
    grad.addColorStop(1, 'rgba(5,2,10,0.85)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.textAlign = 'center';
    ctx.font      = this._f(82);
    this._glow('#B060FF', 30);
    ctx.fillStyle = CONFIG.C_HUD;
    ctx.fillText(CONFIG.GAME_NAME, cx, cy - 50);
    this._noGlow();

    ctx.font      = this._f(18);
    ctx.fillStyle = CONFIG.C_HUD_DIM;
    ctx.fillText('SURVIVE  THE  WAVES.  CLAIM  THE  LOOT.', cx, cy);

    const blink = Math.floor(this._time * 2) % 2 === 0;
    ctx.font      = this._f(24);
    ctx.fillStyle = blink ? CONFIG.C_ACCENT : CONFIG.C_HUD_DIM;
    ctx.fillText('PRESS  SPACE / ENTER  TO  START', cx, cy + 46);

    ctx.font      = this._f(15);
    ctx.fillStyle = CONFIG.C_HUD_DIM;
    ctx.fillText('MOVE: WASD    ATTACK: CLICK    DASH: SHIFT    SWAP: Q    SHOCKWAVE: E    ARTIFACT 2: R', cx, cy + 82);
    ctx.fillStyle = CONFIG.C_ACCENT;
    ctx.fillText(`[ − / + ]  TEXT: ${this.fontScaleLabel}`, cx, cy + 104);
  }

  drawWaveIntro(waveNum, isBoss, timerLeft = 1) {
    const { ctx, canvas } = this;
    const cx = canvas.width / 2, cy = canvas.height / 2;
    ctx.save();
    ctx.globalAlpha = Math.min(1, timerLeft * 4);
    ctx.textAlign   = 'center';
    if (isBoss) {
      ctx.font      = this._f(64);
      this._glow(CONFIG.C_BOSS, 30);
      ctx.fillStyle = CONFIG.C_BOSS;
      ctx.fillText('BOSS  INCOMING', cx, cy - 20);
      ctx.font      = this._f(22);
      ctx.fillStyle = CONFIG.C_HUD_DIM;
      ctx.fillText('Prepare yourself...', cx, cy + 30);
    } else {
      ctx.font      = this._f(54);
      this._glow(CONFIG.C_ACCENT, 24);
      ctx.fillStyle = CONFIG.C_ACCENT;
      ctx.fillText(`WAVE  ${waveNum}`, cx, cy - 10);
      ctx.font      = this._f(20);
      ctx.fillStyle = CONFIG.C_HUD_DIM;
      ctx.fillText('Enemies approaching...', cx, cy + 30);
    }
    this._noGlow();
    ctx.restore();
  }

  drawWaveClear(waveNum, isFinal) {
    const { ctx, canvas } = this;
    const cx = canvas.width / 2, cy = canvas.height / 2;
    ctx.save();
    ctx.textAlign  = 'center';
    ctx.font       = this._f(54);
    this._glow('#50FF80', 22);
    ctx.fillStyle  = '#50FF80';
    ctx.fillText(isFinal ? 'DUNGEON  CLEARED!' : `WAVE  ${waveNum}  CLEAR!`, cx, cy - 10);
    ctx.font       = this._f(20);
    this._noGlow();
    ctx.fillStyle  = CONFIG.C_HUD_DIM;
    ctx.fillText(isFinal ? 'All waves conquered.' : 'Next wave incoming...', cx, cy + 30);
    ctx.restore();
  }

  drawGameOver(player) {
    const { ctx, canvas } = this;
    const cx = canvas.width / 2, cy = canvas.height / 2;
    ctx.fillStyle = 'rgba(60,0,0,0.72)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.textAlign = 'center';
    ctx.font      = this._f(72);
    this._glow(CONFIG.C_DANGER, 30);
    ctx.fillStyle = CONFIG.C_DANGER;
    ctx.fillText('YOU  DIED', cx, cy - 40);
    this._noGlow();
    ctx.font      = this._f(20);
    ctx.fillStyle = CONFIG.C_HUD_DIM;
    ctx.fillText(`Gold: ${player.gold}    XP: ${player.xp}`, cx, cy + 20);
    const blink = Math.floor(this._time * 2) % 2 === 0;
    ctx.font      = this._f(22);
    ctx.fillStyle = blink ? CONFIG.C_HUD : CONFIG.C_HUD_DIM;
    ctx.fillText('PRESS  SPACE  TO  TRY  AGAIN', cx, cy + 60);
  }

  drawVictory(player) {
    const { ctx, canvas } = this;
    const cx = canvas.width / 2, cy = canvas.height / 2;
    ctx.fillStyle = 'rgba(0,30,10,0.70)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.textAlign = 'center';
    ctx.font      = this._f(68);
    this._glow('#FFD040', 32);
    ctx.fillStyle = '#FFD040';
    ctx.fillText('VICTORY!', cx, cy - 50);
    this._noGlow();
    ctx.font      = this._f(22);
    ctx.fillStyle = CONFIG.C_HUD;
    ctx.fillText('The dungeon is yours.', cx, cy);
    ctx.font      = this._f(18);
    ctx.fillStyle = CONFIG.C_GOLD;
    ctx.fillText(`Gold: ${player.gold}    XP: ${player.xp}`, cx, cy + 36);
    const blink = Math.floor(this._time * 2) % 2 === 0;
    ctx.font      = this._f(22);
    ctx.fillStyle = blink ? CONFIG.C_HUD : CONFIG.C_HUD_DIM;
    ctx.fillText('PRESS  SPACE  TO  PLAY  AGAIN', cx, cy + 78);
  }

  // ── Between-wave upgrade shop ──────────────────────────────────────────────
  drawShop(player, offers, forgeOffers = []) {
    const { ctx, canvas } = this;
    const cw = canvas.width, ch = canvas.height;
    const cx = cw / 2;

    // Dark scrim over the dungeon
    ctx.fillStyle = 'rgba(5,2,12,0.78)';
    ctx.fillRect(0, 0, cw, ch);

    // Header — clearly labeled END-OF-WAVE (gold/amber palette, distinct from purple in-round perks)
    ctx.textAlign = 'center';
    ctx.font      = this._f(11);
    ctx.fillStyle = '#664400';
    ctx.fillText('— END OF WAVE UPGRADES —', cx, ch / 2 - 155);

    ctx.font      = this._f(44);
    this._glow('#FFB020', 22);
    ctx.fillStyle = '#FFB020';
    ctx.fillText('UPGRADE  SHOP', cx, ch / 2 - 122);
    this._noGlow();

    ctx.font      = this._f(14);
    ctx.fillStyle = '#AA7700';
    ctx.fillText('In-round perks appear at the top bar — press [1-5] anytime to claim', cx, ch / 2 - 100);

    ctx.font      = this._f(16);
    ctx.fillStyle = CONFIG.C_GOLD;
    ctx.fillText(`Gold: ${player.gold}`, cx - 70, ch / 2 - 82);
    ctx.fillStyle = '#88FFFF';
    ctx.fillText(`◆ ${player.shards} shards`, cx + 70, ch / 2 - 82);

    // Upgrade slots
    const slotW  = 220, slotH = 130, gap = 24;
    const totalW = 3 * slotW + 2 * gap;
    const startX = (cw - totalW) / 2;
    const slotY  = ch / 2 - slotH / 2 + 30;

    const rarityColors = {
      COMMON: '#AAAAAA', UNCOMMON: '#4499FF', RARE: '#FFD040',
      EPIC: '#CC44FF', LEGENDARY: '#FF8020',
    };

    for (let i = 0; i < 3; i++) {
      const sx  = startX + i * (slotW + gap);
      const off = offers[i];
      ctx.save();

      if (!off) {
        // Purchased slot
        ctx.globalAlpha = 0.3;
        ctx.fillStyle   = '#1a1028';
        ctx.fillRect(sx, slotY, slotW, slotH);
        ctx.strokeStyle = '#332244';
        ctx.lineWidth   = 1;
        ctx.strokeRect(sx, slotY, slotW, slotH);
        ctx.globalAlpha = 0.5;
        ctx.textAlign   = 'center';
        ctx.font        = this._f(20);
        ctx.fillStyle   = '#443355';
        ctx.fillText('PURCHASED', sx + slotW / 2, slotY + slotH / 2 + 7);
        ctx.restore();
        continue;
      }

      const canAfford = player.gold >= off.cost;
      const rarColor  = rarityColors[off.rarity] ?? '#aaa';

      // Slot background
      ctx.globalAlpha = canAfford ? 1 : 0.55;
      ctx.fillStyle   = canAfford ? 'rgba(30,16,50,0.92)' : 'rgba(10,6,18,0.92)';
      ctx.fillRect(sx, slotY, slotW, slotH);

      // Rarity border glow
      if (canAfford) {
        this._glow(rarColor, 10);
      }
      ctx.strokeStyle = canAfford ? rarColor : '#332244';
      ctx.lineWidth   = canAfford ? 2 : 1;
      ctx.strokeRect(sx, slotY, slotW, slotH);
      this._noGlow();

      // Rarity bar on top
      ctx.fillStyle = rarColor;
      ctx.fillRect(sx, slotY, slotW, 3);

      // Slot number badge
      ctx.fillStyle  = canAfford ? rarColor : '#443355';
      ctx.font       = this._f(13);
      ctx.textAlign  = 'left';
      ctx.fillText(`[${i + 1}]`, sx + 10, slotY + 20);

      // Upgrade name
      ctx.textAlign  = 'center';
      ctx.font       = this._f(21);
      ctx.fillStyle  = canAfford ? CONFIG.C_HUD : CONFIG.C_HUD_DIM;
      ctx.fillText(off.name, sx + slotW / 2, slotY + 42);

      // Description
      ctx.font       = this._f(14);
      ctx.fillStyle  = canAfford ? CONFIG.C_HUD_DIM : '#443355';
      ctx.fillText(off.desc, sx + slotW / 2, slotY + 66);

      // Cost
      ctx.font       = this._f(18);
      ctx.fillStyle  = canAfford ? CONFIG.C_GOLD : '#664422';
      ctx.fillText(`${off.cost} gold`, sx + slotW / 2, slotY + 96);

      // Can't afford hint
      if (!canAfford) {
        ctx.font      = this._f(11);
        ctx.fillStyle = '#662222';
        ctx.fillText('not enough gold', sx + slotW / 2, slotY + 116);
      }

      ctx.restore();
    }

    // Footer hint
    ctx.textAlign  = 'center';
    ctx.font       = this._f(14);
    ctx.fillStyle  = CONFIG.C_HUD_DIM;
    ctx.fillText('Click or press  [1] [2] [3]  to buy   ·   [N / Space]  skip', cx, slotY + slotH + 36);

    // ── Forge Section ─────────────────────────────────────────────────────────
    if (forgeOffers.length > 0) {
      const forgeY = slotY + slotH + 58;

      ctx.font      = this._f(13);
      ctx.fillStyle = '#667788';
      ctx.fillText('── FORGE  (spend shards to craft enchantments) ──', cx, forgeY - 2);
      ctx.font      = this._f(11);
      ctx.fillStyle = '#445566';
      ctx.fillText('[4] [5] [6] [7]', cx, forgeY + 14);

      const forgeW = 180, forgeH = 96, forgeGap = 18;
      const forgeTotalW = forgeOffers.length * forgeW + (forgeOffers.length - 1) * forgeGap;
      const forgeStartX = (cw - forgeTotalW) / 2;
      const forgeCardY  = forgeY + 24;

      const rarityColors = {
        COMMON: '#AAAAAA', UNCOMMON: '#4499FF', RARE: '#FFD040',
        EPIC: '#CC44FF', LEGENDARY: '#FF8020',
      };

      for (let i = 0; i < forgeOffers.length; i++) {
        const fx  = forgeStartX + i * (forgeW + forgeGap);
        const off = forgeOffers[i];
        const canAfford = player.shards >= off.cost;
        const rarColor  = rarityColors[off.rarity] ?? '#aaa';

        ctx.save();
        ctx.globalAlpha = canAfford ? 1 : 0.52;

        // Background
        ctx.fillStyle = canAfford ? 'rgba(0,40,55,0.92)' : 'rgba(5,10,18,0.88)';
        ctx.fillRect(fx, forgeCardY, forgeW, forgeH);

        // Teal-tinted border (forge = cyan theme)
        if (canAfford) this._glow('#44CCFF', 8);
        ctx.strokeStyle = canAfford ? '#44CCFF' : '#224455';
        ctx.lineWidth   = canAfford ? 1.5 : 1;
        ctx.strokeRect(fx, forgeCardY, forgeW, forgeH);
        this._noGlow();

        // Rarity bar
        ctx.fillStyle = rarColor;
        ctx.fillRect(fx, forgeCardY, forgeW, 2);

        // Slot key badge
        ctx.font      = this._f(11);
        ctx.textAlign = 'left';
        ctx.fillStyle = canAfford ? '#44CCFF' : '#224455';
        ctx.fillText(`[${i + 4}]`, fx + 8, forgeCardY + 16);

        // Action name
        ctx.textAlign  = 'center';
        ctx.font       = this._f(16);
        ctx.fillStyle  = canAfford ? '#DDEEFF' : '#334455';
        ctx.fillText(off.name, fx + forgeW / 2, forgeCardY + 28);

        // Item name (subname) in rarity color
        ctx.font       = this._f(12);
        ctx.fillStyle  = canAfford ? rarColor : '#334455';
        ctx.fillText(off.subname, fx + forgeW / 2, forgeCardY + 44);

        // Desc
        ctx.font       = this._f(11);
        ctx.fillStyle  = canAfford ? '#7799AA' : '#2a3a44';
        const fDescLines = this._wrapText(off.desc, forgeW - 16);
        fDescLines.forEach((ln, li) => ctx.fillText(ln, fx + forgeW / 2, forgeCardY + 60 + li * 13));

        // Cost
        ctx.font       = this._f(14);
        ctx.fillStyle  = canAfford ? '#88FFFF' : '#336677';
        ctx.fillText(`◆ ${off.cost}`, fx + forgeW / 2, forgeCardY + forgeH - 8);

        ctx.restore();
      }
    }
  }

  // ── Void rifts (world-space floor hazards) ───────────────────────────────
  drawVoidRifts(rifts) {
    const { ctx } = this;
    for (const vr of rifts) {
      if (vr.life <= 0) continue;
      const lifeFrac = vr.life / vr.maxLife;
      const pulse    = 0.55 + 0.45 * Math.sin(this._time * 5 + vr.x * 0.01);
      ctx.save();
      // Void pool — dark translucent circle
      ctx.globalAlpha = lifeFrac * (0.45 + 0.15 * pulse);
      ctx.fillStyle   = '#1a003a';
      this._circle(vr.x, vr.y, vr.r);
      ctx.fill();
      // Animated border ring
      ctx.globalAlpha = lifeFrac * (0.5 + 0.3 * pulse);
      ctx.strokeStyle = '#CC44FF';
      ctx.lineWidth   = 2.5;
      this._circle(vr.x, vr.y, vr.r);
      ctx.stroke();
      // Inner rune
      ctx.globalAlpha = lifeFrac * 0.35;
      ctx.strokeStyle = '#8822CC';
      ctx.lineWidth   = 1;
      this._circle(vr.x, vr.y, vr.r * 0.55);
      ctx.stroke();
      // Life fade arc
      ctx.globalAlpha = lifeFrac * 0.6;
      ctx.strokeStyle = '#CC44FF';
      ctx.lineWidth   = 3;
      ctx.beginPath();
      ctx.arc(vr.x, vr.y, vr.r + 8, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * lifeFrac);
      ctx.stroke();
      ctx.restore();
    }
  }

  // ── Void Cage mechanic (OSRS Lich special) ───────────────────────────────
  drawVoidCages(cages) {
    const { ctx } = this;
    for (const cage of cages) {
      if (cage.life <= 0 || cage.r <= 0) continue;
      const lifeFrac = cage.life / cage.maxLife;
      const pulse    = 0.6 + 0.4 * Math.sin(this._time * 12);

      ctx.save();
      // Danger zone fill — fades as it closes
      ctx.globalAlpha = lifeFrac * 0.18;
      ctx.fillStyle   = '#AA00FF';
      this._circle(cage.x, cage.y, cage.r);
      ctx.fill();

      // Main closing ring — bright and pulsing to warn player
      ctx.globalAlpha = 0.75 + 0.25 * pulse;
      ctx.strokeStyle = `hsl(280,100%,${50 + 25 * pulse}%)`;
      ctx.lineWidth   = 4 + 2 * pulse;
      this._circle(cage.x, cage.y, cage.r);
      ctx.stroke();

      // Inner warning ring — dashed effect via short arcs (only when ring is wide enough)
      if (cage.r > 14) {
        ctx.globalAlpha = 0.5;
        ctx.strokeStyle = '#FF44FF';
        ctx.lineWidth   = 2;
        for (let i = 0; i < 8; i++) {
          const a0 = (i / 8) * Math.PI * 2 + this._time * 2;
          const a1 = a0 + Math.PI * 0.12;
          ctx.beginPath();
          ctx.arc(cage.x, cage.y, Math.max(0, cage.r - 12), a0, a1);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  }

  // ── Poison clouds (world-space) ────────────────────────────────────────────
  drawPoisonClouds(clouds) {
    const { ctx } = this;
    for (const cloud of clouds) {
      const frac  = cloud.life / cloud.maxLife;
      const pulse = 0.55 + 0.45 * Math.sin(this._time * 4 + cloud.x * 0.01);
      ctx.save();
      ctx.globalAlpha = frac * (0.30 + 0.15 * pulse);
      ctx.fillStyle   = '#22CC22';
      this._circle(cloud.x, cloud.y, cloud.r);
      ctx.fill();
      ctx.globalAlpha = frac * (0.5 + 0.2 * pulse);
      ctx.strokeStyle = '#44FF44';
      ctx.lineWidth   = 2;
      this._circle(cloud.x, cloud.y, cloud.r);
      ctx.stroke();
      // Skull icon for danger feel
      ctx.globalAlpha = frac * 0.55;
      ctx.font        = this._f(16);
      ctx.textAlign   = 'center';
      ctx.fillStyle   = '#88FF88';
      ctx.fillText('☠', cloud.x, cloud.y + 5);
      ctx.restore();
    }
  }

  // ── FX cooldown bar (E key ability) ──────────────────────────────────────
  drawFXBar(player, activeFX, cooldown, maxCool) {
    const { ctx, canvas } = this;
    cooldown = cooldown ?? 0;
    const ready  = cooldown <= 0;
    const frac   = ready ? 1 : 1 - cooldown / maxCool;
    const barW   = 110, barH = 6;
    const bx     = canvas.width / 2 - barW / 2;
    const by     = canvas.height - 168;

    const FX_COLORS = {
      void_pulse:       '#8844FF',
      necromancer:      '#AA22CC',
      poison_cloud:     '#44CC44',
      freeze_blast:     '#44AAFF',
      heal_pool:        '#44FF88',
      meteor_strike:    '#FF6020',
      chain_lightning:  '#80FFFF',
      earthquake:       '#DDBB44',
    };
    const FX_LABELS = {
      void_pulse:       'VOID PULSE',
      necromancer:      'NECROMANCER',
      poison_cloud:     'POISON CLOUD',
      freeze_blast:     'FREEZE BLAST',
      heal_pool:        'HEAL POOL',
      meteor_strike:    'METEOR STRIKE',
      chain_lightning:  'CHAIN LIGHTNING',
      earthquake:       'EARTHQUAKE',
    };
    const col = FX_COLORS[activeFX] ?? '#8844FF';
    const lbl = FX_LABELS[activeFX] ?? activeFX.toUpperCase();

    ctx.save();
    ctx.fillStyle = '#0a0a14';
    ctx.fillRect(bx, by, barW, barH);
    const barCol = ready
      ? (Math.floor(this._time * 3) % 2 === 0 ? col : `${col}88`)
      : `${col}66`;
    ctx.fillStyle = barCol;
    ctx.fillRect(bx, by, barW * frac, barH);
    ctx.strokeStyle = ready ? col : '#221133';
    ctx.lineWidth   = 1;
    ctx.strokeRect(bx, by, barW, barH);
    ctx.textAlign   = 'center';
    ctx.font        = this._f(10);
    ctx.fillStyle   = ready ? col : CONFIG.C_HUD_DIM;
    ctx.fillText(ready ? `${lbl}  READY  [E]` : `${lbl}  ${cooldown.toFixed(1)}s`, canvas.width / 2, by - 3);
    ctx.font      = this._f(8);
    ctx.fillStyle = '#332244';
    ctx.fillText('[C] cycle', canvas.width / 2, by + barH + 10);
    ctx.restore();
  }

  // ── Perk banners (right side, in-game purchase) ────────────────────────────
  // ── In-round perk slots (fixed positions, keys 1-5 never shift) ─────────────
  drawPerkSlots(slots) {
    const { ctx, canvas } = this;
    const cw = canvas.width;

    const RC = {
      COMMON: '#AAAAAA', UNCOMMON: '#4499FF', RARE: '#FFD040',
      EPIC: '#CC44FF', LEGENDARY: '#FF8020',
    };
    const CLASS_ICONS = {
      MAIN_MELEE: '⚔', HEAVY: '🪓', SIDE_MELEE: '🗡', MAGIC: '✦', UTILITY: '◈',
    };

    // ── Horizontal top bar — 5 cards in a row, centered below wave info ───────
    const cw5    = Math.min(160, (cw - 60) / 5 | 0);  // responsive card width, max 160
    const ch5    = 44;
    const gap    = 6;
    const totalW = 5 * cw5 + 4 * gap;
    const barX   = (cw - totalW) / 2;
    const barY   = Math.round(84 * this.fontScale);  // responsive — scales with text size

    // Section label — tiny, dim
    ctx.save();
    ctx.textAlign  = 'center';
    ctx.font       = this._f(8);
    ctx.fillStyle  = '#443355';
    ctx.fillText('PERKS  [1–5 to claim]', cw / 2, barY - 4);
    ctx.restore();

    for (let i = 0; i < 5; i++) {
      const s  = slots[i];
      const sx = barX + i * (cw5 + gap);
      const sy = barY;

      ctx.save();

      if (!s) {
        // Empty slot — ghost outline + key hint
        ctx.globalAlpha = 0.16;
        ctx.strokeStyle = '#332244';
        ctx.lineWidth   = 1;
        ctx.beginPath(); ctx.roundRect(sx, sy, cw5, ch5, 4); ctx.stroke();
        ctx.globalAlpha = 0.08;
        ctx.fillStyle   = '#110820';
        ctx.beginPath(); ctx.roundRect(sx, sy, cw5, ch5, 4); ctx.fill();
        ctx.globalAlpha = 0.20;
        ctx.font        = this._f(10);
        ctx.fillStyle   = '#553366';
        ctx.textAlign   = 'center';
        ctx.fillText(`[${i + 1}]`, sx + cw5 / 2, sy + ch5 / 2 + 4);
        ctx.restore();
        continue;
      }

      const { perk } = s;
      const beingEvicted = !!s._replacingWith;
      const incoming     = !!s.incoming;

      const pulse = beingEvicted  ? (0.5  + 0.5  * Math.sin(this._time * 13))
                  : incoming      ? (0.55 + 0.45 * Math.sin(this._time * 10))
                  : 1;

      ctx.globalAlpha = pulse;
      const rc = RC[perk.rarity] ?? '#aaa';

      // Card background
      ctx.fillStyle = beingEvicted ? 'rgba(40,4,4,0.92)' : 'rgba(8,3,18,0.90)';
      ctx.beginPath(); ctx.roundRect(sx, sy, cw5, ch5, 4); ctx.fill();

      // Top rarity stripe (horizontal equivalent of left stripe)
      ctx.fillStyle = beingEvicted ? '#FF2020' : rc;
      ctx.fillRect(sx, sy, cw5, 2);

      // Border glow for EPIC/LEGENDARY or state colors
      if (beingEvicted) {
        this._glow('#FF2020', 8);
        ctx.strokeStyle = '#FF2020';
        ctx.lineWidth   = 1.5;
      } else if (incoming) {
        this._glow('#FFFFFF', 6);
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth   = 1.5;
      } else if (perk.rarity === 'EPIC' || perk.rarity === 'LEGENDARY') {
        this._glow(rc, 8);
        ctx.strokeStyle = rc;
        ctx.lineWidth   = 1.5;
      } else {
        ctx.strokeStyle = `${rc}66`;
        ctx.lineWidth   = 1;
      }
      ctx.beginPath(); ctx.roundRect(sx, sy, cw5, ch5, 4); ctx.stroke();
      this._noGlow();

      // Key badge [1]-[5] — top-left
      ctx.font      = this._f(10);
      ctx.textAlign = 'left';
      ctx.fillStyle = beingEvicted ? '#FF4040' : rc;
      ctx.fillText(`[${i + 1}]`, sx + 5, sy + 13);

      // Class icon — top-left, below key
      ctx.font      = this._f(10);
      ctx.fillStyle = rc;
      ctx.fillText(CLASS_ICONS[perk.class] ?? '✦', sx + 5, sy + 27);

      // Perk name — center, upper
      ctx.textAlign = 'center';
      ctx.font      = this._f(13);
      ctx.fillStyle = beingEvicted ? '#FF8080' : '#FFFFFF';
      ctx.fillText(perk.name, sx + cw5 / 2 + 4, sy + 16);

      // Desc — center, lower (single line, clipped)
      ctx.font      = this._f(9);
      ctx.fillStyle = beingEvicted ? '#FF4040' : '#887799';
      const descLines = this._wrapText(perk.desc.replace(/[⚔🗡✦🪓◈🏹]\s*/g, ''), cw5 - 24);
      ctx.fillText(descLines[0] ?? '', sx + cw5 / 2 + 4, sy + 30);

      // State label — bottom-right
      ctx.textAlign = 'right';
      ctx.font      = this._f(8);
      ctx.fillStyle = beingEvicted ? '#FF4040' : '#443355';
      ctx.fillText(beingEvicted ? 'REPLACING' : '• HOLD', sx + cw5 - 4, sy + ch5 - 5);

      // Rarity label — bottom-right
      ctx.font      = this._f(8);
      ctx.fillStyle = `${rc}88`;
      ctx.fillText(perk.rarity[0], sx + cw5 - 4, sy + ch5 - 14);

      // "NEW" flash on incoming
      if (incoming && s.incomingTimer > 0) {
        ctx.globalAlpha = (s.incomingTimer / 0.6) * pulse;
        ctx.fillStyle   = '#FFFFFF';
        ctx.font        = this._f(10);
        ctx.textAlign   = 'center';
        ctx.fillText('✦ NEW', sx + cw5 / 2, sy + ch5 / 2 + 4);
      }

      ctx.restore();
    }
  }

  // ── Pause overlay ─────────────────────────────────────────────────────────
  drawPauseOverlay(perkSlots) {
    const { ctx, canvas } = this;
    const cx = canvas.width / 2, cy = canvas.height / 2;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.68)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.textAlign = 'center';

    // Title
    ctx.font      = this._f(56);
    this._glow('#8844FF', 30);
    ctx.fillStyle = '#CC88FF';
    ctx.fillText('PAUSED', cx, cy - 80);
    this._noGlow();

    // ── Settings panel ──────────────────────────────────────────────────────
    const panW = 420, panH = 180, panX = cx - panW / 2, panY = cy - 50;
    ctx.fillStyle   = 'rgba(10,4,22,0.88)';
    ctx.beginPath(); ctx.roundRect(panX, panY, panW, panH, 6); ctx.fill();
    ctx.strokeStyle = '#443366'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(panX, panY, panW, panH, 6); ctx.stroke();

    ctx.font = this._f(11); ctx.fillStyle = '#553366';
    ctx.fillText('SETTINGS', cx, panY + 18);

    // Font size row
    ctx.font      = this._f(16);
    ctx.fillStyle = '#9988AA';
    ctx.textAlign = 'left';
    ctx.fillText('Text Size', panX + 22, panY + 48);
    ctx.fillStyle = '#CCBBDD';
    ctx.textAlign = 'center';
    ctx.fillText(`[−]  ${this.fontScaleLabel}  [+]`, cx + 60, panY + 48);

    // Controls cheat-sheet
    ctx.font = this._f(13); ctx.textAlign = 'left'; ctx.fillStyle = '#776688';
    const ctrl = [
      ['WASD / arrows', 'Move'],
      ['Click / E / RMB', 'Attack / Use FX ability'],
      ['C', 'Cycle FX ability'],
      ['Q', 'Swap weapon (2 slots)'],
      ['Shift', 'Dash'],
      ['R', 'Use artifact'],
      ['1-5', 'Claim in-round perk'],
    ];
    ctrl.forEach(([key, desc], i) => {
      const col  = i < 4 ? panX + 22 : panX + panW / 2 + 10;
      const row  = panY + 72 + (i < 4 ? i : i - 4) * 22;
      ctx.fillStyle = '#CCBBDD'; ctx.fillText(key, col, row);
      ctx.fillStyle = '#665577'; ctx.fillText(`  ${desc}`, col + 90, row);
    });

    // Perk slots reminder (if any are available)
    const available = (perkSlots || []).filter(Boolean);
    if (available.length > 0) {
      ctx.textAlign = 'center';
      ctx.font      = this._f(14);
      ctx.fillStyle = '#CC88FF';
      ctx.fillText(`⚡ ${available.length} perk${available.length > 1 ? 's' : ''} available — press [1-5] to claim now`, cx, panY + panH + 24);
    }

    // Resume / quit
    ctx.font      = this._f(16);
    ctx.fillStyle = '#665577';
    ctx.fillText('[SPACE] resume  ·  [ESC] quit to title', cx, panY + panH + 48);
    ctx.restore();
  }

  // ── Healing totems (world-space) ──────────────────────────────────────────
  drawTotems(totems) {
    const { ctx } = this;
    for (const t of totems) {
      if (t.life <= 0) continue;
      const lifeFrac = t.life / t.maxLife;
      const pulse    = 0.65 + 0.35 * Math.sin(this._time * 7);
      ctx.save();
      // Range ring
      ctx.globalAlpha = lifeFrac * 0.18;
      ctx.strokeStyle = '#50FF80';
      ctx.lineWidth   = 1.5;
      this._circle(t.x, t.y, t.range);
      ctx.stroke();
      // Core orb
      ctx.globalAlpha = lifeFrac * (0.7 + 0.3 * pulse);
      ctx.fillStyle   = '#50FF80';
      this._circle(t.x, t.y, 10 * pulse);
      ctx.fill();
      // Inner white flash
      ctx.globalAlpha = lifeFrac * 0.5 * pulse;
      ctx.fillStyle   = '#FFFFFF';
      this._circle(t.x, t.y, 4 * pulse);
      ctx.fill();
      // Life bar (thin arc above)
      ctx.globalAlpha = lifeFrac * 0.8;
      ctx.strokeStyle = '#50FF80';
      ctx.lineWidth   = 3;
      ctx.beginPath();
      ctx.arc(t.x, t.y - 16, 10, -Math.PI * 0.7, -Math.PI * 0.7 + Math.PI * 1.4 * lifeFrac);
      ctx.stroke();
      ctx.restore();
    }
  }

  _drawArtifact2Bar(player) {
    if (!player.artifact2) return;
    const { ctx, canvas } = this;
    const art   = player.artifact2;
    const ready = player.artifact2Cool <= 0;
    const frac  = ready ? 1 : 1 - (player.artifact2Cool / art.cooldown);
    const barW  = 110, barH = 8;
    const bx    = canvas.width / 2 - barW / 2;
    const by    = canvas.height - 130;  // just above artifact 1 bar

    ctx.save();
    ctx.fillStyle = '#1a0a2a';
    ctx.fillRect(bx, by, barW, barH);
    ctx.fillStyle = ready
      ? (Math.floor(this._time * 3) % 2 === 0 ? art.color : '#888888')
      : '#332255';
    ctx.fillRect(bx, by, barW * Math.min(1, frac), barH);
    ctx.strokeStyle = ready ? art.color : '#332255';
    ctx.lineWidth   = 1;
    ctx.strokeRect(bx, by, barW, barH);
    ctx.textAlign  = 'center';
    ctx.font       = this._f(11);
    ctx.fillStyle  = ready ? art.color : CONFIG.C_HUD_DIM;
    const label    = ready ? `${art.name.toUpperCase()}  READY` : `${art.name}  ${player.artifact2Cool.toFixed(1)}s`;
    ctx.fillText(label, canvas.width / 2, by - 3);
    ctx.font       = this._f(9);
    ctx.fillStyle  = '#443355';
    ctx.fillText('[R]', canvas.width / 2, by + barH + 10);
    ctx.restore();
  }

  // ── Offscreen enemy indicators ────────────────────────────────────────────
  drawOffscreenIndicators(enemies) {
    const { ctx, canvas } = this;
    const margin = 30;
    const cx = canvas.width / 2, cy = canvas.height / 2;

    for (const e of enemies) {
      if (e.dead) continue;
      const sx = e.x - this.camX;
      const sy = e.y - this.camY;
      // Skip if on screen
      if (sx >= -20 && sx <= canvas.width + 20 && sy >= -20 && sy <= canvas.height + 20) continue;

      const angle = Math.atan2(sy - cy, sx - cx);
      const cos = Math.cos(angle), sin = Math.sin(angle);

      // Project to screen edge
      const hw = canvas.width  / 2 - margin;
      const hh = canvas.height / 2 - margin;
      const t  = Math.min(Math.abs(hw / (cos || 0.0001)), Math.abs(hh / (sin || 0.0001)));
      const ex = Math.max(margin, Math.min(canvas.width  - margin, cx + cos * t));
      const ey = Math.max(margin, Math.min(canvas.height - margin, cy + sin * t));

      const col = e.type === 'BOSS_LICH' ? '#CC44FF'       :
                  e.isBoss              ? CONFIG.C_BOSS   :
                  e.isElite             ? '#FFD040'       :
                  e.type === 'SUMMONER' ? '#CC44FF'       :
                  e.type === 'HEALER'   ? '#50FF80'       :
                  e.type === 'SHIELDED' ? '#4499FF'       :
                  e.type === 'SKELETON' ? '#C8C0B0'       :
                  e.type === 'FAST'     ? CONFIG.C_FAST   :
                  e.type === 'RANGED'   ? CONFIG.C_RANGED : CONFIG.C_GRUNT;

      ctx.save();
      ctx.translate(ex, ey);
      ctx.rotate(angle);
      ctx.globalAlpha = 0.82;
      this._glow(col, 6);
      ctx.fillStyle = col;
      // Arrow chevron
      ctx.beginPath();
      ctx.moveTo(9, 0);
      ctx.lineTo(-4, -5);
      ctx.lineTo(-1, 0);
      ctx.lineTo(-4, 5);
      ctx.closePath();
      ctx.fill();
      this._noGlow();
      ctx.restore();
    }
  }

  // ── Run summary / post-game screen ───────────────────────────────────────
  drawRunSummary(stats, player, difficulty) {
    const { ctx, canvas } = this;
    const cw = canvas.width, ch = canvas.height, cx = cw / 2;
    const won = stats.outcome === 'victory';

    // Background
    ctx.fillStyle = won ? 'rgba(0,20,8,0.92)' : 'rgba(20,0,0,0.92)';
    ctx.fillRect(0, 0, cw, ch);

    // Title
    const titleColor = won ? '#FFD040' : CONFIG.C_DANGER;
    ctx.textAlign = 'center';
    ctx.font      = this._f(58);
    this._glow(titleColor, 28);
    ctx.fillStyle = titleColor;
    ctx.fillText(won ? 'DUNGEON  CLEARED!' : 'YOU  DIED', cx, ch / 2 - 168);
    this._noGlow();

    // Difficulty badge
    const tier = DIFFICULTY_TIERS[difficulty];
    ctx.font      = this._f(15);
    ctx.fillStyle = tier?.color ?? '#aaa';
    ctx.fillText(tier?.label ?? difficulty, cx, ch / 2 - 132);

    // Divider
    ctx.globalAlpha = 0.3;
    ctx.fillStyle   = titleColor;
    ctx.fillRect(cx - 180, ch / 2 - 118, 360, 1);
    ctx.globalAlpha = 1;

    // Stats grid — two columns
    const statY   = ch / 2 - 100;
    const colL    = cx - 180, colR = cx + 20;
    const rowH    = 26;

    const mm = Math.floor(stats.runTime / 60), ss = Math.floor(stats.runTime % 60);
    const timeStr = `${mm}:${ss.toString().padStart(2, '0')}`;

    const left  = [
      [`WAVES CLEARED`, `${stats.wavesCleared} / ${TOTAL_WAVES}`],
      [`RUN  TIME`,     timeStr],
      [`GOLD  EARNED`,  stats.goldEarned.toLocaleString()],
      [`LEVEL  REACHED`,`${player.level}`],
    ];
    const right = [
      [`ENEMIES  KILLED`, stats.kills.toString()],
      [`DAMAGE  DEALT`,   stats.damageDealt.toLocaleString()],
      [`DAMAGE  TAKEN`,   stats.damageTaken.toLocaleString()],
      [`BEST  COMBO`,     `${stats.bestCombo}×`],
    ];

    ctx.font      = this._f(13);
    for (let i = 0; i < left.length; i++) {
      const y = statY + i * rowH;
      ctx.textAlign = 'left';  ctx.fillStyle = CONFIG.C_HUD_DIM; ctx.fillText(left[i][0],  colL,      y);
      ctx.textAlign = 'right'; ctx.fillStyle = CONFIG.C_HUD;     ctx.fillText(left[i][1],  colL + 170, y);
      ctx.textAlign = 'left';  ctx.fillStyle = CONFIG.C_HUD_DIM; ctx.fillText(right[i][0], colR,      y);
      ctx.textAlign = 'right'; ctx.fillStyle = CONFIG.C_HUD;     ctx.fillText(right[i][1], colR + 170, y);
    }

    // Perks taken
    if (stats.perksChosen.length > 0) {
      const perkY = statY + left.length * rowH + 14;
      ctx.textAlign = 'center';
      ctx.font      = this._f(12); ctx.fillStyle = CONFIG.C_HUD_DIM;
      ctx.fillText('PERKS  CHOSEN:', cx, perkY);
      ctx.font      = this._f(14); ctx.fillStyle = '#60FFA0';
      ctx.fillText(stats.perksChosen.join('  ·  '), cx, perkY + 18);
    }

    // Zeigarnik hook
    const hookY = ch / 2 + 110;
    const hook  = won
      ? (difficulty === 'APPRENTICE' ? 'Adventure awaits  —  1.5× challenge, 1.5× rewards.'
       : difficulty === 'ADVENTURE'  ? 'Apocalypse awaits  —  Rare+ drops. 2.5× XP. Can you survive?'
       :                               'You mastered the Void. The crypt yields to no one but you.')
      : stats.wavesCleared === 0 ? 'The crypt claims the unprepared. Try again.'
      : `You reached Wave ${stats.wavesCleared + 1}. Gear and perks will carry you further.`;

    ctx.globalAlpha = 0.25;
    ctx.fillStyle   = titleColor;
    ctx.fillRect(cx - 260, hookY - 18, 520, 1);
    ctx.fillRect(cx - 260, hookY + 10, 520, 1);
    ctx.globalAlpha = 1;
    ctx.textAlign   = 'center';
    ctx.font        = this._f(15); ctx.fillStyle = CONFIG.C_HUD_DIM;
    ctx.fillText(`"${hook}"`, cx, hookY);

    // CTA
    const blink = Math.floor(this._time * 2) % 2 === 0;
    ctx.font      = this._f(20);
    ctx.fillStyle = blink ? CONFIG.C_HUD : CONFIG.C_HUD_DIM;
    ctx.fillText('PRESS  SPACE  TO  PLAY  AGAIN', cx, hookY + 46);
  }

  // ── Difficulty tier select ────────────────────────────────────────────────
  drawTierSelect() {
    const { ctx, canvas } = this;
    const cw = canvas.width, ch = canvas.height;
    const cx = cw / 2;

    ctx.fillStyle = 'rgba(5,2,12,0.92)';
    ctx.fillRect(0, 0, cw, ch);

    ctx.textAlign = 'center';
    ctx.font      = this._f(46);
    this._glow('#B060FF', 24);
    ctx.fillStyle = CONFIG.C_HUD;
    ctx.fillText('SELECT  DIFFICULTY', cx, ch / 2 - 155);
    this._noGlow();

    const cardW = 260, cardH = 220, gap = 28;
    const totalW = 3 * cardW + 2 * gap;
    const startX = (cw - totalW) / 2;
    const cardY  = ch / 2 - cardH / 2 + 20;

    TIER_IDS.forEach((tid, i) => {
      const t  = DIFFICULTY_TIERS[tid];
      const sx = startX + i * (cardW + gap);
      ctx.save();
      // Background
      ctx.fillStyle = 'rgba(20,10,35,0.92)';
      ctx.fillRect(sx, cardY, cardW, cardH);
      // Border
      this._glow(t.color, 14);
      ctx.strokeStyle = t.color;
      ctx.lineWidth   = 2;
      ctx.strokeRect(sx, cardY, cardW, cardH);
      this._noGlow();
      // Top color bar
      ctx.fillStyle = t.color;
      ctx.fillRect(sx, cardY, cardW, 4);
      // Key hint
      ctx.font = this._f(13); ctx.textAlign = 'left';
      ctx.fillStyle = t.color;
      ctx.fillText(`[${i + 1}]`, sx + 10, cardY + 22);
      // Name
      ctx.textAlign = 'center';
      ctx.font      = this._f(26);
      ctx.fillStyle = t.color;
      ctx.fillText(t.label.toUpperCase(), sx + cardW / 2, cardY + 52);
      // Stat line — wrapped
      ctx.font = this._f(11);
      ctx.fillStyle = CONFIG.C_HUD_DIM;
      const statLines = this._wrapText(t.statLine, cardW - 20);
      statLines.forEach((ln, li) => ctx.fillText(ln, sx + cardW / 2, cardY + 72 + li * 14));
      // Description — wrapped
      ctx.font = this._f(13);
      ctx.fillStyle = CONFIG.C_HUD;
      const descLines = this._wrapText(t.desc, cardW - 20);
      const descStartY = cardY + 72 + statLines.length * 14 + 16;
      descLines.forEach((ln, li) => ctx.fillText(ln, sx + cardW / 2, descStartY + li * 16));
      // Flavor — wrapped
      ctx.font = this._f(11);
      ctx.fillStyle = CONFIG.C_HUD_DIM;
      const flavorLines = this._wrapText(t.flavor, cardW - 20);
      const flavorStartY = descStartY + descLines.length * 16 + 10;
      flavorLines.forEach((ln, li) => ctx.fillText(ln, sx + cardW / 2, flavorStartY + li * 14));
      ctx.restore();
    });

    ctx.textAlign = 'center';
    ctx.font      = this._f(14);
    ctx.fillStyle = CONFIG.C_HUD_DIM;
    ctx.fillText('Click a card or press  [1] [2] [3]  to choose', cx, cardY + cardH + 32);
  }

  // ── Level-up perk selection ───────────────────────────────────────────────
  drawLevelUp(player, offers) {
    const { ctx, canvas } = this;
    const cw = canvas.width, ch = canvas.height;
    const cx = cw / 2;

    // Semi-transparent overlay — game still visible behind it
    ctx.fillStyle = 'rgba(5,15,5,0.82)';
    ctx.fillRect(0, 0, cw, ch);

    ctx.textAlign = 'center';
    ctx.font      = this._f(48);
    this._glow('#60FFA0', 28);
    ctx.fillStyle = '#60FFA0';
    ctx.fillText(`LEVEL  ${player.level}  UP!`, cx, ch / 2 - 138);
    this._noGlow();

    ctx.font      = this._f(16);
    ctx.fillStyle = CONFIG.C_HUD_DIM;
    ctx.fillText('Choose a permanent perk:', cx, ch / 2 - 102);

    const RARITY_COLORS = {
      COMMON: '#AAAAAA', UNCOMMON: '#4499FF', RARE: '#FFD040',
      EPIC: '#CC44FF', LEGENDARY: '#FF8020',
    };

    const cardW  = 220, cardH = 160, gap = 22;
    const totalW = 3 * cardW + 2 * gap;
    const startX = (cw - totalW) / 2;
    const cardY  = ch / 2 - cardH / 2 + 28;

    for (let i = 0; i < 3; i++) {
      const sx  = startX + i * (cardW + gap);
      const off = offers[i];
      if (!off) continue;
      const rc = RARITY_COLORS[off.rarity] ?? '#aaa';
      ctx.save();
      ctx.fillStyle = 'rgba(10,25,12,0.94)';
      ctx.fillRect(sx, cardY, cardW, cardH);
      this._glow(rc, 12);
      ctx.strokeStyle = rc; ctx.lineWidth = 2;
      ctx.strokeRect(sx, cardY, cardW, cardH);
      this._noGlow();
      ctx.fillStyle = rc;
      ctx.fillRect(sx, cardY, cardW, 3);
      // Index
      ctx.textAlign = 'left'; ctx.font = this._f(13);
      ctx.fillStyle = rc;
      ctx.fillText(`[${i + 1}]`, sx + 10, cardY + 20);
      // Name
      ctx.textAlign = 'center';
      ctx.font = this._f(21); ctx.fillStyle = CONFIG.C_HUD;
      ctx.fillText(off.name, sx + cardW / 2, cardY + 42);
      // Rarity
      ctx.font = this._f(12); ctx.fillStyle = rc;
      ctx.fillText(off.rarity, sx + cardW / 2, cardY + 60);
      // Description (wrapped)
      ctx.font = this._f(13); ctx.fillStyle = CONFIG.C_HUD_DIM;
      const descLines = this._wrapText(off.desc, cardW - 16);
      let descY = cardY + 76;
      for (const dline of descLines) {
        ctx.fillText(dline, sx + cardW / 2, descY);
        descY += 16;
      }
      // Flavor
      ctx.font = this._f(11); ctx.fillStyle = '#443355';
      ctx.fillText(off.flavor, sx + cardW / 2, cardY + 138);
      ctx.restore();
    }

    ctx.textAlign = 'center';
    ctx.font      = this._f(13);
    ctx.fillStyle = CONFIG.C_HUD_DIM;
    ctx.fillText('Click a card or press  [1] [2] [3]', cx, cardY + cardH + 28);
  }

  drawCursor(input) {
    if (!input.mouseOn) return;
    const { ctx } = this;
    const x = Math.round(input.mouseX), y = Math.round(input.mouseY);
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth   = 1.5;
    ctx.beginPath();
    ctx.moveTo(x - 9, y); ctx.lineTo(x + 9, y);
    ctx.moveTo(x, y - 9); ctx.lineTo(x, y + 9);
    ctx.stroke();
    ctx.restore();
  }

  // ── DARKNESS modifier — radial visibility mask ────────────────────────────
  drawDarkness(player) {
    const { ctx, canvas } = this;
    const sx  = player.x - this.camX;
    const sy  = player.y - this.camY;
    const r   = 160;

    ctx.save();
    const grad = ctx.createRadialGradient(sx, sy, r * 0.3, sx, sy, r);
    grad.addColorStop(0,   'rgba(0,0,0,0)');
    grad.addColorStop(0.6, 'rgba(0,0,0,0.82)');
    grad.addColorStop(1,   'rgba(0,0,0,0.97)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
  }

  // ── Achievement toast ─────────────────────────────────────────────────────
  drawAchievementToast(toast) {
    if (!toast) return;
    const { ctx, canvas } = this;
    const { def, timer }  = toast;
    const maxTimer        = 3.5;
    const age             = timer / maxTimer; // 1→0

    // Slide in from top, hold, slide out
    const slideIn  = age > 0.85 ? (1 - age) / 0.15 : 1;
    const slideOut = age < 0.18 ? age / 0.18 : 1;
    const fade     = Math.min(slideIn, slideOut);
    const yOff     = (1 - fade) * -80;

    const w = 320, h = 60;
    const x = canvas.width / 2 - w / 2;
    const y = 80 + yOff;

    ctx.save();
    ctx.globalAlpha = fade;

    // Background
    ctx.fillStyle   = 'rgba(20,10,35,0.92)';
    ctx.strokeStyle = '#FFD040';
    ctx.lineWidth   = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 6);
    ctx.fill();
    ctx.stroke();

    // Gold achievement header
    ctx.textAlign = 'left';
    ctx.font      = this._f(11);
    ctx.fillStyle = '#FFD040';
    ctx.fillText('ACHIEVEMENT UNLOCKED', x + 14, y + 17);

    // Icon + name
    ctx.font      = this._f(20);
    ctx.fillStyle = '#F0E8C8';
    ctx.fillText(`${def.icon}  ${def.name}`, x + 14, y + 40);

    // Description right-side
    ctx.textAlign = 'right';
    ctx.font      = this._f(11);
    ctx.fillStyle = '#8A8070';
    ctx.fillText(def.desc, x + w - 14, y + 40);

    ctx.restore();
  }
}
