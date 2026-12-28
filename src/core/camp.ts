// Boot camp: the playable tutorial. This file only holds how it stands and asks nothing of the rest of the game, so everything may look here.
// The base is in world/camp.ts and render/camp.ts, the lessons in game/camp.ts, the sergeant in data/sarge.ts and ui/sarge.ts. docs/boot-camp.md
export const CAMP = {
  /** you are in it */
  on: false,
  /** the next world that is made is for it */
  want: false,
  /** the lesson that is running, by its name, and '' once it is all over */
  step: '',
  /** checkpoints behind you */
  gate: 0,
  /** where to go now, in the plan of the base: [forwards, to the side, radius], or nowhere */
  aim: null as [number, number, number] | null,
  /** seconds since you first touched something */
  t: 0,
  /** the one point each upgrade may take while you learn what they do */
  one: false,
};
/** the same island and the same base for everybody */
export const CAMP_SEED = 1775;
/** what kind of place the base is, for lists that go by that, and how far it reaches from its middle */
export const CAMP_KIND = 'camp',
  CAMP_R = 1480;
