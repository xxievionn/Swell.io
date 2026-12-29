// The classes made for looking over the tank's shoulder. The first ones came from a game seen from above, with barrels all round. Here
// everything a gun does happens in front of you, where you look: grenades that bounce, shells lobbed over a hill, a wheel that rolls
// off, a shotgun, a sniper's cannon, and tanks that fight up close with claws, a hammer or a saw.
// They take the place of eleven older ones and keep their ids (saved games, accounts and the tree know them by those). "Classes made for
// third person" in Settings brings the old ones back.
import {asGun as G} from '../core/forms';

const claw = (side: number, o: any) =>
  G({a: 0, y: side * 0.55, l: 2.3, w: 0.62, orbit: 1, swing: side * 0.95, reach: 1.75, life: 0.13, pierce: 99, sp: 0, parry: 2, ...o});

export const AHEAD: Record<string, any> = {
  crab: {
    n: 'King Crab',
    r: 0.9,
    mv: 1.03,
    mv0: 1.13,
    tough: 0.86,
    d: 'Close combat. Two claws swipe in turns and knock shells out of the air.',
    tip: 'Drive at them as you swing to lunge, once every two seconds. You are a little faster and take less damage than a gun tank.',
    g: [claw(-1, {d: 1.95, lunge: 300}), claw(1, {d: 1.95, lunge: 300, ph: 0.5})],
  },
  thermidor: {
    n: 'Thermidor',
    r: 0.85,
    mv: 1.05,
    mv0: 1.17,
    tough: 0.76,
    d: 'Close combat. Red-hot claws: whoever they touch goes on burning.',
    tip: 'Swipe, back off, and let the fire finish the job. Lunge by driving at them.',
    g: [claw(-1, {d: 2.35, burn: 7, lunge: 330}), claw(1, {d: 2.35, burn: 7, lunge: 330, ph: 0.5})],
  },
  hermit: {
    n: 'Hermit',
    r: 1.9,
    mv: 0.98,
    mv0: 1.1,
    tough: 0.64,
    d: 'Close combat. A thick shell and a hammer that hits the ground so hard that everybody around it feels it.',
    tip: 'You take about a third less damage, so walk right in. The blow catches everyone near where the hammer lands.',
    g: [
      G({
        l: 2.5,
        w: 1,
        orbit: 1,
        swing: 0.25,
        reach: 2,
        slam: 1,
        life: 0.16,
        d: 3.2,
        sp: 0,
        pierce: 99,
        parry: 3,
        knock: 260,
        boom: 105,
        boomD: 4.5,
        lunge: 420,
      }),
    ],
  },
  weed: {
    n: 'Weed Whacker',
    r: 0.3,
    mv: 1.09,
    mv0: 1.2,
    tough: 0.78,
    d: 'Close combat. A saw in front that never stops, and cuts shells out of the air.',
    tip: 'Hold fire and keep the saw between you and them. It stops most of what they shoot at your front.',
    g: [
      G({
        l: 2.1,
        w: 0.7,
        orbit: 1,
        swing: 0.12,
        reach: 1.95,
        saw: 1,
        life: 0.1,
        d: 1.2,
        sp: 0,
        pierce: 99,
        parry: 1,
        lunge: 60,
        lunge1: 240,
      }),
    ],
  },
  compass: {
    n: 'Hot Potato',
    r: 1.35,
    d: 'Grenades that bounce twice, then blow. A direct hit blows at once.',
    tip: 'Bank them off a wall to hit somebody behind a corner. Aim a little short: they hop on towards your target.',
    g: [G({w: 1.15, l: 1.7, d: 0.9, z: 1.05, s: 1, life: 1.15, nade: 1, bounce: 2, boom: 100, boomD: 2.4, sp: 0.025})],
  },
  windrose: {
    n: 'Jumping Beans',
    r: 1.5,
    d: 'Three beans that hop along the ground and explode at every hop.',
    tip: 'Roll them down a road or into a base: one shot, up to twelve small blasts.',
    g: [-5, 0, 5].map((a, i) =>
      G({
        a,
        y: (i - 1) * 0.42,
        w: 0.55,
        l: 1.7,
        d: 0.6,
        z: 1,
        s: 0.95,
        life: 1.3,
        nade: 1,
        hop: 1,
        bounce: 3,
        boom: 66,
        boomD: 0.9,
        sp: 0.03,
      }),
    ),
  },
  pinwheel: {
    n: 'Runaway Wheel',
    r: 2,
    d: 'A burning wheel that rolls over the ground, runs through tanks and explodes at the end.',
    tip: 'It climbs hills and bounces off walls. Send it into a crowd or down a street.',
    g: [G({w: 1.3, l: 1.6, d: 2.2, z: 1.5, s: 0.95, life: 1.15, roll: 1, bounce: 3, pierce: 5, burn: 6, boom: 115, boomD: 2.6, sp: 0.01})],
  },
  lighthouse: {
    n: 'Lighthouse',
    r: 2.6,
    v: 1.35,
    d: 'One huge, dead straight shot at a time. It arrives almost at once and goes through 4 targets.',
    tip: 'The sniper. Zoom in, stay far away and make every shot count.',
    g: [G({l: 2.9, w: 0.62, s: 3, d: 5, z: 1.1, pierce: 4, sp: 0, life: 0.6})],
  },
  storm: {
    n: 'Storm Cloud',
    r: 1.7,
    d: 'Lobs a cloud high over walls and hills. Where it comes down, lightning strikes and jumps to 2 more.',
    tip: 'They cannot hide behind a wall from this. Aim ahead of somebody who moves.',
    g: [G({w: 1.2, l: 1.6, d: 1.4, z: 1.1, s: 0.85, life: 1.35, arc: 1, zap: 2, boom: 100, boomD: 2, sp: 0.02})],
  },
  seed: {
    n: 'Seed Spitter',
    r: 1.7,
    d: 'A mortar. The seed flies high over any cover and bursts into 8 shots where it lands.',
    tip: 'Shoot over walls and hills. Best against bases and whoever stands still.',
    g: [G({w: 1.15, l: 1.5, d: 2, z: 1.1, s: 0.85, life: 1.35, arc: 1, split: 8, splitD: 0.75, boom: 80, boomD: 1.4, sp: 0.02})],
  },
  mower: {
    n: 'Lawn Mower',
    r: 1.7,
    d: 'A shotgun: 9 pellets at once.',
    tip: 'Get close enough and one shot does the work of five. Useless far away.',
    g: [G({w: 1.25, l: 1.7, d: 0.62, z: 0.7, s: 1.25, life: 0.36, n: 9, sp: 0.13, rs: 0.12, flare: 1, pierce: 1})],
  },
};
/** their share in FAIR (data/guns.ts), measured the same way */
export const AHEAD_FAIR: Record<string, number> = {
  compass: 0.46,
  windrose: 0.64,
  pinwheel: 1.17,
  lighthouse: 0.92,
  storm: 0.62,
  seed: 0.73,
  mower: 0.7,
};
