# Project Handoff State

- **Last Updated By:** Claude Code implementer (2026-12-03, Step 14.9 done)
- **Current Goal:** Step 14.9 "Fifth race: Dwarf (Grit)" is done and pushed to `origin/main`, release 0.28.0 (`## 0.28.0 · 2026-12-03 · Dwarves of the Frontier`).
- **Recent Changes & Files Touched:**
  - Sim: `sim/races/dwarf.ts` (Grit meter 0-100, encounter-scoped, no save field), nodes in `sim/races/racialNodes.ts`, `heroIncomingExtra(..., direct)` in `sim/combat.ts` (only direct hits are reduced, status ticks are not), HERO_RACES in `sim/progression.ts` (dwarf last).
  - Content: `content/webs/racial.ts`, `heroes.ts`, `webs/intro.ts`, `guide.ts`, generated `webs/nodeText.ts` (`tools/gen-node-text.py` now reads the Dwarf branch).
  - Harness: `harness/races.ts`, `--matrix races` (+ `--races`, `--bosses`, `--variants`).
  - Docs: GAME_DESIGN "Fifth race: Dwarf (Step 14.9)" with three tuning rounds; plan Step 14.9 `done`. The capstone unique is now Step 15.0.
- **Shipped numbers:** 0.03% less direct damage per Grit (3% at 100), 0.75 Grit per 1% max HP lost, up to 6 per hit; Stubborn 1.5 / cap 15; Stoneblood +25 status resistance at 50 Grit; Old Grudges starts at 35; Anvil Heart +18% Power at 100.
- **Active Decisions / Constraints:** Never remove `// admin code`. One commit per part, pushed to `origin/main`; every game change adds a `CHANGELOG.md` line under `## Unreleased` (add the heading; never leave it empty). `npm test` rewrites the scenarios snapshot: restore it. Accepted exception: band (a) at the Warden core (Dwarf Warrior +20, mean +10.2); do not retune without a user decision. Existing races are byte-identical to 5d1bf79 in the guard matrices.
- **Risks:** the Dwarf wins clearly more often than Humans at the Warden; the Dwarf has no Grit meter in the combat card (it shows in the log only, like other race meters); combos report only a summary line.
- **Not verified:** the Dwarf with classes other than Warrior in a browser; a long expedition or AFK run with a Dwarf.
- **Exact Next Step:** Step 15.0 (the capstone unique); the user picks.
