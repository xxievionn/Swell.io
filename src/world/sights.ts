// Landmarks: one of a kind, at most one of each per match. This file says where they belong and what is solid.
// src/render/sights.ts draws them. (u: forwards, v: to the side, both from the middle of the landmark.)
export interface Plan {
  /** a solid piece from (u1,v1) to (u2,v2). hw: half its thickness, h: height, shot: stops shells */
  wall(u1: number, v1: number, u2: number, v2: number, hw: number, h: number, kind: string, shot?: number, cap?: number): any;
  loot(u: number, v: number, k?: number, z?: number): void;
}
export interface Sight {
  name: string;
  bio: string;
  r: number;
  guards: number;
  elite?: boolean; // held by special ops
  /** it stands by the sea: how far from the water its middle is, at least and at most */
  sea?: [number, number];
  /** and which way its front (u) points there */
  faces?: 'sea' | 'land';
  plan(p: Plan): void;
}
const round = (p: Plan, u: number, v: number, r: number, h: number, shot = 1) => p.wall(u, v, u, v, r, h, '', shot);
/** tank traps on the landing beach */
export const HOGS = [
  [150, -95],
  [185, -10],
  [160, 95],
  [215, 175],
  [225, -170],
  [-40, 185],
];
export const SIGHTS: Record<string, Sight> = {
  // ---------- beach ----------
  ops: {
    name: 'Special ops camp',
    bio: 'beach',
    r: 290,
    guards: 5,
    elite: true,
    plan(p) {
      for (const m of [-1, 1]) {
        p.wall(-130, m * 135, -40, m * 135, 42, 60, '');
        p.wall(135, m * 85, 215, m * 85, 27, 30, '');
      }
      p.wall(30, -205, 30, -150, 15, 34, '');
      p.wall(30, 150, 30, 205, 15, 34, '');
      round(p, -205, 0, 12, 190);
      p.loot(-20, 0);
      p.loot(-125, 0);
      p.loot(110, 0, 1);
      p.loot(-60, 230, 1);
    },
  },
  landing: {
    name: 'Landing craft',
    bio: 'beach',
    sea: [400, 760],
    faces: 'land',
    r: 300,
    guards: 2,
    plan(p) {
      for (const m of [-1, 1]) p.wall(-140, m * 62, 70, m * 62, 9, 66, '');
      p.wall(-150, -46, -150, 46, 24, 104, '');
      for (const [u, v] of HOGS) round(p, u, v, 20, 38);
      p.loot(-70, 0);
      p.loot(20, 0);
      p.loot(110, 170, 1);
      p.loot(110, -170, 1);
    },
  },
  battery: {
    name: 'Coastal battery',
    bio: 'beach',
    sea: [420, 860],
    faces: 'sea',
    r: 300,
    guards: 3,
    plan(p) {
      for (let i = 0; i < 8; i++) {
        const a = 0.95 + i * 0.555,
          b = a + 0.46;
        p.wall(Math.cos(a) * 158, Math.sin(a) * 158, Math.cos(b) * 158, Math.sin(b) * 158, 16, 58, '');
      }
      round(p, 0, 0, 58, 100);
      p.wall(-235, -38, -235, 38, 42, 66, '');
      p.loot(98, 0);
      p.loot(-90, 60);
      p.loot(-90, -60, 1);
      p.loot(60, 225, 1);
    },
  },
  light: {
    name: 'Lighthouse',
    bio: 'beach',
    sea: [340, 760],
    r: 240,
    guards: 2,
    plan(p) {
      round(p, 0, 0, 74, 330);
      p.wall(-175, 70, -125, 70, 42, 70, '');
      p.loot(125, -60);
      p.loot(110, 90, 1);
      p.loot(-60, -140);
    },
  },
  // ---------- jungle ----------
  bunker: {
    name: 'Jungle bunker',
    bio: 'jungle',
    r: 270,
    guards: 3,
    plan(p) {
      p.wall(-70, 0, 10, 0, 78, 82, '');
      round(p, 95, 145, 34, 60);
      p.wall(120, -130, 120, -50, 15, 34, '');
      p.wall(150, 30, 150, 80, 15, 34, '');
      p.loot(125, -15);
      p.loot(-20, 155);
      p.loot(-60, -150);
      p.loot(-190, 30, 1);
    },
  },
  tree: {
    name: 'Lookout tree',
    bio: 'jungle',
    r: 300,
    guards: 0,
    plan(p) {
      round(p, 0, 0, 88, 420);
      for (let i = 0; i < 6; i++) {
        const a = i * 1.047 + 0.3;
        p.wall(Math.cos(a) * 95, Math.sin(a) * 95, Math.cos(a + 0.16) * 200, Math.sin(a + 0.16) * 200, 15, 34, '');
      }
      p.loot(150, 5);
      p.loot(-150, -5);
      p.loot(75, -165, 1);
      p.loot(-75, 170, 1);
    },
  },
  plane: {
    name: 'Downed bomber',
    bio: 'jungle',
    r: 330,
    guards: 2,
    plan(p) {
      p.wall(-190, 0, 95, 0, 42, 84, '');
      p.wall(30, 60, 10, 255, 30, 22, '', 0);
      p.wall(-60, -195, -40, -195, 26, 170, '');
      p.loot(130, 140);
      p.loot(-110, 130);
      p.loot(80, -130, 1);
      p.loot(-190, -120, 1);
    },
  },
  // ---------- tundra ----------
  sub: {
    name: 'Trapped submarine',
    bio: 'tundra',
    sea: [1500, 3600],
    r: 340,
    guards: 2,
    plan(p) {
      p.wall(-235, 0, 215, 0, 50, 62, '');
      p.wall(-20, 0, 50, 0, 26, 150, '');
      p.loot(20, 125);
      p.loot(-140, -130);
      p.loot(170, -120, 1);
      p.loot(-170, 140, 1);
    },
  },
  medic: {
    name: 'Field hospital',
    bio: 'tundra',
    r: 270,
    guards: 0,
    plan(p) {
      for (const m of [-1, 1]) p.wall(-190, m * 90, -150, m * 90, 50, 66, '');
      p.wall(20, 190, 110, 190, 32, 66, '');
      p.loot(0, 0);
      p.loot(80, -190, 1);
    },
  },
  radar: {
    name: 'Radar station',
    bio: 'tundra',
    r: 310,
    guards: 3,
    elite: true,
    plan(p) {
      round(p, -70, -70, 92, 96);
      round(p, 125, 95, 34, 150);
      p.wall(-60, 165, 60, 165, 40, 72, '');
      p.wall(145, -150, 145, -60, 38, 72, '');
      round(p, -205, 95, 14, 200);
      p.loot(45, 20);
      p.loot(-150, 170, 1);
      p.loot(60, -190);
    },
  },
  // ---------- plains ----------
  heli: {
    name: 'Landing zone',
    bio: 'plains',
    r: 270,
    guards: 3,
    plan(p) {
      p.wall(-50, 0, 45, 0, 36, 82, '');
      p.wall(-195, 0, -90, 0, 11, 78, '');
      p.wall(-60, -205, 20, -205, 34, 56, '');
      p.loot(105, 85);
      p.loot(105, -85);
      p.loot(-110, 110, 1);
      p.loot(-20, 190, 1);
    },
  },
  mill: {
    name: 'Windmill',
    bio: 'plains',
    r: 260,
    guards: 0,
    plan(p) {
      round(p, 0, 0, 66, 235);
      p.wall(-60, 160, 20, 160, 26, 40, '');
      p.loot(130, 40);
      p.loot(-130, -60, 1);
      p.loot(60, -140);
    },
  },
  balloon: {
    name: 'Observation balloon',
    bio: 'plains',
    r: 220,
    guards: 0,
    plan(p) {
      p.wall(-140, -20, -140, 40, 40, 62, '');
      round(p, 115, -105, 24, 30);
      p.loot(0, 0);
      p.loot(60, 130, 1);
      p.loot(-60, -140, 1);
    },
  },
  // ---------- desert ----------
  rocket: {
    name: 'Missile site',
    bio: 'desert',
    r: 290,
    guards: 3,
    elite: true,
    plan(p) {
      round(p, 0, 0, 58, 400);
      p.wall(-108, -22, -108, 22, 28, 380, '');
      round(p, 60, 190, 48, 100);
      round(p, -70, 195, 48, 100);
      p.wall(-60, -200, 60, -200, 38, 66, '');
      p.loot(130, 0);
      p.loot(110, -120);
      p.loot(-190, -90, 1);
      p.loot(-190, 90, 1);
    },
  },
  pump: {
    name: 'Oil pump',
    bio: 'desert',
    r: 240,
    guards: 0,
    plan(p) {
      p.wall(-85, 0, 45, 0, 34, 62, '');
      round(p, -60, 155, 46, 86);
      round(p, 55, 160, 46, 86);
      p.loot(60, -120);
      p.loot(-120, -120, 1);
      p.loot(170, 40, 1);
    },
  },
  arch: {
    name: 'Red arch',
    bio: 'desert',
    r: 320,
    guards: 0,
    plan(p) {
      p.wall(-20, -205, 20, -205, 70, 300, '');
      p.wall(-15, 205, 15, 205, 64, 300, '');
      p.loot(0, 0);
      p.loot(160, 80, 1);
      p.loot(-160, -80, 1);
    },
  },
};
/** the field hospital's pad: tanks parked on it are patched up quickly */
export const PAD = 128;
