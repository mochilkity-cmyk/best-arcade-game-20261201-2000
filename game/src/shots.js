// Lumen Reef — the staged scenes behind ?shot=title|play|wave5|over.
// Each scene plays the real rules forward from a fresh world, steered by a
// small autopilot, so a screenshot is what a short game really looks like
// and the same seed always stages the same frame. The pilot is deliberately
// simple: chase the nearest light, keep clear of teeth.
import { FIELD, STEP } from './config.js';
import { createWorld, startGame, stepWorld } from './world.js';

const IDLE = { x: 0, y: 0, dash: false };

function nearestThreat(world) {
  const p = world.player;
  let best = null;
  let bestD = Infinity;
  const consider = (e) => {
    const d = Math.hypot(e.x - p.x, e.y - p.y);
    if (d < bestD) {
      bestD = d;
      best = e;
    }
  };
  for (const f of world.fishes) consider(f);
  for (const j of world.jellies) consider(j);
  for (const u of world.urchins) consider(u);
  return best === null ? null : { e: best, d: bestD };
}

/** Every hazard near the player, for the summed repulsion the pilot steers by. */
function nearbyThreats(world, radius) {
  const p = world.player;
  const out = [];
  const consider = (e) => {
    const d = Math.hypot(e.x - p.x, e.y - p.y);
    if (d < radius) out.push({ e, d });
  };
  for (const f of world.fishes) consider(f);
  for (const j of world.jellies) consider(j);
  for (const u of world.urchins) consider(u);
  return out;
}

function nearestLight(world, ignoreEmbers) {
  const p = world.player;
  let best = null;
  let bestD = Infinity;
  const consider = (e, weight) => {
    const d = Math.hypot(e.x - p.x, e.y - p.y) * weight;
    if (d < bestD) {
      bestD = d;
      best = e;
    }
  };
  for (const m of world.motes) consider(m, 1);
  // Embers pay 5x but grow beside danger: only chase one when nothing hunts nearby.
  if (!ignoreEmbers) for (const e of world.embers) consider(e, 0.45);
  return best;
}

/**
 * One frame of steering. `caution` is how far away a threat must be before
 * the pilot stops fleeing and goes back to gathering: a careful pilot lives,
 * a reckless one (small caution, no dash) is how the game-over shot is staged.
 * Steering blends the two urges — flee hard when close, gather the rest of
 * the time — so the pilot collects while it survives instead of cowering.
 */
function autopilot(world, caution) {
  const p = world.player;
  const threat = nearestThreat(world);
  let x = 0;
  let y = 0;
  let dash = false;
  const light = nearestLight(world, threat !== null && threat.d < 200);
  if (light) {
    const dx = light.x - p.x;
    const dy = light.y - p.y;
    const len = Math.hypot(dx, dy) || 1;
    x = dx / len;
    y = dy / len;
  }
  // While invulnerable a touch cannot hurt: gather freely instead of fleeing.
  if (world.invuln <= 0) {
    // Flee from every nearby hazard at once, weighted by closeness, so the
    // pilot is not herded into a second threat while dodging the first.
    for (const { e, d } of nearbyThreats(world, caution)) {
      const weight = 3.0 * (1 - d / caution) + 0.8;
      const awayX = p.x - e.x;
      const awayY = p.y - e.y;
      const len = Math.hypot(awayX, awayY) || 1;
      x += (awayX / len) * weight;
      y += (awayY / len) * weight;
    }
    if (threat && threat.d < 80 && p.dashCooldown <= 0) dash = true;
  }
  // Steer back inside when hugging a wall.
  if (p.x < 90) x += 0.7;
  if (p.x > FIELD.width - 90) x -= 0.7;
  if (p.y < 130) y += 0.7;
  if (p.y > FIELD.height - 90) y -= 0.7;
  const len = Math.hypot(x, y) || 1;
  return { x: x / len, y: y / len, dash };
}

/** Step the world `seconds` forward under the pilot, or until `stop` says halt. */
function playFor(world, seconds, caution, stop) {
  const steps = Math.ceil(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    stepWorld(world, STEP, autopilot(world, caution));
    if (stop && stop(world)) break;
  }
}

/**
 * Stage a named scene and return the screen to draw. Seeds are fixed, so the
 * same scene always stages the same frame.
 */
export function stageShot(name) {
  if (name === 'play') {
    const world = createWorld(7);
    startGame(world);
    playFor(world, 24, 130, (w) => w.wave >= 2);
    return { world, screen: 'play' };
  }
  if (name === 'wave5') {
    const world = createWorld(11);
    startGame(world);
    playFor(world, 600, 160, (w) => w.wave >= 5 || w.over);
    return { world, screen: world.over ? 'over' : 'play' };
  }
  if (name === 'over') {
    const world = createWorld(13);
    startGame(world);
    // Reckless pilot: gathers greedily, flees late, never dashes.
    const steps = Math.ceil(600 / STEP);
    for (let i = 0; i < steps; i += 1) {
      const move = autopilot(world, 46);
      move.dash = false;
      stepWorld(world, STEP, move);
      if (world.over) break;
    }
    return { world, screen: 'over' };
  }
  // Title: the reef drifts in attract mode behind the title card.
  const world = createWorld(3);
  const steps = Math.ceil(5 / STEP);
  for (let i = 0; i < steps; i += 1) {
    const sway = {
      x: Math.cos(world.time * 0.5) * 0.4,
      y: Math.sin(world.time * 0.7) * 0.3,
      dash: false,
    };
    stepWorld(world, STEP, sway);
  }
  return { world, screen: 'title' };
}

export { IDLE };
