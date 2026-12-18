# Project Handoff State

- **Last Updated By:** Claude Code implementer (2026-12-18, Step 15.7 done, released as 0.36.0 "Reach Relics")
- **Current Goal:** Region 2 "The Pale Reach" and its four uniques are complete. No next step is scheduled.
- **Recent Changes & Files Touched:**
  - `src/sim/uniques.ts`: Rimefang Striders (Alpha), Shiverglass Prism (Hierophant), Cairnstone Hauberk (Thane), Regent's Rimebrand (Regent). No save bump, no sim mechanic, no RNG change.
  - Final signatures: +2 Evasion / +5 magical status resistance; +2 points magical penetration; +3 points armor penetration / +5 physical status resistance; +1 point crit chance / +5 points crit damage.
  - Harness: `--matrix uniques` zones alpha, hierophant, thane, regent; older `*-u-all` rows frozen to their old id lists.
  - Guide paragraph; Legacy help now says fracture gates read the current life only.
  - Docs: GAME_DESIGN "Reach uniques (Step 15.7)" (rounds, gates, exception), plan done, CHANGELOG 0.36.0.
- **Gates (seeds 1-3 x 100):** G1-G3 pass; G4 passes except the accepted Rimebrand Warrior +10.0 (bound +8). Other pre-accepted misses: Cleric Prism cell (keeps Kindled), Spellblade up to +12.
- **Guards:** seed 1 x 100 byte-identical to 0679387 (all matrices, duel-basic, frontier-breach seed 5, pre-step uniques ids).
- **Active Decisions / Constraints:** Never remove `// admin code`. One commit per part, pushed to `origin/main`; every game change adds a `CHANGELOG.md` line under `## Unreleased` (keep a Tech line there). `npm test` rewrites the scenarios snapshot (line endings only): restore it. The races test can time out under load. Long runs in the background, at most 2 in parallel (the full guard set takes several hours). A boss cannot combine time pressure with phase pressure.
- **Risks:** Spellblade and Rimebrand-at-Sovereign cells are steep and noisy; the Ranger stays about 84% prepared against the Regent. A Regent fight was not played in the browser; the Reach map uses placeholder art.
- **Exact Next Step:** Ask the user what comes next (nothing scheduled after 15.7).
