/** The bigger island (v0.53). Read once at start-up, because every grid and map is sized from it: changing the switch takes a reload. */
export const BIG = (() => {
  try {
    return JSON.parse(localStorage.getItem('swell.set') || '{}').bigMap !== false;
  } catch {
    return true;
  }
})();
/** land area compared with the first island */
export const AREA = BIG ? 2.25 : 1;
export const WORLD = BIG ? 15000 : 10000,
  TR = 24,
  BS = 480,
  BL = 1.5,
  BD = 7,
  RL = 0.6,
  D2R = Math.PI / 180,
  MAXL = 60;
export const rnd = (a, b) => a + Math.random() * (b - a),
  clampW = v => Math.max(0, Math.min(WORLD, v));
export const need = l => (l <= 1 ? 0 : Math.round(12 * Math.pow(l - 1, 1.85)));
