# Project Handoff State

- **Last Updated By:** Claude Code (2026-12-19, Step 15.8 released as 0.37.0 "Reach Balance")
- **Current Goal:** Step 15.8 is done. Nothing further is scheduled.
- **Recent Changes & Files Touched:**
  - `src/content/enemies.ts`: Regent Power 89, its three heavies `dodgedDamageFraction` 0.5; Alpha Power 135, Rend `sidestepDamageFraction` 0.5 plus Chill 0.78, Howl three Chill at 0.78.
  - `src/sim`: `sidestepDamageFraction` (an Evasion buff takes only a share of a flagged skill), `sidestep.test.ts`.
  - `src/harness/reach.ts`: Smoke Step answer row for the Assassin at the Alpha. Guide sentence. CHANGELOG lines under `Unreleased`.
- **Faster harness:** add `--jobs 4` to any `--matrix` run (same stdout and CSV apart from runs/sec; default 1; capped at half the machine threads). On this 20-thread PC it is about 2.7x faster; 6 or more jobs is slower. With two runs at once, use `--jobs 2` each (not measured). A new matrix must wrap each table cell in `matrixCell()` (`src/harness/shard.ts`).
- **Results (seeds 1-3 x 100, W/A/R/M/C/S):** Regent 45/99/65/49/100/52; Alpha 99/74/43/59/99/31. All fight bands pass (GAME_DESIGN "Step 15.8"); thin margins: Regent Warrior at the R1 floor, Alpha Spellblade 31 (floor 30).
- **Blocked:** nothing. Accepted exceptions (user, 2026-12-19): `--matrix uniques` alpha-striders Mage +11.0 (G1 +8), regent-rimebrand Warrior +8.3 (G1 +8), regent-reach3 Warrior +12.3 (G3 +10).
- **Guards:** seed 1 x 100 against 19d6d87: byte-identical for reference, warden, causeway, hollows, cinder, barrens, elites, late, capstone, races, duel-basic, frontier-breach seed 5, every other `--matrix reach` and `--matrix uniques` cell; `--matrix combos` 30 pairs, errors 0; the record-only Reach expeditions (seeds 1-5) match too and run cleanly.
- **Active Decisions / Constraints:** Never remove `// admin code`. One commit per part, pushed to `origin/main`; every game change adds a `CHANGELOG.md` line under `## Unreleased` (keep a Tech line there). `npm test` rewrites the scenarios snapshot (line endings only): restore it. The races and CLI tests can time out under load. Long runs in the background, at most 2 in parallel (the full guard set takes several hours). A boss cannot combine time pressure with phase pressure.
- **Risks:** Spellblade and Rimebrand cells are steep and noisy; a Regent fight was not played in the browser; the Reach map uses placeholder art.
- **Exact Next Step:** Ask the user what comes next (nothing scheduled after 15.8).
