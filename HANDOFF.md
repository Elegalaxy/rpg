# Project Handoff State

- **Last Updated By:** Claude Code implementer (2026-12-05, Step 15.1 done)
- **Current Goal:** Step 15.1 "Mage damage school pass" is done and pushed to `origin/main`. Changelog lines are closed under `## 0.30.0 · 2026-12-05 · Sundered wards`.
- **Recent Changes & Files Touched:**
  - Rule: the Sundered Sovereign's `resistanceMultiplier` goes from 0.75 to 0.5 (`src/content/enemies.ts`), Resistance 64 to 43 and the Blade Echo 48 to 32 (`src/content/capstone.test.ts`). No class or cloth change, no save bump.
  - Guide: one sentence in the Frontier Breach paragraph (`src/content/guide.ts`).
  - Docs: GAME_DESIGN "Mage damage school pass (Step 15.1)" (diagnosis, screen, ladder, results, guards); capstone and 15.0 records carry short updates; the Frontier capstone stat table shows 0.5x (43).
- **Results (mean of seeds 1-3 x 100, rules):** Mage Sovereign arrived 3.3, prepared 42.3 (45 / 32 / 50), blind 13.3, over-levelled 94. Cleric prepared 99.3. G1 Mage -3 / +6 / -1, Cleric +1 / 0 / 0. The ladder stopped at the first value (0.5).
- **Guards (seed 1 x 100 against 028b98d):** reference, warden, causeway, hollows, cinder, barrens, elites, late, duel-basic and frontier-breach seed 5 are byte-identical; capstone, races and uniques differ only in Mage and Cleric Sovereign cells.
- **Active Decisions / Constraints:** Never remove `// admin code`. One commit per part, pushed to `origin/main`; every game change adds a `CHANGELOG.md` line under `## Unreleased`. `npm test` rewrites the scenarios snapshot: restore it. The Mage Tyrant result (93-96, ceiling 85) is an accepted recorded counter-matchup (D2 a); the Cleric keeps its Sovereign exception. Do not touch the Tyrant or cloth for this.
- **Risks:** the Mage now also leads at the Sovereign in the races matrix (Elf core 61, Dwarf branch 100); the Cleric Sovereign cell moved only in HP lost. Race matrix Mage and Cleric Sovereign rows changed (record only).
- **Not verified:** the Guide sentence in a browser.
- **Exact Next Step:** the next step in the plan (the user picks), or a Mage Tyrant counter-matchup follow-up if wanted.
