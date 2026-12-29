# Blitz Royale

Asked for by Spencer (2026-12-28): "start at 15 and the circle is already covering parts of the map. Like a faster gameplay loop using the same mechanics from regular battle royale". It is the battle royale of docs/battle-royale.md with other numbers: `BLITZ` in src/core/royale.ts. Whatever isn't named there is the same, and there is no code that treats a fight differently.

- `RO.blitz` says which of the two a match is. It is set together with `RO.want`, before the world is made; `planRoyale` then puts the numbers into `BR` (`setRoyale`), and `quietRoyale` puts the usual ones back. The waiting area of a lobby always goes by the usual ones. To change a number for a test, change it in `RULES_BR`: `BR` is written over with every match.
- In a lobby: `net.royale` is 0, 1 or 2 (Blitz). It travels with the news of the host, no packet changed.
- Wins, places and matches count as battle royales, for medals and unlocks too. It is the same 49 opponents.

## What is different
- **Level 15 from the start**, bots too, with 13 points and the first gun to choose. Both can be done in the air. Bots keep to the best person's level as usual.
- **The storm is there before anybody lands** (`ring`): a circle of 1.9 km in radius, up to 875 m from the middle of the island. The rest of the island is storm, and the map on which you choose shows it, with the next circle. You can't choose a place in the storm: the pin goes to the nearest one inside (`landingAt`). No bot is sent there either, and a hot spot in the storm gets none.
- 12 seconds to choose instead of 20.
- Crates pay x6 at the start and up to x16, or nobody would get to a third gun in five minutes. Bots pick fights from further away (`near`).
- In a private lobby, whoever joins in the first 75 seconds plays, later they watch. In a public one they always watch until the next round.

| step | wait | closing | radius | health lost a second | XP of crates | XP of tanks |
| --- | --- | --- | --- | --- | --- | --- |
| start | | | 1900 m | | | |
| 1 | 35 s | 84 s | 1200 m | 2% | x6 | x2 |
| 2 | 10 s | 60 s | 700 m | 3% | x8 | x3 |
| 3 | 12 s | 39 s | 380 m | 5% | x10 | x4 |
| 4 | 15 s | 25 s | 190 m | 8% | x13 | x5 |
| 5 | 12 s | 20 s | 80 m | 12% | x16 | x6 |
| 6 | 8 s | 30 s | 0 m | 20% | x16 | x6 |

The storm moves no faster than in the last step of the usual mode (`pace`), and at that speed from the start: only the usual mode begins slowly (`slow`): what makes it quick is the short waiting. The seconds of closing are the most it may take, as there; the first three grew when the storm became slower (2026-12-28), so that it never has to be faster than `pace`.

## Where the idea comes from
Fortnite's first Blitz (2018) began with the storm already closing in, had shorter waits between circles, more chests and more supply drops, and took at most 15 minutes. Blitz Royale (2025) has 32 players on a small map, starts everybody with good equipment and takes about five minutes. Here the circle does the work of the small map, level 15 that of the equipment, and the crates that of the chests.

## Measured
16 matches of bots, one of them a stand-in for a strong person: 4:50 to 5:44 after the drop begins, in the middle 5:15 (4:32 to 5:24 and 4:47 with the faster storm). The usual mode in the same test: 13:48 to 16:42.

| at | 0:00 | 1:00 | 2:00 | 3:00 | 4:00 | end |
| --- | --- | --- | --- | --- | --- | --- |
| level in the middle | 15 | 18 to 28 | 25 to 37 | 28 to 42 | 41 to 54 | 54 to 77 (the winner) |

After each step about 38, 28, 17 and 8 tanks are left. The storm destroys 1 to 10 of them, 4 on average, the usual one 2.
