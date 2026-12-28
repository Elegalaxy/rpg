# Project Handoff State

- **Last Updated By:** Claude Code (2026-12-29, Step 18.2 measured; no release)
- **Current Goal:** Stage 18 "The Long Echo" (approved): deepen the endgame. 18.1 done; 18.2 blocked on its gates; 18.3-18.4 not started.
- **Recent Changes & Files Touched:**
  - `src/harness/roots.ts` (+ test), `--matrix roots` in `cli.ts`, `ascentBuildSetup` in `ascent.ts`. No game change.
  - Records: GAME_DESIGN "Step 18.2 decision and measurement method" and "Step 18.2 results"; plan Step 18.2.
- **18.1 decision (user, 2026-12-28):** keep current power; 18.2 gates are read at the Arbiter, Echo rank 1.
- **18.2 gates, both tripped:** Deep Roots (at most +10) adds +13 to +65 for five classes, even at 1 point per purchase; Spellblade Twin Edge or Spellsurge with Arcane Bulwark is +34 / +15 over the best single (bound +15). Nothing built.
- **Active Decisions / Constraints:** Stage 18 releases are 0.50.0-0.52.0. Guard: 18.2/18.3 x5 of every old cell, 18.4 x100; anything needing `src/sim` combat code: stop and ask. No Cleric nerf, no holding rework. Never remove `// admin code`. One commit per part, pushed to `origin/main`; player-visible commits add a `CHANGELOG.md` line under `## Unreleased`. `npm test` rewrites the scenarios snapshot (line endings only): restore it. Guard baseline x5 in the main checkout's `guard-baselines/`.
- **Risks / follow-ups:** Arbiter rank 1 is very steep (10 attribute points can decide it), so +10 gates there are tight for any stat gain; 18.3 Echo ranks are very uneven across bosses; Grand Grimoire loses almost every boss fight in the harness.
- **Exact Next Step:** ask the user which option in "Step 18.2 results" to take.
