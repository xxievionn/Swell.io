// Two things that modules further down need from modules further up. They are handed over here, so the order in which files load never matters.
export const hooks = {
  /** a soldier for `side` parachutes into an outpost (guards.ts) */
  jump: (_p: any, _side: number): boolean => false,
  /** an outpost whose men never came gets them now. False: they were all there (guards.ts) */
  late: (_p: any): boolean => false,
  /** red against blue: a base wakes up, and its men are there (war.ts) */
  man: (_i: number | null) => {},
  /** how many of its owner's soldiers a base still has when it wakes up (rivals.ts) */
  left: (_i: number): number => 3,
  /** what the rival commanders have in mind, for the tests (rivals.ts) */
  men: (): any[] => [],
  /** how much more XP is worth because of the outposts you hold (hold.ts) */
  base: () => 1,
  /** in a lobby: your name, look or rank has changed */
  tell: () => {},
  /** and because of your prestiges, 0.1 for 10% (prestige.ts) */
  pres: () => 0,
  /** how much faster the way back up to level 60 goes after a prestige */
  climb: () => 1,
};
