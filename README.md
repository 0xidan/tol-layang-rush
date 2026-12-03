# TOL LAYANG RUSH

![make.fun bounty](https://make.fun/badge/best-racing-game-20261202-2000.svg)
![rank](https://make.fun/badge/best-racing-game-20261202-2000/0xidan/tol-layang-rush/rank.svg)
![reward](https://make.fun/badge/best-racing-game-20261202-2000/0xidan/tol-layang-rush/reward.svg)


[![make.fun bounty](https://img.shields.io/badge/make.fun-best--racing--game-gold)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
[![Node 22](https://img.shields.io/badge/node-22.x-brightgreen)](https://nodejs.org)

A night street race on an elevated Jakarta toll road, built for the
[make.fun "Make the best racing game" bounty](https://make.fun/bounty/best-racing-game-20261202-2000).

You drive a tuned sedan along the tol layang after midnight: three laps of a
closed elevated circuit, weaving between trucks, angkot and slow hatchbacks
under the toll gantries. Cross the checkered start/finish gantry to start the
next lap; finish lap 3 to get your total time and final position against five
rival racers.

## Play

Open `game/index.html` in desktop Chrome (or serve `game/` with any static
file server). No network, no build step.

| Key | Action |
| --- | --- |
| ↑ / W | Accelerate |
| ↓ / S | Brake |
| ← → / A D | Steer across the lanes |
| Space | Nitro burst (short, with a cooldown) |
| Enter | Start / race again |

Hit traffic and you spin out and lose speed. Corners push the car outward —
brake early, then nitro down the straights.

## What is on screen

- **LAP 1/3** counter, top-left, with the race clock under it
- **Position P3/6** beside the lap counter
- **Speed readout** in km/h, bottom-right, with the nitro gauge
- **Mini-map strip** across the top: the circuit loop and every car's dot
- A **checkered finish gantry** over the start/finish line

## Layout

- `main.ts` — the hand-in program (Node 22): copies `game/` and
  `screenshots/` to the output directory and writes `dossier.json` with
  `buildDossier` from the vendored kit library.
- `vendor/makefun-game.ts` — the make.fun kit library, copied unchanged.
- `game/` — the game itself, plain static files:
  - `src/config.js` — tuning constants and the night palette
  - `src/random.js` — the seeded generator that makes races reproducible
  - `src/track.js` — the elevated circuit: segments, curves, gantries
  - `src/traffic.js` — rival racers and the traffic that fills the lanes
  - `src/player.js` — the player's sedan: throttle, steering, drift, nitro
  - `src/world.js` — the race itself: countdown, laps, positions, finish
  - `src/render.js` — the pseudo-3D road, skyline, gantries and cars
  - `src/hud.js` — lap counter, speed readout, mini-map and banners
  - `src/input.js` — keyboard state
  - `src/shots.js` — the staged scenes the screenshots were taken from
  - `src/main.js` — boot and the frame loop
- `screenshots/` — four renders of the game running, staged by its own code.
- `shots.json` / `shots.mjs` — the screenshot script (headless Chrome).

## Run the hand-in locally

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see [LICENSE](LICENSE).
