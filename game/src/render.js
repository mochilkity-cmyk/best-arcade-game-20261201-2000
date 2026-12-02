// Lumen Reef — everything the eye sees, drawn on one canvas.
// The HUD the bounty asks for lives here: score across the top, hearts in a
// corner, the wave number, and a game-over screen that shows the final score.
// Nothing here touches state; it only reads the world and paints it.
import { COLORS, FIELD, PLAYER, WAVE_QUOTA } from './config.js';
import { comboMultiplier } from './world.js';

const TAU = Math.PI * 2;

function heart(ctx, x, y, size, fill) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 16, size / 16);
  ctx.beginPath();
  ctx.moveTo(0, 5);
  ctx.bezierCurveTo(-9, -3, -6, -11, 0, -5);
  ctx.bezierCurveTo(6, -11, 9, -3, 0, 5);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.restore();
}

function glowDot(ctx, x, y, radius, color, pulse) {
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = 14 + pulse * 6;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, TAU);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.arc(x - radius * 0.3, y - radius * 0.3, radius * 0.32, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawBackground(ctx, world) {
  const g = ctx.createLinearGradient(0, 0, 0, FIELD.height);
  g.addColorStop(0, COLORS.deepTop);
  g.addColorStop(1, COLORS.deepBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);

  // God-rays: slow shafts of light from the surface.
  ctx.save();
  ctx.globalAlpha = 0.05 + 0.02 * Math.sin(world.time * 0.4);
  ctx.fillStyle = '#bfefff';
  for (let i = 0; i < 3; i += 1) {
    const x = 180 + i * 300 + Math.sin(world.time * 0.25 + i * 2) * 24;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 90, 0);
    ctx.lineTo(x + 190, FIELD.height);
    ctx.lineTo(x + 40, FIELD.height);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Bubbles rising through the water.
  ctx.save();
  ctx.strokeStyle = 'rgba(190,240,255,0.35)';
  ctx.lineWidth = 1;
  for (const b of world.decor.bubbles) {
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, TAU);
    ctx.stroke();
  }
  ctx.restore();

  // Reef ridges, far then near, with corals on the near one.
  const ridge = (points, color) => {
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, FIELD.height);
    for (const pt of points) ctx.lineTo(pt.x, pt.y);
    ctx.lineTo(FIELD.width, FIELD.height);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };
  ridge(world.decor.farRidge, COLORS.reefFar);
  ridge(world.decor.nearRidge, COLORS.reefNear);
  for (const coral of world.decor.corals) {
    ctx.save();
    ctx.translate(coral.x, coral.y);
    ctx.fillStyle = coral.hue === 'coral' ? COLORS.coral : coral.hue === 'coralDeep' ? COLORS.coralDeep : '#1b7a6e';
    for (let a = 0; a < coral.arms; a += 1) {
      const angle = -Math.PI / 2 + (a - (coral.arms - 1) / 2) * 0.45;
      ctx.beginPath();
      ctx.ellipse(
        Math.cos(angle) * coral.size * 0.45,
        Math.sin(angle) * coral.size * 0.55,
        coral.size * 0.16,
        coral.size * 0.55,
        angle,
        0,
        TAU,
      );
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawMotes(ctx, world) {
  for (const mote of world.motes) {
    const pulse = 0.5 + 0.5 * Math.sin(world.time * 4 + mote.phase);
    glowDot(ctx, mote.x, mote.y, mote.radius * (0.85 + pulse * 0.3), COLORS.mote, pulse);
  }
  for (const ember of world.embers) {
    const pulse = 0.5 + 0.5 * Math.sin(world.time * 7 + ember.phase);
    glowDot(ctx, ember.x, ember.y, ember.radius * (0.9 + pulse * 0.35), COLORS.ember, pulse);
    ctx.save();
    ctx.strokeStyle = 'rgba(255,159,67,0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ember.x, ember.y, ember.radius + 7 + pulse * 4, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }
}

function drawFish(ctx, fish, world) {
  ctx.save();
  ctx.translate(fish.x, fish.y);
  ctx.scale(fish.dir, 1);
  const wag = Math.sin(world.time * 9 + fish.wobble) * 0.25;
  // Tail.
  ctx.fillStyle = '#d63a52';
  ctx.beginPath();
  ctx.moveTo(-13, 0);
  ctx.lineTo(-24, -9 + wag * 10);
  ctx.lineTo(-24, 9 + wag * 10);
  ctx.closePath();
  ctx.fill();
  // Spiky body.
  ctx.fillStyle = COLORS.fish;
  ctx.beginPath();
  ctx.ellipse(0, 0, 17, 11, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#ff8fa0';
  for (let i = -1; i <= 1; i += 1) {
    ctx.beginPath();
    ctx.moveTo(i * 9 - 4, -9);
    ctx.lineTo(i * 9, -19);
    ctx.lineTo(i * 9 + 4, -9);
    ctx.closePath();
    ctx.fill();
  }
  // Eye: the part that tells you which way it is hunting.
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(8, -3, 3.4, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#1a1a1a';
  ctx.beginPath();
  ctx.arc(9, -3, 1.7, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawJelly(ctx, jelly, world) {
  const pulse = 1 + 0.12 * Math.sin(world.time * 3 + jelly.phase);
  ctx.save();
  ctx.translate(jelly.x, jelly.y);
  ctx.scale(pulse, 2 - pulse);
  ctx.fillStyle = COLORS.jelly;
  ctx.globalAlpha = 0.9;
  ctx.beginPath();
  ctx.arc(0, 0, jelly.radius, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 0.55;
  ctx.strokeStyle = COLORS.jelly;
  ctx.lineWidth = 2;
  for (let i = -2; i <= 2; i += 1) {
    ctx.beginPath();
    ctx.moveTo(i * 6, 2);
    ctx.quadraticCurveTo(
      i * 6 + Math.sin(world.time * 4 + jelly.phase + i) * 6,
      16,
      i * 6,
      26 + Math.sin(world.time * 3 + i) * 4,
    );
    ctx.stroke();
  }
  ctx.restore();
}

function drawUrchin(ctx, urchin, world) {
  ctx.save();
  ctx.translate(urchin.x, urchin.y);
  ctx.strokeStyle = '#cdd2da';
  ctx.lineWidth = 2;
  for (let i = 0; i < 10; i += 1) {
    const angle = (i / 10) * TAU + Math.sin(world.time + urchin.phase) * 0.06;
    ctx.beginPath();
    ctx.moveTo(Math.cos(angle) * 6, Math.sin(angle) * 6);
    ctx.lineTo(Math.cos(angle) * (urchin.radius + 5), Math.sin(angle) * (urchin.radius + 5));
    ctx.stroke();
  }
  ctx.fillStyle = COLORS.urchin;
  ctx.beginPath();
  ctx.arc(0, 0, urchin.radius - 3, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawPlayer(ctx, world) {
  const p = world.player;
  const blink = world.invuln > 0 && Math.floor(world.time * 12) % 2 === 0;
  if (blink) return; // invulnerability blinks, so a hit reads at a glance.
  const dashing = p.dashTime > 0;
  ctx.save();
  ctx.translate(p.x, p.y);
  // Dash trail.
  if (dashing) {
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = COLORS.playerGlow;
    ctx.beginPath();
    ctx.ellipse(-p.dashX * 22, -p.dashY * 22, 20, 10, Math.atan2(p.dashY, p.dashX), 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.scale(p.face, 1);
  const wag = Math.sin(world.time * 10) * 0.2;
  // Tail fin.
  ctx.fillStyle = '#1fae9c';
  ctx.beginPath();
  ctx.moveTo(-13, 0);
  ctx.lineTo(-25, -8 + wag * 12);
  ctx.lineTo(-25, 8 + wag * 12);
  ctx.closePath();
  ctx.fill();
  // Body: a teardrop lanternfish.
  ctx.shadowColor = COLORS.playerGlow;
  ctx.shadowBlur = 22;
  ctx.fillStyle = COLORS.player;
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.quadraticCurveTo(6, -15, -12, -7);
  ctx.quadraticCurveTo(-17, 0, -12, 7);
  ctx.quadraticCurveTo(6, 15, 18, 0);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  // Belly light and lure: the lantern this fish is named for.
  ctx.fillStyle = 'rgba(255,240,150,0.9)';
  ctx.beginPath();
  ctx.arc(2, 5, 4.5, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#2ec4b6';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(10, -8);
  ctx.quadraticCurveTo(20, -16, 24, -10);
  ctx.stroke();
  glowDot(ctx, 25, -9, 4, '#ffe066', 0.6);
  // Eye.
  ctx.fillStyle = '#06283d';
  ctx.beginPath();
  ctx.arc(9, -3, 3, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawParticles(ctx, world) {
  for (const pt of world.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
}

function drawHud(ctx, world, view) {
  const pad = 16;
  ctx.save();
  ctx.textBaseline = 'alphabetic';

  // Score across the top, centre.
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '600 13px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('S C O R E', FIELD.width / 2, 26);
  ctx.fillStyle = COLORS.hud;
  ctx.font = '700 34px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(String(world.score).padStart(6, '0'), FIELD.width / 2, 58);
  // Wave quota: small dots under the score.
  const total = world.quota;
  const dotW = 11;
  const startX = FIELD.width / 2 - ((total - 1) * dotW) / 2;
  for (let i = 0; i < total; i += 1) {
    ctx.fillStyle = i < world.collected ? COLORS.mote : 'rgba(234,252,255,0.25)';
    ctx.beginPath();
    ctx.arc(startX + i * dotW, 72, 3.5, 0, TAU);
    ctx.fill();
  }

  // Lives, top left, as hearts.
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '600 13px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('LIVES', pad, 26);
  for (let i = 0; i < 3; i += 1) {
    heart(ctx, pad + 12 + i * 30, 46, 22, i < world.lives ? '#ff5d73' : 'rgba(234,252,255,0.18)');
  }

  // Wave number, top right.
  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '600 13px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('WAVE', FIELD.width - pad, 26);
  ctx.fillStyle = COLORS.hud;
  ctx.font = '700 34px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(String(world.wave), FIELD.width - pad, 58);

  // Combo badge, under the score, only while a chain is alive.
  if (world.combo >= 2) {
    const mult = comboMultiplier(world.combo);
    ctx.textAlign = 'center';
    ctx.fillStyle = mult >= 3 ? '#ff9f43' : COLORS.mote;
    ctx.font = '700 20px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText(`COMBO x${mult}  ·  ${world.combo} IN A ROW`, FIELD.width / 2, 100);
  }

  // Dash meter, bottom left.
  const barW = 110;
  const ready = world.player.dashCooldown <= 0;
  const frac = ready ? 1 : 1 - world.player.dashCooldown / 1.2;
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '600 12px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(ready ? 'DASH READY — SPACE / CLICK' : 'DASH…', pad, FIELD.height - 34);
  ctx.fillStyle = 'rgba(234,252,255,0.18)';
  ctx.fillRect(pad, FIELD.height - 26, barW, 7);
  ctx.fillStyle = ready ? COLORS.playerGlow : '#5b8a94';
  ctx.fillRect(pad, FIELD.height - 26, barW * frac, 7);

  // Sound state, bottom right.
  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '600 12px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(view.muted ? 'M — SOUND OFF' : 'M — SOUND ON', FIELD.width - pad, FIELD.height - 14);

  // Centre banner: wave clear, wave intro.
  if (world.bannerTimer > 0 && world.banner) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, world.bannerTimer);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.font = '700 30px "Trebuchet MS", Verdana, sans-serif';
    ctx.shadowColor = COLORS.playerGlow;
    ctx.shadowBlur = 18;
    ctx.fillText(world.banner, FIELD.width / 2, FIELD.height / 2 - 40);
    ctx.restore();
  }

  // Hit flash.
  if (world.flash > 0) {
    ctx.fillStyle = `rgba(255,40,70,${(world.flash * 0.28).toFixed(3)})`;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  }
  ctx.restore();
}

function overlay(ctx, alpha) {
  ctx.fillStyle = `rgba(2,13,26,${alpha})`;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
}

function drawTitle(ctx, world, view) {
  overlay(ctx, 0.55);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe066';
  ctx.font = '700 64px "Trebuchet MS", Verdana, sans-serif';
  ctx.shadowColor = '#2ec4b6';
  ctx.shadowBlur = 26;
  ctx.fillText('LUMEN REEF', FIELD.width / 2, 190);
  ctx.restore();
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.hud;
  ctx.font = '400 21px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('You are Luma, the last lanternfish. Gather the light.', FIELD.width / 2, 232);
  ctx.fillText('Dodge the spikefish. Mind the jellies. Never stop glowing.', FIELD.width / 2, 262);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '400 17px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('WASD / ARROWS — swim      SPACE / CLICK — dash', FIELD.width / 2, 320);
  ctx.fillText('Motes are 10 · ember motes beside danger are 50 · chains pay x2, x3', FIELD.width / 2, 348);
  ctx.fillText('P — pause      M — sound      R — restart', FIELD.width / 2, 376);
  ctx.fillStyle = COLORS.mote;
  ctx.font = '700 22px "Trebuchet MS", Verdana, sans-serif';
  const blink = Math.floor(world.time * 2) % 2 === 0;
  if (blink) ctx.fillText('PRESS ENTER OR CLICK TO DIVE', FIELD.width / 2, 440);
  if (view.best > 0) {
    ctx.fillStyle = COLORS.hudDim;
    ctx.font = '400 16px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText(`BEST DIVE SO FAR: ${view.best}`, FIELD.width / 2, 478);
  }
  ctx.restore();
}

const DEATH_LINES = {
  spikefish: 'Snagged by a spikefish.',
  jellyfish: 'Stung by a jellyfish.',
  urchin: 'Pricked by an urchin.',
};

function drawOver(ctx, world, view) {
  overlay(ctx, 0.62);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff5d73';
  ctx.font = '700 52px "Trebuchet MS", Verdana, sans-serif';
  ctx.shadowColor = '#ff5d73';
  ctx.shadowBlur = 22;
  ctx.fillText('THE REEF CLAIMS YOU', FIELD.width / 2, 200);
  ctx.restore();
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.hud;
  ctx.font = '400 20px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(DEATH_LINES[world.deathReason] || 'The light goes out.', FIELD.width / 2, 240);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '600 14px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('F I N A L   S C O R E', FIELD.width / 2, 300);
  ctx.fillStyle = '#fff';
  ctx.font = '700 58px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(String(world.score), FIELD.width / 2, 362);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '400 18px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(`WAVE ${world.wave}  ·  BEST ${Math.max(view.best, world.score)}`, FIELD.width / 2, 398);
  const blink = Math.floor(world.time * 2) % 2 === 0;
  if (blink) {
    ctx.fillStyle = COLORS.mote;
    ctx.font = '700 22px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText('PRESS R TO DIVE AGAIN', FIELD.width / 2, 462);
  }
  ctx.restore();
}

function drawPaused(ctx) {
  overlay(ctx, 0.5);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = '700 44px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('PAUSED', FIELD.width / 2, FIELD.height / 2 - 8);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '400 18px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('P — resume', FIELD.width / 2, FIELD.height / 2 + 28);
  ctx.restore();
}

/** Paint one frame. `view` carries shell state: screen, best, muted. */
export function render(ctx, world, view) {
  ctx.save();
  if (world.shake > 0) {
    const s = world.shake * 14;
    ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
  }
  drawBackground(ctx, world);
  drawMotes(ctx, world);
  for (const fish of world.fishes) drawFish(ctx, fish, world);
  for (const jelly of world.jellies) drawJelly(ctx, jelly, world);
  for (const urchin of world.urchins) drawUrchin(ctx, urchin, world);
  if (world.screen !== 'title') drawPlayer(ctx, world);
  drawParticles(ctx, world);
  ctx.restore();

  if (world.screen === 'play' || world.screen === 'over') drawHud(ctx, world, view);
  if (world.screen === 'title') drawTitle(ctx, world, view);
  else if (world.screen === 'over') drawOver(ctx, world, view);
  else if (view.paused) drawPaused(ctx);
}

// Quota dots need the wave's quota: kept beside the world for the HUD.
export { WAVE_QUOTA };
