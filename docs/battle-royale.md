# Battle royale

The main way to play since v0.110. 50 tanks, everybody from level 1, one life each, a storm that closes in, the last one standing wins. Fortnite's ideas on top of this game's own rules: guns, damage, upgrades, health and bases work as everywhere else. Numbers: `BR` in src/core/royale.ts. Rules: src/sim/royale.ts. What you see: src/ui/royale.ts and src/render/storm.ts.

The fast version of it, Blitz Royale, has other numbers and nothing else: docs/blitz-royale.md.

## A match
- **It opens with the map, and you choose where to land.** Always for 20 seconds (`choose`), alone too, and also when everybody has chosen. Until then you can choose again, and nothing moves. The pin snaps to the nearest place where a tank can stand, outside the outposts (`landingAt`). Inside the main base is allowed: it is the hottest place to land. Friends see each other's pins; whoever does not choose lands next to a friend who did, otherwise at the place that goes with their seat. No bot is headed for a place within 100 m of a person's, 55 m in a hot spot. Whoever joins later has the same 20 seconds, while the others play on. In the code: `RO.choosing` (the match waits), `RO.pick` (you have not chosen yet), the pin is the ordinary marker `WAY.on`.
- **Then everybody drops, at the same moment**: see below.
- Everybody starts at level 1, about half of the bots spread over the whole island, about 400 m apart, the others in the hot spots (below). 20 of the bots are recruits who aim badly: 25 until somebody in the match has won once, 12 after five wins.
- **Bots keep to your level** (Spencer, 2026-12-25: at the end they were only around level 20; src/sim/pace.ts, switch `botPace`). What counts is the best person still in
  the match. Every bot draws a place above or below them from a bell curve: two in three end up within six levels, nine in ten within ten, nobody further off than 15.
  While you are below level 25 the curve is narrower. Whoever is behind catches up little by little and not in the middle of a fight, whoever is ahead waits, and
  nobody loses a level. The strong ones last longer, so the places of those who are left are centred again, or the last few would all be above you.
  Recruits climb too now, they only aim badly. Once no person is left, the bots live off what they shoot.
- **The quiet beginning.** Fortnite gives you time to loot, this gives you time to level up: for 2 minutes there is no storm and no circle, and nobody knows where it will be, and bots break crates and leave everybody alone who is more than 35 m away or has not shot at them. How near is near enough for a fight grows with every circle (`near`).
- **The storm comes in from the sea.** After 2 minutes the first circle shows up on the map, and half a minute later the storm moves: 1.5 km in radius, somewhere up to 900 m from the middle of the island. Everybody can get there in time.
- While the circle is wide there can't be enough crates for the whole island, so they lie round every tank and appear ahead of it, out of sight (`cratesNear`).
- From the second circle on: crates are twelve to every 160 x 160 m inside the circle, thinner at no time. Outside it they are gone. Crates and tanks give more XP with every circle (`crateXp`, `tankXp`), or few would see a third gun. The first levels go faster for everybody, as they do for you in the other modes.
- **Tanks left** counts the tanks you still have to beat: not you, and not your friends (`against`). `RO.left` is everybody.
- The airlift between your own bases works, but only to bases that lie completely inside the circle and the next one (`calmAt`), so it never sets you down in the storm. Before there is a circle it goes anywhere.
- Bots aim at each other as they aim at people. They leave for the next circle with 4 to 26 seconds to spare.

| step | wait | closing | radius | health lost a second in the storm | XP of crates | XP of tanks |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 120 s | 188 s | 1500 m | 1% | x1 | x1 |
| 2 | 24 s | 100 s | 840 m | 2% | x2 | x2 |
| 3 | 25 s | 75 s | 650 m | 3% | x4 | x2 |
| 4 | 35 s | 55 s | 480 m | 4% | x6 | x3 |
| 5 | 40 s | 50 s | 320 m | 6% | x9 | x4 |
| 6 | 35 s | 45 s | 180 m | 8% | x13 | x5 |
| 7 | 35 s | 40 s | 80 m | 12% | x16 | x6 |
| 8 | 15 s | 45 s | 0 m | 20% | x16 | x6 |

