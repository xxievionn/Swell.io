import {HP} from '../sim/happenings';
import {onResize} from '../render/engine';
import {redressAll} from '../net/lobby';
import {bangTaste} from '../audio/bang';
import {setVol, sfx} from '../audio/sfx';
import {$, freeMouse} from '../core/dom';
import {SET_DEF, saveSet, set} from '../core/settings';
import {state} from '../core/state';
import {NEWS} from '../core/version';
import {tuneGuns} from '../data/guns';
import {keepPlaces} from '../data/levels';
import {statLabels} from '../data/stats';
import {devOpen, lockDev, unlockDev} from '../dev/lock';
import {flushLog, logEv} from '../dev/log';
import {devOff} from '../dev/panel';
import {AF} from '../input/aim';
import {TP, setTps} from '../render/camera';
import {applyShadows} from '../render/engine';
import {TM, dropTank} from '../render/tanks';
import {hud} from './hud';
import {KF} from './killfeed';
import {learnAgain} from './learn';
import {escKey, menuSettings, pauseGame, resumeGame} from './pause';
import {CT} from './tree';
import {menuSound} from '../audio/menu';
import {pcUi, renderStats} from './upgrades';

/** the mixer: slider, setting, and what you hear when you let go of it */
const MIXER: [string, string, () => void][] = [
  ['sFx', 'volFx', () => bangTaste('volGun')],
  ['sGun', 'volGun', () => bangTaste('volGun')],
  ['sGuns', 'volGuns', () => bangTaste('volGuns')],
  ['sBang', 'volBang', () => bangTaste('volBang')],
  ['sHit', 'volHit', () => sfx.hit(false)],
  ['sSky', 'volSky', () => sfx.thunder(0.7)],
  ['sCall', 'volCall', () => sfx.alarm()],
  ['sMenu', 'volMenu', () => menuSound('go')],
];
// The settings: four tabs for players, and the dev tools behind their password (dev/lock.ts). Those hold a switch for every change made to
// the game, folded into groups; each heading shows how many differ from the default
export const UNDO = [
  [
    'Shooting and aiming',
    [
      'shots3d',
      'trueAim',
      'trueShot',
      'fullArc',
      'hitSpark',
      'hitRock',
      'lob',
      'flatLob',
      'ranging',
      'bigHit',
      'smallShots',
      'splash',
      'splashBig',
      'blastFade',
      'splashXp',
      'splashZap',
      'splashAll',
      'shellClash',
      'trunkHits',
      'homeSold',
      'newXhair',
      'arcMark',
      'landRing',
      'shotRange',
    ],
  ],
  [
    'Guns and levels',
    [
      'tpsGuns',
      'meleeUps',
      'gunTune',
      'fairGuns',
      'softHome',
      'arcBack',
      'luckyBounce',
      'diepTiers',
      'lvl100',
      'hourClimb',
      'softClimb',
      'prestige',
      'fastXp',
      'floatXp',
      'slowSpin',
      'evenUps',
    ],
  ],
  ['Bots and fairness', ['guardXp', 'nerve', 'crateAim', 'botFair', 'botRoles', 'fair', 'bigSold']],
  [
    'Movement and camera',
    [
      'softFall',
      'jump',
      'rocketJump',
      'cutChute',
      'pullChute',
      'fallHurt',
      'sprint',
      'calmClaws',
      'steadyCam',
      'camPush',
      'camClose',
      'aimUp',
    ],
  ],
  [
    'Map and base',
    [
      'bigMap',
      'hugeMap',
      'towns',
      'hotSpots',
      'stormPace',
      'slowStorm',
      'wildEdges',
      'botPace',
      'roads',
      'hills',
      'convoys',
      'takePosts',
      'baseXp',
      'baseStart',
      'rivals',
      'noCamp',
      'fodder',
      'trueWave',
      'keepPres',
      'presLobby',
      'presPower',
      'presPoints',
      'toughPosts',
      'raids',
      'farRaids',
      'airlift',
      'garrison',
      'fortPlan',
      'gunship',
      'shipEscape',
      'softBush',
      'smallGrass',
      'woods',
      'wideMap',
      'bigBase',
      'outposts',
      'cityPosts',
      'teamBases',
      'junk',
      'oldHomes',
      'bigRavines',
      'ravWalls',
      'breakBridges',
      'variety',
      'events',
      'moreEvents',
      'landEvents',
      'finds',
      'wild',
      'zAxis',
      'climbBase',
      'rampEnd',
      'bridgeSink',
      'tallBase',
      'softBeacon',
    ],
  ],
  [
    'Menus and HUD',
    [
      'escMenu',
      'gunCards',
      'cleanHud',
      'dash',
      'gunNote',
      'evoHud',
      'nearDots',
      'tagWalls',
      'marks',
      'wideMenu',
      'upWheel',
      'tabUps',
      'ptHint',
      'pcUi',
      'treeColors',
    ],
  ],
  [
    'Looks, sound and speed',
    [
      'soldiers',
      'paintGlow',
      'drawnTanks',
      'soil',
      'oldTex',
      'shine',
      'tv',
      'flora',
      'bits',
      'weather',
      'faintUi',
      'glitchSnd',
      'callSigns',
      'style',
      'rich',
      'wrecks',
      'armyXp',
      'fastDraw',
      'dirt',
      'shell3d',
      'bangs',
      'softShot',
      'newGun',
      'tankSnd',
    ],
  ],
];
export function undoCount() {
  document.querySelectorAll('#undoG details').forEach((d: any) => {
    let n = 0;
    d.querySelectorAll('[data-set]').forEach((e: any) => {
      if (!!set[e.dataset.set] !== !!SET_DEF[e.dataset.set]) n++;
    });
    d.querySelector('i').textContent = n ? n + ' changed' : '';
  });
}

