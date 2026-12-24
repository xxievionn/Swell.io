// Worn edges. For every corner of a model: how far it is from the hard edges of its triangle, measured in "widths of wear". The shader
// draws a light, ragged line where that is below one, so boxes and plates look bevelled and painted by hand without a single triangle more.
// The fourth number is how glossy the piece is; 1 means "no edges here" (what the graphics card reads when a model has none of this).
export const EDGE_FAR = 400;
/** the gloss of leaves */
export const LEAF = 0.05;
let cells = new Int32Array(0);
/** P, N: position and normal of n corners, three per triangle. gloss: one number per corner */
export function edgeWear(P: Float32Array, N: Float32Array, n: number, gloss: Float32Array, widest = 0): Float32Array {
  const E = new Float32Array(n * 4);
  let lo = Infinity,
    hi = -Infinity;
  for (let a = 0; a < 3; a++) {
    let l = Infinity,
      h = -Infinity;
    for (let i = a; i < n * 3; i += 3) {
      if (P[i] < l) l = P[i];
      if (P[i] > h) h = P[i];
    }
    hi = Math.max(hi, h - l);
    lo = Math.min(lo, l);
  }
  const size = hi || 1,
    // the widest a worn edge gets. Small models are drawn many times their size, large ones as they are
    most = widest ? widest : size < 9 ? size * 0.03 : Math.min(size * 0.032, 2.3),
    q = 4096 / size,
    T = n / 3,
    // where each corner is, as one number: corners in the same place get the same
    K = new Int32Array(n);
  for (let i = 0; i < n; i++)
    K[i] =
      Math.imul(Math.round((P[i * 3] - lo) * q), 73856093) ^
      Math.imul(Math.round((P[i * 3 + 1] - lo) * q), 19349663) ^
      Math.imul(Math.round((P[i * 3 + 2] - lo) * q), 83492791);
  let cap = 64;
  while (cap < n * 2) cap <<= 1;
  if (cells.length < cap) cells = new Int32Array(cap);
  cells.fill(-1, 0, cap);
  const slot = (a: number, b: number) => (Math.imul(a ^ Math.imul(b, 0x9e3779b1), 0x85ebca6b) >>> 7) & (cap - 1);
  // edge number = corner it starts from; it runs to the next corner of the same triangle
  const nxt = (i: number) => (i % 3 === 2 ? i - 2 : i + 1);
  for (let i = 0; i < n; i++) {
    let s = slot(K[i], K[nxt(i)]);
    while (cells[s] >= 0) s = (s + 1) & (cap - 1);
    cells[s] = i;
  }
  const hard = new Uint8Array(3);
  for (let t = 0; t < T; t++) {
    const o = t * 3;
    // the triangle's height over each of its edges
    const ax = P[o * 3],
      ay = P[o * 3 + 1],
      az = P[o * 3 + 2],
      ux = P[o * 3 + 3] - ax,
      uy = P[o * 3 + 4] - ay,
      uz = P[o * 3 + 5] - az,
      vx = P[o * 3 + 6] - ax,
      vy = P[o * 3 + 7] - ay,
      vz = P[o * 3 + 8] - az,
      cx = uy * vz - uz * vy,
      cy = uz * vx - ux * vz,
      cz = ux * vy - uy * vx,
      area = Math.sqrt(cx * cx + cy * cy + cz * cz),
      any = area > 1e-12;
    for (let e = 0; e < 3; e++) {
      const i = o + e,
        j = nxt(i);
      hard[e] = 0;
      if (!any) continue;
      // the triangle on the other side runs along the same edge the other way round
      let s = slot(K[j], K[i]),
        found = false;
      for (; cells[s] >= 0; s = (s + 1) & (cap - 1)) {
        const m = cells[s];
        if (K[m] !== K[j] || K[nxt(m)] !== K[i] || ((m / 3) | 0) === t) continue;
        found = true;
        const w = nxt(m),
          same = (a: number, b: number) => N[a * 3] * N[b * 3] + N[a * 3 + 1] * N[b * 3 + 1] + N[a * 3 + 2] * N[b * 3 + 2];
        // same shading on both sides: a round surface, or the two halves of a flat one
        if (same(i, w) > 0.93 && same(j, m) > 0.93) break;
        const k = nxt(w);
        // is the other side bent away from this one? In hollows nothing wears off
        const d = (P[k * 3] - ax) * cx + (P[k * 3 + 1] - ay) * cy + (P[k * 3 + 2] - az) * cz;
        if (d < 0) {
          // and by how much? Round things built from flat pieces shouldn't look like patchwork
          const kx = P[k * 3],
            ky = P[k * 3 + 1],
            kz = P[k * 3 + 2],
            gx = P[w * 3] - kx,
            gy = P[w * 3 + 1] - ky,
            gz = P[w * 3 + 2] - kz,
            hx = P[m * 3] - kx,
            hy = P[m * 3 + 1] - ky,
            hz = P[m * 3 + 2] - kz,
            // (corners run m, w, k: this is the other face's direction)
            rx = hy * gz - hz * gy,
            ry = hz * gx - hx * gz,
            rz = hx * gy - hy * gx,
            rl = Math.sqrt(rx * rx + ry * ry + rz * rz) || 1;
          if ((cx * rx + cy * ry + cz * rz) / (area * rl) < 0.79) hard[e] = 1;
        }
        break;
      }
      if (!found) hard[e] = 2;
    }
    // leaves don't wear
    if (Math.abs(gloss[o] - LEAF) < 0.001) hard[0] = hard[1] = hard[2] = 0;
    let low = Infinity;
    const H = [0, 0, 0];
    for (let e = 0; e < 3; e++) {
      const i = (o + e) * 3,
        j = nxt(o + e) * 3,
        l = Math.sqrt((P[j] - P[i]) ** 2 + (P[j + 1] - P[i + 1]) ** 2 + (P[j + 2] - P[i + 2]) ** 2);
      H[e] = any ? area / l : 0;
      if (hard[e] && H[e] < low) low = H[e];
    }
    const w = Math.max(1e-9, Math.min(most, low * 0.13));
    for (let c = 0; c < 3; c++) {
      const v = (o + c) * 4;
      // the edge e runs from corner e to corner e + 1: only the third corner is away from it
      for (let e = 0; e < 3; e++) E[v + e] = hard[e] ? ((e + 2) % 3 === c ? Math.min(EDGE_FAR * 0.99, H[e] / w) : 0) : EDGE_FAR;
      E[v + 3] = gloss[o + c];
    }
  }
  return E;
}
