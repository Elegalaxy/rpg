import {
  BOSS_PHASES_TRAIT,
  FRACTURE_BURST_TRAIT,
  HP_SUMMON_TRAIT,
  PACK_HUNTER_TRAIT,
  REGENERATION_TRAIT,
  STANCE_TRAIT,
} from '../sim/enemyAi.ts'
import type { EnemyDef, EnemySkillDef, TimePressureDef } from '../sim/types.ts'

/** Level-20 standard enemy with no overrides. Basic attacks are physical. */
export const standardDummy: EnemyDef = {
  id: 'dummy-standard-20',
  name: 'Standard Dummy',
  level: 20,
  archetype: 'standard',
  school: 'physical',
  filler: { school: 'physical' },
}

const fractureBurst: EnemySkillDef = {
  id: 'fracture-burst',
  name: 'Fracture Burst',
  coefficient: 0.4,
  school: 'magical',
  cooldownSeconds: 0,
  telegraphMs: 1000,
  tag: 'fracture-burst',
  tags: ['fracture-burst', 'magical'],
  canCrit: false,
  trigger: 'death',
  effects: [{ kind: 'damage', school: 'magical', coefficient: 0.4 }],
}

/** Levels 1–5. Swarm. Drops 4 shard. The filler is a physical basic attack. */
export const fractureShardling: EnemyDef = {
  id: 'fracture-shardling',
  name: 'Fracture Shardling',
  level: 1,
  levelMin: 1,
  levelMax: 5,
  archetype: 'swarm',
  school: 'physical',
  filler: { school: 'physical' },
  traitIds: [FRACTURE_BURST_TRAIT],
  skills: [fractureBurst],
  drop: { materialId: 'shard', baseQuantity: 4 },
}

const pounce: EnemySkillDef = {
  id: 'pounce',
  name: 'Pounce',
  coefficient: 1.6,
  school: 'physical',
  cooldownSeconds: 7,
  telegraphMs: 1500,
  tag: 'pounce',
  tags: ['pounce', 'physical'],
  canCrit: true,
  effects: [{ kind: 'damage', school: 'physical', coefficient: 1.6 }],
}

/** Levels 2–6. Skirmisher. Drops 4 hide. The filler is a physical basic attack. */
export const starvedWolf: EnemyDef = {
  id: 'starved-wolf',
  name: 'Starved Wolf',
  level: 2,
  levelMin: 2,
  levelMax: 6,
  archetype: 'skirmisher',
  school: 'physical',
  filler: { school: 'physical' },
  traitIds: [PACK_HUNTER_TRAIT],
  skills: [pounce],
  drop: { materialId: 'hide', baseQuantity: 4 },
}

const rustedCut: EnemySkillDef = {
  id: 'rusted-cut',
  name: 'Rusted Cut',
  coefficient: 0.9,
  school: 'physical',
  cooldownSeconds: 5,
  tag: 'rusted-cut',
  tags: ['physical', 'attack'],
  canCrit: false,
  effects: [
    { kind: 'damage', school: 'physical', coefficient: 0.9 },
    { kind: 'applyStatus', statusId: 'bleed', baseChance: 0.75, coefficient: 0.1, power: 'physical' },
    { kind: 'stealSupply', chance: 0.2 },
  ],
}

const guard: EnemySkillDef = {
  id: 'guard',
  name: 'Guard',
  coefficient: 0,
  school: 'physical',
  cooldownSeconds: 7,
  tag: 'guard',
  tags: ['defense'],
  canCrit: false,
  actionTimeCoefficient: 0.75,
  effects: [{ kind: 'damageReduction', fraction: 0.3 }],
}

/** Levels 4–7. Standard. Drops 4 scrap. Rusted Cut is listed before Guard. The filler is a physical basic attack. */
export const deserter: EnemyDef = {
  id: 'deserter',
  name: 'Deserter',
  level: 4,
  levelMin: 4,
  levelMax: 7,
  archetype: 'standard',
  school: 'physical',
  filler: { school: 'physical' },
  skills: [rustedCut, guard],
  drop: { materialId: 'scrap', baseQuantity: 4 },
}

const venomBite: EnemySkillDef = {
  id: 'venom-bite',
  name: 'Venom Bite',
  coefficient: 0.85,
  school: 'physical',
  cooldownSeconds: 4,
  tag: 'venom-bite',
  tags: ['physical', 'attack'],
  canCrit: false,
  effects: [
    { kind: 'damage', school: 'physical', coefficient: 0.85 },
    { kind: 'applyStatus', statusId: 'poison', baseChance: 0.7, coefficient: 0.1, power: 'physical' },
  ],
}

const webSnare: EnemySkillDef = {
  id: 'web-snare',
  name: 'Web Snare',
  coefficient: 0,
  school: 'physical',
  cooldownSeconds: 8,
  tag: 'web-snare',
  tags: ['physical'],
  canCrit: false,
  effects: [
    {
      kind: 'chanceGate',
      baseChance: 0.8,
      school: 'physical',
      effects: [
        { kind: 'actionDelay', delaySeconds: 1 },
        { kind: 'timedEvasion', amount: -15, durationSeconds: 4 },
      ],
    },
  ],
}

/** Levels 6–10. Skirmisher. Venom Bite is listed before Web Snare. Drops 2 witherbark. The filler is a physical basic attack. */
export const blightSpider: EnemyDef = {
  id: 'blight-spider',
  name: 'Blight Spider',
  level: 6,
  levelMin: 6,
  levelMax: 10,
  archetype: 'skirmisher',
  school: 'physical',
  filler: { school: 'physical' },
  skills: [venomBite, webSnare],
  drop: { materialId: 'witherbark', baseQuantity: 2 },
}

const brambleSlam: EnemySkillDef = {
  id: 'bramble-slam',
  name: 'Bramble Slam',
  coefficient: 2.2,
  school: 'physical',
  cooldownSeconds: 9,
  telegraphMs: 1800,
  tag: 'bramble-slam',
  tags: ['physical', 'attack'],
  canCrit: false,
  interruptMaxHpFraction: 0.25,
  effects: [{ kind: 'damage', school: 'physical', coefficient: 2.2 }],
}

/** Levels 8–13. Tank. Regenerates during combat. Drops 4 hide. The filler is a physical basic attack. */
export const thornbeast: EnemyDef = {
  id: 'thornbeast',
  name: 'Thornbeast',
  level: 8,
  levelMin: 8,
  levelMax: 13,
  archetype: 'tank',
  school: 'physical',
  filler: { school: 'physical' },
  traitIds: [REGENERATION_TRAIT],
  skills: [brambleSlam],
  drop: { materialId: 'hide', baseQuantity: 4 },
}

const coldSpark: EnemySkillDef = {
  id: 'cold-spark',
  name: 'Cold Spark',
  coefficient: 1,
  school: 'magical',
  cooldownSeconds: 4,
  tag: 'cold-spark',
  tags: ['magical', 'attack'],
  canCrit: false,
  effects: [
    { kind: 'damage', school: 'magical', coefficient: 1 },
    { kind: 'applyStatus', statusId: 'chill', baseChance: 1 },
  ],
}

const fractureRay: EnemySkillDef = {
  id: 'fracture-ray',
  name: 'Fracture Ray',
  coefficient: 1.8,
  school: 'magical',
  cooldownSeconds: 9,
  telegraphMs: 2000,
  tag: 'fracture-ray',
  tags: ['magical', 'attack'],
  canCrit: true,
  effects: [{ kind: 'damage', school: 'magical', coefficient: 1.8 }],
}

/** Levels 10–22. Burst defense is replaced by 0.5× Armor and 1.5× Resistance. The filler is magical. */
export const fractureWisp: EnemyDef = {
  id: 'fracture-wisp',
  name: 'Fracture Wisp',
  level: 10,
  levelMin: 10,
  levelMax: 22,
  archetype: 'burst',
  school: 'magical',
  filler: { school: 'magical' },
  overrides: { armorMultiplier: 0.5, resistanceMultiplier: 1.5 },
  skills: [coldSpark, fractureRay],
}

const shieldWall: EnemySkillDef = {
  id: 'shield-wall',
  name: 'Shield Wall',
  coefficient: 0,
  school: 'physical',
  cooldownSeconds: 7,
  tag: 'shield-wall',
  tags: ['defense'],
  canCrit: false,
  allyTarget: 'lowestHpPercent',
  affectSelf: true,
  effects: [{ kind: 'damageReduction', fraction: 0.35 }],
}

const shieldBash: EnemySkillDef = {
  id: 'shield-bash',
  name: 'Shield Bash',
  coefficient: 2.2,
  school: 'physical',
  cooldownSeconds: 10,
  telegraphMs: 1800,
  tag: 'shield-bash',
  tags: ['physical', 'attack'],
  canCrit: false,
  interruptMaxHpFraction: 0.25,
  effects: [
    { kind: 'damage', school: 'physical', coefficient: 2.2 },
    { kind: 'applyStatus', statusId: 'stun', baseChance: 0.6 },
  ],
}

/** Levels 8–12. Tank defense is replaced by 1.75× Armor and 1.0× Resistance. Shield Wall is listed first. Drops 4 shard. */
export const hollowSentry: EnemyDef = {
  id: 'hollow-sentry',
  name: 'Hollow Sentry',
  level: 8,
  levelMin: 8,
  levelMax: 12,
  archetype: 'tank',
  school: 'physical',
  filler: { school: 'physical' },
  overrides: { armorMultiplier: 1.75, resistanceMultiplier: 1 },
  skills: [shieldWall, shieldBash],
  drop: { materialId: 'shard', baseQuantity: 4 },
}

const aimedBolt: EnemySkillDef = {
  id: 'aimed-bolt',
  name: 'Aimed Bolt',
  coefficient: 2.2,
  school: 'physical',
  cooldownSeconds: 10,
  telegraphMs: 2500,
  tag: 'aimed-bolt',
  tags: ['physical', 'attack'],
  canCrit: true,
  forcedRecovery: { id: 'reload', name: 'Reload', durationMs: 2000, evasion: -20 },
  effects: [{ kind: 'damage', school: 'physical', coefficient: 2.2 }],
}

/** Levels 11–14. Burst. Aimed Bolt is followed by Reload instead of the normal recovery. Drops 2 oathsteel. */
export const fallenArbalist: EnemyDef = {
  id: 'fallen-arbalist',
  name: 'Fallen Arbalist',
  level: 11,
  levelMin: 11,
  levelMax: 14,
  archetype: 'burst',
  school: 'physical',
  filler: { school: 'physical' },
  skills: [aimedBolt],
  drop: { materialId: 'oathsteel', baseQuantity: 2 },
}

const echoWard: EnemySkillDef = {
  id: 'echo-ward',
  name: 'Ward',
  coefficient: 0,
  school: 'magical',
  cooldownSeconds: 8,
  tag: 'ward',
  tags: ['defense'],
  canCrit: false,
  allyTarget: 'lowestBarrier',
  effects: [{ kind: 'barrier', source: 'magical', coefficient: 1, durationSeconds: 8 }],
}

const echoMend: EnemySkillDef = {
  id: 'echo-mend',
  name: 'Mend',
  coefficient: 0,
  school: 'magical',
  cooldownSeconds: 10,
  tag: 'mend',
  tags: ['healing'],
  canCrit: false,
  allyTarget: 'woundedLowestHpPercent',
  effects: [{ kind: 'heal', maxHpFraction: 0, healingCoefficient: 1.2 }],
}

const echoBolt: EnemySkillDef = {
  id: 'echo-bolt',
  name: 'Echo Bolt',
  coefficient: 0.7,
  school: 'magical',
  cooldownSeconds: 0,
  tag: 'echo-bolt',
  tags: ['magical', 'attack'],
  canCrit: false,
  effects: [{ kind: 'damage', school: 'magical', coefficient: 0.7 }],
}

/** Levels 13–22. Support defense is replaced by 0.5× Armor and 1.5× Resistance. Ward, then Mend, then Echo Bolt. */
export const oathboundEcho: EnemyDef = {
  id: 'oathbound-echo',
  name: 'Oathbound Echo',
  level: 13,
  levelMin: 13,
  levelMax: 22,
  archetype: 'support',
  school: 'magical',
  filler: { school: 'magical' },
  overrides: { armorMultiplier: 0.5, resistanceMultiplier: 1.5 },
  skills: [echoWard, echoMend, echoBolt],
}

const venomousRend: EnemySkillDef = {
  id: 'venomous-rend',
  name: 'Venomous Rend',
  coefficient: 1.2,
  school: 'physical',
  cooldownSeconds: 6,
  tag: 'venomous-rend',
  tags: ['physical', 'attack'],
  canCrit: false,
  effects: [
    { kind: 'damage', school: 'physical', coefficient: 1.2 },
    { kind: 'applyStatus', statusId: 'poison', baseChance: 0.75, coefficient: 0.1, power: 'physical' },
    { kind: 'applyStatus', statusId: 'poison', baseChance: 0.75, coefficient: 0.1, power: 'physical' },
  ],
}

const graspingRoots: EnemySkillDef = {
  id: 'grasping-roots',
  name: 'Grasping Roots',
  coefficient: 0,
  school: 'physical',
  cooldownSeconds: 10,
  telegraphMs: 2000,
  tag: 'grasping-roots',
  tags: ['physical'],
  canCrit: false,
  interruptMaxHpFraction: 0.06,
  effects: [
    { kind: 'actionDelay', delaySeconds: 2 },
    { kind: 'timedEvasion', amount: -20, durationSeconds: 6 },
  ],
}

/**
 * Level 14 elite skirmisher. The generic elite line misses HP, Power, Armor, Resistance, and action time,
 * so those are absolute overrides. Accuracy 24 and Evasion 26 already match that line. Drops 8 witherbark.
 */
export const rootmawStalker: EnemyDef = {
  id: 'rootmaw-stalker',
  name: 'Rootmaw Stalker',
  level: 14,
  archetype: 'skirmisher',
  elite: true,
  school: 'physical',
  filler: { school: 'physical' },
  overrides: {
    maxHp: 1000,
    power: 29,
    armor: 51,
    resistance: 51,
    actionTime: 2,
    consistency: 25,
  },
  traitIds: [REGENERATION_TRAIT],
  skills: [venomousRend, graspingRoots],
  drop: { materialId: 'witherbark', baseQuantity: 8 },
}

const fracturedCharge: EnemySkillDef = {
  id: 'fractured-charge',
  name: 'Fractured Charge',
  coefficient: 1.8,
  school: 'physical',
  cooldownSeconds: 8,
  telegraphMs: 2000,
  tag: 'fractured-charge',
  tags: ['physical', 'attack'],
  canCrit: true,
  effects: [{ kind: 'damage', school: 'physical', coefficient: 1.8 }],
}

const summonOathboundEcho: EnemySkillDef = {
  id: 'summon-oathbound-echo',
  name: 'Summon Oathbound Echo',
  coefficient: 0,
  school: 'magical',
  cooldownSeconds: 0,
  telegraphMs: 2000,
  tag: 'summon-echo',
  tags: ['summon'],
  canCrit: false,
  trigger: 'hp',
  hpFraction: 0.6,
  effects: [{ kind: 'summon', enemyId: 'oathbound-echo', level: 16 }],
}

/** Level 16 elite tank. The normal elite multipliers already hit the published line. Consistency is 25. Drops 8 oathsteel. */
export const echoKnight: EnemyDef = {
  id: 'echo-knight',
  name: 'Echo Knight',
  level: 16,
  archetype: 'tank',
  elite: true,
  school: 'physical',
  filler: { school: 'physical' },
  overrides: { maxHp: 3200, power: 26, consistency: 25 },
  traitIds: [STANCE_TRAIT, HP_SUMMON_TRAIT],
  skills: [fracturedCharge, summonOathboundEcho],
  drop: { materialId: 'oathsteel', baseQuantity: 8 },
}

const fractureHammer: EnemySkillDef = {
  id: 'fracture-hammer',
  name: 'Fracture Hammer',
  coefficient: 2,
  school: 'physical',
  cooldownSeconds: 8,
  telegraphMs: 2000,
  tag: 'fracture-hammer',
  tags: ['physical', 'attack'],
  canCrit: true,
  effects: [{ kind: 'damage', school: 'physical', coefficient: 2 }],
}

const wardensGuard: EnemySkillDef = {
  id: 'wardens-guard',
  name: "Warden's Guard",
  coefficient: 0,
  school: 'physical',
  cooldownSeconds: 10,
  tag: 'wardens-guard',
  tags: ['defense'],
  canCrit: false,
  phases: [1],
  effects: [{ kind: 'defenseBonus', multiplier: 1.5, durationSeconds: 4 }],
}

const riftPulse: EnemySkillDef = {
  id: 'rift-pulse',
  name: 'Rift Pulse',
  coefficient: 1.2,
  school: 'magical',
  cooldownSeconds: 6,
  telegraphMs: 1500,
  tag: 'rift-pulse',
  tags: ['magical', 'attack'],
  canCrit: false,
  phases: [3],
  effects: [
    { kind: 'damage', school: 'magical', coefficient: 1.2 },
    { kind: 'applyStatus', statusId: 'chill', baseChance: 1 },
  ],
}

