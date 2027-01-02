import type { HeroClass } from '../sim/constants.ts'
import type { ClericVow } from '../sim/classes/cleric.ts'
import type { HeroRace } from '../sim/progression.ts'
import type { Curse } from '../sim/races/racialNodes.ts'

/*
 * Hand-written text for the in-game Guide (GAME_DESIGN §12, "Guide page").
 * Rule: NO DIGITS in any string here. Every number the Guide shows is generated from the content and
 * sim definitions (src/ui/guide/guideIndex.ts), so this text cannot go stale. guide.test.ts enforces it.
 */

export type GuideTopicId = 'getting-started' | 'rules' | 'expeditions' | 'supplies-crafting' | 'reincarnation' | 'gear' | 'greyhaven'

export type GuideTopic = {
  id: GuideTopicId
  title: string
  summary: string
  body: string[]
}

export const GUIDE_TOPICS: readonly GuideTopic[] = [
  {
    id: 'getting-started',
    title: 'The loop',
    summary: 'Create a hero, set its rules, prepare in town, send it down the road, and grow stronger.',
    body: [
      'Lead a hero out of Greyhaven along the Splintered Road, gather loot, and grow strong enough to face the Fractured Warden at the Fracture Gate.',
      'You do not press attack buttons. Fights play out by themselves from the rules you set, so most of the game is preparation: choosing a race and class, spending attribute and skill points, wearing better gear, setting rules, and packing supplies.',
      'In town you sell loot, buy and brew supplies, craft and repair gear, and take contracts. On the map you pick a route and start an expedition. The hero walks, fights, and collects loot until you call it home, it retreats, or it falls.',
      'Loot is only safe once the hero is back in Greyhaven. Pushing on earns more but risks everything you carry.',
      'The first time you play, a coach marks the next control. Skip dismisses it for good.',
    ],
  },
  {
    id: 'rules',
    title: 'Rules (automation)',
    summary: 'A hero uses its skills from an ordered list of rules you write.',
    body: [
      'Rules live in Combat setup. The hero tries the first rule, then the next, and uses the first skill whose conditions pass. Put the situations you care about most at the top and a cheap fallback at the bottom.',
      'A rule names a skill and optional conditions, such as the hero or enemy health, the class resource, a status on a target, or whether the enemy has telegraphed an attack. Supplies work the same way: a rule can drink a draught when health is low.',
      'A rule kept from an earlier life whose skill you have not relearned shows as waiting. It is left out of fights, and works again once you can use that skill.',
      'You can keep extra rule lists, called stacks. In a fight the hero uses the first stack whose situation matches, and the default list when none of them do.',
      'A stack can also stop basic attacks. With that box ticked, the hero makes no basic attack while the stack’s conditions pass, or while you pick the stack by hand, and waits if none of its rules can be used. A Mage’s Arcane Bolt stops too. Damage over time already on an enemy keeps ticking.',
      'Rule templates give you a working starting point for each class. The list shows how often each rule fires, so you can see which rules do the work and which never trigger.',
    ],
  },
  {
    id: 'expeditions',
    title: 'Expeditions and risk',
    summary: 'Walk a route, fight what you meet, and decide when to push on or return.',
    body: [
      'An expedition follows a route from town. The hero walks between fights, and each win adds loot that stays unsecured until the hero reaches town again.',
      'After each fight you can push on or return. Pushing on builds momentum, which improves enemy-material rewards and the chance of finding rare route resources, but it risks everything you carry. Returning secures the loot and clears momentum.',
      'Auto run repeats this by your standing orders: it pushes on or walks home after each fight and reruns the route after each safe return, so the hero keeps working while you are away.',
      'Auto run has three modes. Repeat the route follows the standing orders and starts the route again after each safe return. Keep going until I retreat or fall ignores the walk-home orders and fights on past the end of the route; only a retreat, a defeat, or the total fight limit ends the run, and loot that does not fit the bag is lost. Climb Echo ranks through the Bastion follows the standing orders, and on Fracture Gate through the Bastion a Warden victory raises the Warden by one rank from the next run, so one run climbs at most one rank. If the Warden defeats the hero, Auto run stops.',
      'Auto run can also hand in finished contracts and take contracts that fit the route each time the hero gets home, if you switch that option on.',
      'Auto run can also repair worn gear at the normal price each time the hero gets home, if you switch Repair at home on. A piece the gold cannot cover stays worn, and a piece at zero durability still stops Auto run.',
      'Retreat is automatic. Set the health level at which the hero tries to escape. Escape is a roll, not a promise: enemies keep acting while it is attempted, and a failed attempt can be retried later. A successful escape abandons the current fight and its loot, then walks home safely.',
      'Defeat has weight. Unsecured loot is lost, except the most valuable part kept in the safe pouch. Equipment loses durability, and a rescue fee is taken from the gold you carried; unpaid fees become debt. The hero must also rest before the next expedition. Gold you deposited stays safe.',
      'On the way to the Fracture Gate you choose an Echo rank, up to the highest you have unlocked. A higher rank makes only the Fractured Warden tougher. Beating a rank you have not beaten before unlocks the next one. The first time a hero unlocks a rank, it pays one free upgrade (once per hero, not again in a later life) and adds to the Legacy bonus. The third rank and every fifth rank after it are milestones that also pay gold and extra free upgrades; the preparation screen names the next reward.',
      'Past the Bloodthorn Barrens lies the Frontier Breach, where the Sundered Sovereign waits. The way opens once the hero has beaten the Briar Matriarch in the current life; a victory from an earlier life does not open it. The first win, followed by a safe return, pays a unique item, Sovereign’s Grasp. Its heavy armour turns physical blows better than magic, partway through it calls a Blade Echo, and near the end it grows stronger the longer the fight lasts. Its armor is thick, but its wards are sundered: magic cuts deep. Beating it unlocks its Echo ranks, and at higher ranks it gains twists, shown before the fight and listed with the numbers below.',
      'Beyond the Frontier Breach lies a second region, the Pale Reach. Its first place is the Frostfall Pass, found by clearing the Breach and open to a hero who has beaten the Sundered Sovereign, in this life or an earlier one. Rime Hounds, Frostbound Sentinels and Rimecallers chill and stun, so Emberward gear and a Warming Tonic help against the cold, and a readied interrupt helps against the Sentinel’s slam. At the top waits the elite Rimefang Alpha, which lunges with a telegraphed Rend that can chill (an Assassin who uses Smoke Step on the warning takes only half of it), howls, then calls two hounds when it is hurt. It drops rimesteel, which Greyhaven buys but does not sell. On the map, tabs switch between the Frontier and the Reach.',
      'Past the Pass lies the Shiverglass Mere, found by clearing the Pass and open to a hero who has beaten the Rimefang Alpha, in this life or an earlier one. Its enemies fight with magic, so Resistance matters more than Armor there. Shiverglass Wisps burst when they die and can chill, and a Mirror Shade’s Shatter Ray strips Resistance for a while. The elite Glass Hierophant saves its heaviest blow for Shatterstorm, a telegraphed storm that chills twice, so keep a defence or an interrupt ready for the warning; when hurt it calls three Wisps. The Mere has no resource to gather, but its enemies drop rimesteel.',
      'The other way from the Pass leads to the Hailstone Barrow, found the same way and open to a hero who has beaten the Rimefang Alpha. Its enemies hit with weapons, so Armor matters there. Barrow Wights slowly heal themselves, and a Cairn Archer winds up a heavy bolt before reloading. The elite Cairn Thane shifts between a guarded and an aggressive stance; its Avalanche Slam warns before it lands, can stun and can be interrupted, and its Rend also warns, then strips Armor for a while. When badly hurt it raises two Wights. The Barrow has no resource to gather, but its enemies drop rimesteel.',
      'Beyond the Mere and the Barrow lies the Rime Throne, where the Pale Regent waits. The way opens only once the hero has beaten both the Glass Hierophant and the Cairn Thane in the current life; a victory from an earlier life does not open it. Reach it by the Mere or by the Barrow: either road carries its elite in front of the Regent. Its Glacial Verdict warns before it lands, can stun and can be interrupted. Partway through it calls a Blade Echo and lances with frost, and near the end a whiteout pulses and chills twice while the Regent grows stronger the longer the fight lasts. A loss or a win here counts as facing a boss this life, and the first defeat pays Legacy. Beating it unlocks its Echo ranks, and at higher ranks it gains twists, shown before the fight and listed with the numbers below.',
      'Each great foe of the Pale Reach pays a unique item the first time it falls and the hero gets home safely: Rimefang Striders from the Rimefang Alpha, Shiverglass Prism from the Glass Hierophant, Cairnstone Hauberk from the Cairn Thane and Regent’s Rimebrand from the Pale Regent. Each takes the slot of an older unique (feet, off hand, chest and main hand), so a hero picks one of the two to wear.',
      'Below the Rime Throne lies a third region, the Gloamdeep. Its first place is the Sunless Stair, found by clearing the Rime Throne and open to a hero who has beaten the Pale Regent, in this life or an earlier one. Gloam Crawlers hunt in packs and make the hero bleed, a Deepstone Sentry’s Cave In warns before it lands and strips Armor, and Spore Tenders spread Poison and Wither.',
      'Wither lowers the healing the hero receives from supplies and skills. An Antidote removes it, along with Poison and Bleed, restores a quarter of maximum HP and stops all three from landing for a short while, so pack some. New heroes drink one when Poison piles up or health falls to half. At the foot of the Stair waits the elite Blightmaw Broodmother. Her Gorging Rend warns before it lands, can be interrupted, and causes Bleed and Wither; a readied dodge takes only half of it. Her Spore Burst warns too and can Poison twice. When badly hurt she calls two crawlers, and a long fight makes her stronger. The Stair drops gloamsilver, the best crafting material yet, which Greyhaven buys but does not sell.',
      'Past the Stair lies the Mirelight Grotto, found by clearing the Stair and open to a hero who has beaten the Blightmaw Broodmother, in this life or an earlier one. Its enemies mostly fight with magic. Glowcap Wisps burst when they die and can Poison, a Lantern Shade’s Glimmer Ray strips Resistance for a while, and Spore Tenders return. The elite Lantern Oracle saves its heaviest blow for Lantern Ray, which warns before it lands, breaks any barrier the hero holds, strips Resistance and causes Wither; it can be interrupted, and a readied dodge takes only part of it. When hurt it calls three Wisps, and a long fight makes it stronger. The Grotto has no resource to gather, but its enemies drop gloamsilver.',
      'Past the Stair also lies the Marrow Warrens, found by clearing the Stair and open to a hero who has beaten the Blightmaw Broodmother, in this life or an earlier one. It can be taken before or after the Grotto. Its enemies fight with tooth and bone. Ossuary Ghouls heal as they fight and their Gnaw causes Bleed, and a Marrow Slinger’s Marrow Shot warns before it lands and leaves it open while it reloads. The elite Ossuary Warlord changes between a guarded and an assault stance. Bonebreaker warns before it lands and can Stun; it can be interrupted, and a readied dodge takes only half of it. Rend warns too and causes Bleed. When badly hurt it calls two Ghouls, and a long fight makes it stronger. The Warrens has no resource to gather, but its enemies drop gloamsilver.',
      'Beyond the Grotto and the Warrens lies the First Wound, the end of the Gloamdeep, where the Lightless Queen waits. The way opens only once the hero has beaten both the Lantern Oracle and the Ossuary Warlord in the current life; a victory from an earlier life does not open it. Reach it by the Grotto or by the Warrens: either road carries its elite in front of the Queen. Her Hollowing Grasp warns before it lands, can be interrupted and causes Wither, and a readied dodge takes only half of it. Partway through she calls a Blade Echo and lances with Poison, and near the end a pulse poisons twice while she grows stronger the longer the fight lasts. A loss or a win here counts as facing a boss this life, and the first defeat pays Legacy. The Wound has no resource to gather, but the Queen drops gloamsilver. Beating it unlocks its Echo ranks, and at higher ranks it gains twists, shown before the fight and listed with the numbers below.',
      'Each great foe of the Gloamdeep pays a unique item the first time it falls and the hero gets home safely: Blightmaw Grips from the Blightmaw Broodmother, Wickless Crown from the Lantern Oracle, Marrowbone Charm from the Ossuary Warlord and Hollow Eye from the Lightless Queen. The Grips share the hands slot with Sovereign’s Grasp and the Crown shares the head slot with the Echoing Visor, so a hero picks one of each pair. The Charm and the Eye are accessories, so they compete with the Briarheart Talisman for two places.',
      'Past the First Wound lies a fourth region, the Brass Assize, open to a hero who has beaten the Lightless Queen, in this life or an earlier one. Its first place is the Tollgate Steps. Some wind-ups here are a Reprisal: they cannot be interrupted, and they hit harder the more damage you deal before they land, shown as Do not strike with the Power stored so far. The Stone Juror has a small one to learn on. Build the Hold your blows stack from the templates before you meet the elite Brazen Bailiff: it takes over during such a wind-up and stops your attacks, basic ones too. The Bailiff’s other heavy blow can still be interrupted, and two Toll Hounds answer when it is badly hurt. The Steps drop tollbrass, the best crafting material yet, which Greyhaven buys but does not sell.',
      'Past the Tollgate Steps lies the Whispering Gallery, found by clearing the Steps and open to a hero who has beaten the Brazen Bailiff, in this life or an earlier one. Its enemies mostly fight with magic. Murmur Moths burst when they die, a Hushed Clerk’s Hushing Ray warns before it lands and strips Resistance for a while, and Writ Keepers return. The elite Quiet Advocate has two heavy blows. Final Objection can be interrupted, and a readied dodge takes only part of it. Gag Order is a magical Reprisal, so bring the Hold your blows stack. When hurt it calls three Moths, and a long fight makes it stronger. The Gallery has no resource to gather, but its enemies drop tollbrass.',
      'On the other side of the plateau is the Oathless Foundry, found by clearing the Steps and open to a hero who has beaten the Brazen Bailiff, in this life or an earlier one. Its enemies fight with steel. Chained Convicts regenerate, and a Nailcaster winds up a Nail Volley that cannot be interrupted, then stops to reload. The elite Foundry Headsman switches between a guard and an assault stance, hitting harder and defending less in the second. His Headsman’s Axe can be interrupted, and a readied dodge takes only part of it. Final Sentence is a Reprisal in either stance, so bring the Hold your blows stack. When badly hurt he calls two Convicts, and a long fight makes him stronger. The Foundry has no resource to gather, but its enemies drop tollbrass.',
      'At the top of the plateau is the High Bench, the end of the Brass Assize, where the Last Arbiter sits. The way opens only once the hero has beaten both the Quiet Advocate and the Foundry Headsman in the current life; a victory from an earlier life does not open it. Reach it by the Gallery or by the Foundry: either road carries its elite in front of the Arbiter. His Gavel Blow warns before it lands, can be interrupted and a readied dodge takes only half of it, but it comes faster than the other heavy blows of the Assize. Every phase also carries a Reprisal that cannot be interrupted, and each is stronger than the last, so keep the Hold your blows stack. He mantles himself at first, calls a Blade Echo partway through, and near the end grows stronger the longer the fight lasts. A loss or a win here counts as facing a boss this life, and the first defeat pays Legacy. The Bench has no resource to gather, but the Arbiter drops tollbrass. Beating it unlocks its Echo ranks, and at higher ranks it gains twists, shown before the fight and listed with the numbers below.',
      'Each great foe of the Brass Assize pays a unique item the first time it falls and the hero gets home safely: Bailiff’s Stride from the Brazen Bailiff, Hushbound Vestment from the Quiet Advocate, Headsman’s Verdict from the Foundry Headsman and Arbiter’s Seal from the Last Arbiter. They are boots, chest armor, a weapon and an off-hand item in the hero’s own style, so each shares its slot with the older uniques and a hero picks one for each slot.',
      'Past the High Bench lies a fifth region, the Evertend, an overgrown hospice valley whose caretakers let nothing die. Its first place is the Linden Wards, open to a hero who has beaten the Last Arbiter, in this life or an earlier one. Ward Sisters heal and shield their patients and stand behind them, so who you strike first matters. They are lightly armoured: a rule that targets the lowest Armor, or the lowest Resistance for magical attacks, finds them, and the Menders first template sets one up. Night Orderlies wind up a Restraint and then pause to recover, and Linden Patients regenerate. The elite Lampless Porter’s Stretcher Blow warns before it lands, can be interrupted and a readied dodge takes only half of it, and when hurt he rings for three Ward Sisters. The Wards drop heartresin, the best crafting material yet, which Greyhaven buys but does not sell.',
      'Below the Linden Wards lie the Stillwater Cisterns, found by clearing the Wards and open to a hero who has beaten the Lampless Porter, in this life or an earlier one. Cistern Sleepers draw a Drowned Breath that hits hard and then leaves them gasping, and Font Cupbearers stand behind them, healing and shielding. That is the choice here: drop the one that hurts, or the one that keeps it standing. The elite Cistern Almoner’s Drowning Alms warns before it lands and breaks any barrier you are holding. It can be interrupted, a readied dodge takes only half of it, and when hurt he opens the font for a Sleeper and two Cupbearers.',
      'On the other side of the Wards grows the Suture Orchard, found by clearing the Wards and open to a hero who has beaten the Lampless Porter, in this life or an earlier one. Orchard Pruners wind up a Shearing Cut that hits hard and then leaves them exposed, and Graft Tenders stand behind them, healing and shielding. Its ordinary fights are tougher than the rest of the valley’s. The elite Graft Surgeon’s Amputate warns before it lands, can be interrupted and a readied dodge takes only half of it. When badly hurt he calls a Pruner and two Tenders.',
      'At the foot of the valley is the Last Bedside, the end of the Evertend, where Matron Everwake sits up with her last patient. The way opens only once the hero has beaten both the Cistern Almoner and the Graft Surgeon in the current life; a victory from an earlier life does not open it. Reach it by the Cisterns or by the Orchard: either road carries its elite in front of her. Her Sleep Now warns before it lands, and once she is hurt so does Bitter Dose. Both can be interrupted and a readied dodge takes only half of either. She draws the curtains at first, then calls Night Nurses twice to mend and shield her, so strike them first, and near the end she grows stronger the longer the fight lasts. A loss or a win here counts as facing a boss this life, and the first defeat pays Legacy. There is nothing to gather, but she drops heartresin.',
      'Gear also wears down slowly from ordinary fighting. A piece at no durability is disabled until repaired, never destroyed.',
      'The first time a hero clears a zone and returns safely, it earns gold, that zone’s material and a free upgrade: open a socket or raise a modifier one rank, at no cost, at the crafters. A free upgrade happens at once and does not wait in the queue. The farthest zones also add Legacy at the next reincarnation. Each zone pays once per hero, ever; reincarnation does not reset it and a defeat never pays it.',
    ],
  },
  {
    id: 'supplies-crafting',
    title: 'Supplies and crafting',
    summary: 'Buy or brew consumables, pack them for the road, and craft gear from what you collect.',
    body: [
      'Supplies are consumables packed before an expedition. The pack has a small number of slots, so choose what the route needs: healing, a cure for a status, or a ward against a big attack.',
      'Most supplies are used by a rule. Write a rule that names the supply and the situation, or start from a template. A few are used by the expedition itself, such as the Smoke Bomb that improves one escape roll.',
      'Greyhaven sells the basic supplies for gold. Better ones cannot be bought and are brewed at the Potion Shop from materials the hero collected, once the account has done what that supply asks for.',
      'Materials from enemies and route nodes feed crafting. Crafting and brewing take real time and finish while you play or while you are away.',
    ],
  },
  {
    id: 'reincarnation',
    title: 'Reincarnation',
    summary: 'After facing a boss, a hero may start a new life with permanent Legacy gains.',
    body: [
      'Reincarnation unlocks once the hero has faced a boss in the current life: the Fractured Warden, the Sundered Sovereign, the Pale Regent, the Lightless Queen, the Last Arbiter or Matron Everwake. Losing to one or beating it both count. It is optional, and losing on purpose does not reward you.',
      'Level and experience turn into Legacy, a currency that stays with that hero. Levels that the fourth and fifth Head Start grant above the level of the third pay no Legacy; the levels you earn yourself always do. Reaching a boss, zone, or difficulty milestone for the first time gives a one-time bonus. Legacy buys small permanent gains, new nodes, and starting options. Attribute seeds, skill point seeds, the fifth skill slot, the second keystone, a head start, Long Memory (Recall reaches past your old peak), Artisan’s Favor (free upgrade tokens) and Stockpile (a bigger carried share) apply to the hero’s current life as soon as they are bought, and to every later life; the second and third heirloom add a slot that can be used at once on an item you own, or chosen at the next reincarnation.',
      'Reincarnating opens a planner first. The Legacy this life earns is counted at once, so you can spend it on purchases, see how Stockpile, heirloom slots or a head start change what you keep, and pick your heirlooms. Each purchase has plus and minus, so you can raise or lower it and check the preview before you begin. Nothing changes until you begin the new life, and going back spends nothing.',
      'Reincarnating resets level, experience, attributes, the skill web, the hero’s world progress, and its contracts. Only a share of the hero’s gold, materials, and supplies carries over, and Stockpile raises that share. The rest is lost, so spend it on gear, upgrades, and potions before you go. Mastery, purchases, Legacy, discoveries, recipes, crafting, free upgrade tokens, and all gear stay. Worn gear goes to the archive, and heirlooms are chosen in the planner. A new life wears each heirloom that fits, and every kept piece is repaired to full durability. Gear from an earlier life sells for only the carried share, so selling it does not get around the loss. Reincarnating waits until the crafters have finished their jobs.',
      'The elites you beat, the Sundered Sovereign, the Pale Regent, the Lightless Queen and the Last Arbiter are remembered, so the zones that ask for them stay open in the next life. The Fracture Gate, the Frontier Breach, the Rime Throne, the First Wound, the High Bench and the Last Bedside are different: they read the current life only, so beat their elites again.',
      'Rules, rule stacks and preparation stay; rules for skills you have not relearned wait, and your old skills return to the loadout as you learn them.',
      'Clearing a farther zone, from the Drowned Causeway onward, for the first time and returning safely also gives a one-time Legacy bonus, claimed at the next reincarnation.',
    ],
  },
  {
    id: 'gear',
    title: 'Gear',
    summary: 'Slots, item level and quality, durability, modifiers, sockets, ranks, temper, and heirlooms.',
    body: [
      'A hero wears gear in eight slots: main hand, off hand, head, chest, hands, feet, and two accessories. A two-handed weapon leaves the off-hand slot empty. Gear you own but do not wear waits in the archive.',
      'Every item has a base kind, an item level, and a quality. A hero can wear an item only when the hero’s level reaches the item level. Quality multiplies a weapon’s or off-hand’s Power and the Armor and Resistance of armor and shields; it does nothing for accessories, and it raises the sell price.',
      'Each class prefers certain weapons, off-hands, and one armor category, and the shops sell only what the selected hero can use. Accessories are open to every class.',
      'Durability falls slowly from ordinary fighting and more after a defeat. A piece at no durability is disabled, never destroyed, and does nothing until it is repaired. Repair is paid in gold by the missing durability and the item level, and a shop repairs only its own kind of item.',
      'Modifiers are the extra effects of crafted gear. The Enchanter teaches a recipe once for every hero, a hero must reach the modifier’s level to craft or wear it, and some modifiers fit only certain kinds of item.',
      'The same modifier counts only a limited number of times across everything a hero wears. This applies to every modifier, not only one. A piece beyond the limit still works as gear but adds nothing for that modifier, and the equipment screen says so. Hauler’s bag room follows the same rule: it counts for at most the same number of worn pieces, and it can only sit on chest armor or an accessory.',
      'An upgrade raises an item’s level by one, never past the hero’s level, and keeps its modifier. It takes ten seconds. The material spent can lift quality but never lowers it, so upgrading is the cheap way to keep a good item current, while crafting is for a new item or a different modifier.',
      'From a certain hero level, a socket can be opened on an item, and a second, different modifier can then be infused into it. A rank-up raises the numbers of one modifier on one item, up to a top rank. The limit above counts pieces, not ranks.',
      'The material used also sets a temper on the modifier: the better the material, the bigger the boost to its numbers.',
      'At reincarnation all worn gear goes to the archive, and nothing is lost there, but gear from an earlier life sells for only the carried share. One chosen heirloom carries over: its item level follows the hero’s level up to the level it had, and its quality and modifiers are kept. It can be worn right away, even when a modifier asks for a higher level, and all its modifiers work in full.',
    ],
  },
  {
    id: 'greyhaven',
    title: 'Greyhaven and its shops',
    summary: 'What each place in town does and where to go for what.',
    body: [
      'Greyhaven is a set of places, each with its own trade. Gold, materials, and items belong to the hero you have selected, while recipes and the map are shared by all your heroes.',
      'The Weaponsmith handles weapons and off-hands, the Armorer handles helms, chestpieces, gloves, and boots, and the Jeweler handles amulets and talismans. Each one lets you buy, sell, repair, craft, upgrade, open sockets, and raise ranks, but only for its own kind of item. Bought items go into the archive, where they can be worn.',
      'Selling gear cannot be undone, so the sell list groups it: worn gear, heirlooms, gear from earlier lives, and gear from this life. A piece that is easy to regret, such as an earlier-life piece or one with a modifier, a socket or a very high quality, asks for a second click on the same button before it sells, and the button goes back by itself if you wait, click elsewhere or press Escape. An heirloom can be sold once your level has caught up to the level it was kept at. Until then its sell button stays off and names that level. Selling it still asks twice, and a piece from an earlier life still pays only the carried share.',
      'The Repair tab at a gear shop lists the damaged pieces of that kind and can repair everything worn there at once. Repair needs gold, and a broken piece stays equipped and does nothing until it is repaired.',
      'The Armorer also has a Backpack counter. A crafted Satchel and then a Field Pack add supply slots for every run, with a limit on how many of one supply a run can carry. The pack is kept through reincarnation.',
      'Crafting, upgrades, sockets, ranks, and packs are jobs in one shared queue that runs for every hero, in town or on the road. An upgrade takes ten seconds. A craft, a socket, an infuse, a rank-up, and a pack take thirty seconds. Costs are paid when a job is queued, and nothing in the queue can be cancelled.',
      'The Potion Shop sells the basic supplies for gold and brews better ones from materials. The Trading Post buys your materials for gold, one at a time, in steps, or all at once. It also sells the common materials, as a shortcut that costs several times what selling pays. Rare materials are never for sale; they come only from exploring.',
      'The Enchanter sells modifier recipes. The Trainer sells timed drills that give part of the next level. The Bank takes payments toward the debt left by rescues, and debt blocks nothing.',
      'The Contract Board posts work: defeat a kind of enemy, win fights in a zone, break an elite, or bring home a material. A hero can hold only a few contracts at once, wins count when an expedition ends, and new work is posted each time you come back to town. Each contract pays gold, materials, and XP when you collect it.',
    ],
  },
]

