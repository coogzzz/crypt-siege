import { CONFIG } from './config.js';

// ── Animation tables (fps / frames per state) ─────────────────────────────────
const P_ANIM = {
  idle:    { fps: 8,  frames: 6 },
  walk:    { fps: 10, frames: 8 },
  attack1: { fps: 18, frames: 6 },
  attack2: { fps: 18, frames: 6 },
  attack3: { fps: 18, frames: 9 },
  hurt:    { fps: 14, frames: 4 },
  death:   { fps: 8,  frames: 4 },
};
const E_ANIM = {
  idle:    { fps: 8,  frames: 6 },
  walk:    { fps: 10, frames: 8 },
  attack:  { fps: 15, frames: 6 },
  hurt:    { fps: 14, frames: 4 },
  death:   { fps: 8,  frames: 4 },
};

// ─────────────────────────────────────────────────────────────────────────────
// Enemy type definitions
// ─────────────────────────────────────────────────────────────────────────────
export const ENEMY_TYPES = {
  GRUNT: {
    id: 'GRUNT', name: 'Crypt Grunt',
    maxHp: 22, speed: 108, damage: 12,
    attackRange: 42, attackCooldown: 1.5, telegraphTime: 0.6,
    detectRange: 3200, size: 20,
    lootChance: 0.60, lootRarity: 'COMMON', xp: 10,
  },
  RANGED: {
    id: 'RANGED', name: 'Crypt Archer',
    maxHp: 15, speed: 72, damage: 9,
    attackRange: 270, minAttackRange: 130,
    attackCooldown: 2.1, telegraphTime: 0.75,
    detectRange: 3200, size: 17,
    projectileSpeed: 290,
    lootChance: 0.70, lootRarity: 'UNCOMMON', xp: 14,
  },
  FAST: {
    id: 'FAST', name: 'Crypt Wraith',
    maxHp: 11, speed: 195, damage: 7,
    attackRange: 32, attackCooldown: 0.75, telegraphTime: 0.28,
    detectRange: 3500, size: 15,
    lootChance: 0.50, lootRarity: 'COMMON', xp: 8,
  },
  SHIELDED: {
    id: 'SHIELDED', name: 'Crypt Guardian',
    maxHp: 35, speed: 90, damage: 14,
    attackRange: 46, attackCooldown: 1.7, telegraphTime: 0.65,
    detectRange: 3200, size: 20,
    lootChance: 0.65, lootRarity: 'UNCOMMON', xp: 16,
    shieldHp: 3,
  },
  SUMMONER: {
    id: 'SUMMONER', name: 'Crypt Summoner',
    maxHp: 28, speed: 74, damage: 4,
    attackRange: 240, minAttackRange: 170,
    attackCooldown: 3.0, telegraphTime: 0.8,
    detectRange: 3200, size: 17,
    lootChance: 0.80, lootRarity: 'RARE', xp: 22,
    summonCooldown: 8.0, summonCount: 2, summonType: 'SKELETON',
  },
  HEALER: {
    id: 'HEALER', name: 'Crypt Shaman',
    maxHp: 20, speed: 82, damage: 5,
    attackRange: 38, attackCooldown: 2.2, telegraphTime: 0.6,
    detectRange: 3200, size: 17,
    lootChance: 0.75, lootRarity: 'UNCOMMON', xp: 18,
    healRadius: 115, healAmount: 6, healCooldown: 3.8,
  },
  SKELETON: {
    id: 'SKELETON', name: 'Crypt Skeleton',
    maxHp: 9, speed: 148, damage: 8,
    attackRange: 38, attackCooldown: 1.3, telegraphTime: 0.38,
    detectRange: 3200, size: 15,
    lootChance: 0.40, lootRarity: 'UNCOMMON', xp: 12,
  },
  BOSS_LICH: {
    id: 'BOSS_LICH', name: 'Void Lich',
    maxHp: 280, speed: 62, damage: 14,
    attackRange: 340, minAttackRange: 160,
    attackCooldown: 1.8, telegraphTime: 0.9,
    detectRange: 9999, size: 38,
    lootChance: 1.0, lootRarity: 'EPIC', xp: 200,
    isBoss: true, phase2Threshold: 0.5,
    stompRadius: 0, stompDamage: 0, stompCooldown: 999,
    projectileSpeed: 330,
  },
  BOSS_GOLEM: {
    id: 'BOSS_GOLEM', name: 'Stone Golem',
    maxHp: 220, speed: 78, damage: 22,
    attackRange: 62, attackCooldown: 2.0, telegraphTime: 1.1,
    detectRange: 9999, size: 40,
    lootChance: 1.0, lootRarity: 'RARE', xp: 120,
    isBoss: true, phase2Threshold: 0.5,
    stompCooldown: 4.2, stompRadius: 75, stompDamage: 22,
  },
  // ── New enemy types ───────────────────────────────────────────────────────
  MIRROR: {
    id: 'MIRROR', name: 'Mirror Knight',
    maxHp: 30, speed: 82, damage: 12,
    attackRange: 44, attackCooldown: 1.6, telegraphTime: 0.7,
    detectRange: 3200, size: 20,
    lootChance: 0.75, lootRarity: 'RARE', xp: 20,
    mirrorReflect: 0.45,
  },
  SPELLCASTER: {
    id: 'SPELLCASTER', name: 'Void Hexer',
    maxHp: 18, speed: 65, damage: 8,
    attackRange: 260, minAttackRange: 140,
    attackCooldown: 2.4, telegraphTime: 0.85,
    detectRange: 3200, size: 16,
    projectileSpeed: 270, poisonCloud: true,
    lootChance: 0.80, lootRarity: 'RARE', xp: 22,
  },
  BERSERKER_ENEMY: {
    id: 'BERSERKER_ENEMY', name: 'Blood Berserker',
    maxHp: 28, speed: 88, damage: 16,
    attackRange: 44, attackCooldown: 1.2, telegraphTime: 0.5,
    detectRange: 3200, size: 19,
    lootChance: 0.70, lootRarity: 'RARE', xp: 18,
    berserkThreshold: 0.4,
  },
  THIEF: {
    id: 'THIEF', name: 'Crypt Thief',
    maxHp: 14, speed: 175, damage: 6,
    attackRange: 36, attackCooldown: 1.0, telegraphTime: 0.32,
    detectRange: 3500, size: 15,
    lootChance: 0.65, lootRarity: 'UNCOMMON', xp: 14,
    goldSteal: 8,
  },
  PHASE: {
    id: 'PHASE', name: 'Phase Wraith',
    maxHp: 16, speed: 160, damage: 10,
    attackRange: 38, attackCooldown: 0.9, telegraphTime: 0.35,
    detectRange: 3500, size: 16,
    lootChance: 0.70, lootRarity: 'RARE', xp: 20,
    phaseCycleDur: 4.0, phaseActiveDur: 1.8,
  },
};

