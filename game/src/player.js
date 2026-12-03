// The player's sedan: throttle, brake, steering, drift and the nitro
// bottle. The car is a distance along the loop plus a lateral offset in
// lane units (-1 is the left edge of the deck, +1 the right). Corners
// throw it outward, the rumble strips and the grass-green median slow
// it, and traffic — if you touch it — spins it.

import {
  ACCEL, BRAKE, CENTRIFUGAL, COAST, NITRO_REFILL, NITRO_SPEED, NITRO_TIME,
  OFFROAD_SLOWDOWN, SEGMENT_LENGTH, SPIN_TIME, TOP_SPEED,
} from './config.js';
import { loopPosition, segmentAt } from './track.js';

export function makePlayer() {
  return {
    distance: 0, // total distance raced, laps included
    offset: 0, // lateral position across the deck
    speed: 0,
    steerVisual: 0, // smoothed steering, leans the drawn car
    nitro: 1, // bottle charge, 0..1
    nitroActive: 0, // seconds of boost left
    spin: 0, // seconds of spin left after a hit
    drift: 0, // 0..1, how sideways the car is travelling
    finished: false,
  };
}

const clampOffset = (v) => Math.max(-1.35, Math.min(1.35, v));

// Advance the player one step against the keyboard state. `onHit` is
// called with the car that was hit, if any.
export function updatePlayer(track, player, input, dt, onHit) {
  const seg = segmentAt(track, loopPosition(track, player.distance));
  const speedRatio = player.speed / TOP_SPEED;

  // Steering: faster cars answer the wheel more gently.
  const steer = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const steerRate = 2.1 * (1 - speedRatio * 0.35);
  player.offset += steer * steerRate * dt * Math.max(0.25, speedRatio);
  player.steerVisual += (steer - player.steerVisual) * Math.min(1, dt * 8);

  // The corner pushes the car toward the outside of the bend.
  player.offset -= seg.curve * CENTRIFUGAL * speedRatio * speedRatio * dt * 2.2;

  // Drift builds when steering hard at speed, and scrubs speed off.
  const drifting = Math.abs(steer) > 0 && speedRatio > 0.62 && Math.abs(seg.curve) >= 2;
  player.drift = Math.max(0, Math.min(1, player.drift + (drifting ? dt * 3 : -dt * 2.4)));

  // Nitro: Space spends the bottle; it refills over time.
  if (input.nitro && player.nitro >= 0.99 && player.spin <= 0) {
    player.nitroActive = NITRO_TIME;
  }
  if (player.nitroActive > 0) {
    player.nitroActive -= dt;
    player.nitro = Math.max(0, player.nitroActive / NITRO_TIME);
  } else if (player.nitro < 1) {
    player.nitro = Math.min(1, player.nitro + dt / NITRO_REFILL);
  }

  // Throttle, brake, coast — and the spin, which kills the drive.
  const ceiling = player.nitroActive > 0 ? NITRO_SPEED : TOP_SPEED;
  if (player.spin > 0) {
    player.spin -= dt;
    player.speed = Math.max(0, player.speed + BRAKE * dt);
  } else if (input.up) {
    player.speed += ACCEL * dt;
  } else if (input.down) {
    player.speed += BRAKE * dt;
  } else {
    player.speed += COAST * dt;
  }
  if (player.drift > 0.4) player.speed += OFFROAD_SLOWDOWN * 0.35 * dt;

  // Off the deck's edge (past the rumble) the car drags hard.
  if (Math.abs(player.offset) > 1.02) player.speed += OFFROAD_SLOWDOWN * dt;

  player.speed = Math.max(0, Math.min(ceiling, player.speed));
  player.offset = clampOffset(player.offset);
  player.distance += player.speed * dt;

  // Collisions: overlap a car on my segment and it costs a spin.
  if (player.spin <= 0 && player.speed > 0) {
    const here = segmentAt(track, loopPosition(track, player.distance));
    for (const car of here.cars) {
      const carPos = loopPosition(track, car.distance);
      const myPos = loopPosition(track, player.distance);
      let gap = Math.abs(carPos - myPos);
      gap = Math.min(gap, track.length - gap);
      if (gap < SEGMENT_LENGTH * 0.9 && Math.abs(car.offset - player.offset) < (car.width + 0.52) * 0.5) {
        if (player.speed > car.speed + 40) {
          player.spin = SPIN_TIME;
          player.speed = car.speed * 0.4;
          player.drift = 1;
          if (onHit) onHit(car);
        } else {
          player.speed = Math.min(player.speed, car.speed);
        }
      }
    }
  }
  return seg;
}
