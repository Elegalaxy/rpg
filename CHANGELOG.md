# Changelog

Every notable change to the game, newest first. Built from the git history (first commit 2026-10-22).
Design numbers live in `doc/GAME_DESIGN.md` and step status in `doc/IMPLEMENTATION_PLAN.md`; this file is the readable summary.

**Categories:** New (feature or content) · Improved (UX, clarity, quality of life) · Balance (numbers and rules that change difficulty) · Fixed (bug) · Tech (tests, harness, tooling, docs)

**How to update:** when a part or batch is committed, add its lines under `Unreleased`. When a milestone is closed, move them under a new patch heading (`## 0.x.0 · date · name`). Keep one line per change, in plain player-facing words, with the plan step in brackets.

---

## Unreleased

- Tech: 0.56.0 is released; the handoff and plan record it.

## 0.56.0 · 2027-01-02 · The Last Bedside

- New: the Last Bedside (levels 78-79), the end of the Evertend, open once the Cistern Almoner and the Graft Surgeon are beaten in the current life. Reach it by the Cisterns or by the Orchard. [19.4]
- New: the boss Matron Everwake, who calls Night Nurses to mend and shield her. Beating her for the first time pays 70 Legacy. [19.4]
- Tech: 0.55.0 is released; the handoff and plan record it.

## 0.55.0 · 2027-01-02 · Suture Orchard

- New: the Suture Orchard (levels 74-77) lies beside the Linden Wards, open to a hero who has beaten the Lampless Porter in any life, with Orchard Pruners that hit hard and Graft Tenders that keep them standing. Its ordinary fights are tougher than the rest of the valley’s. [19.3]
- New: the elite Graft Surgeon: interrupt or dodge his Amputate, and be ready when he calls help below 40% HP. [19.3]
- Tech: 0.54.0 is released; the handoff and plan record it.
- Improved: the map now says when an enemy’s wind-up attack breaks barriers, so you know before you set out. [19.2]

## 0.54.0 · 2027-01-01 · Stillwater Cisterns

- New: the Stillwater Cisterns (levels 73-76) lie below the Linden Wards, open to a hero who has beaten the Lampless Porter in any life, with Cistern Sleepers that hit hard and Font Cupbearers that keep them standing. [19.2]
- New: the elite Cistern Almoner: its Drowning Alms breaks barriers, so interrupt or dodge it, and it calls help when hurt. [19.2]
- Tech: 0.53.0 is released; the handoff and plan record it.

## 0.53.0 · 2027-01-01 · The Evertend

- New: a fifth region, the Evertend, opens to a hero who has beaten the Last Arbiter in any life. Its first place, the Linden Wards (levels 70-73), has three new enemies and the elite Lampless Porter. [19.1]
- New: Ward Sisters heal and shield their patients from behind them, so who you strike first matters; the Menders first rule template aims a rule at them. [19.1]
- New: heartresin, the best crafting material yet: crafts at 130-140% quality, upgrades add 10 points up to 140%, and it sells for 20 gold but cannot be bought. [19.1]
- Balance: Echo climb now raises a boss by at most one Echo rank per run; the higher rank is fought from the next run. [18.5]

## 0.52.0 · 2026-12-31 · Named Echoes

- New: the four late bosses gain a twist at Echo rank 2 and a second at rank 3: heavy attacks that break barriers, faster final-phase pressure, stronger Reprisals or Wither. The twists are shown before the fight and in the Guide. [18.4]
- Fixed: the Guide no longer says the four late bosses have no Echo ranks. [18.4]
- Tech: 0.51.0 is released; the handoff and plan record it.

## 0.51.0 · 2026-12-29 · Crowned Echoes

- New: the Sundered Sovereign, Pale Regent, Lightless Queen and Last Arbiter now have Echo ranks. Each win unlocks the next, each boss grows at its own pace, and Echo climb works on their routes. First clears of a rank pay like the Warden's, and ranks up to 10 pay Legacy. [18.3]
- Tech: 0.50.0 is released; the handoff and plan record it.

## 0.50.0 · 2026-12-29 · Second Nature

- New: Head Start IV (80 Legacy) and V (120 Legacy) start each life at level 25 or 40. Granted levels above 15 pay no Legacy. [18.2]
- New: Second Keystone (150 Legacy) lets a hero hold two keystones in one life. Arcane Bulwark can only be held alone, because it is far too strong in a pair. [18.2]
- Tech: Measured what keystones and racial branches add at level 70: far more than recorded, so later steps of The Long Echo wait for a decision. [18.1]
- Tech: The harness can now measure what keystones, racial branches and boss Echo ranks do at level 70 (`--matrix ascent`). [18.1]
- Tech: The next stage, The Long Echo, is planned: deeper endgame builds and boss Echo ranks. Its measurement method is recorded. [18.1]
- Tech: 0.49.0 is released; the handoff and plan record it.
- Tech: Harness outputs of a tree can be saved once as a guard baseline and compared with later trees. [tools]

## 0.49.0 · 2026-12-28 · Portraits

- Tech: Slow tests have longer time limits, so a busy machine no longer fails them.
- Improved: Every enemy now has its own pixel portrait in fights, in place of initials. [art]
- Tech: Step 17.5 is released and Region 4 is complete; the handoff, plan and design record it. [17.5]

## 0.48.0 · 2026-12-28 · Assize Relics

- Balance: The Brass Assize unique signatures are smaller than first planned, after measurement. [17.5]
- Tech: The Assize uniques are measured in three rounds; two gate cells fail and are accepted as exceptions. [17.5]
- New: The Brazen Bailiff, Quiet Advocate, Foundry Headsman and Last Arbiter each pay a unique item on their first defeat: Bailiff's Stride, Hushbound Vestment, Headsman's Verdict and Arbiter's Seal. [17.5]
- Improved: The Guide names the four Brass Assize uniques. [17.5]
- Tech: The harness measures the four Brass Assize uniques. [17.5]
- Tech: Step 17.4 is released; the handoff, plan and design record it. [17.4]

## 0.47.0 · 2026-12-27 · The Last Arbiter

- New: The High Bench opens at the top of the Brass Assize after the Quiet Advocate and the Foundry Headsman, where the Last Arbiter sits: three phases, a Reprisal in each, and 60 Legacy for the first defeat. [17.4]
- Improved: The Guide describes the High Bench and the Last Arbiter. [17.4]
- Balance: The Last Arbiter is tuned with the harness: a faster Gavel Blow, stronger Judgments, more armor and less resistance. [17.4]
- Tech: The Last Arbiter is built and the harness measures heroes against it; the High Bench is not on the map yet. [17.4]
- Tech: Step 17.3 is released; the handoff, plan and design record it. [17.3]

## 0.46.0 · 2026-12-26 · Oathless Foundry

- Tech: The elite Foundry Headsman is tuned with the harness. [17.3]
- New: The Oathless Foundry opens in the Brass Assize after the Brazen Bailiff, with Chained Convicts, Nailcasters and the elite Foundry Headsman, who fights in two stances and passes a Final Sentence Reprisal. [17.3]
- Improved: The Guide describes the Oathless Foundry. [17.3]
- Tech: The elite Foundry Headsman is built and measured for the Oathless Foundry, which is not on the map yet. [17.3]
- Tech: The harness measures heroes against the Oathless Foundry regular fights. [17.3]
- Tech: The Chained Convict and Nailcaster are built for the Oathless Foundry, which is not on the map yet. [17.3]
- Tech: Step 17.2 is released; the handoff, plan and design record it. [17.2]

## 0.45.0 · 2026-12-25 · Whispering Gallery

- New: The Whispering Gallery opens in the Brass Assize after the Brazen Bailiff, with Murmur Moths, Hushed Clerks and the elite Quiet Advocate, whose Gag Order is a magical Reprisal. [17.2]
- Improved: The Guide describes the Whispering Gallery. [17.2]
- Tech: The elite Quiet Advocate is tuned with the harness. [17.2]
- Tech: The harness measures heroes against the Whispering Gallery fights. [17.2]
- Tech: The Murmur Moth, Hushed Clerk and the elite Quiet Advocate are built for the Whispering Gallery, which is not on the map yet. [17.2]
- Tech: Step 17.1 is released; the handoff, plan and design record it. [17.1]

## 0.44.0 · 2026-12-24 · The Brass Assize

- Improved: The Guide explains Reprisal, the Tollgate Steps and stacks that stop basic attacks. [17.1]
- New: Tollbrass, a grade-9 crafting material: it crafts at 126 to 136% quality and upgrades add 9 points up to 136%. Greyhaven buys it for 18 gold but does not sell it. [17.1]
- New: The Brass Assize region opens after the Lightless Queen, starting with the Tollgate Steps and the Brazen Bailiff. [17.1]
- New: A rule stack can now stop basic attacks too, and the 'Hold your blows' template uses it to stop striking during a wind-up that cannot be interrupted. [17.1]
- New: The Brass Assize has a painted map, and a Reprisal wind-up shows 'Do not strike' with the Power it has stored. [17.1]
- Tech: A harness matrix measures heroes against the Tollgate Steps fights, with a rule stack that holds back during a Reprisal. [17.1]
- Tech: The Toll Hound, Stone Juror, Writ Keeper and the elite Brazen Bailiff are built for the Tollgate Steps and tuned with the harness. [17.1]
- Tech: The combat rules can now wind up a Reprisal, an attack that hits harder the more damage lands while it winds up. [17.1]
- Tech: The design record and plan describe the fourth region, the Brass Assize. [17.1]
- Tech: The design record holds a measurement of the Antidote against the Healing Draught; nothing changes. [16.7]
- Tech: Step 16.5 is released; the handoff, plan and design record it. [16.5]