const summonWardenEchoes: EnemySkillDef = {
  id: 'summon-warden-echoes',
  name: 'Summon Echoes',
  coefficient: 0,
  school: 'physical',
  cooldownSeconds: 0,
  tag: 'summon-echoes',
  tags: ['summon'],
  canCrit: false,
  trigger: 'phase',
  phase: 2,
  effects: [
    {
      kind: 'summon',
      enemyId: 'blade-echo',
      level: 20,
      fromSummoner: {
        hpFraction: 0.15,
        armorFraction: 0.75,
        resistanceFraction: 0.75,
        powerFraction: 0.7,
        actionTime: 1.65,
      },
    },
    {
      kind: 'summon',
      enemyId: 'ward-echo',
      level: 20,
      fromSummoner: {
        hpFraction: 0.15,
        armorFraction: 0.75,
        resistanceFraction: 0.75,
        powerFraction: 0.5,
        actionTime: 2.2,
      },
      anchorMaxHp: true,
    },
  ],
}

/**
 * Level 20 boss from the Standard baseline.
 * XP stays the level-20 Standard amount. Boss XP is still open in the design, so there is no boss multiplier.
 * Echo rank multiplies HP, Power, Armor, and Resistance by 1.12^R after those rank-0 stats are rounded.
 * Authored rank modifiers are not applied.
 */
export const fracturedWarden: EnemyDef = {
  id: 'fractured-warden',
  name: 'Fractured Warden',
  level: 20,
  archetype: 'standard',
  boss: true,
  echoRank: true,
  school: 'physical',
  filler: { school: 'physical', coefficient: 1 },
  overrides: {
    hpMultiplier: 7,
    powerMultiplier: 1.3,
    armorMultiplier: 1.5,
    resistanceMultiplier: 1.5,
    accuracy: 40,
    evasion: 20,
    consistency: 50,
    actionTime: 2.2,
  },
  traitIds: [BOSS_PHASES_TRAIT],
  phases: [
    { phase: 1, name: "Warden's Guard" },
    { phase: 2, name: "Warden's Echoes", atOrBelowHpFraction: 0.7 },
    {
      phase: 3,
      name: 'Shattered Warden',
      atOrBelowHpFraction: 0.35,
      pressureIntervalMs: 3000,
      pressureMaxStacks: 10,
      pressurePower: 1.1,
      pressureDefense: 0.95,
      pressureActionSpeed: 1.05,
    },
  ],
  skills: [fractureHammer, wardensGuard, riftPulse, summonWardenEchoes],
}

const severingDash: EnemySkillDef = {
  id: 'severing-dash',
  name: 'Severing Dash',
  coefficient: 1.6,
  school: 'physical',
  cooldownSeconds: 6,
  telegraphMs: 1000,
  tag: 'severing-dash',
  tags: ['physical', 'attack'],
  canCrit: true,
  effects: [{ kind: 'damage', school: 'physical', coefficient: 1.6 }],
}

/** Summoned by the Warden. Rank-0 numbers match 15% HP, 75% defense, and 70% Power of a rank-0 Warden. */
export const bladeEcho: EnemyDef = {
  id: 'blade-echo',
  name: 'Blade Echo',
  level: 20,
  // The Sundered Sovereign summons it at level 40 (Step 14.7), the Pale Regent at level 50 (Step 15.6), the Lightless Queen at level 60 (Step 16.4), the Last Arbiter at level 70 (Step 17.4).
  levelMin: 20,
  levelMax: 70,
  archetype: 'standard',
  school: 'physical',
  filler: { school: 'physical', coefficient: 1 },
  overrides: {
    maxHp: 576,
    power: 25,
    armor: 51,
    resistance: 51,
    actionTime: 1.65,
  },
  skills: [severingDash],
}

const wardEchoWard: EnemySkillDef = {
  id: 'ward-echo-ward',
  name: 'Ward',
  coefficient: 0,
  school: 'magical',
  cooldownSeconds: 8,
  tag: 'ward',
  tags: ['defense'],
  canCrit: false,
  allyTarget: 'lowestBarrier',
  effects: [{ kind: 'barrier', source: 'anchorMaxHp', coefficient: 0.05, durationSeconds: 8 }],
}

const wardEchoMend: EnemySkillDef = {
  id: 'ward-echo-mend',
  name: 'Mend',
  coefficient: 0,
  school: 'magical',
  cooldownSeconds: 10,
  tag: 'mend',
  tags: ['healing'],
  canCrit: false,
  allyTarget: 'woundedLowestHpPercent',
  effects: [{ kind: 'heal', maxHpFraction: 0.03, healingCoefficient: 0, maxHpOf: 'anchor' }],
}

const riftBolt: EnemySkillDef = {
  id: 'rift-bolt',
  name: 'Rift Bolt',
  coefficient: 0.7,
  school: 'magical',
  cooldownSeconds: 0,
  tag: 'rift-bolt',
  tags: ['magical', 'attack'],
  canCrit: false,
  effects: [{ kind: 'damage', school: 'magical', coefficient: 0.7 }],
}

/** Summoned by the Warden. Ward and Mend use the Warden's rank-adjusted maximum HP. */
export const wardEcho: EnemyDef = {
  id: 'ward-echo',
  name: 'Ward Echo',
  level: 20,
  archetype: 'standard',
  school: 'magical',
  filler: { school: 'magical', coefficient: 1 },
  overrides: {
    maxHp: 576,
    power: 18,
    armor: 51,
    resistance: 51,
    actionTime: 2.2,
  },
  skills: [wardEchoWard, wardEchoMend, riftBolt],
}

const leechBite: EnemySkillDef = {
  id: 'leech-bite',
  name: 'Leech Bite',
  coefficient: 0.8,
  school: 'physical',
  cooldownSeconds: 4,
  tag: 'leech-bite',
  tags: ['physical', 'attack'],
  canCrit: false,
  effects: [
    { kind: 'damage', school: 'physical', coefficient: 0.8 },
    { kind: 'applyStatus', statusId: 'bleed', baseChance: 0.5, coefficient: 0.1, power: 'physical' },
  ],
}

/** Levels 17-20. Swarm, in groups of 3. Regenerates 2% maximum HP per second (twice the trait's base rate). Drops 2 hide. */
export const mireLeech: EnemyDef = {
  id: 'mire-leech',
  name: 'Mire Leech',
  level: 17,
  levelMin: 17,
  levelMax: 20,
  archetype: 'swarm',
  school: 'physical',
  filler: { school: 'physical' },
  traitIds: [REGENERATION_TRAIT],
  regenMultiplier: 2,
  skills: [leechBite],
  drop: { materialId: 'hide', baseQuantity: 2 },
}

const pilfer: EnemySkillDef = {
  id: 'pilfer',
  name: 'Pilfer',
  coefficient: 0.9,
  school: 'physical',
  cooldownSeconds: 5,
  tag: 'pilfer',
  tags: ['physical', 'attack'],
  canCrit: false,
  effects: [
    { kind: 'damage', school: 'physical', coefficient: 0.9 },
    { kind: 'stealSupply', chance: 0.35 },
  ],
}

/** Levels 17-21. Standard. Pilfer, then Guard, as the Deserter does. Drops 4 scrap. */
export const causewayRaider: EnemyDef = {
  id: 'causeway-raider',
  name: 'Causeway Raider',
  level: 17,
  levelMin: 17,
  levelMax: 21,
  archetype: 'standard',
  school: 'physical',
  filler: { school: 'physical' },
  skills: [pilfer, guard],
  drop: { materialId: 'scrap', baseQuantity: 4 },
}

const undertow: EnemySkillDef = {
  id: 'undertow',
  name: 'Undertow',
  coefficient: 2,
  school: 'physical',
  cooldownSeconds: 9,
  telegraphMs: 2200,
  tag: 'undertow',
  tags: ['physical', 'attack'],
  canCrit: false,
  interruptMaxHpFraction: 0.25,
  effects: [
    { kind: 'damage', school: 'physical', coefficient: 2 },
    { kind: 'applyStatus', statusId: 'chill', baseChance: 1 },
    { kind: 'applyStatus', statusId: 'chill', baseChance: 1 },
  ],
}

/** Levels 18-22. Tank with 1.75x Armor like the Sentry. Shield Wall is listed first. Drops 4 riftglass. */
export const drownedBulwark: EnemyDef = {
  id: 'drowned-bulwark',
  name: 'Drowned Bulwark',
  level: 18,
  levelMin: 18,
  levelMax: 22,
  archetype: 'tank',
  school: 'physical',
  filler: { school: 'physical' },
  overrides: { armorMultiplier: 1.75, resistanceMultiplier: 1 },
  skills: [shieldWall, undertow],
  drop: { materialId: 'riftglass', baseQuantity: 4 },
}

/**
 * The late elites' enrage (Step 13.5 part 8a): the Fractured Warden's per-stack numbers (every 3 s up to 10 stacks,
 * x1.1 Power, x0.95 Armor and Resistance, x1.05 action speed), starting `startMs` after the fight begins.
 */
function eliteEnrage(startMs: number): TimePressureDef {
  return { startMs, intervalMs: 3000, maxStacks: 10, power: 1.1, defense: 0.95, actionSpeed: 1.05 }
}

const breakerWave: EnemySkillDef = {
  id: 'breaker-wave',
  name: 'Breaker Wave',
  coefficient: 3,
  school: 'physical',
  cooldownSeconds: 10,
  telegraphMs: 2500,
  tag: 'breaker-wave',
  tags: ['physical', 'attack'],
  canCrit: true,
  interruptMaxHpFraction: 0.05,
  effects: [{ kind: 'damage', school: 'physical', coefficient: 3 }],
}

const summonMireLeeches: EnemySkillDef = {
  id: 'summon-mire-leeches',
  name: 'Summon Mire Leeches',
  coefficient: 0,
  school: 'physical',
  cooldownSeconds: 0,
  telegraphMs: 2000,
  tag: 'summon-leeches',
  tags: ['summon'],
  canCrit: false,
  trigger: 'hp',
  hpFraction: 0.35,
  effects: [
    { kind: 'summon', enemyId: 'mire-leech', level: 18 },
    { kind: 'summon', enemyId: 'mire-leech', level: 18 },
  ],
}

/**
 * Level 22 elite tank. Ebb is the Guard stance and Flood is the Assault stance (the stance trait keeps its
 * sim names). HP 4,000 (Step 13.5 part 5B; the first version was 3,600, about the Echo Knight x 1.12).
 */
export const tideboundColossus: EnemyDef = {
  id: 'tidebound-colossus',
  name: 'Tidebound Colossus',
  level: 22,
  archetype: 'tank',
  elite: true,
  school: 'physical',
  filler: { school: 'physical' },
  overrides: { maxHp: 4000, power: 35, consistency: 25, actionTime: 2.2 },
  timePressure: eliteEnrage(140_000),
  traitIds: [STANCE_TRAIT, HP_SUMMON_TRAIT],
  skills: [breakerWave, summonMireLeeches],
  drop: { materialId: 'riftglass', baseQuantity: 10 },
}

const shadeCut: EnemySkillDef = {
  id: 'shade-cut',
  name: 'Shade Cut',
  coefficient: 1,
  school: 'physical',
  cooldownSeconds: 4,
  tag: 'shade-cut',
  tags: ['physical', 'attack'],
  canCrit: false,
  effects: [
    { kind: 'damage', school: 'physical', coefficient: 1 },
    { kind: 'applyStatus', statusId: 'bleed', baseChance: 0.4, coefficient: 0.1, power: 'physical' },
  ],
}

/** Levels 22-26. Skirmisher. Shade Cut bleeds. Drops 3 shard. */
export const riftShade: EnemyDef = {
  id: 'rift-shade',
  name: 'Rift Shade',
  level: 22,
  levelMin: 22,
  levelMax: 26,
  archetype: 'skirmisher',
  school: 'physical',
  filler: { school: 'physical' },
  skills: [shadeCut],
  drop: { materialId: 'shard', baseQuantity: 3 },
}

const channelerMend: EnemySkillDef = {
  id: 'channeler-mend',
  name: 'Channel',
  coefficient: 0,
  school: 'magical',
  cooldownSeconds: 10,
  tag: 'mend',
  tags: ['healing'],
  canCrit: false,
  allyTarget: 'woundedLowestHpPercent',
  effects: [{ kind: 'heal', maxHpFraction: 0.06, healingCoefficient: 0 }],
}

const channelerBolt: EnemySkillDef = {
  id: 'channeler-bolt',
  name: 'Rift Bolt',
  coefficient: 0.9,
  school: 'magical',
  cooldownSeconds: 0,
  tag: 'rift-bolt',
  tags: ['magical', 'attack'],
  canCrit: false,
  effects: [{ kind: 'damage', school: 'magical', coefficient: 0.9 }],
}

/** Levels 22-27. Support. Heals an ally for 6% of its maximum HP every 10 s, then Rift Bolt. Drops 3 riftglass. */
export const hollowChanneler: EnemyDef = {
  id: 'hollow-channeler',
  name: 'Hollow Channeler',
  level: 22,
  levelMin: 22,
  levelMax: 27,
  archetype: 'support',
  school: 'magical',
  filler: { school: 'magical' },
  overrides: { armorMultiplier: 0.5, resistanceMultiplier: 1.5 },
  skills: [channelerMend, channelerBolt],
  drop: { materialId: 'riftglass', baseQuantity: 3 },
}

const riftCleave: EnemySkillDef = {
  id: 'rift-cleave',
  name: 'Rift Cleave',
  coefficient: 2.4,
  school: 'physical',
  cooldownSeconds: 10,
  telegraphMs: 1800,
  tag: 'rift-cleave',
  tags: ['physical', 'attack'],
  canCrit: false,
  interruptMaxHpFraction: 0.25,
  effects: [{ kind: 'damage', school: 'physical', coefficient: 2.4 }],
}

/** Levels 23-28. Burst. Rift Cleave is a 1.8 s interruptible wind-up. Drops 3 duskiron. */
export const riftbornBrute: EnemyDef = {
  id: 'riftborn-brute',
  name: 'Riftborn Brute',
  level: 23,
  levelMin: 23,
  levelMax: 28,
  archetype: 'burst',
  school: 'physical',
  filler: { school: 'physical' },
  skills: [riftCleave],
  drop: { materialId: 'duskiron', baseQuantity: 3 },
}

const riftSurge: EnemySkillDef = {
  id: 'rift-surge',
  name: 'Rift Surge',
  coefficient: 4,
  school: 'magical',
  cooldownSeconds: 9,
  telegraphMs: 2500,
  tag: 'rift-surge',
  tags: ['magical', 'attack'],
  canCrit: true,
  dodgedDamageFraction: 0.6,
  effects: [{ kind: 'damage', school: 'magical', coefficient: 4 }],
}

/**
 * Level 26 elite burst. Rift Surge cannot be interrupted; a readied dodge (Fade Back) takes only 40% of it (dodgedDamageFraction 0.6, no statuses). Reaver Strike (the 100% filler) fills ordinary actions.
 * Guard and assault stances as the Echo Knight. No summons. Drops 10 duskiron.
 */
export const hollowmawReaver: EnemyDef = {
  id: 'hollowmaw-reaver',
  name: 'Hollowmaw Reaver',
  level: 26,
  archetype: 'burst',
  elite: true,
  school: 'physical',
  filler: { school: 'physical', coefficient: 1 },
  overrides: { maxHp: 4400, power: 65, consistency: 25 },
  timePressure: eliteEnrage(90_000),
  traitIds: [STANCE_TRAIT],
  skills: [riftSurge],
  drop: { materialId: 'duskiron', baseQuantity: 10 },
}

const emberSpit: EnemySkillDef = {
  id: 'ember-spit',
  name: 'Ember Spit',
  coefficient: 0.8,
  school: 'magical',
  cooldownSeconds: 4,
  tag: 'ember-spit',
  tags: ['magical', 'attack'],
  canCrit: false,
  effects: [
    { kind: 'damage', school: 'magical', coefficient: 0.8 },
    { kind: 'applyStatus', statusId: 'burn', baseChance: 0.6, coefficient: 0.12, power: 'magical' },
  ],
}

/** Levels 28-32. Swarm, in groups of 3. Ember Spit burns. Drops 2 duskiron. */
export const cinderImp: EnemyDef = {
  id: 'cinder-imp',
  name: 'Cinder Imp',
  level: 28,
  levelMin: 28,
  levelMax: 32,
  archetype: 'swarm',
  school: 'magical',
  filler: { school: 'magical' },
  overrides: { xpMultiplier: 0.88 },
  skills: [emberSpit],
  drop: { materialId: 'duskiron', baseQuantity: 2 },
}

const magmaSlam: EnemySkillDef = {
  id: 'magma-slam',
  name: 'Magma Slam',
  coefficient: 2.2,
  school: 'physical',
  cooldownSeconds: 10,
  telegraphMs: 2000,
  tag: 'magma-slam',
  tags: ['physical', 'attack'],
  canCrit: false,
  interruptMaxHpFraction: 0.25,
  effects: [
    { kind: 'damage', school: 'physical', coefficient: 2.2 },
    { kind: 'applyStatus', statusId: 'burn', baseChance: 1, coefficient: 0.12, power: 'magical' },
    { kind: 'applyStatus', statusId: 'burn', baseChance: 1, coefficient: 0.12, power: 'magical' },
  ],
}

/** Levels 29-34. Standard (not a Tank). Magma Slam is a 2.0 s interruptible wind-up that applies Burn twice. Drops 4 cinderite. */
export const slagGolem: EnemyDef = {
  id: 'slag-golem',
  name: 'Slag Golem',
  level: 29,
  levelMin: 29,
  levelMax: 34,
  archetype: 'standard',
  school: 'physical',
  filler: { school: 'physical' },
  overrides: { xpMultiplier: 2.2 },
  skills: [magmaSlam],
  drop: { materialId: 'cinderite', baseQuantity: 4 },
}

