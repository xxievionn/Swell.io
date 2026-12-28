// Everything Sergeant Grudge says in boot camp. Only words: when he says them is in game/camp.ts.
// [W] becomes a key. {drive}, {fire} and so on become the keys, buttons or thumbs of whatever the player holds (HOLD).
// How to write for him: one idea to a line, short enough to read while driving, and every joke has to carry the lesson with it.

export type Device = 'pc' | 'pad' | 'touch';
/** what things are called on each */
export const HOLD: Record<Device, Record<string, string>> = {
  pc: {
    look: 'Move the mouse to look around',
    keys: '[W] forward   [S] back   [A] left   [D] right',
    go: '[W]',
    aim: 'the mouse',
    fire: '[Left click]',
    zoom: '[Right click]',
    sprint: '[Shift]',
    jump: '[Space]',
    auto: '[E]',
    points: 'Hold [Tab], then click',
    wheel: '[Tab]',
    choose: 'Press [F], then choose with a number key',
    pick: 'Then press its number',
    tree: '[T]',
    next: '[Enter]',
  },
  pad: {
    look: 'Move the right stick to look around',
    keys: 'Push the left stick in all four directions',
    go: 'the left stick',
    aim: 'the right stick',
    fire: '[RT]',
    zoom: '[LT]',
    sprint: '[Left stick click]',
    jump: '[A]',
    auto: '[X]',
    points: 'D-pad [up] [down] to choose, [right] to add',
    wheel: 'the D-pad',
    choose: '[A] takes the first gun, a number key any other',
    pick: 'Then press [A], or its number',
    tree: '[Y]',
    next: '[Enter]',
  },
  touch: {
    look: 'Drag your right thumb to look around',
    keys: 'Push your left thumb in all four directions',
    go: 'your left thumb',
    aim: 'your right thumb',
    fire: 'hold your right thumb down',
    zoom: '[Zoom]',
    sprint: '',
    jump: '[Jump]',
    auto: '',
    points: 'Tap the [+] on the left',
    wheel: '[Stats]',
    choose: 'Tap one of the guns on the left',
    pick: 'Then tap one',
    tree: 'the tree button',
    next: '',
  },
};
export interface Lesson {
  /** what he says when it begins */
  say: string[];
  /** what there is to do, on the line under it */
  order: string;
  /** when nothing happens */
  nag: string[];
  /** when it is done */
  ok: string[];
}
export const SAY = {
  look: {
    say: [
      'Well, well. Somebody pressed the button marked “tutorial”. On purpose.',
      'I am Sergeant Grudge. You are a waste of good fuel. We’ll get along great. Look around. Use {aim}.',
    ],
    order: '{look}',
    nag: [
      'Look. Around. With {aim}. I’ve met sandbags with more curiosity.',
      'Take your time. The enemy always waits for people like you. Oh no, wait, he doesn’t.',
    ],
    ok: ['Congratulations. You have a neck.', 'It turns! I’ll alert the generals.'],
  },
  keys: {
    say: ['Now the hard part: moving. {go} goes forward. The others go everywhere else. Try all four directions. Breathe.'],
    order: '{keys}',
    nag: [
      'Four directions, genius. You’ve found some of them. Go find the rest.',
      'It’s a tank, not a sofa. Move it. ALL the ways it moves.',
    ],
    ok: ['All four directions. Somewhere, your mother is weeping with pride.'],
  },
  drive: {
    say: [
      'See the gate? The big thing that GLOWS? Drive through it. All three of them.',
      'You drive where you LOOK. Look left, go forward, end up left. It’s called steering. It’s been around a while.',
    ],
    order: 'Drive through the glowing gates',
    nag: [
      'The gate is amber. It glows. There’s an arrow on top of it. What else do you need, a pony?',
      'Point your face at the gate. Then {go}. I can’t make this simpler. I’ve tried. Medically.',
    ],
    ok: ['Three out of three. And the gates weren’t even shooting back.'],
  },
  sprint: {
    say: ['Straight road. Hold {sprint} and this bucket of bolts actually hurries.'],
    order: 'Hold {sprint} and drive down the strip',
    nag: [
      'Hold {sprint}. HOLD it. While driving. Two things at once, I know, I know.',
      'I’ve seen glaciers with more ambition. {sprint}. Now.',
    ],
    ok: ['Look at that. Almost a jog. But you fire HALF as fast while you sprint. So sprint to places, not at people.'],
  },
  jump: {
    say: ['There’s a bar across the road. You can cry about it, or you can press {jump}.', 'Yes, the tank jumps. No, nobody knows why.'],
    order: 'Drive at the bar and press {jump}',
    nag: [
      'You don’t go THROUGH the bar. You go OVER it. {jump}.',
      'Drive first, then {jump} just before the bar. Not after. After is called a crash.',
    ],
    ok: [
      'Eleven tons of steel, soaring like a fridge off a roof. The next jump takes three and a half seconds to load, so don’t waste it showing off.',
    ],
  },
  range: {
    say: ['Round the corner to the firing range. Follow the giant amber light. I ordered it in “idiot size” just for you.'],
    order: 'Drive into the ring of light',
    nag: ['Ring of light. On the ground. Next to the sign that says RANGE. In letters bigger than your future.'],
    ok: [],
  },
  shoot: {
    say: [
      'See the little cross in the middle of your screen? The gun points where the cross points. Put it on a target. Then {fire}. Boom.',
      'They’re plywood. They can’t move, and they can’t hate you like I do. It’s almost a fair fight.',
    ],
    order: 'Cross on the target, then {fire}',
    nag: [
      'They are STANDING STILL. They’ve been standing still since Tuesday. Shoot them.',
      'Cross. Target. {fire}. In that order, Picasso.',
    ],
    ok: ['Three dead planks. The forest trembles.'],
  },
  zoom: {
    say: ['One more, way out back. Hold {zoom} to zoom in. It’s like squinting, but it works.'],
    order: 'Hold {zoom} to zoom, then hit the far target',
    nag: ['Hold {zoom}, put the cross on the tiny target, shoot. It isn’t tiny, by the way. It’s FAR. We’ll do geography later.'],
    ok: ['You hit something you could barely see. Usually that’s how my recruits hit ME.'],
  },
  auto: {
    say: [
      'Finger tired already, sweetheart? Press {auto} once and the gun fires by itself. You let go, it doesn’t.',
      'You still have to AIM it. It’s auto FIRE, not auto WIN. Sweep that cross along the whole row.',
    ],
    order: 'Press {auto} for auto fire, then sweep across the row',
    nag: ['{auto}. One press. Then point it at things. The gun does the rest. It’s the smart one on this team.'],
    ok: ['Five boards, and no fingers harmed. How the hell did we win wars before this?'],
  },
  hold: {
    say: ['Now press {auto} again to stop, before you shoot something I have to fill in a form for.'],
    order: 'Press {auto} again to stop firing',
    nag: ['It’s STILL FIRING. Do you hear that? That’s taxpayers’ money. {auto}.'],
    ok: ['Silence. My favorite thing about you so far.'],
  },
  armory: {
    say: [
      'Everything you blow up pays XP. That’s the thin amber bar down there. Fill it and you gain a level.',
      'Nearly every level gives you a point, and points make you less pathetic. To the armory. Move.',
    ],
    order: 'Drive under the crane in the armory',
    nag: ['The ARMORY. Big amber crane. Straight on. You can’t miss it. Well. YOU can.'],
    ok: [],
  },
  stats: {
    say: [
      'Nine points, nine upgrades. {points}. One in EACH, so you know what the hell you’re buying.',
      'The world stops while you choose. Only when you play alone! In a lobby they’ll shoot you while you read.',
    ],
    order: '{points}: one point in each upgrade',
    nag: [
      '{wheel}. The upgrades. They won’t buy themselves, and neither will I.',
      'Still points left. They don’t earn interest, you know.',
    ],
    ok: ['All nine. Each one goes up to ten. Pick a few that fit how you fight, instead of licking every cookie on the plate.'],
  },
  gun: {
    say: [
      'I’ve bumped you to level 15. You didn’t earn it. At 15 you trade that peashooter for a real gun. {choose}.',
      'That’s your PATH. Every gun leads to its own bigger guns at level 30, and again at 45. Like a tattoo: choose, regret, live with it.',
    ],
    order: '{choose}',
    nag: ['{choose}. New gun. Free of charge. I’ve never had to talk anybody INTO a bigger gun before.'],
    ok: [],
  },
  exam: {
    say: [
      'Final exam. Two targets, and two live idiots in tanks who shoot BACK. I told them you said something about their mothers.',
      'These ones MOVE, and shells take time to get there. So don’t aim where he is. Aim where he’s GOING. And keep moving yourself. Go!',
    ],
    order: 'Clear the yard',
    nag: [
      'The yard, recruit! Things in it are still alive! That’s the opposite of clear!',
      'Hiding behind a box is fine. LIVING there is not.',
    ],
    ok: ['Everything’s dead, and it isn’t you. I owe the cook ten bucks.'],
  },
  end: {
    say: ['One last thing. Drive into the circle under the flag, so I can pretend to be proud of you.'],
    order: 'Drive into the circle',
    nag: ['Circle. Flag. You. Tonight, if possible.'],
    ok: [],
  },
} satisfies Record<string, Lesson>;
export type LessonId = keyof typeof SAY;

