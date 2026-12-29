# Abandoned houses, trash, and things that break

Spencer, 2026-12-29: abandoned houses with enough variety that nobody feels they see the same one twice, trash in the cities, and things that can be destroyed, like trash cans and abandoned cars.

## Houses (`src/world/homes.ts`, `src/render/homes.ts`)

- About 50 to 65 an island, alone or two to four together, two out of three beside a road. Only on level, dry ground, away from bases, towns, lakes, ravines, bridges and the wood. Not in Boot camp.
- The land decides what one is built of (adobe, planks, logs, brick, barn boards, painted boards, stone). Drawn for each: paint, size, one or two floors, shed, chimney, windows, how far walls and roof have fallen down, yard. Neighbours are usually built of something else.
- About half are ruins you can drive into (`open`): every hole is 132 wide, the biggest ordinary tank is 71. The rest is boarded up and solid.
- Walls are ordinary walls of kind `home`, `post` = 5000 + number. They are drawn and streamed like the outposts (`buildPost`).
- When the camera is behind a wall, a whole side goes, and the roof with it (`homeSides` in `src/render/clear.ts`). A shut house goes completely.
- Bots drive round a house, and out of one through the nearest hole (`pastHome`). Crates never lie inside.

## Things that break (`src/world/junk.ts`, `src/sim/junk.ts`, models in `src/world/litter.ts`)

| | heavy: cars, vans, jeeps, dumpsters, carts ... | light: trash cans, boxes, cones, benches, fences ... |
|---|---|---|
| in the way | yes, cover until it is gone | no |
| takes | 14 to 84 damage (`TOUGH`; the first gun does 7 a shot), shells, blasts, ramming | any tank, shell or blast |
| afterwards | scrap that nobody bumps into | lies where it flew, or is squashed |
| in a lobby | the same for everybody | each computer by itself, nothing is sent |
| comes back | after 4 minutes, with nobody within 400 m | after 4 minutes, out of sight |

- No XP for it, and a burning car hurts nobody: both would change the balance.
- `markJunk()` numbers the heavy things and has to be the last step of `makeObstacles()`. The number is the place in `heavies`, the same on every computer, because everybody builds the same island.
- In a lobby: damage goes out as event `JUNK` (number, points). Everybody counts down. The host sends which ones are gone, 128 a packet in turns (`putJunk`), and that has the last word. Late joiners get it the same way. PROTO 22.
- All trees break the same way, but they fall instead of blowing up and have the health of a tank; a tank just drives over the thin ones: `TIMBER`, `toughness`, `FRAIL`, `src/sim/timber.ts`, docs/woods.md.
- Something new that breaks: a line in `TOUGH` and one in `MADE`, and `rock: true`.
- City trash: `litterTown()` in `src/world/towns.ts`, along the walls of the streets, never in front of a door you can drive through.

Switches: `oldHomes`, `junk`.

## Where the ideas come from

- What is small and doesn't matter is worked out on each player's computer, what matters by the server: [Source engine](https://developer.valvesoftware.com/wiki/Physics_Entities_on_Server_%26_Client). Send only what changed: [Tiny Tanks](https://www.indiedb.com/news/tiny-tanks-online-multiplayer-how-we-enable-hundreds-of-debris-over-network).
- Variety from few parts, with paint, wear and rubble on top: [80 Level](https://80.lv/articles/mastering-modular-procedural-techniques-for-old-west-town-in-ue5).

## Tests

`/mnt/project-files/swell/houses-and-junk/`: `look.py` (pictures), `logic.js` (shooting, ramming, coming back), `bots.js`, `cost.js`, `lobby.py` (three players).

## Close combat (2026-12-29)

Spencer: "melee attacks stuggling to hit destructable objects". Claws, blades and saws never counted against trees, cars and dumpsters at all, nor
against light things: only shells that fly were checked, and ramming. Now every blow hits whatever breakable stands between the tank and its blade,
once each (`chop` in src/sim/junk.ts), and knocks light things over. King Crab, Thermidor, Hermit and Weed Whacker break all 23 kinds: trees in 1 to
2.5 seconds, cars and dumpsters in up to 1. Nothing that breaks has a health bar.
