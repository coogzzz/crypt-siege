import { CONFIG } from './config.js';

export const TILE = Object.freeze({ WALL: 0, FLOOR: 1 });

const TS = CONFIG.TILE_SIZE; // 40px

// Room types for renderer hints
export const ROOM_TYPE = Object.freeze({
  NORMAL:  'NORMAL',
  LARGE:   'LARGE',
  ARENA:   'ARENA',   // big open square
  ALCOVE:  'ALCOVE',  // small side room
});

export class DungeonMap {
  constructor(seed = Date.now()) {
    this.cols = 72;
    this.rows = 48;
    this.tileSize = TS;

    this.tiles        = [];   // Uint8Array rows
    this.rooms        = [];   // { x, y, w, h, type }
    this.spawnPts     = [];   // { x, y } world px
    this.playerStart  = { x: 0, y: 0 };
    this.pillars      = [];   // { x, y } world-center of stone pillars (WALL tiles)
    this.torches      = [];   // { x, y } world px — torch/light anchor positions
    this.bloodPools   = [];   // { x, y, r } decorative floor stains
    this.spikeTraps   = [];   // { x, y, r, active, timer, dmgCooldown } — hazard floor plates

    this._rng  = this._mkRng(seed);
    this._pathCache = new Map(); // cache pathfinding results
    this._generate();
  }

  get worldW() { return this.cols * TS; }
  get worldH() { return this.rows * TS; }

  // ── RNG ───────────────────────────────────────────────────────────────────
  _mkRng(seed) {
    let s = (seed ^ 0xdeadbeef) >>> 0;
    return () => {
      s = Math.imul(s ^ (s >>> 16), 0x45d9f3b);
      s = Math.imul(s ^ (s >>> 16), 0x45d9f3b);
      return (s >>> 0) / 4294967296;
    };
  }
  _rnd(lo, hi) { return lo + Math.floor(this._rng() * (hi - lo + 1)); }

