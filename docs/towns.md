# The bigger island and its three towns

Asked for by Spencer (2026-12-24): an even bigger map, with the extra room used for three distinct large towns besides the centre base, for a
change of pace, with skyscraper-like buildings you can drive into and up, to snipe from the roof.

- **Size:** 7.5 km across instead of 6 (`WORLD` 75000, 56% more ground). 39 bases that can be taken, three of them in the towns, and more landmarks, lakes and roads to match.
- **Towns:** 1.1 km across each, about 120 degrees apart, 1.75 to 2.05 km from the middle. Which one lies where changes with every island.
  - *Midtown*: a tight grid of tall blocks, parks and car parks, 9 towers of 5 to 8 floors (670 to 1072 units).
  - *Old Town*: rings of houses round a square with a fountain, 6 towers.
  - *Ironworks*: wide yards with sheds you can drive through, containers, tanks and chimneys, 4 to 6 towers.
- **Shape:** no circles any more, each has an uneven edge of its own: docs/map-shapes.md.
  - Paved ground counts as road (+35% speed). Four or more roads lead into every town.
- **Military posts** (Spencer, 2026-12-28: "a military holding points in the center of each city. That way there's a reason to be in the city"):
  *Midtown command*, *Old Town garrison*, *Ironworks depot*, one in the middle of every town, in every mode. Bases like all the others (guards,
  flag, soldiers of your own, repairs, coming back, being flown there, counter-attacks, rival commanders), so everything that works with
  `forts()` works with them. That makes 39 bases to take instead of 36.
  - **Worth +10% XP** while you hold one, other bases 5% (`PER_CITY`, `perBase()` in sim/hold.ts). In Red vs Blue and Four-Way War bases give no
    XP boost, but these do: 10% for every player of the team that holds it. The 1.5 times inside the town's limits comes on top. Bots get neither.
  - In the team modes each counts as one base, like the others.
  - **Spread through the middle, no wall round it** (Spencer, 2026-12-29: "should feel like theyr sprawiling through the center not just a square blockade ...
    should have 7 npcs. and should be bigger in general"). About 260 to 290 m across instead of 82. Round the flag a command bunker with a ramp and the
    radio mast, a workshop with docks, huts, a landing pad, each in its own corner; further out containers, barricades and dead tanks between the houses, and on each of the four streets a
    checkpoint: half of the street closed, sandbags, then the other half. Seven soldiers, four of them at the checkpoints. All seven have to be beaten, then
    you stay within 64 m of the flag (`CITY_CORE`).
  - What is solid: `src/world/cityBase.ts` (`OUT` has what differs from town to town). Looks: `src/render/cityBase.ts`, `CITY_LOOK` in render/posts.ts: concrete, sandstone,
    rusty steel. What the world is like: [world](world.md).
  - The town makes room (`Town.post` in the middle, `Town.yard` for all of it): the four blocks round the middle are left out, and Midtown's middle tower stands a block further out.
  - Bots go in and out by the four streets: a crossing inside each (`Town.hubs`), which nobody passes through on the way to somewhere else. Of 144 trips
    in and out, 139 got there within 40 seconds.
  - Why like this: Fortnite put its capture points, a circle with a flag, in the middle of every named place, with a reward and an
    announcement that draws others in (https://dexerto.com/fortnite/how-to-claim-capture-points-in-fortnite-2030069); points work best on spots with
    a tactical meaning and few ways in (https://gamedev.net/blogs/entry/1825626-mechanics-2-choke-and-capture-points).
  - Switch: `cityPosts` (Map and base; next round). A lobby always has them.
- **Towers:** three doors at street level, a lift to the roof, floors with rooms, ramps from floor to floor, and a roof with a railing low enough
  to shoot over, cover, and four crates. Gaps in the railing on two sides (yellow posts) are for jumping off. Gold on the map.
- **The lift** (src/world/lifts.ts, drawn by src/render/lifts.ts): the door with the arrow of light over it leads straight in. Keep driving
  forward: up you go, and out onto the roof on the other side. 4 to 6 seconds from the street, one key, no turn (before: 17 to 32 seconds and
  5 to 8 turns). Drive back towards its door on the way and it stops at the next floor. Everybody has a platform of their own, so there is
  nothing to wait for and nothing to send in a lobby. Shells fly through the cage (`shot: 0`): fast, but in the open. The ramps are the
  covered way, 19 to 47 seconds now, because every floor lies between them.
  Why: Epic's advice for its ascenders is to offer both, a slow protected staircase and a fast exposed ride
  (https://dev.epicgames.com/documentation/fortnite/ascender-device-design-examples-in-fortnite-creative), and to lead the eye with light and
  one colour for what you can use (https://unity.com/blog/level-design-basics): here yellow.
- **Floors:** one for every two ramps (`legs`, `floors` of a Tower; three ramps to the first one if their number is odd). Each has an open side
  and a low one under a ramp, with furniture to hide behind (`GOODS`; pictures in src/render/rooms.ts, `USE` in render/towns.ts says which
  town gets what) and a crate in the corner behind the opening. `crateZ()` is what a crate stands on.
- **Sniping:** from a tower (more than 250 units up) every gun reaches 1.6 times as far (`HIGH_UP` in data/stats.ts), for bots too. The foot
  of the tower is a blind spot.
- **Bots** follow the streets (`streets()`), and now and then one takes the lift up a tower and shoots from the roof for a while (`climbTower()`).
  `upFrom()` finds the way up from any spot on any floor, so a bot that ends up on one doesn't stay there.
- **Code:** src/world/towns.ts (where things stand, what is solid, bots), src/render/towns.ts (looks). Switch: `towns` (Map and base; needs a
  reload). Off gives the old 6 km island.
- **For other code:** `towns`, `towers`, `townAt(x, y, pad)`, `towerAt(x, y)`, `lotAt(x, y)`. `topZ()` over a tower is its roof, `surfZ(x, y, z)` the
  floor below that height, `floorZ(b)` what a shell lies on.
- **Indoors:** `roomAt(x, y, z)` is the tower or shed somebody is in. Insides are drawn apart from the outsides (`inner()` in render/towns.ts) and
  only from within. While you are inside, the outside is left out.
- **Camera:** it never moves by itself (Spencer, 2026-12-25): the arm keeps its length and its side, next to walls and indoors too. What is
  in the way fades out as a whole: a building with its roof, a wall, a platform, indoors a ramp, a floor or a piece of furniture
  (render/clear.ts decides, render/cut.ts leaves it out). Of something very long only the piece around the camera goes, and the shader closes
  the end, so nothing looks hollow. What you stand on stays, and the camera rises over that like over a hill. The old way (the camera comes
  closer, render/arm.ts) is the switch `camPush`, off.
- **Hot spots:** 1.5 times the XP inside a town's limits, twice in the main base, and more bots there. See docs/battle-royale.md.
- **Buildings from every side:** roofs are solid (`pitched()`: rows of tiles, boards under the eaves, a gutter, a ridge; `parapet()`: a wall round a
  flat roof). Walls show whole storeys (`storeys()`, `storeyZ()` in render/facades.ts), so no window is cut off. A block is at least 122 high.
  The roof of a shed rises 26 to its ridge (`HALL_UP`), also for driving on it.
