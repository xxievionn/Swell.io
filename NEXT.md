# Where the work stopped (Dec 24, 02:41 Pacific)

Live everywhere: **v0.99**. This branch holds the unfinished **v1.0**. Nothing here is live yet.

## v1.0: written, not released
- **Homing guns** (Hornet, Killer Bees, Vampire Bat, Wasp Queen, Stinger Lance): wide spray, weak pull, best from 20 to 60 m, 60 % damage closer in, 55 % further out (`src/sim/steer.ts`, switch `softHome`).
- **Every gun levelled** with a damage factor per gun (`FAIR` in `src/data/guns.ts`, switch `fairGuns`). Measured in fixed tests (`tools/bench/arena.js`, `solve.py`): scores at stage 3 went from 71–158 % of the middle gun to 90–116 %.
- **Ricochets** (Soap Opera, Rubber Duck) kick off walls, rocks and the ground towards the nearest enemy (`src/sim/ricochet.ts`, switch `luckyBounce`).
- **Open games list** rewritten to use ordinary connection invitations (`src/net/open.ts`). Works in local tests; still has to be checked on the live page.

Still to do before release: smoke test, lobby tests, a long match, version number `1.0`, changelog, then check the open games list live.
Known: in duels between bots, long-range guns (Lance, Freeze Ray, Lighthouse) win most and Killer Bees nearly never, because bots back off out of the bees' range.

## Then, in this order
1. **Fortresses you own**: 5 guards each that come back slower, and a layout that makes sense as your base.
2. **New map with hills and lakes** for all game modes. FPS has to stay solid.
3. **Battle royale**: 100 bots, shrinking storm, last tank standing.
4. Go on with the test and update loop.

Waiting for the owner: the Firebase config for online accounts (switched off until then), and whether he wants original music.