## 0.43.0 · 2026-12-23 · Gloam Relics

- Balance: Blightmaw Grips and Wickless Crown have smaller signature bonuses than first planned, so the Gloamdeep set does not make its own fights much easier. [16.5]
- Improved: The Guide names the four Gloamdeep uniques, where they come from and which older uniques they compete with. [16.5]
- Tech: The harness measures the Gloamdeep uniques at their own fights and at the Sovereign. [16.5]
- New: The four great foes of the Gloamdeep each pay a named item the first time they fall and you get home: Blightmaw Grips, Wickless Crown, Marrowbone Charm and Hollow Eye. [16.5]
- Tech: The Gloamdeep uniques are planned: the design record and the plan entry. [16.5]
- Tech: Step 16.7 is released; the handoff, plan and design record it. [16.7]
- Tech: The design record marks the small Dwarf miss at the Briar Matriarch as accepted. [16.7]

## 0.42.0 · 2026-12-22 · Stronger Antidote

- Balance: The Briar Matriarch hits a little harder and its Venom Burst is slightly harder to interrupt, to match the stronger Antidote. [16.7]
- Balance: The Blightmaw Broodmother hits a little harder and enrages sooner, to match the stronger Antidote. [16.7]
- Balance: The Ossuary Warlord hits much harder and Stuns twice as often, with a little less health, to match the stronger Antidote. [16.7]
- Balance: The Lightless Queen hits a little harder and resists magic a little more, to match the stronger Antidote. [16.7]
- Balance: The Lantern Oracle hits a little harder, to match the stronger Antidote. [16.7]
- Balance: The Antidote now restores 25% of maximum HP and stops new Poison, Bleed and Wither for 10 seconds, besides removing them. It costs 15 gold, was 10. [16.7]
- Improved: New heroes drink an Antidote at half health as well as at 3 Poison stacks; the old Bleed rule is gone, and an unchanged one on an existing hero is swapped for the new rule. A new Mage leaves out the Warming Tonic Burn rule to make room. [16.7]
- Tech: The harness Antidote tiers use the new health rule; a hero update and tests cover the swap. [16.7]
- Tech: The Antidote rework is planned: the design record and the plan entry. [16.7]
- Tech: The slow harness tests get longer time limits, so a full test run no longer fails on a busy machine.
- Tech: Step 16.6 is released; the handoff, plan and design record it. [16.6]
- Fixed: Saves that cleared the Rime Throne before the Gloamdeep opened now find the Sunless Stair without clearing it again. [16.1]
- Improved: Combat setup marks rules that use supplies you do not have, so you can see which rules are live. [13.38]
- Improved: On a phone, Welcome has Accessibility settings so you can set Text, Contrast and Motion before you create a hero. [13.38]
- Fixed: The Gloamdeep map no longer writes "From Greyhaven" twice in the same place. [16.1]
- Improved: After you buy a piece of gear, View in Gear opens that exact item in Hero > Gear. [13.44]
- Tech: The handoff, plan and design record the Mirelight Grotto release. [16.2]
- Tech: The handoff, plan and design record the Marrow Warrens release. [16.3]
- Tech: Step 16.4 is released; the handoff and plan record it. [16.4]

## 0.41.1 · 2026-12-22 · Oracle Mage Pass

- Balance: The Lantern Oracle's Lantern Ray now breaks barriers; its wind-up is longer and easier to interrupt, and it hits a little harder. [16.6]
- Balance: The Lantern Oracle has a little less health than before, so the fight sits in the same range for every class. [16.6]
- Improved: The Guide says the Lantern Ray breaks a barrier. [16.6]
- Tech: Enemy skills can now break the hero's barrier when they resolve (`breaksBarrier`); the combat log shows "barrier is broken". [16.6]
- Tech: The Lantern Oracle fight is re-measured; the Mage now sits inside the band with every other class. [16.6]

## 0.41.0 · 2026-12-21 · The Lightless Queen

- New: The First Wound opens at the bottom of the Gloamdeep once you have beaten the Lantern Oracle and the Ossuary Warlord in this life: the Lightless Queen waits there, and you can reach it through the Grotto or the Warrens. [16.4]
- New: The first defeat of the Lightless Queen pays 50 Legacy, and facing her counts as facing a boss for reincarnation. [16.4]
- New: Pale spires and a cold light ring the First Wound on the Gloamdeep map. [16.4]
- Balance: The Lightless Queen is tuned: she is harder to hurt with weapons, easier to hurt with magic and hits a little softer. [16.4]
- Improved: The Guide describes the First Wound and the Lightless Queen. [16.4]
- Tech: The design and plan record the First Wound and the Lightless Queen before any code. [16.4]
- Tech: The Lightless Queen, her encounter and the level-60 Blade Echo are in the game data, not yet on the map. [16.4]
- Tech: The Gloamdeep harness matrix measures the Lightless Queen at the First Wound hero levels. [16.4]
- Tech: The design record, plan and handoff record the Lightless Queen release and its guard results. [16.4]

## 0.40.0 · 2026-12-21 · Marrow Warrens

- New: Bone fires and burrow mouths mark the Marrow Warrens on the Gloamdeep map. [16.3]
- New: The Marrow Warrens opens in the Gloamdeep after the Blightmaw Broodmother: Ossuary Ghouls, Marrow Slingers and the elite Ossuary Warlord. [16.3]
- Balance: The Ossuary Warlord is tuned: he hits harder with less health, warns longer before Bonebreaker, needs a heavier hit to interrupt and grows stronger sooner. Ghoul Gnaw and his Rend always cause Bleed. [16.3]
- Improved: The Guide describes the Marrow Warrens. [16.3]
- Tech: The Gloamdeep harness matrix measures the Marrow Warrens fights. [16.3]
- Tech: The Marrow Warrens enemies and encounters are in the game data, not yet on the map. [16.3]
- Tech: The design and plan record the Marrow Warrens before any code. [16.3]

## 0.39.0 · 2026-12-21 · Mirelight Grotto

- Balance: The Lantern Oracle is tuned: much more health, a stronger Wither that lands less often, a dodge that helps more, and it grows stronger sooner. Glowcap Wisps poison more often. [16.2]
- Improved: The Guide explains the Mirelight Grotto and the Lantern Oracle. [16.2]
- Improved: Lantern lights now glow over the Mirelight Grotto on the map. [16.2]
- New: The Mirelight Grotto, a second place in the Gloamdeep, opens after the Blightmaw Broodmother falls; its elite is the Lantern Oracle. [16.2]
- Tech: The Grotto has its own route, rewards and Legacy bonuses. [16.2]
- Tech: The Gloamdeep balance matrix also measures the Mirelight Grotto. [16.2]
- Tech: The Mirelight Grotto enemies and encounters exist; Spore Tenders now reach level 57. [16.2]
- Tech: The design and plan record the Mirelight Grotto before its code. [16.2]
- Tech: The handoff and plan record the Gloamdeep release. [16.1]

## 0.38.0 · 2026-12-20 · The Gloamdeep

- Tech: The plan records the Gloamdeep's progress so far. [16.1]
- Balance: The Blightmaw Broodmother has more health (11,760) and starts growing stronger sooner (after 130 seconds). [16.1]
- Improved: The Guide explains the Gloamdeep, Wither and the Antidote, and which victories are remembered across lives. [16.1]
- Improved: The Gloamdeep has its own map painting, with the Sunless Stair, the fungal Grotto, the bone Warrens and the glowing rift. [16.1]
- New: The Gloamdeep opens: clear the Rime Throne to find the Sunless Stair (Pale Regent beaten, in any life). The Stair pays first-clear rewards, +2 Legacy, and +3 for the first Blightmaw Broodmother. [16.1]
- Tech: A new harness matrix, --matrix deep, measures the Gloamdeep fights. [16.1]
- New: The Sunless Stair has its enemies: Gloom Crawlers, Deepstone Sentries, Spore Tenders and the elite Blightmaw Broodmother, who drop gloamsilver. [16.1]
- New: Gloamsilver, a grade-8 material for crafting, upgrades (to 132%), sockets and Salvage contracts. [16.1]
- New: A new status, Wither, lowers the healing your hero receives; Staunch helps resist it and the Antidote now removes it. [16.1]
- Tech: The design of the third region, the Gloamdeep, is recorded before any code. [16.1]
- Tech: Harness matrices can run in parallel with `--jobs <n>`, about 2.7 times faster with 4 jobs and with the same output. [15.9]
- Improved: The Pale Reach has its own map painting, with the Pass, the frozen Mere, the Barrow and the Rime Throne. [15.3]
- New: An Assassin rule template, Step aside, uses Smoke Step just before a warned hit. [15.8]
- Fixed: Patrol and elite contracts in the Shiverglass Mere and Hailstone Barrow now pay rimesteel instead of scrap. [15.5]
- Improved: After you start an expedition on a wide screen, travel status and run controls appear at once, and the route map stays one jump away. [13.9]
- Tech: The accepted exceptions for three uniques checks after the Reach balance pass are recorded in the design doc. [15.8]

