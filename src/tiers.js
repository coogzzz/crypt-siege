// ── Difficulty Tiers ──────────────────────────────────────────────────────────

export const DIFFICULTY_TIERS = {
  APPRENTICE: {
    id: 'APPRENTICE', label: 'Apprentice',
    enemyScale: 1.0, lootBump: 0, xpMult: 1.0,
    color: '#50D050',
    desc: 'Standard difficulty. Learn the crypt.',
    flavor: '"Even the dead show mercy... once."',
    statLine: 'Enemy HP/DMG  ×1.0   Loot: Standard   XP: ×1.0',
  },
  ADVENTURE: {
    id: 'ADVENTURE', label: 'Adventure',
    enemyScale: 1.5, lootBump: 1, xpMult: 1.5,
    color: '#4499FF',
    desc: '1.5× enemy scaling. Improved loot drops. 1.5× XP.',
    flavor: '"The crypt remembers those who return."',
    statLine: 'Enemy HP/DMG  ×1.5   Loot: +1 tier   XP: ×1.5',
  },
  APOCALYPSE: {
    id: 'APOCALYPSE', label: 'Apocalypse',
    enemyScale: 2.5, lootBump: 2, xpMult: 2.5,
    color: '#CC44FF',
    desc: '2.5× enemy scaling. Rare+ guaranteed. 2.5× XP.',
    flavor: '"Not a dungeon. A graveyard that fights back."',
    statLine: 'Enemy HP/DMG  ×2.5   Loot: Rare+     XP: ×2.5',
  },
};

export const TIER_IDS = Object.keys(DIFFICULTY_TIERS);