export type TipEntry = { tips: string[] }

export const classGuide: Record<HeroClass, TipEntry> = {
  warrior: {
    tips: [
      'Hold Fury for a heavy attack: the held amount adds to your physical damage, so spend it on your best skill rather than the first one that is ready.',
      'Taking hits also builds Fury, so a sturdy Warrior with a shield gets stronger as the fight gets harder.',
      'Two-handed skills need a two-handed weapon and shield skills need a shield. Check the equipment before you write the rule.',
    ],
  },
  assassin: {
    tips: [
      'Mark your target first, then build Advantage with crits and evasion, and let Execute spend it on the finish.',
      'Every hit you land poisons the enemy it damages, with no skill to equip. Poison stacks over time, so it shines against tough enemies that live a long time.',
      'High evasion is your defence. Skills that raise it protect you better than armor does.',
      'Life steal from gear heals the Assassin at only about a third of its strength. The equipment screen shows the value you really get.',
    ],
  },
  ranger: {
    tips: [
      'Readiness fills while the hero travels, so a Ranger starts each fight ready to open with aimed shots and traps.',
      "Hunter's Mark is a cheap reveal that also gives Readiness. A rule that uses it when Readiness is low keeps the shots coming; the Top up Readiness template sets that rule up.",
      'Special arrows sit in a quiver and are spent by certain skills. Keep an eye on how many are left.',
      'Longer runs favour the Ranger: momentum from consecutive wins can become damage and Readiness.',
    ],
  },
  mage: {
    tips: [
      'There is no ordinary attack. Arcane Bolt is the cheap fallback, so keep it as the last rule so the Mage never stands idle.',
      'Watch Mana in your conditions: use Arcane Recovery when Mana is low, not on a timer.',
      'Fire, frost, and lightning each work with a status, so pick spells that suit the enemy you expect.',
    ],
  },
  cleric: {
    tips: [
      'Choose your vow before leaving town. It decides how Faith is gained and cannot change during that expedition. The Sacred Balance keystone replaces Faith and vows.',
      'Faith is spent on healing, wards, and Judgment. Do not spend it all on the first heal; keep some for an emergency.',
      'Penance trades health for Faith, so use it only when you can afford the cost.',
    ],
  },
  spellblade: {
    tips: [
      'Weapon hits build Resonance, and a spell spends it. Each spell Imbues your next three weapon actions, so a spell followed by three strikes is the basic rhythm.',
      'Resonance starts at zero every fight and does not carry over. Open with basic attacks and Runic Strike, then cast.',
      'An Imbued hit adds a magic strike on the same enemy. Casting again while still Imbued only refills the charges, so wait for them to run out.',
      'Spell Parry is a barrier that also Imbues. It is your answer to a telegraphed hit when Resonance is high enough.',
    ],
  },
}

