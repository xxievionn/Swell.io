// Test stand-in for Claude's page rooms: same calls, same limits (4 KB per player, ~30 sends a second), over a BroadcastChannel,
// with adjustable delay, unevenness and loss. Set window.__net = {lag, jit, loss} (ms, ms, 0..1); __cut(true) simulates being offline.
(() => {
  const N = (window.__net = Object.assign({lag: 40, jit: 15, loss: 0, max: 0, sent: 0, bytes: 0, refused: 0}, window.__net));
  const R = Math.random, me = R().toString(36).slice(2, 12), rooms = new Map();
  let cut = false;
  window.__cut = v => (cut = v);
  window.__peer = me;
  const mk = name => {
    const ch = new BroadcastChannel('room-' + name), all = new Map(), subs = new Set();
    let mine = {}, snap = Object.freeze([]), dirty = false, open = true, last = 0, lastAt = 0;
    const sender = p => ({peer: p, by: null, isMe: p === me, sameTab: p === me, kind: 'viewer', guest: false});
    const rebuild = () => { snap = Object.freeze([...all].map(([p, o]) => Object.freeze({...sender(p), presence: o.pr, updatedAt: Date.now()}))); if (subs.size) queueMicrotask(() => subs.forEach(f => f({peers: snap, joined: [], left: [], updated: []}))) };
    all.set(me, {pr: Object.freeze({}), at: 0}); rebuild();
    const post = m => { if (!cut && open) ch.postMessage(JSON.stringify(m)) };
    ch.onmessage = e => {
      const m = JSON.parse(e.data);
      if (cut || !open) return;
      if (m.k !== 'bye' && R() < N.loss) return;
      lastAt = Math.max(lastAt, performance.now() + N.lag + R() * N.jit + (R() < .02 ? N.jit * 4 : 0)); // in order, like a socket
      setTimeout(() => {
        if (!open || cut) return;
        if (m.k === 'bye') { if (all.delete(m.p)) rebuild(); return }
        if (m.k === 'hi') dirty = true;
        else { all.set(m.p, {pr: Object.freeze(m.pr), at: performance.now()}); rebuild() }
      }, lastAt - performance.now());
    };
    const beat = setInterval(() => { const n = performance.now(); if (cut) { for (const k of [...all.keys()]) if (k !== me) all.delete(k); rebuild(); return }
      if (dirty || n - last > 2000) { dirty = false; last = n; post({k: 'pr', p: me, pr: mine}); N.sent++ }
      for (const [k, o] of all) if (k !== me && n - o.at > 7000) { all.delete(k); rebuild() } }, 33);
    addEventListener('pagehide', () => open && ch.postMessage(JSON.stringify({k: 'bye', p: me})));
    post({k: 'hi', p: me});
    return {name, peers: () => snap, connected: () => !cut,
      async presence(p) { const o = {...mine, ...p}; for (const k in o) if (o[k] === null) delete o[k]; const s = JSON.stringify(o), b = new TextEncoder().encode(s).length; N.max = Math.max(N.max, b); N.bytes += b;
        if (b > 4096) { N.refused++; throw {code: 'invalid_argument'} } mine = JSON.parse(s); all.set(me, {pr: Object.freeze(mine), at: 0}); rebuild(); dirty = true },
      onPeers(f) { subs.add(f); queueMicrotask(() => f({peers: snap, joined: snap, left: [], updated: []})); return () => subs.delete(f) },
      onConnection: () => () => {}, on: () => () => {}, emit: async () => {},
      async leave() { post({k: 'bye', p: me}); open = false; clearInterval(beat); subs.clear(); setTimeout(() => ch.close(), 50); rooms.delete(name) }};
  };
  const room = {join: async n => { if (!/^[a-z0-9][a-z0-9_.-]{0,47}$/.test(n)) throw {code: 'invalid_argument'}; await new Promise(r => setTimeout(r, 60)); if (!rooms.has(n)) rooms.set(n, mk(n)); return rooms.get(n) }};
  window.claude = {use: async n => (n === 'room' && !window.__noRoom ? room : null)};
})();
