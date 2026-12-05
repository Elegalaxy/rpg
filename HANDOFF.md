# Project Handoff State

- **Last Updated By:** Claude Code implementer (2026-12-06, Step 15.2 blocked at the uniques gate G1)
- **Current Goal:** Step 15.2 "Sixth class: Spellblade" is BLOCKED on one gate. The class is in the code (point D plus the round 3 targeting fix); release 0.31.0 is not cut and the changelog line stays under `## Unreleased`.
- **Recent Changes & Files Touched:**
  - Round 3: `lowestArmor` on the `runic-strike` and `arcane-edge` reference rows (`content/scenarios.ts`) and the `frost-brand` and `sundering-rune` rows (`harness/builds.ts`); Resonant Guard 25% to 5% (`sim/classes/spellbladeAdjust.ts`, regenerated `webs/nodeText.ts`). Commits 06d6b0e (docs), 6378a2e (code).
  - Docs: GAME_DESIGN "Sixth class: Spellblade (Step 15.2)" has round 1-3, the acceptance table and the stop record.
- **Results (rules, Spellblade):** reference pass; Warden prepared 76 (accepted overshoot), causeway 100; regular fights 100; Reaver prepared 64, Colossus 53.7, Matriarch prepared 30.7 / over 87; Tyrant prepared 19 / over 80 (accepted exception); capstone 23.3 / 65.3 / 98.3; races core Dwarf lift +5 to +10; combos 30 pairs, 0 errors. MISS: uniques G1 `sovereign-grasp` minus Sovereign prepared +13 / +15 / +17 (mean +15, gate +8).
- **Active Decisions / Constraints:** Never remove `// admin code`. No band loosened, no enemy or other-class number touched. Five existing classes' rows are byte-identical to 3ed7166 for reference, warden, causeway, hollows, cinder, barrens, elites, late, capstone, races, duel and expedition. `npm test` rewrites the scenarios snapshot: restore it.
- **Risks:** Sovereign Grasp is a shared unique (Nimble modifier plus Sunder signature); changing it moves every class's G1 cell. Crafted-minus-plain gaps for Tyrant (+43) and Matriarch (+47) are record only.
- **Exact Next Step:** the user picks: (a) accept a Spellblade G1 exception, then close 0.31.0 (move the Unreleased lines under `## 0.31.0 · date · Spellblade`, plan status done, ideas docs); (b) a Spellblade-only lever for the Sunder interaction; (c) halve the Grasp signature for all classes with a full guard rerun. Region 2 'The Pale Reach' (steps 15.3+) follows.