export const raceGuide: Record<HeroRace, TipEntry> = {
  human: {
    tips: [
      'Humans have no meter to manage. They gain experience a little faster and start with even attributes, which makes them a good first choice.',
      'Their racial branch rewards spreading points across the class clusters.',
    ],
  },
  elf: {
    tips: [
      'Keep Focus high by acting successfully and avoiding direct damage. High Focus raises the lowest damage roll.',
      'Fast enemies that hurt you often undo Focus, so pair Elves with defence or evasion.',
    ],
  },
  beastfolk: {
    tips: [
      'Ferocity builds with victories during an expedition, so Beastfolk are strongest deep into a long run.',
      'Returning to town resets the climb, so decide whether one more fight is worth the risk.',
    ],
  },
  undead: {
    tips: [
      'Stillness rewards patience: a few actions in a row without taking direct damage charge a powerful strike.',
      'Undead pair well with classes that avoid damage, or with a barrier that absorbs hits.',
      'With Cursebound, choose one curse before you leave. It lasts the whole expedition, and choosing none is allowed.',
    ],
  },
  dwarf: {
    tips: [
      'Grit builds as direct hits land on you and eases the next ones, so a Dwarf is toughest in the middle of a long fight, not at its start.',
      'Big hits give more Grit than small ones, up to a limit per hit. Poison and other ticks give none and are not reduced.',
      'Grit starts at zero every fight. Dwarves pair well with classes that shrug off damage or heal it back.',
    ],
  },
}

