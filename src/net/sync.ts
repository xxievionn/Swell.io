import {CHUTE, FALL} from '../sim/drop';
import {rivalOf, rivalSeat} from '../data/rivals';
import {pres} from '../sim/prestige';
// The packet each player sends about 20 times a second. Everything in it is "how things are now", so a lost packet
// costs nothing: the next one covers it. Only the event list (damage, kills) is repeated until confirmed.
import {Reader, Writer, after} from './bytes';
import {botNid, botNo, BOTS, GUARDS, G_NID, PROTO, P_NID, humans, isHuman, net, others, type Player} from './core';
import {flushDamage, readEvent} from './events';
import {addSnap, clockIn, dress, puppetCrate, puppetGuard, puppetTank} from './puppets';
import {state} from '../core/state';
import {WAY} from '../ui/waypoint';
import {CL, GUNSHIP, TRUCK} from '../data/guns';
import {maxHp} from '../data/stats';
import {crateHp, openSp, packSp} from '../data/finds';
import {PAL} from '../data/world';
import {putFinds, readFinds} from '../sim/finds';
import {WEATHER_SPAN} from '../world/daytime';
import {crownBoss, putHappening, readHappening} from '../sim/happenings';
import {putHolds, readHolds} from '../sim/hold';
import {putRivals, readRivals} from '../sim/rivals';
import {putRoyale, readRoyale} from '../sim/royale';
import {putWar, readWar} from '../sim/war';
import {putJunk, readJunk} from '../sim/junk';
import {TEAMS} from '../core/war';
import {dressBot, dressTank} from '../data/cosmetics';

// gun names as numbers: same order on every machine, because the version must match
let CLASS: string[] = [];
const CLASS_ID = new Map<string, number>();
const classes = () => {
  if (!CLASS.length) (CLASS = [...Object.keys(CL), TRUCK, GUNSHIP]).forEach((c, i) => CLASS_ID.set(c, i));
};
const BIO = ['desert', 'jungle', 'tundra', 'plains', 'beach'],
  SLOTS = 2048, // crates
  PAGE = 256,
  NEAR = 2600; // things this close to a player are sent every time, the rest less often

// ---------- the host's numbering ----------
const free = {crate: [] as number[], bot: [] as number[], guard: [] as number[]},
  crateAt: any[] = [];
let cursor = 0,
  page = 0,
  roster = 0,
  tickN = 0;
/** hands out numbers, longest-unused first, so an old number isn't soon mistaken for a new thing */
export function numberWorld() {
  const used = (l: any[], n: number, bot = false) => {
    const u = new Set(l.filter(o => o.nid != null && !o.dead && (!bot || o.bot)).map(o => o.nid));
    return Array.from({length: n}, (_, i) => (bot ? botNid(i) : i)).filter(i => !u.has(i));
  };
  free.crate = used(state.shapes, SLOTS);
  free.bot = used(state.tanks, BOTS, true);
  free.guard = used(state.sold, GUARDS);
  crateAt.length = 0;
  for (const s of state.shapes) if (s.nid != null && !s.dead) crateAt[s.nid] = s;
}
function assign() {
  for (let i = 0; i < SLOTS; i++) {
    const s = crateAt[i];
    if (s && s.dead) {
      crateAt[i] = undefined;
      free.crate.push(i);
    }
  }
  for (const s of state.shapes)
    if (s.nid == null && !s.dead && free.crate.length) {
      s.nid = free.crate.shift();
      s.dirty = true;
      crateAt[s.nid] = s;
    }
  const claim = (l: any[], pool: number[], n: number, ok: (o: any) => boolean, no = (i: number) => i) => {
    let need = false;
    for (const o of l) if (ok(o) && o.nid == null) need = true;
    if (!need) return;
    const u = new Set(l.filter(o => ok(o) && o.nid != null).map(o => o.nid));
    for (let i = pool.length - 1; i >= 0; i--) if (u.has(pool[i])) pool.splice(i, 1);
    for (let i = 0; i < n; i++) if (!u.has(no(i)) && !pool.includes(no(i))) pool.push(no(i));
    for (const o of l) if (ok(o) && o.nid == null && pool.length) o.nid = pool.shift();
  };
  claim(state.tanks, free.bot, BOTS, t => t.bot && !t.dead, botNid);
  claim(state.sold, free.guard, GUARDS, q => !q.dead);
}

