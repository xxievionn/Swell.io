# Classes made for third person (v0.109)

The first classes came from a game seen from above, with barrels all round. From behind the tank you can't see or aim most of those shots, so
eleven of them do something else now. Ids, tiers and places in the tree are the same: saved games, accounts, medals and lobbies know them by id.

| id | name | what it does |
| --- | --- | --- |
| crab | King Crab (tier 2) | two claws in turns, knocks shells away, lunges |
| thermidor | Thermidor | red-hot claws that set fire |
| hermit | Hermit | thick shell and a hammer with a shock wave |
| weed | Weed Whacker | a saw in front that cuts shells out of the air |
| compass | Hot Potato (tier 2) | grenades: two bounces, then they blow |
| windrose | Jumping Beans | three beans that explode at every hop |
| pinwheel | Runaway Wheel | a burning wheel that rolls through tanks |
| storm | Storm Cloud | lobbed over cover, lightning where it lands |
| seed | Seed Spitter | a mortar that bursts into 8 |
| mower | Lawn Mower | a shotgun |
| lighthouse | Lighthouse | the sniper |

- Tables: `src/data/ahead.ts` (what they are, `AHEAD_FAIR` for balance). Close combat: `src/sim/melee.ts`. Bouncing: `src/sim/hop.ts`. Looks: `src/render/blades.ts`.
- A blow is a shell that never leaves its tank, so damage, upgrades, bots and lobbies treat it like any other shot. Close combat tanks are faster (`mv`) and take less damage (`tough`).
- Bouncing shells use no luck, so everybody in a lobby sees the same.
- Switch: `tpsGuns`. Lobbies share it.

## Upgrades for close combat (v0.115)

Measured on one blow against a level 40 tank, none against ten points:

| | damage | reach of a claw | the hammer's reach with its wave |
| --- | --- | --- | --- |
| no points | 13.7 | 13.2 m | 20.0 m |
| Shot Damage 10 | 23.2 (+70%) | same | same |
| Shot Size 10 | 19.8 (+45%) | 16.4 m | 26.0 m |
| Shot Range 10 | same | 15.6 m | 22.8 m |

- Shot Size: blade +6.3% a level (was 3.2%), arm +2.3%, shock wave +4.5%. The model grows with it (`bladeFit`; bots in steps of five levels, because equal tanks share a model). Switch: `meleeUps`.
- Bot duels at 5 points in everything plus 5 in one, 40 fights each: Shot Damage won 2 to 17 points more fights than no extra, Shot Size 2 to 10. Runs move by about 8 points.

## Balance

- `tools/bench/arena.js` (damage at three ranges, in a crowd, on crates): the new guns score 69 to 119% of the middle old gun of their tier in the last run, the old ones 59 to 128%. Close combat can't be measured there. The numbers of one gun move by up to 25 points between runs.
- Bot against bot, 14 or 15 fights a gun: crab and compass 64%, seed 71, hermit 66, thermidor 60, lighthouse 53, weed 46, pinwheel 43, windrose 40, mower 40, storm 39. Old guns: 8 to 80%.
- 12 battle royales with bots only: 590 to 677 s, no errors. Too few deaths with tier 3 guns to compare them there.

## How fast they chase (Spencer, 2026-12-29)

"king crabs sprint feels slower than its walk", then "thermidor and king crab in general have too much speed, its impossible to get away from them, maybe
just rebalance only melee class movement speeds".

- Every single blow pushed them forward, about four a second. So King Crab chased at 1.8 times and Thermidor at 1.95 times the speed of a gun tank
  that sprints away. And because a sprint halves how often you attack, they were slower in a sprint than at a walk.
- Now a lunge comes at most every 2 seconds (`LUNGE_GAP` in src/sim/melee.ts), and their own speed (`mv`) is closer to that of the others. Best speed
  while swinging, against a gun tank that sprints away: King Crab 1.18, Thermidor 1.21, Hermit 1.16, Weed Whacker about 1.2, and less with points in
  Movement Speed (1.06 to 1.14). A start of 30 m lasts about 8 seconds. A sprint is always about 1.4 times a walk.
- Bots with them won 57 to 71% of their duels against gun tanks before and about 32 to 56% now (16 to 40 fights a run, a run moves by 15 points). Damage and
  armour are as they were.

Switch: `calmClaws`, a rule of the lobby.
