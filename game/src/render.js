// The renderer: a pseudo-3D night highway. The road is projected
// segment by segment from the camera behind the player's car; the city
// hangs below the deck on both sides, gantries cross overhead, and every
// car — player, rivals, traffic — is drawn as a flat-shaded shape whose
// silhouette says what it is. Everything is canvas paths: no images, no
// network, nothing to load.

import {
  CAMERA_DEPTH, CAMERA_HEIGHT, COLORS, DRAW_DISTANCE, ROAD_WIDTH,
  SEGMENT_LENGTH, VIEW_HEIGHT, VIEW_WIDTH,
} from './config.js';
import { loopPosition, segmentAt } from './track.js';

const HORIZON = 296;
const CENTER_X = VIEW_WIDTH / 2;

const lerp = (a, b, t) => a + (b - a) * t;

// Project a world point into screen space. camX/camY/camZ is the camera.
function project(worldX, worldY, worldZ, camX, camY, camZ) {
  const dz = Math.max(1, worldZ - camZ);
  const scale = CAMERA_DEPTH / dz;
  return {
    scale,
    x: CENTER_X + scale * (worldX - camX) * CENTER_X,
    y: HORIZON - scale * (worldY - camY) * (VIEW_HEIGHT / 2),
    w: scale * ROAD_WIDTH * CENTER_X,
  };
}

function polygon(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x3, y3);
  ctx.lineTo(x4, y4);
  ctx.closePath();
  ctx.fill();
}

// One slice of road between two projected planes: the deck's shoulder,
// the rumble strips, the asphalt and the lane paint. Past the shoulder
// the slice draws nothing — the backdrop's dark city floor shows
// through, which is what makes the deck read as elevated.
function drawRoadSlice(ctx, p1, p2, band, isFinish) {
  const shoulder = band === 0 ? '#272c39' : '#232833';
  const sh1 = p1.w * 0.55;
  const sh2 = p2.w * 0.55;
  polygon(ctx, p1.x - p1.w - sh1, p1.y, p1.x - p1.w, p1.y, p2.x - p2.w, p2.y, p2.x - p2.w - sh2, p2.y, shoulder);
  polygon(ctx, p1.x + p1.w, p1.y, p1.x + p1.w + sh1, p1.y, p2.x + p2.w + sh2, p2.y, p2.x + p2.w, p2.y, shoulder);

  const rumble = band === 0 ? COLORS.rumbleA : COLORS.rumbleB;
  const deck = band === 0 ? COLORS.deckDark : COLORS.deckLight;
  const r1 = p1.w / 14;
  const r2 = p2.w / 14;
  polygon(ctx, p1.x - p1.w - r1, p1.y, p1.x - p1.w, p1.y, p2.x - p2.w, p2.y, p2.x - p2.w - r2, p2.y, rumble);
  polygon(ctx, p1.x + p1.w + r1, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x + p2.w + r2, p2.y, rumble);
  polygon(ctx, p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y, deck);

  if (isFinish) {
    // The start/finish paint: two rows of checks across the deck.
    const squares = 12;
    for (let row = 0; row < 2; row++) {
      const t0 = row / 2;
      const t1 = (row + 1) / 2;
      const yA = lerp(p1.y, p2.y, t0);
      const yB = lerp(p1.y, p2.y, t1);
      const xA = lerp(p1.x, p2.x, t0);
      const xB = lerp(p1.x, p2.x, t1);
      const wA = lerp(p1.w, p2.w, t0);
      const wB = lerp(p1.w, p2.w, t1);
      for (let s = 0; s < squares; s++) {
        if ((s + row) % 2 === 0) continue;
        const f0 = s / squares;
        const f1 = (s + 1) / squares;
        polygon(ctx,
          xA - wA + 2 * wA * f0, yA, xA - wA + 2 * wA * f1, yA,
          xB - wB + 2 * wB * f1, yB, xB - wB + 2 * wB * f0, yB, '#e8ecf2');
      }
    }
    return;
  }

  // Lane paint on the band boundaries: dashed centre lines in amber.
  if (band === 0) {
    ctx.fillStyle = COLORS.laneLine;
    for (const laneEdge of [-1 / 3, 1 / 3]) {
      const lx1 = p1.x + p1.w * laneEdge;
      const lx2 = p2.x + p2.w * laneEdge;
      const lw1 = Math.max(1, p1.w * 0.012);
      const lw2 = Math.max(1, p2.w * 0.012);
      polygon(ctx, lx1 - lw1, p1.y, lx1 + lw1, p1.y, lx2 + lw2, p2.y, lx2 - lw2, p2.y, COLORS.laneLine);
    }
  }
  // Solid edge lines every slice.
  for (const edge of [-0.985, 0.985]) {
    const ex1 = p1.x + p1.w * edge;
    const ex2 = p2.x + p2.w * edge;
    const ew1 = Math.max(1, p1.w * 0.014);
    const ew2 = Math.max(1, p2.w * 0.014);
    polygon(ctx, ex1 - ew1, p1.y, ex1 + ew1, p1.y, ex2 + ew2, p2.y, ex2 - ew2, p2.y, COLORS.edgeLine);
  }
}

