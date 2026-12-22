# Project Handoff State

- **Last Updated By:** Claude Code (2026-12-22, Step 16.7 done, released 0.42.0)
- **Current Goal:** none in progress. Region 3 (the Gloamdeep) and the Antidote rework are released.
- **Recent Changes & Files Touched:**
  - 0.42.0 "Stronger Antidote": cleanse plus 25% heal and a 10 s block on Poison, Bleed and Wither, 15 gold, default rule "HP 50% or less" (`src/content/skills.ts`, `supplies.ts`, `guide.ts`, `src/persist/heroUpdates.ts` update `antidote-hurt-rule`; harness tier flag `antidoteRow`).
  - Retunes in `src/content/enemies.ts`: Lantern Oracle, Lightless Queen, Ossuary Warlord, Blightmaw Broodmother, and the Briar Matriarch (Power 74, Venom Burst interrupt 4.3%).
  - Records: GAME_DESIGN "Step 16.7 design record" and the "Step 16.7 results" sections.
- **Active Decisions / Constraints:** Accepted: over-levelled Mage 80.3 at the Matriarch (user, 2026-12-22). Not yet accepted: Dwarf branch mean lift at the Matriarch is +3.7 (band +4 to +12). Never remove `// admin code`. One commit per part, pushed to `origin/main`; every game change adds a `CHANGELOG.md` line under `## Unreleased` (keep a Tech line there). `npm test` rewrites the scenarios snapshot (line endings only): restore it. Edit CRLF files with a line-ending-aware tool.
- **Risks / follow-ups:** an existing Mage gets no HP rule (it never had the Bleed row); at 15 gold the Antidote may now be better than the Healing Draught; the harness Mana Ward rule wastes the ward against the Oracle's Lantern Ray; `pack` has no before/after for 16.7; Step 15.9 has no plan entry.
- **Exact Next Step:** Ask the user whether to build Step 16.5 (four Gloamdeep uniques, planned but not approved; it would be 0.43.0).
