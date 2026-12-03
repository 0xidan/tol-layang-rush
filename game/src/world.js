// The race itself: a countdown under the gantry, three laps of the
// circuit, and a finish the moment the car crosses the line at the end
// of lap 3. The world owns the track, the field and the player, steps
// them together, and keeps the race clock, the lap count and the live
// position — everything the HUD draws comes from here.

import { TOTAL_LAPS } from './config.js';
import { makeRandom } from './random.js';
import { buildTrack, loopPosition } from './track.js';
import { dealField, racePosition, updateField } from './traffic.js';
import { makePlayer, updatePlayer } from './player.js';

export const PHASE = { COUNTDOWN: 'countdown', RACING: 'racing', FINISHED: 'finished' };

export function makeWorld(seed) {
  const rng = makeRandom(seed);
  const track = buildTrack();
  const field = dealField(track, rng);
  return {
    seed,
    track,
    field,
    player: makePlayer(),
    phase: PHASE.COUNTDOWN,
    countdown: 3.2, // the gantry lights, then GO
    time: 0, // race clock, runs only while racing
    lapTimes: [],
    lapStartedAt: 0,
    hits: 0,
    topSpeedSeen: 0,
  };
}

// Which lap the player is on (1-based), from total distance raced.
export function currentLap(world) {
  const lap = Math.floor(world.player.distance / world.track.length) + 1;
  return Math.min(TOTAL_LAPS, Math.max(1, lap));
}

// Progress through the current lap, 0..1.
export function lapProgress(world) {
  return loopPosition(world.track, world.player.distance) / world.track.length;
}

// Advance the whole race one step.
export function updateWorld(world, input, dt) {
  if (world.phase === PHASE.COUNTDOWN) {
    world.countdown -= dt;
    if (world.countdown <= 0) world.phase = PHASE.RACING;
    return;
  }
  if (world.phase === PHASE.FINISHED) return;

  world.time += dt;
  const lapBefore = currentLap(world);

  updatePlayer(world.track, world.player, input, dt, () => {
    world.hits++;
  });
  updateField(world.track, world.field, dt, world.time);

  if (world.player.speed > world.topSpeedSeen) world.topSpeedSeen = world.player.speed;

  // Crossing the line ends the lap; ending lap 3 ends the race.
  if (currentLap(world) !== lapBefore) {
    world.lapTimes.push(world.time - world.lapStartedAt);
    world.lapStartedAt = world.time;
  }
  if (world.player.distance >= world.track.length * TOTAL_LAPS) {
    world.lapTimes.push(world.time - world.lapStartedAt);
    world.player.finished = true;
    world.phase = PHASE.FINISHED;
    world.finalPosition = racePosition(world.field, world.player.distance);
  }
}

// The player's live race position, 1..6.
export function playerPosition(world) {
  if (world.phase === PHASE.FINISHED && world.finalPosition) return world.finalPosition;
  return racePosition(world.field, world.player.distance);
}

// Format a race time as m:ss.cc — the shape the finish screen shows.
export function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) seconds = 0;
  const minutes = Math.floor(seconds / 60);
  const rest = seconds - minutes * 60;
  const whole = Math.floor(rest);
  const hundredths = Math.floor((rest - whole) * 100);
  return `${minutes}:${String(whole).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
}
