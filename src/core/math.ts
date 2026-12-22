export const WORLD = 10000,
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
