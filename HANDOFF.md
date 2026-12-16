# Project Handoff State

- **Last Updated By:** Claude Code implementer (2026-12-16, Step 15.6 done, released as 0.35.0 "The Pale Regent")
- **Current Goal:** Region 2 "The Pale Reach" is complete (Pass, Mere, Barrow, Rime Throne). Next is Step 15.7 (optional: Reach uniques, following the 14.6 / 15.0 pattern), not started.
- **Recent Changes & Files Touched:**
  - Content: Pale Regent (level 50, three phases, Blade Echo summon, `levelMax` 50), node `rime-throne` (fracture, gate Hierophant and Thane this life only), drawn legs from the Mere and the Barrow, routes `throne-via-mere` and `throne-via-barrow`, Guide paragraph.
  - Persist: `REGENT_BONUS` 40 (no zone credit, not remembered), `bossFaced` counts a Regent win. Harness: `--matrix reach --fights pale-regent` (hero levels 49 / 50 / 53).
  - Docs: GAME_DESIGN "Step 15.6" (record, ladder, both budget extensions, final matrix), plan done, CHANGELOG 0.35.0.
- **Final Regent (11.2x HP = 12,096, Power 91, Armor 1.8x = 189, Resistance 0.5x, Verdict 3.0 s / 4% interrupt / 40% Stun, Lance 3.0 s, Pulse 2.5 s, phase 3 interval 3 s). Seeds 1-3 x 100, W/A/R/M/C/S:** prepared 38 / 99 / 84 / 39 / 100 / 37 (median 61.5, spread 46); arrived 14 / 99 / 86 / 22 / 99 / 31; over-levelled 94 / 100 / 100 / 86 / 100 / 95; blind 26 / 97 / 35 / 22 / 100 / 66.
  - Accepted misses: arrived tier (only W and M at most 30), Emberward check. Everything else passes.
- **Guards:** seed 1 x 100 byte-identical to a baseline checkout of e081e7e itself (all matrices, duel-basic, frontier-breach seed 5, Pass/Mere/Barrow reach cells).
- **Active Decisions / Constraints:** Never remove `// admin code`. One commit per part, pushed to `origin/main`; every game change adds a `CHANGELOG.md` line under `## Unreleased` (keep a Tech line there). `npm test` rewrites the scenarios snapshot (line endings only): restore it. The races test can time out under load. Runs over about 10 minutes go in the background. A boss cannot combine time pressure with phase pressure. Power in the Regent is a whole number (1.57x and 1.58x differ by 1). Lesson: the tuning script leaves the last tried numbers in the file; check `git diff` before committing.
- **Risks:** the Ranger stays about 84% prepared while the Warrior, Mage and Spellblade sit near 40%; every class lever is at an edge of its range.
- **Open items:** a Regent fight was not played in the browser (the unlocked Throne label, tabs and routes were checked); the Reach map still uses placeholder art.
- **Exact Next Step:** Step 15.7 (optional, user approval first): Reach uniques (elites and the Regent), following the 14.6 and 15.0 pattern.
