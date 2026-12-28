// Open games: lobbies anybody can see on the title screen and join without a code.
// There is no server of our own. The matchmaking server that introduces players knows every computer by a name, so a host who opens a lobby
// to everybody also takes one of a few fixed names. The title screen asks all of those names "who is there?" and shows what comes back.
// Question and answer travel through the matchmaking server; no link between two computers is made before somebody presses Join.
// On the claude.ai page everybody shares one room already, so the list is read from there.
import {Peer} from 'peerjs';
import {claudeRoom} from './claudeRoom';
import {MODES, type Way} from '../data/modes';
import {MAX_PLAYERS} from './core';
import {pingHost, stayUp, stopPing} from './direct';
import {royaleIn, teamsIn, wayOf} from './lobby';

export interface OpenGame {
  code: string;
  /** who opened it */
  name: string;
  n: number;
  mode: Way;
  /** has it begun? */
  on: boolean;
  /** ...and how many seconds ago, when this was heard */
  age: number;
  /** a battle royale that is under way: whoever joins now watches, and plays from the next round on */
  late: boolean;
  /** battle royale: tanks still in it. 0: not known */
  left: number;
  /** how often the host has changed: part of the address (net/direct.ts) */
  gen: number;
  v: string;
}
const OPEN_IDS = 6,
  // (from before the game was called TankNite. Never seen by anybody, and changing it would split the players)
  slotId = (k: number) => 'swell-io-open-' + k,
  // no address servers: these never connect to anybody
  peerOpts = (): any => ({...((window as any).__peerOpts ?? {}), config: {iceServers: []}});

const whole = (v: any, max: number) => Math.max(0, Math.min(max, Math.round(Number(v)) || 0));
/** what others send can be anything: only take what makes sense */
function cleanGame(o: any): OpenGame | null {
  if (!o || typeof o !== 'object' || !/^[A-Z]{5}$/.test(o.code) || !/^\d+\.\d+$/.test(o.v)) return null;
  const n = Math.round(Number(o.n));
  return {
    code: o.code,
    name: String(o.name || 'Player').slice(0, 14),
    n: n >= 1 && n <= MAX_PLAYERS ? n : 1,
    mode: MODES.some(m => m.id === o.mode) ? o.mode : 'ffa',
    on: !!o.on,
    age: whole(o.age, 86400),
    late: !!o.on && !!o.late,
    left: whole(o.left, 255),
    gen: whole(o.gen, 999),
    v: o.v,
  };
}
/** One word to somebody at the matchmaking server: an invitation to connect that carries it along, and is withdrawn at once. The word
 *  arrives with the invitation, so no link between the two computers is ever made. (Without address servers it doesn't even say where we are) */
function word(p: Peer, to: string, w: any) {
  try {
    const c = p.connect(to, {metadata: w, reliable: false, serialization: 'raw'});
    // long enough for the invitation to go out
    setTimeout(() => c?.close(), 2500);
  } catch {}
}
/** ...and the other side of it: takes the word and turns the invitation down */
function listen(p: Peer, f: (w: any, from: string) => void) {
  p.on('connection', c => {
    const w = c.metadata;
    setTimeout(() => c.close(), 50);
    if (w && typeof w === 'object') f(w, c.peer);
  });
}

// ---------- the host: answer whoever asks ----------
let signPeer: Peer | null = null,
  signGame: OpenGame | null = null,
  tryAt = 0,
  slot = 0;
/** about once a second while hosting. g: what to show, or null to take the sign down */
export function hangSign(g: OpenGame | null) {
  signGame = g;
  stayUp(signPeer);
  if (!g) {
    signPeer?.destroy();
    signPeer = null;
    return;
  }
  if (signPeer || performance.now() < tryAt || window.claude?.use) return;
  const p = (signPeer = new Peer(slotId(slot), peerOpts()));
  listen(p, (w, from) => {
    if (w.swell === 'who' && signGame) word(p, from, {swell: 'here', at: w.at, game: signGame});
  });
  p.on('error', (e: any) => {
    if (signPeer !== p || !['unavailable-id', 'network', 'server-error', 'socket-error', 'socket-closed'].includes(e?.type)) return;
    // taken by another lobby: the next name. All taken, or no connection: later
    p.destroy();
    signPeer = null;
    if (e.type === 'unavailable-id') slot = (slot + 1) % OPEN_IDS;
    tryAt = performance.now() + (e.type === 'unavailable-id' && slot ? 200 : 15000);
  });
  p.on('disconnected', () => setTimeout(() => signPeer === p && !p.destroyed && p.disconnected && p.reconnect(), 2000));
}

