const ROOT = './assets/';

const DEFS = {
  // 34×34 item icons
  icon_dagger: 'icons/W_Dagger001.png',
  icon_sword:  'icons/W_Sword001.png',
  icon_axe:    'icons/W_Axe001.png',
  icon_staff:  'icons/W_Book01.png',
  icon_bow:    'icons/W_Bow01.png',
  icon_armor:  'icons/A_Armour01.png',

  // Floor tileset
  tileset_floor: 'tileset_floor.png',

  // Soldier — 100×100 frames, horizontal strip
  sol_idle:   'sprites/soldier/Soldier-Idle.png',
  sol_walk:   'sprites/soldier/Soldier-Walk.png',
  sol_atk1:   'sprites/soldier/Soldier-Attack01.png',
  sol_atk2:   'sprites/soldier/Soldier-Attack02.png',
  sol_atk3:   'sprites/soldier/Soldier-Attack03.png',
  sol_hurt:   'sprites/soldier/Soldier-Hurt.png',
  sol_death:  'sprites/soldier/Soldier-Death.png',

  // Orc — 100×100 frames, horizontal strip
  orc_idle:   'sprites/orc/Orc-Idle.png',
  orc_walk:   'sprites/orc/Orc-Walk.png',
  orc_atk1:   'sprites/orc/Orc-Attack01.png',
  orc_atk2:   'sprites/orc/Orc-Attack02.png',
  orc_hurt:   'sprites/orc/Orc-Hurt.png',
  orc_death:  'sprites/orc/Orc-Death.png',

  // Boss (Orc with shadows) — 100×100 frames
  boss_idle:  'sprites/boss/Orc-Idle.png',
  boss_walk:  'sprites/boss/Orc-Walk.png',
  boss_atk1:  'sprites/boss/Orc-Attack01.png',
  boss_atk2:  'sprites/boss/Orc-Attack02.png',
  boss_hurt:  'sprites/boss/Orc-Hurt.png',
  boss_death: 'sprites/boss/Orc-Death.png',

  // Arrow projectile
  arrow: 'sprites/arrow/Arrow01(100x100).png',

  // Attack effect overlays (100×100 strips, same frame count as attack anim)
  sol_atk1_fx: 'sprites/soldier/Soldier-Attack01_Effect.png',
  sol_atk2_fx: 'sprites/soldier/Soldier-Attack02_Effect.png',
  sol_atk3_fx: 'sprites/soldier/Soldier-Attack03_Effect.png',
  orc_atk1_fx: 'sprites/orc/Orc-Attack01_Effect.png',
  orc_atk2_fx: 'sprites/orc/Orc-Attack02_Effect.png',

  // Raven Fantasy icon spritesheet — 32×32 grid of loot icons
  raven_icons: 'icons/raven_icons_32.png',
};

