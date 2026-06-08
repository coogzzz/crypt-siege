export const CONFIG = {
  GAME_NAME: 'CRYPT SIEGE',
  STORAGE_PREFIX: 'crypt_siege',

  // World
  BG:           '#0a0810',
  FLOOR_COLOR:  '#161220',
  FLOOR_LINE:   '#1e1828',
  WALL_COLOR:   '#0d0a14',
  WALL_BORDER:  '#3a2858',
  ARENA_MARGIN: 52,
  TILE_SIZE:    40,

  // Player
  PLAYER_SPEED:   220,
  PLAYER_SIZE:    13,
  PLAYER_HP:      100,
  PLAYER_INVULN:  0.55,   // seconds of invincibility after hit

  // Combat
  ATTACK_ARC:      0.68,   // half-angle in radians (~78° total swing)
  ATTACK_ANIM_DUR: 0.14,

  // Loot
  LOOT_PICKUP_RADIUS: 32,
  LOOT_LIFETIME:      14,

  // Palette
  C_HUD:      '#F0E8C8',
  C_HUD_DIM:  '#8A8070',
  C_ACCENT:   '#5AC8FF',
  C_ACCENT_2: '#FFD040',
  C_PLAYER:   '#6BFFB8',
  C_DANGER:   '#E03030',
  C_HP_BAR:   '#D03030',
  C_HP_BG:    '#3a1010',
  C_GOLD:     '#FFD040',

  // Enemy colors
  C_GRUNT:   '#FF5050',
  C_RANGED:  '#B060FF',
  C_FAST:    '#FFD040',
  C_BOSS:    '#FF8020',

  // Rarity colors (used by loot rendering and text)
  RARITY: {
    COMMON:    { color: '#AAAAAA', label: 'Common'    },
    UNCOMMON:  { color: '#4499FF', label: 'Uncommon'  },
    RARE:      { color: '#FFD040', label: 'Rare'      },
    EPIC:      { color: '#CC44FF', label: 'Epic'      },
    LEGENDARY: { color: '#FF8020', label: 'Legendary' },
  },

  // Screen shake presets [magnitude px, duration ms]
  SHAKE_SMALL: [4,  160],
  SHAKE_BIG:   [10, 320],
  SHAKE_HIT:   [6,  200],

  // Font scales
  FONT_SCALES: [
    { id: 'S',  label: 'S',  mult: 0.9  },
    { id: 'M',  label: 'M',  mult: 1.0  },
    { id: 'L',  label: 'L',  mult: 1.18 },
    { id: 'XL', label: 'XL', mult: 1.35 },
  ],
  FONT_SCALE_DEFAULT: 1,
};