// ---------- pieces ----------
const FIRE = 1,
  SHIELD = 2,
  DEAD = 4,
  BOSS = 8, // then five bits for the player a bot is after
  DROP = 9, // and two for how it comes down at the start of a battle royale
  SOARS = 3, // (in there: its parachute opened in an ordinary fall)
  TEAM = 11; // three more: its team, 1 to 4
function putStats(w: Writer, st: number[]) {
  // a byte each: with prestige points an upgrade has no top that would fit in four bits
  for (let i = 0; i < 9; i++) w.u8(Math.min(255, st[i]));
}
function getStats(r: Reader): number[] {
  const o: number[] = [];
  for (let i = 0; i < 9; i++) o.push(r.u8());
  return o;
}
const putBase = (w: Writer, t: any) => {
  w.pos(t.x);
  w.pos(t.y);
  w.i16((t.z || 0) * 8);
  w.ang(t.ang);
  w.frac(t.hp / maxHp(t));
  w.u8(t.lvl);
  w.u8(CLASS_ID.get(t.cls) ?? 0);
  // the spare bits say which player a bot is after, so guests get the same warning arrows as the host
  const prey = t.bot && isHuman(t.ai.e) && !t.ai.e.dead ? (t.ai.e === state.P ? net.idx : (t.ai.e.pl?.idx ?? -1)) + 1 : 0;
  w.u16(
    (t.fire ? FIRE : 0) |
      (t.shieldT && state.now < t.shieldT ? SHIELD : 0) |
      (t.dead ? DEAD : 0) |
      (prey << 4) |
      (t.boss ? BOSS : 0) |
      ((t.soar ? SOARS : t.drop || 0) << DROP) |
      ((t.team || 0) << TEAM),
  );
};
const getBase = (r: Reader) => ({
  x: r.pos(),
  y: r.pos(),
  z: r.i16() / 8,
  ang: r.ang(),
  hp: r.frac(),
  lvl: r.u8(),
  cls: CLASS[r.u8()] ?? 'basic',
  flags: r.u16(),
});

