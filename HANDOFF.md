# Project Handoff State

- **Last Updated By:** Claude Code implementer (2026-12-01, Step 14.8 done)
- **Current Goal:** Step 14.8 "Cleric and Assassin balance pass" is done and pushed to `origin/main`. Changelog lines are closed under `## 0.27.0 · 2026-12-01 · Assassin balance`.
- **Recent Changes & Files Touched:**
  - Rule: `CLASS_LIFESTEAL_FACTOR` (`sim/constants.ts`), Assassin 0.3, every other class 1; applied to the derived `lifestealFraction` in `sim/stats.ts`. Gear stat data is unchanged. No save version bump.
  - Wording: `modifierTextFor` (`sim/economy.ts`) shows the real Assassin value on the equip comparison notes, Craft, Ranks, Sockets and the recipe list; class core line (`content/heroes.ts`) and Guide tip.
  - Docs: GAME_DESIGN "Cleric and Assassin balance pass (Step 14.8)" has the diagnosis, grid, seeds 1-3 and guards; the Tyrant, Matriarch and capstone records carry short updates.
- **Results (mean of seeds 1-3 x 100, rules):** Assassin prepared Reaver 63.3, Tyrant 82.3, Matriarch 76.7, Sovereign 53.3; over-levelled 88.3 / 98.7 / 99.3 / 98.7; Warden causeway 100; Tyrant arrived 11.3. Matriarch arrived 31 stays a recorded miss.
- **Tuning path:** 0.5 and 0.6 fail the ceilings; 0.4 passes at seed 1 but the Matriarch mean is 86.3; fallback A2 (boss Poison cap 0.8 or 0.6) cannot move the Matriarch (an elite, not a boss), so it was not used; 0.3 passes every band.
- **Guards:** seed 1 x 100 against 63e3791: reference and causeway identical; warden differs only in the Assassin causeway rows; elites, capstone, barrens, late and uniques identical for the other four classes; cinder and hollows differ only in Assassin rows.
- **Active Decisions / Constraints:** Never remove `// admin code`. One commit per part, pushed to `origin/main`; every game change adds a `CHANGELOG.md` line under `## Unreleased` (add the heading; never leave it empty). `npm test` rewrites the scenarios snapshot: restore it. Matriarch enemy tuning stays as accepted. The Cleric keeps its Sovereign exception (band (d)); no anti-healing.
- **Risks:** the Assassin mixed fights cost more HP (Cinder deep prepared 22% to 32% lost); the Mage at the Tyrant (93) and Sovereign (23) is out of scope (boss damage school); the equip comparison notes were unit-tested only, not checked in a browser.
- **Not verified:** the modifier lines for an Assassin in Craft, Ranks, Sockets and the recipe list in a browser.
- **Exact Next Step:** Step 15.0 (the capstone unique), or a browser pass over the Assassin modifier lines; the user picks.
