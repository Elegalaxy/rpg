# Project Handoff State

- **Last Updated By:** Claude Code (2026-12-23, Step 17.1 blocked at the hold audit)
- **Current Goal:** Region 4, The Brass Assize (Steps 17.1-17.5). 17.1 is blocked and 0.44.0 is not released.
- **Recent Changes & Files Touched:**
  - On `main`, unreachable in game: Reprisal (`src/sim`), the four Steps enemies and encounters (`src/content`), `--matrix assize` (`src/harness/assize.ts`).
  - On local branch `brass-assize-held` only: tollbrass (taken off `main` because it would show in town with no source), map art, Reprisal display, "Hold your blows" template, world wiring.
  - Records: GAME_DESIGN "Fourth region" and "Step 17.1 hold audit".
- **Active Decisions / Constraints:** Holding does not pay because basic attacks still land; never loosen a band. Do not merge `brass-assize-held` before the Bailiff passes its bands. Never remove `// admin code`. One commit per part; every game change adds a `CHANGELOG.md` line under `## Unreleased`. `npm test` rewrites the scenarios snapshot (line endings only): restore it.
- **Risks / follow-ups:** Bailiff, regular bands and `all8` are unmeasured. The 0.44.0 browser check, Guide paragraph, x5 guard of old cells and portfolio brief are not done.
- **Exact Next Step:** the user picks an option from GAME_DESIGN "Step 17.1 hold audit" (recommended: a hold stack also withholds the basic attack).
