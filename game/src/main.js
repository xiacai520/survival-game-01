// Emberwild — the game itself. Owns the loop, the clock, the camera, the HUD,
// and every rule that ties the modules together: gathering feeds crafting,
// crafting answers the night, and the night sends the wolves.
import { CFG } from './config.js';
import { makeRng } from './random.js';
import { generateWorld } from './world.js';
import { Input } from './input.js';
import { createPlayer, movePlayer, swingAxe, drainHunger, eatFood, addToInventory } from './player.js';
import { createWolf, updateWolves, spawnPointNear } from './enemies.js';
import { createStructures, craftItem, placeStructure, cookMeat, sleepInShelter, nearestStructure } from './crafting.js';
import { drawWorld } from './render.js';
import { SoundBank } from './audio.js';
import { readShotParams, applyShot } from './shots.js';

const DAY_SECONDS = CFG.dayLength;
const DAYLIGHT_END = DAY_SECONDS * CFG.dayFraction;

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.input = new Input(canvas);
    this.sounds = new SoundBank();
    this.rng = makeRng('emberwild-1');
    this.time = 0;
    this.screen = 'title';
    this.started = false;
    this.reset('emberwild-1');
    this.toasts = [];
    this.rainDrops = [];
    for (let i = 0; i < 90; i++) {
      this.rainDrops.push({ x: Math.random() * 1320, y: Math.random() * 830, speed: 620 + Math.random() * 260 });
    }
    this.bindHud();
    const { shot, seed } = readShotParams();
    if (shot) {
      this.reset(seed);
      applyShot(this, shot);
      this.refreshHud();
    }
  }

  reset(seedText) {
    this.rng = makeRng(seedText);
    this.world = generateWorld(seedText, this.rng);
    this.player = createPlayer(this.world.width / 2, this.world.height / 2);
    this.structures = createStructures();
    this.wolves = [];
    this.particles = [];
    this.day = 1;
    this.clock = DAY_SECONDS * 0.22;
    this.score = 0;
    this.gathered = 0;
    this.wolvesSlain = 0;
    this.crafted = 0;
    this.cooked = 0;
    this.raining = false;
    this.rainTimer = 8 + this.rng.range(0, 20);
    this.rainDuration = 0;
    this.wolfSpawnTimer = 20;
    this.camera = { x: 0, y: 0 };
    this.endReason = '';
    this.endStats = null;
    this.screen = 'title';
    this.started = false;
    this.updateCamera(0);
  }

  isNight() {
    return this.clock >= DAYLIGHT_END;
  }

  // 0 in full daylight, 1 in full night, easing across the twilights.
  nightFactor() {
    const t = this.clock;
    const fade = 8;
    if (t < DAYLIGHT_END - fade) return 0;
    if (t < DAYLIGHT_END + fade) return (t - (DAYLIGHT_END - fade)) / (fade * 2);
    if (t < DAY_SECONDS - fade) return 1;
    return 1 - (t - (DAY_SECONDS - fade)) / fade;
  }

  skipToDawn() {
    this.day += 1;
    this.clock = 0;
    this.score += CFG.scorePerDay;
    this.toast(`Day ${this.day} — dawn breaks over Emberwild.`);
    this.sounds.dawn();
  }

  start() {
    this.screen = 'playing';
    this.started = true;
    this.sounds.ensure();
    this.hideOverlay('title-screen');
  }

  endGame(reason) {
    if (this.screen === 'over') return;
    this.screen = 'over';
    this.endReason = reason;
    this.endStats = {
      days: this.day,
      score: this.score,
      gathered: this.gathered,
      wolvesSlain: this.wolvesSlain,
      crafted: this.crafted,
    };
    this.sounds.gameOver();
    this.showGameOver();
  }

  // --- Events from the world: one funnel for sounds, particles and score. ---
  onEvent(event) {
    const player = this.player;
    if (event.type === 'chop') {
      this.sounds.chop();
      this.burst(event.x, event.y, '#c9a25e', 5);
    } else if (event.type === 'gather') {
      this.score += CFG.scorePerGather;
      this.gathered += 1;
      this.sounds.gather();
      this.burst(event.x, event.y, '#ffd23e', 10);
      const label = Object.entries(event.gains).map(([k, v]) => `+${v} ${k}`).join(', ');
      this.toast(label);
    } else if (event.type === 'hitWolf') {
      this.sounds.hit();
      this.burst(event.x, event.y, '#e05252', 8);
    } else if (event.type === 'bitten') {
      this.sounds.hurt();
      this.burst(event.x, event.y, '#ff6a5e', 10);
      this.toast(`A wolf bit you! (-${event.damage} health)`);
      if (player.health <= 0) this.endGame('A wolf brought you down in the dark.');
    } else if (event.type === 'wolfSlain') {
      this.score += CFG.scorePerWolf;
      this.wolvesSlain += 1;
      this.sounds.wolfDie();
      addToInventory(player, { meat: CFG.meatPerWolf });
      this.burst(event.x, event.y, '#8a8a96', 14);
      this.toast(`Wolf slain! +${CFG.meatPerWolf} raw meat, +${CFG.scorePerWolf} score.`);
    } else if (event.type === 'crafted') {
      this.score += CFG.scorePerCraft;
      this.crafted += 1;
      this.sounds.craft();
      this.toast(`${CFG.recipes[event.recipe].name} crafted! (+${CFG.scorePerCraft} score)`);
    } else if (event.type === 'built') {
      this.score += CFG.scorePerCraft;
      this.crafted += 1;
      this.sounds.craft();
      this.burst(event.x, event.y, '#ffd23e', 12);
      this.toast(`${CFG.recipes[event.recipe].name} built! (+${CFG.scorePerCraft} score)`);
    } else if (event.type === 'cooked') {
      this.score += CFG.scorePerCook;
      this.cooked += 1;
      this.sounds.cook();
      this.toast('Cooked meat ready. Press 4 to eat it (+42 hunger).');
    } else if (event.type === 'slept') {
      this.toast('You slept through the night. Dawn breaks.');
    }
  }

  burst(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      const angle = this.rng.range(0, Math.PI * 2);
      const speed = this.rng.range(30, 130);
      this.particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.5, maxLife: 0.5,
        size: this.rng.range(2, 4.5),
        color,
      });
    }
  }

  // --- The loop ---
  frame(now) {
    const dt = Math.min(0.05, (now - (this.lastNow ?? now)) / 1000 || 0.016);
    this.lastNow = now;
    this.time += dt;
    if (this.screen === 'playing') this.update(dt);
    this.updateCamera(dt);
    drawWorld(this.ctx, this, { width: this.canvas.width, height: this.canvas.height });
    this.refreshHud();
    requestAnimationFrame((t) => this.frame(t));
  }

  update(dt) {
    const player = this.player;
    player.swingTimer = Math.max(0, player.swingTimer - dt);
    player.hurtFlash = Math.max(0, player.hurtFlash - dt * 2);

    // The clock: a day passes, dawn pays the survivor for surviving.
    const wasNight = this.isNight();
    this.clock += dt;
    if (this.clock >= DAY_SECONDS) {
      this.clock -= DAY_SECONDS;
      this.day += 1;
      this.score += CFG.scorePerDay;
      this.toast(`Day ${this.day} — you survived the night. (+${CFG.scorePerDay})`);
      this.sounds.dawn();
    }
    if (!wasNight && this.isNight()) {
      this.toast('Night falls. Wolves hunt in the dark — stay near your fire.');
    }

    // Weather.
    this.rainTimer -= dt;
    if (!this.raining && this.rainTimer <= 0) {
      this.raining = true;
      this.rainDuration = this.rng.range(CFG.rainMinDuration, CFG.rainMaxDuration);
    } else if (this.raining) {
      this.rainDuration -= dt;
      if (this.rainDuration <= 0) {
        this.raining = false;
        this.rainTimer = 40 + this.rng.range(0, 60);
      }
    }

    // Wolves arrive on a timer, more often after dark.
    this.wolfSpawnTimer -= dt;
    if (this.wolfSpawnTimer <= 0 && this.wolves.length < 6) {
      this.wolfSpawnTimer = this.isNight() ? CFG.wolfSpawnIntervalNight : CFG.wolfSpawnIntervalDay;
      const spot = spawnPointNear(player, this.world, this.rng);
      this.wolves.push(createWolf(spot.x, spot.y));
    }

    movePlayer(player, this.input, dt, this.world);
    drainHunger(player, dt, this.raining);
    if (player.health <= 0) {
      this.endGame(player.hunger <= 0 ? 'Hunger took you in the end.' : 'Your wounds caught up with you.');
      return;
    }
    // Warmth of the campfire mends the survivor.
    const fire = nearestStructure(this.structures, player.x, player.y, CFG.fireWarmRadius, 'campfire');
    if (fire) {
      player.health = Math.min(CFG.maxHealth, player.health + CFG.fireHealPerSec * dt);
    }

    // Mouse: face the click and swing.
    for (const click of this.input.takeClicks()) {
      const wx = click.x + this.camera.x;
      const wy = click.y + this.camera.y;
      player.angle = Math.atan2(wy - player.y, wx - player.x);
      swingAxe(player, this.world, this.wolves, (e) => this.onEvent(e));
    }
    if (this.input.mouseDown && player.swingTimer <= 0) {
      const wx = this.input.mouseScreen.x + this.camera.x;
      const wy = this.input.mouseScreen.y + this.camera.y;
      player.angle = Math.atan2(wy - player.y, wx - player.x);
      swingAxe(player, this.world, this.wolves, (e) => this.onEvent(e));
    }

    // Keys: eat, interact, craft shortcuts.
    for (const key of this.input.takeAnyKeys()) {
      if (key === '1' && eatFood(player, 'berry')) this.toast('Ate berries. (+12 hunger)');
      if (key === '2' && eatFood(player, 'mushroom')) this.toast('Ate a mushroom. (+9 hunger)');
      if (key === '3' && eatFood(player, 'meat')) this.toast('Ate raw meat. (+14 hunger)');
      if (key === '4' && eatFood(player, 'cookedMeat')) this.toast('Ate cooked meat. (+42 hunger)');
      if (key === 'e') this.interact();
      if (key === 'q') this.craft('campfire');
      if (key === 'r' && this.screen === 'over') this.restart();
    }

    this.wolves = updateWolves(this.wolves, player, this.world, dt, this.isNight(), (e) => this.onEvent(e));
    if (player.health <= 0 && this.screen === 'playing') {
      this.endGame('A wolf brought you down in the dark.');
      return;
    }

    // Particles drift and fade.
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.92;
      p.vy *= 0.92;
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
  }

  interact() {
    const player = this.player;
    const fire = nearestStructure(this.structures, player.x, player.y, 110, 'campfire');
    const shelter = nearestStructure(this.structures, player.x, player.y, 110, 'shelter');
    if (fire && (player.inventory.meat || 0) > 0) {
      const result = cookMeat(player, this.structures, (e) => this.onEvent(e));
      this.toast(result.reason);
      return;
    }
    if (shelter && this.isNight()) {
      const result = sleepInShelter(player, this.structures, this, (e) => this.onEvent(e));
      this.toast(result.reason);
      return;
    }
    if (fire) this.toast('Campfire lit. Warmth heals you — bring raw meat to cook (E).');
    else if (shelter) this.toast('Shelter built. Sleep here at night (E).');
    else this.toast('Nothing to use here. Gather wood and stone, then craft (Q for campfire).');
  }

  craft(recipeId) {
    if (recipeId === 'campfire' || recipeId === 'shelter') {
      const result = placeStructure(this.player, this.structures, recipeId, (e) => this.onEvent(e));
      if (!result.ok) this.toast(result.reason);
      return;
    }
    const result = craftItem(this.player, recipeId, (e) => this.onEvent(e));
    if (!result.ok) this.toast(result.reason);
  }

  restart() {
    this.reset('emberwild-1');
    this.hideOverlay('gameover-screen');
    this.start();
    this.toast('A new run begins. Gather before nightfall.');
  }

  updateCamera() {
    const viewW = this.canvas.width;
    const viewH = this.canvas.height;
    const tx = this.player.x - viewW / 2;
    const ty = this.player.y - viewH / 2;
    this.camera.x = Math.max(0, Math.min(this.world.width - viewW, tx));
    this.camera.y = Math.max(0, Math.min(this.world.height - viewH, ty));
  }

  // --- HUD ---
  $(id) {
    return document.getElementById(id);
  }

  bindHud() {
    this.$('start-button').addEventListener('click', () => this.start());
    this.$('restart-button').addEventListener('click', () => this.restart());
    for (const button of document.querySelectorAll('[data-recipe]')) {
      button.addEventListener('click', () => {
        if (this.screen === 'playing') this.craft(button.dataset.recipe);
      });
    }
    for (const slot of document.querySelectorAll('[data-eat]')) {
      slot.addEventListener('click', () => {
        if (this.screen !== 'playing') return;
        const kind = slot.dataset.eat;
        if (eatFood(this.player, kind)) this.toast(`Ate ${kind}.`);
      });
    }
    window.addEventListener('keydown', (e) => {
      if ((e.key === 'Enter' || e.key === ' ') && this.screen === 'title') this.start();
      if ((e.key === 'r' || e.key === 'R') && this.screen === 'over') this.restart();
      if (e.key === 'Enter' && this.screen === 'over') this.restart();
    });
  }

  hideOverlay(id) {
    this.$(id).classList.add('hidden');
  }

  showGameOver() {
    const stats = this.endStats;
    this.$('gameover-title').textContent = 'The wild claims another';
    this.$('gameover-reason').textContent = this.endReason;
    this.$('gameover-stats').innerHTML =
      `<div><span>${stats.days}</span><label>days survived</label></div>` +
      `<div><span>${stats.score}</span><label>score</label></div>` +
      `<div><span>${stats.gathered}</span><label>gathered</label></div>` +
      `<div><span>${stats.wolvesSlain}</span><label>wolves slain</label></div>` +
      `<div><span>${stats.crafted}</span><label>things built</label></div>`;
    this.$('gameover-screen').classList.remove('hidden');
  }

  toast(message) {
    const box = this.$('toast');
    const line = document.createElement('div');
    line.className = 'toast-line';
    line.textContent = message;
    box.appendChild(line);
    while (box.children.length > 3) box.removeChild(box.firstChild);
    setTimeout(() => {
      if (line.parentNode) line.parentNode.removeChild(line);
    }, 4200);
  }

  refreshHud() {
    const player = this.player;
    this.$('health-fill').style.width = `${player.health}%`;
    this.$('health-text').textContent = `${Math.ceil(player.health)} / ${CFG.maxHealth}`;
    this.$('hunger-fill').style.width = `${player.hunger}%`;
    this.$('hunger-text').textContent = `${Math.ceil(player.hunger)} / ${CFG.maxHunger}`;
    this.$('day-label').textContent = `Day ${this.day}`;
    const minutes = Math.floor((this.clock / DAY_SECONDS) * 24 * 60);
    const hh = String(Math.floor(minutes / 60)).padStart(2, '0');
    const mm = String(minutes % 60).padStart(2, '0');
    this.$('clock-label').textContent = `${this.isNight() ? 'Night' : 'Day'} ${hh}:${mm}${this.raining ? ' · rain' : ''}`;
    this.$('score-label').textContent = `Score ${this.score}`;
    const inv = player.inventory;
    this.$('inv-wood').textContent = inv.wood;
    this.$('inv-stone').textContent = inv.stone;
    this.$('inv-berry').textContent = inv.berry;
    this.$('inv-mushroom').textContent = inv.mushroom;
    this.$('inv-meat').textContent = inv.meat;
    this.$('inv-cooked').textContent = inv.cookedMeat;
    this.$('axe-badge').classList.toggle('hidden', !player.hasAxe);
    this.$('torch-badge').textContent = player.torches > 0 ? `Torch x${player.torches}` : '';
    for (const button of document.querySelectorAll('[data-recipe]')) {
      const recipe = CFG.recipes[button.dataset.recipe];
      const afford = Object.entries(recipe.cost).every(([k, v]) => (inv[k] || 0) >= v);
      button.classList.toggle('affordable', afford);
      button.querySelector('.cost').textContent = Object.entries(recipe.cost)
        .map(([k, v]) => `${v} ${k}`).join(' + ');
    }
    // Context prompt: what E does right here.
    const fire = nearestStructure(this.structures, player.x, player.y, 110, 'campfire');
    const shelter = nearestStructure(this.structures, player.x, player.y, 110, 'shelter');
    let prompt = '';
    if (this.screen === 'playing') {
      if (fire && (inv.meat || 0) > 0) prompt = 'E — Cook meat at the campfire';
      else if (shelter && this.isNight()) prompt = 'E — Sleep in the shelter until dawn';
      else if (fire) prompt = 'Near campfire — warmth heals you';
      else if (shelter) prompt = 'Near shelter — sleep here at night (E)';
    }
    this.$('context-prompt').textContent = prompt;
  }
}

const canvas = document.getElementById('game-canvas');
const game = new Game(canvas);
window.__game = game;
requestAnimationFrame((t) => game.frame(t));