// ---------- sending ----------
const w = new Writer(8192);
export function buildPacket(room: number): Uint8Array {
  const now = performance.now();
  w.n = 0;
  w.u8(PROTO);
  w.u32(now);
  w.u8(net.gen);
  w.u8(net.match & 255);
  // what we have received from everyone
  const ps = others();
  w.u8(ps.length);
  for (const p of ps) {
    w.u8(p.idx);
    w.u8(p.want == null ? 0 : 1);
    w.u16(p.want ?? 0);
  }
  // events not yet confirmed by everyone here
  flushDamage();
  let base = net.evSeq;
  for (const p of ps) if (p.acked != null && now - p.seen < 6000 && after(base, p.acked)) base = p.acked;
  while (net.evs.length && !after(net.evs[0].seq, base)) net.evs.shift();
  if (!ps.length) net.evs.length = 0;
  w.u16(net.evs.length ? net.evs[0].seq : net.evSeq);
  const cnt = w.n;
  w.u8(0);
  let n = 0;
  for (const e of net.evs) {
    if (n >= 250 || w.n + e.bytes.length > Math.min(room - 900, 1300)) break;
    w.buf.set(e.bytes, w.n);
    w.n += e.bytes.length;
    n++;
  }
  w.at(cnt, n);
  // shots of the last three packets
  while (net.shots.length && now - net.shots[0].t > 170) net.shots.shift();
  if (net.shots.length > 70) net.shots.splice(0, net.shots.length - 70);
  w.u16(net.shots.length ? net.shots[0].seq : net.shotSeq);
  w.u8(net.shots.length);
  for (const s of net.shots) {
    w.u8(Math.min(255, Math.round(now - s.t)));
    w.u8(s.nid);
    w.u8(s.gun);
    w.ang(s.ang);
    w.i16(s.vz);
    w.u8(s.seed);
  }
  // our own tank
  const P = state.P;
  w.u8(P ? 1 : 0);
  if (P) {
    putBase(w, P);
    w.u8(net.life & 255);
    putStats(w, P.st);
    w.u32(P.xp);
    w.u16(net.kills);
    w.u16(net.deaths);
    w.u8(WAY.on ? 1 : 0);
    w.u16(Math.min(65535, pres.n));
    if (WAY.on) {
      w.pos(WAY.on.x);
      w.pos(WAY.on.y);
    }
  }
  w.u8(net.host ? 1 : 0);
  if (net.host) world(room);
  return w.done();
}
function world(room: number) {
  tickN++;
  assign();
  // (the clock counts over as many days as the weather needs to come round again)
  w.u16(Math.round(((((state.clock % WEATHER_SPAN) + WEATHER_SPAN) % WEATHER_SPAN) / WEATHER_SPAN) * 65535));
  putHappening(w);
  putFinds(w);
  putHolds(w);
  putRivals(w);
  putRoyale(w);
  putWar(w);
  putJunk(w);
  // who is alive, then where the ones near a player are. The far ones take turns.
  const here = humans(),
    near = (o: any) => here.some(h => Math.abs(h.x - o.x) < NEAR && Math.abs(h.y - o.y) < NEAR),
    mask = (l: any[], n: number, no = (nid: number) => nid) => {
      const m = new Uint8Array(n / 8);
      for (const o of l) m[no(o.nid) >> 3] |= 1 << (no(o.nid) & 7);
      for (const b of m) w.u8(b);
    };
  const bots = state.tanks.filter((t: any) => t.bot && !t.dead && t.nid != null),
    now = bots.filter(t => t.nid % 4 === tickN % 4 || near(t));
  mask(bots, BOTS, botNo);
  w.u8(now.length);
  for (const t of now) {
    w.u8(t.nid);
    putBase(w, t);
  }
  // guards every other time
  const guards = state.sold.filter((q: any) => !q.dead && q.nid != null),
    sold = tickN % 2 ? guards.filter(q => q.nid % 6 === (tickN >> 1) % 6 || near(q)) : [];
  mask(guards, GUARDS);
  w.u8(sold.length);
  for (const q of sold) {
    w.u8(q.nid | (q.elite ? 128 : 0));
    w.u8((q.side || 0) | (q.air > 0 ? 32 : 0) | (q.tough ? 64 : 0));
    w.pos(q.x);
    w.pos(q.y);
    w.u8(Math.round((q.ang / (Math.PI * 2)) * 256) & 255);
    w.frac(q.hp / q.mhp);
  }
  // names, colours and stats: whoever is new first, then everybody in turn, three to five a time
  const fresh = bots.filter(t => !t.told).slice(0, 4),
    k = Math.min(Math.max(3, fresh.length + 1), bots.length);
  w.u8(k);
  for (let i = 0; i < k; i++) {
    const t = fresh[i] ?? bots[roster++ % bots.length];
    t.told = true;
    w.u8(t.nid);
    w.u8(Math.max(0, PAL.indexOf(t.col)));
    w.u32(t.sk || 0);
    putStats(w, t.st);
    w.u32(t.xp);
    w.str(t.name, 16);
  }
  // which crates exist, one page of the list at a time
  page = (page + 1) % (SLOTS / PAGE);
  w.u8(page);
  for (let b = 0; b < 32; b++) {
    let m = 0;
    for (let i = 0; i < 8; i++) {
      const s = crateAt[page * PAGE + b * 8 + i];
      if (s && !s.dead) m |= 1 << i;
    }
    w.u8(m);
  }
  // crates: the ones that changed first, then the rest in turn
  const at = w.n;
  w.u8(0);
  let c = 0;
  const most = Math.min(110, Math.floor((room - w.n - 4) / 7)),
    put = (s: any) => {
      // (a special one says so in place of its land, which follows from where it lies)
      const [size, land] = s.sp ? packSp(s.sp) : [s.k, Math.max(0, BIO.indexOf(s.bio))];
      w.u16(s.nid | (size << 11) | (land << 13));
      w.pos(s.x);
      w.pos(s.y);
      w.frac(s.hp / crateHp(s));
      s.dirty = false;
      c++;
    };
  for (const s of state.shapes) if (c < most * 0.7 && !s.dead && s.nid != null && (s.dirty || s.vx * s.vx + s.vy * s.vy > 900)) put(s);
  for (let i = 0; i < SLOTS && c < most; i++) {
    const s = crateAt[(cursor = (cursor + 1) % SLOTS)];
    if (s && !s.dead) put(s);
  }
  w.at(at, c);
}

