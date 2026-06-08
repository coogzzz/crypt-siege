import { CONFIG }    from './config.js';
import { Renderer }  from './renderer.js';
import { Input }     from './input.js';
import { Audio }     from './audio.js';
import { ScreenFX }  from './fx.js';
import { Storage }   from './storage.js';
import { Player, Enemy, Projectile, LootDrop } from './entities.js';
import { generateLoot, rollRarity, rollRarityBumped, compareWeapons, compareArmors,
         rerollWeaponEnchants, rerollArmorEnchants, reforgeWeapon, reforgeArmor,
         removeArmorPassives } from './loot.js';
import { TOTAL_WAVES, getWave } from './waves.js';
import { DungeonMap } from './map.js';
import { Sprites, weaponIconKey } from './sprites.js';
import { rollShopOffers, rollForgeOffers } from './shop.js';
import { rollPerks }       from './perks.js';
import { DIFFICULTY_TIERS, TIER_IDS } from './tiers.js';
import { ARTIFACT_DEFS, randomArtifact } from './artifacts.js';
import { Achievements } from './achievements.js';

const STATE = Object.freeze({
  TITLE:       'TITLE',
  TIER_SELECT: 'TIER_SELECT',
  WAVE_INTRO:  'WAVE_INTRO',
  PLAYING:     'PLAYING',
  PAUSED:      'PAUSED',
  LEVEL_UP:    'LEVEL_UP',
  WAVE_CLEAR:  'WAVE_CLEAR',
  SHOP:        'SHOP',
  RUN_SUMMARY: 'RUN_SUMMARY',
  GAME_OVER:   'GAME_OVER',
  VICTORY:     'VICTORY',
});

const STATE_DUR = { WAVE_INTRO: 2.2, WAVE_CLEAR: 2.6 };

// Wave modifiers — rolled each wave (2× null = ~40% no modifier)
const WAVE_MODIFIERS = [
  null, null,
  { id: 'ENRAGED',    label: 'ENRAGED',    color: '#FF5040', desc: 'All enemies +35% speed'        },
  { id: 'ECHO',       label: 'ECHO',       color: '#4488FF', desc: 'All enemies +60% HP'            },
  { id: 'BLOODLUST',  label: 'BLOODLUST',  color: '#FF2244', desc: 'Enemies heal on hit'            },
  { id: 'TIME_LIMIT', label: 'TIME_LIMIT', color: '#FFD040', desc: 'Clear in 60s or enemies fully heal' },
  { id: 'DARKNESS',   label: 'DARKNESS',   color: '#220033', desc: 'Reduced visibility'             },
  { id: 'PLAGUE',     label: 'PLAGUE',     color: '#44FF44', desc: 'You decay — kill to survive'    },
];

class Game {
  constructor() {
    this.canvas = document.getElementById('game');
    this._resize();
    window.addEventListener('resize', () => this._resize());

    this.renderer = new Renderer(this.canvas);
    this.input    = new Input(this.canvas);
    this.fx       = new ScreenFX();

    this.state      = STATE.TITLE;
    this.stateTimer = 0;
    this.time       = 0;

    this.dunMap      = null;
    this.player      = null;
    this.enemies     = [];
    this.projectiles = [];
    this.lootDrops   = [];
    this.waveIdx     = 0;
    this.notifications = [];
    this._waveJustClearedFinal = false;
    this.combo = { count: 0, timer: 0 };

    // Difficulty + level-up
    this.difficulty    = 'APPRENTICE';
    this.levelUpOffers = [];
    this._ownedPerkIds = [];

    // Adaptive scaling
    this._waveStartTime     = 0;
    this._lastWaveClearTime = 0;
    this._nextWaveBonus     = null;
    this._waveModifier      = null;
    this.totems             = [];
    this.voidRifts          = [];
    this.poisonClouds       = [];  // { x, y, r, life, maxLife, dmgCooldown }
    this.frozenEnemyTimer   = 0;   // global freeze blast remaining time
    this.summonedMinions    = [];  // necromancer minions (Enemy instances)
    // 5 fixed perk slots — keys 1-5 always map to slots 0-4.
    // Null = empty. Slots never shift, so keybinds are stable.
    // { perk, age, maxAge, incoming, incomingTimer }
    this.perkSlots          = Array(5).fill(null);
    this._activeFX          = 'void_pulse'; // current active FX (E key)
    this._fxCooldown        = 0;
    this._fxMaxCool         = 8.0;
    this.poisonedEnemies    = new Map(); // enemy → { stacks, timer }
    this._paused            = false;

    // Lives system
    this.lives              = 3;
    this._respawning        = false;

    // Achievement toast display
    this._achToast          = null; // { def, timer }

    // Wave time tracking (for TIME_LIMIT modifier)
    this._waveElapsed       = 0;
    this._timeLimitWarned   = false;

    // Plague modifier accumulator
    this._plagueKillTimer   = 0; // resets on kill; takes dmg when > 3s

    // Per-wave tracking for achievements
    this._waveDamageTaken   = 0;
    this._goldLostToThieves = 0;

    this.runStats = {
      kills: 0, damageDealt: 0, damageTaken: 0,
      bestCombo: 0, goldEarned: 0, wavesCleared: 0,
      perksChosen: [], outcome: 'death', runTime: 0, startTime: 0,
    };

    Sprites.load();
    this._bindInput();
    this._lastTs = null;
    requestAnimationFrame(ts => this._frame(ts));
  }

  _resize() {
    this.canvas.width  = window.innerWidth;
    this.canvas.height = window.innerHeight;
  }

  // ── Input ──────────────────────────────────────────────────────────────────
  _bindInput() {
    this.input.onPress(code => {
      Audio.init(); Audio.resume();
      if (code === 'Minus' || code === 'BracketLeft')  { this.renderer.cycleFontScale(-1); Audio.blip(); return; }
      if (code === 'Equal' || code === 'BracketRight') { this.renderer.cycleFontScale( 1); Audio.blip(); return; }

      if (this.state === STATE.TITLE || this.state === STATE.GAME_OVER || this.state === STATE.VICTORY) {
        if (code === 'Space' || code === 'Enter') { this._newGame(); return; }
      }
      if (this.state === STATE.RUN_SUMMARY) {
        if (code === 'Space' || code === 'Enter') { this._newGame(); return; }
      }
      if (this.state === STATE.PLAYING || this.state === STATE.PAUSED) {
        if (code === 'Space') { this._togglePause(); return; }
        // Perk slots claimable while paused too
        for (let d = 1; d <= 5; d++) {
          if (code === `Digit${d}` || code === `Numpad${d}`) {
            this._buyPerkSlot(d - 1); return;
          }
        }
      }
      if (this.state === STATE.PLAYING) {
        if (code === 'Escape')                             { this.state = STATE.TITLE; return; }
        if (code === 'KeyQ')                               { this._swapWeapon(); return; }
        if (code === 'KeyE')                               { this._useActiveFX(); return; }
        if (code === 'KeyC')                               { this._cycleFX(); return; }
        if (code === 'ShiftLeft' || code === 'ShiftRight') { this._dash(); return; }
        if (code === 'KeyR')                               { this._useArtifact2(); return; }
      }
      if (this.state === STATE.TIER_SELECT) {
        if (code === 'Digit1' || code === 'Numpad1') { this._selectTier('APPRENTICE'); return; }
        if (code === 'Digit2' || code === 'Numpad2') { this._selectTier('ADVENTURE');  return; }
        if (code === 'Digit3' || code === 'Numpad3') { this._selectTier('APOCALYPSE'); return; }
      }
      if (this.state === STATE.LEVEL_UP) {
        if (code === 'Digit1' || code === 'Numpad1') { this._applyPerk(0); return; }
        if (code === 'Digit2' || code === 'Numpad2') { this._applyPerk(1); return; }
        if (code === 'Digit3' || code === 'Numpad3') { this._applyPerk(2); return; }
      }
      if (this.state === STATE.SHOP) {
        if (code === 'Digit1' || code === 'Numpad1') { this._buyUpgrade(0); return; }
        if (code === 'Digit2' || code === 'Numpad2') { this._buyUpgrade(1); return; }
        if (code === 'Digit3' || code === 'Numpad3') { this._buyUpgrade(2); return; }
        if (code === 'Digit4' || code === 'Numpad4') { this._buyForge(0); return; }
        if (code === 'Digit5' || code === 'Numpad5') { this._buyForge(1); return; }
        if (code === 'Digit6' || code === 'Numpad6') { this._buyForge(2); return; }
        if (code === 'Digit7' || code === 'Numpad7') { this._buyForge(3); return; }
        if (code === 'KeyN' || code === 'Space' || code === 'Enter') { this._leaveShop(); return; }
      }
    });

    this.input.onClick((x, y) => {
      Audio.init(); Audio.resume();
      if (this.state === STATE.TITLE || this.state === STATE.GAME_OVER || this.state === STATE.VICTORY) {
        this._newGame(); return;
      }
      if (this.state === STATE.RUN_SUMMARY)  { this._newGame(); return; }
      if (this.state === STATE.PLAYING)     { this._playerAttack(x, y); return; }
      if (this.state === STATE.TIER_SELECT) { this._tierSelectClick(x, y); return; }
      if (this.state === STATE.LEVEL_UP)    { this._levelUpClick(x, y); return; }
      if (this.state === STATE.SHOP)        { this._shopClick(x, y); return; }
    });

    this.input.onRightClick(() => {
      Audio.init(); Audio.resume();
      if (this.state === STATE.PLAYING) this._useActiveFX();
    });
  }

  // ── New game ───────────────────────────────────────────────────────────────
  _newGame() {
    this.dunMap      = new DungeonMap(Date.now());
    this.player      = new Player(this.dunMap.playerStart.x, this.dunMap.playerStart.y);
    this.enemies     = [];
    this.projectiles = [];
    this.lootDrops   = [];
    this.notifications = [];
    this.waveIdx     = 0;
    this._waveJustClearedFinal = false;
    this.combo         = { count: 0, timer: 0 };
    this.shopOffers       = [];
    this.forgeOffers      = [];
    this._pendingMeteors  = [];
    this.shopSelected  = -1;
    this.levelUpOffers = [];
    this._ownedPerkIds = [];
    this._waveStartTime     = 0;
    this._lastWaveClearTime = 0;
    this._nextWaveBonus     = null;

    this.lives              = 3;
    this._respawning        = false;
    this._waveElapsed       = 0;
    this._timeLimitWarned   = false;
    this._plagueKillTimer   = 0;
    this._waveDamageTaken   = 0;
    this._goldLostToThieves = 0;
    this.renderer.snapCamera(this.player.x, this.player.y, this.dunMap.worldW, this.dunMap.worldH);
    this._enterState(STATE.TIER_SELECT);
  }

  _selectTier(tierId) {
    this.difficulty          = tierId;
    this.runStats.startTime  = this.time;
    this.fx.flash('rgba(90,200,255,0.3)', 0.4);
    Audio.waveStart();
    this._enterState(STATE.WAVE_INTRO);
  }

  _tierSelectClick(mx, my) {
    const cw = this.canvas.width, ch = this.canvas.height;
    const cardW = 260, cardH = 220, gap = 28;
    const totalW = 3 * cardW + 2 * gap;
    const startX = (cw - totalW) / 2;
    const cardY  = ch / 2 - cardH / 2 + 20;
    for (let i = 0; i < 3; i++) {
      const sx = startX + i * (cardW + gap);
      if (mx >= sx && mx <= sx + cardW && my >= cardY && my <= cardY + cardH) {
        this._selectTier(TIER_IDS[i]);
        return;
      }
    }
  }

  _enterState(s) { this.state = s; this.stateTimer = STATE_DUR[s] ?? 0; }

  // ── Artifact slot 2 ────────────────────────────────────────────────────────
  _useArtifact2() {
    const p = this.player;
    if (!p || p.dead || !p.artifact2 || p.artifact2Cool > 0) return;
    p.artifact2Cool = p.artifact2.cooldown;

    switch (p.artifact2.id) {
      case 'healing_totem':
        this.totems.push({ x: p.x, y: p.y, life: 5.0, maxLife: 5.0, healRate: 12, range: 85 });
        this.fx.burst(p.x, p.y, '#50FF80', 18, 160, 3);
        this.fx.flash('rgba(50,255,80,0.15)', 0.3);
        break;

      case 'battle_cry':
        p._battleCryTimer = 5.0;
        this.fx.burst(p.x, p.y, '#FF8020', 28, 230, 4);
        this.fx.flash('rgba(255,128,32,0.28)', 0.45);
        this.fx.shake(5, 220);
        Audio.bossRoar();
        break;

      case 'void_rift': {
        const radius = 165;
        let hit = 0;
        for (const e of this.enemies) {
          if (e.dead) continue;
          if (Math.hypot(e.x - p.x, e.y - p.y) < radius + e.size) {
            e._slowTimer  = 4.0;
            e._slowFactor = 0.28;
            hit++;
          }
        }
        this.fx.shockwave(p.x, p.y, radius);
        this.fx.flash('rgba(200,64,255,0.22)', 0.4);
        if (hit > 0) this.fx.pop(p.x, p.y - 55, `VOID RIFT x${hit}!`, true);
        break;
      }
    }
  }

