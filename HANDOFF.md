# Project Handoff State

- **Last Updated By:** Claude Code (2026-12-24, Step 17.1 done, released 0.44.0)
- **Current Goal:** Region 4, The Brass Assize (plan Stage 17). 17.1 is released; 17.2 is not started.
- **Recent Changes & Files Touched:**
  - 0.44.0: Reprisal (`src/sim/combat.ts`, `enemyAi.ts`), stacks can stop basic attacks (`RuleStack.noBasicAttack`, `src/sim/stacks.ts`, `automation.ts`, `src/persist/loadout.ts`, rule editor), tollbrass, the Tollgate Steps and Brazen Bailiff (`src/content/enemies.ts`), map, "Hold your blows" template, harness `--matrix assize`.
  - Records: GAME_DESIGN "Fourth region: The Brass Assize" (hold audit, decision, tuned values).
- **Active Decisions / Constraints:** Accepted (user): a hold stack withholds the basic attack. Region 4 pre-accepts Cleric 85+, Spellblade 25-29.9 when (a) passes, one 15-point budget extension. x5 guard for content-only steps, x100 for `src/sim` changes and at 17.4. Never remove `// admin code`. One commit per part, pushed to `origin/main`; every game change adds a `CHANGELOG.md` line under `## Unreleased`. `npm test` rewrites the scenarios snapshot (line endings only): restore it.
- **Risks / follow-ups:** the Mage and Spellblade cannot beat the Bailiff without the hold stack; the Warrior and Cleric always win, with or without it; supply mixes move the median from 37 to 96; an older build refuses a save that uses a stop-basic-attacks stack; 17.2-17.4 should screen Spellblade and Mage early.
- **Exact Next Step:** 17.2 Whispering Gallery and Quiet Advocate (0.45.0), once the user approves starting it.
