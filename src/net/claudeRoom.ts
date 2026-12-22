// Lobbies on the hosted page. Everyone who has the page open shares one room, and each player keeps one small shared object
// up to date in it. The lobby code is part of that object: only objects with our code are listened to.
// (Claude also describes separate named rooms, but pages like this one are not allowed to open them.)
import {fromBase64, toBase64} from './bytes';
import {LobbyError, type Handlers, type Info, type Transport} from './transport';

const LIMIT = 4096 - 48; // the room refuses anything larger than 4 KB of JSON per player

export async function claudeRoom(): Promise<any | null> {
  const c = window.claude;
  if (!c?.use) return null;
  return Promise.race([c.use('room').catch(() => null), new Promise(r => setTimeout(() => r(null), 15000))]);
}

export async function openRoom(r: any, code: string, h: Handlers): Promise<Transport> {
  let mine = '',
    info: Info = {},
    infoLen = 2,
    closed = false,
    broken = '';
  const seen = new Map<string, {pr: any; i: any; d: any; miss: number}>();
  // short reconnects are normal, and the list of who is here empties and refills around them: only believe a gap that lasts
  let calm = 0;
  const linked = () => r.connected() !== false;
  const take = () => {
    if (closed) return;
    const here = new Set<string>(),
      left = new Set<string>();
    for (const p of r.peers()) {
      if (p.sameTab) {
        mine = p.peer;
        continue;
      }
      if (p.kind !== 'viewer') continue;
      if (p.presence.c !== code) {
        left.add(p.peer); // on the page, but not (or no longer) in this lobby
        continue;
      }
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
        if (!left.has(k)) {
          if (now < calm) {
            s.miss = 0;
            continue;
          }
          s.miss ||= now;
          if (now - s.miss < 1200) continue;
        }
        seen.delete(k);
        h.leave(k);
      }
  };
  const off = r.onPeers(take, (e: any) => {
    broken = e?.code || 'gone';
    if (!closed && mine) h.lost(broken === 'revoked' ? 'Access to this page was turned off.' : 'The lobby connection was lost.');
  });
  // our own label arrives with the first list of who is here
  for (let i = 0; i < 200 && !broken && !(mine && linked()); i++) {
    take();
    if (!(mine && linked())) await new Promise(q => setTimeout(q, 50));
  }
  if (broken || !mine || !linked()) {
    closed = true;
    off();
    throw new LobbyError(
      broken && broken !== 'upstream_error'
        ? "This page can't open lobbies for you. You need to be signed in to Claude and invited to this page."
        : "Couldn't reach the lobby service. Check your connection and try again.",
    );
  }
  const put = (o: Record<string, any>) => void r.presence(o).catch(() => {});
  put({c: code, i: null, d: null});
  return {
    kind: 'room',
    me: mine,
    setInfo(o) {
      info = o;
      infoLen = new TextEncoder().encode(JSON.stringify(o)).length;
      put({c: code, i: info});
    },
    send(b) {
      put({d: toBase64(b)});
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
      put({c: null, i: null, d: null});
    },
  };
}
