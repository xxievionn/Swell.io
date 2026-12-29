# Shots and explosions

Asked for by Spencer (2026-12-25), with a file of their own, "Explosion Sound Effects.mp3" (six bangs). Sounds 1 and 2 are a tank being destroyed,
sound 3 is every ordinary shot, sound 4 is for bigger, heavier guns. Sound 5 is a third destroyed tank since the same evening. Not used: sound 6. `tools/bangs.py` cuts the file and changes
nothing about the sounds. `src/audio/bang.ts` plays them; `src/audio/sfx.ts` still has the older, calculated sounds for everything else, and as a
way out when a recording can't be played (switch `bangs`).

- **The mix stays as it was made.** Close by nothing is added to a destroyed tank. The only thing between the recording and your ears is how loud it is.
- **No two shots are alike.** Every shot gets a mood of its own: up to 2.5% of pitch (less than half a semitone, so it never sounds bent), up to 3 dB more
  or less body and air, another length, more or less echo. A mood too close to the last one is drawn again.
- **Far away** a bang is quieter, duller, later (the speed of sound), and comes back from the land as a faint echo. Indoors and between houses your
  own shots ring instead. Both echoes are calculated, there is no recording of them.
- **Heavy** (`isHeavy`): the shell is about twice as wide as an ordinary one, or a single shot does the work of four. Zeppelin, Black Hole, Glacier,
  Hangover, Runaway Wheel, Hot Air, Cluster Bomb, Wasp Queen, Ball Lightning, Party Popper, Lighthouse.
- **The heavy shot is held back too** (Spencer, 2026-12-25: "lasts too long and has too much impact on the mix, tone it back so it's not as repetitive";
  same switch `softShot`, option `tame`). It fades after about 0.9 s instead of 1.9, is about 6 dB quieter with less rumble (how much less changes from shot to
  shot) and less echo, varies as much as an ordinary shot, lets go of the tail of the last one, and steps back while you keep firing. Of other
  people's heavy guns only three sound at once. It is still louder, deeper and almost twice as long as an ordinary shot.
- **Fast guns** get shorter and quieter shots, so ten a second are a rattle and not a wall.
- **Your own ordinary shot is the gentle one** (Spencer, 2026-12-25: "make the sound of the main fire less intrusive somehow"; switch `softShot`). You hear
  it thousands of times, so it is quieter, its first crack swells in over 12 ms, it has 3.5 dB less rumble and 3 dB less hiss, a shorter tail and less echo.
  And it steps back while you keep firing (`busy`): the ear tires of what repeats. Heavy guns, destroyed tanks and the recording itself stay as they were.
- **A crowd stays clear**: 22 at once at most, the quietest give way, and what blows up is never turned down by the hit marker.

- **Tanks going up repeat less** (Spencer, 2026-12-25: "tank death noise is still a bit repetitive"; `bangDown`). Three recordings instead of two, never
  the same one twice in a row. A bigger tank sounds deeper and burns longer. Now and then a shell goes off a moment later or plates come down. In a
  crowd the next ones step back.
- **Soldiers groan** (same message: "npc soldier should do a little groan not a explosion"; `src/audio/groan.ts`). Eight short groans, never one of the last
  three, each a little higher or lower, with the thud of their kit. You hear them up to 85 m away, two at once at most.

Measured in the mixer only, because Claude can't hear. Spencer's ear decides. The levels of everything: "The mix" below.

Where the ideas come from: layers, variants and versions for near and far (splice.com on weapon sounds), random start and rate, echo through a
convolver and one compressor at the end (web.dev, "Developing game audio with the Web Audio API").

## The mix

Spencer, 2026-12-25: "overall audio mixing and mastering overhaul, please make sure everything is set to a volume that makes sense as its base setting".

**What was wrong**, measured sound by sound and in whole scenes: getting hurt (-40), warnings (-40) and medals (-36) lay far below engine and nature
(-28 while driving), a fight against three was as loud as an empty road, waves at the beach jumped up to -14, as loud as a tank blowing up, and
the volume slider changed how much the compressor squeezed.

**The end of the line** (`src/audio/master.ts`): all sounds → glue (2:1 above -9 dB) → limiter (-3 dB) → a soft ceiling below -1 dB → your volume. The
volume comes last, so quieter is the same mix, only quieter. The browser's compressor always turns everything up afterwards (by 0.6 of what it takes
off at full level, Web Audio spec); `squeeze()` takes that back.

**The goal**: a busy fight at -24 LUFS ±3 with the volume at its default 60%, and about -19 at 100%. Console games aim for -24 ±2, phones for -18 or -16
(audiokinetic.com, "Mastering a game with Wwise"; audiogang.org, mix reference levels), peaks below -1 dB. The title song sits at -24 too.

What matters most stands out most. Loudest 400 ms of each sound alone (LUFS, default settings), and whole scenes over their length:

