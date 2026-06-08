import { Storage } from './storage.js';

export const ACHIEVEMENT_DEFS = [
  { id: 'first_blood',   name: 'First Blood',    desc: 'Clear wave 1',                icon: '⚔',  secret: false },
  { id: 'boss_slayer',   name: 'Boss Slayer',     desc: 'Kill a boss',                 icon: '💀', secret: false },
  { id: 'triple_kill',   name: 'Triple Threat',   desc: 'Get a 3× combo',              icon: '💥', secret: false },
  { id: 'rampage',       name: 'Rampage',         desc: 'Get a 5× combo',              icon: '🔥', secret: false },
  { id: 'unstoppable',   name: 'Unstoppable',     desc: 'Get a 10× combo',             icon: '⚡', secret: false },
  { id: 'victory',       name: 'Victorious',      desc: 'Complete all 7 waves',        icon: '👑', secret: false },
  { id: 'apocalypse_v',  name: 'Doom Incarnate',  desc: 'Win on Apocalypse difficulty', icon: '🌑', secret: true  },
  { id: 'legendary',     name: 'Legendary Find',  desc: 'Pick up a Legendary item',    icon: '⭐', secret: false },
  { id: 'no_damage',     name: 'Untouchable',     desc: 'Clear a wave without being hit', icon: '🛡', secret: true },
  { id: 'speedrun',      name: 'Speed Demon',     desc: 'Clear a wave in under 12s',   icon: '🏃', secret: true  },
  { id: 'hoarder',       name: 'Hoarder',         desc: 'Collect 300 gold in one run', icon: '💰', secret: false },
  { id: 'hundred_kills', name: 'Massacre',        desc: 'Kill 100 enemies in one run', icon: '💔', secret: false },
  { id: 'thief_killer',  name: 'Pickpocket',      desc: 'Kill a Crypt Thief',          icon: '🗡', secret: false },
  { id: 'mirror_crack',  name: 'Shattered Mirror', desc: 'Kill a Mirror Knight',       icon: '🪞', secret: false },
  { id: 'no_gold_lost',  name: 'Untouchable Wallet', desc: 'Finish a run without losing gold to thieves', icon: '💍', secret: true },
  { id: 'lives_used',    name: 'Nine Lives',      desc: 'Use all 3 lives in one run',  icon: '❤', secret: true  },
];

const STORAGE_KEY = 'achievements';

class AchievementManager {
  constructor() {
    this._unlocked = new Set(Storage.getJSON(STORAGE_KEY, []));
    this._pending  = []; // { def, ts } — shown as toasts in order
  }

  get unlockedIds() { return [...this._unlocked]; }

  isUnlocked(id) { return this._unlocked.has(id); }

  // Try to unlock; returns true if newly unlocked
  unlock(id) {
    if (this._unlocked.has(id)) return false;
    const def = ACHIEVEMENT_DEFS.find(d => d.id === id);
    if (!def) return false;
    this._unlocked.add(id);
    Storage.set(STORAGE_KEY, [...this._unlocked]);
    this._pending.push({ def, ts: Date.now() });
    return true;
  }

  // Pop next pending toast (call once per frame until null)
  popPending() {
    return this._pending.shift() ?? null;
  }

  hasPending() { return this._pending.length > 0; }
}

export const Achievements = new AchievementManager();