## 0.37.0 · 2026-12-19 · Reach Balance
- Tech: The Reach balance pass guards (byte-identical) and browser check are recorded; handoff updated. [15.8]
- Improved: See what your hero's automation chose in the first expedition fight, why it worked, and jump straight to the matching rule. [13.38]
- Improved: See your HP, carried loot, and gold beside Push on and Return, even with the run dock folded. [13.9]
- Fixed: The first-run coach highlights Start expedition as soon as the map opens, with locked routes tucked away. [13.38]
- Tech: The Alpha ladder result and the uniques re-check (three cells over their gates, release on hold) are in the design doc. [15.8]
- Balance: The Rimefang Alpha's Rend can now chill, its Howl rolls for chill three times at lower odds, its Power goes from 130 to 135, and an Evasion buff such as Smoke Step, used on the warning, halves Rend. [15.8]
- Balance: The Pale Regent hits a little softer (Power 91 to 89) and a dodge now lets half of its heavy attacks through, so the Ranger is less far ahead and the slower classes have more room. [15.8]
- Tech: An enemy attack can now be marked as sidestep-able: a hero with an Evasion buff takes only a share of it. [15.8]
- Balance: A dodge (Fade Back) now takes only part of the Pale Regent's three heavy attacks: half of the damage still lands, without the statuses. [15.8]
- Tech: The Reach balance pass diagnostic (where the Regent and Alpha fights are lost) is in the design doc. [15.8]
- Tech: The Reach balance pass design record (levers, ranges, bands, ladders, guards) is in the design doc. [15.8]
- Tech: The Reach uniques acceptance record (final signatures, gates, one accepted exception) is in the design doc. [15.7]

## 0.36.0 · 2026-12-18 · Reach Relics
- Tech: The accepted exception for the Regent's Rimebrand (Warrior at the Sovereign) is recorded in the design doc. [15.7]
- Fixed: The Legacy help now says that the Fracture Gate, the Frontier Breach and the Rime Throne read the current life only, as the Guide does. [15.7]
- Fixed: The Guide no longer contradicts itself about what carries into a new life: the Sovereign and elites are remembered by zone gates, while the Fracture Gate, Breach and Rime Throne read the current life, and the Pale Regent counts as a boss for reincarnation. [15.6]
- Improved: On a phone the two map region tabs share one row, and the "From Greyhaven" label no longer hides under the hero marker. [15.6]
- Tech: The Reach uniques tuning record (three rounds, final signatures, the one failing G4 cell) is in the design doc. [15.7]
- Improved: The Guide now explains the four Pale Reach uniques and the slots they share. [15.7]
- Tech: `--matrix uniques` gains the Reach zones (alpha, hierophant, thane, regent) and the cells for the four Reach uniques (own tier, carried, combined, alone at the Sovereign). [15.7]
- New: Four Pale Reach uniques, one per boss: Rimefang Striders (Rimefang Alpha), Shiverglass Prism (Glass Hierophant), Cairnstone Hauberk (Cairn Thane) and Regent's Rimebrand (Pale Regent). Each is paid once per hero on the first safe return after its source has fallen, and shares a slot with an older unique. [15.7]
- Tech: The Reach uniques design record (four items, gates, ladder, pre-accepted misses) is in the design doc. [15.7]
- Tech: The Pale Regent acceptance record (final numbers, three-seed matrix, bands, accepted misses) is in the design doc. [15.6]

## 0.35.0 · 2026-12-16 · The Pale Regent
- Tech: The Hailstone Barrow acceptance record (Cairn Thane numbers, bands, accepted misses) is in the design doc. [15.5]
- Tech: The Rime Throne and Pale Regent design record (numbers, ranges, bands, accepted misses) is in the design doc. [15.6]
- Tech: The Pale Regent boss and its encounter are in the content tables (not on the map yet); the Blade Echo can now be summoned up to level 50. [15.6]
- Tech: `--matrix reach` gains the Pale Regent cells at Throne levels (49 / 50 / 53). [15.6]
- New: The Rime Throne, the last place in the Pale Reach, is found by clearing the Mere or the Barrow and opens only once the Glass Hierophant and the Cairn Thane have both fallen in the current life. Two routes lead there, through the Mere or through the Barrow. [15.6]
- New: The Pale Regent waits at the Throne in three phases: Frozen Court, Court of Rime (it calls a Blade Echo) and Whiteout (it grows stronger over time). Facing it, win or lose, counts as facing a boss this life. [15.6]
- New: Clearing the Throne for the first time pays 1,500 gold and a free upgrade; the first Pale Regent defeat pays +40 Legacy. [15.6]
- Improved: The Guide now explains the Rime Throne and the Pale Regent. [15.6]
- Tech: The Pale Regent's extended tuning record (16 more points, the closest point and its three-seed result) is in the design doc. [15.6]
- Tech: The Pale Regent's tuning record (60 screen points, the three-seed matrix, bands and the blocked verdict) is in the design doc. [15.6]
- Balance: The Pale Regent warns before each of its heavy blows, can be interrupted by a lighter hit, and is tuned so heroes at its level win about half the time (Warrior, Mage and Spellblade harder, Assassin and Cleric easier). [15.6]

## 0.34.0 · 2026-12-07 · Hailstone Barrow
- Tech: The Shiverglass Mere acceptance record (Hierophant numbers, bands, accepted misses) is in the design doc. [15.4]
- Tech: Hailstone Barrow enemies and encounters are in the content tables (not on the map yet). [15.5]
- New: The Pale Reach has a third place, the Hailstone Barrow, found by clearing the Frostfall Pass and open to a hero who has beaten the Rimefang Alpha, with the elite Cairn Thane at its heart. [15.5]
- New: Clearing the Barrow for the first time pays 1,440 gold, a free upgrade and +2 Legacy; the first Cairn Thane defeat pays +3 Legacy. [15.5]
- Fixed: On narrow phones the run bar's buttons now wrap onto a second row instead of making the page scroll sideways. [15.5]
- Balance: The Cairn Thane warns before both its blows; Avalanche Slam stuns less often and is easier to interrupt, Rend hits softer, and the Thane hits less hard overall and enrages a little sooner. [15.5]
- Improved: The Guide now explains the Hailstone Barrow and the Cairn Thane. [15.5]

## 0.33.0 · 2026-12-07 · Shiverglass Mere
- Tech: The Pale Reach acceptance record (Alpha lever, bands, accepted misses) is in the design doc. [15.3]
- Tech: Shiverglass Mere enemies and encounters are in the content tables (not on the map yet). [15.4]
- New: The Pale Reach has a second place, the Shiverglass Mere, found by clearing the Frostfall Pass and open to a hero who has beaten the Rimefang Alpha, with the elite Glass Hierophant at its heart. [15.4]
- New: Clearing the Mere for the first time pays 1,410 gold, a free upgrade and +2 Legacy; the first Glass Hierophant defeat pays +3 Legacy. [15.4]
- Balance: The Glass Hierophant's Shatterstorm warns for 3 s and takes a heavier hit to interrupt, and the Hierophant has more health, hits a little softer and enrages later. [15.4]
- Improved: The Guide now explains the Shiverglass Mere and the Glass Hierophant. [15.4]

## 0.32.0 · 2026-12-07 · The Pale Reach
- Balance: The Rimefang Alpha's Rend now shows a 1.5 s warning before it lands, and the Alpha hits harder, has more health and enrages later. [15.3]
- New: Clearing the Frostfall Pass for the first time pays 1,320 gold, 15 rimesteel, a free upgrade and +2 Legacy; the first Rimefang Alpha defeat pays +3 Legacy. [15.3]
- New: Salvage contracts for rimesteel (5-10 units, paid in bloodstone) once the Pass is open. [15.3]
- Improved: The Guide now explains the Pale Reach, the Frostfall Pass and rimesteel. [15.3]
- New: The Frostfall Pass, the first place of a second region, The Pale Reach. It opens for any hero who has beaten the Sundered Sovereign (even in an earlier life) and appears on the map once the Frontier Breach is cleared. [15.3]
- Improved: The Sovereign you beat in an earlier life now keeps the Frostfall Pass open in later lives. [15.3]
- New: Rimesteel, a new top-grade material (craft quality 118-128%, upgrade +7 up to 128%, opens sockets, sells for 14 gold). It drops from the Frostfall Pass enemies once the Pass opens. [15.3]
- New: Frostfall Pass enemies: Rime Hounds, Frostbound Sentinels, Rimecallers and the elite Rimefang Alpha (Chill, Stun and a Hound summon). [15.3]
- Tech: New `--matrix reach` harness for the Frostfall Pass (tiers, variants and fights). [15.3]
- Tech: Design record for The Pale Reach, a second region (the Frostfall Pass first). [15.3]
- Tech: Spellblade harness rows steer to the lowest-Armor enemy and the balance record (three tuning rounds, accepted exceptions) is in the design doc. [15.2]

