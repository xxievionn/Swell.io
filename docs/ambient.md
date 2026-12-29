# Ambient sound

Asked for by Spencer (2026-12-25): ambient sound for the whole map, each kind at the places it belongs to, from a recording they sent
("The Forest - 1 Hour of Video Game Wildlife Ambience"), and free forest sound for everything without water and for the towns, because
those are abandoned.

`src/audio/ambient.ts` plays up to a handful of long loops at once. `mixAt(x, y, z)` says how loud each one is at a spot. It goes by the
place, never by a switch: on the border of two lands you hear half of each.

| loop | from | where |
| --- | --- | --- |
| bay | the recording | the coast, up to 280 m inland, and faintly in all beach land |
| sea | the recording (the boat) | right at the water, and at the shipwreck |
| lake, lakenight | the recording | shores of the big lakes, by day and by night |
| pond | the recording | small lakes |
| camp | the recording (the fire) | guarded outposts, louder at night |
| cave | the recording | inside towers and sheds, and at gorges |
| birds, trees | free | plains, jungle and the towns: birds by day only |
| jungle | free | jungle |
| crickets | free | plains, desert, towns, by night |
| howl | free | snow, and softly between the houses of the towns |
| wind | free | desert, and high up: towers, parachute |
| rain | free | wherever it rains (docs/weather.md) |
| crows, owl, woodpecker | free | single calls every 14 to 40 s |

- Indoors everything from outside is dull and quiet. In a fight it all drops by half and comes slowly back. Frozen lakes make no sound.
- Every loop is one channel, played twice, half its length apart, left and right. That sounds wide, hides where it starts over, and is half the size.
- `tools/ambient.py` cuts the loops: the end is blended into the beginning, and a quarter of a second of the loop is repeated on both sides, so no mp3 decoder can leave a gap.
- A file is only decoded when somebody first gets near its place.
- Volume: Settings, Sound, Nature (`set.ambient`), times Everything.
- The free ones come from the collection of the Moodist app (github.com/remvze/moodist): Pixabay Content License and CC0, both fine inside a game.
- Size: 2.3 MB of files, 3.1 MB in the page.
- Measured: no silent spot in 4,000, and all places within 3 dB of each other. It was checked by measuring, not by ear.
