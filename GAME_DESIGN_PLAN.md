# Wave-Based Dungeon Crawler: Game Design Plan

**Concept:** Minecraft Dungeons-inspired wave combat with multiple levels/maps, progressive powerups, and loot-driven progression.

---

## CORE CONCEPT

### Game Loop
1. **Enter a level/map** (procedurally-themed rooms or preset)
2. **Survive N waves** of enemies (scaling difficulty per wave)
3. **Collect loot drops** (gear, artifacts, currency)
4. **Between waves:** Quick hub (equip gear, choose powerups, craft)
5. **After all waves:** Boss encounter (optional or final wave variant)
6. **Return to map select/progression screen** (loot reward, unlock next difficulty)

### Why This Works
- **Discrete runs:** Each level+waves = one session (~15–20 min), psychologically satisfying.
- **Frequent loot:** Waves naturally punctuate combat, triggering loot drops → dopamine hits.
- **Scalable difficulty:** Wave N is harder than wave N-1; player must upgrade gear.
- **Prestige-ready:** Beat a level, unlock harder variant; rinse/repeat with cosmetics.

---

## MECHANICS OVERVIEW

### Wave Structure
- **Per level:** 3–5 waves + optional boss fight.
- **Wave N:** Enemies scale 1.3x damage/HP from wave N-1.
- **Enemy composition:** 3–5 random enemy types per wave (prevents memorization).
- **Loot drop:** 1–2 items per enemy killed (immediate visual + audio feedback).

### Combat (Adapted to 2D Top-Down)
- **Input:** WASD movement, mouse/click aim + attack (ranged) or click-attack (melee).
- **Feedback per hit:**
  - Enemy knockback + flash red.
  - Floating damage number.
  - Audio hit impact (frequency varies by weapon type).
  - Haptic (if mobile).
- **Enemy telegraphs:** 0.5–1 sec visible wind-up before attack (player can dodge/react).
- **Input latency target:** <80ms (responsive feel).

### Loot & Gear System
- **Drop types:**
  - **Gear (70%):** Weapons, armor with stats (damage, speed, defense, crit).
  - **Consumables (20%):** Healing potions, temporary buffs.
  - **Currency (10%):** Gold, crafting shards.
- **Rarity distribution:** 60% common, 25% uncommon, 10% rare, 4% epic, 1% legendary.
- **Rarity visual:** Glow by color (white/gray common, blue uncommon, gold rare, purple epic, orange legendary).

### Artifact System (Active Abilities)
- **Slots:** 2–3 artifacts per loadout.
- **Mechanics:** Cooldown abilities with manual/auto-trigger.
- **Examples:**
  - "Healing totem" (heal 20%, 20 sec cooldown).
  - "Damage amplifier" (+50% damage, 5 sec, 30 sec cooldown).
  - "Stun field" (freeze enemies 3 sec radius, 15 sec cooldown).
- **Synergy:** Different artifacts enable different playstyles (tank vs. DPS vs. control).

### Between-Wave Hub (30–60 sec)
1. Show loot inventory (auto-sorted by rarity).
2. Quick equip → tap new gear to auto-equip if better.
3. Optional: Deep crafting (spend shards for enchantments, reroll stats).
4. Optional: Loadout preset selection (save 3–5 builds).
5. Zeigarnik hook: "Wave 2 incoming in 3... 2... 1..."

---

## PROGRESSION TIERS

### Three-Tier Model

| Tier | Levels | Goal | Difficulty | Unlock Condition |
|------|--------|------|------------|------------------|
| **Apprentice** | Forest, Caves (3 waves each) | Learn mechanics | 1x enemy scaling | Tutorial complete |
| **Adventure** | Temple, Volcano (4 waves each) | Build competence | 1.5x enemy scaling | Apprentice all levels |
| **Apocalypse** | Void, Abyss (5 waves + boss) | Optimize builds | 2.5x enemy scaling | Adventure all levels |
| **Apocalypse+X** | Infinite scaling | Prestige/leaderboard | 3x + per tier | Apocalypse complete |

### Power Curve
- **Level = sqrt(waves_completed)** (constant perceived growth).
- **Gear quality scales** with difficulty tier (Apocalypse drops better stats).
- **XP per wave:** `base_xp * (1.3 ^ difficulty_tier)`.

