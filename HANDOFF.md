# Project Handoff State

- **Last Updated By:** Claude Code (2027-01-02, Step 19.4 released as 0.56.0)
- **Current Goal:** Stage 19 "The Evertend" (Region 5, levels 70-79). Next: Step 19.5, the four Evertend uniques (0.57.0).
- **Recent Changes & Files Touched:** 0.56.0 "The Last Bedside": node `last-bedside`, two routes, Matron Everwake (+70 Legacy) calling Night Nurses (`content/world.ts`, `enemies.ts`, `persist/reincarnation.ts`, guide, map layout; `src/sim` changed only by two route ids).
- **Gate state:** level to clear 82 / 80 / 76 / 80 / 84, median 80 (Cleric 73). Mender gate restated by the user as levels: Menders first clears at least 8 levels sooner than `front` for 3 classes; passes for 4 (not the Mage). GAME_DESIGN "Step 19.4 results".
- **Exact Next Step:** Step 19.5. Gate: each unique lowers level to clear by at most 1, all four together by at most 2.
- **Active Decisions / Constraints:** level gates use 12 nodes and no keystone; no `src/sim` combat code for Stage 19 (stop and ask); x5 guard per step, no x100 at region close while combat code is untouched. Never loosen a gate without the user's decision. No Cleric nerf, no holding rework. Never remove `// admin code`. One commit per part, pushed to `origin/main`. `npm test` rewrites the scenarios snapshot (line endings only): restore it. Guard baselines are in the main checkout's `guard-baselines/`.
- **Balance method:** at least 3 seeds x 100 per level. Pin search processes to logical processors 0-15 at below-normal priority; a level-to-clear search can stop a level once its 50% outcome is settled.
- **Then:** the Grand Grimoire fix.
- **Risks / follow-ups:** the Legacy screen's "What reincarnating resets" tooltip names only the Sovereign as a remembered boss and omits the Wound and Bench gates; the Matron is a wall without a target rule (the guide says to strike the nurses first); in the Wards, Cisterns and Orchard the regular fights are won 100% at the region's levels; full builds are far stronger than the late elite ranges assume; Grand Grimoire loses almost every boss fight in the harness; Deep Roots deferred.
