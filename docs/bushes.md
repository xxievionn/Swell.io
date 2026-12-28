# Bushes

Everything with the role `hide` (hedges, tall grass, ferns, scrub, snow drifts, camouflage nets ...). Until v1.0 a bush was up to 165 in radius, room for
three tanks. Whoever sat in one had no name tag or health bar, the crosshair didn't range on them, and other players saw only leaves until they fired.

- **Smaller**: 0.55 of the old size (`BUSH` in src/world/obstacles.ts), radius 50 to 91. They are planted at the old size and cut back at the end of
  `makeObstacles`, so everything else on the island stands where it did.
- **Players see in**: a bush turns to glass as soon as another tank is inside (`seeInto` in src/render/ghosts.ts, the nearest ten), like foliage near
  your own tank does. Name, health bar, crosshair and aim assist work as in the open.
- **What a bush still does**: bots, guards and the helicopter lose sight of you beyond 170 until you fire (`hidden` in src/world/cover.ts), and you are off
  everybody's map (`offMap`).
- Copies made of glass stand at `o.gz`, the height of the thing they stand for. Before, on a hill, they were drawn down at sea level.

Switch: `softBush`, a rule of the lobby.
