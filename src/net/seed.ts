// Runs a piece of code with a repeatable random sequence, so two machines given the same seed build the same map
// (and a scatter gun throws the same pellets on every screen).
export function withSeed<T>(seed: number, fn: () => T): T {
  const real = Math.random;
  let s = seed >>> 0 || 1;
  Math.random = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  try {
    return fn();
  } finally {
    Math.random = real;
  }
}