  // ── Level-up perk system ───────────────────────────────────────────────────
  _openLevelUp() {
    this.levelUpOffers = rollPerks(3, this._ownedPerkIds);
    this._enterState(STATE.LEVEL_UP);
    this.fx.flash('rgba(100,255,160,0.22)', 0.5);
    this.fx.pop(this.player.x, this.player.y - 70, `LEVEL ${this.player.level}!`, true);
  }

  _applyPerk(idx) {
    const perk = this.levelUpOffers[idx];
    if (!perk) return;
    perk.apply(this.player);
    this._ownedPerkIds.push(perk.id);
    this.runStats.perksChosen.push(perk.name);
    this.fx.burst(this.player.x, this.player.y, '#60FFA0', 28, 260, 3);
    this.fx.flash('rgba(100,255,160,0.28)', 0.4);
    Audio.lootPickup();
    this._notify(`Perk: ${perk.name}`, perk.rarity);
    this._enterState(STATE.PLAYING);
  }

  // ── In-round perk slot purchase ────────────────────────────────────────────
  _buyPerkSlot(idx) {
    const slot = this.perkSlots[idx];
    if (!slot || slot.perk == null) return;
    slot.perk.apply(this.player);
    this._ownedPerkIds.push(slot.perk.id);
    this.runStats.perksChosen.push(slot.perk.name);
    this.perkSlots[idx] = null; // clear slot — key 1-5 stays persistent
    this.fx.burst(this.player.x, this.player.y, '#60FFA0', 28, 260, 3);
    this.fx.flash('rgba(100,255,160,0.22)', 0.35);
    Audio.perkBuy();
    this._notify(`✦ ${slot.perk.name} — ${slot.perk.desc}`, slot.perk.rarity);
  }

  // ── Cycle active FX with C ─────────────────────────────────────────────────
  _cycleFX() {
    const FX_LIST  = ['void_pulse', 'necromancer', 'poison_cloud', 'freeze_blast', 'heal_pool', 'meteor_strike', 'chain_lightning', 'earthquake'];
    const FX_NAMES = { void_pulse:'Void Pulse', necromancer:'Necromancer', poison_cloud:'Poison Cloud', freeze_blast:'Freeze Blast', heal_pool:'Heal Pool', meteor_strike:'Meteor Strike', chain_lightning:'Chain Lightning', earthquake:'Earthquake' };
    const cur = FX_LIST.indexOf(this._activeFX);
    this._activeFX = FX_LIST[(cur + 1) % FX_LIST.length];
    Audio.blip();
    this._notify(`FX: ${FX_NAMES[this._activeFX]}  [E]`, 'UNCOMMON');
  }

  _levelUpClick(mx, my) {
    const cw = this.canvas.width, ch = this.canvas.height;
    const cardW = 220, cardH = 160, gap = 22;
    const totalW = 3 * cardW + 2 * gap;
    const startX = (cw - totalW) / 2;
    const cardY  = ch / 2 - cardH / 2 + 30;
    for (let i = 0; i < 3; i++) {
      const sx = startX + i * (cardW + gap);
      if (mx >= sx && mx <= sx + cardW && my >= cardY && my <= cardY + cardH) {
        this._applyPerk(i);
        return;
      }
    }
  }

  // ── Spawn wave ─────────────────────────────────────────────────────────────
  _spawnWave() {
    const wCfg      = getWave(this.waveIdx);
    const tierCfg   = DIFFICULTY_TIERS[this.difficulty];
    const tierScale = tierCfg.enemyScale;
    const p         = this.player;
    const pts       = this.dunMap.spawnPts;

    // Reset second-wind armor enchant for this wave
    if (p._hasSecondWind) p._secondWind = true;
    // Iron Will perk: +1 defense per wave
    if (p._waveDefense) p.armor.defense++;

    // Filter spawn points: far from player AND not wedged against pillars/walls
    const map = this.dunMap;
    const safeFromWalls = pts.filter(pt => {
      // Check 4 directions for wall proximity (48px buffer = 1.2 tiles)
      const buf = 48;
      return map.isFloor(pt.x - buf, pt.y) && map.isFloor(pt.x + buf, pt.y) &&
             map.isFloor(pt.x, pt.y - buf) && map.isFloor(pt.x, pt.y + buf);
    });
    const safePool = safeFromWalls.length >= 4 ? safeFromWalls : pts;
    const far      = safePool.filter(pt => Math.hypot(pt.x - p.x, pt.y - p.y) > 240);
    const pool     = far.length >= 3 ? far : safePool;
    const shuffled = [...pool].sort(() => Math.random() - 0.5);
    let ptIdx = 0;

    for (const group of wCfg.enemies) {
      for (let i = 0; i < group.count; i++) {
        const sp = shuffled[ptIdx % shuffled.length];
        ptIdx++;
        const e = new Enemy(group.type, sp.x, sp.y, wCfg.scale * tierScale);
        // ~18% of non-boss enemies are Elites
        if (!e.isBoss && Math.random() < 0.18) {
          e.isElite    = true;
          e.maxHp      = Math.round(e.maxHp * 2.2);
          e.hp         = e.maxHp;
          e.damage     = Math.round(e.damage * 1.5);
          e.speed     *= 1.18;
          e.lootChance = 1.0;
          e.lootRarity = 'RARE';
        }
        this.enemies.push(e);
      }
    }

    // Adaptive bonus: fast clear last wave → spawn one extra elite
    if (this._nextWaveBonus === 'elite' && !wCfg.isBoss) {
      const sp = shuffled[0];
      const bonus = new Enemy('GRUNT', sp.x, sp.y, wCfg.scale * tierScale);
      bonus.isElite = true;
      bonus.maxHp   = Math.round(bonus.maxHp * 2.2);
      bonus.hp      = bonus.maxHp;
      bonus.damage  = Math.round(bonus.damage * 1.5);
      bonus.speed  *= 1.18;
      bonus.lootChance = 1.0;
      bonus.lootRarity = 'RARE';
      this.enemies.push(bonus);
      this.fx.pop(p.x, p.y - 60, '⚡ BONUS ELITE!', true);
      this._nextWaveBonus = null;
    }

    // ── Wave modifier ──────────────────────────────────────────────────────
    this._waveModifier = this.waveIdx >= 2
      ? WAVE_MODIFIERS[Math.floor(Math.random() * WAVE_MODIFIERS.length)]
      : null;

    if (this._waveModifier) {
      for (const e of this.enemies) {
        if (e.isBoss) continue;
        if (this._waveModifier.id === 'ENRAGED')    e.speed *= 1.35;
        if (this._waveModifier.id === 'ECHO')      { e.maxHp = Math.round(e.maxHp * 1.6); e.hp = e.maxHp; }
        if (this._waveModifier.id === 'BLOODLUST')  e._bloodlust = true;
      }
      this.fx.pop(p.x, p.y - 80, `${this._waveModifier.label}!`, true);
    }

    this._waveStartTime   = this.time;
    this._waveElapsed     = 0;
    this._timeLimitWarned = false;
    this._plagueKillTimer = 0;
    this.totems           = [];
    this.voidRifts        = [];
    this.voidCages      = [];
    this.poisonClouds   = [];
    this.frozenEnemyTimer = 0;
    this.summonedMinions  = [];
    this.poisonedEnemies  = new Map();

    if (wCfg.isBoss) { Audio.bossRoar(); this.fx.flash('rgba(255,80,0,0.25)', 0.6); }
    else              { Audio.waveStart(); }
  }

  // ── Dash / dodge roll ─────────────────────────────────────────────────────
  _dash() {
    const p = this.player;
    if (!p || p.dead || p.dashCooldown > 0 || p.isDashing) return;
    const ax  = this.input.axis();
    const len = Math.hypot(ax.x, ax.y);
    // Dash direction: movement input, or facing direction if standing still
    const dx = len > 0.1 ? ax.x / len : Math.cos(p.facing);
    const dy = len > 0.1 ? ax.y / len : Math.sin(p.facing);
    p._dashVx      = dx * 600;
    p._dashVy      = dy * 600;
    p.dashTimer    = p.dashDuration;
    p.dashCooldown = p.dashMaxCool;
    p.isDashing    = true;
    // Full invuln for the duration of the dash
    p.invulnTimer  = Math.max(p.invulnTimer, p.dashDuration + 0.06);
    this.fx.burst(p.x, p.y, CONFIG.C_ACCENT, 14, 240, 2.5);
    Audio.swing();
  }

  // ── Weapon swap ────────────────────────────────────────────────────────────
  _swapWeapon() {
    const p = this.player;
    if (!p) return;
    if (p.swapWeapons()) {
      const wpn = p.activeWeapon;
      this.fx.pop(p.x, p.y - 30, `${wpn.name}`, true);
      this._notify(`Switched to: ${wpn.name}`, wpn.rarity);
    } else {
      this._notify('No second weapon equipped', 'COMMON');
    }
  }

  // ── Melee hit helper ───────────────────────────────────────────────────────
  _hitMelee(p, wpn, arcOverride = null, kbMult = 240) {
    const arc = arcOverride ?? wpn.arc;
    let hits = 0;
    for (const e of this.enemies) {
      if (e.dead) continue;
      const dx = e.x - p.x, dy = e.y - p.y;
      const dist = Math.hypot(dx, dy);
      if (dist > wpn.range + e.size) continue;

      let diff = Math.abs(Math.atan2(dy, dx) - p.facing);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      if (diff > arc) continue;

      // OSRS adds-phase immunity: boss cannot be damaged while adds are alive
      if (e._addsPhaseImmune) {
        this.fx.pop(e.x, e.y - e.size - 8, 'IMMUNE!', false, '#FFD040');
        continue;
      }
      const execMult    = (p._executioner  && e.hp / e.maxHp < 0.30) ? 1.5 : 1.0;
      const cryMult     = (p._battleCryTimer > 0) ? 1.7 : 1.0;
      // Arcane Surge stacks (+25% per stack, max 3)
      const surgeMult   = (p._arcaneSurge && p._arcaneSurgeStacks > 0)
        ? (1 + p._arcaneSurgeStacks * 0.25) : 1.0;
      // Backstab: 3× on first hit of each enemy (tracked per-enemy flag)
      const backstabMult = (p._backstab && !e._backstabHit) ? 3.0 : 1.0;
      if (p._backstab && !e._backstabHit) {
        e._backstabHit = true;
        this.fx.pop(e.x, e.y - e.size - 12, 'BACKSTAB!', false, '#BBAAFF');
      }
      // Berserker Rage: 1.5s berserk after AXE kill
      const rageMult = (p._berserkerRage && (p._berserkerTimer ?? 0) > 0) ? 1.6 : 1.0;
      let dmg = Math.round(wpn.damage * p.damageMult * execMult * cryMult * surgeMult * backstabMult * rageMult);

      // Apply weapon affixes: Crit Chance
      if (wpn._critChance && Math.random() < wpn._critChance) {
        dmg = Math.round(dmg * 1.6); // 60% bonus on crit
        this.fx.pop(e.x, e.y - 22, 'CRIT!', false, '#FF44FF');
      }

      const dealt    = e.takeDamage(dmg);
      this.runStats.damageDealt += dealt;

      // Mirror Knight: reflect portion of damage back to player
      if (e._mirrorReflect && dealt > 0 && !p.isInvuln) {
        const reflected = Math.max(1, Math.round(dealt * e._mirrorReflect));
        p.takeDamage(reflected);
        this.fx.pop(p.x, p.y - 26, `-${reflected} REFLECT!`, false, '#CCCCFF');
      }

      // Apply knockback affix
      let kbMultFinal = kbMult * (wpn._knockback ?? 1);
      const nd = dist || 1;
      e.knockbackVx = (dx / nd) * kbMultFinal;
      e.knockbackVy = (dy / nd) * kbMultFinal;

      // Apply lifesteal affix
      if (wpn._lifeSteal && dealt > 0) {
        const heal = Math.round(dealt * wpn._lifeSteal);
        p.hp = Math.min(p.maxHp, p.hp + heal);
        if (heal > 0) this.fx.pop(p.x, p.y - 20, `+${heal}`, false, '#FF4488');
      }

      // Apply poison affix
      if (wpn._poison && wpn._poison > 0) {
        const poisonDmg = wpn._poison * 2;
        e.takeDamage(poisonDmg);
        this.fx.pop(e.x, e.y - e.size - 20, `-${poisonDmg} poison!`, false, '#88FF44');
      }

      this.fx.pop(e.x, e.y - e.size - 8, `-${dmg}`);
      Audio.enemyHit();
      // Weapon enchantment: onHit
      for (const enc of (wpn.enchantments || [])) {
        if (enc.onHit) enc.onHit(p, e, { dmg, fx: this.fx, enemies: this.enemies });
      }
      hits++;
      if (e.dead) {
        this._onEnemyDeath(e);
      } else if (e.inPhase2 && e.phase2FlashTimer > 0.6) {
        this.fx.flash('rgba(255,60,0,0.35)', 0.6);
        this.fx.pop(e.x, e.y - e.size - 30, 'PHASE 2!', true);
        Audio.bossPhase2();
      }
    }
    return hits;
  }

