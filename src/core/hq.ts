// The numbers of the big bases of the teams, and of the soldiers along the edge of their ground. (In a file of their own that needs nothing else:
// other files want them while they are being loaded.) Rules: sim/war.ts. Why: docs/team-bases.md
/** The big base of each team (world/teambase.ts), and the control point in the middle of it */
export const HQ = {
  /** the island that is being made gets them, and this one has them */
  want: false,
  on: false,
  /** half the way from wall to wall (the main base: 1600), half the width of a gate, everything solid is inside `r` */
  half: 1400,
  gate: 210,
  r: 2000,
  /** from its back wall to the line of the safe zone behind it */
  gap: 170,
  /** the control point: how big, seconds for one tank to take it, and how many times as fast at most with more of them */
  ring: 460,
  take: 90,
  most: 6,
  /** Its soldiers, always of the team, as strong as those of the main base. Nobody has to beat them first (Spencer, 2026-12-29: "no npc kill
   *  quota"), but whoever stands on the control point has all of them against them, and a new one comes out of the barracks after `relief` seconds */
  men: 20,
  relief: 7,
  /** a team that has had its chance for so many seconds without winning: from then on no new soldiers come */
  worn: 300,
};
/** the soldiers who patrol the edge of a team's coloured ground (sim/edge.ts) */
export const EDGE = {
  /** how long a stretch each of them has, and how far he goes after somebody */
  step: 430,
  leash: 420,
  /** how near somebody has to be for them to be there, and when they are put away. At most so many on the whole island */
  near: 4300,
  gone: 5600,
  most: 46,
  /** seconds until another one takes over */
  relief: 30,
};
export const HQ_KIND = 'hq';
