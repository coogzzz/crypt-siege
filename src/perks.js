// ── XP Level-up Perk Pool ────────────────────────────────────────────────────
// Each perk has: id, name, rarity, desc, flavor, apply(player)
// apply() is called once on selection and permanently modifies the player.
// Runtime effects (vampiric, executioner, etc.) are flagged on player and
// checked each frame / per-event inside main.js.

export const ALL_PERKS = [
  {
    id: 'vampiric', name: 'Vampiric Blade', rarity: 'UNCOMMON',
    desc: 'Heal 3 HP on every kill',
    flavor: 'The crypt gives back.',
    apply: p => { p._lifeSteal = (p._lifeSteal || 0) + 3; },
  },
  {
    id: 'glass_cannon', name: 'Glass Cannon', rarity: 'RARE',
    desc: '+35% damage. −20 max HP.',
    flavor: 'Calculated.',
    apply: p => {
      p.damageMult *= 1.35;
      p.maxHp = Math.max(25, p.maxHp - 20);
      p.hp    = Math.min(p.hp, p.maxHp);
    },
  },
  {
    id: 'berserker', name: 'Berserker', rarity: 'EPIC',
    desc: 'Speed scales with missing HP (up to +70%)',
    flavor: 'Pain sharpens the mind.',
    apply: p => { p._berserker = true; },
  },
  {
    id: 'fortress', name: 'Iron Fortress', rarity: 'UNCOMMON',
    desc: '+3 defense, +35 max HP',
    flavor: 'Walls hold.',
    apply: p => { p.armor.defense += 3; p.maxHp += 35; p.hp += 35; },
  },
  {
    id: 'swift_strikes', name: 'Swift Strikes', rarity: 'RARE',
    desc: '+25% attack speed on all weapons',
    flavor: 'Speed is survival.',
    apply: p => {
      const bump = w => { w.attackSpeed = parseFloat((w.attackSpeed * 1.25).toFixed(2)); };
      bump(p.weapon);
      if (p.weapon2) bump(p.weapon2);
    },
  },
  {
    id: 'executioner', name: 'Executioner', rarity: 'RARE',
    desc: '+50% damage vs enemies below 30% HP',
    flavor: 'Finish them.',
    apply: p => { p._executioner = true; },
  },
  {
    id: 'chain_lightning', name: 'Chain Lightning', rarity: 'EPIC',
    desc: 'Kills arc lightning to 3 nearby enemies',
    flavor: 'Death is contagious.',
    apply: p => { p._chainLightning = true; },
  },
  {
    id: 'death_explosion', name: 'Death Explosion', rarity: 'RARE',
    desc: 'Enemy kills blast nearby foes for 15 damage',
    flavor: 'Every corpse a weapon.',
    apply: p => { p._deathExplosion = true; },
  },
  {
    id: 'soul_reaper', name: 'Soul Reaper', rarity: 'EPIC',
    desc: 'Gain +6 max HP per kill (up to 12 stacks)',
    flavor: 'Grow stronger as they fall.',
    apply: p => { if (!p._reaper) { p._reaper = true; p._reaperStacks = 0; } },
  },
  {
    id: 'dash_master', name: 'Dash Master', rarity: 'UNCOMMON',
    desc: 'Dash cooldown −0.6s',
    flavor: 'Always an exit.',
    apply: p => { p.dashMaxCool = Math.max(0.4, p.dashMaxCool - 0.6); },
  },
  {
    id: 'plunderer', name: 'Plunderer', rarity: 'COMMON',
    desc: '+30% gold from all sources',
    flavor: 'Greed is practical.',
    apply: p => { p._goldMult = (p._goldMult || 1) * 1.3; },
  },
  {
    id: 'iron_will', name: 'Iron Will', rarity: 'UNCOMMON',
    desc: '+1 defense per wave survived (stacks)',
    flavor: 'Endurance is earned.',
    apply: p => { p._waveDefense = true; },
  },
  {
    id: 'shockmaster', name: 'Shock Master', rarity: 'RARE',
    desc: 'Shockwave CD −2s, +20% blast radius',
    flavor: 'The crypt trembles.',
    apply: p => { p.artifactMaxCool = Math.max(2, p.artifactMaxCool - 2); p._shockRadiusMult = (p._shockRadiusMult || 1) * 1.2; },
  },
  {
    id: 'battle_trance', name: 'Battle Trance', rarity: 'EPIC',
    desc: 'Each combo kill reduces dash CD by 0.25s',
    flavor: 'Flow state.',
    apply: p => { p._battleTrance = true; },
  },
  {
    id: 'colossus', name: 'Colossus', rarity: 'RARE',
    desc: '+20% max HP. Gain armor equal to 5% of max HP.',
    flavor: 'Become the wall.',
    apply: p => {
      const gained = Math.round(p.maxHp * 0.20);
      p.maxHp += gained; p.hp += gained;
      p.armor.defense += Math.round(p.maxHp * 0.05);
    },
  },
  // ── Class-specific perks ──────────────────────────────────────────────────
  {
    id: 'blade_dance', name: 'Blade Dance', rarity: 'EPIC',
    desc: '⚔ SWORD: kills grant 0.4s invuln burst',
    flavor: 'In motion, untouchable.',
    apply: p => { p._bladeDance = true; },
    weaponClass: 'MAIN_MELEE',
  },
  {
    id: 'backstab', name: 'Backstab', rarity: 'EPIC',
    desc: '🗡 DAGGER: first hit on each enemy does 3× dmg',
    flavor: 'Precision over power.',
    apply: p => { p._backstab = true; },
    weaponClass: 'SIDE_MELEE',
  },
  {
    id: 'arcane_surge', name: 'Arcane Surge', rarity: 'RARE',
    desc: '✦ STAFF: kills stack +25% dmg, up to 3 charges',
    flavor: 'Power feeds on power.',
    apply: p => { p._arcaneSurge = true; p._arcaneSurgeStacks = 0; },
    weaponClass: 'MAGIC',
  },
  {
    id: 'berserker_rage', name: 'Berserker Rage', rarity: 'EPIC',
    desc: '🪓 AXE: killing blow triggers 1.5s berserk — +60% dmg, +40% speed',
    flavor: 'The axe does not slow. Neither do you.',
    apply: p => { p._berserkerRage = true; p._berserkerTimer = 0; },
    weaponClass: 'HEAVY',
  },
];