// ── Filters baked once at load time (never applied per-frame) ─────────────
const BAKES = [
  // Skeleton: bone-white palette
  ['orc_idle',   'skl_idle',      'grayscale(1) brightness(1.65) contrast(1.35) sepia(0.18)'],
  ['orc_walk',   'skl_walk',      'grayscale(1) brightness(1.65) contrast(1.35) sepia(0.18)'],
  ['orc_atk1',   'skl_atk',       'grayscale(1) brightness(1.65) contrast(1.35) sepia(0.18)'],
  ['orc_hurt',   'skl_hurt',      'grayscale(1) brightness(1.65) contrast(1.35) sepia(0.18)'],
  ['orc_death',  'skl_death',     'grayscale(1) brightness(1.65) contrast(1.35) sepia(0.18)'],
  // Boss phase 1: dark stone-golem
  ['boss_idle',  'bstone_idle',   'brightness(0.42) contrast(1.4) saturate(0.55) hue-rotate(215deg) sepia(0.5)'],
  ['boss_walk',  'bstone_walk',   'brightness(0.42) contrast(1.4) saturate(0.55) hue-rotate(215deg) sepia(0.5)'],
  ['boss_atk1',  'bstone_atk',    'brightness(0.42) contrast(1.4) saturate(0.55) hue-rotate(215deg) sepia(0.5)'],
  ['boss_hurt',  'bstone_hurt',   'brightness(0.42) contrast(1.4) saturate(0.55) hue-rotate(215deg) sepia(0.5)'],
  ['boss_death', 'bstone_death',  'brightness(0.42) contrast(1.4) saturate(0.55) hue-rotate(215deg) sepia(0.5)'],
  // Boss phase 2: enraged reddish
  ['boss_idle',  'brage_idle',    'brightness(0.75) contrast(1.5) saturate(2.0) sepia(0.6)'],
  ['boss_walk',  'brage_walk',    'brightness(0.75) contrast(1.5) saturate(2.0) sepia(0.6)'],
  ['boss_atk1',  'brage_atk',     'brightness(0.75) contrast(1.5) saturate(2.0) sepia(0.6)'],
  ['boss_hurt',  'brage_hurt',    'brightness(0.75) contrast(1.5) saturate(2.0) sepia(0.6)'],
  // Void Lich — deep-void purple boss (uses boss sheet at large scale)
  ['boss_idle',  'lich_idle',     'brightness(0.38) contrast(1.6) saturate(2.0) hue-rotate(250deg)'],
  ['boss_walk',  'lich_walk',     'brightness(0.38) contrast(1.6) saturate(2.0) hue-rotate(250deg)'],
  ['boss_atk1',  'lich_atk',      'brightness(0.38) contrast(1.6) saturate(2.0) hue-rotate(250deg)'],
  ['boss_hurt',  'lich_hurt',     'brightness(0.38) contrast(1.6) saturate(2.0) hue-rotate(250deg)'],
  ['boss_death', 'lich_death',    'brightness(0.38) contrast(1.6) saturate(2.0) hue-rotate(250deg)'],
  // Void Lich phase 2 — enraged crimson void
  ['boss_idle',  'lich2_idle',    'brightness(0.5) contrast(1.6) saturate(2.5) hue-rotate(280deg) sepia(0.4)'],
  ['boss_walk',  'lich2_walk',    'brightness(0.5) contrast(1.6) saturate(2.5) hue-rotate(280deg) sepia(0.4)'],
  ['boss_atk1',  'lich2_atk',     'brightness(0.5) contrast(1.6) saturate(2.5) hue-rotate(280deg) sepia(0.4)'],
  ['boss_hurt',  'lich2_hurt',    'brightness(0.5) contrast(1.6) saturate(2.5) hue-rotate(280deg) sepia(0.4)'],
  // Summoner — purple-tinted orc
  ['orc_idle',   'sum_idle',      'hue-rotate(265deg) brightness(0.9) saturate(1.8) contrast(1.1)'],
  ['orc_walk',   'sum_walk',      'hue-rotate(265deg) brightness(0.9) saturate(1.8) contrast(1.1)'],
  ['orc_atk1',   'sum_atk',       'hue-rotate(265deg) brightness(0.9) saturate(1.8) contrast(1.1)'],
  ['orc_hurt',   'sum_hurt',      'hue-rotate(265deg) brightness(0.9) saturate(1.8) contrast(1.1)'],
  ['orc_death',  'sum_death',     'hue-rotate(265deg) brightness(0.9) saturate(1.8) contrast(1.1)'],
  // Healer Shaman — green-tinted orc (pre-baked, no per-frame filter)
  ['orc_idle',   'heal_idle',     'hue-rotate(120deg) brightness(1.1) saturate(1.5)'],
  ['orc_walk',   'heal_walk',     'hue-rotate(120deg) brightness(1.1) saturate(1.5)'],
  ['orc_atk1',   'heal_atk',      'hue-rotate(120deg) brightness(1.1) saturate(1.5)'],
  ['orc_hurt',   'heal_hurt',     'hue-rotate(120deg) brightness(1.1) saturate(1.5)'],
  ['orc_death',  'heal_death',    'hue-rotate(120deg) brightness(1.1) saturate(1.5)'],
  // Ranged Archer — icy blue tint, slightly smaller/leaner feel
  ['orc_idle',   'arch_idle',     'hue-rotate(190deg) brightness(1.05) saturate(1.6) contrast(1.1)'],
  ['orc_walk',   'arch_walk',     'hue-rotate(190deg) brightness(1.05) saturate(1.6) contrast(1.1)'],
  ['orc_atk1',   'arch_atk',      'hue-rotate(190deg) brightness(1.05) saturate(1.6) contrast(1.1)'],
  ['orc_hurt',   'arch_hurt',     'hue-rotate(190deg) brightness(1.05) saturate(1.6) contrast(1.1)'],
  ['orc_death',  'arch_death',    'hue-rotate(190deg) brightness(1.05) saturate(1.6) contrast(1.1)'],
  // Fast Wraith — sickly yellow-orange, desaturated ghost look
  ['orc_idle',   'wraith_idle',   'hue-rotate(40deg) brightness(1.3) saturate(0.8) contrast(1.2) opacity(0.88)'],
  ['orc_walk',   'wraith_walk',   'hue-rotate(40deg) brightness(1.3) saturate(0.8) contrast(1.2) opacity(0.88)'],
  ['orc_atk1',   'wraith_atk',    'hue-rotate(40deg) brightness(1.3) saturate(0.8) contrast(1.2) opacity(0.88)'],
  ['orc_hurt',   'wraith_hurt',   'hue-rotate(40deg) brightness(1.3) saturate(0.8) contrast(1.2) opacity(0.88)'],
  ['orc_death',  'wraith_death',  'hue-rotate(40deg) brightness(1.3) saturate(0.8) contrast(1.2) opacity(0.88)'],
  // Shielded Guardian — cold steel/silver tint
  ['orc_idle',   'guard_idle',    'grayscale(0.7) brightness(0.95) contrast(1.25) saturate(0.5) sepia(0.3)'],
  ['orc_walk',   'guard_walk',    'grayscale(0.7) brightness(0.95) contrast(1.25) saturate(0.5) sepia(0.3)'],
  ['orc_atk1',   'guard_atk',     'grayscale(0.7) brightness(0.95) contrast(1.25) saturate(0.5) sepia(0.3)'],
  ['orc_hurt',   'guard_hurt',    'grayscale(0.7) brightness(0.95) contrast(1.25) saturate(0.5) sepia(0.3)'],
  ['orc_death',  'guard_death',   'grayscale(0.7) brightness(0.95) contrast(1.25) saturate(0.5) sepia(0.3)'],
  // Mirror Knight — silver-gold reflective sheen
  ['orc_idle',   'mirror_idle',   'grayscale(0.1) brightness(1.9) contrast(1.7) saturate(0.15) sepia(0.12)'],
  ['orc_walk',   'mirror_walk',   'grayscale(0.1) brightness(1.9) contrast(1.7) saturate(0.15) sepia(0.12)'],
  ['orc_atk1',   'mirror_atk',    'grayscale(0.1) brightness(1.9) contrast(1.7) saturate(0.15) sepia(0.12)'],
  ['orc_hurt',   'mirror_hurt',   'grayscale(0.1) brightness(1.9) contrast(1.7) saturate(0.15) sepia(0.12)'],
  ['orc_death',  'mirror_death',  'grayscale(0.1) brightness(1.9) contrast(1.7) saturate(0.15) sepia(0.12)'],
  // Void Hexer — deep cerulean blue
  ['orc_idle',   'hex_idle',      'hue-rotate(215deg) brightness(0.85) saturate(2.2) contrast(1.2)'],
  ['orc_walk',   'hex_walk',      'hue-rotate(215deg) brightness(0.85) saturate(2.2) contrast(1.2)'],
  ['orc_atk1',   'hex_atk',       'hue-rotate(215deg) brightness(0.85) saturate(2.2) contrast(1.2)'],
  ['orc_hurt',   'hex_hurt',      'hue-rotate(215deg) brightness(0.85) saturate(2.2) contrast(1.2)'],
  ['orc_death',  'hex_death',     'hue-rotate(215deg) brightness(0.85) saturate(2.2) contrast(1.2)'],
  // Blood Berserker — hot red-orange rage
  ['orc_idle',   'bsrk_idle',     'hue-rotate(340deg) brightness(1.15) saturate(3.0) contrast(1.3) sepia(0.5)'],
  ['orc_walk',   'bsrk_walk',     'hue-rotate(340deg) brightness(1.15) saturate(3.0) contrast(1.3) sepia(0.5)'],
  ['orc_atk1',   'bsrk_atk',      'hue-rotate(340deg) brightness(1.15) saturate(3.0) contrast(1.3) sepia(0.5)'],
  ['orc_hurt',   'bsrk_hurt',     'hue-rotate(340deg) brightness(1.15) saturate(3.0) contrast(1.3) sepia(0.5)'],
  ['orc_death',  'bsrk_death',    'hue-rotate(340deg) brightness(1.15) saturate(3.0) contrast(1.3) sepia(0.5)'],
  // Crypt Thief — dark charcoal, low visibility
  ['orc_idle',   'thief_idle',    'grayscale(0.85) brightness(0.55) contrast(1.5) hue-rotate(290deg) saturate(1.2)'],
  ['orc_walk',   'thief_walk',    'grayscale(0.85) brightness(0.55) contrast(1.5) hue-rotate(290deg) saturate(1.2)'],
  ['orc_atk1',   'thief_atk',     'grayscale(0.85) brightness(0.55) contrast(1.5) hue-rotate(290deg) saturate(1.2)'],
  ['orc_hurt',   'thief_hurt',    'grayscale(0.85) brightness(0.55) contrast(1.5) hue-rotate(290deg) saturate(1.2)'],
  ['orc_death',  'thief_death',   'grayscale(0.85) brightness(0.55) contrast(1.5) hue-rotate(290deg) saturate(1.2)'],
  // Phase Wraith — translucent cyan ghost
  ['orc_idle',   'phase_idle',    'hue-rotate(180deg) brightness(0.9) saturate(1.8) contrast(1.1) opacity(0.72)'],
  ['orc_walk',   'phase_walk',    'hue-rotate(180deg) brightness(0.9) saturate(1.8) contrast(1.1) opacity(0.72)'],
  ['orc_atk1',   'phase_atk',     'hue-rotate(180deg) brightness(0.9) saturate(1.8) contrast(1.1) opacity(0.72)'],
  ['orc_hurt',   'phase_hurt',    'hue-rotate(180deg) brightness(0.9) saturate(1.8) contrast(1.1) opacity(0.72)'],
  ['orc_death',  'phase_death',   'hue-rotate(180deg) brightness(0.9) saturate(1.8) contrast(1.1) opacity(0.72)'],
];

