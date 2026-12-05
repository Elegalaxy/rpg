# Project Handoff State

- **Last Updated By:** Claude Code implementer (2026-12-06, Step 15.2 done)
- **Current Goal:** Step 15.2 "Sixth class: Spellblade" is done and pushed to `origin/main`. Changelog lines are closed under `## 0.31.0 · 2026-12-06 · Spellblade`.
- **Recent Changes & Files Touched:**
  - Class: `sim/classes/spellblade.ts`, `spellbladeAdjust.ts`, the `ClassModule.followUp` hook (rider as a second strike), `DamageEffect.noCrit`, the `imbue` rule condition; web, skills, heroes, Guide, harness (30 pairs; the 25 legacy pairs keep their seed index), Imbue pips on the combat card.
  - Final numbers: rider 120% Magical Power, Runic Strike 180%, Arcane Edge 225%, Resonance 20 per weapon hit, Imbue 3 charges (Twin Edge 4), Resonant Guard 5%, reference Str 20 / Vit 22. Reference rows use `lowestArmor` on Runic Strike and Arcane Edge; the harness rows for Frost Brand and Sundering Rune do too.
  - Docs: GAME_DESIGN "Sixth class: Spellblade (Step 15.2)" has the three tuning rounds, the acceptance table and the exceptions.
- **Results (rules):** reference pass; capstone 23.3 / 65.3 / 98.3; Reaver prepared 64, Matriarch prepared 30.7 / over 87, Colossus prepared 53.7; combos 30 pairs, 0 errors. Five existing classes' rows byte-identical to 3ed7166 on every matrix, duel and expedition.
- **Active Decisions / Constraints:** Never remove `// admin code`. One commit per part pushed to `origin/main`; every game change adds a `CHANGELOG.md` line under `## Unreleased` (add the heading, never leave it empty). `npm test` rewrites the scenarios snapshot: restore it. Accepted Spellblade exceptions: Tyrant prepared 19 and over-levelled 80, Warden prepared about 76 (above the ceiling 51), uniques G1 +15 (gate +8). No number changes for them.
- **Risks:** crafted-minus-plain gaps for Tyrant (+43) and Matriarch (+47) are record only; the Spellblade leads at the Warden and Colossus by a wide margin.
- **Not verified:** nothing outstanding; Guide, live fight and 1280 view were browser-checked.
- **Exact Next Step:** Region 2, The Pale Reach (plan steps renumbered 15.3 and on); the user picks the design questions.
