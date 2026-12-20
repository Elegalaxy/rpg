# Project Handoff State

- **Last Updated By:** Claude Code (2026-12-20, Step 16.1 released as 0.38.0 "The Gloamdeep")
- **Current Goal:** Step 16.1 is done. Next is Step 16.2 (Mirelight Grotto), not started.
- **Recent Changes & Files Touched:**
  - Wither status (`src/sim`), gloamsilver, the Sunless Stair and Blightmaw Broodmother (`src/content`, `src/persist`), region map (`public/map/deep.png`, `tools/paint-deep-map.mjs`, `tools/paint-lib.mjs`), Guide.
  - `src/harness/deep.ts`: `--matrix deep` (filters `--classes`, `--tiers`, `--fights`, `--modes`).
- **Results (prepared, seeds 1-3 x 100, W/A/R/M/C/S):** Broodmother 98/84/59/44/98/48; all bands pass (GAME_DESIGN "Step 16.1 results"). Regulars needed no change.
- **Guards:** seed 1 x 100 against 3064190: byte-identical (matrices, duel-basic, frontier-breach seed 5, Reach expeditions seeds 1-5, combos 0 errors).
- **Faster harness:** `--jobs 4` on any `--matrix` run (`--jobs 2` each when two run at once). A new matrix wraps each cell in `matrixCell()`.
- **Active Decisions / Constraints:** Never remove `// admin code`. One commit per part, pushed to `origin/main`; every game change adds a `CHANGELOG.md` line under `## Unreleased` (keep a Tech line there). `npm test` rewrites the scenarios snapshot (line endings only): restore it. The races and CLI tests can time out under load. Long runs in the background, at most 2 in parallel (the full guard set takes several hours).
- **Risks / follow-ups:** a save that cleared the Rime Throne before 0.38.0 must clear it again to find the Stair. Without the Antidote the prepared heroes win more at the Broodmother (median 90 against 72): review the Antidote rule before reusing Wither. Step 15.9 has no plan entry.
- **Exact Next Step:** Ask the user whether to start Step 16.2 (design record first; GAME_DESIGN "Third region: The Gloamdeep").
