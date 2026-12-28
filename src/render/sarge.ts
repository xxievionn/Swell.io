// The sergeant from the chest up, as the camera of the video link sees him. A few pictures of him are taken once, with his mouth in different
// states, and played back after that (ui/sarge.ts), so he costs nothing while you play.
import * as THREE from 'three';
import {state} from '../core/state';

const H = Math.PI / 2;
/** mouth: how far it is open. brow: how far the glasses slip down his nose, in contempt */
function bust(mouth: number, brow: number): THREE.Group {
  const g = new THREE.Group(),
    mats = new Map<string, THREE.Material>(),
    mat = (c: string, rough = 0.85, metal = 0) => {
      const k = c + rough + metal;
      if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({color: c, roughness: rough, metalness: metal * 0.4}));
      return mats.get(k)!;
    },
    add = (
      geo: THREE.BufferGeometry,
      m: THREE.Material,
      x: number,
      y: number,
      z: number,
      rx = 0,
      ry = 0,
      rz = 0,
      s: [number, number, number] = [1, 1, 1],
    ) => {
      const o = new THREE.Mesh(geo, m);
      o.position.set(x, y, z);
      o.rotation.set(rx, ry, rz);
      o.scale.set(...s);
      g.add(o);
      return o;
    },
    // a ball pressed towards a box. p: 1 is a ball, less is squarer
    brick = (x: number, y: number, z: number, p: number) => {
      const o = new THREE.SphereGeometry(1, 36, 28),
        a = o.attributes.position,
        f = (v: number) => Math.sign(v) * Math.pow(Math.abs(v), p);
      for (let i = 0; i < a.count; i++) a.setXYZ(i, f(a.getX(i)) * x, f(a.getY(i)) * y, f(a.getZ(i)) * z);
      o.computeVertexNormals();
      return o;
    },
    ball = (r: number) => new THREE.SphereGeometry(r, 28, 20),
    skin = mat('#b5714a', 0.6),
    shade = mat('#8f5336', 0.75),
    cloth = mat('#5a5f39', 0.95),
    dark = mat('#3f4329', 0.95),
    felt = mat('#66502b', 0.98),
    band = mat('#2b2015', 0.6),
    hair = mat('#3a2a1c', 0.95),
    gold = mat('#d8ab3c', 0.3, 0.85);
  // neck like a tree, shoulders like a door
  add(new THREE.CylinderGeometry(0.62, 0.8, 1.1, 24), shade, 0, -1.25, -0.08);
  add(ball(1), cloth, 0, -2.62, -0.1, 0, 0, 0, [2.35, 1.12, 1.02]);
  for (const s of [-1, 1]) {
    add(ball(0.92), cloth, s * 1.85, -2.7, -0.12, 0, 0, 0, [1, 0.95, 0.95]);
    // collar, with a pin
    add(new THREE.BoxGeometry(0.92, 0.42, 0.14), dark, s * 0.55, -1.78, 0.72, -0.5, s * 0.35, s * -0.62);
    add(new THREE.BoxGeometry(0.2, 0.2, 0.06), gold, s * 0.68, -1.8, 0.88, -0.4, s * 0.3, H / 2);
    // ears
    add(ball(0.24), shade, s * 0.98, -0.02, -0.08, 0, 0, 0, [0.5, 1, 0.8]);
  }
  // ribbons: more of them than campaigns
  const ribbon = ['#a13c32', '#d9c48a', '#3f6285', '#5c7a44', '#d8ab3c', '#7c4b7c'];
  for (let i = 0; i < 6; i++)
    add(
      new THREE.BoxGeometry(0.27, 0.12, 0.05),
      mat(ribbon[i], 0.8),
      0.92 + (i % 3) * 0.29,
      -2.42 - (i > 2 ? 0.15 : 0),
      0.86 - (i % 3) * 0.05,
      -0.3,
      0.2,
    );
  add(new THREE.BoxGeometry(0.86, 0.16, 0.05), band, -1.2, -2.5, 0.84, -0.3, -0.2);
  // the head: a brick with the corners rubbed off
  const drop = mouth * 0.24;
  add(brick(0.92, 1.12, 0.96, 0.72), skin, 0, 0.1, 0);
  add(brick(0.86, 0.56, 0.86, 0.55), skin, 0, -0.66 - drop * 0.45, 0.06);
  add(brick(0.5, 0.27, 0.3, 0.7), skin, 0, -0.98 - drop, 0.7);
  // a cleft in the chin, and the shadow of a beard that gave up
  add(ball(0.05), shade, 0, -0.98 - drop, 1.0, 0, 0, 0, [0.55, 2.6, 0.5]);
  for (const s of [-1, 1]) {
    add(ball(0.3), skin, s * 0.5, -0.3, 0.66, 0, 0, 0, [1, 0.72, 0.7]);
    // the lines beside a mouth that has never smiled
    add(new THREE.CapsuleGeometry(0.03, 0.34, 4, 8), shade, s * 0.6, -0.6, 0.86, -0.1, 0, s * 0.3);
  }
  // nose, broken twice
  add(new THREE.CapsuleGeometry(0.13, 0.34, 6, 14), skin, 0.02, -0.04, 0.98, -0.3, 0, 0.06);
  add(ball(0.21), skin, 0.02, -0.25, 1.06, 0, 0, 0, [1.12, 0.82, 0.9]);
  for (const s of [-1, 1]) add(ball(0.12), skin, 0.02 + s * 0.18, -0.27, 0.98);
  // mouth and moustache
  if (mouth > 0.05) {
    add(ball(0.3), mat('#2c0f0c', 0.9), 0, -0.7 - drop * 0.5, 0.82, 0, 0, 0, [1.2, 0.3 + mouth * 0.75, 0.42]);
    add(brick(0.25, 0.055, 0.05, 0.6), mat('#e6dcc4', 0.4), 0, -0.62, 0.95);
    if (mouth > 0.6) add(ball(0.17), mat('#a04a42', 0.7), 0, -0.84 - drop, 0.88, 0, 0, 0, [1.3, 0.5, 0.6]);
  }
  add(new THREE.CapsuleGeometry(0.055, 0.42, 6, 12), mat('#9c5a48', 0.7), 0.02, -0.76 - drop * 1.05, 0.93, 0, 0, H + 0.06);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++)
      add(
        ball(0.155 - i * 0.012),
        hair,
        s * (0.09 + i * 0.125),
        -0.45 - i * i * 0.018,
        1.02 - i * 0.045,
        0,
        0,
        s * (-0.3 - i * 0.12),
        [1.05, 0.92, 0.8],
      );
    // eyebrows you can hang a coat on
    add(new THREE.CapsuleGeometry(0.085, 0.36, 6, 10), hair, s * 0.4, 0.46 + brow * 0.05, 0.93, 0, s * -0.25, H - s * (0.2 + brow * 0.16));
    // glasses, the kind pilots wear: wide at the top, drawn down to the outside
    const lens = new THREE.Shape(),
      pt = (x: number, y: number): [number, number] => [s * x, y];
    lens.moveTo(...pt(-0.3, 0.2));
    lens.bezierCurveTo(...pt(-0.1, 0.27), ...pt(0.24, 0.27), ...pt(0.35, 0.18));
    lens.bezierCurveTo(...pt(0.41, -0.06), ...pt(0.27, -0.29), ...pt(0.05, -0.3));
    lens.bezierCurveTo(...pt(-0.18, -0.29), ...pt(-0.31, -0.06), ...pt(-0.3, 0.2));
    const gy = 0.14 - brow * 0.07,
      rim = lens.getPoints(14).map(p => new THREE.Vector3(p.x, p.y, 0));
    add(
      new THREE.ExtrudeGeometry(lens, {depth: 0.03, bevelEnabled: false, curveSegments: 16}),
      mat('#10181a', 0.12, 0.3),
      s * 0.42,
      gy,
      0.98,
      -0.08,
      s * 0.2,
      0,
    );
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rim, true), 64, 0.026, 8, true), gold, s * 0.42, gy, 1.0, -0.08, s * 0.2, 0);
    // the sky in them
    add(new THREE.PlaneGeometry(0.07, 0.34), mat('#8fb0ba', 1), s * 0.42 - 0.1, gy + 0.02, 1.02 + s * 0.02, -0.08, s * 0.2, -0.5);
    add(new THREE.CylinderGeometry(0.02, 0.02, 0.9, 6), gold, s * 0.86, 0.2, 0.44, H, 0, s * -0.14);
    // what is left of his hair
    add(brick(0.2, 0.36, 0.42, 0.8), hair, s * 0.8, 0.36, -0.2);
  }
  add(new THREE.CylinderGeometry(0.024, 0.024, 0.22, 6), gold, 0, 0.26 - brow * 0.07, 1.06, 0, 0, H);
  // the hat: a flat brim, and a crown pinched on four sides
  const hat = new THREE.Group();
  const brim = new THREE.CylinderGeometry(1.86, 1.86, 0.07, 48),
    b = brim.attributes.position;
  for (let i = 0; i < b.count; i++) {
    const x = b.getX(i);
    b.setY(i, b.getY(i) + 0.035 * x * x * 0.55);
  }
  brim.computeVertexNormals();
  const crown = new THREE.SphereGeometry(1, 40, 24, 0, Math.PI * 2, 0, H),
    c = crown.attributes.position;
  for (let i = 0; i < c.count; i++) {
    const x = c.getX(i),
      y = c.getY(i),
      z = c.getZ(i),
      a = Math.atan2(z, x),
      pinch = 1 - 0.34 * y * Math.pow(Math.abs(Math.cos(2 * a)), 3);
    c.setXYZ(i, x * pinch * 0.99, Math.pow(y, 0.72) * 1.18, z * pinch * 1.03);
  }
  crown.computeVertexNormals();
  hat.add(new THREE.Mesh(brim, felt), new THREE.Mesh(crown, felt));
  const strap = new THREE.Mesh(new THREE.CylinderGeometry(1.03, 1.05, 0.2, 40), band);
  strap.position.y = 0.12;
  const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.06, 24).rotateX(H), gold);
  pin.position.set(0, 0.42, 0.98);
  hat.add(strap, pin);
  hat.position.set(0, 0.62, 0);
  hat.rotation.x = 0.13;
  g.add(hat);
  return g;
}
/** [mouth, brow] of each picture. The first one is him when he waits */
const FACES: [number, number][] = [
  [0, 0.2],
  [0.3, 0.1],
  [1, 0.6],
  [0.12, 0],
  [0.65, 0.4],
  [0.4, 0.8],
];
export function sargeFrames(W: number, H: number): HTMLCanvasElement[] {
  const r: THREE.WebGLRenderer = state.renderer,
    // (four times as many points as are shown, for smooth edges)
    w = W * 2,
    h = H * 2,
    rt = new THREE.WebGLRenderTarget(w, h, {samples: 4, colorSpace: THREE.SRGBColorSpace}),
    cam = new THREE.PerspectiveCamera(24, W / H, 0.1, 60),
    px = new Uint8Array(w * h * 4),
    keep = {c: new THREE.Color(), a: r.getClearAlpha(), shadow: r.shadowMap.autoUpdate, tone: r.toneMapping};
  r.getClearColor(keep.c);
  cam.position.set(0.8, -0.7, 9.6);
  cam.lookAt(0.02, -0.16, 0);
  const all = FACES.map(([m, b], n) => {
    const sc = new THREE.Scene(),
      man = bust(m, b),
      key = new THREE.DirectionalLight('#fff0d8', 2.3),
      rim = new THREE.DirectionalLight('#9fd0c0', 1.7),
      fill = new THREE.HemisphereLight('#b8c8c0', '#2a2620', 0.62);
    key.position.set(3.2, 2.9, 6.4);
    rim.position.set(-5, 2.5, -3.4);
    // (the brim keeps his eyes in the shade, where they belong)
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.bias = -0.0015;
    key.shadow.normalBias = 0.03;
    Object.assign(key.shadow.camera, {left: -3.4, right: 3.4, top: 3.4, bottom: -3.4, near: 1, far: 16});
    man.traverse((o: any) => (o.castShadow = o.receiveShadow = !!o.isMesh));
    man.rotation.y = -0.16 + (n % 2) * 0.07;
    man.rotation.x = n && m > 0.5 ? 0.07 : 0.02;
    sc.add(man, key, rim, fill);
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.shadowMap.autoUpdate = true;
    r.setRenderTarget(rt);
    r.setClearColor('#19231f', 1);
    r.clear();
    r.render(sc, cam);
    r.readRenderTargetPixels(rt, 0, 0, w, h, px);
    key.shadow.dispose();
    man.traverse((o: any) => {
      o.geometry?.dispose();
      o.material?.dispose();
    });
    const big = document.createElement('canvas');
    big.width = w;
    big.height = h;
    const g = big.getContext('2d')!,
      im = g.createImageData(w, h);
    for (let y = 0; y < h; y++) im.data.set(px.subarray(y * w * 4, (y + 1) * w * 4), (h - 1 - y) * w * 4);
    g.putImageData(im, 0, 0);
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const o = c.getContext('2d')!;
    o.imageSmoothingQuality = 'high';
    o.drawImage(big, 0, 0, W, H);
    // the camera of the link: most of the colour is gone, the corners are dark
    o.globalCompositeOperation = 'saturation';
    o.fillStyle = 'rgba(128,128,128,.2)';
    o.fillRect(0, 0, W, H);
    o.globalCompositeOperation = 'multiply';
    const v = o.createRadialGradient(W / 2, H * 0.45, W * 0.3, W / 2, H / 2, W * 0.8);
    v.addColorStop(0, '#f6fff6');
    v.addColorStop(1, '#4c5a54');
    o.fillStyle = v;
    o.fillRect(0, 0, W, H);
    return c;
  });
  r.setRenderTarget(null);
  r.setClearColor(keep.c, keep.a);
  r.toneMapping = keep.tone;
  r.shadowMap.autoUpdate = keep.shadow;
  rt.dispose();
  return all;
}
