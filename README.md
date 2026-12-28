# TankNite

**Play it: https://xxievionn.github.io/Swell.io/**

A 3D third-person tank shooter that runs in the browser. TypeScript, Three.js and Vite. It builds into one HTML file.

To play together: press **Choose game mode**, pick one, and **Open a lobby**. Friends press **Find lobbies** and see it in the public list, or type the 5-letter code of a private one. They can come before the match starts and while it runs. A lobby holds 16 players and up to four parties of four.

## Run it on your computer
1. Install Node.js (the LTS version) from nodejs.org.
2. In this folder: `npm install`
3. `npm run dev`, then open the address it prints. The page refreshes by itself when you change a file.
4. `npm run build` makes the finished game: `dist/index.html`. That one file is the whole game.

`npx tsc` checks the code for mistakes without building.

## Where things are
| Folder | What's in it |
|---|---|
| `src/data` | Guns, stats, crates: the numbers to tweak for balance (`guns.ts`, `stats.ts`, `world.ts`) |
| `src/data/cosmetics.ts`, `src/render/skins.ts`, `src/ui/garage.ts` | Tank looks: the lists and saving, the 3D parts, and the garage menu. To add a hat, add its name to `HATS` and its shapes to `DEFS` |
| `src/data/unlocks.ts`, `src/render/extras.ts`, `src/render/patterns.ts`, `src/render/party.ts` | What the medals of the silly stats unlock for the garage, one line each with the stat and the medal it takes: tank bodies (prestiges only, the last one at 100), barrels, emblems, hats and things on the back or the aerial, paint patterns, driving trails and kill effects. Free from the start are the colors, country flags, the star, the traffic cone and the yarmulke. Looks are saved by number, so new ones go to the end of their list |
| `src/sim` | The rules: movement, shooting, damage, bots, base guards |
| `src/world` | The island: ground, biomes, bridges, base, day and night |
| `src/render` | Drawing with Three.js: tanks, camera, effects, the drone-camera look |
| `src/ui` | Menus, HUD, gun tree, minimap, settings, lobby screens |
| `src/input` | Keyboard, mouse, touch, controller, aiming |
| `src/audio` | All sounds (made in code, no sound files) |
| `src/net` | Playing with friends |
| `src/core` | Shared state, settings, version number and "What's new" |
| `tests`, `tools` | Automatic checks and the release script |

## How lobbies work
- Every player's own computer runs their tank and shells. If you hit something on your screen, it's a hit.
- One player is the host. Their computer also runs the bots, guards and crates. If they leave, another player's computer takes over.
- The map isn't sent. Everyone builds it from the same number, and a fingerprint is compared to be sure they match.
- Positions go out 20 times a second and each message is complete, so a lost one doesn't matter. Damage and kills are repeated until everyone confirms them.
- Two kinds of connection: `net/claudeRoom.ts` for the claude.ai page, `net/direct.ts` (WebRTC through PeerJS) for the downloaded file.
- When you change what is sent, raise `PROTO` in `net/core.ts`, so old and new versions refuse to mix.

## Releasing a version
1. Raise `VER` in `src/core/version.ts` and add a row to `NEWS`.
2. Write the notes: `python3 tools/changelog.py 0.47 "Title" < notes.txt`
3. `tools/release.sh`
4. `tools/pages-push.sh` puts it online: the source goes to `main`, the finished game to `gh-pages`, and GitHub shows that at the link above.
