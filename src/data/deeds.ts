// The silly numbers, their medals, and the career ladder they feed. Lists only: src/game/deeds.ts does the counting.
//
// Every number has up to ten medals, from Rust to Mythic. What a medal takes is worked out from `r`, how much of the thing an hour of play
// brings (measured), so all of them fill up at about the same pace: the first after a few minutes, the last after some 200 hours. Records
// (`rec`) keep the highest value instead of adding up and have their own steps. To add one: a line in DEEDS and a deed('key', n) where it
// happens. A key is what is saved, so never reuse one.
/** pl: a place in a battle royale, kept as 101 less the place so that more is better */
export type Unit = 'n' | 'mi' | 'ft' | 's' | 'm' | 'mph' | 'pl';
export interface Deed {
  k: string;
  /** the line on the stats page */
  n: string;
  /** what its medals are called */
  t: string;
  u: Unit;
  /** in an hour of play, in the unit it is kept in: metres, seconds or pieces */
  r?: number;
  /** its own steps, in the same unit */
  at?: number[];
  /** a record: the highest counts */
  rec?: boolean;
  /** a number the account already keeps */
  me?: string;
}
const d = (k: string, n: string, t: string, u: Unit, r: number | number[], o: Partial<Deed> = {}): Deed => ({
  k,
  n,
  t,
  u,
  ...(Array.isArray(r) ? {at: r} : {r}),
  ...o,
});
const MI = 1609.344,
  FT = 0.3048,
  MPH = 0.44704;
const miles = (...l: number[]) => l.map(v => v * MI);

