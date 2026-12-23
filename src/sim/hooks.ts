// Two things that modules further down need from modules further up. They are handed over here, so the order in which files load never matters.
export const hooks = {
  /** a soldier for `side` parachutes into an outpost (guards.ts) */
  jump: (_p: any, _side: number): boolean => false,
  /** how much more XP is worth because of the outposts you hold (hold.ts) */
  base: () => 1,
};
