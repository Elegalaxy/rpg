# Project Handoff State

- **Last Updated By:** Claude Code implementer (2026-12-07, Step 15.5 done, released)
- **Current Goal:** Region 2 "The Pale Reach": Step 15.5 (Hailstone Barrow) shipped as 0.34.0. Next is Step 15.6 (the Rime Throne and the Pale Regent), not started.
- **Recent Changes & Files Touched:**
  - Content: Barrow Wight, Cairn Archer, elite Cairn Thane, four encounters, node `hailstone-barrow` (levels 44-48), legs, route, regions row, Guide paragraph.
  - Persist: Thane Legacy +3, Barrow zone Legacy +2, remembered Thane, route order. UI: map position; the run bar wraps at 375 px (`ui/kit.css`).
  - Harness: `--matrix reach` has the Barrow cells at hero levels 44 / 46 / 50.
  - Docs: GAME_DESIGN "Step 15.5" (ranges, screens, results, guards), plan status, CHANGELOG 0.34.0.
- **Results (seeds 1-3 x 100 prepared, W/A/R/M/C/S):** Thane 67 / 99 / 76 / 39 / 94 / 34 (median 71.2); over-levelled all at least 87.7; blind Warrior 36, Ranger 38.
  - Thane: 8,400 HP, Power 99, Avalanche Slam 3 s telegraph, interrupt 6%, Stun 40%, Rend 80% with 1.5 s telegraph, summon at 40%, enrage 140 s.
  - Accepted misses: (b) arrived, (c) Emberward, Cleric at 94.
- **Guards (seed 1 x 100 against 4eea4bb):** byte-identical, including every Pass and Mere cell.
- **Active Decisions / Constraints:** Never remove `// admin code`. One commit per part, pushed to `origin/main`; every game change adds a `CHANGELOG.md` line under `## Unreleased` (keep a Tech line there at releases: the parser test needs one). `npm test` rewrites the scenarios snapshot: restore it. The races test can time out under load; confirm it passes alone. No new sim mechanic in the Reach: ask first.
- **Learned (carry forward to the Regent):** put damage in telegraphed hits; enrage = Cleric prepared kill time plus about 10%; a low interrupt share lets ordinary blows break the telegraph, so the Warrior does better blind (fails band (d)); a higher Stun chance mostly punishes the Spellblade; a harness run over about 10 minutes must be started without a Bash timeout.
- **Risks:** the Assassin wins the Thane 99% even blind; the Spellblade sits near the 30 floor (34); the Thane Stun chance and Rend coefficient are at the bottom of their ranges. The Reach map still uses placeholder art; its two region tabs stack at 375 px.
- **Not verified:** a full Barrow run played to the Thane in the browser.
- **Exact Next Step:** Step 15.6 (user approval first): the Rime Throne fracture node and the Pale Regent (boss phases, routes `throne-via-mere` and `throne-via-barrow`, boss faced, Legacy +40, Blade Echo `levelMax` 50).