const kindle: EnemySkillDef = {
  id: 'kindle',
  name: 'Kindle',
  coefficient: 0,
  school: 'magical',
  cooldownSeconds: 8,
  tag: 'ward',
  tags: ['defense'],
  canCrit: false,
  allyTarget: 'lowestBarrier',
  effects: [{ kind: 'barrier', source: 'magical', coefficient: 1, durationSeconds: 8 }],
}

const fireBolt: EnemySkillDef = {
  id: 'fire-bolt',
  name: 'Fire Bolt',
  coefficient: 0.9,
  school: 'magical',
  cooldownSeconds: 0,
  tag: 'fire-bolt',
  tags: ['magical', 'attack'],
  canCrit: false,
  effects: [
    { kind: 'damage', school: 'magical', coefficient: 0.9 },
    { kind: 'applyStatus', statusId: 'burn', baseChance: 0.5, coefficient: 0.12, power: 'magical' },
  ],
}

/** Levels 28-33. Support defense is replaced by 0.5x Armor and 1.5x Resistance. Kindle shields an ally, then Fire Bolt burns. Drops 3 cinderite. */
export const pyreAcolyte: EnemyDef = {
  id: 'pyre-acolyte',
  name: 'Pyre Acolyte',
  level: 28,
  levelMin: 28,
  levelMax: 33,
  archetype: 'support',
  school: 'magical',
  filler: { school: 'magical' },
  overrides: { armorMultiplier: 0.5, resistanceMultiplier: 1.5, xpMultiplier: 2.2 },
  skills: [kindle, fireBolt],
  drop: { materialId: 'cinderite', baseQuantity: 3 },
}

const searingBrand: EnemySkillDef = {
  id: 'searing-brand',
  name: 'Searing Brand',
  coefficient: 1.1,
  school: 'physical',
  cooldownSeconds: 6,
  tag: 'searing-brand',
  tags: ['physical', 'attack'],
  canCrit: false,
  effects: [
    { kind: 'damage', school: 'physical', coefficient: 1.1 },
    { kind: 'applyStatus', statusId: 'burn', baseChance: 0.75, coefficient: 0.15, power: 'magical' },
  ],
}

const pyreWave: EnemySkillDef = {
  id: 'pyre-wave',
  name: 'Pyre Wave',
  coefficient: 2.6,
  school: 'magical',
  cooldownSeconds: 10,
  telegraphMs: 2500,
  tag: 'pyre-wave',
  tags: ['magical', 'attack'],
  canCrit: true,
  interruptMaxHpFraction: 0.05,
  effects: [
    { kind: 'damage', school: 'magical', coefficient: 2.6 },
    { kind: 'applyStatus', statusId: 'burn', baseChance: 1, coefficient: 0.15, power: 'magical' },
    { kind: 'applyStatus', statusId: 'burn', baseChance: 1, coefficient: 0.15, power: 'magical' },
  ],
}

const summonCinderImps: EnemySkillDef = {
  id: 'summon-cinder-imps',
  name: 'Summon Cinder Imps',
  coefficient: 0,
  school: 'physical',
  cooldownSeconds: 0,
  telegraphMs: 2000,
  tag: 'summon-imps',
  tags: ['summon'],
  canCrit: false,
  trigger: 'hp',
  hpFraction: 0.4,
  effects: [
    { kind: 'summon', enemyId: 'cinder-imp', level: 28 },
    { kind: 'summon', enemyId: 'cinder-imp', level: 28 },
  ],
}

/**
 * Level 32 standard elite. Searing Brand burns, Pyre Wave is a 2.5 s wind-up that can be interrupted by a small
 * hit (5%). At 40% HP it summons 2 Cinder Imps. No stance. Late enrage. Drops 10 cinderite.
 */
export const emberwroughtTyrant: EnemyDef = {
  id: 'emberwrought-tyrant',
  name: 'Emberwrought Tyrant',
  level: 32,
  archetype: 'standard',
  elite: true,
  school: 'physical',
  filler: { school: 'physical' },
  overrides: { maxHp: 5400, power: 68, consistency: 25, actionTime: 2.2 },
  timePressure: eliteEnrage(100_000),
  traitIds: [HP_SUMMON_TRAIT],
  skills: [searingBrand, pyreWave, summonCinderImps],
  drop: { materialId: 'cinderite', baseQuantity: 10 },
}

const serratedRake: EnemySkillDef = {
  id: 'serrated-rake',
  name: 'Serrated Rake',
  coefficient: 0.9,
  school: 'physical',
  cooldownSeconds: 4,
  tag: 'serrated-rake',
  tags: ['physical', 'attack'],
  canCrit: false,
  effects: [
    { kind: 'damage', school: 'physical', coefficient: 0.9 },
    { kind: 'applyStatus', statusId: 'bleed', baseChance: 0.6, coefficient: 0.30, power: 'physical' },
  ],
}

/** Levels 34-38. Skirmisher, in pairs. Serrated Rake bleeds. Drops 2 cinderite. */
export const barbedStalker: EnemyDef = {
  id: 'barbed-stalker',
  name: 'Barbed Stalker',
  level: 34,
  levelMin: 34,
  levelMax: 38,
  archetype: 'skirmisher',
  school: 'physical',
  filler: { school: 'physical' },
  overrides: { xpMultiplier: 2.9 },
  skills: [serratedRake],
  drop: { materialId: 'cinderite', baseQuantity: 2 },
}

const causticSpray: EnemySkillDef = {
  id: 'caustic-spray',
  name: 'Caustic Spray',
  coefficient: 2,
  school: 'physical',
  cooldownSeconds: 10,
  telegraphMs: 2000,
  tag: 'caustic-spray',
  tags: ['physical', 'attack'],
  canCrit: false,
  interruptMaxHpFraction: 0.25,
  effects: [
    { kind: 'damage', school: 'physical', coefficient: 2 },
    { kind: 'applyStatus', statusId: 'poison', baseChance: 1, coefficient: 0.12, power: 'physical' },
    { kind: 'applyStatus', statusId: 'poison', baseChance: 1, coefficient: 0.12, power: 'physical' },
  ],
}

/** Levels 35-40. Standard. Caustic Spray is a 2.0 s interruptible wind-up that poisons twice. Drops 4 bloodstone. */
export const venomhideCrawler: EnemyDef = {
  id: 'venomhide-crawler',
  name: 'Venomhide Crawler',
  level: 35,
  levelMin: 35,
  levelMax: 40,
  archetype: 'standard',
  school: 'physical',
  filler: { school: 'physical' },
  overrides: { xpMultiplier: 3.4 },
  skills: [causticSpray],
  drop: { materialId: 'bloodstone', baseQuantity: 4 },
}

const brambleWard: EnemySkillDef = {
  id: 'bramble-ward',
  name: 'Bramble Ward',
  coefficient: 0,
  school: 'magical',
  cooldownSeconds: 8,
  tag: 'ward',
  tags: ['defense'],
  canCrit: false,
  allyTarget: 'lowestBarrier',
  effects: [{ kind: 'barrier', source: 'magical', coefficient: 1, durationSeconds: 8 }],
}

const thornLash: EnemySkillDef = {
  id: 'thorn-lash',
  name: 'Thorn Lash',
  coefficient: 0.9,
  school: 'physical',
  cooldownSeconds: 0,
  tag: 'thorn-lash',
  tags: ['physical', 'attack'],
  canCrit: false,
  effects: [
    { kind: 'damage', school: 'physical', coefficient: 0.9 },
    { kind: 'applyStatus', statusId: 'bleed', baseChance: 0.5, coefficient: 0.12, power: 'physical' },
  ],
}

/** Levels 34-39. Support defense is replaced by 1.5x Armor and 0.5x Resistance. Bramble Ward shields an ally, then Thorn Lash bleeds. Drops 3 bloodstone. */
export const thornwitch: EnemyDef = {
  id: 'thornwitch',
  name: 'Thornwitch',
  level: 34,
  levelMin: 34,
  levelMax: 39,
  archetype: 'support',
  school: 'physical',
  filler: { school: 'physical' },
  overrides: { armorMultiplier: 1.5, resistanceMultiplier: 0.5, xpMultiplier: 3.4 },
  skills: [brambleWard, thornLash],
  drop: { materialId: 'bloodstone', baseQuantity: 3 },
}

const hemorrhageLash: EnemySkillDef = {
  id: 'hemorrhage-lash',
  name: 'Hemorrhage Lash',
  coefficient: 1.1,
  school: 'physical',
  cooldownSeconds: 6,
  tag: 'hemorrhage-lash',
  tags: ['physical', 'attack'],
  canCrit: false,
  effects: [
    { kind: 'damage', school: 'physical', coefficient: 1.1 },
    { kind: 'applyStatus', statusId: 'bleed', baseChance: 0.75, coefficient: 0.10, power: 'physical' },
  ],
}

const venomBurst: EnemySkillDef = {
  id: 'venom-burst',
  name: 'Venom Burst',
  coefficient: 2.6,
  school: 'physical',
  cooldownSeconds: 10,
  telegraphMs: 2500,
  tag: 'venom-burst',
  tags: ['physical', 'attack'],
  canCrit: true,
  interruptMaxHpFraction: 0.043,
  effects: [
    { kind: 'damage', school: 'physical', coefficient: 2.6 },
    { kind: 'applyStatus', statusId: 'poison', baseChance: 1, coefficient: 0.30, power: 'physical' },
    { kind: 'applyStatus', statusId: 'poison', baseChance: 1, coefficient: 0.30, power: 'physical' },
    { kind: 'applyStatus', statusId: 'poison', baseChance: 1, coefficient: 0.30, power: 'physical' },
    { kind: 'applyStatus', statusId: 'poison', baseChance: 1, coefficient: 0.30, power: 'physical' },
    { kind: 'applyStatus', statusId: 'poison', baseChance: 1, coefficient: 0.30, power: 'physical' },
  ],
}

const summonBarbedStalkers: EnemySkillDef = {
  id: 'summon-barbed-stalkers',
  name: 'Summon Barbed Stalkers',
  coefficient: 0,
  school: 'physical',
  cooldownSeconds: 0,
  telegraphMs: 2000,
  tag: 'summon-stalkers',
  tags: ['summon'],
  canCrit: false,
  trigger: 'hp',
  hpFraction: 0.5,
  effects: [
    { kind: 'summon', enemyId: 'barbed-stalker', level: 35 },
    { kind: 'summon', enemyId: 'barbed-stalker', level: 35 },
  ],
}

/**
 * Level 38 standard elite. Hemorrhage Lash bleeds, Venom Burst is a 2.5 s wind-up that poisons five times (the stack cap) and
 * can be interrupted by a small hit (4.3%). At 50% HP it summons 2 level-35 Barbed Stalkers. No stance. Late enrage (90 s).
 * Drops 10 bloodstone. Numbers tuned in Step 14.5 part 9, GAME_DESIGN "Fifth zone", and retuned in Step 16.7.
 */
export const briarMatriarch: EnemyDef = {
  id: 'briar-matriarch',
  name: 'Briar Matriarch',
  level: 38,
  archetype: 'standard',
  elite: true,
  school: 'physical',
  filler: { school: 'physical' },
  overrides: { maxHp: 6800, power: 74, consistency: 25, actionTime: 2.2 },
  timePressure: eliteEnrage(90_000),
  traitIds: [HP_SUMMON_TRAIT],
  skills: [hemorrhageLash, venomBurst, summonBarbedStalkers],
  drop: { materialId: 'bloodstone', baseQuantity: 10 },
}

const breakingVerdict: EnemySkillDef = {
  id: 'breaking-verdict',
  name: 'Breaking Verdict',
  coefficient: 2.2,
  school: 'physical',
  cooldownSeconds: 8,
  telegraphMs: 2000,
  tag: 'breaking-verdict',
  tags: ['physical', 'attack'],
  canCrit: true,
  effects: [{ kind: 'damage', school: 'physical', coefficient: 2.2 }],
}

const sunderedMantle: EnemySkillDef = {
  id: 'sundered-mantle',
  name: 'Sundered Mantle',
  coefficient: 0,
  school: 'physical',
  cooldownSeconds: 10,
  tag: 'sundered-mantle',
  tags: ['defense'],
  canCrit: false,
  phases: [1],
  effects: [{ kind: 'defenseBonus', multiplier: 1.5, durationSeconds: 4 }],
}

const breachLance: EnemySkillDef = {
  id: 'breach-lance',
  name: 'Breach Lance',
  coefficient: 1.5,
  school: 'magical',
  cooldownSeconds: 7,
  telegraphMs: 1500,
  tag: 'breach-lance',
  tags: ['magical', 'attack'],
  canCrit: false,
  phases: [2],
  effects: [{ kind: 'damage', school: 'magical', coefficient: 1.5 }],
}

const breachPulse: EnemySkillDef = {
  id: 'breach-pulse',
  name: 'Breach Pulse',
  coefficient: 1.2,
  school: 'magical',
  cooldownSeconds: 6,
  telegraphMs: 1500,
  tag: 'breach-pulse',
  tags: ['magical', 'attack'],
  canCrit: false,
  phases: [3],
  effects: [
    { kind: 'damage', school: 'magical', coefficient: 1.2 },
    { kind: 'applyStatus', statusId: 'chill', baseChance: 1 },
  ],
}

/** The Court of Echoes: one Blade Echo at level 40, built from the Sovereign's stats with the Warden's fractions. */
const summonSovereignCourt: EnemySkillDef = {
  id: 'summon-sovereign-court',
  name: 'Call the Court',
  coefficient: 0,
  school: 'physical',
  cooldownSeconds: 0,
  tag: 'summon-court',
  tags: ['summon'],
  canCrit: false,
  trigger: 'phase',
  phase: 2,
  effects: [
    {
      kind: 'summon',
      enemyId: 'blade-echo',
      level: 40,
      fromSummoner: {
        hpFraction: 0.15,
        armorFraction: 0.75,
        resistanceFraction: 0.75,
        powerFraction: 0.7,
        actionTime: 1.65,
      },
    },
  ],
}

/**
 * Level 40 Frontier capstone boss (Step 14.7), without Echo ranks. Sovereign Strike is the 100% Physical filler. Phase 3's
 * pressure is its only enrage. Drops 12 bloodstone. Numbers in GAME_DESIGN "Frontier capstone".
 */
export const sunderedSovereign: EnemyDef = {
  id: 'sundered-sovereign',
  name: 'Sundered Sovereign',
  level: 40,
  archetype: 'standard',
  boss: true,
  echoRank: true,
  echoGrowth: 1.36,
  school: 'physical',
  filler: { school: 'physical', coefficient: 1 },
  overrides: {
    hpMultiplier: 9.25,
    powerMultiplier: 1.6,
    armorMultiplier: 2,
    resistanceMultiplier: 0.5,
    accuracy: 60,
    evasion: 35,
    consistency: 50,
    actionTime: 2.2,
  },
  traitIds: [BOSS_PHASES_TRAIT],
  phases: [
    { phase: 1, name: 'Crowned' },
    { phase: 2, name: 'Court of Echoes', atOrBelowHpFraction: 0.7 },
    {
      phase: 3,
      name: 'Unbound',
      atOrBelowHpFraction: 0.35,
      pressureIntervalMs: 3000,
      pressureMaxStacks: 10,
      pressurePower: 1.1,
      pressureDefense: 0.95,
      pressureActionSpeed: 1.05,
    },
  ],
  skills: [breakingVerdict, sunderedMantle, breachLance, breachPulse, summonSovereignCourt],
  drop: { materialId: 'bloodstone', baseQuantity: 12 },
}

const frostbite: EnemySkillDef = {
  id: 'frostbite',
  name: 'Frostbite',
  coefficient: 0.9,
  school: 'physical',
  cooldownSeconds: 4,
  tag: 'frostbite',
  tags: ['physical', 'attack'],
  canCrit: false,
  effects: [
    { kind: 'damage', school: 'physical', coefficient: 0.9 },
    { kind: 'applyStatus', statusId: 'chill', baseChance: 0.5 },
  ],
}

/** Levels 40-44. Skirmisher, in pairs, with the pack hunter trait. Frostbite chills. Drops 2 rimesteel. */
export const rimeHound: EnemyDef = {
  id: 'rime-hound',
  name: 'Rime Hound',
  level: 40,
  levelMin: 40,
  levelMax: 44,
  archetype: 'skirmisher',
  school: 'physical',
  filler: { school: 'physical' },
  overrides: { xpMultiplier: 2.8 },
  traitIds: [PACK_HUNTER_TRAIT],
  skills: [frostbite],
  drop: { materialId: 'rimesteel', baseQuantity: 2 },
}

const glacierSlam: EnemySkillDef = {
  id: 'glacier-slam',
  name: 'Glacier Slam',
  coefficient: 2,
  school: 'physical',
  cooldownSeconds: 10,
  telegraphMs: 2000,
  tag: 'glacier-slam',
  tags: ['physical', 'attack'],
  canCrit: false,
  interruptMaxHpFraction: 0.2,
  effects: [
    { kind: 'damage', school: 'physical', coefficient: 2 },
    { kind: 'applyStatus', statusId: 'stun', baseChance: 0.6 },
  ],
}

