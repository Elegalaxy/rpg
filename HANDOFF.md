# Project Handoff State

- **Last Updated By:** Claude Code (2026-12-21, Step 16.2 released as 0.39.0 "Mirelight Grotto")
- **Current Goal:** Step 16.2 is done. Next is Step 16.3 (Marrow Warrens), not started.
- **Recent Changes & Files Touched:**
  - Mirelight Grotto: Glowcap Wisp, Lantern Shade, Lantern Oracle (`src/content/enemies.ts`, `encounters.ts`, `world.ts`, `src/persist`, `src/sim/expedition.ts`), map lights (`tools/paint-deep-map.mjs`, `public/map/deep.png`), Guide.
  - `src/harness/deep.ts`: Grotto fights in `--matrix deep` (node levels 53/55/59).
- **Results (prepared, seeds 1-3 x 100, W/A/R/M/C/S):** Oracle 43/80/39/100/95/66; all bands pass (GAME_DESIGN "Step 16.2 results").
- **Guards:** seed 1 x 100 byte-identical to 4da35e3.
- **Faster harness:** `--jobs 4` on any `--matrix` run (`--jobs 2` each when two run at once). The full guard set takes several hours.
- **Active Decisions / Constraints:** Never remove `// admin code`. One commit per part, pushed to `origin/main`; every game change adds a `CHANGELOG.md` line under `## Unreleased` (keep a Tech line there). `npm test` rewrites the scenarios snapshot (line endings only): restore it. The races, jobs and CLI tests can time out under load.
- **Risks / follow-ups:** the Mage wins every Oracle run at every tier. Without the Antidote the prepared heroes win more (median 89 against 73): review the Antidote rule before reusing Wither. The Gloamdeep map draws "From Greyhaven" twice at one spot (React duplicate-key warning, `src/ui/map/layout.ts`, since 16.1). A save that cleared the Rime Throne before 0.38.0 must clear it again. Step 15.9 has no plan entry.
- **Exact Next Step:** Ask the user whether to start Step 16.3 (design record first; GAME_DESIGN "Third region: The Gloamdeep").
