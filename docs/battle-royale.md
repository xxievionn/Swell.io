# Battle royale

The main way to play since v0.110. 50 tanks, everybody from level 1, one life each, a storm that closes in, the last one standing wins. Fortnite's ideas on top of this game's own rules: guns, damage, upgrades, health and bases work as everywhere else. Numbers: `BR` in src/core/royale.ts. Rules: src/sim/royale.ts. What you see: src/ui/royale.ts and src/render/storm.ts.

## A match
- Everybody starts at level 1, spread over the whole island, about 400 m apart. 20 of the bots are recruits who aim badly and stop at level 14: 25 until somebody in the match has won once, 12 after five wins.
- **The quiet beginning.** Fortnite gives you time to loot, this gives you time to level up: for 3 minutes there is no storm and no circle, and nobody knows where it will be, and bots break crates and leave everybody alone who is more than 35 m away or has not shot at them. How near is near enough for a fight grows with every circle (`near`).
- **The storm comes in from the sea** after 3 minutes, and the first circle shows up on the map: 1.5 km in radius, somewhere up to 900 m from the middle of the island. Everybody can get there in time.
- While the circle is wide there can't be enough crates for the whole island, so they lie round every tank and appear ahead of it, out of sight (`cratesNear`).
- From the second circle on: crates are twelve to every 160 x 160 m inside the circle, thinner at no time. Outside it they are gone. Crates and tanks give more XP with every circle (`crateXp`, `tankXp`), or few would see a third gun. The first levels go faster for everybody, as they do for you in the other modes.
- Bots aim at each other as they aim at people. They leave for the next circle with 4 to 26 seconds to spare.

| step | wait | closing | radius | health lost a second in the storm | XP of crates | XP of tanks |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 180 s | 150 s | 1500 m | 1% | x1 | x1 |
| 2 | 30 s | 75 s | 840 m | 2% | x2 | x2 |
| 3 | 45 s | 60 s | 650 m | 3% | x4 | x2 |
| 4 | 50 s | 55 s | 480 m | 4% | x6 | x3 |
| 5 | 55 s | 50 s | 320 m | 6% | x9 | x4 |
| 6 | 45 s | 45 s | 180 m | 8% | x13 | x5 |
| 7 | 35 s | 40 s | 80 m | 12% | x16 | x6 |
| 8 | 15 s | 45 s | 0 m | 20% | x16 | x6 |

- After each of the first six a supply drop lands in the next circle. From the sixth on the middle moves too.
- Something happens all the time since v0.116: cargo planes, bounties, golden crates, a boss, a convoy, meteors and more, and there are strongboxes and radio masts to find. See docs/events.md.
- Off: coming back, raids, the gunship, ordinary storms, commanders, prestige. Field hospitals only work inside the circle.
- In a lobby: everybody for themselves (what a new lobby is set to), or "Royale squad", friends against the rest. Whoever joins in the first 3 minutes takes a bot's place and gets about the levels they missed, later they watch. 15 seconds after the end everybody is back in the waiting area, on a new island, unless the host starts the next match at once.

## The waiting area of a lobby
Since v0.114, like the island before a Fortnite match, but without a timer. A new lobby puts its owner straight onto the island, and whoever joins comes there too. The host starts the match (Enter, or a button on phones and on the lobby page, L), whatever mode is chosen. If the host leaves, the next one can start it.
- `RO.warm` (core/royale.ts) is on. It is a battle royale world without storm, bots or an end. Everybody starts within about 150 m of each other, at level `waitLvl` so there is a gun to choose, and is back `back` seconds after being destroyed, near somebody, with the same tank. Friends can hit each other there in team modes too.
- Nothing counts: no stats, medals or account XP. The match is made anew (a new match number, the same island), so nothing carries over.

## Measured
12 whole matches with these numbers. Four of the 50 are stand-ins for people: bots that aim and drive better.

| at | 1:00 | 2:00 | 3:00 | 4:00 | 5:00 | 6:00 | 7:00 | 8:00 | 9:00 | 10:00 | 11:00 | 12:00 | 13:00 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| tanks left | 49 | 48 | 48 | 47 | 46 | 41 | 37 | 27 | 20 | 13 | 8 | 6 | 4 |
| level in the middle | 12 | 16 | 19 | 21 | 23 | 24 | 26 | 29 | 31 | 33 | 36 | 41 | 45 |

- Matches last 14:21 (12:53 to 15:36). In the first 3 minutes less than one tank goes.
- Of the bots that are no recruits, 97% get to level 15 (at 1:26), 47% to 30 (at 7:58) and 10% to 45. Winners are level 45 to 69 and have destroyed 3 to 8 tanks.
- The storm alone gets 5%. A step of the game takes 1.3 ms.

Tried and left out: a minimum level after every circle (100 tanks from level 15 needed it, 50 from level 1 do not: one fight in ten is between tanks ten levels apart), and bots that keep the peace no matter how near (nobody met anybody for three minutes).

`__royale(seed)` in tests/live.js plays a whole match of bots.
