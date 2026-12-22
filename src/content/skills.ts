import { EXECUTE_TAG, MARK_EXPLOIT_TAG } from '../sim/classes/assassin.ts'
import { FURY_GENERATOR_TAG, FURY_SPENDER_TAG } from '../sim/classes/warrior.ts'
import { SPELL_TAG, WEAPON_TAG } from '../sim/classes/spellbladeAdjust.ts'
import type { SkillDef } from '../sim/types.ts'

// Venom Edge has no listed resource cost. Its status chance is 100% before the application clamp.
// Driving Blow's authored 15 Fury is the ordinary 5 plus 10. The allocated node adds 5 in the warrior module.

const drivingBlow = {
  id: 'driving-blow',
  name: 'Driving Blow',
  cost: 0,
  cooldownSeconds: 3,
  actionTimeCoefficient: 1,
  tags: ['physical', 'attack', FURY_GENERATOR_TAG],
  target: 'single',
  effects: [
    { kind: 'damage', school: 'physical', coefficient: 1.3 },
    { kind: 'resource', base: 15 },
  ],
} satisfies SkillDef

const cleave = {
  id: 'cleave',
  name: 'Cleave',
  cost: 25,
  cooldownSeconds: 5,
  actionTimeCoefficient: 1.15,
  tags: ['physical', 'attack', FURY_SPENDER_TAG],
  target: 'all',
  effects: [{ kind: 'damage', school: 'physical', coefficient: 0.8 }],
} satisfies SkillDef

const recklessStrike = {
  id: 'reckless-strike',
  name: 'Reckless Strike',
  cost: 40,
  cooldownSeconds: 8,
  actionTimeCoefficient: 1.35,
  tags: ['physical', 'attack', FURY_SPENDER_TAG],
  requires: { mainHand: 'twoHanded' },
  target: 'single',
  effects: [
    { kind: 'damage', school: 'physical', coefficient: 2.2 },
    { kind: 'incomingDamage', multiplier: 1.2 },
  ],
} satisfies SkillDef

const shieldBrace = {
  id: 'shield-brace',
  name: 'Shield Brace',
  cost: 0,
  cooldownSeconds: 8,
  actionTimeCoefficient: 0.75,
  tags: ['defense'],
  requires: { offHand: 'shield' },
  target: 'single',
  effects: [{ kind: 'damageReduction', fraction: 0.4 }],
} satisfies SkillDef

const secondWind = {
  id: 'second-wind',
  name: 'Second Wind',
  cost: 50,
  cooldownSeconds: 15,
  actionTimeCoefficient: 1,
  tags: ['heal', FURY_SPENDER_TAG],
  target: 'single',
  effects: [{ kind: 'heal', maxHpFraction: 0.1, healingCoefficient: 0.5 }],
} satisfies SkillDef

const sunderingBlow = {
  id: 'sundering-blow',
  name: 'Sundering Blow',
  cost: 20,
  cooldownSeconds: 6,
  actionTimeCoefficient: 1,
  tags: ['physical', 'attack', FURY_SPENDER_TAG],
  target: 'single',
  effects: [
    { kind: 'damage', school: 'physical', coefficient: 1.5 },
    { kind: 'applyStatus', statusId: 'expose', baseChance: 1, armorMagnitude: 0.3 },
  ],
} satisfies SkillDef

// Execute's listed coefficient is replaced by the class formula before the hit.
const markForDeath = {
  id: 'mark-for-death',
  name: 'Mark for Death',
  cost: 0,
  cooldownSeconds: 6,
  actionTimeCoefficient: 0.5,
  tags: ['mark'],
  target: 'single',
  effects: [{ kind: 'applyStatus', statusId: 'mark', baseChance: 1, durationSeconds: 8 }],
} satisfies SkillDef

const shadowCut = {
  id: 'shadow-cut',
  name: 'Shadow Cut',
  cost: 0,
  cooldownSeconds: 3,
  actionTimeCoefficient: 0.8,
  tags: ['physical', 'attack', MARK_EXPLOIT_TAG],
  target: 'single',
  effects: [{ kind: 'damage', school: 'physical', coefficient: 1.1 }],
} satisfies SkillDef

