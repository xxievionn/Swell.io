# Extra detail, and what belongs where

## The PS2 look

Asked for by Spencer (2026-12-29): the game has "a ps2 crt vibe", lean "just a bit more" into it. They saw pictures first and chose textures, shine and TV
moments; a stronger glow and CRT dots were not chosen, because both touch the camera filter during play, which is perfect as it is.

- **Textures** (`oldTex`, src/render/retro.ts): the paint, land and soil pictures are made 64 dots wide instead of 512, the walls of the towns 256 instead of
  1024, in few steps of colour. The graphics card smooths them, so they look soft, not blocky: a PS2 had bilinear smoothing, the hard squares are
  PS1. Signs, shop windows and posters (facades.ts) stay sharp, you have to be able to read them. `DIRT` in style.ts paints in grime and shade;
  not on leaves, less on tanks, because their colour says whose they are.
- **Shine** (`shine`, `SHINE` in style.ts): a band in the colour of the sky slides over tanks and metal. That is how PS2 games did it, for example SWAT
  (xania.org/201003/swat-ps2-renderer). Tinted with sky and paint, never plain white (see "The glow at night").
- **TV** (`tv`, src/ui/tv.ts): the picture switches on when a match starts, static when you watch somebody else. Layers of the page, not part of the
  filter. At most one burst of static in 0.6 s, none with less motion asked for or without the camera filter.

Not wanted: a coarser picture, colour bands over everything, wobbling models.

## The switch

`fine` in the settings ("Extra detail"). `fineOn()` in src/render/fine.ts decides once, when the page loads: the setting, the painted look, fast
drawing, a real graphics card and no phone. `fineNow()` is also false while automatic quality has lowered the picture, so everything that moves
stops and the shadows go back from 4096 to 2048. Switching it off gives exactly the picture from before.

| What                                                                           | Where                                                                     |
| ------------------------------------------------------------------------------ | ------------------------------------------------------------------------- |
| Flowers, ferns, twigs, shells, a second lawn close by                          | src/render/cover.ts                                                       |
| Finer surfaces up close (`art.w` in the shaders)                               | src/render/style.ts                                                       |
| Shops, signs, awnings, balconies, pipes, roofs                                 | src/render/facades.ts                                                     |
| Cobbles, asphalt, kerbs, lamps and washing over the streets                    | src/render/paving.ts                                                      |
| Walls you can look into: windows, bricks, tiles with a depth of their own      | src/render/walls.ts                                                       |
| Soft shade in corners, a faint glow around bright things                       | src/render/soft.ts, softGlsl.ts                                           |
| Birds, butterflies, fireflies, leaves, snow, chimney smoke                     | src/render/life.ts                                                        |
| Sparks, splinters, shell cases, smoke at the muzzle                            | src/render/sparks.ts, `whiff` in src/render/puffs.ts                      |
| Fire, smoke, muzzle flashes, splash hits, dust, the glow when you make a level | src/render/fumes.ts                                                       |
| Tanks, soldiers and helicopters that stand out at night, in their own colours  | `glow()` and `NIGHTGLOW` in src/render/style.ts                           |
| Lakes and the sea mirror what stands around them                               | src/render/mirror.ts, used by lakes.ts and the sea in src/world/assets.ts |
| Haze that glows towards the sun, beams between trees and houses                | `sunlight` in src/render/soft.ts, softGlsl.ts                             |

Everything in the air is written down once and moved on the graphics card, by a clock in seconds, so it looks the same at any frame rate.

## Rules that keep the picture steady

- **No two faces in one plane.** Where they share one, the graphics card picks another winner in every picture: that was the flicker along the
  edges of buildings up to v0.118. `apart()` in render/posts.ts and the `box` of render/facades.ts make every piece a hair larger than the one
  before. In render/towns.ts, keep pieces at least 0.3 apart by hand.
- **The shadow map moves by whole dots** (`sunOver()` in render/camera.ts) and its light turns in small steps, or edges of shadows crawl.
- **Fine patterns fade with distance.** Next to a big calm surface, not on it: walls, roofs and rooms use the calm strokes (`CALMPAINT`,
  `indoorPaint()` in render/style.ts), things you pick up or shoot at use the strong ones.

- **See-through copies are drawn last** (render/ghosts.ts). They also write how near they are, so smoke or sparks drawn after them were cut off
  along the outline of something you can hardly see. A new effect needs a `renderOrder` below 8.
- **The water mirrors the picture before this one.** It can only show what was in that picture; what isn't there becomes the colour of the sky.

## The display while you play

src/ui/signs.ts draws the call-outs, the red blade on the side you were hit from, and says how big the display is: `hudK()` is 1 up to 1080
lines and grows to 1.5 (`zoom` in src/styles/art.css). Places measured in window dots have to be divided by it.

## What belongs where

src/world/belongs.ts. The land alone isn't enough: a "beach" land reaches far inland, and towns, roads and bases lie in any land.

- Starfish, barrels and chests (`lootOf`): only on open, level sand less than 720 from the sea. Everywhere else in the sands lie crates, drums and
  supply boxes. The shipwreck keeps its barrels and chests. The host decides and sends the look along, so guests see the same.
- Umbrellas, towels, rowing boats, nets, surfboards, sandcastles, shells, driftwood, sea stacks (`belongs`): close to the sea.
- Igloos, wells, carts, guns and the like only on level ground. Snowmen, ice and cacti only where their land is clearly their own.
- Shipwreck, lighthouse, coastal battery and landing craft stand by the sea, the submarine not far from it (`sea` and `faces` in
  src/world/sights.ts). The sands further in have stone temples instead of shipwrecks: still 36 bases.
- Trees in a town are the ones of the land around it. No item lies on a slope steeper than 0.45.
- The upgrade wheel, the class tree and the gun cards use `hudK()` as well: nothing you read has a fixed size in pixels.

## Haze, sky and water agree

`sky.ts` paints the sunset; `style.ts` (what stands far away) and `mirror.ts` (water where the last picture has no answer) repeat the same steps of colour. Change one and change all three, or towers and lakes get hard edges against the sky at dusk.

## The glow at night

From dusk on, whatever is alive gets a little light of its own (setting "Night vision glow"), so that you can find it in the dark. Until v0.121 that
was one flat grey laid over everything: a dark gun turned light grey, red turned pink, and under a headlight it all went white. Now `emissive` of the
painted materials holds three numbers and no colour (the flash of a hit, the glow, the old grey glow), and the shader makes the glow from the paint
itself: a little brighter towards the sky, more for dark paint, a cool rim, and none where a lamp shines already. Always set it with `glow()`. Never
add plain white or grey light to a tank, it takes the colour out. The camera filter has nothing to do with it and stays as it is.
Switch: `paintGlow`.