/** Levels 41-44. Standard with guard and assault stances. Glacier Slam is a 2.0 s interruptible wind-up that can stun. Drops 4 rimesteel. */
export const frostboundSentinel: EnemyDef = {
  id: 'frostbound-sentinel',
  name: 'Frostbound Sentinel',
  level: 41,
  levelMin: 41,
  levelMax: 44,
  archetype: 'standard',
  school: 'physical',
  filler: { school: 'physical' },
  overrides: { xpMultiplier: 2.8 },
  traitIds: [STANCE_TRAIT],
  skills: [glacierSlam],
  drop: { materialId: 'rimesteel', baseQuantity: 4 },
}

const rimeWard: EnemySkillDef = {
  id: 'rime-ward',
  name: 'Rime Ward',
  coefficient: 0,
  school: 'magical',
  cooldownSeconds: 8,
  tag: 'ward',
  tags: ['defense'],
  canCrit: false,
  allyTarget: 'lowestBarrier',
  effects: [{ kind: 'barrier', source: 'magical', coefficient: 1, durationSeconds: 8 }],
}

const frostBolt: EnemySkillDef = {
  id: 'frost-bolt',
  name: 'Frost Bolt',
  coefficient: 1,
  school: 'magical',
  cooldownSeconds: 0,
  tag: 'frost-bolt',
  tags: ['magical', 'attack'],
  canCrit: false,
  effects: [
    { kind: 'damage', school: 'magical', coefficient: 1 },
    { kind: 'applyStatus', statusId: 'chill', baseChance: 0.5 },
  ],
}

/** Levels 40-47 (Frostfall Pass and Shiverglass Mere). Support defense is replaced by 0.5x Armor and 1.5x Resistance. Rime Ward shields an ally, then Frost Bolt chills. Drops 3 rimesteel. */
export const rimecaller: EnemyDef = {
  id: 'rimecaller',
  name: 'Rimecaller',
  level: 40,
  levelMin: 40,
  levelMax: 47,
  archetype: 'support',
  school: 'magical',
  filler: { school: 'magical' },
  overrides: { armorMultiplier: 0.5, resistanceMultiplier: 1.5, xpMultiplier: 2.8 },
  skills: [rimeWard, frostBolt],
  drop: { materialId: 'rimesteel', baseQuantity: 3 },
}

const rimefangRend: EnemySkillDef = {
  id: 'rimefang-rend',
  name: 'Rend',
  coefficient: 1.2,
  school: 'physical',
  cooldownSeconds: 6,
  telegraphMs: 1500,
  tag: 'rimefang-rend',
  tags: ['physical', 'attack'],
  canCrit: false,
  sidestepDamageFraction: 0.5,
  effects: [
    { kind: 'damage', school: 'physical', coefficient: 1.2 },
    { kind: 'applyStatus', statusId: 'chill', baseChance: 0.78 },
  ],
}

const howl: EnemySkillDef = {
  id: 'howl',
  name: 'Howl',
  coefficient: 1,
  school: 'magical',
  cooldownSeconds: 10,
  telegraphMs: 2000,
  tag: 'howl',
  tags: ['magical', 'attack'],
  canCrit: false,
  interruptMaxHpFraction: 0.05,
  effects: [
    { kind: 'damage', school: 'magical', coefficient: 1 },
    { kind: 'applyStatus', statusId: 'chill', baseChance: 0.78 },
    { kind: 'applyStatus', statusId: 'chill', baseChance: 0.78 },
    { kind: 'applyStatus', statusId: 'chill', baseChance: 0.78 },
  ],
}

const summonRimeHounds: EnemySkillDef = {
  id: 'summon-rime-hounds',
  name: 'Summon Rime Hounds',
  coefficient: 0,
  school: 'physical',
  cooldownSeconds: 0,
  telegraphMs: 2000,
  tag: 'summon-hounds',
  tags: ['summon'],
  canCrit: false,
  trigger: 'hp',
  hpFraction: 0.4,
  effects: [
    { kind: 'summon', enemyId: 'rime-hound', level: 43 },
    { kind: 'summon', enemyId: 'rime-hound', level: 43 },
  ],
}

/**
 * Level 43 standard elite, the Frostfall Pass (Step 15.3). Rend is a 1.5 s telegraphed heavy hit (not interruptible) that may chill and that an Evasion buff sidesteps
 * (half damage, Step 15.8); Howl is a 2.0 s wind-up with three chill chances that can be interrupted by a small hit (5%). At 40% HP it summons 2 level-43 Rime Hounds. No stance. Late enrage. Drops 10 rimesteel.
 * Numbers in GAME_DESIGN "Second region: The Pale Reach".
 */
export const rimefangAlpha: EnemyDef = {
  id: 'rimefang-alpha',
  name: 'Rimefang Alpha',
  level: 43,
  archetype: 'standard',
  elite: true,
  school: 'physical',
  filler: { school: 'physical' },
  overrides: { maxHp: 8000, power: 135, consistency: 25, actionTime: 2.2 },
  timePressure: eliteEnrage(120_000),
  traitIds: [HP_SUMMON_TRAIT],
  skills: [rimefangRend, howl, summonRimeHounds],
  drop: { materialId: 'rimesteel', baseQuantity: 10 },
}

const glassBurst: EnemySkillDef = {
  id: 'glass-burst',
  name: 'Glass Burst',
  coefficient: 0.6,
  school: 'magical',
  cooldownSeconds: 0,
  telegraphMs: 1000,
  tag: 'glass-burst',
  tags: ['fracture-burst', 'magical'],
  canCrit: false,
  trigger: 'death',
  effects: [
    { kind: 'damage', school: 'magical', coefficient: 0.6 },
    { kind: 'applyStatus', statusId: 'chill', baseChance: 0.5 },
  ],
}

/** Levels 43-47. Swarm with a magical filler. Glass Burst fires on death and can chill. Drops 1 rimesteel. */
export const shiverglassWisp: EnemyDef = {
  id: 'shiverglass-wisp',
  name: 'Shiverglass Wisp',
  level: 43,
  levelMin: 43,
  levelMax: 47,
  archetype: 'swarm',
  school: 'magical',
  filler: { school: 'magical' },
  overrides: { xpMultiplier: 2.8 },
  traitIds: [FRACTURE_BURST_TRAIT],
  skills: [glassBurst],
  drop: { materialId: 'rimesteel', baseQuantity: 1 },
}

const shatterRay: EnemySkillDef = {
  id: 'shatter-ray',
  name: 'Shatter Ray',
  coefficient: 1.8,
  school: 'magical',
  cooldownSeconds: 9,
  telegraphMs: 2000,
  tag: 'shatter-ray',
  tags: ['magical', 'attack'],
  canCrit: false,
  effects: [
    { kind: 'damage', school: 'magical', coefficient: 1.8 },
    { kind: 'applyStatus', statusId: 'expose', baseChance: 1, resistanceMagnitude: 0.2 },
  ],
}

/** Levels 43-47. Skirmisher with a magical filler. Shatter Ray is a 2.0 s wind-up that exposes Resistance. Drops 3 rimesteel. */
export const mirrorShade: EnemyDef = {
  id: 'mirror-shade',
  name: 'Mirror Shade',
  level: 43,
  levelMin: 43,
  levelMax: 47,
  archetype: 'skirmisher',
  school: 'magical',
  filler: { school: 'magical' },
  overrides: { xpMultiplier: 2.8 },
  skills: [shatterRay],
  drop: { materialId: 'rimesteel', baseQuantity: 3 },
}

const shatterstorm: EnemySkillDef = {
  id: 'shatterstorm',
  name: 'Shatterstorm',
  coefficient: 2.8,
  school: 'magical',
  cooldownSeconds: 7,
  telegraphMs: 3000,
  tag: 'shatterstorm',
  tags: ['magical', 'attack'],
  canCrit: false,
  interruptMaxHpFraction: 0.08,
  effects: [
    { kind: 'damage', school: 'magical', coefficient: 2.8 },
    { kind: 'applyStatus', statusId: 'chill', baseChance: 1 },
    { kind: 'applyStatus', statusId: 'chill', baseChance: 1 },
  ],
}

const summonShiverglassWisps: EnemySkillDef = {
  id: 'summon-shiverglass-wisps',
  name: 'Summon Shiverglass Wisps',
  coefficient: 0,
  school: 'magical',
  cooldownSeconds: 0,
  telegraphMs: 2000,
  tag: 'summon-wisps',
  tags: ['summon'],
  canCrit: false,
  trigger: 'hp',
  hpFraction: 0.6,
  effects: [
    { kind: 'summon', enemyId: 'shiverglass-wisp', level: 46 },
    { kind: 'summon', enemyId: 'shiverglass-wisp', level: 46 },
    { kind: 'summon', enemyId: 'shiverglass-wisp', level: 46 },
  ],
}

/**
 * Level 46 standard elite, the Shiverglass Mere (Step 15.4). Most of its damage is Shatterstorm, a telegraphed heavy hit that
 * chills twice and can be interrupted by a heavy hit. At 60% HP it summons 3 level-46 Shiverglass Wisps. No stance. Late enrage.
 * Drops 12 rimesteel. Numbers in GAME_DESIGN "Step 15.4".
 */
export const glassHierophant: EnemyDef = {
  id: 'glass-hierophant',
  name: 'Glass Hierophant',
  level: 46,
  archetype: 'standard',
  elite: true,
  school: 'magical',
  filler: { school: 'magical', coefficient: 0.7 },
  overrides: { maxHp: 9500, power: 94, consistency: 25, actionTime: 2.2 },
  timePressure: eliteEnrage(150_000),
  traitIds: [HP_SUMMON_TRAIT],
  skills: [shatterstorm, summonShiverglassWisps],
  drop: { materialId: 'rimesteel', baseQuantity: 12 },
}

const BARROW_REGULAR = { xpMultiplier: 2.8 }

/** Levels 44-48. Standard with a physical filler and regeneration. Drops 4 rimesteel. */
export const barrowWight: EnemyDef = {
  id: 'barrow-wight',
  name: 'Barrow Wight',
  level: 44,
  levelMin: 44,
  levelMax: 48,
  archetype: 'standard',
  school: 'physical',
  filler: { school: 'physical' },
  overrides: BARROW_REGULAR,
  traitIds: [REGENERATION_TRAIT],
  drop: { materialId: 'rimesteel', baseQuantity: 4 },
}

const cairnBolt: EnemySkillDef = {
  id: 'cairn-bolt',
  name: 'Cairn Bolt',
  coefficient: 2.2,
  school: 'physical',
  cooldownSeconds: 10,
  telegraphMs: 2500,
  tag: 'cairn-bolt',
  tags: ['physical', 'attack'],
  canCrit: true,
  forcedRecovery: { id: 'reload', name: 'Reload', durationMs: 2000, evasion: -20 },
  effects: [{ kind: 'damage', school: 'physical', coefficient: 2.2 }],
}

/** Levels 44-48. Burst, a copy of the Fallen Arbalist: Cairn Bolt is followed by Reload. Drops 3 rimesteel. */
export const cairnArcher: EnemyDef = {
  id: 'cairn-archer',
  name: 'Cairn Archer',
  level: 44,
  levelMin: 44,
  levelMax: 48,
  archetype: 'burst',
  school: 'physical',
  filler: { school: 'physical' },
  overrides: BARROW_REGULAR,
  skills: [cairnBolt],
  drop: { materialId: 'rimesteel', baseQuantity: 3 },
}

const avalancheSlam: EnemySkillDef = {
  id: 'avalanche-slam',
  name: 'Avalanche Slam',
  coefficient: 2.8,
  school: 'physical',
  cooldownSeconds: 7,
  telegraphMs: 3000,
  tag: 'avalanche-slam',
  tags: ['physical', 'attack'],
  canCrit: false,
  interruptMaxHpFraction: 0.06,
  effects: [
    { kind: 'damage', school: 'physical', coefficient: 2.8 },
    { kind: 'applyStatus', statusId: 'stun', baseChance: 0.4 },
  ],
}

const cairnRend: EnemySkillDef = {
  id: 'cairn-rend',
  name: 'Rend',
  coefficient: 0.8,
  school: 'physical',
  cooldownSeconds: 6,
  telegraphMs: 1500,
  tag: 'cairn-rend',
  tags: ['physical', 'attack'],
  canCrit: false,
  effects: [
    { kind: 'damage', school: 'physical', coefficient: 0.8 },
    { kind: 'applyStatus', statusId: 'expose', baseChance: 1, armorMagnitude: 0.2 },
  ],
}

const summonBarrowWights: EnemySkillDef = {
  id: 'summon-barrow-wights',
  name: 'Summon Barrow Wights',
  coefficient: 0,
  school: 'physical',
  cooldownSeconds: 0,
  telegraphMs: 2000,
  tag: 'summon-wights',
  tags: ['summon'],
  canCrit: false,
  trigger: 'hp',
  hpFraction: 0.4,
  effects: [
    { kind: 'summon', enemyId: 'barrow-wight', level: 47 },
    { kind: 'summon', enemyId: 'barrow-wight', level: 47 },
  ],
}

/**
 * Level 47 standard elite, the Hailstone Barrow (Step 15.5). It cycles guard and assault stances. Avalanche Slam is a telegraphed
 * heavy hit that can stun and can be interrupted by a heavy hit; Rend is a telegraphed, uninterruptible blow that exposes Armor.
 * At 40% HP it summons 2 level-47 Barrow Wights. Late enrage. Drops 12 rimesteel. Numbers in GAME_DESIGN "Step 15.5".
 */
export const cairnThane: EnemyDef = {
  id: 'cairn-thane',
  name: 'Cairn Thane',
  level: 47,
  archetype: 'standard',
  elite: true,
  school: 'physical',
  filler: { school: 'physical', coefficient: 0.7 },
  overrides: { maxHp: 8400, power: 99, consistency: 25, actionTime: 2.2 },
  timePressure: eliteEnrage(140_000),
  traitIds: [STANCE_TRAIT, HP_SUMMON_TRAIT],
  skills: [avalancheSlam, cairnRend, summonBarrowWights],
  drop: { materialId: 'rimesteel', baseQuantity: 12 },
}

const glacialVerdict: EnemySkillDef = {
  id: 'glacial-verdict',
  name: 'Glacial Verdict',
  coefficient: 2.8,
  school: 'physical',
  cooldownSeconds: 8,
  telegraphMs: 3000,
  tag: 'glacial-verdict',
  tags: ['physical', 'attack'],
  canCrit: false,
  interruptMaxHpFraction: 0.04,
  dodgedDamageFraction: 0.5,
  effects: [
    { kind: 'damage', school: 'physical', coefficient: 2.8 },
    { kind: 'applyStatus', statusId: 'stun', baseChance: 0.4 },
  ],
}

const rimeMantle: EnemySkillDef = {
  id: 'rime-mantle',
  name: 'Rime Mantle',
  coefficient: 0,
  school: 'physical',
  cooldownSeconds: 10,
  tag: 'rime-mantle',
  tags: ['defense'],
  canCrit: false,
  phases: [1],
  effects: [{ kind: 'defenseBonus', multiplier: 1.5, durationSeconds: 4 }],
}

const hoarfrostLance: EnemySkillDef = {
  id: 'hoarfrost-lance',
  name: 'Hoarfrost Lance',
  coefficient: 2,
  school: 'magical',
  cooldownSeconds: 7,
  telegraphMs: 3000,
  tag: 'hoarfrost-lance',
  tags: ['magical', 'attack'],
  canCrit: false,
  phases: [2],
  dodgedDamageFraction: 0.5,
  effects: [
    { kind: 'damage', school: 'magical', coefficient: 2 },
    { kind: 'applyStatus', statusId: 'chill', baseChance: 1 },
  ],
}

const whiteoutPulse: EnemySkillDef = {
  id: 'whiteout-pulse',
  name: 'Whiteout Pulse',
  coefficient: 1.6,
  school: 'magical',
  cooldownSeconds: 6,
  telegraphMs: 2500,
  tag: 'whiteout-pulse',
  tags: ['magical', 'attack'],
  canCrit: false,
  phases: [3],
  dodgedDamageFraction: 0.5,
  effects: [
    { kind: 'damage', school: 'magical', coefficient: 1.6 },
    { kind: 'applyStatus', statusId: 'chill', baseChance: 1 },
    { kind: 'applyStatus', statusId: 'chill', baseChance: 1 },
  ],
}

/** The Court of Rime: one Blade Echo at level 50, built from the Regent's stats with the Warden's fractions. */
const summonRimeCourt: EnemySkillDef = {
  id: 'summon-rime-court',
  name: 'Call the Court',
  coefficient: 0,
  school: 'physical',
  cooldownSeconds: 0,
  tag: 'summon-court',
  tags: ['summon'],
  canCrit: false,
  trigger: 'phase',
  phase: 2,
  effects: [
    {
      kind: 'summon',
      enemyId: 'blade-echo',
      level: 50,
      fromSummoner: {
        hpFraction: 0.15,
        armorFraction: 0.75,
        resistanceFraction: 0.75,
        powerFraction: 0.7,
        actionTime: 1.65,
      },
    },
  ],
}

/**
 * Level 50 Pale Reach boss (Step 15.6), without Echo ranks. Regent's Edge is the 70% Physical filler; most of its damage is in
 * three telegraphed heavy hits (Glacial Verdict, Hoarfrost Lance, Whiteout Pulse). Phase 3's pressure is its only enrage (a boss
 * cannot combine phase pressure with time pressure). Drops 15 rimesteel. Numbers in GAME_DESIGN "Step 15.6".
 */
