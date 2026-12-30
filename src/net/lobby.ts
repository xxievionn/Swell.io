import {BR, RO} from '../core/royale';
import {FLAGS, WAR, isOut, teamsOf} from '../core/war';
import {adoptWar, allOut} from '../sim/war';
import {adoptRoyale, note, seatTaken} from '../sim/royale';
import {me} from '../game/account';
import {hooks} from '../sim/hooks';
import {adoptCrowd, fodder, nextBot} from '../sim/crowd';
import {adoptRivals} from '../sim/rivals';
import {pres} from '../sim/prestige';
import {career} from '../game/deeds';
// Opening, joining, running and leaving a private lobby.
import {adoptHappening} from '../sim/happenings';
import {claimLoot} from '../world/outposts';
import {NBOT} from '../data/world';
import {TOWNS, hyp, rnd} from '../core/math';
import {mkBot} from '../sim/tanks';
import {MAX_PLAYERS, PARTIES, PARTY_MAX, PROTO, P_NID, SEAT, net, others, pal, type Player} from './core';
import {claudeRoom, openRoom} from './claudeRoom';
import {openDirect, type DirectTransport} from './direct';
import {showShot} from './events';
import {hangSign} from './open';
import type {Way} from '../data/modes';
import {adoptLive} from '../world/live';
import {lakes} from '../world/land';
import {adoptWorld, releaseWorld, shownTime} from './puppets';
import {buildPacket, numberWorld, readPacket, resetSync} from './sync';
import {LobbyError, type Handlers, type Info, type Transport} from './transport';
import {cover, leaveThen} from '../ui/loading';
import {PLAIN, cleanLook, dressBot, dressMe, dressTank, isPlain, myLook, packLook} from '../data/cosmetics';
import {$, freeMouse} from '../core/dom';
import {SET_DEF, set} from '../core/settings';
import {state} from '../core/state';
import {VER} from '../core/version';
import {logEv} from '../dev/log';
import {hud} from '../ui/hud';
import {flashOSD} from '../ui/overlay';
import {menuWorld} from '../game/save';
import {newWorld, startGame} from '../game/session';
import {update} from '../sim/update';
import {tuneGuns} from '../data/guns';
import {maxHp, statLabels} from '../data/stats';
import {ctClose} from '../ui/tree';

