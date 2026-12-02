# Lumen Reef — a lanternfish arcade game

[![best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/c/best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/mochilkity-cmyk/best-arcade-game-20261201-2000/rank.svg)](https://make.fun/c/best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/mochilkity-cmyk/best-arcade-game-20261201-2000/reward.svg)](https://make.fun/c/best-arcade-game-20261201-2000)

You are **Luma**, the last lanternfish in a reef gone dark. Gather the
light, dodge the teeth, and see how deep the reef lets you go.

**Lumen Reef** is a complete arcade game that runs offline in a desktop
browser from static files. Swim with the current, chain glowing motes into
combos, and risk a dash past the spikefish for the ember motes that grow
beside danger — they pay five times a plain mote.

## How to play

| Key | Action |
| --- | --- |
| WASD / arrow keys | Swim |
| Space / mouse click | Dash — a burst of speed, and untouchable while it lasts |
| P | Pause · M — sound on/off · R — restart |

**The reef:** every wave asks for more light — 13 motes on wave 1, then
three more each wave. Clear the quota and the wave pays a bonus before the
next one opens with faster spikefish, drifting jellyfish (wave 2+) and
urchins anchored to the reef floor (wave 3+). A touch costs one of three
lives and breaks your combo; the combo itself pays double at 4 in a row
and triple at 8.

**Score where the danger is.** Ember motes spawn beside hazards on purpose:
50 points against a mote's 10, times the combo. The dash is the other half
of the bargain — a well-timed dash threads straight through a spikefish.

## Run it

```sh
node serve.ts   # then open http://localhost:8080
```

No build step, no network at runtime: every file the game loads lives
under `game/`. The screenshots in `screenshots/` are real renders of the
game's own code in a browser — each one staged by playing the real rules
forward from a fixed seed (see `shots.json` and `game/src/shots.js`).

## Files

- `game/index.html` — the page; `game/src/main.js` — loop, screens, wiring
- `game/src/world.js` — state, spawning, movement, collisions, scoring
- `game/src/render.js` — everything drawn: reef, fish, HUD, title, game over
- `game/src/config.js` — every tuned number in one place
- `game/src/rng.js` — seeded randoms, so one seed always plays one reef
- `game/src/input.js`, `audio.js` — keyboard/mouse, synth sound (WebAudio)
- `game/src/shots.js` — the autopilot that stages the screenshot scenes
- `main.ts` — copies `game/` + `screenshots/` to `/output` and writes `dossier.json`
