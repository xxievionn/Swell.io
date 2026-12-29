# Shapes on the map

Spencer, 2026-12-29: "can we make citys, bases, forests etc have a more natural shape on a map theyre all circles and it feels off". Switch: `wildEdges`
(next island), a rule of the lobby, because the island is built from its number on every machine.

- **How** (src/world/outline.ts): an edge is a list of 128 numbers, how far it lies from the middle in every direction, as a share of the furthest point
  (`makeRim`). Two or three long waves with random heights make it lopsided, with arms and bays, short ones make it uneven. That is the usual trick for
  islands and lakes too: a circle whose radius is noise. `reach` gives the edge in one direction, `beyondRim` the true distance to it.
- **Cities:** `t.rim`, furthest point 700 m, no bay closer to the middle than half of that. The ground they cover is what it was, 0.8 to 1.07 times.
  Only blocks, houses and crossings that fit inside are built, so streets end where the city ends; a crossing no street leads to is left out
  (`joined`), and every other one can be reached from every other. Towers move in as far as the edge asks. `townAt`, `townEdge`, roads, level ground, paving,
  sound and the marks on the map all follow the same edge. `t.r` is only a circle round all of it.
- **Bases:** walls stay square, that is how you find the gate. Round them the earth is worn bare in an uneven patch (`yard`, `yardAt`): on the map, in the
  painted ground (`bareAt`) and for the grass. Their signs on the map are shields, no longer discs.
- **Woods:** five waves instead of three small ones. A place is looked for with the shape already known (`site`), so an arm can fill the bay beside a city.
- **Lakes:** the same waves as before, about twice as high.
- The main base keeps its square walls. Its red ground had an uneven edge already.

Checked on 18 islands: no house in a road or outside its city, no crossing without a way, 4 woods, 56 lakes, 4 to 9 towers a city. An island takes 1.4 to 2.9 seconds.
