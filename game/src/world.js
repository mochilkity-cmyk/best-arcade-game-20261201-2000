// Lumen Reef — the game itself: state, spawning, movement, collisions, scoring.
// Pure logic: no DOM, no canvas, no sound here, so the same code runs in the
// browser and in a headless Node play-test. Everything random draws from the
// world's seeded rng, so one seed always plays one reef.
import {
  COMBO_WINDOW,
  EMBER,
  EVENT,
  FIELD,
  FISH,
  JELLY,
  LIVES_START,
  MOTE,
  PLAYER,
  STEP,
  URCHIN,
  WAVE_BONUS,
  WAVE_QUOTA,
} from './config.js';
import { makeRng } from './rng.js';

const TAU = Math.PI * 2;

/** Combo multiplier from the current chain: x1, then x2 at 4, x3 at 8. */
export function comboMultiplier(combo) {
  if (combo >= 8) return 3;
  if (combo >= 4) return 2;
  return 1;
}

export function fishCountForWave(wave) {
  return Math.min(FISH.maxCount, FISH.baseCount + FISH.countPerWave * (wave - 1));
}
export function jellyCountForWave(wave) {
  return wave >= JELLY.firstWave ? Math.min(4, wave - 1) : 0;
}
export function urchinCountForWave(wave) {
  return wave >= URCHIN.firstWave
    ? Math.min(URCHIN.maxCount, URCHIN.perWave * (wave - URCHIN.firstWave + 1))
    : 0;
}

function circleHit(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const r = a.radius + b.radius - 2;
  return dx * dx + dy * dy < r * r;
}

/** The reef's fixed scenery: ridge points, coral clusters, bubbles. */
function buildDecor(rng) {
  const ridge = (base, amp, points) => {
    const out = [];
    for (let i = 0; i <= points; i += 1) {
      const x = (FIELD.width / points) * i;
      out.push({ x, y: base + Math.sin(i * 1.7 + rng.range(0, 3)) * amp + rng.range(-6, 6) });
    }
    return out;
  };
  const corals = [];
  for (let i = 0; i < 9; i += 1) {
    corals.push({
      x: rng.range(30, FIELD.width - 30),
      y: FIELD.height - rng.range(0, 26),
      arms: rng.int(3, 6),
      size: rng.range(14, 34),
      hue: rng.pick(['coral', 'coralDeep', 'reef']),
    });
  }
  const bubbles = [];
  for (let i = 0; i < 26; i += 1) {
    bubbles.push({
      x: rng.range(0, FIELD.width),
      y: rng.range(0, FIELD.height),
      r: rng.range(1.5, 5),
      speed: rng.range(12, 42),
      wobble: rng.range(0, TAU),
    });
  }
  return {
    farRidge: ridge(FIELD.height - 58, 16, 14),
    nearRidge: ridge(FIELD.height - 18, 12, 18),
    corals,
    bubbles,
  };
}

/** A fresh world: title attract mode, wave 1 staged, nothing scored yet. */
export function createWorld(seed) {
  const rng = makeRng(seed);
  const world = {
    seed,
    rng,
    time: 0,
    screen: 'title',
    attract: true,
    over: false,
    deathReason: '',
    player: {
      x: FIELD.width / 2,
      y: FIELD.height * 0.62,
      vx: 0,
      vy: 0,
      face: 1,
      dashTime: 0,
      dashCooldown: 0,
      dashX: 1,
      dashY: 0,
    },
    lives: LIVES_START,
    score: 0,
    best: 0,
    combo: 0,
    comboTimer: 0,
    wave: 1,
    collected: 0,
    quota: WAVE_QUOTA(1),
    motes: [],
    embers: [],
    fishes: [],
    jellies: [],
    urchins: [],
    particles: [],
    invuln: 0,
    shake: 0,
    flash: 0,
    banner: '',
    bannerTimer: 0,
    moteTimer: 0,
    emberTimer: EMBER.spawnEvery,
    fishTimer: 0,
    decor: buildDecor(rng),
  };
  seedWaveHazards(world);
  for (let i = 0; i < MOTE.target; i += 1) spawnMote(world, false);
  return world;
}

/** (Re)spawn the hazards a wave opens with. */
function seedWaveHazards(world) {
  const { rng } = world;
  world.fishes = [];
  for (let i = 0; i < fishCountForWave(world.wave); i += 1) spawnFish(world, rng.chance(0.5) ? -1 : 1);
  world.jellies = [];
  for (let i = 0; i < jellyCountForWave(world.wave); i += 1) spawnJelly(world);
  world.urchins = [];
  for (let i = 0; i < urchinCountForWave(world.wave); i += 1) spawnUrchin(world);
}

