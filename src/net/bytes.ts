// Tiny binary packer: everything sent between players goes through these two classes.
import {WORLD} from '../core/math';

const text = new TextEncoder(),
  untext = new TextDecoder();

export class Writer {
  buf: Uint8Array;
  n = 0;
  private v: DataView;
  constructor(size = 4096) {
    this.buf = new Uint8Array(size);
    this.v = new DataView(this.buf.buffer);
  }
  u8(x: number) {
    this.v.setUint8(this.n, x);
    this.n += 1;
  }
  i8(x: number) {
    this.v.setInt8(this.n, Math.max(-128, Math.min(127, Math.round(x))));
    this.n += 1;
  }
  u16(x: number) {
    this.v.setUint16(this.n, x);
    this.n += 2;
  }
  i16(x: number) {
    this.v.setInt16(this.n, Math.max(-32768, Math.min(32767, Math.round(x))));
    this.n += 2;
  }
  u32(x: number) {
    this.v.setUint32(this.n, x >>> 0);
    this.n += 4;
  }
  /** 0..1 in one byte; anything above zero stays above zero */
  frac(x: number) {
    this.u8(x <= 0 ? 0 : Math.max(1, Math.min(255, Math.round(x * 255))));
  }
  /** a map coordinate in two bytes, less than a quarter of a unit apart */
  pos(x: number) {
    this.u16(Math.max(0, Math.min(65535, Math.round((x * 65535) / WORLD))));
  }
  ang(a: number) {
    this.u16(Math.round((a / (Math.PI * 2)) * 65536) & 65535);
  }
  str(s: string, max = 20) {
    const b = text.encode(s).slice(0, max);
    this.u8(b.length);
    this.buf.set(b, this.n);
    this.n += b.length;
  }
  at(i: number, x: number) {
    this.v.setUint8(i, x);
  }
  done(): Uint8Array {
    return this.buf.slice(0, this.n);
  }
}

export class Reader {
  n = 0;
  private v: DataView;
  constructor(readonly buf: Uint8Array) {
    this.v = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  }
  get left() {
    return this.buf.length - this.n;
  }
  u8() {
    return this.v.getUint8(this.n++);
  }
  i8() {
    return this.v.getInt8(this.n++);
  }
  u16() {
    this.n += 2;
    return this.v.getUint16(this.n - 2);
  }
  i16() {
    this.n += 2;
    return this.v.getInt16(this.n - 2);
  }
  u32() {
    this.n += 4;
    return this.v.getUint32(this.n - 4);
  }
  frac() {
    return this.u8() / 255;
  }
  pos() {
    return (this.u16() * WORLD) / 65535;
  }
  ang() {
    return (this.u16() / 65536) * Math.PI * 2;
  }
  str() {
    const l = this.u8();
    this.n += l;
    if (this.n > this.buf.length) throw new RangeError('short packet');
    return untext.decode(this.buf.subarray(this.n - l, this.n));
  }
}

/** newer-than for counters that wrap at 65536 */
export const after = (a: number, b: number) => ((a - b) & 65535) < 32768;

export function toBase64(b: Uint8Array): string {
  let s = '';
  for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192));
  return btoa(s);
}
export function fromBase64(s: string): Uint8Array {
  const t = atob(s),
    b = new Uint8Array(t.length);
  for (let i = 0; i < t.length; i++) b[i] = t.charCodeAt(i);
  return b;
}
