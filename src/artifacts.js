// ── Active Artifact Definitions ───────────────────────────────────────────────
// Found as loot drops from bosses and elites.
// Cooldown and color live here; actual game logic lives in main.js.
// Artifacts enable build synergies (e.g., Crit Boost + Crit Edge enchant = infinite crits).

export const ARTIFACT_DEFS = [
  // ── Core Artifacts ───────────────────────────────────────────────────────
  {
    id:      'healing_totem',
    name:    'Healing Totem',
    desc:    'Drop a totem healing 12 HP/s for 5s',
    flavor:  '"The crypt bleeds life if you know where to cut."',
    cooldown: 18,
    color:   '#50FF80',
    rarity:  'UNCOMMON',
  },
  {
    id:      'battle_cry',
    name:    'Battle Cry',
    desc:    '+70% damage for 5 seconds',
    flavor:  '"They heard it across every floor of the dungeon."',
    cooldown: 22,
    color:   '#FF8020',
    rarity:  'RARE',
  },
  {
    id:      'void_rift',
    name:    'Void Rift',
    desc:    'Slow enemies to 30% speed for 4s',
    flavor:  '"Time is a weapon."',
    cooldown: 20,
    color:   '#CC44FF',
    rarity:  'UNCOMMON',
  },

  // ── New Artifacts (Synergy-Focused) ──────────────────────────────────────
  {
    id:      'crit_boost',
    name:    'Crit Boost',
    desc:    '+50% crit chance for 6s',
    flavor:  '"Precision is everything."',
    cooldown: 24,
    color:   '#FF44FF',
    rarity:  'RARE',
  },
  {
    id:      'damage_multiplier',
    name:    'Damage Amplifier',
    desc:    '+90% damage to next 5 hits',
    flavor:  '"One strike, one victory."',
    cooldown: 16,
    color:   '#FFAA00',
    rarity:  'EPIC',
  },
  {
    id:      'speed_dash',
    name:    'Speed Dash',
    desc:    'Triple dash speed for 4s',
    flavor:  '"Faster than lightning."',
    cooldown: 18,
    color:   '#00FFFF',
    rarity:  'RARE',
  },
  {
    id:      'thorns_aura',
    name:    'Thorns Aura',
    desc:    'Enemies take 8 dmg on hit for 5s',
    flavor:  '"They bleed so we live."',
    cooldown: 20,
    color:   '#88FF44',
    rarity:  'UNCOMMON',
  },
  {
    id:      'loot_magnetism',
    name:    'Loot Magnetism',
    desc:    'All items float to you for 8s',
    flavor:  '"Treasure calls to treasure."',
    cooldown: 28,
    color:   '#FFD040',
    rarity:  'RARE',
  },
  {
    id:      'gold_multiplier',
    name:    'Gold Rush',
    desc:    '+200% gold drops for 8s',
    flavor:  '"Coins before corpses."',
    cooldown: 30,
    color:   '#FFFF40',
    rarity:  'EPIC',
  },
  {
    id:      'xp_boost',
    name:    'Experience Surge',
    desc:    '+150% XP gains for 6s',
    flavor:  '"Knowledge is power."',
    cooldown: 26,
    color:   '#88FF88',
    rarity:  'RARE',
  },
  {
    id:      'invulnerability',
    name:    'Void Shield',
    desc:    '3s invulnerability + reflect',
    flavor:  '"Touch the void, become void."',
    cooldown: 32,
    color:   '#9944FF',
    rarity:  'EPIC',
  },
  {
    id:      'summoner',
    name:    'Summon Allies',
    desc:    'Spawn 2 minions for 8s',
    flavor:  '"Never fight alone."',
    cooldown: 28,
    color:   '#FF88CC',
    rarity:  'EPIC',
  },
  {
    id:      'temporal_slow',
    name:    'Temporal Rewind',
    desc:    'Enemy projectiles move 70% slower for 5s',
    flavor:  '"The world slows for the swift."',
    cooldown: 22,
    color:   '#4488FF',
    rarity:  'RARE',
  },
];

export function randomArtifact(rarity = null) {
  let candidates = ARTIFACT_DEFS;
  if (rarity) {
    candidates = ARTIFACT_DEFS.filter(a => a.rarity === rarity);
  }
  return candidates[Math.floor(Math.random() * candidates.length)];
}
