// The elevated circuit: a closed loop of road segments above the city.
// Each segment carries a curve value (how hard the road bends while you
// cross it) and the deck height at its far end, so the tol layang can
// climb, fall and sweep between the towers. Overhead gantries stand at
// fixed segments; segment 0 is the start/finish line and wears the
// checkered gantry.

import { SEGMENT_LENGTH, RUMBLE_LENGTH } from './config.js';

const LENGTH_SHORT = 12;
const LENGTH_MEDIUM = 25;
const LENGTH_LONG = 50;

const CURVE = { NONE: 0, EASY: 2, MEDIUM: 4, HARD: 6 };
const HILL = { NONE: 0, LOW: 20, MEDIUM: 40, HIGH: 60 };

// One segment of road. p1/p2 are the world heights at its near/far ends,
// curve bends the road, gantry marks an overhead sign bridge.
function makeSegment(index, curve, yNear, yFar, gantry) {
  return {
    index,
    curve,
    yNear,
    yFar,
    gantry: gantry || '',
    fog: Math.exp(0), // filled by the renderer per frame
    cars: [], // traffic and rivals standing on this segment
    band: Math.floor(index / RUMBLE_LENGTH) % 2,
  };
}

// Append a stretch of road: ease in for `enter` segments, hold the curve
// for `hold`, ease out for `leave`, climbing by `hill` in total.
function addRoad(segments, enter, hold, leave, curve, hill) {
  const startY = segments.length === 0 ? 0 : segments[segments.length - 1].yFar;
  const endY = startY + hill * SEGMENT_LENGTH * 0.55;
  const total = enter + hold + leave;
  for (let n = 0; n < enter; n++) {
    const t = n / total;
    segments.push(makeSegment(segments.length, curve * easeIn(t), startY + (endY - startY) * easeInOut(t), startY + (endY - startY) * easeInOut((n + 1) / total)));
  }
  for (let n = 0; n < hold; n++) {
    const t = (enter + n) / total;
    segments.push(makeSegment(segments.length, curve, startY + (endY - startY) * easeInOut(t), startY + (endY - startY) * easeInOut((enter + n + 1) / total)));
  }
  for (let n = 0; n < leave; n++) {
    const t = (enter + hold + n) / total;
    segments.push(makeSegment(segments.length, curve * easeOut(t), startY + (endY - startY) * easeInOut(t), startY + (endY - startY) * easeInOut((enter + hold + n + 1) / total)));
  }
}

const easeIn = (t) => t * t;
const easeOut = (t) => 1 - (1 - t) * (1 - t);
const easeInOut = (t) => t * t * (3 - 2 * t);

// The circuit itself, in driving order: out of the toll gate, a climb
// past the towers, two sweepers, the S-curves over the interchange, a
// downhill run and the long front straight back to the gantry.
export function buildTrack() {
  const segments = [];
  addRoad(segments, LENGTH_MEDIUM, LENGTH_MEDIUM, LENGTH_MEDIUM, CURVE.NONE, HILL.NONE); // front straight
  addRoad(segments, LENGTH_MEDIUM, LENGTH_MEDIUM, LENGTH_MEDIUM, CURVE.EASY, HILL.LOW); // climbing right
  addRoad(segments, LENGTH_MEDIUM, LENGTH_MEDIUM, LENGTH_MEDIUM, CURVE.MEDIUM, HILL.MEDIUM); // tower sweeper
  addRoad(segments, LENGTH_SHORT, LENGTH_SHORT, LENGTH_SHORT, CURVE.NONE, HILL.LOW); // breath
  addRoad(segments, LENGTH_MEDIUM, LENGTH_MEDIUM, LENGTH_MEDIUM, -CURVE.MEDIUM, HILL.NONE); // left over the interchange
  addRoad(segments, LENGTH_SHORT, LENGTH_SHORT, LENGTH_SHORT, CURVE.HARD, -HILL.LOW); // S-curve in
  addRoad(segments, LENGTH_SHORT, LENGTH_SHORT, LENGTH_SHORT, -CURVE.HARD, HILL.NONE); // S-curve out
  addRoad(segments, LENGTH_LONG, LENGTH_LONG, LENGTH_LONG, CURVE.EASY, -HILL.MEDIUM); // the long downhill
  addRoad(segments, LENGTH_MEDIUM, LENGTH_MEDIUM, LENGTH_MEDIUM, -CURVE.EASY, -HILL.LOW); // settling left
  addRoad(segments, LENGTH_LONG, LENGTH_MEDIUM, LENGTH_LONG, CURVE.NONE, HILL.NONE); // back straight to the line

  // The heights already sum back to zero around the loop by design
  // (every climb is paid back by a descent), so the deck joins itself.

  // Gantries: the checkered finish gantry on the line, plain sign
  // gantries spread around the lap.
  const total = segments.length;
  segments[0].gantry = 'finish';
  for (let i = 55; i < total; i += 62) segments[i].gantry = 'sign';

  return {
    segments,
    segmentCount: total,
    length: total * SEGMENT_LENGTH,
  };
}

// The segment holding world position z (wraps around the loop).
export function segmentAt(track, z) {
  const n = track.segmentCount;
  const index = Math.floor(z / SEGMENT_LENGTH) % n;
  return track.segments[(index + n) % n];
}

// Position along the loop in [0, length), however far a car has driven.
export function loopPosition(track, distance) {
  const len = track.length;
  return ((distance % len) + len) % len;
}

// The mini-map outline: the loop as a closed 2D path. The segments'
// curves are integrated into a heading, rescaled so the headings sum
// to exactly one full turn — the path therefore closes into the real
// shape of this circuit, not a decoration.
export function trackOutline(track) {
  const totalCurve = track.segments.reduce((sum, seg) => sum + seg.curve, 0);
  const turnPerCurve = (Math.PI * 2) / totalCurve;
  const points = [];
  let x = 0;
  let y = 0;
  let heading = -Math.PI / 2;
  const step = 4;
  for (let i = 0; i < track.segmentCount; i += step) {
    points.push({ x, y });
    for (let j = 0; j < step && i + j < track.segmentCount; j++) {
      heading += track.segments[i + j].curve * turnPerCurve;
    }
    x += Math.cos(heading) * step * 10;
    y += Math.sin(heading) * step * 10;
  }
  // Normalise into a 1 x 0.62 box.
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const scale = Math.min(1 / (maxX - minX), 0.62 / (maxY - minY));
  return points.map((p) => ({ x: (p.x - minX) * scale, y: (p.y - minY) * scale }));
}

// Where along the outline a loop position falls, for the mini-map dots.
export function outlinePointAt(outline, track, distance) {
  const frac = loopPosition(track, distance) / track.length;
  const at = frac * (outline.length - 1);
  const i = Math.floor(at);
  const rest = at - i;
  const a = outline[i];
  const b = outline[Math.min(i + 1, outline.length - 1)];
  return { x: a.x + (b.x - a.x) * rest, y: a.y + (b.y - a.y) * rest };
}
