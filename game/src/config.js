// Sky Courier — Ring Run over the Green Valley.
// config.js: every tunable number in one place. No other file hard-codes a
// balance value, so the whole difficulty curve is tuned from here.

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const HORIZON_Y = 300; // screen y of the horizon at rest
export const FOCAL = 420; // perspective focal length for the chase projection

// Flight model.
export const PLANE = {
  minAlt: 40, // feet; below this the wheels kiss the grass
  maxAlt: 620, // feet; the service ceiling
  startAlt: 220,
  minSpeed: 70, // knots
  maxSpeed: 190,
  cruiseSpeed: 118,
  accel: 26, // knots per second of throttle
  turnRate: 150, // feet per second of lateral travel at full stick
  climbRate: 150, // feet per second at full stick
  bankMax: 0.55, // radians of visual bank
  pitchMax: 0.22,
};

// Valley: the corridor the plane flies down. x is lateral feet from centre.
export const VALLEY_HALF_WIDTH = 900;

// Rings: the delivery targets.
export const RING = {
  radius: 90, // feet; the hole the plane must thread
  firstAt: 1400, // feet ahead when a run starts
  gapMin: 900, // feet between rings, shrinks with level
  gapMax: 1500,
  countPerLevel: 12, // rings to finish a delivery run
};

// Pickups and hazards.
export const FUEL = {
  start: 100,
  drainPerSec: 1.1, // plus throttle
  drainThrottle: 0.9,
  canValue: 34,
  canEveryRings: 4, // a fuel can rides with every 4th ring
};
export const HULL = { max: 3 }; // hits before the plane goes down
export const CLOUD = { radius: 110, damage: 1 };
export const BIRD = { radius: 26, damage: 1 };

// Difficulty: each level adds speed and clutter.
export const LEVEL = {
  speedPerLevel: 9, // knots added to the cruise speed
  cloudsPerLevel: 2, // extra storm clouds per level
  birdsPerLevel: 1,
  gapShrinkPerLevel: 40, // feet off the ring gap, to a floor
  gapFloor: 620,
};

// Scoring.
export const SCORE = {
  ring: 100,
  comboStep: 25, // extra per combo step
  fuelCan: 25,
  levelBonus: 500,
  fuelBonusPerUnit: 2, // leftover fuel at level end
};

export const STEP = 1 / 60; // fixed simulation step, seconds

// Palette: golden hour over a green valley.
export const COLORS = {
  skyTop: '#2f6fb2',
  skyMid: '#7fb2dd',
  skyLow: '#f7c98b',
  sunCore: '#fff3c4',
  sunGlow: '#ffcf7d',
  mountainFar: '#8aa8c8',
  mountainNear: '#5d7d5a',
  fieldA: '#7fae4e',
  fieldB: '#6b9a3e',
  fieldC: '#a8b45a',
  river: '#5fa8d3',
  road: '#8a7a5f',
  runway: '#3c3f45',
  runwayMark: '#f5f2e6',
  cloud: '#ffffff',
  storm: '#5a5f6e',
  ring: '#ffd23e',
  ringGlow: '#ff9d00',
  fuelCan: '#39d353',
  bird: '#2b2b33',
  planeBody: '#e8452c',
  planeWing: '#f6f1e7',
  planeTrim: '#1d3557',
  hud: '#eaf6ff',
  hudDim: '#9fc6e0',
  hudWarn: '#ff5a4e',
  hudGood: '#7dff8a',
};
