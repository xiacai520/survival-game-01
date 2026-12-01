# Emberwild — Survive the Long Night

[![make.fun](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/c/best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/xiacai520/survival-game-01/rank.svg)](https://make.fun/c/best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/xiacai520/survival-game-01/reward.svg)](https://make.fun/c/best-survival-game-20261130-2200)

An original 2D survival game for the [make.fun best survival game bounty](https://make.fun/c/best-survival-game-20261130-2200). You wake on a wild island with an axe and an empty stomach: chop wood, crack stone, pick berries — and raise a fire before dark, because wolves hunt when the sun goes down.

## Play

Serve `game/` with any static server and open `index.html` in a desktop browser. No network requests, no build step.

- **WASD / arrows** — move
- **Click** — chop trees and rocks, pick berries, fight wolves
- **Q** — build a campfire · **E** — cook meat, sleep in a shelter
- **1–4** — eat berries, mushrooms, raw or cooked meat

## The loop

Gathering feeds crafting, and crafting answers the night. A campfire gives light, warmth that heals, and a place to cook raw meat into filling meals. A shelter lets you sleep through the night and wake at dawn. A stone axe doubles your harvest; a torch widens your ring of light. Hunger drains all day — an empty stomach eats your health. Wolves prowl by day and hunt by night. Rain comes and goes. Each dawn you survive pays score; each wolf slain and each thing built pays more.

## Structure

- `game/src/config.js` — every tuning number in one place
- `game/src/random.js` — seeded RNG, so the same seed builds the same island
- `game/src/world.js` — island generation: terrain, pond, gatherable nodes
- `game/src/input.js` — keyboard and mouse
- `game/src/player.js` — movement, hunger, health, the axe swing, eating
- `game/src/enemies.js` — wolf AI: prowl, hunt, lunge
- `game/src/crafting.js` — recipes, campfire, shelter, torch, stone axe, cooking
- `game/src/render.js` — canvas drawing, day/night light, rain
- `game/src/audio.js` — synthesized WebAudio sounds, no audio files
- `game/src/shots.js` — deterministic staged moments for the screenshots
- `game/src/main.js` — the loop, the clock, the camera, the HUD

`main.ts` (Node 22) copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with the vendored `vendor/makefun-game.ts`.

## License

MIT — see [LICENSE](LICENSE).
