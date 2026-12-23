# Project Handoff State

- **Last Updated By:** Claude Code (2026-12-23, Step 16.5 done, released 0.43.0)
- **Current Goal:** none in progress. Region 3 (the Gloamdeep), the Antidote rework and the Gloamdeep uniques are released.
- **Recent Changes & Files Touched:**
  - 0.43.0 "Gloam Relics": Blightmaw Grips, Wickless Crown, Marrowbone Charm, Hollow Eye (`src/sim/uniques.ts`, `src/harness/uniques.ts`, `src/content/guide.ts`).
  - 0.42.0 "Stronger Antidote": Antidote heals 25% and blocks damage over time; Gloamdeep bosses and the Briar Matriarch retuned (`src/content/enemies.ts`).
  - Records: GAME_DESIGN "Gloamdeep uniques (Step 16.5)", "Step 16.7 design record" and their results.
- **Active Decisions / Constraints:** Accepted (user): over-levelled Mage 80.3 and Dwarf branch mean +3.7 at the Matriarch; `queen-all8` Warrior +37. Never remove `// admin code`. One commit per part, pushed to `origin/main`; every game change adds a `CHANGELOG.md` line under `## Unreleased` (keep a Tech line there). `npm test` rewrites the scenarios snapshot (line endings only): restore it. Edit CRLF files with a line-ending-aware tool.
- **Risks / follow-ups:** an existing Mage gets no Antidote HP rule; three Antidotes make the Matriarch clearly easier (measured 2026-12-23, user chose to leave it); the harness Mana Ward rule wastes the ward against the Oracle's Lantern Ray; `pack` has no before/after for 16.7; Step 15.9 has no plan entry; the new Guide paragraph and the "Claimed" route state were not checked on screen.
- **Exact Next Step:** no step is planned or approved. Ask the user what to build next.