---

## LEVEL/MAP DESIGN

### Available Tilesets (From Game Skins)
- **Tiny RPG Character Asset Pack:** Forest, village, castle themes.
- **Stylized Nature MegaKit:** Outdoor environments, vegetation, fantasy biomes.
- **tf_darkdimension:** Dark/void theme.
- **tf_atlantis:** Water/aquatic theme.
- **spritelib_gpl:** General fantasy assets.

### Level Themes (Planned)
| Level | Theme | Enemy Archetype | Boss | Difficulty |
|-------|-------|---|---|---|
| **Apprentice** | | | | |
| Forest Glade | Trees, grass, day | Goblins, skeletons | Giant Toad | 1x |
| Damp Caves | Rocks, water drips | Bats, slimes, spiders | Stone Golem | 1x |
| **Adventure** | | | | |
| Ancient Temple | Ruins, torches, pillars | Cultists, golems | Temple Guardian | 1.5x |
| Volcano Cavern | Lava, ash, heat | Imps, lava elementals | Magma Wyrm | 1.5x |
| **Apocalypse** | | | | |
| Void Rift | Floating islands, darkness | Wraiths, void entities | Void Lord | 2.5x |
| Abyss | Endless dark, corruption | Elder horrors, void minions | Abyss Worm | 2.5x |

### Procedural Elements
- **Room layout:** 3–4 rooms per level, random connection order (preset templates mixed).
- **Enemy composition:** 2–4 enemy types per room from available archetype pool.
- **Chest placement:** Random across dungeon (exploration incentive).

---

## ENEMY DESIGN (6–10 Archetypes)

### Archetype List (Scale per difficulty/wave)
1. **Melee Grunt** (60% spawn rate) — Low HP, fast attacks, no special effects.
2. **Ranged Scout** (30%) — Medium HP, ranged projectiles, fast movement.
3. **Shielded Warrior** (20%) — High defense, slow attacks, telegraphed bash.
4. **Fast Assassin** (15%) — Low HP, high damage, erratic movement pattern.
5. **Healer Minion** (10%) — Medium HP, heals allies (priority target).
6. **Tanky Brute** (10%) — Very high HP, slow movement, one-hit knockback.
7. **Summoner** (5%) — Medium HP, spawns minions (destroy summoner first).
8. **Elite/Boss variants** (2–5%) — Combined mechanics (e.g., ranged healer, shielded summoner).

### Telegraph Mechanics
- **All attacks:** 0.5–1 sec visible wind-up (glow, audio queue, animation).
- **Frequency:** Melee ~2 sec, ranged ~3 sec, specials ~5 sec.
- **Scaling:** Apocalypse enemies telegraph 0.3–0.7 sec (quicker, harder).

### Difficulty Scaling Per Wave/Tier
```
Melee Grunt:
  Wave 1: 10 HP, 2 dmg
  Wave 2: 13 HP, 2.6 dmg
  Wave 3: 16 HP, 3.2 dmg
  Wave 4: 21 HP, 4.2 dmg
  Wave 5: 27 HP, 5.4 dmg

Scaling rule: HP *= 1.3^(wave-1), Dmg *= 1.3^(wave-1)
```

---

## BOSS ENCOUNTERS

### Two-Phase Boss
- **Phase 1:** Boss has standard attacks, ~50 HP (scaled by difficulty).
- **Phase 2 (At 50% HP):** Boss enrages, new attack pattern, gains special ability, +25 HP.
- **Reward:** Guaranteed rare+ gear drop + XP bonus + narrative progression.

### Boss Examples
- **Giant Toad (Forest):** Phase 1 = ranged tongue attacks, Phase 2 = summons toad minions.
- **Magma Wyrm (Volcano):** Phase 1 = melee tail swipes, Phase 2 = lava breath (large AOE).
- **Void Lord (Void):** Phase 1 = ranged void bolts, Phase 2 = summons void rifts (arena hazards).

---

## PROGRESSION SYSTEMS

