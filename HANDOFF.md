# CRYPT SIEGE — Project Handoff

**Game title:** Crypt Siege (working title)
**Type:** Wave-based 2D top-down dungeon crawler roguelite
**Server:** `python3 -m http.server 3849` from project root → http://localhost:3849
**Project root:** `/Users/taylorcoogan/Documents/Claude/Fun Games/Claude Game 2/`
**Design doc:** `/Users/taylorcoogan/Documents/Claude/Fun Games/Claude Game 2/GAME_DESIGN_PLAN.md`
**Enhancement plan:** `/Users/taylorcoogan/.claude/plans/modular-wibbling-treasure.md`

---

## What This Game Is

A dopamine-engineered wave survival game in the spirit of **Minecraft Dungeons × COD Zombies × OSRS Gauntlet × Dead Cells**. The core philosophy is: every 10–15 seconds, something rewarding happens. A loot diamond pops, a perk banner appears, a combo fires, an enemy explodes. The player should always feel like they are getting stronger, always have a decision to make, and always have "one more wave" temptation at the end.

**Session target:** 15–30 minutes. Natural stopping points only — no energy gates.

**Addictive loop:**
1. Enter wave → enemies immediately agro and rush you from across the map
2. Kill enemies → loot drops with screen flash + particle burst + audio chime (scaled to rarity)
3. Mid-combat → XP perk banners appear on the right (buy with [1–5] while fighting — urgency)
4. Wave clear → gold + XP summary → end-of-wave shop (gold upgrades, distinct from in-round perks)
5. Boss waves → OSRS-style mechanics (adds phase, special attacks, enrage timer, overhead icons)
6. Run end → stats screen with Zeigarnik hook ("next tier is 1.5× loot — try Apocalypse?")

---

## File Map

```
/src/main.js         — Game state machine, all gameplay logic (~1700 lines)
/src/entities.js     — Player, Enemy, Projectile, LootDrop classes
/src/renderer.js     — All canvas drawing (~2000 lines)
/src/audio.js        — Synthesized sound effects (Web Audio API, no files)
/src/loot.js         — Item generation, enchantments, stat affixes
/src/perks.js        — 15 XP perks with class tags (MAIN_MELEE/SIDE_MELEE/RANGED/MAGIC/UTILITY)
/src/artifacts.js    — 12 artifact definitions (active R-key abilities)
/src/waves.js        — 7 wave definitions + wave modifier system
/src/map.js          — Procedural dungeon generation + A* pathfinding + LOS raycast
/src/sprites.js      — Sprite sheet loader + CSS filter baking (no per-frame filter cost)
/src/shop.js         — End-of-wave shop upgrade pool
/src/tiers.js        — 3 difficulty tiers (Apprentice/Adventure/Apocalypse)
/src/fx.js           — Particles, screen shake, flash, shockwave rings
/src/config.js       — All global constants (HP, speed, loot radius, etc.)
/src/storage.js      — localStorage persistence
/src/input.js        — Keyboard + mouse handling
/assets/sprites/     — 100×100px horizontal-strip sprite sheets (orc, soldier, boss)
/assets/icons/       — Item icons (34×34) + Raven Fantasy 32×32 spritesheet (1000+ icons, loaded but not yet wired to items)
/assets/tileset_floor.png, tileset_wall.png — Dungeon tiles
```

**External asset packs** (at `/Users/taylorcoogan/Documents/Game SKins/`):
- `Tiny RPG Character Asset Pack v1.03 -Free Soldier&Orc/` — **primary source** for all character sprites; "with shadows" versions are in game
- `Free - Raven Fantasy Icons/` — 1000+ fantasy icons at 16/32/64px; 32px sheet copied to `/assets/icons/raven_icons_32.png` (not yet wired to item drops)
- `tf_darkdimension_updated2020/` — Dark/void tileset (planned for second dungeon theme)
- `tf_atlantis_updated2020/` — Aquatic tileset (planned for Atlantis dungeon)
- `spritelib_gpl/` — Creature variety sprites (different format, 640×400 sheets — needs custom rendering path if used)
- `Stylized Nature MegaKit[Standard]/` — Outdoor/nature environment assets (future use)

