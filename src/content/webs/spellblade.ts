import { defineWeb } from './define.ts'

export const spellbladeWeb = defineWeb(
  'spellblade',
  [
    {
      name: 'Blade',
      nodes: ['Runic Strike', 'Keen Edge', 'Sundering Rune', 'Follow-Through', 'Twin Edge'],
      unlocks: { 'Sundering Rune': 'sundering-rune' },
    },
    {
      name: 'Weave',
      nodes: ['Arcane Edge', 'Frost Brand', 'Flame Brand', 'Spell Echo', 'Spellsurge'],
      unlocks: { 'Frost Brand': 'frost-brand', 'Flame Brand': 'flame-brand' },
    },
    {
      name: 'Aegis',
      nodes: ['Spell Parry', 'Warding Rune', 'Blade Ward', 'Resonant Guard', 'Arcane Bulwark'],
      unlocks: { 'Blade Ward': 'blade-ward' },
    },
  ],
  ['runic-strike', 'arcane-edge', 'spell-parry'],
)
