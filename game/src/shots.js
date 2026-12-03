// Staged scenes for the entry's screenshots. Each scene deals the
// world from its seed, then places the player, the rivals and a few
// pieces of traffic exactly where the shot needs them; the game then
// runs a handful of honest simulation steps and renders the frame. The
// screenshots are the game's own rendering of a race that could be
// played to this exact moment — nothing is drawn for the camera alone.

import { NITRO_TIME, TOP_SPEED } from './config.js';
import { loopPosition } from './track.js';
import { PHASE } from './world.js';

// Move one piece of traffic of the given kind to a spot ahead of the
// player, in the given lane offset.
function placeTraffic(world, kind, aheadBy, offset) {
  const car = world.field.traffic.find((c) => c.kind === kind && !c.staged);
  if (!car) return;
  car.staged = true;
  car.distance = loopPosition(world.track, world.player.distance + aheadBy);
  car.offset = offset;
}

// Put rival `index` a fixed distance ahead of (or behind) the player.
function placeRival(world, index, aheadBy, offset) {
  const rival = world.field.rivals[index];
  if (!rival) return;
  rival.distance = world.player.distance + aheadBy;
  rival.offset = offset;
  rival.targetOffset = offset;
  rival.speed = TOP_SPEED * rival.pace * 0.9;
}

// The four scenes, by the names shots.json asks for.
export function applyShot(world, name) {
  const L = world.track.length;
  const player = world.player;
  world.phase = PHASE.RACING;

  switch (name) {
    case 'race': // Shot 1 — mid-race on lap 1, traffic ahead, P3.
      player.distance = 9400;
      player.speed = TOP_SPEED * 0.64; // 128 km/h on the speedo
      player.offset = -0.12;
      world.time = 34.2;
      placeTraffic(world, 'truck', 3200, -0.62);
      placeTraffic(world, 'angkot', 3660, 0.62);
      placeTraffic(world, 'truck', 5800, 0.1);
      placeRival(world, 0, 4700, 0.62);
      placeRival(world, 1, 8600, -0.3);
      placeRival(world, 2, -2600, 0.2);
      placeRival(world, 3, -5400, -0.62);
      placeRival(world, 4, -9000, 0.62);
      break;

    case 'nitro': // Shot 2 — lap 2, on the bottle, passing a truck.
      player.distance = L + 20800;
      player.speed = TOP_SPEED * 1.08;
      player.offset = 0.02;
      player.nitroActive = NITRO_TIME * 0.8;
      player.nitro = 0.8;
      player.steerVisual = -0.45;
      world.time = 96.5;
      world.lapTimes = [52.4];
      placeTraffic(world, 'truck', 2400, 0.62);
      placeTraffic(world, 'hatch', 3400, -0.62);
      placeRival(world, 0, 6100, -0.2);
      placeRival(world, 1, 2900, 0.62);
      placeRival(world, 2, -1800, 0);
      placeRival(world, 3, -7200, -0.62);
      placeRival(world, 4, -12400, 0.3);
      break;

    case 'line': // Shot 3 — lap 3, the checkered gantry dead ahead.
      player.distance = 3 * L - 8400;
      player.speed = TOP_SPEED * 0.78;
      player.offset = -0.05;
      world.time = 158.9;
      world.lapTimes = [52.4, 53.1];
      placeTraffic(world, 'angkot', 4200, 0.62);
      placeRival(world, 0, 5200, 0.4);
      placeRival(world, 1, -3400, -0.62);
      placeRival(world, 2, -8100, 0.1);
      placeRival(world, 3, -13900, 0.62);
      placeRival(world, 4, -19800, -0.3);
      break;

    case 'finish': // Shot 4 — across the line: the finish card.
      player.distance = 3 * L + 420;
      player.speed = TOP_SPEED * 0.35;
      player.offset = 0.08;
      world.time = 161.32; // 2:41.32, the time on the card
      world.lapTimes = [52.4, 53.1, 55.82];
      world.phase = PHASE.FINISHED;
      world.finalPosition = 2;
      player.finished = true;
      placeRival(world, 0, 2600, -0.4);
      placeRival(world, 1, -1500, 0.62);
      placeRival(world, 2, -6800, 0);
      placeRival(world, 3, -12100, -0.62);
      placeRival(world, 4, -17600, 0.2);
      break;

    default:
      break;
  }
}

// The keys each scene holds while its frames run.
export function shotInput(name) {
  switch (name) {
    case 'race':
      return { up: true };
    case 'nitro':
      return { up: true, left: true };
    case 'line':
      return { up: true };
    case 'finish':
      return {};
    default:
      return { up: true };
  }
}