function spawnMote(world, nearHazard) {
  const { rng } = world;
  let x;
  let y;
  if (nearHazard && world.fishes.length > 0) {
    // Ember motes pay 5x because they grow beside a hazard: risk, priced in.
    const fish = rng.pick(world.fishes);
    x = fish.x + rng.range(-110, 110);
    y = fish.y + rng.range(-90, 90);
  } else {
    x = rng.range(40, FIELD.width - 40);
    y = rng.range(70, FIELD.height - 90);
  }
  x = Math.max(24, Math.min(FIELD.width - 24, x));
  y = Math.max(56, Math.min(FIELD.height - 60, y));
  world.motes.push({ x, y, radius: MOTE.radius, phase: rng.range(0, TAU), kind: 'mote' });
}

function spawnEmber(world) {
  // At most a few ember motes lie on the reef at once: they are the prize,
  // and a reef paved with them would price the risk at nothing.
  if (world.embers.length >= 4) return;
  const { rng } = world;
  let x;
  let y;
  const hazards = [...world.fishes, ...world.jellies];
  if (hazards.length > 0 && rng.chance(0.8)) {
    const near = rng.pick(hazards);
    x = near.x + rng.range(-100, 100);
    y = near.y + rng.range(-80, 80);
  } else {
    x = rng.range(40, FIELD.width - 40);
    y = rng.range(70, FIELD.height - 90);
  }
  x = Math.max(24, Math.min(FIELD.width - 24, x));
  y = Math.max(56, Math.min(FIELD.height - 60, y));
  world.embers.push({ x, y, radius: EMBER.radius, phase: rng.range(0, TAU), kind: 'ember' });
}

function spawnFish(world, dir) {
  const { rng, wave } = world;
  const speed = FISH.baseSpeed + FISH.speedPerWave * (wave - 1) + rng.range(-12, 12);
  world.fishes.push({
    x: dir < 0 ? FIELD.width + 30 : -30,
    y: rng.range(80, FIELD.height - 120),
    radius: FISH.radius,
    speed,
    dir,
    wobble: rng.range(0, TAU),
    wobbleSpeed: rng.range(1.2, 2.4),
    amp: rng.range(18, 46),
    baseY: 0,
    kind: 'fish',
  });
  const fish = world.fishes[world.fishes.length - 1];
  fish.baseY = fish.y;
}

function spawnJelly(world) {
  const { rng, wave } = world;
  world.jellies.push({
    x: rng.range(50, FIELD.width - 50),
    y: rng.range(-40, FIELD.height * 0.4),
    radius: JELLY.radius,
    speed: JELLY.baseSpeed + JELLY.speedPerWave * (wave - 1) + rng.range(-6, 6),
    phase: rng.range(0, TAU),
    kind: 'jelly',
  });
}

function spawnUrchin(world) {
  const { rng } = world;
  world.urchins.push({
    x: rng.range(50, FIELD.width - 50),
    y: rng.range(120, FIELD.height - 90),
    radius: URCHIN.radius,
    phase: rng.range(0, TAU),
    kind: 'urchin',
  });
}

function burst(world, x, y, color, count, speed) {
  for (let i = 0; i < count; i += 1) {
    const angle = world.rng.range(0, TAU);
    const v = world.rng.range(speed * 0.3, speed);
    world.particles.push({
      x,
      y,
      vx: Math.cos(angle) * v,
      vy: Math.sin(angle) * v,
      life: world.rng.range(0.3, 0.7),
      maxLife: 0.7,
      color,
      size: world.rng.range(2, 5),
    });
  }
}

/** Begin (or restart) a run: lives, score and wave back to the start. */
export function startGame(world) {
  world.screen = 'play';
  world.attract = false;
  world.over = false;
  world.deathReason = '';
  world.lives = LIVES_START;
  world.score = 0;
  world.combo = 0;
  world.comboTimer = 0;
  world.wave = 1;
  world.collected = 0;
  world.quota = WAVE_QUOTA(1);
  world.motes = [];
  world.embers = [];
  world.invuln = 0;
  world.shake = 0;
  world.flash = 0;
  world.banner = 'WAVE 1 — GATHER THE LIGHT';
  world.bannerTimer = 2.2;
  world.moteTimer = 0;
  world.emberTimer = EMBER.spawnEvery;
  world.fishTimer = 0;
  world.player.x = FIELD.width / 2;
  world.player.y = FIELD.height * 0.62;
  world.player.vx = 0;
  world.player.vy = 0;
  world.player.dashTime = 0;
  world.player.dashCooldown = 0;
  seedWaveHazards(world);
  for (let i = 0; i < MOTE.target; i += 1) spawnMote(world, false);
}

