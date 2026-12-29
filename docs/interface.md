# The interface

What makes it look like one game, and where to change it. The rules live in `src/styles/pro.css`, which comes after the older sheets
and has the last word; `src/ui/plate.ts` draws the same things on the canvas (wheel, tree, map, small map).

## Rules

Spencer (2026-12-25): "still looks just a bit too cartoony", make it more professional. That took out paint strokes, glossy bevels, stencil
letters, outlined text, rainbow tiles and anything that bounces. Keep them out.

- **One material: flat dark glass.** `--plate` for panels, a clearer `--plateHud` in the game, a thin light line round it (`--edge1`), corners of 2 px
  (`--cut`). Three soft shadows, no others: `--sh1` lies on a panel, `--sh2` floats over the game, `--sh3` floats over a menu.
- **One accent.** Amber (`--acc`) is the one button that goes on, what is chosen (`--on`, with a line along the bottom) and your own tank.
  Red leaves. Everything else is grey (`--key`, text `--ink1`, `--ink2`, `--ink3`). Colours that mean something (kinds of guns, upgrades) are a thin line
  or a hint of colour, never a filled tile.
- **One typeface for everything short**: Barlow Condensed, titles in capitals (`--big`), labels and buttons (`--cond`). Sentences are Inter (`--text`).
  The stencil letters (`--mark`, Saira Stencil One) belong to the name of the game and SCRAPPED only.
- **Text on the game has a soft shadow, no outline**: `words()` in `src/ui/plate.ts` on the canvas.
- **Movement is short and calm**: a few pixels and a fade, no overshoot. Nothing moves for somebody who asked their computer for less motion.
- **In the game nothing can be clicked** on a computer. Keys are drawn as keys.
- **Nothing of the game shows through a menu**: map, lists, compass and hints are hidden behind it.
- New pages use these variables and bring no colours of their own.

**Upgrades always open** (`keepUps`, Settings, Game; asked for by Spencer, 2026-12-29; off by default, computers only): the list `#sp` stays open
bottom left while you play, to read. Then the last column is what a stat gives you in all, not what one more level adds. It closes for the wheel, the
tree, the map, menus and when you are destroyed. `cleanHud` puts the notes (new gun, prestige) above it, or beside it in a low window.
Test: `tests/keepups.py`.

Sizes grow with the window through `--hud` (see `hudK()`); below 560 lines or on a phone the last part of `pro.css` moves things closer
together, and the title screen gets two columns.

## Pictures of tanks