const execute = {
  id: 'execute',
  name: 'Execute',
  cost: 0,
  cooldownSeconds: 8,
  actionTimeCoefficient: 1.1,
  tags: ['physical', 'attack', EXECUTE_TAG],
  target: 'single',
  effects: [{ kind: 'damage', school: 'physical', coefficient: 1 }],
} satisfies SkillDef

const huntersMark = {
  id: 'hunters-mark',
  name: "Hunter's Mark",
  cost: 0,
  cooldownSeconds: 8,
  actionTimeCoefficient: 0.5,
  tags: ['mark'],
  target: 'single',
  effects: [{ kind: 'reveal' }, { kind: 'resource', base: 20 }],
} satisfies SkillDef

const snareTrap = {
  id: 'snare-trap',
  name: 'Snare Trap',
  cost: 25,
  cooldownSeconds: 8,
  actionTimeCoefficient: 1,
  tags: ['physical', 'trap'],
  target: 'single',
  effects: [{ kind: 'armTrap', baseChance: 0.75 }],
} satisfies SkillDef

const piercingArrow = {
  id: 'piercing-arrow',
  name: 'Piercing Arrow',
  cost: 20,
  cooldownSeconds: 5,
  actionTimeCoefficient: 1,
  tags: ['physical', 'attack'],
  target: 'single',
  effects: [{ kind: 'damage', school: 'physical', coefficient: 2.2, armorPenetrationBonus: 0.3 }],
} satisfies SkillDef

const flameArrow = {
  id: 'flame-arrow',
  name: 'Flame Arrow',
  cost: 20,
  cooldownSeconds: 6,
  actionTimeCoefficient: 1,
  tags: ['magical', 'fire', 'attack'],
  ammoCost: 1,
  target: 'single',
  effects: [
    { kind: 'damage', school: 'magical', coefficient: 1, power: 'physical' },
    { kind: 'applyStatus', statusId: 'burn', baseChance: 1, coefficient: 0.1, power: 'physical' },
  ],
} satisfies SkillDef

const smokeStep = {
  id: 'smoke-step',
  name: 'Smoke Step',
  cost: 0,
  cooldownSeconds: 8,
  actionTimeCoefficient: 0.5,
  tags: ['defense'],
  target: 'single',
  effects: [{ kind: 'evasion', amount: 30 }],
} satisfies SkillDef

const venomEdge = {
  id: 'venom-edge',
  name: 'Venom Edge',
  cost: 0,
  cooldownSeconds: 4,
  actionTimeCoefficient: 0.9,
  tags: ['physical', 'attack'],
  target: 'single',
  effects: [
    { kind: 'damage', school: 'physical', coefficient: 0.9 },
    { kind: 'applyStatus', statusId: 'poison', baseChance: 1, coefficient: 0.12, power: 'physical' },
  ],
} satisfies SkillDef

const fanOfKnives = {
  id: 'fan-of-knives',
  name: 'Fan of Knives',
  cost: 0,
  cooldownSeconds: 6,
  actionTimeCoefficient: 1.1,
  tags: ['physical', 'attack'],
  target: 'all',
  effects: [{ kind: 'damage', school: 'physical', coefficient: 0.7 }],
} satisfies SkillDef

const aimedShot = {
  id: 'aimed-shot',
  name: 'Aimed Shot',
  cost: 40,
  cooldownSeconds: 5,
  actionTimeCoefficient: 1.2,
  tags: ['physical', 'attack'],
  target: 'single',
  effects: [{ kind: 'damage', school: 'physical', coefficient: 3.04 }],
} satisfies SkillDef

const fadeBack = {
  id: 'fade-back',
  name: 'Fade Back',
  cost: 0,
  cooldownSeconds: 16,
  actionTimeCoefficient: 0.5,
  tags: ['defense'],
  target: 'single',
  effects: [
    { kind: 'evasion', amount: 30 },
    { kind: 'skillDodge', durationSeconds: 3 },
  ],
} satisfies SkillDef

const volley = {
  id: 'volley',
  name: 'Volley',
  cost: 30,
  cooldownSeconds: 6,
  actionTimeCoefficient: 1.2,
  tags: ['physical', 'attack'],
  target: 'all',
  effects: [{ kind: 'damage', school: 'physical', coefficient: 0.65 }],
} satisfies SkillDef

const arcaneBolt = {
  id: 'arcane-bolt',
  name: 'Arcane Bolt',
  cost: 5,
  cooldownSeconds: 0,
  actionTimeCoefficient: 0.8,
  tags: ['magical', 'arcane', 'attack'],
  target: 'single',
  effects: [{ kind: 'damage', school: 'magical', coefficient: 0.9 }],
} satisfies SkillDef