| What | Level | Was |
|---|---|---|
| Your own end, a tank going up next to you, SCRAPPED | -14 to -17 | -12 to -17 |
| A tank going up 30 m / 100 m away | -17 / -22 | -18 / -24 |
| Your heavy shot | -20 to -22 | -18 |
| Your ordinary shot, one / eight a second | -27 / -25 | -28 / -25 |
| You are hit, hard / lightly | -26 / -29 | -33 / -40 |
| A soldier falls, 6 m / 30 m / 60 m away | -24 / -28 / -36 | (blew up) |
| Victory: the sound itself / the drop of the song | -17 / -19 | (new) |
| Hit marker, takedown | -27, -24 | -28, -27 |
| New level, medal, warnings, message wheel | -26 to -29 | -34 to -40 |
| Other guns, 6 m / 30 m / 100 m | -28 / -31 / -37 | -30 / -32 / -39 |
| Jump, "not yet" | -31, -29 | -34, -33 |
| Menus: a press, the big buttons, the tick under the mouse | -42, -40, below -46 | -34, -27, -46 |
| Scene: nature alone, any land, day or night | -33 to -36 | -24 to -31 |
| Scene: driving, nobody near | -29 | -28 |
| Scene: a fight against 3 / 10 / 25 | -28 / -26 / -23 | -27 / -25 / -22 |

- **In a fight the background steps back** (`FIGHT` and `under()` in mixer.ts): nature to half, engine to 60%, storm wind and helicopter a little.
  Quickly down, slowly back.
- **Nature is even**: a compressor of its own (`calm` in ambient.ts), so no wave or crackling log jumps out.
- The hit marker turns the rest down by 4 dB, not 6: at eight hits a second the whole world used to pump.
- A new sound: measure it with `every.py` (project files, test-tools/mix), and put it next to its neighbours in this table.

## The mixer

Settings, Sound: Everything, Music, Nature, and under "Sound effects" one slider for all of them and one each for your own gun, other guns, explosions,
hits, engine, storm and helicopter, signals, and menu clicks (Spencer, 2026-12-25). Separate levels are also what the Xbox Accessibility Guidelines (105) and
gameaccessibilityguidelines.com ask for.

- `src/audio/mixer.ts` has the kinds. A new sound says which one it is: `sfxOut('volHit', …)`, or `part` for a recorded one. Whatever never stops
  asks `level()` all the time.
- 100% is how the game is mixed, on every slider except the volume itself (60%), and 150% is the most. "Back to the standard mix" (`mixBack`) sets them
  all back. Music, nature and engine used to start at 70, 70 and 35%; settings from before are converted (`v: 7` in core/settings.ts).
- N mutes, and brings back the volume you had.
- Letting go of a slider plays a sound of that kind (`MIXER` in settingsPanel.ts).

## The tank itself

Spencer, 2026-12-25: "we need a better tank driving sound, please source open available sounds". `src/audio/engine.ts` plays it, `loops.ts` keeps the loops
free of gaps, `tools/engine.py` cuts them. Switch `tankSnd`: off brings back the calculated engine.

- **Layers fade into each other**: engine idling, under load, under way; tracks on soft and on hard ground (towns, roads, bases); the motor of the
  turret while it swings; the starter when you get a tank. Nothing is played more than a third faster or slower, or it would sound like a toy.
- **One number runs it** (`rev`): it follows the throttle first and the speed after it, up quickly and down slowly. Heavy tanks turn over slower.
- **Other tanks** have the same sounds: the three nearest within 62 m.
- Measured alone (LUFS): standing -40, pulling away -32, driving -31, sprinting -30, starting -31, another tank passing 11 m away -35.

