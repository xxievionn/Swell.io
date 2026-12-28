import {AF} from '../input/aim';
import {deed} from '../game/deeds';
import {hyp} from '../core/math';
import {worth} from '../sim/tanks';
import {net, others} from '../net/core';
import {$} from '../core/dom';
import {saveSet, set} from '../core/settings';
import {state} from '../core/state';
import {VER} from '../core/version';
import {CL, tierAt} from '../data/guns';
import {STATS, maxHp, rad, sprinting} from '../data/stats';
import {SH} from '../data/world';
import {LOG, logEv} from './log';
import {alive} from './panel';
import {AQ} from '../render/quality';
import {coarse, keys, mouse, sticks} from '../input/devices';
import {GP} from '../input/player';
import {TP} from '../render/camera';

import {tankXp} from '../sim/tanks';
import {inBase} from '../world/walls';

// ================= playtest telemetry =================
export const BUILD = 'v' + VER;
export const TEL = {runs: [], cur: null, db: null, user: null, dl: null, uid: null, sentRuns: new Set(), busy: false};
export const telKind = o => (!o ? 'other' : o.base || o.sol ? 'soldier' : o.sh ? 'crate' : 'tank');
export const r1 = v => Math.round(v * 10) / 10;
export function telNew() {
  const c = {
    build: BUILD,
    sid: LOG.sid,
    run: TEL.runs.length + 1,
    name: state.P.name,
    started: new Date().toISOString(),
    device: {w: state.W, h: state.H, touch: coarse, dpr: devicePixelRatio || 1, ua: navigator.userAgent.slice(0, 150)},
    settings: {
      fastDraw: set.fastDraw,
      botFair: set.botFair,
      botRoles: set.botRoles,
      autoPause: set.autoPause,
      ranging: set.ranging,
      bigHit: set.bigHit,
      splash: set.splash,
      splashBig: set.splashBig,
      blastFade: set.blastFade,
      softFall: set.softFall,
      jump: set.jump,
      rocketJump: set.rocketJump,
      lobby: net.on ? net.mode + ' ' + (others().length + 1) : 0,
      homeSold: set.homeSold,
      evoHud: set.evoHud,
      killFeed: set.killFeed,
      autoLatch: set.autoLatch,
      flatLob: set.flatLob,
      trueAim: set.trueAim,
      trueShot: set.trueShot,
      fullArc: set.fullArc,
      bigSold: set.bigSold,
      gunTune: set.gunTune,
      fairGuns: set.fairGuns,
      lob: set.lob,
      trails: set.trails,
      rampEnd: set.rampEnd,
      shots3d: set.shots3d,
      climbBase: set.climbBase,
      zAxis: set.zAxis,
      tabUps: set.tabUps,
      softBeacon: set.softBeacon,
      tallBase: set.tallBase,
      bridgeSink: set.bridgeSink,
      trunkHits: set.trunkHits,
      treeColors: set.treeColors,
      newGun: set.newGun,
      bangs: set.bangs,
      softShot: set.softShot,
      sprintFx: set.sprintFx,
      hitFx: set.hitFx,
      newXhair: set.newXhair,
      aimLine: set.aimLine,
      sprint: set.sprint,
      floatXp: set.floatXp,
      showAuto: set.showAuto,
      pcUi: set.pcUi,
      aimUp: set.aimUp,
      tankKeys: set.tankKeys,
      tankStick: set.tankStick,
      engVol: set.engVol,
      shotRange: set.shotRange,
      diepTiers: set.diepTiers,
      fastXp: set.fastXp,
      edge: set.edge,
      zoomBtn: set.zoomBtn,
      threat: set.threat,
      fair: set.fair,
      aq: set.aq,
      flash: set.flash,
      rotCam: set.rot,
      tps: set.tps,
      assist: set.assist,
      droneCam: set.vhs,
      shadows: set.shadows,
      fireBtn: set.fireBtn,
      invY: set.invY,
      leftSh: set.leftSh,
      shake: set.shake,
      vol: set.vol,
    },
    t0: state.now,
    dur: 0,
    shots: 0,
    shotsByClass: {},
    hits: {tank: 0, crate: 0, soldier: 0},
    dmgOut: {tank: 0, crate: 0, soldier: 0},
    dmgIn: {tank: 0, crate: 0, soldier: 0, other: 0},
    healed: 0,
    kills: [],
    levels: [[1, 0]],
    stats: [],
    offers: [],
    evo: [],
    ignores: 0,
    xp: {tank: 0, crate: 0, soldier: 0},
    biome: {},
    baseTime: 0,
    dist: 0,
    fps: {n: 0, sum: 0, min: 999},
    input: {
      touchDrive: 0,
      touchAim: 0,
      mouse: 0,
      keys: 0,
      tapShots: 0,
      assistLockSec: 0,
      mouseCapturedSec: 0,
      autoFire: 0,
      firing: 0,
      treeOpens: 0,
    },
    lowHpTime: 0,
    perf: {n: 0, work: 0, ival: 0, slow: 0, cap30: 0, aqMax: 0, noGain: 0},
    cam: {tps: 0, top: 0, turn: 0, zoom: 0, lift: 0, shortArm: 0, pitchSum: 0, pitchN: 0},
    timeline: [],
    recentHits: [],
    death: null,
    maxLvl: 1,
    _tl: 0,
    _lx: state.P.x,
    _ly: state.P.y,
    _bs: 0,
  };
  TEL.cur = c;
  TEL.runs.push(c);
  if (TEL.runs.length > 12) TEL.runs.shift();
}
export function telShot(n) {
  const c = TEL.cur;
  if (!c) return;
  c.shots += n;
  c.shotsByClass[state.P.cls] = (c.shotsByClass[state.P.cls] || 0) + n;
}
export function telHit(o) {
  const c = TEL.cur;
  if (!c) return;
  c.hits[telKind(o)]++;
  o._h = (o._h || 0) + 1;
  if (o._fh == null) {
    o._fh = state.now;
    o._fs = c.shots;
  }
}
export function telDmg(o, amt, src) {
  if (src === state.P && o !== state.P) deed('dm', Math.max(0, Math.min(amt, o.hp)));
  else if (o === state.P) deed('dt', Math.max(0, Math.min(amt, o.hp)));
  const c = TEL.cur;
  if (!c) return;
  if (src === state.P && o !== state.P) c.dmgOut[telKind(o)] += Math.max(0, Math.min(amt, o.hp));
  if (o === state.P) {
    const k = telKind(src);
    c.dmgIn[k] += amt;
    c.recentHits.push([r1(state.now - c.t0), k, Math.round(amt), src && src.name ? src.name : k]);
    if (c.recentHits.length > 40) c.recentHits.shift();
  }
}
export function telKill(o, src) {
  const c = TEL.cur;
  if (!c) return;
  if (src === state.P && o !== state.P) {
    const k = telKind(o),
      xp = worth(o, state.P);
    c.xp[k] += xp;
    c.kills.push({
      t: r1(state.now - c.t0),
      kind: k,
      tier: o.sh ? o.k : undefined,
      lvl: o.sh ? undefined : o.lvl,
      cls: o.cls,
      hitsToKill: o._h || 0,
      shotsFiredMeanwhile: o._fs != null ? c.shots - o._fs + 1 : null,
      ttk: o._fh != null ? r1(state.now - o._fh) : null,
      dist: Math.round(hyp(o.x - state.P.x, o.y - state.P.y)),
      xp,
      myLvl: state.P.lvl,
      myCls: state.P.cls,
      inBase: inBase(o.x, o.y),
    });
    if (c.kills.length > 600) c.kills.shift();
  }
  if (o === state.P) {
    c.death = {
      t: r1(state.now - c.t0),
      lvl: state.P.lvl,
      cls: state.P.cls,
      by: telKind(src),
      byName: (src && src.name) || null,
      byCls: (src && src.cls) || null,
      byLvl: (src && src.lvl) || null,
      x: Math.round(state.P.x),
      y: Math.round(state.P.y),
      biome: state.ISL.biomeAt(state.P.x, state.P.y),
      inBase: inBase(state.P.x, state.P.y),
      last8s: c.recentHits.filter(h => h[0] > state.now - c.t0 - 8),
    };
    telFinish();
  }
}
export function telLevel(l) {
  const c = TEL.cur;
  if (!c) return;
  c.levels.push([l, r1(state.now - c.t0)]);
  c.maxLvl = Math.max(c.maxLvl, l);
}
export function telStat(i) {
  const c = TEL.cur;
  if (!c) return;
  c.stats.push([r1(state.now - c.t0), state.P.lvl, STATS[i][0]]);
}
export function telOffer(k) {
  const c = TEL.cur;
  if (!c) return;
  const last = c.offers[c.offers.length - 1];
  if (last && last.lvlTier === tierAt(state.P.lvl) && last.from === state.P.cls) return;
  c.offers.push({t: r1(state.now - c.t0), lvl: state.P.lvl, lvlTier: tierAt(state.P.lvl), from: state.P.cls, options: k.slice()});
}
export function telIgnore() {
  if (TEL.cur) TEL.cur.ignores++;
}
export function telEvo(from, to) {
  const c = TEL.cur;
  if (!c) return;
  const o = c.offers[c.offers.length - 1];
  c.evo.push({
    t: r1(state.now - c.t0),
    lvl: state.P.lvl,
    from,
    to,
    decideSec: o ? r1(state.now - c.t0 - o.t) : null,
    optionIndex: CL[from].k.indexOf(to),
  });
}
export function telTick(dt) {
  const c = TEL.cur;
  if (!c || !alive() || state.paused) return;
  c.dur += dt;
  const b = state.ISL.biomeAt(state.P.x, state.P.y);
  c.biome[b] = (c.biome[b] || 0) + dt;
  if (inBase(state.P.x, state.P.y)) c.baseTime += dt;
  c.dist += hyp(state.P.x - c._lx, state.P.y - c._ly);
  c._lx = state.P.x;
  c._ly = state.P.y;
  if (LOG.fps) {
    c.fps.n++;
    c.fps.sum += LOG.fps;
    c.fps.min = Math.min(c.fps.min, LOG.fps);
  }
  if (sticks.L) c.input.touchDrive += dt;
  if (sticks.R) c.input.touchAim += dt;
  if (mouse.on && !coarse) c.input.mouse += dt;
  if (keys.KeyW || keys.KeyA || keys.KeyS || keys.KeyD || keys.ArrowUp || keys.ArrowDown || keys.ArrowLeft || keys.ArrowRight)
    c.input.keys += dt;
  if (state.aimLock && set.assist) c.input.assistLockSec += dt;
  if (state.locked) c.input.mouseCapturedSec += dt;
  if (state.auto || AF.on) c.input.autoFire += dt;
  if (state.P.fire) c.input.firing += dt;
  if (state.P.hp < maxHp(state.P) * 0.3) c.lowHpTime += dt;
  if (sprinting(state.P)) c.input.sprint = (c.input.sprint || 0) + dt;
  if (set.tps) {
    c.cam.tps += dt;
    if (TP.zoom < 0.8) c.cam.zoom += dt;
    if ((TP.lift || 0) > 20) c.cam.lift += dt;
    if (TP.ready && TP.dist < (rad(state.P) * 6.5 + 150) * 0.8) c.cam.shortArm += dt;
    c.cam.pitchSum += (TP.pitch || 0) * dt;
    c.cam.pitchN += dt;
  } else c.cam.top += dt;
  if ((c._tl -= dt) <= 0) {
    c._tl = 3;
    c.timeline.push([
      r1(state.now - c.t0),
      state.P.lvl,
      Math.round((state.P.hp / maxHp(state.P)) * 100),
      Math.round(state.P.x),
      Math.round(state.P.y),
      LOG.fps,
      c.kills.length,
      c.shots,
      Math.round(state.P.xp),
    ]);
    if (c.timeline.length > 1200) c.timeline.shift();
  }
}
export function avg(a) {
  return a.length ? r1(a.reduce((s, v) => s + v, 0) / a.length) : null;
}
export function med(a) {
  if (!a.length) return null;
  const s = a.slice().sort((x, y) => x - y);
  return s[Math.floor(s.length / 2)];
}
export function telSummary(c) {
  const by = {};
  for (const k of ['tank', 'soldier', 'crate']) {
    const ks = c.kills.filter(x => x.kind === k),
      hk = ks.map(x => x.hitsToKill),
      tt = ks.map(x => x.ttk).filter(v => v != null),
      acc = c.shots ? (c.hits.tank + c.hits.crate + c.hits.soldier) / c.shots : 0;
    by[k] = {
      kills: ks.length,
      avgHitsToKill: avg(hk),
      medHitsToKill: med(hk),
      estShotsToKill: acc && hk.length ? r1(avg(hk) / acc) : null,
      avgTimeToKillSec: avg(tt),
    };
  }
  const crateTiers = {};
  for (const x of c.kills)
    if (x.kind === 'crate') {
      const t = ['small', 'medium', 'cache', 'depot'][x.tier] || x.tier;
      (crateTiers[t] = crateTiers[t] || []).push(x.hitsToKill);
    }
  for (const t in crateTiers) crateTiers[t] = {kills: crateTiers[t].length, avgHitsToKill: avg(crateTiers[t])};
  const lvT = {};
  for (const [l, t] of c.levels) lvT[l] = t;
  const per = [];
  for (let l = 2; l <= c.maxLvl; l++) if (lvT[l] != null && lvT[l - 1] != null) per.push([l, r1(lvT[l] - lvT[l - 1])]);
  const hits = c.hits.tank + c.hits.crate + c.hits.soldier,
    mins = Math.max(c.dur, 1) / 60;
  return {
    build: c.build,
    run: c.run,
    name: c.name,
    started: c.started,
    durationSec: Math.round(c.dur),
    reachedLevel: c.maxLvl,
    finalClass: CL[c.devCls || (c.evo.length ? c.evo[c.evo.length - 1].to : 'basic')].n + (c.devCls ? ' (Dev tools)' : ''),
    path: ['basic'].concat(c.evo.map(e => e.to)).map(id => CL[id].n),
    timeToLevelSec: {
      10: lvT[10] ?? null,
      15: lvT[15] ?? null,
      20: lvT[20] ?? null,
      45: lvT[45] ?? null,
      30: lvT[30] ?? null,
      40: lvT[40] ?? null,
      60: lvT[60] ?? null,
    },
    secondsPerLevel: per,
    shotsFired: c.shots,
    hits,
    accuracyPct: c.shots ? Math.round((hits / c.shots) * 1000) / 10 : null,
    killsBy: by,
    crateTiers,
    xpBySource: c.xp,
    xpPerMin: Math.round((c.xp.tank + c.xp.crate + c.xp.soldier) / mins),
    killsPerMin: r1(c.kills.length / mins),
    damageDealt: {tank: Math.round(c.dmgOut.tank), soldier: Math.round(c.dmgOut.soldier), crate: Math.round(c.dmgOut.crate)},
    damageTaken: {
      tank: Math.round(c.dmgIn.tank),
      soldier: Math.round(c.dmgIn.soldier),
      crate: Math.round(c.dmgIn.crate),
      other: Math.round(c.dmgIn.other),
    },
    statOrder: c.stats.map(s => s[2]),
    evolutions: c.evo,
    ignoredUpgrades: c.ignores,
    timeInBiomesPct: Object.fromEntries(
      Object.entries(c.biome).map(([k, v]: [string, any]) => [k, Math.round((v / Math.max(c.dur, 1)) * 100)]),
    ),
    timeInBaseSec: Math.round(c.baseTime),
    distance: Math.round(c.dist),
    lowHpSec: Math.round(c.lowHpTime),
    input: Object.fromEntries(Object.entries(c.input).map(([k, v]) => [k, typeof v === 'number' ? Math.round(v) : v])),
    fpsAvg: c.fps.n ? Math.round(c.fps.sum / c.fps.n) : null,
    fpsMin: c.fps.min < 999 ? c.fps.min : null,
    perf: {
      workMsAvg: c.perf.n ? Math.round((c.perf.work / c.perf.n) * 10) / 10 : null,
      frameMsAvg: c.perf.n ? Math.round((c.perf.ival / c.perf.n) * 10) / 10 : null,
      slowFramePct: c.perf.n ? Math.round((c.perf.slow / c.perf.n) * 100) : null,
      capped30Pct: c.perf.n ? Math.round((c.perf.cap30 / c.perf.n) * 100) : null,
      qualityMax: c.perf.aqMax,
      qualityEnd: AQ.lvl,
      qualityStepsNoGain: c.perf.noGain,
      capLikely: c.perf.n > 0 && c.perf.cap30 / c.perf.n > 0.5,
    },
    camera: {
      thirdPersonSec: Math.round(c.cam.tps),
      topDownSec: Math.round(c.cam.top),
      turnedRad: Math.round(c.cam.turn * 10) / 10,
      turnRadPerMin: Math.round((c.cam.turn / Math.max(1, c.cam.tps / 60)) * 10) / 10,
      zoomSec: Math.round(c.cam.zoom),
      liftedOverWallSec: Math.round(c.cam.lift),
      shortArmSec: Math.round(c.cam.shortArm),
      avgPitchDeg: c.cam.pitchN ? Math.round((c.cam.pitchSum / c.cam.pitchN) * 573) / 10 : null,
      controller: GP.seen,
    },
    death: c.death,
    device: c.device,
    settings: c.settings,
  };
}
export function telRun(c, lite) {
  return {
    summary: telSummary(c),
    kills: lite ? c.kills.slice(-150) : c.kills,
    levels: c.levels,
    stats: c.stats,
    offers: c.offers,
    timeline: lite ? c.timeline.filter((_, i, a) => a.length < 300 || i % Math.ceil(a.length / 300) === 0) : c.timeline,
  };
}
export function telReport(lite) {
  return {
    game: 'TankNite',
    build: BUILD,
    session: LOG.sid,
    tester: ($('name').value.trim() || 'You').slice(0, 14),
    note: ($('rNote').value || $('oNote').value || '').slice(0, 1500),
    exported: new Date().toISOString(),
    runs: TEL.runs.map(c => telRun(c, lite)),
  };
}
export function repStatus(msg?) {
  const s =
    msg ||
    (TEL.db
      ? 'Reports go to the developer when you tap Send.'
      : 'Sending is not available here. Use Save file or Copy, then send it to the developer.');
  $('rSt').textContent = s;
  $('oSt').textContent = msg || '';
}
export async function telSend() {
  if (TEL.busy) return;
  if (!TEL.runs.length) {
    repStatus('Play a round first.');
    return;
  }
  if (!TEL.db || !TEL.uid) {
    repStatus('Sending is not available here. Use Save file or Copy instead.');
    return;
  }
  TEL.busy = true;
  repStatus('Sending…');
  try {
    const ref = TEL.db.doc('reports/' + TEL.uid);
    let prev = [];
    try {
      const s = await ref.get();
      if (s.exists) {
        const d = s.data();
        prev = Array.isArray(d.sessions) ? d.sessions.slice() : [];
      }
    } catch (e) {}
    const rep = telReport(true);
    prev = prev.filter(x => x.session !== rep.session);
    prev.push(rep);
    while (prev.length > 1 && JSON.stringify(prev).length > 700000) prev.shift();
    if (JSON.stringify(prev).length > 700000) {
      rep.runs = rep.runs.slice(-3);
      prev = [rep];
    }
    await ref.set({tester: rep.tester, updated: rep.exported, build: BUILD, sessions: prev});
    TEL.runs.forEach(c => TEL.sentRuns.add(c.sid + '-' + c.run));
    repStatus('Sent! Thanks for testing.');
    logEv('reportSent', TEL.runs.length);
  } catch (e) {
    repStatus('Could not send (' + ((e && e.code) || 'error') + '). Use Save file or Copy instead.');
  }
  TEL.busy = false;
}
export async function telSave() {
  if (!TEL.runs.length) {
    repStatus('Play a round first.');
    return;
  }
  const rep = telReport(false),
    json = JSON.stringify(rep),
    fn = 'tanknite-report-' + rep.tester.replace(/[^\w-]+/g, '_') + '-' + LOG.sid + '.json';
  if (TEL.dl) {
    try {
      await TEL.dl.save({filename: fn, data: json});
      repStatus('Saved ' + fn);
      return;
    } catch (e) {
      if (e && e.code === 'declined') {
        repStatus('Save cancelled.');
        return;
      }
    }
  }
  try {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([json], {type: 'application/json'}));
    a.download = fn;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      URL.revokeObjectURL(a.href);
      a.remove();
    }, 2000);
    repStatus('Saved ' + fn);
  } catch (e) {
    repStatus('Saving is blocked here. Use Copy instead.');
  }
}
export async function telCopy() {
  if (!TEL.runs.length) {
    repStatus('Play a round first.');
    return;
  }
  try {
    await navigator.clipboard.writeText(JSON.stringify(telReport(true)));
    repStatus('Report copied. Paste it in a message to the developer.');
  } catch (e) {
    repStatus('Copy was blocked here. Use Save file instead.');
  }
}
export function telFinish() {
  const c = TEL.cur;
  if (!c) return;
  TEL.cur = null;
  const s = telSummary(c);
  $('oSum').textContent =
    'Lv ' +
    s.reachedLevel +
    ' in ' +
    Math.floor(s.durationSec / 60) +
    ':' +
    String(s.durationSec % 60).padStart(2, '0') +
    ' · ' +
    c.kills.length +
    ' kills · ' +
    (s.accuracyPct ?? 0) +
    '% accuracy';
  if (set.autoSend && TEL.db && TEL.uid) setTimeout(telSend, 1200);
}

export function initTelemetry() {
  (async () => {
    try {
      const c = window.claude;
      if (!c || !c.use) return;
      TEL.db = await c.use('db');
      TEL.user = await c.use('user');
      TEL.dl = await c.use('downloads');
      if (TEL.user) TEL.uid = await TEL.user.id();
    } catch (e) {}
    repStatus();
  })();
  $('rSend').addEventListener('click', telSend);
  $('rSave').addEventListener('click', telSave);
  $('rCopy').addEventListener('click', telCopy);
  $('oSend').addEventListener('click', telSend);
  $('oSave').addEventListener('click', telSave);
  $('sAuto').checked = !!set.autoSend;
  $('sAuto').addEventListener('change', (e: any) => {
    set.autoSend = e.target.checked;
    saveSet();
  });
  $('oNote').addEventListener('input', (e: any) => {
    $('rNote').value = e.target.value;
  });
  $('rNote').addEventListener('input', (e: any) => {
    $('oNote').value = e.target.value;
  });
  window.__tel = () => TEL.runs.map(c => telSummary(c));
}
