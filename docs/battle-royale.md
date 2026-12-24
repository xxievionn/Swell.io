# Battle royale

100 tanks, one life each, a storm that closes in, the last one standing wins. Fortnite's ideas on top of this game's own rules: guns, damage, upgrades, health, XP and bases work as everywhere else. Numbers: `BR` in src/core/royale.ts. Rules: src/sim/royale.ts. What you see: src/ui/royale.ts and src/render/storm.ts.

## A match
- People and regular bots start at level 15 with a gun to choose, 150 m or more apart, inside a circle 1.1 km in radius. Half of the bots are recruits at level 1 to 9 who aim badly: 50 until somebody in the match has won once, 40 up to five wins, 25 after that.
- Crates are twelve to every 160 x 160 m inside the circle, thinner at no time, and give double XP. Outside it they are gone.
- Bots aim at each other as they aim at people. They leave for the next circle with 4 to 26 seconds to spare.

| step | wait | closing | radius | health lost a second in the storm | level everybody has at least afterwards |
| --- | --- | --- | --- | --- | --- |
| 1 | 90 s | 75 s | 820 m | 2% | 22 |
| 2 | 55 s | 60 s | 620 m | 3% | 30 |
| 3 | 50 s | 55 s | 450 m | 4% | 36 |
| 4 | 45 s | 50 s | 300 m | 6% | 42 |
| 5 | 40 s | 45 s | 180 m | 8% | 48 |
| 6 | 30 s | 40 s | 90 m | 12% | 54 |
| 7 | 15 s | 50 s | 0 | 20% | |

- After each of the first five a supply drop lands in the next circle. From the fifth on the middle moves too.
- Off: coming back, bosses, convoys, raids, the gunship, storms and tornados, commanders, prestige. Field hospitals only work inside the circle.
- In a lobby: everybody for themselves, or "Royale squad", friends against the rest. Whoever joins in the first 90 seconds takes a bot's place, later they watch. The next match starts 15 seconds after the end, on a new island.

## Measured
`__royale(seed)` in tests/live.js plays a whole match of bots. Fourteen of them:

| | design | game |
| --- | --- | --- |
| tanks left after step 1 to 6 | 60, 32, 16, 8, 3, 1 | 54, 34, 20, 8, 3, 2 |
| length | 9:23 to 11:00 | 9:13 to 11:21 |
| destroyed by the storm alone | 4% | 2% |
| tanks destroyed by the winner | 2 to 15 | 3 to 14 |

A step of the game takes 1.0 ms with 100 tanks (0.6 ms normally), and the host of a lobby sends 28 KB a second instead of 27.