Whose recordings (all CC0 or public domain): idle [qubodup](https://freesound.org/s/187564/), under load and start [monosfera](https://freesound.org/s/572294/),
under way [greatmganga](https://freesound.org/s/329800/) (a real T-26), soft ground [qubodup](https://freesound.org/s/187676/), hard ground
[cognito perceptu](https://freesound.org/s/121531/), turret [lorefold](https://freesound.org/s/607310/). Groans:
[micahlg, Hurt Sounds](https://freesound.org/people/micahlg/packs/23282/) and MrFossy, Voice_AdultMale_PainGrunts (freesound 547200 to 547209).

## A tank that is nearly gone

Spencer, 2026-12-29: "make a non intrusive low health noise", "tank based", "loud enough to stress you out without you specifically needing to turn it down".
And after the first, calculated version: "source real samples and reference those, make it less synthesized sounding and honestly a little louder, more stressful".
`src/audio/struggle.ts`, below 30% health, with the red edge. A switch for players in Settings, Sound (`lowSnd`); its level is the slider "Signals".

- **Your own tank makes it, all from recordings** (`tools/struggle.py` cuts them), no beep and no heartbeat. A sputtering engine takes the place of the
  healthy one (`LIMP` in engine.ts) and follows the throttle. Iron knocks inside it twice a beat, in time with the red edge (`PULSE`). A plate rattles,
  and every few seconds the engine dies and catches again. Lower down the hull groans, and near the end gas leaks.
- **How a sick engine is made**: the recording is cut at every turn of the crank and put together in another order. One weak cylinder comes round every
  fourth turn, now and then up to three stay silent and the next goes off too hard, and the speed hunts up and down.
- **Worse means faster, more uneven and a little louder, never higher.** Speed makes a warning urgent; a high tone that goes on is what players hate.
- **Loudest when it begins and when you are hit again**, then about 2 dB less. Halo 2 and MechWarrior Online step back too; endless alarms are
  the ones people mute ([tvtropes.org](https://tvtropes.org/pmwiki/pmwiki.php/Main/CriticalAnnoyance)). Battlefield 2042 had to add
  [a switch for its heartbeat](https://forums.ea.com/discussions/battlefield-2042-general-discussion-en/please-make-the-new-heartbeat-sound-a-toggle/7096981).
- Measured alone, loudest 400 ms (LUFS), as it begins / later: 28% health -25 / -28, 15% -23 / -24, 3% -22 / -23. That is 4 to 5 dB more than the first
  version, just above being hit. A fight against ten at 15% is -22, at 3% -21: the top of the goal. Any louder and it covers the fight.
  Scripts: `low.py`, `clip.py`, `low-play.py` (project files, test-tools/mix).

Whose recordings (all CC0): sputtering engine [craigsmith](https://freesound.org/s/481707/), M4 tank [craigsmith](https://freesound.org/s/438121/), the engine
that dies and starts [roboroo](https://freesound.org/s/436793/), knocks [kyles](https://freesound.org/s/455738/) (a truck's iron ramp) and
[ratdh9](https://freesound.org/s/512966/) (hollow pipes), rattle [launemax](https://freesound.org/s/274766/) (an iron gate), hull
[Fenfright](https://freesound.org/s/759692/) (a creaking iron sign), leak [henrikcederblad](https://freesound.org/s/615668/).

## The victory

Both from files Spencer sent (2026-12-25), cut by `tools/win.py`; `src/audio/moments.ts` plays them.

- **The win sound** "a bit more punchy and deeper": 4% lower, 3 dB more bass, the attack up to 4 dB harder.
- **The song** starts quietly the moment the last kill is done, drops to a fifth under the win sound, and its drop lands as the win sound ends. The drop is at
  0:20.59 of the file. If it should be another beat (the next strong one is at 0:22.19): `AT` counts from 0:15 of the file, where `drop.mp3` starts.
  `DROP` is how long after the start of the win sound it lands.
- The song belongs to the slider Music, the win sound to the signals. It fades out when you leave the result.

## Menus, the loss, the landing map

- `src/audio/menu.ts`: every button makes a sound without asking for one: **one little click, faint enough to be "almost subconsciously there"**
  (Spencer, 2026-12-26). It lasts 25 ms and lies about 18 dB under the title song. `kind()` decides the pitch: a press, a slightly heavier one for a big
  button (`go`), two that go up for open and down for back, higher for on than for off, two dull ones for what you can't have yet. No notes and no
  swishes in menus. Up to v0.121 they were 7 to 13 dB louder, with notes (switch `faintUi`). Sounds that everybody hears all the time belong below
  everything else: [sfxengine.com](https://sfxengine.com/blog/best-practices-for-game-ui-sounds).
  The touch buttons of the game itself stay silent. A page that opens by a key uses `menuStep()`, a drawn thing you can press (an icon in the class
  tree) calls `menuSound('press')` itself. All belong to the slider "Menu clicks"; the tick under the mouse has a switch of its own (`hoverSnd`).
- `src/audio/moments.ts`: being destroyed (`lossFall`, `tapeCut`, `killerSeen`, `resultPage`) and the map before the drop (`mapWakes`, `mapSign`,
  `pinDown`, `dropCount`). The steel hit under the word SCRAPPED stays the loudest of the loss: about 9 dB above everything around it.
- `src/audio/glitch.ts`: "heavy glitch error noises when the scrapped screen plays" (Spencer, 2026-12-26). Bursts with the tape, right behind the word,
  in fits after it and one at the end, cut together anew every time: a few milliseconds of an explosion over and over (freeze), a longer piece that
  repeats faster and faster (stutter), modem chatter, a blunt error buzz, holes. 3 to 6 bits and 3 to 14 kHz, then everything above 6.8 kHz taken off
  so it is heavy and not shrill ([samplefocus.com](https://samplefocus.com/blog/5-essential-techniques-for-creating-glitch-sound-effects/),
  [violetrecording.com](https://violetrecording.com/how-to-make-glitch-sounds/)). The picture tears with each burst, 0.2 s at most, so that the word
  can be read. Loudest burst about -16 LUFS like the word itself, the later ones -19 to -24. Skipping the scene cuts them off. Switch `glitchSnd`.
- `src/audio/radio.ts`: the message wheel. A click of the radio, then two or three notes that say what sort of message it is: orders go up, warnings
  are sharp, thanks is soft, "fall back" goes down. Your own party over the radio, everybody else only close by.
- For a loss: falling notes, layers, one to two seconds, and it informs instead of punishing (sfxengine.com on failure sounds).
