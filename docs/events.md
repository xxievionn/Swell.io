# Events and finds

Since v0.116. Asked for by Spencer: more random events and more ways to earn XP, so the map feels alive. Numbers: `src/data/finds.ts` and the top of `src/sim/happenings.ts`. Nothing has a fixed place: everything is put near whoever plays, on ground that `clearSpot()` calls free, so the map can change.

## Events: one at a time, for everybody
| event | what | battle royale, circles |
| --- | --- | --- |
| Cargo plane | flies over in 24 s, 10 loads on parachutes, two of them strongboxes | 1 to 6 |
| Bounty | the tank with the most kills or the highest level is worth 3x XP for 75 s. Its place is given away every 4 s. If it lives, it gets a reward. Never a player whom only friends could reach | 1 to 8 |
| Golden crate | drives away from tanks, slower than a tank at full speed. 60 s | 1 to 6 |
| Crate rush | double XP in one land | 1 to 5 |
| Meteors | as before | 1 to 5 |
| Tornado | as before | 1 to 3 |
| Convoy | in a battle royale the trucks come without an escort | 1 to 3 |
| Boss | does not count as a tank that is left | 2 to 5 |
| Hold the hill | a circle of 38 m round a flag, 70 s. XP every second (25 s of it at most) for whoever is in it alone or with friends; with anybody else in it nobody earns. Up to five bots come too | 1 to 6 |
| Open season | every tank pays double XP for 60 s | 1 to 7 |
| Runaway crates | three mystery crates drive away from tanks, 75 s | 1 to 6 |
| Supply drop | in a battle royale after every circle: it waits until the event before it is over | |

The plane flies above the tallest towers. A meteor only hurts who is on the level where it lands, and a mast only pays who is down at its foot.

Rest between two: see "How rare each one is" (`REST`; before v0.120 8 to 18 and 25 to 50 s, until v1.1 30 to 70 and 90 to 180). Spencer: they came too often, and there should be more kinds so that they are harder to recognize. So the half of the kinds that was on last has to wait (`HP.past`), and most last a little longer or shorter every time (`LOOSE`).

## Events that belong to a land
Asked for by Spencer: "make biome basd events to earn xp i want 3+ new ones per biome then rework the raritys so they fit in without too many showin gup". Only the three of the land somebody is in can come. The table and the numbers: `src/data/landEvents.ts`; rules: `src/sim/landEvents.ts`; look: `src/render/landEvents.ts` and `src/world/landModels.ts`. Switch `landEvents`, a lobby rule.

| land | event | what you do |
| --- | --- | --- |
| Tundra | Frozen column | six tanks in blocks of ice: crack them |
| | Giant snowball | it rolls, grows and runs tanks over. The longer you wait, the more it pays, up to 3x |
| | Lost snowplow | stay in its circle while it drives: XP every second, 28 s of it at most, and it loses crates |
| Jungle | Glow caps | drive through 14 of them. Each within six seconds of the last pays more |
| | Power cell | carry it to the generator. It drops where its carrier dies |
| | Man-eater | can only be hurt while its jaws are open, and bites who is close when they shut |
| Beach | Crab march | ten crabs in old tins on their way to the sea |
| | Washed-up mines | one sets off the next |
| | Treasure hunt | a metal detector that beeps faster the closer you are |
| Plains | Rally | eight gates of tires, begin at any of them |
| | Runaway mowers | a train of eight robot mowers, the last one pays 3x |
| | Shooting range | twenty boards, the further away the more, up to 4x |
| Desert | The Digger | a drilling machine that comes up under people. Shoot while it is up |
| | Dust devils | drive in and ride: XP for each, 12 at most |
| | Mirage | eight golden crates, one of them is real |

- Nothing is put in a town, a base, the circle's way, or on the coloured ground of a team, and always well inside its land.
- In a battle royale they can begin up to the fourth circle.
- The things to shoot are crates with a mark (`sp` 4 to 12). Everything else is worked out from the event's number and time on each machine (`devilAt`, `realOne`, `jaws`, `digs`), so there is little to send. Everybody pays themselves for what only they can know (gates, rides, digging). When the host leaves, the next one carries on (`adoptLand`).
- Tests: `tests/lands.py` plays all fifteen in a lobby, `lands.py ice,rally` only those, `lands.py leave` the host leaving.