const fireball = {
  id: 'fireball',
  name: 'Fireball',
  cost: 30,
  cooldownSeconds: 6,
  actionTimeCoefficient: 1.2,
  tags: ['magical', 'fire', 'attack'],
  target: 'all',
  effects: [
    { kind: 'damage', school: 'magical', coefficient: 1 },
    { kind: 'applyStatus', statusId: 'burn', baseChance: 1, coefficient: 0.12, power: 'magical' },
  ],
} satisfies SkillDef

const frostLance = {
  id: 'frost-lance',
  name: 'Frost Lance',
  cost: 20,
  cooldownSeconds: 4,
  actionTimeCoefficient: 1,
  tags: ['magical', 'frost', 'attack'],
  target: 'single',
  effects: [
    { kind: 'damage', school: 'magical', coefficient: 1.1 },
    { kind: 'applyStatus', statusId: 'chill', baseChance: 1 },
  ],
} satisfies SkillDef

const chainLightning = {
  id: 'chain-lightning',
  name: 'Chain Lightning',
  cost: 25,
  cooldownSeconds: 6,
  actionTimeCoefficient: 1.1,
  tags: ['magical', 'lightning', 'attack'],
  target: 'single',
  effects: [{ kind: 'chain', school: 'magical', coefficient: 1.2, decay: 0.75, maxTargets: 4, delaySeconds: 0.25 }],
} satisfies SkillDef

const manaWard = {
  id: 'mana-ward',
  name: 'Mana Ward',
  cost: 30,
  cooldownSeconds: 10,
  actionTimeCoefficient: 0.75,
  tags: ['defense', 'magical', 'arcane'],
  target: 'single',
  effects: [{ kind: 'barrier', source: 'magical', coefficient: 0.65, durationSeconds: 8 }],
} satisfies SkillDef

const arcaneRecovery = {
  id: 'arcane-recovery',
  name: 'Arcane Recovery',
  cost: 0,
  cooldownSeconds: 10,
  actionTimeCoefficient: 1,
  tags: ['arcane', 'recovery'],
  target: 'single',
  effects: [{ kind: 'resource', base: 30 }],
} satisfies SkillDef

const smite = {
  id: 'smite',
  name: 'Smite',
  cost: 0,
  cooldownSeconds: 3,
  actionTimeCoefficient: 1,
  tags: ['magical', 'attack'],
  target: 'single',
  effects: [{ kind: 'damage', school: 'magical', coefficient: 1.3 }],
} satisfies SkillDef

const mend = {
  id: 'mend',
  name: 'Mend',
  cost: 25,
  cooldownSeconds: 5,
  actionTimeCoefficient: 1,
  tags: ['heal'],
  target: 'single',
  effects: [
    { kind: 'heal', maxHpFraction: 0, healingCoefficient: 1.2 },
    { kind: 'cleanse', statusIds: ['bleed', 'poison'], limit: 1 },
  ],
} satisfies SkillDef

const ward = {
  id: 'ward',
  name: 'Ward',
  cost: 30,
  cooldownSeconds: 10,
  actionTimeCoefficient: 0.75,
  tags: ['defense'],
  target: 'single',
  effects: [{ kind: 'barrier', source: 'healing', coefficient: 1.5, durationSeconds: 8 }],
} satisfies SkillDef

const judgment = {
  id: 'judgment',
  name: 'Judgment',
  cost: 40,
  cooldownSeconds: 10,
  actionTimeCoefficient: 1.2,
  tags: ['magical', 'attack'],
  target: 'single',
  effects: [{ kind: 'damage', school: 'magical', coefficient: 2.5 }],
} satisfies SkillDef

const consecration = {
  id: 'consecration',
  name: 'Consecration',
  cost: 40,
  cooldownSeconds: 15,
  actionTimeCoefficient: 1.2,
  tags: ['magical', 'heal'],
  target: 'all',
  effects: [
    {
      kind: 'field',
      durationSeconds: 8,
      tickSeconds: 2,
      damageSchool: 'magical',
      damageCoefficient: 0.35,
      healCoefficient: 0.25,
    },
  ],
} satisfies SkillDef

