# Project Handoff State

- **Last Updated By:** Claude Code implementer (2026-12-06, Step 15.3 blocked at P6)
- **Current Goal:** Step 15.3 "Pale Reach shell and Frostfall Pass" is built and pushed, but the Rimefang Alpha cannot be tuned inside the plan's ranges (stop rule). The step is `blocked`; 0.32.0 is NOT released (changelog lines stay under `## Unreleased`).
- **Recent Changes & Files Touched:**
  - Docs: GAME_DESIGN "Second region: The Pale Reach" (all numbers, bands, ladder, measured BLOCKED record); IMPLEMENTATION_PLAN steps 15.3-15.7.
  - Content: rimesteel (grade 7) in every material table; Rime Hound, Frostbound Sentinel, Rimecaller, Rimefang Alpha (`enemies.ts`, `encounters.ts`); node `frostfall-pass`, route `pale-pass`, `regions` table, `Leg.travelOnly` (`world.ts`); salvage, shop price, Guide.
  - Persist: discovery skips `travelOnly` legs; Sovereign remembered for zone gates (+ save backfill); Alpha in Remembered Paths; Legacy +3 Alpha, +2 first Pass clear.
  - Harness: `--matrix reach` (`harness/reach.ts`; tiers arrived 40 / prepared 42 / over 46, variants noward and notonic).
  - UI: region tabs, placeholder cold Reach art, portals, grouped route list (`ui/map/*`), checked at 1280 and 375.
- **Active Decisions / Constraints:** Never remove `// admin code`. One commit per part to `origin/main`; every game change adds a `CHANGELOG.md` line under `## Unreleased`. `npm test` rewrites the scenarios snapshot: restore it. The races test `Human core reproduces...` times out under heavy load (passes alone in 26 s). Mere, Barrow, Throne and Regent are Steps 15.4-15.6, not started. The Alpha keeps the plan's starting numbers (7,400 HP, Power 80, enrage 105 s, interrupt 5%, summon 40%).
- **Blocked on a user decision:** at the allowed ranges the Alpha prepared win rates are 100 / 94 / 90 / 98 / 100 / 100 (W/A/R/M/C/S, band median 50-75); outside the ranges the curve is a cliff and the Ranger and Cleric fall under 30 while the Warrior and Mage stay near 100. Options: a class-differentiating lever, wider accepted misses, or other tiers. Emberward and the Warming Tonic show no effect (band c).
- **Not verified:** guards (full set seed 1 x 100 against 2b51adc) were run only if listed in the report; the Reach map with a live marker; rimesteel in a browser crafting flow.
- **Exact Next Step:** the user picks how to resolve the Alpha (see above); then P6 re-tune, close 0.32.0 and start 15.4.
