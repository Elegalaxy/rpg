# Project Handoff State

- **Last Updated By:** Claude Code (2026-12-21, Step 16.3 released as 0.40.0 "Marrow Warrens")
- **Current Goal:** Step 16.3 is done. Next is Step 16.4 (First Wound and the Lightless Queen), not started.
- **Recent Changes & Files Touched:**
  - Marrow Warrens: Ossuary Ghoul, Marrow Slinger, Ossuary Warlord (`src/content/enemies.ts`, `encounters.ts`, `world.ts`, `src/persist`, `src/sim/expedition.ts`), map bone fires (`tools/paint-deep-map.mjs`, `public/map/deep.png`), Guide.
  - `src/harness/deep.ts`: Warrens fights in `--matrix deep` (node levels 54/56/60).
- **Results (prepared, seeds 1-3 x 100, W/A/R/M/C/S):** Warlord 79/99/67/59/99/42; all bands pass (GAME_DESIGN "Step 16.3 results"). The lever was the interrupt share (7%) with the 3.5 s telegraph.
- **Guards:** seed 1 x 100 byte-identical to 5cabe3f (matrices, every earlier deep fight, duel-basic, frontier-breach seed 5, expeditions seeds 1-5, combos 0 errors).
- **Faster harness:** `--jobs 4` on any `--matrix` run. Each harness process uses about one core here, so run several commands side by side; the full guard set took about 2.5 h that way.
- **Active Decisions / Constraints:** Never remove `// admin code`. One commit per part, pushed to `origin/main`; every game change adds a `CHANGELOG.md` line under `## Unreleased` (keep a Tech line there). `npm test` rewrites the scenarios snapshot (line endings only): restore it. The races, jobs and CLI tests can time out under load: run them as separate commands.
- **Risks / follow-ups:** Without the Antidote the prepared heroes win more (median 90 against 73): review the Antidote rule before reusing Wither. The Warlord's Mage over-levelled sits at 81.7 and the Warrior's rules-minus-blind at +23.7, both with little spare. A save that cleared the Rime Throne before 0.38.0 must clear it again. Step 15.9 has no plan entry.
- **Exact Next Step:** Ask the user whether to start Step 16.4 (design record first; GAME_DESIGN "Third region: The Gloamdeep"). It needs both elites defeated this life to open the Wound.
