# Project Handoff State

- **Last Updated By:** Claude Code (2026-12-29, Step 18.3 measured; gate tripped, no release)
- **Current Goal:** Stage 18 "The Long Echo": deepen the endgame. 18.1 and the reduced 18.2 are done (0.50.0); 18.3 (Echo ranks for the four late bosses) is blocked on a user decision.
- **Recent Changes & Files Touched:**
  - `src/harness/crowned.ts` (+ test), `--matrix crowned` in `cli.ts`, a level argument in `ascent.ts`. No game change.
  - Records: GAME_DESIGN "Step 18.3 measurement method" and "results", plan Step 18.3.
- **18.3 gate:** the Arbiter at level 73 wins rank 1 at a median of 89.5% (band 35-75%). The Sovereign is 100% to rank 6 and the Arbiter stops at rank 2-3. Options are in the results section.
- **User decisions (2026-12-29):** granted levels above 15 pay no Legacy; Arcane Bulwark is never one of two keystones; Deep Roots deferred for redesign.
- **Active Decisions / Constraints:** 18.3 is 0.51.0, 18.4 is 0.52.0. Guard: 18.3 x5 of every old cell, 18.4 x100; anything needing `src/sim` combat code: stop and ask. No Cleric nerf, no holding rework. Never remove `// admin code`. One commit per part, pushed to `origin/main`, with a `CHANGELOG.md` line under `## Unreleased`. `npm test` rewrites the scenarios snapshot (line endings only): restore it. Guard baseline x5 in the main checkout's `guard-baselines/`.
- **Risks / follow-ups:** late win rates are far above the recorded ones (18.1); 18.4 depends on 18.3; Grand Grimoire loses almost every boss fight in the harness; warrior fights are slow to simulate.
- **Exact Next Step:** ask the user how to handle the tripped 18.3 gate before building it.
