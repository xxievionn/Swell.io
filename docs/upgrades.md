# How the upgrade percentages were chosen (v0.50)

Goal: a point is worth about the same wherever you put it.

**Test.** `tests/arena.js` runs the real game rules without drawing. Nine groups of tanks play the island against ordinary bots. Each group puts its points into one upgrade. The test tanks strafe unevenly, use extra range to stay out of reach, and retreat to heal. Three stages: level 11 (all points in one upgrade), level 32 (2 in everything, 8 more in one), level 55 (5 in everything, 5 more in one).

**Score.** Half kills per death, half XP per minute, both compared with the average of the nine groups. +0.10 means about 10% better than average.

| Upgrade | per level, v0.49 | score | per level, v0.50 | score |
|---|---|---|---|---|
| Max Health | +25 health | +0.24 | +11% | -0.04 |
| Shot Damage | +12% | +0.47 | +7% | +0.15 |
| Fire Rate | +12% | +0.28 | +7.5% | +0.07 |
| Move Speed | +7% | -0.21 | +9%, quicker turns and stops | -0.20 |
| Penetration | more targets | -0.41 | also +6% damage to tanks and guards | +0.08 |
| Health Regen | +0.3% of health a second in fights | +0.30 | +30% healing speed | +0.02 |
| Shot Speed | +8% (and range) | -0.11 | +15% (speed only) | -0.06 |
| Shot Size | +6% | -0.07 | +9% | +0.05 |
| Shot Range | +8% | -0.50 | +18%, up to half that as extra damage on long shots | -0.06 |

Since v1.2 Penetration also decides which of two shells survives when they meet in the air: docs/shooting.md, "Shells that meet".

The v0.50 scores are the average of two runs at 10% health and 7% penetration, just before those two were nudged to 11% and 6%. Scores move by about 0.05 between runs.

**Known gap.** Move Speed still scores lowest. The test tanks don't dodge or chase as well as a person, so it is probably worth more in your hands. Raising it further would let a maxed tank keep up with its own shells.

All numbers live in `EVEN` in `src/data/stats.ts`. The old ones come back with Settings > Undo any change > Guns and levels > Even upgrades.