  // ── Generation ────────────────────────────────────────────────────────────
  _generate() {
    this.tiles = Array.from({ length: this.rows }, () => new Uint8Array(this.cols));

    // 4 columns × 3 rows of sectors → one room per sector (12 rooms)
    const SCOLS = 4, SROWS = 3;
    const SW = Math.floor(this.cols / SCOLS);
    const SH = Math.floor(this.rows / SROWS);

    const rooms = [];
    for (let sr = 0; sr < SROWS; sr++) {
      for (let sc = 0; sc < SCOLS; sc++) {
        const sectorIdx = sr * SCOLS + sc;
        let type = ROOM_TYPE.NORMAL;

        // Vary room size based on position — center rooms tend to be larger
        const isCenter = (sc === 1 || sc === 2) && (sr === 1);
        const isCorner = (sc === 0 || sc === SCOLS - 1) && (sr === 0 || sr === SROWS - 1);
        const isBoss   = sectorIdx === SCOLS * SROWS - 1; // last sector = boss arena

        let rw, rh;
        if (isBoss) {
          rw = this._rnd(12, SW - 4);
          rh = this._rnd(10, SH - 4);
          type = ROOM_TYPE.ARENA;
        } else if (isCenter) {
          rw = this._rnd(11, SW - 3);
          rh = this._rnd(9,  SH - 3);
          type = ROOM_TYPE.LARGE;
        } else if (isCorner) {
          rw = this._rnd(6, SW - 6);
          rh = this._rnd(5, SH - 6);
          type = ROOM_TYPE.ALCOVE;
        } else {
          rw = this._rnd(8, SW - 5);
          rh = this._rnd(7, SH - 5);
        }

        const rx = sc * SW + this._rnd(2, Math.max(2, SW - rw - 2));
        const ry = sr * SH + this._rnd(2, Math.max(2, SH - rh - 2));
        rooms.push({ x: rx, y: ry, w: rw, h: rh, type });
        this._fillFloor(rx, ry, rw, rh);

        // Cross-shaped extension for LARGE/ARENA rooms
        if ((type === ROOM_TYPE.LARGE || type === ROOM_TYPE.ARENA) && rw >= 10 && rh >= 8) {
          // Add an extra notch on each side for irregular shape
          const notchW = Math.floor(rw * 0.5);
          const notchH = Math.floor(rh * 0.4);
          // Top notch
          this._fillFloor(rx + Math.floor((rw - notchW) / 2), ry - Math.floor(notchH * 0.5), notchW, Math.floor(notchH * 0.5));
          // Bottom notch
          this._fillFloor(rx + Math.floor((rw - notchW) / 2), ry + rh, notchW, Math.floor(notchH * 0.5));
        }
      }
    }

    // Sort rooms roughly left-to-right for corridor connections
    this.rooms = rooms.sort((a, b) => (a.x + a.y * 0.1) - (b.x + b.y * 0.1));

    // Sequential corridor connections (chain)
    for (let i = 0; i < this.rooms.length - 1; i++) {
      this._connectRooms(this.rooms[i], this.rooms[i + 1]);
    }
    // Cross-row connections for loops and exploration
    const extras = [
      [0, 4], [1, 5], [2, 6], [3, 7],   // top to middle row
      [4, 8], [5, 9], [6, 10], [7, 11], // middle to bottom row
      [0, 8], [3, 11],                   // diagonal shortcuts
    ];
    for (const [a, b] of extras) {
      if (a < this.rooms.length && b < this.rooms.length) {
        this._connectRooms(this.rooms[a], this.rooms[b]);
      }
    }

    // Player starts in room 0 (top-left)
    const r0 = this.rooms[0];
    this.playerStart = {
      x: (r0.x + Math.floor(r0.w / 2)) * TS + TS / 2,
      y: (r0.y + Math.floor(r0.h / 2)) * TS + TS / 2,
    };

    // Spawn points in rooms 1+
    for (let i = 1; i < this.rooms.length; i++) {
      const r = this.rooms[i];
      const count = r.type === ROOM_TYPE.ARENA ? 5 : r.type === ROOM_TYPE.LARGE ? 4 : 3;
      for (let s = 0; s < count; s++) {
        const px = (r.x + this._rnd(2, r.w - 3)) * TS + TS / 2;
        const py = (r.y + this._rnd(2, r.h - 3)) * TS + TS / 2;
        this.spawnPts.push({ x: px, y: py });
      }
    }

    // Corridor ambush spawn points
    const corridorFloor = [];
    for (let ty = 0; ty < this.rows; ty++) {
      for (let tx = 0; tx < this.cols; tx++) {
        if (this.tiles[ty][tx] !== TILE.FLOOR) continue;
        const inRoom = this.rooms.some(r =>
          tx >= r.x && tx < r.x + r.w && ty >= r.y && ty < r.y + r.h
        );
        if (!inRoom) corridorFloor.push({ x: tx * TS + TS / 2, y: ty * TS + TS / 2 });
      }
    }
    for (let i = 0; i < 8 && corridorFloor.length > 0; i++) {
      const idx = Math.floor(this._rng() * corridorFloor.length);
      this.spawnPts.push(corridorFloor.splice(idx, 1)[0]);
    }

    // ── Pillars (carved WALL tiles inside large rooms) ─────────────────────
    for (const room of this.rooms) {
      const area = room.w * room.h;
      if (area < 56) continue;

      // 2×2 pillar blocks at each interior quadrant corner
      const offsets = [
        [2, 2], [room.w - 4, 2],
        [2, room.h - 4], [room.w - 4, room.h - 4],
      ];
      for (const [ox, oy] of offsets) {
        const px = room.x + ox, py = room.y + oy;
        // Only if safely inside the room
        if (px + 2 >= room.x + room.w - 1 || py + 2 >= room.y + room.h - 1) continue;
        for (let dy = 0; dy < 2; dy++) {
          for (let dx = 0; dx < 2; dx++) {
            if (py + dy < this.rows && px + dx < this.cols)
              this.tiles[py + dy][px + dx] = TILE.WALL;
          }
        }
        this.pillars.push({
          x: (px + 1) * TS,
          y: (py + 1) * TS,
        });
      }

      // Extra center pillar in ARENA rooms
      if (room.type === ROOM_TYPE.ARENA && room.w >= 12 && room.h >= 10) {
        const cx = room.x + Math.floor(room.w / 2) - 1;
        const cy = room.y + Math.floor(room.h / 2) - 1;
        for (let dy = 0; dy < 2; dy++) {
          for (let dx = 0; dx < 2; dx++) {
            if (cy + dy < this.rows && cx + dx < this.cols)
              this.tiles[cy + dy][cx + dx] = TILE.WALL;
          }
        }
        this.pillars.push({ x: (cx + 1) * TS, y: (cy + 1) * TS });
      }
    }

    // ── Torches (on wall-adjacent floor tiles every few tiles around rooms) ─
    for (const room of this.rooms) {
      const spacing = 5;
      // Top and bottom edges
      for (let tx = room.x; tx < room.x + room.w; tx += spacing) {
        const ty0 = room.y, ty1 = room.y + room.h - 1;
        if (this.tiles[ty0][tx] === TILE.FLOOR) {
          this.torches.push({ x: tx * TS + TS / 2, y: ty0 * TS + TS / 2 });
        }
        if (this.tiles[ty1][tx] === TILE.FLOOR) {
          this.torches.push({ x: tx * TS + TS / 2, y: ty1 * TS + TS / 2 });
        }
      }
      // Left and right edges
      for (let ty = room.y; ty < room.y + room.h; ty += spacing) {
        const tx0 = room.x, tx1 = room.x + room.w - 1;
        if (this.tiles[ty][tx0] === TILE.FLOOR) {
          this.torches.push({ x: tx0 * TS + TS / 2, y: ty * TS + TS / 2 });
        }
        if (this.tiles[ty][tx1] === TILE.FLOOR) {
          this.torches.push({ x: tx1 * TS + TS / 2, y: ty * TS + TS / 2 });
        }
      }
    }

    // ── Spike traps (floor hazard plates in room interiors) ────────────────
    for (const room of this.rooms) {
      if (room.type === ROOM_TYPE.ARENA) continue;   // keep arena free of traps
      const count = room.type === ROOM_TYPE.LARGE ? 2 : 1;
      for (let i = 0; i < count; i++) {
        const tx = room.x + this._rnd(3, room.w - 4);
        const ty = room.y + this._rnd(3, room.h - 4);
        if (tx >= 0 && ty >= 0 && ty < this.rows && tx < this.cols &&
            this.tiles[ty][tx] === TILE.FLOOR) {
          this.spikeTraps.push({
            x:          (tx + 0.5) * TS,
            y:          (ty + 0.5) * TS,
            r:          22,
            active:     false,
            timer:      this._rng() * 3.5,   // staggered start cycle
            dmgCooldown: 0,
          });
        }
      }
    }

    // ── Blood pools (decorative, near spawn areas) ─────────────────────────
    for (let i = 0; i < 18; i++) {
      const sp = this.spawnPts[Math.floor(this._rng() * this.spawnPts.length)];
      if (!sp) continue;
      const ox = (this._rng() - 0.5) * TS * 3;
      const oy = (this._rng() - 0.5) * TS * 3;
      const bx = sp.x + ox, by = sp.y + oy;
      if (this.isFloor(bx, by)) {
        this.bloodPools.push({ x: bx, y: by, r: 8 + this._rng() * 16 });
      }
    }
  }

