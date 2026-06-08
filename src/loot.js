const RARITY_ORDER = ['COMMON', 'UNCOMMON', 'RARE', 'EPIC', 'LEGENDARY'];
const ri = r => RARITY_ORDER.indexOf(r);

const WEAPON_NAMES = {
  DAGGER: ['Rusty Dagger',   'Iron Dagger',   'Steel Dagger',   'Shadow Blade',     'Venom Fang'],
  SWORD:  ['Chipped Sword',  'Iron Sword',    'Knight Blade',   'Mystic Edge',      'Soul Cleaver'],
  AXE:    ['Stone Axe',      'Iron Axe',      'War Axe',        "Executioner's Axe",'Doom Cleaver'],
  STAFF:  ['Ash Wand',       'Iron Staff',    'Crystal Staff',  'Void Wand',        'Arcane Staff'],
};
const ARMOR_NAMES = {
  LIGHT:  ['Cloth Wrap',    'Leather Tunic', 'Silk Vest',      'Spectral Shroud',  'Wraith Cloak'],
  MEDIUM: ['Chainmail',     'Iron Breastplate','Tempered Armor','Guardian Plate',  'Mythic Cuirass'],
  HEAVY:  ['Banded Armor',  'Steel Plate',   'Knight Armor',   'Fortress Plate',   'Dragon Scale'],
};
const POTION_NAMES = ['Small Phial', 'Health Potion', 'Greater Potion', 'Sacred Flask', 'Divine Elixir'];

// ── Weapon class tags ────────────────────────────────────────────────────────
export const WEAPON_CLASS = {
  SWORD:  'MAIN_MELEE',
  AXE:    'HEAVY',
  DAGGER: 'SIDE_MELEE',
  STAFF:  'MAGIC',
};