  // ── Attack styles ──────────────────────────────────────────────────────────
  _attackSweep(p, wpn) {
    Audio.swing();
    p.anim = 'attack1'; p.animFrame = 0; p.animTimer = 0;
    this.fx.burst(
      p.x + Math.cos(p.facing) * 24, p.y + Math.sin(p.facing) * 24,
      CONFIG.C_PLAYER, 8, 140, 2
    );
    this._hitMelee(p, wpn);
  }

  _attackStab(p, wpn) {
    Audio.swing();
    p.anim = 'attack2'; p.animFrame = 0; p.animTimer = 0;
    // Three quick burst pops along the stab line
    for (let i = 1; i <= 3; i++) {
      const d = 10 + i * 14;
      this.fx.burst(
        p.x + Math.cos(p.facing) * d, p.y + Math.sin(p.facing) * d,
        '#FFFFFF', 3, 180, 1.5
      );
    }
    this._hitMelee(p, wpn, wpn.arc, 160);
  }

  _attackCleave(p, wpn) {
    Audio.swing();
    p.anim = 'attack3'; p.animFrame = 0; p.animTimer = 0;
    // Wide burst across the arc
    for (let i = -3; i <= 3; i++) {
      const a = p.facing + i * 0.4;
      this.fx.burst(
        p.x + Math.cos(a) * 36, p.y + Math.sin(a) * 36,
        CONFIG.C_ACCENT_2, 5, 200, 3
      );
    }
    this.fx.flash('rgba(255,200,50,0.10)', 0.18);
    this._hitMelee(p, wpn, wpn.arc, 420);
  }

  _attackBolt(p, wpn) {
    Audio.swing();
    p.anim = 'attack2'; p.animFrame = 0; p.animTimer = 0;
    const speed = 390;
    this.projectiles.push(new Projectile({
      x:        p.x + Math.cos(p.facing) * (p.size + 10),
      y:        p.y + Math.sin(p.facing) * (p.size + 10),
      vx:       Math.cos(p.facing) * speed,
      vy:       Math.sin(p.facing) * speed,
      damage:   Math.round(wpn.damage * p.damageMult * (p._battleCryTimer > 0 ? 1.7 : 1.0)),
      owner:    'player',
      color:    '#80CCFF',
      size:     7,
      maxRange: wpn.range,
    }));
    this.fx.burst(
      p.x + Math.cos(p.facing) * 18, p.y + Math.sin(p.facing) * 18,
      '#80CCFF', 10, 160, 2
    );
  }

  // ── Player attack dispatch ─────────────────────────────────────────────────
  _playerAttack(mouseX, mouseY) {
    const p = this.player;
    if (!p || p.dead) return;

    const wx = mouseX + this.renderer.camX;
    const wy = mouseY + this.renderer.camY;
    p.facing = Math.atan2(wy - p.y, wx - p.x);
    if (!p.tryAttack()) return;

    const wpn = p.activeWeapon;
    switch (wpn.style ?? 'SWEEP') {
      case 'STAB':   this._attackStab(p, wpn);   break;
      case 'CLEAVE': this._attackCleave(p, wpn); break;
      case 'BOLT':   this._attackBolt(p, wpn);   break;
      default:       this._attackSweep(p, wpn);  break;
    }
  }

  // ── Pause toggle ───────────────────────────────────────────────────────────
  _togglePause() {
    if (this.state === STATE.PLAYING) {
      this.state = STATE.PAUSED;
      Audio.pause();
    } else if (this.state === STATE.PAUSED) {
      this.state = STATE.PLAYING;
      Audio.pause();
    }
  }

  // ── Active FX system (E key) — replaces shockwave ─────────────────────────
  // FX list: void_pulse, necromancer, poison_cloud, freeze_blast, heal_pool
  _useActiveFX() {
    const p = this.player;
    if (!p || p.dead || p._fxCooldown > 0) return;

    const fx = this._activeFX;
    // Each case sets p._fxMaxCool, then we apply the Mana Tide reduction
    p._fxCooldown = p._fxMaxCool * (p._fxCDMult ?? 1);

    switch (fx) {
      case 'void_pulse': {
        // VOID PULSE — deep satisfying shockwave, knocks back + damages
        const radius = Math.round(165 * (p._shockRadiusMult || 1));
        this.fx.shockwave(p.x, p.y, radius);
        this.fx.shake(8, 300);
        this.fx.flash('rgba(60,20,120,0.35)', 0.4);
        Audio.voidPulse();
        let hits = 0;
        for (const e of this.enemies) {
          if (e.dead) continue;
          const dist = Math.hypot(e.x - p.x, e.y - p.y);
          if (dist > radius + e.size) continue;
          const dmg = Math.round(40 * p.damageMult);
          const dealt = e.takeDamage(dmg);
          const ang = Math.atan2(e.y - p.y, e.x - p.x);
          e.knockbackVx = Math.cos(ang) * 520; e.knockbackVy = Math.sin(ang) * 520;
          this.fx.pop(e.x, e.y - e.size - 8, `-${dealt}`);
          Audio.enemyHit();
          if (e.dead) { this._onEnemyDeath(e); hits++; }
        }
        if (hits > 0) this.fx.pop(p.x, p.y - 60, `VOID PULSE ×${hits}!`, true);
        p._fxMaxCool = 8;
        break;
      }
      case 'necromancer': {
        // NECROMANCER — raise 3 skeleton minions for 30s
        Audio.necromancer();
        this.fx.flash('rgba(40,0,80,0.4)', 0.5);
        this.fx.burst(p.x, p.y, '#8822CC', 20, 200, 4);
        const minionTypes = ['SKELETON', 'SKELETON', 'SKELETON'];
        const tierCfg = DIFFICULTY_TIERS[this.difficulty];
        for (let i = 0; i < minionTypes.length; i++) {
          const ang = (i / minionTypes.length) * Math.PI * 2;
          const mx = p.x + Math.cos(ang) * 60;
          const my = p.y + Math.sin(ang) * 60;
          const minion = new Enemy(minionTypes[i], mx, my, 0.8);
          minion._isPlayerMinion = true;
          minion._minionLife     = 30.0;
          this.enemies.push(minion);
          this.summonedMinions.push(minion);
        }
        this.fx.pop(p.x, p.y - 55, 'ARISE!', true);
        p._fxMaxCool = 28;
        break;
      }
      case 'poison_cloud': {
        // POISON CLOUD — persists 30s, residual damage to enemies who enter
        Audio.poisonCloud();
        this.fx.burst(p.x, p.y, '#44FF44', 18, 140, 3.5);
        this.poisonClouds.push({ x: p.x, y: p.y, r: 80, life: 30.0, maxLife: 30.0, dmgCooldown: 0 });
        this.fx.pop(p.x, p.y - 50, 'POISON CLOUD!', true);
        p._fxMaxCool = 22;
        break;
      }
      case 'freeze_blast': {
        // FREEZE BLAST — slows all nearby enemies to 15% speed for 4s
        Audio.freezeBlast();
        this.fx.flash('rgba(100,200,255,0.35)', 0.5);
        this.fx.shockwave(p.x, p.y, 200);
        const freezeR = 200;
        let froze = 0;
        for (const e of this.enemies) {
          if (e.dead || e._isPlayerMinion) continue;
          if (Math.hypot(e.x - p.x, e.y - p.y) > freezeR + e.size) continue;
          e._slowFactor = 0.15;
          e._slowTimer  = 4.0;
          e._frozen     = true;
          froze++;
        }
        if (froze > 0) this.fx.pop(p.x, p.y - 55, `FROZEN ×${froze}!`, true);
        p._fxMaxCool = 16;
        break;
      }
      case 'heal_pool': {
        // HEAL POOL — healing pool on the ground (replaces totem)
        Audio.healPool();
        this.totems.push({ x: p.x, y: p.y, life: 8.0, maxLife: 8.0, healRate: 15, range: 90 });
        this.fx.burst(p.x, p.y, '#50FF80', 16, 130, 3);
        this.fx.pop(p.x, p.y - 50, 'HEAL POOL!', true);
        p._fxMaxCool = 18;
        break;
      }

      case 'meteor_strike': {
        // METEOR STRIKE — 3 meteors scatter around player, each detonates after a short delay
        Audio.meteorStrike();
        const meteorDmg = 55;
        const offsets = [[-90,60],[30,-100],[80,50]];
        offsets.forEach((off, mi) => {
          const mx = p.x + off[0] + (Math.random() - 0.5) * 30;
          const my = p.y + off[1] + (Math.random() - 0.5) * 30;
          this._pendingMeteors.push({ x: mx, y: my, r: 52, dmg: meteorDmg, delay: 0.12 + mi * 0.16 });
          // Shadow pre-impact indicator
          this.fx.burst(mx, my, '#FF6020', 4, 30, 1.5);
        });
        this.fx.pop(p.x, p.y - 55, 'METEOR STRIKE!', true);
        p._fxMaxCool = 20;
        break;
      }

      case 'chain_lightning': {
        // CHAIN LIGHTNING — arc through up to 7 enemies, 40 dmg + brief stun each
        Audio.chainLightning();
        const lightningDmg = 40;
        const lightningRange = 200;
        const maxChains = 7;
        let source = { x: p.x, y: p.y };
        let chained = 0;
        const hit = new Set();
        while (chained < maxChains) {
          let closest = null, closestDist = lightningRange;
          for (const e of this.enemies) {
            if (e.dead || hit.has(e)) continue;
            const d = Math.hypot(e.x - source.x, e.y - source.y);
            if (d < closestDist) { closestDist = d; closest = e; }
          }
          if (!closest) break;
          hit.add(closest);
          closest.takeDamage(lightningDmg);
          closest._slowFactor = 0.1; closest._slowTimer = 0.6;
          this.fx.burst(closest.x, closest.y, '#80FFFF', 8, 100, 2.5);
          source = { x: closest.x, y: closest.y };
          chained++;
        }
        if (chained > 0) {
          this.fx.pop(p.x, p.y - 55, `⚡ ×${chained}  CHAIN!`, true);
          this.fx.flash('rgba(100,220,255,0.15)', 0.2);
        }
        p._fxMaxCool = 14;
        break;
      }

      case 'earthquake': {
        // EARTHQUAKE — huge radial knockback + damage + 2s slow field
        Audio.earthquake();
        const eqRadius = 280;
        const eqDmg    = 30;
        let eqHit = 0;
        for (const e of this.enemies) {
          if (e.dead) continue;
          const dist = Math.hypot(e.x - p.x, e.y - p.y);
          if (dist < eqRadius) {
            e.takeDamage(eqDmg);
            const ang = Math.atan2(e.y - p.y, e.x - p.x);
            e.knockbackVx += Math.cos(ang) * 600 * (1 - dist / eqRadius);
            e.knockbackVy += Math.sin(ang) * 600 * (1 - dist / eqRadius);
            e._slowFactor  = 0.35; e._slowTimer = 2.5;
            eqHit++;
          }
        }
        this.fx.shockwave(p.x, p.y, eqRadius);
        this.fx.burst(p.x, p.y, '#DDBB44', 40, eqRadius * 0.9, 4);
        this.fx.shake(...CONFIG.SHAKE_BIG);
        this.fx.flash('rgba(180,140,30,0.20)', 0.35);
        if (eqHit > 0) this.fx.pop(p.x, p.y - 55, `EARTHQUAKE  ×${eqHit}`, true);
        p._fxMaxCool = 22;
        break;
      }
    }
  }

