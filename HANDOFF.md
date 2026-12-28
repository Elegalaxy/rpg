# Project Handoff State

- **Last Updated By:** Claude Code (2026-12-28, Step 18.1 measured; no release)
- **Current Goal:** Stage 18 "The Long Echo" (approved): deepen the endgame. Step 18.1 done, its gate tripped; 18.2-18.4 not started.
- **Recent Changes & Files Touched:**
  - `src/harness/ascent.ts` (+ test), `--matrix ascent` in `cli.ts`, `overlayRace` in `races.ts`. No game change.
  - Records: GAME_DESIGN "Stage 18" (plan, method, results), plan Steps 18.1-18.4.
- **18.1 gate:** the full build (keystone + Human branch) adds +38 to +46 points at the Arbiter for every class but the Cleric. No power is added until the user decides; the gate is not loosened.
- **Active Decisions / Constraints:** Stage 18 releases are 0.50.0-0.52.0. Guard: 18.2/18.3 x5 of every old cell, 18.4 x100; anything needing `src/sim` combat code: stop and ask. No Cleric nerf, no holding rework. Never remove `// admin code`. One commit per part, pushed to `origin/main`, with a `CHANGELOG.md` line under `## Unreleased`. `npm test` rewrites the scenarios snapshot (line endings only): restore it. Guard baseline x5 in the main checkout's `guard-baselines/`.
- **Risks / follow-ups:** Arbiter rank 0 has no headroom for the 18.2 gates; Echo ranks are very uneven across bosses; Grand Grimoire loses almost every boss fight in the harness; warrior fights are slow to simulate.
- **Exact Next Step:** ask the user how to handle the tripped gate before starting 18.2.