## 0.31.0 · 2026-12-06 · Spellblade
- New: The Spellblade, a sixth class. A sword-and-spell fighter: weapon hits build Resonance, spells spend it and Imbue the next weapon hits with a magic strike. Fifteen web nodes, seven skills, and two rule templates (Weave rhythm, Brand and strike). [15.2]
- Improved: Dwarf Grit and Elf Focus now show as a meter on the hero's combat card, with the effect they give right now. [UI]
- Fixed: The unique sell confirmation now shows the 'Cannot be earned again' warning as visible text. [15.0]
- Fixed: With Auto run on, a unique drop is no longer hidden behind first-clear toasts. [15.0]

## 0.30.0 · 2026-12-05 · Sundered wards
- Improved: The Guide now says the Sundered Sovereign's wards are weak against magic. [15.1]
- Balance: The Sundered Sovereign's magic wards are weaker (Resistance halved from 0.75x to 0.5x of its base), so Mages and Clerics hit it harder. [15.1]

## 0.29.0 · 2026-12-04 · Sovereign's Grasp
- New: Beating the Sundered Sovereign and getting home safely now pays a unique item, Sovereign's Grasp (hands, Nimble, Sunder: a little armor and magical penetration and cooldown reduction). [15.0]
- Improved: Route info now shows a Unique card on routes that end at a unique's source, with its name and whether you have claimed it. [15.0]

## 0.28.0 · 2026-12-03 · Dwarves of the Frontier
- New: the Dwarf is the fifth race. Every direct hit that costs HP builds Grit, up to 100, and each Grit cuts direct damage taken by 0.03%. Grit starts at zero every fight. Racial branch: Stubborn, Stoneblood, Old Grudges and Anvil Heart. [14.9]
- Balance: Grit gives 0.75 per 1% of maximum HP lost and 0.03% less direct damage per Grit (3% at 100), at most 6 Grit per hit; Stoneblood gives +25 status resistance, Old Grudges starts fights at 35 Grit and Anvil Heart adds 18% Power. Against the Fractured Warden the Dwarf still wins clearly more often than a Human (a known, accepted gap). [14.9]
- Tech: `--matrix races` measures every race at the Warden, the Matriarch and the Sovereign, with and without the racial branch, and prints the Dwarf's lead over Humans. [14.9]

## 0.27.0 · 2026-12-01 · Assassin balance
- Balance: life steal from gear now heals the Assassin at 30% strength; the equipment screen and the modifier lines show the real value. Other classes are unchanged. [14.8]
- Balance: with that, the Assassin wins about 53% of prepared Sovereign fights (was about 99%), 82% at the Emberwrought Tyrant (was 96%) and 77% at the Briar Matriarch (was 96%). Fights against ordinary enemies are still won. [14.8]
- Tech: the Cleric gets no change; its edge at the Sovereign stays a recorded exception. [14.8]

## 0.26.0 · 2026-12-01 · Frontier capstone
- New: the Frontier Breach lies past the Bloodthorn Barrens. Beat the Briar Matriarch this life to open the way to the Sundered Sovereign, a three-phase level 40 boss that calls a Blade Echo and grows stronger near the end. [14.7]
- New: facing the Sovereign, win or lose, counts for reincarnation. The first safe return after beating it pays gold and a free upgrade, and the first defeat of it adds Legacy at your next reincarnation. [14.7]
- Balance: the Sovereign wears heavy Armor and low Resistance. Fights against it differ a lot by class: the Assassin and Cleric win most prepared fights, and the Mage and Warrior find it hard. [14.7]
- Improved: the boss notice, Legacy page, outcome card, hints and Guide cover both bosses, and the Guide describes the Frontier Breach. [14.7]
- Tech: the Sovereign fight has its own balance measurement; the spread between classes is a recorded exception. [14.7]

## 0.25.0 · 2026-11-28 · Elite uniques
- Fixed: a curse kept from an earlier life no longer blocks Start before Cursebound is learned again.
- Improved: the next-life planner uses + and − on each Legacy purchase, so you can change the plan before you reincarnate.
- Improved: a unique item shows a Unique tag, its signature bonus and the elite that paid it on the Equipment, Sell and repair rows. The outcome card, a toast and the away report announce a new one, and the Guide has a Unique items group. Swapping gear tells you when a signature is gained or lost. [14.6]
- New: the first time a hero beats each of the six elites and then gets home safely, that hero is paid one named unique item in the archive, with a fixed modifier and a signature bonus. It can be worn, upgraded, socketed, ranked and kept as an heirloom. Sold, it is gone for good. A run that ends in defeat leaves it due, and older heroes are paid at their next safe return. [14.6]

## 0.24.0 · 2026-11-24 · Late Frontier
- Improved: heroes now drink an Antidote at 3 Bleed stacks as well as 3 Poison stacks (it always removed both). New heroes get the rule when the 12-rule limit has room, and existing heroes get it once right after their Antidote rule. [14.5]
- New: Salvage contracts ask for bloodstone once the Bloodthorn Barrens is discovered. The first defeat of the Briar Matriarch and the first clear of the Barrens each add to your Legacy, and the Matriarch stays defeated on later lives. [14.5]
- Balance: the Swift recipe now unlocks when any hero defeats the Briar Matriarch instead of the Emberwrought Tyrant. Heroes who already learned it keep it. [14.5]
- New: bloodstone, dropped in the Bloodthorn Barrens, is the best crafting, upgrade and socket material yet (quality up to 124%, sells for 12 gold). It binds the same top temper as cinderite. [14.5]
- New: Bloodthorn Barrens, a fifth zone for levels 34 to 40, opens once you have beaten the Emberwrought Tyrant. Barbed Stalkers, Venomhide Crawlers and Thornwitches make you bleed and poison you, and the Briar Matriarch waits at the end. [14.5]
- Fixed: beating the Fractured Warden raises the next Warden by one Echo rank right away, including a later fight in the same run.
- Improved: Echo climb runs Fracture Gate through the Bastion and fights the Warden at your highest unlocked rank, then raises that rank after a win.
- Fixed: the frontier map painting and the fight portraits load on the published site.
- Improved: Amulets and Talismans show their built-in stat on the shop, Sell and gear rows. The Jeweler now deals in amulets and talismans. [14.4]
- New: Amulet (more maximum HP the higher its item level) and Talisman (more critical damage) accessories, sold in Greyhaven and craftable. The Ring and the Charm are now starting gear only; the ones you own keep working. [14.4]
- New: four late modifiers (Staunch, Ruthless, Ironbound, Swift) unlock once any hero has defeated the Emberwrought Tyrant. Staunch makes Bleed, Poison and other physical statuses land less often. [14.3]
- Balance: Tempered gives more armor and magical penetration, and now also goes on accessories. [14.3]
- Balance: the Warming Tonic also makes you immune to new Burn for ten seconds. It now costs 15 gold (brewed for 2 hide and 5 gold). [14.3]
- Balance: The Withered Grove and the Fallen Bastion each have a second, tougher fight in their random draw, so long runs no longer repeat one fight. [14.1]
- Balance: The Splintered Road level band is now 1-7, the Withered Grove 6-14 and the Fallen Bastion 8-16, and the Road's first-clear gold rises from 180 to 210. [14.1]

## 0.23.0 · 2026-11-24 · Echo milestones and sockets
- New: a milestone Echo rank also gives 15 Legacy (instead of 5) at your next reincarnation. [13.53]
- Improved: the preparation screen shows the reward for Echo rank 1 before you have beaten the Warden. [13.53]
- Improved: AFK has an On/Off button in preparation, on the run, and in the run dock. Off means nothing starts when you leave with no run.
- Fixed: opening a socket shows the item's quality before and after, as a percent, the same way a craft does.
- New: Echo rank 3 and every fifth rank after it are milestones: they pay 3 free upgrades and gold (500 g per rank number) the first time, and the preparation screen shows the next reward. [13.52]
- Fixed: the frontier map painting stays sharp, and the place names stay readable on top of it.
- Improved: an heirloom can be sold once your level reaches the level it was kept at. Until then Sell stays off and says which level that is.

## 0.22.0 · 2026-11-23 · Echo rank rewards and clearer Re-infuse
- New: unlocking a new Fractured Warden Echo rank for the first time also gives 1 free upgrade, paid when you next get home safe. [13.51]
- Improved: when Repair at home skipped pieces while you were away, the away report also says what repairing it all costs and how much gold you have. [13.51]
- Improved: the away report says when Repair at home skipped pieces because you could not afford them. [13.49]
- Improved: Re-infuse shows which modifier it replaces (with its rank and temper) and needs a second click to confirm.

- Improved: the Guide now explains the three Undead curses, rule stacks, the safe pouch, and Echo rank.
- Fixed: a free upgrade happens at once, and the confirmation is no longer shown as an error. A paid socket or rank-up still waits in the queue.
- New: pixel art for the Ranger, the Deserter, and the Grove and Bastion fighters (Blight Spider, Thornbeast, Rootmaw Stalker, Hollow Sentry, Fallen Arbalist, Echo Knight).
- Improved: the map dots sit on the painted town, dead trees, bastion, gate, road, and water.
- New: a won fight, a lost fight, and gold gained each play a short sound.
- New: pixel art for the Warrior, Assassin, Mage, and Cleric, the Starved Wolf and the Fracture Shardling, and a painted Fractured Frontier behind the map nodes.
- New: sound is on by default. A button clicks, a hit thuds, and a level up plays two notes. Sound, next to Motion, turns it off and remembers that in this browser.
- Improved: under Repair at home, the preparation screen shows what repairing your worn gear costs now next to your gold. [13.49]