// Animation config: { key, frames, fps, loop }
export const ANIM = {
  player: {
    idle:    { key: 'sol_idle',  frames: 6, fps: 8,  loop: true  },
    walk:    { key: 'sol_walk',  frames: 8, fps: 10, loop: true  },
    attack1: { key: 'sol_atk1', frames: 6, fps: 18, loop: false },
    attack2: { key: 'sol_atk2', frames: 6, fps: 18, loop: false },
    attack3: { key: 'sol_atk3', frames: 9, fps: 18, loop: false },
    hurt:    { key: 'sol_hurt', frames: 4, fps: 14, loop: false },
    death:   { key: 'sol_death',frames: 4, fps: 8,  loop: false },
  },
  orc: {
    idle:   { key: 'orc_idle',  frames: 6, fps: 8,  loop: true  },
    walk:   { key: 'orc_walk',  frames: 8, fps: 10, loop: true  },
    attack: { key: 'orc_atk1', frames: 6, fps: 15, loop: false },
    hurt:   { key: 'orc_hurt', frames: 4, fps: 14, loop: false },
    death:  { key: 'orc_death',frames: 4, fps: 8,  loop: false },
  },
  // Void Lich: PRE-BAKED deep void boss — phase 1 and 2
  lich: {
    idle:   { key: 'lich_idle',  frames: 6, fps: 5,  loop: true  },
    walk:   { key: 'lich_walk',  frames: 8, fps: 6,  loop: true  },
    attack: { key: 'lich_atk',  frames: 6, fps: 9,  loop: false },
    hurt:   { key: 'lich_hurt', frames: 4, fps: 7,  loop: false },
    death:  { key: 'lich_death',frames: 4, fps: 4,  loop: false },
  },
  lich_rage: {
    idle:   { key: 'lich2_idle', frames: 6, fps: 7,  loop: true  },
    walk:   { key: 'lich2_walk', frames: 8, fps: 8,  loop: true  },
    attack: { key: 'lich2_atk', frames: 6, fps: 12, loop: false },
    hurt:   { key: 'lich2_hurt',frames: 4, fps: 8,  loop: false },
    death:  { key: 'lich_death',frames: 4, fps: 4,  loop: false },
  },
  // Summoner: PRE-BAKED purple orc
  summoner: {
    idle:   { key: 'sum_idle',  frames: 6, fps: 5,  loop: true  },
    walk:   { key: 'sum_walk',  frames: 8, fps: 7,  loop: true  },
    attack: { key: 'sum_atk',  frames: 6, fps: 10, loop: false },
    hurt:   { key: 'sum_hurt', frames: 4, fps: 8,  loop: false },
    death:  { key: 'sum_death',frames: 4, fps: 5,  loop: false },
  },
  // Healer Shaman: PRE-BAKED green orc
  healer: {
    idle:   { key: 'heal_idle',  frames: 6, fps: 6,  loop: true  },
    walk:   { key: 'heal_walk',  frames: 8, fps: 8,  loop: true  },
    attack: { key: 'heal_atk',  frames: 6, fps: 12, loop: false },
    hurt:   { key: 'heal_hurt', frames: 4, fps: 10, loop: false },
    death:  { key: 'heal_death',frames: 4, fps: 6,  loop: false },
  },
  // Ranged Archer: PRE-BAKED icy blue orc
  archer: {
    idle:   { key: 'arch_idle',   frames: 6, fps: 7,  loop: true  },
    walk:   { key: 'arch_walk',   frames: 8, fps: 9,  loop: true  },
    attack: { key: 'arch_atk',   frames: 6, fps: 13, loop: false },
    hurt:   { key: 'arch_hurt',  frames: 4, fps: 11, loop: false },
    death:  { key: 'arch_death', frames: 4, fps: 6,  loop: false },
  },
  // Fast Wraith: PRE-BAKED yellow-ghost orc
  wraith: {
    idle:   { key: 'wraith_idle',   frames: 6, fps: 9,  loop: true  },
    walk:   { key: 'wraith_walk',   frames: 8, fps: 12, loop: true  },
    attack: { key: 'wraith_atk',   frames: 6, fps: 18, loop: false },
    hurt:   { key: 'wraith_hurt',  frames: 4, fps: 14, loop: false },
    death:  { key: 'wraith_death', frames: 4, fps: 8,  loop: false },
  },
  // Shielded Guardian: PRE-BAKED steel-grey orc
  guardian: {
    idle:   { key: 'guard_idle',   frames: 6, fps: 6,  loop: true  },
    walk:   { key: 'guard_walk',   frames: 8, fps: 8,  loop: true  },
    attack: { key: 'guard_atk',   frames: 6, fps: 11, loop: false },
    hurt:   { key: 'guard_hurt',  frames: 4, fps: 9,  loop: false },
    death:  { key: 'guard_death', frames: 4, fps: 5,  loop: false },
  },
  // Mirror Knight: PRE-BAKED silver-reflective orc
  mirror: {
    idle:   { key: 'mirror_idle',  frames: 6, fps: 6,  loop: true  },
    walk:   { key: 'mirror_walk',  frames: 8, fps: 8,  loop: true  },
    attack: { key: 'mirror_atk',  frames: 6, fps: 12, loop: false },
    hurt:   { key: 'mirror_hurt', frames: 4, fps: 10, loop: false },
    death:  { key: 'mirror_death',frames: 4, fps: 6,  loop: false },
  },
  // Void Hexer: PRE-BAKED cerulean orc
  hexer: {
    idle:   { key: 'hex_idle',  frames: 6, fps: 5,  loop: true  },
    walk:   { key: 'hex_walk',  frames: 8, fps: 7,  loop: true  },
    attack: { key: 'hex_atk',  frames: 6, fps: 11, loop: false },
    hurt:   { key: 'hex_hurt', frames: 4, fps: 9,  loop: false },
    death:  { key: 'hex_death',frames: 4, fps: 5,  loop: false },
  },
  // Blood Berserker: PRE-BAKED red-orange rage orc
  berserker: {
    idle:   { key: 'bsrk_idle',  frames: 6, fps: 8,  loop: true  },
    walk:   { key: 'bsrk_walk',  frames: 8, fps: 11, loop: true  },
    attack: { key: 'bsrk_atk',  frames: 6, fps: 16, loop: false },
    hurt:   { key: 'bsrk_hurt', frames: 4, fps: 12, loop: false },
    death:  { key: 'bsrk_death',frames: 4, fps: 7,  loop: false },
  },
  // Crypt Thief: PRE-BAKED dark charcoal orc
  thief: {
    idle:   { key: 'thief_idle',  frames: 6, fps: 9,  loop: true  },
    walk:   { key: 'thief_walk',  frames: 8, fps: 13, loop: true  },
    attack: { key: 'thief_atk',  frames: 6, fps: 18, loop: false },
    hurt:   { key: 'thief_hurt', frames: 4, fps: 14, loop: false },
    death:  { key: 'thief_death',frames: 4, fps: 8,  loop: false },
  },
  // Phase Wraith: PRE-BAKED translucent cyan orc
  phase: {
    idle:   { key: 'phase_idle',  frames: 6, fps: 7,  loop: true  },
    walk:   { key: 'phase_walk',  frames: 8, fps: 10, loop: true  },
    attack: { key: 'phase_atk',  frames: 6, fps: 14, loop: false },
    hurt:   { key: 'phase_hurt', frames: 4, fps: 12, loop: false },
    death:  { key: 'phase_death',frames: 4, fps: 6,  loop: false },
  },
  // Skeleton: uses PRE-BAKED bone-white canvases — no per-frame filter
  skeleton: {
    idle:   { key: 'skl_idle',  frames: 6, fps: 7,  loop: true  },
    walk:   { key: 'skl_walk',  frames: 8, fps: 9,  loop: true  },
    attack: { key: 'skl_atk',  frames: 6, fps: 14, loop: false },
    hurt:   { key: 'skl_hurt', frames: 4, fps: 12, loop: false },
    death:  { key: 'skl_death',frames: 4, fps: 7,  loop: false },
  },
  // Boss phase 1: PRE-BAKED stone-golem tint
  boss: {
    idle:   { key: 'bstone_idle',  frames: 6, fps: 6,  loop: true  },
    walk:   { key: 'bstone_walk',  frames: 8, fps: 7,  loop: true  },
    attack: { key: 'bstone_atk',  frames: 6, fps: 11, loop: false },
    hurt:   { key: 'bstone_hurt', frames: 4, fps: 9,  loop: false },
    death:  { key: 'bstone_death',frames: 4, fps: 5,  loop: false },
  },
  // Boss phase 2: PRE-BAKED enraged tint
  boss_rage: {
    idle:   { key: 'brage_idle', frames: 6, fps: 8,  loop: true  },
    walk:   { key: 'brage_walk', frames: 8, fps: 9,  loop: true  },
    attack: { key: 'brage_atk', frames: 6, fps: 13, loop: false },
    hurt:   { key: 'brage_hurt',frames: 4, fps: 10, loop: false },
    death:  { key: 'bstone_death',frames: 4, fps: 5, loop: false },
  },
};

