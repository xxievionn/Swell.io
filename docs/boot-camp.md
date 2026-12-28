# Boot camp

Asked for by Spencer (2026-12-28): a high quality tutorial of one to two minutes, driven through a modern base, for somebody who has never played
a game before, told by a very sarcastic drill sergeant in a text box at the bottom. Drive, shoot, aim, auto fire, upgrades, what each of them
does, and the path of guns.

## How it goes

Look, drive in all four directions, three gates, sprint, jump, the firing range (aim, zoom, auto fire), the armory (one point in each of the nine
upgrades, then a new gun at level 15), an exam with two targets and two tanks that shoot back, and the page at the end. A driver that never
waits needs 1:20.

- **Every lesson waits until you have really done it**, in the world, with your own keys. Nothing is locked while the sergeant talks: who is quick
  cuts him off. So what matters most stands in his first line, or in what he says when it is done.
- **One order at a time**, always on the line under his words, with how much of it is done.
- **He notices**: standing around, walls, missing, buying the same upgrade twice, leaving out the zoom, killing the row without auto fire.
- **You can't fail.** Hits on you stop at 30% of your health. Whoever gets over the wall is put back at the last place reached.
- **Nothing counts**: no medals, no account XP, no saved match. The best time is kept in `swell.camp`, and the first match hints that it
  covers count as known.
- On a phone sprint and auto fire are left out (there are no such buttons), and keys turn into thumbs. With a controller they turn into its buttons.

Sources: George Fan's talk on tutorials (do instead of read, few words, one thing at a time, messages that react), and the training course of
Call of Duty 4 (stations checked by doing, a marker to follow, a timed last course with a verdict).

## Where things are

| What | File |
| --- | --- |
| all his words, keys by device, the verdicts | src/data/sarge.ts |
| the lessons: when each begins and ends, the two tanks, health, the end | src/game/camp.ts |
| the base: where everything stands and what is solid | src/world/camp.ts |
| the base: how it looks | src/render/camp.ts |
| the box: letters, order, picture | src/ui/sarge.ts, src/styles/sarge.css |
| his picture (six pictures taken once) and his voice | src/render/sarge.ts, src/audio/sarge.ts |
| the page at the end, the button on the title screen | src/ui/grad.ts |
| what everybody needs to know about it | src/core/camp.ts |

The base is an outpost of its own kind (`CAMP_KIND`) on an island with a fixed number, with no other posts, roads, bots or crates. Places are
written in the base's own directions: u is the way you drive first, v the way across. `matchOn()` is true, so everything that belongs to Free
Island Mode stays quiet. It is always alone, so nothing of it is sent.

A new lesson: words in `SAY`, a step in `STEPS`. If it needs a place, add it to `AT`.

## Test

`node tools/testbuild.mjs tests/live.js /tmp/live.html && python3 tests/camp.py [folder] [WxH] [--at lesson] [-v]` plays it from the title screen
to the last page and back. `-v` prints what he said.