export const paleRegent: EnemyDef = {
  id: 'pale-regent',
  name: 'Pale Regent',
  level: 50,
  archetype: 'standard',
  boss: true,
  echoRank: true,
  echoGrowth: 1.26,
  school: 'physical',
  filler: { school: 'physical', coefficient: 0.7 },
  overrides: {
    hpMultiplier: 11.2,
    powerMultiplier: 1.535,
    armorMultiplier: 1.8,
    resistanceMultiplier: 0.5,
    accuracy: 60,
    evasion: 35,
    consistency: 50,
    actionTime: 2.2,
  },
  traitIds: [BOSS_PHASES_TRAIT],
  phases: [
    { phase: 1, name: 'Frozen Court' },
    { phase: 2, name: 'Court of Rime', atOrBelowHpFraction: 0.65 },
    {
      phase: 3,
      name: 'Whiteout',
      atOrBelowHpFraction: 0.3,
      pressureIntervalMs: 3000,
      pressureMaxStacks: 10,
      pressurePower: 1.1,
      pressureDefense: 0.95,
      pressureActionSpeed: 1.05,
    },
  ],
  skills: [glacialVerdict, rimeMantle, hoarfrostLance, whiteoutPulse, summonRimeCourt],
  drop: { materialId: 'rimesteel', baseQuantity: 15 },
}

const rendingBite: EnemySkillDef = {
  id: 'rending-bite',
  name: 'Rending Bite',
  coefficient: 0.9,
  school: 'physical',
  cooldownSeconds: 4,
  tag: 'rending-bite',
  tags: ['physical', 'attack'],
  canCrit: false,
  effects: [
    { kind: 'damage', school: 'physical', coefficient: 0.9 },
    { kind: 'applyStatus', statusId: 'bleed', baseChance: 0.5, coefficient: 0.30, power: 'physical' },
  ],
}

/** Levels 50-54, the Sunless Stair (Step 16.1). Skirmisher, in pairs, with the pack hunter trait. Rending Bite bleeds. Drops 2 gloamsilver. */
export const gloomCrawler: EnemyDef = {
  id: 'gloom-crawler',
  name: 'Gloom Crawler',
  level: 50,
  levelMin: 50,
  levelMax: 54,
  archetype: 'skirmisher',
  school: 'physical',
  filler: { school: 'physical' },
  overrides: { xpMultiplier: 3.1 },
  traitIds: [PACK_HUNTER_TRAIT],
  skills: [rendingBite],
  drop: { materialId: 'gloamsilver', baseQuantity: 2 },
}

const caveIn: EnemySkillDef = {
  id: 'cave-in',
  name: 'Cave-in',
  coefficient: 2,
  school: 'physical',
  cooldownSeconds: 10,
  tag: 'cave-in',
  tags: ['physical', 'attack'],
  canCrit: false,
  telegraphMs: 2000,
  interruptMaxHpFraction: 0.2,
  effects: [
    { kind: 'damage', school: 'physical', coefficient: 2 },
    { kind: 'applyStatus', statusId: 'expose', baseChance: 1, armorMagnitude: 0.2 },
  ],
}

/** Levels 51-54. Standard with guard and assault stances. Cave-in is a 2.0 s interruptible wind-up that exposes Armor. Drops 4 gloamsilver. */
export const deepstoneSentry: EnemyDef = {
  id: 'deepstone-sentry',
  name: 'Deepstone Sentry',
  level: 51,
  levelMin: 51,
  levelMax: 54,
  archetype: 'standard',
  school: 'physical',
  filler: { school: 'physical' },
  overrides: { xpMultiplier: 3.1 },
  traitIds: [STANCE_TRAIT],
  skills: [caveIn],
  drop: { materialId: 'gloamsilver', baseQuantity: 4 },
}

const sporeVeil: EnemySkillDef = {
  id: 'spore-veil',
  name: 'Spore Veil',
  coefficient: 0,
  school: 'magical',
  cooldownSeconds: 8,
  tag: 'ward',
  tags: ['defense'],
  canCrit: false,
  allyTarget: 'lowestBarrier',
  effects: [{ kind: 'barrier', source: 'magical', coefficient: 1, durationSeconds: 8 }],
}

const blightBolt: EnemySkillDef = {
  id: 'blight-bolt',
  name: 'Blight Bolt',
  coefficient: 1,
  school: 'magical',
  cooldownSeconds: 0,
  tag: 'blight-bolt',
  tags: ['magical', 'attack'],
  canCrit: false,
  effects: [
    { kind: 'damage', school: 'magical', coefficient: 1 },
    { kind: 'applyStatus', statusId: 'poison', baseChance: 0.5, coefficient: 0.12, power: 'physical' },
    { kind: 'applyStatus', statusId: 'wither', baseChance: 0.5, healingMagnitude: 0.25 },
  ],
}

/** Levels 50-57 (the Grotto reuses it, Step 16.2). Support defense is replaced by 0.5x Armor and 1.5x Resistance. Spore Veil shields an ally, then Blight Bolt poisons and withers. Drops 3 gloamsilver. */
export const sporeTender: EnemyDef = {
  id: 'spore-tender',
  name: 'Spore Tender',
  level: 50,
  levelMin: 50,
  levelMax: 57,
  archetype: 'support',
  school: 'magical',
  filler: { school: 'magical' },
  overrides: { armorMultiplier: 0.5, resistanceMultiplier: 1.5, xpMultiplier: 3.1 },
  skills: [sporeVeil, blightBolt],
  drop: { materialId: 'gloamsilver', baseQuantity: 3 },
}

const gorgingRend: EnemySkillDef = {
  id: 'gorging-rend',
  name: 'Gorging Rend',
  coefficient: 2.8,
  school: 'physical',
  cooldownSeconds: 7,
  tag: 'gorging-rend',
  tags: ['physical', 'attack'],
  canCrit: false,
  telegraphMs: 3000,
  interruptMaxHpFraction: 0.06,
  dodgedDamageFraction: 0.5,
  effects: [
    { kind: 'damage', school: 'physical', coefficient: 2.8 },
    { kind: 'applyStatus', statusId: 'bleed', baseChance: 0.6, coefficient: 0.30, power: 'physical' },
    { kind: 'applyStatus', statusId: 'wither', baseChance: 1, healingMagnitude: 0.4 },
  ],
}

const sporeBurst: EnemySkillDef = {
  id: 'spore-burst',
  name: 'Spore Burst',
  coefficient: 1,
  school: 'magical',
  cooldownSeconds: 10,
  tag: 'spore-burst',
  tags: ['magical', 'attack'],
  canCrit: false,
  telegraphMs: 2000,
  interruptMaxHpFraction: 0.05,
  effects: [
    { kind: 'damage', school: 'magical', coefficient: 1 },
    { kind: 'applyStatus', statusId: 'poison', baseChance: 0.6, coefficient: 0.12, power: 'physical' },
    { kind: 'applyStatus', statusId: 'poison', baseChance: 0.6, coefficient: 0.12, power: 'physical' },
  ],
}

const summonGloomCrawlers: EnemySkillDef = {
  id: 'summon-gloom-crawlers',
  name: 'Summon Gloom Crawlers',
  coefficient: 0,
  school: 'physical',
  cooldownSeconds: 0,
  telegraphMs: 2000,
  tag: 'summon-crawlers',
  tags: ['summon'],
  canCrit: false,
  trigger: 'hp',
  hpFraction: 0.4,
  effects: [
    { kind: 'summon', enemyId: 'gloom-crawler', level: 53 },
    { kind: 'summon', enemyId: 'gloom-crawler', level: 53 },
  ],
}

/**
 * Level 53 standard elite, the Sunless Stair (Step 16.1). Gorging Rend is a telegraphed heavy hit that bleeds, withers and can be interrupted
 * or partly dodged; Spore Burst is a wind-up that poisons twice. At 40% HP it summons 2 level-53 Gloom Crawlers. No stance. Late enrage.
 * Drops 10 gloamsilver. Numbers in GAME_DESIGN "Third region: The Gloamdeep".
 */
export const blightmawBroodmother: EnemyDef = {
  id: 'blightmaw-broodmother',
  name: 'Blightmaw Broodmother',
  level: 53,
  archetype: 'standard',
  elite: true,
  school: 'physical',
  filler: { school: 'physical', coefficient: 0.7 },
  overrides: { maxHp: 11760, power: 127, consistency: 25, actionTime: 2.2 },
  timePressure: eliteEnrage(110_000),
  traitIds: [HP_SUMMON_TRAIT],
  skills: [gorgingRend, sporeBurst, summonGloomCrawlers],
  drop: { materialId: 'gloamsilver', baseQuantity: 10 },
}

const sporeFlare: EnemySkillDef = {
  id: 'spore-flare',
  name: 'Spore Flare',
  coefficient: 0.6,
  school: 'magical',
  cooldownSeconds: 0,
  telegraphMs: 1000,
  tag: 'spore-flare',
  tags: ['fracture-burst', 'magical'],
  canCrit: false,
  trigger: 'death',
  effects: [
    { kind: 'damage', school: 'magical', coefficient: 0.6 },
    { kind: 'applyStatus', statusId: 'poison', baseChance: 1, coefficient: 0.12, power: 'physical' },
  ],
}

/** Levels 53-57, the Mirelight Grotto (Step 16.2). Swarm with a magical filler. Spore Flare fires on death and can poison. Drops 1 gloamsilver. */
export const glowcapWisp: EnemyDef = {
  id: 'glowcap-wisp',
  name: 'Glowcap Wisp',
  level: 53,
  levelMin: 53,
  levelMax: 57,
  archetype: 'swarm',
  school: 'magical',
  filler: { school: 'magical' },
  overrides: { xpMultiplier: 3.1 },
  traitIds: [FRACTURE_BURST_TRAIT],
  skills: [sporeFlare],
  drop: { materialId: 'gloamsilver', baseQuantity: 1 },
}

const glimmerRay: EnemySkillDef = {
  id: 'glimmer-ray',
  name: 'Glimmer Ray',
  coefficient: 1.8,
  school: 'magical',
  cooldownSeconds: 9,
  telegraphMs: 2000,
  tag: 'glimmer-ray',
  tags: ['magical', 'attack'],
  canCrit: false,
  effects: [
    { kind: 'damage', school: 'magical', coefficient: 1.8 },
    { kind: 'applyStatus', statusId: 'expose', baseChance: 1, resistanceMagnitude: 0.2 },
  ],
}

/** Levels 53-57. Skirmisher with a magical filler. Glimmer Ray is a 2.0 s wind-up that exposes Resistance. Drops 3 gloamsilver. */
export const lanternShade: EnemyDef = {
  id: 'lantern-shade',
  name: 'Lantern Shade',
  level: 53,
  levelMin: 53,
  levelMax: 57,
  archetype: 'skirmisher',
  school: 'magical',
  filler: { school: 'magical' },
  overrides: { xpMultiplier: 3.1 },
  skills: [glimmerRay],
  drop: { materialId: 'gloamsilver', baseQuantity: 3 },
}

const lanternRay: EnemySkillDef = {
  id: 'lantern-ray',
  name: 'Lantern Ray',
  coefficient: 2.8,
  school: 'magical',
  cooldownSeconds: 7,
  tag: 'lantern-ray',
  tags: ['magical', 'attack'],
  canCrit: false,
  telegraphMs: 3500,
  interruptMaxHpFraction: 0.045,
  dodgedDamageFraction: 0.3,
  breaksBarrier: true,
  effects: [
    { kind: 'damage', school: 'magical', coefficient: 2.8 },
    { kind: 'applyStatus', statusId: 'expose', baseChance: 1, resistanceMagnitude: 0.2 },
    { kind: 'applyStatus', statusId: 'wither', baseChance: 0.7, healingMagnitude: 0.7 },
  ],
}

const summonGlowcapWisps: EnemySkillDef = {
  id: 'summon-glowcap-wisps',
  name: 'Summon Glowcap Wisps',
  coefficient: 0,
  school: 'magical',
  cooldownSeconds: 0,
  telegraphMs: 2000,
  tag: 'summon-wisps',
  tags: ['summon'],
  canCrit: false,
  trigger: 'hp',
  hpFraction: 0.6,
  effects: [
    { kind: 'summon', enemyId: 'glowcap-wisp', level: 56 },
    { kind: 'summon', enemyId: 'glowcap-wisp', level: 56 },
    { kind: 'summon', enemyId: 'glowcap-wisp', level: 56 },
  ],
}

/**
 * Level 56 standard elite, the Mirelight Grotto (Step 16.2). Lantern Ray is a telegraphed heavy hit that breaks the hero's barrier, exposes Resistance, withers and
 * can be interrupted or partly dodged (Step 16.6). At 60% HP it summons 3 level-56 Glowcap Wisps. No stance. Late enrage. Drops 12 gloamsilver.
 * Numbers in GAME_DESIGN "Step 16.2 design record".
 */
export const lanternOracle: EnemyDef = {
  id: 'lantern-oracle',
  name: 'Lantern Oracle',
  level: 56,
  archetype: 'standard',
  elite: true,
  school: 'magical',
  filler: { school: 'magical', coefficient: 0.7 },
  overrides: { maxHp: 12600, power: 121, consistency: 25, actionTime: 2.2 },
  timePressure: eliteEnrage(130_000),
  traitIds: [HP_SUMMON_TRAIT],
  skills: [lanternRay, summonGlowcapWisps],
  drop: { materialId: 'gloamsilver', baseQuantity: 12 },
}

const WARRENS_REGULAR = { xpMultiplier: 3.1 }

const gnaw: EnemySkillDef = {
  id: 'gnaw',
  name: 'Gnaw',
  coefficient: 1,
  school: 'physical',
  cooldownSeconds: 5,
  tag: 'gnaw',
  tags: ['physical', 'attack'],
  canCrit: false,
  effects: [
    { kind: 'damage', school: 'physical', coefficient: 1 },
    { kind: 'applyStatus', statusId: 'bleed', baseChance: 1, coefficient: 0.30, power: 'physical' },
  ],
}

/** Levels 54-58, the Marrow Warrens (Step 16.3). Standard with regeneration and a physical filler. Gnaw bleeds. Drops 4 gloamsilver. */
export const ossuaryGhoul: EnemyDef = {
  id: 'ossuary-ghoul',
  name: 'Ossuary Ghoul',
  level: 54,
  levelMin: 54,
  levelMax: 58,
  archetype: 'standard',
  school: 'physical',
  filler: { school: 'physical' },
  overrides: WARRENS_REGULAR,
  traitIds: [REGENERATION_TRAIT],
  skills: [gnaw],
  drop: { materialId: 'gloamsilver', baseQuantity: 4 },
}

const marrowShot: EnemySkillDef = {
  id: 'marrow-shot',
  name: 'Marrow Shot',
  coefficient: 2.2,
  school: 'physical',
  cooldownSeconds: 10,
  telegraphMs: 2500,
  tag: 'marrow-shot',
  tags: ['physical', 'attack'],
  canCrit: true,
  forcedRecovery: { id: 'reload', name: 'Reload', durationMs: 2000, evasion: -20 },
  effects: [{ kind: 'damage', school: 'physical', coefficient: 2.2 }],
}

/** Levels 54-58. Burst, a copy of the Cairn Archer: Marrow Shot is followed by Reload. Drops 3 gloamsilver. */
export const marrowSlinger: EnemyDef = {
  id: 'marrow-slinger',
  name: 'Marrow Slinger',
  level: 54,
  levelMin: 54,
  levelMax: 58,
  archetype: 'burst',
  school: 'physical',
  filler: { school: 'physical' },
  overrides: WARRENS_REGULAR,
  skills: [marrowShot],
  drop: { materialId: 'gloamsilver', baseQuantity: 3 },
}

const bonebreaker: EnemySkillDef = {
  id: 'bonebreaker',
  name: 'Bonebreaker',
  coefficient: 2.8,
  school: 'physical',
  cooldownSeconds: 7,
  tag: 'bonebreaker',
  tags: ['physical', 'attack'],
  canCrit: false,
  telegraphMs: 3500,
  interruptMaxHpFraction: 0.07,
  dodgedDamageFraction: 0.5,
  effects: [
    { kind: 'damage', school: 'physical', coefficient: 2.8 },
    { kind: 'applyStatus', statusId: 'stun', baseChance: 0.8 },
  ],
}

const ossuaryRend: EnemySkillDef = {
  id: 'ossuary-rend',
  name: 'Rend',
  coefficient: 0.8,
  school: 'physical',
  cooldownSeconds: 6,
  telegraphMs: 1500,
  tag: 'ossuary-rend',
  tags: ['physical', 'attack'],
  canCrit: false,
  effects: [
    { kind: 'damage', school: 'physical', coefficient: 0.8 },
    { kind: 'applyStatus', statusId: 'bleed', baseChance: 1, coefficient: 0.30, power: 'physical' },
  ],
}

const summonOssuaryGhouls: EnemySkillDef = {
  id: 'summon-ossuary-ghouls',
  name: 'Summon Ossuary Ghouls',
  coefficient: 0,
  school: 'physical',
  cooldownSeconds: 0,
  telegraphMs: 2000,
  tag: 'summon-ghouls',
  tags: ['summon'],
  canCrit: false,
  trigger: 'hp',
  hpFraction: 0.4,
  effects: [
    { kind: 'summon', enemyId: 'ossuary-ghoul', level: 57 },
    { kind: 'summon', enemyId: 'ossuary-ghoul', level: 57 },
  ],
}

