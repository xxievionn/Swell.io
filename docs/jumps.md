# Falling and jumping

Asked for by Spencer (2026-12-25): tanks fall slower in regular play, so you can get from spot to spot without a jarring fall. The rocket jumps built
at the same time are gone: Spencer hated them (2026-12-25) and asked for a jump button instead.
The parachute drop into a battle royale has its own speeds (sim/drop.ts) and was left alone.

## Falling

- Before: pulled down at 150 m/s², with no top speed, so the roof of a 67 m tower was 0.95 s from the street and you landed at 140 m/s.
- Now (`AIR` in src/sim/leap.ts): 45 m/s², never faster than 30 m/s. The same roof takes 2.6 s, far enough to drive off one roof and land well
  down the street. For comparison: a car in Rocket League is pulled down at 6.5 m/s² and stays up long enough to be steered, which is the feel this goes for.
- In the air a tank keeps its speed. You turn it with the drive keys; letting go doesn't stop it. It levels out on the way.
- A tank in the air flies over rocks, trees and ravines when it is higher than they are. Coming down on one, it is slid off. Lakes stay closed:
  nobody comes down in the middle of deep water.
- The step is worked out exactly, so 20 and 240 frames a second give the same fall (2.63 to 2.67 s) and the same place.

## The jump

Space, the button on a phone, A on a controller. 7.5 m high and 1.15 seconds long for every tank. (It began at 10 m, the size of the old rocket jump with a small gun. Spencer, 2026-12-25: "too big, make it 3/4 the height". The push in the air was cut by the same share.)
You keep your speed and can turn in the air. Space no longer fires.

- Pressed up to 0.2 s too early it still counts, and up to 0.12 s after driving off an edge (`JUMP` in src/sim/leap.ts). Such small allowances are
  what makes a jump feel fair (uhiyama-lab.com on coyote time and jump buffering: 0.12 s for both).
- **3.5 seconds from one jump to the next** (`JUMP.wait`; Spencer, 2026-12-25: "jumping might be overpowered for dodging"). They count from the take-off, so
  about 2.4 of them pass on the ground. A new tank can jump at once. Holding the key jumps once.
- Pressed too soon: two dull knocks (`menuSound('no')`) and the seconds left under the crosshair. The key in the corner is dim until then and a
  line fills under it; the button on a phone fills up. In the last 0.2 s it isn't too soon any more: the jump comes by itself.
- It sounds like a short, quiet burst of thrust (`sfx.jump`), 5 dB below your own shot.

## Your own blast

**On the ground it does nothing to you, in the air it throws you further.** So it is in Team Fortress 2: practically no push on the ground, a strong
one in the air, and whoever fires sooner after the jump flies higher (wiki.teamfortress.com, Rocket jumping).

- `KICK` in src/sim/leap.ts: `up` times the square root of how wide the blast is, less the further away it is, on top of what the jump still has.
  Fired at once: a small gun 20 m high, a big one 24 m. After 0.15 s 16 m, after 0.3 s 12 m.
- It pushes away from the blast and the way you drive. Look back, hold S and shoot behind you: that is the longest jump (43 to 59 m).
- Two pushes per flight, or a rapid gun could fly for good. The hammer gives one.
- It also works when you fall off a roof, but not on a bump in the road.
- **No damage** to yourself, as before. A hit on somebody next to you is a fight, not a push.
- Claws and saws have no blast: they only jump. Bots don't jump.
- The small recoil of the guns themselves (well under a metre) is as it was, on the ground too.
- You don't go through ceilings (`headroom`), and distance and speed records don't count flights with a push.
- In a lobby your own machine moves your tank, as always. No packet changed.

## A hard landing (switch `fallHurt`, a rule of the lobby)

Asked for by Spencer (2026-12-28): "allow fall damage with tank never killed dropped to 10% hp". src/sim/hardLanding.ts.

- Up to 15 m (`HARD.safe`, one floor of a tower) nothing happens. From there it grows evenly, up to 75 m: then 90% of all your health. From 27 m
  17%, 40 m 38%, 54 m 58%, 67 m 78%. It counts in shares, so it is the same for a big tank and a small one.
- **It never destroys you.** At least a tenth of your health is left, and whoever has less than that already loses nothing.
- What counts is how far down you come from where you left the ground (`t.offZ`), not how high you went: an ordinary jump and one with the push of
  your own blast never hurt on level ground.
- With a shield (after landing or coming back) a fall does nothing. The landing from the parachute drop itself does count.
- You see dust and a red picture, and "HARD LANDING · −38% HEALTH". Healing starts as after any hit, so after about 20 seconds you are well again.
- Bots fall by the same rule. In a match of 49 bots 26 falls hurt one, 4 of them badly (off a tall tower), none in Free Island in 23 minutes.
- Fortnite works like that since 2025: no fall kills any more, it leaves you with 1 health (gamesradar.com, "most embarrassing cause of death").
- In a lobby your own machine works it out and the others see your health. No packet changed.

## The parachute in any fall that would hurt (switch `pullChute`, a rule of the lobby)

Spencer, 2026-12-29: "allow players pull out parachute when drop is calculated to be large enough to do damage". src/sim/leap.ts.

- Every moment of a fall the game works out where you will come down and what it will cost (`fallAhead`). As soon as that is more than nothing, the
  screen says "Space: open parachute · Landing costs 38% health". A on a controller, the jump button on a phone (it then says CHUTE). A jump on level
  ground never asks. Right after the edge of a roof Space is still a jump (`JUMP.late`).
- Under it you sink 9 m a second, steer at 30 m a second and land unhurt. Space again cuts it; then only the rest of the way counts.
- It is no drop into a match: everybody can shoot you, you can't shoot, and there is no shield after landing. So it is a way down, not a way out of a
  fight. Warzone does it the same way, with the jump button (https://dotesports.com/call-of-duty/news/how-to-redeploy-your-parachute-in-call-of-duty-warzone).
- Others in a lobby see it: value 3 in the two bits for the drop, so no packet got longer. Bots don't use it.

Switches: `softFall`, `jump` and `rocketJump` (the push; both need the first). Lobbies play with all on.