/** what each upgrade does, in the order of STATS: the plain truth first, in capitals, then his opinion */
export const STAT_SAY = [
  'MAX HEALTH. How much of a beating you take before you go up in flames. You’ll want this. I’ve seen you drive.',
  'FIRE RATE. More shells every second. For people who miss a lot. So: you.',
  'SHOT SPEED. Shells get there sooner, so a moving target has less time to laugh at you.',
  'SHOT SIZE. Bigger shells that hit more easily, and a bit more damage. Compensating? Good. It works.',
  'SHOT RANGE. Shells fly further, and the further they flew, the harder they hit. Cowards love it. I love it.',
  'MOVE SPEED. Faster driving, sharper turns, quicker stops. Running away is a tactic too. Yours, mostly.',
  'PENETRATION. Grow up. Shells bite deeper into tanks, and with every second point they go through one more of them.',
  'HEALTH REGEN. Your tank patches itself up faster, and starts sooner after a fight. Pairs well with hiding behind a rock.',
  'SHOT DAMAGE. Every shell hurts more. That’s it. That’s the whole upgrade. Even you got that one.',
];
/** what happens on the way */
export const ASIDE = {
  gate: ['One gate. Hold the front page.', 'Two. My grandmother is faster, and she’s been dead since spring.'],
  wall: [
    'That’s a wall. Walls are solid. Write that down.',
    'You hit it again. Did it say something about you?',
    'The wall is winning, recruit.',
  ],
  late: ['Didn’t I say HOLD {sprint}? I’m sure I said that. Do it anyway. I’ve got all day. You don’t.'],
  miss: [
    'You missed a thing that is STANDING STILL.',
    'The target’s fine, by the way. It’s asking if YOU’RE okay.',
    'Lower. Higher. Oh, who am I kidding. Put the CROSS on the TARGET.',
  ],
  zoomless: ['You hit it without zooming. Show-off. Hold {zoom} anyway. I want to see it.'],
  clicked: ['Very heroic. I said {auto}. Put the boards back up, boys.'],
  early: ['Hands OFF the upgrades. Did I say upgrades? I’ll say when it’s upgrades.'],
  twice: ['One in EACH. That one’s had its dinner. Pick another.', 'Same one again. Bold. Wrong, but bold. ANOTHER one.'],
  half: ['Keys [1] to [9] do the same without the wheel. For people in a hurry. Or on fire.'],
  cards: ['Read the cards. READ them. The bars show what gets better and what gets worse. {pick}.'],
  picked: [
    'The {name}. Interesting choice. Wrong, but interesting. At level 30 it leads to a bigger one. {tree} shows you every path there is.',
    'The {name}! Of course you did. The next, bigger gun comes at level 30. {tree} shows you the whole tree, and everything you just missed.',
  ],
  shot: ['That noise? That was YOU, getting shot. Try not standing there.', 'Every hole in that tank comes out of your pay.'],
  saved: ['I told them to go easy on you, or you’d be scrap by now. Out there nobody will. MOVE.'],
  down: ['One idiot down. The other one just wrote his will.'],
  lost: ['Where the hell do you think you’re going? The lesson’s HERE. Get back.'],
  back: ['Nice try. Nobody leaves boot camp early. I’ve been trying for thirty years.'],
};
/** how it went: up to so many seconds, and what he thinks of that */
export const VERDICT: [number, string, string][] = [
  [
    100,
    'Suspiciously good',
    'That fast? Either you’re a natural or you’ve done this before and came back for the insults. Either way: get out of my base.',
  ],
  [150, 'Almost a soldier', 'I’ve seen worse. I’ve also seen better, every single day, for thirty years. But worse too. Dismissed.'],
  [
    225,
    'Barely acceptable',
    'You can drive, you can shoot, and you only embarrassed all of us the whole time. The enemy won’t know what missed him.',
  ],
  [
    1e9,
    'Technically alive',
    'I’ve had dental work that went quicker. But you finished, and so did my will to live. Good luck out there. You’ll need all of it.',
  ],
];
/** what there was no time for: [key, what it does]. A phone has no keys, so there it is only the rest */
export const MORE: [string, string][] = [
  ['M', 'The whole island. Click it to set a marker. It’s called a map. Officers get lost with those.'],
  ['X', 'Drops a marker where you aim, so your friends can ignore it.'],
  ['C', 'Hold to talk to your party without typing. Sadly, they can answer.'],
  ['Esc', 'The menu, with every setting there is. Also the coward’s way out.'],
];
export const MORE_ALL = [
  'Crates, soldiers and tanks all pay XP. Towns pay one and a half times as much, and the main base twice.',
  'In a battle royale, stay inside the white circle on your map. The storm outside doesn’t care how your day was.',
  'Drive up to a base and stay there to take it. Then it repairs you. It’s the only thing here that will ever be nice to you.',
];