const penance = {
  id: 'penance',
  name: 'Penance',
  cost: 0,
  cooldownSeconds: 10,
  actionTimeCoefficient: 1,
  tags: ['faith'],
  target: 'single',
  effects: [
    { kind: 'loseHp', maxHpFraction: 0.1, preventFatal: true },
    { kind: 'resource', base: 25 },
  ],
} satisfies SkillDef

/**
 * Elemental Convergence invocations. Each costs no Mana, has no cooldown, and uses a 1.0x
 * caster action time. They carry no element tag, so they do not feed Convergence again.
 * The stored invocation gates them. They sit in the Convergence slot, not the loadout.
 */
const BURN_ON_HIT = { kind: 'applyStatus', statusId: 'burn', baseChance: 1, coefficient: 0.12, power: 'magical' } as const
const CHILL_ON_HIT = { kind: 'applyStatus', statusId: 'chill', baseChance: 1 } as const

const thermalRupture = {
  id: 'thermal-rupture',
  name: 'Thermal Rupture',
  cost: 0,
  cooldownSeconds: 0,
  actionTimeCoefficient: 1,
  tags: ['magical', 'convergence', 'attack'],
  target: 'single',
  effects: [{ kind: 'damage', school: 'magical', coefficient: 2.2 }],
} satisfies SkillDef

const stormglassAegis = {
  id: 'stormglass-aegis',
  name: 'Stormglass Aegis',
  cost: 0,
  cooldownSeconds: 0,
  actionTimeCoefficient: 1,
  tags: ['magical', 'convergence', 'defense'],
  target: 'single',
  effects: [{ kind: 'barrier', source: 'magical', coefficient: 1.4, durationSeconds: 8 }],
} satisfies SkillDef

const steamBurst = {
  id: 'steam-burst',
  name: 'Steam Burst',
  cost: 0,
  cooldownSeconds: 0,
  actionTimeCoefficient: 1,
  tags: ['magical', 'convergence', 'attack'],
  target: 'all',
  effects: [
    { kind: 'damage', school: 'magical', coefficient: 1.2 },
    { kind: 'actionDelay', delaySeconds: 0.75 },
  ],
} satisfies SkillDef

const plasmaLance = {
  id: 'plasma-lance',
  name: 'Plasma Lance',
  cost: 0,
  cooldownSeconds: 0,
  actionTimeCoefficient: 1,
  tags: ['magical', 'convergence', 'attack'],
  target: 'single',
  effects: [{ kind: 'damage', school: 'magical', coefficient: 1.8, magicalPenetrationBonus: 0.3 }, BURN_ON_HIT],
} satisfies SkillDef

const flashFreeze = {
  id: 'flash-freeze',
  name: 'Flash Freeze',
  cost: 0,
  cooldownSeconds: 0,
  actionTimeCoefficient: 1,
  tags: ['magical', 'convergence', 'attack'],
  target: 'all',
  effects: [{ kind: 'damage', school: 'magical', coefficient: 1 }, CHILL_ON_HIT, CHILL_ON_HIT],
} satisfies SkillDef

const supercell = {
  id: 'supercell',
  name: 'Supercell',
  cost: 0,
  cooldownSeconds: 0,
  actionTimeCoefficient: 1,
  tags: ['magical', 'convergence', 'attack'],
  target: 'single',
  effects: [
    {
      kind: 'chain',
      school: 'magical',
      coefficient: 1.6,
      decay: 1,
      followCoefficient: 1,
      maxTargets: 4,
      delaySeconds: 0,
      firstStatus: BURN_ON_HIT,
      followStatus: CHILL_ON_HIT,
    },
  ],
} satisfies SkillDef

/**
 * Living Sanctuary release. These exist only for 8 seconds after Consecration ends.
 * The stored value replaces the coefficient, and both spend a 1.0x action.
 */
const sanctuaryReleaseHeal = {
  id: 'sanctuary-release-heal',
  name: 'Sanctuary Release (heal)',
  cost: 0,
  cooldownSeconds: 0,
  actionTimeCoefficient: 1,
  tags: ['sanctuary'],
  target: 'single',
  effects: [{ kind: 'heal', maxHpFraction: 0, healingCoefficient: 1 }],
} satisfies SkillDef

