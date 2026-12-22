# Project Handoff State

- **Last Updated By:** Claude Code (2026-12-22, Step 16.7 Antidote rework; Briar Matriarch blocked, 0.42.0 open)
- **Current Goal:** Step 16.7. The new Antidote is in and four bosses are retuned and pass. The Briar Matriarch cannot pass its bands inside its ranges, so it keeps its old numbers and 0.42.0 is not closed (CHANGELOG lines sit under `Unreleased`).
- **Recent Changes & Files Touched:**
  - Antidote: cleanse plus 25% heal and a 10 s block on Poison, Bleed and Wither, 15 gold, default rule "HP 50% or less" (`src/content/skills.ts`, `supplies.ts`, `guide.ts`, `src/persist/heroUpdates.ts` update `antidote-hurt-rule`, `src/harness/warden.ts`; harness tier flag is now `antidoteRow`).
  - Retunes in `src/content/enemies.ts`: Oracle Power 121; Queen Power 1.55x, Resistance 0.52x; Warlord Power 151, HP 8,000, Stun 80%; Broodmother Power 127, enrage 110 s.
  - Records: GAME_DESIGN "Step 16.7 design record" and the five "Step 16.7 results" sections.
- **Matriarch (blocked):** at Power 72 the Warrior 76 (cap 57), Ranger 67 (66) and Cleric 63 (50) are over. Best point, not applied: Power 74, Venom Burst interrupt 4.3%; only miss is the over-levelled Mage, 80.3 (band 85, recorded 84).
- **Active Decisions / Constraints:** Never remove `// admin code`. One commit per part, pushed to `origin/main`; every game change adds a `CHANGELOG.md` line under `## Unreleased` (keep a Tech line there). `npm test` rewrites the scenarios snapshot (line endings only): restore it. The races, jobs and CLI tests can time out under load. Edit CRLF files with a line-ending-aware tool.
- **Risks / follow-ups:** an existing Mage gets no HP rule (it never had the Bleed row); at 15 gold the Antidote may now be better than the Healing Draught; the harness Mana Ward rule still wastes the ward against the Oracle's Lantern Ray; Step 15.9 has no plan entry; the Gloamdeep map draws "From Greyhaven" twice at one spot.
- **Exact Next Step:** Ask the user how to close the Matriarch: (1) apply the best point and accept Mage 80.3, (2) drop its Warrior rules-over-blind check and tune at interrupt 4%, (3) widen a range, or (4) keep Power 72 and record the three ceiling misses. Then release 0.42.0.