type Tab = 'ctl' | 'pic' | 'snd' | 'game' | 'dev';
function showTab(tab: Tab) {
  for (const b of document.querySelectorAll('#setTabs button') as any) b.setAttribute('aria-selected', String(b.dataset.tab === tab));
  for (const s of document.querySelectorAll('#setBody [data-pane]') as any) s.hidden = s.dataset.pane !== tab;
  $('devOpen').setAttribute('aria-pressed', String(tab === 'dev'));
  $('setBody').scrollTop = 0;
  if (tab === 'dev') drawLock();
}
/** the key above Tab: from the game straight to the dev tools, and back. Only once they are unlocked, or a slip of the finger stops a game */
export function devKey() {
  if (!devOpen()) return;
  if (state.apOn && !$('pGear').hidden && $('devOpen').getAttribute('aria-pressed') === 'true') return resumeGame();
  pauseGame('');
  if (!state.apOn || state.apOn === 'lob') return;
  menuSettings(true);
  showTab('dev');
}
/** the password, or the tools behind it */
export function drawLock() {
  const open = devOpen();
  $('devAsk').hidden = open;
  $('devIn').hidden = !open;
  $('devOpen').classList.toggle('open', open);
  if (!open) devOff();
}
function initTabs() {
  for (const b of document.querySelectorAll('#setTabs button') as any) b.addEventListener('click', () => showTab(b.dataset.tab));
  $('setTabs').addEventListener('keydown', (e: any) => {
    const l = [...$('setTabs').children] as HTMLElement[],
      d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!d) return;
    const b = l[(l.indexOf(e.target) + d + l.length) % l.length];
    b.focus();
    b.click();
  });
  // what is typed here is not for the tank, and Enter must not start a game behind the panel
  $('pGear').addEventListener('keydown', (e: any) => {
    if (e.key === 'Escape') escKey();
    else if (e.code === 'Backquote' && !e.repeat && e.target.id !== 'devPw' && e.target.tagName !== 'TEXTAREA') {
      e.preventDefault();
      devKey();
    }
    e.stopPropagation();
  });
  $('devOpen').addEventListener('click', () => {
    showTab('dev');
    if (!devOpen()) $('devPw').focus();
  });
  $('devAsk').addEventListener('submit', async (e: any) => {
    e.preventDefault();
    if ($('devGo').disabled) return;
    $('devGo').disabled = true;
    $('devMsg').textContent = '';
    const r = await unlockDev($('devPw').value);
    $('devGo').disabled = false;
    $('devPw').value = '';
    $('devMsg').textContent = r === 'ok' ? '' : r;
    drawLock();
    if (r !== 'ok') $('devPw').focus();
  });
  $('devLock').addEventListener('click', () => {
    lockDev();
    drawLock();
  });
  showTab('ctl');
  drawLock();
}

