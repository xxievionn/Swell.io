// Open games: lobbies anybody can see on the title screen and join without a code.
// There is no server of our own. The matchmaking server that introduces players knows every computer by a name, so a host who opens a lobby
// to everybody also takes one of a few fixed names. The title screen asks all of those names "who is there?" and shows what comes back.
// Question and answer travel through the matchmaking server; no direct link is made before somebody presses Join.
// On the claude.ai page everybody shares one room already, so the list is read from there.
import {Peer} from 'peerjs';
import {claudeRoom} from './claudeRoom';
import {MAX_PLAYERS} from './core';

export interface OpenGame {
  code: string;
  /** who opened it */
  name: string;
  n: number;
  mode: 'ffa' | 'team';
  /** has it begun? */
  on: boolean;
  v: string;
}
const OPEN_IDS = 6,
  slotId = (k: number) => 'swell-io-open-' + k,
  peerOpts = (): any => (window as any).__peerOpts ?? {};

/** what others send can be anything: only take what makes sense */
function cleanGame(o: any): OpenGame | null {
  if (!o || typeof o !== 'object' || !/^[A-Z]{5}$/.test(o.code) || !/^\d+\.\d+$/.test(o.v)) return null;
  const n = Math.round(Number(o.n));
  return {
    code: o.code,
    name: String(o.name || 'Player').slice(0, 14),
    n: n >= 1 && n <= MAX_PLAYERS ? n : 1,
    mode: o.mode === 'team' ? 'team' : 'ffa',
    on: !!o.on,
    v: o.v,
  };
}
const say = (p: Peer, type: string, dst: string, payload: any) => {
  try {
    p.socket.send({type, dst, payload});
  } catch {}
};

// ---------- the host: answer whoever asks ----------
let signPeer: Peer | null = null,
  signGame: OpenGame | null = null,
  tryAt = 0,
  slot = 0;
/** about once a second while hosting. g: what to show, or null to take the sign down */
export function hangSign(g: OpenGame | null) {
  signGame = g;
  if (!g) {
    signPeer?.destroy();
    signPeer = null;
    return;
  }
  if (signPeer || performance.now() < tryAt || window.claude?.use) return;
  const p = (signPeer = new Peer(slotId(slot), peerOpts()));
  p.on('open', () =>
    p.socket.on('message', (m: any) => {
      if (m?.type === 'OFFER' && m.payload?.swell === 'who' && typeof m.src === 'string' && signGame)
        say(p, 'ANSWER', m.src, {swell: 'here', at: m.payload.at, game: signGame});
    }),
  );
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
    p.on('open', () => {
      p.socket.on('message', (m: any) => {
        if (m?.type !== 'ANSWER' || m.payload?.swell !== 'here' || m.payload.at !== asked) return;
        const g = cleanGame(m.payload.game);
        if (g) heardOf.set(g.code, g);
      });
      ok(true);
    });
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
      const g = cleanGame({
        code: c,
        name: i.n,
        n: all.filter((q: any) => q.presence?.c === c).length,
        mode: i.h.m,
        on: i.h.st === 'game',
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
    for (let k = 0; k < OPEN_IDS; k++) say(p, 'OFFER', slotId(k), {swell: 'who', at: asked});
    await new Promise(r => setTimeout(r, 1400));
    l.push(...heardOf.values());
  }
  return l.sort((a, b) => b.n - a.n || (a.code < b.code ? -1 : 1));
}
