# Levels

One curve from 1 to 100 since v0.108 (`src/data/levels.ts`): `need(l) = 10 (l-1)^1.5 + 0.245 (l-1)^3.2`. Every level takes more XP than the one before. There is no step at 60 any more.

| Level | XP in all | the next level | points in all | playing time |
|---|---|---|---|---|
| 15 | 1,663 | 339 | 13 | 1 min |
| 30 | 13,279 | 1,424 | 27 | 6 to 8 min |
| 45 | 47,404 | 3,417 | 40 | 13 to 17 min |
| 60 | 118,266 | 6,401 | 54 | 21 to 28 min |
| 80 | 296,471 | 12,023 | 72 | 32 to 43 min |
| 100 | 605,785 | | 90 | 49 to 65 min |

**Where the time comes from.** Worked out from Spencer's own play logs, not played through: about 900 XP a minute at the start (with the bonus for the first levels), 2,400 at 20 to 30, 5,900 at 40, 16,500 at 60 to 86 (44 tanks destroyed in 11 minutes, v0.94, without the bonus of the prestiges and bases). The first number is that pace all the way, the second three quarters of it. Being destroyed is not in it. The scripted player of `tests/lab.js` is much slower: level 15 after 3 minutes, 30 after 10 to 15, and 3,000 XP a minute from level 40 on. Measure again with `__income({lvls, secs, err})`.

**Points.** 90 of the 99 level-ups bring one (all but every eleventh level), so a level 100 tank has all nine upgrades at ten.

**What did not change.** What a destroyed tank is worth (`weight`), crates, soldiers, the size of a tank (grows up to 60), guns at 15, 30 and 45, prestige from level 80 back to 20 with 5 points each. Taking a base pays 400 XP or a tenth of the next level, whichever is more.

**Accounts and kept games.** A kept tank keeps its level. The account's prestiges and records stay.

The old curve (quick to 60, then 6,000 XP a level and more) is the switch `hourClimb`.
