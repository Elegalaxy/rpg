# Project Handoff State

- **Last Updated By:** Claude Code (2026-12-29, 0.51.0 "Crowned Echoes" released)
- **Current Goal:** Stage 18 "The Long Echo": deepen the endgame. 18.1-18.3 are done; 18.4 (Named Echoes, 0.52.0) is next.
- **Recent Changes & Files Touched:**
  - Echo ranks for the Sovereign, Regent, Queen and Arbiter: `echoRank`/`echoGrowth` in `content/enemies.ts`; optional `echoGrowth` in `sim/types.ts`, `stats.ts`, `combat.ts`, `enemyAi.ts`.
  - Saves and flow: new `persist/echoRanks.ts`; `bossEchoRanks` in `save.ts`; `world.ts`, `firstClear.ts`, `expeditionSetup.ts`, `preparation.ts`, `moments.ts`, `reincarnation.ts`.
  - UI: `ExpeditionPanel.tsx` pickers, `MapView.tsx` Echo climb, `store.ts` toasts, Legacy preview, Guide.
- **User decisions (2026-12-29):** growth Arbiter 1.19, Queen 1.15, Regent 1.26, Sovereign 1.36, Warden 1.12; accepted: low ranks near free, rank 6 effectively unreachable, large class gap; x100 for 18.3 folded into 18.4.
- **Active Decisions / Constraints:** 18.4 is 0.52.0 with an x100 guard at close; anything needing `src/sim` combat code: stop and ask. No Cleric nerf, no holding rework. Never remove `// admin code`. One commit per part, pushed to `origin/main`, with a `CHANGELOG.md` line under `## Unreleased`. `npm test` rewrites the scenarios snapshot (line endings only): restore it. Guard baseline x5 in the main checkout's `guard-baselines/`.
- **Risks / follow-ups:** the Mage almost never wins a late boss above rank 1; a hero who pushes on past a boss climbs several ranks in one run (same as the Warden); late win rates are far above the recorded ones (18.1); Grand Grimoire loses almost every boss fight in the harness; the hidden-pane browser check drove the game through `store.ts`.
- **Exact Next Step:** Step 18.4: record the twists and measurement method in GAME_DESIGN before measuring.