// ── Weapon enchantments ───────────────────────────────────────────────────────
// onHit(player, enemy, { dmg, fx, enemies })  — fires per target hit
// onKill(player, enemy, { fx, enemies })       — fires when enemy dies from this weapon
// passive(weapon)                              — baked into weapon stats at creation
const WEAPON_ENCHANTS = [
  {
    id: 'vampiric', name: 'Vampiric', color: '#FF4488',
    desc: '+3 HP/hit',
    onHit: (p) => { p.hp = Math.min(p.maxHp, p.hp + 3); },
  },
  {
    id: 'vorpal', name: 'Vorpal', color: '#FFD040',
    desc: '20% double dmg',
    onHit: (p, e, ctx) => {
      if (Math.random() < 0.20) {
        e.takeDamage(ctx.dmg);
        ctx.fx.pop(e.x, e.y - 20, '2×!');
      }
    },
  },
  {
    id: 'heavy_blow', name: 'Heavy Blow', color: '#AAAAFF',
    desc: '2× knockback',
    onHit: (p, e) => { e.knockbackVx *= 2.2; e.knockbackVy *= 2.2; },
  },
  {
    id: 'explosive', name: 'Explosive', color: '#FF8020',
    desc: 'Kills explode — 12 AoE',
    onKill: (p, e, ctx) => {
      for (const ne of ctx.enemies) {
        if (ne.dead || ne === e) continue;
        if (Math.hypot(ne.x - e.x, ne.y - e.y) < 85) ne.takeDamage(12);
      }
      ctx.fx.burst(e.x, e.y, '#FF8020', 14, 220, 3.5);
    },
  },
  {
    id: 'swift_edge', name: 'Swift Edge', color: '#40CCFF',
    desc: '+0.25 atk spd',
    passive: (wpn) => { wpn.attackSpeed = parseFloat((wpn.attackSpeed + 0.25).toFixed(2)); },
  },
  {
    id: 'crit_edge', name: 'Crit Edge', color: '#FF44FF',
    desc: '25% chance +60% dmg',
    onHit: (p, e, ctx) => {
      if (Math.random() < 0.25) {
        e.takeDamage(Math.round(ctx.dmg * 0.6));
        ctx.fx.pop(e.x, e.y - 22, 'CRIT!');
      }
    },
  },
  // ── Minecraft Dungeons-inspired enchantments ───────────────────────────────
  {
    id: 'burning', name: 'Burning', color: '#FF6020',
    desc: 'Hits ignite for 5 dmg/s × 3s',
    onHit: (p, e) => {
      e._burnTimer = Math.max(e._burnTimer || 0, 3.0);
      e._burnAccum = e._burnAccum || 0;
    },
  },
  {
    id: 'stunning', name: 'Stunning', color: '#FFD040',
    desc: '15% chance: stun enemy 0.8s',
    onHit: (p, e, ctx) => {
      if (Math.random() < 0.15) {
        e._slowFactor = 0.05;
        e._slowTimer  = 0.8;
        ctx.fx.pop(e.x, e.y - e.size - 5, 'STUNNED!', false, '#FFD040');
      }
    },
  },
  {
    id: 'chains', name: 'Chains', color: '#BBAAFF',
    desc: 'Kills pull nearby enemies inward',
    onKill: (p, e, ctx) => {
      for (const ne of ctx.enemies) {
        if (ne.dead || ne === e) continue;
        const dist = Math.hypot(ne.x - e.x, ne.y - e.y);
        if (dist < 130 && dist > 1) {
          const ang = Math.atan2(e.y - ne.y, e.x - ne.x);
          ne.knockbackVx += Math.cos(ang) * 380;
          ne.knockbackVy += Math.sin(ang) * 380;
          ctx.fx.burst(ne.x, ne.y, '#BBAAFF', 4, 80, 2);
        }
      }
      ctx.fx.pop(e.x, e.y - 18, 'CHAINS!', false, '#BBAAFF');
    },
  },
  {
    id: 'gravity', name: 'Gravity', color: '#CC88FF',
    desc: '18% chance: implode nearby foes to target',
    onHit: (p, e, ctx) => {
      if (Math.random() < 0.18) {
        let pulled = 0;
        for (const ne of ctx.enemies) {
          if (ne.dead || ne === e) continue;
          const dist = Math.hypot(ne.x - e.x, ne.y - e.y);
          if (dist < 160 && dist > 1) {
            const ang = Math.atan2(e.y - ne.y, e.x - ne.x);
            ne.knockbackVx += Math.cos(ang) * 500;
            ne.knockbackVy += Math.sin(ang) * 500;
            pulled++;
          }
        }
        if (pulled > 0) {
          ctx.fx.burst(e.x, e.y, '#CC88FF', 12, 160, 3);
          ctx.fx.pop(e.x, e.y - 22, 'GRAVITY!', false, '#CC88FF');
        }
      }
    },
  },
  {
    id: 'thundering', name: 'Thundering', color: '#80FFFF',
    desc: 'Kills arc 25 lightning to 3 nearby foes',
    onKill: (p, e, ctx) => {
      let chained = 0;
      for (const ne of ctx.enemies) {
        if (ne.dead || chained >= 3) continue;
        if (Math.hypot(ne.x - e.x, ne.y - e.y) < 170) {
          ne.takeDamage(25);
          ctx.fx.burst(ne.x, ne.y, '#80FFFF', 6, 120, 2.5);
          if (ne.dead) ctx.onKill?.(ne); // chain can cascade — handled in main
          chained++;
        }
      }
      if (chained > 0) ctx.fx.pop(e.x, e.y - 18, `⚡×${chained}`, false, '#80FFFF');
    },
  },
];

// ── Armor enchantments ────────────────────────────────────────────────────────
// passive(player)              — applied once when armor is equipped
// onPlayerHit(player, attacker) — fires when player takes damage while wearing
const ARMOR_ENCHANTS = [
  {
    id: 'thorns', name: 'Thorns', color: '#88FF44',
    desc: 'Reflect 5 dmg on hit',
    onPlayerHit: (p, attacker) => { if (attacker && !attacker.dead) attacker.takeDamage(5); },
  },
  {
    id: 'marathon', name: 'Marathon', color: '#40FFCC',
    desc: '+12% move speed',
    passive: (p) => { p.speedMult = parseFloat((p.speedMult * 1.12).toFixed(3)); },
  },
  {
    id: 'vitality', name: 'Vitality', color: '#FF8080',
    desc: '+25 max HP',
    passive: (p) => { p.maxHp += 25; p.hp = Math.min(p.maxHp, p.hp + 25); },
  },
  {
    id: 'second_wind', name: 'Second Wind', color: '#FFFF80',
    desc: 'Survive one killing blow per wave',
    passive: (p) => { p._hasSecondWind = true; p._secondWind = true; },
  },
];