---

## What Is Built & Working

### Enemy System
- **9 enemy types:** Grunt, Ranged Archer, Fast Wraith, Shielded Guardian, Healer Shaman, Summoner, Skeleton, Stone Golem (wave 4 boss), Void Lich (wave 7 final boss)
- **All enemies use real sprites** (100×100px Tiny RPG sheets, baked with CSS filters at load time for tint variants — zero per-frame cost)
- **Sizes:** Regular enemies 118–148px, bosses 280px
- **A\* pathfinding:** LOS raycast every frame — if clear sight, direct chase (smooth). Only runs A* when walls block path. Path recalcs only when player moves to new tile (not every frame). Zero jitter.
- **Smooth angle interpolation** (`_moveAngle` lerps) — no snapping when path changes
- **Aggro:** All enemies agro from 3200px+ (60%+ of map diagonal). Bosses agro from anywhere (9999px).
- **Spawn safety:** Spawn points filtered 48px from walls in all 4 directions
- **OSRS boss mechanics:**
  - Adds phase at 50% HP: boss goes IMMUNE, spawns 3 Skeletons + 1 Healer — must kill all adds to resume damage
  - Special attacks: Golem fires boulder spread, Lich fires closing Void Cage (Akkha-inspired)
  - 1.5s warning with overhead skull icon before each special
  - Enrage timer: 90s in a boss fight → permanent +50% damage/speed
  - Boss stomp only fires when player is literally under the boss (< boss.size * 0.9), 2.5× normal cooldown — punishment mechanic only
  - Overhead prayer indicators (⚔/🏹 on telegraph, 🛡 when immune)

### Loot System
- **Smart drops:** On enemy death, loot rerolls up to 3× trying to find an upgrade vs player's current gear (bumps rarity each attempt)
- **Rarity-scaled visuals:** Diamond size (10–28px) + glow ring + particle count + screen shake all scale with rarity
- **Loot magnetism:** Items float toward player slowly (LootDrop.drawY uses sin wave bob)
- **Stat affixes** on gear (random, on top of base stats):
  - Weapon: `of Precision` (+crit%), `of Life Drain` (+lifesteal%), `of Fury` (+atk speed), `of Force` (+knockback), `of Venom` (+poison stacks)
  - Armor: `of Protection` (+defense%), `of Vitality` (+HP), `of Speed` (+movespeed%), `of Thorns` (+reflect dmg), `of Renewal` (+cooldown reduction%)
  - Affixes stack with enchantments, enabling discovery synergies
- **Enchantments** (separate from affixes): Vampiric, Vorpal, Heavy Blow, Explosive, Swift Edge, Crit Edge (weapon); Thorns, Marathon, Vitality, Second Wind (armor)
- **Residual poison:** `poisonedEnemies` Map tracks stacks per enemy — 2 dmg/sec per stack (up to 5 stacks = 10 dmg/sec), shows ☠ numbers

### Perk System — TWO DISTINCT TYPES

**In-round perks (right-side banners, 5 fixed slots, [1–5] keys):**
- Appear during combat as XP is earned — you decide when to buy without pausing
- 5 FIXED slot positions — keys 1–5 NEVER SHIFT so you can't accidentally buy wrong perk mid-fight
- New perk → fills empty slot (flashes "NEW" tag). All slots full → oldest slot pulses red ("EXPIRING!") for 3s before being replaced — always clear which slot is swapping
- Perk classes: ⚔ MAIN_MELEE | 🗡 SIDE_MELEE | 🏹 RANGED | ✦ MAGIC | ◈ UTILITY
- Slots expire in 22s if not bought (urgency — amber pulse on last 6s)

**End-of-wave upgrades (gold shop, full screen, gold/amber palette):**
- Shown between waves in the UPGRADE SHOP screen
- Visually distinct — amber color scheme vs purple in-round banners
- Labeled "END OF WAVE UPGRADES" with note pointing to in-round perks