export const ENEMY_STATE = Object.freeze({
  IDLE: 'IDLE', CHASING: 'CHASING',
  TELEGRAPHING: 'TELEGRAPHING', DEAD: 'DEAD',
});

// ─────────────────────────────────────────────────────────────────────────────
// Player
// ─────────────────────────────────────────────────────────────────────────────
export class Player {
  constructor(x, y) {
    this.x = x; this.y = y;
    this.maxHp = CONFIG.PLAYER_HP;
    this.hp    = CONFIG.PLAYER_HP;
    this.size  = CONFIG.PLAYER_SIZE;

    this.weapon = {
      name: 'Iron Sword', type: 'SWORD', rarity: 'COMMON',
      damage: 15, attackSpeed: 1.0, range: 62, arc: CONFIG.ATTACK_ARC, style: 'SWEEP',
      weaponClass: 'MAIN_MELEE', enchantments: [],
    };
    this.weapon2     = null;   // second weapon slot (empty at start)
    this.activeSlot  = 0;      // 0 → weapon, 1 → weapon2
    this.armor = {
      name: 'Leather Tunic', type: 'LIGHT', rarity: 'COMMON',
      defense: 0, speedMod: 1.0, maxHpBonus: 0,
    };

    this.facing          = 0;
    this.attackTimer     = 0;
    this.attackAnimTimer = 0;
    this.invulnTimer     = 0;
    this.flashTimer      = 0;
    this.knockbackVx     = 0;
    this.knockbackVy     = 0;
    this.dead            = false;
    this.gold            = 0;
    this.shards          = 0;
    this.xp              = 0;

    this.artifactCooldown = 0;
    this.artifactMaxCool  = 8.0;

    // Upgrade multipliers (modified by shop)
    this.damageMult  = 1.0;
    this.speedMult   = 1.0;
    this.invulnBonus = 0;

    // Dash / dodge roll
    this.dashCooldown  = 0;
    this.dashMaxCool   = 1.4;
    this.dashTimer     = 0;
    this.dashDuration  = 0.17;
    this._dashVx       = 0;
    this._dashVy       = 0;
    this.isDashing     = false;

    // XP level-up perk system
    this.level        = 1;
    this.xpPool       = 0;     // XP toward next perk; resets each level
    this.xpToNext     = 60;    // threshold; grows 40% per level
    this._pendingPerk = false;

    // Artifact slot 2 — found as loot
    this.artifact2     = null;
    this.artifact2Cool = 0;

    // Battle Cry artifact timer
    this._battleCryTimer = 0;

    // Perk runtime flags (set by perks.js apply(), consumed in main.js)
    // All default to falsy so checks are safe before perks are taken

    // Animation state
    this.anim      = 'idle';   // key into P_ANIM
    this.animFrame = 0;
    this.animTimer = 0;
    this.animFlipX = false;    // flip sprite horizontally when facing left
    this.isMoving  = false;    // set each frame by main.js
  }

