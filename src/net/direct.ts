// Lobbies for the downloaded game: browsers talk straight to each other (WebRTC). A public matchmaking server only introduces them.
// Everyone connects to the host, and the host passes messages along.
import type {DataConnection} from 'peerjs';
import {Peer} from './peer';
import {LobbyError, type Handlers, type Info, type Transport} from './transport';

const DATA = 0,
  INFO = 1,
  LEAVE = 2,
  PING = 3; // sent back at once, to whoever wants to know how far away we are
const text = new TextEncoder(),
  untext = new TextDecoder();
// (from before the game was called TankNite)
const hostId = (code: string, gen: number) => `swell-io-${code.toLowerCase()}-${gen}`;
const opts = (): any => (window as any).__peerOpts ?? {};

/** The matchmaking server forgets whoever is quiet for a minute. PeerJS says a word every five seconds, but on a timer that browsers slow down
 *  to once a minute while the page is hidden: a host who went to send friends the code is then at the edge of being forgotten. So the game does it as well, by
 *  a clock that isn't slowed down (keepAwake in lobby.ts) */
const beat = new WeakMap<Peer, number>();
export function stayUp(p: Peer | null) {
  if (!document.hidden || !p || p.destroyed || p.disconnected || !p.open) return;
  const now = performance.now();
  if (now - (beat.get(p) ?? 0) < 5000) return;
  beat.set(p, now);
  try {
    (p as any).socket.send({type: 'HEARTBEAT'});
  } catch {}
}

function frame(kind: number, from: string, body: Uint8Array): Uint8Array {
  const l = text.encode(from),
    o = new Uint8Array(2 + l.length + body.length);
  o[0] = kind;
  o[1] = l.length;
  o.set(l, 2);
  o.set(body, 2 + l.length);
  return o;
}
function unframe(raw: any): {kind: number; from: string; body: Uint8Array; whole: Uint8Array} | null {
  const b =
    raw instanceof ArrayBuffer
      ? new Uint8Array(raw)
      : ArrayBuffer.isView(raw)
        ? new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength)
        : null;
  if (!b || b.length < 2 || b.length < 2 + b[1]) return null;
  return {kind: b[0], from: untext.decode(b.subarray(2, 2 + b[1])), body: b.subarray(2 + b[1]), whole: b};
}

export interface DirectTransport extends Transport {
  /** the host is gone: become the new meeting point */
  takeOver(): Promise<void>;
  /** the host is gone: connect to whoever took over */
  follow(): Promise<void>;
}