export function initSettingsPanel() {
  initTabs();
  // ---------- settings & dev tools ----------
  $('setReset').addEventListener('click', (e: any) => {
    const b = e.currentTarget;
    if (!b._arm) {
      b._arm = 1;
      b.textContent = 'Press again to reset';
      setTimeout(() => {
        b._arm = 0;
        b.textContent = 'Reset to defaults';
      }, 3000);
      return;
    }
    b._arm = 0;
    const tps = set.tps;
    keepPlaces(state.tanks, () => Object.assign(set, JSON.parse(JSON.stringify(SET_DEF))));
    saveSet();
    statLabels();
    if (state.P) renderStats();
    logEv('settingsReset', 1);
    document.querySelectorAll('[data-set]').forEach((el: any) => (el.checked = !!set[el.dataset.set]));
    tuneGuns();
    for (const [, m] of TM) dropTank(m);
    TM.clear();
    pcUi();
    undoCount();
    AF.on = false;
    AF.hold = 0;
    for (const [id, k] of [
      ['sTps', 'tps'],
      ['sFb', 'fireBtn'],
      ['sInv', 'invY'],
      ['sLs', 'leftSh'],
      ['sTk', 'tankKeys'],
      ['sTs', 'tankStick'],
      ['sRot', 'rot'],
      ['sAs', 'assist'],
      ['sShk', 'shake'],
      ['sSh', 'shadows'],
      ['sVhs', 'vhs'],
      ['sLog', 'log'],
      ['sAuto', 'autoSend'],
    ]) {
      const el = $(id);
      if (el) el.checked = !!set[k];
    }
    for (const [id, k] of [
      ['sVol', 'vol'],
      ['sEng', 'engVol'],
      ['sMus', 'music'],
      ['sAmb', 'ambient'],
      ...MIXER,
      ['sFov', 'fov'],
      ['sSens', 'sens'],
      ['sSensY', 'sensY'],
      ['sSensZ', 'sensZ'],
    ]) {
      const el = $(id);
      if (el) {
        el.value = set[k];
        el.dispatchEvent(new Event('input'));
      }
    }
    if (set.tps !== tps) setTps(set.tps);
    if (typeof applyShadows === 'function') applyShadows();
    b.textContent = 'Settings reset ✓';
    setTimeout(() => (b.textContent = 'Reset to defaults'), 2000);
    hud();
  });
  document.querySelectorAll('[data-set]').forEach((el: any) => {
    const k = el.dataset.set;
    el.checked = !!set[k];
    el.addEventListener('change', () => {
      if (k === 'softClimb' || k === 'hourClimb') keepPlaces(state.tanks, () => (set[k] = el.checked));
      else set[k] = el.checked;
      saveSet();
      logEv('set_' + k, +el.checked);
      if (k === 'shotRange') {
        statLabels();
        TP.pitch = null;
        if (state.P) renderStats();
      }
      if (
        k === 'pcUi' ||
        k === 'showAuto' ||
        k === 'evoHud' ||
        k === 'cleanHud' ||
        k === 'gunNote' ||
        k === 'autoKey' ||
        k === 'ptHint' ||
        k === 'upWheel' ||
        k === 'keepUps' ||
        k === 'tabUps'
      )
        pcUi();
      if (k === 'sharp') onResize();
      if (k === 'killFeed' && !set.killFeed) {
        $('kf').innerHTML = '';
        KF.list = [];
      }
      if (k === 'autoLatch' || k === 'autoKey') {
        AF.on = false;
        AF.hold = 0;
      }
      if (k === 'gunTune' || k === 'tpsGuns' || k === 'fairGuns' || k === 'softHome') {
        tuneGuns();
        CT.lay = null;
        CT.icons = {};
        for (const [, m] of TM) dropTank(m);
        TM.clear();
      }
      if ((k === 'evenUps' || k === 'meleeUps' || k === 'keepUps') && state.P) renderStats();
      if (
        k === 'bigMap' ||
        k === 'hugeMap' ||
        k === 'towns' ||
        k === 'wideMap' ||
        k === 'bigBase' ||
        k === 'rich' ||
        k === 'fine' ||
        k === 'style' ||
        k === 'oldTex' ||
        k === 'shine' ||
        k === 'steadyCam'
      )
        setTimeout(() => location.reload(), 350);
      if (k === 'events' && !set.events) HP.now = null;
      if (k === 'cosm') redressAll();
      if (k === 'treeColors' || k === 'drawnTanks') {
        CT.lay = null;
        CT.icons = {};
      }
      hud();
    });
  });
  {
    const se = $('sEng'),
      sv = $('sEngV'),
      show = () => (sv.textContent = Math.round(set.engVol * 100) + '%');
    se.value = set.engVol;
    show();
    se.addEventListener('input', () => {
      set.engVol = +se.value;
      show();
      saveSet();
    });
    se.addEventListener('change', () => {
      logEv('set_engVol', set.engVol);
      sfx.rev();
    });
  }
  $('sRot').checked = set.rot;
  $('sFov').value = set.fov;
  $('sFovV').textContent = set.fov + '°';
  $('sFov').addEventListener('input', (e: any) => {
    set.fov = +e.target.value;
    $('sFovV').textContent = set.fov + '°';
    saveSet();
  });
  $('sInv').checked = set.invY;
  $('sInv').addEventListener('change', (e: any) => {
    set.invY = e.target.checked;
    saveSet();
  });
  $('sLs').checked = set.leftSh;
  $('sLs').addEventListener('change', (e: any) => {
    set.leftSh = e.target.checked;
    saveSet();
  });
  $('sTk').checked = set.tankKeys;
  $('sTk').addEventListener('change', (e: any) => {
    set.tankKeys = e.target.checked;
    saveSet();
  });
  $('sTs').checked = set.tankStick;
  $('sTs').addEventListener('change', (e: any) => {
    set.tankStick = e.target.checked;
    saveSet();
  });
  const volShow = () => ($('sVolV').textContent = Math.round(set.vol * 100) + '%');
  $('sVol').value = set.vol;
  volShow();
  $('sVol').addEventListener('input', (e: any) => {
    setVol(+e.target.value);
    volShow();
    saveSet();
  });
  $('sMus').value = set.music;
  const musShow = () => ($('sMusV').textContent = Math.round(set.music * 100) + '%');
  musShow();
  $('sMus').addEventListener('input', (e: any) => {
    set.music = +e.target.value;
    musShow();
    saveSet();
  });
  $('sAmb').value = set.ambient;
  const ambShow = () => ($('sAmbV').textContent = Math.round(set.ambient * 100) + '%');
  ambShow();
  $('sAmb').addEventListener('input', (e: any) => {
    set.ambient = +e.target.value;
    ambShow();
    saveSet();
  });
  for (const [id, k, taste] of MIXER) {
    const el = $(id),
      show = () => ($(id + 'V').textContent = Math.round(set[k] * 100) + '%');
    el.value = set[k];
    show();
    el.addEventListener('input', () => {
      set[k] = +el.value;
      show();
      saveSet();
    });
    // (letting go, not while it moves: that would be a machine gun)
    el.addEventListener('change', taste);
  }
  $('setLearn').addEventListener('click', () => {
    learnAgain();
    if (!set.hints) $('setLearn').closest('section').querySelector('[data-set="hints"]').click();
    $('setLearn').textContent = 'They show in your next match';
    setTimeout(() => ($('setLearn').textContent = 'Show the hints again'), 2500);
  });
  $('mixBack').addEventListener('click', () => {
    for (const [id, k] of [['sVol', 'vol'], ['sMus', 'music'], ['sAmb', 'ambient'], ['sEng', 'engVol'], ...MIXER] as any) {
      $(id).value = SET_DEF[k];
      $(id).dispatchEvent(new Event('input'));
    }
  });
  $('sFb').checked = set.fireBtn;
  $('sFb').addEventListener('change', (e: any) => {
    set.fireBtn = e.target.checked;
    saveSet();
    hud();
  });
  $('sShk').checked = set.shake;
  $('sShk').addEventListener('change', (e: any) => {
    set.shake = e.target.checked;
    saveSet();
  });
  for (const [id, k] of [
    ['sSens', 'sens'],
    ['sSensY', 'sensY'],
    ['sSensZ', 'sensZ'],
  ]) {
    const show = () => ($(id + 'V').textContent = (+set[k]).toFixed(2));
    $(id).value = set[k];
    show();
    $(id).addEventListener('input', (e: any) => {
      set[k] = +e.target.value;
      show();
      saveSet();
    });
  }
  $('sTps').checked = set.tps;
  $('sTps').addEventListener('change', (e: any) => setTps(e.target.checked));
  $('sAs').checked = set.assist;
  $('sAs').addEventListener('change', (e: any) => {
    set.assist = e.target.checked;
    saveSet();
  });
  $('sSh').checked = set.shadows;
  $('sRot').addEventListener('change', (e: any) => {
    set.rot = e.target.checked;
    logEv('rotCam', +set.rot);
    saveSet();
    if (!set.rot) freeMouse();
    hud();
  });
  $('sSh').addEventListener('change', (e: any) => {
    set.shadows = e.target.checked;
    saveSet();
    applyShadows();
    logEv('shadows', +set.shadows);
  });
  $('sVhs').checked = set.vhs;
  $('veil').hidden = !set.vhs;
  $('sVhs').addEventListener('change', (e: any) => {
    set.vhs = e.target.checked;
    $('veil').hidden = !set.vhs;
    saveSet();
    logEv('vhs', +set.vhs);
    onResize();
  });
  $('sLog').checked = set.log;
  $('sLog').addEventListener('change', (e: any) => {
    set.log = e.target.checked;
    saveSet();
    if (!set.log) flushLog();
  });
  {
    const G = $('undoG'),
      left = new Set([...document.querySelectorAll('#undoSrc [data-set]')].map((e: any) => e.dataset.set));
    const add = (t, ks?) => {
      const d = document.createElement('details');
      d.className = 'ug';
      d.innerHTML = '<summary>' + t + '<i></i></summary>';
      let n = 0;
      for (const k of ks) {
        const e = document.querySelector('#undoSrc [data-set="' + k + '"]');
        if (!e) continue;
        d.appendChild(e.closest('label'));
        left.delete(k);
        n++;
      }
      if (n) G.appendChild(d);
    };
    for (const [t, ks] of UNDO) add(t, ks);
    if (left.size) add('Other', [...left]);
    G.addEventListener('change', () => setTimeout(undoCount, 0));
    undoCount();
  }
  $('newsL').innerHTML = NEWS.map(
    n => '<b>v' + n[0] + ' · ' + n[1] + '</b><ul>' + n[2].map(x => '<li>' + x + '</li>').join('') + '</ul>',
  ).join('');
}
