# The ground: patches and small things

Asked for in December 2026: "more variety of textures for the ground to make it feel less empty", more tiny shrubs, grass and rocks without a hit box.

**What was wrong**: every land had one pattern in one colour, and one shape of grass and one of pebble spread evenly over it. Other games decide
first what kind of ground a spot is, and then let both the texture and the plants follow from that (the placement in Horizon Zero Dawn, the clumps of
grass in Ghost of Tsushima). So there is now one answer to that question:

- `bareAt` and `dryAt` in src/world/soil.ts: how worn and how dry a spot is. The same for everybody, nothing is sent. None of it in the wood (woods.ts).
- The painted ground (`SOIL` in src/render/style.ts, corners filled in src/render/ground.ts) changes with it: earth with gravel, leaf mould, cracked
  clay, frozen earth; clover, straw, moss, bluish snow. It multiplies the colour of the land, so other tints of the ground still show.
- src/render/cover.ts: gravel and stones gather on bare spots and grass thins out there; seed heads where it is dry, broad leaves where it is lush.
  New kinds: shrubs, dry brush, gravel, faceted stones, seed grass, broad leaves, mushrooms, small cacti, snow heaps, ice.

Rules: only for the eye, no hit box. Nothing higher than 30 or wider than a tank (about 50), so nobody can hide behind it. Nothing in towns, bases, water
or on roads (`canGrow`). A kind that has no piece around you isn't drawn. Plants bend under your tank, stones don't.

With "Extra detail" off there are fewer shrubs and stones and no small extras, but the patches stay. Without a graphics card nothing changes. Switch: `soil`.

## What lies about

Also December 2026: more small things such as the sticks, each in the land it fits. Shapes in src/render/bits.ts, places in src/render/cover.ts.

- Desert: bull skulls and ribs, both rare. Beach: shells, sand dollars, coconuts, and weed along the waterline. Grassland and jungle: forked branches, pieces
  of trunk, fallen leaves, cones. More of it in the wood. Snow gets nothing new. No starfish: those are the ones you can collect.
- Tumbleweeds (src/render/tumble.ts): up to nine roll over the desert around the camera, with a wind that turns slowly. They bounce off rocks and walls, and a
  tank knocks them away. Every machine rolls its own. They need "Extra detail".

The same rules hold: no hit box, nothing to hide behind. Switch: `bits`.