  get activeWeapon()   { return (this.activeSlot === 1 && this.weapon2) ? this.weapon2 : this.weapon; }
  get attackCooldown() { return 1 / this.activeWeapon.attackSpeed; }
  get canAttack()      { return this.attackTimer <= 0; }
  get isInvuln()       { return this.invulnTimer > 0; }
  get effectiveSpeed() { return CONFIG.PLAYER_SPEED * this.armor.speedMod * this.speedMult; }

  swapWeapons() {
    if (!this.weapon2) return false;
    this.activeSlot ^= 1;
    return true;
  }

  equipWeapon(item, slot) {
    if (slot === 1) this.weapon2 = item;
    else            this.weapon  = item;
  }

  takeDamage(amount) {
    if (this.isInvuln || this.dead) return 0;
    const dmg = Math.max(1, amount - this.armor.defense);
    this.hp = Math.max(0, this.hp - dmg);
    this.invulnTimer = CONFIG.PLAYER_INVULN + this.invulnBonus;
    this.flashTimer  = 0.22;
    // Second Wind armor enchantment — survive one killing blow per wave
    if (this.hp <= 0 && this._hasSecondWind && this._secondWind) {
      this.hp          = 1;
      this._secondWind = false;
    }

    if (this.hp <= 0) {
      this.dead = true;
      this.anim = 'death'; this.animFrame = 0; this.animTimer = 0;
    } else {
      this.anim = 'hurt'; this.animFrame = 0; this.animTimer = 0;
    }
    return dmg;
  }

  heal(amount) { this.hp = Math.min(this.maxHp, this.hp + amount); }