/**
 * Advance the world one fixed step. `move` is {x, y, dash} from input.js
 * (or a pilot in shots.js). Returns an EVENT bitmask for sounds and banners.
 * In attract mode the reef drifts and nothing can hurt the fish.
 */
export function stepWorld(world, dt, move) {
  let events = EVENT.NONE;
  world.time += dt;
  const p = world.player;

  // Cosmetics always run: bubbles rise, particles fade, shake settles.
  for (const b of world.decor.bubbles) {
    b.y -= b.speed * dt;
    b.x += Math.sin(world.time * 1.5 + b.wobble) * 8 * dt;
    if (b.y < -8) {
      b.y = FIELD.height + 8;
      b.x = world.rng.range(0, FIELD.width);
    }
  }
  for (let i = world.particles.length - 1; i >= 0; i -= 1) {
    const pt = world.particles[i];
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vx *= 1 - 2.4 * dt;
    pt.vy *= 1 - 2.4 * dt;
    pt.life -= dt;
    if (pt.life <= 0) world.particles.splice(i, 1);
  }
  if (world.shake > 0) world.shake = Math.max(0, world.shake - dt * 1.4);
  if (world.flash > 0) world.flash = Math.max(0, world.flash - dt * 2.2);
  if (world.bannerTimer > 0) world.bannerTimer -= dt;

  if (world.over || world.screen === 'over') return events;

  // --- player ---
  if (move.dash && p.dashCooldown <= 0 && !world.attract) {
    const hasDir = move.x !== 0 || move.y !== 0;
    p.dashX = hasDir ? move.x : p.face;
    p.dashY = hasDir ? move.y : 0;
    p.dashTime = PLAYER.dashTime;
    p.dashCooldown = PLAYER.dashCooldown;
    events |= EVENT.DASH;
  }
  if (p.dashTime > 0) p.dashTime -= dt;
  // Dashing counts from the frame the dash starts, not the one after it:
  // a dash that begins on a fish must already be untouchable.
  const dashing = p.dashTime > 0;
  if (p.dashCooldown > 0) p.dashCooldown -= dt;
  const speed = p.dashTime > 0 ? PLAYER.dashSpeed : PLAYER.speed;
  const dirX = p.dashTime > 0 ? p.dashX : move.x;
  const dirY = p.dashTime > 0 ? p.dashY : move.y;
  // Ease toward the wanted velocity so the fish steers instead of snapping.
  const targetVx = dirX * speed;
  const targetVy = dirY * speed;
  p.vx += (targetVx - p.vx) * Math.min(1, 14 * dt);
  p.vy += (targetVy - p.vy) * Math.min(1, 14 * dt);
  p.x = Math.max(PLAYER.radius, Math.min(FIELD.width - PLAYER.radius, p.x + p.vx * dt));
  p.y = Math.max(PLAYER.radius + 34, Math.min(FIELD.height - PLAYER.radius, p.y + p.vy * dt));
  if (Math.abs(p.vx) > 12) p.face = p.vx > 0 ? 1 : -1;

  if (world.invuln > 0) world.invuln -= dt;
  if (world.comboTimer > 0) {
    world.comboTimer -= dt;
    if (world.comboTimer <= 0) world.combo = 0;
  }

  // --- spawns ---
  world.moteTimer -= dt;
  if (world.moteTimer <= 0 && world.motes.length < MOTE.target) {
    spawnMote(world, false);
    world.moteTimer = MOTE.spawnEvery;
  }
  world.emberTimer -= dt;
  if (world.emberTimer <= 0) {
    spawnEmber(world);
    world.emberTimer = EMBER.spawnEvery;
  }
  world.fishTimer -= dt;
  if (world.fishTimer <= 0 && world.fishes.length < fishCountForWave(world.wave)) {
    spawnFish(world, world.rng.chance(0.5) ? -1 : 1);
    world.fishTimer = world.rng.range(1.6, 3.2);
  }

  // --- hazards drift ---
  for (const fish of world.fishes) {
    fish.x += fish.dir * fish.speed * dt;
    fish.y = fish.baseY + Math.sin(world.time * fish.wobbleSpeed + fish.wobble) * fish.amp;
    if (fish.dir > 0 && fish.x > FIELD.width + 40) {
      fish.x = -40;
      fish.baseY = world.rng.range(80, FIELD.height - 120);
    } else if (fish.dir < 0 && fish.x < -40) {
      fish.x = FIELD.width + 40;
      fish.baseY = world.rng.range(80, FIELD.height - 120);
    }
  }
  for (const jelly of world.jellies) {
    jelly.y += jelly.speed * dt;
    jelly.x += Math.sin(world.time * 1.8 + jelly.phase) * 22 * dt;
    if (jelly.y > FIELD.height + 30) {
      jelly.y = -30;
      jelly.x = world.rng.range(50, FIELD.width - 50);
    }
  }

  if (world.attract) return events;

  // --- pickups ---
  const playerCircle = { x: p.x, y: p.y, radius: PLAYER.radius };
  for (let i = world.motes.length - 1; i >= 0; i -= 1) {
    const mote = world.motes[i];
    if (!circleHit(playerCircle, mote)) continue;
    world.motes.splice(i, 1);
    world.combo += 1;
    world.comboTimer = COMBO_WINDOW;
    const gained = MOTE.points * comboMultiplier(world.combo);
    world.score += gained;
    world.collected += 1;
    burst(world, mote.x, mote.y, '#ffe066', 10, 120);
    events |= EVENT.PICKUP;
  }
  for (let i = world.embers.length - 1; i >= 0; i -= 1) {
    const ember = world.embers[i];
    if (!circleHit(playerCircle, ember)) continue;
    world.embers.splice(i, 1);
    world.combo += 1;
    world.comboTimer = COMBO_WINDOW;
    const gained = EMBER.points * comboMultiplier(world.combo);
    world.score += gained;
    world.collected += 1;
    burst(world, ember.x, ember.y, '#ff9f43', 16, 170);
    events |= EVENT.EMBER;
  }

  // --- wave clear: quota met, bonus paid, the reef gets busier ---
  if (world.collected >= world.quota) {
    const bonus = WAVE_BONUS(world.wave) * comboMultiplier(world.combo);
    world.score += bonus;
    world.wave += 1;
    world.collected = 0;
    world.quota = WAVE_QUOTA(world.wave);
    world.banner = `WAVE ${world.wave - 1} CLEAR! +${bonus}`;
    world.bannerTimer = 2.4;
    burst(world, p.x, p.y, '#7ef0d4', 26, 220);
    seedWaveHazards(world);
    events |= EVENT.WAVE_CLEAR;
  }

  // --- hazards: a touch costs a life, unless dashing or still blinking ---
  if (world.invuln <= 0 && !dashing) {
    let hitBy = null;
    for (const fish of world.fishes) {
      if (circleHit(playerCircle, fish)) { hitBy = 'spikefish'; break; }
    }
    if (!hitBy) {
      for (const jelly of world.jellies) {
        if (circleHit(playerCircle, jelly)) { hitBy = 'jellyfish'; break; }
      }
    }
    if (!hitBy) {
      for (const urchin of world.urchins) {
        if (circleHit(playerCircle, urchin)) { hitBy = 'urchin'; break; }
      }
    }
    if (hitBy) {
      world.lives -= 1;
      world.combo = 0;
      world.comboTimer = 0;
      world.invuln = PLAYER.invulnTime;
      world.shake = 0.5;
      world.flash = 0.55;
      world.deathReason = hitBy;
      burst(world, p.x, p.y, '#ff5d73', 22, 200);
      events |= EVENT.HIT;
      if (world.lives <= 0) {
        world.over = true;
        world.screen = 'over';
        world.best = Math.max(world.best, world.score);
        events |= EVENT.OVER;
      }
    }
  }

  return events;
}

/** Small, stable summary a play-test can hash for determinism. */
export function summarize(world) {
  return {
    score: world.score,
    lives: world.lives,
    wave: world.wave,
    collected: world.collected,
    over: world.over,
    px: Math.round(world.player.x * 100) / 100,
    py: Math.round(world.player.y * 100) / 100,
    motes: world.motes.length,
    fishes: world.fishes.length,
    jellies: world.jellies.length,
    urchins: world.urchins.length,
  };
}

// Re-exported for tests that step without importing config twice.
export { STEP };