- Improved: Text, Contrast and Motion sit with Style and Mode. Large text, high contrast, and Reduce motion are remembered in this browser.
- Fixed: three skill-web tooltips (Mana Ward, Smite, Judgment) no longer show developer step notes.

## 0.21.0 · 2026-11-22 · Auto run repair and a smoother screen
- Improved: the Run dock has a Repair at home switch and shows 'Auto · repair' when it is on. [13.49]
- Improved: when Auto run stops because gear is at 0 durability and Repair at home could not pay, the message says the cost and your gold; a toast says when it skipped pieces for lack of gold. [13.49]
- Fixed: the Venom Edge skill-web tooltip no longer shows developer notes. [13.50]
- Improved: changing tab, Hero section, or Town place fades the new screen in, and the phone More sheet rises into place.
- Improved: gold and XP count up to their new totals, and a fight's HP and resource numbers do the same.
- Improved: in a fight, life bars ease, a hit flashes, and the damage number floats up.
- Improved: the notice card fades out when it closes.
- Improved: the notice card fades and scales in, and toasts slide in and fade out.
- Balance: the Assassin's Envenomed strikes now tick for 10% of Physical Power from the start, so an Assassin without the Venom Edge node poisons harder; the Venom Edge node no longer changes the tick and stays as the way into the Venom branch. [13.50]
- Tech: a new balance check (`--matrix toxic`) runs the Assassin with the Toxic nodes against every elite, so the boss Poison cap fix is guarded; no game change. [13.48]
- Tech: measured the Assassin's Envenomed strikes at its 8% base tick without the Venom Edge node; it falls 16 points short against the Warden, a 10% base would pass, nothing changed in the game. [13.47]
- Improved: Auto run can repair worn gear at home between runs at the normal price (new Repair at home option next to the contracts one); anything it cannot afford stays worn, and the away report says what was repaired. [13.49]
- Improved: Make heirloom now shows its item list only when a slot is free; the list puts your best pieces first and marks worn ones, and otherwise the screen just gives the reason. [13.46]
- Balance: an upgrade takes 10 seconds. A craft, a socket, an infuse, a rank-up, and a pack still take 30 seconds.

## 0.20.0 · 2026-11-22 · Safer selling and kept plans

- Improved: Make heirloom now is always shown on the Legacy screen, with your heirloom slots owned, used and free, and the reason when it cannot be used (no free slot, nothing to choose, or an expedition running). [13.45]
- Improved: the shop's Sell list and the Equipment archive are grouped (Worn, Heirlooms and kept gear, Earlier lives, Current life) with a badge on every piece, and heirlooms show a disabled Sell with the reason. [13.44]
- Improved: selling earlier-life gear or a piece with a modifier, a socket or quality of 105% or more needs a second click on the same button (Confirm sell); it goes back after a few seconds, on leaving the button or on Escape. [13.44]
- Improved: the Between lives planner keeps your staged purchases and heirloom picks when you reload or step back; entries that no longer work are dropped with a notice, and a Reset plan button clears it. [13.43]
- Improved: reincarnating remembers the loadouts of your last three lives, not just one, so a skill from an older life still returns to the loadout when you learn it again. [13.42]
- New: a Ranger rule template, Top up Readiness: Hunter's Mark when Readiness is at most 60, with a blank slot for your damage rule; the Guide's Ranger tips mention it. [13.41]
- Balance: the Ranger's Hunter's Mark now also gives 20 Readiness, with a longer cooldown (8 seconds instead of 5); it was reveal-only and did nothing, so a rule like "Readiness at most 60" now keeps the Ranger shooting. [13.40]

## 0.19.0 · 2026-11-21 · Between lives and the Assassin passive

- Fixed: reincarnating restores every piece of gear to full durability, so a new life does not start on the last life's wear.
- Improved: a new life wears each heirloom that fits, in place of the starter piece.
- New: pop-up notices. A card names a level up, a Warden win, a first clear, a finished contract or a new place, with a button to go straight there; under Auto run they come as short toasts with a summary of each run, and Auto run says why it stopped.
- New: reincarnating keeps the hero's rules, rule stacks and preparation; rules for skills not relearned yet wait, and last life's skills return to the loadout as you learn them again. [13.37]
- New: a new game gets a coach that lights the next control, from naming a hero through the first return, one push onward, and the first defeat. Skip dismisses it. [13.38]
- Improved: reincarnating opens a "Between lives" planner: this life's Legacy is counted first, so you can spend it on Stockpile, heirloom slots or a Head Start and see what you keep before the new life begins. [13.36]
- New: the game can be added to a phone's home screen as an app, with its own cracked-sword icon. It opens without the browser bar and keeps clear of the notch; it still needs the internet.
- Improved: on a phone, the run bar fits on two rows with short Push on, Return, Auto and Escape buttons, the contracts fold to one line, a "?" hint opens with a tap as a panel above the tabs, and text fields no longer make the page zoom in.
- New: the Loadout tab names the Assassin's passive, and the Guide's Assassin tips explain it. Saved Assassins are updated once: Venom Edge leaves the loadout and rules, and its node stays and raises the passive. [13.39]
- Balance: with Toxic Opportunity, bosses now take the Assassin's full Poison stack cap instead of 60% of it. [13.39]
- Balance: the Assassin's Venom Edge is now a passive, Envenomed strikes: every hit poisons the enemy it damages (the Venom Edge node raises its tick from 8% to 10%), basic attacks hit 10% harder, and the Assassin starts with three skills so a slot is free. [13.39]
- Tech: the combat sim has an off-by-default hook for an Assassin passive that poisons on every direct hit, and the harness measures it against today's Venom Edge (nothing changes in the game yet). [13.39]
- Tech: the harness can now try a redesigned Hunter's Mark or Flame Arrow as the Ranger's fifth skill, and finds a Readiness-granting Hunter's Mark would be worth about 7 points of win rate (harness only, nothing changes in the game). [13.35]
- Tech: the fifth-skill measurement now has conditional "tuned" rows for every candidate (harness only) and finds the slot worth up to about 8 points of win rate at the elites, so the 90 Legacy price stays. [13.34]

## 0.18.0 · 2026-11-19 · Fifth skill slot

- Improved: on a phone, Greyhaven picks its place from one "Place" list with waiting counts, pins it and a shop's job row under the status line, keeps the jobs on one sideways row, folds the materials so the purse shows just gold, and drops the place heading the list already names.
- Improved: reincarnation offers one heirloom picker for each slot you own, so a second or third slot is a real choice.
- New: Fifth Skill Slot, a Legacy purchase: equip five skills instead of four, now and in every later life. [13.34]
- Fixed: skill descriptions in the Guide and skill web no longer show "Heals 0% of max HP" or internal names; they use plain wording and status names (Expose, Poison), and an effect that does nothing is left out. [13.33]
- Tech: `--matrix slots` measures a fifth equipped skill (last row or ahead of the reference rows) against the four reference skills at the elite fights, and `setLoadout` takes a slot count (4 or 5). [13.34]

## 0.17.0 · 2026-11-19 · Lean inheritance

- Improved: a free heirloom slot can be used right away on an item you own (Legacy screen, "Make heirloom now"), not only at the next reincarnation. [13.32]
- Improved: the Legacy screen shows what carries over (gold, debt, tokens, materials, supplies) before you reincarnate, and the shop marks earlier-life gear with the lower price it pays. [13.31]
- Improved: the Guide's Reincarnation page explains the carried share, Stockpile and the new purchases, with the numbers listed. [13.31]
- Balance: reincarnating keeps 20% of gold, materials and supplies; all gear is still kept. [13.31]
- New: Legacy purchases Stockpile, Artisan's Favor, Long Memory, Head Start III and Third Heirloom. [13.31]
- Tech: record the lean-inheritance design (a share of gold, materials and supplies carries over; new Legacy purchases) in the design doc. [13.31]
- Improved: Legacy purchases (Attribute Seed, Skill Point Seed, Head Start) now apply to the hero's current life as soon as you buy them, not only after the next reincarnation. [13.30]

## 0.16.0 · 2026-11-18 · Supplies, the Guide, first clears and Auto run modes (Steps 13.20-13.29)

