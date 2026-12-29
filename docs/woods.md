# The woods

Asked for by Spencer (2026-12-29): "a wooded tree biome area, nothing massive. something that has trees with a couple paths between them. and
barely enough space to get through trees."

- **One wood on every island**, in every mode except boot camp, 230 to 380 m across (whatever fits between towns, bases, lakes and roads),
  on grassland, as close to a road as possible. 100 to 230 trees. On the map it is dark green with its trails and the name "The woods".
- **Room between the trunks:** at least 80 (`ROOM` in src/world/woods.ts), about 105 to the nearest neighbour as a rule. A level 1 tank is 48 wide,
  one of level 60 and up 71. So every ordinary tank fits through every gap, with a few steps to spare. Fallen trunks, stumps and rocks keep more.
- **Two trails** cross in a clearing. They keep 164 free of trunks, two big tanks just pass each other. One of the four ends points at the nearest road.
- **Only trunks are solid.** `o.r` of these trees is the trunk, `vs` brings the drawn tree back to its size. `o.low` is where the leaves begin
  (150 and up, the camera is at about 100), `o.wide` how far they reach. Shells pass under the crowns.
- **Camera:** a tree turns to glass only when its stem is in the way, or when the camera is up among its leaves (`stemOrCrown` in render/ghosts.ts).
- **Tanks flatten the birches** (Spencer, 2026-12-29: "yeah try it oout"), the pale thin ones along the edge, 30 to 45 a wood. Pines and oaks stay
  solid. Any tank does it, at walking pace after a quarter of a second, and keeps about 80 to 85% of its speed. Three shots of the first gun fell one too.
  The birch falls to the side, away from other trunks and tanks where it can, in under a second, and lies flat: nobody bumps into it, a stump stays.
  Damage, lobby and coming back after 4 minutes are those of cars (`FRAIL` in src/world/junk.ts, `flatten` in src/sim/junk.ts, docs/houses-and-junk.md);
  the fall is src/sim/timber.ts, each computer works out by itself which way. With the switch `junk` off they are solid again.
- **Bots** drive through it: their berth round a trunk is 30 instead of 80. 42 of 42 crossed it, at 80 to 90% of the speed of open ground.
- **Planted last** in `makeObstacles`, so everything outside stands exactly where it does without the wood. New things in the country should be
  placed before `plantWoods()`; use `woodsAt(x, y, pad)` to stay out of it, `woodsK()` for how deep in it a spot is, `trailD()` for its trails.
- **Cost:** at most about 170,000 triangles in view, the whole picture stays below that of a town.

Why like this: clean trunks at eye level and leaves above the zone you play in keep opponents readable
(https://80.lv/articles/level-design-tips-for-placing-vegetation-in-fast-paced-multiplayer-shooters). Tank players dislike trees that block ways
round (https://forum.warthunder.com/t/way-too-much-trees/125239), so no gap here is a dead end. Fortnite's Wailing Woods was avoided at first for
poor mobility and little loot (https://sportskeeda.com/fortnite/10-fortnite-pois-now-completely-forgotten): here trails, and crates among the trees.

Falling to the side and flat, because War Thunder players hated trees that land on the tank and stay in the picture
(https://forum.warthunder.com/t/can-trees-start-falling-down-under-the-tanks-again-instead-of-on-the-tanks-and-sticking-to-them-for-10-minutes/221130).
A falling tree also gives its tank away, as in World of Tanks (https://worldoftanks.com/en/news/general-news/20-secrets).

Switch: `woods` (Map and base; next round), a rule of the lobby.