/**
 * Level 57 standard elite, the Marrow Warrens (Step 16.3). It cycles guard and assault stances. Bonebreaker is a telegraphed heavy hit
 * that can stun and can be interrupted or partly dodged; Rend is a telegraphed, uninterruptible blow that bleeds. At 40% HP it summons
 * 2 level-57 Ossuary Ghouls. Late enrage. Drops 12 gloamsilver. Numbers in GAME_DESIGN "Step 16.3 design record".
 */
export const ossuaryWarlord: EnemyDef = {
  id: 'ossuary-warlord',
  name: 'Ossuary Warlord',
  level: 57,
  archetype: 'standard',
  elite: true,
  school: 'physical',
  filler: { school: 'physical', coefficient: 0.7 },
  overrides: { maxHp: 8000, power: 151, consistency: 25, actionTime: 2.2 },
  timePressure: eliteEnrage(120_000),
  traitIds: [STANCE_TRAIT, HP_SUMMON_TRAIT],
  skills: [bonebreaker, ossuaryRend, summonOssuaryGhouls],
  drop: { materialId: 'gloamsilver', baseQuantity: 12 },
}

const hollowingGrasp: EnemySkillDef = {
  id: 'hollowing-grasp',
  name: 'Hollowing Grasp',
  coefficient: 2.8,
  school: 'physical',
  cooldownSeconds: 8,
  telegraphMs: 3000,
  tag: 'hollowing-grasp',
  tags: ['physical', 'attack'],
  canCrit: false,
  interruptMaxHpFraction: 0.06,
  dodgedDamageFraction: 0.5,
  effects: [
    { kind: 'damage', school: 'physical', coefficient: 2.8 },
    { kind: 'applyStatus', statusId: 'wither', baseChance: 1, healingMagnitude: 0.4 },
  ],
}

const veiledCourt: EnemySkillDef = {
  id: 'veiled-court',
  name: 'Veiled Court',
  coefficient: 0,
  school: 'physical',
  cooldownSeconds: 10,
  tag: 'veiled-court',
  tags: ['defense'],
  canCrit: false,
  phases: [1],
  effects: [{ kind: 'defenseBonus', multiplier: 1.5, durationSeconds: 4 }],
}

const sporeLance: EnemySkillDef = {
  id: 'spore-lance',
  name: 'Spore Lance',
  coefficient: 2,
  school: 'magical',
  cooldownSeconds: 7,
  telegraphMs: 2500,
  tag: 'spore-lance',
  tags: ['magical', 'attack'],
  canCrit: false,
  phases: [2],
  dodgedDamageFraction: 0.5,
  effects: [
    { kind: 'damage', school: 'magical', coefficient: 2 },
    { kind: 'applyStatus', statusId: 'poison', baseChance: 1, coefficient: 0.12, power: 'physical' },
    { kind: 'applyStatus', statusId: 'poison', baseChance: 1, coefficient: 0.12, power: 'physical' },
  ],
}

const gloamPulse: EnemySkillDef = {
  id: 'gloam-pulse',
  name: 'Gloam Pulse',
  coefficient: 1.6,
  school: 'magical',
  cooldownSeconds: 6,
  telegraphMs: 2000,
  tag: 'gloam-pulse',
  tags: ['magical', 'attack'],
  canCrit: false,
  phases: [3],
  dodgedDamageFraction: 0.5,
  effects: [
    { kind: 'damage', school: 'magical', coefficient: 1.6 },
    { kind: 'applyStatus', statusId: 'poison', baseChance: 1, coefficient: 0.12, power: 'physical' },
    { kind: 'applyStatus', statusId: 'poison', baseChance: 1, coefficient: 0.12, power: 'physical' },
  ],
}

/** The Queen's Court: one Blade Echo at level 60, built from the Queen's stats with the Warden's fractions (the Regent's Court at level 60). */
const summonLightlessCourt: EnemySkillDef = {
  id: 'summon-lightless-court',
  name: 'Call the Court',
  coefficient: 0,
  school: 'physical',
  cooldownSeconds: 0,
  tag: 'summon-court',
  tags: ['summon'],
  canCrit: false,
  trigger: 'phase',
  phase: 2,
  effects: [
    {
      kind: 'summon',
      enemyId: 'blade-echo',
      level: 60,
      fromSummoner: {
        hpFraction: 0.15,
        armorFraction: 0.75,
        resistanceFraction: 0.75,
        powerFraction: 0.7,
        actionTime: 1.65,
      },
    },
  ],
}

/**
 * Level 60 Gloamdeep boss (Step 16.4), without Echo ranks. The Veiled Court filler is the 70% Physical filler; most of its damage is in
 * three telegraphed heavy hits (Hollowing Grasp, Spore Lance, Gloam Pulse). Phase 3's pressure is its only enrage (a boss cannot combine
 * phase pressure with time pressure). Drops 15 gloamsilver. Numbers in GAME_DESIGN "Step 16.4 design record".
 */
export const lightlessQueen: EnemyDef = {
  id: 'lightless-queen',
  name: 'Lightless Queen',
  level: 60,
  archetype: 'standard',
  boss: true,
  echoRank: true,
  echoGrowth: 1.15,
  school: 'physical',
  filler: { school: 'physical', coefficient: 0.7 },
  overrides: {
    hpMultiplier: 11,
    powerMultiplier: 1.55,
    armorMultiplier: 2.0,
    resistanceMultiplier: 0.52,
    accuracy: 60,
    evasion: 35,
    consistency: 50,
    actionTime: 2.2,
  },
  traitIds: [BOSS_PHASES_TRAIT],
  phases: [
    { phase: 1, name: 'Veiled Court' },
    { phase: 2, name: 'Spore Court', atOrBelowHpFraction: 0.65 },
    {
      phase: 3,
      name: 'Gloam Pulse',
      atOrBelowHpFraction: 0.3,
      pressureIntervalMs: 3000,
      pressureMaxStacks: 10,
      pressurePower: 1.1,
      pressureDefense: 0.95,
      pressureActionSpeed: 1.05,
    },
  ],
  skills: [hollowingGrasp, veiledCourt, sporeLance, gloamPulse, summonLightlessCourt],
  drop: { materialId: 'gloamsilver', baseQuantity: 15 },
}


/** Levels 60-64, the Tollgate Steps (Step 17.1). The Gloom Crawler without its Bleed: Snapping Bite, in pairs, pack hunter. Drops 2 tollbrass. */
const snappingBite: EnemySkillDef = {
  id: 'snapping-bite',
  name: 'Snapping Bite',
  coefficient: 0.9,
  school: 'physical',
  cooldownSeconds: 4,
  tag: 'snapping-bite',
  tags: ['physical', 'attack'],
  canCrit: false,
  effects: [{ kind: 'damage', school: 'physical', coefficient: 0.9 }],
}

export const tollHound: EnemyDef = {
  id: 'toll-hound',
  name: 'Toll Hound',
  level: 60,
  levelMin: 60,
  levelMax: 64,
  archetype: 'skirmisher',
  school: 'physical',
  filler: { school: 'physical' },
  overrides: { xpMultiplier: 3.4 },
  traitIds: [PACK_HUNTER_TRAIT],
  skills: [snappingBite],
  drop: { materialId: 'tollbrass', baseQuantity: 2 },
}

const lesserSentence: EnemySkillDef = {
  id: 'lesser-sentence',
  name: 'Lesser Sentence',
  coefficient: 1,
  school: 'physical',
  cooldownSeconds: 10,
  tag: 'lesser-sentence',
  tags: ['physical', 'attack'],
  canCrit: false,
  telegraphMs: 3000,
  reprisal: { perMaxHpPercent: 0.05, maxCoefficient: 1.5 },
  dodgedDamageFraction: 0.5,
  effects: [{ kind: 'damage', school: 'physical', coefficient: 1 }],
}

/** Levels 61-64. Standard with guard and assault stances. Lesser Sentence is a small Reprisal: it cannot be interrupted and grows with the damage dealt while it winds up. Drops 4 tollbrass. */
export const stoneJuror: EnemyDef = {
  id: 'stone-juror',
  name: 'Stone Juror',
  level: 61,
  levelMin: 61,
  levelMax: 64,
  archetype: 'standard',
  school: 'physical',
  filler: { school: 'physical' },
  overrides: { xpMultiplier: 3.4 },
  traitIds: [STANCE_TRAIT],
  skills: [lesserSentence],
  drop: { materialId: 'tollbrass', baseQuantity: 4 },
}

const brassWard: EnemySkillDef = {
  id: 'brass-ward',
  name: 'Brass Ward',
  coefficient: 0,
  school: 'magical',
  cooldownSeconds: 8,
  tag: 'ward',
  tags: ['defense'],
  canCrit: false,
  allyTarget: 'lowestBarrier',
  effects: [{ kind: 'barrier', source: 'magical', coefficient: 1, durationSeconds: 8 }],
}

const writBolt: EnemySkillDef = {
  id: 'writ-bolt',
  name: 'Writ Bolt',
  coefficient: 1,
  school: 'magical',
  cooldownSeconds: 0,
  tag: 'writ-bolt',
  tags: ['magical', 'attack'],
  canCrit: false,
  effects: [
    { kind: 'damage', school: 'magical', coefficient: 1 },
    { kind: 'applyStatus', statusId: 'expose', baseChance: 0.5, armorMagnitude: 0.2 },
  ],
}

/** Levels 60-67 (the Gallery reuses it, Step 17.2). The Spore Tender with Expose in place of Poison and Wither. Support, 0.5x Armor, 1.5x Resistance. Drops 3 tollbrass. */
export const writKeeper: EnemyDef = {
  id: 'writ-keeper',
  name: 'Writ Keeper',
  level: 60,
  levelMin: 60,
  levelMax: 67,
  archetype: 'support',
  school: 'magical',
  filler: { school: 'magical' },
  overrides: { armorMultiplier: 0.5, resistanceMultiplier: 1.5, xpMultiplier: 3.4 },
  skills: [brassWard, writBolt],
  drop: { materialId: 'tollbrass', baseQuantity: 3 },
}

const bailiffsMace: EnemySkillDef = {
  id: 'bailiffs-mace',
  name: "Bailiff's Mace",
  coefficient: 2.8,
  school: 'physical',
  cooldownSeconds: 7,
  tag: 'mace',
  tags: ['physical', 'attack'],
  canCrit: false,
  telegraphMs: 3300,
  interruptMaxHpFraction: 0.06,
  dodgedDamageFraction: 0.5,
  effects: [{ kind: 'damage', school: 'physical', coefficient: 2.8 }],
}

const distraint: EnemySkillDef = {
  id: 'distraint',
  name: 'Distraint',
  coefficient: 1,
  school: 'physical',
  cooldownSeconds: 10,
  tag: 'distraint',
  tags: ['physical', 'attack'],
  canCrit: false,
  telegraphMs: 3000,
  reprisal: { perMaxHpPercent: 0.6, maxCoefficient: 3 },
  dodgedDamageFraction: 0.5,
  effects: [{ kind: 'damage', school: 'physical', coefficient: 1 }],
}

const summonTollHounds: EnemySkillDef = {
  id: 'summon-toll-hounds',
  name: 'Summon Toll Hounds',
  coefficient: 0,
  school: 'physical',
  cooldownSeconds: 0,
  telegraphMs: 2000,
  tag: 'summon-hounds',
  tags: ['summon'],
  canCrit: false,
  trigger: 'hp',
  hpFraction: 0.4,
  effects: [
    { kind: 'summon', enemyId: 'toll-hound', level: 63 },
    { kind: 'summon', enemyId: 'toll-hound', level: 63 },
  ],
}

/**
 * Level 63 standard elite, the Tollgate Steps (Step 17.1). Bailiff's Mace is a telegraphed heavy that can be interrupted; Distraint is a
 * Reprisal that cannot. At 40% HP it summons 2 level-63 Toll Hounds. Late enrage. Drops 10 tollbrass.
 * Numbers in GAME_DESIGN "Fourth region: The Brass Assize".
 */
export const brazenBailiff: EnemyDef = {
  id: 'brazen-bailiff',
  name: 'Brazen Bailiff',
  level: 63,
  archetype: 'standard',
  elite: true,
  school: 'physical',
  filler: { school: 'physical', coefficient: 0.7 },
  overrides: { maxHp: 15600, power: 166, consistency: 25, actionTime: 2.2 },
  timePressure: eliteEnrage(175_000),
  traitIds: [HP_SUMMON_TRAIT],
  skills: [bailiffsMace, distraint, summonTollHounds],
  drop: { materialId: 'tollbrass', baseQuantity: 10 },
}

const mothFlare: EnemySkillDef = {
  id: 'moth-flare',
  name: 'Moth Flare',
  coefficient: 0.6,
  school: 'magical',
  cooldownSeconds: 0,
  telegraphMs: 1000,
  tag: 'moth-flare',
  tags: ['fracture-burst', 'magical'],
  canCrit: false,
  trigger: 'death',
  effects: [{ kind: 'damage', school: 'magical', coefficient: 0.6 }],
}

/** Levels 63-67, the Whispering Gallery (Step 17.2). The Glowcap Wisp without its Poison: Moth Flare fires on death. Drops 1 tollbrass. */
export const murmurMoth: EnemyDef = {
  id: 'murmur-moth',
  name: 'Murmur Moth',
  level: 63,
  levelMin: 63,
  levelMax: 67,
  archetype: 'swarm',
  school: 'magical',
  filler: { school: 'magical' },
  overrides: { xpMultiplier: 3.4 },
  traitIds: [FRACTURE_BURST_TRAIT],
  skills: [mothFlare],
  drop: { materialId: 'tollbrass', baseQuantity: 1 },
}

const hushingRay: EnemySkillDef = {
  id: 'hushing-ray',
  name: 'Hushing Ray',
  coefficient: 1.8,
  school: 'magical',
  cooldownSeconds: 9,
  telegraphMs: 2000,
  tag: 'hushing-ray',
  tags: ['magical', 'attack'],
  canCrit: false,
  effects: [
    { kind: 'damage', school: 'magical', coefficient: 1.8 },
    { kind: 'applyStatus', statusId: 'expose', baseChance: 1, resistanceMagnitude: 0.2 },
  ],
}

/** Levels 63-67, the Whispering Gallery (Step 17.2). The Lantern Shade's shape: Hushing Ray is a 2.0 s wind-up that exposes Resistance. Drops 3 tollbrass. */
export const hushedClerk: EnemyDef = {
  id: 'hushed-clerk',
  name: 'Hushed Clerk',
  level: 63,
  levelMin: 63,
  levelMax: 67,
  archetype: 'skirmisher',
  school: 'magical',
  filler: { school: 'magical' },
  overrides: { xpMultiplier: 3.4 },
  skills: [hushingRay],
  drop: { materialId: 'tollbrass', baseQuantity: 3 },
}

const finalObjection: EnemySkillDef = {
  id: 'final-objection',
  name: 'Final Objection',
  coefficient: 2.8,
  school: 'magical',
  cooldownSeconds: 7,
  tag: 'objection',
  tags: ['magical', 'attack'],
  canCrit: false,
  telegraphMs: 2800,
  interruptMaxHpFraction: 0.06,
  dodgedDamageFraction: 0.3,
  effects: [{ kind: 'damage', school: 'magical', coefficient: 2.8 }],
}

const gagOrder: EnemySkillDef = {
  id: 'gag-order',
  name: 'Gag Order',
  coefficient: 1,
  school: 'magical',
  cooldownSeconds: 10,
  tag: 'gag-order',
  tags: ['magical', 'attack'],
  canCrit: false,
  telegraphMs: 3000,
  reprisal: { perMaxHpPercent: 0.6, maxCoefficient: 3.0 },
  dodgedDamageFraction: 0.5,
  effects: [{ kind: 'damage', school: 'magical', coefficient: 1 }],
}

const summonMurmurMoths: EnemySkillDef = {
  id: 'summon-murmur-moths',
  name: 'Summon Murmur Moths',
  coefficient: 0,
  school: 'magical',
  cooldownSeconds: 0,
  telegraphMs: 2000,
  tag: 'summon-moths',
  tags: ['summon'],
  canCrit: false,
  trigger: 'hp',
  hpFraction: 0.6,
  effects: [
    { kind: 'summon', enemyId: 'murmur-moth', level: 66 },
    { kind: 'summon', enemyId: 'murmur-moth', level: 66 },
    { kind: 'summon', enemyId: 'murmur-moth', level: 66 },
  ],
}

/**
 * Level 66 standard elite, the Whispering Gallery (Step 17.2). Final Objection is a telegraphed heavy that can be interrupted; Gag Order is a
 * magical Reprisal that cannot. At 60% HP it summons 3 level-66 Murmur Moths. Late enrage. Drops 12 tollbrass.
 * Numbers in GAME_DESIGN "Step 17.2 design record".
 */
export const quietAdvocate: EnemyDef = {
  id: 'quiet-advocate',
  name: 'Quiet Advocate',
  level: 66,
  archetype: 'standard',
  elite: true,
  school: 'magical',
  filler: { school: 'magical', coefficient: 0.7 },
  overrides: { maxHp: 17000, power: 167, consistency: 25, actionTime: 2.2 },
  timePressure: eliteEnrage(180_000),
  traitIds: [HP_SUMMON_TRAIT],
  skills: [finalObjection, gagOrder, summonMurmurMoths],
  drop: { materialId: 'tollbrass', baseQuantity: 12 },
}