**How fast it closes.** The seconds of closing in the table are only the most it may take. The side of the storm with the longest way reaches 225 units (22.5 m) a second: an ordinary level 3 tank without any point in Movement Speed, sprinting (`pace`; Spencer, 2026-12-28: "slow storm down to base sprinting speed"; before that it was 265, two points). The table must leave time for the longest way at that speed, or the storm gets faster than `pace`. It starts slowly and speeds up exponentially for the first 33% of the closing (`ramp`, `stormWay`), then holds that speed to the end. So a closing lasts as long as its way needs (`stepTimes`): 120 to 165 s for the first, 50 to 100 for the second, then about 25, 22, 30, 15, 12 and 8. What that saves is added to the wait before it, so every step begins when it always did. Switch: `stormPace`.

**It starts slow** (Spencer, 2026-12-29: "make early stages of the stor move about 1/3 the speed and have it expotnetially get to the current speed by the last stage"; `slow`, `stormPace()`, switch `slowStorm`, a rule of the lobby). The first closing goes at a third of `pace`, 75 units (7.5 m) a second, slower than any tank drives. From step to step it gets faster by the same factor, 1.17: 75, 88, 103, 120, 140, 165, 192, 225. A closing then lasts longer than the table says: 320 to 500 s for the first, 165 to 240 for the second, then about 55, 42, 45, 22, 13 and 8. Fortnite does the same with its second circle, which takes 5½ minutes to close while the last ones take under one (https://fortnite-archive.fandom.com/wiki/The_Storm_(Battle_Royale)). So that a match doesn't get half as long again, the storm sets out earlier: the first wait is 120 s instead of 190, with at least 30 s (`notice`) between the news of the circle and the storm, and steps 3 to 6 wait 10 to 20 s less. Blitz Royale keeps the full speed from the start (`slow: 1`), or its five minutes would be nine.

These are for an island of 6 km. Where the first circle may lie, the first four radii, the first three closing times and the distance between tanks at the start grow with `WORLD` (`wide` in core/royale.ts).

- After each of the first six a supply drop lands in the next circle. From the sixth on the middle moves too.
- Something happens all the time since v0.116: cargo planes, bounties, golden crates, a boss, a convoy, meteors and more, and there are strongboxes and radio masts to find. See docs/events.md.
- Off: coming back, raids, the gunship, ordinary storms, commanders, prestige. Field hospitals only work inside the circle.
- In a lobby: everybody for themselves (what a new lobby is set to), or "Royale squad", friends against the rest. **In a public lobby nobody gets into a round that is under way** (Spencer, 2026-12-28): whoever joins after the landing choice watches, and plays the next round. Blitz Royale and Royale squad are the same (`tooLate` in net/lobby.ts). In a private lobby, whoever joins in the first 3 minutes takes a bot's place and gets about the levels they missed, later they watch. 15 seconds after the end everybody is back in the waiting area, on a new island, unless the host starts the next match at once.

## The drop
Asked for by Spencer: like Fortnite's, with parachutes, so that you see who lands where. src/sim/drop.ts (`DROPS`), what you see of it: src/ui/dropHud.ts.
- 370 m above the place you chose you fall freely, then the parachute opens by itself, 120 m above whatever is below: ground or roof. About 16 seconds in all, 5 to 6 of them in free fall. Nobody has to do anything: without steering you come down where your pin was.
- The free fall starts at 11 m a second and grows exponentially (`grow`: e times as fast every 2.2 seconds) up to 95. The parachute slows you to 9. Asked for by Spencer: no dive with Shift, a faster fall that speeds up by itself, the parachute as slow as it was.
- You fly where you want: 66 m a second to the side while falling and 43 under the parachute, some 700 m in all. A click, a short tap on a phone, Space or the trigger opens the parachute early: further, but later on the ground. Dragging to look round and auto fire don't open it (`trigger`).
- **You can cut the parachute** (Spencer, 2026-12-28; switch `cutChute`, a rule of the lobby): Space, A on a controller, the CUT button on a phone. You fall like any tank, 45 m/s² up to 95 m a second, and it does not open by itself any more. A click, a tap or the trigger opens it again; it brakes from full speed within about 25 m. As often as you like. Not with a click, because many click as they come down to shoot.
- Landing without it costs health, as a fall from that high does (docs/jumps.md): cut below 15 m nothing, at 35 m 31%, at 50 m 54%, from 75 m up 90%. Never the tank. The line at the top says what it would cost. From where the parachute opens by itself, 120 m up, that saves some 9 seconds.
- While you drop in you can look anywhere: all the way round, straight down and up (`freeLook` in render/camera.ts). Your own parachute stays solid from every side, also when it covers what is below you (Spencer: see-through looks weird). In the last 40 m that range goes back to the usual one. Nowhere else.
- A mark on the small map shows where you come down if you keep going like this (`heading`). In the picture itself there is nothing to aim with on the way down: no ring on the ground, no crosshair, no circle. Asked for by Spencer.
- The first wait of the storm is 10 seconds longer than before there was a drop, so that the time to level up stays the same.
- Fortnite's glider works like that: the glider opens at a fixed height above what is below you, and from then on everybody comes down at the same speed. So low ground is reached first and roofs mean an early parachute.
- You can land on roofs, towers and inside outposts. Close to the ground you are kept clear of walls, water, trees and rocks (`standing`, `spotBelow`).
- Bots come down the same way, each on a long slope from up to 420 m to the side of its place. All the bots of a match, those for the towns and the main base too. Six more come down just outside the walls of outposts (`atPosts`).
- Nobody can shoot, or be shot at, on the way down. After landing you are safe for 5 more seconds, or until you shoot, as before.
- To see who lands where: red and white parachutes, a mark with a name in the sky for everybody up to 700 m away, all of them on the small and the big map, and a line that says how many come down near you.
- In a lobby every machine moves its own tank and the host the bots. Two spare bits in the flags of a tank say whether it falls or hangs from a parachute.

## The guards are there first
Until v0.119 you could land at an empty outpost, take it in 7 seconds and be level 10. Two causes. A guard never appeared near a person, so whoever landed beside an outpost kept its men away for good, and one outpost that could not be manned held up all the others. And taking one paid 400 XP and more, which is ten levels at level 1.
- Now a base that wakes up is manned at once, whoever is there (`manPost` in src/sim/guards.ts), long before the first can land. That also holds for one you only reach by flying there.
- There is room for 108 of the army's men. When people are spread over so many bases that this is not enough, men come from bases nobody is near (`spare`). An outpost that still lacks some can't be taken before they have jumped in (`late`).
- Taking an outpost pays one level at most, and so does discovering a place in a battle royale. The guards are what pays.

## Hot spots
The three towns and the main base (src/sim/hotspots.ts, switch `hotSpots`). Asked for by Spencer: more enemies there, by no means all of them, and a reason to be there.
- **XP** is worth 1.5 times as much inside a town's limits (the dashed ring on the big map) and 2 times inside the walls of the main base, wherever it comes from. What counts is where you stand, not where your target is. It holds in every mode; bots get it in a battle royale only. On the screen: gold beside your level, on the map under each name.
- **Who lands there:** of 49 bots 8 in the base and 7, 5 and 3 in the towns (another order every match), one in four of them a recruit. 26 land elsewhere. With more people in the lobby all of it shrinks in step. In a hot spot bots pick a fight from twice as far.
- **The base** is stocked with about 90 crates (`crates`) and has 12 guards instead of 44, who leave tanks below level 6 alone unless they are shot at. With the 44 hardly anybody lived through the first minutes there.
- In Free Island Mode and in the other modes more of the new bots turn up in a town or the base while somebody is in or near it, and a town has as many crates as the country around it.

Measured (8 matches of bots): of the 8 in the base 7.6 are alive after a minute, 6.1 after three and 5.1 after five. About four tanks go in the first three minutes, almost all of them in the hot spots. It was less than one.

## Parties, and 16 players
A lobby holds 16 people (`MAX_PLAYERS` in src/net/core.ts), and up to four parties of four. Everybody picks a party, or none, on the lobby page (L) while the lobby waits. An invite link with the party's number behind the code (`#BCDFG2`) leads straight into it.
- `net.party` holds the party of every seat. The host decides (`sortParties` in src/net/lobby.ts: a full party takes nobody) and sends it with the list of seats. It stays as it is while a match runs.
- `allied()`, `friends()`, `pal()` and `mates()` in src/net/core.ts are the only places that know who is on whose side. A party can't hurt each other in any mode, not in the waiting area either, and shares bases, markers and arrows in Free Island Mode.
- Battle royale: a party starts side by side. The match is over when everybody left is in one party, and all of it wins, the ones already destroyed too. Until then whoever is out watches the others, and hears their place when the last of them is gone. The big map shows only your own side.
- Direct links all go through the host. With seven players or more it passes on every second packet between players more than 260 m apart, and every fourth beyond 600 m (`spare`). Damage and kills are repeated until confirmed, so none is lost.
- Numbers on the wire: players 232 to 247, bots 0 to 63 and 192 to 231 (104 of them at most). Owners of bases: seats 1 to 16, commanders 17 to 20.
- tests/party.py: 16 players in a lobby, parties, a match, the end, the host leaving.

## The waiting area of a lobby
Since v0.114, like the island before a Fortnite match, but without a timer. A new lobby puts its owner straight onto the island, and whoever joins comes there too. The host starts the match (Enter, or a button on phones and on the lobby page, L), whatever mode is chosen. If the host leaves, the next one can start it.
- `RO.warm` (core/royale.ts) is on. It is a battle royale world without storm, bots or an end. Everybody starts within about 150 m of each other, at level `waitLvl` so there is a gun to choose, and is back `back` seconds after being destroyed, near somebody, with the same tank. Friends can hit each other there in team modes too.
- Nothing counts: no stats, medals or account XP. The match is made anew (a new match number, the same island), so nothing carries over.

## Measured
**With bots that keep to your level** (8 matches; stand-ins for a strong, an ordinary and a slow person): they last as long as before, 14:24 to 16:42. From minute 8 on
92% of the bots are within ten levels of that person, 69% within six, on average one below. Before, in the same matches, they were 26 to 43 levels below a strong player at the end.

Before that: 12 whole matches with these numbers. Four of the 50 are stand-ins for people: bots that aim and drive better.

| at | 1:00 | 2:00 | 3:00 | 4:00 | 5:00 | 6:00 | 7:00 | 8:00 | 9:00 | 10:00 | 11:00 | 12:00 | 13:00 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| tanks left | 49 | 48 | 48 | 47 | 46 | 41 | 37 | 27 | 20 | 13 | 8 | 6 | 4 |
| level in the middle | 12 | 16 | 19 | 21 | 23 | 24 | 26 | 29 | 31 | 33 | 36 | 41 | 45 |

- Matches last 14:21 (12:53 to 15:36). In the first 3 minutes less than one tank goes.
- Of the bots that are no recruits, 97% get to level 15 (at 1:26), 47% to 30 (at 7:58) and 10% to 45. Winners are level 45 to 69 and have destroyed 3 to 8 tanks.
- The storm alone gets 5%. A step of the game takes 1.3 ms.

On the island of 7.5 km with its three towns (4 matches): 14:34 to 15:42, 43 to 47 left when the first circle has closed, then 32 to 36, 23, 16 to 19 and 6. A step of the game takes 1.3 ms. Landing was tried at 4500 places on three islands and 600 in each of the towns: always possible, in a town at most 42 m from the click.

With the hot spots and the new storm (8 matches): 14:40 to 16:38, in the middle 15:22. Without either (4 matches): 14:23 to 16:17, 15:30. The storm catches about 10 tanks a match for a moment (13 with the old closing) and destroys 2 or 3 (3 or 4).

With the storm at base sprinting speed (8 matches each, same test): 13:48 to 16:42, in the middle 14:46; at 265 it was 14:21 to 16:19 and 14:47. The storm destroys 2 a match either way.

With the slow start (8 matches of bots alone): 17:25 to 20:42, in the middle 19:10. The storm destroys 0 to 3 tanks.

Tried and left out: a minimum level after every circle (100 tanks from level 15 needed it, 50 from level 1 do not: one fight in ten is between tanks ten levels apart), and bots that keep the peace no matter how near (nobody met anybody for three minutes).

`__royale(seed)` in tests/live.js plays a whole match of bots.