/** what the lobby screen shows */
export const lobby = {
  /** can anybody see it on the title screen and join? The host decides */
  open: true,
  phase: 'off' as 'off' | 'busy' | 'wait' | 'game', // wait = in the lobby, not started yet
  note: '',
  changed: () => {},
};
const LETTERS = 'BCDFGHJKMNPQRSTVWXYZ'; // no I, L or O (they read like 1 and 0), and no vowels, so codes never spell a word
export const newCode = () => Array.from({length: 5}, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');
export const cleanCode = (s: string) =>
  s
    .toUpperCase()
    .replace(/[^A-Z]/g, '')
    .slice(0, 5);

// Settings that change the rules or the map. In a lobby everyone plays with the standard ones; your own come back afterwards.
export const RULES =
  'shots3d trueAim trueShot fullArc lob flatLob bigHit smallShots splash splashBig blastFade softFall jump rocketJump cutChute pullChute calmClaws fallHurt splashXp splashZap splashAll shellClash teamBases trunkHits homeSold shotRange gunTune tpsGuns meleeUps fairGuns softHome arcBack luckyBounce noCamp fodder diepTiers fastXp botFair botRoles fair bigSold sprint zAxis climbBase rampEnd tallBase bridgeSink evenUps outposts events moreEvents landEvents finds variety wild armyXp roads hills convoys takePosts raids airlift garrison fortPlan gunship shipEscape softBush smallGrass woods lvl100 softClimb hourClimb crateAim botPace baseXp cityPosts junk oldHomes bigRavines ravWalls breakBridges baseStart rivals trueWave keepPres presLobby presPower presPoints toughPosts prestige farRaids nerve guardXp hotSpots stormPace slowStorm wildEdges'.split(
    ' ',
  );
let mine: Record<string, any> | null = null;
export const ownSettings = () => (mine ? {...set, ...mine} : set);
function standardRules(on: boolean) {
  if (on && !mine) {
    mine = {};
    for (const k of RULES) ((mine[k] = set[k]), (set[k] = SET_DEF[k]));
  } else if (!on && mine) {
    Object.assign(set, mine);
    mine = null;
  } else return;
  tuneGuns();
  statLabels();
}

let rev = 0,
  hostInfo: Info | null = null,
  myName = 'You',
  hostSeen = 0,
  electing = false,
  session = 0;
const seats = new Map<string, number>(); // host: who sits where
/** the party you would like to be in, 0: on your own. The host says yes if there is room */
let wish = 0;
/** a friend's link can lead straight into their party: which lobby, which party */
export const invited = {code: '', party: 0};
/** Parties are chosen in the waiting area and stay as they are while a match runs. Whoever comes later is put into theirs with the seat */
export function joinParty(n: number) {
  if (!net.on || !RO.warm) return;
  wish = n;
  if (net.host) sortParties();
  tellInfo();
  lobby.changed();
}
/** Red vs Blue and Four-Way War: the team you would like, 0: whichever needs you. Chosen in the waiting area like a party */
let wishSide = 0;
export const sideWish = () => wishSide;
export function joinSide(n: number) {
  if (!net.on || !RO.warm) return;
  wishSide = n;
  if (net.host) sortSides();
  tellInfo();
  lobby.changed();
}
const cleanSide = (n: any): number => (Number.isInteger(n) && n >= 1 && n <= teamsOf(net.war) ? n : 0);
/** host: who is in which team. What somebody asked for they get, bots fill up all teams anyway. The others are spread evenly, a
 *  party stays together. `only`: just this seat. True if something changed */
function sortSides(only = -1): boolean {
  const old = net.side.join(''),
    want = new Map<number, number>([[net.idx, cleanSide(wishSide)]]);
  for (const p of net.players.values()) if (seats.has(p.peer)) want.set(seats.get(p.peer)!, cleanSide(p.info.x));
  if (only < 0 && !RO.warm && net.on) return false;
  for (let i = 0; i < MAX_PLAYERS; i++) if (!net.war || !want.has(i) || (only < 0 && !want.get(i))) net.side[i] = 0;
  if (net.war)
    for (const [i, n] of [...want].sort((a, b) => +!a[1] - +!b[1] || a[0] - b[0])) {
      if (only >= 0 && i !== only) continue;
      // (whoever comes into a match goes where people still come back)
      const open = [1, 2, 3, 4].slice(0, teamsOf(net.war)).filter(t => !isOut(t)),
        size = (t: number) => net.side.reduce((a, q) => a + +(q === t), 0),
        pal = net.party[i] ? net.side.find((q, j) => q && !isOut(q) && j !== i && net.party[j] === net.party[i]) : 0;
      net.side[i] = (isOut(n) ? 0 : n) || pal || open.reduce((a, t) => (size(t) < size(a) ? t : a));
    }
  return net.side.join('') !== old;
}
/** how many are in this party */
export const partySize = (n: number) => net.party.reduce((a, q) => a + +(q === n), 0);
const cleanParty = (n: any): number => (Number.isInteger(n) && n >= 1 && n <= PARTIES ? n : 0);
/** host: gives everybody the party they asked for, where there is room. `only`: just this seat. True if something changed */
function sortParties(only = -1): boolean {
  const old = net.party.join(''),
    want = new Map<number, number>([[net.idx, wish]]);
  for (const p of net.players.values()) if (seats.has(p.peer)) want.set(seats.get(p.peer)!, cleanParty(p.info.q));
  for (let i = 0; i < MAX_PLAYERS; i++) if (!want.has(i)) net.party[i] = 0; // that seat is free
  for (const [i, n] of want)
    if ((only < 0 ? RO.warm || !net.on : i === only) && net.party[i] !== n && (!n || partySize(n) < PARTY_MAX)) net.party[i] = n;
  return net.party.join('') !== old;
}

const acctOn = () => set.keepPres !== false;
function tellInfo() {
  if (!net.t) return;
  const i: Info = {r: ++rev, p: PROTO, v: VER, n: myName};
  if (!isPlain(myLook())) i.k = packLook(myLook());
  if (me.pres && acctOn()) i.a = me.pres; // the rank, to show off
  if (me.wins) i.b = me.wins; // battle royales: how many bots shoot badly depends on it
  i.c = career(); // and the career rank
  if (wish) i.q = wish;
  if (wishSide) i.x = wishSide;
  if (net.on) i.w = net.idx; // the seat we'd like to keep if the host changes
  if (net.host)
    i.h = {
      g: net.gen,
      st: lobby.phase === 'game' ? 'game' : 'wait',
      m: net.mode,
      br: net.royale,
      rb: net.war,
      sd: net.side.join(''),
      wu: RO.warm ? 1 : 0, // still in the waiting area
      mt: net.match,
      ra: Math.floor(RO.on ? RO.age : WAR.on ? WAR.age : 0), // how old the match is, for whoever comes now
      bt: Math.round(net.began / 1000), // when it was started
      ov: (RO.on && RO.over) || (WAR.on && WAR.over) ? 1 : 0,
      s: net.seed,
      ck: net.map,
      sp: net.spot,
      pl: Object.fromEntries(seats),
      pa: net.party.join(''),
      hs: net.idx,
      o: lobby.open ? 1 : 0,
    };
  net.t.setInfo(i);
}
/** the look changed in the garage: tell everyone */
export const tellLook = tellInfo;
hooks.tell = tellInfo;
function playerFor(peer: string): Player {
  let p = net.players.get(peer);
  if (!p) {
    p = {
      peer,
      idx: -1,
      name: 'Player',
      info: {},
      look: PLAIN,
      tank: null,
      life: -1,
      kills: 0,
      deaths: 0,
      xp: 0,
      lvl: 1,
      cls: 'basic',
      dead: true,
      seen: performance.now(),
      off: null,
      jit: 20,
      delay: 130,
      want: null,
      acked: null,
      shot: null,
    };
    net.players.set(peer, p);
  }
  return p;
}
function dropPlayer(peer: string, say = true) {
  const p = net.players.get(peer);
  if (!p) return;
  if (p.tank) p.tank.dead = true;
  net.players.delete(peer);
  net.t?.forget(peer);
  net.later = net.later.filter(l => l.p !== p);
  if (p.idx >= 0 && say && net.on) flashOSD(p.name.toUpperCase() + ' LEFT', '#d8cfae');
  if (net.host && seats.delete(peer)) {
    sortParties();
    sortSides();
    tellInfo();
  }
}

/** host: a seat for everyone who is here with the same version and doesn't have one yet */
/** A battle royale that is under way: until when may somebody who only comes now still play it? In a public lobby not at all (Spencer, 2026-12-28), they
 *  watch and play the next round. Friends in a private one have a few minutes (BR.joinUntil). While everybody still chooses where to land, `age` is 0 */
const tooLate = (age: number) => age >= (lobby.open ? 1 : BR.joinUntil);
/** host: whoever joins now watches until the next round */
const watchOnly = () => net.on && RO.on && !RO.warm && (RO.over || tooLate(RO.age));
function seatAll() {
  let any = false;
  for (const p of net.players.values()) {
    if (p.info.v !== VER || p.info.p !== PROTO || p.info.h || seats.has(p.peer)) continue;
    const used = new Set([net.idx, ...seats.values()]);
    const wish = p.info.w,
      order = [...Array(MAX_PLAYERS).keys()];
    if (order.includes(wish)) order.unshift(wish);
    for (const i of order)
      if (!used.has(i)) {
        seats.set(p.peer, i);
        p.idx = i;
        const out = watchOnly();
        // (nobody waits for the tank of somebody who only watches)
        p.sat = !net.on ? 0 : out ? -99 : RO.age;
        sortParties(i);
        sortSides(i);
        if (net.on && !out) seatTaken();
        any = true;
        if (net.on) flashOSD(p.name.toUpperCase() + ' JOINED', SEAT[i]);
        break;
      }
  }
  dressSeats();
  if (sortParties()) any = true;
  if (sortSides()) any = true;
  if (any) tellInfo();
}
/** seats can change after a dropout: numbers and colours follow */
function dressSeats() {
  if (!net.on) return;
  if (state.P) state.P.nid = P_NID + net.idx;
  dressMe();
  for (const p of others())
    if (p.tank) {
      p.tank.nid = P_NID + p.idx;
      dressTank(p.tank, p.look);
    }
}

/** the looks switch in Settings: repaint every tank that has one */
export function redressAll() {
  dressMe();
  for (const p of net.players.values()) if (p.tank) dressTank(p.tank, p.look);
  for (const t of state.tanks) if (t.sk) dressBot(t);
}
const passed = new Map<string, number>();
/** Host of direct links: everything one guest says to the others goes through here, and with 16 players that is a lot to send. Whoever is far
 *  away hears of somebody less often. Nothing gets lost: damage and kills are repeated until they are confirmed */
function spare(from: string, to: string): boolean {
  if (net.players.size < 6) return false;
  const a = net.players.get(from)?.tank,
    b = net.players.get(to)?.tank,
    k = from + to,
    n = (passed.get(k) ?? 0) + 1;
  passed.set(k, n);
  if (!a || !b) return false;
  const d = hyp(a.x - b.x, a.y - b.y);
  return n % (b.dead ? 2 : d < (RO.warm ? 1200 : 2600) ? 1 : d < 6000 ? 2 : 4) !== 0;
}
const handlers = (s: number): Handlers => ({
  info(peer, info) {
    if (s !== session || !info || typeof info !== 'object') return;
    const p = playerFor(peer);
    if (p.info.r > info.r) return; // old news arriving late
    p.info = info;
    const lk = cleanLook(info.k);
    if (packLook(lk).join() !== packLook(p.look).join()) {
      p.look = lk;
      if (p.tank) dressTank(p.tank, lk);
    }
    p.wins = Number.isInteger(info.b) && info.b > 0 ? info.b : 0;
    p.rank = Number.isInteger(info.a) && info.a > 0 ? Math.min(60000, info.a) : 0;
    p.career = Number.isInteger(info.c) ? Math.max(1, Math.min(100, info.c)) : 1;
    p.name = String(info.n || 'Player').slice(0, 14);
    p.seen = performance.now();
    if (p.tank) p.tank.name = p.name;
    if (info.h) hearHost(peer, info);
    else if (peer === net.hostPeer && !net.host) void newHost(); // the host stepped down
    if (net.host) seatAll();
    else if (p.idx < 0 && typeof hostInfo?.h?.pl?.[peer] === 'number') p.idx = hostInfo.h.pl[peer]; // back after we lost sight of them: same seat
    lobby.changed();
  },
  data(peer, bytes) {
    if (s !== session || !net.on) return;
    const p = net.players.get(peer);
    if (!p || p.idx < 0) return;
    net.down += bytes.length;
    if (peer === net.hostPeer) hostSeen = performance.now();
    try {
      readPacket(p, bytes);
    } catch (e) {
      if (!(e instanceof RangeError)) throw e; // a damaged packet is simply skipped
    }
  },
  leave(peer) {
    if (s !== session) return;
    const was = net.players.get(peer);
    dropPlayer(peer);
    lobby.changed();
    if (was && peer === net.hostPeer) void newHost();
  },
  lost(why) {
    if (s !== session) return;
    if (why === 'host') void newHost();
    else void leaveLobby(why);
  },
});

/** the host's word on seats, mode, map and whether the game has begun */
function hearHost(peer: string, info: Info) {
  const h = info.h;
  if (net.host && lobby.phase !== 'off') {
    // two hosts can only happen after a dropout: the later one wins
    if (h.g > net.gen || (h.g === net.gen && h.hs < net.idx)) {
      net.host = false;
      seats.clear();
      if (net.on) releaseWorld();
      tellInfo();
    } else return;
  }
  if (net.hostPeer && net.hostPeer !== peer && (h.g < net.gen || (h.g === net.gen && h.hs > (net.players.get(net.hostPeer)?.idx ?? 99))))
    return;
  hostInfo = info;
  net.hostPeer = peer;
  net.gen = h.g;
  net.mode = h.m === 'team' ? 'team' : 'ffa';
  net.royale = royaleIn(h.br);
  net.war = teamsIn(h.rb);
  net.side = Array.from({length: MAX_PLAYERS}, (_, i) => cleanSide(Number(String(h.sd ?? '')[i])));
  net.party = Array.from({length: MAX_PLAYERS}, (_, i) => cleanParty(Number(String(h.pa ?? '')[i])));
  net.began = (Number(h.bt) || 0) * 1000;
  lobby.open = !!h.o; // (whoever takes over as host keeps it the way it was)
  if (h.s) net.seed = h.s; // kept from the start, in case we have to take over before the game begins
  hostSeen = performance.now();
  const at = h.pl?.[net.t?.me ?? ''];
  if (typeof at === 'number') net.idx = at;
  playerFor(peer).idx = typeof h.hs === 'number' ? h.hs : 0;
  for (const p of net.players.values()) if (p.peer !== peer) p.idx = typeof h.pl?.[p.peer] === 'number' ? h.pl[p.peer] : -1;
  dressSeats();
  // on to the waiting area, or from there into the match
  const next = Number.isInteger(h.mt) ? h.mt : 0;
  if (h.st === 'game' && typeof at === 'number' && (lobby.phase === 'wait' || (net.on && next !== net.match))) {
    net.spot = Array.isArray(h.sp) ? h.sp : null;
    const again = net.on;
    net.match = next;
    begin(again ? 0 : Number(h.ra) || 0, !!h.ov, !!h.wu);
  }
}

// ---------- getting in ----------
async function connect(code: string, asHost: boolean): Promise<Transport> {
  const room = await claudeRoom(),
    h = handlers(session);
  if (room) return openRoom(room, code, h);
  if (window.claude?.use)
    throw new LobbyError("This page can't open lobbies for you. You need to be signed in to Claude and invited to this page.");
  const t = await openDirect(code, asHost, h);
  t.spare = spare;
  return t;
}
function reset(name: string) {
  session++;
  Object.assign(net, {
    on: false,
    host: true,
    idx: 0,
    gen: 0,
    match: 0,
    seed: 0,
    spot: null,
    hostPeer: '',
    kills: 0,
    deaths: 0,
    life: 0,
    evs: [],
    evSeq: 0,
    shots: [],
    shotSeq: 0,
    later: [],
    up: 0,
    down: 0,
  });
  net.players.clear();
  passed.clear();
  net.party.fill(0);
  net.side.fill(0);
  net.war = 0;
  wishSide = 0;
  net.hurt.clear();
  net.gone.clear();
  seats.clear();
  hostInfo = null;
  electing = false;
  myName = name;
  lobby.note = '';
}
/** everyone in a lobby needs the same island */
function wrongIsland(): boolean {
  if (TOWNS) return false;
  lobby.note =
    'Lobbies are played on the huge island with the big base. In Settings, under Undo any change, Map and base, turn on all the island and base switches.';
  lobby.changed();
  return true;
}
export async function createLobby(name: string, way: Way = 'br', open = wantOpen()) {
  if (wrongIsland()) return;
  reset(name);
  wish = 0;
  const s = session;
  lobby.phase = 'busy';
  net.code = newCode();
  apply(way); // (the host can choose another in the waiting area)
  net.match = 0;
  lobby.open = open;
  keepOpen(open);
  lobby.changed();
  try {
    const t = await connect(net.code, true);
    if (s !== session) return t.close();
    net.t = t;
    net.host = true;
    net.seed = 1 + Math.floor(Math.random() * 2 ** 31);
    // straight into the waiting area. Whoever joins comes there too, until the host starts the match
    begin(0, false, true);
    tellInfo();
    logEv('lobby', 'create');
  } catch (e) {
    if (s === session)
      failed(e); // (you may have gone back in the meantime)
    else return;
  }
  lobby.changed();
}
export async function joinLobby(name: string, code: string) {
  if (wrongIsland()) return;
  code = cleanCode(code);
  if (code.length !== 5) {
    lobby.note = 'Codes are 5 letters long.';
    lobby.changed();
    return;
  }
  reset(name);
  wish = invited.code === code ? invited.party : 0;
  const s = session;
  lobby.phase = 'busy';
  net.code = code;
  net.host = false;
  lobby.changed();
  try {
    const t = await connect(code, false);
    if (s !== session) return t.close();
    net.t = t;
    tellInfo();
    // wait for the host to say hello and give us a seat
    const t0 = performance.now();
    for (;;) {
      t.poll();
      const h = hostInfo as Info | null;
      if (h) {
        if (h.v !== VER || h.p !== PROTO)
          throw new LobbyError(`The host is playing v${h.v} and you have v${VER}. Reload the page so you both have the newest one.`);
        if (typeof h.h.pl?.[t.me] === 'number') break;
        if (Object.keys(h.h.pl ?? {}).length >= MAX_PLAYERS - 1) throw new LobbyError('That lobby is full.');
      }
      if (performance.now() - t0 > (net.players.size ? 12000 : 7000))
        throw new LobbyError(
          h ? "The host didn't answer. Try again." : 'No lobby with that code. Check the letters, or ask for a new one.',
        );
      await new Promise(r => setTimeout(r, 120));
      if (s !== session) return;
    }
    if (lobby.phase === 'busy') lobby.phase = 'wait';
    logEv('lobby', 'join');
    const h = (hostInfo as unknown as Info).h;
    if (h.st === 'game') hearHost(net.hostPeer, hostInfo as unknown as Info);
  } catch (e) {
    if (s === session)
      failed(e); // (you may have gone back in the meantime)
    else return;
  }
  lobby.changed();
}
function failed(e: unknown) {
  const t = net.t;
  net.t = null;
  t?.close();
  session++;
  net.host = true;
  net.players.clear();
  net.on = RO.warm = false;
  lobby.phase = 'off';
  lobby.note = e instanceof LobbyError ? e.message : 'Something went wrong opening the lobby. Try again.';
  if (!(e instanceof LobbyError)) console.error(e);
}
/** host: open to everybody, or only with the code */
export function setOpen(on: boolean) {
  if (!net.host || lobby.phase === 'off') return;
  lobby.open = on;
  keepOpen(on);
  tellInfo();
  lobby.changed();
}
const keepOpen = (on: boolean) => {
  try {
    localStorage.setItem('swell.open', on ? '1' : '0');
  } catch {}
};
/** open to everybody or only with the code: as you had it last time */
export const wantOpen = () => {
  try {
    return localStorage.getItem('swell.open') !== '0';
  } catch {
    return true;
  }
};
/** which of the modes with teams a host says it is (KIND in core/war.ts) */
export const teamsIn = (n: any): typeof net.war => (n === 4 || n === FLAGS ? n : n ? 2 : 0);
/** and which battle royale: 0 none, 1 the usual one, 2 Blitz Royale */
export const royaleIn = (n: any): typeof net.royale => (n === 2 ? 2 : n ? 1 : 0);
/** the way of playing (data/modes.ts) that belongs to these rules, and `apply`: the other way round */
export const wayOf = (mode = net.mode, royale = net.royale, war = net.war): Way =>
  war ? (war === FLAGS ? 'ctf' : war === 4 ? 'four' : 'rvb') : royale ? (mode === 'team' ? 'squad' : royale === 2 ? 'blitz' : 'br') : mode;
function apply(m: Way) {
  net.royale = m === 'blitz' ? 2 : m === 'br' || m === 'squad' ? 1 : 0;
  net.war = m === 'ctf' ? FLAGS : m === 'four' ? 4 : m === 'rvb' ? 2 : 0;
  net.mode = m === 'team' || m === 'squad' ? 'team' : 'ffa';
}
export function setMode(m: Way) {
  if (!net.host || !RO.warm) return;
  apply(m);
  sortSides();
  tellInfo();
  lobby.changed();
}

/** a short number that is the same on two machines only if they built the same map */
export function mapPrint(): number {
  let h = 7;
  const add = (v: number) => (h = (Math.imul(h, 31) + Math.round(v)) | 0);
  for (const o of state.obs) (add(o.x), add(o.y), add(o.r));
  for (const w of state.walls) (add(w.ax), add(w.ay), add(w.bx), add(w.by));
  for (const v of state.rav) for (const b of v.br) (add(b.x), add(b.y), add(b.len));
  for (const l of lakes) (add(l.x), add(l.y), add(l.R), add(l.z / 2));
  return h;
}

// ---------- playing ----------
/** host only: out of the waiting area and into the match, everyone in the lobby. The island stays the same */
export function startLobby() {
  if (!net.host || !net.on || !RO.warm) return;
  net.match++;
  begin();
  tellInfo();
}
/** host: the match is decided, back to the waiting area, on a new island */
export function backToWait() {
  if (!net.host || !net.on || RO.warm) return;
  net.seed = 1 + Math.floor(Math.random() * 2 ** 31);
  net.match++;
  begin(0, false, true);
  sortParties();
  tellInfo();
}
/** `age`: the match has been going on for so many seconds. `over`: it is decided already. `warm`: only the waiting area */
function begin(age = 0, over = false, warm = false) {
  cover(
    warm
      ? 'wait'
      : net.war
        ? net.war === FLAGS
          ? 'ctf'
          : net.war === 4
            ? 'four'
            : 'war'
        : net.royale
          ? net.royale === 2
            ? 'blitz'
            : age
              ? 'late'
              : 'royale'
          : 'lobby',
  );
  const again = net.on;
  lobby.phase = 'game';
  net.on = true;
  standardRules(true);
  resetSync();
  if (again) {
    // nothing of the match before may reach into this one
    Object.assign(net, {evs: [], shots: [], later: [], kills: 0, deaths: 0});
    net.hurt.clear();
    net.gone.clear();
    for (const p of net.players.values()) Object.assign(p, {tank: null, life: -1, dead: true, sat: 0, kills: 0, deaths: 0, xp: 0, lvl: 1});
    state.apOn = state.paused = false;
  }
  if (net.host) net.began = Date.now();
  state.P = null;
  RO.want = !!net.royale || warm;
  RO.blitz = net.royale === 2;
  WAR.want = warm ? 0 : net.war;
  WAR.mine = net.side[net.idx] || 1;
  RO.warm = warm;
  newWorld(net.seed, net.host);
  if (net.royale && !net.host && !warm) {
    RO.age = age;
    RO.late = over || tooLate(age);
    RO.choosing = !RO.late && !age; // (whoever comes later chooses for themselves)
  }
  if (WAR.on && !net.host) WAR.age = age;
  const ck = mapPrint();
  if (net.host) net.map = ck;
  else if (hostInfo?.h?.ck && hostInfo.h.ck !== ck) {
    // should never happen; if it does, say so instead of letting people wonder why shots go through walls
    logEv('lobby', 'map differs');
    flashOSD('YOUR MAP DIFFERS FROM THE HOST’S', '#ff9a5a');
  }
  if (net.host && !net.royale && !net.war && !warm) {
    state.tanks = state.tanks.filter((t: any) => t.lvl < 20);
    while (state.tanks.length < NBOT) {
      const n = fodder() ? nextBot(1) : null,
        t = mkBot(n?.lvl ?? Math.floor(rnd(1, 16)));
      if (n) t.rec = n.rec;
      state.tanks.push(t);
    }
  }
  if (net.host) numberWorld();
  startGame();
  if (net.host) net.spot = [Math.round(state.P.x), Math.round(state.P.y)];
  lobby.changed();
  logEv('lobby', 'start');
}
/** host: the battle royale is decided, straight on to the next one, on a new island */
export function nextMatch() {
  if (!net.host || !net.on || !((net.royale && RO.over) || (net.war && (WAR.over || allOut())))) return;
  net.seed = 1 + Math.floor(Math.random() * 2 ** 31);
  net.match++;
  begin();
  tellInfo();
}
export async function leaveLobby(why = '') {
  const t = net.t,
    was = net.on;
  if (was && net.royale && !RO.warm) note(); // (your party may still be playing)
  session++;
  net.on = false;
  net.host = true;
  net.t = null;
  net.players.clear();
  net.later = [];
  RO.warm = false;
  lobby.phase = 'off';
  lobby.note = why;
  t?.close();
  hangSign(null);
  const home = () => {
    standardRules(false);
    // back to the menu with a fresh world of your own
    state.P = null;
    state.paused = false;
    state.apOn = false;
    ctClose();
    menuWorld();
    $('over').hidden = true;
    $('pauseOv').hidden = true;
    $('start').hidden = false;
    freeMouse();
    hud();
  };
  // (the loading screen first: building that world takes a moment, and the game stood still)
  if (was) leaveThen('menu', home);
  else standardRules(false);
  lobby.changed();
}
/** the host left: the lowest seat still here takes over, everyone else follows */
async function newHost() {
  if (net.host || electing || !net.t) return;
  electing = true;
  const s = session,
    t = net.t as Transport | DirectTransport,
    old = net.hostPeer,
    // everyone may have gone quiet together (on direct links it all passes through the host), so compare with the latest word from anyone
    heard = Math.max(...others().map(p => p.seen), 0),
    left = others().filter(p => p.peer !== old && heard - p.seen < 5000),
    me = left.every(p => p.idx > net.idx);
  const o = net.players.get(old);
  if (o && !o.info.h) {
    // still here, just not hosting (left the game and came back): needs a fresh seat
    if (o.tank) o.tank.dead = true;
    Object.assign(o, {tank: null, life: -1, idx: -1, want: null, acked: null, shot: null});
  } else if (o) dropPlayer(old);
  net.hostPeer = '';
  try {
    if (me) {
      if ('takeOver' in t) await t.takeOver();
      if (s !== session) return;
      net.gen++;
      net.host = true;
      net.seed ||= 1 + Math.floor(Math.random() * 2 ** 31);
      seats.clear();
      for (const p of left) seats.set(p.peer, p.idx);
      if (net.on) {
        adoptWorld();
        adoptLive();
        adoptRivals();
        adoptCrowd();
        claimLoot();
        adoptHappening();
        adoptRoyale();
        adoptWar();
        numberWorld();
        flashOSD(RO.warm ? 'YOU ARE THE HOST NOW · YOU START THE MATCH' : 'YOU ARE THE HOST NOW', '#f2b134');
      }
      seatAll();
      tellInfo();
    } else if ('follow' in t) {
      await t.follow();
      if (s !== session) return;
      tellInfo();
    }
    hostSeen = performance.now();
  } catch (e) {
    if (s === session) void leaveLobby(e instanceof LobbyError ? e.message : 'The host left and the lobby closed.');
  } finally {
    electing = false;
    lobby.changed();
  }
}

// ---------- every frame ----------
let sentAt = 0,
  cutAt = 0,
  tickAt = 0;
let signAt = 0;
/** host: keep the sign on the title screens up to date, or take it down */
export function signTick() {
  if (performance.now() < signAt) return;
  signAt = performance.now() + 1000;
  const on = lobby.phase === 'game' && !RO.warm;
  hangSign(
    net.t && net.host && lobby.open && !electing && (lobby.phase === 'wait' || lobby.phase === 'game')
      ? {
          code: net.code,
          gen: net.gen,
          name: myName,
          n: 1 + seats.size,
          mode: wayOf(),
          on,
          age: on ? Math.max(0, Math.round((Date.now() - net.began) / 1000)) : 0,
          late: watchOnly(),
          left: on && RO.on && !RO.over && !RO.choosing ? RO.left : 0,
          v: VER,
        }
      : null,
  );
}
export function netTick() {
  const t = net.t;
  if (!t) return;
  t.poll();
  const now = performance.now(),
    gap = now - tickAt;
  tickAt = now;
  if (gap > 1500 && gap < 1e8) {
    // this machine was asleep, not everyone else
    hostSeen += gap;
    for (const p of net.players.values()) p.seen += gap;
  }
  if (!t.linked()) {
    // our own connection is out: nobody has left, we just can't hear them
    if (!cutAt) cutAt = now;
    if (now - cutAt > 20000) return void leaveLobby('The lobby connection was lost.');
    hostSeen = now;
    for (const p of net.players.values()) p.seen = Math.max(p.seen, now - 3000);
  } else cutAt = 0;
  if (!net.on) return;
  // shells fired elsewhere appear when their moment comes
  if (net.later.length) {
    const keep = [];
    for (const l of net.later) {
      const d = shownTime(l.p) - l.at;
      if (d < 0) keep.push(l);
      else if (d < 600) showShot(l.s, l.p.idx);
    }
    net.later = keep;
  }
  if (now - sentAt >= 48) {
    sentAt = now - sentAt > 200 ? now : sentAt + 50;
    const b = buildPacket(t.room());
    net.up += b.length;
    t.send(b);
  }
  // someone who has gone completely quiet has dropped out
  for (const p of [...net.players.values()])
    if (now - p.seen > 12000) {
      const host = p.peer === net.hostPeer;
      dropPlayer(p.peer);
      if (host) void newHost();
      lobby.changed();
    }
  if (!net.host && !electing && net.hostPeer && now - hostSeen > 7000) void newHost();
}
/** browsers stop drawing hidden pages. A lobby has to keep going, so a small timer that isn't slowed down keeps time instead. */
export function keepAwake() {
  // closing the tab: say goodbye so the others don't have to wait and wonder
  addEventListener('pagehide', () => {
    net.t?.close();
    hangSign(null);
  });
  addEventListener('pageshow', e => e.persisted && net.t && void leaveLobby('You left the page, so you left the lobby.'));
  let last = performance.now();
  try {
    const w = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),40)'], {type: 'text/javascript'})));
    w.onmessage = () => {
      const n = performance.now(),
        dt = (n - last) / 1000;
      last = n;
      if (!net.t || !document.hidden) return;
      if (net.on) {
        let left = Math.min(0.25, dt);
        while (left > 0.001) {
          update(Math.min(0.04, left));
          left -= 0.04;
        }
      }
      netTick();
      // (the timer that does this otherwise runs once a minute in a hidden page)
      signTick();
    };
  } catch {}
}
/** for the player list: you and everyone else, best first */
export function standings() {
  const P = state.P,
    l = [
      {
        me: true,
        idx: net.idx,
        party: net.party[net.idx],
        pal: true,
        hp: P && !P.dead ? P.hp / maxHp(P) : 0,
        name: myName,
        lvl: P ? P.lvl : 1,
        xp: P ? P.xp : 0,
        kills: net.kills,
        deaths: net.deaths,
        dead: !P || P.dead,
        pres: pres.n,
        rank: acctOn() ? me.pres : 0,
        career: career(),
        host: net.host,
      },
      ...others().map(p => ({
        me: false,
        idx: p.idx,
        party: net.party[p.idx],
        pal: pal(p),
        hp: p.tank && !p.dead ? (p.tank.hpf ?? 1) : 0,
        name: p.name,
        lvl: p.lvl,
        xp: p.xp,
        kills: p.kills,
        deaths: p.deaths,
        dead: p.dead,
        pres: p.pres ?? 0,
        rank: p.rank ?? 0,
        career: p.career ?? 1,
        host: p.peer === net.hostPeer,
      })),
    ];
  return lobby.phase === 'game' ? l.sort((a, b) => b.xp - a.xp) : l.sort((a, b) => a.idx - b.idx);
}
