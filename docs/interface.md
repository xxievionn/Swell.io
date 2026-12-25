# The interface

What makes it look like one game, and where to change it. The rules live in `src/styles/pro.css`, which comes after the older sheets
and has the last word; `src/ui/plate.ts` draws the same things on the canvas (wheel, tree, map, small map).

## Rules

- **Light from above.** Every panel has a light top edge, a dark bottom edge and a shadow below it. Three shadows, no others:
  `--sh1` lies on a panel (buttons, rows), `--sh2` floats over the game (panels, plates), `--sh3` floats over a menu (sheets, pop-ups).
  Each is a short dark one plus a long soft one, tinted like the night sky and not black.
- **One material.** Panels are painted steel (`--plate`), a bit clearer in the game (`--plateHud`). Corners are cut (`corner-shape:
bevel`, round where the browser can't).
- **One amber thing per screen.** Yellow is the button that goes on. Green is about your tank, red leaves, everything else is steel.
  What is chosen turns amber.
- **Two typefaces.** Black Ops One (`--big`) for titles and big numbers, Barlow Condensed (`--cond`) for labels and buttons, both in
  `src/assets/fonts`. Sentences are in `--text`.
- **Things that belong together come in together**, once, in a third of a second. Nothing moves for somebody who asked their computer for
  less motion.
- **In the game nothing can be clicked** on a computer. Keys are drawn as keys.
- **Nothing of the game shows through a menu**: map, lists, compass and hints are hidden behind it.

Sizes grow with the window through `--hud` (see `hudK()`); below 560 lines or on a phone the last part of `pro.css` moves things closer
together, and the title screen gets two columns.

## Title screen

Your own tank stands on the island behind the menu (`src/render/hero.ts`). It looks for a place with a view, keeps crates and bots out of
the foreground and moves the camera slowly. The garage changes that tank right away.

## Loading screens

`src/ui/loading.ts` (what they show) and `src/core/loading.ts` (`LOAD.last`, how long: 5 seconds).

- `loadThen(scene, work)`: the screen goes up, then the work is done behind it. For everything you start yourself.
- `cover(scene)`: the world is being built this very moment because word came from the lobby.
- In a lobby the clock of the landing choice decides when the screen lifts, so all friends see the island at the same moment. The host adds
  the 5 seconds to the clock (`loadTime()`), the 20 seconds to choose stay whole.
- Alone, the world waits. In a lobby it can't, so your shield lasts longer.
- The first one is in `index.html` itself: it is there while the rest of the page still downloads. It ends with a click or a key, because a
  browser allows sound only after that.
- Clicks and keys do nothing while one is up. Clicks made by the page itself (`#!royale` after moving to a new version) go through.
- Scripts that test the game skip them, unless they set `window.__loads = 1`. The dev tools have a switch too (`loads`).
- The pictures, `src/assets/loading/*.webp`, are renders of the game with painted strokes on top, 1600x900.

## Music

`src/audio/music.ts` plays `src/assets/music/title.mp3` while nobody sits in a tank. **To change the song, put another mp3 in its place.** It is
part of the page, so keep it small: 96 kb/s, silence at the start and the end cut off. Its volume is Settings, Sound, Music, times
Everything.
