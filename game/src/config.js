// TOL LAYANG RUSH — tuning constants and the night palette.
// Every number the rest of the game plays by lives here, so the feel of
// the race can be retuned in one place.

export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 720;

// The road: three lanes on an elevated deck, drawn in segments.
export const SEGMENT_LENGTH = 200; // world units per road segment
export const RUMBLE_LENGTH = 3; // segments per rumble-strip colour band
export const ROAD_WIDTH = 2100; // half-width of the deck in world units
export const LANES = 3;
export const CAMERA_HEIGHT = 1050;
export const CAMERA_DEPTH = 0.84; // projection factor, ~68 degree fov
export const DRAW_DISTANCE = 180; // segments drawn ahead of the camera
export const FOG_DENSITY = 5;

// The race: three laps of the closed circuit, six cars on the road.
export const TOTAL_LAPS = 3;
export const RIVAL_COUNT = 5;

// Player physics, in world units per second.
export const TOP_SPEED = SEGMENT_LENGTH * 60; // 200 km/h at full chat
export const NITRO_SPEED = SEGMENT_LENGTH * 78; // 260 km/h on the bottle
export const ACCEL = TOP_SPEED / 4.5;
export const BRAKE = -TOP_SPEED * 1.1;
export const COAST = -TOP_SPEED / 9;
export const OFFROAD_SLOWDOWN = -TOP_SPEED * 0.75;
export const CENTRIFUGAL = 0.31; // how hard a corner throws the car out
export const NITRO_TIME = 1.6; // seconds of boost per bottle
export const NITRO_REFILL = 6; // seconds before the bottle is full again
export const SPIN_TIME = 1.1; // seconds lost to a spin after a hit

// Display speed: world speed mapped onto the speedo.
export const kmh = (speed) => Math.round((speed / TOP_SPEED) * 200);

// The night palette: asphalt grey, amber street light, cyan neon.
export const COLORS = {
  skyTop: '#070b1d',
  skyBottom: '#1b2b52',
  moon: '#dfe9ff',
  skylineFar: '#101a38',
  skylineNear: '#0a1128',
  windowLit: '#ffd98a',
  windowCyan: '#7fe7ff',
  deckDark: '#2c2f36',
  deckLight: '#34373f',
  rumbleA: '#c8352c',
  rumbleB: '#e8e6df',
  laneLine: '#f5c542',
  edgeLine: '#e8ecf2',
  barrier: '#454b57',
  barrierLight: '#ffb347',
  gantry: '#20242e',
  gantrySign: '#0e2a3a',
  neonCyan: '#19d3ff',
  neonPink: '#ff3d7f',
  neonAmber: '#ffb347',
  carPlayer: '#ffcf3f',
  carPlayerTrim: '#15161c',
  headlight: '#fff6c9',
  taillight: '#ff2a2a',
  nitroFlame: '#57e6ff',
};

// Rival liveries — each rival reads as its own car at a glance.
export const RIVAL_COLORS = ['#37c978', '#e8e6df', '#3f8cff', '#ff3d7f', '#9a6bff'];

// Traffic kinds: slow and wide, slower and narrow, plain slow.
export const TRAFFIC_KINDS = [
  { kind: 'truck', width: 0.92, speed: 0.34, color: '#b8bec9' },
  { kind: 'angkot', width: 0.62, speed: 0.42, color: '#2e9e5b' },
  { kind: 'hatch', width: 0.58, speed: 0.5, color: '#c94f30' },
];
