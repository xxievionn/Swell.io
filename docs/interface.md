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

Your own tank stands on the island behind the menu (`src/render/hero.ts`). It looks for a place with a view and moves the camera slowly.
**Nothing may stand between the camera and the tank** (Spencer, 2026-12-25): `inFront` checks the whole picture in front of the tank, over the whole swing
of the camera, for rocks, bushes, what lies about and depot crates before it picks a place. While the menu is open `keepOut` clears crates that come up there
and leads tanks and soldiers around, and the grass there lies flat (`coverTick`). The garage changes that tank right away. It is always dusk there (`DUSK`), with one dim lamp on
the tank (`heroLamp`): a cone from above, the rest of the island stays dark.

Asked for by Spencer (2026-12-25): it looks like damaged footage of a military drone. `src/render/tape.ts` draws the finished picture a second
time, as a worn-out tape would show it: lines that shiver, colours that smear and come late, a crease that wanders up, a torn foot, and every 4 to
9 seconds a skip. For a moment the picture hangs, falls into strips, and jumps on; the name of the game jumps along (`body.skip`). The marks of the
camera (clock, heading, grid, a box round the tank) are real numbers. Less motion asked for: no skips.

**The camera look in the game itself is a different one (`VHS` in engine.ts). Spencer: it is perfect, don't change it.** `present()` in frame.ts keeps
the two apart.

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
- The pictures, `src/assets/loading/*.webp`, are real screenshots, 2560x1440, that went through the same kind of tape as the title screen.
  `tools/loadpics.py` puts in what stands still (colours, the boxes round tanks), `styles/loading.css` lays what moves on top: skips, grain, the
  crease, the clock. All of that is transform and opacity in steps, so it runs on while the machine is busy building the island.
- New pictures: take screenshots without the display, name them like the old ones, put the boxes where the tanks are (`MARKS`). Your own tank
  belongs on the left, the text is on the right.

## Music

`src/audio/music.ts` plays `src/assets/music/title.mp3` while nobody sits in a tank. **To change the song, put another mp3 in its place.** It is
part of the page, so keep it small: 96 kb/s, silence at the start and the end cut off. Its volume is Settings, Sound, Music, times
Everything.