### Prestige (After Apocalypse Complete)
- **Trigger:** Beat Apocalypse boss or reach level 50+.
- **Reset:** Gear clears, player returns to Apprentice.
- **Bonus:** `XP_multiplier *= 1.15 per prestige_level`.
- **Cosmetic unlock:** New weapon skin, armor theme, run-end animation.
- **Why:** Extends endgame, cosmetics reward dedication (no pay-to-win).

### Enchantment System
- **Slots:** Rarer gear has more slots (common: 1, rare: 2, epic: 3, legendary: 4).
- **Types:** Passive (always active) + active (triggered by condition).
  - Passive: "+20% damage when below 50% health."
  - Active: "Critical hit triggers 2-sec 50% damage buff."
- **Craft cost:** `base_cost * (1.8 ^ rarity)` shards.
  - Common: 50, Uncommon: 90, Rare: 162, Epic: 291, Legendary: 524.

### Stat Reroll
- **Cost:** 10 + (rarity_level * 5) shards per reroll.
- **Benefit:** Fix "bad rolls" without re-farming.
- **Engagement:** Keeps gear meaningful, not "trash and find new drops."

---

## SESSION STRUCTURE (15–30 min Arc)

### Typical Session (One Level Run)
1. **0–1 min:** Load level, first room (warm-up, easy).
2. **2–8 min:** Waves 1–2 (steady combat, loot evaluation).
3. **9–12 min:** Wave 3 (difficulty spike, resource management).
4. **13–16 min:** Wave 4 (tension, boss approach).
5. **17–22 min:** Boss fight (climax, big reward).
6. **23–25 min:** Loot screen (auto-equip better gear, review stats).
7. **26–28 min:** Hub loadout customization (optional deep-crafting).
8. **29–30 min:** Zeigarnik hook: "Next level (Adventure) is 1.5x loot and difficulty. Ready?"

### Natural Session End
- **No energy gates:** Runs are infinite, natural stopping point.
- **Player chooses:** "One more run?" (likely yes if gear improved or prestige unlocked).
- **Engagement driver:** Loot feedback loop (better gear → harder level → more loot).

---

## DIFFICULTY & WIN RATES

### Target Win Rates (By Tier)
| Tier | Target Win Rate | Notes |
|------|---|---|
| Apprentice | 70–80% | Learning, should mostly win |
| Adventure | 45–55% | Balanced, some losses expected |
| Apocalypse | 30–40% | Hardcore, gear-dependent |
| Apocalypse+ | 10–20% | Extreme, leaderboard content |

### Adaptive Difficulty During Run
- **If player defeats all enemies in <15 sec:** Next wave has +1 elite enemy.
- **If player takes 30+ sec per enemy:** Next wave has fewer enemies or lower HP.
- **If player dies once:** Boss is easier (mechanic delay increased).
- **Rule:** Player should feel challenged, not overwhelmed or bored.

---

## AUDIO & VISUAL FEEDBACK

### Combat Audio
| Event | Frequency (Hz) | Duration | Purpose |
|-------|---|---|---|
| Melee hit | 400 | 150ms | Clear impact |
| Ranged hit | 350 | 120ms | Lighter than melee |
| Enemy damage taken | 600 | 100ms | Enemy hurt |
| Reward loot | 440 + 550 | 300ms | Celebratory chime |
| Level complete | Major pentatonic | 1.5 sec | Victory fanfare |
| Wave warning | 300 + 500 | 600ms | Tension, next wave incoming |

### Visual Feedback
- **Enemy hit:** Red flash + knockback + damage number (floating text).
- **Loot drop:** Item glows by rarity, pops up from enemy, floats toward player.
- **Particle burst:** 20–30 particles on big hits, loot drops, ability triggers.
- **Screen shake:** 2–5px offset, 100–200ms, on boss hit or ability trigger.
- **Hit pause:** 50–100ms hard stop on heavy hits (emphasizes impact).

### Color Palette
- **Combat:** High saturation, warm (action intensity).
- **Hub:** Desaturated, cool tones (rest, low urgency).
- **Rarity glows:** Gray (common), Blue (uncommon), Gold (rare), Purple (epic), Orange (legendary).
- **Accessibility:** 7:1 contrast ratio (WCAG AAA), test with color-blind simulator.

---

## ONBOARDING & TUTORIAL

