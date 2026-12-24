import {ownSettings} from '../net/lobby';
import {coarse} from '../input/devices';

export const set: any = {
  fastDraw: true,
  fov: coarse ? 64 : 35,
  invY: false,
  leftSh: false,
  tankKeys: false,
  tankStick: false,
  vol: 0.6,
  rot: false,
  tps: true,
  fireBtn: false,
  shake: true,
  sens: 1,
  sensY: 1,
  sensZ: 1,
  rawMouse: true,
  calmAim: true,
  evenUps: true,
  slowSpin: true,
  splashXp: true,
  bigMap: true,
  wideMap: true,
  hugeMap: true,
  roads: true,
  hills: true,
  convoys: true,
  takePosts: true,
  baseStart: true,
  baseBar: true,
  rivals: true,
  trueWave: true,
  escMenu: true,
  pings: true,
  noCamp: true,
  fodder: true,
  softHome: true,
  arcBack: true,
  gunCards: true,
  board: true,
  keepPres: true,
  presLobby: true,
  presPower: true,
  raids: true,
  airlift: true,
  garrison: true,
  fortPlan: true,
  wideMenu: true,
  callSigns: true,
  farView: true,
  gunship: true,
  thermal: true,
  marks: true,
  keepRun: true,
  rich: true,
  style: true,
  lvl100: true,
  softClimb: true,
  hourClimb: true,
  baseXp: true,
  toughPosts: true,
  prestige: true,
  farRaids: true,
  wrecks: true,
  puffs: true,
  cover: true,
  tagWalls: true,
  soldiers: true,
  bigBase: true,
  armyXp: true,
  outposts: true,
  events: true,
  variety: true,
  wild: true,
  nearDots: true,
  showFps: false,
  assist: false,
  shadows: !coarse,
  vhs: true,
  log: true,
  autoSend: true,
  diepTiers: true,
  fastXp: true,
  shotRange: true,
  aimUp: true,
  pcUi: true,
  floatXp: true,
  showAuto: false,
  sprint: true,
  hitFx: true,
  newXhair: true,
  aimLine: false,
  newGun: true,
  sprintFx: true,
  treeColors: true,
  trunkHits: true,
  bridgeSink: true,
  softBeacon: true,
  tallBase: true,
  tabUps: true,
  upWheel: true,
  smallShots: true,
  sharp: true,
  zAxis: true,
  gunTune: true,
  fairGuns: true,
  luckyBounce: true,
  evoHud: true,
  cleanHud: true,
  gunNote: true,
  killFeed: true,
  medals: true,
  autoLatch: true,
  autoKey: true,
  botFair: true,
  botRoles: true,
  autoPause: true,
  dirt: true,
  arcMark: true,
  camClose: true,
  steadyCam: true,
  shell3d: true,
  ptHint: true,
  ranging: true,
  bigHit: true,
  splash: true,
  splashBig: true,
  homeSold: true,
  flatLob: true,
  bigSold: true,
  shots3d: true,
  climbBase: true,
  trails: false,
  lob: true,
  rampEnd: true,
  engVol: 0.35,
  edge: true,
  zoomBtn: true,
  threat: true,
  mates: true,
  lowHp: true,
  cosm: true,
  fair: true,
  aq: true,
  flash: true,
  v: 6,
};
export const SET_DEF = JSON.parse(JSON.stringify(set));
try {
  const o = JSON.parse(localStorage.getItem('swell.set') || '{}');
  if (!(o.v >= 2)) {
    delete o.rot;
    o.v = 2;
  }
  if (o.v < 3) {
    delete o.tps;
    o.v = 3;
  }
  if (o.v < 4) {
    delete o.tankKeys;
    o.v = 4;
  }
  if (o.v < 5) {
    delete o.assist;
    o.v = 5;
  }
  if (o.v < 6) {
    if (!coarse) delete o.fov;
    o.v = 6;
  }
  Object.assign(set, o);
} catch (e) {}
export const saveSet = () => {
  try {
    localStorage.setItem('swell.set', JSON.stringify(ownSettings()));
  } catch (e) {}
};
