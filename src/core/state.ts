import {WORLD} from './math';
import {NAMES, SIGNS} from '../data/world';
import {set} from './settings';
import {CYCLE} from '../world/daytime';

// Everything that changes while the game runs and is shared between modules.
export const state: any = {
  W: 0,
  H: 0,
  dpr: 1,
  uid: 0,
  best: 0,
  lastName: '',
  now: 0,
  marks: [],
  tanks: [],
  shapes: [],
  bullets: [],
  fx: [],
  obs: [],
  P: null,
  paused: false,
  spect: null,
  auto: false,
  killer: '',
  rav: [],
  ISL: null,
  piers: [],
  walls: [],
  sold: [],
  decor: [],
  nature: null as string | null,
  clock: CYCLE * 0.125,
  locked: false,
  camYaw: -Math.PI / 2,
  camVel: 0,
  apOn: false,
  aimLock: null,
  aimWant: null,
  aimSm: null,
  tapT: 0,
  tapO: null,
  fireHeld: false,
  frameN: 0,
  lastPts: -1,
  lastLvl: -1,
  /** the number this island was made from, 0 when it can't be made again */
  seed: 0,
  renderer: undefined,
  scene: undefined,
  camera: undefined,
  sun: undefined,
  spTab: false,
  spPeek: false,
  spHide: false,
  spHover: false,
  spHideAt: -1,
  spTouch: performance.now(),
  upIgn: false,
};
try {
  state.best = +localStorage.getItem('swell.best') || 0;
  state.lastName = localStorage.getItem('swell.name') || '';
} catch (e) {}
export let cam = {x: WORLD / 2, y: WORLD / 2, z: 0.6};
export const pickName = () => {
  const l = set.callSigns !== false ? SIGNS : NAMES;
  return l[Math.floor(Math.random() * l.length)];
};