export async function openDirect(code: string, asHost: boolean, h: Handlers): Promise<DirectTransport> {
  if (typeof RTCPeerConnection === 'undefined') throw new LobbyError("This browser can't make direct connections.");
  const me = Math.random().toString(36).slice(2, 10);
  let peer: Peer | null = null,
    gen = 0,
    info: Info = {},
    closed = false,
    up: DataConnection | null = null; // guests: the link to the host
  const down = new Map<string, DataConnection>(), // host: links to guests
    infos = new Map<string, Uint8Array>(); // host: what each guest last said about itself, for newcomers

  const told = new Map<string, Info>(),
    lost = new Set<string>();

  const it = {sent: 0, spare: null} as unknown as DirectTransport;
  const say = (c: DataConnection, b: Uint8Array) => {
    try {
      if (c.open) {
        c.send(b);
        it.sent! += b.length;
      }
    } catch {}
  };
  const infoFrame = () => frame(INFO, me, text.encode(JSON.stringify(info)));
  const deliver = (f: NonNullable<ReturnType<typeof unframe>>) => {
    if (f.from === me) return;
    if (f.kind === DATA) {
      if (lost.delete(f.from) && told.has(f.from)) h.info(f.from, told.get(f.from)!);
      h.data(f.from, f.body);
    } else if (f.kind === INFO) {
      try {
        const i = JSON.parse(untext.decode(f.body));
        told.set(f.from, i);
        lost.delete(f.from);
        h.info(f.from, i);
      } catch {}
    } else if (f.kind === LEAVE) h.leave(f.from);
  };

  const listen = (g: number) =>
    new Promise<void>((ok, no) => {
      const p = new Peer(hostId(code, g), opts());
      let open = false;
      p.on('open', () => {
        open = true;
        gen = g;
        peer = p;
        ok();
      });
      p.on('error', (e: any) => {
        if (open) return;
        p.destroy();
        no(
          e?.type === 'unavailable-id'
            ? new LobbyError('That code is taken. Try again.')
            : new LobbyError("Couldn't reach the matchmaking server. Check your connection."),
        );
      });
      p.on('disconnected', () => {
        if (!closed && !p.destroyed) setTimeout(() => !p.destroyed && !closed && p.reconnect(), 1500);
      });
      p.on('connection', c => {
        let label = '';
        c.on('open', () => {
          say(c, infoFrame());
          for (const b of infos.values()) say(c, b);
        });
        c.on('data', raw => {
          const f = unframe(raw);
          if (!f) return;
          // somebody who looks at the list of lobbies, and is not a guest
          if (f.kind === PING) return void (f.body.length <= 4 && say(c, frame(PING, me, f.body)));
          if (f.kind === INFO) infos.set(f.from, f.whole.slice());
          if (!label) {
            label = f.from;
            down.set(label, c);
          }
          if (f.from !== label) return; // a guest only speaks for itself
          for (const [k, o] of down) if (k !== label && !(f.kind === DATA && it.spare?.(label, k))) say(o, f.whole);
          deliver(f);
        });
        const gone = () => {
          if (!label || down.get(label) !== c) return;
          down.delete(label);
          infos.delete(label);
          const b = frame(LEAVE, label, new Uint8Array(0));
          for (const o of down.values()) say(o, b);
          h.leave(label);
        };
        c.on('close', gone);
        c.on('error', gone);
        c.on('iceStateChanged', s => (s === 'failed' || s === 'closed') && gone());
      });
    });

  /** calls the host. After a dropout the next one has the next number, so whoever comes later asks for several at once: the one that is there
   *  answers. False: none is */
  const dial = (gs: number[], wait = 15000) =>
    new Promise<boolean>((ok, no) => {
      const p = new Peer(opts());
      let done = false;
      const end = (v: boolean | Error) => {
        if (done) return;
        done = true;
        clearTimeout(t);
        if (v !== true) p.destroy();
        v instanceof Error ? no(v) : ok(v);
      };
      const t = setTimeout(
        () => end(new LobbyError("Found the lobby, but couldn't connect to it. One of your networks may be blocking direct connections.")),
        wait,
      );
      let none = 0;
      p.on('error', (e: any) => {
        if (e?.type !== 'peer-unavailable') end(new LobbyError("Couldn't reach the matchmaking server. Check your connection."));
        else if (++none === gs.length) end(false);
      });
      p.on('open', () => {
        for (const g of gs) {
          const c = p.connect(hostId(code, g), {serialization: 'raw', reliable: false});
          c.on('open', () => {
            if (done) return c.close();
            peer = p;
            up = c;
            gen = g;
            say(c, infoFrame());
            end(true);
          });
          c.on('data', raw => {
            const f = up === c && unframe(raw);
            if (f) deliver(f);
          });
          const gone = () => {
            if (up !== c || closed) return;
            up = null;
            h.lost('host');
          };
          c.on('close', gone);
          c.on('error', gone);
          c.on('iceStateChanged', s => (s === 'failed' || s === 'closed') && gone());
        }
      });
    });

  if (asHost) await listen(0);
  else {
    // once more if it didn't work: the host may be building the island, or finding the matchmaking server again
    for (let i = 0, ok = false; !ok; i++) {
      try {
        ok = await dial([0, 1, 2, 3], i ? 15000 : 9000);
        if (!ok && i) throw new LobbyError('No lobby with that code. Check the letters, or ask for a new one.');
      } catch (e) {
        if (i) throw e;
      }
      if (!ok) await new Promise(r => setTimeout(r, 1200));
    }
  }
  const all = (b: Uint8Array) => {
    if (up) say(up, b);
    else for (const c of down.values()) say(c, b);
  };
  Object.assign(it, {
    kind: 'direct',
    me,
    setInfo(o) {
      info = o;
      all(infoFrame());
    },
    send(b) {
      all(frame(DATA, me, b));
    },
    room: () => 3400,
    poll: () => stayUp(peer),
    forget: p => void lost.add(p),
    linked: () => true, // a guest's broken link is reported through `lost`
    close() {
      closed = true;
      all(frame(LEAVE, me, new Uint8Array(0)));
      const p = peer;
      setTimeout(() => p?.destroy(), 200);
    },
    async takeOver() {
      peer?.destroy();
      down.clear();
      infos.clear();
      await listen(gen + 1);
    },
    async follow() {
      peer?.destroy();
      const g = gen + 1;
      for (let i = 0; i < 8; i++) {
        await new Promise(r => setTimeout(r, i ? 1200 : 700));
        if (closed) return;
        if (await dial([g]).catch(() => false)) return;
      }
      throw new LobbyError('The host left and nobody could take over.');
    },
  } satisfies Omit<DirectTransport, 'sent' | 'spare'>);
  return it;
}

// ---------- how far away is a lobby? ----------
let pinger: Peer | null = null,
  pingerUp: Promise<boolean> | null = null;
function pingReady(): Promise<boolean> {
  return (pingerUp ??= new Promise(ok => {
    const p = (pinger = new Peer(opts()));
    p.on('open', () => ok(true));
    p.on('error', (e: any) => {
      if (e?.type === 'peer-unavailable') return; // that lobby is gone. The others are not
      if (pinger === p) stopPing();
      ok(false);
    });
    p.on('disconnected', () => pinger === p && stopPing());
    setTimeout(() => ok(false), 9000);
  }));
}
export function stopPing() {
  const p = pinger;
  pinger = null;
  pingerUp = null;
  p?.destroy();
}
/** Milliseconds to the host of a lobby and back, over the same kind of link the game would use: the way through the matchmaking server is a
 *  different one, and says nothing about the match. The best of a few tries, because a try can wait for a picture being drawn on either side.
 *  null: no link. Unlike the list this does tell the host our address, as joining would, so only ask while somebody looks at the list */
export async function pingHost(code: string, gen: number): Promise<number | null> {
  if (typeof RTCPeerConnection === 'undefined' || !(await pingReady()) || !pinger) return null;
  const c = pinger.connect(hostId(code, gen), {serialization: 'raw', reliable: false});
  if (!c) return null;
  return new Promise(ok => {
    const at: number[] = [];
    let best = Infinity,
      timer: any = 0;
    const end = () => {
      clearInterval(timer);
      clearTimeout(late);
      c.close();
      ok(best < Infinity ? Math.max(1, Math.round(best)) : null);
    };
    const late = setTimeout(end, 9000);
    c.on('open', () => {
      timer = setInterval(() => {
        // (the last one gets time to come back)
        if (at.length === 8) return end();
        at.push(performance.now());
        try {
          c.send(frame(PING, '', new Uint8Array([at.length - 1])));
        } catch {}
      }, 160);
    });
    c.on('data', raw => {
      const f = unframe(raw);
      if (f?.kind === PING && at[f.body[0]] !== undefined) best = Math.min(best, performance.now() - at[f.body[0]]);
    });
    c.on('error', end);
  });
}