export const GROUPS: [string, Deed[]][] = [
  [
    'Behind the wheel',
    [
      d('mi', 'Miles driven', 'Road Trip', 'mi', 62000),
      d('sp', 'Miles at full sprint', 'Lead Foot', 'mi', 9000),
      d('bk', 'Miles driven while looking the other way', 'Eyes on the Road', 'mi', 9000),
      d('rd', 'Miles on actual roads', 'Law-Abiding', 'mi', 14000),
      d('nt', 'Miles driven in the dark', 'Night Shift', 'mi', 13000),
      d('up', 'Feet climbed', 'Mountain Goat', 'ft', 1200),
      d('br', 'Bridges crossed', 'Troll Toll', 'n', 9),
      d('tn', 'Full spins of the turret', 'Dizzy', 'n', 220),
      d('ai', 'Time in the air', 'Flying Lesson', 's', 15),
      d('tf', 'Tornado rides', 'Frequent Flyer', 'n', 0.6),
      d('li', 'Helicopter taxis taken', 'Taxi!', 'n', 1.5),
    ],
  ],
  [
    'Sightseeing',
    [
      d('wl', 'Time parked in lakes', 'Submarine', 's', 60),
      d('sw', 'Time in the snow', 'Snow Day', 's', 800),
      d('ju', 'Time in the jungle', 'Jungle Fever', 's', 500),
      d('de', 'Time in the desert', 'Sand Everywhere', 's', 300),
      d('be', 'Time at the beach', 'Beach Holiday', 's', 900),
      d('bu', 'Time spent being a bush', 'Shrubbery', 's', 60),
      d('st', 'Time standing still', 'Lawn Ornament', 's', 300),
      d('ht', 'Time wearing a hat', 'Mad Hatter', 's', 2600),
      d('dv', 'Places discovered', 'Are We There Yet', 'n', 25),
      d('rm', 'Time spent listening to a radio mast', 'Do You Copy', 's', 200),
    ],
  ],
  [
    'Pulling the trigger',
    [
      d('sh', 'Shells fired', 'Noise Complaint', 'n', 27000),
      d('hi', 'Shells that hit something', 'On Purpose', 'n', 14000),
      d('gr', 'Holes dug in the ground', 'Gardener', 'n', 7000),
      d('fi', 'Fish startled', 'Gone Fishing', 'n', 250),
      d('ro', 'Trees and rocks shot', 'Nature Hater', 'n', 1800),
      d('wa', 'Walls shot', 'Bad Decorator', 'n', 900),
      d('bo', 'Shells bounced', 'Trick Shot', 'n', 900),
      d('za', 'Lightning jumps', 'Shock Therapy', 'n', 900),
      d('tr', 'Time holding the trigger', 'Finger Cramp', 's', 3000),
      d('au', 'Time on auto fire', 'Look, No Hands', 's', 700),
      d('zo', 'Time spent squinting down the scope', 'Squinter', 's', 300),
      d('dm', 'Damage dealt', 'Property Damage', 'n', 130000),
    ],
  ],
  [
    'Wreckage',
    [
      d('ki', 'Tanks destroyed', 'Scrap Dealer', 'n', 110, {me: 'kills'}),
      d('so', 'Soldiers sent home', 'Early Retirement', 'n', 110),
      d('sq', 'Soldiers run over', 'Speed Bumps', 'n', 12),
      d('cr', 'Crates smashed', 'Unboxing', 'n', 1700),
      d('ca', 'Purple caches cracked', 'Purple Rain', 'n', 420),
      d('dp', 'Depots emptied', 'Bulk Buyer', 'n', 4),
      d('hb', 'Crates headbutted to death', 'Headbutt', 'n', 60),
      d('ra', 'Tanks rammed to death', 'Insurance Claim', 'n', 2),
      d('co', 'Commanders destroyed', 'Regime Change', 'n', 4, {me: 'rivals'}),
      d('bs', 'Bosses destroyed', 'Boss Fight', 'n', 0.8),
      d('tk', 'Supply trucks robbed', 'Porch Pirate', 'n', 2),
      d('gs', 'Gunships shot down', 'No-Fly Zone', 'n', 0.6),
      d('hu', 'Friends destroyed', 'Friendship Over', 'n', 4),
      d('bx', 'Strongboxes cracked', 'Safecracker', 'n', 25),
      d('gc', 'Golden crates caught', 'Gold Rush', 'n', 3),
      d('bh', 'Bounties collected', 'Bounty Hunter', 'n', 2),
    ],
  ],
  [
    'Style points',
    [
      d('cl', 'Kills close enough to smell', 'Personal Space', 'n', 12),
      d('fa', 'Kills from over 60 m', 'Postal Service', 'n', 14),
      d('nk', 'Kills in the dark', 'Bump in the Night', 'n', 25),
      d('lk', 'Kills while nearly dead', 'Tis but a Scratch', 'n', 3),
      d('ak', 'Kills in mid-air', 'Death from Above', 'n', 0.8),
      d('bk2', 'Kills from inside a bush', 'Killer Shrub', 'n', 2),
      d('wk', 'Kills from inside a lake', 'Sea Monster', 'n', 2),
      d('rv', 'Revenges served', 'Best Served Cold', 'n', 2),
      d('bi', 'Kills of tanks 10+ levels above you', 'Giant Slayer', 'n', 6),
      d('pk', 'Recruits picked on', 'Big Meanie', 'n', 30),
      d('mu', 'Double kills and better', 'Two for One', 'n', 25),
      d('sd', 'Streaks ended', 'Party Pooper', 'n', 2),
      d('cc', 'Close calls survived', 'Nine Lives', 'n', 4),
    ],
  ],
  [
    'Things we don’t talk about',
    [
      d('di', 'Times destroyed', 'Practice', 'n', 9),
      d('dh', 'Times destroyed by a friend', 'Trust Issues', 'n', 2),
      d('dw', 'Times destroyed by weather, crates or gravity', 'It Was the Wind', 'n', 0.4),
      d('dt', 'Damage taken', 'Punching Bag', 'n', 24000),
      d('he', 'Health patched up', 'Duct Tape', 'n', 22000),
      d('lo', 'Time spent nearly dead', 'Living on the Edge', 's', 90),
      d('bl', 'Bases lost', 'Finders Keepers', 'n', 3),
      d('me', 'Time hiding in the menu', 'Bathroom Break', 's', 200),
      d('ma', 'Times the map was opened', 'Lost Again', 'n', 8),
    ],
  ],
  [
    'Battle royale',
    [
      d('ry', 'Battle royales played', 'Contestant', 'n', 3, {me: 'royales'}),
      d('wi', 'Battle royales won', 'Last One Standing', 'n', [1, 2, 3, 5, 8, 12, 20, 35, 60, 100], {me: 'wins'}),
      d('to', 'Best place', 'Podium Material', 'pl', [51, 61, 71, 76, 81, 86, 91, 96, 98, 100], {me: 'top', rec: true}),
      d('rs', 'Time spent in the storm', 'Bad Weather', 's', 60),
    ],
  ],
  [
    'Dedication',
    [
      d('se', 'Time in a tank', 'No Sunlight', 's', 3600, {me: 'secs'}),
      d('xp', 'XP in all', 'Number Go Up', 'n', 600000, {me: 'xp'}),
      d('lv', 'Levels gained', 'Ding', 'n', 160),
      d('pt', 'Upgrade points spent', 'Big Spender', 'n', 130),
      d('ev', 'Guns evolved', 'Midlife Crisis', 'n', 9),
      d('ba', 'Bases taken', 'Real Estate', 'n', 9, {me: 'bases'}),
      d('pr', 'Prestiges', 'Here We Go Again', 'n', [1, 2, 4, 7, 11, 16, 25, 40, 65, 100], {me: 'pres'}),
      d('ga', 'Lobbies played with friends', 'Has Friends', 'n', 1),
      d('dy', 'Days you came back', 'One More Game', 'n', [2, 3, 5, 7, 10, 15, 25, 50, 75, 100]),
    ],
  ],
  [
    'Personal records',
    [
      d('Tl', 'Highest level', 'Top Shelf', 'n', [10, 20, 30, 40, 50, 60, 70, 80, 90, 100], {me: 'best', rec: true}),
      d(
        'Ts',
        'Top speed',
        'Speeding Ticket',
        'mph',
        [60, 80, 90, 100, 110, 120, 130, 140, 155, 170].map(v => v * MPH),
        {rec: true},
      ),
      d('Tf', 'Longest kill', 'Lucky Shot', 'm', [30, 45, 60, 70, 80, 90, 100, 110, 125, 140], {rec: true}),
      d('Tk', 'Longest kill streak', 'On a Roll', 'n', [2, 4, 7, 10, 15, 20, 30, 45, 70, 100], {rec: true}),
      d('Tm', 'Most kills in four seconds each', 'Combo', 'n', [2, 3, 4, 5, 6, 7, 8, 9, 10, 12], {rec: true}),
      d('Tt', 'Longest life', 'Survivor', 's', [120, 300, 600, 900, 1500, 2400, 3600, 5400, 7200, 10800], {rec: true}),
      d('Td', 'Farthest drive in one life', 'Sunday Drive', 'mi', miles(0.5, 1, 2, 5, 10, 15, 25, 40, 60, 100), {rec: true}),
      d('Tb', 'Most bases held at once', 'Landlord', 'n', [1, 2, 3, 5, 7, 10, 14, 18, 23, 28], {rec: true}),
    ],
  ],
];
export const DEEDS: Deed[] = GROUPS.flatMap(g => g[1]);

