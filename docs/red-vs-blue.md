# Red vs Blue

Two teams of 50 start on opposite coasts and fight for the bases of the island. Up to 16 players in a lobby, bots fill both teams.
The first team that holds 80% of the bases wins.

The numbers are in `src/core/war.ts` (`WB`), the rules in `src/sim/war.ts`, the bots in `src/sim/squads.ts`, the ground and the flag in
`src/render/war.ts`, the screen in `src/ui/war.ts`. In a lobby `net.war` says that it is this mode and `net.side` who is in which team.

## Rules
- **Sides.** Always opposite, any way round. The angle follows from the number of the island, so every machine finds the same one: of 36
  ways it takes one where both sides have good ground and as few and as equally many bases as possible.
- **Safe zone.** In your own nobody can hurt you, and you can't hurt anybody outside from in there. The other team's burns after 2 seconds,
  12% of full health a second.
- **It is painted into the ground** by the shader of the ground itself, not laid on top, so walls, houses and hills hide it, and it
  follows every slope. `inSide()` in core/war.ts and the shader do the same sum: change both.
- **Bases.** Beat the soldiers, then have more tanks inside than the other team: 14 s for one tank more, up to 3.5 times as fast with more.
  Four soldiers of the team hold it afterwards. Bases inside a safe zone belong to that team for good and don't count.
- **The main base** counts as 3. 18 soldiers with 220 health, a new one every 8 s even during the fight. At most 6 may be left while you
  take it, and it takes 240 s divided by how many more you are (up to 12). A team holds it with 14. They don't leave the base.
- **Destroyed:** back after 10 real seconds, at level 1, in your own safe zone. Crates and tanks give twice the XP.
- **It always ends.** After 15 minutes the share that wins sinks by 1 point every 10 s, down to 35%. The team must also hold more than the other.
- From your own zone you can be flown to a base of your team, as from your island in the other modes.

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
| length of a match | 12:37 to 19:45 in six matches, middle about 18 min |
| main base first taken (seen from close by) | 7:36, 7:42, 10:04, 12:58 (four matches), the first attack starts at about 4:40 |
| bots under way who have two or more of their squad within 150 m | about 60%, alone about 25% |
| level at which a tank is destroyed | 14 |

Earlier, with 26 soldiers, a new one every 5 s and only 4 allowed to be left, the main base was not taken once in 20 minutes.

## Tests
`tests/war.py [players]`: a lobby from choosing the team to the next match.