Asked for by Spencer (2026-12-29): the tank icons "in almost like a kingdom hearts hud style drawing". `src/ui/portrait.ts` paints them, for the dashboard,
the gun cards, the class tree, its card, the pop-up for a new gun and the middle of the upgrade wheel. What makes those portraits look the way they do
([the sprites](https://www.khwiki.com/Gallery:Sora#Sprites)) and what became of it here:

- A thick dark outline, thin tapering lines inside, warm ink instead of black. Strong colours with airbrushed light under a hard shadow; light leans
  to yellow, shade to violet (`tone`). Strokes follow the shape, as they do in the hair there.
- No frame: the portrait stands in front of the health gauge and over its edge. So does the tank on the dashboard.
- Three faces: well, just hit, critical with a cold blue shadow. Here: lamps lit; thrown back with a burst (0.4 s, for a blow of 1% of your health
  or more); below 30% health blue, cracked, smoking, the lamps out and the barrel hanging. A tank gets no cartoon face, the lamps do that job.
- They stand still. The old ones turned round, and a portrait doesn't.

They are drawn from the gun tables (`CL[id].g`), so **a new gun gets its picture by itself**: barrels in their place, thickness and length, the ring of
colour the real one has (`EFX`), and at the mouth what it fires (`gun`, `kind`). Close combat has its own (`blade`). The colour is your paint; body styles,
hats and patterns from the garage are not shown. Each is painted once and kept (about 20 ms each on the cloud machine): all of them behind a loading screen
(`warmPortraits`), otherwise one a frame (`portraitSoon`). Switch: `drawnTanks`. Test: `tests/portrait.py`.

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

The garage plays the same tape, a much better copy of it (`WORN` in ui/garage.ts, 1 would be the title screen): lines, grain, now and then a crease, but no skips
and nothing written on it, because you have to see the colours you choose. Asked for by Spencer (2026-12-25), "don't make it too strong". Before, the
garage had no filter at all when it was opened from the title screen.

## From the title into a match

Asked for by Spencer (2026-12-25). One question to a page, in `src/ui/modes.ts`: which mode, then join, open or play alone, then the list of lobbies with
a box for private codes, or a lobby of your own (mode, public or private). `src/styles/modes.css` lays it out and has no colours of its own.

- **The modes are one list, `src/data/modes.ts`**: name, one line, facts, picture. The menu, the list of lobbies, the page for a new lobby and the lobby
  page (L) all read it. `soon: true` shows a mode without letting anybody choose it. What a mode means for the rules: `apply` and `wayOf` in net/lobby.ts.
- The pages stand inside `#start` (class `md`), so the title's footage, music and lists go on behind them.
- The big Battle royale button on the title screen leads to the same page as picking that mode from the list (Spencer, 2026-12-27): join, open or play
  alone. Back from there is the title screen.
- **Find lobbies**, right under it (Spencer, 2026-12-28), leads straight to the list with every mode in it. Back is the title screen. Whoever is new here finds **Boot camp** in between until they have played it or ten minutes of anything; after that it is the last button (`campButton` in ui/grad.ts).
- **The list** says who opened it, the mode, whether it waits or runs, the match time, players and ping. What you can play at once comes first, then
  battle royales you would watch, then full ones. The numbers that always change (`drawLive`) are written into the rows that are there: a row made anew
  under the mouse would swallow the click.
- **The ping** is measured over the same kind of direct link the match uses (`pingHost` in net/direct.ts), the best of eight tries, again every 20
  seconds. The way through the matchmaking server is a different one and says nothing about the match. A lobby that can't be reached shows a dash.
  Measuring tells the host your address, as joining does, so it only happens on the list page. On claude.ai there is no such link: always a dash.
- The match time counts from the host's start button (`net.began`), the landing included.
- Six public lobbies fit in the list at a time (`OPEN_IDS` in net/open.ts). A seventh waits until a place is free.
- Esc or Back goes one page back; while a lobby is being joined it gives up. An invite link leads straight to the code box, filled in.
- A lobby can be joined from the moment it is open: in the waiting area, and while the match runs. The list says which of the two it is.
  A public battle royale that is under way can only be watched until the next round (docs/battle-royale.md).
- Joining tries a second time by itself if the host doesn't answer at once (net/direct.ts).
- Pictures: `src/assets/modes/*.webp`, 880x550, real screenshots. The name of the mode lies over their lower edge.
- Test: `tests/modes.py`, five players with real clicks; `tests/find.py`, the list and who may play.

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

## Destroyed: SCRAPPED

Asked for by Spencer (2026-12-25): like "Wasted" in GTA, but with the tape of the title screen, and then the camera on whoever did it.
`src/game/death.ts` runs it, the times are in `CUT`.

1. **3.4 seconds of slow motion.** Full speed for a tenth of a second, so you see what happened, then down to 15 %. The tape cuts in, the colour
   goes, and SCRAPPED lands on it (`src/ui/scrap.ts`, painted onto the tape itself, so it tears with it). The camera draws back and circles
   the wreck. Everything sounds muffled (`sfxMuffle`), except the
   recorder itself: it breaks, with heavy glitches (docs/sound.md, `src/audio/glitch.ts`). In GTA V too the first moment is still at normal speed.
2. **3.8 seconds with whoever did it**, in the ordinary picture. They are destroyed as well: a cut to whoever got them (`watched()`). Nobody to
   follow (storm, tornado, guards, crate): the camera stays at your wreck. In a party you then go on to a friend who is still alive.
3. **The page with your result.** Space, Enter or a tap goes there at once, but not before the word has been up for half a second.

- Alone the world really slows down (`deathTick` says how fast it goes). **In a lobby it can't:** the others play on. There `src/render/slow.ts`
  writes down where everything is and shows that second slowly, on this one screen only. Whatever draws something the moment it happens (wreck,
  muzzle flash) goes through `whenSeen()`, or it would come before its time.
- In the waiting area of a lobby it is shorter (2.6 + 1.6 seconds), then you are back.
- Without the camera filter there is no tape: the word is on the display and the picture turns grey. Less motion asked for: nothing tears or jumps.
- Destroyed in the air: the wreck falls, and the camera goes down with it.
- Switch: `scrap`.

The page with your result comes in line by line, each with a tick (`src/ui/result.ts`, times also in styles/pro.css). The buttons don't wait.

## Won: the victory scene

Asked for by Spencer (2026-12-25): "a more grandiose win screen on all games. I want you to feel like you just won something big." The counterpart of
SCRAPPED. `src/game/victory.ts` runs it (times in `SHOW`), `src/render/gala.ts` has light and flares, `src/ui/win.ts` the page.

1. **A second and a half of slow motion** at the last kill (0.9 s in a lobby, where the others' time can't be slowed). The song fades in.
2. **On show**: a cut to your tank on the ground, four searchlights, flares in the sky, VICTORY in the lettering of the logo, the camera circles.
   Your party stands next to you, in Red vs Blue the best four of the team.
3. **The result** next to it after 10 seconds, or on Space, Enter or a tap (not in the first 1.6 seconds).

- The tanks on show are copies, put in only while the picture is drawn. The game underneath knows nothing of them.
- The lobby goes back to its waiting area 24 seconds after the end instead of 15, so that there is time for it.
- **Free Island has no way to win.** `src/game/islandWin.ts` has the scene for it, and nothing calls it. For a new mode: `islandWin(after)`.
- Switch: `winShow`. Off brings back the plain result page.
- Fortnite makes much of a win with confetti and music, Apex and PUBG were criticised for too little
  ([GameSpot](https://www.gamespot.com/articles/apex-legendss-wins-should-be-a-lot-cooler/1100-6464840/)).

## Zoom on the island map

The wheel zooms up to 5 times, towards the cursor; hold the button to drag, or push the cursor against the edge. Phones: two fingers, one to
drag. It works on the map before the drop, too, and always opens with the whole island. How others do it: PUBG has wheel and drag; Fortnite
was criticised for a zoom without a drag (Kotaku, 2018).

- `BM.view` is the page on the screen, `BM.box` the whole island, larger than the page when zoomed. New signs use `X` and `Y` as before.
- Zoomed in, a click counts as you let go, so that a drag leaves no marker. Signs and names keep their size.
- `sharp` (minimap.ts) is the same picture at twice the size, painted while the island loads. Phones use the ordinary one.
- While the map is open the wheel does not change the camera.

## The map before the drop

`src/ui/landing.ts`, drawn from `bigMap.ts`. The island is scanned in from top to bottom (1 second), then signs, rings and names land on it from the
middle outward. While you choose: a radar sweep that makes signs swell as it passes, shadows of clouds, the planes on their circle, and lines from
the cursor with the square of the grid and the way to the nearest town. A pin falls and answers with rings, a friend's too. The last five
seconds count in large numbers. Then the map dives into the place you chose.

- **You can choose from the first moment.** No animation holds a click back.
- Less motion asked for in the system: the finished map at once, only the numbers and the pins.

## The message wheel

Asked for by Spencer (2026-12-25): "a communication wheel to the C button in place of the change sides", like the upgrade wheel, "wherever the mouse is
when the C button is let go of is what gets said", over the player's head. `src/ui/comms.ts`; the messages are the list `SAYS`.

- Hold C, move the mouse, let go. RB and the right stick on a controller; on a phone in a lobby hold SAY and pull. The middle says nothing (the
  way out that Steam's guide to radial menus recommends). Overwatch has its communication wheel on C too.
- Nothing stops: you drive and fire on, only the camera holds still. The middle of the wheel is open, so you see what you aim at.
- The message stands over the tank for 4.5 seconds. **Everybody who can see your name can read it, enemies too.** Your party or team reads it
  through walls, at the edge of the screen when you are not in the picture, and in the list under the small map.
- **Bots listen** (Spencer, 2026-12-25: "ensure the bots listen to the command but not all of them only in a certain radius"): `src/sim/orders.ts`. Only
  bots of your own team, so in Red vs Blue; everywhere else every bot is an enemy. Those within 120 m hear it, the nearest 12 at most (`EARSHOT`), and up
  to four answer over their tanks. How they fight stays with their class. The host decides, also for guests.
  - Attack: the base with your marker, else the nearest one in front of you within 450 m, else the ground 100 m ahead. 80 s, or until it is yours.
  - Enemy here: 55 m ahead of you, 18 s. Defend: the base you are in, or where you stand, 45 s. Need help: they come and stay with you, 30 s.
  - Fall back: to the base you are in, or 170 m towards the nearest base of yours, firing over the shoulder, 14 s.
  - Thanks lets them go again; Nice shot gets a thanks. A bot that runs for its life only listens to Fall back.
  - Counter-Strike's bots follow radio commands in the same way, and in the first Battlefront the ones nearby defend where you say.
- One every 0.7 seconds, four in ten seconds at most.
- Event `SAY` in net/events.ts carries the place in the list, so changing the order or taking one out needs a new PROTO. A number nobody knows is ignored.
- Settings, Game, "Message wheel" (`comms`) turns off your wheel and what others say. "Switch shoulder" has no key any more, only its setting.

## Nothing is prepared in the middle of a fight

A shader or a large picture that is used for the first time holds the game up for tens of milliseconds. A close shot throws you over the houses,
and there they all came into view at once (2026-12-25: 16 shaders, 13 pictures). `ready()` in `src/render/ready.ts` draws one tiny sample of each
on the title screen and behind loading screens. **A new material asks for it, with the same number of colour components as its real shape.**
A frame that is late is written into the play log with what was going on (`drop`, src/dev/perf.ts).

## Music

`src/audio/music.ts` plays `src/assets/music/title.mp3` while nobody sits in a tank. **To change the song, put another mp3 in its place.** It is
part of the page, so keep it small: 96 kb/s, silence at the start and the end cut off. Its volume is Settings, Sound, Music, times
Everything.

## The first match, and joining a friend

- **Hints (`src/ui/learn.ts`).** Somebody new gets one line above the dashboard: what is useful next, and its key. One at a time, only what
  they have not done yet, and it goes as soon as they do it (or after 40 seconds). What you do without being told counts as known. To add
  one: a line in `STEPS`. Everything in it has to be a function, `() => canEvolve()` and not `canEvolve`: the modules import each other in
  circles and the thing itself may not exist yet. Known ones are kept in `swell.learn`; whoever has played for ten minutes before there
  were hints knows them all. Settings, Game: a switch, and a button that shows them again. Phones have `coach()` in game/session.ts.
- **An invite link** opens a page with that lobby, your name and one button (`drawInvite` in `src/ui/modes.ts`). Who is there comes from the
  public list, so a private lobby only shows its code.
- **Guests** see what the host chose as text, no buttons they can't press. The leaderboard waits until the match: in the waiting area it
  would list the same people as the list of players above it.
- **Class tree:** `snug()` paints each gun large, measures it and cuts it to its tile. The names of the outer ring show from a window of about
  1080 lines on, in a smaller window you point at a gun.

## Dev tools

- Spencer (2026-12-29): "i want my dev tools with level cheats and everything it had back". They were never removed, but were switched off in every lobby and three clicks away.
- The key above Tab (`Backquote`, as for the console of many games: https://developer.valvesoftware.com/wiki/Developer_Console) opens and closes them while you play, once they are unlocked (`devKey` in src/ui/settingsPanel.ts).
- In a lobby they work as long as nobody else is in it (`devRules` in src/ui/lobby.ts). When somebody joins, whatever is on goes off.