- Improved: the reincarnation screen lists each Legacy bonus on its own row, with the total above them, instead of one long sentence.
- Fixed: a kept heirloom can now be worn right after reincarnating, with all its modifiers. [13.29]
- Improved: on a phone, the Map shows a running expedition first, folds the world map and locked routes away, pins Start expedition above the tabs, and folds each preparation group to a one-line summary.
- Improved: beating the Fractured Warden now also unlocks reincarnation, so you no longer have to lose to a boss. [13.27]
- Improved: route cards, the outcome card, the away report and the Guide show first-clear rewards and whether they are claimed. [13.24]
- New: the Trading Post sells common materials (scrap, hide, shard, witherbark, oathsteel) at five times their sell price. [13.28]
- New: the Guide has a Gear topic (slots, quality, durability, modifiers and their limit, sockets, ranks, temper, heirlooms), an entry for every modifier and base item, and a Greyhaven topic on what each shop does. [13.25]
- New: Auto run can climb Echo ranks on Fracture Gate through the Bastion. A Warden win raises the next rank by one, and a loss to the Warden stops Auto run. [13.26]
- Improved: the Trading Post sells materials 1, 10, 100 or all at a time, and each button shows the gold it pays. [13.25]
- Improved: the contract tracker names the zone after each contract, such as Bounty: Oathbound Echos (Fallen Bastion / Drowned Causeway), so you know where to go. [13.25]
- Improved: A Cleric's run shows the vow they took in the bar that stays on screen.
- Improved: on a phone, the status is one pinned line (hero, level, HP during a run, XP) that opens the full status, the tabs move to a bar along the bottom (Map, Town, Hero, More), and the away report shows as cards.
- Improved: Typing a Fractured Warden Echo rank above the unlocked rank sets it to that rank. [10.1]
- Improved: The Fractured Warden's card shows its Echo rank during the fight. [10.1]
- New: Auto run can hand in finished contracts and take board contracts that fit the route every time the hero gets home; switch it on under the Auto run controls. [13.26]
- New: Auto run can now keep going until you retreat or fall, instead of repeating the route; choose it next to the Auto run switch, and the away report says how an endless run ended. [13.26]
- Fixed: kill bounties now count enemies that join a fight as summons, such as the Oathbound Echo called by the Echo Knight. [13.25]
- Tech: `--matrix free` measures free first-clear upgrades (sockets and rank IIs) against plain gear at hero levels 10 to 17. [13.24]
- Improved: Repair everything worn here sits at the top of the Repair tab, like Queue all on Upgrade.
- New: spend a free upgrade at the crafters to open a socket or rank a modifier up to II at no cost. [13.24]
- New: the first time a hero clears a zone and gets home, it earns gold, the zone's material and a free gear upgrade; the three late zones also give Legacy at the next reincarnation. [13.24]
- Tech: record first-clear rewards in the design doc. [13.24]
- Improved: the map and a live fight show the hero's current contracts and this run's progress, so you do not have to go back to the Contract Board to check.
- Balance: A backpack now lets a run carry up to 3 of each supply, up from 2. [13.22]
- New: the Armorer has a Backpack counter. Craft a Satchel (5 supply slots, hero level 10) and then a Field Pack (6 slots, level 17) from a good material; the pack is kept through reincarnation. With a pack a run carries at most 2 of each supply, and the packing screen says so when a third is refused. [13.22]
- Improved: the Potion Shop Buy and Brew batches match what a run can carry of one supply (4, or 2 with a pack). [13.22]
- Tech: a hero can own a Satchel or Field Pack (more supply slots), crafted as a queued job and kept through reincarnation; there is no screen for it yet. [13.22]
- Tech: a run with a backpack (more than 4 supply slots) carries at most 2 of any one supply; the `--matrix pack` measurement fills the extra slots under that limit. [13.22]
- New: a Guide page explains classes, races, Cleric vows, skills, statuses, supplies, expeditions and reincarnation, with search. [13.23]
- Improved: "Guide" links on hero creation, the vow picker, Combat setup and the skill web open the matching Guide entry. [13.23]
- Fixed: Auto run no longer waits for you when the bag is nearly full and the order is "Hold and wait for me"; it walks home, banks the loot and reruns the route, live and while you are away.
- Tech: the road can run with 5 or 6 supply slots (not used yet), and a new `--matrix pack` measures 4, 5 and 6 slots against the elites. [13.22]
- Tech: the design for a craftable backpack (Satchel 5 slots, Field Pack 6) is written down; nothing changes in play yet. [13.22]
- Balance: the Greater Draught now restores 40% of maximum HP (was 35%), a wider step up from the Healing Draught's 30%. [13.21]
- Balance: the Riftglass Ward now lasts 8 s and wards off the next 2 telegraphed attacks (elites and bosses still deal 35% of each, was 25% of one). The Ward Charm is unchanged. [13.21]
- Tech: a supply ward can carry several charges. [13.21]
- Improved: the fight log has a Stack switches filter that shows only the moments the hero changed rule stack, automatically or by hand. Those lines still show under Rule choices too. [13.19]
- Tech: the Warden and Causeway measurements gain a 'fourth Draught instead of the Ward Charm' row. [13.20]
- Tech: supplies can ward off a telegraphed attack (not used yet). [13.20]
- Balance: the Ward Charm and Riftglass Ward no longer raise a barrier; they ward off the next telegraphed attack within 5 s (no damage, no statuses). Elites and bosses still deal 50% (Charm) or 25% (Riftglass Ward) of it. [13.20]
- Improved: the Ward with supplies template now uses both wards on a telegraph, the stronger one first. [13.20]
- Fixed: the skill info text for damage reduction now says it cuts every hit until your next action. [13.20]

## 0.15.0 · 2026-11-17 · Combat setup helpers (Step 13.19)

- Improved: the preparation screen names Auto run and AFK as separate groups, tags who each setting applies to, and drops the long explanations.
- Improved: Combat setup rules can be reordered by dragging the card. Move up and Move down still work.
- Improved: in a fight, the stack, supplies and Escape now sit beside the hero card, and the "vs" between the sides is gone.
- Fixed: a shop compare that rounds to 0.0 (for example Evasion 43.8 → 43.8) is no longer shown as a green upgrade.
- New: two rule templates for every class, Drink when low and Ward with supplies, that set up your healing and barrier supplies. Pick the HP % and they are ready. [13.19]
- New: a Reset to starting rules button in the combat setup puts the default rules back to what the class starts with (only the skills the hero can use). Nothing changes until you press Save rules, and Undo reset brings your rules back. Rule stacks are kept. [13.19]
- Improved: opening a rule in the combat setup now shows what its skill costs, its cooldown and what it does, so you no longer have to go back to the Skills tab. [13.19]

## 0.14.0 · 2026-11-17 · Later lives (Step 13.18)