// ---------- receiving ----------
export function readPacket(p: Player, bytes: Uint8Array) {
  const r = new Reader(bytes);
  if (r.u8() !== PROTO) return;
  const sent = r.u32(),
    gen = r.u8(),
    match = r.u8();
  clockIn(p, sent);
  if (match !== (net.match & 255)) return; // they are still in the match before, or already in the next one
  for (let n = r.u8(); n > 0; n--) {
    const idx = r.u8(),
      has = r.u8(),
      want = r.u16();
    if (idx === net.idx && has && (p.acked == null || after(want, p.acked))) p.acked = want;
  }
  // events
  let seq = r.u16();
  const ne = r.u8();
  if (p.want == null) p.want = (seq + ne) & 65535; // just met: what happened before is already in the state
  for (let i = 0; i < ne; i++, seq = (seq + 1) & 65535) {
    const fresh = after(seq, p.want) || seq === p.want;
    readEvent(r, p, fresh);
    if (fresh) p.want = (seq + 1) & 65535;
  }
  // shots
  let sq = r.u16();
  const ns = r.u8();
  if (p.shot == null) p.shot = sq;
  for (let i = 0; i < ns; i++, sq = (sq + 1) & 65535) {
    const s = {seq: sq, t: sent - r.u8(), nid: r.u8(), gun: r.u8(), ang: r.ang(), vz: r.i16(), seed: r.u8()};
    if (sq !== p.shot && !after(sq, p.shot)) continue;
    p.shot = (sq + 1) & 65535;
    net.later.push({at: s.t, p, s});
  }
  if (r.u8()) player(r, p, sent);
  if (r.u8()) {
    if (p.peer === net.hostPeer && !net.host && gen === net.gen) readWorld(r, sent);
  }
}
function player(r: Reader, p: Player, sent: number) {
  const b = getBase(r),
    life = r.u8(),
    st = getStats(r),
    xp = r.u32();
  p.kills = r.u16();
  p.deaths = r.u16();
  const bits = r.u8();
  p.pres = r.u16();
  p.mark = bits & 1 ? {x: r.pos(), y: r.pos()} : null;
  if (p.tank) p.tank.pres = p.pres;
  p.xp = xp;
  p.lvl = b.lvl;
  p.cls = b.cls;
  p.dead = !!(b.flags & DEAD);
  let t = p.tank;
  if (t && (t.dead || life !== p.life || !state.tanks.includes(t))) {
    if (!t.dead && life !== p.life) t.dead = true;
    if (life !== p.life || !t.dead) t = p.tank = null;
  }
  if (p.dead) {
    p.life = life;
    if (t && !t.dead) {
      // the kill message normally gets here first; this is the safety net
      t.dead = true;
    }
    return;
  }
  if (t && t.dead) return;
  if (!t) {
    t = p.tank = puppetTank(P_NID + p.idx, p);
    p.life = life;
    t.x = b.x;
    t.y = b.y;
    t.ang = b.ang;
  }
  t.name = p.name;
  t.st = st;
  t.xp = xp;
  dress(t, b.lvl, b.cls);
  joined(t, b.flags);
  t.hpf = b.hp;
  t.fire = !!(b.flags & FIRE);
  dropped(t, b.flags);
  t.shieldT = b.flags & SHIELD ? state.now + 0.3 : 0;
  addSnap(t, {t: sent, x: b.x, y: b.y, z: b.z, a: b.ang});
}
/** on its way down at the start of a battle royale: falling, or under a parachute (sim/drop.ts) */
function dropped(t: any, flags: number) {
  const d = (flags >> DROP) & 3;
  if (d === (t.soar ? SOARS : t.drop)) return;
  const was = t.drop,
    soared = t.soar;
  t.soar = d === SOARS;
  t.cut = (was === CHUTE && d === FALL) || (soared && !d);
  t.drop = t.soar ? 0 : d;
  // (down without a parachute: there is none to fall together)
  t.dropT = !d && was === FALL ? null : state.now;
}
/** which team it is in, and with that its colour */
function joined(t: any, flags: number) {
  const n = (flags >> TEAM) & 7;
  if (n === t.team) return;
  t.team = n;
  if (t.sk) dressBot(t);
  else if (n && t.bot) t.col = TEAMS[n]!.col;
  else if (t.pl) dressTank(t, t.pl.look);
}
const lastSeen = new Map<any, number>();
function readWorld(r: Reader, sent: number) {
  const clock = (r.u16() / 65535) * WEATHER_SPAN;
  // nudge the time of day instead of jumping, unless it is far off
  let d = clock - (((state.clock % WEATHER_SPAN) + WEATHER_SPAN) % WEATHER_SPAN);
  if (d > WEATHER_SPAN / 2) d -= WEATHER_SPAN;
  if (d < -WEATHER_SPAN / 2) d += WEATHER_SPAN;
  state.clock += Math.abs(d) > 2 ? d : d * 0.1;
  const now = performance.now(),
    byN = new Map<number, any>();
  for (const t of state.tanks) if (t.bot && t.nid != null && !t.dead) byN.set(t.nid, t);
  readHappening(r);
  readFinds(r);
  readHolds(r);
  readRivals(r);
  readRoyale(r);
  readWar(r);
  readJunk(r);
  const alive8 = (n: number) => Array.from({length: n / 8}, () => r.u8()),
    has = (m: number[], n: number) => !!(m[n >> 3] & (1 << (n & 7))),
    liveBots = alive8(BOTS);
  for (let n = r.u8(); n > 0; n--) {
    const nid = r.u8(),
      b = getBase(r);
    let t = byN.get(nid);
    if (!t) {
      if (now - (buried.get(nid) ?? -1e9) < 1500) continue;
      t = puppetTank(nid, null);
      t.x = b.x;
      t.y = b.y;
      t.ang = b.ang;
      byN.set(nid, t);
    }
    if (b.flags & BOSS && !t.boss) crownBoss(t);
    dress(t, b.lvl, b.cls);
    joined(t, b.flags);
    t.hpf = b.hp;
    t.fire = !!(b.flags & FIRE);
    dropped(t, b.flags);
    t.ai.e = ((b.flags >> 4) & 31) === net.idx + 1 ? state.P : null;
    lastSeen.set(t, now);
    addSnap(t, {t: sent, x: b.x, y: b.y, z: b.z, a: b.ang});
  }
  for (const [k, t] of byN) if (!has(liveBots, botNo(k)) || now - (lastSeen.get(t) ?? now) > 4000) ((t.dead = true), byN.delete(k));
  const liveGuards = alive8(GUARDS);
  for (const q of state.sold) if (!q.dead && q.nid != null && !has(liveGuards, q.nid)) q.dead = true;
  const ng = r.u8();
  if (ng) {
    const byG = new Map<number, any>();
    for (const q of state.sold) if (!q.dead) byG.set(q.nid, q);
    for (let i = 0; i < ng; i++) {
      const id = r.u8(),
        slot = id & 127,
        side = r.u8(),
        x = r.pos(),
        y = r.pos(),
        a = (r.u8() / 256) * Math.PI * 2,
        hp = r.frac();
      let q = byG.get(slot);
      if (!q) {
        if (now - (buried.get(G_NID + slot) ?? -1e9) < 1500) continue;
        q = puppetGuard(slot, id > 127, !!(side & 64));
        q.x = x;
        q.y = y;
        q.ang = a;
        q.air = side & 32 ? 1 : 0;
      }
      q.side = side & 31;
      q.hpf = hp;
      if (!q.pend?.length) q.hp = hp * q.mhp;
      addSnap(q, {t: sent, x, y, z: 0, a});
    }
  }
  for (let n = r.u8(); n > 0; n--) {
    const nid = r.u8(),
      c = r.u8(),
      sk = r.u32(),
      st = getStats(r),
      xp = r.u32(),
      name = r.str(),
      t = byN.get(nid);
    if (!t) continue;
    t.rv = rivalSeat(name);
    const col = t.rv ? rivalOf(t.rv)!.col : (PAL[c] ?? PAL[0]);
    if (sk) {
      if (t.sk !== sk && !t.boss) ((t.sk = sk), dressBot(t));
    } else if (!t.boss && !t.team && t.col !== col) t.col = col;
    t.st = st;
    t.xp = xp;
    t.name = name;
  }
  // crates
  const qn = r.u8(),
    alive = new Uint8Array(32);
  for (let i = 0; i < 32; i++) alive[i] = r.u8();
  const at: any[] = [];
  for (const s of state.shapes) if (!s.dead && s.nid != null) at[s.nid] = s;
  for (let i = 0; i < 256; i++) {
    const s = at[qn * PAGE + i];
    if (s && !(alive[i >> 3] & (1 << (i & 7)))) s.dead = true;
  }
  for (const [slot, t] of net.gone) if (now - t > 1500) net.gone.delete(slot);
  for (let n = r.u8(); n > 0; n--) {
    const u = r.u16(),
      slot = u & (SLOTS - 1),
      sp = openSp((u >> 11) & 3, u >> 13),
      k = sp ? 2 : (u >> 11) & 3,
      x = r.pos(),
      y = r.pos(),
      bio = sp ? state.ISL.biomeAt(x, y) : (BIO[u >> 13] ?? 'desert'),
      hp = r.frac();
    if (net.gone.has(slot)) continue;
    let s = at[slot];
    if (s && !s.dead && (s.k !== k || s.sp !== sp || (!sp && s.bio !== bio))) {
      s.dead = true;
      s = null;
    }
    if (!s || s.dead) at[slot] = s = puppetCrate(slot, k, bio, x, y, sp);
    s.tx = x;
    s.ty = y;
    s.hpf = hp;
    if (!s.pend?.length) s.hp = Math.max(0.1, hp * crateHp(s));
  }
}
/** when each numbered thing last died here, so a late packet can't bring it back */
const buried = new Map<number, number>();
export const bury = (o: any) => {
  if (o.sol) buried.set(G_NID + o.nid, performance.now());
  else if (o.bot && o.nid != null) buried.set(o.nid, performance.now());
};
export function resetSync() {
  classes();
  buried.clear();
  lastSeen.clear();
  crateAt.length = 0;
  free.crate = Array.from({length: SLOTS}, (_, i) => i);
  free.bot = [];
  free.guard = [];
  cursor = page = roster = tickN = 0;
}
export {isHuman};