class SpriteManager {
  constructor() {
    this._imgs   = {};
    this._loaded = false;
  }

  // Pre-composite a filtered variant into an offscreen canvas so the renderer
  // never has to call ctx.filter at runtime (major perf win on large sprite sheets).
  _bake(dstKey, srcKey, filter) {
    const src = this._imgs[srcKey];
    if (!src) return;
    const off = document.createElement('canvas');
    off.width  = src.naturalWidth  || src.width;
    off.height = src.naturalHeight || src.height;
    const c = off.getContext('2d');
    c.filter = filter;
    c.drawImage(src, 0, 0);
    c.filter = 'none';
    this._imgs[dstKey] = off;
  }

  load() {
    const all = Object.entries(DEFS).map(([key, path]) =>
      new Promise(res => {
        const img   = new Image();
        img.onload  = () => { this._imgs[key] = img; res(); };
        img.onerror = () => res();
        img.src     = ROOT + path;
      })
    );
    return Promise.allSettled(all).then(() => {
      // Bake all filtered variants once — zero cost at render time
      for (const [src, dst, filter] of BAKES) this._bake(dst, src, filter);
      this._loaded = true;
    });
  }

  get(key)    { return this._imgs[key] ?? null; }
  get ready() { return this._loaded; }
}

export const Sprites = new SpriteManager();

