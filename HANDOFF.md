# Project Handoff State

- **Last Updated By:** Claude Code (2027-01-01, Step 19.1 blocked by its level gate; 0.53.0 not released)
- **Current Goal:** Stage 19 "The Evertend" (Region 5, levels 70-79). Step 19.1 (Linden Wards) waits for a user decision.
- **Recent Changes & Files Touched:**
  - `content/enemies.ts`, `encounters.ts`: Linden Patient, Night Orderly, Ward Sister (mender), Lampless Porter and five encounters at their start values. No node, route or material: players cannot reach them.
  - Harness: `--matrix evertend` (`harness/evertend.ts`, `--levels`), `levelToClear`; four sprites.
  - 18.5 (before this step): one run climbs at most one Echo rank per boss.
- **Result (GAME_DESIGN "Step 19.1 results"):** mender gate passes; level gate fails after three rounds (Porter median 70 against 72-74, Warrior 59).
- **Options:** (1, recommended) read the gates with 12 nodes and no keystone, round 3 values, median 74 in screening; (2) widen elite ranges to about 11x HP, 2.3x Power with a Warrior exception; (3) lower the target to fight level - 3.
- **Not built yet:** region map and art, node/route/legs/gate, `last-arbiter` in the remembered bosses (also discover the Wards for saves that beat him), heartresin, salvage, first clear, Legacy, "Menders first" template, Guide.
- **Active Decisions / Constraints:** no `src/sim` combat code for Stage 19 (stop and ask); x5 guard per step, no x100 at region close while combat code is untouched. Never loosen a gate. No Cleric nerf, no holding rework. Never remove `// admin code`. One commit per part, pushed to `origin/main`. `npm test` rewrites the scenarios snapshot (line endings only): restore it. Guard baselines are in the main checkout's `guard-baselines/`.
- **Risks / follow-ups:** full builds are far stronger than the late elite ranges assume; the Unbroken Warrior is an outlier; the Arbiter above rank 1 is nearly never won, so its twists barely matter; two twists together can cost over 25 points; the Mage almost never wins a late boss above rank 1; late win rates are far above the recorded ones (18.1); Grand Grimoire loses almost every boss fight in the harness; Deep Roots deferred.
- **Exact Next Step:** ask the user to pick an option for Step 19.1.