// ── Stat Affixes (random modifiers on gear) ──────────────────────────────────
// These stack on top of base stats and enable discovery-driven synergies
const WEAPON_AFFIXES = [
  { name: 'of Precision', mod: (w) => { w._critChance = (w._critChance || 0) + 0.08; }, color: '#FF44FF' },
  { name: 'of Precision', mod: (w) => { w._critChance = (w._critChance || 0) + 0.12; }, color: '#FF44FF' },
  { name: 'of Precision', mod: (w) => { w._critChance = (w._critChance || 0) + 0.15; }, color: '#FF44FF' },
  { name: 'of Life Drain', mod: (w) => { w._lifeSteal = (w._lifeSteal || 0) + 0.04; }, color: '#FF4488' },
  { name: 'of Life Drain', mod: (w) => { w._lifeSteal = (w._lifeSteal || 0) + 0.06; }, color: '#FF4488' },
  { name: 'of Life Drain', mod: (w) => { w._lifeSteal = (w._lifeSteal || 0) + 0.08; }, color: '#FF4488' },
  { name: 'of Fury', mod: (w) => { w.attackSpeed = parseFloat((w.attackSpeed + 0.15).toFixed(2)); }, color: '#FFAA00' },
  { name: 'of Fury', mod: (w) => { w.attackSpeed = parseFloat((w.attackSpeed + 0.22).toFixed(2)); }, color: '#FFAA00' },
  { name: 'of Force', mod: (w) => { w._knockback = (w._knockback || 1) + 0.3; }, color: '#AAAAFF' },
  { name: 'of Force', mod: (w) => { w._knockback = (w._knockback || 1) + 0.5; }, color: '#AAAAFF' },
  { name: 'of Venom', mod: (w) => { w._poison = (w._poison || 0) + 1; }, color: '#88FF44' },
  { name: 'of Venom', mod: (w) => { w._poison = (w._poison || 0) + 2; }, color: '#88FF44' },
];

const ARMOR_AFFIXES = [
  { name: 'of Protection', mod: (a) => { a.defense = Math.round(a.defense * 1.15); }, color: '#4499FF' },
  { name: 'of Protection', mod: (a) => { a.defense = Math.round(a.defense * 1.25); }, color: '#4499FF' },
  { name: 'of Vitality', mod: (a) => { a.maxHpBonus = Math.round(a.maxHpBonus + 20); }, color: '#FF8080' },
  { name: 'of Vitality', mod: (a) => { a.maxHpBonus = Math.round(a.maxHpBonus + 40); }, color: '#FF8080' },
  { name: 'of Speed', mod: (a) => { a.speedMod = parseFloat((a.speedMod * 1.08).toFixed(3)); }, color: '#00FFFF' },
  { name: 'of Speed', mod: (a) => { a.speedMod = parseFloat((a.speedMod * 1.12).toFixed(3)); }, color: '#00FFFF' },
  { name: 'of Thorns', mod: (a) => { a._reflection = (a._reflection || 0) + 4; }, color: '#88FF44' },
  { name: 'of Thorns', mod: (a) => { a._reflection = (a._reflection || 0) + 8; }, color: '#88FF44' },
  { name: 'of Renewal', mod: (a) => { a._cooldownReduction = (a._cooldownReduction || 0) + 0.08; }, color: '#88FF88' },
  { name: 'of Renewal', mod: (a) => { a._cooldownReduction = (a._cooldownReduction || 0) + 0.12; }, color: '#88FF88' },
];

function affixCount(rarity) {
  if (rarity === 'LEGENDARY') return 2;
  if (rarity === 'EPIC')      return Math.random() < 0.60 ? 1 : 0;
  if (rarity === 'RARE')      return Math.random() < 0.40 ? 1 : 0;
  if (rarity === 'UNCOMMON')  return Math.random() < 0.20 ? 1 : 0;
  return 0;
}

function pickAffixes(pool, count) {
  const shuffled = [...pool];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled.slice(0, count);
}

