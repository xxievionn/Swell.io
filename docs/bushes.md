# Bushes

Everything with the role `hide` (hedges, ferns, scrub, snow drifts, camouflage nets ...). Until v1.0 a bush was up to 165 in radius, room for
three tanks. Whoever sat in one had no name tag or health bar, the crosshair didn't range on them, and other players saw only leaves until they fired.

- **Smaller**: 0.55 of the old size (`BUSH` in src/world/obstacles.ts), radius 50 to 91. They are planted at the old size and cut back at the end of
  `makeObstacles`, so everything else on the island stands where it did.
- **Players see in**: a bush turns to glass as soon as another tank is inside (`seeInto` in src/render/ghosts.ts, the nearest ten), like foliage near
  your own tank does. Name, health bar, crosshair and aim assist work as in the open.
- **What a bush still does**: bots, guards and the helicopter lose sight of you beyond 170 until you fire (`hidden` in src/world/cover.ts), and you are off
  everybody's map (`offMap`).
- Copies made of glass stand at `o.gz`, the height of the thing they stand for. Before, on a hill, they were drawn down at sea level.

Switch: `softBush`, a rule of the lobby.

## Patches of grass

Tall grass, dune grass and dry grass (`GRASS` in src/world/obstacles.ts) are at most 50 wide, a level 1 tank is about 60 by 50. They used to be up to 280
wide (153 after the bushes were cut back). At that size they can't hide a tank, so they are decoration now (`state.decor`): they count as no hiding place
for bots, guards, the helicopter or the map, and never turn to glass around a tank. Planted at the old size and cut back afterwards like the bushes, so
the island stays the same. Fern beds are bushes. The short lawn is something else (src/render/cover.ts).

Switch: `smallGrass`, a rule of the lobby.
