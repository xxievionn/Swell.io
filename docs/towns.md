# The bigger island and its three towns

Asked for by Spencer (2026-12-24): an even bigger map, with the extra room used for three distinct large towns besides the centre base, for a
change of pace, with skyscraper-like buildings you can drive into and up, to snipe from the roof.

- **Size:** 7.5 km across instead of 6 (`WORLD` 75000, 56% more ground). 45 bases (36 can be taken) and more landmarks, lakes and roads to match.
- **Towns:** 1.1 km across each, about 120 degrees apart, 1.75 to 2.05 km from the middle. Which one lies where changes with every island.
  - *Midtown*: a tight grid of tall blocks, parks and car parks, 9 towers of 5 to 8 floors (670 to 1072 units).
  - *Old Town*: rings of houses round a square with a fountain, 6 towers.
  - *Ironworks*: wide yards with sheds you can drive through, containers, tanks and chimneys, up to 7 towers.
  - Paved ground counts as road (+35% speed). Four or more roads lead into every town.
- **Towers:** three doors at street level, ramps along the inside of the walls, a roof with a railing low enough to shoot over, cover, and four
  crates. Gaps in the railing on two sides (yellow posts) are for jumping off. Gold on the map. Up takes 15 to 32 seconds in a level 1 tank.
- **Sniping:** from a tower (more than 250 units up) every gun reaches 1.6 times as far (`HIGH_UP` in data/stats.ts), for bots too. The foot
  of the tower is a blind spot.
- **Bots** follow the streets (`streets()`), and now and then one drives up a tower and shoots from the roof for a while (`climbTower()`).
- **Code:** src/world/towns.ts (where things stand, what is solid, bots), src/render/towns.ts (looks). Switch: `towns` (Map and base; needs a
  reload). Off gives the old 6 km island.
- **For other code:** `towns`, `towers`, `townAt(x, y, pad)`, `towerAt(x, y)`, `lotAt(x, y)`. `topZ()` over a tower is its roof, `surfZ(x, y, z)` the
  floor below that height, `floorZ(b)` what a shell lies on.
- **Indoors:** `roomAt(x, y, z)` is the tower or shed somebody is in. Insides are drawn apart from the outsides (`inner()` in render/towns.ts) and
  only from within. While you are inside, the outside is left out. The camera stays inside and leans to the free side (render/camera.ts).
- **Camera next to buildings:** outdoors its arm ends in front of a building, and it leans in along a wall, so it never stands inside one
  (render/arm.ts, switch `camWalls`). Low and thin walls are looked over, and left out of the picture only while they hide your tank (cut.ts).
- **Hot spots:** 1.5 times the XP inside a town's limits, twice in the main base, and more bots there. See docs/battle-royale.md.
- **Buildings from every side:** roofs are solid (`pitched()`: rows of tiles, boards under the eaves, a gutter, a ridge; `parapet()`: a wall round a
  flat roof). Walls show whole storeys (`storeys()`, `storeyZ()` in render/facades.ts), so no window is cut off. A block is at least 122 high.
  The roof of a shed rises 26 to its ridge (`HALL_UP`), also for driving on it.