  _fillFloor(rx, ry, rw, rh) {
    for (let ty = Math.max(0, ry); ty < Math.min(this.rows, ry + rh); ty++) {
      for (let tx = Math.max(0, rx); tx < Math.min(this.cols, rx + rw); tx++) {
        this.tiles[ty][tx] = TILE.FLOOR;
      }
    }
  }

  _connectRooms(a, b) {
    const ax = Math.floor(a.x + a.w / 2), ay = Math.floor(a.y + a.h / 2);
    const bx = Math.floor(b.x + b.w / 2), by = Math.floor(b.y + b.h / 2);
    const minX = Math.min(ax, bx), maxX = Math.max(ax, bx);
    const minY = Math.min(ay, by), maxY = Math.max(ay, by);

    // Corridor width varies — wider for bigger room connections
    const bothLarge = (a.type === ROOM_TYPE.LARGE || a.type === ROOM_TYPE.ARENA) &&
                      (b.type === ROOM_TYPE.LARGE || b.type === ROOM_TYPE.ARENA);
    const halfW = bothLarge ? 2 : 1;

    // Horizontal segment
    for (let tx = minX - 1; tx <= maxX + 1; tx++) {
      for (let d = -halfW; d <= halfW; d++) {
        const ty = ay + d;
        if (ty >= 0 && ty < this.rows && tx >= 0 && tx < this.cols)
          this.tiles[ty][tx] = TILE.FLOOR;
      }
    }
    // Vertical segment
    for (let ty = minY - 1; ty <= maxY + 1; ty++) {
      for (let d = -halfW; d <= halfW; d++) {
        const tx = bx + d;
        if (ty >= 0 && ty < this.rows && tx >= 0 && tx < this.cols)
          this.tiles[ty][tx] = TILE.FLOOR;
      }
    }
  }

