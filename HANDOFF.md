# Project Handoff State

- **Last Updated By:** Claude Code implementer (2026-12-01, Step 14.7 done)
- **Current Goal:** Step 14.7 "Frontier capstone boss" is done and pushed to `origin/main`. Changelog lines are closed under `## 0.26.0 · 2026-12-01 · Frontier capstone`.
- **Recent Changes & Files Touched:**
  - Boss: `sundered-sovereign` (`content/enemies.ts`): HP 9.25x, Power 1.6x, Armor 2x, Resistance 0.75x, Blade Echo only in phase 2, pressure every 3 s in phase 3.
  - World: node, leg and route `frontier-breach` (`content/world.ts`), `EXPEDITION_IDS`, map position with the name above the node (`ui/map/layout.ts`).
  - Persist: gate = Matriarch beaten this life; a Sovereign win is read from this life's defeated enemies (`bossFaced`); +30 Legacy once; first clear 1,200 g and a free upgrade. No save version bump.
  - Wording: moment kind `boss`, reincarnation block, Legacy, hints, outcome card (`bossWon` in `persist/world.ts`), Guide.
  - Harness: `--matrix capstone` (`harness/capstone.ts`).
- **Gates:** bands (a), (b), (c), (e), (f) pass; (d) is a recorded exception: seeds 1-3 x 100 prepared W/A/R/M/C = 32 / 98.7 / 57 / 23 / 98.7, spread 75.7 against 50. Band (h): 0 of 5 expedition seeds reach the boss (level 20 harness hero).
- **Guards:** reference, warden, barrens, elites (seed 1 x 100) identical to the pre-step run.
- **Active Decisions / Constraints:** Never remove `// admin code`. One commit per part, pushed to `origin/main`; every game change adds a `CHANGELOG.md` line under `## Unreleased` (add the heading; never leave it empty). `npm test` rewrites the scenarios snapshot: restore it. Persist code tells the Warden apart by `echoRank === true`, not `boss`. Matriarch enemy tuning stays as accepted.
- **Risks:** the Cleric and Assassin win almost every prepared Sovereign fight and the Mage rarely; on an endless Auto run the Breach repeats the boss fight, as the Fracture Gate does.
- **Not verified:** the "Boss faced" notice card in a browser (unit-tested only); a live Sovereign fight watched in the browser.
- **Exact Next Step:** The user picks; candidates are Step 14.8 (capstone unique) and a Cleric and Assassin balance pass.