### Time to Understand (TTU) <30 seconds
1. **Action prompt (2 sec):** "Click to attack" (glow animation on enemy).
2. **Player acts (3 sec):** Clicks/attacks.
3. **Immediate feedback (2 sec):** Enemy hit flash, damage number, audio.
4. **Repeat once (5 sec):** Reinforce pattern.
5. **Introduce goal (4 sec):** "Defeat all enemies before timer."
6. **Total:** ~18 sec TTU.

### Input Constraints
- **Movement:** WASD or arrow keys (or mouse drag for mobile).
- **Attack:** Click/tap on enemy (ranged auto-aim or melee directional).
- **Abilities:** Click artifact button (cooldown visual).
- **Gear equip:** Click item in loot to auto-equip if better.

---

## ENGAGEMENT TARGETS (KPIs)

### First 60 Seconds
| KPI | Target | Red Flag |
|-----|--------|----------|
| Session start latency | <500ms | >2 sec (remove splash screens) |
| TTU (first decision) | <30 sec | >60 sec (simplify tutorial) |
| First loot drop | <20 sec | >40 sec (increase enemy HP drop rate or add guaranteed drop) |
| Immediate replay rate | >60% | <40% (core loop too short or unrewarding) |
| Input latency | 50–100ms | >200ms (optimize rendering) |

### Session Health
| KPI | Target | Red Flag |
|-----|--------|----------|
| Avg session length | 15–30 min | <8 min or >60 min (difficulty tuning issue) |
| Win rate by tier | 70% / 45% / 30% | Drifting >10% (adjust enemy scaling) |
| Waves completed per session | 3–4 | <2 (too hard), >6 (too easy) |
| Loot diversity | 5+ items per run | <3 (increase drop frequency) |
| D1 return rate (day 1 replay) | >60% | <40% (churn risk—intervene) |

---

## IMPLEMENTATION PHASES

### Phase 1: Core Loop (1–2 weeks)
- [ ] Canvas setup (full-window, RAF loop, resize handler).
- [ ] Player class: movement (WASD), attack input, basic hit detection.
- [ ] Simple enemy: spawn, move toward player, attack with telegraph.
- [ ] Loot drop: 1 item per enemy, auto-pickup, inventory display.
- [ ] Combat audio: basic hit impact, loot chime.
- [ ] Tutorial: first wave, teach attack/movement.

### Phase 2: Waves & Progression (1–2 weeks)
- [ ] Wave system: 3 waves + simple boss.
- [ ] Wave scaling: enemy HP/dmg × 1.3 per wave.
- [ ] Hub screen: loot sort, quick equip, next wave countdown.
- [ ] Gear system: weapons with damage/speed stats, armor with defense.
- [ ] Enemy variety: 3–4 archetypes (grunt, ranged, tank, fast).

### Phase 3: Levels & Difficulty Tiers (1–2 weeks)
- [ ] Level select screen (Apprentice levels: Forest, Caves).
- [ ] Procedural room generation (3–4 room templates, random mix).
- [ ] Difficulty scaling: Adventure (1.5x), Apocalypse (2.5x).
- [ ] Boss encounters: two-phase, guaranteed rare+ drop.
- [ ] Adaptive difficulty: scale next wave based on player performance.

### Phase 4: Artifacts & Enchantments (1 week)
- [ ] Artifact system: 2–3 cooldown abilities per loadout.
- [ ] Enchantment crafting: spend shards for passive/active effects.
- [ ] Stat reroll: fix bad gear rolls.
- [ ] Loadout presets: save/switch between 3–5 builds.

### Phase 5: Prestige & Cosmetics (1 week)
- [ ] Prestige system: reset after Apocalypse, unlock cosmetics.
- [ ] Cosmetic unlocks: weapon skins, armor themes, run-end animations.
- [ ] Leaderboard (optional): track runs, XP, prestige level.
- [ ] Zeigarnik hooks: tease next tier on run end.

### Phase 6: Polish & Testing (1–2 weeks)
- [ ] Audio Polish: hit impacts, ability sounds, ambient ticks.
- [ ] Visual Polish: particles, screen shake, color grading.
- [ ] Balance testing: win rates, loot frequency, difficulty tuning.
- [ ] Performance: input latency <80ms, 60 FPS target.
- [ ] Analytics: track KPIs, identify churn, A/B test loot frequency.

