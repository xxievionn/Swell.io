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
