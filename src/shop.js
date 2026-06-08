// ── Between-wave upgrade shop ────────────────────────────────────────────────
// Each upgrade definition has: id, name, desc, cost, rarity, apply(player)
// apply() is called once when purchased and permanently modifies the player.

import { SHARD_ENCHANT_COST, SHARD_REFORGE_COST } from './loot.js';

const ALL_UPGRADES = [
  {
    id: 'heal_full', name: 'Sacred Flask',
    desc: 'Restore all HP', cost: 30, rarity: 'UNCOMMON',
    apply: p => { p.hp = p.maxHp; },
    canBuy: p => p.hp < p.maxHp,
  },
  {
    id: 'heal_half', name: 'Health Tonic',
    desc: 'Restore 40 HP', cost: 18, rarity: 'COMMON',
    apply: p => { p.hp = Math.min(p.maxHp, p.hp + 40); },
    canBuy: p => p.hp < p.maxHp,
  },
  {
    id: 'max_hp', name: 'Stone Heart',
    desc: '+25 Max HP (& heal 25)', cost: 40, rarity: 'UNCOMMON',
    apply: p => { p.maxHp += 25; p.hp = Math.min(p.maxHp, p.hp + 25); },
    canBuy: () => true,
  },
  {
    id: 'damage_1', name: 'Bloodlust',
    desc: '+20% weapon damage', cost: 45, rarity: 'RARE',
    apply: p => { p.damageMult *= 1.20; },
    canBuy: () => true,
  },
  {
    id: 'damage_2', name: 'Sharpening Stone',
    desc: '+10% weapon damage', cost: 25, rarity: 'UNCOMMON',
    apply: p => { p.damageMult *= 1.10; },
    canBuy: () => true,
  },
  {
    id: 'speed_1', name: 'Fleet Foot',
    desc: '+18% movement speed', cost: 35, rarity: 'RARE',
    apply: p => { p.speedMult *= 1.18; },
    canBuy: () => true,
  },
  {
    id: 'atk_spd', name: 'Quickhand',
    desc: '+20% attack speed', cost: 40, rarity: 'RARE',
    apply: p => {
      // Apply to both weapon slots permanently
      const boost = w => { w.attackSpeed = parseFloat((w.attackSpeed * 1.20).toFixed(2)); };
      boost(p.weapon);
      if (p.weapon2) boost(p.weapon2);
    },
    canBuy: () => true,
  },
  {
    id: 'artifact_cd', name: 'Cold Stone',
    desc: 'Shockwave CD −2.5s', cost: 50, rarity: 'EPIC',
    apply: p => { p.artifactMaxCool = Math.max(2.0, p.artifactMaxCool - 2.5); },
    canBuy: () => true,
  },
  {
    id: 'invuln', name: 'Iron Skin',
    desc: '+0.35s invulnerability', cost: 45, rarity: 'RARE',
    apply: p => { p.invulnBonus += 0.35; },
    canBuy: () => true,
  },
  {
    id: 'loot_luck', name: 'Lucky Coin',
    desc: 'Next loot is Rare+', cost: 20, rarity: 'UNCOMMON',
    apply: p => { p._luckCharges = (p._luckCharges || 0) + 1; },
    canBuy: () => true,
  },
];

