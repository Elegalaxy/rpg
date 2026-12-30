# Project Handoff State

- **Last Updated By:** Claude Code (2026-12-31, 0.52.0 "Named Echoes" released)
- **Current Goal:** Stage 18 "The Long Echo" is complete. No next stage is planned.
- **Recent Changes & Files Touched:**
  - Boss twists: new `content/twists.ts` (variants `<boss>~r2`/`~r3`, `baseEnemyId`, `enemyDef`); swapped in by `persist/expeditionSetup.ts` and `world.ts`; no `src/sim` change.
  - UI: new `ui/map/TwistNotes.tsx` (Map route info, preparation), twist names on the fight card, Guide facts.
  - Harness: `--matrix named` (`harness/named.ts`).
- **As released:** Sovereign: Sundering (rank 2), Hastened (rank 3). Regent: Hastened, Sundering. Queen: Withering, Hastened. Arbiter: Vengeful, Withering. Both gates passed; x100 guard 254 outputs, 0 different (7b2ad40 to e3d2d11).
- **Active Decisions / Constraints:** anything needing `src/sim` combat code: stop and ask. No Cleric nerf, no holding rework. Never remove `// admin code`. One commit per part, pushed to `origin/main`, with a `CHANGELOG.md` line under `## Unreleased`. `npm test` rewrites the scenarios snapshot (line endings only): restore it. Guard baselines are in the main checkout's `guard-baselines/` (newest: 7b2ad4023283 x100).
- **Risks / follow-ups:** the Arbiter above rank 1 is nearly never won, so its twists barely matter; Vengeful does almost nothing to a hero holding blows; two twists together can cost over 25 points (Queen Warrior -41 at level 76 rank 3); the Mage almost never wins a late boss above rank 1; a hero who pushes on past a boss climbs several ranks in one run; late win rates are far above the recorded ones (18.1); Grand Grimoire loses almost every boss fight in the harness; Deep Roots deferred.
- **Exact Next Step:** ask the user what comes after Stage 18.