## How rare each one is
`src/data/odds.ts`. One event at a time and a fixed rest between two (`REST`), so more kinds don't mean more events. How it is drawn: every kind has tickets, and the half that was on last has to wait.

| tickets | kinds |
| --- | --- |
| 10, common | cargo plane, golden crate, runaway crates, crate rush, supply drop |
| 6 | open season, hold the hill, bounty, meteors |
| 3, rare | storm, tornado, convoy, warlord, gunship |
| 20 each | the three of the land somebody is in. The man-eater, the Digger and the snowball 10 |

Two events of a land never follow each other. The army comes back for its bases less often, and four other events have to be between two of its visits (`RAID`).

Worked out over many hours of play in Free Island Mode: 16.5 events an hour before, 15.8 now. About five of them belong to a land, each single one comes about every three hours to somebody who drives around, and army raids went from four an hour to two. The rest between two is 110 to 200 s there and 35 to 80 s in a battle royale.

Where the idea comes from: Sea of Thieves has one world event at a time on a server (https://seaofthieves.wiki.gg/wiki/World_Events). RimWorld gives events a weight and a shortest gap, and ties some to a land (https://rimworldwiki.com/wiki/Events). Guild Wars 2 lets an event go on whether or not anybody helps (https://wiki.guildwars2.com/wiki/Colin_Johanson_Answers_Your_Dynamic_Event_Questions).

## Finds: near every player
- **Strongbox**: a gold light and a chime within 80 m. Up to two near you in a battle royale, one elsewhere. Bots find them too.
- **Mystery crate**: purple. Next to nothing, many crates, or a heap with strongboxes (`openMystery`).
- **Radio mast** (it stops shells, tanks drive through its feet; `mastHit` in src/sim/finds.ts): 15 seconds of XP for everybody inside the circle, then six crates. One for every two players at most, gone after 80 s. **The next one comes 2 minutes after the last is gone, somewhere else** (Spencer: you could camp them). With more than two players the clock runs faster, because each of them stands somewhere else.
- **Buried cache**: stay in the circle for 6 s to dig it out: eight crates, one of them a strongbox. No XP while you wait.
- **Flare**: a green light over a small circle. Drive through and it flies on, six times, each worth more than the last, with crates at the end. 26 s for every leg. Bots don't chase it.
- **New places**: XP the first time in a match you reach an outpost, a town or a landmark (`discover()`). In a battle royale not where you land.

A find pays a fixed sum or a share of your next level, whichever is more. In a battle royale the sum grows with the square root of the crate multiplier; in Free Island Mode the share is 40% of it, because of the hour to level 100.

## Measured
Battle royale with bots, 9 matches before and 6 after: 14:44 and 14:11 long, middle level 19 and 19 at 3:00, 31 and 31 at 9:00. In a match about 7 events and 5 supply drops. Four stand-ins that drive to every find they see were no higher than the others: a find is worth the trip, not more.
In Free Island Mode a scripted player that doesn't look for finds earns the same within the noise. Not measured: a real player who does.

Again for v0.120, four matches before and four after: 13 to 15 events a match became 9 to 12 (5 or 6 of them supply drops), and the levels at 3:00, 6:00, 9:00 and 12:00 are the same within one or two.

In a lobby the host decides and sends events and masts; strongboxes and golden crates are crates with a mark (`sp`). `moreEvents` and `finds` switch it all off.

## Getting away from the gunship

It used to know where you are at all times and never let go, and claws, hammer, saw and everything that rolls or hops can't reach 21 m up.

- It has to see you (`spots` in `src/sim/gunship.ts`): not in a bush (unless you just fired), under a roof, or behind a house, wall, tree, rock or hill. The strip at the top says which.
- Out of sight it stops firing and circles where it saw you last. After 3 s it searches, 9 s later it gives up on you for good: on to a friend, or home. A short glimpse only sets that clock back a little.
- Claws, hammer and saw send its shells back (`sendBack` in `src/sim/melee.ts`), each as hard as the blow, so Shot Damage counts.
- Switch: `shipEscape`. Lobbies share it.
- Measured at level 30 and 45, standing: gone 10 to 12 s after it arrived over somebody in a bush, a shed or circling a rock, with no damage taken. Turned towards it and swinging: down 9 s (Thermidor), 19 s (Weed Whacker), 26 s (Hermit) and 65 s (King Crab) after it arrived. A person won't face it as exactly as the test does.