  // ── Queries ───────────────────────────────────────────────────────────────
  isFloor(wx, wy) {
    const tx = Math.floor(wx / TS), ty = Math.floor(wy / TS);
    if (tx < 0 || tx >= this.cols || ty < 0 || ty >= this.rows) return false;
    return this.tiles[ty][tx] === TILE.FLOOR;
  }

  resolveCircle(cx, cy, radius) {
    const tileX = Math.floor(cx / TS);
    const tileY = Math.floor(cy / TS);
    let pushX = 0, pushY = 0;

    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const tx = tileX + dx, ty = tileY + dy;
        const wall = (tx < 0 || tx >= this.cols || ty < 0 || ty >= this.rows)
                   || this.tiles[ty][tx] !== TILE.FLOOR;
        if (!wall) continue;

        const tl = tx * TS, tt = ty * TS;
        const tr = tl + TS,  tb = tt + TS;
        const nearX = Math.max(tl, Math.min(tr, cx));
        const nearY = Math.max(tt, Math.min(tb, cy));
        const distX = cx - nearX, distY = cy - nearY;
        const dist  = Math.hypot(distX, distY);

        if (dist < radius && dist > 0.001) {
          const pen = radius - dist;
          pushX += (distX / dist) * pen;
          pushY += (distY / dist) * pen;
        }
      }
    }

    const nx = Math.max(radius, Math.min(this.worldW - radius, cx + pushX));
    const ny = Math.max(radius, Math.min(this.worldH - radius, cy + pushY));
    return { x: nx, y: ny };
  }

  // ── Line of Sight (Bresenham ray) ────────────────────────────────────────
  // Returns true if wx1,wy1 → wx2,wy2 has no wall tiles blocking it.
  // Used to skip A* entirely when there's a clear direct path.
  hasLineOfSight(wx1, wy1, wx2, wy2) {
    let x1 = Math.floor(wx1 / TS), y1 = Math.floor(wy1 / TS);
    const x2 = Math.floor(wx2 / TS), y2 = Math.floor(wy2 / TS);
    const dx = Math.abs(x2 - x1), dy = Math.abs(y2 - y1);
    const sx = x1 < x2 ? 1 : -1, sy = y1 < y2 ? 1 : -1;
    let err = dx - dy;
    const maxSteps = dx + dy + 2;
    for (let i = 0; i < maxSteps; i++) {
      if (x1 < 0 || x1 >= this.cols || y1 < 0 || y1 >= this.rows) return false;
      if (this.tiles[y1][x1] !== TILE.FLOOR) return false;
      if (x1 === x2 && y1 === y2) return true;
      const e2 = 2 * err;
      if (e2 > -dy) { err -= dy; x1 += sx; }
      if (e2 <  dx) { err += dx; y1 += sy; }
    }
    return true;
  }

  // ── A* Pathfinding ────────────────────────────────────────────────────────
  findPath(fromWorld, toWorld) {
    const fromTile = { x: Math.floor(fromWorld.x / TS), y: Math.floor(fromWorld.y / TS) };
    const toTile = { x: Math.floor(toWorld.x / TS), y: Math.floor(toWorld.y / TS) };

    // Check cache
    const cacheKey = `${fromTile.x},${fromTile.y}→${toTile.x},${toTile.y}`;
    if (this._pathCache.has(cacheKey)) {
      return this._pathCache.get(cacheKey);
    }

    const path = this._aStar(fromTile, toTile);
    this._pathCache.set(cacheKey, path);

    // Keep cache small (max 256 entries)
    if (this._pathCache.size > 256) {
      const firstKey = this._pathCache.keys().next().value;
      this._pathCache.delete(firstKey);
    }

    return path;
  }

  _aStar(start, goal) {
    const openSet = [start];
    const cameFrom = new Map();
    const gScore = new Map();
    const fScore = new Map();

    const key = (p) => `${p.x},${p.y}`;
    const heuristic = (p) => Math.abs(p.x - goal.x) + Math.abs(p.y - goal.y);

    gScore.set(key(start), 0);
    fScore.set(key(start), heuristic(start));

    while (openSet.length > 0) {
      // Find node in openSet with lowest fScore
      let current = openSet[0];
      let lowestIdx = 0;
      for (let i = 1; i < openSet.length; i++) {
        if ((fScore.get(key(openSet[i])) ?? Infinity) < (fScore.get(key(current)) ?? Infinity)) {
          current = openSet[i];
          lowestIdx = i;
        }
      }

      if (current.x === goal.x && current.y === goal.y) {
        // Reconstruct path
        const path = [current];
        while (cameFrom.has(key(current))) {
          current = cameFrom.get(key(current));
          path.unshift(current);
        }
        return path.map(p => ({ x: (p.x + 0.5) * TS, y: (p.y + 0.5) * TS }));
      }

      openSet.splice(lowestIdx, 1);

      // Check neighbors (4-directional)
      const neighbors = [
        { x: current.x + 1, y: current.y },
        { x: current.x - 1, y: current.y },
        { x: current.x, y: current.y + 1 },
        { x: current.x, y: current.y - 1 },
      ];

      for (const neighbor of neighbors) {
        // Skip walls and out-of-bounds
        if (neighbor.x < 0 || neighbor.x >= this.cols || neighbor.y < 0 || neighbor.y >= this.rows)
          continue;
        if (this.tiles[neighbor.y][neighbor.x] !== TILE.FLOOR)
          continue;

        const tentativeG = (gScore.get(key(current)) ?? Infinity) + 1;
        const neighborG = gScore.get(key(neighbor)) ?? Infinity;

        if (tentativeG < neighborG) {
          cameFrom.set(key(neighbor), current);
          gScore.set(key(neighbor), tentativeG);
          fScore.set(key(neighbor), tentativeG + heuristic(neighbor));

          if (!openSet.some(p => p.x === neighbor.x && p.y === neighbor.y)) {
            openSet.push(neighbor);
          }
        }
      }
    }

    // No path found, return empty array (fallback to direct chase)
    return [];
  }
}
