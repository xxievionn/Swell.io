// Two things that modules further down need from modules further up. They are handed over here, so the order in which files load never matters.
export const hooks = {
  /** a soldier for `side` parachutes into an outpost (guards.ts) */
  jump: (_p: any, _side: number): boolean => false,
  /** how many of its owner's soldiers a base still has when it wakes up (rivals.ts) */
  left: (_i: number): number => 3,
  /** what the rival commanders have in mind, for the tests (rivals.ts) */
  men: (): any[] => [],
  /** how much more XP is worth because of the outposts you hold (hold.ts) */
  base: () => 1,
};
