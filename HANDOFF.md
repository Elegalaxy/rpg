# Project Handoff State

- **Last Updated By:** Claude Code implementer (2026-12-19, Step 15.8 blocked on the uniques re-check; not released)
- **Current Goal:** Step 15.8 "Reach balance pass" (0.37.0). Fight tuning passes and is in `origin/main`; the release waits for a user decision on three uniques cells.
- **Recent Changes & Files Touched:**
  - `src/content/enemies.ts`: Regent Power 89, its three heavies `dodgedDamageFraction` 0.5; Alpha Power 135, Rend `sidestepDamageFraction` 0.5 plus Chill 0.78, Howl three Chill at 0.78.
  - `src/sim`: `sidestepDamageFraction` (an Evasion buff takes only a share of a flagged skill), `sidestep.test.ts`.
  - `src/harness/reach.ts`: Smoke Step answer row for the Assassin at the Alpha. Guide sentence. CHANGELOG lines under `Unreleased`.
- **Results (seeds 1-3 x 100, W/A/R/M/C/S):** Regent 45/99/65/49/100/52; Alpha 99/74/43/59/99/31. All fight bands pass (GAME_DESIGN "Step 15.8"); thin margins: Regent Warrior at the R1 floor, Alpha Spellblade 31 (floor 30).
- **Blocked:** `--matrix uniques` alpha-striders Mage +11.0 (G1 +8), regent-rimebrand Warrior +8.3 (G1 +8), regent-reach3 Warrior +12.3 (G3 +10). Nothing was re-tuned.
- **Guards:** seed 1 x 100 against 19d6d87: byte-identical for reference, warden, causeway, hollows, cinder, barrens, elites, late, capstone, races, duel-basic, frontier-breach seed 5, every other `--matrix reach` and `--matrix uniques` cell; `--matrix combos` 30 pairs, errors 0; the record-only Reach expeditions (seeds 1-5) match too and run cleanly.
- **Active Decisions / Constraints:** Never remove `// admin code`. One commit per part, pushed to `origin/main`; every game change adds a `CHANGELOG.md` line under `## Unreleased` (keep a Tech line there). `npm test` rewrites the scenarios snapshot (line endings only): restore it. The races and CLI tests can time out under load. Long runs in the background, at most 2 in parallel (the full guard set takes several hours). A boss cannot combine time pressure with phase pressure.
- **Risks:** Spellblade and Rimebrand cells are steep and noisy; a Regent fight was not played in the browser; the Reach map uses placeholder art.
- **Exact Next Step:** Ask the user: (a) accept the three uniques cells as recorded exceptions and release 0.37.0; (b) a bounded Striders/Rimebrand re-tune (the Rimebrand needs a range change); or (c) another fight round (needs a new screen budget). For (a): CHANGELOG heading `## 0.37.0 · date · Reach Balance`, plan 15.8 `done`, handoff.