  // ── Enemy death ────────────────────────────────────────────────────────────
  _onEnemyDeath(e) {
    const col = e.type === 'GRUNT'    ? CONFIG.C_GRUNT  :
                e.type === 'RANGED'  ? CONFIG.C_RANGED  :
                e.type === 'FAST'    ? CONFIG.C_FAST    :
                e.type === 'HEALER'  ? '#50FF80'        :
                e.type === 'SUMMONER'? '#CC44FF'        :
                e.type === 'SHIELDED'? '#4499FF'        :
                e.type === 'SKELETON'? '#D8D0C0'        :
                e.type === 'BOSS_LICH'? '#CC44FF'       : CONFIG.C_BOSS;
    this.fx.burst(e.x, e.y, col, e.isBoss ? 60 : 20, e.isBoss ? 280 : 180, e.isBoss ? 5 : 3);
    if (e.isBoss) this.fx.shake(...CONFIG.SHAKE_BIG);
    Audio.enemyDeath();

    // ── Combo ───────────────────────────────────────────────────────────────
    this.combo.count++;
    this.combo.timer = 2.5;
    if (this.combo.count > this.runStats.bestCombo) this.runStats.bestCombo = this.combo.count;
    this.runStats.kills++;
    const p = this.player;
    if (this.combo.count === 3)       this.fx.pop(p.x, p.y - 58, 'TRIPLE KILL!', true);
    else if (this.combo.count === 5)  this.fx.pop(p.x, p.y - 58, 'RAMPAGE!', true);
    else if (this.combo.count >= 8 && this.combo.count % 4 === 0)
      this.fx.pop(p.x, p.y - 58, `${this.combo.count}× UNSTOPPABLE`, true);

    // ── Perk: Battle Trance — combo kills cut dash CD ─────────────────────
    if (p._battleTrance) p.dashCooldown = Math.max(0, p.dashCooldown - 0.25);

    // ── Perk: Blade Dance — kills grant 0.4s invuln burst ─────────────────
    if (p._bladeDance && p.activeWeapon?.weaponClass === 'MAIN_MELEE') {
      p.invulnTimer = Math.max(p.invulnTimer, 0.4);
    }
    // ── Shop: Parry Master — kills grant invuln window ────────────────────
    if (p._parryKillInvuln) {
      p.invulnTimer = Math.max(p.invulnTimer, p._parryKillInvuln);
    }
    // ── Shop: Shadow Step — dash resets on kill ───────────────────────────
    if (p._dashResetOnKill) {
      p.dashCooldown = 0;
    }

    // ── Perk: Arcane Surge — MAGIC kills stack bonus dmg ──────────────────
    if (p._arcaneSurge && p.activeWeapon?.weaponClass === 'MAGIC') {
      p._arcaneSurgeStacks = Math.min(3, (p._arcaneSurgeStacks || 0) + 1);
      this.fx.pop(p.x, p.y - 28, `SURGE ×${p._arcaneSurgeStacks}!`, false, '#CC88FF');
    }

    // ── Perk: Berserker Rage — AXE kills trigger 1.5s berserk ────────────
    if (p._berserkerRage && p.activeWeapon?.weaponClass === 'HEAVY') {
      p._berserkerTimer = 1.5;
      this.fx.pop(p.x, p.y - 28, 'BERSERK!', false, '#FF4400');
      this.fx.burst(p.x, p.y, '#FF4400', 10, 120, 2);
    }

    // Plague modifier: killing resets plague timer
    this._plagueKillTimer = 0;

    // Achievements
    if (this.combo.count >= 3)  this._unlockAch('triple_kill');
    if (this.combo.count >= 5)  this._unlockAch('rampage');
    if (this.combo.count >= 10) this._unlockAch('unstoppable');
    if (e.isBoss)                this._unlockAch('boss_slayer');
    if (e.type === 'THIEF')      this._unlockAch('thief_killer');
    if (e.type === 'MIRROR')     this._unlockAch('mirror_crack');

    // ── Gold + XP ──────────────────────────────────────────────────────────
    const tierCfg  = DIFFICULTY_TIERS[this.difficulty];
    const goldBase = e.isBoss ? 50 : Math.floor(5 + Math.random() * 8);
    const goldMult = (this.combo.count >= 5 ? 1.5 : this.combo.count >= 3 ? 1.2 : 1)
                   * (p._goldMult || 1);
    const goldGain = Math.round(goldBase * goldMult);
    p.gold += goldGain;
    this.runStats.goldEarned += goldGain;

    // Shard drops — crystal fragments used in the Forge
    if (e.isBoss) {
      const shardsGain = 15 + Math.floor(Math.random() * 11); // 15-25
      p.shards += shardsGain;
      this.fx.pop(e.x, e.y - 36, `+${shardsGain} shards`, false, '#88FFFF');
      Audio.shardPickup();
    } else if (Math.random() < 0.20) {
      const shardsGain = 1 + Math.floor(Math.random() * 4); // 1-4
      p.shards += shardsGain;
      this.fx.pop(e.x, e.y - 22, `+${shardsGain}◆`, false, '#88FFFF');
    }

    const xpGain = Math.round(e.xp * tierCfg.xpMult);
    p.xp     += xpGain;
    p.xpPool += xpGain;
    if (p.xpPool >= p.xpToNext) {
      p.xpPool  -= p.xpToNext;
      p.xpToNext = Math.round(p.xpToNext * 1.4);
      p.level++;
      p._pendingPerk = true;
    }

    // ── Perk: Vampiric ────────────────────────────────────────────────────
    if (p._lifeSteal) p.hp = Math.min(p.maxHp, p.hp + p._lifeSteal);

    // ── Perk: Soul Reaper ─────────────────────────────────────────────────
    if (p._reaper && p._reaperStacks < 12) {
      p._reaperStacks++;
      const gain = 6;
      p.maxHp += gain; p.hp += gain;
    }

    // ── Perk: Chain Lightning ─────────────────────────────────────────────
    if (p._chainLightning) {
      let chained = 0;
      for (const ne of this.enemies) {
        if (ne.dead || ne === e || chained >= 3) continue;
        if (Math.hypot(ne.x - e.x, ne.y - e.y) < 140) {
          ne.takeDamage(18);
          ne.hitFlashTimer = 0.25;
          this.fx.burst(ne.x, ne.y, '#80CCFF', 6, 120, 2);
          chained++;
        }
      }
      if (chained > 0) {
        this.fx.shockwave(e.x, e.y, 100);
        this.fx.flash('rgba(80,160,255,0.10)', 0.2);
      }
    }

    // ── Perk: Death Explosion ─────────────────────────────────────────────
    if (p._deathExplosion) {
      for (const ne of this.enemies) {
        if (ne.dead || ne === e) continue;
        if (Math.hypot(ne.x - e.x, ne.y - e.y) < 85) {
          ne.takeDamage(15);
          if (ne.dead) this._onEnemyDeath(ne);
        }
      }
      this.fx.burst(e.x, e.y, '#FF8020', 10, 200, 3);
    }

    // ── Weapon enchantment: onKill ────────────────────────────────────────
    for (const enc of (p.activeWeapon.enchantments || [])) {
      if (enc.onKill) enc.onKill(p, e, { fx: this.fx, enemies: this.enemies });
    }

    // ── Artifact drop — boss always, elite 12% ────────────────────────────
    if (e.isBoss || (e.isElite && Math.random() < 0.12)) {
      this.lootDrops.push(new LootDrop(e.x + 20, e.y, { kind: 'ARTIFACT', ...randomArtifact() }));
      Audio.lootDrop();
    }

    // ── Loot drop (with difficulty tier bump + smart upgrade filter) ──────
    if (Math.random() < e.lootChance) {
      const p = this.player;
      let item = generateLoot(rollRarityBumped(e.lootRarity, tierCfg.lootBump));
      // Smart loot: reroll up to 3 times to find something better than what player has
      for (let attempt = 0; attempt < 3; attempt++) {
        if (item.kind === 'WEAPON') {
          const vs = Math.min(compareWeapons(p.weapon, item), p.weapon2 ? compareWeapons(p.weapon2, item) : 999);
          if (vs < 0) break; // found an upgrade — keep it
        } else if (item.kind === 'ARMOR') {
          if (compareArmors(p.armor, item) < 0) break; // upgrade
        } else {
          break; // consumables always drop
        }
        // Not an upgrade — bump rarity and reroll
        const bumpedRarity = rollRarityBumped(e.lootRarity, tierCfg.lootBump + 1);
        item = generateLoot(bumpedRarity);
      }
      this.lootDrops.push(new LootDrop(e.x, e.y, item));
      Audio.lootDrop();
    }
  }

  // ── Loot pickup ────────────────────────────────────────────────────────────
  _checkLootPickup() {
    const p = this.player;
    for (const drop of this.lootDrops) {
      if (drop.dead) continue;
      if (Math.hypot(drop.x - p.x, drop.y - p.y) > CONFIG.LOOT_PICKUP_RADIUS) continue;
      drop.dead = true;
      Audio.lootPickup();
      const item = drop.item;

      if (item.rarity === 'LEGENDARY') this._unlockAch('legendary');

      if (item.kind === 'CONSUMABLE') {
        p.heal(item.healAmount);
        this.fx.pop(p.x, p.y - 22, `+${item.healAmount} HP`, true);
        this.fx.burst(p.x, p.y, '#50FF50', 12, 120, 3);
        this._notify(`Used: ${item.name}`, item.rarity);
      } else if (item.kind === 'WEAPON') {
        const activeBetter = compareWeapons(p.activeWeapon, item) > 0;
        const slot2Empty   = !p.weapon2;
        const slot2Better  = p.weapon2 && compareWeapons(p.weapon2, item) > 0;

        if (activeBetter) {
          // Better than active slot: equip to active slot
          const prev = p.activeWeapon.name;
          p.equipWeapon(item, p.activeSlot);
          this.fx.pop(p.x, p.y - 22, `${item.name}!`, true);
          this._notify(`Equipped [${p.activeSlot + 1}]: ${item.name}  (was ${prev})`, item.rarity);
        } else if (slot2Empty) {
          // Second slot is empty: fill it
          p.weapon2 = item;
          this.fx.pop(p.x, p.y - 22, `Slot 2: ${item.name}!`, true);
          this._notify(`Got: ${item.name}  (slot 2 — Q to swap)`, item.rarity);
        } else if (slot2Better) {
          // Better than secondary slot: upgrade slot 2
          const prev = p.weapon2.name;
          p.weapon2 = item;
          this.fx.pop(p.x, p.y - 22, `Slot 2 ↑ ${item.name}!`, true);
          this._notify(`Upgraded [2]: ${item.name}  (was ${prev})`, item.rarity);
        } else {
          this.fx.pop(p.x, p.y - 22, item.name);
          this._notify(`Found: ${item.name}  (kept current)`, item.rarity);
        }
      } else if (item.kind === 'ARTIFACT') {
        if (!p.artifact2) {
          p.artifact2     = item;
          p.artifact2Cool = 0;
          this.fx.pop(p.x, p.y - 22, `${item.name}!`, true);
          this._notify(`Artifact: ${item.name} — [R] to use`, 'EPIC');
        } else {
          // Replace if shorter cooldown
          const old = p.artifact2;
          p.artifact2 = item; p.artifact2Cool = 0;
          this.fx.pop(p.x, p.y - 22, `${item.name}!`, true);
          this._notify(`Artifact: ${item.name}  (replaced ${old.name})`, 'EPIC');
        }
      } else if (item.kind === 'ARMOR') {
        if (compareArmors(p.armor, item) > 0) {
          const prev = p.armor.name;
          p.armor  = item;
          p.maxHp  = CONFIG.PLAYER_HP + (item.maxHpBonus || 0);
          p.hp     = Math.min(p.hp, p.maxHp);
          // Apply passive armor enchantments
          for (const enc of (item.enchantments || [])) {
            if (enc.passive) enc.passive(p);
          }
          // Apply armor affixes
          if (item.affixes) {
            for (const affix of item.affixes) {
              affix.mod(p); // Note: affixes may set flags like _reflection, _cooldownReduction
            }
          }
          // Apply affix-based stat multipliers
          if (item._reflection) p._thornsReflection = (p._thornsReflection || 0) + item._reflection;
          if (item._cooldownReduction) p._cooldownReduction = (p._cooldownReduction || 0) + item._cooldownReduction;
          const encStr = (item.enchantments || []).map(e => e.name).join(' · ');
          this.fx.pop(p.x, p.y - 22, `${item.name}!`, true);
          this._notify(`Equipped: ${item.name}${encStr ? '  [' + encStr + ']' : ''}  (was ${prev})`, item.rarity);
        } else {
          this.fx.pop(p.x, p.y - 22, item.name);
          this._notify(`Found: ${item.name}  (kept current)`, item.rarity);
        }
      }
    }
  }

