# Extra detail, and what belongs where

## The switch
`fine` in the settings ("Extra detail"). `fineOn()` in src/render/fine.ts decides once, when the page loads: the setting, the painted look, fast
drawing, a real graphics card and no phone. `fineNow()` is also false while automatic quality has lowered the picture, so everything that moves
stops and the shadows go back from 4096 to 2048. Switching it off gives exactly the picture from before.

| What | Where |
| --- | --- |
| Flowers, ferns, twigs, shells, a second lawn close by | src/render/cover.ts |
| Finer surfaces up close (`art.w` in the shaders) | src/render/style.ts |
| Shops, signs, awnings, balconies, pipes, roofs | src/render/facades.ts |
| Cobbles, asphalt, kerbs, lamps and washing over the streets | src/render/paving.ts |
| Birds, butterflies, fireflies, leaves, snow, chimney smoke | src/render/life.ts |
| Sparks, splinters, shell cases, smoke at the muzzle | src/render/sparks.ts, `whiff` in src/render/puffs.ts |

Everything in the air is written down once and moved on the graphics card, by a clock in seconds, so it looks the same at any frame rate.

## What belongs where
src/world/belongs.ts. The land alone isn't enough: a "beach" land reaches far inland, and towns, roads and bases lie in any land.

- Starfish, barrels and chests (`lootOf`): only on open, level sand less than 720 from the sea. Everywhere else in the sands lie crates, drums and
  supply boxes. The shipwreck keeps its barrels and chests. The host decides and sends the look along, so guests see the same.
- Umbrellas, towels, rowing boats, nets, surfboards, sandcastles, shells, driftwood, sea stacks (`belongs`): close to the sea.
- Igloos, wells, carts, guns and the like only on level ground. Snowmen, ice and cacti only where their land is clearly their own.
- Shipwreck, lighthouse, coastal battery and landing craft stand by the sea, the submarine not far from it (`sea` and `faces` in
  src/world/sights.ts). The sands further in have stone temples instead of shipwrecks: still 36 bases.
- Trees in a town are the ones of the land around it. No item lies on a slope steeper than 0.45.
