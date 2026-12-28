# Shooting

Asked for by Spencer (2026-12-28), after players complained about how shooting feels: "the way the bullets go exactly where youre looking so when
they accidentally shoot slightly behind something the bullet arcs". Wanted: real physics, the shell flies out of the gun where the gun is pointing.

## What was wrong

Every shell was thrown in an arc that came down on the spot under the crosshair. A hair past a crate, that spot is the hill far behind it: the gun
swung aside (the camera stands 6 m beside the tank) and the shell went up over the crate. Measured just past a crate at 35 m: 3.4 m over and 2 m
beside the crosshair. The barrel never tilted, so nothing on the screen explained it.

## How it works now (switch `trueAim`, a rule of the lobby)

- **The barrel tilts** up and down to where you aim (`el`, src/sim/barrel.ts), and the shell leaves along it. On a slope the tank leans and the gun
  stays where it points. Blades, mortars and mines don't tilt.
- **The shell flies on from there.** It sinks by 4% of its range on the way (about 3 m at the end), and falls when it is spent. Nothing bends it.
  Mortars and grenades are still thrown in an arc. A shell that skips off the ground hops as before.
- **How far away is what you aim at?** (src/input/sight.ts) The camera and the gun are in different places, so their lines cross at one distance
  only. Under the crosshair comes first; then whoever is within 4.5 m of it (and a bit more far away), crates too; then ground, walls and rocks; at
  most the gun's range. Only the distance is chosen: left, right, up and down are always the crosshair's. No pull towards anybody.
- **Bots** aim a little low, so that a shell that goes past lands just behind you. Without that they hit moving tanks at 50 m 86 times in 100, with
  it as often as before.
- **Lobbies**: nothing new is sent. The upward speed of a shell says how far the barrel was up (`asFired`).

Not touched: speed, damage, reload.

## Scatter (switch `trueShot`, a rule of the lobby)

Asked for by Spencer (2026-12-28). Nearly every gun threw its shells up to 3.4° aside, 3 m at 50 m, even the first one. Now (src/sim/scatter.ts):

- The first shot of a person goes exactly where the barrel points. Holding fire heats the barrel: at more than about two shots a second the shells
  begin to stray, by 0.86° at most (0.75 m at 50 m). A little over a second of rest and it is steady again. Slow guns never stray.
- The crosshair opens as far as the shells may stray.
- Guns that are made to spray keep their cone: popcorn, corn, confetti, blizzard, microwave, lawn mower, and the swarms of bees.
  Corn and microwave spray 40% tighter, because their shells no longer burst next to whoever they miss.
- Bots keep their old scatter, so they are as good as before. Guards too.
- In a lobby only the machine of whoever fires works it out. The others get the angle the shell left at.

## Direct hits (switches `hitSpark`, `hitRock`)

- Sparks and a flash where the shell met the steel. (Before, only near misses made sparks.) Without a graphics card: one flash.
- The tank rocks away from the blow, the harder the more it hurts, about 0.3 s. Near misses rock it a little. Only the drawing: aim, camera and
  driving don't notice.
- The hit mark for a direct hit is bigger than the one for blast damage. The red one for a kill stays the strongest.
- The sound is as it was: Spencer accepted the mix.

## Tests

/mnt/project-files/swell/test-tools/shooting/ (README there). Player's hits: within a degree of the target the same as before. When you miss by a
lot, the shell now goes past and lands far behind instead of coming down next to them, so there is a bit less blast damage from bad shots.