// A car, drawn from behind at screen point (x, y) with road-width w.
// Kind changes the silhouette: the low sedan, a rival racer, a tall box
// truck, a slab-sided angkot van, a small hatchback.
export function drawCar(ctx, x, y, w, color, kind, opts = {}) {
  const h = w * (kind === 'truck' ? 1.06 : kind === 'angkot' ? 0.78 : 0.52);
  const bodyW = w;
  const base = y;
  const top = y - h;
  ctx.save();
  if (opts.spin) {
    ctx.translate(x, y - h / 2);
    ctx.rotate(opts.spin);
    ctx.translate(-x, -(y - h / 2));
  }
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(x, base + h * 0.02, bodyW * 0.52, h * 0.07, 0, 0, Math.PI * 2);
  ctx.fill();
  // Wheels.
  ctx.fillStyle = '#0b0b0e';
  const wheelW = bodyW * 0.13;
  const wheelH = h * 0.3;
  ctx.fillRect(x - bodyW * 0.5, base - wheelH, wheelW, wheelH);
  ctx.fillRect(x + bodyW * 0.5 - wheelW, base - wheelH, wheelW, wheelH);
  // Body.
  ctx.fillStyle = color;
  roundRect(ctx, x - bodyW * 0.46, top + h * 0.28, bodyW * 0.92, h * 0.72, h * 0.08);
  ctx.fill();
  if (kind === 'truck') {
    ctx.fillStyle = '#8f97a5';
    roundRect(ctx, x - bodyW * 0.48, top, bodyW * 0.96, h * 0.62, h * 0.03);
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,22,28,0.5)';
    ctx.lineWidth = Math.max(1, h * 0.02);
    for (let i = 1; i < 4; i++) {
      const ly = top + (h * 0.62 * i) / 4;
      ctx.beginPath();
      ctx.moveTo(x - bodyW * 0.48, ly);
      ctx.lineTo(x + bodyW * 0.48, ly);
      ctx.stroke();
    }
  } else if (kind === 'angkot') {
    ctx.fillStyle = '#173f28';
    roundRect(ctx, x - bodyW * 0.44, top + h * 0.08, bodyW * 0.88, h * 0.4, h * 0.05);
    ctx.fill();
    ctx.fillStyle = '#ffd23f';
    ctx.fillRect(x - bodyW * 0.46, top + h * 0.52, bodyW * 0.92, h * 0.09);
  } else {
    // Cabin and glass for the cars.
    ctx.fillStyle = opts.glass || '#101623';
    roundRect(ctx, x - bodyW * 0.34, top, bodyW * 0.68, h * 0.42, h * 0.1);
    ctx.fill();
    ctx.fillStyle = color;
    roundRect(ctx, x - bodyW * 0.38, top - h * 0.04, bodyW * 0.76, h * 0.1, h * 0.05);
    ctx.fill();
    if (kind === 'rival' || kind === 'player') {
      // Rear wing.
      ctx.fillStyle = '#15161c';
      ctx.fillRect(x - bodyW * 0.44, top + h * 0.3, bodyW * 0.88, h * 0.07);
      ctx.fillRect(x - bodyW * 0.4, top + h * 0.37, bodyW * 0.07, h * 0.14);
      ctx.fillRect(x + bodyW * 0.33, top + h * 0.37, bodyW * 0.07, h * 0.14);
    }
  }
  // Tail lights.
  ctx.fillStyle = COLORS.taillight;
  const lightH = Math.max(1.5, h * 0.07);
  roundRect(ctx, x - bodyW * 0.4, base - h * 0.3, bodyW * 0.2, lightH, lightH / 2);
  ctx.fill();
  roundRect(ctx, x + bodyW * 0.2, base - h * 0.3, bodyW * 0.2, lightH, lightH / 2);
  ctx.fill();
  // Headlight glow on the deck ahead is the renderer's job; the number
  // plate finishes the rear.
  ctx.fillStyle = '#e8ecf2';
  ctx.fillRect(x - bodyW * 0.11, base - h * 0.2, bodyW * 0.22, h * 0.1);
  ctx.restore();

  // Nitro flames are drawn by the caller in screen space.
  if (opts.flame) {
    const fl = w * (0.5 + 0.3 * Math.sin(opts.flame * 40));
    ctx.fillStyle = COLORS.nitroFlame;
    for (const fx of [-0.28, 0.28]) {
      ctx.beginPath();
      ctx.moveTo(x + bodyW * fx - w * 0.05, base - h * 0.12);
      ctx.lineTo(x + bodyW * fx + w * 0.05, base - h * 0.12);
      ctx.lineTo(x + bodyW * fx, base + fl * 0.4);
      ctx.closePath();
      ctx.fill();
    }
  }
}

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

