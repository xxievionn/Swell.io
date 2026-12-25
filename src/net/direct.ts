// Lobbies for the downloaded game: browsers talk straight to each other (WebRTC). A public matchmaking server only introduces them.
// Everyone connects to the host, and the host passes messages along.
import {Peer, type DataConnection} from 'peerjs';
import {LobbyError, type Handlers, type Info, type Transport} from './transport';

const DATA = 0,
  INFO = 1,
  LEAVE = 2;
const text = new TextEncoder(),
  untext = new TextDecoder();
// (from before the game was called TankNite)
const hostId = (code: string, gen: number) => `swell-io-${code.toLowerCase()}-${gen}`;
const opts = (): any => (window as any).__peerOpts ?? {};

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

  const dial = (g: number) =>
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
        15000,
      );
      p.on('error', (e: any) =>
        end(e?.type === 'peer-unavailable' ? false : new LobbyError("Couldn't reach the matchmaking server. Check your connection.")),
      );
      p.on('open', () => {
        const c = p.connect(hostId(code, g), {serialization: 'raw', reliable: false});
        c.on('open', () => {
          peer = p;
          up = c;
          gen = g;
          say(c, infoFrame());
          end(true);
        });
        c.on('data', raw => {
          const f = unframe(raw);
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
      });
    });

  if (asHost) await listen(0);
  else {
    let ok = false;
    for (let g = 0; g < 4 && !ok; g++) ok = await dial(g);
    if (!ok) throw new LobbyError('No lobby with that code.');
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
    poll() {},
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
        if (await dial(g).catch(() => false)) return;
      }
      throw new LobbyError('The host left and nobody could take over.');
    },
  } satisfies Omit<DirectTransport, 'sent' | 'spare'>);
  return it;
}