  _notify(text, rarity = 'COMMON') {
    this.notifications.push({ text, rarity, age: 3.0, maxAge: 3.0 });
    if (this.notifications.length > 5) this.notifications.shift();
  }

  _unlockAch(id) {
    if (Achievements.unlock(id)) {
      Audio.lootPickup();
    }
  }

  // ── Enemy separation ───────────────────────────────────────────────────────
  _separateEnemies() {
    const alive = this.enemies.filter(e => !e.dead);
    for (let i = 0; i < alive.length; i++) {
      for (let j = i + 1; j < alive.length; j++) {
        const dx = alive[j].x - alive[i].x, dy = alive[j].y - alive[i].y;
        const dist = Math.hypot(dx, dy);
        const min  = alive[i].size + alive[j].size + 2;
        if (dist < min && dist > 0.01) {
          const push = (min - dist) / 2;
          const nx = dx / dist, ny = dy / dist;
          alive[i].x -= nx * push; alive[i].y -= ny * push;
          alive[j].x += nx * push; alive[j].y += ny * push;
        }
      }
    }
  }

  // ── Shop ───────────────────────────────────────────────────────────────────
  _openShop() {
    const wc = this.player?.activeWeapon?.weaponClass ?? null;
    this.shopOffers   = rollShopOffers(this.waveIdx, wc);
    this.forgeOffers  = rollForgeOffers(this.player);
    this.shopSelected = -1;
    this._enterState(STATE.SHOP);
  }

  _leaveShop() {
    this.waveIdx++;
    this._enterState(STATE.WAVE_INTRO);
  }

  _buyUpgrade(idx) {
    const offer = this.shopOffers[idx];
    if (!offer) return;
    const p = this.player;
    if (p.gold < offer.cost) {
      this.fx.pop(p.x, p.y - 30, 'Not enough gold!');
      Audio.blip();
      return;
    }
    if (offer.canBuy && !offer.canBuy(p)) {
      Audio.blip();
      return;
    }
    p.gold -= offer.cost;
    offer.apply(p);
    // Remove bought offer (replace with a dash marker so slots stay stable)
    this.shopOffers[idx] = null;
    this.fx.burst(p.x, p.y, CONFIG.C_GOLD, 20, 180, 3);
    this.fx.flash('rgba(255,200,50,0.18)', 0.3);
    Audio.lootPickup();
    this._notify(`Bought: ${offer.name}`, offer.rarity);
  }

  _buyForge(idx) {
    const offer = this.forgeOffers[idx];
    if (!offer) return;
    const p = this.player;

    if (p.shards < offer.cost) {
      this.fx.pop(p.x, p.y - 30, 'Not enough shards!', false, '#88FFFF');
      Audio.blip();
      return;
    }

    p.shards -= offer.cost;

    if (offer.id === 'reroll_wpn_enchant') {
      rerollWeaponEnchants(p.activeWeapon);
      this._notify(`Rerolled: ${p.activeWeapon.name} enchants`, p.activeWeapon.rarity);
    } else if (offer.id === 'reforge_wpn') {
      const newWpn = reforgeWeapon(p.activeWeapon);
      if (p.activeSlot === 1) p.weapon2 = newWpn; else p.weapon = newWpn;
      this._notify(`Re-forged: ${newWpn.name}`, newWpn.rarity);
    } else if (offer.id === 'reroll_arm_enchant') {
      removeArmorPassives(p, p.armor);
      rerollArmorEnchants(p.armor);
      // Re-apply new enchant passives
      for (const enc of p.armor.enchantments) { if (enc.passive) enc.passive(p); }
      this._notify(`Rerolled: ${p.armor.name} enchants`, p.armor.rarity);
    } else if (offer.id === 'reforge_arm') {
      removeArmorPassives(p, p.armor);
      const newArm = reforgeArmor(p.armor);
      p.armor = newArm;
      p.maxHp = CONFIG.PLAYER_HP + (newArm.maxHpBonus || 0);
      p.hp    = Math.min(p.hp, p.maxHp);
      // Re-apply enchant passives
      for (const enc of newArm.enchantments) { if (enc.passive) enc.passive(p); }
      // Re-apply affix player effects
      if (newArm._reflection)       p._thornsReflection  = (p._thornsReflection  || 0) + newArm._reflection;
      if (newArm._cooldownReduction) p._cooldownReduction = (p._cooldownReduction || 0) + newArm._cooldownReduction;
      this._notify(`Re-forged: ${newArm.name}`, newArm.rarity);
    }

    // Refresh forge offers to reflect updated item stats
    this.forgeOffers = rollForgeOffers(p);

    this.fx.burst(p.x, p.y, '#88FFFF', 18, 160, 3);
    this.fx.flash('rgba(100,220,255,0.15)', 0.3);
    Audio.forge();
  }

  _shopClick(mx, my) {
    // Map screen x to slot index (slots drawn at known positions by renderer)
    const cw = this.canvas.width, ch = this.canvas.height;
    const slotW = 220, slotH = 130, gap = 24;
    const totalW = 3 * slotW + 2 * gap;
    const startX = (cw - totalW) / 2;
    const slotY  = ch / 2 - slotH / 2 + 40;

    for (let i = 0; i < 3; i++) {
      const sx = startX + i * (slotW + gap);
      if (mx >= sx && mx <= sx + slotW && my >= slotY && my <= slotY + slotH) {
        this._buyUpgrade(i);
        return;
      }
    }

    // Forge section (4 cards below the gold cards)
    const forgeW = 180, forgeH = 96, forgeGap = 18;
    const forgeTotalW = 4 * forgeW + 3 * forgeGap;
    const forgeStartX = (cw - forgeTotalW) / 2;
    const forgeY = slotY + slotH + 72;
    for (let i = 0; i < this.forgeOffers.length; i++) {
      const fx = forgeStartX + i * (forgeW + forgeGap);
      if (mx >= fx && mx <= fx + forgeW && my >= forgeY && my <= forgeY + forgeH) {
        this._buyForge(i);
        return;
      }
    }

    // Click outside all slots = leave
    if (my > forgeY + forgeH + 20) this._leaveShop();
  }

