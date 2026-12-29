# Ravines

Spencer, 2026-12-29: "make ravines way less common and like 4 times as long and wide i want them to feel substanstial".

- **Nine on every island** instead of about 217 (`BIGR` in src/world/ravines.ts), 300 to 580 m long and 48 to 72 m wide in the middle (before: 75 to
  150 and 12 to 18). They run out to a point at both ends and are nearly as deep as they are wide. At least 420 m apart, never across a road, not
  near towns, bases, lakes or the shore, and not in a wood.
- **Two to four bridges each**, about one every 130 m, 23 m wide, in the way of their land, on legs that reach the bottom (`legs` in
  src/render/bridges.ts).
- **You can't drive in.** The map itself knows nothing of the depth (`groundZ` is the height of the rim), `ravDip` says how far down it is. A tank
  that falls towards one is led to the edge from 42 m up. Shells do fall in, down to the bottom or into the wall, dirt and smoke too (`bottomZ`).
- **Bots** see one coming and go to the bridge, or round the end, whichever is shorter on the way to where they want to be (`overRavine`, called by
  `steer`). 236 of 236 got to the other side, in 6 to 17 seconds.
- The walls are bare rock in layers, drawn by src/render/ground.ts. At the bottom water in the jungle and by the beach, ice in the snow, earth in the
  grassland.

The small maps of older settings keep the old ones. Switch: `bigRavines` (next round), a rule of the lobby.
