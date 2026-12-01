// Emberwild — everything the eye sees. Canvas 2D, drawn from the game state each
// frame: terrain, water, nodes, structures, creatures, particles, then the
// day/night light and the rain on top. No images, no fonts from the network.
import { CFG } from './config.js';
import { inPond } from './world.js';

const GRASS_A = '#5d8a48';
const GRASS_B = '#527d3f';

export function drawWorld(ctx, game, view) {
  const { world, player, camera } = game;
  const { width, height } = view;
  ctx.save();
  ctx.clearRect(0, 0, width, height);

  // --- Ground ---
  const tile = CFG.tile;
  const x0 = Math.max(0, Math.floor(camera.x / tile));
  const y0 = Math.max(0, Math.floor(camera.y / tile));
  const x1 = Math.min(Math.ceil((camera.x + width) / tile), Math.ceil(world.width / tile));
  const y1 = Math.min(Math.ceil((camera.y + height) / tile), Math.ceil(world.height / tile));
  for (let ty = y0; ty < y1; ty++) {
    for (let tx = x0; tx < x1; tx++) {
      ctx.fillStyle = (tx + ty) % 2 === 0 ? GRASS_A : GRASS_B;
      ctx.fillRect(tx * tile - camera.x, ty * tile - camera.y, tile + 1, tile + 1);
    }
  }
  for (const patch of world.patches) {
    const px = patch.x - camera.x;
    const py = patch.y - camera.y;
    if (px < -patch.r || py < -patch.r || px > width + patch.r || py > height + patch.r) continue;
    ctx.fillStyle = patch.kind === 'dirt' ? 'rgba(122, 96, 58, 0.55)'
      : patch.kind === 'meadow' ? 'rgba(126, 168, 74, 0.5)'
      : 'rgba(198, 178, 120, 0.5)';
    ctx.beginPath();
    ctx.ellipse(px, py, patch.r, patch.r * 0.7, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // --- Pond ---
  drawPond(ctx, world, camera);

  // --- Grass tufts and flowers ---
  ctx.strokeStyle = 'rgba(46, 92, 34, 0.8)';
  ctx.lineWidth = 1.5;
  for (const tuft of world.grassTufts) {
    const sx = tuft.x - camera.x;
    const sy = tuft.y - camera.y;
    if (sx < -12 || sy < -12 || sx > width + 12 || sy > height + 12) continue;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + tuft.lean * 6, sy - tuft.tall);
    ctx.stroke();
  }
  for (const flower of world.flowers) {
    const sx = flower.x - camera.x;
    const sy = flower.y - camera.y;
    if (sx < -6 || sy < -6 || sx > width + 6 || sy > height + 6) continue;
    ctx.fillStyle = flower.color;
    ctx.beginPath();
    ctx.arc(sx, sy, flower.size, 0, Math.PI * 2);
    ctx.fill();
  }

  // --- Everything standing, sorted by depth (lower on screen draws later) ---
  const drawables = [];
  for (const node of world.nodes) drawables.push({ y: node.y, draw: () => drawNode(ctx, node, camera, game) });
  for (const s of game.structures) drawables.push({ y: s.y, draw: () => drawStructure(ctx, s, camera, game) });
  for (const wolf of game.wolves) drawables.push({ y: wolf.y, draw: () => drawWolf(ctx, wolf, camera, game) });
  drawables.push({ y: player.y, draw: () => drawPlayer(ctx, player, camera, game) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.draw();

  drawParticles(ctx, game, camera);
  drawLighting(ctx, game, view);
  if (game.raining) drawRain(ctx, game, view);
  drawVignette(ctx, view);
  ctx.restore();
}

function drawPond(ctx, world, camera) {
  const { pond } = world;
  const px = pond.x - camera.x;
  const py = pond.y - camera.y;
  ctx.fillStyle = '#c9b178';
  ctx.beginPath();
  ctx.ellipse(px, py, pond.rx + 10, pond.ry + 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4f8fb5';
  ctx.beginPath();
  ctx.ellipse(px, py, pond.rx, pond.ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath();
  ctx.ellipse(px - 40, py - 30, pond.rx * 0.5, pond.ry * 0.28, -0.3, 0, Math.PI * 2);
  ctx.fill();
}

function drawNode(ctx, node, camera, game) {
  const sx = node.x - camera.x;
  const sy = node.y - camera.y;
  const wobble = node.wobble > 0 ? Math.sin(game.time * 28) * 3 * node.wobble : 0;
  node.wobble = Math.max(0, node.wobble - 0.03);
  ctx.save();
  ctx.translate(sx + wobble, sy);
  if (node.kind === 'tree') {
    ctx.fillStyle = '#6b4a26';
    ctx.fillRect(-4, -8, 8, 16);
    ctx.fillStyle = node.hits < node.maxHits ? '#3f7a34' : '#4c8a3f';
    ctx.beginPath();
    ctx.arc(0, -22, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5d9c48';
    ctx.beginPath();
    ctx.arc(-8, -28, 12, 0, Math.PI * 2);
    ctx.arc(9, -27, 11, 0, Math.PI * 2);
    ctx.fill();
  } else if (node.kind === 'rock') {
    ctx.fillStyle = '#8d8d94';
    ctx.beginPath();
    ctx.moveTo(-14, 6);
    ctx.lineTo(-10, -12);
    ctx.lineTo(4, -16);
    ctx.lineTo(15, -4);
    ctx.lineTo(12, 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#a9a9b0';
    ctx.beginPath();
    ctx.moveTo(-10, -12);
    ctx.lineTo(4, -16);
    ctx.lineTo(8, -6);
    ctx.lineTo(-4, -4);
    ctx.closePath();
    ctx.fill();
  } else if (node.kind === 'bush') {
    ctx.fillStyle = '#3c6e2f';
    ctx.beginPath();
    ctx.arc(-8, -4, 10, 0, Math.PI * 2);
    ctx.arc(8, -5, 11, 0, Math.PI * 2);
    ctx.arc(0, -10, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d94f6a';
    for (const [bx, by] of [[-10, -8], [6, -12], [10, -3], [-2, -14]]) {
      ctx.beginPath();
      ctx.arc(bx, by, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // mushroom
    ctx.fillStyle = '#e8ddc4';
    ctx.fillRect(-2, -6, 4, 10);
    ctx.fillStyle = '#c9503c';
    ctx.beginPath();
    ctx.arc(0, -6, 9, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f6ead2';
    ctx.beginPath();
    ctx.arc(-4, -9, 1.6, 0, Math.PI * 2);
    ctx.arc(3, -11, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  // Hits left: small ticks above a damaged node.
  if (node.hits < node.maxHits) {
    ctx.fillStyle = '#ffe9a8';
    for (let i = 0; i < node.hits; i++) {
      ctx.fillRect(-9 + i * 7, -46, 5, 3);
    }
  }
  ctx.restore();
}

function drawStructure(ctx, s, camera, game) {
  const sx = s.x - camera.x;
  const sy = s.y - camera.y;
  ctx.save();
  ctx.translate(sx, sy);
  if (s.kind === 'campfire') {
    ctx.fillStyle = '#7a7a80';
    ctx.beginPath();
    ctx.ellipse(0, 2, 20, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#6b4a26';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-12, 4);
    ctx.lineTo(12, -2);
    ctx.moveTo(12, 4);
    ctx.lineTo(-12, -2);
    ctx.stroke();
    // Flame, flickering with the game clock.
    const flick = 1 + Math.sin(game.time * 11 + s.x) * 0.18 + Math.sin(game.time * 23) * 0.08;
    ctx.fillStyle = '#ff9d2e';
    ctx.beginPath();
    ctx.moveTo(0, -26 * flick);
    ctx.quadraticCurveTo(10, -10, 6, 0);
    ctx.quadraticCurveTo(0, 4, -6, 0);
    ctx.quadraticCurveTo(-10, -10, 0, -26 * flick);
    ctx.fill();
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath();
    ctx.moveTo(0, -16 * flick);
    ctx.quadraticCurveTo(6, -6, 3, 0);
    ctx.quadraticCurveTo(0, 3, -3, 0);
    ctx.quadraticCurveTo(-6, -6, 0, -16 * flick);
    ctx.fill();
  } else {
    // Shelter: a lean-to of logs and hide.
    ctx.fillStyle = '#6b4a26';
    ctx.fillRect(-26, -4, 52, 6);
    ctx.fillStyle = '#8a6a42';
    ctx.beginPath();
    ctx.moveTo(-26, -4);
    ctx.lineTo(-8, -30);
    ctx.lineTo(26, -4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#a8845a';
    ctx.beginPath();
    ctx.moveTo(-22, -6);
    ctx.lineTo(-8, -26);
    ctx.lineTo(20, -6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#3a2c1c';
    ctx.fillRect(-14, -8, 22, 8);
  }
  ctx.restore();
}

function drawWolf(ctx, wolf, camera, game) {
  const sx = wolf.x - camera.x;
  const sy = wolf.y - camera.y;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(wolf.angle);
  const flash = wolf.flash > 0;
  ctx.fillStyle = flash ? '#e8e8e8' : '#5a5a66';
  // Body, head, ears, tail.
  ctx.beginPath();
  ctx.ellipse(0, 0, 20, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(20, 0, 11, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(14, -7);
  ctx.lineTo(18, -15);
  ctx.lineTo(22, -6);
  ctx.moveTo(24, -6);
  ctx.lineTo(28, -14);
  ctx.lineTo(30, -5);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-18, 0);
  ctx.lineTo(-30, -6);
  ctx.lineTo(-28, 4);
  ctx.closePath();
  ctx.fill();
  // Legs, mid-stride when hunting.
  const stride = wolf.state === 'hunt' ? Math.sin(game.time * 14) * 4 : 0;
  ctx.strokeStyle = flash ? '#e8e8e8' : '#4a4a55';
  ctx.lineWidth = 3;
  for (const [lx, lstride] of [[-10, stride], [10, -stride], [-12, -stride], [12, stride]]) {
    ctx.beginPath();
    ctx.moveTo(lx, 6);
    ctx.lineTo(lx + lstride, 14);
    ctx.stroke();
  }
  // Eye: amber in the dark.
  ctx.fillStyle = game.isNight() ? '#ffb02e' : '#1c1c22';
  ctx.beginPath();
  ctx.arc(24, -2, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Health bar when hurt.
  if (wolf.health < wolf.maxHealth) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(sx - 18, sy - 30, 36, 5);
    ctx.fillStyle = '#e05252';
    ctx.fillRect(sx - 18, sy - 30, 36 * (wolf.health / wolf.maxHealth), 5);
  }
}

function drawPlayer(ctx, player, camera, game) {
  const sx = player.x - camera.x;
  const sy = player.y - camera.y;
  ctx.save();
  ctx.translate(sx, sy);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(0, 12, 14, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Walking bob.
  const bob = player.moving ? Math.sin(player.steps * 0.09) * 2 : 0;
  ctx.translate(0, bob);
  // Cloak and hood, ember orange against the green.
  ctx.fillStyle = player.hurtFlash > 0 ? '#ff6a5e' : '#c96a2e';
  ctx.beginPath();
  ctx.moveTo(0, -26);
  ctx.quadraticCurveTo(13, -14, 12, 8);
  ctx.lineTo(-12, 8);
  ctx.quadraticCurveTo(-13, -14, 0, -26);
  ctx.fill();
  ctx.fillStyle = '#8a4a1e';
  ctx.beginPath();
  ctx.arc(0, -20, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2d8b0';
  ctx.beginPath();
  ctx.arc(0, -19, 5.5, 0, Math.PI * 2);
  ctx.fill();
  // Axe: carried in the facing hand, raised mid-swing.
  const swing = player.swingTimer > 0
    ? (1 - player.swingTimer / CFG.swingCooldown) * Math.PI * 1.2 - 0.6
    : 0.15;
  const armAngle = player.angle + swing - Math.PI / 2;
  ctx.save();
  ctx.rotate(armAngle);
  ctx.strokeStyle = '#6b4a26';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(10, 0);
  ctx.lineTo(26, 0);
  ctx.stroke();
  ctx.fillStyle = '#b9bec8';
  ctx.beginPath();
  ctx.moveTo(26, -7);
  ctx.lineTo(34, 0);
  ctx.lineTo(26, 7);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.restore();
}

function drawParticles(ctx, game, camera) {
  for (const p of game.particles) {
    const sx = p.x - camera.x;
    const sy = p.y - camera.y;
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(sx, sy, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawLighting(ctx, game, view) {
  const night = game.nightFactor();
  if (night <= 0.02 && game.structures.every((s) => s.kind !== 'campfire')) return;
  const { width, height } = view;
  // Darkness over the whole scene, then light cut out around fires and the player.
  const dark = ctx.createRadialGradient(
    width / 2, height / 2, Math.min(width, height) * 0.28,
    width / 2, height / 2, Math.max(width, height) * 0.75,
  );
  dark.addColorStop(0, `rgba(8, 10, 34, ${0.62 * night})`);
  dark.addColorStop(1, `rgba(4, 5, 20, ${0.88 * night})`);
  ctx.fillStyle = dark;
  ctx.fillRect(0, 0, width, height);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const px = game.player.x - game.camera.x;
  const py = game.player.y - game.camera.y;
  const playerLight = 110 + game.player.torches * 55;
  const glow = ctx.createRadialGradient(px, py, 8, px, py, playerLight);
  glow.addColorStop(0, `rgba(255, 196, 110, ${0.30 * night + 0.05})`);
  glow.addColorStop(1, 'rgba(255, 196, 110, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(px - playerLight, py - playerLight, playerLight * 2, playerLight * 2);
  for (const s of game.structures) {
    if (s.kind !== 'campfire') continue;
    const fx = s.x - game.camera.x;
    const fy = s.y - game.camera.y;
    const flick = 170 + Math.sin(game.time * 9 + s.x) * 14;
    const fireGlow = ctx.createRadialGradient(fx, fy, 10, fx, fy, flick);
    fireGlow.addColorStop(0, 'rgba(255, 170, 60, 0.5)');
    fireGlow.addColorStop(0.5, 'rgba(255, 120, 40, 0.18)');
    fireGlow.addColorStop(1, 'rgba(255, 120, 40, 0)');
    ctx.fillStyle = fireGlow;
    ctx.fillRect(fx - flick, fy - flick, flick * 2, flick * 2);
  }
  ctx.restore();
}

function drawRain(ctx, game, view) {
  const { width, height } = view;
  ctx.save();
  ctx.strokeStyle = 'rgba(180, 200, 230, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (const drop of game.rainDrops) {
    const x = (drop.x + game.time * drop.speed * 0.4) % (width + 40) - 20;
    const y = (drop.y + game.time * drop.speed) % (height + 30) - 15;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 5, y + 14);
  }
  ctx.stroke();
  ctx.fillStyle = 'rgba(30, 50, 90, 0.10)';
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}

function drawVignette(ctx, view) {
  const { width, height } = view;
  const v = ctx.createRadialGradient(
    width / 2, height / 2, Math.min(width, height) * 0.42,
    width / 2, height / 2, Math.max(width, height) * 0.72,
  );
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, width, height);
}