export type VowGuideEntry = { name: string; when: string; note: string }

export const vowGuide: Record<ClericVow, VowGuideEntry> = {
  zeal: {
    name: 'Vow of Zeal',
    when: 'Generates Faith when one of your actions deals direct HP damage, at most once per action.',
    note: 'The most aggressive vow. It rewards a Cleric that attacks often.',
  },
  endurance: {
    name: 'Vow of Endurance',
    when: 'Generates Faith for every percent of your maximum HP you lose or a barrier absorbs, with a cap on how much one enemy action can give.',
    note: 'Turns damage taken into Faith, so it suits a sturdy Cleric that can take a beating.',
  },
  temperance: {
    name: 'Vow of Temperance',
    when: 'Generates Faith after one of your actions ends while your HP sits in a middle band, without overhealing or wasting resource.',
    note: 'Rewards steady play: heal before you drop too low and do not top up when you do not need to.',
  },
}

export const VOW_GENERAL_NOTE =
  'Your vow is locked for the whole expedition. Failing an ordinary vow condition only stops Faith generation; it is not a penalty. The Exalted Vow keystone adds a real penalty for breaking the vow.'

export type CurseGuideEntry = { name: string; when: string; note: string }

export const curseGuide: Record<Curse, CurseGuideEntry> = {
  'hollow-hunger': {
    name: 'Hollow Hunger',
    when: 'Raises all Power and lowers healing received. Once a fight, while health is low, one Soul Fragment can be spent to heal.',
    note: 'A damage curse. The heal spends a Soul. Soul Harvest is what fills them.',
  },
  'grave-patience': {
    name: 'Grave Patience',
    when: 'Actions are slower, and Stillness is ready after fewer undamaged actions. Spending a Soul when Stillness fires keeps a step of progress.',
    note: 'Trades speed for a Stillness strike that comes back sooner.',
  },
  'soul-debt': {
    name: 'Soul Debt',
    when: 'The rescue fee, and the debt it leaves, are higher. Each Soul Fragment held raises all Power, up to the Soul cap.',
    note: 'Power grows with Souls, and a defeat costs more gold.',
  },
}

