# TankNite changelog

Called Swell.io until v0.119.

Every update has a version number, newest first. The number you are playing shows on the main menu, in the bottom-right corner while you play, on the death screen, at the bottom of Settings, and in every report and log. Versions up to v0.35 were numbered afterwards, in the order they were made.

How to undo anything: Settings → Dev tools (password) → "Undo any change" has a switch for each behaviour change, in groups like "Shooting and aiming". (Before v0.36 it was one long list called "Dec 21 changes".) Pure bug fixes have no switch; every build is also kept in the artifact's version history, so any earlier version can be restored.

## v1.1 · Dec 28, 7:56 PM — New shooting, a tutorial, and lobbies you can find
One version with everything finished since v1.0, released on Spencer's word.
- Shooting: the barrel tilts with your aim and the shell flies where it points. It falls from the muzzle on with one steady weight and flies until it lands; Shot Range decides how far. The first shot is exact, holding fire strays a little. Direct hits throw sparks, rock the tank and show a bigger hit mark. docs/shooting.md.
- Boot camp: a two minute tutorial in a modern base with Sgt. Grudge. docs/boot-camp.md.
- Find lobbies: all public lobbies with players, ping, mode and match time. Joining a battle royale that is under way means watching, then playing the next round.
- The parachute can be cut (Space) and opened again (click). Falls of more than 15 m cost health, 90% from 75 m, and always leave a tenth. docs/jumps.md, docs/battle-royale.md.
- The map zooms and can be dragged, also when choosing where to land. docs/interface.md.
- Bushes are 55% of their size and turn see-through when a tank is in them. Patches of grass are no bigger than a tank and hide nobody. docs/bushes.md.
- The storm closes at 22.5 m/s at most, a sprinting tank without speed upgrades. docs/battle-royale.md.
- Bots wear random things out of the garage, and the names of other players are hidden during a match. docs/names-and-bot-looks.md.
- Fixed: links to a closed lobby were only half cleaned up.
- Different versions can't play together (packets changed, PROTO 21).
- Tested together: lobbies in all modes, parties of six players, the tutorial, random input, matches with bots. Not tested: a real graphics card, a real phone, real people.

## v1.0 · Dec 28, 11:07 AM — Two new modes, and a much bigger garage
Called 1.0 on Spencer's word. One version with everything finished since v0.123.
- Capture the Flag: four teams of 25, each with a flag, alone or in a lobby. The flag of another team brought home is a point, first to five wins. A flag stays where its carrier was destroyed until somebody takes it. docs/capture-the-flag.md.
- Blitz Royale: battle royale from level 15 with the storm already on the island, about five minutes. docs/blitz-royale.md.
- Garage: 115 new things, about half as much again of every type (4 bodies, 4 barrels, 11 patterns, 26 hats, 5 for the back, 4 antenna toppers, 4 trails, 3 kill effects, 43 flags, 11 colors). Reworked unlocks: every stat brings something, every row goes from easy to hard, bodies in ten steps from 4 to 100 prestiges. Nobody loses anything earned. docs/garage.md.
- A military post in the center of every town: +10% XP while you hold it, other bases 5%. docs/towns.md.
- The big Battle royale button leads to join, open or play alone.
- Barrels that run into each other are drawn at slightly different heights and no longer flicker. The aim is unchanged.
- Different versions can't play together (packets changed, PROTO 20). A run kept in the browser keeps its tank and loses its bases, because the island changed.
- Tested together: lobbies in all modes, parties of six players, garage locks, random input, whole matches with bots. Not tested: a real graphics card, a real phone, real people.

## v0.123 · Dec 27, 11:08 AM — Four-Way War, and a garage you earn
One version with everything finished since v0.122, released on Spencer's word.
- Four-Way War: red, blue, green and yellow, 25 tanks each, on four coasts, alone or in a lobby. Half of the bases wins, from ten minutes on a little less. To take a base you need more tanks inside than any one other team. Bots turn on a team that is ahead. docs/four-way-war.md.
- Red vs Blue runs on the same code with its own numbers, unchanged.
- Garage: colors are the last tab, and nearly everything is earned. Barrels, the old hats and the emblem flags come from the silly stats, tank bodies only from prestiges over all games (7, 16, 25, 40, 65, 100). Colors, country flags, the star, the traffic cone and the yarmulke stay free. Saved looks keep what they wear, except a tank body that isn't earned yet. docs/prestige.md.
- The Unlocks page lists what prestiges bring, and who has played before sees one card about it.
- Different versions can't play together (packets changed, PROTO 19).
- Tested together: lobbies in both team modes, choosing and joining modes, parties of six players, garage locks at every step, random input, a whole battle royale with bots. Not tested: a real graphics card, a real phone, real people.

## v0.122 · Dec 26, 10:44 AM — Easier to start, and tanks that keep their colours
One version with everything finished since v0.121, released on Spencer's word.
- First match on a computer: hints with the key for what comes next, one at a time, each goes once you have done it. New players only; Settings, Game shows them again. docs/interface.md.
- An invite link opens a page of its own with that lobby, your name and Join. Guests in a lobby see what the host chose, without buttons they can't press.
- Class tree: larger icons, the name of every gun on a window of 1080 lines or more. Larger upgrade wheel.
- Tanks, soldiers and helicopters keep their own colours at dusk and at night: the night vision glow comes from the paint instead of a flat grey laid over everything. Switch `paintGlow`, docs/detail.md.
- SCRAPPED: heavy glitch and error noises, cut together anew every time, in time with the picture. Switch `glitchSnd`, docs/sound.md.
- Menus: one faint little click for every button, 7 to 12 dB quieter than before and without notes. Icons in the class tree click too. Switch `faintUi`.
- Your own parachute stays solid when you look straight down.
- Phones: the menu lists thumb controls instead of keys.
- Fixed: keys of the game did things behind a menu, a result or the SCRAPPED scene (T opened the class tree there). Class tree, wheels and big map close when you are destroyed or win. No flash of the title screen before SCRAPPED. Esc opens the menu again after Play alone. Notes, call-outs, map names and parachute text no longer lie on top of each other.
- No packet change: PROTO stays 18.
- Tested together: lobbies of two to six through whole matches, Red vs Blue, parties, the host leaving, random input, the scene and its skips, sounds measured. Not tested: a real graphics card, a real phone, real people, how anything sounds.

## v0.121 · Dec 25, 3:26 PM — Red vs Blue, a real victory and bots that keep up
One version with everything finished since v0.120, released on Spencer's word.
- Red vs Blue: two teams of 50 from opposite coasts, 80% of the bases wins, alone or in a lobby. Safe zones painted on the ground in the team's colour. Back after 10 seconds in your own zone or in a base your team holds, flying only from your own zone, prestige from level 40. Bots fight in squads. docs/red-vs-blue.md.
- The main base is an arena: a platform twice as wide with high bridges, the capture point on it purple until a team takes it. More tanks are faster, a truck brings four soldiers every 2 minutes, the countdown stands still but isn't reset. The bigger base is there in every mode.
- Battle royale: bots keep to the level of the best person still in the match, spread around it on a bell curve, nine in ten within ten levels. Recruits no longer stop at level 14, they only aim badly. Switch `botPace`, docs/battle-royale.md.
- Victory scene: slow motion, your tank with your party or team on show under searchlights and flares, Spencer's win sound and song. Switch `winShow`. The scene for Free Island, where nobody can win, is in src/game/islandWin.ts and nothing calls it.
- Jump on Space (7.5 m, every 3.5 seconds) instead of rocket jumps. Your own blast pushes you only in the air. Switches `jump`, `rocketJump`, docs/jumps.md.
- Message wheel on C, with a radio sound. In Red vs Blue the bots near you follow it.
- Choose game mode: modes, then join, open or play alone, a public list with a box for codes, lobbies that can be joined before they start.
- New look for every menu and the display in the game: flat dark panels, thin lines, one accent. docs/interface.md.
- Sound: recorded engine, tracks and turret from open recordings (switch `tankSnd`), soldiers groan, a third recording for destroyed tanks, a new mix for everything with a limiter at the end, calmer heavy shots, sounds for every button and for the loss. docs/sound.md has the sources.
- The map before the drop is scanned in, and the last five seconds count.
- The garage plays the tape of the title screen, much weaker.
- Fixed: frames dropped when a shot near you threw you over the houses (walls, lifts and lakes are prepared while loading). Circles of masts and finds no longer show through walls.
- Different versions can't play together (packets changed, PROTO 18).
- Tested together: lobbies of two, three and six through whole matches and the host leaving, about 25 whole bot matches, prestige, coming back in bases, random input, sounds measured in fights. Not tested: a real graphics card, a real phone, 16 real people, how anything sounds.

## v0.120 · Dec 25, 4:41 AM — TankNite: parachutes, rocket jumps and an island you can hear
One version with everything finished since v0.119, released on Spencer's word.
- The game is called TankNite, and the open island is Free Island Mode. Saves, account codes and lobby links stay as they were.
- Parachute drop: 20 seconds to choose a place, then everybody drops in at the same moment, bots too. The free fall speeds up by itself, a click opens the parachute early. Guards stand at a base before you land, and a base or a find gives one level at most. docs/battle-royale.md.
- Tanks fall slower and can be steered in the air: 2.6 seconds from the roof of a tall tower instead of 1. Rocket jumps: look down and shoot the ground at your feet, and hold a drive key for the way you fly. Switches `softFall`, `rocketJump`, docs/jumps.md.
- Every shot has a blast: full damage at the impact, falling in a straight line to nothing at the edge. Bigger shells reach further. Switch `blastFade`, docs/blasts.md.
- Recorded sounds for shots, heavy guns and destroyed tanks, each shot a little different, with an echo from far away. Your own ordinary shots are softer, and quieter while you keep firing. Switches `bangs`, `softShot`. A sound mixer in Settings, Sound. docs/sound.md.
- Nature sounds for the whole island, by day and night, and in the abandoned towns. docs/ambient.md.
- SCRAPPED: when you are destroyed the picture slows down and tears like an old tape, then you watch whoever got you. Space skips. In a lobby only your own picture slows down. Switch `scrap`. Your place in a match can no longer be counted twice.
- 71 new things for your tank, unlocked by the silly stats.
- New menus, loading screens with pictures from the game, a title song, and a title screen that looks like damaged drone footage. Nothing stands between the camera and your tank there. docs/interface.md.
- Every tower has a lift, every floor is a furnished room with a crate, and the sheds are furnished.
- Helicopter: hide in a bush or building, or behind a house, tree, rock or hill, and it gives up after about 12 seconds. Claws, hammer and saw send its shells back.
- Events: more kinds, longer breaks, new finds. Radio masts take 2 minutes to come back, somewhere else. docs/events.md.
- Graphics: painted fire, smoke, muzzle flashes and dust, water that mirrors its shores, real sunsets, new call-outs, name tags and kill feed, a red blade on the side you were hit from.
- The camera keeps still next to walls and indoors, and what is in its way fades out as a whole.
- Full screen: a tap on Esc opens the menu, holding it leaves full screen.
- Fixed: floating things on hills, a jumping storm wall, white tanks under steady fire, tanks that jumped sideways off an edge, overlapping names on the big map.
- Different versions can't play together (packets changed, PROTO 17).
- Tested together: 16 browser players in four parties through a whole match and the host leaving, lobbies of two and eight, whole battle royales with bots, 12,000 steps of random input on three islands, about 80 places on the title screen, desktop and phone-sized screens. Not tested: a real graphics card, a real phone, 16 real people, how anything sounds.

## v0.119 · Dec 24, 4:34 PM — Hot spots, a faster storm and a new dashboard
One version with everything finished since v0.118, released on Spencer's word.
- Hot spots: about half of the bots in a battle royale land in the towns and the main base, and you can land inside the base too. XP is worth 1.5x in a town and 2x in the main base, in every mode. The map and the display at the bottom show it. In a battle royale the base has more crates and 12 guards instead of 44. On the open island more new bots turn up in a town or the base while you are near it. Switch `hotSpots`.
- The storm starts slowly, speeds up for the first third of the closing, then moves as fast as a sprinting tank with 2 points in Movement Speed. The first circle shows at 3:00 and the storm moves over a minute later. A match still takes about 15 minutes. Switch `stormPace`. Details: docs/battle-royale.md.
- A painted dashboard at the bottom instead of the thin line: your level on an amber plate, your tank's name and picture, a big health bar with numbers that shows what a hit just took, and XP to the next level. Switch `dash`.
- Buildings: edges no longer flicker and shadows no longer crawl. Roofs are solid from every side, with tiles, eaves and gutters. Walls have real depth up close, with rooms behind the windows. Rooms, tower roofs, bases and landmarks share one painted look. The ragged black border round the picture is gone. Shed roofs slope up a little and town blocks are at least 122 high, for shells and tanks too.
- Tested together: 16 browser players in four parties through a whole match, lobbies for two and three with a late fourth, 5 battle royales with bots, 8,000 steps of random input, tanks of level 1 to 100 up every other tower on two islands, how bots react to hits, choosing a landing place on a computer and a phone-sized screen. Not tested: a real graphics card, a real phone, 16 real people.