const sanctuaryReleaseStrike = {
  id: 'sanctuary-release-strike',
  name: 'Sanctuary Release (strike)',
  cost: 0,
  cooldownSeconds: 0,
  actionTimeCoefficient: 1,
  tags: ['sanctuary', 'magical'],
  target: 'single',
  effects: [{ kind: 'damage', school: 'magical', coefficient: 1 }],
} satisfies SkillDef

/** Supplies a priority rule can use. They are bought, not learned (see `supplies.ts`). */
const runicStrike = {
  id: 'runic-strike',
  name: 'Runic Strike',
  cost: 0,
  cooldownSeconds: 3,
  actionTimeCoefficient: 1,
  tags: ['physical', 'attack', WEAPON_TAG],
  target: 'single',
  effects: [{ kind: 'damage', school: 'physical', coefficient: 1.8 }],
} satisfies SkillDef

const arcaneEdge = {
  id: 'arcane-edge',
  name: 'Arcane Edge',
  cost: 25,
  cooldownSeconds: 0,
  actionTimeCoefficient: 1,
  tags: ['magical', 'arcane', 'attack', SPELL_TAG],
  target: 'single',
  effects: [{ kind: 'damage', school: 'magical', coefficient: 2.25 }],
} satisfies SkillDef

const sunderingRune = {
  id: 'sundering-rune',
  name: 'Sundering Rune',
  cost: 0,
  cooldownSeconds: 6,
  actionTimeCoefficient: 1,
  tags: ['physical', 'attack', WEAPON_TAG],
  target: 'single',
  effects: [
    { kind: 'damage', school: 'physical', coefficient: 1.2 },
    { kind: 'applyStatus', statusId: 'expose', baseChance: 1, armorMagnitude: 0.3 },
  ],
} satisfies SkillDef

const frostBrand = {
  id: 'frost-brand',
  name: 'Frost Brand',
  cost: 25,
  cooldownSeconds: 5,
  actionTimeCoefficient: 1,
  tags: ['magical', 'frost', 'attack', SPELL_TAG],
  target: 'single',
  effects: [
    { kind: 'damage', school: 'magical', coefficient: 1 },
    { kind: 'applyStatus', statusId: 'chill', baseChance: 1 },
  ],
} satisfies SkillDef

const flameBrand = {
  id: 'flame-brand',
  name: 'Flame Brand',
  cost: 25,
  cooldownSeconds: 5,
  actionTimeCoefficient: 1,
  tags: ['magical', 'fire', 'attack', SPELL_TAG],
  target: 'single',
  effects: [
    { kind: 'damage', school: 'magical', coefficient: 1 },
    { kind: 'applyStatus', statusId: 'burn', baseChance: 1, coefficient: 0.1, power: 'magical' },
  ],
} satisfies SkillDef

const spellParry = {
  id: 'spell-parry',
  name: 'Spell Parry',
  cost: 20,
  cooldownSeconds: 10,
  actionTimeCoefficient: 0.75,
  tags: ['defense', 'magical', 'arcane', SPELL_TAG],
  target: 'single',
  effects: [{ kind: 'barrier', source: 'magical', coefficient: 0.65, durationSeconds: 8 }],
} satisfies SkillDef

const bladeWard = {
  id: 'blade-ward',
  name: 'Blade Ward',
  cost: 0,
  cooldownSeconds: 8,
  actionTimeCoefficient: 0.8,
  tags: ['physical', 'attack', WEAPON_TAG],
  target: 'single',
  effects: [
    { kind: 'damage', school: 'physical', coefficient: 1 },
    { kind: 'evasion', amount: 30 },
  ],
} satisfies SkillDef

const healingDraught = {
  id: 'healing-draught',
  name: 'Healing Draught',
  cost: 0,
  cooldownSeconds: 0,
  actionTimeCoefficient: 0.5,
  tags: ['supply'],
  target: 'single',
  supply: true,
  effects: [{ kind: 'heal', maxHpFraction: 0.3, healingCoefficient: 0 }],
} satisfies SkillDef

const wardCharm = {
  id: 'ward-charm',
  name: 'Ward Charm',
  cost: 0,
  cooldownSeconds: 0,
  actionTimeCoefficient: 0.5,
  tags: ['supply'],
  target: 'single',
  supply: true,
  effects: [{ kind: 'telegraphWard', durationSeconds: 5, eliteDamageFraction: 0.5 }],
} satisfies SkillDef

