# Project Handoff State

- **Last Updated By:** Claude Code (2026-12-27, Step 17.4 done, released 0.47.0)
- **Current Goal:** Region 4, The Brass Assize (plan Stage 17). 17.1 to 17.4 are released; 17.5 (uniques) is not started.
- **Recent Changes & Files Touched:**
  - 0.47.0: the High Bench and the Last Arbiter (`src/content/enemies.ts`, `encounters.ts`, `world.ts`, `guide.ts`), 60 Legacy and the boss gate (`src/persist/`), two route ids in `src/sim/expedition.ts`, map position, harness `--matrix assize` cell `last-arbiter`.
  - Records: GAME_DESIGN "Step 17.4 design record" and "Step 17.4 results".
- **Active Decisions / Constraints:** Accepted (user): a hold stack withholds the basic attack; the Headsman's Reprisal fires in either stance. x5 guard for content-only steps, x100 for `src/sim` combat changes. `breaksBarrier` is not used. Never remove `// admin code`. One commit per part, pushed to `origin/main`; every game change adds a `CHANGELOG.md` line under `## Unreleased`. `npm test` rewrites the scenarios snapshot (line endings only): restore it.
- **Risks / follow-ups:** the Arbiter's armor (2.0x) and phase 3 Reprisal rate (80%) sit at the top of their ranges, resistance (0.4x) at the bottom; supply mixes move its prepared median from 36.5 to 89; holding adds only +2 to +8 for Warrior, Ranger and Cleric; the Cleric wins every run; late-game enemies have no sprite yet (initials show).
- **Exact Next Step:** 17.5 Region 4 uniques (0.48.0), once the user approves starting it.
