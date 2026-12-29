# The weather cycle

Asked for by Spencer (2026-12-29): snow in the snow lands, "more often than the rest of the map gets storms", and "maybe even a weather cycle in general".

**What there was**: one storm event now and then, for everybody at once, and 260 flakes that hung in the air of the snow lands day and night. No weather of its own for any land.

**How others do it**: Minecraft has one cycle for the world, and the biome decides whether it is rain, snow or nothing (minecraft.wiki/w/Weather). Fortnite's
blizzards last a few minutes, cut how far you see and whistle, and do nothing else (Kotaku, December 2019). Here too weather is mood and a little haze, never damage.

`src/world/cycle.ts` decides, `src/render/rain.ts` draws. The number of the island and the clock say everything, so all machines agree.

- **Fronts**: 10 in 56 minutes. Clear, clouds gather, 70 to 115 s of rain, it clears up. One passes dry, three bring thunder and lightning. In the desert a front is dust.
- **Snow lands**: a rhythm of their own, 21 snowfalls in the same time with pauses of about 20 to 60 s. More than a quarter of them are heavy.
- Measured over 200 islands: it snows 73% of the time there (70 to 76%), it rains 22% of the time elsewhere (20 to 25%), thunder is about 5%.
- On the border of two lands there is half of each. The title screen, Boot camp and the winner's scene are always clear.
- **Seeing**: at most 30% less far in the heaviest rain or snow, for players (haze) and bots (`sight`) alike. The radar keeps working. The storm event and the storm of a battle royale are as before, and stronger.
- **Looks**: grey sky, weaker sun, wet dark ground, drops that burst, fresh snow over bare spots. Nothing falls inside the room you are in (`ROOF`).
- **Sound**: `rain` is one more ambient loop (`tools/ambient.py`, heavy-rain from the Moodist collection like the others). Birds and crickets go quiet, the wind rises with snow and dust. Volume: Nature.
- **Lobbies**: the clock that the host sends counts eight days instead of one, in the same two bytes. PROTO 23.
- **Cost** without a graphics card: 2 to 3 ms on a frame of 42 to 50 ms. Lower automatic quality halves the flakes and streaks and drops the splashes.
- Switch: `weather`. The dev tools can hold any weather.
- Tests: `tests/weather.py` (lobby of three, a late joiner, the host leaves).