// ---------- medals ----------
/** the ten metals, for medals and for every ten ranks */
export const METALS: [string, string][] = [
  ['Rust', '#b0673f'],
  ['Tin', '#a7aba3'],
  ['Bronze', '#cd8a45'],
  ['Iron', '#8d9aa6'],
  ['Steel', '#a9c4da'],
  ['Silver', '#e3e8ec'],
  ['Gold', '#f6bf3a'],
  ['Platinum', '#8fe3d4'],
  ['Diamond', '#7cc4ff'],
  ['Mythic', '#ff7ad1'],
];
/** the hours of play each metal stands for */
export const HOURS = [0.1, 0.3, 0.8, 2, 5, 12, 28, 60, 110, 200];
const ROUND = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10],
  CLOCK = [5, 10, 15, 20, 30, 45, 60, 90, 120, 180, 300, 420, 600, 900, 1200, 1800, 2700];
const nearest = (l: number[], v: number) => l.reduce((a, b) => (Math.abs(Math.log(b / v)) < Math.abs(Math.log(a / v)) ? b : a));
/** a number people like to read */
const nice = (v: number): number => {
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  return nearest(ROUND, v / p) * p;
};
const sizeOf = (u: Unit) => (u === 'mi' ? MI : u === 'ft' ? FT : u === 'mph' ? MPH : 1);
export const LADDER: Record<string, number[]> = {};
for (const q of DEEDS) {
  if (q.at) {
    LADDER[q.k] = q.at;
    continue;
  }
  const c = sizeOf(q.u),
    l: number[] = [];
  for (const h of HOURS) {
    const v = (q.r! * h) / c;
    let n = q.u === 's' ? (v < 3200 ? nearest(CLOCK, v) : nice(v / 3600) * 3600) : nice(v);
    if (q.u === 'n' || q.u === 'ft') n = Math.round(n);
    // always more than the one before, also for things that hardly ever happen
    const last = l.length ? l[l.length - 1] / c : 0;
    if (n <= last) n = q.u === 'n' || q.u === 'ft' ? last + 1 : last * 1.5;
    l.push(n * c);
  }
  LADDER[q.k] = l;
}
/** how many medals a number has earned */
export const medals = (k: string, v: number): number => {
  const l = LADDER[k];
  let n = 0;
  while (n < l.length && v >= l[n] - 1e-6) n++;
  return n;
};
/** what n medals of one kind are worth: 1 for the first, 2 for the second, up to 10 for the last */
export const worthOf = (n: number) => (n * (n + 1)) / 2;

