// Emberwild — the wolves. They prowl the dark, circle the survivor, and lunge
// when close. A wolf that loses the scent wanders off and despawns.
import { CFG } from './config.js';

export function createWolf(x, y) {
  return {
    x,
    y,
    health: CFG.wolfHealth,
    maxHealth: CFG.wolfHealth,
    angle: 0,
    state: 'prowl',
    attackTimer: 0,
    flash: 0,
    knockX: 0,
    knockY: 0,
    wanderAngle: Math.random() * Math.PI * 2,
    wanderTimer: 0,
    dead: false,
  };
}

export function updateWolves(wolves, player, world, dt, isNight, onEvent) {
  const speed = isNight ? CFG.wolfNightSpeed : CFG.wolfSpeed;
  for (const wolf of wolves) {
    if (wolf.dead) continue;
    wolf.flash = Math.max(0, wolf.flash - dt * 5);
    wolf.attackTimer = Math.max(0, wolf.attackTimer - dt);
    const dx = player.x - wolf.x;
    const dy = player.y - wolf.y;
    const dist = Math.hypot(dx, dy);
    const seesPlayer = dist < CFG.wolfSenseRadius && player.health > 0;

    if (seesPlayer) {
      wolf.state = 'hunt';
      wolf.angle = Math.atan2(dy, dx);
      if (dist > 34) {
        wolf.x += (Math.cos(wolf.angle) * speed * dt);
        wolf.y += (Math.sin(wolf.angle) * speed * dt);
      } else if (wolf.attackTimer <= 0) {
        wolf.attackTimer = CFG.wolfAttackCooldown;
        player.health = Math.max(0, player.health - CFG.wolfDamage);
        player.hurtFlash = 1;
        onEvent({ type: 'bitten', x: player.x, y: player.y, damage: CFG.wolfDamage });
      }
    } else {
      wolf.state = 'prowl';
      wolf.wanderTimer -= dt;
      if (wolf.wanderTimer <= 0) {
        wolf.wanderTimer = 2 + Math.random() * 3;
        wolf.wanderAngle = Math.random() * Math.PI * 2;
      }
      wolf.x += Math.cos(wolf.wanderAngle) * speed * 0.35 * dt;
      wolf.y += Math.sin(wolf.wanderAngle) * speed * 0.35 * dt;
      wolf.angle = wolf.wanderAngle;
      if (dist > 900) wolf.dead = true; // lost the scent entirely
    }

    // Knockback from an axe hit decays fast.
    wolf.x += wolf.knockX * dt;
    wolf.y += wolf.knockY * dt;
    wolf.knockX *= 0.86;
    wolf.knockY *= 0.86;
    wolf.x = Math.max(20, Math.min(world.width - 20, wolf.x));
    wolf.y = Math.max(20, Math.min(world.height - 20, wolf.y));

    if (wolf.health <= 0) {
      wolf.dead = true;
      onEvent({ type: 'wolfSlain', x: wolf.x, y: wolf.y });
    }
  }
  return wolves.filter((w) => !w.dead);
}

// A spawn point at the edge of the player's view, never inside the pond.
export function spawnPointNear(player, world, rng) {
  for (let tries = 0; tries < 12; tries++) {
    const angle = rng.range(0, Math.PI * 2);
    const dist = rng.range(520, 640);
    const x = player.x + Math.cos(angle) * dist;
    const y = player.y + Math.sin(angle) * dist;
    if (x < 30 || y < 30 || x > world.width - 30 || y > world.height - 30) continue;
    if (world.pond && Math.hypot(x - world.pond.x, y - world.pond.y) < 220) continue;
    return { x, y };
  }
  return { x: player.x + 560, y: player.y };
}