## v0.118 · Dec 24, 3:32 PM — Prestige your way, and guards worth fighting
One version with everything collected since v0.117, released on Spencer's word.
- Guards are worth fighting: they pay XP that grows with your level instead of 190 at every level. At level 60 a base guard brings 1,825. Never less than before. Switch `guardXp`, numbers in docs/levels.md.
- Prestige points: each prestige is a point for any upgrade on the Tab wheel. That upgrade is one level higher from the start and goes one level further than ten. This replaces the extra XP, damage, health and 5 points. They last until you leave the match. An older saved island gets its points to give out. Switch `presPoints`, docs/prestige.md.
- Towers and sheds have proper insides: light walls with windows, lamps, arrows on the ramps and floor numbers. The steps that stuck out of the first ramp are gone. The camera stays inside with you.
- All bridges are rebuilt: boards and railings follow the curve, and each land has its own kind.
- Extra detail: dressed-up buildings and streets, richer ground, finer shadows, birds, butterflies, falling leaves, fireflies, chimney smoke, sparks, shell cases and barrel smoke. A switch in Settings turns it off, and it stays off on phones, without a graphics card, or when auto quality steps down. docs/detail.md.
- Things lie where they belong: starfish only on open sand by the water, other seaside things and landmarks by the sea, town trees match the land around them. Every second shipwreck base is a stone temple in the sands now, still 36 bases.
- The same at 60, 120 and 240 FPS: pushed crates, crate rushes, soldiers' steps and the smoke of a shot-down helicopter counted pictures instead of time.
- Different versions can't play together (packets changed, PROTO 16).
- Tested together: 16 browser players in four parties through a whole match, two players on the open island (same bots, crates and guards, a guest's guard XP, a pushed crate), a lobby round for three, 2 battle royales with bots, 10,000 steps of random input, tanks of level 1 to 100 up the towers, choosing a landing place on a computer and a phone-sized screen. Not tested: a real graphics card, a real phone, 16 real people.

## v0.117 · Dec 24, 12:58 PM — Three towns, parties and a bigger island
One version with everything that was in the works, as Spencer asked. Details: docs/towns.md, docs/battle-royale.md, docs/events.md.
- The island is 7.5 km across instead of 6, with 36 bases to take instead of 28.
- Three big towns: Midtown (tall blocks, tight streets), Old Town (rings of houses round a square), Ironworks (sheds you can drive through, containers, chimneys). 21 or so towers you can drive up inside. From the roof every gun reaches 60% further, for bots too. Crates wait up there.
- Bots fight back or run: a hit, or a person's shell passing close by, tells a bot who shot and from where, however far away. It weighs up health, firepower and armour of both. With a fair chance it comes for the shooter, otherwise it makes for cover, and it changes its mind as the fight goes on. In a battle royale this goes past the distance at which bots pick fights early on. src/sim/nerve.ts.
- Battle royale opens with the map and you choose where to land. Alone you can take your time, a lobby has 25 seconds.
- "Tanks left" counts only the ones you still have to beat, without you and your friends.
- The airlift no longer takes you into the storm, only to bases inside the next circle.
- Lobbies hold 16 players. Up to four parties of four: a party can't hurt each other, lands together and wins together. Join one on the lobby page (L) or with a link.
- Events and finds work in the towns: planes fly above the towers, meteors and radio masts mind the height.
- Fixed while testing: whoever landed on a base got XP for "discovering" it and started at level 6. Bounties are never put on somebody only friends could reach.
- Switches: `nerve` (lobbies share it), `towns` (needs a reload, and isn't shared).
- Tested together: 16 browser players in one lobby with four parties, from the waiting area through a match and back, with the host leaving. 12 battle royales with bots on the new island, no errors. 12,000 steps of random input. How bots react to hits and near misses in free for all, battle royale and from a guest in a lobby. Choosing a landing place on a computer and on a phone-sized screen. Not tested: 16 real people over the internet, a real phone, a match with parties played to its natural end.

## v0.116 · Dec 24, 12:11 PM — Something is always going on
Asked for by Spencer: more random events and ways to earn XP around the map. docs/events.md has the numbers.
- New events: cargo plane, bounty, golden crate on the run. Battle royale has them all match long, together with crate rushes, meteors, tornadoes, convoys and a boss, up to the circle where the last fights begin.
- Strongboxes with a gold light and a chime, radio masts that give XP while you stand at them, and XP for every place you reach for the first time in a match.
- Events come sooner after each other in the other modes too.
- Five new silly stats with medals.
- In a battle royale a supply drop waits until the event before it is over. Bosses don't count as tanks left.
- Switches: `moreEvents`, `finds`. Lobbies share them.
- Tested: bot battle royales before and after (same length, same levels), a lobby with two players and the host leaving in the middle of an event, 5 minutes of play and 3,000 steps of random input. Not tested: more than two real players.

## v0.115 · Dec 24, 12:04 PM — Upgrades for close combat, lightning from splash
Asked for by Spencer: damage and shot size must count for the melee classes, and chain lightning must also start from a splash hit, at 50%.
- Shot Damage already counted for every blow, its fire and its shock wave (+70% at ten points). Shot Size counted for a third of what it does for guns: now the blade grows twice as much, with a longer arm and a bigger shock wave, and the claw, hammer or saw on the tank grows with it.
- The upgrade screen says what each upgrade does for a blow.
- `splash()`: a lightning shell that lands beside somebody chains on once, from the nearest one it caught, at half damage. That is the 50% the splash itself has always done.
- Switches: `meleeUps`, `splashZap`. Lobbies share both. Measurements: docs/classes.md.
- Tested: single blows at none and ten points, 1,600 bot duels, pictures, 4,000 steps of random input, 5 minutes of play, two players in a lobby.

## v0.114 · Dec 24, 11:47 AM — A waiting area for lobbies
- A new lobby puts you straight onto the island. Everybody who joins drives around there and can shoot each other until the host starts the match. No timer.
- The host starts with Enter, or with a button on phones and on the lobby page (L). If the host leaves, the next one can start.
- In the waiting area: level 15, back in 2.5 seconds when destroyed, no storm, no bots, and nothing counts for stats or medals.
- After a battle royale the lobby goes back to the waiting area instead of starting the next match by itself.

## v0.113 · Dec 24, 10:22 AM — The whole island is open
Asked for by Spencer: at first there is no circle on the map and the players are across the entire playable map. (v0.112 had misread this and opened the map screen.)
- Battle royale: everybody starts spread over the whole island. No storm, no circle on the map and no hint of where it will be for 3 minutes.
- Then the storm comes in from the sea. The first circle is 1.5 km in radius and takes 2:30 to close, eight circles in all. A match takes about 14 minutes.
- Crates lie round every tank while the circle is wide.
- Gone: the map that opened by itself, and its switch.

## v0.112 · Dec 24, 6:18 AM — The map when the storm starts
Asked for by Spencer: the full map opens at the start of the storm.
- Battle royale: when the storm starts to move for the first time, the full map opens by itself for 7 seconds, for everybody in a lobby too.
- It has no cursor then, so driving and shooting go on. M or a tap closes it sooner. Later circles don't open it, because you may be in a fight.
- Switch: `stormMap`, in Menus and HUD.

## v0.111 · Dec 24, 5:31 AM — Bots that hit crates
Found by the battle royale thread, which fixed it for that mode in v0.110. Now it holds everywhere.
- `aimTarget3` only knew tanks, so bots lobbed their shells over the crates they wanted. Measured for 8 minutes at your level 3, 15, 30 and 60: each of them destroys 7, 9, 11 and 25 crates a minute instead of 2, 3, 6 and 23.
- Outside battle royale a bot gets 30% of a crate's XP (`crateCut`), which keeps its XP a minute where it was, a little higher at level 3 and a little lower at 60.
- Crates come back sooner and up to 92% of what a place holds (was 70%).
- A scripted player still finds a few crates less and earned about 10% less XP a minute at levels 4 and 20 (six runs of 5 minutes each way).
- Switch: `crateAim`. Lobbies share it.

## v0.110 · Dec 24, 5:14 AM — Battle royale comes first
Asked for by Spencer: 50 tanks instead of 100, battle royale as the main mode, everybody from level 1, and time to level up the way Fortnite has time to loot. docs/battle-royale.md has the numbers and 40 test matches.
- Title screen: battle royale is the big button (and what Enter does), Continue and the open island are below it. The mission next to it is about the battle royale. A new lobby is set to battle royale.
- 50 tanks, 20 of the bots recruits. Everybody starts at level 1, 200 m or more apart.
- The storm waits 3 minutes. Bots break crates and only pick a fight with whoever is within 20 m or shot at them. How near is near enough grows with every circle.
- Crates give 1, 4, 6, 9, 13, 16 times the XP, tanks 1, 2, 3, 4, 5, 6 times, circle by circle. The minimum level after every circle is gone. Bots get the same quick first levels as you.
- Bots shot over the crates they wanted, so they hardly got any XP. In a battle royale they aim at the crate now.
- Circles: 840, 650, 480, 320, 180, 80 m. A match takes about 12 minutes.
- Whoever joins a lobby in the first 3 minutes (it was 90 seconds) gets about the levels they missed.
- Enter in the lobby code field no longer starts a game of its own. Long messages in the sky fit on a phone and stay long enough to read.

## v0.109 · Dec 24, 5:05 AM — Classes for third person
Asked for by Spencer: shots all round make no sense in third person; shots that bounce before they explode, and close combat. docs/classes.md has the list and the measurements.
- **Close combat**: King Crab, Thermidor, Hermit, Weed Whacker. Faster and tougher than gun tanks, they lunge when you drive at somebody, and knock shells out of the air.
- **Bouncing**: Hot Potato (was Compass) is grenades with two bounces, Jumping Beans (was Windrose) explode at every hop, Runaway Wheel (was Pinwheel) rolls through tanks.
- **Over cover**: Storm Cloud and Seed Spitter lob high. **Shotgun**: Lawn Mower. **Sniper**: Lighthouse.
- Ids, tiers and places in the tree are the same, so saved runs and accounts carry on. Bots know how to use the new classes.
- Switch: `tpsGuns` (Dev tools, Guns and levels) brings the old ones back. Lobbies share it.
- Tested: arena and bot duels against the old guns, 12 battle royales, 15 minutes of play and 8,000 steps of random input, two-player hits with all eleven, a lobby with the host leaving, an old saved run, switch off and on.

## v0.108 · Dec 24, 4:51 AM — Level 100 in an hour
Asked for by Spencer: levels get steadily harder up to 100, 100 takes about an hour, points are maxed out at 100. docs/levels.md has the numbers and where they come from.
- One curve, `10 (l-1)^1.5 + 0.245 (l-1)^3.2`, 605,785 XP in all. No step at 60.
- 90 of the 99 level-ups bring a point, so level 100 has all nine upgrades at ten. It was 79 points.
- What tanks, crates and soldiers are worth is unchanged. A base pays at least a tenth of the next level at every level.
- A message every tenth level from 50 on. "To Lv" on the bar from level 20 on.
- Prestige is unchanged: from 80, back to 20, 5 points each.
- The keys in the corner no longer run into the compass in a narrow window.
- Switch: `hourClimb`. Lobbies share it. `tests/lab.js` has `__income`, XP a minute at a fixed level.

## v0.107 · Dec 24, 4:49 AM — Silly stats, medals and 100 ranks
- **87 lifetime stats** in 9 groups, on the stats page in the menu: shells fired, miles driven, miles driven while looking the other way, fish startled, time spent being a bush, crates headbutted to death, battle royale places and so on.
- **870 medals**: ten for every stat, Rust to Mythic. A first medal is worth 1 point, a tenth one 10.
- **100 career ranks**, separate from prestige, from Fresh Meat to Swell. A scripted player reached rank 5 to 8 in the first 15 minutes; rank 100 takes hundreds of hours.
- **13 hats and 12 flags** unlock with ranks. Nothing here makes a tank stronger.
- A card in the corner shows a new medal or rank, with a sound of its own. Switch: "Medals and new ranks" in Settings, under Game.
- New page "Medals and ranks" with everything there is to get, from the title screen, the menu and the end screen. The end screen says what the last tank brought and what is nearly done.
- Friends see your career rank in the lobby.
- Kills, bases, XP, playing time, prestiges and battle royales from before count. The numbers are part of the account and its code; older codes still work. With god mode or one-hit kills from the dev tools nothing counts.
- Tested: 38 minutes of a scripted player on three islands, 6,000 steps of random input, a lobby with three players including the host leaving, kills by host and guest, battle royale lost and won, big and small screens.

## v0.106 · Dec 24, 4:44 AM — Clean screen
Asked for by Spencer: no mouse pointer while shooting, no gun choice popping up (only the "!"), keys instead of the clickable Tree and Menu buttons, and a key for auto fire.
- `src/ui/clean.ts`: while you play on a computer the page has no pointer and nothing on it takes clicks (`body.play`). The mouse is captured after Play, Continue, Redeploy, Resume, the tree and a lobby start. Browsers want a key or a click for that, and a second of rest after Esc, so every key and click tries again until it works.
- Before, the mouse was only captured by a click on the picture, so the pointer stayed on screen after every start.
- New guns: `#gunBang` ("! New gun, Press F") above the "!" for upgrade points. F opens and closes the choice, numbers pick. On phones nothing changes.
- `#keyBar` (T, M, E, Esc) takes the place of the buttons in the corner.
- E (`afKey` in `src/input/aim.ts`) switches the same auto fire that holding the trigger for 7 seconds locks. X on a controller does it too.
- Switches: `cleanHud`, `gunNote`, `autoKey`.
- `tests/lab.js`: the random abuse test presses E too.

## v0.105 · Dec 24, 4:40 AM — Settings made simple
- **Settings for players**: four tabs (Controls, Picture, Sound, Game) with about 40 settings, instead of one list of about 140. Short names, a line of explanation where one is needed, on/off switches, and Done always in reach.
- **Dev tools have their own button and a password.** Behind it: the test tools, the "Undo any change" switches, the gameplay log and the playtest report. The account remembers it: once per account, also after a reload, and with an online account on every computer. "Lock" closes them again and switches the test tools off.
- Only a salted hash of the password is in the code (src/dev/lock.ts says how to change it). The check runs in the browser, so it keeps the tools out of players' way but can't stop somebody who takes the page apart.
- "Reset to defaults" still resets everything, the hidden switches too.
- Fixed: Enter in a box of the settings on the title screen started a game. Keys pressed in the settings no longer reach the tank.
- The level boxes of the dev tools go to 100.
- Tested: every tab on computer, small window and phone sizes, wrong and right password, reload, lock, two online accounts and a guest on one browser, and what a lobby locks.

## v0.104 · Dec 24, 4:28 AM — Battle royale
- Battle royale: 100 tanks, one life each, a storm that closes in over about ten minutes, last one standing wins. Alone against 99 bots, or in a lobby, free for all or as a squad. Numbers and reasons: docs/battle-royale.md.
- Start at level 15, double XP from crates, a minimum level after every closing, a supply drop after each of the first five.
- Storm wall, violet air, the storm and the next circle on both maps, a strip with tanks left, kills and the storm's clock, a page with your place, watching the others, next match by itself in a lobby.
- Lobbies have room for 112 bots (was 64). Version 13 of the network format.
- The account counts battle royales, wins and the best place. Older account codes still work.
- Fixed: something see-through in front of the camera cut holes into water behind it. A kill was credited to whoever shot a tank last even when it died of something else long after.

## v0.103 · Dec 24, 4:00 AM — Bots on the move
- Fixed: the v0.102 cure for stuck bots wrote over the place a bot wanted to drive to, so bots with nothing to shoot at often stood still. In the test they spent 8 to 14% of the time standing, against 6% in v0.101. Now it is 4 to 5%.
- Stuck bots, counted again with the corrected code: 3 in 36 places with 60 bots each, about 40 before the cure.
- Tested: the same 36 places, 10 convoys, 8 counter-attacks (4 held), 4,000 steps of random input.

## v0.102 · Dec 24, 3:56 AM — Hills and lakes
- **The whole island has hills now**: rolling plains, steep jungle, dunes, long snowy ridges, up to about 45 m high. The ground around the main base and every outpost is level, so taking and holding them works as before.
- **Hills are cover**: shells hit them, bots don't see through them, homing guns don't lock through them, and targets behind a hill are not marked. The camera rises over the ground behind you, so first and third person stay clear on slopes.
- Uphill a tank is up to a third slower, downhill up to 10% faster. It leans with the slope.
- **44 lakes** (none in the desert). The shallows can be waded at about half speed, deep water stops tanks and crates. Shells that land in water splash. Bots drive around.
- Roads are laid along gentle slopes and painted onto the ground. Minimap and island map show hills by light and shadow, and lakes. Fewer ravines than before (147 instead of 420), because hills do part of their job.
- Fixed: bots and convoy trucks could stand still where steering rules cancelled each other out, most often at the main base. (That fix had a fault of its own, see v0.103.)
- Fixed before release: in a lobby, two players could get different obstacles when their menus had shown different islands. Lakes are part of the map check now.
- A kept island from an earlier version is replaced; tank, guns and upgrades come along, bases don't.
- Switch: "hills" in Settings (from the next map on). In a lobby everybody plays with hills.
- Tested: 36 places on four islands with 60 bots each, 9,000 steps of random input with hills and without, 20 convoys, 8 counter-attacks, 4 gunships, a lobby with three players including the host leaving. As fast as before: 0.3 to 0.8 ms a step, the same number of triangles.

## v0.101 · Dec 24, 3:21 AM — Your own fortress
- **The four fortresses are proper bases now** (snow fort, jungle temple, shipwreck camp, farm). They all read the same way: a wall all round, a main gate that turns to the nearest road, smaller side gates, a yard with a landing pad, the flag on the strongest building, and two banners at the main gate in the colour of whoever owns it.
- **5 soldiers instead of 3**, each with a guard post: two at the main gate, one at each side gate, one in the yard. At their post they look outwards and shoot at whatever comes within reach. Outside the walls they stand behind sandbags. When somebody gets into the yard they come in through the gate and fight there, then go back.
- They no longer waste shots on a wall that is in the way. They look for a better spot.
- **Slower replacements**: one by parachute every 50 seconds (was 25), and the clock starts when somebody is missed.
- **Landing pad**: after your own death and by airlift you land on it. On the pad your tank is repaired by 14% a second, elsewhere in the base by 5%.
- The army's tanks do 40% less damage to your soldiers, so a base without you in it holds about every second counter-attack: 7 of 12 in the test, 3 of 12 with the old layout.
- Switch: "fortPlan" in Settings brings back the old layouts with 3 soldiers (from the next map on). In a lobby everybody plays with the standard ones.
- Tested: 28 bases on one island (no crate, post or landing pad inside a wall), taking and relief in all four kinds, 12 counter-attacks, 12 attacks by rivals, 4,000 steps of random input, a lobby with three players, and a base whose owner becomes the host in the middle of the game.

## v0.100 · Dec 24, 2:55 AM — A fair fight
- (This was online as v1.0 for a few minutes. The number stays below 1.0 until the game is finished.)
- **Every gun levelled.** All guns of a stage went through the same tests: duels at 18, 45 and 85 m with a good and a poor aim, a group, a field of crates. At the last stage they scored between 71% and 158% of the middle gun; now between 90% and 116%. Each gun has one damage factor for it (`FAIR` in `src/data/guns.ts`).
- **Homing path is spray and pray.** Hornet, Killer Bees, Vampire Bat, Wasp Queen and Stinger Lance spray wide and steer weakly, only between about 20 and 60 m. Closer than that they do 60% of their damage, further out 55%.
- **Ricochets look for enemies.** Soap Opera and Rubber Duck shots kick off walls, rocks, the ground and tanks towards the nearest enemy they could plausibly have bounced to. Each hit on a tank costs 20% of the damage.
- **Open games list rewritten.** Question and answer travel in ordinary connection invitations now, which every matchmaking server passes on.
- Known: when bots duel each other, long-range guns still win too often and Killer Bees hardly ever, because bots back off out of their range.
- Switches: "fairGuns", "softHome", "luckyBounce" in Settings. In a lobby everybody plays with the standard ones.
- Tested: 15 minutes of match, 12,000 steps of random input, six played lives, and a lobby with three players over a matchmaking server: listed, joined with one click, joined in the middle of a match, host leaving.

## v0.99 · Dec 24, 1:55 AM — Stay on the list
- Fixed: the sign that puts an open lobby on the title screens hung on the host's picture. When that was slow or stood still, the game wasn't listed. It has its own timer now. Found while checking v0.98 on the live page.

## v0.98 · Dec 24, 1:46 AM — Open games
- **Public lobbies ("Open games").** The title screen lists games anybody can join: whose game it is, how many of 8 players, the mode, and whether it has begun. One click joins, also in the middle of a match.
- When you create a lobby you choose "Open to everybody" or "Only with the code". Open is the default, the game remembers your last choice, and you can switch while you wait. The code and the invite link work as before.
- When the host leaves, the next host's name is on the list a few seconds later.
- How it works without a server of our own: an open lobby takes one of six fixed names at the matchmaking server that already introduces players, and the title screen asks those six names every 8 seconds. So there can be six open games at the same time. No connection between players is made before somebody presses Join. As in every lobby, players are then connected directly to each other.
- Only games with the same version can be joined. Others are shown greyed out with their version.
- Works on the GitHub page, in the downloaded file and, among people who have the page, on claude.ai.
- Smaller things: shorter playtest note, tighter title screen in low windows so the list fits.
- Tested: five players and two open games at once with a real matchmaking server, switching to private and back, joining a running game, the first host leaving.

## v0.97 · Dec 24, 1:28 AM — Lightning strikes back
- **Lightning path balanced.** Measured on a dodging tank with an average player's aim, against the median gun of the same stage: one on one the Zapper did 67% at 30 m and 74% at 60 m, the Tesla Coil 67% and 82%, Storm Cloud 76% and 86%, Ball Lightning 89% and 65%, Jellyfish 77% at 30 m. Only Thunderdome was where it should be. Against four tanks standing together Tesla Coil and the finals already did about twice the median.
- So only the one-on-one side changed: a jump that finds nobody goes back into the target it came from. That adds up to 65% of the shell's damage when it is fresh and 10% at the end of its flight, a little less for guns with several jumps and much less for Thunderdome.
- Lightning jumps 290 units far instead of 240.
- Tesla Coil's direct hit went down a little (1.6 to 1.5), Jellyfish's too (1.25 to 1.15), Freezer's went up (1.25 to 1.4).
- Now, one on one at 30 and 60 m: Zapper 99% and 91%, Tesla Coil about 115%, Storm Cloud 123% and 99%, Ball Lightning 116% and 102%, Jellyfish 100% and 104%, Freezer 92% and 86%. These numbers move by 10 to 15% from one run to the next.
- Bolts are thick, bright and jagged. They used to be lines one dot wide at a fixed height, so on the base and on bridges they ran under the floor. One picture call for all of them instead of one each.
- New sound for lightning: a dry snap and a short falling buzz.
- The gun cards count the second strike in "Damage".
- Switch: "Lightning that finds nobody to jump to strikes the same target again". In a lobby the host's choice counts.

## v0.96 · Dec 24, 1:19 AM — In rhythm
- **Fixed: fire rate off kilter.** Barrels that take turns (Pincer, Sprinkler, Killer Bees, all rings and many final guns) lost their order when you let go of the fire button and pressed again before the reload was over, when you sprinted, when Fire Rate went up, or when the turret had to catch up with your aim. Then two or more fired together, followed by a pause of up to 2.8 times the right length, and it stayed like that. Every barrel's clock now counts in reloads instead of seconds, and barrels wait together. Measured over 30 random bursts for seven guns: the longest pause went from 2.84 to 1.07 times the right one, and 1.07 is the length of one picture. Damage per second is the same. Bots had it too.
- **Fixed: thrown out of the game.** Holding Shift (sprint) and turning the mouse wheel over a menu that scrolls could make the browser go back a page. Found by the random-input test. Sideways scrolling is blocked everywhere now.
- Painted menus: title, buttons, panels, leaderboard and kill feed in the style of the island, chipped paint on the big titles. The same "Painted look" switch turns it off.
- Bushes and tree crowns have more and smaller leaves, dry brush is made of leaves too (it looked like a crystal).
- The level line at the bottom has a dark edge, so it can be read on sand and snow. The compass no longer shows behind the account, pause and end screens.

## v0.95 · Dec 24, 12:47 AM — The painted island
- **New art style for the whole game: a painted war diorama.** Researched first: Valve's paper on the look of Team Fortress 2, how Fortnite-style props are made, and how painted games light grass and leaves. What came out of it: warm sun against cool shadows (never black), big shapes with quiet surfaces, light worn edges, bright readable loot.
- Surfaces: one hand-made brush texture on everything, with warmer and cooler patches, scratches and chips. Every box, plate, wall and barrel has a light, ragged, worn edge. Metal shines a little, wood doesn't. Hollows are darker and a bit violet, things are dusty at the foot.
- Sky: a painted one with drifting clouds, a sun with a glow, far hills in the haze, stars at night, grey in a storm. It used to be one flat color.
- Island: four new ground paints (sand ripples, grass tufts, snow drifts, jungle floor), cloud shadows that drift over the land, layered earth on the cliffs, lighter roads.
- Sea: turquoise shallows, deep blue further out, light on the swell, two lines of foam that roll in.
- Trees and bushes: crowns made of leaves instead of smooth lumps, sunny on top and cool below.
- Tanks: camouflage in a darker tone of your own color, a star on the roof, a bedroll, two cans, tail lights, a light band behind the muzzle. Hats have worn edges too.
- Soldiers: sturdier, with bigger heads, hands and boots, clearer uniforms and leather gear. How they are hit has not changed.
- Shots have a pale hot core in a rim of their color. Explosions and smoke are drawn in clear steps, like in a comic.
- Garage: painted walls, real crates and drums, warmer light.
- The drone camera stays: lines, edges and grain are finer, colors are much richer. A dark band behind the compass keeps it readable against the bright sky.
- Speed: same number of triangles and draw calls as v0.94, same work for the processor. The graphics card does more for each dot of the picture, and the automatic quality still steps in if it ever gets tight. PCs without a graphics card get a lighter version without brush strokes on objects: 3 to 14 percent more work than before.
- Switch: "Painted look" in Settings under "Undo any change". Off is exactly the look of v0.94 (it reloads the page).
- Not tested on a real graphics card yet.

## v0.94 · Dec 23, 9:43 PM — Prestige in the lobby, rank for life
- Prestiges now belong to the lobby they were earned in (alone: to the island, also when you continue it). There each one brings 5 points, 10% more XP and 2% more damage and health, and double XP up to level 60, until you leave. Everybody starts at zero.
- The account counts all of them for good: rank, stars, headgear. No advantage in a game.
- Waiting room: rank and stars of every player. In the game: stars next to the name (on the tank and in the list), and P1, P2... for prestiges in this lobby.
- Switch: "Everybody starts a lobby or an island without prestiges". Off brings back v0.86 to v0.93, where the account's prestiges helped everywhere. In a lobby the host's choice counts.

## v0.93 · Dec 23, 4:16 PM — Small polish
- Kill feed: finding its place made the browser lay out the whole page on every kill (0.43 ms, now 0.02 ms). Done once a second at most.
- Mouse: a handler for the upgrade panel measured the page on every mouse movement, even while aiming. Not any more.
- Title screen: mission and controls fit at 1280x720, 1366x650, 1366x768, 1440x900, 1536x730, 1920x960 and 2560x1300 without scrolling. Shorter text for "Hold them".
- 57 new call signs. A bot only gets a number when no free name turns up.
- Measured: game step no slower than v0.90. First and second stage guns are within about 30% of each other, nothing changed there.

## v0.92 · Dec 23, 1:57 PM — Fairer final guns
- Final guns measured on a dodging tank, twice, at 30, 60 and 100 m. Sticky Bomb was at about 170% of the median gun and is at about 130% now. Black Hole went from about 40% to about 105%, Hangover from about 60% to about 85%, Lava Lamp from about 70% to about 90%. Switch: the gun tuning switch in Settings puts the old values back.
- Taking over as host: the lowest bots become the recruits, so the mix stays.
- Convoys, raids, gunships and commanders never take the place of a commander or a supply truck any more.

## v0.91 · Dec 23, 12:36 PM — A fair start
- Recruits: 42% of all bots stay at level 1 to 14, shoot badly, and are worth at least an eighth of a tank of your own level. The other bots start around your level or below, 1 in 5 of them a little above. Bots that fall far behind you are replaced out of sight. Switch: "Two in five bots are recruits".
- No camping: the boss and strong bots leave a new tank alone for 45 s (others 9 s) unless it shoots at them. The boss leaves the area after destroying somebody. New tanks start at least 4200 units from the boss and 2600 from other players in free for all. "Start again at your base" picks the nearest base where nobody is waiting. Switch: "New tanks are left alone at first, and nobody camps where you start".
- Bots and the boss don't hunt players 10 or more levels below them unless shot at.
- The boss no longer vanishes without a trace when you start again alone.
- Spawn shield: at least 3 s, even while firing (it used to end after 0.4 s).
- Homing: half the turning, less in the second half of the flight, only targets within 60 degrees ahead and 340 units (was 420). Killer Bees damage per sting 0.45 to 0.36. Measured on a dodging tank they went from 2.5 to 3.6 times the median final gun to about average. Switch: "Homing shells turn less, and Killer Bees hit less hard".
- No two bots with the same name on the leaderboard.
- Settings switch for the compass markers (it was missing). New switches sorted into the right group.
- Death screen: buttons above the note box, two by two in low windows. Phones: settings open in the middle with a Done button, Stats scrolls into view, no keyboard page. Smaller gun cards in low windows. Lobby room in line with the other menus.
- Tested: every new undo switch off, 90 minutes of long matches, 24 minutes of memory (levels off at 92 MB), random-input lobbies with three players.

## v0.90 · Dec 23, 10:59 AM — One look
- **One look for everything.** Three typefaces instead of a mix of four or five: a military stencil for big titles, the terminal font for everything the drone screen says, and one clear font for sentences, buttons and lists. They are inside the game now, so it looks the same on every computer, doesn't wait for Google's servers and works offline.
- **Readouts a fifth bigger.** The terminal font draws small letters. Compass, leaderboard, kill feed, upgrade list, map key and buttons are all easier to read.
- The same sharp corners and the same buttons on the title screen, the menu, the garage, the lobby, the account page and the end screen. "Upgrade" looks like its neighbours Tree and Menu, in amber.
- **Settings sorted** into Sound, Mouse and camera, Driving, Picture and Reports. What is only for touch shows on phones only.
- The account and lobby pages are laid out like the menu, with the island in view. Your record and your best tanks are in a panel on the right.
- The end screen has the same list of buttons as the menu, and Leave game.
- The commanders' names on the island map are in lighter versions of their colours: the dark blue one was hard to read.
- While the map, the upgrade wheel or the tree is open, buttons and big messages step back.
- Nothing to undo: it is only looks.

## v0.89 · Dec 23, 10:49 AM — Know your guns
- **Upgrade pop-ups say what you get.** Every card now has what the gun does and what it is good for, in two short sentences; its damage a second, range and shell speed, worked out with the upgrades you have; a white mark where your present gun stands, with an arrow for clearly better or worse; what is special about it (splits, homing, burns, goes through 5 and so on); and which guns it can become later. The pop-up sits lower on the screen, so you still see what is ahead of you.
- The card in the gun tree (T) says exactly the same, for all 48 guns.
- **Leaderboard**, at the top left: the eight highest scores on the island, bots, rival commanders and friends together, with level, bases and score. Your own place is always in it, even when you are number 30. In a lobby it hangs under the list of players.
- The commanders level up like everybody else now, instead of standing at 30.
- **Your five best tanks ever** are on your account page, and the end screen says when a tank makes the list.
- Undo: Settings, "New guns come with a full description" and "Leaderboard".

## v0.88 · Dec 23, 10:31 AM — Your flag
- **Choose your flag**, on a new page in the garage: 13 emblems in your own colour (star, chevrons, skull, lightning, wings, swords and so on) or one of 60 countries. It flies over every base you own. In a lobby everybody sees whose base it is by the flag as well as the colour. All flags are drawn in code; coats of arms are simplified.
- **Colors you used lately** are at the top of the color page: first what your tank already wears, then the last twelve you picked, custom ones included. Matching a barrel to a turret is one click now, no picker.
- **A yarmulke**, with a woven border. It takes any color, like the other hats.
- The flag you can wear shows the flag you chose.
- The tank in the garage turns to show what you are changing: the gun used to hide the hat you were choosing.
- The rival commanders fly emblems of their own.

## v0.87 · Dec 23, 10:23 AM — Menu, compass and straight shots
- **Soap Opera shoots where you aim.** Its shells weave, but they only ever swung out to one side and came back, never crossing the line you aim along: at close range they passed the target 68 units to the side, almost three times the tank's half width. Now they weave around the line, at most half a tank to either side, and miss by 7 at that range, like the basic gun. Jelly had the same fault. All 48 guns were measured. (Reported by Dr Israel.)
- **Esc opens the menu**: Resume, Stats, Controls, Settings, Fullscreen, Customize your tank and Leave game. Alone the game stops meanwhile, and leaving keeps your island for Continue. In a lobby it goes on. A Menu button is at the top left as well.
- **Stats**: this tank (time, destroyed, shots, hits, damage dealt and taken), where your XP came from, and your account.
- **Fullscreen button** on the title screen and in the menu, and Settings on the title screen too. In Chrome, Esc still opens the menu in fullscreen; hold it to leave fullscreen.
- **Pings on the compass**: your markers, a base of yours under attack (a red flag), events, and teammates in Team up. What lies behind you waits at the end of the tape on the side to turn to. The compass is half as wide again.
- **Distances make sense.** A thousand steps used to be called a kilometre, so a base "6 km" away was half a minute's drive. A tank is five metres long now, and everything else follows from that: the same base is 600 m away.
- **Markers land where you look.** X marked no further than your gun reaches, so a marker on a far landmark fell down in front of you. Now it lands on the base or landmark you are looking at, exactly, and says its name.
- Fixed: on phones the account page opened scrolled to the bottom. The glow of a base's windows is prepared on the title screen, not at the first nightfall.
- Undo: Settings, "Esc opens the menu" and "Weaving shells swing to both sides".

## v0.86 · Dec 23, 9:56 AM — Prestige forever
- **Accounts.** Your prestiges, your rank and your record belong to you now: every island, every lobby, and still there after you close the browser. They are on the title screen, under your name. It is kept in this browser, without a password; "Copy account code" takes it to another computer, and is your copy if the browser's data is ever cleared.
- **Prestige as often as you like.** Each one gives you, for good and in every game: 10% more XP (no limit), 2% more damage and health (up to 40% at 20 prestiges), and 5 more upgrade points (until a level 60 tank has every upgrade).
- **The way back is quicker.** After your first prestige, XP counts double up to level 60.
- Worked out from measured XP: one round from level 20 back to 80 takes about 62 minutes alone after the first prestige, 45 after the fifth and 34 after the tenth. With ten bases it is 43, 34 and 27.
- **Fifteen ranks** with badges, from Private to General of the Army at 50 prestiges. In a lobby everybody sees yours. The stars go on after the last rank.
- **Headgear you have to earn**, in the garage: combat helmet (1 prestige), beret (2), officer's cap (5), general's cap (10).
- Rival commanders you meet have most of your prestiges too, so they stay a match for you.
- Prestiges from before this version are carried over.
- A game with friends where everybody should be equal: the host can switch off the extra strength, or the accounts altogether, in Settings before creating the lobby.
- Undo: Settings, "Prestiges belong to your account and count in every game" and "Every prestige adds 2% damage and health".
- For developers: docs/prestige.md.

## v0.85 · Dec 23, 9:46 AM — Rival commanders
- **No more army assaults on your bases.** Other tanks want them now, for the XP, like you do: four commanders, Col. Drake, Maj. Stone, Capt. Vega and Gen. Kruger. They drive from base to base, beat the soldiers in them, fly their own flag there and fight about as well as you do at your level.
- **The warning comes when your first soldier is down to half his health.** The strip at the top says which base, who wants it, how far it is and how long it holds, with an arrow. It beats red on both maps and in the counter at the top.
- **There is time to get there: about 45 seconds.** In that time a tank without Move Speed reaches 6% of the bases across country and 12% on roads. With full Move Speed it is 25%, and 42% on roads. Or drive to the nearest base of yours, press M and fly: that takes 6 seconds.
- Hold it and you get 300 XP or more. A commander is worth half as much again as another tank of his level. If you don't come, your soldiers win on their own one time in four.
- They come one at a time, with a rest in between: about four minutes with one or two bases, 75 seconds when you hold most of the island. A base you have just taken is left alone for a while.
- Take one of theirs and the owner may come to defend it. Each of them holds four bases at most, so there are always some of the army's left.
- In Free for all your friends set off the same alarm when they go for a base of yours.
- The island map says who holds how many. The feed on the right says when a commander takes a base.
- Continue brings the commanders' bases back too.
- Undo: Settings, "Rival commanders take bases and come for yours". Off, the army counter-attacks as before.
- For developers: docs/rivals.md, with the measurements.

## v0.84 · Dec 23, 9:25 AM — Come back stronger
- **Your bases bring you back.** Destroyed? Every base you own is worth ten levels: 1 base, level 11; 3, level 31; 6, level 60. Past that each one is worth one more, up to 75 with 21 bases or more, so the last stretch to a prestige is always yours to earn.
- **Never higher than where you were.** The level you were destroyed at is the limit, also right after a prestige. So losing on purpose never pays.
- **Your build comes back.** The same guns and the upgrades you bought, in the order you bought them, as far as the new level allows. "Choose a new build instead" on the end screen gives you the level with everything still to choose.
- In a team the whole team's bases count, for everybody in it. Whoever joins late starts at that level too, but not above the best tank in the team.
- **Your bases are counted at the top of the screen**, under the compass, always: a flag, how many of the 28, a mark for each one (yours lit, other players' in their colour, the army's dark) and the XP they add. All 28 give 140% more XP; there is no limit below that. It lights up when you take one and turns red when you lose one.
- The end screen says what level you come back at and why. The Continue button on the title screen does too.
- The game says "bases" now where it said "outposts", like everybody does. The big one in the middle is the main base.
- Undo: Settings, "Every base you hold brings you back 10 levels higher" and "Your bases counted at the top of the screen".

## v0.83 · Dec 23, 9:12 AM — The base no longer stops the game
- **Fixed: the game could freeze and stop near the center base.** v0.82 taught the big round XP drops to step aside for the camera, with a mistake in it: the first one that came into view stopped the picture, and after a second and a half the game gave up with an error message. They lie on the platforms of the center base, so that is where it happened.
- A model that can't be made is now replaced by a plain crate, instead of taking the whole picture down with it.
- Why the tests missed it: the game catches its own mistakes and carries on, and most of my test tools only counted the ones it didn't catch. They count both now, and a new test drives to every kind of place and draws everything there is before a version may go out.
- Nothing to undo.

## v0.82 · Dec 23, 8:58 AM — Steady camera
- **The camera holds still near structures.** It used to jump up over low walls, zoom in against tall ones, rise near ledges and duck under roofs, and flipped between them while you drove. One lap around the base made it travel 5,470 in and out and change direction 58 times. Now: 0.
- Instead, what stands between the camera and your tank is left out of the picture: walls, platforms, outposts, landmarks, bridges and the big round drops. The foot of a wall stays visible, so you still see where it is. Trees and rocks turn to glass as before.
- Under a walkway the camera still goes down with you, but only when your tank is under it, and gently.
- Aiming isn't affected: the crosshair has always looked past your tank. It is steadier near walls now, because the camera is.
- Undo: Settings, "Camera holds still near walls, and what is in the way turns see-through".

## v0.81 · Dec 23, 8:51 AM — Smoother
- **Half the work.** One step of the game (tanks, crates, shells, soldiers, bots) took 2.0 ms on the test computer and takes 1.0 now. The same match from the same random numbers comes out identical, step for step, over 18,000 steps.
- How: browsers keep a hidden plan for every order in which something gets its properties. 51 tanks had 26 plans, shells 18, bots' minds 24, so the browser looked everything up the slow way. Now everything of a kind is born complete, in one order (src/core/forms.ts), and has one plan.
- **Less litter.** 1,220 KB of throwaway numbers per picture became 520 KB. Browsers stop for a moment to clear that away, several times a second, which is the kind of thing that feels like a low frame rate while the counter reads high.
- Track marks are written down once instead of up to 1,700 times per picture; the graphics card fades them. What stands still or is hidden is no longer worked out again for every picture. Drawing takes 7% less.
- **Hitches.** Five kinds of drawing programs were only prepared when they were first needed: the searchlights over the base at the first dusk, name tags after nobody was around, an umbrella you look through. They are prepared on the title screen now, also for what lies outside the picture. None is made during play any more, over a day and a night of fighting.
- The upgrade panel's "!" no longer makes the browser lay out the whole page four times a second.
- Smoke right beside the camera fades out sooner.
- Nothing to undo: it plays and looks as before.

## v0.80 · Dec 23, 6:53 AM — Fire and smoke
- **Fire and smoke.** A destroyed tank goes up in a fireball, burns for three to four seconds and sends up a column of smoke that swells, drifts with the wind and thins out. Before, it was a handful of grey cubes.
- The same fire for shells that explode, meteors and helicopters that come down.
- A little dust behind tanks that drive fast, in the colour of the ground. Yours too.
- What it costs: each lump is written down once, when it is born, and the graphics card does the rest. Three draw calls, only while something burns or drives fast. Five burning tanks at once: 3% per picture on a computer without a graphics card.
- Fixed: the name of a tank that drove past right beside the camera filled half the screen. Names keep the same size on the screen now.
- Undo: Settings, "Round smoke and fire, and dust behind fast tanks".

## v0.79 · Dec 23, 6:36 AM — A closer look
- **Eleven landmarks in more detail:** special ops camp, landing craft, coastal battery, jungle bunker, submarine, field hospital, landing zone, downed bomber, radar station, missile site and oil pump. Seams in the concrete, doors with hinges, vents and chimneys, railings, rungs, tyres and rust on the landing craft, guns in the bunker's slits, barbed wire, bars on the containers, icicles, stencilled numbers, a proper ambulance.
- Tents are canvas now: low walls, a roof that sags a little, eaves, poles and guy ropes. They were solid wedges.
- What it costs: nothing extra to draw one by one, every landmark is still the same 1 to 8 pieces. 1,000 to 2,400 more triangles for the one or two you can see. They are still put together in steps of at most 3.5 ms while you drive towards them.
- What is solid hasn't changed: the new parts are only for the eye.
- Tested with three players pressing random keys and buttons in one lobby (2,800 actions, people leaving and coming back nine times, the host too): no errors, everybody could play on.
- Undo: Settings, "Detailed tanks, trees, rocks, crates and landmarks".

## v0.78 · Dec 23, 6:12 AM — Solid ground
- **Ground cover.** Grass in the plains and the jungle, dry tufts and pebbles in the desert and on the beach, lumps of snow in the tundra. It keeps off roads, ravines, the base and the outposts. Grass sways a little and lies down where your tank stands.
- It is only for the eye: too low to hide anybody, and nothing stops or slows you.
- What it costs: two draw calls and about 16,000 small triangles, 0.01 ms per picture while driving. Without a graphics card it would be 3% per picture, so there, and on the two lowest quality steps, it stays off.
- Fixed: zooming with the mouse wheel while sprinting always went the same way (with Shift held, browsers report the wheel as moving sideways).
- Fixed: a sideways swipe on a touchpad, or Shift with the wheel, could count as the browser's "back" and throw you out of the match.
- Fixed: a right click on the menu or on a panel opened the browser's own menu over the game. Text boxes still have it, for pasting a lobby code.
- Tested with 2,100 random key presses, clicks, window sizes, deaths and settings, in the mode for computers with a graphics card: no errors, and the game could be played on every time.
- Undo: Settings, "Grass, pebbles and lumps of snow on the ground near you".

## v0.77 · Dec 23, 5:29 AM — Wrecks, and a shorter climb
- **A shorter climb after 60.** Level 61 still takes 6,000 XP, but every level after it only 2.5% more than the one before, it was 5%. Level 80 takes 9,600 on its own (it was 15,200), level 100 takes 15,700 (it was 40,200).
- Measured with an automatic player that earns about 2,400 XP a minute above level 60 without any outposts: 60 to 80 takes about 65 minutes (it was 85), or 45 with ten outposts. 80 to 100 takes about 1 hour 45 minutes (it was over 3 and a half hours), or 70 minutes with ten outposts.
- A tank you left at a high level keeps its level when you press Continue.
- Undo: Settings, "Levels after 60 get harder more slowly". Everybody keeps their level when you switch it.
- A destroyed tank leaves a wreck: the turret is thrown off with its guns and lands next to it, the burnt hull smokes for seven seconds and sinks away. Works for every class, shape and for the supply trucks, yours too.
- Wrecks are only for show: you drive and shoot straight through them, and they don't hide anybody.
- They use the shapes the tank was drawn with, which are already in memory, so nothing has to be built at the moment of an explosion. At most seven at a time, and only near you.
- Scorch marks are round now.
- Undo: Settings, "Destroyed tanks leave a burning wreck for a few seconds".

## v0.76 · Dec 23, 4:32 AM — Hold what you have
- Bases used to be safe as soon as you drove away: an automatic player with 10 of them lost one in 24 minutes. Now that each one gives XP, the army also attacks outposts nobody is near, once you own three or more.
- The line at the top says which one is under attack, how far away it is and how long it can hold: 110 seconds. Your soldiers there win on their own about 40 times in 100, otherwise it falls to the army and its strong guards move back in.
- You can fly there from any of your own outposts (M). When you arrive, the attackers are real tanks and the countdown starts over.
- These attacks take the place of other events, they are not extra: about one counter-attack every four to five minutes with 14 outposts, near or far.
- Undo: Settings, "It also attacks the ones you are far away from".

## v0.75 · Dec 23, 3:58 AM — Tank tracks
- Tanks leave real tracks: two continuous rows of links that follow every turn and fade out, instead of loose squares that shrink. Still one draw call for all of them.
- Tanks far out of sight no longer leave marks. There is only room for 1,600 on the whole island, and they used most of it, so your own tracks were cut short.
- On a phone the prestige button says that it has to be held.

## v0.74 · Dec 23, 3:48 AM — A fair new start
- **Prestige:** you go back to level 20 while everything around you is level 80, so now the strong tanks nearby go up in a golden blast (no XP for them), the others leave, and new ones come at about your level. In a lobby the bots belong to everybody, so there you are moved instead: to your nearest outpost, or to a quiet spot.
- The choice of a new gun waits until the prestige message is gone, and you are shielded for 8 seconds.
- Whatever stands between the camera and your tank turns into one even, faint shape instead of dozens of overlapping see-through pieces. It uses the model that is already in memory, so passing a tree costs less than before.
- Beach umbrellas no longer hide your tank.

## v0.73 · Dec 23, 3:36 AM — Bases and prestige
- **XP for bases.** Every outpost you hold makes all XP worth 5% more, at any level: 10 of them are +50%, all 28 are +140%. The XP line shows it ("+15% XP"), and so do the messages when you take or lose one.
- **Strong guards.** The army's men at an outpost always have 420 health and hit for 11, whatever your level (they had 120 health and got weaker against low levels). An automatic player took none of 16 at levels 8 and 25, 6 of 8 at levels 45 and 60, and 7 of 8 at level 75. A guard is worth 190 XP now. Your own soldiers and the landmarks are as before.
- Taking an outpost past level 60 brings a tenth of the next level instead of a flat 400 XP.
- **Maps.** An outpost that belongs to a player glows and flies a flag in that player's colour, on the small map and the big one.
- **Prestige.** From level 80, hold G (or the button) for a second: back to level 20 in the basic tank, nothing upgraded, 25 points to spend. Every prestige adds 5 more: 30 the second time, 35 the third. A tank that starts at level 1 after being destroyed also gets those extra points. They end when you leave the lobby or start a new island; Continue keeps them. A star next to your level shows how often you have done it, and others in a lobby see it too.
- The farm, the jungle temple, the ice fort and the shipwreck are rebuilt: boards and battens, stone courses, ice blocks and battlements, planks and crates. They still go up in small steps before you can see them.
- Undo switches: "Every outpost you hold gives 5% more XP", "Outpost guards are always tough, whatever your level", "Prestige from level 80".

## v0.72 · Dec 23, 3:03 AM — The long climb
- Levels go to 100. The first 60 are the same as before.
- Level 61 takes 6,000 XP (level 60 took about 700), and every level after it 5% more than the one before. Level 100 takes about 40,000 on its own.
- After 60 every second level brings an upgrade point (62, 64, 66 and so on): 79 points in all at level 100 instead of 59.
- Every level still adds 3 health. Size, weight and view stop growing at 60, so a level 100 tank is no bigger target than a level 60 one.
- Bots, bosses, raiders, convoys and gunships go up to 100 with you. A tank above 60 is worth only a little more XP than a level 60 one, or the climb would pay for itself.
- Messages at 60, 70 (Sergeant), 80 (Captain), 90 (Colonel) and 100. Past 60 the XP line says how much is left to the next level.
- Undo: Settings, "Levels go to 100, with a long climb after 60". In a lobby everybody plays with it on.

## v0.71 · Dec 23, 2:38 AM — Boots, blades and wheels
- New soldiers in all four kinds (army, special ops, yours, another player's): helmet with goggles or night vision, plate carrier with magazines, pack, knee pads, boots and a proper rifle.
- They run with a smooth, continuous step and come to a stop instead of switching between three fixed poses. The graphics card moves the legs, so a whole kind of soldier is one draw call instead of up to three.
- Soldiers further away use a simpler version with half the triangles.
- New transport helicopter and new gunship. Each body is one draw call instead of about 30, and they throw a shadow on the ground.
- New supply truck and wrecked jeep.
- The switch from v0.70, "Detailed tanks, trees, rocks and crates", brings back the old ones.

## v0.70 · Dec 23, 2:23 AM — New metal
- Every tank is rebuilt: tracks with links and road wheels, sloped hull, cast turret with a hatch, headlights, exhausts, an aerial and a hollow barrel. All seven garage shapes got the same care. Size, hit area and where shots come out are unchanged.
- New crates (planks, frame, braces), fuel drums, ammo boxes, depots, rocks, firs, palms, oaks, jungle trees, cactuses, logs and hay bales. Leaves are real folded leaves now.
- Soft shading in corners, under edges and at the foot of things, plus small differences in colour, are painted into the models when they are made. They cost nothing while you play.
- To pay for it: a picture now has about 37,000 triangles instead of 60,000. Flat ground is drawn in large squares, every shot has 92 corners instead of 540, and shots behind you are not drawn at all.
- Outposts and landmarks are put up in steps of about a millisecond before you can see them. The longest step went from 22 ms to about 7 ms on a slow computer.
- Tanks of every class and crates of every land are made ahead of time, so the first one never costs a frame.
- Undo: Settings, "Detailed tanks, trees, rocks and crates" (reloads the page).

## v0.69 · Dec 23, 1:41 AM — Quarter by quarter
**Quarter by quarter**
- At 7, 14, 21 and 28 outposts you get a big message and 800 to 3,200 XP.
- The army pushes back: the more you hold, the more often it counter-attacks. From half the island on it brings one more tank, from three quarters two more.

**Gunship**
- It brakes just before it opens fire and nearly hangs in the air until the burst is over. Aiming straight at it hit nothing before; now about half the shots hit. Aiming ahead of it still hits every time.
- The message says so: aim up, and well ahead of it while it moves.

**Fixed**
- "Esc free mouse" no longer lies on top of the event line.
- Big messages wait until the gun picker is closed.

## v0.68 · Dec 23, 1:23 AM — Carry on later
**Carry on later**
- Games you play alone are kept in your browser every few seconds, and when you close the page. The title screen then has a Continue button that shows your level, gun and outposts.
- You get the same island back, with your outposts, your soldiers in them, your tank where you left it, its upgrades and the time of day.
- When you are destroyed, the outposts stay yours and you start again in one of them with a new tank. Without any outposts that run is over.
- "New island" starts from scratch. Your old run is only replaced once the new one is at level 5 or has an outpost, so a wrong click costs nothing.
- It stays on this computer and in this browser. Lobby games are not kept.

**Fixed**
- The first helicopter, supply drop or counter-attack of a match could cause a short stutter, because the graphics driver only prepared their look at that moment. That happens on the title screen now.
- On smaller laptop screens the list of keys on the title screen was cut off.

Undo: Settings > Undo any change > Map and base > "Keep your island, outposts and tank for next time".

## v0.67 · Dec 23, 1:08 AM — A fuller island
**Fixed**
- The island emptied out in long matches: after 15 minutes only 30 to 37 of the 60 bots were left, because a destroyed one was replaced every two seconds at best. The more are missing, the faster they come back now. In the same test the number stays between 54 and 61.
- Things appeared out of nowhere in the middle of the picture, and the longer view since v0.65 made that easier to see. New bots, crates and soldiers now turn up behind you or out of sight. In five minutes of play this went from 50 to 65 cases to about 6, most of them very far away.

No switch for this one: both are repairs. v0.66 is saved in case you want to go back.

## v0.66 · Dec 23, 12:47 AM — Heat camera and markers
**Heat camera**
- At night, tanks and soldiers glow pale against the dark ground, like on the drone's heat camera. You can see who is out there without having your searchlight on them. Your own tank stays dark.
- The gunship glows a little too.

**Markers**
- Press X to put a marker on the spot under your crosshair. Look at it and press X again to take it away.
- Or open the island map (M) and click anywhere. On a phone, tap the map.
- A pin shows where it is, with the distance. When it is behind you, an arrow at the edge of the screen shows the way. It goes away when you get there.
- In a team lobby everybody sees each other's markers, in each player's colour.
- While the island map is open, the mouse moves a pointer on it instead of the camera. You keep driving with WASD.

**Fixed**
- At night, the arrow to the base covered its own distance when it was at the left or right edge.

Everybody needs v0.66 to play together.

Undo: Settings > Undo any change > Looks, sound and speed > "Tanks and soldiers stand out at night", and Menus and HUD > "Markers".

## v0.65 · Dec 23, 12:31 AM — Gunship
**Gunship**
- A new event from level 10 on: an army helicopter comes in, circles one of the players and fires its two cannons in bursts. It flies over trees and walls, so you have to aim up.
- It has 2.6 times the health of a tank of its level. In tests it took 23 to 48 seconds to shoot it down with a plain gun, and it took about half the player's health. Standing still kills you in about 20 seconds.
- Shot down, it spins, trails smoke and crashes. It gives double XP and leaves nine crates. If nobody gets it within two minutes, it turns back.
- You hear the rotor from far away. Its lights blink, so you can find it at night.
- Bots and army soldiers leave it alone. Your own soldiers at an outpost do shoot at it. Works in lobbies, also when the host leaves.

**See further**
- When your graphics card draws the fine picture and still keeps up with your screen, the view reaches 5.7 km instead of 4.6 km, and the haze starts later. The base and the outposts show up on the horizon much earlier.
- It goes back by itself when the frame rate drops. Weak computers are not affected.
- I can't test this on a real graphics card here. If it costs you frames, there is a switch.

Undo: Settings > Undo any change > Map and base > "The army sends a gunship now and then", and Looks, sound and speed > "See further when the graphics card has room to spare".

## v0.64 · Dec 23, 12:19 AM — New title screen
**Start, pause and end screens (computer)**
- They use the whole window now. The menu is on the left, and the island stays visible behind it instead of a dark sheet over everything.
- The panel on the right says what the game is about in three steps (level up, take outposts, hold them) and lists every key.
- The pause screen shows level, score and outposts, and has buttons for Settings and Customize your tank.
- On the end screen the buttons to play on come first. The report form moved below them. "Start again at your ice fort" stands out more.
- On phones and in small windows nothing changes.

**Bots**
- They use radio call signs (Viper, Razor, Warthog, Bravo) instead of Pickle, Noodle and Bean.

**Fixed**
- The gun picker stayed open behind the end screen when you were destroyed with a new gun waiting.
- Name tags no longer clutter the picture behind a menu.

Undo: Settings > Undo any change > Menus and HUD > "Start and pause screens that use the whole window", and Looks, sound and speed > "Bots use radio call signs".

## v0.63 · Dec 23, 12:08 AM — Your own soldiers
**Your own soldiers**
- A second after you take an outpost, three soldiers of yours come down by parachute. They have a gold band on the helmet, gold armbands and a gold patch on the pack, and they shoot at any tank that comes near except yours.
- Losses are made up: one more jumps in every 25 seconds, but never into a fight.
- Your shells fly past them and driving over them only pushes them aside.
- The army now has to beat your soldiers before it can take an outpost back. In 12 test attacks with nobody there to help, they won 3, and otherwise held out for 67 to 140 seconds.

**In lobbies**
- Everyone's soldiers fight for their own player. To you, the soldiers of another player wear red instead of gold. You have to beat them before you can take his outpost.
- In a team lobby the whole team shares them.
- Everybody needs v0.63 to play together.

Undo: Settings > Undo any change > Map and base > "Soldiers of your own guard the outposts you took".

## v0.62 · Dec 22, 11:50 PM — Boots on the ground
**Soldiers**
- Guards have a new model: boots, knee pads, vest with pouches, backpack, helmet and a rifle held in both hands. Their legs move when they walk. Before, they were a cone with a ball on top.
- Special ops wear black, with green night vision goggles that glow in the dark, and carry a longer rifle.
- They are as easy to hit as before, and cost no measurable frame time here.

**Names and health bars**
- They no longer show through walls. You see the name when you can see the tank. Teammates in a team lobby always stay visible.
- Fixed: the health bar of a tank or crate up on a platform was drawn at ground level.

**Small fixes**
- The joints in the ice fort walls let bright slits of light through. Closed.
- The kill feed called every guard on the island "Base guards", also those of a farm or an ice fort. It says "Guards" now.
- At night, the arrow to the base no longer lies on top of the event line.

Undo: Settings > Undo any change > Menus and HUD > "Names and health bars hide behind walls", and Looks, sound and speed > "Detailed soldiers that walk".

## v0.61 · Dec 22, 11:37 PM — Counter-attacks and airlifts
**Counter-attacks**
- New event once you hold an outpost: three to six army tanks gather about 3 km away, then drive in to take it back. The event line shows which outpost, how far it is and how many tanks are left. A red light stands over it.
- They need 18 seconds inside with none of the owners there. If you are inside, it does not fall. After the alarm you have about 40 seconds to get there.
- Destroy them all and you get 300 XP (more at low levels) on top of the kills. If it falls, the guards move back in.
- Their level follows yours. They only fight players. In a lobby they send one more tank for each extra owner nearby.

**Airlift**
- Stand in an outpost of yours with nobody shooting at you for 4 seconds, press M and click another one of yours. A helicopter comes in, lifts your tank, and sets you down there about six seconds later.
- A hit while it is still coming in calls it off. You can't be hurt in the air, and have 3 seconds of shield after landing.
- The mouse stays captured: on the map it moves a pointer instead of the camera, and you aim again right after. On a phone you tap the map and then the outpost.
- In a lobby your friends see the helicopter carry you too.

**In lobbies**
- Everybody needs v0.61 to play together.

Undo: Settings > Undo any change > Map and base > "The army counter-attacks outposts you took" and "Airlift between your outposts".

## v0.60 · Dec 22, 11:03 PM — Taking outposts
**Taking outposts**
- All 28 outposts (ice forts, jungle temples, shipwrecks, farms) can be taken. Clear out the guards, then stay inside for 7 seconds with no other tank in there. A line at the bottom shows how many guards are left and how far you are.
- Taken: your flag goes up and you get 400 XP (more while you are at a low level, like all XP).
- An outpost of yours repairs you 5% a second once nobody has hit you for 3 seconds. The army does not come back to it, and its crates keep coming.
- When you are destroyed, the end screen has a second button: "Start again at your ice fort, 4.4 km away". It picks the nearest one of yours.
- Every outpost has a flag on a tall mast: olive for the army, gold for you. In a lobby each player has their own colour. Both maps show the same colours, and the big map (M) counts how many are yours.

**In lobbies**
- Free for all: other players can take your outposts, and the line warns whoever is inside. Teams: an outpost belongs to the whole team.
- Late joiners see who holds what, and it survives the host leaving. If a player leaves for more than a minute, the army gets theirs back.
- Everybody needs v0.60 to play together.

Undo: Settings > Undo any change > Map and base > "Outposts can be taken".

## v0.59 · Dec 22, 10:27 PM — Supply convoys
**Supply convoys**
- A new event on the huge island: three army trucks in a row with three escort tanks, driving from outpost to outpost on the roads. They come past somebody who is playing. The event line shows how far away they are and how many trucks are left.
- Trucks don't shoot. They have 70% more health than a tank of their level, and drive faster for a few seconds after a hit. A stopped truck gives double XP and drops five crates.
- The escort stays close to the trucks and only attacks players. Other bots leave the convoy alone.
- Works in lobbies, also when the host leaves in the middle.

**Roads**
- Drawn as smooth ribbons with soft, slightly ragged edges and two darker wheel ruts. Before, a road running at an angle had zigzag edges.
- Bots follow the roads about half the time when they wander.

**Fixed and tidied**
- "HOT STREAK", outpost names and other big messages move below the event box while it is unfolded. They used to lie on top of each other.
- The gun picker and the "Hold Tab" sign hide while the island map is open.
- Bots look only at rocks near them when steering, instead of at all 2,500.

Undo: Settings > Undo any change > Map and base > "Supply convoys on the roads".

## v0.58 · Dec 22, 10:10 PM — The huge island
**The island**
- 60,000 units across instead of 20,000: nine times the ground, 36 times the very first island. Driving from coast to coast takes about four minutes off the road, under three on it.
- A desert around the base, then two rings of jungle, tundra, plains and beach with wandering borders, so no direction looks like another.
- 28 outposts instead of 6, about 80 landmarks instead of 16, 420 ravines, 18 piers, 2,500 rocks, trees and bushes. Everything is as far apart as it was.

**Roads**
- About 30 dirt roads, from the four gates of the base to the outposts and between neighbours. Tanks are 35% faster on them, bots too. The corner of the screen says ROAD.

**Alive around the players**
- Crates, bots, guards and loot exist in a circle around every player, wider than you can see, as dense as before. What you leave behind is put away and turns up again ahead, out of sight. In a lobby everyone has a circle.
- You start within reach of outposts and the base. After dying you start again somewhere new, not far from where you were. In a lobby everyone starts within about 5,000 units of somebody.

**Maps**
- M opens the whole island: outposts, roads, events, and everyone in your lobby, wherever they are. Tap M to leave it open, hold it for a quick look. On a phone, tap the small map.
- The small map shows the land around you, with the base and events marked at its edge. It moves with every picture; it used to jump four times a second, which also made the game feel slow.
- Mute moved from M to N.

**Speed**
- 17.4 frames per second against 16.3 in v0.57, both without a graphics card. The first picture comes about a quarter of a second sooner.
- The ground, outposts and bridges are put up around you while you drive, one piece at a time, instead of all at the start.

Undo: Settings > Undo any change > Map and base > "Huge island" (reloads the page) and "Roads on the huge island". Lobbies always use the huge island.

## v0.57 · Dec 22, 9:38 PM — Smooth picture
**Why it felt slow while the counter was high**
- The drone filter drew the world 560 lines tall with hard edges, and stretched that over the whole screen. On a 1440p screen one dot of the world was more than two screen dots wide, so anything moving slowly crawled from dot to dot, like a low frame rate.
- With a real graphics card the world is now drawn finer: 560, 720, 1080 or 1440 lines, all with 4x smooth edges. Scan lines, grain and colors keep their size, so the drone look stays.
- It steps up one level at a time, starting on the menu, and only keeps a level that holds your screen's refresh rate with half the graphics card's time to spare. It remembers the answer for next time. In a long slow stretch it steps back down.
- The shiver of the scan lines moved 12 times a second, which looks like a slow picture by itself. It is faster and fainter now.
- Without a graphics card nothing else changes.

**FPS counter**
- Shows your screen's refresh rate and the picture size. If it says 60 Hz and your monitor can do more, Windows is holding it back: Settings > System > Display > Advanced display > Choose a refresh rate.

Undo: Settings > Undo any change > Looks, sound and speed > "Sharper, smoother picture when the graphics card has room".

## v0.56 · Dec 22, 2:03 PM — Upgrade wheel
**Upgrade wheel (PC)**
- Hold Tab: nine upgrades around your tank, in the style of the gun tree. The rings between the tank and each tile are its levels.
- Point anywhere in a slice and click to add a point. The line at the bottom says what you have and what the next point gives. Keys 1 to 9 work too.
- Let go of Tab and you are aiming where you were before. The mouse is never handed back to the browser, so there is no extra click.
- Alone: the game is paused while the wheel is open. In a lobby: the match goes on, the screen stays lighter, and WASD still drives. Your gun does not fire on clicks.
- The upgrade list in the corner no longer opens by itself. A small "+3 Hold Tab" sign shows when you have points. Pressing 1 to 9 shows the list for two seconds.

**Smaller shots**
- Drawn about 40% smaller from level 1. Big shots shrink more: a maxed Popcorn shot is less than half its old size.
- Ordinary shots hit tanks, guards and XP items exactly as easily as before. The few giant guns (Glacier, Wasp, Popcorn) hit a smaller area than they did, because their shots would otherwise hit things they plainly missed.
- Shots slip past walls and trees more easily, because those use the smaller size.
- Shots that grow in flight look half as swollen. Muzzle flashes and the light under shots are smaller too, and misses leave fewer rings on the ground.

**Fixed**
- The gun picker could lie on top of the Resume button on the pause screen.
- An error while joining a lobby at the moment something was destroyed.

Undo: Settings > Undo any change > Menus and HUD > "Hold Tab for the upgrade wheel", and Shooting and aiming > "Smaller shots". Lobbies always use the smaller shots.

## v0.55 · Dec 22, 1:42 PM — High ground
**The base**
- 2.3 times the area. A wide platform in the middle with a second level on top, a platform on each corner, and walkways joining them all. You can drive underneath the walkways.
- A ramp straight up from every gate, two ramps to each corner platform, and two more to the upper level.
- Five big round XP drops, one on each corner platform and one at the very top. They come back about 90 seconds after they are destroyed. Eight supply crates stand around them.
- Twelve guards hold the platforms. About half the bots follow you up, and some go up on their own to hold a platform.
- Bots know where the gates are, instead of pushing against the wall.
- The camera ducks under a walkway with you, and looks over the big drops.

**The island**
- 20,000 units across instead of 15,000. The same number of outposts and landmarks, about 80% more ground between everything.
- XP items are worth 35% more, because they are further apart. Levelling should take about as long as before.
- More than half of the new bots start within reach of a player, so there is still somebody to fight.

**No more flowers**
- XP items on the plains: tank shells, fuel cans and rocket crates.
- Flowering bushes and flower patches are gone. New: camouflage nets you can hide under in every biome, spent casings, minefield flags and track marks.

**Speed**
- 17.1 frames per second against 16.3 in v0.54, both without a graphics card, averaged over the five biomes.

Undo: Settings > Undo any change > Map and base > "Even wider island" and "Big base with platforms". Both reload the page. Looks, sound and speed > "Military XP items". Lobbies always use the wide island and the big base.

## v0.54 · Dec 22, 1:10 PM — Special ops
**Landmarks: 16, one of each per match**
- Beach: lighthouse, special ops camp, landing craft, coastal battery. Jungle: lookout tree, jungle bunker, downed bomber. Tundra: radar station, trapped submarine, field hospital. Plains: windmill, landing zone with a helicopter, observation balloon. Desert: missile site, oil pump, red arch.
- Many move: rotors, radar dish, gun turrets, windmill, oil pump, searchlights. All have loot, ten have soldiers, and lamps come on at night.
- Park on the field hospital's pad to heal.
- Small gold diamonds on the minimap show where they are.

**Special ops**
- Black kit and green night-vision goggles. 190 health (guards have 120), faster, and they fire three quick shots at a time. Worth 140 XP (guards 75).
- They hold the special ops camp, the radar station and the missile site, and patrol the desert in groups of three.

**Fewer repeats**
- Over 30 new kinds of scenery: tank traps, sandbags, pillboxes, wrecked jeeps, field guns, ammo dumps, barbed wire, craters, oaks, bamboo, sea stacks, rowing boats and more.
- One sandcastle, one igloo and one snowman per island. The pieces people remember are capped and kept apart.

**Weather**
- Tornado: roams the island, drags tanks and crates in, and throws you over the walls if you reach the middle.
- Meteor shower: red circles show where each rock will land. It costs up to a third of your health. Some leave loot.
- Lightning and thunder when a storm brings rain.
- Fixed: lights on the ground, the base's searchlights, names and health bars no longer show through a storm.

**Minimap**
- The view cone is much brighter, with a dark edge, and looks the same day and night.
- Enemies only show within 3 km by day and 1.5 km at night, and fade in at the edge.

**Online**
- The game has its own page: https://xxievionn.github.io/Swell.io/ Every version goes there.
- It checks for a new version every minute and a half. On the menu it reloads by itself. In a match it tells you, and loads it when you press Play again.
- The lobby has a "Copy invite link" button there. Friends who open the link find the code already filled in.

**Speed**
- Same frame rate as v0.53 with no graphics card: 17 frames per second for both in the same slow test. Landmarks that stand still are worked out once instead of every frame.

Undo: Settings > Undo any change > Map and base > "Landmarks and varied scenery" (also turns off special ops) and "Tornadoes and meteor showers". Menus and HUD > "Minimap shows enemies only when they're close". With the map switches off the rules are still exactly those of v0.52.

## v0.53 · Dec 22, 12:15 PM — Bigger island
**Bigger island**
- 1.5 times wider and taller (2.25 times the area). 60 bots instead of 30, 1,850 XP items instead of 900, and more rocks, trees, ravines and bridges to match.
- Bots far away from every player think less often, and shells, tanks and guards only check what is near them. One step of the simulation costs 2.1 ms here against 0.9 ms on the old island. Without that work it would have been 3.6 ms.

**Outposts**
- Six per match, in new spots each time: one in every biome plus two extra. Ice fort, jungle temple, shipwreck, farm compound.
- Five guards each. They stay near their outpost, and they shoot at anyone who comes close.
- Loot crates that come back about 50 seconds after they are opened, never while a player is near.
- Ice forts and temples have ramps up to their roofs. Windows and lanterns light up at night.
- Each outpost has a sign on the minimap, and its name shows when you arrive.

**Random events**
- The first one starts after about a minute, then there is a break of 35 to 70 seconds between them.
- Supply drop: 12 crates come down by parachute, and some bots go there too.
- Boss tank "Warlord": 1.7 times the size, 4 times the health, slower, and hunts players. Worth 2.5 times the XP and drops 8 crates. Only shows up once a player is level 6.
- Storm: a blizzard, sandstorm or rain covers the area around you. Everyone sees less far, bots too, and the minimap hides enemies.
- Crate rush: extra crates in one biome, and everything there gives double XP.
- A banner says what is happening, with an arrow, the distance and the time left. The place pulses on the minimap.

**Lobbies**
- Outposts, loot and events are the same for everyone, and carry on if the host leaves. Everyone in the lobby needs v0.53.
- Lobbies always use the bigger island. If you turned yours off, the game asks you to turn it back on first.

Undo: Settings > Undo any change > Map and base > "Bigger island, 60 bots", "Biome outposts" and "Random events". With all three off, the game plays exactly like v0.52, checked step by step. Outposts need the bigger island.

## v0.52 · Dec 22, 11:26 AM — Splash fix
- Fixed: splash damage skipped XP items. A shell that hits the ground now does half its damage to every crate, mushroom, flower and center item inside the ring, the same as for tanks and guards. Works in lobbies.
- Undo: Settings > Undo any change > Shooting and aiming > "Splash damage also hits XP items".
- The garage button on the menu is bigger, shows your tank, says "Customize your tank" and sits right under Deploy. The ones on the lobby, end and Settings screens match it.

## v0.51 · Dec 22, 11:16 AM — Fast on weak PCs
**Speed, measured with no graphics card at 1711 x 1259 on a 150% display**
- Best picture: 160 -> 95 ms per frame, about 1.7 times faster. Auto quality step 1: 59 ms (2.7 times). Step 2: 50 ms (3.2 times). Step 3: 42 ms (3.8 times).
- The screen filter was half of every frame. It reads the picture 3 times per pixel instead of 5, uses simpler grain, and is drawn at 840 lines instead of 1300. The world behind it is 560 lines tall, so it looks the same.
- Shadows: the same soft edge from one rotation instead of five, and pixels plainly in or out of shadow stop early.
- The ground is drawn after what stands on it, so its hidden parts are skipped. About 99.8% of the world's pixels are identical to v0.50. The rest are one-pixel lines where things touch the ground.

**Auto quality**
- New steps, cheapest-looking loss first: 1 = coarser filter, shadows redrawn every other frame. 2 = slightly smaller picture, sharper shadow edges, plainer HUD layer. 3 = smaller again.
- It steps in below 50 FPS (was 45). If lowering doesn't help, it puts the picture back and waits 1, 4, 16, then 20 minutes before trying again. It used to retry about every 70 seconds.
- If fights keep dragging the frame rate down, it stays low instead of switching with every fight.
- A computer without a graphics card starts at step 2. The menu and Settings say so, and Settings says how to turn the card on.

**Counter**
- "Show FPS and 1% low" shows the frame rate, the slowest 1% of recent frames, the graphics card's time, and the auto quality step.
- The low power mode message only appears on phones now.

Undo: turn off "Auto quality" in Settings to always keep the best picture.

## v0.50 · Dec 22, 10:40 AM — Even upgrades
**Upgrades (bots and lobbies use the same numbers)**
- Per level: Max Health +11% (was a flat +25), Shot Damage +7% (was 12%), Fire Rate +7.5% (was 12%), Move Speed +9% (was 7%) with quicker turns and stops, Health Regen +30% healing speed, Shot Speed +15% (was 8%), Shot Size +9% (was 6%), Shot Range +18% (was 8%).
- Penetration also adds +6% damage per level to tanks and guards. It still passes through one more target every 2 levels.
- Shot Range also makes long shots hit harder: up to +9% per level once a shell has flown the gun's normal range.
- Shot Speed no longer adds range as well. That made Shot Range pointless.
- In testing, the best and worst single-upgrade builds went from about 2.6 times apart to about 1.4 times. Method and scores are in docs/upgrades.md.
- The upgrades panel (PC) shows the % on each button. Point at one to see what you have now and what the next point gives.
- Undo: Settings > Undo any change > Guns and levels > "Even upgrades".

**Speed**
- The low-health heartbeat is drawn by the screen filter instead of as a layer over the whole page. In the recorded matches, 81% to 94% of the time below 30% health was under 55 FPS, against 0.2% to 3.5% above it.
- On screens taller than 1300 pixels the screen filter draws at 1300 lines, and the browser enlarges it. The world behind it is 560 lines tall, so the picture looks the same.
- Drawing the crates leaves less memory to clean up.
- New "Show FPS" switch. The gameplay log records frame times, graphics card time and the graphics card's name.

**Looks**
- XP items turn once in about 18 seconds instead of 7. Undo: Guns and levels > "Slower turning XP items".

## v0.49 · Dec 22, 9:02 AM — Steadier aim
**Mouse aiming (PC only; touch and controller unchanged)**
- Up and down is half as fast as v0.48 (0.0024 -> 0.0012 radians per mouse count). Left and right is a quarter slower (0.0032 -> 0.0024). At 800 DPI a full turn takes about 8.3 cm of mouse instead of 6.2, and the whole up/down range about 3.4 cm instead of 1.7.
- The speed follows the field of view and the zoom, so the same hand movement moves the crosshair the same distance on screen. Before, narrowing the view to 35 degrees nearly doubled it.
- Raw mouse input: the game asks the browser for the mouse without Windows acceleration, and falls back to the ordinary way if the browser can't.
- Single huge jumps that some browsers report right after the mouse is captured are ignored. Real fast flicks are kept.
- Settings: "Look sensitivity" now shows its number and goes from 0.2 to 3. New "Mouse up/down", "Mouse zoomed" and "Raw mouse".
- Undo: Settings > Undo any change > Movement and camera > "Calmer mouse aim".

**Grey screen in the downloaded file**
- The file now holds a plain script instead of a module script. Viewers that skip module scripts showed the menu with a dead Deploy button on grey.
- If the game's code can't run at all, a message says so after 6 seconds. If 3D graphics are off, Deploy says that.
- An error in one frame no longer freezes the game. A run of errors stops it with a message and a Reload button.
- Errors, and how far the mouse moved, are now written to the gameplay log.

## v0.48 · Dec 22, 7:12 AM — The garage
**New: the garage** (main menu, lobby screen, death screen, and Settings in single-player)
- **Shape:** Classic, Bulldog, Scout, Rover (six wheels), Landship, Dome, Stealth.
- **Barrel:** Classic, Square, Muzzle brake, Ringed, Hex, Old cannon, Rail, Striped. They work on every gun; use the arrows under the tank to see any of them.
- **Color:** body, turret, barrel and hat separately. 22 paints or any custom color.
- **Hat:** 18 of them, from a top hat to a rubber duck. They lean and bounce as you drive, and the propeller spins.
- Drag to turn the tank, scroll to zoom. Picks show at once and save by themselves. 3 saved looks, plus Random and Reset.
- In a lobby, friends see your look. Names, rings, shells and map dots keep each player's lobby color, so you can still tell who's who. The ring round a friend's turret is now their lobby color instead of white.
- The gun tree and evolve pictures use your body color.
- Off switch: Settings, "Tank looks and hats".

**Fair by design**
- Hits are worked out from a tank's size, not its model, so hats and shapes can't be hit or change what gets hit.
- Every shape fits the same footprint and every barrel ends at the same point. Trap and wide-mouth guns keep their outline, and guns with an effect keep their colored band.
- Your own hat tucks away if the camera gets pushed in close behind you.

**New: low health warning**
- Under 30% health, red closes in from the edges and beats like a heart. It gets stronger and a little faster as you get closer to dying. The middle of the screen stays clear.
- The beat stays under three pulses a second, because fast red flashing can trigger seizures in some people. If your computer is set to reduce motion, the red shows without the beat.
- Off switch: Settings, "Red heartbeat around the screen at low health".

**How I checked it**
- All 384 barrel and gun combinations: tips within 1.5% of a tank's radius of the original. All 7 shapes in the same footprint. Hitbox identical with 20 different looks.
- About 1,500 changes in the garage: no memory growth. Three players in a lobby saw each other's looks, including one changed between lives.
- Single-player without a custom look: bit-for-bit identical to before over 3,000 steps in 3 scenes, and with every gun.

- To go back: open the v0.47 file. Lobbies need everyone on the same version.

## v0.47 · Dec 22, 4:43 AM — Lighter lighting
**Speed**
- The new 3D engine (v0.43) works out light for every pixel, including the headlight and beacon lamps when they're off, and the sun's shadow on faces turned away from it. Those are now skipped.
- Honest numbers: v0.43 to v0.46 took about 3% to 11% longer to draw a frame than v0.42 in my test, which draws without a graphics card. This wins back roughly half of that in daylight and nothing at night. Script time is the same as v0.42. On a real graphics card I expect the difference to be too small to notice, but I can't measure that here.

**How I checked it**
- 7 scenes compared before and after: the final picture is identical.
- Random stress at two sizes and a check of the finished file: 0 errors.

- To go back: open the v0.46 file. Lobbies need everyone on the same version.

## v0.46 · Dec 22, 4:29 AM — Find your friends
**New in Team up lobbies**
- Arrows at the edge of the screen point to friends you can't see, in their colour, with the distance. Friends who are in view but far away get a small tag above them. Undo: Settings → Bots and fairness → "Team up lobbies: markers that point to your friends".

**Lobby fixes**
- The red arrows for enemies hunting you only worked for the host. Now everyone gets them.
- If the host's computer was slow, the bots slowed down for everyone. The game now keeps real time, tested down to 2 frames a second.
- If you briefly lost sight of a friend's connection, they could stay invisible to you. They now come back.
- Destroyed base guards slowly piled up in memory for everyone except the host.

**For the project**
- Added a README: how to run it on your own computer, where everything is, and how lobbies work.

**How I checked it**
- A 4½-minute lobby with 3 players and lost messages: steady memory, no backlog, 0 errors. A 1-minute lobby with 4 players going through all 48 guns.
- The finished file again with three players in Claude's official test setup.
- Single-player: bit-for-bit identical to before (3,000 steps in 3 scenes, every gun), and the usual checks: 0 errors.
- **Still not tested:** two real people over the internet.

- To go back: open the v0.45 file.

## v0.45 · Dec 22, 4:16 AM — Lobby fix
**Important fix: use this instead of v0.44 for lobbies**
- In v0.44, lobbies would not have opened on the claude.ai link. I had used a feature (separate named rooms) that the documentation describes but that pages like this one aren't allowed to use. My own stand-in for the service allowed it, so my tests missed it.
- Lobbies now use the page's main room, and the code keeps separate lobbies apart. The downloaded game was not affected.
- Lobby codes no longer contain vowels, so they can't spell words.

**How I checked it**
- This time I ran three players through Claude's real page runtime, in its official test setup: create, join, play, a kill, the host leaving and rejoining. It all worked with 0 errors. Joining took 0.1 to 3 seconds.
- I also repeated the dropped-connection, frozen-host, eight-player, full-lobby and mixed-version tests: 0 errors.
- **Still not tested:** two real people over the internet.

- To go back: open the v0.44 file (not useful for lobbies on the link).

## v0.44 · Dec 22, 4:09 AM — Private lobbies
**Play with friends.** Single-player has not changed.
- Main menu: **Create lobby** gives you a 5-letter code. Friends type it next to **Join**. Up to 8 players share one island with the usual 30 bots, guards and crates.
- Two modes, picked by the host before starting: **Free for all** (players and bots all fight) and **Team up** (players against the bots, no friendly fire, and you respawn near a friend).
- Friends can join while a game is running. If the host leaves, another player's computer takes over in about a second and the game carries on.
- Every player has their own colour on their tank, name, shells and map dot. Friends have a white ring; yours stays gold.
- A small list under the top-left buttons shows who is in, their level, and kills/deaths (score in Team up), plus the code.
- Leave from that list (press Esc to free the mouse), from Settings, or from the death screen.
- Playtest reports now note whether a run was in a lobby.

**Rules in a lobby**
- Everyone plays with the standard gameplay settings, so it's fair. Those switches lock while you're in, and your own come back when you leave.
- The game can't pause, test tools (god mode and so on) are off, and opening Settings doesn't protect you.
- Everyone needs the same version. If not, the game says so.

**Two ways to connect**
- **The claude.ai link:** friends need a Claude account and access to the page (Share button).
- **The downloaded file:** no account needed; everyone opens the same file. It uses a free public matchmaking server and then direct connections, so players' internet addresses are visible to each other, and some school or work networks block it.

**How I checked it**
- 2 to 8 copies of the game played each other with added delay and 3% to 20% of messages lost. Every crate and kill was counted once, and everyone's scoreboard agreed.
- Tested: joining mid-game, wrong codes, a full lobby, mixed versions, dropped connections, a frozen host, the host leaving before and during a game, all 48 guns, and phone layout.
- Players see each other typically within 1 to 2 units of the true path, against a tank about 48 units wide.
- Single-player: bit-for-bit identical to v0.43 over 3,000 steps in 3 scenes and with every gun. All earlier checks: 0 errors.
- **Not tested yet:** a real game between two people over the internet. The tests used stand-ins for Claude's room service and the matchmaking server.

- To go back: open the v0.43 file. If you never press Create lobby or Join, the game plays exactly as before.

## v0.43 · Dec 22, 3:19 AM — Proper game project
**Step 1 of moving past one HTML file.** Nothing about how the game plays has changed.
- The game is now a real code project: 67 TypeScript files sorted by job (guns, bots, map, shooting, camera, HUD, sound and so on) instead of one 3,150-line page. It still builds into a single file, so your link and the download work the same way.
- The 3D engine went from the 2021 version of Three.js (r128) to the current one (r188).
- Round things (snow drifts, bushes, shells) shade slightly smoother, because the new engine lights every pixel instead of every corner.
- Fixed: the barrel's end and the muzzle cap sat at exactly the same depth, which could flicker.

**How I checked it**
- The split was done by a script. On the old engine it drew exactly the same picture as v0.42: 0 pixels different in 7 scenes, HUD included. The game logic was bit-for-bit identical over 3,000 steps in 3 scenes.
- With the new engine I compared pictures side by side: same colours, light, fog and shadows, apart from that smoother shading.
- UI, keyboard, touch, gamepad, all 48 guns, settings, random stress at two sizes, soak and fuzz tests: 0 errors.

- To go back: open the v0.42 file.

## v0.42 · Dec 22, 1:31 AM — Ground fix
**Bug fix**
- The grass and sand had faint straight lines in them: soft dirt patches were cut off where the ground texture repeats. Patches now carry on across the edge. This was an old flaw, not caused by the optimization.
- To go back: open the v0.41 file (a texture fix, so there's no separate switch).

**Extra check on v0.40 and v0.41**
- The game now skips drawing what you can't see, so I made sure it never skips something you *can* see. I compared it with drawing everything, in 630 random views (any place, angle and time of day, including long evening shadows). Not one pixel differed. On average it draws 59,000 triangles where drawing everything takes about 290,000.

**Tested:** load check, UI, keyboard, random stress at two sizes: 0 errors.

## v0.41 · Dec 22, 1:22 AM — Smoother frames
**Optimization, part 2 (your request): smoother frames.** This round went after stutter and game logic. Script time per frame in the same 15-second fight on the test machine:

| | v0.39 | v0.41 |
|---|---|---|
| Average | 2.8 ms | 1.5 ms |
| Slowest 1% of frames | 6.6 ms | 3.3 ms |
| Game logic step on its own | 2.3 ms | 1.2 ms |
| Throwaway memory created | 2.5 MB | 1.0 MB |

- **First-time hitches:** the graphics driver prepares each effect the first time it's used. The muzzle flash, health bars, name tags and lightning were being prepared mid-game, on your very first shot for example. They're now prepared on the title screen. A run through all 48 guns, night and the base shows nothing left to prepare during play.
- **Game logic:** crate, shell and tank loops were inside one giant function the browser couldn't turn into fast code. They're now small functions of their own.
- **Less garbage:** less throwaway memory means fewer and shorter clean-up pauses.
- **Quick checks first:** shells, bots and brush now rule out far-away things with a cheap check before the exact one.

**Speed on a computer with no graphics card at all** (my test machine, worst case): the same fight went from about 6.6 to 9.5 frames a second, 44% more. That was measured just before the last logic changes, and it is only a guide for weak computers.

**Correction to v0.40:** I said its game logic was bit-for-bit identical. That was true in the scenes I had tested. A tougher test with all 48 guns found one tiny difference: bots could look up a crate's position one step late. It was too small to notice, and it's fixed here. Now every one of the 48 guns gives exactly the same result as v0.39 in 3 scenes.

- No new switch: results and looks are the same as before, so there's nothing to turn off. To go back fully, open the v0.39 file.

**Tested:** pixel comparison in 7 scenes (at most 138 pixels of 972,800 differ), UI, keyboard, touch, gamepad, all 48 guns, random stress at two sizes, 200-second soak, 3,000-step fuzz test, memory leaks, phone layout: 0 errors.

## v0.40 · Dec 22, 12:49 AM — Much faster drawing, same look
**Optimization, part 1 (your request): same picture, far less work.** Measured per frame in a busy fight on the plains, v0.39 → v0.40:

| | v0.39 | v0.40 |
|---|---|---|
| Draw calls | 544 | 175 |
| Triangles | 714,000 | 124,000 |
| Data sent to the graphics card | 2.8 MB | 0.14 MB |
| Game logic step (test machine) | 2.3 ms | 1.8 ms |

- **Ground:** was one 180,000-triangle sheet drawn in full every frame, even behind you. Now 144 tiles; only the ones in view are drawn.
- **Plants, rocks, crates, guards:** each type is one merged mesh with its colours baked in, and only copies on screen are sent.
- **Shadows:** drawn from stripped-down copies. A shadow that can't land on anything you can see is skipped.
- **Tanks:** 2–3 pieces instead of 10–25, and tanks with the same gun and colour share their shape. Repeat builds take under 0.1 ms.
- **Edge smoothing:** with the drone filter on, the full-size canvas was keeping 4 samples per pixel that never showed. Turned off while the filter is on; if you switch the filter off you still get smooth edges.
- **Scanline overlay:** used a blend mode that makes the browser re-mix the whole page every frame. Plain black looks identical without it, so it's gone.
- **Night beams:** were being drawn at zero brightness all day. Now skipped.
- **Crates:** 83% sit in open ground where nothing can touch them, so they skip the wall, ravine, rock and coast checks.
- **Hitches:** see-through trees are kept and reused instead of rebuilt each time the camera passes one.
- Fixed a small memory leak when the world is rebuilt.

**How I checked the look:** same world, same camera, v0.39 against v0.40, compared pixel by pixel in 7 scenes (all biomes, base, fight, night). Between 0 and 160 pixels out of 972,800 differ, all where two surfaces touch at exactly the same depth. Game logic is bit-for-bit identical over 3,000 steps in 3 scenes.

**Honest note:** your PC was already at a steady 60 fps, which is your screen's limit, so you may not see a higher number. What you gain is headroom: fewer dips in big fights, less heat, and room to add hills and more effects. Phones and weaker computers should gain the most.

- Undo: Settings → Looks, sound and speed → "Faster drawing" (restart to apply), or open the v0.39 file. The crate checks, reused trees and scanline fix stay on either way because their results are identical.

**Tested:** UI, keyboard, touch, gamepad, all 48 guns, settings, random stress at two sizes, 200-second soak, fuzz test: 0 errors.

## v0.39 · Dec 22, 12:06 AM — Hidden bot personalities
**Bot personalities (your request)**
- Every bot now has two hidden layers. You're never told which; you learn them by fighting.
- **Role, from the gun it carries:**
  - Heavy guns (Bombardier): hang back, slow and steady, stop to line up shots, back away when you rush them.
  - Rapid guns (Brawler): get in your face, weave hard, chase you when you're hurt.
  - Spread guns (Ambusher): slip into brush and wait, then pounce up close.
  - Tricky guns (Trickster): circle, dart in and out, never sit still.
  - Zap guns (Hunter): go for groups, so the lightning has somewhere to jump.
  - Starting gun (Scavenger): farms crates, avoids much bigger tanks, fights back when hit.
  - Blade-ring guns (Spinner): ram you.
- **Temperament, random for life:** steady, bold (fights on when hurt), careful (runs early), bully (picks on weak tanks), grudge (goes after whoever hit it last).
- Hurt bots now break off and run for 4–8 seconds instead of just backing up.
- Measured over 7 simulated minutes. Before, every type behaved the same (about 20 direction changes a minute, no fleeing or hiding). Now: Tricksters 52 changes a minute, Brawlers 34, Bombardiers 9; Brawlers fight at about 390 distance, Bombardiers at about 520; Ambushers spend about 12% of their time hiding in brush.
- Difficulty for you is about the same: a scripted average player died 0.9 times per 10 minutes on both v0.38 and the new bots.
- The bot fairness rules (reaction time, imperfect aim, leaving new players alone) all still apply.
- Undo: Settings → Bots and fairness → "Bot personalities that match their guns".

**Bug fix**
- Bots could get stuck vibrating at the edge of a ravine. They now commit to a direction, and any bot that stalls for half a second picks a clear way out. Stuck bots in 10 simulated minutes: 0.

**Tested:** UI, keyboard, touch, all 48 guns, random stress at two sizes, fuzz test: 0 errors.

## v0.38 · Dec 21, 11:38 PM — Splash: 50% damage where shells hit the ground
**Splash damage (your request)**
- When your shell hits the ground, every enemy in the blast takes 50% of its damage. It was 20–60% depending on distance.
- The blast is bigger: about 65 units plus the shell's size (was 45). A tank is about 24 across the hull from its centre, so that's roughly one and a half tank lengths around the impact.
- You can see it now. A low shockwave races out to the exact edge of the blast: grey on a miss, amber when it catches someone. The old ring was so thin and pale it was invisible on sand and snow.
- Still yours only: bots don't get splash against you.
- In the shooting range, aiming with only 40% of the lead you need at mid range now averages 4 damage per 7-damage shell (was 2.7). Not leading at all averages 1.4 (was near 0). Good aim still does the full 7.
- Guns that already explode or split keep their own effects.
- Undo: Settings → Shooting and aiming → "Splash: 50% damage across a bigger area, with a shockwave". The original splash has its own switch above it.

**Tested:** 50% at every distance inside the blast, nothing outside it, nothing on targets high above; UI, all 48 guns, fuzz test: 0 errors.

## v0.37 · Dec 21, 11:33 PM — Bridge side-entry fix, longer logs
**Bug fix: sinking into bridges**
- Found by watching a scripted player drive around: coming onto a bridge ramp from the side put the tank inside the bridge instead of on top. It happened on 26% of side approaches.
- A tank touching a bridge from any side now climbs onto the deck, and the climb is smooth. Tested 305 side approaches across every bridge: 0 sink.

**Evolve panel**
- The title and footer no longer wrap when only 2 or 3 guns are offered. "I ignores" now reads "I to ignore".

**Test logs**
- Logs stopped after 20 minutes, which cut off your longest session. They now record up to an hour, plus your health and height, so deaths are easier to work out. Storage used so far: 8 of 100 MB.

**Checked and fine:** fighting from the HQ roof (guards can hit you, you can hit them), memory over 6 lives, 3 simulated minutes of full match, all 48 guns.

## v0.36 · Dec 21, 11:25 PM — Settings in groups, safe menus, phone feed
**Settings**
- The undo switches had grown into one flat list of about 50. They're now under "Undo any change" in groups (Shooting and aiming, Guns and levels, Bots and fairness, Movement and camera, Map and base, Menus and HUD, Looks/sound/speed). Each group shows how many switches you've changed.
- Phone-only switches are hidden on a computer.
- "Reset all settings" now also re-applies the gun tuning and HUD style straight away.
- Nothing can damage you while Settings is open. The game keeps running so you can see what a switch does. (Part of "Pause when you click away".)

**Phones**
- The kill feed added in v0.32 covered the ZOOM button, and the streak text printed over the level text. The feed is now small, beside the map, and shows 3 lines; the streak is one short line. Touch controls are unchanged.

**Bug hunt results**
- Fuzz test: 19,000 frames of random gun swaps, settings flips, restarts, pausing, teleporting onto ramps and key mashing: 0 crashes, 0 bad positions.
- Memory: flat over 6 lives in a row (no leak).
- Scripted "average player" playing whole lives on v0.33 and v0.35, about an hour each: tank kills 38 → 75, damage taken per minute down 15%, first evolution at about 3 minutes on both.

## v0.35 · Dec 21, 11:03 PM — Camera around ramps and roofs, evolved pop-up, upgrade hints
**Camera**
- Drove an automatic tour of the base and bridges and checked the camera every frame.
- It used to snap up to 114 units in one frame when it drifted over a ramp or roof edge. It now sees edges coming and rises smoothly: 41 snaps per tour → 0.
- With your back to a tall wall or ramp, it stayed 108 units back, which put the wall between it and your tank. It now slides in close over the turret, so you can still see and aim. Your tank is hidden in about 1% of frames on the tour, down from 3–5%.
- It no longer shoots up overhead when you park beside a ramp.
- Undo: Settings → "Camera tucks in close when your back is to a wall".

**Pop-ups and overlaps (checked at your window size, 1711×1259)**
- "Evolved" is now a compact plate in the HUD style near the bottom. The old one covered the crosshair for 3 seconds mid-fight.
- Streak callouts moved up so they don't print over "LEVEL 17".
- The "Mouse is free" hint hides while the evolve panel is open; long gun names fit; the kill feed hides while the tree is open.

**Upgrade points**
- In 7 of your 14 logged runs no upgrade points were spent at all. The panel header now says "Press 1–9" (works while aiming), or "Hold Tab" when it's folded, and the numbers light up when you have points.
- Undo: Settings → "Upgrade panel says which keys to press".
- For the first 0.8 s after the evolve panel opens, number keys still spend points. Before, a tap already on its way could pick a gun you didn't choose.

**Shells and crosshair**
- Shells are shaded like cannonballs instead of flat discs. Undo: Settings → "Shaded shells (after reload)".
- The crosshair no longer turns red for an enemy behind a building your shell can't get past.

**Tested:** camera tour, UI, keyboard, touch, all 48 guns, random stress at two sizes, 2 simulated minutes of full match: 0 errors.

## v0.34 · Dec 21, 10:49 PM — Versions, 30 guns retuned, fairer bots, auto pause
**Versions**
- The version shows on the main menu, bottom right while you play, on the death screen, and in every report and log.
- "What's new" on the menu lists changes by version. Older updates in this file are numbered too.
- Before this, every report carried the same build name, so two builds couldn't be told apart.

**30 guns retuned for third person**
- Measured the real damage per second of all 48 guns against a moving tank. The starting gun does about 10. Around a dozen upgrades did LESS than that, because their barrels pointed in all directions (fine from above, useless when you aim with a crosshair).
- Each keeps its character, but its main damage now goes where you aim. Side and rear guns are a bonus.
- Damage per second against a moving tank, before → after:
  - Lighthouse 1.6 → 20.5 · Seed Spitter 0.7 → 20.4 · Pinwheel 3.5 → 20.1 · Windrose 4.1 → 19.2 · Hermit 3.9 → 19.9
  - Storm Cloud 0 → 17.2 · Weed Whacker 0 → 17.9 · Lawn Mower 2.1 → 13.5 (both rings only hurt things touching you before; now they have a front gun too)
  - Confetti Cannon 5.8 → 17.3 · Compass 4.7 → 13.7 · Thermidor 12 → 21.9 · King Crab 9.4 → 16 · Bar Fight 9.9 → 22.7 · Blizzard 9 → 17.4 · Rubber Duck 6.8 → 15.1 · Jellyfish 6.9 → 14.4 · Thunderdome 10.3 → 18.4
  - Smaller raises: Popcorn, Pincer, Sprinkler, Garden Party, Soap Opera, Freezer, Tesla Coil, Tipsy, Ball Lightning
  - Brought down: Zeppelin 51.7 → 34 (still the strongest), Hot Air 39 → 27, Bubble Wand 20.7 → 16.4
- Undo: Settings → "Guns retuned for third person (30 guns)".

**Fairer bots**
- Found in your logs: across your desktop runs you dealt 1,477 damage to tanks and took 4,975.
- My mistake: when sprint was added I slowed your tank but not theirs, so bots drove 35% faster than you. They now drive at about your cruising speed; sprinting gets you away.
- Bots now take 0.35–0.8 s to react to you, their aim settles over about 2 s, and their lead is imperfect. Against a steadily driving player they hit about 49% of shots, down from about 66%.
- Bots fighting each other are unchanged.
- Undo: Settings → "Fairer bots: your speed, human aim".

**Auto pause**
- In your 1:10 PM run the game lost focus and your tank sat still for 7 s while a bot destroyed it. Now clicking away, alt-tabbing or locking the phone pauses the game. Coming back gives 1.5 s of shield.
- P pauses and resumes any time.
- Undo: Settings → "Pause when you click away".

**Seeing where shells land**
- Impacts were plain grey balls. Now dirt, sand, snow or concrete chips kick up, coloured by the ground.
- The landing marker used the old flat-shot math. It now follows the real arc and only appears when a shell will NOT reach your crosshair: a grey X where something blocks it, an amber circle where it falls short.
- Undo: Settings → "Dirt kicks up where shells land" and "Landing marker follows the real arc".

**Bug fixes**
- Base guards walked through the roof ramps. They now go around.
- Crates spawned on ramps and blocked the way up. They don't any more.
- Tanks, guards and crates at different heights no longer bump into or damage each other.
- A tank shoved inside a ramp slides out instead of getting stuck.
- Bots got stuck pushing against the shoreline; they now steer away from it.
- The menu shows only the controls for your device, and includes Tab, hold-to-auto-fire and P.
- Reports said "Basic" when you equipped a gun from Dev tools. Dev tools listed the old evolution levels (20/30/40).

**Tested:** 17 minutes of simulated full matches with every bot checked twice a second for being stuck, in walls, in ramps or in ravines (1 brief stuck bot, 0 others); all 48 guns; UI, keyboard, touch; random stress at two screen sizes; 0 errors.

## v0.33 · Dec 21, 1:40 PM — Easier 3D shooting: shells stop overshooting, roomier enemy hitboxes, splash damage
**Why shots were missing**
- Measured in a shooting range built from the real game code. Still tanks were easy (95–100% hit). Moving ones weren't, and the misses were lined up correctly but flew OVER the tank.
- When you lead a moving tank, your crosshair is on empty ground beside it. The shell was arced to where that ray met the ground, often far behind the tank.

**1. Leading a target sets the shell's distance**
- The arc now takes its distance from the enemy you're leading: specifically, where that enemy will be when the shell arrives.
- Left/right is never adjusted. You still have to lead by the right amount yourself.
- It applies when the crosshair is on an enemy, or ahead of a moving one by up to about 1.35x the correct lead (or within 30 units of any enemy). A crate under the crosshair still wins unless you are clearly leading a nearer tank.
- Undo: Settings → "Leading a target sets the shell's distance (no overshooting)".

**2. Bigger enemy hitboxes (for your shots only)**
- Bots: 30% wider, about the treads and barrel. Base guards: 25% wider. Both: 10 taller each way.
- Their hitbox on you has not changed.
- Undo: Settings → "Bigger enemy hitboxes for your shots".

**3. Splash damage**
- A shell that lands on the ground within about 45 units (plus its own size) of an enemy does 20–60% of its damage; closer is more. A small ring and the lighter hit marker show it.
- Yours only: bots don't get splash against you. It checks height, so it won't reach someone on a roof far above.
- Guns that already explode or split are unchanged, except that explosions now also hurt base guards (they ignored them before).
- Splash hits are counted separately in the reports, so accuracy stays honest.
- Undo: Settings → "Splash damage when a shell lands close".

**Measured (share of shots that did damage, 100 shots each, normal aim wobble)**
| Target | Distance | Before | After |
|---|---|---|---|
| Strafing, good lead | 350 | 70% | 100% |
| Strafing, good lead, crosshair a bit high | 350 | 0% | 100% |
| Driving away | 350 | 2% | 100% |
| Driving away | 500 | 0% | 100% |
| Strafing, only 40% of the lead needed | 350 | 10% | 73% (mostly splash) |
| Strafing, no lead at all | 350 | 0% | 10% (splash) |
| Strafing, no lead at all | 500 | 0% | 0% |

**Tested:** UI, keyboard, touch, all 48 classes and random stress tests at two sizes: 0 errors. 12 bot matches (6 old, 6 new): direct hit rate the same (21%), so crate shooting is not affected. That bot never leads, so it doesn't measure the improvement above.

## v0.32 · Dec 21, 1:10 PM — Evolve alert, kill feed & streaks, 7 s auto fire, 35° FOV, homing on guards, bigger guards, steadier shells
**Evolution alert (desktop)**
- Now a centred drone-HUD panel, replacing the colourful tiles in the top-left corner.
- Header: a blinking "Evolution available" line over "New gun unlocked", with your level and tier.
- Each gun is a dark tile with corner brackets, its number key (1–5), its name, and a playstyle colour strip ("Rapid fire", "Chain zap" and so on).
- The first gun's description shows straight away; hover to read the others.
- Footer: how to pick (number keys; T frees the mouse) and an Ignore button.
- It sits above the upgrades panel, and the separate "NEW GUN UNLOCKED" pop-up is skipped because the panel is the alert.
- The military "Black Ops One" font now actually loads (it was referenced before but never loaded).
- Phones keep the old picker.
- Undo: Settings → "Evolve alert: centred HUD panel".

**Kill feed + kill streaks**
- The feed sits on the right under the minimap and shows each tank kill as "KILLER  GUN ▶ VICTIM".
- Your kills are amber, your death red. The newest 5 show, each fading after about 6.5 s.
- A "×N" tag appears when the killer is on a streak of 3 or more.
- Streak callouts appear above your crosshair:
  - Hot streak at 3 kills, Rampage at 5, Unstoppable at 7, Warlord at 10, Legend at 15;
  - Double, Triple, Quad and Overkill for kills within 4 s of each other;
  - a red "Shutdown" when you end a bot's streak of 3 or more.
- Undo: Settings → "Kill feed and kill streaks".

**Hold fire 7 s → auto fire**
- While you hold fire, a blue ring fills around the crosshair over 7 real seconds, with 7 tick marks and "AUTO FIRE 7…1" in blue military lettering. It replaces the white reload ring while it's showing.
- At 7 s it locks on: the ring pulses, the label reads "AUTO FIRE · click to stop", and you keep firing after you let go.
- Click (or press Space) once to stop it. Dying also clears it.
- Tested: locked at 7 s, kept firing after release, one tap stopped it.
- Undo: Settings → "Hold fire 7 s to lock auto fire".

**Field of view 35°**
- The desktop camera now defaults to a 35° FOV (was 64°), so the view is much tighter on your tank. The sprint kick and zoom still apply on top.
- The slider now goes down to 30°. Phones stay at 64°.
- A one-time settings update applies the new default.

**Homing ("lock-on") shots target base guards**
- Homing guns (Hornet, Killer Bees, Wasp Queen, Stinger Lance and the like) now lock onto base guards as well as tanks, whichever is nearest; crates are only a last resort.
- Base guards' own shots never home onto other guards.
- Tested: Hornet shots near the base all locked onto guards.
- Undo: Settings → "Homing shots lock onto base guards".

**Bigger base guards**
- Guards are now 29 in size (was 21), about 38% bigger, which also makes them easier to hit.
- Undo: Settings → "Bigger base guards" (takes effect from the next round).

**"Shot speed randomly slows down"**
- Your logs showed firing was only interrupted for 1.8 s in 18 minutes, so the fire rate wasn't the problem.
- The cause was the lob arc: shells hung at the top of high arcs, and how high they went depended on how far you aimed.
- Gravity is now 420 (was 900), so arcs are less than half as tall and shells look like they keep an even speed. They still curve down and land on the crosshair.
- Out-of-range shells now drop out of the sky faster instead of floating.
- Undo: Settings → "Flatter shell arc (steadier shot speed)".

**Tested:** UI, keyboard and all 48 classes, random stress tests at two screen sizes, a bot match (7 kills in 71 shots), evolution pop-ups and phone touch controls all passed with 0 errors.

## v0.31 · Dec 21, 12:45 PM — Sprinkler & Garden Party fixed for third person
- **Problem:** the Sprinkler's whole gun swung up to 34° either side of your aim on its own, and its barrels splayed another 12° out. Garden Party was worse, up to 46°. Fine for top-down spraying, but in a third-person shooter most shells landed nowhere near the crosshair.
- **Sprinkler now:**
  - sweeps only ±5° around your aim, with barrels angled 3° apart (was ±34° and 12°);
  - damage per barrel 0.80 (was 0.65), so the volley that now lands hits harder.
- **Garden Party now:**
  - sweeps ±6° (was ±46°);
  - side barrels at 7° (was 25°);
  - damage 0.62 centre and 0.56 per side barrel (was 0.55 and 0.50).
- Tree descriptions updated to match.
- **Measured** (share of shots within 8° of your aim):
  - Sprinkler: 83%, up from 40%; median 5.4° off (was 24°).
  - Garden Party: 100%, up from 20%; median 5.4° off (was 32°).
- Undo: Settings → "Sprinkler & Garden Party sweep tight around the crosshair".

## v0.30 · Dec 21, 12:55 PM — Ramps lead straight onto roofs, lobbed shells, no trails
**Base ramps that make sense**
- Before: each ramp ran alongside its building. At the top you had to turn sideways onto the roof, and the open end of the ramp was a sharp drop.
- Now every ramp runs straight out from a face of its building. Drive up it and you roll right onto the roof, with no turn and no ledge.
- Each building tries its four faces, the one facing the base centre first. The HQ picks first so the bunker ramps don't block it.
- The old side ramp is only used if no face has room; in this layout all five buildings got a straight-in ramp.
- Tested: drove up a bunker ramp and onto the roof (0 → 112 high, then flat on top). For all 5 ramps, the spot just past the top is the roof.
- Undo: Settings → "Ramps lead straight onto roofs" (takes effect from the next round).

**Lobbed shells**
- Shots now have gravity (900/s²). They rise, arc over and drop into the ground, where they burst.
- You don't have to aim higher. The game works out the arc so the shell comes down right where your crosshair points (tested: aimed 575 away, landed at 575).
  - Aim at a tank and it arcs onto the tank.
  - Aim at the ground and it lands there.
  - Aim at the sky and it flies up and falls back down.
- Bots, guards and auto-aim arc their shells onto their targets the same way.
- A shell that runs out of range no longer vanishes mid-air. It keeps falling until it hits the ground.
- Homing and boomerang shots are unaffected; they don't arc.
- Undo: Settings → "Shots arc and drop (lob)". Off gives straight 3D shots.

**No shot trails**
- The streaks behind shells are off.
- Undo: Settings → "Shot trails".

**Fix:** the arc only uses your crosshair point if it was worked out that same moment. An old one made shells fall short. Test bot after the fix: 5 kills per 73–78 shots, normal for this test.

## v0.29 · Dec 21, 12:35 PM — Third-person shooter: 3D shots + climbable base
From here on the game is treated as a third-person shooter, not top-down.

**3D shots (fire up and down)**
- Your shots go exactly where the crosshair points, in 3D:
  - look up and they fly up into the sky;
  - look down and they hit the ground in front of you;
  - aim at a tank on a roof and they climb to it.
- The camera can now look up much further (to −0.55 rad, was −0.2) so you can aim at roofs.
- Bots, base guards, mobile and auto-aim shots tilt up or down toward whatever they're shooting at, so they can hit you on a roof and you can hit them below.
- Shots stop when they hit the ground, a ramp, a roof or a bridge deck.
- Walls, rocks and trees only stop shots below their top. Fire over a wall from high ground and the shot flies over. Shoot up at a wall from below and it blocks you. Each object type has its own height: trees ~2.6× their size, boulders 0.8×, logs 0.45×.
- Hits check whether the shot is actually at the target's body height, so a shot fired over a tank's head misses.
- Shots keep their ground speed, so range and timing on flat ground are unchanged.
- Undo: Settings → "3D shots: fire up and down where you aim". Off brings back shots that hug the ground.

**Climbable base**
- All 4 bunkers and the HQ now have walkable roofs. Bunker roofs are 112 high; the HQ roof is 160.
- Each has a concrete ramp with yellow edge stripes running up one long side, at about a 23° slope. Drive up the ramp, then turn onto the roof.
- Ramps are solid: you can't drive through them from the side.
- On a roof, the walls below don't block you. Drive off an edge and you fall under gravity.
- The game picks each ramp's side so it doesn't run into walls, sandbags or other ramps.
- Uphill is slower (as before), so climbing the HQ ramp takes a few seconds.
- Undo: Settings → "Climbable base: ramps up to bunker and HQ roofs" (takes effect from the next round).

**Tested**
- Looking up fires upward (the shot rose at +386/s), looking level fires slightly down toward the crosshair, and looking down hits the ground nearby.
- Drove up a ramp onto a roof and fell off the far edge (111 → 0 high).
- UI, keyboard and all 48 classes, random stress tests at two screen sizes, a bot match (8 kills in 83 shots, similar to before), and a survival run all had 0 errors.

## v0.28 · Dec 21, 12:25 PM — Height (z axis) + real raised bridges
**What changed for you**
- Bridges are now real raised decks. They ramp smoothly up from the ground, about 26 high in the middle, then back down.
- Your tank drives up and over and leans with the slope as it goes.
- Bridges never fade, flatten or shrink anymore. When one is between you and the camera, the camera rises over its railing instead, like it already does for base walls.
- Going uphill is a little slower (down to 72% speed on the steepest part of a ramp). Going downhill is slightly faster.

**What's underneath (ready for hills, none added yet)**
- Everything still moves and collides on the flat map exactly as before. Height ("z") is the height of the surface a thing stands on.
- Ground height map: a grid of heights, one point every 100 units, read with smooth blending between points. It's all flat today. Hills just write numbers into it later.
- Raised surfaces: bridge decks sit above the ground. A tank stands on the highest surface within one step of its treads, so a road could someday pass under a bridge.
- Tanks follow the surface. They climb ramps, glue to slopes on the way down, and fall with gravity if they drive off an edge.
- Tanks tilt to match the slope under their treads, smoothed so ramps don't snap.
- Shots fly at the height they were fired from and ride up over raised surfaces. They lose height only slowly, so firing from higher ground reaches a little further. Once hills exist, a steep wall of ground taller than a shot will stop it.
- Hits check height too, but generously, so a tank on a bridge and a tank below can still hit each other.
- Following height: the camera, crosshair aim, name tags, HP bars, muzzle flashes, tread marks, impact effects, the headlight, and crates sitting on bridges.
- Rocks, trees and other scenery sit on the ground height (0 for now).
- Performance: no measurable cost. The before and after builds measured the same within noise (about 9 ms of work per frame in the slow test renderer).

**Research this is based on**
- Height map with smooth blending between grid points (standard terrain approach).
- Tanks lean so their up direction matches the ground's slope (gamedev.net / Godot "align with surface" approach).
- Top-down shooters usually keep shots on one plane, because shots angling up and down are hard to read from above. So shots here hug the surface rather than flying free in 3D.
- The camera rises over obstacles instead of hiding them (spring-arm camera approach in Unreal and Godot).

**Tested**
- Drove across a bridge: height went 0 → 26 → 0 smoothly, and the slope readings matched the ramp.
- UI, keyboard and all 48 tank classes, random stress tests at two screen sizes, and a full bot match all ran with 0 errors.
- With the switch off, bridges behave exactly as before.

**Undo:** Settings → "Height: raised bridges you drive over" (takes effect from the next round). Off brings back flat bridges that press down.

## v0.27 · Dec 21, 11:50 AM — Fix: aim down sights and shoot at the same time
- Before: if you were holding left-click to shoot, right-click to zoom did nothing. If you were holding right-click to zoom, left-click to shoot did nothing.
- Cause: browsers send a "button pressed" event only for the first mouse button. A second button pressed or released while the first is held arrives as a mouse-move event, which the game ignored.
- Now the game reads both buttons on every mouse event, so you can press them in either order and release them in either order.
- Tested: left then right, right then left, and releasing either one first.
- The logs now record "adsChord" whenever you zoom while shooting.

## v0.26 · Dec 21, 11:45 AM — Softer base lights, taller base, Tab shows upgrades
**Base lights**
- From the new low camera, the night beacon looked like huge flat white wedges and cones.
- The beams are now soft light: they fade at their edges and toward their tips.
- The four searchlights now start thin at the lamp and widen as they reach out, like real searchlights.
- They dim with distance: full strength near the base, down to about 40% from across the map. You can still see them as a landmark.
- The sweeping light on the ground is about 70% fainter, and the orange wash on the ground around the base is gentler.
- Undo: Settings → "Soft base beacon lights".

**Taller base**
- Outer walls are now 84 high (was 70), bunkers 102 (was 85), HQ 150 (was 120), and gate lamp posts are a little taller to match. Sandbags are unchanged.
- The camera already avoids walls, so it adjusts by itself.
- Undo: Settings → "Taller base walls" (takes effect from the next round).

**Tab key**
- Hold Tab to pop the upgrades panel open as if you were hovering over it. The row numbers light up amber, and 1–9 spend points while you hold it. Let go to tuck it away again.
- Your mouse stays locked, so you keep aiming. T still opens the tree.
- Undo: Settings → "Hold Tab to show upgrades" (off: Tab opens the tree like before).

## v0.25 · Dec 21, 11:35 AM — Bridges stay solid
- Bridges used to turn see-through when they came between the camera and your tank, and partly see-through while you drove on them.
- Now they always stay solid and press down instead:
  - On the deck: the bridge eases down to 40% height, so the railings sit low and don't box in your view.
  - Between the camera and your tank: it flattens to 16% height, close to a flat strip on the ground.
  - The change takes about a quarter second each way.
- Only the 3D model moves. The driving and bullet hitboxes are untouched, so nothing plays differently and nothing extra is drawn.
- Undo: Settings → "Bridges flatten instead of going see-through".

## v0.24 · Dec 21, 11:25 AM — Shots pass through leaves
- Trees blocked shots with a circle as big as their whole leafy crown (92% of the tree's footprint), so shots aimed past a tree hit invisible leaves.
- Canopy trees, banana trees, pines, palms and cacti now block shots only at the trunk. The trunk size is measured from each 3D model: 20–30% of the old size (canopy tree 0.30, banana 0.22, pine 0.20, palm 0.22, cactus 0.30).
- Still one simple circle per tree, no extra hitboxes, so no FPS cost.
- Boulders, logs, igloos, snowmen, hay bales and sandcastles still block in full.
- The amber "where your shells land" circle predicts the same way.
- Driving collision is unchanged.
- Tested: a shot through the trunk is blocked, a shot through the leaves passes, for every tree type.
- Undo: Settings → "Shots pass through leaves (trees block only at the trunk)".

## v0.23 · Dec 21, 11:20 AM — Fix: couldn't move (desktop)
- Your 11:14 session showed a "touch drive" press 0.2 s after deploying that was never released. The game thought a virtual thumbstick was still held, and that overrode WASD, so you couldn't move.
- On desktop, only a real touchscreen touch creates a virtual stick now. Pens and other pointer types act like the mouse.
- Pressing W/A/S/D (or ↑/↓) always clears a stuck drive stick and drives normally.
- Sticks also release when pointer capture is lost or the window loses focus.
- Tested: a pen press creates no stick, and W moves the tank even with a stuck touch.

## v0.22 · Dec 21, 12:10 PM — Cannon sound, mix, sprint feel, tree colour key
**What the research said:**
- Weapon sounds are built in layers: a transient (snap), a body (weight), a mechanical part and a tail. A body without a transient sounds muffled; a transient without a body sounds thin and toy-like.
- A kick drum's thump-plus-click makes a good gunshot body.
- Small per-shot variations keep repeated sounds from fatiguing the player.
- Important cues cut through the mix by ducking everything else (often 6–12 dB) and owning a frequency range the rest leave open.
- For sprinting, Halo and Call of Duty widen the FOV by 5–10°. Mass Effect's Citadel "run" was only an FOV change. Speed games add subtle speed lines.

**Cannon (in theme, not realistic):** four synthesized layers.
- Snap: a short bandpassed crack around 2 kHz, kept below the hit marker's 2.6–4 kHz range.
- Body: a kick-drum thump (175 → 48 Hz) through gentle saturation, for punch without extra volume.
- Pop: a cork-style pop that gives it the toy flavour.
- Tail: a short low roll.
- Your own shots also get a tiny breech "clack". Pitch follows gun size, with ±4% random variation per shot. Distant enemy shots lose their top end.
- Measured offline: peak 0.065 vs the old cannon's 0.075, so a touch quieter.
- Undo: Settings → "New cannon sound".

**Hit marker stabs through:**
- About 20% louder (peak 0.08 now sits above the cannon's 0.065) and on its own UI channel.
- Each tank hit briefly ducks all other sound by about 6 dB (60 ms); kills duck a little deeper and longer.
- About 60% of the hit marker's energy is high-frequency, versus almost none in the cannon, so they don't fight.

**Sprint feel (desktop):**
- Holding Shift eases in a 6° FOV widening and an 8% camera pull-back (measured: 65° → 72.6°), then eases back when you let go.
- Faint white speed streaks drift outward at the screen edges only, never near the crosshair.
- Undo: Settings → "Sprint camera pull-back + speed lines".

**Class tree colour key:**
- The old node colours only showed which slot a gun sat in under its parent.
- They now show **playstyle**, using the same colours as the upgrade stats: Heavy hitter (red, 8 guns), Rapid fire (green, 7), Spread (yellow, 10), Tricky shots (purple: homing, splitting, bouncing, traps and orbits; 14), Chain zap (blue, the lightning branch; 6), Balanced (grey, 3).
- A small PLAYSTYLE key sits top-left in the tree, in the HUD style (it fits on phones too).
- The hover card names each gun's playstyle.
- Undo: Settings → "Tree colours show playstyle (with key)".

## v0.21 · Dec 21, 11:45 AM — Class tree: free mouse + hover cards
- **T (or holding Y) opens the tree and frees the mouse** so you can point at guns. Close it and click the game to aim again (the "click to aim" prompt reminds you).
- **Hover a gun in the tree** (desktop) and a card docks to the right of the ring, in the same drone-HUD style as the upgrades panel (scanline glass, thin green border, corner brackets). It shows:
  - a large, slowly spinning render of the tank,
  - its tier and unlock level, and your path status (On your path / Available now / Reachable / Closed off, each colour-coded),
  - the name and description,
  - four 10-segment bars (Damage, Fire rate, Shot speed, Barrels) compared against every class in the game.
- The card fades and rises in with the panel's easing, follows as you move between guns, and disappears when you move off. On narrow screens it sits beside the gun instead. The hovered gun gets corner brackets in the ring.
- On touch, tapping a gun shows the same card.

## v0.20 · Dec 21, 11:30 AM — Hit markers, hit sounds, crosshair, sprint gap
- **Aim line removed:** no amber line or ring on the ground. Undo: Settings → "Aim line on the ground".
- **Hit sound (inspired by Modern Warfare):** research describes MW's hit marker as a sharp, metallic "ping" that cuts through combat noise, and CoD 4's as an X with a "thwip". The new sound layers a crisp high tick, a metallic two-tone ping (tuned to an off-octave ratio so it rings like metal), and a short "thwip" sweep. It plays at the same volume however far away the target is, and rapid follow-up hits climb slightly in pitch.
- **Kill sound:** a heavy thunk plus a bright double "confirm" ping on top of the explosion.
- **Crates** get a lower, quieter version so tank hits stand out.
- **Hit marker:** an X at the crosshair that pops in (35% bigger, settling over 60 ms), holds, then fades within about 0.3 s. Kills show a bigger red X that lingers about 0.55 s; crate hits show a small, faint X.
- **New crosshair:** a centre dot plus four ticks with a dark outline (readable on sand and snow). The gap kicks open with each shot, when you sprint and slightly while moving, then settles back. It turns light red over an enemy tank. The reload ring is thinner, and the amber "where your shells land" circle is smaller and fainter.
- Undo: Settings → "Modern hit marker + hit sounds" and "New crosshair".
- **Sprint gap widened** (your feedback that sprint didn't feel worth it and a slower cruise makes the map feel bigger): cruise is now 74% of the original speed (was 88%), sprint 108% (was 106%). Shift is now about 50% faster than cruising (tested: 139 → 209), still at half fire rate. Phones are unchanged.

## v0.19 · Dec 21, 11:05 AM — Report wording
- In reports, "lockTime" is now "assistLockSec" (time aim-assist lock-on was active), and there's a new "mouseCapturedSec" (time your mouse was captured for aiming). The old name looked like pointer lock but wasn't.
- From your 10:46 run, the first with skill aim: 66% accuracy (45% with lock-on in the run before) and level 13 in 82 s.

## v0.18 · Dec 21, 11:00 AM — Desktop sprint
Phones are unchanged; this is for the PC version only.
- Your tank now cruises at **88%** of its old speed.
- **Hold Shift to sprint** at **106%** (just faster than before), but your **fire rate is halved** while you hold it. There's no stamina bar; the cost is the trade-off. Tested: speed +23% when you press Shift, reload 0.6 s → 1.2 s.
- While sprinting, "SPRINT · FIRE ½" shows under the crosshair and the reload ring fills at the slower rate.
- Controller: hold the left stick down (L3) to sprint.
- Bots keep their old speed.
- Reports log how long you sprint.
- Undo: Settings → "Desktop: Shift sprints (cruise 88%, sprint 106%, half fire rate)". Turning it off restores the old speed with no sprint.

## v0.17 · Dec 21, 10:50 AM — Skill aiming, floating XP, cleaner controls (from your live test)
- **Aiming is skill-based now:** aim assist (lock-on) is off by default, and your saved setting was switched off once. Shots go exactly where the crosshair points, even when it's over a target (no snapping to its centre), with no slowdown over enemies, no red target box and no tap-to-snap. Undo: Settings → "Aim assist (lock-on)".
- **XP pickups float and spin:** the small, medium and large pickups hover a little above the ground with a gentle bob and slow spin. The big gold depots stay put. Undo: Settings → "XP pickups float and spin".
- **Auto-fire button removed.** The E key and the controller X button no longer toggle auto-fire (E sits next to W). Undo: Settings → "Show the Auto-fire button", which brings both back.
- **Third-person switch moved to Dev tools:** the game stays in third person and V no longer switches. Q no longer toggles aim assist (it sits next to W, so an accidental press could turn lock-on back on).
- **Spawn shield 7 s** (was 6). Firing still ends it early after a short grace period.
- **Help text updated** for the new controls.

## v0.16 · Dec 21, 10:40 AM — Fairness until your first evolution (from your 10:27 AM test)
- Your last two desktop runs ended the same way: at level 10 and 13, still a Basic tank, a Bubble Wand bot 13 and then 7 levels above you took about 238 health in 5 seconds (34 per hit).
- Bot protection now lasts until you can evolve (level 15): bots six or more levels above you leave you alone unless you shoot them first. Under level 8 it's still five or more levels.
- Your session looked healthy otherwise: a steady 60 fps (2.8 ms of work per frame), level 13 in 3½ minutes, aim-up in use, and movement matching your keys 94% of the time (the rest were direction changes while the tank still had momentum).
- Undo: the same Settings switch, now called "Much stronger bots leave you alone until you can evolve".

## v0.15 · Dec 21, 10:35 AM — Desktop upgrade UI
Desktop only; phones are unchanged.
- The top "Stats" button is gone; the bottom-left Upgrades panel replaces it. U still opens the panel from the keyboard.
- The Upgrades panel is about 12% bigger: larger labels, bars and + buttons.
- When you have points to spend, a "!" tile in the same drone-HUD style sits beside the panel. It does a quick bob, then pauses (it's still if your system asks for reduced motion), and brightens on hover. Clicking it opens the panel.
- The Tree button (top-left, where Stats was) and the settings gear now use the same HUD style: scanline glass, thin green border, corner brackets. Tree shows its T shortcut.
- The "Mouse is free · click to aim" prompt sits above the crosshair so it doesn't cover your tank.
- Undo: Settings → "Desktop: bigger upgrades panel, '!' tile, no Stats button".

## v0.14 · Dec 21, 10:20 AM — From your 10:06 AM desktop session
- **Engine quieter:** a new Settings → "Engine" slider, defaulting to 35% of the old loudness. Drag it to 100% for the old level.
- **WASD no longer gets stuck backwards:** your log showed A/D turning the hull while the mouse turned the camera, until the hull faced the camera and W drove you straight at it (at 24 s and 25–27 s). WASD now drives relative to where you're looking: W goes where the camera faces, A/D go left/right of that, S backs up without the tank spinning around. Tested after a 180° camera spin: W 0° off, S 165°, W+A −43°, D 89°. The same applies to a controller's left stick. Undo: Settings → "Tank steering on keyboard (A/D turn hull)". Your saved settings were moved to the new default once.
- **Mouse lock is obvious now:** while the mouse is captured, an "Esc · free mouse" tag shows under the compass. When it's free mid-game, a pulsing "Mouse is free · click to aim" prompt sits under the crosshair.
- **Report notes:** typing in the death-screen notes box no longer fires hotkeys (E, V, numbers…) in the background. Tested: typing "test 1 e v t" went into the box and didn't toggle auto-fire.
- **Aim up:** the camera can tilt about 11° above the horizon (it used to stop just below it). The camera arm stays low and only the view tilts, so your tank stays on screen. Above the horizon, shots go straight out to full range. Undo: Settings → "Camera can tilt above the horizon".
- The desktop help line now says "W drives where you look, S backs up".

## v0.13 · Dec 21, 5:05 AM — View Range → Shot Range
- The View Range stat did almost nothing with the camera behind the tank, so that slot is now **Shot Range**: each point makes your bullets live 8% longer, so they travel further before vanishing. Ten points add 80%. Tested: 0 points = 720 units of travel, 8 points = 1,181.
- The gun-range ring, crosshair targeting, aim assist reach and the default camera tilt follow the new range. Your view no longer changes with this stat.
- Bots that put points there get the range too.
- Undo: Settings → "Stat 5 is Shot Range (off: View Range)".

## v0.12 · Dec 21, 2:40 AM — Fewer hitches on phones
- Less garbage memory per frame: screen projections reuse one vector, and dead crates, bullets, tanks and effects are removed in place instead of copying the 900-crate list every frame. This means fewer garbage-collection pauses, the usual cause of small stutters on iPhone.
- Verified two thumbs at once with real touch events: driving and drag-aiming together work (moved 254 units, turned 0.64 rad, firing).

## v0.11 · Dec 21, 2:30 AM — Touch scrolling in menus
- Menus explicitly allow vertical touch panning (the game blocks touch scrolling everywhere else). Verified with real touch-swipe events: the start screen scrolls 225 px on a phone-sized screen.

## v0.10 · Dec 21, 2:25 AM — Your health in third person
- Fix: in third person your own health bar was shrunk to about a third of its size and hidden behind the spawn-shield label, so you couldn't see your health drop. (In your 12:26 AM run it went from 92% to 1% over 15 s.) It's now a clear bar under your tank whenever you're damaged: green, yellow below 50%, red below 25%, with a light trail showing recent damage.

## v0.9 · Dec 21, 2:15 AM — 30 fps cap notice
- If the phone holds the game at exactly 30 fps for about 12 s while each frame needs well under 16 ms (typical of iPhone Low Power Mode), a one-time "30 FPS CAP · LOW POWER MODE?" note flashes and the report logs it. Turning Low Power Mode off should bring back 60.
- A 140-step random stress test (touches, keys, every switch, level-ups, deaths, redeploys, settings reset) on phone and desktop layouts: 0 errors.

## v0.8 · Dec 21, 2:05 AM — Menus on short phones
- Fix: the start, death and other full-screen menus didn't scroll. On a short phone the bottom was cut off and unreachable, including the controls help.
- Death screen on short phones: Redeploy sits right under your score; the report box and buttons follow below.
- Start screen: tappable "What's new · Dec 21" summary.
- First-run hints also close when you open the class tree or die.

## v0.7 · Dec 21, 1:50 AM — Reset button
- Settings → "Reset all settings to defaults" (tap twice). Resets in place without reloading, so your run isn't lost.

## v0.6 · Dec 21, 1:45 AM — Pacing (first evolution was out of reach)
Why: in a simulated run the bot reached level 10 at 2:20 and was still level 10 after 3 more minutes, so the first evolution (level 20) took 8–10+ minutes. Your runs last about a minute.
- Evolutions now happen at diep.io's levels: 15, 30, 45 (was 20, 30, 40). Switch: "Evolve at diep levels 15/30/45".
- Faster early levels, for you only (bots don't get it): about 2× XP from kills at level 1, tapering to normal by level 25. The +XP popups show the boosted amount. Switch: "Faster early levels".
- Result in the same simulation: level 10 at 1:05 (was 2:20). A player who also fights tanks should evolve at about 3–4 minutes.
- Big popups now dismiss the first-run hints instead of overlapping them.

## v0.5 · Dec 21, 1:30 AM — Undo switches
- New Settings section "Dec 21 changes (switch off to undo)": hold-to-turn, Zoom button, threat arrows, bot fairness, auto quality, hit flash. Choices are saved on your device and included in playtest reports.
- First-run hints now close when you open a menu.

## v0.4 · Dec 21, 1:20 AM — Hit detection
- Fix: fast shots could pass straight through small targets between frames. On a phone at 30 fps, a fast gun aimed dead-on at a small crate hit only 27 of 40 times (13 of 40 at 20 fps). Hits now check the bullet's whole path each frame: 40 of 40 at 60 and 30 fps, 37 of 40 at 20 fps. Applies to crates, tanks and base soldiers.
- Third person: tap-to-snap-shoot only picks targets roughly in front of the camera, not behind you.

## v0.3 · Dec 21, 1:00–1:15 AM — Feel and layout
- Enemy tanks flash briefly when hit.
- Aim assist "friction" (slower turning while over an enemy) now eases in and out instead of snapping.
- Quiet turret servo sound that follows how fast the turret swings.
- Phones: level-20/30/40 popups are centred in the open space instead of covering the Zoom button and minimap.
- Desktop: upgrade panel widened so "Health Regen" isn't cut off.
- Small phones: corner readout trimmed to zoom + biome, bottom bar widened so the class name and score fit.
- First three deployments on a phone show hints for each thumb and the Zoom button; they fade after 7 s or on first touch.
- Objects right up against the camera fade almost fully (no more half the screen tinted green by a bush).
- Auto quality ignores tab-switch pauses.

## v0.2 · Dec 21, 12:45 AM — From your 12:26 AM session (iPhone, third person)
What the report showed: a flat 30 fps (top-down had been 59); a level-12 bot hunted you from level 2 and killed you at 52 s; the turret often pointed 40–90° away from the crosshair; you held the right thumb pushed out for seconds and nothing happened; you never zoomed.
- Performance: the base and bridges were about 700 separate meshes. They are now merged, cutting third-person draw calls from 430–690 to about 150–250. Fixed a memory leak in the see-through obstacle copies. Crate physics is cheaper (rock grid, slow crates checked every 3rd frame). Daisies and starfish are lower-poly (about 479k → 354k triangles a frame).
- Auto quality: steps view distance and resolution down only while fps stays low, and undoes any step that doesn't help (for example a 30 fps cap from Low Power Mode).
- Fix: the turret swung toward crates beside your hull because the crosshair test was done from above. It now uses what is actually under the crosshair on screen (82° off → under 3° in a test).
- Aim assist in third person only nudges toward targets close to the crosshair.
- Bots five or more levels above you ignore you while you're under level 8, unless you shoot them. Strong bots are also moved away from your spawn point. (In 3 test runs: 0 tank damage in the first 40 s, was 58–115.)
- Threat arrows at the screen edge for enemies hunting you that you can't see.
- Zoom button on the right edge (touch). Double-tap still works.
- Right thumb: drag still aims as before. Holding far out (about 2 cm) and pausing keeps the camera turning, faster the further out you hold. It never turns while the crosshair is on an enemy.
- The upgrade panel stays collapsed while your left thumb is driving, so you don't tap upgrades by accident.
- Reports now include frame timing, quality steps, camera use (turn rate, zoom time, tilt), and thumb offsets.

## v0.1 · Dec 20 (evening)
- Controller support, tracers, kill cam, minimap view wedge, invert-Y, shoulder swap, FOV slider, +XP popups, low-health pulse, camera telemetry.
