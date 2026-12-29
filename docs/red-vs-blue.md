# Red vs Blue

(With four teams: [Four-Way War](four-way-war.md). It uses the same files.)

Two teams of 50 start on opposite coasts and fight for the bases of the island. Up to 16 players in a lobby, bots fill both teams.
A team that holds 80% of the bases may take the control point in the big base of the other team, and that wins: [team bases](team-bases.md).
(Until v1.1 the 80% alone won. The switch `teamBases` brings that back, and with it a safe zone that burns.)

The numbers are in `src/core/war.ts` (`WB`, `KIND[2]`), the rules in `src/sim/war.ts`, the bots in `src/sim/squads.ts`, the ground and the flag in
`src/render/war.ts`, the screen in `src/ui/war.ts`. In a lobby `net.war` says that it is this mode and `net.side` who is in which team.

## Rules
- **Sides.** Always opposite, any way round. The angle follows from the number of the island, so every machine finds the same one: of 36
  ways it takes one where both sides have good ground and as few and as equally many bases as possible.
- **Safe zone.** In your own nobody can hurt you, and you can't hurt anybody outside from in there, only intruders. The other team's doesn't hurt, but
  its soldiers patrol the edge.
- **It is painted into the ground** by the shader of the ground itself, not laid on top, so walls, houses and hills hide it, and it
  follows every slope. `inSide()` in core/war.ts and the shader do the same sum: change both.
- **Bases.** Beat the soldiers, then have more tanks inside than the other team: 14 s for one tank more, up to 3.5 times as fast with more.
  Four soldiers of the team hold it afterwards. Bases inside a safe zone belong to that team for good and don't count.
- **The posts in the towns** count as one base each, and give everybody in the team that holds them +10% XP: docs/towns.md.
- **The main base** counts as 3 (`WB.main`). It is an arena: a platform in the middle, twice as wide as before, with bridges high above the yard. The platform is
  the capture point, painted like a safe zone, purple while it is nobody's. The colour of the team that takes it fills it from the middle; once taken it
  is all theirs. 16 soldiers hold it at the start, 12 of them have to do for a team.
  - One tank needs 240 s, every one more than the others have up there is as fast again, up to 12.
  - The countdown starts once the soldiers are beaten. It stands still while there are new ones, or when nobody of the team that started it is up there, and
    goes on from where it was. Only tanks of the other team, alone on the platform, turn it back.
  - Nobody jumps in one by one any more. Every 2 minutes a truck brings four soldiers (`src/sim/relief.ts`), for a team that has just taken it the first
    comes after 25 s. A truck destroyed on the way brings nobody.
- **Destroyed:** back after 10 real seconds, at level 1. If your team has bases the map opens and you choose: your own zone or one of them, also one that is
  under attack. You choose nothing, or the base is lost meanwhile: your own zone. In a base you come back with a shield and no XP for finding it.
- **Flying** from base to base only from your own coloured zone, not from a base.
- **Prestige** from level 40 instead of 80 (`FROM_WAR`), because nobody lives long enough for 80 here. The points stay until the match ends.
- Crates and tanks give twice the XP.
- **It always ends.** After 15 minutes the share that wins sinks by 1 point every 10 s, down to 35%. The team must also hold more than the other.

Coming back in what your team holds is how Battlefield does it ([Conquest in Battlefield 6](https://www.shacknews.com/article/147496/how-to-play-conquest-in-battlefield-6)).

## Bots
Seven squads of six to a team, and seven who belong to none. A squad breaks crates, picks a base (near, not one another squad is after,
rather where a player of the team is), meets outside it, goes in together, and regroups when it is beaten off. If a base of theirs is
attacked, the closest squad goes back. Every four to six minutes, once its tanks are around level 11, a team sends four squads at the main base together.
- **Your marker (X) on a base is an order** for the squads: they strongly prefer it.
- **The message wheel (C) is an order** for the bots around you: docs/interface.md, `src/sim/orders.ts`. An order comes before the plans of the squad.
- **Stragglers:** one in six stays behind its squad, whoever has just come back runs after it, and the seven loners hunt or guard on their own.
- **Class and temper** stay in charge of the fight (`ROLE`, `TEMPER` in sim/bots.ts) and decide the place in the group: long guns behind, quick
  ones on the flank, those who fight close up in front and deepest inside the base.
- Nobody near enough to see it: the fight is worked out in numbers, and bots may be flown to a base of their team.

## Measured (bots only, 1/30 s steps)
| | |
|---|---|
| length of a match | 22 and 23 min with the team bases; before, 12:37 to 19:45 in six matches |
| main base first taken (seen from close by) | 7:36, 7:42, 10:04, 12:58 (four matches), the first attack starts at about 4:40 |
| the same since the arena and the truck | about 6 min; three matches took 16:30 to 18:00 |
| bots under way who have two or more of their squad within 150 m | about 60%, alone about 25% |
| level at which a tank is destroyed | 14 |

Earlier, with 26 soldiers, a new one every 5 s and only 4 allowed to be left, the main base was not taken once in 20 minutes.

## Tests
`tests/war.py [players] [rvb or four]`: a lobby from choosing the team to the next match.
