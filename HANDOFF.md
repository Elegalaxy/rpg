# Project Handoff State

- **Last Updated By:** Claude Code implementer (2026-12-04, Step 15.0 done)
- **Current Goal:** Step 15.0 "Capstone unique" is done and pushed to `origin/main`. Changelog lines are closed under `## 0.29.0 · 2026-12-04 · Sovereign's Grasp`.
- **Recent Changes & Files Touched:**
  - Item: `sovereigns-grasp` (Sovereign's Grasp), source `sundered-sovereign`, hands, item level 40, fixed modifier Nimble, signature Sunder (+2 points armor and magical penetration, +1 point cooldown reduction). Last row of `UNIQUE_ITEMS` (`sim/uniques.ts`). Rules are the 14.6 ones: once per hero ever, paid on a safe return, retroactive, kept through reincarnation. No save version bump.
  - Harness: `--matrix uniques` has zone `sovereign` and eight new cells; `ALL_IDS` in `harness/uniques.ts` stays at the six elite uniques so older `*-u-all` rows do not move.
  - UI: route info "Unique" KPI (`route-unique`, `ui/map/MapView.tsx`), Guide Breach sentence (`content/guide.ts`). Tests in `sim`, `persist`, `harness`, `ui/guide`, `ui/notices`, `ui/map`.
  - Docs: GAME_DESIGN section 9 "Capstone unique (Step 15.0)" with the measurements and the fallback record; plan Step 15.0.
- **Results (seeds 1-3 x 100, rules, mean):** proposed item (Ironbound, +4/+4/+2) failed G1 (+28.7 / +17.0 / +20.3 / +20.3 / +0.7 W/A/R/M/C; modifier the main cause). After the two fallbacks G1 +2.3 / +1.3 / +4.3 / +0.3 / +0.3, G2 (`warden-grasp-sig`) +3.7 / -1.7 / +2.0 / +2.3 / -8.0; bound +8.
- **Guards:** reference, warden, barrens, elites, capstone, races, duel-basic, frontier-breach seed 5 and the pre-step uniques ids at seed 1 x 100 are byte-identical to 995b910.
- **Active Decisions / Constraints:** Never remove `// admin code`. One commit per part, pushed to `origin/main`; every game change adds a `CHANGELOG.md` line under `## Unreleased` (add the heading; never leave it empty). `npm test` rewrites the scenarios snapshot: restore it. Capstone numbers (Sovereign) unchanged; the Cleric keeps its Sovereign exception.
- **Risks:** the browser check was done on the first item (Ironbound text) before the fallback; layout is unchanged, only the modifier and signature text differ. Nimble on the Grasp is the same modifier the capstone prepared hands already wear, so the item is mostly a signature piece at that tier.
- **Not verified:** the Equipment and Guide text for the final Nimble item in a browser.
- **Exact Next Step:** the user picks (see the list of ideas in the report); nothing is blocked.