// ── Enchantment count by rarity ───────────────────────────────────────────────
function enchantCount(rarity) {
  if (rarity === 'LEGENDARY') return 2;
  if (rarity === 'EPIC')      return Math.random() < 0.65 ? 2 : 1;
  if (rarity === 'RARE')      return 1;
  if (rarity === 'UNCOMMON')  return Math.random() < 0.35 ? 1 : 0;
  return 0;
}

function pickEnchants(pool, count) {
  const shuffled = [...pool];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled.slice(0, count);
}

// ── Item generators ───────────────────────────────────────────────────────────

export function generateWeapon(rarity = 'COMMON', forceType = null) {
  const idx   = ri(rarity);
  const types = ['DAGGER', 'SWORD', 'AXE', 'STAFF'];
  const type  = forceType ?? types[Math.floor(Math.random() * types.length)];
  const bases = {
    DAGGER: { damage: 9,  attackSpeed: 1.85, range: 46,  arc: 0.28, style: 'STAB'   },
    SWORD:  { damage: 16, attackSpeed: 1.00, range: 62,  arc: 0.68, style: 'SWEEP'  },
    AXE:    { damage: 24, attackSpeed: 0.62, range: 68,  arc: 1.30, style: 'CLEAVE' },
    STAFF:  { damage: 14, attackSpeed: 0.88, range: 300, arc: 0.15, style: 'BOLT'   },
  };
  const b    = bases[type];
  const mult = 1 + idx * 0.38;
  const wpn  = {
    kind: 'WEAPON', type, rarity,
    name:        WEAPON_NAMES[type][Math.min(idx, 4)],
    damage:      Math.round(b.damage * mult),
    attackSpeed: parseFloat((b.attackSpeed + idx * 0.06).toFixed(2)),
    range:       Math.round(b.range + idx * 6),
    arc:         b.arc,
    style:       b.style,
    weaponClass: WEAPON_CLASS[type] ?? 'MAIN_MELEE',
    enchantments: [],
  };

  const enc = pickEnchants(WEAPON_ENCHANTS, enchantCount(rarity));
  for (const e of enc) {
    wpn.enchantments.push(e);
    if (e.passive) e.passive(wpn);
  }

  // Apply random stat affixes
  const affixes = pickAffixes(WEAPON_AFFIXES, affixCount(rarity));
  wpn.affixes = affixes;
  for (const affix of affixes) {
    affix.mod(wpn);
  }

  return wpn;
}

export function generateArmor(rarity = 'COMMON', forceType = null) {
  const idx  = ri(rarity);
  const types = ['LIGHT', 'MEDIUM', 'HEAVY'];
  const type  = forceType ?? types[Math.floor(Math.random() * types.length)];
  const bases = {
    LIGHT:  { defense: 0, speedMod: 1.10, maxHpBonus: 0  },
    MEDIUM: { defense: 3, speedMod: 1.00, maxHpBonus: 15 },
    HEAVY:  { defense: 8, speedMod: 0.86, maxHpBonus: 32 },
  };
  const b    = bases[type];
  const mult = 1 + idx * 0.42;
  const arm  = {
    kind: 'ARMOR', type, rarity,
    name:       ARMOR_NAMES[type][Math.min(idx, 4)],
    defense:    Math.round(b.defense * mult),
    speedMod:   parseFloat((b.speedMod + (type === 'LIGHT' ? idx * 0.025 : 0)).toFixed(3)),
    maxHpBonus: Math.round(b.maxHpBonus * mult),
    enchantments: [],
  };

  const enc = pickEnchants(ARMOR_ENCHANTS, enchantCount(rarity));
  for (const e of enc) arm.enchantments.push(e);
  // Note: armor passive enchantments are applied in main.js when equipped, not here

  // Apply random stat affixes
  const affixes = pickAffixes(ARMOR_AFFIXES, affixCount(rarity));
  arm.affixes = affixes;
  for (const affix of affixes) {
    affix.mod(arm);
  }

  return arm;
}

export function generateConsumable(rarity = 'COMMON') {
  const idx = ri(rarity);
  return {
    kind: 'CONSUMABLE', type: 'POTION', rarity,
    name: POTION_NAMES[Math.min(idx, 4)],
    healAmount: 20 + idx * 18,
    enchantments: [],
  };
}

