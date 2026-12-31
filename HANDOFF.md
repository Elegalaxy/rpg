# Project Handoff State

- **Last Updated By:** Claude Code (2027-01-01, Step 19.1 done; 0.53.0 "The Evertend" released)
- **Current Goal:** Stage 19 "The Evertend" (Region 5, levels 70-79). Next is Step 19.2.
- **Recent Changes & Files Touched:**
  - The Linden Wards are playable: `content/world.ts` (region, node, route, legs), `persist/remembered.ts` (Arbiter remembered), `persist/world.ts` (old saves discover the Wards), heartresin (`crafting.ts`, `shop.ts`, `contracts.ts`), "Menders first" template (`content/ruleTemplates.ts`), Guide, map art (`tools/paint-evertend-map.mjs`).
  - One balance change from the failed confirm run: Stretcher Blow interrupt 8% to 5%.
- **Result (GAME_DESIGN "Step 19.1 extra round results" and "as built"):** Porter median level to clear 73 (W69 A73 R74 M72 S76, Cleric 72); mender gate passes; x5 guard 0 different.
- **Active Decisions / Constraints:** level gates use 12 nodes and no keystone; no `src/sim` combat code for Stage 19 (stop and ask); x5 guard per step, no x100 at region close while combat code is untouched. Never loosen a gate. No Cleric nerf, no holding rework. Never remove `// admin code`. One commit per part, pushed to `origin/main`. `npm test` rewrites the scenarios snapshot (line endings only): restore it. Guard baselines are in the main checkout's `guard-baselines/`.
- **Balance method:** never screen with 1 seed x 20. Use at least 3 seeds x 100 per level. A search job runs on 16 processes; on this machine set their processor affinity to the performance cores or Windows runs them at about a quarter of the speed.
- **Risks / follow-ups:** the Warrior sits at the gate's lower limit (4 under the median) at the Porter; the Porter interrupt threshold moves the Assassin by 8 levels and the Warrior by 1; the Mage does better at the Porter with no target rule than with menders first; "Menders first" replaces the whole rule chain; full builds are far stronger than the late elite ranges assume; late win rates are far above the recorded ones (18.1); the Arbiter above rank 1 is nearly never won; Grand Grimoire loses almost every boss fight in the harness; Deep Roots deferred.
- **Exact Next Step:** design record for Step 19.2 (Stillwater Cisterns, 73-76, 2 enemies, elite Cistern Almoner) once the user approves starting it.
