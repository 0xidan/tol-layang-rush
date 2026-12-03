// Take the entry's screenshots: serve game/ locally, open each staged
// scene from shots.json in headless Chrome, wait for the game to flag
// its frame ready, and save the canvas viewport as a JPEG.
//
//   node shots.mjs            (needs puppeteer installed alongside)
//
// The scenes themselves live in game/src/shots.js — this script only
// drives the browser; every pixel is the game's own rendering.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer';

const here = fileURLToPath(new URL('.', import.meta.url));
const shots = JSON.parse(readFileSync(join(here, 'shots.json'), 'utf8'));
const base = process.env.GAME_URL || 'http://127.0.0.1:8123/';

const browser = await puppeteer.launch({ args: ['--no-sandbox'] });
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 720 });
  for (const shot of shots) {
    await page.goto(base + shot.query, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__SHOT_READY === true, { timeout: 15000 });
    await page.screenshot({
      path: join(here, 'screenshots', shot.name),
      type: 'jpeg',
      quality: 82,
    });
    console.log(`saved screenshots/${shot.name}`);
  }
} finally {
  await browser.close();
}