// ---------- the title screen: ask ----------
let scout: Peer | null = null,
  scoutUp: Promise<boolean> | null = null,
  asked = 0;
const heardOf = new Map<string, OpenGame>();
function wake(): Promise<boolean> {
  return (scoutUp ??= new Promise(ok => {
    const p = (scout = new Peer(peerOpts()));
    listen(p, w => {
      if (w.swell !== 'here' || w.at !== asked) return;
      const g = cleanGame(w.game);
      if (g) heardOf.set(g.code, g);
    });
    p.on('open', () => ok(true));
    p.on('error', (e: any) => {
      if (e?.type === 'peer-unavailable') return; // nobody has that name: what we wanted to know
      stopLook();
      ok(false);
    });
    p.on('disconnected', () => scout === p && stopLook());
    setTimeout(() => ok(false), 9000);
  }));
}
/** stop looking: the title screen is gone */
export function stopLook() {
  stopPing();
  const p = scout;
  scout = null;
  scoutUp = null;
  p?.destroy();
}
let heardRoom: any = null;
/** all open games, fullest first. null: couldn't look */
export async function openGames(): Promise<OpenGame[] | null> {
  const l: OpenGame[] = [];
  const room = window.claude?.use ? await claudeRoom() : null;
  if (window.claude?.use) {
    if (!room) return null;
    // the list of who is here arrives a moment after we start listening for it
    if (heardRoom !== room) {
      heardRoom = room;
      room.onPeers(
        () => {},
        () => (heardRoom = null),
      );
      for (let i = 0; i < 30 && !(room.connected() !== false && room.peers().length); i++) await new Promise(r => setTimeout(r, 100));
    }
    const all = room.peers().filter((p: any) => p.kind === 'viewer' && !p.sameTab);
    for (const p of all) {
      const {c, i} = p.presence ?? {};
      if (!i?.h?.o) continue;
      const on = i.h.st === 'game' && !i.h.wu, // (the waiting area is not the match yet)
        age = on ? Date.now() / 1000 - i.h.bt : 0;
      const g = cleanGame({
        code: c,
        name: i.n,
        n: all.filter((q: any) => q.presence?.c === c).length,
        mode: wayOf(i.h.m, royaleIn(i.h.br), teamsIn(i.h.rb)),
        on,
        age,
        // (what they said about the match can be from its first second: by then everybody has chosen where to land)
        late: !!i.h.br && (i.h.ov || i.h.ra >= 1 || age > 40),
        v: i.v,
      });
      if (g) l.push(g);
    }
  } else {
    if (typeof RTCPeerConnection === 'undefined') return null;
    if (!(await wake()) || !scout) {
      stopLook();
      return null;
    }
    heardOf.clear();
    asked = Math.floor(Math.random() * 1e9);
    const p = scout;
    for (let k = 0; k < OPEN_IDS; k++) word(p, slotId(k), {swell: 'who', at: asked});
    await new Promise(r => setTimeout(r, 2200));
    l.push(...heardOf.values());
  }
  return l.sort((a, b) => b.n - a.n || (a.code < b.code ? -1 : 1));
}

// ---------- how far away? ----------
/** by code: milliseconds there and back, null: can't be told */
export const pings = new Map<string, number | null>();
const measured = new Map<string, number>();
/** Measures those not measured lately, all at once; `done` after each. Only while somebody looks at the list: see pingHost.
 *  (On claude.ai there is no link to measure before you join) */
export function measure(l: OpenGame[], done: () => void) {
  if (window.claude?.use) return;
  const now = performance.now();
  for (const g of l) {
    if (now < (measured.get(g.code) ?? 0)) continue;
    // again in 20 s, or sooner if it didn't work
    measured.set(g.code, now + 20000);
    void pingHost(g.code, g.gen)
      .catch(() => null)
      .then(ms => {
        if (ms === null) measured.set(g.code, performance.now() + 6000);
        // one failure doesn't make an earlier answer wrong
        if (ms !== null || !pings.has(g.code)) pings.set(g.code, ms);
        done();
      });
  }
}