// Weapon classes — used by perk banners for icon display
// MAIN_MELEE = sword | HEAVY = axe | SIDE_MELEE = dagger | MAGIC = staff | UTILITY = general
const PERK_CLASSES = {
  vampiric:       'MAIN_MELEE',
  glass_cannon:   'MAIN_MELEE',
  berserker:      'HEAVY',
  fortress:       'UTILITY',
  swift_strikes:  'SIDE_MELEE',
  executioner:    'HEAVY',
  chain_lightning:'MAGIC',
  death_explosion:'MAGIC',
  soul_reaper:    'UTILITY',
  dash_master:    'UTILITY',
  plunderer:      'UTILITY',
  iron_will:      'UTILITY',
  shockmaster:    'MAGIC',
  battle_trance:  'SIDE_MELEE',
  colossus:       'HEAVY',
  blade_dance:    'MAIN_MELEE',
  backstab:       'SIDE_MELEE',
  arcane_surge:   'MAGIC',
  berserker_rage: 'HEAVY',
};
for (const p of ALL_PERKS) p.class = PERK_CLASSES[p.id] ?? 'UTILITY';

// Roll `count` unique random perks, optionally excluding already-owned ids
export function rollPerks(count = 3, exclude = []) {
  const pool = ALL_PERKS.filter(pk => !exclude.includes(pk.id));
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count);
}
