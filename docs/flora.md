# Trees and bushes in more than one shape

Asked for in December 2026: "can you make a variety of trees and bushes so that it's less repetitive?"

Every kind of plant had one model. src/world/flora.ts adds one to five more shapes to each: elm, poplar, maple, blossom and a double crown beside the
oak; larch and old fir in the woods; barrel cactus, prickly pear and so on. `FLORA` holds the kind, its shapes and how often each comes up.

- A shape keeps the kind, the radius, the trunk and roughly the height of the plant it replaces. Driving, hiding and shooting are the same with every
  shape, and nothing has to be sent.
- Which shape stands where follows from the spot alone (`lot`), after everything has been placed (`varyFlora` in `makeObstacles`). It takes no luck from
  the island's seed, so the island is the same with and without it. A shape that already stands in the same 900 units comes up a quarter as often.
- Each shape is one more batch to draw, only where it is in view. Keep a new one near 2000 triangles or less.
- Birches are made in woodland.ts, because they can fall over.

Switch: `flora`.
