# Project Handoff State

- **Last Updated By:** Claude Code (2026-12-22, Step 16.6 released as 0.41.1 "Oracle Mage Pass")
- **Current Goal:** Step 16.6 is done (the Mage no longer wins every Lantern Oracle run). Next is optional Step 16.5 (Gloamdeep uniques), not started.
- **Recent Changes & Files Touched:**
  - New sim flag `breaksBarrier` on enemy skills: when the skill resolves (not dodged, sidestepped, warded or interrupted) the hero's barrier is removed before its damage; log event `barrierExpired` with `reason: 'broken'` (`src/sim/types.ts`, `combat.ts`, `enemyAi.ts`, `log.ts`, `barrierBreak.test.ts`).
  - Lantern Ray uses it; Oracle Power 115, HP 12,600, interrupt 4.5%, telegraph 3.5 s, enrage 130 s (`src/content/enemies.ts`, `deep.test.ts`, Guide).
- **Results (prepared rules, seeds 1-3 x 100, W/A/R/M/C/S):** Oracle 53/99/52/66/86/42, median 59.3; every band and the Mage band (40-75) pass (GAME_DESIGN "Step 16.6 results"). 14 screen points, 2 of 3 acceptance runs.
- **Guards:** seed 1 x 100 byte-identical to 13077ec (48 outputs).
- **Faster harness:** `--jobs 4` on any `--matrix` run. A full guard set (four streams, two sides) took about 3 hours on 20 cores.
- **Active Decisions / Constraints:** Never remove `// admin code`. One commit per part, pushed to `origin/main`; every game change adds a `CHANGELOG.md` line under `## Unreleased` (keep a Tech line there). `npm test` rewrites the scenarios snapshot (line endings only): restore it. The races, jobs and CLI tests can time out under load. Edit CRLF files with a line-ending-aware tool.
- **Risks / follow-ups:** the blind Mage (82) beats the rules Mage (66) because the harness rule "Mana Ward at 1 s left" wastes the ward against the break (rule not changed). Staunch check (c) passes only by Warrior, Cleric and Spellblade (+8.7, one point over the line). Mage no-Antidote 84.0 is 1 under its cap. Enrage stays 130 s although the Cleric's kill time is 144-153 s (170 s fails (c)). Without the Antidote the prepared median rises (80 against 59.3): review the Antidote rule. The Gloamdeep map draws "From Greyhaven" twice at one spot. Step 15.9 has no plan entry.
- **Exact Next Step:** Ask the user whether to start Step 16.5 (Gloamdeep uniques, optional) or a balance pass.
