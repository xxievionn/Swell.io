// Capture the Flag: Four-Way War with a flag for every team, and only the flags count. This file holds the numbers and where the flags are,
// and asks nothing of the rest of the game. The rules are in sim/flags.ts, the bots in sim/flagbots.ts, what you see in render/flags.ts and
// ui/flags.ts. Why it is what it is: docs/capture-the-flag.md

export const HOME = 0,
  TAKEN = 1,
  DROPPED = 2;
export interface Flag {
  /** whose it is */
  team: number;
  /** on its stand, with a tank, or lying where that tank was destroyed. It lies there until somebody comes for it */
  st: number;
  x: number;
  y: number;
  /** its stand */
  hx: number;
  hy: number;
  /** the tank that has it */
  by: any;
}
export const CTF = {
  on: false,
  /** points that win. After `time` seconds whoever has the most; if that is more than one team, the next point decides */
  goal: 5,
  time: 900,
  /** a tank whose middle is this close has it. (10 = 1 metre) */
  reach: 120,
  /** how close to its own stand a tank has to come with another team's flag. Its safe zone counts as well */
  stand: 210,
  /** how far in front of the safe zone the stand is. Too close, and everybody who comes back stands right behind it: hardly a flag got away */
  front: [1200, 1600] as [number, number],
  /** points by team, and the flags: [0] is nobody */
  pts: [0, 0, 0, 0, 0],
  flags: [] as Flag[],
};
/** the flag this tank has with it */
export const flagWith = (t: any): Flag | null => (CTF.on && t ? (CTF.flags.find(f => f.st === TAKEN && f.by === t) ?? null) : null);
export const flagOfTeam = (team: number): Flag | undefined => CTF.flags.find(f => f.team === team);
