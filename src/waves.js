export const WAVES = [
  // Wave 1 — warm-up
  { enemies: [{ type: 'GRUNT', count: 5 }],                                                                                       scale: 1.00 },
  // Wave 2 — add ranged
  { enemies: [{ type: 'GRUNT', count: 4 }, { type: 'RANGED', count: 2 }],                                                         scale: 1.20 },
  // Wave 3 — add fast + first healer + thief introduction
  { enemies: [{ type: 'GRUNT', count: 3 }, { type: 'RANGED', count: 2 }, { type: 'FAST', count: 2 }, { type: 'HEALER', count: 1 }, { type: 'THIEF', count: 1 }], scale: 1.45 },
  // Wave 4 — first Boss: Stone Golem + shielded guards + mirror knight
  { enemies: [{ type: 'BOSS_GOLEM', count: 1 }, { type: 'SHIELDED', count: 2 }, { type: 'MIRROR', count: 1 }, { type: 'HEALER', count: 1 }], scale: 1.45, isBoss: true },
  // Wave 5 — skeletons + berserker + spellcaster debut
  { enemies: [{ type: 'GRUNT', count: 2 }, { type: 'SKELETON', count: 4 }, { type: 'SHIELDED', count: 2 }, { type: 'BERSERKER_ENEMY', count: 2 }, { type: 'SPELLCASTER', count: 1 }, { type: 'HEALER', count: 1 }], scale: 1.65 },
  // Wave 6 — phase wraiths + thieves + summoner
  { enemies: [{ type: 'SHIELDED', count: 2 }, { type: 'SKELETON', count: 4 }, { type: 'FAST', count: 2 }, { type: 'PHASE', count: 2 }, { type: 'THIEF', count: 2 }, { type: 'HEALER', count: 1 }, { type: 'SUMMONER', count: 1 }], scale: 1.90 },
  // Wave 7 — FINAL BOSS: Void Lich + full void escort + all new types
  { enemies: [{ type: 'BOSS_LICH', count: 1 }, { type: 'SKELETON', count: 3 }, { type: 'MIRROR', count: 1 }, { type: 'SPELLCASTER', count: 1 }, { type: 'PHASE', count: 1 }, { type: 'HEALER', count: 1 }, { type: 'SUMMONER', count: 1 }], scale: 2.20, isBoss: true },
];

export const TOTAL_WAVES = WAVES.length;

export function getWave(idx) {
  return WAVES[Math.min(idx, WAVES.length - 1)];
}

export function spawnPositions(count, arena, avoidX, avoidY, minDist = 200) {
  const m   = 38;
  const positions = [];
  for (let i = 0; i < count; i++) {
    let x, y, tries = 0;
    do {
      const edge = Math.floor(Math.random() * 4);
      if (edge === 0)      { x = arena.x + m + Math.random() * (arena.w - m * 2); y = arena.y + m; }
      else if (edge === 1) { x = arena.x + m + Math.random() * (arena.w - m * 2); y = arena.y + arena.h - m; }
      else if (edge === 2) { x = arena.x + m; y = arena.y + m + Math.random() * (arena.h - m * 2); }
      else                 { x = arena.x + arena.w - m; y = arena.y + m + Math.random() * (arena.h - m * 2); }
      tries++;
    } while (Math.hypot(x - avoidX, y - avoidY) < minDist && tries < 24);
    positions.push({ x, y });
  }
  return positions;
}