const chainLash: EnemySkillDef = {
  id: 'chain-lash',
  name: 'Chain Lash',
  coefficient: 1,
  school: 'physical',
  cooldownSeconds: 5,
  tag: 'chain-lash',
  tags: ['physical', 'attack'],
  canCrit: false,
  effects: [{ kind: 'damage', school: 'physical', coefficient: 1 }],
}

/** Levels 64-68, the Oathless Foundry (Step 17.3). The Ossuary Ghoul without its Bleed: a regenerating standard. Drops 4 tollbrass. */
export const chainedConvict: EnemyDef = {
  id: 'chained-convict',
  name: 'Chained Convict',
  level: 64,
  levelMin: 64,
  levelMax: 68,
  archetype: 'standard',
  school: 'physical',
  filler: { school: 'physical' },
  overrides: { xpMultiplier: 3.4 },
  traitIds: [REGENERATION_TRAIT],
  skills: [chainLash],
  drop: { materialId: 'tollbrass', baseQuantity: 4 },
}

const nailVolley: EnemySkillDef = {
  id: 'nail-volley',
  name: 'Nail Volley',
  coefficient: 2.2,
  school: 'physical',
  cooldownSeconds: 10,
  telegraphMs: 2500,
  tag: 'nail-volley',
  tags: ['physical', 'attack'],
  canCrit: true,
  forcedRecovery: { id: 'reload', name: 'Reload', durationMs: 2000, evasion: -20 },
  effects: [{ kind: 'damage', school: 'physical', coefficient: 2.2 }],
}

/** Levels 64-68, the Oathless Foundry (Step 17.3). Burst, the Marrow Slinger's shape: Nail Volley is followed by Reload. Drops 3 tollbrass. */
export const nailcaster: EnemyDef = {
  id: 'nailcaster',
  name: 'Nailcaster',
  level: 64,
  levelMin: 64,
  levelMax: 68,
  archetype: 'burst',
  school: 'physical',
  filler: { school: 'physical' },
  overrides: { xpMultiplier: 3.4 },
  skills: [nailVolley],
  drop: { materialId: 'tollbrass', baseQuantity: 3 },
}

const headsmansAxe: EnemySkillDef = {
  id: 'headsmans-axe',
  name: "Headsman's Axe",
  coefficient: 2.8,
  school: 'physical',
  cooldownSeconds: 7,
  tag: 'axe',
  tags: ['physical', 'attack'],
  canCrit: false,
  telegraphMs: 2650,
  interruptMaxHpFraction: 0.055,
  dodgedDamageFraction: 0.5,
  effects: [{ kind: 'damage', school: 'physical', coefficient: 2.8 }],
}

const finalSentence: EnemySkillDef = {
  id: 'final-sentence',
  name: 'Final Sentence',
  coefficient: 1,
  school: 'physical',
  cooldownSeconds: 10,
  tag: 'final-sentence',
  tags: ['physical', 'attack'],
  canCrit: false,
  telegraphMs: 3000,
  reprisal: { perMaxHpPercent: 0.8, maxCoefficient: 3.5 },
  dodgedDamageFraction: 0.5,
  effects: [{ kind: 'damage', school: 'physical', coefficient: 1 }],
}

const summonChainedConvicts: EnemySkillDef = {
  id: 'summon-chained-convicts',
  name: 'Summon Chained Convicts',
  coefficient: 0,
  school: 'physical',
  cooldownSeconds: 0,
  telegraphMs: 2000,
  tag: 'summon-convicts',
  tags: ['summon'],
  canCrit: false,
  trigger: 'hp',
  hpFraction: 0.4,
  effects: [
    { kind: 'summon', enemyId: 'chained-convict', level: 67 },
    { kind: 'summon', enemyId: 'chained-convict', level: 67 },
  ],
}

/**
 * Level 67 standard elite, the Oathless Foundry (Step 17.3). It cycles guard and assault stances. Headsman's Axe is a telegraphed heavy
 * that can be interrupted; Final Sentence is a Reprisal that cannot, usable in either stance. At 40% HP it summons 2 level-67 Chained
 * Convicts. Late enrage. Drops 12 tollbrass. Numbers in GAME_DESIGN "Step 17.3 design record".
 */
export const foundryHeadsman: EnemyDef = {
  id: 'foundry-headsman',
  name: 'Foundry Headsman',
  level: 67,
  archetype: 'standard',
  elite: true,
  school: 'physical',
  filler: { school: 'physical', coefficient: 0.7 },
  overrides: { maxHp: 14700, power: 140, consistency: 25, actionTime: 2.2 },
  timePressure: eliteEnrage(175_000),
  traitIds: [STANCE_TRAIT, HP_SUMMON_TRAIT],
  skills: [headsmansAxe, finalSentence, summonChainedConvicts],
  drop: { materialId: 'tollbrass', baseQuantity: 12 },
}

const gavelBlow: EnemySkillDef = {
  id: 'gavel-blow',
  name: 'Gavel Blow',
  coefficient: 2.8,
  school: 'physical',
  cooldownSeconds: 8,
  telegraphMs: 2200,
  tag: 'gavel',
  tags: ['physical', 'attack'],
  canCrit: false,
  interruptMaxHpFraction: 0.045,
  dodgedDamageFraction: 0.5,
  effects: [{ kind: 'damage', school: 'physical', coefficient: 2.8 }],
}

const arbiterMantle: EnemySkillDef = {
  id: 'arbiter-mantle',
  name: 'Brass Mantle',
  coefficient: 0,
  school: 'physical',
  cooldownSeconds: 10,
  tag: 'brass-mantle',
  tags: ['defense'],
  canCrit: false,
  phases: [1],
  effects: [{ kind: 'defenseBonus', multiplier: 1.5, durationSeconds: 4 }],
}

/** The Arbiter's Reprisal: one skill per phase, the same blow with a rising rate. */
function judgment(id: string, name: string, tag: string, phase: number, perMaxHpPercent: number): EnemySkillDef {
  return {
    id,
    name,
    coefficient: 1,
    school: 'physical',
    cooldownSeconds: 10,
    tag,
    tags: ['physical', 'attack'],
    canCrit: false,
    telegraphMs: 3000,
    phases: [phase],
    reprisal: { perMaxHpPercent, maxCoefficient: 2.7 },
    dodgedDamageFraction: 0.5,
    effects: [{ kind: 'damage', school: 'physical', coefficient: 1 }],
  }
}

const summaryJudgment = judgment('summary-judgment', 'Summary Judgment', 'summary-judgment', 1, 0.6)
const graveJudgment = judgment('grave-judgment', 'Grave Judgment', 'grave-judgment', 2, 0.7)
const finalJudgment = judgment('final-judgment', 'Final Judgment', 'final-judgment', 3, 0.8)

/** The Arbiter's Bailiff: one Blade Echo at level 70, built from the Arbiter's stats with the Warden's fractions (the Queen's Court at level 70). */
const summonArbiterEcho: EnemySkillDef = {
  id: 'summon-arbiter-echo',
  name: 'Call the Witness',
  coefficient: 0,
  school: 'physical',
  cooldownSeconds: 0,
  tag: 'summon-witness',
  tags: ['summon'],
  canCrit: false,
  trigger: 'phase',
  phase: 2,
  effects: [
    {
      kind: 'summon',
      enemyId: 'blade-echo',
      level: 70,
      fromSummoner: {
        hpFraction: 0.15,
        armorFraction: 0.75,
        resistanceFraction: 0.75,
        powerFraction: 0.7,
        actionTime: 1.65,
      },
    },
  ],
}

/**
 * Level 70 Brass Assize boss (Step 17.4), without Echo ranks. Gavel Blow is a telegraphed heavy that can be interrupted; each phase has its
 * own Reprisal (a rising rate) that cannot. Phase 1 has a defense mantle, phase 2 calls a Blade Echo, phase 3's pressure is its only enrage.
 * Drops 15 tollbrass. Numbers in GAME_DESIGN "Step 17.4 design record".
 */
export const lastArbiter: EnemyDef = {
  id: 'last-arbiter',
  name: 'Last Arbiter',
  level: 70,
  archetype: 'standard',
  boss: true,
  echoRank: true,
  echoGrowth: 1.19,
  school: 'physical',
  filler: { school: 'physical', coefficient: 0.7 },
  overrides: {
    maxHp: 17000,
    power: 140,
    armorMultiplier: 2.0,
    resistanceMultiplier: 0.4,
    accuracy: 60,
    evasion: 35,
    consistency: 50,
    actionTime: 2.2,
  },
  traitIds: [BOSS_PHASES_TRAIT],
  phases: [
    { phase: 1, name: 'The Hearing' },
    { phase: 2, name: 'The Finding', atOrBelowHpFraction: 0.65 },
    {
      phase: 3,
      name: 'The Sentence',
      atOrBelowHpFraction: 0.3,
      pressureIntervalMs: 3000,
      pressureMaxStacks: 10,
      pressurePower: 1.1,
      pressureDefense: 0.95,
      pressureActionSpeed: 1.05,
    },
  ],
  skills: [gavelBlow, arbiterMantle, summaryJudgment, graveJudgment, finalJudgment, summonArbiterEcho],
  drop: { materialId: 'tollbrass', baseQuantity: 15 },
}

const clutch: EnemySkillDef = {
  id: 'clutch',
  name: 'Clutch',
  coefficient: 1.4,
  school: 'physical',
  cooldownSeconds: 6,
  tag: 'clutch',
  tags: ['physical', 'attack'],
  canCrit: false,
  effects: [{ kind: 'damage', school: 'physical', coefficient: 1.4 }],
}

/**
 * Levels 70-73, the Linden Wards (Step 19.1). The patient the menders keep alive: it regenerates and stands in front. Drops 4 heartresin.
 * Numbers in GAME_DESIGN "Fifth region: The Evertend".
 */
export const lindenPatient: EnemyDef = {
  id: 'linden-patient',
  name: 'Linden Patient',
  level: 70,
  levelMin: 70,
  levelMax: 73,
  archetype: 'standard',
  school: 'physical',
  filler: { school: 'physical' },
  overrides: { armorMultiplier: 1.2, resistanceMultiplier: 1.2, xpMultiplier: 2.8 },
  traitIds: [REGENERATION_TRAIT],
  skills: [clutch],
  drop: { materialId: 'heartresin', baseQuantity: 4 },
}

const restraint: EnemySkillDef = {
  id: 'restraint',
  name: 'Restraint',
  coefficient: 2.4,
  school: 'physical',
  cooldownSeconds: 10,
  telegraphMs: 2200,
  tag: 'restraint',
  tags: ['physical', 'attack'],
  canCrit: true,
  forcedRecovery: { id: 'reset-straps', name: 'Reset Straps', durationMs: 2000, evasion: -20 },
  effects: [{ kind: 'damage', school: 'physical', coefficient: 2.4 }],
}

/** Levels 70-73, the Linden Wards (Step 19.1). Burst: Restraint is followed by a recovery. Drops 3 heartresin. */
export const nightOrderly: EnemyDef = {
  id: 'night-orderly',
  name: 'Night Orderly',
  level: 70,
  levelMin: 70,
  levelMax: 73,
  archetype: 'burst',
  school: 'physical',
  filler: { school: 'physical' },
  overrides: { xpMultiplier: 2.8 },
  skills: [restraint],
  drop: { materialId: 'heartresin', baseQuantity: 3 },
}

/** The Hollow Channeler's mend, stronger and more often. */
const suture: EnemySkillDef = {
  id: 'suture',
  name: 'Suture',
  coefficient: 0,
  school: 'magical',
  cooldownSeconds: 6,
  tag: 'mend',
  tags: ['healing'],
  canCrit: false,
  allyTarget: 'woundedLowestHpPercent',
  effects: [{ kind: 'heal', maxHpFraction: 0.15, healingCoefficient: 0 }],
}

const linenWrap: EnemySkillDef = {
  id: 'linen-wrap',
  name: 'Linen Wrap',
  coefficient: 0,
  school: 'magical',
  cooldownSeconds: 8,
  tag: 'ward',
  tags: ['defense'],
  canCrit: false,
  allyTarget: 'lowestBarrier',
  effects: [{ kind: 'barrier', source: 'magical', coefficient: 3, durationSeconds: 8 }],
}

const lampSpark: EnemySkillDef = {
  id: 'lamp-spark',
  name: 'Lamp Spark',
  coefficient: 0.8,
  school: 'magical',
  cooldownSeconds: 0,
  tag: 'lamp-spark',
  tags: ['magical', 'attack'],
  canCrit: false,
  effects: [{ kind: 'damage', school: 'magical', coefficient: 0.8 }],
}

/** Levels 70-73, the Linden Wards (Step 19.1). The mender: heals and shields its patients; low Armor and Resistance. Drops 3 heartresin. */
export const wardSister: EnemyDef = {
  id: 'ward-sister',
  name: 'Ward Sister',
  level: 70,
  levelMin: 70,
  levelMax: 73,
  archetype: 'support',
  school: 'magical',
  filler: { school: 'magical' },
  overrides: { armorMultiplier: 0.6, resistanceMultiplier: 0.6, xpMultiplier: 2.8 },
  skills: [suture, linenWrap, lampSpark],
  drop: { materialId: 'heartresin', baseQuantity: 3 },
}

const stretcherBlow: EnemySkillDef = {
  id: 'stretcher-blow',
  name: 'Stretcher Blow',
  coefficient: 3.2,
  school: 'physical',
  cooldownSeconds: 7,
  tag: 'stretcher',
  tags: ['physical', 'attack'],
  canCrit: false,
  telegraphMs: 2000,
  interruptMaxHpFraction: 0.05,
  dodgedDamageFraction: 0.5,
  effects: [{ kind: 'damage', school: 'physical', coefficient: 3.2 }],
}

const summonWardSisters: EnemySkillDef = {
  id: 'summon-ward-sisters',
  name: 'Ring for the Sisters',
  coefficient: 0,
  school: 'physical',
  cooldownSeconds: 0,
  telegraphMs: 2000,
  tag: 'summon-sisters',
  tags: ['summon'],
  canCrit: false,
  trigger: 'hp',
  hpFraction: 0.7,
  effects: [
    { kind: 'summon', enemyId: 'ward-sister', level: 73 },
    { kind: 'summon', enemyId: 'ward-sister', level: 73 },
    { kind: 'summon', enemyId: 'ward-sister', level: 73 },
  ],
}

/**
 * Level 73 standard elite, the Linden Wards (Step 19.1). Stretcher Blow is a telegraphed heavy that can be interrupted. At 70% HP he rings
 * for 3 level-73 Ward Sisters, so the hero must choose who to kill first. Late enrage. Drops 12 heartresin.
 */
export const lamplessPorter: EnemyDef = {
  id: 'lampless-porter',
  name: 'Lampless Porter',
  level: 73,
  archetype: 'standard',
  elite: true,
  school: 'physical',
  filler: { school: 'physical', coefficient: 0.7 },
  overrides: { maxHp: 14630, power: 162, consistency: 25, actionTime: 2.2 },
  timePressure: eliteEnrage(180_000),
  traitIds: [HP_SUMMON_TRAIT],
  skills: [stretcherBlow, summonWardSisters],
  drop: { materialId: 'heartresin', baseQuantity: 12 },
}

const drownedBreath: EnemySkillDef = {
  id: 'drowned-breath',
  name: 'Drowned Breath',
  coefficient: 2.4,
  school: 'magical',
  cooldownSeconds: 10,
  telegraphMs: 2200,
  tag: 'drowned-breath',
  tags: ['magical', 'attack'],
  canCrit: true,
  forcedRecovery: { id: 'gasp', name: 'Gasp', durationMs: 2000, evasion: -20 },
  effects: [{ kind: 'damage', school: 'magical', coefficient: 2.4 }],
}

/** Levels 73-76, the Stillwater Cisterns (Step 19.2). Burst: Drowned Breath is followed by a recovery. Drops 3 heartresin. */
export const cisternSleeper: EnemyDef = {
  id: 'cistern-sleeper',
  name: 'Cistern Sleeper',
  level: 73,
  levelMin: 73,
  levelMax: 76,
  archetype: 'burst',
  school: 'magical',
  filler: { school: 'magical' },
  overrides: { xpMultiplier: 2.8 },
  skills: [drownedBreath],
  drop: { materialId: 'heartresin', baseQuantity: 3 },
}

/** A stronger, faster mend than the Hollow Channeler's (Step 19.2 option 1). */
const draught: EnemySkillDef = {
  id: 'draught',
  name: 'Draught',
  coefficient: 0,
  school: 'magical',
  cooldownSeconds: 6,
  tag: 'mend',
  tags: ['healing'],
  canCrit: false,
  allyTarget: 'woundedLowestHpPercent',
  effects: [{ kind: 'heal', maxHpFraction: 0.15, healingCoefficient: 0 }],
}

const stillVeil: EnemySkillDef = {
  id: 'still-veil',
  name: 'Still Veil',
  coefficient: 0,
  school: 'magical',
  cooldownSeconds: 8,
  tag: 'ward',
  tags: ['defense'],
  canCrit: false,
  allyTarget: 'lowestBarrier',
  effects: [{ kind: 'barrier', source: 'magical', coefficient: 3, durationSeconds: 8 }],
}