---

## ASSET MAPPING (From Game Skins)

### Character Sprites
- **Player:** Tiny RPG soldier/character, scale to fit game resolution.
- **Enemies:**
  - Goblins, skeletons (Tiny RPG / Icons34x34).
  - Bats, slimes, spiders (Stylized Nature / spritelib).
  - Imps, elementals (Custom or spritelib).

### Environment Tilesets
- **Forest:** Stylized Nature (trees, grass, daylight).
- **Caves:** spritelib (rocks, stone, shadows).
- **Temple:** Icons/Raven Fantasy (ruins, pillars, torches).
- **Volcano:** Stylized Nature + custom lava tiles.
- **Void/Abyss:** tf_darkdimension (dark, floating islands, corruption effects).

### UI Sprites
- **Icons:** Raven Fantasy (weapon icons, ability icons, stat icons).
- **Effects:** Particle glows, rarity halos, hit flashes.

---

## DESIGN DECISIONS

### 2D Top-Down vs. Isometric
- **Decision:** Start with 2D top-down (simpler to implement, sprite-friendly).
- **Isometric future:** If motivated, can layer 2D sprites isometrically; not blocking.

### Wave-Based vs. Infinite
- **Decision:** Wave-based (3–5 waves + boss per level run).
- **Why:** Discrete sessions feel complete (psychologically satisfying); prestige naturally extends.

### Procedural vs. Handcrafted
- **Decision:** 4–6 handcrafted room templates, randomly mixed.
- **Why:** Enough novelty for replayability; less design overhead than full procedural.

### Single Character or Multiple
- **Decision:** Single character (player creates loadout, not new character).
- **Why:** Simpler progression; focus on gear/enchantment synergies.

---

## SUCCESS METRICS

### Day 1 (Onboarding)
- ✓ TTU <30 sec (new player understands attack/movement).
- ✓ First wave completed >80% of players.
- ✓ First loot drop triggers dopamine (visual + audio feedback).

### Day 7 (Engagement)
- ✓ D1 return rate >60% (players return after day 1).
- ✓ Average session 15–30 min (2–3 waves per session).
- ✓ Win rate Apprentice 70–80% (players feel competent).

### Month 1 (Progression)
- ✓ Avg player reaches Adventure tier (multiple levels completed).
- ✓ Gear/enchantment synergies drive build diversity.
- ✓ Prestige system motivates continued play.
- ✓ Churn <30% (sustained engagement, not flash-in-the-pan).

---

## KNOWN UNKNOWNS (Playtesting)
- **Wave scaling:** Is 1.3x per wave the sweet spot, or 1.2x / 1.5x?
- **Loot drop frequency:** 1 per 30 sec or 1 per 20 sec for optimal dopamine?
- **Boss difficulty:** Same scaling as enemies or different (e.g., +1.2x)?
- **Artifact cooldown balance:** 5–30 sec optimal or 10–60 sec?
- **Prestige frequency:** Every 10 runs or every 30 runs to maximize engagement?
- **Multi-run sessions:** Do players do 1–2 runs or 5+?

**These require playtesting with actual mechanics. Iterate early!**

---

## QUICK REFERENCE: Core Loop

```
Player enters level → Select loadout (weapon, armor, artifacts)
  ↓
Wave 1 starts → Enemies spawn, player attacks/moves
  ↓ (every enemy killed)
Loot drops → Visual pop + audio chime + player evaluates
  ↓ (wave complete)
Hub screen → Auto-equip, optional deep-crafting, Zeigarnik hook
  ↓
Wave 2 → Enemies 1.3x harder, same loop
  ↓
... repeat 3–5 waves ...
  ↓
Boss fight → Two phases, climactic moment, big reward
  ↓
Loot screen → Review total drops, craft, save loadout
  ↓
Map select → "One more run?" (yes → Adventure, no → prestige/cosmetics)
```

---

**Next Step:** Copy arcade-template to Claude Game 2, adapt config.js/main.js to wave-based logic, start Phase 1 (core loop).
