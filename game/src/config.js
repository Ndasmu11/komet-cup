// Every number the game is tuned by, in one place: the pitch's geometry,
// the ball's physics, a player's legs and lungs, and the two clubs' kits.
// A tweak is one edit here and the code that reads it stays readable.

export const WORLD = { width: 1280, height: 720 };

// The pitch is a rectangle with goals cut into its short ends. Coordinates are
// world pixels, origin top-left, so x grows toward the right goal.
export const PITCH = {
  x0: 70,
  x1: 1210,
  y0: 50,
  y1: 670,
  goalHalfHeight: 86,
  goalDepth: 30,
  boxDepth: 168,
  boxHalfHeight: 220,
  sixYardDepth: 66,
  sixYardHalf: 132,
  spotInset: 118,
  cornerRadius: 14,
};

export const BALL = {
  radius: 7,
  groundDrag: 1.15, // exponential decay per second, on the grass
  airDrag: 0.22,
  gravity: 1250,
  bounce: 0.42,
  maxSpeed: 1050,
  goalHeight: 46, // a ball higher than this crosses over the bar
  controlHeight: 26, // a player can only trap a ball below this
};

export const PLAYER = {
  radius: 11,
  walkSpeed: 168,
  sprintSpeed: 242,
  keeperSpeed: 205,
  accel: 980,
  separation: 27,
  controlRadius: 23,
  kickCooldown: 0.22,
  staminaMax: 100,
  sprintDrain: 21,
  regen: 9,
  pressDrain: 6,
  tiredBelow: 32,
  tackleRange: 25,
  tacklePerSecond: 2.4,
  tacklePerSecondSprinting: 4.2,
  tackleCooldown: 0.55,
};

export const MATCH = {
  minutes: 90,
  secondsPerGameMinute: 1, // one real second is one game minute: a match is 90 real seconds
  kickoffPause: 1.1,
  goalPause: 2.8,
  halfTimePause: 2.4,
  restartPause: 0.9,
};

export const KITS = [
  {
    name: 'KOMET FC',
    short: 'KOM',
    shirt: '#2f6df6',
    trim: '#ffd23f',
    shorts: '#123a8a',
    keeper: '#ffd23f',
    keeperShorts: '#1b2340',
  },
  {
    name: 'MAGMA FC',
    short: 'MAG',
    shirt: '#e24532',
    trim: '#f6efe0',
    shorts: '#5e1410',
    keeper: '#3ddc97',
    keeperShorts: '#0f2a22',
  },
];

export const SKINS = ['#8a5a3b', '#c98a5e', '#6b4028', '#e0b08a', '#a86b45', '#7a4a30', '#d9a06e', '#5a3520'];

// A small deterministic PRNG (mulberry32) so a screenshot seed replays the
// same match every time, while a normal game just uses Math.random.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function random() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
