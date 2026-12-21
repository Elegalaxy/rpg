# Project Handoff State

- **Last Updated By:** Claude Code (2026-12-21, Step 16.4 released as 0.41.0 "The Lightless Queen")
- **Current Goal:** Step 16.4 is done; the Gloamdeep (Region 3) is complete. Next is optional Step 16.5 (Gloamdeep uniques), not started.
- **Recent Changes & Files Touched:**
  - Lightless Queen (boss, L60, three phases, no Echo ranks) and encounter (`src/content/enemies.ts`, `encounters.ts`); Blade Echo `levelMax` 60.
  - First Wound fracture node, legs from the Grotto and Warrens, routes `wound-via-grotto` and `wound-via-warrens` (`src/content/world.ts`, `src/sim/expedition.ts`, `src/persist/guidance.ts`, `src/ui/map/layout.ts`); Legacy `QUEEN_BONUS` 50 and boss-faced text (`src/persist/reincarnation.ts`, Legacy, Guide); map art (`tools/paint-deep-map.mjs`, `public/map/deep.png`).
  - `src/harness/deep.ts`: `lightless-queen` in `--matrix deep` (node levels 59/60/63).
- **Results (prepared, seeds 1-3 x 100, W/A/R/M/C/S):** Queen 50/78/56/72/100/43, median 64; all boss bands pass in one acceptance run (GAME_DESIGN "Step 16.4 results"). Final values: HP 11x, Power 1.45x, Armor 2.0x, Resistance 0.4x. Cleric prepared kill time 102 s.
- **Guards:** seed 1 x 100 byte-identical to a0adffc (46 outputs).
- **Faster harness:** `--jobs 4` on any `--matrix` run. A full guard set (two lists in parallel, plus a baseline) takes about 5 hours.
- **Active Decisions / Constraints:** Never remove `// admin code`. One commit per part, pushed to `origin/main`; every game change adds a `CHANGELOG.md` line under `## Unreleased` (keep a Tech line there). `npm test` rewrites the scenarios snapshot (line endings only): restore it. The races, jobs and CLI tests can time out under load. Edit CRLF files with a line-ending-aware tool: a mixed-ending file makes git diff the whole file.
- **Risks / follow-ups:** the Spellblade (42.7) is 2.7 over the R1 floor and the median (64.0) is 1.0 under its edge. Armor sits at the top of its range and Resistance at the bottom. Without the Antidote the prepared median rises (85.8 against 64.0): review the Antidote rule. A save that cleared the Rime Throne before 0.38.0 must clear it again. Step 15.9 has no plan entry.
- **Exact Next Step:** Ask the user whether to start Step 16.5 (Gloamdeep uniques, optional) or a balance pass.
