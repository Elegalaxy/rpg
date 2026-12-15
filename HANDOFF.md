# Project Handoff State

- **Last Updated By:** Claude Code implementer (2026-12-16, Step 15.6 P1-P4 shipped, P5 tuning BLOCKED, not released)
- **Current Goal:** Step 15.6 (Rime Throne and Pale Regent, release 0.35.0 "The Pale Regent"). The content is live on `origin/main` but the Regent's balance stopped on the stop rule; no release yet.
- **Recent Changes & Files Touched:**
  - Content: Pale Regent boss (level 50, three phases, Blade Echo summon through `fromSummoner`), encounter `pale-regent`, Blade Echo `levelMax` 50 (not in the content snapshot, so no snapshot change), node `rime-throne` (fracture, 49-50, gate Hierophant and Thane this life only), drawn legs Mere to Throne and Barrow to Throne, routes `throne-via-mere` and `throne-via-barrow`, Guide paragraph.
  - Persist: `REGENT_BONUS` 40 (`boss:pale-regent`, no zone credit, not remembered), `bossFaced` counts a Regent win, route order. Sim: two new expedition ids. UI: map position, boss-faced texts, Guide fact.
  - Harness: `--matrix reach --fights pale-regent` (hero levels 49 / 50 / 53, blind variant).
  - Docs: GAME_DESIGN "Step 15.6" (record, ladder, bands, measurements), plan status `blocked`, CHANGELOG lines under Unreleased.
- **Results (point C in code: HP 12x, Power 1.55x, Armor 1.75x, Resistance 0.5x, Verdict 3.0 s, interrupt 4%, Stun 40%, Lance 3.0 s, Pulse 2.5 s, interval 3 s; seeds 1-3 x 100, W/A/R/M/C/S):** prepared 27 / 95 / 82 / 22 / 98 / 27 (median 54.7); arrived 7 / 96 / 76 / 7 / 96 / 23; over-levelled 87 / 100 / 99 / 66 / 100 / 83; blind 12 / 94 / 22 / 11 / 100 / 45.
  - Misses outside the accepted list: (d) spread of W, R, M 60.3 (limit 50, Cleric excepted); (e2) over-levelled Mage 66 (floor 80) and Spellblade 83 (floor 85). 60 of 60 screen points spent.
  - Exploratory, not committed: 11x HP, Power 1.6x, Armor 1.75x passes (b), (c), (d), (e2) at seed 1 and misses only (a) (median 69 against 65).
- **Active Decisions / Constraints:** Never remove `// admin code`. One commit per part, pushed to `origin/main`; every game change adds a `CHANGELOG.md` line under `## Unreleased` (keep a Tech line there at releases). `npm test` rewrites the scenarios snapshot (line endings only): restore it. The races test can time out under load. A harness run over about 10 minutes must be started in the background. No new sim mechanic in the Reach. A boss cannot combine time pressure with phase pressure, so the Regent's enrage is phase 3 pressure.
- **Risks:** the Ranger stays 80-100 while the Warrior, Mage and Spellblade fall; the Verdict telegraph, interrupt share, Armor, Resistance and the Lance/Pulse telegraphs are all at an edge of their ranges; the Stun chance and the phase 3 interval barely help.
- **Not verified:** a Regent fight played in the browser (the map, tabs, routes and gate hint were checked at 1280 and 375).
- **Exact Next Step:** user decision on the Regent: (1) extend the screen budget by about 12 points around 11x-11.5x HP, Power 1.55x-1.6x, Armor 1.75x, then rerun seeds 1-3 and close as 0.35.0; or (2) accept more misses; or (3) change a band. Close then: move CHANGELOG lines under `## 0.35.0 · <date> · The Pale Regent`, run the guards, set plan status `done`.