export function weaponIconKey(type) {
  switch (type) {
    case 'DAGGER': return 'icon_dagger';
    case 'SWORD':  return 'icon_sword';
    case 'AXE':    return 'icon_axe';
    case 'STAFF':  return 'icon_staff';
    default:       return 'icon_sword';
  }
}

// ── Raven Fantasy Icons grid lookup ──────────────────────────────────────────
// Sheet is 512×4384 at 32px/icon = 16 cols × 137 rows.
// Row ranges are approximate guesses at the sheet layout — tune visually if needed.
// Each weapon/armor type gets its own row band; col = deterministic from item name.
function _nameHash(s) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

const RAVEN_BASE_ROW = {
  // Weapons
  SWORD: 1, DAGGER: 4, AXE: 7, STAFF: 10,
  // Armor
  LIGHT: 24, MEDIUM: 27, HEAVY: 30,
  // Other
  POTION: 48, ARTIFACT: 56,
};

export function ravenIconCoords(item) {
  const col = _nameHash(item.name ?? '') % 16;
  let row = 0;
  if (item.kind === 'WEAPON')     row = RAVEN_BASE_ROW[item.type] ?? 1;
  else if (item.kind === 'ARMOR') row = RAVEN_BASE_ROW[item.type] ?? 24;
  else if (item.kind === 'CONSUMABLE') row = RAVEN_BASE_ROW.POTION;
  else row = RAVEN_BASE_ROW.ARTIFACT;
  // Add rarity offset within the row band (0–4) to pick progressively fancier icon
  const RARITY_OFF = { COMMON: 0, UNCOMMON: 0, RARE: 1, EPIC: 2, LEGENDARY: 2 };
  const finalRow = row + (RARITY_OFF[item.rarity] ?? 0);
  return { x: col * 32, y: finalRow * 32 };
}
