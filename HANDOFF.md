# Project Handoff State

- **Last Updated By:** Claude Code implementer (2026-12-07, Step 15.4 closed)
- **Current Goal:** Step 15.4 "Shiverglass Mere and the Glass Hierophant" is done and released as 0.33.0 "Shiverglass Mere". Next is Step 15.5 (Hailstone Barrow and the Cairn Thane).
- **Recent Changes & Files Touched:**
  - Content: Shiverglass Wisp, Mirror Shade, Glass Hierophant, four encounters, node/legs/route `shiverglass-mere`, Rimecaller `levelMax` 47, Guide paragraph (`src/content`).
  - Persist/sim: expedition id, guidance order, Remembered Paths, Legacy (+3 Hierophant, +2 Mere clear).
  - UI/harness: Mere map position; `--matrix reach` Mere fights at hero levels 43 / 45 / 49.
- **Results (mean of seeds 1-3 x 100, rules):** Hierophant 9,500 HP, Power 94, Shatterstorm 3.0 s telegraph, 8% interrupt, enrage 150 s; prepared W / A / R / M / C / S = 63 / 84 / 61 / 100 / 100 / 33 (median 73.3). Accepted misses: arrived tier (b), Emberward check (c), Cleric 100. Record in GAME_DESIGN "Step 15.4".
- **Guards:** all listed runs and every Pass reach cell byte-identical to 3208d21.
- **Active Decisions / Constraints:** Never remove `// admin code`. One commit per part, pushed to `origin/main`; every game change adds a `CHANGELOG.md` line under `## Unreleased`. `npm test` rewrites the scenarios snapshot (line endings): restore it. Carry-forward: most elite damage in a telegraphed hit, enrage from the Cleric's prepared kill time plus 10%, telegraph length is the strongest class lever.
- **Risks / open:**
  - The Mage and Cleric win the Hierophant 100% in every tier, including blind; the Spellblade sits near the floor (single seeds 24-40).
  - Mere Patrol and Elite contracts pay scrap (the fallback for a zone with no resource node).
  - At 375 wide, the run bar's Auto / AFK / Escape toggles push the page to 429 px during a run (not from this step).
  - Reach art is still the cold-filtered Frontier painting; the CLI expedition hero is level 20.
- **Exact Next Step:** Step 15.5, or the small fixes above if wanted.
