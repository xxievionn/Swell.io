# Four-Way War

Red, blue, green and yellow, 25 tanks each, start on four coasts and fight for the bases of the island. Whoever holds enough of them may take
the control points of the others ([team bases](team-bases.md)). A color whose control point is taken is out, and the last color standing wins.
(Spencer, 2026-12-27: "use the red vs blue mode to make a 4 team version"; 2026-12-30: "4 way sould have you need to take over all colors when a
teams color is taken over theres no respawns")

## A color is taken over
- **Nobody of it comes back**, neither people nor bots, nor those who were waiting for their ten seconds. Those who are still out there fight on and
  can take bases, but not control points: they can't win any more. Its soldiers in the big base and along the edge are gone.
- **Its bases go to whoever took it over**, its ground gets their color and protects nobody any more, nobody flies from it.
- **The last one left wins at once.** Tanks of the others that are still driving around don't have to be found first.
- **It stays that way.** The control point can't be taken back.
- **Destroyed after that**, you get a page that says so and can watch the rest, your own team first. Alone you can start a new match right away. In a
  lobby the host can as soon as no real player is left who could still do anything.
- **Who joins late** gets into a team that is still in it.
- **How every machine knows:** `WAR.lost[team]` follows from who owns the big base (`count()` in `src/sim/war.ts`), and that is sent anyway. No packet changed.
- With two teams all of this comes down to what Red vs Blue always did: one control point and it is over. `CTF` has none of it.

### So that it ends
With only the rule above bot matches went on for 51 minutes, or past an hour. A team that is out also kept bases that nobody could count, and the more
even the others were, the less often anybody had the share. What helps:

| | before | now |
|---|---|---|
| share that opens the control points | 50%, from 10:00 one point less every 20 s | 50%, from 7:00 one point less every 10 s, 35% at 9:30 |
| from 15:00 on | | every control point is open to everybody (`WB.open`) |
| the bases of a team that is out | stay with it | go to whoever took it over |
| no new soldiers in the big bases | after 5 minutes in which a team could have attacked | after 2.5 (`WB.worn`) |
| squads that wait at home, squads that don't attack | 2 and 2 of 4 | 1 and 1 |

Bed Wars does it much the same way: without a bed nobody comes back, the last team wins, and at a fixed time every bed that is left is destroyed so that
no match goes on forever ([Bed Wars](https://hypixel.fandom.com/wiki/Bed_Wars)).

Measured, six bot matches (1/30 s steps): 24:14 to 30:10. The first color falls between 17:55 and 22:32, the second one half a minute to four and a half
minutes later. Nobody of a team that was out ever came back.

It is [Red vs Blue](red-vs-blue.md) with more teams: same code, same rules, unless this page says otherwise. What differs is in `KIND[4]` in
`src/core/war.ts` (sizes, share that wins, sides, main base) and `SQUADS[4]` in `src/sim/squads.ts`. `setKind()` puts the numbers of one of the
two modes into `WB` when a match begins. `WAR.teams` lists the teams; never count on there being two. In a lobby `net.war` is the number of teams.

| | Red vs Blue | Four-Way War |
|---|---|---|
| teams | 2 of 50 | 4 of 25, the same hundred tanks |
| opens the control points | 80% of the bases | 50% |
| wins | one control point | all three |
| if nobody has the share | from 15:00 one point less every 10 s | from 7:00 one point less every 10 s, from 15:00 on all are open |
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
- **The strip on top** has a line for each team. A full line opens the control points. A color that is out is crossed out.
- **Your own shells are white**, because gold looks like the yellow team.

## Why half
80 to 20 between two teams means four times as much as the other. Four times as much as each of three others would be 57%, but among bots
the leader hardly gets beyond 45% before the others take something back. Half of the island is within reach of a team that plays together, and easy to say.

Looked at: [Conquest and Domination compared](https://gamedeveloper.com/design/analysis-conquest-vs-domination), the four corner bases of
[diep.io](https://diepio.fandom.com/wiki/Base), the random corners of [4 Team Deathmatch](https://tanon.fandom.com/wiki/4_Team_Deathmatch), and what players
say about [a third army in Conquest](https://forums.ea.com/discussions/battlefield-6-general-discussion-en/three-armies-conquest-for-true-battlefield-chaos/13117565):
whoever holds the middle can be attacked from several sides, and a weak team stays in the match.

## Measured before there were control points (bots only, 1/30 s steps, four matches)
| | |
|---|---|
| length | 13:20 to 15:19 |
| the winner holds at the end | 35 to 39% |
| another team takes the lead | 6 to 10 times a match |
| main base first taken | 6:22 to 7:34, and changes hands three times in all |

## Tests
`tests/war.py [players] four`, the same script as for Red vs Blue.
