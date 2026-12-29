# The woods

Asked for by Spencer (2026-12-29): "a wooded tree biome area, nothing massive. something that has trees with a couple paths between them. and
barely enough space to get through trees."

- **Four or so on every island** (Spencer, 2026-12-29: "2 times bigger", "a few more" in different lands, no label on the map, not by the beach or in
  the desert): grassland, jungle and snow each get at least one. 440 to 660 m across, 300 to 900 trees each (before: one, 230 to 380 m). At least 300 m
  apart (`SIZES`, `APART`, `SHORE` in src/world/woods.ts), kept clear of towns, bases and the big ravines. Roads and lakes may cross one. In every mode
  except boot camp. On the map they are darker than their land, with their trails.
- **More crates in them**: about a third more to the square meter than in the open (`LURE`), in every mode with crates, so it pays to go in. Wailing
  Woods had the opposite problem (https://foreverfortnite.com/2018/08/14/fortnite-drop-wailing-woods-chests).
- **Trees of their land** (`GROWS`): pines, oaks and birches; kapoks and tall palms; pines and birches with snow on them.
- **Room between the trunks:** at least 80 (`ROOM` in src/world/woods.ts), about 105 to the nearest neighbour as a rule. A level 1 tank is 48 wide,
  one of level 60 and up 71. So every ordinary tank fits through every gap, with a few steps to spare. Fallen trunks, stumps and rocks keep more.
- **Two trails** cross in a clearing, a third goes round between them. They keep 164 free of trunks, two big tanks just pass each other.
- **Only trunks are solid.** `o.r` of these trees is the trunk, `vs` brings the drawn tree back to its size. `o.low` is where the leaves begin
  (150 and up, the camera is at about 100), `o.wide` how far they reach. Shells pass under the crowns.
- **Camera:** a tree turns to glass only when its stem is in the way, or when the camera is up among its leaves (`stemOrCrown` in render/ghosts.ts).
- **Every tree can be destroyed**, everywhere on the island (Spencer, 2026-12-29: "give all trees the destructable propertys but also give them health
  similar to a tank"). 100 to 200 health by size (`toughness` in src/world/junk.ts), as much as a tank of level 1 to 33: 17 to 27 shots of the first
  gun. No health bar shows (Spencer: "dont show destructable
  objects health bars"). Close combat counts too, see docs/houses-and-junk.md.
- **Tanks flatten the thin ones** (Spencer, 2026-12-29: "yeah try it oout"; `FRAIL`: birches, young palms) at walking pace after a quarter of a second,
  and keep about 80 to 85% of their speed. They have to shoot the big ones.
  A tree falls to the side, away from other trunks and tanks where it can, big ones slower, and lies flat: nobody bumps into it, a stump stays. It hurts
  nobody and gives no XP. Damage, lobby and coming back after 4 minutes are those of cars (docs/houses-and-junk.md); the fall is src/sim/timber.ts, each
  computer works out by itself which way. With the switch `junk` off they are solid again. Cacti and bamboo are not trees and stay.
- **Bots** drive through it: their berth round a trunk is 30 instead of 80. 45 of 47 crossed one, the other two were held up by something else.
- **Planted last** in `makeObstacles`, so everything outside stands exactly where it does without the wood. New things in the country should be
  placed before `plantWoods()`; use `woodsAt(x, y, pad)` to stay out of it, `woodsK()` for how deep in it a spot is, `trailD()` for its trails.
- **Cost:** at most about 211,000 triangles in view, the whole picture stays below that of a town.

Why like this: clean trunks at eye level and leaves above the zone you play in keep opponents readable
(https://80.lv/articles/level-design-tips-for-placing-vegetation-in-fast-paced-multiplayer-shooters). Tank players dislike trees that block ways
round (https://forum.warthunder.com/t/way-too-much-trees/125239), so no gap here is a dead end. Fortnite's Wailing Woods was avoided at first for
poor mobility and little loot (https://sportskeeda.com/fortnite/10-fortnite-pois-now-completely-forgotten): here trails, and crates among the trees.

Falling to the side and flat, because War Thunder players hated trees that land on the tank and stay in the picture
(https://forum.warthunder.com/t/can-trees-start-falling-down-under-the-tanks-again-instead-of-on-the-tanks-and-sticking-to-them-for-10-minutes/221130).
A falling tree also gives its tank away, as in World of Tanks (https://worldoftanks.com/en/news/general-news/20-secrets).

Switch: `woods` (Map and base; next round), a rule of the lobby.
