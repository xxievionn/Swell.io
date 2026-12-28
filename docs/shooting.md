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

Not touched: the scatter of the guns, speed, damage, reload.

## Tests

/mnt/project-files/swell/test-tools/shooting/ (README there). Player's hits: within a degree of the target the same as before. When you miss by a
lot, the shell now goes past and lands far behind instead of coming down next to them, so there is a bit less blast damage from bad shots.
