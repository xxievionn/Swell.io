// Lobbies on the hosted page: a lobby code is a named room, and each player keeps one small shared object up to date in it.
import {fromBase64, toBase64} from './bytes';
import {LobbyError, type Handlers, type Info, type Transport} from './transport';

const LIMIT = 4096 - 24; // the room refuses anything larger than 4 KB of JSON per player

export async function claudeRoom(): Promise<any | null> {
  const c = window.claude;
  if (!c?.use) return null;
  return Promise.race([c.use('room').catch(() => null), new Promise(r => setTimeout(() => r(null), 15000))]);
}

export async function openRoom(room: any, code: string, h: Handlers): Promise<Transport> {
  let r: any;
  try {
    r = await room.join('swell-' + code.toLowerCase());
  } catch (e: any) {
    const c = e?.code;
    throw new LobbyError(
      c === 'not_permitted' || c === 'not_granted'
        ? "This page can't open lobbies for you. You need to be signed in to Claude and invited to this page."
        : c === 'limit_reached'
          ? 'Too many lobbies are open right now. Try again in a minute.'
          : "Couldn't reach the lobby service. Check your connection and try again.",
    );
  }
  let mine = '',
    info: Info = {},
    infoLen = 2,
    closed = false;
  const seen = new Map<string, {pr: any; i: any; d: any; miss: number}>();
  // short reconnects are normal, and the list of who is here empties and refills around them: only believe a gap that lasts
  let calm = 0;
  const linked = () => r.connected?.() !== false;
  const take = () => {
    if (closed) return;
    const here = new Set<string>();
    for (const p of r.peers()) {
      if (p.sameTab) {
        mine = p.peer;
        continue;
      }
      if (p.kind !== 'viewer') continue;
      here.add(p.peer);
      let s = seen.get(p.peer);
      if (!s) seen.set(p.peer, (s = {pr: null, i: null, d: null, miss: 0}));
      s.miss = 0;
      if (s.pr === p.presence) continue;
      s.pr = p.presence;
      const {i, d} = p.presence;
      if (i && typeof i === 'object' && i.r !== s.i) {
        s.i = i.r;
        h.info(p.peer, i as Info);
      }
      if (typeof d === 'string' && d !== s.d) {
        s.d = d;
        let b: Uint8Array | null = null;
        try {
          b = fromBase64(d);
        } catch {}
        if (b) h.data(p.peer, b);
      }
    }
    const now = performance.now();
    if (!linked()) calm = now + 4000;
    for (const [k, s] of [...seen])
      if (!here.has(k)) {
        if (now < calm) s.miss = 0;
        else if (!s.miss) s.miss = now;
        else if (now - s.miss > 1200) {
          seen.delete(k);
          h.leave(k);
        }
      }
  };
  const dead = (e: any) => {
    if (!closed) h.lost(e?.code === 'revoked' ? 'Access to this page was turned off.' : 'The lobby connection was lost.');
  };
  const off = r.onPeers(take, dead);
  // our own label arrives with the first list of who is here
  for (let i = 0; i < 100 && !mine; i++) {
    take();
    if (!mine) await new Promise(q => setTimeout(q, 50));
  }
  if (!mine) {
    off();
    r.leave().catch(() => {});
    throw new LobbyError("Couldn't join the lobby service. Try again.");
  }
  return {
    kind: 'room',
    me: mine,
    setInfo(o) {
      info = o;
      infoLen = new TextEncoder().encode(JSON.stringify(o)).length;
      r.presence({i: info}).catch(() => {});
    },
    send(b) {
      r.presence({d: toBase64(b)}).catch(() => {});
    },
    room: () => Math.max(200, Math.floor((LIMIT - infoLen) / 4) * 3 - 6),
    poll: take,
    linked,
    forget(p) {
      const s = seen.get(p);
      if (s) s.i = null;
    },
    close() {
      closed = true;
      off();
      r.leave().catch(() => {});
    },
  };
}