export const CURSE_GENERAL_NOTE =
  'A curse is chosen in town and locked for the expedition. It does nothing unless Cursebound is learned. Choosing none is allowed. A curse from an earlier life stays chosen after reincarnation and does not block leaving town until Cursebound is learned again.'

export const statusGuide: Record<string, { summary: string }> = {
  bleed: { summary: 'Damage over time that triggers when the target acts, so fast enemies bleed more often. Each stack lasts for a few of the target’s actions.' },
  poison: { summary: 'All stacks share one duration, and new applications refresh it. Combined poison damage ticks at a steady pace.' },
  burn: { summary: 'Fire damage over time. Applying it again raises the intensity and refreshes the shared duration.' },
  chill: { summary: 'Slows the target’s actions. Each stack slows a little more than the last, and reapplication refreshes the duration.' },
  stun: { summary: 'Pushes the target’s next action later by a short time instead of freezing it.' },
  mark: { summary: 'A guaranteed target designation. What it enables depends on the class that uses it.' },
  expose: { summary: 'Lowers armor, resistance or both. Only the strongest Expose on a target counts, and new applications refresh its duration.' },
  wither: { summary: 'Lowers the healing the target receives from supplies and skills. Only the strongest Wither counts, and new applications refresh its duration.' },
}

/** Class-owned skills that no web node or starting slot names directly. The value says how the hero gets them. */
export const EXTRA_CLASS_SKILLS: Record<string, { classId: HeroClass; unlockedBy: string }> = {
  'arcane-bolt': { classId: 'mage', unlockedBy: 'Always known' },
  'thermal-rupture': { classId: 'mage', unlockedBy: 'Elemental Convergence keystone' },
  'stormglass-aegis': { classId: 'mage', unlockedBy: 'Elemental Convergence keystone' },
  'steam-burst': { classId: 'mage', unlockedBy: 'Elemental Convergence keystone' },
  'plasma-lance': { classId: 'mage', unlockedBy: 'Elemental Convergence keystone' },
  'flash-freeze': { classId: 'mage', unlockedBy: 'Elemental Convergence keystone' },
  supercell: { classId: 'mage', unlockedBy: 'Elemental Convergence keystone' },
}

/** Internal follow-up skills that exist only for a few seconds after Consecration ends, and Venom Edge, retired in 13.39 (the Assassin's Envenomed strikes passive replaced it; old saves still parse it). They get no Guide entry. */
export const HIDDEN_SKILL_IDS: readonly string[] = ['sanctuary-release-heal', 'sanctuary-release-strike', 'venom-edge']