const antidote = {
  id: 'antidote',
  name: 'Antidote',
  cost: 0,
  cooldownSeconds: 0,
  actionTimeCoefficient: 0.5,
  tags: ['supply'],
  target: 'single',
  supply: true,
  effects: [
    { kind: 'cleanse', statusIds: ['poison', 'bleed', 'wither'] },
    { kind: 'heal', maxHpFraction: 0.25, healingCoefficient: 0 },
    { kind: 'statusImmunity', statusIds: ['poison', 'bleed', 'wither'], durationSeconds: 10 },
  ],
} satisfies SkillDef

const warmingTonic = {
  id: 'warming-tonic',
  name: 'Warming Tonic',
  cost: 0,
  cooldownSeconds: 0,
  actionTimeCoefficient: 0.5,
  tags: ['supply'],
  target: 'single',
  supply: true,
  effects: [
    { kind: 'cleanse', statusIds: ['chill', 'burn'] },
    { kind: 'heal', maxHpFraction: 0.1, healingCoefficient: 0 },
    { kind: 'statusImmunity', statusIds: ['burn'], durationSeconds: 10 },
  ],
} satisfies SkillDef

const greaterDraught = {
  id: 'greater-draught',
  name: 'Greater Draught',
  cost: 0,
  cooldownSeconds: 0,
  actionTimeCoefficient: 0.5,
  tags: ['supply'],
  target: 'single',
  supply: true,
  effects: [{ kind: 'heal', maxHpFraction: 0.4, healingCoefficient: 0 }],
} satisfies SkillDef

const riftglassWard = {
  id: 'riftglass-ward',
  name: 'Riftglass Ward',
  cost: 0,
  cooldownSeconds: 0,
  actionTimeCoefficient: 0.5,
  tags: ['supply'],
  target: 'single',
  supply: true,
  effects: [{ kind: 'telegraphWard', durationSeconds: 8, eliteDamageFraction: 0.35, charges: 2 }],
} satisfies SkillDef

export const skills: { [id: string]: SkillDef } = {
  [drivingBlow.id]: drivingBlow,
  [cleave.id]: cleave,
  [recklessStrike.id]: recklessStrike,
  [shieldBrace.id]: shieldBrace,
  [secondWind.id]: secondWind,
  [sunderingBlow.id]: sunderingBlow,
  [markForDeath.id]: markForDeath,
  [shadowCut.id]: shadowCut,
  [smokeStep.id]: smokeStep,
  [venomEdge.id]: venomEdge,
  [fanOfKnives.id]: fanOfKnives,
  [execute.id]: execute,
  [huntersMark.id]: huntersMark,
  [aimedShot.id]: aimedShot,
  [fadeBack.id]: fadeBack,
  [volley.id]: volley,
  [snareTrap.id]: snareTrap,
  [piercingArrow.id]: piercingArrow,
  [flameArrow.id]: flameArrow,
  [arcaneBolt.id]: arcaneBolt,
  [fireball.id]: fireball,
  [frostLance.id]: frostLance,
  [chainLightning.id]: chainLightning,
  [manaWard.id]: manaWard,
  [arcaneRecovery.id]: arcaneRecovery,
  [thermalRupture.id]: thermalRupture,
  [stormglassAegis.id]: stormglassAegis,
  [steamBurst.id]: steamBurst,
  [plasmaLance.id]: plasmaLance,
  [flashFreeze.id]: flashFreeze,
  [supercell.id]: supercell,
  [smite.id]: smite,
  [mend.id]: mend,
  [ward.id]: ward,
  [judgment.id]: judgment,
  [consecration.id]: consecration,
  [penance.id]: penance,
  [sanctuaryReleaseHeal.id]: sanctuaryReleaseHeal,
  [sanctuaryReleaseStrike.id]: sanctuaryReleaseStrike,
  [healingDraught.id]: healingDraught,
  [antidote.id]: antidote,
  [warmingTonic.id]: warmingTonic,
  [greaterDraught.id]: greaterDraught,
  [riftglassWard.id]: riftglassWard,
  [wardCharm.id]: wardCharm,
  [runicStrike.id]: runicStrike,
  [arcaneEdge.id]: arcaneEdge,
  [sunderingRune.id]: sunderingRune,
  [frostBrand.id]: frostBrand,
  [flameBrand.id]: flameBrand,
  [spellParry.id]: spellParry,
  [bladeWard.id]: bladeWard,
}