  // ── Wave clear ─────────────────────────────────────────────────────────────
  _triggerWaveClear() {
    for (const d of this.lootDrops) d.dead = true;
    const isFinal = this.waveIdx >= TOTAL_WAVES - 1;
    this._waveJustClearedFinal = isFinal;
    this.runStats.wavesCleared = this.waveIdx + 1;

    // ── Adaptive scaling ─────────────────────────────────────────────────
    this._lastWaveClearTime = this.time - this._waveStartTime;

    // Achievements: wave-based
    if (this.waveIdx === 0) this._unlockAch('first_blood');
    if (this._waveDamageTaken === 0) this._unlockAch('no_damage');
    if (this._lastWaveClearTime < 12) this._unlockAch('speedrun');
    this._waveDamageTaken = 0; // reset per-wave tracker
    if (this._lastWaveClearTime < 22 && !isFinal) {
      this._nextWaveBonus = 'elite';
      this.fx.pop(this.player.x, this.player.y - 50, '⚡ SWIFT CLEAR!', true);
    } else if (this._lastWaveClearTime > 95) {
      // Survivors' rest: heal player
      const heal = 25;
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + heal);
      this.fx.pop(this.player.x, this.player.y - 50, `SURVIVORS' REST +${heal} HP`, true);
      this.fx.burst(this.player.x, this.player.y, '#50FF80', 16, 140, 3);
    }
    if (isFinal) {
      Audio.victory();
      this.fx.burst(this.player.x, this.player.y, CONFIG.C_ACCENT_2, 80, 300, 5);
      this.fx.flash('rgba(255,215,50,0.4)', 1.0);
      this.runStats.outcome = 'victory';
      this.runStats.runTime = this.time - this.runStats.startTime;
      this._unlockAch('victory');
      if (this.difficulty === 'APOCALYPSE') this._unlockAch('apocalypse_v');
      if (this.runStats.goldEarned >= 300)  this._unlockAch('hoarder');
      if (this.runStats.kills >= 100)       this._unlockAch('hundred_kills');
      if (this._goldLostToThieves === 0)    this._unlockAch('no_gold_lost');
    } else {
      Audio.waveClear();
      this.fx.burst(this.player.x, this.player.y, '#50FF80', 30, 200, 3);
      this.fx.flash('rgba(50,255,80,0.25)', 0.5);
      // Wave-clear shard bonus — scales with wave index
      const shardsBonus = 5 + this.waveIdx * 2;
      this.player.shards += shardsBonus;
      this._notify(`+${shardsBonus} shards from wave clear`, 'UNCOMMON');
    }
    this._enterState(STATE.WAVE_CLEAR);
  }

  // ── Frame loop ──────────────────────────────────────────────────────────────
  _frame(ts) {
    const dt = this._lastTs == null ? 0 : Math.min(0.05, (ts - this._lastTs) / 1000);
    this._lastTs = ts;
    this.time   += dt;
    this.renderer._time = this.time;
    this._update(dt);
    this._draw();
    requestAnimationFrame(t => this._frame(t));
  }

  _update(dt) {
    this.fx.update(dt);
    for (const n of this.notifications) n.age -= dt;
    this.notifications = this.notifications.filter(n => n.age > 0);

    // Achievement toast tick
    if (this._achToast) {
      this._achToast.timer -= dt;
      if (this._achToast.timer <= 0) this._achToast = null;
    }
    if (!this._achToast && Achievements.hasPending()) {
      const pending = Achievements.popPending();
      if (pending) this._achToast = { def: pending.def, timer: 3.5 };
    }

    // Combo decay
    if (this.combo.timer > 0) {
      this.combo.timer -= dt;
      if (this.combo.timer <= 0) this.combo.count = 0;
    }

    if (this.player && this.input.mouseOn) {
      const wx = this.input.mouseX + this.renderer.camX;
      const wy = this.input.mouseY + this.renderer.camY;
      this.player.facing = Math.atan2(wy - this.player.y, wx - this.player.x);
    }

    switch (this.state) {
      case STATE.WAVE_INTRO:
        this.stateTimer -= dt;
        if (this.stateTimer <= 0) { this._spawnWave(); this._enterState(STATE.PLAYING); }
        break;
      case STATE.WAVE_CLEAR:
        this.stateTimer -= dt;
        if (this.stateTimer <= 0) {
          if (this._waveJustClearedFinal) {
            this._enterState(STATE.RUN_SUMMARY);
          } else {
            this._openShop();
          }
        }
        break;
      case STATE.PLAYING:
        this._updatePlaying(dt);
        break;
      case STATE.PAUSED:
        // Nothing updates while paused — just render
        break;
    }
  }

  _updatePlaying(dt) {
    const p   = this.player;
    const map = this.dunMap;

    // ── FX cooldown tick ───────────────────────────────────────────────────
    if (p._fxCooldown  > 0) p._fxCooldown  = Math.max(0, p._fxCooldown  - dt);
    if (!p._fxMaxCool)       p._fxMaxCool   = 8.0;

    // ── Perk: Berserker Rage timer ─────────────────────────────────────────
    if (p._berserkerTimer > 0) p._berserkerTimer = Math.max(0, p._berserkerTimer - dt);

    // ── Pending meteor impacts ────────────────────────────────────────────────
    for (let mi = this._pendingMeteors.length - 1; mi >= 0; mi--) {
      const m = this._pendingMeteors[mi];
      m.delay -= dt;
      if (m.delay <= 0) {
        for (const e of this.enemies) {
          if (e.dead) continue;
          if (Math.hypot(e.x - m.x, e.y - m.y) < m.r) e.takeDamage(m.dmg);
        }
        this.fx.burst(m.x, m.y, '#FF6020', 22, m.r * 1.2, 3.5);
        this.fx.burst(m.x, m.y, '#FFCC44', 10, m.r * 0.6, 2.5);
        this.fx.shake(4, 0.25);
        this._pendingMeteors.splice(mi, 1);
      }
    }

    // ── In-round perk slot system ───────────────────────────────────────────
    // 5 FIXED slots. Keys 1-5 always map to the same slot — no shifting.
    // New perk → fill empty slot first, otherwise mark oldest slot "incoming"
    // (it pulses for 3s then gets replaced). Expired slots go null.
    if (p._pendingPerk) {
      p._pendingPerk = false;
      const usedIds = this._ownedPerkIds.concat(
        this.perkSlots.filter(Boolean).map(s => s.perk.id)
      );
      const offered = rollPerks(1, usedIds);
      if (offered.length > 0) {
        const newSlot = { perk: offered[0], age: 0, maxAge: 9999, incoming: false, incomingTimer: 0 };
        const emptyIdx = this.perkSlots.findIndex(s => s === null);
        if (emptyIdx !== -1) {
          // Fill the empty slot immediately — flash it in
          this.perkSlots[emptyIdx] = { ...newSlot, incoming: true, incomingTimer: 0.6 };
        } else {
          // All slots full — find oldest and mark it for replacement
          let oldestIdx = 0, oldestAge = 0;
          for (let i = 0; i < 5; i++) {
            if (this.perkSlots[i] && this.perkSlots[i].age > oldestAge) {
              oldestAge = this.perkSlots[i].age; oldestIdx = i;
            }
          }
          // Mark that slot as pending replacement — it pulses, then swaps after 3s
          this.perkSlots[oldestIdx]._replacingWith = newSlot;
          this.perkSlots[oldestIdx]._replaceTimer  = 3.0;
        }
        Audio.perkUnlock();
        const slotNum = emptyIdx !== -1 ? emptyIdx + 1 : '?';
        this._notify(`⚡ PERK READY [${slotNum}] — ${offered[0].name}`, offered[0].rarity);
      }
    }

    // Tick slot timers (perks persist indefinitely — only replaced when new ones overflow)
    for (let i = 0; i < 5; i++) {
      const s = this.perkSlots[i];
      if (!s) continue;
      s.age += dt;
      if (s.incoming) { s.incomingTimer = Math.max(0, s.incomingTimer - dt); if (s.incomingTimer <= 0) s.incoming = false; }
      // Replacement: slot is about to be replaced — pulse 3s then swap
      if (s._replaceTimer !== undefined) {
        s._replaceTimer -= dt;
        if (s._replaceTimer <= 0) {
          this.perkSlots[i] = { ...s._replacingWith, incoming: true, incomingTimer: 0.6 };
          continue;
        }
      }
      // No expiry — perks stay until claimed or replaced by a newer offer
    }

    // ── Player movement ────────────────────────────────────────────────────
    if (p.dashCooldown > 0) p.dashCooldown = Math.max(0, p.dashCooldown - dt);

    if (p.isDashing) {
      p.dashTimer -= dt;
      if (p.dashTimer <= 0) {
        p.isDashing = false; p.dashTimer = 0;
      } else {
        p.x += p._dashVx * dt;
        p.y += p._dashVy * dt;
        // Ghost afterimage trail — every other frame
        if (Math.floor(this.time * 80) % 2 === 0) {
          this.fx.burst(p.x, p.y, '#60A0FF', 2, 55, 1.5);
        }
      }
    } else {
      const ax  = this.input.axis();
      const len = Math.hypot(ax.x, ax.y) || 1;
      if (ax.x || ax.y) {
        const berserkMult = (p._berserker ? (1 + (1 - p.hp / p.maxHp) * 0.7) : 1)
                          * ((p._berserkerRage && (p._berserkerTimer ?? 0) > 0) ? 1.4 : 1);
        const voidSlow    = p._inVoidRift ? 0.32 : 1.0;
        p.x += (ax.x / len) * p.effectiveSpeed * berserkMult * voidSlow * dt;
        p.y += (ax.y / len) * p.effectiveSpeed * berserkMult * voidSlow * dt;
      }
      p.isMoving = (ax.x !== 0 || ax.y !== 0);
    }
    this.fx.updateStep(p.isMoving && !p.isDashing, dt);
    p.update(dt);
    const rp = map.resolveCircle(p.x, p.y, p.size);
    p.x = rp.x; p.y = rp.y;

    this.renderer.updateCamera(p.x, p.y, map.worldW, map.worldH);

    // ── Enemies — LOS-first pathfinding ───────────────────────────────────
    // Key insight: only run A* when walls actually block the path.
    // If LOS is clear, enemies direct-chase (smooth, zero jitter).
    // Path only recalculates when the PLAYER moves to a new tile (not enemy),
    // so the path stays stable as the enemy walks toward the player.
    const pTileX = Math.floor(p.x / map.tileSize);
    const pTileY = Math.floor(p.y / map.tileSize);

    for (const e of this.enemies) {
      if (e.dead) continue;

      // Large enemies (bosses, size ≥ 30) use a "fat LOS" — 3 parallel raycasts
      // spaced half-a-body-width apart. A 40px boss can't squeeze through a 40px
      // pillar gap even when the centre ray is clear, so all three must pass.
      if (e.size >= 30) {
        const cx = p.x - e.x, cy = p.y - e.y;
        const len = Math.hypot(cx, cy) || 1;
        const px2 = -(cy / len) * e.size * 0.5; // perpendicular offset
        const py2 =  (cx / len) * e.size * 0.5;
        e._hasLOS = map.hasLineOfSight(e.x,        e.y,        p.x, p.y)
                 && map.hasLineOfSight(e.x + px2,  e.y + py2,  p.x, p.y)
                 && map.hasLineOfSight(e.x - px2,  e.y - py2,  p.x, p.y);
      } else {
        e._hasLOS = map.hasLineOfSight(e.x, e.y, p.x, p.y);
      }

      if (e._hasLOS) {
        // Clear stale path — direct chase is smoother
        if (e._path.length > 0) { e._path = []; e._pathIndex = 0; }
      } else {
        // Only recalc A* when player moved to a new tile
        const playerMoved = (e._lastPlayerTileX !== pTileX || e._lastPlayerTileY !== pTileY);
        if (playerMoved || e._path.length === 0) {
          e._path = map.findPath({ x: e.x, y: e.y }, { x: p.x, y: p.y });
          e._pathIndex = 0;
          e._lastPlayerTileX = pTileX;
          e._lastPlayerTileY = pTileY;
        }
      }
    }

    for (const e of this.enemies) {
      // Player minions chase nearest non-minion enemy, not the player
      if (e._isPlayerMinion && !e.dead) {
        let minionTarget = null, mDist = Infinity;
        for (const oe of this.enemies) {
          if (oe.dead || oe._isPlayerMinion) continue;
          const d = Math.hypot(oe.x - e.x, oe.y - e.y);
          if (d < mDist) { mDist = d; minionTarget = oe; }
        }
        e.update(dt, minionTarget ?? p);
      } else {
        e.update(dt, p);
      }
      if (!e.dead) {
        const preX = e.x, preY = e.y;
        // Phase Wraith: skip wall collision while phasing
        if (e._isPhasing) continue;
        const re   = map.resolveCircle(e.x, e.y, e.size);
        const disp = Math.hypot(re.x - preX, re.y - preY);
        if (disp > 1.5) {
          e._stuckCount++;
          // Increasing urgency: short timer + perpendicular bias when stuck on pillars
          if (e.steeringTimer <= 0 || e._stuckCount > 3) {
            const sign = Math.random() < 0.5 ? 1 : -1;
            const mag  = e._stuckCount > 3
              ? (Math.PI * 0.65 + Math.random() * 0.55)  // nearly perpendicular
              : (Math.PI * 0.35 + Math.random() * 0.45);
            e.steeringBias  = sign * mag;
            e.steeringTimer = 0.22 + Math.random() * 0.22;  // re-evaluate quickly
            if (e._stuckCount > 6) e._stuckCount = 0;       // reset after big kick
          }
        } else {
          e._stuckCount = Math.max(0, e._stuckCount - 1);
        }
        e.x = re.x; e.y = re.y;
      }
    }
    this._separateEnemies();

    // ── OSRS Boss Mechanics ───────────────────────────────────────────────
    for (const e of this.enemies) {
      if (!e.isBoss || e.dead) continue;

      // Enrage timer: fight too long → boss permanently rages
      e._fightTimer += dt;
      if (!e._isEnraged && e._fightTimer >= e._enrageTimer) {
        e._isEnraged   = true;
        e.speed        = Math.round(e.speed * 1.5);
        e.damage       = Math.round(e.damage * 1.5);
        e.attackCooldown *= 0.6;
        this.fx.flash('rgba(255,0,0,0.5)', 0.8);
        this.fx.shake(12, 500);
        Audio.bossPhase2();
        this._notify('⚠ THE BEAST ENRAGES!', 'LEGENDARY');
      }

      // Adds-phase immunity: triggers at 50% HP
      if (!e._addsPhaseTriggered && e.hp / e.maxHp <= 0.50) {
        e._addsPhaseTriggered = true;
        e._addsPhaseImmune    = true;
        e.state = 'IDLE'; // stop attacking during adds phase

        // Spawn adds — 3 SKELETON + 1 HEALER (like CoX/ToB adds)
        const addTypes = ['SKELETON', 'SKELETON', 'SKELETON', 'HEALER'];
        const tierCfg  = DIFFICULTY_TIERS[this.difficulty];
        for (const aType of addTypes) {
          const angle = Math.random() * Math.PI * 2;
          const dist  = 120 + Math.random() * 80;
          const ax = e.x + Math.cos(angle) * dist;
          const ay = e.y + Math.sin(angle) * dist;
          const add = new Enemy(aType, ax, ay, e.typeDef?.maxHp ? 1.4 : 1.0);
          add._isAddsPhaseAdd = true; // flag for tracking
          add._linkedBoss     = e;
          this.enemies.push(add);
        }
        this.fx.flash('rgba(120,0,200,0.45)', 0.8);
        this.fx.shake(10, 400);
        Audio.bossRoar();
        this._notify(`${e.name} calls upon the dead! Kill the adds!`, 'EPIC');
        e._addsPhaseAddCount = addTypes.length;
      }

      // Check if all adds are dead → remove immunity
      if (e._addsPhaseImmune) {
        const addsAlive = this.enemies.filter(a => a._isAddsPhaseAdd && a._linkedBoss === e && !a.dead).length;
        if (addsAlive === 0) {
          e._addsPhaseImmune = false;
          e.state = 'CHASING';
          this.fx.flash('rgba(255,80,0,0.4)', 0.5);
          this.fx.shake(8, 300);
          this._notify(`${e.name} is vulnerable again!`, 'RARE');
        }
      }

      // Block damage to immune boss
      if (e._addsPhaseImmune && e.hp < e.maxHp * 0.50) {
        e.hp = Math.ceil(e.maxHp * 0.50); // clamp HP at 50% while immune
      }

      // Special attack cooldown + warning
      if (e._specialCooldown > 0) {
        e._specialCooldown -= dt;
      }
      if (e._specialWarning > 0) {
        e._specialWarning -= dt;
        if (e._specialWarning <= 0) {
          // Fire the special
          if (e._specialType === 'BOULDER') {
            // OSRS-style boulder roll: fast projectile aimed slightly off-player
            const ang   = Math.atan2(p.y - e.y, p.x - e.x) + (Math.random() - 0.5) * 0.4;
            const speed = 420;
            this.projectiles.push(new Projectile({
              x: e.x, y: e.y,
              vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed,
              damage: Math.round(e.damage * 1.8), owner: 'enemy',
              color: '#C09070', size: 14, maxRange: 900,
            }));
            this.projectiles.push(new Projectile({
              x: e.x, y: e.y,
              vx: Math.cos(ang + 0.22) * speed * 0.8, vy: Math.sin(ang + 0.22) * speed * 0.8,
              damage: Math.round(e.damage * 1.2), owner: 'enemy',
              color: '#C09070', size: 10, maxRange: 900,
            }));
            this.fx.shake(9, 350);
            this.fx.burst(e.x, e.y, '#909070', 18, 260, 5);
            Audio.bossRoar();
          } else if (e._specialType === 'CAGE') {
            // OSRS-style void cage: ring of void rifts that close inward
            const cage = { x: p.x, y: p.y, r: 200, life: 5.0, maxLife: 5.0, closing: true };
            this.voidCages = this.voidCages || [];
            this.voidCages.push(cage);
            this.fx.flash('rgba(100,0,200,0.4)', 0.6);
            this.fx.shake(8, 300);
            Audio.bossPhase2();
            this._notify('Void Cage closing — MOVE!', 'EPIC');
          }
          e._specialCooldown = 14.0 + Math.random() * 8;
        }
      } else if (e._specialCooldown <= 0 && !e._addsPhaseImmune) {
        // Arm warning 1.5s before firing
        e._specialWarning = 1.5;
      }
    }

    // ── Void Cage mechanic (Lich) ─────────────────────────────────────────
    this.voidCages = this.voidCages || [];
    for (const cage of this.voidCages) {
      if (cage.closing) cage.r = Math.max(0, cage.r - 55 * dt);
      cage.life -= dt;
      // Damage player if inside closing ring
      if (cage.r > 0 && Math.hypot(p.x - cage.x, p.y - cage.y) < cage.r + p.size) {
        const dmg = p.takeDamage(Math.round(6 * dt));
        if (dmg > 0) { this.runStats.damageTaken += dmg; }
      }
    }
    this.voidCages = this.voidCages.filter(c => c.life > 0);

    // ── Boss stomp ────────────────────────────────────────────────────────
    for (const e of this.enemies) {
      if (!e.pendingStomp) continue;
      e.pendingStomp = false;
      const stompR = e.stompRadius;
      this.fx.stomp(e.x, e.y, stompR);
      this.fx.shake(11, 420);
      this.fx.flash('rgba(90,45,0,0.38)', 0.38);
      Audio.bossRoar();
      const stompDist = Math.hypot(p.x - e.x, p.y - e.y);
      if (stompDist < stompR + p.size) {
        const dmg = p.takeDamage(e.stompDamage);
        if (dmg > 0) {
          this.fx.pop(p.x, p.y - 32, `-${dmg}  STOMP!`, true);
          const ang = Math.atan2(p.y - e.y, p.x - e.x);
          p.knockbackVx = Math.cos(ang) * 420;
          p.knockbackVy = Math.sin(ang) * 420;
          this.fx.shake(14, 480);
        }
      }
    }

    // ── Spike traps ───────────────────────────────────────────────────────
    if (map.spikeTraps) {
      for (const trap of map.spikeTraps) {
        trap.timer += dt;
        const cycleLen  = 3.5;
        const activeLen = 1.1;
        const phase     = trap.timer % cycleLen;
        trap.active     = (phase < activeLen);

        if (trap.active) {
          if (trap.dmgCooldown > 0) trap.dmgCooldown -= dt;
          if (trap.dmgCooldown <= 0) {
            const dist = Math.hypot(p.x - trap.x, p.y - trap.y);
            if (dist < trap.r + p.size * 0.55) {
              const dmg = p.takeDamage(10);
              if (dmg > 0) {
                this.fx.pop(p.x, p.y - 28, `-${dmg}  SPIKES!`);
                this.fx.shake(5, 150);
                Audio.enemyHit();
                trap.dmgCooldown = 0.75;
              }
            }
          }
        } else {
          trap.dmgCooldown = 0;
        }
      }
    }

    // ── Enemy attacks ─────────────────────────────────────────────────────
    for (const e of this.enemies) {
      if (!e.isAttacking) continue;
      e.isAttacking = false;

      if (e.pendingProjectile) {
        const base = e.pendingProjectile;
        if (e.type === 'BOSS_LICH') {
          // Phase 2: 3-bolt spread; phase 1: single bolt
          const offsets = e.inPhase2 ? [-0.28, 0, 0.28] : [0];
          const baseA   = Math.atan2(base.vy, base.vx);
          const spd     = Math.hypot(base.vx, base.vy);
          for (const off of offsets) {
            const a = baseA + off;
            this.projectiles.push(new Projectile({
              x: base.x, y: base.y,
              vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
              damage: base.damage, owner: 'enemy', color: '#CC44FF', size: 8,
            }));
          }
        } else {
          const pColor = e.type === 'RANGED'      ? CONFIG.C_RANGED :
                         e.type === 'FAST'        ? CONFIG.C_FAST   :
                         e.type === 'SPELLCASTER' ? '#44FF88'       :
                         e.isBoss                 ? CONFIG.C_BOSS   : CONFIG.C_GRUNT;
          const proj = new Projectile({ ...base, owner: 'enemy', color: pColor, size: 6 });
          if (e._poisonCloud) proj._poisonCloud = true;
          this.projectiles.push(proj);
        }
        e.pendingProjectile = null;
      } else {
        const dist = Math.hypot(e.x - p.x, e.y - p.y);
        if (dist <= e.attackRange + p.size) {
          const dmg = p.takeDamage(e.damage);
          if (dmg > 0) {
            this.runStats.damageTaken += dmg;
            this._waveDamageTaken     += dmg;
            if (e._bloodlust) e.hp = Math.min(e.maxHp, e.hp + 4);
            this.fx.pop(p.x, p.y - 26, `-${dmg}`);
            this.fx.shake(...CONFIG.SHAKE_HIT);
            this.fx.flash('rgba(180,20,20,0.30)', 0.3);
            Audio.playerHurt();
            const ang = Math.atan2(p.y - e.y, p.x - e.x);
            p.knockbackVx = Math.cos(ang) * 260;
            p.knockbackVy = Math.sin(ang) * 260;
            // Armor enchant: thorns
            for (const enc of (p.armor.enchantments || [])) {
              if (enc.onPlayerHit) enc.onPlayerHit(p, e);
            }
            // Armor affix: reflection
            if (p._thornsReflection && p._thornsReflection > 0 && !e.dead) {
              e.takeDamage(p._thornsReflection);
              this.fx.pop(e.x, e.y - 20, `-${p._thornsReflection} reflect!`, false, '#88FF44');
            }
          }
          // Thief: steal gold on every hit regardless of damage
          if (e._goldSteal && p.gold > 0) {
            const stolen = Math.min(p.gold, e._goldSteal + Math.floor(Math.random() * 5));
            p.gold -= stolen;
            this._goldLostToThieves += stolen;
            this.fx.pop(p.x, p.y - 38, `-${stolen} gold!`, false, CONFIG.C_GOLD);
            Audio.blip();
          }
        }
      }
    }

    // ── Healer enemies — restore HP to nearby allies ──────────────────────
    for (const healer of this.enemies) {
      if (healer.dead || healer.type !== 'HEALER') continue;
      if ((healer._healCooldown -= dt) > 0) continue;
      for (const target of this.enemies) {
        if (target.dead || target === healer || target.hp >= target.maxHp) continue;
        if (Math.hypot(target.x - healer.x, target.y - healer.y) >
            healer.typeDef.healRadius + target.size) continue;
        const amt = Math.min(healer.typeDef.healAmount, target.maxHp - target.hp);
        target.hp += amt;
        this.fx.pop(target.x, target.y - target.size - 8, `+${amt}`);
        this.fx.burst(healer.x, healer.y, '#50FF80', 5, 90, 2);
        healer._healCooldown = healer.typeDef.healCooldown;
        break; // one target per tick
      }
      if (healer._healCooldown <= 0) healer._healCooldown = healer.typeDef.healCooldown;
    }

    // ── Void Lich: phase-2 void rift spawning ─────────────────────────────
    for (const e of this.enemies) {
      if (!e.pendingVoidRifts) continue;
      e.pendingVoidRifts = false;
      for (let i = 0; i < 2; i++) {
        const a = (i / 2) * Math.PI * 2 + Math.random() * Math.PI;
        const r = 110 + Math.random() * 80;
        this.voidRifts.push({
          x: e.x + Math.cos(a) * r,
          y: e.y + Math.sin(a) * r,
          r: 72, life: 18.0, maxLife: 18.0,
        });
      }
      this.fx.flash('rgba(100,0,200,0.42)', 0.8);
      this.fx.shake(9, 380);
      this.fx.pop(e.x, e.y - 70, 'VOID  RIFTS!', true);
    }

    // ── Void rift update: drain + slow player inside ───────────────────────
    let playerInRift = false;
    for (const vr of this.voidRifts) {
      vr.life -= dt;
      if (Math.hypot(p.x - vr.x, p.y - vr.y) < vr.r + p.size) playerInRift = true;
    }
    this.voidRifts = this.voidRifts.filter(vr => vr.life > 0);
    // Apply player void slow as a runtime flag checked in movement
    p._inVoidRift = playerInRift;

    // ── Shield-break visual burst ──────────────────────────────────────────
    for (const e of this.enemies) {
      if (!e._shieldBroken) continue;
      e._shieldBroken = false;
      this.fx.burst(e.x, e.y, '#4499FF', 16, 200, 3);
      this.fx.pop(e.x, e.y - e.size - 14, 'SHIELD  BROKEN!');
      this.fx.shake(3, 120);
    }

    // ── Summoner enemies — spawn minions periodically ─────────────────────
    const wCfgNow   = getWave(this.waveIdx);
    const tierNow   = DIFFICULTY_TIERS[this.difficulty];
    for (const sm of this.enemies) {
      if (sm.dead || sm.type !== 'SUMMONER') continue;
      sm._summonCooldown -= dt;
      if (sm._summonCooldown > 0) continue;
      if (sm._summonedTotal >= 8) continue;          // hard cap on total minions
      const aliveCount = this.enemies.filter(e => !e.dead).length;
      if (aliveCount >= 28) continue;                // cap total enemies on screen

      sm._summonCooldown = sm.typeDef.summonCooldown;
      const spawnType    = sm.typeDef.summonType;
      for (let i = 0; i < sm.typeDef.summonCount; i++) {
        const a  = (i / sm.typeDef.summonCount) * Math.PI * 2 + Math.random() * 0.5;
        const r  = 44 + Math.random() * 28;
        const nx = sm.x + Math.cos(a) * r;
        const ny = sm.y + Math.sin(a) * r;
        const minion = new Enemy(spawnType, nx, ny, wCfgNow.scale * tierNow.enemyScale);
        if (this._waveModifier?.id === 'ENRAGED')   minion.speed  *= 1.35;
        if (this._waveModifier?.id === 'ECHO')     { minion.maxHp  = Math.round(minion.maxHp * 1.6); minion.hp = minion.maxHp; }
        if (this._waveModifier?.id === 'BLOODLUST') minion._bloodlust = true;
        this.enemies.push(minion);
        sm._summonedTotal++;
      }
      this.fx.burst(sm.x, sm.y, '#CC44FF', 20, 200, 3);
      this.fx.pop(sm.x, sm.y - sm.size - 12, 'SUMMONING!', true);
    }

    // ── Void Rift slow decay ───────────────────────────────────────────────
    for (const e of this.enemies) {
      if (e._slowTimer <= 0) { e._slowFactor = 1.0; e._frozen = false; continue; }
      e._slowTimer  -= dt;
      if (e._slowTimer <= 0) { e._slowFactor = 1.0; e._frozen = false; }
    }

    // ── New enemy special mechanics ────────────────────────────────────────

    // Blood Berserker: enrage at low HP
    for (const e of this.enemies) {
      if (e.dead || !e._berserkThreshold || e._berserkTriggered) continue;
      if (e.hp / e.maxHp <= e._berserkThreshold) {
        e._berserkTriggered = true;
        e.speed   *= 2.5;
        e.damage  = Math.round(e.damage * 1.6);
        e.attackCooldown *= 0.55;
        e.hitFlashTimer = 0.6;
        this.fx.burst(e.x, e.y, '#FF3000', 20, 200, 4);
        this.fx.pop(e.x, e.y - e.size - 14, 'ENRAGED!', false, '#FF3000');
        Audio.bossPhase2?.() || Audio.bossRoar?.();
      }
    }

    // Burning damage tick
    for (const e of this.enemies) {
      if (e.dead || !e._burnTimer) continue;
      e._burnTimer  -= dt;
      e._burnAccum   = (e._burnAccum || 0) + 5 * dt; // 5 dmg/s
      if (e._burnAccum >= 1) {
        const dmg = Math.floor(e._burnAccum);
        e._burnAccum -= dmg;
        const dealt = e.takeDamage(dmg);
        if (dealt > 0) {
          this.runStats.damageDealt += dealt;
          this.fx.pop(e.x, e.y - e.size - 5, `-${dealt}🔥`, false, '#FF6020');
          if (e.dead) this._onEnemyDeath(e);
        }
      }
      if (e._burnTimer <= 0) { e._burnTimer = 0; e._burnAccum = 0; }
    }

    // ── Wave modifiers: TIME_LIMIT, DARKNESS, PLAGUE ───────────────────────
    if (this._waveModifier) {
      this._waveElapsed += dt;

      if (this._waveModifier.id === 'TIME_LIMIT') {
        const remaining = 60 - this._waveElapsed;
        if (remaining <= 10 && !this._timeLimitWarned) {
          this._timeLimitWarned = true;
          this.fx.flash('rgba(255,200,0,0.3)', 0.5);
          this._notify('10 seconds left — HURRY!', 'EPIC');
        }
        if (remaining <= 0) {
          // Time up — fully heal all enemies
          for (const e of this.enemies) {
            if (!e.dead && !e.isBoss) { e.hp = e.maxHp; e.hitFlashTimer = 0.25; }
          }
          this.fx.flash('rgba(255,200,0,0.45)', 0.6);
          this.fx.shake(8, 300);
          this._notify('TIME UP — enemies restored!', 'LEGENDARY');
          this._waveElapsed = -30; // prevent rapid re-triggers (30s grace)
          this._timeLimitWarned = false;
        }
      }

      if (this._waveModifier.id === 'PLAGUE') {
        this._plagueKillTimer += dt;
        if (this._plagueKillTimer > 3.0) {
          // Player decays: 1 dmg/s if no kill in 3s
          const dmg = p.takeDamage(Math.ceil(1.5 * dt));
          if (dmg > 0) {
            this.runStats.damageTaken += dmg;
            this._waveDamageTaken     += dmg;
            this.fx.pop(p.x, p.y - 22, `-${dmg} ☠PLAGUE`, false, '#44FF44');
          }
        }
      }
    }

    // ── Healing Totems ─────────────────────────────────────────────────────
    for (const t of this.totems) {
      t.life -= dt;
      if (t.life > 0 && Math.hypot(p.x - t.x, p.y - t.y) < t.range + p.size) {
        p.hp = Math.min(p.maxHp, p.hp + t.healRate * dt);
      }
    }
    this.totems = this.totems.filter(t => t.life > 0);

    // ── Poison clouds ─────────────────────────────────────────────────────
    this.poisonClouds = this.poisonClouds || [];
    for (const cloud of this.poisonClouds) {
      cloud.life -= dt;
      if (cloud.dmgCooldown > 0) cloud.dmgCooldown -= dt;
      for (const e of this.enemies) {
        if (e.dead || e._isPlayerMinion) continue;
        if (Math.hypot(e.x - cloud.x, e.y - cloud.y) > cloud.r + e.size) continue;
        // Apply poison stacks
        if (!this.poisonedEnemies) this.poisonedEnemies = new Map();
        const ps = this.poisonedEnemies.get(e) || { stacks: 0, timer: 0 };
        ps.stacks = Math.min(ps.stacks + 1, 5);
        ps.timer  = 3.0; // refresh poison duration
        this.poisonedEnemies.set(e, ps);
      }
    }
    this.poisonClouds = this.poisonClouds.filter(c => c.life > 0);

    // ── Residual poison damage (stacks from clouds or Venom affix) ────────
    if (!this.poisonedEnemies) this.poisonedEnemies = new Map();
    for (const [e, ps] of this.poisonedEnemies) {
      if (e.dead) { this.poisonedEnemies.delete(e); continue; }
      ps.timer -= dt;
      if (ps.timer <= 0) { this.poisonedEnemies.delete(e); continue; }
      // Tick damage: 2 dmg/s per stack
      const poisonDmg = ps.stacks * 2 * dt;
      if (poisonDmg >= 1) {
        const dealt = e.takeDamage(Math.floor(poisonDmg));
        if (dealt > 0) {
          this.runStats.damageDealt += dealt;
          this.fx.pop(e.x, e.y - e.size - 5, `-${dealt}☠`, false);
          if (e.dead) this._onEnemyDeath(e);
        }
      }
    }

    // ── Necromancer minions — expire after 30s, fight enemies ────────────
    this.summonedMinions = this.summonedMinions || [];
    for (const m of this.summonedMinions) {
      if (m.dead) continue;
      m._minionLife = (m._minionLife || 30) - dt;
      if (m._minionLife <= 0) { m.dead = true; m.deathTimer = 0; }
    }
    this.summonedMinions = this.summonedMinions.filter(m => !m.dead || m.deathTimer > 0);

    // ── Projectiles ────────────────────────────────────────────────────────
    for (const proj of this.projectiles) {
      proj.update(dt);
      if (proj.dead) continue;

      // Wall collision
      if (!map.isFloor(proj.x, proj.y)) {
        proj.dead = true;
        if (proj._poisonCloud) {
          this.poisonClouds.push({ x: proj.x, y: proj.y, r: 65, life: 8.0, maxLife: 8.0, dmgCooldown: 0 });
          this.fx.burst(proj.x, proj.y, '#44FF44', 10, 100, 3);
        } else {
          this.fx.burst(proj.x, proj.y, proj.color, 5, 80, 2);
        }
        continue;
      }

      if (proj.owner === 'enemy') {
        const dist = Math.hypot(proj.x - p.x, proj.y - p.y);
        if (dist < p.size + proj.size) {
          proj.dead = true;
          if (proj._poisonCloud) {
            // Spellcaster bolt: spawn poison cloud at impact point
            this.poisonClouds.push({ x: proj.x, y: proj.y, r: 65, life: 6.0, maxLife: 6.0, dmgCooldown: 0 });
            this.fx.burst(proj.x, proj.y, '#44FF44', 12, 120, 3);
          }
          const dmg = p.takeDamage(proj.damage);
          if (dmg > 0) {
            this.runStats.damageTaken += dmg;
            this._waveDamageTaken     += dmg;
            this.fx.pop(p.x, p.y - 26, `-${dmg}`);
            this.fx.shake(...CONFIG.SHAKE_SMALL);
            this.fx.flash('rgba(160,20,20,0.25)', 0.25);
            Audio.playerHurt();
            const ang = Math.atan2(p.y - proj.y, p.x - proj.x);
            p.knockbackVx = Math.cos(ang) * 180;
            p.knockbackVy = Math.sin(ang) * 180;
          }
          if (!proj._poisonCloud) this.fx.burst(proj.x, proj.y, proj.color, 8, 100, 2);
        }
      } else if (proj.owner === 'player') {
        for (const e of this.enemies) {
          if (e.dead) continue;
          const dist = Math.hypot(e.x - proj.x, e.y - proj.y);
          if (dist < e.size + proj.size) {
            proj.dead = true;
            e.takeDamage(proj.damage);
            const spd = Math.hypot(proj.vx, proj.vy) || 1;
            e.knockbackVx = (proj.vx / spd) * 240;
            e.knockbackVy = (proj.vy / spd) * 240;
            this.fx.burst(proj.x, proj.y, proj.color, 14, 150, 3);
            this.fx.pop(e.x, e.y - e.size - 8, `-${proj.damage}`);
            Audio.enemyHit();
            if (e.dead) this._onEnemyDeath(e);
            break;
          }
        }
      }
    }
    this.projectiles = this.projectiles.filter(pr => !pr.dead);

    // ── Loot ───────────────────────────────────────────────────────────────
    for (const d of this.lootDrops) d.update(dt);
    this.lootDrops = this.lootDrops.filter(d => !d.dead);
    this._checkLootPickup();

    // ── Player death ───────────────────────────────────────────────────────
    if (p.dead && !this._respawning) {
      this.lives--;
      if (this.lives > 0) {
        // Lives remaining — respawn at dungeon start with 60 HP
        this._respawning = true;
        Audio.playerHurt();
        this.fx.flash('rgba(180,0,0,0.8)', 0.8);
        this.fx.shake(...CONFIG.SHAKE_BIG);
        this._notify(`LIFE LOST — ${this.lives} remaining!`, 'EPIC');
        // Reset player state: revive, reposition
        p.dead        = false;
        p.hp          = 60;
        p.invulnTimer = 2.5;
        p.x           = this.dunMap.playerStart.x;
        p.y           = this.dunMap.playerStart.y;
        p.knockbackVx = 0;
        p.knockbackVy = 0;
        p.anim        = 'idle';
        p.animFrame   = 0;
        if (p._hasSecondWind) p._secondWind = true; // restore second wind
        this._respawning = false;
      } else {
        // No lives left
        Audio.fail();
        this.fx.flash('rgba(180,0,0,0.7)', 1.2);
        this.fx.shake(...CONFIG.SHAKE_BIG);
        this.runStats.outcome      = 'death';
        this.runStats.runTime      = this.time - this.runStats.startTime;
        this.runStats.wavesCleared = this.waveIdx;
        this._unlockAch('lives_used'); // used all 3 lives
        if (this.runStats.goldEarned >= 300) this._unlockAch('hoarder');
        if (this.runStats.kills >= 100) this._unlockAch('hundred_kills');
        this._enterState(STATE.RUN_SUMMARY);
        return;
      }
    }

    // ── Wave clear ─────────────────────────────────────────────────────────
    if (this.enemies.length > 0 && !this.enemies.some(e => !e.dead || e.deathTimer > 0)) {
      this._triggerWaveClear();
    }
  }

  // ── Draw ───────────────────────────────────────────────────────────────────
  _draw() {
    const r = this.renderer;
    r.clear();

    if (this.state === STATE.TITLE) {
      r.drawTitle();
      r.drawScreenFX(this.fx);
      r.drawCursor(this.input);
      return;
    }
    if (this.state === STATE.TIER_SELECT) {
      r.drawTierSelect();
      r.drawCursor(this.input);
      return;
    }

    r.beginWorld(this.fx);
    if (this.dunMap) r.drawTiles(this.dunMap);
    if (this.dunMap) r.drawDecorations(this.dunMap);
    r.drawLootDrops(this.lootDrops);
    if (this.totems?.length)    r.drawTotems(this.totems);
    if (this.voidRifts?.length)    r.drawVoidRifts(this.voidRifts);
    if (this.voidCages?.length)    r.drawVoidCages(this.voidCages);
    if (this.poisonClouds?.length) r.drawPoisonClouds(this.poisonClouds);
    r.drawProjectiles(this.projectiles);
    r.drawEnemies(this.enemies);
    if (this.player) r.drawPlayer(this.player);
    r.drawWorldFX(this.fx);
    r.endWorld();

    r.drawScreenFX(this.fx);
    if (this.player) r.drawVignette(this.player);

    if ((this.state === STATE.PLAYING || this.state === STATE.PAUSED) && this.player) {
      const boss       = this.enemies.find(e => e.isBoss);
      const aliveCount = this.enemies.filter(e => !e.dead).length;
      r.drawHUD(this.player, this.waveIdx + 1, aliveCount, this.notifications, this.combo, this._waveModifier, this.lives);
      r.drawOffscreenIndicators(this.enemies);
      if (boss) r.drawBossBar(boss);
      if (this.dunMap) r.drawMinimap(this.dunMap, this.player, this.enemies);
      // Draw FX cooldown bar + perk banners
      r.drawFXBar(this.player, this._activeFX, this.player._fxCooldown, this.player._fxMaxCool || 8);
      r.drawPerkSlots(this.perkSlots);
      if (this.state === STATE.PAUSED) r.drawPauseOverlay(this.perkSlots);
      // Darkness overlay
      if (this._waveModifier?.id === 'DARKNESS') r.drawDarkness(this.player);
      // Achievement toast
      if (this._achToast) r.drawAchievementToast(this._achToast);
    }

    if (this.state === STATE.WAVE_INTRO) {
      const wCfg = getWave(this.waveIdx);
      r.drawWaveIntro(this.waveIdx + 1, wCfg.isBoss, this.stateTimer);
    }
    if (this.state === STATE.WAVE_CLEAR) {
      r.drawWaveClear(this.waveIdx + 1, this._waveJustClearedFinal);
    }
    if (this.state === STATE.GAME_OVER && this.player) r.drawGameOver(this.player);
    if (this.state === STATE.VICTORY   && this.player) r.drawVictory(this.player);
    if (this.state === STATE.SHOP      && this.player) r.drawShop(this.player, this.shopOffers, this.forgeOffers);
    if (this.state === STATE.LEVEL_UP  && this.player) r.drawLevelUp(this.player, this.levelUpOffers);
    if (this.state === STATE.RUN_SUMMARY && this.player)
      r.drawRunSummary(this.runStats, this.player, this.difficulty);

    if ((this.state === STATE.WAVE_INTRO || this.state === STATE.WAVE_CLEAR || this.state === STATE.SHOP) && this.player) {
      const aliveCount = this.enemies.filter(e => !e.dead).length;
      r.drawHUD(this.player, this.waveIdx + 1, aliveCount, this.notifications, this.combo, this._waveModifier, this.lives);
      if (this.dunMap) r.drawMinimap(this.dunMap, this.player, this.enemies);
    }
    // Achievement toast always on top
    if (this._achToast) r.drawAchievementToast(this._achToast);

    r.drawCursor(this.input);
  }
}

document.addEventListener('DOMContentLoaded', () => new Game());