- Improved: the Legacy screen shows Legacy, lives, mastery and peak level at a glance, a purchases table with price, how many you own and why a Buy is disabled, and a "Next life" block (start level, Recall level, remembered zones). [13.18]
- New: Head Start, a Legacy purchase: tier I starts every new life at level 5 (20 Legacy), tier II at level 10 (35 Legacy). The attribute and skill points of those levels are yours to spend, and the levels still count toward the Legacy you earn. [13.18]
- New: Recall. A hero who reincarnated earns double run XP until they are back at the highest level they ever reached; drills are not doubled, and the outcome card shows "Recall +N". [13.18]
- New: from your second life on, a hero remembers the elites beaten in earlier lives, so the Drowned Causeway, Rift Hollows and Cinder Scar open again without redoing the elite fights (the Fracture Gate still asks for this life's elites). [13.18]
- Tech: design notes for later lives (Recall XP, Remembered Paths, Head Start) are written down. [13.18]

## 0.13.0 · 2026-11-16 to 2026-11-17 · Keep going, away rules and stronger gold sinks (Steps 13.15-13.17)

- Balance: trainer drills give a fifth of a level's XP from level 10 (still a tenth below it); prices are unchanged. [13.17]
- Balance: modifier ranks are stronger (rank II raises a modifier's numbers by 50%, rank III by 100%) and the material you spend tempers it far more (riftglass +45%, cinderite +75% instead of +9% and +15%). Items you already tempered or ranked get stronger too. [13.17]
- Tech: the modded matrix has two more rows, riftglass-only infuse and a riftglass-only full stack, because riftglass is the best material a level-17 hero holds. [13.17]
- Tech: a new harness matrix (`--matrix modded`) compares a level-17 hero on the Drowned Causeway with plain gear, a second infused modifier, ranks II and III, and top-grade tempers, building the gear with the game's own crafting code. [13.16]
- Improved: the preparation panel says that Auto run also decides what happens when you go away (it waits at Push on with Auto run off), and that "Start a run when I leave" only starts a run when you have none (Step 13.15, part 4).
- Improved: the "While you were away" screen has one clear line per hero: "Auto run kept going while you were away: N fights, N runs" with why it stopped (for example a piece at 0 durability), "Paused at Push on", or "Away route started" (Step 13.15, part 3).
- Improved: going away no longer turns a manual run into an auto run. With Auto run off your run waits at Push on until you are back; with Auto run on it keeps going under your standing orders, reruns the route and stops on a defeat, a broken piece, missing supplies or your fight limit; the away route only starts a run when you have none (Step 13.15, part 2).
- Improved: the preparation panel is grouped by who uses each setting: Every run, Pack for the road, Standing orders (push on, fight limit, full bag), Auto run, and While you are away (start route, repeat).
- New: a "Keep going" choice for a nearly full bag: the run pushes on instead of walking home or waiting, gold and XP still count, and loot that does not fit is lost; it works live, with Auto run and while you are away.
- Improved: fights played while you were away are labelled "AFK run" on the fight chips.
- Fixed: the escape banner no longer shows HP as a long float such as 30.400000000000034.
- Improved: the run bar keeps Push on, Return, Auto run and Auto-escape in one place while walking, so a fast Auto run does not jump the buttons.

## 0.12.0 · 2026-11-16 · Gear wear, Auto run and the rule chain editor (Steps 13.12-13.14)

- Improved: socket and rank lists on a gear shop stay open. The job tab is the section, so there is nothing to expand.
- Improved: while a run is out the sidebar shows the gold you own in total, with a second line for what is carried and what is banked, instead of 0 (Step 13.14, part 3).
- New: Auto run. Switch it on in the preparation, the run bar or the run dock and the hero pushes on or walks home after each fight by your standing orders, and reruns the same route after each safe return, on any route you can start, until a defeat, a refused start, you switch it off, or an optional total fight limit is reached (Step 13.14, part 2).
- Balance: every worn piece now loses 1 durability for each 3 fights won in a run (an elite or boss win counts as 2), taken when you return; defeat still costs 10 on top, and repair prices are unchanged (Step 13.12, part 2).
- New: the Priority rules screen shows your rules as a chain: each rule is a card with its skill, its plain sentence, how often it fired this fight, and an "else" arrow down to the Fallback. Tap a card to edit it in place, and a removed rule can be undone (Step 13.13, part 3).
- Improved: with extra stacks, the stack tabs become a router list in priority order: each stack shows its trigger sentence and an Auto or Manual only tag, ending in "Otherwise: Default" (Step 13.13, part 4).
- New: each rule and stack in the Priority rules screen shows "Used N×", how often it fired in the fight now on screen ("Used —" when there is no fight to read) (Step 13.13, part 5).
- New: starter templates on the Priority rules screen (Templates, or Start from template on an empty chain): ten scaffolds across the five classes, each with a stated trade-off and a blank you must fill in before it will save; some unlock after you defeat a telegraphing enemy, a swarm or a phased boss (Step 13.13, part 7).

## 0.11.0 · 2026-11-11 to 2026-11-16 · Playtest fixes, rule stacks and gold sinks (Steps 13.7-13.11)

Source: playtest feedback of 2026-11-11 and the sessions after it: bug fixes, the interface rework, rule stacks, the run bar and fight limit, and new ways to spend gold and materials (Trainer drills, a second modifier socket, modifier ranks and material temper).

- Improved: a weaponsmith, armorer, or jeweler opens one job at a time — Buy, Sell, Repair, Craft, Upgrade, Sockets, Ranks, or Queue — with a count when something is waiting.
- Improved: on a wide screen the town and hero section tabs stay pinned while the page scrolls, so a shop can be switched without returning to the top.
- Improved: a gold price written on an amber button uses the button text colour, so the Trainer drill price stays readable.
- New: modifier ranks: raise a modifier on a worn or stored item from rank I to II (+20%) or III (+40%) in the crafting queue for gold by the modifier's level and materials; rank III takes riftglass, duskiron or cinderite (Step 13.10, part 4).
- New: open a socket on a worn or stored item at hero level 10 (item level x 40 gold and 8 riftglass, duskiron or cinderite), then Infuse a second, different modifier (item level x 10 gold and 6 materials); both take 30 seconds in the crafting queue and both modifiers count (Step 13.10, part 3).
- Improved: a Trainer drill now takes 45 seconds and you can queue up to three; each drill's XP lands when it finishes, the queue waits while the hero is away, and reincarnation waits for it (Step 13.11, part 2).
- Tech: items can carry a temper per modifier (0 to 5) that adds 3% of the modifier's strength per point, up to x1.55 at rank III; nothing applies one yet, and untempered items are unchanged (Step 13.11, part 3).
- Balance: the material you spend now tempers a modifier: crafting, Infuse and Rank up bind its grade (scrap 0 to cinderite 5), each point adding 3% to that modifier's numbers (up to x1.55 at rank III), and Open socket also raises the item's quality like an upgrade (Step 13.11, part 4).
- Improved: the Craft, Open socket, Infuse and Rank up pickers show what the chosen material does before you spend it (Temper +15%, Quality +5 up to 120%), and the gear compare notes name a modifier's temper (Step 13.11, part 5).
- New: a Trainer in Greyhaven sells up to three drills per level, each worth a tenth of the level's XP for level x 40 gold, then x 80, then x 120 (Step 13.10, part 2).
- Balance: the rest after a defeat is 30 seconds instead of 5 minutes, since the rescue fee, lost loot and durability loss already cost enough (Step 13.9, defeat rest).
- Improved: the run dock shows the fight number (with your fight limit when set), the fight's name and its enemies, or the last fight's name and result between fights (Step 13.9, dock).
- New: a "Stop after fights" standing order: after that many fights in one run the hero walks home and secures the loot instead of pushing on, live or while away; the run bar shows "Fight 3 / 10" (Step 13.9, part 2).
- Improved: on the Map during a run, Push on, Return to town and Auto-escape stay pinned above the fight while you scroll, the fight sits right under them, and the extra numbers are folded under Run details (Step 13.9, part 1).
- Improved: the What's new page no longer shows plan step tags such as "(Step 13.8, part 4)" (Step 13.7, polish).
- New: the fight view shows which rule stack is active and why, and you can pin a stack or go back to Auto while watching; the run dock shows the active stack too (Step 13.8, part 4).
- New: you can build extra rule stacks that switch by trigger, for example one for groups and one for single targets, with a tab for each and a Switch-when condition list (Step 13.8, part 3).
- Tech: rule stacks are saved with each hero, carried into runs and away replays, pruned when you unequip a skill, and cleared on reincarnation; the Going in panel shows the stack count (Step 13.8, part 2).
- Tech: rule stacks in the combat sim — a hero can switch between named sets of automation rows by trigger (Step 13.8, part 1).
- Fixed: gear no longer returns to 100% durability at the start of every run, so wear carries over and repair matters again (Step 13.7, batch 1).
- Improved: a run cannot start while a worn piece is disabled or the rest after a defeat is pending, and the reason is shown (Step 13.7, batch 1).
- Fixed: the live fight is numbered from the run, and fights played while you were away show as "Fight N · played while away" chips (Step 13.7, batch 2).
- Fixed: the loot bag says "Full" at capacity and "Nearly full" below it (Step 13.7, batch 2).
- Improved: the run panel shows Carried gold, Banked gold and gold dropped this run, so the purse reading 0 during a run is explained (Step 13.7, batch 2).
- Improved: preparation changes save automatically; an invalid or unsaved change blocks Start and says so (Step 13.7, batch 2).
- Improved: contracts show "+N pending this run" on the live run, and the run panel states your standing orders (Step 13.7, batch 2).
- Improved: the "while you were away" report says how often the standing orders pushed on or walked home (Step 13.7, batch 2).
- Fixed: the fight view no longer jumps when you queue a skill or supply: Queue buttons are always drawn (disabled with the reason in the tooltip), and the queued, error, "used" and "just used" lines keep their space (Step 13.7, batch 3).
- Fixed: crafting and upgrade selects keep one width, with short option names and the effect text on its own reserved line (Step 13.7, batch 3).
- Improved: shop and archive comparisons name the worn piece that is replaced ("Replaces: Hauler's Medium Chest · L8 · 98%"), show bag room and lost or gained modifiers, round stats to one decimal and sign each change (Step 13.7, batch 4).
- Fixed: HP regeneration while walking is no longer rounded each second; the leftover fraction carries over, so low-VIT heroes (Elf, Undead at VIT 9 heal 0.45 HP/s) heal too, and the run panel shows the rate as "+N HP/s between fights" (Step 13.7, batch 5).
- Improved: the Craft modifier picker lists every modifier with its effect and unlock level, so you can compare them without opening a dropdown (Step 13.7, batch 6).
- New: an in-game "What's new" page lists the patch notes with category filters (Step 13.7).
- Improved: the Contract Board is now the first town tab and opens by default (Step 13.7, batch 6).
- Balance: walking between fights plays at 8x your chosen speed, and 16x on a mastered route; it is playback only, so nothing in the run changes (Step 13.7, batch 6).
- Improved: a "?" next to Mastery and the locked 8x button explains what mastery counts and what it unlocks (Step 13.7, batch 6).
- Improved: a "?" next to item quality and in the Upgrade section explains what quality does and that upgrades never lower it (Step 13.7, batch 6).
- Improved: the "while you were away" table shows which route each hero ran (Step 13.7, batch 6).
- Improved: the fight view shows the last escape attempt (Escaped at X s, or Escape failed, with HP and the roll), and escaped fights are marked "Escaped" on the run chips (Step 13.7, batch 6).
- New: a run dock on every page except the Map shows what the hero is doing (walking, fighting which encounter, waiting), HP, and Push on and Return buttons, so you no longer have to open the Map to continue (Step 13.7, batch 6).
- Improved: the dock unfolds to the route, loot bag, momentum, gold, enemies left, Escape now, the auto-escape switch and a Map shortcut; it remembers whether you left it folded (Step 13.7, batch 6).
- New: on a mastered route you can switch "Run this route again" while the run is out, from the dock; on other routes it is shown locked with your safe returns (Step 13.7, batch 6).
- Improved: the Enchanter groups recipes by what they go on (weapons, off-hands, armor, accessories), sorted by level, price and name; each group folds and shows how many you can learn now (Step 13.7, batch 6).
- New: a badge on the Enchanter tab and on Town counts recipes you can now learn and have not seen yet; a "New" tag marks them until you leave (Step 13.7, batch 6).
- New: Brew 1, Brew 4 and Brew max buttons in the Potion Shop, with the reason shown when one is out of reach (Step 13.7, batch 6).
- Improved: the Trading Post lists every material, even ones you own none of, with a "Where to find" line naming the routes, enemies and resource nodes (Step 13.7, batch 6).
- Improved: the Loadout and each priority rule fold into sections with counts, so long setups are easier to scan (Step 13.7, batch 6).
- Balance: the craft queue has no limit any more; an item can have several +1 upgrades queued in a row, each taking the usual time and cost and checked against the level it will have when its turn comes (Step 13.7, batch 6).
- New: "Queue all" queues +1 upgrades for every worn item, lowest level first, as far as your gold and the chosen material allow, and shows the total cost first (Step 13.7, batch 6).
- Improved: each upgrade row has its own material, shows Level and Quality before and after, the cost, the time and how many upgrades are already queued; long queues show five jobs with "Show all" (Step 13.7, batch 6).
- Improved: the map is laid out as a hub with spokes, so no walk passes next to a place it does not visit (Step 13.7, batch 6).
- Fixed: the escape banner shows the roll and the chance as whole percents instead of a long decimal (Step 13.7, batch 6).
- Fixed: the run dock no longer hides the end of the page; the page keeps clear of it however tall it is (Step 13.7, batch 6).
- Fixed: the Roster page no longer scrolls sideways on a narrow screen (Step 13.7, batch 6).
- Fixed: gear compare changes now match the shown numbers and always show one decimal (Step 13.7, batch 6).

## 0.10.0 · 2026-11-09 to 2026-11-10 · Cinder Scar (Step 13.6)

- New: **Cinder Scar**, a fourth zone (levels 28-34) behind the Hollowmaw Reaver. Enemies Cinder Imp, Slag Golem, Pyre Acolyte and the elite **Emberwrought Tyrant**; first enemies that burn heroes.
- New: **cinderite** material (sells 10, craft quality 110-120%, upgrade cap 120%) and its Salvage contract.
- New: **Emberward**, **Tempered** and **Kindled** modifiers; gear can now give magical status resistance.
- New: default Warming Tonic rule that fires at 3 Burn stacks, added once to existing heroes.
- New: Tyrant first defeat gives Legacy +3.
- Balance: Tyrant 5,400 HP and Power 68; Prepared keeps Bloodbound and Stalwart and adds Emberward; Golem and Acolyte XP x2.2.
- Tech: `--matrix cinder`, Tyrant rows in `--matrix elites`, no-Tonic and no-Emberward variants, 11-node builds.

## 0.9.0 · 2026-11-08 to 2026-11-09 · Class balance pass (Step 13.5)

- Balance: Warrior (Driving Blow, Sundering Blow, Second Wind 10%, Shield Brace), Cleric (Smite, Judgment, Zeal) and Mage (Mana Ward) retuned.
- Fixed: Warrior, Cleric and Assassin reference rules now target the lowest Armor or Resistance (the real cause of the Warden gap), Assassin Smoke Step moved to a filler row.
- Balance: Warden HP x7 with stacking pressure; Colossus and Reaver get a late enrage (`timePressure`), Colossus action time 2.2 s, Reaver Power 65 and Rift Surge cooldown 9 s.
- Balance: Greater Draught heal 50% to 35% and its default rule at 40% HP; Riftglass Ward barrier 30% to 25%.
- Fixed: Ranger at the Reaver (arrived 84% to 8%) by making Fade Back only partly dodge Rift Surge (`dodgedDamageFraction` 0.6).
- Tech: `--matrix elites` with row filters; vitest timeout raised to 30 s; full re-measure recorded in the design doc.

## 0.8.0 · 2026-11-08 · New zones, drops, supplies and offline extras (Steps 12.6, 13.1-13.4)

- New: **Drowned Causeway** zone, **Tidebound Colossus**, riftglass material, Hallowed, Rending and Siphoning modifiers (lifesteal hook), Salvage contract.
- New: **Rift Hollows** zone (levels 22-28) behind the Colossus, **Hollowmaw Reaver**, duskiron material, Stalwart, Devout and Bloodbound modifiers, zone-aware Salvage.
- New: Grove and Bastion enemies drop witherbark and oathsteel (hide and shard); fights before a route's last node drop gold only.
- New: crafted supplies **Warming Tonic**, **Greater Draught** and **Riftglass Ward** (brew only, unlocked by progress) with default rules.
- New: offline extras: per-hero run limit, other heroes run their away route while you are away or the page is open, per-hero away table and Roster badges, mastered routes (10 safe returns) play at x8.
- Improved: Potion Shop shows "Brew only" and locks; pack list hides locked supplies.
- Fixed: offline seed derivation threw for real timestamps.

## 0.7.0 · 2026-11-07 to 2026-11-08 · Telegraphs and the Warden (Steps 12.3-12.5)

- New: mid-game heavy telegraphs: Bramble Slam and Shield Bash are interruptible (25% of max HP); telegraph and interrupt rules watch every enemy; UI shows wind-ups and interrupt progress.
- Balance: Ward Charm default rule is telegraph and hero HP at most 70%.
- Tech: `--matrix telegraph` and `--matrix warden` (class x three tiers); findings recorded.

## 0.6.0 · 2026-11-06 to 2026-11-07 · Playtest batches A-C and a cleaner UI

- New: Mend's cleanse, the Ward Charm, supply brewing and Deserter theft.
- New: bigger bag, safe pouch and bag-full order; queue carried supplies and an Escape now button; Vicious, Sturdy and Hauler's modifiers with a two-per-modifier stack cap.
- New: new rule conditions (HP points, missing HP, skill ready, fight time, rank, boss phase), rule summaries and Duplicate.
- New: Buy and wear, gear comparison in shops, a "Going in with" summary, purse bar, route facts and Delete hero.
- Improved: every screen converted to scannable components (stat cards, key-value rows, tags, tighter rule rows); explanations moved into "?" tooltips.
- Improved: upgrade materials add quality; away route auto-starts; skill facts on known nodes; starting-skill nodes each add a small bonus.
- Fixed: recipe level gate, per-shop craft badges, route facts alignment, defeat supplies.

## 0.5.0 · 2026-11-04 · Offline catch-up and playtest round 3

- New: **offline catch-up**: time away is replayed with standing orders and a summary; loot and gold of fights won while away are halved.
- New: Save file panel; the oldest save shape is tested to load.
- Improved: backpack steppers, outcome-coloured fight tabs, green/red gear comparison, badges, shared log filter, Items used filter, split damage and healing filters, crafting on the wall clock.
- Fixed: upgrades always succeed; discovered places are announced.

## 0.4.0 · 2026-11-02 to 2026-11-03 · Playtest rounds 1-2, supplies and per-hero wealth

- New: supplies (Healing Draught, Antidote, Smoke Bomb); each hero has its own gold, materials, items, contracts, crafting queue and debt (recipes and discoveries stay shared).
- New: Fade Back (Ranger dodge, 16 s cooldown); stance and interruptible-telegraph rule conditions; Greyhaven split into places with crafting anywhere; rolled contract board; Bank and Potion Shop renames.
- New: class gear limits with Cross-Training; worn gear can be sold; upgrade worn items in place; all modifier recipes sold in the shop.
- Improved: first styling pass, themes and Style menu, desktop side panel, sub-tabs, redesigned Gear screen, fight view and log panel, skill web intros and node descriptions.
- Balance: Ranger arrows +30%, lowest-Armor targeting for Ranger and Assassin, Echo Knight 3,200 HP, Rootmaw Stalker 1,000 HP, Vow of Zeal 7 Faith.
- Tech: built-hero reference builds and matrix.

## 0.3.0 · 2026-11-01 · Reincarnation and first playable shell

- New: Echo ranks, reincarnation, Legacy purchases, mastery and heirlooms; start screen, tabs and next-step hint; XP needed shown in roster and header.
- Improved: expedition walk plays four times faster (the simulated journey is unchanged).
- Tech: GitHub Pages deploy so the game can be tried on a phone.

## 0.2.0 · 2026-10-31 · The playable loop

- New: racial cores, five class webs, sixteen racial nodes and three Undead curses; hero creation and roster (20 race and class pairs); attribute and skill-web screens; loadout and priority-rule editor.
- New: Fractured Frontier world, node map with a travelling marker, full expedition panel (prepare, play, settle), items and equipment, town services, crafting, contracts and hero XP.
- New: versioned local save that survives reloads and in-progress expeditions.

## 0.1.0 · 2026-10-22 to 2026-10-24 · Foundation

- New: deterministic combat simulation, seeded RNG, reference fights with regional enemies and the Fractured Warden, combat viewer with logging and manual queue, road expedition (loot carry, retreat, defeat cost).
- Tech: reference matrix and accepted floor-build deviations.
