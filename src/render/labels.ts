import {styleOn} from '../core/artStyle';
import {hyp3} from '../core/math';
import * as THREE from 'three';
import {set} from '../core/settings';
import {state} from '../core/state';
import {camR} from './engine';
import {LAZY, RF} from './fast';

export function mkBar() {
  const bg = new THREE.Sprite(new THREE.SpriteMaterial({color: '#14170f', depthTest: false})),
    fg = new THREE.Sprite(new THREE.SpriteMaterial({color: '#8fd14f', depthTest: false}));
  fg.center.set(0, 0.5);
  bg.renderOrder = 11;
  fg.renderOrder = 12;
  bg.visible = fg.visible = false;
  if (RF.on) bg.updateMatrixWorld = fg.updateMatrixWorld = LAZY;
  state.scene.add(bg, fg);
  return {bg, fg};
}
// in third person, labels keep a steady on-screen size instead of ballooning near the camera
export function labelK(x, y) {
  if (!set.tps) return 1;
  const d = hyp3(state.camera.position.x - x, state.camera.position.z - y, state.camera.position.y);
  // (down to a tank that drives past right beside the camera: its name used to fill half the screen)
  return Math.max(0.05, Math.min(1.15, d / 1100));
}
export function placeBar(b, x, h, y, w, f) {
  b.bg.visible = b.fg.visible = true;
  const kk = labelK(x, y);
  w *= kk;
  b.bg.position.set(x, h, y);
  b.bg.scale.set(w + 6 * kk, 10 * kk, 1);
  b.fg.position.set(x - (camR.x * w) / 2, h, y - (camR.z * w) / 2);
  b.fg.scale.set(Math.max(0.01, w * Math.max(0, f)), 5 * kk, 1);
}
// a player's seat colour, lightened enough to read as text
export function shadeUp(h: string) {
  const n = parseInt(h.slice(1), 16),
    f = v => Math.round(v + (255 - v) * 0.45);
  return 'rgb(' + f(n >> 16) + ',' + f((n >> 8) & 255) + ',' + f(n & 255) + ')';
}
export function nameSprite() {
  const c = document.createElement('canvas');
  // (painted look: twice as fine, the terminal letters were a blur on a big screen)
  c.width = styleOn() ? 512 : 256;
  c.height = c.width * 0.1875;
  const tx = new THREE.CanvasTexture(c),
    s = new THREE.Sprite(new THREE.SpriteMaterial({map: tx, depthTest: false, transparent: true}));
  s.scale.set(190, 36, 1);
  s.renderOrder = 13;
  s.userData = {c, tx, txt: ''};
  state.scene.add(s);
  return s;
}
/** the name in the letters of the panels, the level behind it smaller and in amber */
function painted(s, g: CanvasRenderingContext2D, txt: string, col?: string) {
  const at = txt.lastIndexOf(' · '),
    name = at > 0 ? txt.slice(0, at) : txt,
    lvl = at > 0 ? txt.slice(at + 3) : '',
    big = '800 50px Inter,system-ui,sans-serif',
    small = '800 40px Inter,system-ui,sans-serif';
  g.save();
  g.font = big;
  const a = g.measureText(name).width;
  g.font = small;
  const b = lvl ? g.measureText(lvl).width + 16 : 0,
    k = Math.min(1, 490 / (a + b));
  g.translate(256, 50);
  g.scale(k, k);
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.lineWidth = 12;
  g.strokeStyle = 'rgba(13,20,22,.86)';
  const x = -(a + b) / 2;
  const put = (t: string, X: number, y: number, f: string, c: string) => {
    g.font = f;
    g.strokeText(t, X, y);
    g.fillStyle = c;
    g.fillText(t, X, y);
  };
  if (lvl) put(lvl, x + a + 16, 3, small, '#ffc85a');
  put(name, x, 0, big, col || '#f4efdc');
  g.restore();
  s.userData.tx.needsUpdate = true;
}
export function setName(s, txt, col?: string) {
  if (s.userData.txt === txt && s.userData.col === col) return;
  s.userData.txt = txt;
  s.userData.col = col;
  const g = s.userData.c.getContext('2d');
  g.clearRect(0, 0, 512, 96);
  if (styleOn()) return painted(s, g, txt, col);
  g.font = '36px "Barlow Condensed",sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineWidth = 6;
  g.strokeStyle = '#14170f';
  g.strokeText(txt, 128, 25);
  g.fillStyle = col || '#ece6cf';
  g.fillText(txt, 128, 25);
  s.userData.tx.needsUpdate = true;
}