// An overhead gantry across the deck at one projected plane: two posts,
// a truss beam and a sign. The finish gantry wears checks and the words
// the whole race is about.
function drawGantry(ctx, p, kind, label) {
  const postW = Math.max(2, p.w * 0.05);
  const topY = p.y - p.w * 1.06;
  ctx.fillStyle = COLORS.gantry;
  ctx.fillRect(p.x - p.w * 1.14 - postW / 2, topY, postW, p.y - topY);
  ctx.fillRect(p.x + p.w * 1.14 - postW / 2, topY, postW, p.y - topY);
  ctx.fillRect(p.x - p.w * 1.2, topY, p.w * 2.4, Math.max(3, p.w * 0.1));
  // Truss diagonals.
  ctx.strokeStyle = 'rgba(120,130,150,0.6)';
  ctx.lineWidth = Math.max(1, p.w * 0.012);
  const spans = 8;
  for (let i = 0; i < spans; i++) {
    const x0 = p.x - p.w * 1.2 + (p.w * 2.4 * i) / spans;
    const x1 = p.x - p.w * 1.2 + (p.w * 2.4 * (i + 1)) / spans;
    ctx.beginPath();
    ctx.moveTo(x0, topY + p.w * 0.1);
    ctx.lineTo(x1, topY);
    ctx.stroke();
  }
  if (kind === 'finish') {
    // Checkered band under the beam.
    const bandH = Math.max(3, p.w * 0.09);
    const squares = 16;
    const sw = (p.w * 2.4) / squares;
    for (let s = 0; s < squares; s++) {
      ctx.fillStyle = s % 2 ? '#101116' : '#e8ecf2';
      ctx.fillRect(p.x - p.w * 1.2 + sw * s, topY + p.w * 0.1, sw, bandH);
    }
    signBoard(ctx, p.x, topY - p.w * 0.05, p.w * 0.9, 'FINISH', COLORS.neonCyan);
  } else {
    signBoard(ctx, p.x - p.w * 0.45, topY + p.w * 0.16, p.w * 0.55, label || 'JAKARTA', COLORS.neonAmber);
    signBoard(ctx, p.x + p.w * 0.5, topY + p.w * 0.16, p.w * 0.4, 'TOL LAYANG', COLORS.neonCyan);
  }
}

