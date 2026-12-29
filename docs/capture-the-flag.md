# Capture the Flag

Red, blue, green and yellow, 25 tanks each, every team with a flag. A flag of another team brought home is a point. (Spencer, 2026-12-28:
"using the 4v4 team version ... when a player dies if carrying the flag it stays there until retrieved by the team that owns it or another
team takes it, have it be points based, and each flag is worth 1 point. Make there no levels on respawn you always start from 0")

**Since 2026-12-29** every team has a [big base](team-bases.md) at the edge of the island with its flag in the middle, as far from the others as in Four-Way
War. Three flags win, 20 minutes, a point counts at your own stand. What is said below about round safe zones near the middle is how it was, and
still is with the switch `teamBases` off.

It is [Four-Way War](four-way-war.md) with flags on top: the same teams, bases, soldiers and ways to come back. Bases still give XP, repairs and
a place to come back in, but they don't decide the match. `WAR.on` is set, `WAR.kind` is 5 (`FLAGS`), and `CTF.on` says that flags count.

| what | where |
|---|---|
| numbers, where the flags are | `src/core/ctf.ts`, sizes in `KIND[5]` in `src/core/war.ts` |
| taking, dropping, scoring, news, packets | `src/sim/flags.ts` |
| bots | `src/sim/flagbots.ts`, a layer over `src/sim/squads.ts` |
| stands, flags, light over a dropped one | `src/render/flags.ts`, the painted circle in `src/render/war.ts` |
| strip, maps, markers, line at the bottom | `src/ui/flags.ts` |

## Rules
- **Take** a flag by driving into it, one at a time. **Bring it** to your own flag stand, or into your safe zone: a point.
- **Destroyed with a flag:** it stays exactly there, for as long as it takes. There is no timer. Its own team sends it home with a touch, any
  other team can take it. Where no tank could reach it (water, a gorge, a roof, a safe zone) it lies on the nearest open ground.
- **Your own flag doesn't have to be at home** for you to score. With two teams many games ask for that; with four, and flags that never go back
  by themselves, two teams that hold each other's flag would block everything.
- **Everybody sees every flag** on both maps, also one that is being carried, so nobody can hide with it.
- **First to 5 points.** After 15 minutes the team with the most wins; if two are level, it goes on until one is in front.
- **Always from nothing:** back after 10 seconds at level 1, without points. There is no prestige here, because its points would come back with you.
- The flag's carrier drives and shoots as always. Taking a flag ends a shield.
- Bringing a flag home is worth up to two levels, getting your own back up to one.

## The ground
In the other team modes the sides lie on the coasts, up to four minutes from each other. Here every team has a round safe zone (`WB.round`) 1250 m from the
middle, and its stand 120 to 160 m in front of it. `inSide()` and the shader know both shapes: change both. The way round the island is chosen so that every
team has a flat, open place for its stand and nobody starts in a town.

The stand is not right at the safe zone on purpose: with 50 to 90 m, everybody who came back stood behind it, and of 80 flags taken by bots only 11 got home.

## Bots
One squad of each team and a loner guard their own flag. The other three squads gather 170 m in front of somebody else's flag and rush in together. Half of them
go straight for it, the others fight. Whoever has a flag drives home, round the main base, and the squad goes with it. The nearest four run for a flag that
was dropped; whoever is near hunts the tank that has theirs. They aim at a carrier first, prefer the flag of the team in front, and go for a flag you put
your marker (X) on. An order on the message wheel comes after a flag that lies around, and never stops a carrier.

## Measured (bots only)
| | |
|---|---|
| length | 13:28, 15:00 and 15:52 (overtime) in three matches |
| flags brought home | 5, 5 and 12 a match, of about 20 taken |
| the winner has | 3 to 5 points |
| the way home | about a minute and a half |
| a dropped flag lies for | 1 or 2 s mostly, 14 s at most |

Looked at: Capture the Flag in [Halo](https://www.halopedia.org/Capture_the_Flag) (points, overtime until the next flag),
[four teams in Unreal Tournament](https://liandri.beyondunreal.com/CTF4) and [Doom](https://doomwiki.org/wiki/Capture_the_flag) (a touch sends your own flag home).

## Tests
`tests/ctf.py`: a lobby from choosing the team to the next match, with a guest who takes a flag and a host who leaves.