**Current perks (15):** Vampiric Blade, Glass Cannon, Berserker, Iron Fortress, Swift Strikes, Executioner, Chain Lightning, Death Explosion, Soul Reaper, Dash Master, Plunderer, Iron Will, Shock Master, Battle Trance, Colossus

### FX Abilities (E key, Tab to cycle)
- **Void Pulse** — deep satisfying shockwave (not bossRoar anymore — proper WHOMP+harmonic sound)
- **Necromancer** — raise 3 skeleton minions for 30s (eerie choir sound)
- **Poison Cloud** — 30s persistent ground cloud, applies poison stacks to enemies who enter
- **Freeze Blast** — slows all nearby enemies to 15% speed for 4s (crystal chime sound)
- **Heal Pool** — drop healing pool on ground, 15 HP/s for 8s (warm bell sound)
- Cycle with **[Tab]**, fire with **[E]** or right-click
- FX cooldown bar displayed above weapon slots with ready state + [TAB] cycle hint

### Artifact System (R key)
12 artifacts (found as loot from bosses/elites): Healing Totem, Battle Cry, Void Rift, Crit Boost, Damage Amplifier, Speed Dash, Thorns Aura, Loot Magnetism, Gold Rush, Experience Surge, Void Shield, Summon Allies, Temporal Rewind

### Visual & Audio
- Attack effect sprites (split-effect sheets) render over player attacks
- "With shadows" Tiny RPG sprites used for all characters
- Skyrim-style attack telegraph: weapon pullback line grows, danger arc fills, last 30% of wind-up → red flash ring at 22hz (must dodge in this window — precise timing)
- All sounds synthesized with Web Audio API — no external audio files needed
- Screen shake, flash, particles all scale by damage / rarity / event importance
- Spacebar pauses → "PAUSED" overlay

### Map & Navigation
- Procedural dungeon: 12 rooms (4×3 sector grid), NORMAL/LARGE/ARENA/ALCOVE types
- Pillars inside large rooms (navigation obstacles — enemies path around them)
- Spike traps, blood pools, torches as decorations
- Minimap top-right corner
- World size: 72×48 tiles × 40px = 2880×1920px

### Other Systems
- **Adaptive difficulty:** Fast wave clear (<22s) → bonus elite next wave. Slow clear (>95s) → heal 25 HP
- **Wave modifiers:** ENRAGED (+35% enemy speed), ECHO (+60% HP), BLOODLUST (enemies heal on hit)
- **Combo system:** Kill within 2.5s window chains, gold multiplied, Battle Trance perk refunds dash CD
- **XP/level system:** XP threshold grows 1.4× per level, triggers perk banner offer
- **Offscreen indicators:** Arrows point toward enemies outside viewport

---

## What Is NOT Done Yet (Priority Order)

### 🔴 High Priority — User Explicitly Asked, Not Done

**1. Weapon Class System**
User asked for weapons to be formally classed as: Main Melee (sword, axe), Side Melee (dagger), Ranged (bow, staff projectile), Magic (staff AOE, spells). Perks should synergize with specific classes. Future: mobs should have weaknesses to classes.
- Files: `/src/loot.js` (add `weaponClass` to weapon definitions), `/src/entities.js` (mob weakness flags), `/src/perks.js` (class-gating perks)

**2. Class-Specific Weapon Special Effects**
Like Minecraft Dungeons enchantments (Chains — pulls enemies in, Gravity — AoE slam, Burning — fire damage over time, Stunning — brief stun on hit, Thundering — chain lightning on kill). Should be class-appropriate (e.g., Chains on axe, Burning on staff). User was unsure if weapon-specific or universal — recommendation: universal pool with class-weighted probability.
- Files: `/src/loot.js` (new enchantment pool), `/src/main.js` (trigger logic)