// ── Class-specific shop upgrades ─────────────────────────────────────────────
// weaponClass field = show when player uses that weapon class
const CLASS_UPGRADES = [
  // MAIN_MELEE — Sword
  {
    id: 'blade_fury', name: 'Blade Fury', weaponClass: 'MAIN_MELEE',
    desc: '+30% sword dmg, +0.1 atk spd', cost: 48, rarity: 'RARE',
    apply: p => { p.damageMult *= 1.30; const b = w => { w.attackSpeed = parseFloat((w.attackSpeed + 0.10).toFixed(2)); }; b(p.weapon); if (p.weapon2) b(p.weapon2); },
    canBuy: () => true,
  },
  {
    id: 'parry_master', name: 'Parry Master', weaponClass: 'MAIN_MELEE',
    desc: '+0.5s invuln on any kill', cost: 42, rarity: 'RARE',
    apply: p => { p._parryKillInvuln = (p._parryKillInvuln || 0) + 0.5; },
    canBuy: () => true,
  },
  // HEAVY — Axe
  {
    id: 'headsman', name: "Headsman's Edge", weaponClass: 'HEAVY',
    desc: '+35% axe dmg; cleave hits 10% wider arc', cost: 50, rarity: 'RARE',
    apply: p => { p.damageMult *= 1.35; p.weapon.arc = parseFloat((p.weapon.arc * 1.10).toFixed(2)); if (p.weapon2?.type === 'AXE') p.weapon2.arc = parseFloat((p.weapon2.arc * 1.10).toFixed(2)); },
    canBuy: () => true,
  },
  {
    id: 'iron_lung', name: 'Iron Lung', weaponClass: 'HEAVY',
    desc: '+30 Max HP; +5 armor defense', cost: 40, rarity: 'UNCOMMON',
    apply: p => { p.maxHp += 30; p.hp = Math.min(p.maxHp, p.hp + 15); p.armor.defense += 5; },
    canBuy: () => true,
  },
  // SIDE_MELEE — Dagger
  {
    id: 'venomous', name: 'Venomous Edge', weaponClass: 'SIDE_MELEE',
    desc: '+2 poison stacks on all dagger hits', cost: 38, rarity: 'RARE',
    apply: p => { p.weapon._poison = (p.weapon._poison || 0) + 2; if (p.weapon2) p.weapon2._poison = (p.weapon2._poison || 0) + 2; },
    canBuy: () => true,
  },
  {
    id: 'shadow_step', name: 'Shadow Step', weaponClass: 'SIDE_MELEE',
    desc: 'Dash resets on kill; +20% dash dist', cost: 44, rarity: 'EPIC',
    apply: p => { p._dashResetOnKill = true; p.dashMaxCool = Math.max(0.4, p.dashMaxCool - 0.4); },
    canBuy: () => true,
  },
  // MAGIC — Staff
  {
    id: 'ley_focus', name: 'Ley Focus', weaponClass: 'MAGIC',
    desc: '+25% bolt dmg; +40 bolt range', cost: 46, rarity: 'RARE',
    apply: p => { p.damageMult *= 1.25; p.weapon.range = Math.round((p.weapon.range + 40)); if (p.weapon2?.style === 'BOLT') p.weapon2.range = Math.round(p.weapon2.range + 40); },
    canBuy: () => true,
  },
  {
    id: 'mana_tide', name: 'Mana Tide', weaponClass: 'MAGIC',
    desc: 'FX ability CD −30%', cost: 52, rarity: 'EPIC',
    apply: p => { p._fxCDMult = (p._fxCDMult || 1) * 0.70; },
    canBuy: () => true,
  },
];

const RARITY_ORDER = ['COMMON', 'UNCOMMON', 'RARE', 'EPIC', 'LEGENDARY'];

function _shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
}

export function rollShopOffers(waveIdx, playerWeaponClass = null) {
  // Always guarantee 1 class-specific offer (slot 0) if the player has a weapon class
  const classOffers = playerWeaponClass
    ? CLASS_UPGRADES.filter(u => u.weaponClass === playerWeaponClass)
    : [];
  _shuffle(classOffers);

  const genericPool = [...ALL_UPGRADES];
  _shuffle(genericPool);

  const result = [];
  // Slot 0: class-specific if available, otherwise generic
  if (classOffers.length > 0) {
    result.push(classOffers[0]);
  } else {
    result.push(genericPool.shift());
  }
  // Slots 1-2: fill from generic pool (avoiding duplicates)
  for (const u of genericPool) {
    if (result.length >= 3) break;
    if (!result.find(r => r.id === u.id)) result.push(u);
  }
  return result;
}

// ── Forge offers (shard-priced enchanting / re-rolling) ──────────────────────
// Returns up to 4 actions based on what the player currently has equipped.
export function rollForgeOffers(player) {
  const offers = [];
  const wpn  = player.activeWeapon;
  const arm  = player.armor;

  if (wpn) {
    offers.push({
      id: 'reroll_wpn_enchant',
      name: 'Reroll Enchants',
      subname: wpn.name,
      desc: `New enchantments on your ${wpn.type.toLowerCase()}`,
      cost: SHARD_ENCHANT_COST[wpn.rarity] ?? 50,
      rarity: wpn.rarity,
      currency: 'shards',
    });
    offers.push({
      id: 'reforge_wpn',
      name: 'Re-forge Weapon',
      subname: wpn.name,
      desc: `Regenerate all stats at ${wpn.rarity.toLowerCase()} tier`,
      cost: SHARD_REFORGE_COST[wpn.rarity] ?? 10,
      rarity: wpn.rarity,
      currency: 'shards',
    });
  }

  if (arm) {
    offers.push({
      id: 'reroll_arm_enchant',
      name: 'Reroll Enchants',
      subname: arm.name,
      desc: `New enchantments on your ${arm.type.toLowerCase()} armor`,
      cost: SHARD_ENCHANT_COST[arm.rarity] ?? 50,
      rarity: arm.rarity,
      currency: 'shards',
    });
    offers.push({
      id: 'reforge_arm',
      name: 'Re-forge Armor',
      subname: arm.name,
      desc: `Regenerate all stats at ${arm.rarity.toLowerCase()} tier`,
      cost: SHARD_REFORGE_COST[arm.rarity] ?? 10,
      rarity: arm.rarity,
      currency: 'shards',
    });
  }

  return offers;
}
