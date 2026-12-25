# Falling and rocket jumps

Asked for by Spencer (2026-12-25): tanks fall slower in regular play, so you can get from spot to spot without a jarring fall, and rocket jumps.
The parachute drop into a battle royale has its own speeds (sim/drop.ts) and was left alone.

## Falling

- Before: pulled down at 150 m/s², with no top speed, so the roof of a 67 m tower was 0.95 s from the street and you landed at 140 m/s.
- Now (`AIR` in src/sim/leap.ts): 45 m/s², never faster than 30 m/s. The same roof takes 2.6 s, far enough to drive off one roof and land well
  down the street. For comparison: a car in Rocket League is pulled down at 6.5 m/s² and stays up long enough to be steered, which is the feel this goes for.
- In the air a tank keeps its speed. You turn it with the drive keys; letting go doesn't stop it. It levels out on the way.
- A tank in the air flies over rocks, trees and ravines when it is higher than they are. Coming down on one, it is slid off. Lakes stay closed:
  nobody comes down in the middle of deep water.
- The step is worked out exactly, so 20 and 240 frames a second give the same fall (2.63 to 2.67 s) and the same place.

## Rocket jumps

Look down, shoot the ground at your feet. Hold a drive key and that is the way you fly.

- **How high**: `up` times the square root of how wide the blast is. The 8 m blast of a small gun gives 6 to 10 m, Hot Air's and the Cluster Bomb's
  18 m. Driving, that is 16 to 30 m and 40 m far. Measured at 20, 60 and 240 frames a second: the same within 1.6 m.
- **Two per flight**: one from the ground, one more in the air (off a wall, say). Without that a rapid gun could fly for good, or climb any tower.
- **No damage** to yourself: your own shells have never hurt you in this game. What it costs is the shot. (Quake takes half of the rocket's damage,
  Team Fortress 2 about 60%, Fortnite's Shockwave Grenade none at all, also not for the landing.)
- **Away from the blast, but mostly where you drive**: in Quake you fly away from the blast alone. In third person that would always be backwards,
  because you can only shoot the ground in front of you.
- **Not by accident**: standing on the ground only a blast on the ground right beside you counts, not one on a wall or on somebody you hit.
- **Who can't**: claws and saws have no blast. Grenades and the Runaway Wheel roll away first. The Hermit's hammer works when you look down.
- You don't go through ceilings (`headroom`), and distance and speed records don't count flights.
- In a lobby your own machine moves your tank, as always. No packet changed. Bots don't rocket jump.

Switches: `softFall`, `rocketJump` (needs the first). Lobbies play with both on.
