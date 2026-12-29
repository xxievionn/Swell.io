# Four-Way War

**Since 2026-12-29** the share only opens the control points in the big bases of the other teams, and taking one of them wins: [team bases](team-bases.md).

Red, blue, green and yellow, 25 tanks each, start on four coasts and fight for the bases of the island. The first team that holds half of
them wins. (Spencer, 2026-12-27: "use the red vs blue mode to make a 4 team version")

It is [Red vs Blue](red-vs-blue.md) with more teams: same code, same rules, unless this page says otherwise. What differs is in `KIND[4]` in
`src/core/war.ts` (sizes, share that wins, sides, main base) and `SQUADS[4]` in `src/sim/squads.ts`. `setKind()` puts the numbers of one of the
two modes into `WB` when a match begins. `WAR.teams` lists the teams; never count on there being two. In a lobby `net.war` is the number of teams.

| | Red vs Blue | Four-Way War |
|---|---|---|
| teams | 2 of 50 | 4 of 25, the same hundred tanks |
| wins | 80% of the bases | 50%, and more than anybody else |
| if nobody wins | from 15:00 one point less every 10 s | from 10:00 one point less every 20 s |
| at least | 35% | 35% |
| safe zones | opposite each other | a quarter turn apart, smaller; who is next to whom is random |
| main base | 16 soldiers, 12 of a team, 240 s for one tank | 12, 8 of a team, 180 s |
| squads of a team | 7, four of them attack the main base | 4, three of them attack it |

## What more than two teams change
- **Taking a base:** you need more tanks inside than *any one* other team, not than all of them together. Otherwise nobody could ever take a base that three
  teams want. With as many as another team nothing moves.
- **The platform of the main base:** the same. Once a team's countdown has begun it only turns back when others are up there and it isn't.
- **The leader is a target.** Bots of the others prefer the bases of a team that is ahead with 34% or more. It is what keeps games with several sides
  open: the others can turn on whoever is in front.
- **The strip on top** has a line for each team. A full line is a win.
- **Your own shells are white**, because gold looks like the yellow team.

## Why half
80 to 20 between two teams means four times as much as the other. Four times as much as each of three others would be 57%, but among bots
the leader hardly gets beyond 45% before the others take something back. Half of the island is within reach of a team that plays together, and easy to say.

Looked at: [Conquest and Domination compared](https://gamedeveloper.com/design/analysis-conquest-vs-domination), the four corner bases of
[diep.io](https://diepio.fandom.com/wiki/Base), the random corners of [4 Team Deathmatch](https://tanon.fandom.com/wiki/4_Team_Deathmatch), and what players
say about [a third army in Conquest](https://forums.ea.com/discussions/battlefield-6-general-discussion-en/three-armies-conquest-for-true-battlefield-chaos/13117565):
whoever holds the middle can be attacked from several sides, and a weak team stays in the match.

## Measured (bots only, 1/30 s steps, four matches with these numbers)
| | |
|---|---|
| length | 13:20 to 15:19 |
| the winner holds at the end | 35 to 39% |
| another team takes the lead | 6 to 10 times a match |
| main base first taken | 6:22 to 7:34, and changes hands three times in all |

## Tests
`tests/war.py [players] four`, the same script as for Red vs Blue.
