// The HUD: everything the driver reads at a glance, kept off the road.
// LAP and position top-left, the race clock beneath them, the mini-map
// strip across the top centre showing the whole circuit and every car
// on it, and the speedo bottom-right with the nitro gauge. Banners —
// countdown lights, FINISH — take the centre only when they must.

import { COLORS, TOTAL_LAPS, VIEW_HEIGHT, VIEW_WIDTH, kmh } from './config.js';
import { outlinePointAt, trackOutline } from './track.js';
import { currentLap, formatTime, playerPosition } from './world.js';

const outlineCache = new WeakMap();
function outlineFor(track) {
  if (!outlineCache.has(track)) outlineCache.set(track, trackOutline(track));
  return outlineCache.get(track);
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(6,9,20,0.62)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(127,231,255,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

export function drawHud(ctx, world) {
  const { player } = world;
  ctx.textBaseline = 'alphabetic';

  // --- Lap + position, top-left ---
  panel(ctx, 18, 16, 252, 118);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 44px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`LAP ${currentLap(world)}/${TOTAL_LAPS}`, 34, 62);
  ctx.fillStyle = COLORS.neonAmber;
  ctx.font = '800 30px system-ui, sans-serif';
  ctx.fillText(`P${playerPosition(world)}/6`, 196, 62);
  ctx.fillStyle = 'rgba(232,236,242,0.85)';
  ctx.font = '600 19px system-ui, sans-serif';
  ctx.fillText(`Waktu ${formatTime(world.time)}`, 34, 94);
  if (world.lapTimes.length) {
    const last = world.lapTimes[world.lapTimes.length - 1];
    ctx.fillStyle = 'rgba(232,236,242,0.6)';
    ctx.font = '600 16px system-ui, sans-serif';
    ctx.fillText(`Lap lalu ${formatTime(last)}`, 34, 122);
  }

  // --- Mini-map strip, top centre ---
  drawMinimap(ctx, world);

  // --- Speedo + nitro, bottom-right ---
  panel(ctx, VIEW_WIDTH - 252, VIEW_HEIGHT - 118, 234, 100);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 54px system-ui, sans-serif';
  ctx.fillText(`${kmh(player.speed)}`, VIEW_WIDTH - 84, VIEW_HEIGHT - 58);
  ctx.fillStyle = 'rgba(232,236,242,0.85)';
  ctx.font = '700 20px system-ui, sans-serif';
  ctx.fillText('km/h', VIEW_WIDTH - 34, VIEW_HEIGHT - 58);
  // Nitro gauge.
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.fillRect(VIEW_WIDTH - 234, VIEW_HEIGHT - 44, 198, 12);
  ctx.fillStyle = player.nitroActive > 0 ? '#ffffff' : COLORS.nitroFlame;
  ctx.fillRect(VIEW_WIDTH - 234, VIEW_HEIGHT - 44, 198 * player.nitro, 12);
  ctx.fillStyle = 'rgba(232,236,242,0.85)';
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('NITRO', VIEW_WIDTH - 234, VIEW_HEIGHT - 52);

  drawBanners(ctx, world);
}

// The circuit as a glowing loop with a dot per car: gold for the
// player, livery colours for the rivals.
function drawMinimap(ctx, world) {
  const outline = outlineFor(world.track);
  const w = 330;
  const h = 92;
  const x = (VIEW_WIDTH - w) / 2;
  const y = 14;
  panel(ctx, x, y, w, h);
  const padX = 22;
  const padY = 12;
  // Stretch the outline to fill the strip: the shape stays readable as
  // the circuit's loop even though the axes scale independently.
  const xs = outline.map((p) => p.x);
  const ys = outline.map((p) => p.y);
  const spanX = Math.max(...xs) - Math.min(...xs) || 1;
  const spanY = Math.max(...ys) - Math.min(...ys) || 1;
  const toScreen = (p) => ({
    x: x + padX + ((p.x - Math.min(...xs)) / spanX) * (w - padX * 2),
    y: y + padY + ((p.y - Math.min(...ys)) / spanY) * (h - padY * 2),
  });

  ctx.strokeStyle = 'rgba(232,236,242,0.8)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  outline.forEach((p, i) => {
    const s = toScreen(p);
    if (i === 0) ctx.moveTo(s.x, s.y);
    else ctx.lineTo(s.x, s.y);
  });
  ctx.closePath();
  ctx.stroke();

  // Start/finish tick.
  const start = toScreen(outline[0]);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(start.x - 1.5, start.y - 6, 3, 12);

  for (const rival of world.field.rivals) {
    const s = toScreen(outlinePointAt(outline, world.track, rival.distance));
    ctx.fillStyle = rival.color;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  const me = toScreen(outlinePointAt(outline, world.track, world.player.distance));
  ctx.fillStyle = COLORS.carPlayer;
  ctx.beginPath();
  ctx.arc(me.x, me.y, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#101116';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

// Centre banners: the countdown under the gantry lights, the GO flash,
// and the finish card with the two numbers the race was for.
function drawBanners(ctx, world) {
  ctx.textAlign = 'center';
  if (world.phase === 'countdown') {
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.font = '900 54px system-ui, sans-serif';
    ctx.fillText('TOL LAYANG RUSH', VIEW_WIDTH / 2, 168);
    ctx.font = '600 22px system-ui, sans-serif';
    ctx.fillStyle = COLORS.neonCyan;
    ctx.fillText('Balapan malam di atas Jakarta — 3 lap, jangan nabrak', VIEW_WIDTH / 2, 202);
    const lit = Math.ceil(world.countdown);
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(VIEW_WIDTH / 2 - 44 + i * 44, 252, 15, 0, Math.PI * 2);
      ctx.fillStyle = world.countdown <= 3 - i ? '#ff2a2a' : 'rgba(255,42,42,0.25)';
      if (world.countdown < 0.6) ctx.fillStyle = '#37c978';
      ctx.fill();
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 72px system-ui, sans-serif';
    ctx.fillText(world.countdown > 0.6 ? `${Math.max(1, lit)}` : 'GO!', VIEW_WIDTH / 2, 348);
    return;
  }

  if (world.phase === 'finished') {
    ctx.fillStyle = 'rgba(4,6,14,0.72)';
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    panel(ctx, VIEW_WIDTH / 2 - 300, 218, 600, 240);
    ctx.fillStyle = COLORS.neonCyan;
    ctx.font = '900 64px system-ui, sans-serif';
    ctx.fillText('FINISH!', VIEW_WIDTH / 2, 300);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 40px system-ui, sans-serif';
    ctx.fillText(`Waktu: ${formatTime(world.time)}`, VIEW_WIDTH / 2, 362);
    ctx.fillStyle = COLORS.neonAmber;
    ctx.fillText(`Posisi: P${playerPosition(world)}`, VIEW_WIDTH / 2, 412);
    ctx.fillStyle = 'rgba(232,236,242,0.85)';
    ctx.font = '600 20px system-ui, sans-serif';
    ctx.fillText('Tekan Enter — BALAP LAGI', VIEW_WIDTH / 2, 492);
  }
}
