# Ravines

Spencer, 2026-12-29: "make ravines way less common and like 4 times as long and wide i want them to feel substanstial".

- **Eight on every island** (rarely seven) instead of about 217 (`BIGR` in src/world/ravines.ts), 48 to 72 m wide in the middle (before: 12 to 18).
  They run out to a point at both ends and are nearly as deep as they are wide. At least 420 m apart, never across a road, not near towns, bases,
  lakes or the shore, and not in a wood.
- **600 to 1200 m long.** Spencer, the same day, about the first version of 300 to 580 m: "make ravives longer but width is good, maybe twice as
  long". Ones this long hardly ever find room in a random line, so each one feels its way: at every step it bends to where there is room.
- **Five to nine bridges each**, about one every 130 m, 23 m wide, in the way of their land, on legs that reach the bottom (`legs` in
  src/render/bridges.ts).
- **Tall invisible walls** (`wallOff`, switch `ravWalls`, a rule of the lobby). Spencer: "bridges teleport you when you attempt to drive off judt
  make the edges of all raveives have tall ivisible walls so you cant go in at all and make the sure they go parralell with the bridges so its
  crossable". Before, only the ravine pushed: whoever left a bridge sideways was slid to the far edge, up to 54 m along in a moment, or 165 m at
  high speed. Now walls 42 m high (a jump is 7.5) stand along both edges and on along both railings, right to the ends of the bridge. Whoever still
  gets in from above, under a parachute, is led to the nearest way out, the edge or a bridge. This is what other games do with invisible clip walls
  beside railings: https://developer.valvesoftware.com/wiki/L4D_Level_Design/Clip_Brushes
  Measured on 130 bridges of three islands, small tanks, and the biggest on a fourth: sideways, jumping and at three times the speed nobody left one,
  nobody got in from the edge, and 1840 of 1840 crossings worked.
- **Bridges break** (src/sim/spans.ts, switch `breakBridges`, a rule of the lobby). Spencer: "ohh make the bridges destructable", and about being cut
  off by it: "no thats fine if they get stuck thats a skill issue", so nothing keeps the last one standing. 300 health (`SPAN_HP`), no health bar: 27
  seconds of the first gun, 2.5 of a King Crab. The deck breaks up and falls, a stub stays at each bank. Whoever stands on it is thrown to the nearer
  bank and lands like after a fall to the bottom: 22 to 47% of the health is left in tests, never nothing, and a parachute helps. It stands again after
  four minutes, once nobody is near. A broken one is a gap on the map. Every machine in a lobby hears about it with the other broken things
  (docs/houses-and-junk.md), no packet of its own. Bots look for the next bridge or go round: with every second one broken, 121 of 121 got across.
- **You can't drive in.** The map itself knows nothing of the depth (`groundZ` is the height of the rim), `ravDip` says how far down it is. A tank
  that falls towards one is led to the edge from 42 m up. Shells do fall in, down to the bottom or into the wall, dirt and smoke too (`bottomZ`).
- **Bots** see one coming and go to the bridge, or round the end, whichever is shorter on the way to where they want to be (`overRavine`, called by
  `steer`). 185 of 185 got to the other side, in 6 to 15 seconds.
- The walls are bare rock in layers, drawn by src/render/ground.ts. At the bottom water in the jungle and by the beach, ice in the snow, earth in the
  grassland.

The small maps of older settings keep the old ones. Switch: `bigRavines` (next round), a rule of the lobby.
