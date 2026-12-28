# Project Handoff State

- **Last Updated By:** Claude Code (2026-12-29, 0.50.0 "Second Nature" released)
- **Current Goal:** Stage 18 "The Long Echo": deepen the endgame. 18.1 (baseline) and the reduced 18.2 are done; 18.3 (Echo ranks for the four late bosses) is next.
- **Recent Changes & Files Touched:**
  - Second Keystone (150 Legacy): `sim/progression.ts` (`KeystoneRules`), `persist/character.ts`, `content/webs/spellblade.ts` (`SOLO_KEYSTONE_IDS`), `ui/character/SkillWeb.tsx`.
  - Head Start IV/V (80/120, level 25/40): `persist/reincarnation.ts`, `save.ts` (`unpaidLevels`, `secondKeystone`), `ui/character/legacyParts.tsx`, the Guide.
- **User decisions (2026-12-29):** ship the safe parts; granted levels above 15 pay no Legacy (V pays 88 against III's 138 at level 70); Arcane Bulwark is never one of two keystones; Deep Roots deferred for redesign.
- **Active Decisions / Constraints:** 18.3 is 0.51.0, 18.4 is 0.52.0. Guard: 18.3 x5 of every old cell, 18.4 x100; anything needing `src/sim` combat code: stop and ask. No Cleric nerf, no holding rework. Never remove `// admin code`. One commit per part, pushed to `origin/main`, with a `CHANGELOG.md` line under `## Unreleased`. `npm test` rewrites the scenarios snapshot (line endings only): restore it. Guard baseline x5 in the main checkout's `guard-baselines/`.
- **Risks / follow-ups:** late win rates are far above the recorded ones (18.1); Echo ranks are very uneven across bosses, which affects 18.3; Grand Grimoire loses almost every boss fight in the harness; warrior fights are slow to simulate.
- **Exact Next Step:** Step 18.3: record its measurement method in GAME_DESIGN before measuring.
