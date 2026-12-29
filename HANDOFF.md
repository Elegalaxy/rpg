# Project Handoff State

- **Last Updated By:** Claude Code (2026-12-29, Step 18.3 per-boss growth measured; no release)
- **Current Goal:** Stage 18 "The Long Echo": deepen the endgame. 18.1 and the reduced 18.2 are done (0.50.0); 18.3 (Echo ranks for the four late bosses) waits for the user to approve the growth values.
- **Recent Changes & Files Touched:**
  - `src/harness/crowned.ts` (+ test) and `cli.ts`: `--growth boss=g` (in memory) and `--ranks` for `--matrix crowned`. No game change.
  - Records: GAME_DESIGN "Step 18.3 decision: per-boss growth", its method and results; plan Step 18.3.
- **Proposed growth:** Arbiter 1.19 (rank 1 median 52.3%), Queen 1.15, Regent 1.26, Sovereign 1.36 (rank 3 medians 54.8 / 51 / 46.3%). The three rank 3 / rank 6 targets are a proposal. Ranks 1-2 stay free; clearable ranks at level 76 are about 1-3.
- **User decisions (2026-12-29):** each late boss gets its own Echo growth (Warden stays 1.12; `src/sim` change allowed for 18.3); granted levels above 15 pay no Legacy; Arcane Bulwark is never one of two keystones; Deep Roots deferred for redesign.
- **Active Decisions / Constraints:** 18.3 is 0.51.0, 18.4 is 0.52.0. Guard: 18.3 x5 of every old cell, 18.4 x100; anything needing `src/sim` combat code: stop and ask. No Cleric nerf, no holding rework. Never remove `// admin code`. One commit per part, pushed to `origin/main`, with a `CHANGELOG.md` line under `## Unreleased`. `npm test` rewrites the scenarios snapshot (line endings only): restore it. Guard baseline x5 in the main checkout's `guard-baselines/`.
- **Risks / follow-ups:** late win rates are far above the recorded ones (18.1); at the proposed growth the Mage rarely wins a key rank; 18.4 depends on 18.3; Grand Grimoire loses almost every boss fight in the harness; warrior fights are slow to simulate.
- **Exact Next Step:** ask the user to approve the growth values and targets, then build 18.3 (scope listed in the results section).
