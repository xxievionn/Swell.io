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
- **The shell falls from the muzzle on, and flies until it lands** (switch `fullArc`, a rule of the lobby; next section). Mortars and grenades are
  still thrown in an arc. A shell that skips off the ground hops as before.
- **How far away is what you aim at?** (src/input/sight.ts) The camera and the gun are in different places, so their lines cross at one distance
  only. Under the crosshair comes first; then whoever is within 4.5 m of it (and a bit more far away), crates too; then ground, walls and rocks; at
  most the gun's range. Only the distance is chosen: left, right, up and down are always the crosshair's. No pull towards anybody.
  Nothing beside or behind the tank counts, only what is in front of the muzzle. (The line of the crosshair passes the tank at arm's length. A wall
  or rock you were backed up against was on it too, and turned the gun round towards the camera in 50 of 220 tries.)
- **Bots** aim a little low, so that a shell that goes past lands just behind you. Without that they hit moving tanks at 50 m 86 times in 100, with
  it as often as before.
- **Lobbies**: nothing new is sent. The upward speed of a shell says how far the barrel was up (`asFired`).

Not touched: speed, damage, reload.

## One weight all the way (switch `fullArc`, a rule of the lobby)

Spencer, 2026-12-28: "i want the shot drop off to start the second the shot leaves the barrel so the shot losses the hard drop it has. also allow
shots to keep flying until they land not disappear, shot range should change how far a shot lands if shot at the same angle".

Before, a shell sank by 4% of its range on the way, got 40 times that weight at the end of its range, and was taken away half a second later,
wherever it was. Now:

- **The same gravity from the muzzle to the ground** (`weight` in src/sim/barrel.ts): 12% of the range by the end of the range. For an ordinary
  gun that is 7.7 m/s², close to the real 9.8. The barrel tilts up by that much, so the shell still goes through the crosshair.
- **Nothing ends in the air.** A shell is over when it hits something, the ground, the water or the edge of the world. Only what has a fuse still ends by itself
  (grenades, sticky bombs) and what never flew (mines, blades, wheels). Corn, cluster bombs and balloons burst where they come down, and their bits hop out and land around it.
- **Range is distance.** Gravity goes down as Shot Range goes up, so the same tilt lands further away. Basic, barrel level: 40, 57 and 68 m with
  0, 5 and 10 points; 6 degrees up: 85, 142 and 197 m. Shot Speed gets it there sooner, not further.
- Homing shells fall too while they have nobody to chase.
- As far as the barrel goes up you can lob a shell of an ordinary gun about 420 m, without seeing where it comes down.

## Scatter (switch `trueShot`, a rule of the lobby)

Asked for by Spencer (2026-12-28). Nearly every gun threw its shells up to 3.4° aside, 3 m at 50 m, even the first one. Now (src/sim/scatter.ts):

- The first shot of a person goes exactly where the barrel points. Holding fire heats the barrel: at more than about two shots a second the shells
  begin to stray, by 0.86° at most (0.75 m at 50 m). A little over a second of rest and it is steady again. Slow guns never stray.
- The crosshair opens as far as the shells may stray.
- No circle where the shell will land (Spencer, 2026-12-29: "get rid of the yellow prediction aim circle in the horizon"): the crosshair is all there is to aim
  with. Only a wall right in front of the barrel is marked, with a grey cross on it. The circle is the switch `landRing`, off.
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

## Shells that meet (switch `shellClash`, a rule of the lobby)

Spencer, 2026-12-29: "i want the penetration to be a deciding factor for whos bullet destroys whos bullet", "i want bullets to impact on eachother".
Before, enemy shells flew through each other. In diep.io, where the nine upgrades come from, bullets do hit each other, and Bullet Penetration is the
health of a bullet: two of them wear each other down until one is gone (https://diepio.fandom.com/wiki/Stats ,
https://sites.google.com/site/archiversassociation/all-works/physics/diep-collision-mechanics). Here (src/sim/clash.ts, numbers in `GRIT`):

- Every shell has grit: 12% more for each level of Penetration. A gun with four times the damage starts with twice as much, one that goes through
  several targets a little more, mines and circling blades 1.6 times, what a shell bursts into about a third, a soldier's bullet very little.
- When two enemies' shells touch, the one with less is gone and the other loses as much grit as it met. With it it loses up to half of its damage and is
  turned aside by up to 14 degrees. Within 12% of each other both are gone. What explodes goes off where it is hit.
- Shells of the same tank or the same team don't touch. The others have to meet for real: 3D, along the way both flew in this step.
- Blades of close combat tanks cut shells as before, a hard one now counts as up to four.
- In a lobby whoever fired one of the two says what happened and tells the others, who show it as soon as they have both shells.
- Measured: over 1,800 duels of all guns with even upgrades. A tenth to a half of all shells in a straight duel meet. The build with Penetration wins 88 to 100%
  against the same gun with none of it (before: 36 to 100%). Slow bombs got weaker (Sticky Bomb 64 to 37% of its duels, Black Hole 66 to 44%), weak guns with many
  shells better (Bar Fight 33 to 55%, Killer Bees 13 to 40%). Confetti went from 61 to 90%, so its bits have half the grit (`soft`).

## Tests

/mnt/project-files/swell/test-tools/shooting/ (README there). Player's hits: within a degree of the target the same as before. When you miss by a
lot, the shell now goes past and lands far behind instead of coming down next to them, so there is a bit less blast damage from bad shots.

## The wall beside a doorway

Spencer, 2026-12-29: "the doorway to bases seem to have a invisible barrier stopping me from shooting through doorways". Nothing invisible stood there. The
camera looks past the tank's side, so close to the side of a gate the line to the crosshair crosses the wall while the barrel still points at it. The game
fades out whatever stands between camera and crosshair (src/render/clear.ts), so the whole wall was gone from the picture, and the shell hit it 5 m on.
Every game with the camera over the shoulder has this gap between eye and barrel
(https://www.forrestthewoods.com/blog/adventures_with_guns_in_a_third_person_shooter/). Now a wall your own barrel points at within 32 m stays in the picture
(`SHOT`), unless it hides the tank itself. Measured at the gates of all eight kinds of base with 1900 shots: 18 hit a wall you couldn't see, now none.
