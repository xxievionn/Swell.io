# Team bases and control points

Asked for by Spencer (2026-12-29): "in red vs blue and 4 way we should make big bases similar to the size of the main base for each team. with a control
point in the center. and your team must own the 80% or whatever it is before they can capture that control point", "capture the flag should be using these
bases and be as far away on the edges like red vs blue, just replace the cp with a flag", "red color shouldnt hurt the player it should have red colored npcs
patrolling the edge ... it needs to be enough that trying to take the main base is very difficult. there should be no npc kill quota at the colored bases".

## Rules
- **Every team has a big base** right in front of its coloured ground: 280 m from wall to wall, four gates, platforms with ramps in the corners, a command
  hall, huts, a garage, and the control point in the middle, flat and open to all four roads.
- **Locked** until a team holds enough of the island's bases: 80% in Red vs Blue, 50% in Four-Way War, less when nobody gets there. Then *that* team may take
  the control point of another team. Drops it below the share, the lock is back; what it has taken so far stays.
- **Taking one wins Red vs Blue.** In Four-Way War it puts that color out, and you need all three: [Four-Way War](four-way-war.md). One tank needs 90 s, every one more on it than the others have is
  as fast again, up to 6. Defenders alone on it turn it back.
- **No soldiers have to be beaten first.** Twenty of the team's own defend it, and new ones come out of the huts one every 7 s, also during the attack.
  They stop coming once the attackers have had the chance for five minutes, 2.5 in Four-Way War (`WB.worn`), or some matches would never end.
- **Coloured ground doesn't hurt.** Whoever belongs there still can't be hurt on it, and may now shoot at intruders. Soldiers in the colour of the team walk up and down its edge
  (`src/sim/edge.ts`), only where a player is near enough to see them, 46 at most.
- **On the screen:** locks on the map, a ring over every control point your team may take, "Defend" over your own while others may, a note when somebody gets the share.
- **Capture the Flag** has the same bases on the edge of the island with the flag stand in the middle, and no control points. A point counts at your own stand only.
  Three flags win, 20 minutes (it was 5 and 15): the way is twice as long now.

## Code
| what | where |
|---|---|
| all numbers | `HQ`, `EDGE` in `src/core/hq.ts` (needs nothing else, because others want it while they load) |
| where they stand, what is solid | `src/world/teambase.ts`: chosen before the island is made, so land, lakes, roads and towns keep clear |
| locked or not, taking, winning, new soldiers | `src/sim/war.ts` (`opened`, `takeHQ`) |
| look | `src/render/teambase.ts`, the ring on the ground in the shader of `src/render/war.ts`, uniforms in `src/render/soldiers.ts` |
| map, strip, markers | `src/ui/war.ts` (`drawHQs`, `drawPoints2D`) |
| bots | `storm`, `defend` in `src/sim/squads.ts`, through the gates with a flag: `gated()` in `src/sim/flagbots.ts` |
| switch | `teamBases` (Settings, dev tools; next match). A lobby always has them |

A base is an outpost of the kind `hq` (`isHQ`), but no fort: `forts()` leaves it out, so it doesn't count towards the share.

## Why like this
Onslaught in Unreal Tournament 2004 has the same idea: the enemy core can only be attacked once you hold the nodes that lead to it
([Onslaught](https://liandri.beyondunreal.com/ONS), [more](https://unrealarchive.org/wikis/the-liandri-archives/Onslaught.html)). It makes the bases in between matter and
gives a match a last act that the losing team can still turn.

## Measured (bots only)
| | |
|---|---|
| Red vs Blue | two matches, 22 and 23 minutes. Enough bases for the first time after about 18 minutes, a control point fell 4 to 5 minutes later |
| Four-Way War | two matches, 25 and 37 minutes, when one control point still won. Now 24 to 30: [Four-Way War](four-way-war.md) |
| Capture the Flag | three matches, 18 to 20 minutes, 2 to 4 points. A flag that got home was carried for about 4 minutes |
| tanks that stand still for 20 s | 2 to 6% |
