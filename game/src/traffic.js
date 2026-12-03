// The other cars on the tol layang: five rival racers who run the same
// three laps you do, and the ordinary traffic — trucks, angkot, slow
// hatchbacks — that turns the circuit into an obstacle course. Rivals
// have pace and a favourite lane; traffic just rolls along and gets in
// everybody's way.

import { RIVAL_COLORS, SEGMENT_LENGTH, TOP_SPEED, TRAFFIC_KINDS } from './config.js';
import { loopPosition, segmentAt } from './track.js';

const LANE_OFFSETS = [-0.62, 0, 0.62];

// A rival racer: a full race distance (laps included), a pace close to
// the player's, and enough lane sense to pull out around slow traffic.
function makeRival(rng, index, startDistance) {
  return {
    isRival: true,
    name: `R${index + 1}`,
    color: RIVAL_COLORS[index],
    distance: startDistance,
    speed: 0,
    pace: rng.range(0.86, 0.97), // fraction of top speed it can hold
    offset: LANE_OFFSETS[index % LANES_SAFE],
    targetOffset: LANE_OFFSETS[index % LANES_SAFE],
    width: 0.56,
    kind: 'rival',
    wobble: rng.range(0, Math.PI * 2),
  };
}

const LANES_SAFE = 3;

// One piece of traffic, parked on the loop at a fixed distance ahead.
function makeTraffic(rng, distance) {
  const spec = rng.pick(TRAFFIC_KINDS);
  return {
    isRival: false,
    name: spec.kind,
    color: spec.color,
    distance,
    speed: TOP_SPEED * spec.speed,
    pace: spec.speed,
    offset: rng.pick(LANE_OFFSETS) + rng.range(-0.08, 0.08),
    targetOffset: 0,
    width: spec.width,
    kind: spec.kind,
    wobble: 0,
  };
}

// Deal the field: rivals gridded around the player, traffic spread over
// the whole loop so every lap meets fresh obstacles.
export function dealField(track, rng) {
  const rivals = [];
  for (let i = 0; i < 5; i++) {
    // Two rivals ahead of the line, three behind (they lap-count from
    // negative distance until they cross it).
    const grid = [-2, -1, 1, 2, 3][i] * SEGMENT_LENGTH * 6;
    rivals.push(makeRival(rng, i, grid));
  }
  const traffic = [];
  const count = 46;
  for (let i = 0; i < count; i++) {
    const at = (i / count) * track.length + rng.range(0, SEGMENT_LENGTH * 8);
    if (at < SEGMENT_LENGTH * 10) continue; // keep the start clear
    traffic.push(makeTraffic(rng, at));
  }
  return { rivals, traffic };
}

// Move every car one step. Rivals chase their pace, brake for the car in
// front and change lanes to pass; traffic holds its speed and lane.
export function updateField(track, field, dt, time) {
  const everyone = [...field.rivals, ...field.traffic];
  for (const car of everyone) {
    if (car.isRival) updateRival(track, car, everyone, dt, time);
    car.distance += car.speed * dt;
  }
  // Keep each segment's car list fresh for rendering and collisions.
  for (const seg of track.segments) seg.cars = [];
  for (const car of everyone) {
    const seg = segmentAt(track, loopPosition(track, car.distance));
    seg.cars.push(car);
  }
}

function updateRival(track, car, everyone, dt, time) {
  const seg = segmentAt(track, loopPosition(track, car.distance));
  // Corners cost pace: the harder the bend, the slower the target.
  const cornerFactor = 1 - Math.min(0.34, Math.abs(seg.curve) * 0.055);
  let target = TOP_SPEED * car.pace * cornerFactor;

  // Look ahead: a slower car in my lane means brake, then pull out.
  let blocked = false;
  for (const other of everyone) {
    if (other === car) continue;
    const gap = forwardGap(track, car.distance, other.distance);
    if (gap > 0 && gap < SEGMENT_LENGTH * 5 && Math.abs(other.offset - car.offset) < 0.55) {
      blocked = true;
      if (gap < SEGMENT_LENGTH * 2.2) target = Math.min(target, other.speed * 0.96);
      if (car.targetOffset === car.offset) {
        const free = LANE_OFFSETS.filter((lane) => Math.abs(lane - other.offset) > 0.6);
        if (free.length) car.targetOffset = free.sort((a, b) => Math.abs(a - car.offset) - Math.abs(b - car.offset))[0];
      }
    }
  }
  if (!blocked && Math.abs(car.targetOffset - car.offset) < 0.05) {
    // Drift back toward a home lane when the road ahead is clear.
    car.targetOffset = LANE_OFFSETS[Math.floor(time / 9 + car.wobble) % LANES_SAFE];
  }

  const steerRate = 0.9;
  car.offset += Math.max(-steerRate * dt, Math.min(steerRate * dt, car.targetOffset - car.offset));

  const accel = car.speed < target ? TOP_SPEED / 6 : -TOP_SPEED * 0.9;
  car.speed += accel * dt;
  if (car.speed > target) car.speed = Math.max(target, car.speed - TOP_SPEED * 0.6 * dt);
  if (car.speed < 0) car.speed = 0;
}

// Distance from a to b going forward around the loop, in world units.
export function forwardGap(track, from, to) {
  const len = track.length;
  return (((to - from) % len) + len) % len;
}

// Race position of the player: 1 + the rivals ahead on total distance.
export function racePosition(field, playerDistance) {
  let ahead = 0;
  for (const rival of field.rivals) if (rival.distance > playerDistance) ahead++;
  return ahead + 1;
}

// The whole field sorted by total distance, leader first.
export function standings(field, player) {
  const rows = field.rivals.map((r) => ({ name: r.name, distance: r.distance, isPlayer: false }));
  rows.push({ name: 'YOU', distance: player.distance, isPlayer: true });
  return rows.sort((a, b) => b.distance - a.distance);
}
