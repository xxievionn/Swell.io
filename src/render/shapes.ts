// The simple shapes tanks, hats and everything bolted onto a tank are put together from.
import * as THREE from 'three';

export type V3 = [number, number, number];
export const flat = (g: THREE.BufferGeometry) => {
  const n = g.index ? g.toNonIndexed() : g;
  n.computeVertexNormals();
  return n;
};
export const cyl = (a: number, b: number, h: number, n = 16) => new THREE.CylinderGeometry(a, b, h, n);
export const box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z);
export const cone = (r: number, h: number, n = 14) => new THREE.ConeGeometry(r, h, n);
export const ball = (r: number, a = 14, b = 10) => new THREE.SphereGeometry(r, a, b);
export const dome = (r: number, a = 16, b = 7) => new THREE.SphereGeometry(r, a, b, 0, Math.PI * 2, 0, Math.PI / 2);
export const tor = (r: number, w: number, n = 24) => new THREE.TorusGeometry(r, w, 8, n).rotateX(Math.PI / 2);
/** a side view (x forward, y up) pulled out to a width */
export const slab = (pts: [number, number][], w: number) => {
  const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1])));
  return flat(new THREE.ExtrudeGeometry(s, {depth: w, bevelEnabled: false}).translate(0, 0, -w / 2));
};

export interface HatDef {
  /** the part that takes the hat paint */
  c: string;
  make(
    A: (g: THREE.BufferGeometry, c: string, p?: V3, r?: V3) => void,
    c: string,
    S: (g: THREE.BufferGeometry, c: string, p?: V3, r?: V3) => void,
    /** the flag you chose */
    f: number,
  ): void;
  /** height of the part that spins */
  spin?: number;
  /** the part that turns doesn't lie flat: it leans over by this much */
  lean?: number;
}
/** a bent, tapering tube through some points: horns and floppy tips */
export const limb = (
  A: (g: THREE.BufferGeometry, c: string, p?: V3, r?: V3) => void,
  c: string,
  pts: V3[],
  r0: number,
  r1: number,
  n = 9,
  seg = 12,
) => {
  const cv = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))),
    g = new THREE.TubeGeometry(cv, n, 1, seg),
    p = g.attributes.position,
    q = new THREE.Vector3(),
    m = new THREE.Vector3();
  for (let i = 0; i <= n; i++) {
    cv.getPointAt(i / n, m);
    const r = r0 + (r1 - r0) * (i / n);
    for (let j = 0; j <= seg; j++) {
      const k = i * (seg + 1) + j;
      q.fromBufferAttribute(p as THREE.BufferAttribute, k)
        .sub(m)
        .setLength(r)
        .add(m);
      p.setXYZ(k, q.x, q.y, q.z);
    }
  }
  A(g, c);
};
/** the turn that lays something flat on a surface facing this way */
export const facing = (x: number, y: number, z: number): V3 => {
  const e = new THREE.Euler().setFromQuaternion(
    new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(x, y, z).normalize()),
  );
  return [e.x, e.y, e.z];
};
export const ringAt = (n: number, f: (a: number, i: number) => void) => {
  for (let i = 0; i < n; i++) f((i / n) * 6.2832, i);
};
