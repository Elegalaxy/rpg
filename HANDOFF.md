# Project Handoff State

- **Last Updated By:** Claude Code (2026-12-25, Step 17.3 part done, waiting on a decision)
- **Current Goal:** Region 4, The Brass Assize (plan Stage 17). 17.1 and 17.2 are released; 17.3 has its regulars built and is blocked before the Headsman.
- **Recent Changes & Files Touched:**
  - 0.45.0: the Whispering Gallery, Murmur Moth, Hushed Clerk and Quiet Advocate (`src/content/enemies.ts`, `encounters.ts`, `world.ts`, `guide.ts`), Legacy and remembered elites (`src/persist/`), route id in `src/sim/expedition.ts`, map position, harness `--matrix assize` cells.
  - Records: GAME_DESIGN "Step 17.2 design record" and "Step 17.2 results".
- **Active Decisions / Constraints:** Accepted (user): a hold stack withholds the basic attack. Region 4 pre-accepts Cleric 85+, Spellblade 25-29.9 when (a) passes, one 15-point budget extension. x5 guard for content-only steps, x100 for `src/sim` combat changes and at 17.4. `breaksBarrier` is not used on the Advocate. Never remove `// admin code`. One commit per part, pushed to `origin/main`; every game change adds a `CHANGELOG.md` line under `## Unreleased`. `npm test` rewrites the scenarios snapshot (line endings only): restore it.
- **Risks / follow-ups:** the Mage wins the Advocate with or without the hold stack (91% blind); the Cleric always wins; Spellblade, Ranger and Assassin sit near 35-42% and supply mixes move the median from 57 to 95; the Spellblade is very sensitive to elite Power and the Warrior to the heavy's wind-up length; late-game enemies, Gallery ones included, have no sprite yet (initials show).
- **Exact Next Step:** Ask the user: limit the Headsman's Reprisal to the assault stance (small `src/sim` change, full x100 guard) or let it fire in either stance (content only). Then P4-P7 of Step 17.3 on branch `foundry` (worktree `../rpg-worktrees/foundry`).