  // Collision + world-bounds clamping are handled externally (main.js + map).
  update(dt) {
    if (this.attackTimer      > 0) this.attackTimer      = Math.max(0, this.attackTimer      - dt);
    if (this.attackAnimTimer  > 0) this.attackAnimTimer  = Math.max(0, this.attackAnimTimer  - dt);
    if (this.invulnTimer      > 0) this.invulnTimer      = Math.max(0, this.invulnTimer      - dt);
    if (this.flashTimer       > 0) this.flashTimer       = Math.max(0, this.flashTimer       - dt);
    if (this.artifactCooldown  > 0) this.artifactCooldown  = Math.max(0, this.artifactCooldown  - dt);
    if (this.artifact2Cool     > 0) this.artifact2Cool     = Math.max(0, this.artifact2Cool     - dt);
    if (this._battleCryTimer   > 0) this._battleCryTimer   = Math.max(0, this._battleCryTimer   - dt);

    this.x += this.knockbackVx * dt;
    this.y += this.knockbackVy * dt;
    this.knockbackVx *= Math.pow(0.04, dt);
    this.knockbackVy *= Math.pow(0.04, dt);

    // ── Animation tick ─────────────────────────────────────────────────────
    const cfg = P_ANIM[this.anim] || P_ANIM.idle;
    this.animTimer += dt;
    if (this.animTimer >= 1 / cfg.fps) {
      this.animTimer -= 1 / cfg.fps;
      this.animFrame++;
      if (this.animFrame >= cfg.frames) {
        if (this.anim === 'death') {
          this.animFrame = cfg.frames - 1; // hold last frame
        } else if (this.anim === 'hurt' || this.anim.startsWith('attack')) {
          this.anim = this.isMoving ? 'walk' : 'idle';
          this.animFrame = 0;
        } else {
          this.animFrame = 0; // loop idle / walk
        }
      }
    }
    // Facing flip
    this.animFlipX = Math.cos(this.facing) < 0;
  }