**3. Raven Fantasy Icons for Loot Drops**
32px spritesheet is loaded at `/assets/icons/raven_icons_32.png` but NOT wired to item display yet. Currently items show generic weapon/armor icons from the original small set. Using the Raven sheet would make every item drop feel unique and visually rich.
- File: `/src/renderer.js` (map item types to icon grid coords), `/src/sprites.js` (grid-based icon getter)

**4. Enchantment Crafting (from design doc)**
Spend shards at the shop to add/reroll enchantments. Design doc specifies shard costs by rarity: Common 50, Uncommon 90, Rare 162, Epic 291, Legendary 524.
- Files: `/src/shop.js` (add crafting option), `/src/main.js` (shard economy), `/src/renderer.js` (crafting UI)

**5. Stat Reroll**
Spend shards to reroll gear stats (10 + rarity_level × 5 shards). Keeps gear meaningful, prevents "trash everything" mindset.
- Files: `/src/shop.js`, `/src/main.js`

### 🟡 Medium Priority — In Enhancement Plan, Not Started

**6. Prestige System**
Beat Apocalypse → unlock Prestige 1. Cosmetics unlock (weapon skins, armor themes). +15% XP multiplier per prestige level. Visible tease on run summary ("Next prestige unlocks Void Weapon Skin").
- Files: `/src/storage.js` (save prestige data), `/src/main.js` (prestige trigger), `/src/renderer.js` (cosmetic rendering + unlock screen)
- New file: `/src/cosmetics.js`

**7. Achievements + Leaderboard**
Track: best run per tier, fastest clear, highest single hit, longest combo, most kills in a wave. Save to localStorage. Achievement pop-ups (earn titles, unlock cosmetics). Title screen leaderboard showing personal best 5 runs.
- Files: `/src/storage.js`, `/src/main.js` (trigger hooks), `/src/renderer.js` (leaderboard + popup UI)
- New file: `/src/achievements.js`

**8. Second Dungeon Theme — Atlantis**
Tileset at `/Users/taylorcoogan/Documents/Game SKins/tf_atlantis_updated2020/`. Would be a second level unlock after Apprentice. Needs: tileset rendering swap, different enemy palette, different music tone.
- Files: `/src/map.js` (theme parameter), `/src/renderer.js` (tileset switcher), `/src/sprites.js` (atlantis asset registration)

**9. Loadout Presets**
Save 3–5 builds (weapon + armor + artifact combo). Select on title or between waves. Gives progression persistence across runs.
- Files: `/src/storage.js`, `/src/renderer.js` (preset UI)

**10. More Enemy Types (from plan)**
7 planned new archetypes not yet added:
  - **MIRROR** — reflects 50% damage back to player (creates kill-order strategy)
  - **SPELLCASTER** — projectiles that leave poison clouds (area denial)
  - **BERSERKER_ENEMY** — enrages at low HP (different from player perk)
  - **THIEF** — steals gold on hit (priority kill target for economy)
  - **TANK** — slows nearby enemies (punishment for ignoring)
  - **ECHO** — duplicates damage taken to nearby enemies
  - **PHASE** — phases through walls (unpredictable, requires prediction)
- Files: `/src/entities.js`, `/src/waves.js`, `/src/renderer.js`

### 🟢 Low Priority — Nice to Have

**11. Three New Wave Modifiers** (from plan, current: ENRAGED/ECHO/BLOODLUST)
- **TIME_LIMIT** — must clear in 60s or enemies fully heal
- **DARKNESS** — reduced visibility radius (torch-only lighting)
- **PLAGUE** — player takes 1 dmg/sec, must kill enemies to stop it

**12. Lives System**
3 lives per run. Lose one on death; run ends at 0. Currently: death = instant run summary. Lives create urgency without being unfair.
- File: `/src/main.js`, `/src/renderer.js` (lives HUD indicator)

**13. Dark Dimension Tileset**
`/Users/taylorcoogan/Documents/Game SKins/tf_darkdimension_updated2020/` — for void/Apocalypse dungeon visual variant.

---

## Addictive Design Principles Being Applied

From the game design doc + reference games:

1. **Constant reward cadence** — target 1 loot drop every 15–20s; smart drops ensure every drop is an upgrade temptation
2. **Power fantasy peaks** — Crit chain + lifesteal + necromancer minions = "this build is broken and I love it"
3. **Zeigarnik hooks everywhere** — perk banners expiring, enrage timers counting, boss adds "kill me to unlock the boss again"
4. **Win rates by tier** — Apprentice 70–80%, Adventure 45–55%, Apocalypse 30–40% (challenging, not demoralizing)
5. **Distinct audio per event** — each FX ability, loot rarity, and combo milestone has a unique satisfying sound
6. **Visual weight of rarity** — Legendary drops at 28px diamond with 24px glow ring, screen shake, and 50 particles (vs Common 10px, no glow, no shake)
7. **Perk urgency** — 22s expiry window with last-6s amber pulse creates "buy now or lose it" pressure
8. **Boss tension** — OSRS-style adds phase + enrage timer means boss fights are not DPS races, they're skill checks
9. **Discovery** — Precision affix + Crit Boost artifact + Crit Edge enchant = discovered "broken" build that feels earned

---

## Key Controls (Current)

| Key | Action |
|-----|--------|
| WASD | Move |
| Click | Attack |
| Right-click | Use FX ability |
| E | Use FX ability |
| Tab | Cycle FX ability |
| Q | Swap weapon slot |
| R | Use artifact (slot 2) |
| Shift | Dash / dodge roll |
| 1–5 | Buy in-round perk banner |
| Space | Pause / unpause |
| Escape | Quit to title |

---

## Balance Constants (Quick Reference)

- Player HP: 100 base (`CONFIG.PLAYER_HP`)
- Player speed: 220 (`CONFIG.PLAYER_SPEED`)
- Loot pickup radius: 32px (`CONFIG.LOOT_PICKUP_RADIUS`)
- Loot lifetime: ~15s before fading (`CONFIG.LOOT_LIFETIME`)
- Wave scale per tier: Apprentice 1×, Adventure 1.5×, Apocalypse 2.5×
- XP threshold: starts 60, grows ×1.4 per level
- Perk banner slot count: 5, expire after 22s
- Boss enrage timer: 90s
- Poison: 2 dmg/sec per stack, max 5 stacks (10 dmg/sec), 3s duration

---

## Open Technical Notes

- **Particle cap:** 200 live particles max (hard cap in fx.js) — prevents frame drops
- **A\* cache:** 256 path cache entries, keyed by player tile (not enemy tile) — stable, no thrash
- **Sprite baking:** All color-tinted enemy variants are baked to offscreen canvas at load time in `sprites.js` — renderer never calls `ctx.filter` in the hot loop
- **Poison tracking:** `this.poisonedEnemies` is a `Map<Enemy, {stacks, timer}>` — must be cleared/reset on wave start if lingering
- **Minion targeting:** Player-summoned minions (`_isPlayerMinion = true`) are skipped by poison clouds and freeze blast — need to also skip them from enemy aggro logic (they currently get attacked by boss, which is fine, but Healers heal them — acceptable)
- **Right-click** — was still calling old `_shockwave()` (removed), now calls `_useActiveFX()` correctly

---

## Reference Games (Keep These in Mind)

| Game | Key mechanic to steal |
|---|---|
| **Minecraft Dungeons** | Enchantment discovery, artifact variety, weapon class feel |
| **COD Zombies** | Escalating pressure, round-based panic, perk vending machines |
| **OSRS Gauntlet/Raids** | Boss mechanics (adds, immunity, enrage), resource management |
| **Dead Cells** | Stat affix discovery, emergent build synergies |
| **Hades** | Always improve, cosmetic unlocks, narrative progression |
| **Vampire Survivors** | Constant reward cadence, weapon synergy, visual power fantasy |
| **Diablo 2/3** | Loot spectacle, set item bonuses, prestige seasons |

---

*Last updated from session ending at commit `cb3f216`. Dev server: `python3 -m http.server 3849` from project root.*