const small = (v: number) => (v < 10 ? Math.floor(v * 10 + 1e-6) / 10 : Math.floor(v + 1e-6)).toLocaleString();
export function say(u: Unit, v: number): string {
  if (u === 'mi') return small(v / MI) + ' mi';
  if (u === 'ft') return Math.floor(v / FT + 1e-6).toLocaleString() + ' ft';
  if (u === 'mph') return Math.floor(v / MPH + 1e-6) + ' mph';
  if (u === 'm') return Math.floor(v).toLocaleString() + ' m';
  if (u === 'pl') return v > 0 ? '#' + (101 - v) : '–';
  if (u === 'n') return Math.floor(v + 1e-6).toLocaleString();
  const s = Math.floor(v);
  return s < 60
    ? s + ' s'
    : s < 3600
      ? Math.floor(s / 60) + ' min' + (s < 600 && s % 60 ? ` ${s % 60} s` : '')
      : s < 36e4
        ? Math.floor(s / 3600) + ' h' + (s % 3600 >= 60 ? ` ${Math.floor((s % 3600) / 60)} min` : '')
        : Math.floor(s / 3600).toLocaleString() + ' h';
}

// ---------- the career ----------
export const TOP_RANK = 100;
/** the points rank r takes: quick at first, and about 110 hours for the last. Fixed numbers, so a new medal never takes a rank away */
export const rankAt = (r: number) => (r <= 1 ? 0 : Math.max(2 * (r - 1), Math.round(2600 * Math.pow((r - 1) / (TOP_RANK - 1), 1.25))));
export const careerOf = (pts: number) => {
  let r = 1;
  while (r < TOP_RANK && pts >= rankAt(r + 1)) r++;
  return r;
};
export const CAREER: string[] =
  `Fresh Meat|Loose Bolt|Spare Part|Speed Bump|Crate Kicker|Paint Scratcher|Puddle Jumper|Bush Enthusiast|Learner Driver|Barely Licensed
Backseat Gunner|Pothole Inspector|Fender Bender|Rust Bucket|Professional Target|Wrong-Way Driver|Mud Magnet|Oil Leak|Sunday Driver|Parking Violation
Box Whisperer|Junk Collector|Tin Opener|Gravel Chewer|Fish Botherer|Tree Trimmer|Horn Honker|Snack Smuggler|Map Holder|Mildly Dangerous
Dent Dealer|Noise Machine|Lead Sprinkler|Bridge Troll|Turret Twister|Smoke Signal|Scrap Magnet|Traffic Problem|Loud Neighbor|Certified Nuisance
Crater Maker|Fuse Lighter|Bumper Buster|Armored Raccoon|Shell Shocker|Steel Potato|Midnight Mechanic|Angry Toaster|Tread Shredder|Public Hazard
Wrecking Ball|Boom Operator|Diesel Goblin|Iron Pancake|Turbo Badger|Chaos Intern|Rolling Disaster|Gunpowder Gourmet|Convoy Bandit|Menace to Society
Roadkill Chef|Tank Whisperer|Siege Goose|Thunder Bucket|Metal Gremlin|Blast Enthusiast|Cannon Cowboy|Havoc Accountant|Fortress Flipper|Chief Chaos Officer
Apex Lawnmower|Doom Buggy|Warhead Waiter|Kaboom Consultant|Armageddon Taxi|Artillery Artist|Mayhem Manager|Storm Chaser|Crown Collector|Island Landlord
Walking Earthquake|Nightmare Fuel|Extinction Event|Titanium Tyrant|Boss of Bosses|Unpaid Final Boss|Destroyer of Weekends|Sleep Is for Tanks|Volcano With Wheels|Weapon of Mass Distraction
Living Legend|Unkillable Uncle|Cosmic Road Rage|Emperor of Explosions|Myth on Treads|Galaxy Brain Gunner|The Tank Your Tank Fears|Ruler of Everything|One Rank to Go|TankNite`
    .split(/[|\n]/)
    .map(s => s.trim());
export const metalOf = (r: number) => METALS[Math.min(9, Math.floor((r - 1) / 10))];
/** headgear and flags you earn on the way: number in the garage's list, rank */
export const HAT_RANK: Record<number, number> = {
  24: 4,
  25: 8,
  26: 13,
  27: 18,
  28: 24,
  29: 30,
  30: 37,
  31: 45,
  32: 53,
  33: 62,
  34: 72,
  35: 85,
  36: 100,
  // the second batch, in the gaps
  73: 15,
  76: 29,
  75: 47,
  74: 75,
};
export const FLAG_RANK: Record<string, number> = {
  Banana: 6,
  'Fried egg': 11,
  Smiley: 16,
  Fishbone: 21,
  Checkered: 27,
  Toast: 33,
  Bullseye: 41,
  'Warning: goose': 49,
  Rainbow: 57,
  'Black hole': 67,
  'Golden tank': 78,
  'TankNite crown': 92,
  Loading: 10,
  Throne: 23,
  'Dumpster fire': 39,
  'Blue screen': 60,
  Biohazard: 82,
  'Final boss': 96,
};