export function generateLoot(rarity = 'COMMON') {
  const r = Math.random();
  if (r < 0.55) return generateWeapon(rarity);
  if (r < 0.82) return generateArmor(rarity);
  return generateConsumable(rarity);
}

export function rollRarity(base = 'COMMON') {
  const r   = Math.random();
  const idx = ri(base);
  if (r < 0.02) return RARITY_ORDER[Math.min(idx + 2, 4)];
  if (r < 0.12) return RARITY_ORDER[Math.min(idx + 1, 4)];
  return base;
}

// Bump rarity floor by `levels` tiers (used by difficulty system)
export function rollRarityBumped(base = 'COMMON', bump = 0) {
  const idx    = Math.min(ri(base) + bump, 4);
  const bumped = RARITY_ORDER[idx];
  return rollRarity(bumped);
}

export function compareWeapons(a, b) {
  const score = w => w.damage * w.attackSpeed + (w.style === 'BOLT' ? 0 : w.range * 0.08);
  return score(b) - score(a);
}
export function compareArmors(a, b) {
  return (b.defense * 3 + b.maxHpBonus * 0.5 + (b.speedMod - 0.8) * 8) -
         (a.defense * 3 + a.maxHpBonus * 0.5 + (a.speedMod - 0.8) * 8);
}

// ── Forge / Enchantment Crafting ─────────────────────────────────────────────
// Shard costs to reroll enchantments (by item rarity)
export const SHARD_ENCHANT_COST = { COMMON: 50, UNCOMMON: 90, RARE: 162, EPIC: 291, LEGENDARY: 524 };
// Shard costs to re-forge base stats / affixes (by item rarity)
export const SHARD_REFORGE_COST = { COMMON: 10, UNCOMMON: 15, RARE: 20,  EPIC: 25,  LEGENDARY: 30  };

/** Reroll enchantments on a weapon in-place (keeps base stats + affixes). */
export function rerollWeaponEnchants(weapon) {
  weapon.enchantments = [];
  const enc = pickEnchants(WEAPON_ENCHANTS, Math.max(1, enchantCount(weapon.rarity)));
  for (const e of enc) {
    weapon.enchantments.push(e);
    if (e.passive) e.passive(weapon);
  }
}

/** Reroll enchantments on an armor in-place (keeps base stats + affixes).
 *  Caller must call removeArmorPassives(player, armor) BEFORE this, then
 *  re-apply new enchant passives afterwards. */
export function rerollArmorEnchants(armor) {
  armor.enchantments = [];
  const enc = pickEnchants(ARMOR_ENCHANTS, Math.max(1, enchantCount(armor.rarity)));
  for (const e of enc) armor.enchantments.push(e);
}

/** Fully regenerate a weapon at the same rarity + type (fresh affixes + enchants). */
export function reforgeWeapon(weapon) {
  return generateWeapon(weapon.rarity, weapon.type);
}

/** Fully regenerate an armor at the same rarity + type (fresh affixes + enchants).
 *  Caller must call removeArmorPassives(player, oldArmor) BEFORE, then re-equip normally. */
export function reforgeArmor(armor) {
  return generateArmor(armor.rarity, armor.type);
}

/** Undo the persistent player-state effects of an armor's passive enchantments.
 *  Must be called before swapping/reforging armor so the player isn't permanently buffed. */
export function removeArmorPassives(player, armor) {
  for (const enc of (armor.enchantments || [])) {
    if (enc.id === 'marathon')    { player.speedMult = parseFloat((player.speedMult / 1.12).toFixed(3)); }
    if (enc.id === 'vitality')    { player.maxHp = Math.max(100, player.maxHp - 25); player.hp = Math.min(player.hp, player.maxHp); }
    if (enc.id === 'second_wind') { player._hasSecondWind = false; player._secondWind = false; }
  }
  // Undo armor-affix player flags
  if (armor._reflection)       player._thornsReflection  = Math.max(0, (player._thornsReflection  || 0) - armor._reflection);
  if (armor._cooldownReduction) player._cooldownReduction = Math.max(0, (player._cooldownReduction || 0) - armor._cooldownReduction);
}
