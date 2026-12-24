# Battle royale

The main way to play since v0.110. 50 tanks, everybody from level 1, one life each, a storm that closes in, the last one standing wins. Fortnite's ideas on top of this game's own rules: guns, damage, upgrades, health and bases work as everywhere else. Numbers: `BR` in src/core/royale.ts. Rules: src/sim/royale.ts. What you see: src/ui/royale.ts and src/render/storm.ts.

## A match
- Everybody starts at level 1, 200 m or more apart, inside a circle 1.1 km in radius. 20 of the bots are recruits who aim badly and stop at level 14: 25 until somebody in the match has won once, 12 after five wins.
- **The quiet beginning.** Fortnite gives you time to loot, this gives you time to level up: the storm does not move for 3 minutes, and bots break crates and leave everybody alone who is more than 20 m away or has not shot at them. How near is near enough for a fight grows with every circle (`near`).
- Crates are twelve to every 160 x 160 m inside the circle, thinner at no time. Outside it they are gone. Crates and tanks give more XP with every circle (`crateXp`, `tankXp`), or few would see a third gun. The first levels go faster for everybody, as they do for you in the other modes.
- Bots aim at each other as they aim at people. They leave for the next circle with 4 to 26 seconds to spare.

| step | wait | closing | radius | health lost a second in the storm | XP of crates | XP of tanks |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 180 s | 75 s | 840 m | 2% | x1 | x1 |
| 2 | 75 s | 60 s | 650 m | 3% | x4 | x2 |
| 3 | 65 s | 55 s | 480 m | 4% | x6 | x3 |
| 4 | 55 s | 50 s | 320 m | 6% | x9 | x4 |
| 5 | 45 s | 45 s | 180 m | 8% | x13 | x5 |
| 6 | 35 s | 40 s | 80 m | 12% | x16 | x6 |
| 7 | 15 s | 45 s | 0 | 20% | x16 | x6 |

- After each of the first five a supply drop lands in the next circle. From the fifth on the middle moves too.
- When the storm moves for the first time, the full map opens for 7 seconds. It has no cursor then, so driving and shooting go on. Switch: `stormMap`.
- Off: coming back, bosses, convoys, raids, the gunship, storms and tornados, commanders, prestige. Field hospitals only work inside the circle.
- In a lobby: everybody for themselves (what a new lobby is set to), or "Royale squad", friends against the rest. Whoever joins in the first 3 minutes takes a bot's place and gets about the levels they missed, later they watch. The next match starts 15 seconds after the end, on a new island.

## Measured
40 whole matches with these numbers, on 20 different islands, 12 of them with the classes of v0.109. Four of the 50 are stand-ins for people: bots that aim and drive better.

| at | 1:00 | 2:00 | 3:00 | 4:00 | 5:00 | 6:00 | 7:00 | 8:00 | 9:00 | 10:00 | 11:00 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| tanks left | 48 | 45 | 40 | 35 | 28 | 22 | 17 | 13 | 9 | 6 | 3 |
| level in the middle | 12 | 15 | 17 | 19 | 22 | 25 | 28 | 31 | 34 | 39 | 46 |

- Tanks left after step 1 to 6: 33, 20, 12, 6, 3, 2. Matches last 12 minutes (10:10 to 13:33).
- In the first 3 minutes nobody is shooting at you five sixths of the time, and nine tanks go.
- Of the bots that are no recruits, 79% get to level 15 (at 1:32), 30% to 30 (at 7:10) and 8% to 45. Winners are level 38 to 68 and have destroyed 2 to 10 tanks.
- The storm alone gets 2%. A fair fight takes 17 seconds. The stand-ins won 20 of 40.
- A step of the game takes 0.8 ms.

Tried and left out: a minimum level after every circle (100 tanks from level 15 needed it, 50 from level 1 do not: one fight in ten is between tanks ten levels apart), and bots that keep the peace no matter how near (nobody met anybody for three minutes).

`__royale(seed)` in tests/live.js plays a whole match of bots.
