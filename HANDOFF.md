# Project Handoff State

- **Last Updated By:** Claude Code implementer (2026-12-07, Step 15.3 done)
- **Current Goal:** Step 15.3 "The Pale Reach shell and Frostfall Pass" is done and pushed to `origin/main`, released as `## 0.32.0 · 2026-12-07 · The Pale Reach`. Next in the plan: 15.4 Shiverglass Mere.
- **Recent Changes & Files Touched:**
  - Shell: `regions` table, `regionOf`, `Leg.travelOnly`, `visibleRegions`/`routeRegion` (`src/content/world.ts`, `src/persist/world.ts`), region tabs, portals, grouped route list (`src/ui/map/*`), placeholder cold art.
  - Content: rimesteel (grade 7) in every material table, Rime Hound, Frostbound Sentinel, Rimecaller, Rimefang Alpha, route `pale-pass`, Salvage, first clear and Legacy, Guide, remembered Sovereign gate with save backfill.
  - Harness: `--matrix reach` (`src/harness/reach.ts`).
  - Alpha lever L1 (data only): Rend telegraph 1.5 s (uninterruptible), 8,000 HP, Power 130, `eliteEnrage(120_000)`.
- **Results (mean of seeds 1-3 x 100, prepared, rules):** W / A / R / M / C / S = 100 / 46 / 55 / 84 / 99 / 62, median 72.8. Over-levelled all at least 97.7. Accepted misses: arrived (nobody at 25 or less), Emberward check (only the Mage +8), Cleric at 99.
- **Guards (seed 1 x 100 against 2b51adc):** all 13 byte-identical, including races and uniques.
- **Active Decisions / Constraints:** Never remove `// admin code`. One commit per part, pushed to `origin/main`; every game change adds a `CHANGELOG.md` line under `## Unreleased`. `npm test` rewrites the scenarios snapshot: restore it. Carry-forward for Mere, Barrow and Regent: most elite damage in a telegraphed heavy hit; enrage from the Cleric prepared kill time plus 10%; the Mere is magical, so expect the Mage up and the Warrior down. Uniques for the Reach are deferred to 15.7.
- **Risks:** Arrived tier is far below the Alpha (tier gap). Emberward and the Warming Tonic barely help physical classes against the Pass. Region tab and art are a placeholder (cold-filtered frontier.png).
- **Not verified:** rimesteel inside a browser crafting flow (the L1 hero has no workshop); the live map marker during a running Pass expedition.
- **Exact Next Step:** Step 15.4 (Shiverglass Mere and the Glass Hierophant), or the user's pick.
