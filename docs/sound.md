# Shots and explosions

Asked for by Spencer (2026-12-25), with a file of their own, "Explosion Sound Effects.mp3" (six bangs). Sounds 1 and 2 are a tank being destroyed,
sound 3 is every ordinary shot, sound 4 is for bigger, heavier guns. Not used so far: sounds 5 and 6. `tools/bangs.py` cuts the file and changes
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

Measured in the mixer only, because Claude can't hear. Spencer's ear decides. One shot of your own is 4 dB quieter than in the first version, three a second 6 dB, eight a
second 7 dB, and half a second later 10 dB less of it is left. A heavy one sits at -17, a tank going up next to you at
-15. Ten shots a second stay even. With everything firing at once nothing clips.

Where the ideas come from: layers, variants and versions for near and far (splice.com on weapon sounds), random start and rate, echo through a
convolver and one compressor at the end (web.dev, "Developing game audio with the Web Audio API").

## The mixer

Settings, Sound: Everything, Music, Nature, and under "Sound effects" one slider for all of them and one each for your own gun, other guns, explosions,
hits, engine, storm and helicopter, signals, and menu clicks (Spencer, 2026-12-25). Separate levels are also what the Xbox Accessibility Guidelines (105) and
gameaccessibilityguidelines.com ask for.

- `src/audio/mixer.ts` has the kinds. A new sound says which one it is: `sfxOut('volHit', …)`, or `part` for a recorded one. Whatever never stops
  asks `level()` all the time.
- 100% is how the game is mixed, 150% is the most. The engine starts at 35%, as before.
- Letting go of a slider plays a sound of that kind (`MIXER` in settingsPanel.ts).

## Menus, the loss, the landing map

- `src/audio/menu.ts`: every button makes a sound without asking for one. `kind()` decides which: a press, a big button (`go`), open, back, a tab, a
  switch on or off, or two dull knocks for what you can't have yet. The touch buttons of the game itself stay silent. A page that opens by a key
  uses `menuStep()`. All belong to the slider "Menu clicks"; the tick under the mouse has a switch of its own (`hoverSnd`).
- `src/audio/moments.ts`: being destroyed (`lossFall`, `tapeCut`, `killerSeen`, `resultPage`) and the map before the drop (`mapWakes`, `mapSign`,
  `pinDown`, `dropCount`). The steel hit under the word SCRAPPED stays the loudest of the loss: about 9 dB above everything around it.
- `src/audio/radio.ts`: the message wheel. A click of the radio, then two or three notes that say what sort of message it is: orders go up, warnings
  are sharp, thanks is soft, "fall back" goes down. Your own party over the radio, everybody else only close by.
- For a loss: falling notes, layers, one to two seconds, and it informs instead of punishing (sfxengine.com on failure sounds).
