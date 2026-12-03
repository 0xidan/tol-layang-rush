// Boot and the frame loop. In a browser this wires the keyboard to a
// fresh race and draws it at display rate; with ?shot=<scene>&seed=<n>
// in the URL it instead stages one of the screenshot scenes, runs a few
// fixed steps of simulation and renders a single honest frame — the
// entry's screenshots are made that way (see shots.mjs).

import { VIEW_HEIGHT, VIEW_WIDTH } from './config.js';
import { makeInput } from './input.js';
import { drawHud } from './hud.js';
import { renderWorld } from './render.js';
import { applyShot, shotInput } from './shots.js';
import { makeWorld, updateWorld, PHASE } from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_WIDTH;
canvas.height = VIEW_HEIGHT;

const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || 7);

const input = makeInput();
let world = makeWorld(seed);

if (shotName) {
  // Screenshot mode: stage the scene, run its steps, draw one frame.
  applyShot(world, shotName);
  input.set(shotInput(shotName));
  const steps = { race: 6, nitro: 3, line: 6, finish: 2 }[shotName] || 4;
  for (let i = 0; i < steps; i++) updateWorld(world, input, 1 / 30);
  renderWorld(ctx, world);
  drawHud(ctx, world);
  window.__SHOT_READY = true;
} else {
  input.attach(window);
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (input.takeConfirm() && world.phase === PHASE.FINISHED) {
      world = makeWorld(seed + 1 + Math.floor(Math.random() * 1000));
    }
    // Fixed-step the simulation so physics does not depend on the
    // display's refresh rate.
    let rest = dt;
    while (rest > 0) {
      const step = Math.min(rest, 1 / 120);
      updateWorld(world, input, step);
      rest -= step;
    }
    renderWorld(ctx, world);
    drawHud(ctx, world);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