const coldSplash: EnemySkillDef = {
  id: 'cold-splash',
  name: 'Cold Splash',
  coefficient: 0.8,
  school: 'magical',
  cooldownSeconds: 0,
  tag: 'cold-splash',
  tags: ['magical', 'attack'],
  canCrit: false,
  effects: [{ kind: 'damage', school: 'magical', coefficient: 0.8 }],
}

/** Levels 73-76, the Stillwater Cisterns (Step 19.2). The mender: heals and shields the sleepers; low Armor and Resistance. Drops 3 heartresin. */
export const fontCupbearer: EnemyDef = {
  id: 'font-cupbearer',
  name: 'Font Cupbearer',
  level: 73,
  levelMin: 73,
  levelMax: 76,
  archetype: 'support',
  school: 'magical',
  filler: { school: 'magical' },
  overrides: { armorMultiplier: 0.6, resistanceMultiplier: 0.6, xpMultiplier: 2.8 },
  skills: [draught, stillVeil, coldSplash],
  drop: { materialId: 'heartresin', baseQuantity: 3 },
}

const drowningAlms: EnemySkillDef = {
  id: 'drowning-alms',
  name: 'Drowning Alms',
  coefficient: 2.4,
  school: 'magical',
  cooldownSeconds: 7,
  tag: 'alms',
  tags: ['magical', 'attack'],
  canCrit: false,
  telegraphMs: 2000,
  interruptMaxHpFraction: 0.05,
  dodgedDamageFraction: 0.5,
  breaksBarrier: true,
  effects: [{ kind: 'damage', school: 'magical', coefficient: 2.4 }],
}

const openTheFont: EnemySkillDef = {
  id: 'open-the-font',
  name: 'Open the Font',
  coefficient: 0,
  school: 'magical',
  cooldownSeconds: 0,
  telegraphMs: 2000,
  tag: 'summon-cupbearers',
  tags: ['summon'],
  canCrit: false,
  trigger: 'hp',
  hpFraction: 0.7,
  effects: [
    { kind: 'summon', enemyId: 'cistern-sleeper', level: 76 },
    { kind: 'summon', enemyId: 'font-cupbearer', level: 76 },
    { kind: 'summon', enemyId: 'font-cupbearer', level: 76 },
  ],
}

/**
 * Level 76 standard elite, the Stillwater Cisterns (Step 19.2). Drowning Alms is a telegraphed heavy that can be interrupted and that breaks barriers. At 70% HP
 * the font opens: a level-76 Cistern Sleeper and 2 Font Cupbearers, so the hero must choose who to kill first. Late enrage.
 * Drops 12 heartresin.
 */
export const cisternAlmoner: EnemyDef = {
  id: 'cistern-almoner',
  name: 'Cistern Almoner',
  level: 76,
  archetype: 'standard',
  elite: true,
  school: 'magical',
  filler: { school: 'magical', coefficient: 0.7 },
  overrides: { maxHp: 14400, power: 168, consistency: 25, actionTime: 2.2 },
  timePressure: eliteEnrage(180_000),
  traitIds: [HP_SUMMON_TRAIT],
  skills: [drowningAlms, openTheFont],
  drop: { materialId: 'heartresin', baseQuantity: 12 },
}

const shearingCut: EnemySkillDef = {
  id: 'shearing-cut',
  name: 'Shearing Cut',
  coefficient: 2.6,
  school: 'physical',
  cooldownSeconds: 10,
  telegraphMs: 2200,
  tag: 'shearing-cut',
  tags: ['physical', 'attack'],
  canCrit: true,
  forcedRecovery: { id: 'free-the-blade', name: 'Free the Blade', durationMs: 2000, evasion: -20 },
  effects: [{ kind: 'damage', school: 'physical', coefficient: 2.6 }],
}

/** Levels 74-77, the Suture Orchard (Step 19.3). The threat: Shearing Cut is followed by a recovery. Drops 3 heartresin. */
export const orchardPruner: EnemyDef = {
  id: 'orchard-pruner',
  name: 'Orchard Pruner',
  level: 74,
  levelMin: 74,
  levelMax: 77,
  archetype: 'burst',
  school: 'physical',
  filler: { school: 'physical' },
  overrides: { hpMultiplier: 1.6, powerMultiplier: 2, xpMultiplier: 2.8 },
  skills: [shearingCut],
  drop: { materialId: 'heartresin', baseQuantity: 3 },
}

const splice: EnemySkillDef = {
  id: 'splice',
  name: 'Splice',
  coefficient: 0,
  school: 'magical',
  cooldownSeconds: 6,
  tag: 'mend',
  tags: ['healing'],
  canCrit: false,
  allyTarget: 'woundedLowestHpPercent',
  effects: [{ kind: 'heal', maxHpFraction: 0.15, healingCoefficient: 0 }],
}

const barkBinding: EnemySkillDef = {
  id: 'bark-binding',
  name: 'Bark Binding',
  coefficient: 0,
  school: 'magical',
  cooldownSeconds: 8,
  tag: 'ward',
  tags: ['defense'],
  canCrit: false,
  allyTarget: 'lowestBarrier',
  effects: [{ kind: 'barrier', source: 'magical', coefficient: 3, durationSeconds: 8 }],
}

const twineLash: EnemySkillDef = {
  id: 'twine-lash',
  name: 'Twine Lash',
  coefficient: 0.8,
  school: 'physical',
  cooldownSeconds: 0,
  tag: 'twine-lash',
  tags: ['physical', 'attack'],
  canCrit: false,
  effects: [{ kind: 'damage', school: 'physical', coefficient: 0.8 }],
}

/** Levels 74-77, the Suture Orchard (Step 19.3). The mender and protector: heals and shields the pruners; low Armor and Resistance. Drops 3 heartresin. */
export const graftTender: EnemyDef = {
  id: 'graft-tender',
  name: 'Graft Tender',
  level: 74,
  levelMin: 74,
  levelMax: 77,
  archetype: 'support',
  school: 'physical',
  filler: { school: 'physical' },
  overrides: { armorMultiplier: 0.6, resistanceMultiplier: 0.6, xpMultiplier: 2.8 },
  skills: [splice, barkBinding, twineLash],
  drop: { materialId: 'heartresin', baseQuantity: 3 },
}

const amputate: EnemySkillDef = {
  id: 'amputate',
  name: 'Amputate',
  coefficient: 2.6,
  school: 'physical',
  cooldownSeconds: 7,
  tag: 'amputate',
  tags: ['physical', 'attack'],
  canCrit: false,
  telegraphMs: 2000,
  interruptMaxHpFraction: 0.04,
  dodgedDamageFraction: 0.5,
  effects: [{ kind: 'damage', school: 'physical', coefficient: 2.6 }],
}

const callTheGraftings: EnemySkillDef = {
  id: 'call-the-graftings',
  name: 'Call the Graftings',
  coefficient: 0,
  school: 'physical',
  cooldownSeconds: 0,
  telegraphMs: 2000,
  tag: 'summon-graftings',
  tags: ['summon'],
  canCrit: false,
  trigger: 'hp',
  hpFraction: 0.4,
  effects: [
    { kind: 'summon', enemyId: 'orchard-pruner', level: 77 },
    { kind: 'summon', enemyId: 'graft-tender', level: 77 },
    { kind: 'summon', enemyId: 'graft-tender', level: 77 },
  ],
}

/**
 * Level 77 standard elite, the Suture Orchard (Step 19.3). Amputate is a telegraphed heavy that can be interrupted. At 40% HP he calls a level-77 Orchard Pruner and 2 Graft Tenders, so the hero must choose who to kill first. Late enrage.
 * Drops 12 heartresin.
 */
export const graftSurgeon: EnemyDef = {
  id: 'graft-surgeon',
  name: 'Graft Surgeon',
  level: 77,
  archetype: 'standard',
  elite: true,
  school: 'physical',
  filler: { school: 'physical', coefficient: 0.7 },
  overrides: { maxHp: 14400, power: 165, consistency: 25, actionTime: 2.2 },
  timePressure: eliteEnrage(180_000),
  traitIds: [HP_SUMMON_TRAIT],
  skills: [amputate, callTheGraftings],
  drop: { materialId: 'heartresin', baseQuantity: 12 },
}

const nightSuture: EnemySkillDef = {
  id: 'night-suture',
  name: 'Suture',
  coefficient: 0,
  school: 'magical',
  cooldownSeconds: 10,
  tag: 'mend',
  tags: ['healing'],
  canCrit: false,
  allyTarget: 'woundedLowestHpPercent',
  effects: [{ kind: 'heal', maxHpFraction: 0.06, healingCoefficient: 0 }],
}

const nightLinen: EnemySkillDef = {
  id: 'night-linen',
  name: 'Linen Wrap',
  coefficient: 0,
  school: 'magical',
  cooldownSeconds: 10,
  tag: 'ward',
  tags: ['defense'],
  canCrit: false,
  allyTarget: 'lowestBarrier',
  effects: [{ kind: 'barrier', source: 'magical', coefficient: 1.5, durationSeconds: 8 }],
}

/**
 * Level 79, the Last Bedside (Step 19.4). The Matron's mender, only ever summoned: the Ward Sister's kit with the shared starting mend,
 * because a mend is a share of the patient's maximum HP and the Matron's is large. Low Armor and Resistance. Drops 3 heartresin.
 */
export const nightNurse: EnemyDef = {
  id: 'night-nurse',
  name: 'Night Nurse',
  level: 79,
  archetype: 'support',
  school: 'magical',
  filler: { school: 'magical' },
  overrides: { armorMultiplier: 0.6, resistanceMultiplier: 0.6 },
  skills: [nightSuture, nightLinen, lampSpark],
  drop: { materialId: 'heartresin', baseQuantity: 3 },
}

const sleepNow: EnemySkillDef = {
  id: 'sleep-now',
  name: 'Sleep Now',
  coefficient: 2.6,
  school: 'magical',
  cooldownSeconds: 8,
  telegraphMs: 2200,
  tag: 'sleep-now',
  tags: ['magical', 'attack'],
  canCrit: false,
  interruptMaxHpFraction: 0.08,
  dodgedDamageFraction: 0.5,
  breaksBarrier: true,
  effects: [{ kind: 'damage', school: 'magical', coefficient: 2.6 }],
}

const drawnCurtains: EnemySkillDef = {
  id: 'drawn-curtains',
  name: 'Drawn Curtains',
  coefficient: 0,
  school: 'magical',
  cooldownSeconds: 10,
  tag: 'drawn-curtains',
  tags: ['defense'],
  canCrit: false,
  phases: [1],
  effects: [{ kind: 'defenseBonus', multiplier: 1.5, durationSeconds: 4 }],
}

const bitterDose: EnemySkillDef = {
  id: 'bitter-dose',
  name: 'Bitter Dose',
  coefficient: 2.6,
  school: 'physical',
  cooldownSeconds: 7,
  telegraphMs: 2500,
  tag: 'bitter-dose',
  tags: ['physical', 'attack'],
  canCrit: false,
  phases: [2, 3],
  interruptMaxHpFraction: 0.08,
  dodgedDamageFraction: 0.5,
  effects: [{ kind: 'damage', school: 'physical', coefficient: 2.6 }],
}

/** The Matron's call on entering phase 2 or 3: Night Nurses at level 79. */
function nurseCall(id: string, name: string, phase: number, count: number): EnemySkillDef {
  return {
    id,
    name,
    coefficient: 0,
    school: 'magical',
    cooldownSeconds: 0,
    tag: 'summon-nurses',
    tags: ['summon'],
    canCrit: false,
    trigger: 'phase',
    phase,
    effects: Array.from({ length: count }, () => ({ kind: 'summon' as const, enemyId: 'night-nurse', level: 79 })),
  }
}

const nightWatchCall = nurseCall('call-the-night-watch', 'Call the Night Watch', 2, 3)
const longVigilCall = nurseCall('call-the-long-vigil', 'Call the Long Vigil', 3, 1)

/**
 * Level 79 Evertend boss (Step 19.4), without Echo ranks. Sleep Now and, from phase 2, Bitter Dose are telegraphed heavies that can be
 * interrupted. Phase 1 has a defense mantle, phases 2 and 3 call Night Nurses on entry, and phase 3's pressure is her only enrage.
 * Drops 15 heartresin. Numbers in GAME_DESIGN "Step 19.4 design record".
 */
export const matronEverwake: EnemyDef = {
  id: 'matron-everwake',
  name: 'Matron Everwake',
  level: 79,
  archetype: 'standard',
  boss: true,
  school: 'magical',
  filler: { school: 'magical', coefficient: 0.7 },
  overrides: {
    maxHp: 22000,
    power: 120,
    armorMultiplier: 2.0,
    resistanceMultiplier: 0.75,
    accuracy: 60,
    evasion: 35,
    consistency: 50,
    actionTime: 2.2,
  },
  traitIds: [BOSS_PHASES_TRAIT],
  phases: [
    { phase: 1, name: 'The Rounds' },
    { phase: 2, name: 'The Night Watch', atOrBelowHpFraction: 0.65 },
    {
      phase: 3,
      name: 'The Long Vigil',
      atOrBelowHpFraction: 0.2,
      pressureIntervalMs: 3000,
      pressureMaxStacks: 10,
      pressurePower: 1.1,
      pressureDefense: 0.95,
      pressureActionSpeed: 1.05,
    },
  ],
  skills: [sleepNow, drawnCurtains, bitterDose, nightWatchCall, longVigilCall],
  drop: { materialId: 'heartresin', baseQuantity: 15 },
}

export const enemies: { [id: string]: EnemyDef } = {
  [standardDummy.id]: standardDummy,
  [fractureShardling.id]: fractureShardling,
  [starvedWolf.id]: starvedWolf,
  [deserter.id]: deserter,
  [blightSpider.id]: blightSpider,
  [thornbeast.id]: thornbeast,
  [fractureWisp.id]: fractureWisp,
  [hollowSentry.id]: hollowSentry,
  [fallenArbalist.id]: fallenArbalist,
  [oathboundEcho.id]: oathboundEcho,
  [rootmawStalker.id]: rootmawStalker,
  [echoKnight.id]: echoKnight,
  [fracturedWarden.id]: fracturedWarden,
  [bladeEcho.id]: bladeEcho,
  [wardEcho.id]: wardEcho,
  [mireLeech.id]: mireLeech,
  [causewayRaider.id]: causewayRaider,
  [drownedBulwark.id]: drownedBulwark,
  [tideboundColossus.id]: tideboundColossus,
  [riftShade.id]: riftShade,
  [hollowChanneler.id]: hollowChanneler,
  [riftbornBrute.id]: riftbornBrute,
  [hollowmawReaver.id]: hollowmawReaver,
  [cinderImp.id]: cinderImp,
  [slagGolem.id]: slagGolem,
  [pyreAcolyte.id]: pyreAcolyte,
  [emberwroughtTyrant.id]: emberwroughtTyrant,
  [barbedStalker.id]: barbedStalker,
  [venomhideCrawler.id]: venomhideCrawler,
  [thornwitch.id]: thornwitch,
  [briarMatriarch.id]: briarMatriarch,
  [sunderedSovereign.id]: sunderedSovereign,
  [rimeHound.id]: rimeHound,
  [frostboundSentinel.id]: frostboundSentinel,
  [rimecaller.id]: rimecaller,
  [rimefangAlpha.id]: rimefangAlpha,
  [shiverglassWisp.id]: shiverglassWisp,
  [mirrorShade.id]: mirrorShade,
  [glassHierophant.id]: glassHierophant,
  [barrowWight.id]: barrowWight,
  [cairnArcher.id]: cairnArcher,
  [cairnThane.id]: cairnThane,
  [paleRegent.id]: paleRegent,
  [gloomCrawler.id]: gloomCrawler,
  [deepstoneSentry.id]: deepstoneSentry,
  [sporeTender.id]: sporeTender,
  [blightmawBroodmother.id]: blightmawBroodmother,
  [glowcapWisp.id]: glowcapWisp,
  [lanternShade.id]: lanternShade,
  [lanternOracle.id]: lanternOracle,
  [ossuaryGhoul.id]: ossuaryGhoul,
  [marrowSlinger.id]: marrowSlinger,
  [ossuaryWarlord.id]: ossuaryWarlord,
  [lightlessQueen.id]: lightlessQueen,
  [tollHound.id]: tollHound,
  [stoneJuror.id]: stoneJuror,
  [writKeeper.id]: writKeeper,
  [brazenBailiff.id]: brazenBailiff,
  [murmurMoth.id]: murmurMoth,
  [hushedClerk.id]: hushedClerk,
  [quietAdvocate.id]: quietAdvocate,
  [chainedConvict.id]: chainedConvict,
  [nailcaster.id]: nailcaster,
  [foundryHeadsman.id]: foundryHeadsman,
  [lastArbiter.id]: lastArbiter,
  [lindenPatient.id]: lindenPatient,
  [nightOrderly.id]: nightOrderly,
  [wardSister.id]: wardSister,
  [lamplessPorter.id]: lamplessPorter,
  [cisternSleeper.id]: cisternSleeper,
  [fontCupbearer.id]: fontCupbearer,
  [cisternAlmoner.id]: cisternAlmoner,
  [orchardPruner.id]: orchardPruner,
  [graftTender.id]: graftTender,
  [graftSurgeon.id]: graftSurgeon,
  [nightNurse.id]: nightNurse,
  [matronEverwake.id]: matronEverwake,
}
