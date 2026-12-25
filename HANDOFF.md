# Project Handoff State

- **Last Updated By:** Claude Code (2026-12-26, Step 17.3 done, released 0.46.0)
- **Current Goal:** Region 4, The Brass Assize (plan Stage 17). 17.1 to 17.3 are released; 17.4 is not started.
- **Recent Changes & Files Touched:**
  - 0.46.0: the Oathless Foundry, Chained Convict, Nailcaster and Foundry Headsman (`src/content/enemies.ts`, `encounters.ts`, `world.ts`, `guide.ts`), Legacy and remembered elites (`src/persist/`), route id in `src/sim/expedition.ts`, map position, harness `--matrix assize` cells.
  - Records: GAME_DESIGN "Step 17.3 design record", "Step 17.3 decision" and "Step 17.3 results".
- **Active Decisions / Constraints:** Accepted (user): a hold stack withholds the basic attack; the Headsman's Reprisal fires in either stance. Region 4 pre-accepts Cleric 85+, Spellblade 25-29.9 when (a) passes, one 15-point budget extension. x5 guard for content-only steps, x100 for `src/sim` combat changes and at 17.4. `breaksBarrier` is not used. Never remove `// admin code`. One commit per part, pushed to `origin/main`; every game change adds a `CHANGELOG.md` line under `## Unreleased`. `npm test` rewrites the scenarios snapshot (line endings only): restore it.
- **Risks / follow-ups:** the Headsman's Reprisal rate and cap sit at the top of their ranges; the Spellblade is very sensitive to elite Power and wind-up length (38% prepared, 87% over-levelled); supply mixes move the Headsman's median from 45 to 93; the Cleric wins almost always; late-game enemies have no sprite yet (initials show).
- **Exact Next Step:** 17.4 High Bench and the Last Arbiter (0.47.0), once the user approves starting it.