  tryAttack() {
    if (!this.canAttack) return false;
    this.attackTimer     = this.attackCooldown;
    this.attackAnimTimer = CONFIG.ATTACK_ANIM_DUR;
    // attack state is set by main.js (style-specific: attack1/2/3)
    return true;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Enemy
// ─────────────────────────────────────────────────────────────────────────────
export class Enemy {
  constructor(type, x, y, waveScale = 1.0) {
    const d = ENEMY_TYPES[type];
    this.typeDef         = d;
    this.type            = type;
    this.name            = d.name;
    this.x = x; this.y = y;
    this.maxHp           = Math.round(d.maxHp * waveScale);
    this.hp              = this.maxHp;
    this.speed           = d.speed;
    this.damage          = Math.round(d.damage * waveScale);
    this.attackRange     = d.attackRange;
    this.minAttackRange  = d.minAttackRange || 0;
    this.attackCooldown    = d.attackCooldown;
    this.telegraphTime     = d.telegraphTime;
    this.telegraphTimeFull = d.telegraphTime; // keep original for progress calc
    this.detectRange     = d.detectRange;
    this.size            = d.size;
    this.projectileSpeed = d.projectileSpeed || 0;
    this.lootChance      = d.lootChance;
    this.lootRarity      = d.lootRarity;
    this.xp              = Math.round(d.xp * waveScale);
    this.isBoss          = !!d.isBoss;
    this.phase2Threshold = d.phase2Threshold || null;
    this.inPhase2        = false;

    this.state               = ENEMY_STATE.IDLE;
    this.attackCooldownTimer = 0;
    this.telegraphTimer      = 0;
    this.hitFlashTimer       = 0;
    this.phase2FlashTimer    = 0;
    this.knockbackVx         = 0;
    this.knockbackVy         = 0;
    this.facingAngle         = Math.random() * Math.PI * 2;
    this.dead                = false;
    this.deathTimer          = 0;

    // Wall-steering: set by main.js when the enemy is pushed back by a wall
    this.steeringBias  = 0;
    this.steeringTimer = 0;

    // Flags consumed by main.js each frame
    this.isAttacking       = false;
    this.pendingProjectile = null;
    this.pendingStomp      = false;

    // Elite flag — set externally by spawner
    this.isElite = false;

    // Stuck-on-geometry counter
    this._stuckCount = 0;

    // Pathfinding state
    this._path            = [];
    this._pathIndex       = 0;
    this._pathTimer       = 0;
    this._lastPlayerTileX = -1;
    this._lastPlayerTileY = -1;
    this._hasLOS          = true;   // set by main.js each frame via hasLineOfSight
    this._moveAngle       = 0;      // smoothly interpolated movement direction

    // Shield (Crypt Guardian)
    if (d.shieldHp) {
      this._shieldHp      = d.shieldHp;
      this._shieldBroken  = false;
    }

    // Void Lich phase-2 flag
    if (this.type === 'BOSS_LICH') {
      this.pendingVoidRifts = false;
    }

    // Healer ability
    if (d.healRadius) {
      this._healCooldown = d.healCooldown ?? 3.8;
    }

    // Summoner ability
    if (d.summonCooldown) {
      this._summonCooldown  = 3.0;  // first summon after 3s
      this._summonedTotal   = 0;
    }

    // Slow factor (set by Void Rift artifact, decays in main.js)
    this._slowFactor = 1.0;
    this._slowTimer  = 0;

    // Mirror Knight — reflect damage
    if (d.mirrorReflect) this._mirrorReflect = d.mirrorReflect;

    // Berserker — enrage at low HP
    if (d.berserkThreshold) {
      this._berserkThreshold = d.berserkThreshold;
      this._berserkTriggered = false;
    }

    // Thief — steal gold on hit
    if (d.goldSteal) this._goldSteal = d.goldSteal;

    // Phase Wraith — periodic phasing
    if (d.phaseCycleDur) {
      this._phaseCycleDur  = d.phaseCycleDur;
      this._phaseActiveDur = d.phaseActiveDur;
      this._phaseTimer     = d.phaseCycleDur * 0.6; // first phase after 60% of cycle
      this._isPhasing      = false;
    }

    // Spellcaster — projectiles spawn poison clouds
    if (d.poisonCloud) this._poisonCloud = true;

    // Boss stomp ability
    if (d.isBoss) {
      this._stompCooldown = 0;               // starts ready
      this._stompMaxCool  = d.stompCooldown ?? 4.5;
      this.stompRadius    = d.stompRadius   ?? 120;
      this.stompDamage    = d.stompDamage   ?? 20;

      // ── OSRS-inspired boss mechanics ──────────────────────────────────
      // Adds phase: boss goes immune at 50% HP, spawns adds, immune until cleared
      this._addsPhaseTriggered = false;
      this._addsPhaseImmune    = false;

      // Special attack (Golem: boulder roll; Lich: void cage)
      this._specialCooldown = 12.0; // first special after 12s
      this._specialWarning  = 0;    // counts down when warning is active
      this._specialType     = this.type === 'BOSS_LICH' ? 'CAGE' : 'BOULDER';

      // Enrage timer: if fight > 90s, boss permanently rages (+50% dmg/spd)
      this._fightTimer   = 0;
      this._enrageTimer  = 90.0;
      this._isEnraged    = false;
    }

    // Animation state
    this.anim      = 'idle';
    this.animFrame = 0;
    this.animTimer = 0;
    this.animFlipX = false;
  }

  takeDamage(amount) {
    if (this.dead) return 0;
    // Shield absorbs ~55% of each hit until broken
    let actual = amount;
    if (this._shieldHp > 0) {
      actual = Math.max(1, Math.ceil(amount * 0.45));
      this._shieldHp--;
      if (this._shieldHp <= 0) this._shieldBroken = true;
    }
    this.hp = Math.max(0, this.hp - actual);
    this.hitFlashTimer = 0.18;

    if (this.phase2Threshold && !this.inPhase2 && this.hp / this.maxHp <= this.phase2Threshold) {
      this.inPhase2         = true;
      this.phase2FlashTimer = 0.7;
      this.speed           *= 1.55;
      this.damage           = Math.round(this.damage * 1.45);
      this.attackCooldown  *= 0.65;
      if (this.type === 'BOSS_LICH') this.pendingVoidRifts = true;
    }

    if (this.hp <= 0) {
      this.dead = true; this.deathTimer = 0.45;
      this.anim = 'death'; this.animFrame = 0; this.animTimer = 0;
    } else if (this.anim !== 'attack') {
      this.anim = 'hurt'; this.animFrame = 0; this.animTimer = 0;
    }
    return actual;
  }

  // arena parameter removed — collision resolved externally by main.js + map
  update(dt, player) {
    if (this.dead) {
      this.deathTimer = Math.max(0, this.deathTimer - dt);
      // Tick death animation
      this._tickAnim(dt);
      return;
    }

    if (this.hitFlashTimer    > 0) this.hitFlashTimer    = Math.max(0, this.hitFlashTimer    - dt);
    if (this.phase2FlashTimer > 0) this.phase2FlashTimer = Math.max(0, this.phase2FlashTimer - dt);
    if (this.attackCooldownTimer > 0) this.attackCooldownTimer = Math.max(0, this.attackCooldownTimer - dt);
    if (this.steeringTimer    > 0) {
      this.steeringTimer = Math.max(0, this.steeringTimer - dt);
      if (this.steeringTimer <= 0) this.steeringBias = 0;
    }

    // Knockback
    this.x += this.knockbackVx * dt;
    this.y += this.knockbackVy * dt;
    this.knockbackVx *= Math.pow(0.04, dt);
    this.knockbackVy *= Math.pow(0.04, dt);

    const dx    = player.x - this.x, dy = player.y - this.y;
    const dist  = Math.hypot(dx, dy);
    const angle = Math.atan2(dy, dx);

    switch (this.state) {
      case ENEMY_STATE.IDLE:
        if (dist < this.detectRange) this.state = ENEMY_STATE.CHASING;
        this._setAnim('idle');
        break;

      case ENEMY_STATE.CHASING: {
        this.facingAngle = angle; // always look at player
        const effSpeed = this.speed * this._slowFactor;

        // ── Movement direction ───────────────────────────────────────────
        // Strategy:
        //   LOS clear  → direct angle (no pathfinding, perfectly smooth)
        //   LOS blocked → follow A* waypoints set by main.js
        //   If path is stale / empty → fallback to steering bias

        let targetAngle = angle; // direct toward player by default

        if (!this._hasLOS && this._path.length > 0) {
          // Advance waypoint index when close enough
          while (this._pathIndex < this._path.length - 1) {
            const wp = this._path[this._pathIndex];
            if (Math.hypot(wp.x - this.x, wp.y - this.y) < 28) {
              this._pathIndex++;
            } else break;
          }
          const wp = this._path[Math.min(this._pathIndex, this._path.length - 1)];
          targetAngle = Math.atan2(wp.y - this.y, wp.x - this.x);
        } else if (!this._hasLOS && this._path.length === 0) {
          // No path yet — use steering bias to unstick
          targetAngle = angle + this.steeringBias;
        }

        // Smooth interpolation: lerp _moveAngle toward targetAngle
        // This eliminates jitter when path recalculates
        if (this._moveAngle === undefined) this._moveAngle = targetAngle;
        const da = targetAngle - this._moveAngle;
        const daNorm = Math.atan2(Math.sin(da), Math.cos(da)); // wrap to [-π, π]
        const lerpSpeed = this._hasLOS ? 14 : 9; // faster when direct-chasing
        this._moveAngle += daNorm * Math.min(1, lerpSpeed * dt);

        if (this.minAttackRange > 0 && dist < this.minAttackRange) {
          this.x -= Math.cos(angle) * effSpeed * dt;
          this.y -= Math.sin(angle) * effSpeed * dt;
        } else if (dist > this.attackRange) {
          this.x += Math.cos(this._moveAngle) * effSpeed * dt;
          this.y += Math.sin(this._moveAngle) * effSpeed * dt;
        }

        // Boss stomp — triggers when player enters stomp radius
        if (this.isBoss) {
          if (this._stompCooldown > 0) this._stompCooldown -= dt;
          // Stomp only fires when player literally walks UNDER the boss (≤ boss size),
          // with a long cooldown — it's a punishment mechanic, not a primary attack
          if (this._stompCooldown <= 0 && dist < this.size * 0.9) {
            this._stompCooldown = this._stompMaxCool * 2.5; // much longer CD
            this.pendingStomp   = true;
          }
        }

        if (dist <= this.attackRange && this.attackCooldownTimer <= 0) {
          this.state = ENEMY_STATE.TELEGRAPHING;
          this.telegraphTimer = this.telegraphTime;
          this._setAnim('attack');
        } else {
          this._setAnim('walk');
        }
        break;
      }

      case ENEMY_STATE.TELEGRAPHING:
        this.telegraphTimer -= dt;
        if (this.telegraphTimer <= 0) {
          this.isAttacking         = true;
          this.attackCooldownTimer = this.attackCooldown;
          if (this.projectileSpeed > 0) {
            this.pendingProjectile = {
              x: this.x, y: this.y,
              vx: Math.cos(angle) * this.projectileSpeed,
              vy: Math.sin(angle) * this.projectileSpeed,
              damage: this.damage,
            };
          }
          this.state = ENEMY_STATE.CHASING;
        }
        break;
    }

    // Phase Wraith cycling
    if (this._phaseTimer !== undefined) {
      this._phaseTimer -= dt;
      if (this._isPhasing) {
        if (this._phaseTimer <= 0) {
          this._isPhasing  = false;
          this._phaseTimer = this._phaseCycleDur;
        }
      } else {
        if (this._phaseTimer <= 0) {
          this._isPhasing  = true;
          this._phaseTimer = this._phaseActiveDur;
        }
      }
    }

    // Tick animation
    this._tickAnim(dt);
    // Sprite flip based on facing
    this.animFlipX = Math.cos(this.facingAngle) < 0;
  }

  _setAnim(state) {
    if (this.anim !== state && this.anim !== 'death' && this.anim !== 'hurt') {
      this.anim = state; this.animFrame = 0; this.animTimer = 0;
    }
  }

  _tickAnim(dt) {
    const cfg = E_ANIM[this.anim] || E_ANIM.idle;
    this.animTimer += dt;
    if (this.animTimer >= 1 / cfg.fps) {
      this.animTimer -= 1 / cfg.fps;
      this.animFrame++;
      if (this.animFrame >= cfg.frames) {
        if (this.anim === 'death') {
          this.animFrame = cfg.frames - 1;
        } else if (this.anim === 'hurt') {
          this.anim = 'walk'; this.animFrame = 0;
        } else if (this.anim === 'attack') {
          this.anim = 'walk'; this.animFrame = 0;
        } else {
          this.animFrame = 0;
        }
      }
    }
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Projectile — update() no longer needs arena; bounds checked via dunMap in main
// ─────────────────────────────────────────────────────────────────────────────
export class Projectile {
  constructor({ x, y, vx, vy, damage, owner = 'enemy', color = '#FF4040', size = 5, maxRange = 0 }) {
    this.x = x; this.y = y;
    this.vx = vx; this.vy = vy;
    this.damage   = damage;
    this.owner    = owner;
    this.color    = color;
    this.size     = size;
    this.maxRange = maxRange;
    this._dist    = 0;
    this.dead     = false;
  }

  update(dt) {
    const step = Math.hypot(this.vx, this.vy) * dt;
    this.x     += this.vx * dt;
    this.y     += this.vy * dt;
    if (this.maxRange > 0) {
      this._dist += step;
      if (this._dist > this.maxRange) this.dead = true;
    }
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// LootDrop
// ─────────────────────────────────────────────────────────────────────────────
export class LootDrop {
  constructor(x, y, item) {
    this.x = x; this.y = y;
    this.item     = item;
    this.lifetime = CONFIG.LOOT_LIFETIME;
    this.phase    = Math.random() * Math.PI * 2;
    this.dead     = false;
  }

  update(dt) {
    this.lifetime -= dt;
    this.phase    += dt * 2.2;
    if (this.lifetime <= 0) this.dead = true;
  }

  get drawY() { return this.y + Math.sin(this.phase) * 3.5; }
}
