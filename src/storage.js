import { CONFIG } from './config.js';

// Thin localStorage helpers, namespaced by CONFIG.STORAGE_PREFIX so multiple
// forks of this template don't clobber each other's saves.
const key = k => `${CONFIG.STORAGE_PREFIX}_${k}`;

export const Storage = {
  getNum(k, def = 0) {
    const v = parseInt(localStorage.getItem(key(k)), 10);
    return Number.isFinite(v) ? v : def;
  },
  getStr(k, def = '') {
    const v = localStorage.getItem(key(k));
    return v === null ? def : v;
  },
  getJSON(k, def = null) {
    try { const v = localStorage.getItem(key(k)); return v ? JSON.parse(v) : def; }
    catch { return def; }
  },
  set(k, v) {
    localStorage.setItem(key(k), typeof v === 'object' ? JSON.stringify(v) : String(v));
  },
};