function signBoard(ctx, cx, cy, w, text, color) {
  const h = w * 0.3;
  ctx.fillStyle = COLORS.gantrySign;
  ctx.fillRect(cx - w / 2, cy - h / 2, w, h);
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1, h * 0.05);
  ctx.strokeRect(cx - w / 2, cy - h / 2, w, h);
  ctx.fillStyle = color;
  ctx.font = `700 ${Math.max(6, h * 0.52)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, cx, cy + 1);
}

// The city below: two skyline layers that slide with the road's curve,
// tower windows lit amber and cyan, and the street-light poles that
// march along the deck.
function drawBackdrop(ctx, world, curveShift) {
  const grad = ctx.createLinearGradient(0, 0, 0, HORIZON + 60);
  grad.addColorStop(0, COLORS.skyTop);
  grad.addColorStop(1, COLORS.skyBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);

  // Moon and a scatter of stars, fixed to the sky.
  ctx.fillStyle = COLORS.moon;
  ctx.beginPath();
  ctx.arc(1085, 74, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(223,233,255,0.75)';
  for (let i = 0; i < 42; i++) {
    const sx = ((i * 173) % 1200) + 30;
    const sy = ((i * 97) % 150) + 12;
    ctx.fillRect(sx, sy, 2, 2);
  }

  drawSkyline(ctx, world.seed, 0, curveShift * 0.4, HORIZON + 6, 120, COLORS.skylineFar, 0.5);
  drawSkyline(ctx, world.seed, 1, curveShift, HORIZON + 14, 168, COLORS.skylineNear, 0.9);

  // The ground far below, a dark plane the deck flies over.
  ctx.fillStyle = '#05070f';
  ctx.fillRect(0, HORIZON + 30, VIEW_WIDTH, VIEW_HEIGHT - HORIZON - 30);
  // Distant streets: faint amber threads.
  ctx.strokeStyle = 'rgba(255,179,71,0.14)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 5; i++) {
    const y = HORIZON + 90 + i * 118;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(VIEW_WIDTH, y - 26 + i * 9);
    ctx.stroke();
  }
}

// A deterministic skyline strip: buildings of seeded widths and heights
// with lit windows, repeated across the screen and shifted by parallax.
function drawSkyline(ctx, seed, layer, shift, baseY, maxH, color, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  const strip = 1560;
  let startX = -(((shift % strip) + strip) % strip);
  for (let rep = 0; rep < 2; rep++) {
    let bx = startX + rep * strip;
    let n = layer * 31 + 7;
    while (bx < startX + strip) {
      n = (n * 1103515245 + 12345) % 2147483648;
      const bw = 46 + (n % 70);
      const bh = maxH * (0.35 + ((n >> 5) % 65) / 100);
      ctx.fillStyle = color;
      ctx.fillRect(bx, baseY - bh, bw, bh);
      // Lit windows.
      const cols = Math.floor(bw / 13);
      const rows = Math.floor(bh / 17);
      for (let c = 0; c < cols; c++) {
        for (let r = 0; r < rows; r++) {
          if ((n >> ((c + r) % 13)) % 3 !== 0) continue;
          ctx.fillStyle = (c + r + layer) % 4 === 0 ? COLORS.windowCyan : COLORS.windowLit;
          ctx.fillRect(bx + 5 + c * 13, baseY - bh + 6 + r * 17, 5, 7);
        }
      }
      ctx.fillStyle = color;
      bx += bw + 8 + (n % 22);
    }
  }
  ctx.restore();
}

// Street-light poles on both edges, drawn with the segment that holds
// them so they sweep past at road speed.
function drawLightPole(ctx, p1, p2, side) {
  const x1 = p1.x + p1.w * 1.22 * side;
  const x2 = p2.x + p2.w * 1.22 * side;
  const h = p1.w * 0.85;
  ctx.strokeStyle = '#39404e';
  ctx.lineWidth = Math.max(1.5, p1.w * 0.02);
  ctx.beginPath();
  ctx.moveTo(x1, p1.y);
  ctx.lineTo(x1, p1.y - h);
  ctx.lineTo(x1 - side * p1.w * 0.22, p1.y - h);
  ctx.stroke();
  ctx.fillStyle = COLORS.barrierLight;
  ctx.beginPath();
  ctx.arc(x1 - side * p1.w * 0.24, p1.y - h, Math.max(2, p1.w * 0.045), 0, Math.PI * 2);
  ctx.fill();
  // Pool of light on the deck.
  ctx.fillStyle = 'rgba(255,179,71,0.07)';
  ctx.beginPath();
  ctx.ellipse(x1 - side * p1.w * 0.3, p1.y, p1.w * 0.5, p1.w * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();
}

// The whole frame: backdrop, road slices back to front, then the cars
// and gantries far-to-near, then the player's car, then weather of
// speed — nitro streaks and drift smoke.
export function renderWorld(ctx, world) {
  const { track, player } = world;
  const camZ = loopPosition(track, player.distance);
  const base = segmentAt(track, camZ);
  const percent = (camZ % SEGMENT_LENGTH) / SEGMENT_LENGTH;
  const camY = CAMERA_HEIGHT + lerp(base.yNear, base.yFar, percent);
  const playerX = player.offset * ROAD_WIDTH;

  // Backdrop parallax follows the road the camera is looking down.
  let curveAhead = 0;
  for (let n = 0; n < 40; n++) curveAhead += track.segments[(base.index + n) % track.segmentCount].curve;
  drawBackdrop(ctx, world, curveAhead * 2.2 + player.steerVisual * 26);

  let x = 0;
  let dx = -(base.curve * percent);
  let maxY = VIEW_HEIGHT;
  const drawn = [];
  for (let n = 0; n < DRAW_DISTANCE; n++) {
    const seg = track.segments[(base.index + n) % track.segmentCount];
    const looped = seg.index < base.index;
    const z1 = seg.index * SEGMENT_LENGTH + (looped ? track.length : 0);
    const z2 = z1 + SEGMENT_LENGTH;
    const p1 = project(0, seg.yNear, z1, playerX - x, camY, camZ);
    const p2 = project(0, seg.yFar, z2, playerX - x - dx, camY, camZ);
    x += dx;
    dx += seg.curve;
    seg.projected = { p1, p2 };
    if (p1.y <= p2.y || p2.y >= maxY) continue;
    drawRoadSlice(ctx, p1, p2, seg.band, seg.index === 0);
    drawn.push(seg);
    maxY = p1.y;
  }

  // Far to near: gantries, poles and the cars standing on each segment.
  for (let i = drawn.length - 1; i >= 0; i--) {
    const seg = drawn[i];
    const { p1, p2 } = seg.projected;
    if (seg.gantry) drawGantry(ctx, p1, seg.gantry, seg.index % 124 < 62 ? 'BANDUNG' : 'CIBUBUR');
    if (seg.index % 6 === 0) {
      drawLightPole(ctx, p1, p2, -1);
      drawLightPole(ctx, p1, p2, 1);
    }
    for (const car of seg.cars) {
      const carPos = loopPosition(track, car.distance);
      const carPercent = (carPos % SEGMENT_LENGTH) / SEGMENT_LENGTH;
      const sx = lerp(p1.x, p2.x, carPercent) + lerp(p1.scale, p2.scale, carPercent) * car.offset * ROAD_WIDTH * CENTER_X;
      const sy = lerp(p1.y, p2.y, carPercent);
      const sw = lerp(p1.scale, p2.scale, carPercent) * 1150 * car.width * CENTER_X;
      if (sy > VIEW_HEIGHT + 80 || sw < 3) continue;
      drawCar(ctx, sx, sy, sw, car.color, car.kind, {});
    }
    // Distance fog over the far slices (drawn[] runs near to far, so
    // the fog grows with the index).
    const fog = Math.pow(i / Math.max(1, drawn.length - 1), 2) * 0.5;
    if (fog > 0.02) {
      ctx.fillStyle = `rgba(10,14,30,${fog.toFixed(3)})`;
      ctx.fillRect(0, p2.y, VIEW_WIDTH, p1.y - p2.y + 1);
    }
  }

  drawPlayerCar(ctx, world);
}

// The player's sedan, big at the bottom of the frame: it leans with the
// wheel, squats on the nitro, throws sparks in a drift and tumbles its
// nose around in a spin.
function drawPlayerCar(ctx, world) {
  const { player } = world;
  const w = 300;
  const cx = CENTER_X + player.offset * 130 + player.steerVisual * 18;
  const cy = VIEW_HEIGHT - 26 + Math.sin(world.time * 31) * (player.speed > 0 ? 1.6 : 0);

  if (player.nitroActive > 0) {
    // Speed streaks radiating past the car.
    ctx.strokeStyle = 'rgba(135,225,255,0.5)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 10; i++) {
      const side = i % 2 ? 1 : -1;
      const y = 120 + ((i * 67) % 420);
      const len = 90 + ((i * 41) % 120);
      const sx = side > 0 ? VIEW_WIDTH - 30 : 30;
      ctx.beginPath();
      ctx.moveTo(sx, y);
      ctx.lineTo(sx - side * len, y + 14);
      ctx.stroke();
    }
  }
  if (player.drift > 0.35 && player.speed > 2000) {
    // Drift smoke at the rear tyres.
    ctx.fillStyle = 'rgba(200,205,215,0.35)';
    for (let i = 0; i < 6; i++) {
      const px = cx - w * 0.42 + (i % 3) * 16 - player.steerVisual * 30;
      const py = cy - 8 - Math.floor(i / 3) * 14;
      ctx.beginPath();
      ctx.arc(px, py, 12 + i * 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const spinAngle = player.spin > 0 ? Math.sin(player.spin * 9) * 0.35 : 0;
  drawCar(ctx, cx, cy, w, COLORS.carPlayer, 'player', {
    spin: spinAngle,
    flame: player.nitroActive > 0 ? world.time : 0,
    glass: '#0d1524',
  });
  // Headlight beams spilling onto the asphalt ahead of the car.
  const beam = ctx.createLinearGradient(0, cy - 60, 0, cy - 190);
  beam.addColorStop(0, 'rgba(255,246,201,0.20)');
  beam.addColorStop(1, 'rgba(255,246,201,0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.36, cy - 34);
  ctx.lineTo(cx + w * 0.36, cy - 34);
  ctx.lineTo(cx + w * 0.2, cy - 190);
  ctx.lineTo(cx - w * 0.2, cy - 190);
  ctx.closePath();
  ctx.fill();
}
