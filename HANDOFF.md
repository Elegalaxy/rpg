# Project Handoff State

- **Last Updated By:** Claude Code (2026-12-27, Step 17.5 built and measured, 0.48.0 held)
- **Current Goal:** Region 4, The Brass Assize (plan Stage 17). 17.1 to 17.4 are released (0.47.0). 17.5 (uniques) is on `main` but blocked on two gate cells.
- **Recent Changes & Files Touched:**
  - Four uniques: Bailiff's Stride, Hushbound Vestment, Headsman's Verdict, Arbiter's Seal (`src/sim/uniques.ts`), Guide line, harness `--matrix uniques` cells (`src/harness/uniques.ts`), tests.
  - Records: GAME_DESIGN "Step 17.5 design record" (gates, three rounds, result, options). CHANGELOG lines stay under Unreleased.
- **Active Decisions / Constraints:** Gates G1-G4 are never loosened. All three rounds are used. x5 guard for content-only steps, x100 for `src/sim` combat changes. Never remove `// admin code`. One commit per part, pushed to `origin/main`; every game change adds a `CHANGELOG.md` line under `## Unreleased`. `npm test` rewrites the scenarios snapshot (line endings only): restore it.
- **Failing cells:** `arbiter-assize3` Ranger +10.3 (bound +10, six seeds); `sovereign-seal-sig` Spellblade +14.3 (bound +12), caused by the Seal's cooldown reduction alone.
- **Risks / follow-ups:** `main` already pays the four uniques although 0.48.0 is not cut; late-game enemies have no sprite yet (initials show); `src/harness/assize.ts` and `uniques.ts` import each other (works, only used inside functions); `harness/warden.test.ts` can pass 120 s when the machine is busy.
- **Exact Next Step:** the user picks an option from "Step 17.5 design record": accept both cells and release; take the cooldown reduction off the Seal and remeasure; or lower a G3 item below range. Then release 0.48.0 (CHANGELOG heading, plan, HANDOFF, portfolio brief).
