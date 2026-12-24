/** Switches that every grid and map is sized from. Read once at start-up: changing one takes a reload. */
const on = (key: string): boolean => {
  try {
    return JSON.parse(localStorage.getItem('swell.set') || '{}')[key] !== false;
  } catch {
    return true;
  }
};
/** the height of the ground is known at the corners of squares this big (world/height.ts), and they are what is drawn (render/ground.ts) */
export const GRID = 40;
export const BIG = on('bigMap'), // the bigger island (v0.53)
  WIDE = BIG && on('wideMap'), // the same island with more room between everything (v0.55)
  FORT = BIG && on('bigBase'), // the big base with platforms (v0.55)
  HUGE = WIDE && FORT && on('hugeMap'), // nine times the ground, alive wherever somebody is (v0.58)
  TOWNS = HUGE && on('towns'); // half as much again, with three towns on it (v0.116)
/** how much there is on the island, compared with the first one */
export const AREA = !BIG ? 1 : TOWNS ? 31 : HUGE ? 21 : WIDE ? 2.7 : 2.25;
export const WORLD = !BIG ? 10000 : TOWNS ? 75000 : HUGE ? 60000 : WIDE ? 20000 : 15000,
  TR = 24,
  BS = 480,
  BL = 1.5,
  BD = 7,
  RL = 0.6,
  D2R = Math.PI / 180;
export const rnd = (a, b) => a + Math.random() * (b - a),
  clampW = v => Math.max(0, Math.min(WORLD, v));
/** XP for the first 60 levels; everything else about levels is in data/levels.ts */
export const need = l => (l <= 1 ? 0 : Math.round(12 * Math.pow(l - 1, 1.85)));

/** how long (a, b) is. Math.hypot does the same, but browsers make throwaway numbers for every call of it: with thousands of calls per
 *  picture that was most of the garbage the game left behind, and clearing it away takes time in the middle of play */
export function hyp(a: number, b: number): number {
  return Math.sqrt(a * a + b * b);
}
export function hyp3(a: number, b: number, c: number): number {
  return Math.sqrt(a * a + b * b + c * c);
}
