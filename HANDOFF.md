# Project Handoff State

- **Last Updated By:** Claude Code (2026-12-28, 0.49.0 "Portraits" released)
- **Current Goal:** Region 4, The Brass Assize (plan Stage 17) is complete. No next stage is approved.
- **Recent Changes & Files Touched:**
  - 0.49.0 "Portraits": every enemy has a portrait (`tools/paint-sprites.mjs`, `public/sprites/`, `tests/sprites.test.ts`); test time limits tripled.
  - 0.48.0 "Assize Relics": Bailiff's Stride, Hushbound Vestment, Headsman's Verdict, Arbiter's Seal (`src/sim/uniques.ts`), Guide line, harness `--matrix uniques` cells, tests.
  - Records: GAME_DESIGN "Step 17.5 design record" (gates, rounds, decision).
- **Active Decisions / Constraints:** Accepted (user) exceptions: `arbiter-assize3` Ranger +10.3 (bound +10) and `sovereign-seal-sig` Spellblade +14.3 (bound +12, from the Seal's cooldown reduction). x5 guard for content-only steps, x100 for `src/sim` combat changes. Never remove `// admin code`. One commit per part, pushed to `origin/main`; every game change adds a `CHANGELOG.md` line under `## Unreleased`. `npm test` rewrites the scenarios snapshot (line endings only): restore it.
- **Risks / follow-ups:** the painted portraits are simpler than the hand-made ones; `src/harness/assize.ts` and `uniques.ts` import each other (works, only used inside functions); some harness tests exceed their time limits when the machine is busy.
- **Exact Next Step:** wait for the user to choose what comes after Region 4.
