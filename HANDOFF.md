# Project Handoff State

- **Last Updated By:** Claude Code implementer (2026-12-05, Step 15.2 blocked)
- **Current Goal:** Step 15.2 "Sixth class: Spellblade" is BLOCKED at P5 (balance). The class code, content, harness (30 pairs) and UI are pushed (P1-P4, `988b62e`, `471feb1`, `6c929c1`); the release 0.31.0 is not cut. `CHANGELOG.md` keeps the Spellblade line under `## Unreleased`.
- **Recent Changes & Files Touched:**
  - Sim: `sim/classes/spellblade.ts`, `spellbladeAdjust.ts`, new `ClassModule.followUp` hook (rider as a second strike), `DamageEffect.noCrit`, `imbue` condition.
  - Content/harness/UI: `content/webs/spellblade.ts`, skills, heroes, items, scenarios, guide; `harness/builds.ts`, `combos.ts` (legacy 25 pairs keep their old seed index, Spellblade pairs 25-29); Imbue pips on the combat card.
  - Docs: GAME_DESIGN "Sixth class: Spellblade (Step 15.2)" has bands, ladder, round 1 and round 2 screens and the outcome.
- **Results (seed 1 x 50, rules):** shipped numbers (rider 0.30, charges 2) win 0% on every elite and capstone cell. Round 2 best point P-D (rider 1.2, Runic Strike and Arcane Edge x1.5, Resonance 20, charges 3, Resonant Guard 25%, Str 20 / Vit 22): capstone 28 / 72 / 96 and Reaver in band; misses Tyrant prepared 4 (40-85), Tyrant over 44 (at least 85), Matriarch prepared 96 (at most 85). P-E (guard 40%, Str 18 / Vit 24) overshoots the capstone and Matriarch and still misses the Tyrant.
- **Active Decisions / Constraints:** Never remove `// admin code`. No band loosened; no screen code committed. `npm test` rewrites the scenarios snapshot: restore it. Five existing classes' rows are unchanged (reference, duel and expedition checked byte-identical against 3ed7166); the other guards were not rerun.
- **Risks:** Spellblade as committed is unplayably weak; do not release 0.31.0 as is. Browser check done except the Guide Spellblade class entry and the 1280 Guide view.
- **Exact Next Step:** the user picks: (a) take P-D numbers and accept a Tyrant exception like the Cleric Sovereign one, then run acceptance and P6 (guards, 0.31.0 close, ideas docs); (b) approve a small multi-target or area element for the kit (new mechanic); (c) shelve the class. Region 2 'The Pale Reach' stays queued behind this, renumbered 15.3+ once resolved.
