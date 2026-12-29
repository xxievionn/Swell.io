# Blasts

Asked for by Spencer (2026-12-25): bigger shots reach further around them, because hitting somebody far away with a big, slow shell is hard and the
point of those guns is to aim a little less. And the damage depends on how far from the impact you are, in a straight line: half way out, half of
it. Spencer approved the chart.

- **Damage**: all of it where the shell lands, nothing at the edge, a straight line in between (`fade` in src/data/stats.ts). What counts is the
  near side of a tank, not its middle. Whoever the shell itself hits gets all of it.
- **Radius** (`blastOf`): 2.5 m plus 5.5 m times the size of the shell, never under 8 m. Shells that explode have a radius of their own, which grows
  by 20% of their size. Upgrades for the size of the shell count for a third of what they add. Shells that swell in flight take the blast along.
- **Every gun has one**, and so has every shot: yours, those of other players, those of bots. Soldiers' rifles have none.
- **A direct hit counts like a hit on the ground for everybody around** (Spencer, 2026-12-29). Before, only shells from 11 m on (`BIG_BLAST`) did that; 29
  guns gave nobody next to their target anything. A shell's blast gets each of them once, also when it flies on through several (`b.by`). Whoever it
  hit gets the hit alone. Measured for every gun: the same as from the ground in the same spot. Switch: `splashAll`.
- On rocks, trees, walls and masts too. A shell below 11 m only reaches those on the side it came from, so cover stays cover.
- The Sticky Bomb still waits for its fuse, and a Runaway Wheel rolls through people and goes up at the end.
- Crates in reach are hit as well, but only by players: bots level up at the speed they were given.
- Every machine works out what its own player shoots, and what bots do to its own player (`decides` in net/events.ts), so a near miss counts the
  same in a lobby.

| gun | radius at the start |
| --- | --- |
| Zeppelin | 31 m |
| Black Hole | 28 m |
| Glacier | 26 m |
| Hangover | 18 m |
| Runaway Wheel | 15 m |
| Hot Air, Cluster Bomb | 14 m |
| Wasp Queen, Sticky Bomb, Ball Lightning | 13 m |
| Storm Cloud, Hot Potato, Party Popper | 12 m |
| Seed Spitter | 10 m |
| Bubble Wand, Microwave, Kettle Corn, Lava Lamp | 8.5 to 9 m |
| all the others | 8 m |

## Measured

- At 85 m, the furthest from the middle of the target that still does damage went from 18 to 33 m for the Glacier, from 27 to more than 33 for the
  Zeppelin, from 25 to more than 33 for the Black Hole. Small guns stayed at 12.
- Against the old rule on the same field, the giants got stronger by more than Spencer asked for, so Glacier, Hangover and Party Popper do less
  damage per shell now (`FAIR` in src/data/guns.ts). In the arena, all together, every gun measured is within about 10% of v0.119, except Hot Air,
  which is some 15% weaker.
- Bots' near misses make them 7 to 9% more dangerous to a tank that keeps moving, which is less than the difference between two runs. Whole matches of
  bots last as long as before (about 15 minutes).

Switch: `blastFade`. Off means the old rule: half of the damage everywhere in a smaller circle, only for your own shots.
