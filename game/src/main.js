// Lumen Reef — the shell: canvas, loop, screens, sound wiring, ?shot= scenes.
// The game logic lives in world.js; this file only runs it, draws it, and
// answers the player's keys. A ?shot= name stages one frozen scene instead
// of the live loop, so screenshots are reproducible renders of the real game.
import { FIELD, STEP } from './config.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { EVENT } from './config.js';
import { createWorld, startGame, stepWorld } from './world.js';
import { render } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seedParam = Number(params.get('seed'));
const runSeed = Number.isInteger(seedParam) && seedParam > 0 ? seedParam : 20261201;

const audio = createAudio();
const input = createInput(canvas);

let world = createWorld(runSeed);
let paused = false;
let best = 0;
let lastFrame = performance.now();
let accumulator = 0;

function setStatus(text) {
  if (statusEl) statusEl.textContent = text;
}

/** Fit the 960x640 field into the window, crisp on hidpi screens. */
function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
  canvas.width = Math.round(FIELD.width * scale * dpr);
  canvas.height = Math.round(FIELD.height * scale * dpr);
  canvas.style.width = `${Math.round(FIELD.width * scale)}px`;
  canvas.style.height = `${Math.round(FIELD.height * scale)}px`;
  ctx.setTransform(canvas.width / FIELD.width, 0, 0, canvas.height / FIELD.height, 0, 0);
}

function view() {
  return { muted: audio.muted, best, paused };
}

function draw() {
  render(ctx, world, view());
}

function ringEvents(events) {
  if (events & EVENT.PICKUP) audio.pickup(world.combo);
  if (events & EVENT.EMBER) audio.ember();
  if (events & EVENT.DASH) audio.dash();
  if (events & EVENT.HIT) audio.hit();
  if (events & EVENT.WAVE_CLEAR) audio.waveClear();
  if (events & EVENT.OVER) {
    best = Math.max(best, world.score);
    audio.gameOver();
    setStatus(`Game over. Final score ${world.score}. Press R to dive again.`);
  }
}

function frame(now) {
  const elapsed = Math.min(0.25, (now - lastFrame) / 1000);
  lastFrame = now;
  if (!paused && world.screen === 'play') {
    accumulator += elapsed;
    while (accumulator >= STEP) {
      accumulator -= STEP;
      ringEvents(stepWorld(world, STEP, input.frame()));
    }
  } else if (world.screen === 'title') {
    // The title reef keeps drifting behind the card.
    accumulator += elapsed;
    while (accumulator >= STEP) {
      accumulator -= STEP;
      stepWorld(world, STEP, {
        x: Math.cos(world.time * 0.5) * 0.4,
        y: Math.sin(world.time * 0.7) * 0.3,
        dash: false,
      });
    }
  }
  handleMenuKeys();
  draw();
  window.requestAnimationFrame(frame);
}

function handleMenuKeys() {
  if (input.consume('KeyM')) {
    audio.ensure();
    const muted = audio.toggleMute();
    setStatus(muted ? 'Sound off.' : 'Sound on.');
  }
  if (world.screen === 'title') {
    if (input.consume('Enter') || input.consume('Space')) {
      audio.ensure();
      audio.start();
      startGame(world);
      input.clearMenuKeys();
      setStatus('Dive! Gather motes, dodge spikefish.');
    }
    return;
  }
  if (world.screen === 'over') {
    if (input.consume('KeyR') || input.consume('Enter')) {
      audio.ensure();
      audio.start();
      world = createWorld(runSeed + 1);
      startGame(world);
      input.clearMenuKeys();
    }
    return;
  }
  if (input.consume('KeyP') || input.consume('Escape')) {
    paused = !paused;
    setStatus(paused ? 'Paused. Press P to resume.' : 'Dive!');
  }
  if (input.consume('KeyR')) {
    startGame(world);
    paused = false;
    input.clearMenuKeys();
  }
}

canvas.addEventListener('mousedown', () => {
  audio.ensure();
  if (world.screen === 'title') {
    audio.start();
    startGame(world);
    input.clearMenuKeys();
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden && world.screen === 'play') paused = true;
});

window.addEventListener('resize', resize);
resize();

if (shotName) {
  // A staged scene: play the real rules forward, draw one frame, stop.
  // The driver waits for this title before it screenshots. Shake and flash
  // are settled first: the hit that ends a scene leaves them mid-decay, and
  // the render jitters by Math.random while either is up, which would make
  // the same scene render a different frame on every load.
  const staged = stageShot(shotName);
  world = staged.world;
  world.shake = 0;
  world.flash = 0;
  best = world.score;
  draw();
  document.title = `shot-ready:${shotName}`;
  window.__shot = shotName;
} else {
  setStatus('Lumen Reef. Press Enter to dive.');
  window.requestAnimationFrame(frame);
}

// Exposed for the play-test driver: read the world, poke the input.
window.__game = {
  get world() {
    return world;
  },
  get paused() {
    return paused;
  },
  start() {
    startGame(world);
  },
};
