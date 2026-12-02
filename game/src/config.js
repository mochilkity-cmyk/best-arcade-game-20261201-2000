// Lumen Reef — every number the game plays by, in one place.
// Tuning lives here so a wave, a speed or a score is one edit, not a hunt.
export const FIELD = { width: 960, height: 640 };

export const PLAYER = {
  radius: 16,
  speed: 265,
  dashSpeed: 580,
  dashTime: 0.18,
  dashCooldown: 1.2,
  invulnTime: 1.5,
};

export const MOTE = { radius: 7, points: 10, target: 6, spawnEvery: 0.9 };
export const EMBER = { radius: 10, points: 50, spawnEvery: 7.0 };

export const COMBO_WINDOW = 3.0; // seconds a chain may rest between motes
export const LIVES_START = 3;

/** Motes to gather before a wave clears. */
export const WAVE_QUOTA = (wave) => 10 + 3 * wave;
/** Points for clearing a wave, before the combo multiplier. */
export const WAVE_BONUS = (wave) => 200 + 50 * wave;

export const FISH = {
  radius: 15,
  baseSpeed: 105,
  speedPerWave: 20,
  baseCount: 2,
  countPerWave: 1,
  maxCount: 8,
};
export const JELLY = { radius: 18, baseSpeed: 40, speedPerWave: 5, firstWave: 2 };
export const URCHIN = { radius: 14, firstWave: 3, perWave: 2, maxCount: 10 };

/** Fixed step the world advances in; the loop accumulates real time into these. */
export const STEP = 1 / 60;

/** What stepWorld reports, as a bitmask, so the shell can ring a sound per event. */
export const EVENT = {
  NONE: 0,
  PICKUP: 1,
  EMBER: 2,
  HIT: 4,
  WAVE_CLEAR: 8,
  OVER: 16,
  DASH: 32,
};

export const COLORS = {
  deepTop: '#06283d',
  deepBottom: '#020d1a',
  reefFar: '#0a3a4d',
  reefNear: '#0d4a5e',
  coral: '#ff7a59',
  coralDeep: '#c94f6d',
  mote: '#ffe066',
  ember: '#ff9f43',
  fish: '#ff5d73',
  jelly: '#c77dff',
  urchin: '#8d99ae',
  player: '#7ef0d4',
  playerGlow: '#2ec4b6',
  hud: '#eafcff',
  hudDim: '#9fd8e8',
  danger: '#ff5d73',
};
