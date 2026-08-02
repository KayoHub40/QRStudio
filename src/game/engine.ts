import {
  GameData, Player, Camera, Enemy, Pickup,
} from './types';
import {
  PLAYER_SPEED, PLAYER_DASH_SPEED, PLAYER_DASH_DURATION,
  PLAYER_DASH_COOLDOWN, PLAYER_ATTACK_RANGE, PLAYER_ATTACK_DAMAGE,
  PLAYER_ATTACK_COOLDOWN, PLAYER_INVINCIBLE_TIME, PLAYER_MAX_HP,
} from './constants';
import { generateDungeon, getPlayerStart, isWall, getTile, revealAround } from './dungeon';
import { burstParticles, sparkParticles, textParticle, trailParticle, updateParticles } from './particles';
import * as Audio from './audio';

export function createPlayer(x: number, y: number): Player {
  return {
    x, y, w: 16, h: 16, vx: 0, vy: 0,
    hp: PLAYER_MAX_HP, maxHp: PLAYER_MAX_HP,
    attackCooldown: PLAYER_ATTACK_COOLDOWN,
    attackTimer: 0,
    facing: { x: 0, y: 1 },
    invincibleTimer: 0,
    dashCooldown: PLAYER_DASH_COOLDOWN,
    dashTimer: 0,
    isDashing: false,
    dashVx: 0, dashVy: 0,
    animFrame: 0, animTimer: 0,
    swingAngle: 0,
    isAttacking: false,
    attackAnimTimer: 0,
    combo: 0, comboTimer: 0,
  };
}

export function createGameData(): GameData {
  const dungeon = generateDungeon(1);
  const start = getPlayerStart(dungeon);
  const player = createPlayer(start.x, start.y);

  // Flatten enemies and pickups
  const enemies: Enemy[] = [];
  const pickups: Pickup[] = [];
  for (const room of dungeon.rooms) {
    enemies.push(...room.enemies);
    pickups.push(...room.pickups);
  }

  revealAround(dungeon, player.x, player.y, 7);

  return {
    state: 'start',
    player,
    enemies,
    projectiles: [],
    pickups,
    particles: [],
    dungeon,
    camera: {
      x: player.x, y: player.y,
      shakeX: 0, shakeY: 0,
      shakeIntensity: 0, shakeDuration: 0, shakeTimer: 0,
      zoom: 1, targetZoom: 1,
    },
    score: 0,
    coins: 0,
    keys: 0,
    floor: 1,
    killCount: 0,
    time: 0,
    input: {
      left: false, right: false, up: false, down: false,
      attack: false, dash: false,
      touchMove: null, touchAttack: false,
    },
    combo: 0,
    comboTimer: 0,
    screenFlash: 0,
    slowMotion: 1,
    slowMotionTimer: 0,
  };
}

export function resetGame(game: GameData): void {
  const dungeon = generateDungeon(1);
  const start = getPlayerStart(dungeon);
  const player = createPlayer(start.x, start.y);

  const enemies: Enemy[] = [];
  const pickups: Pickup[] = [];
  for (const room of dungeon.rooms) {
    enemies.push(...room.enemies);
    pickups.push(...room.pickups);
  }

  revealAround(dungeon, player.x, player.y, 7);

  game.state = 'playing';
  game.player = player;
  game.enemies = enemies;
  game.projectiles = [];
  game.pickups = pickups;
  game.particles = [];
  game.dungeon = dungeon;
  game.camera.x = player.x;
  game.camera.y = player.y;
  game.camera.shakeIntensity = 0;
  game.score = 0;
  game.coins = 0;
  game.keys = 0;
  game.floor = 1;
  game.killCount = 0;
  game.time = 0;
  game.combo = 0;
  game.comboTimer = 0;
  game.screenFlash = 0;
  game.slowMotion = 1;
  game.slowMotionTimer = 0;
}

function nextFloor(game: GameData): void {
  game.floor++;
  const dungeon = generateDungeon(game.floor);
  const start = getPlayerStart(dungeon);

  const enemies: Enemy[] = [];
  const pickups: Pickup[] = [];
  for (const room of dungeon.rooms) {
    enemies.push(...room.enemies);
    pickups.push(...room.pickups);
  }

  game.dungeon = dungeon;
  game.player.x = start.x;
  game.player.y = start.y;
  game.enemies = enemies;
  game.projectiles = [];
  game.pickups = pickups;
  game.particles = [];
  game.camera.x = start.x;
  game.camera.y = start.y;
  game.score += 500 * game.floor;

  revealAround(dungeon, start.x, start.y, 7);
  Audio.playStairs();
  shakeCamera(game.camera, 8, 0.3);
}

export function shakeCamera(cam: Camera, intensity: number, duration: number): void {
  cam.shakeIntensity = Math.max(cam.shakeIntensity, intensity);
  cam.shakeDuration = Math.max(cam.shakeDuration, duration);
  cam.shakeTimer = 0;
}

function collides(a: { x: number; y: number; w: number; h: number },
  b: { x: number; y: number; w: number; h: number }): boolean {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const dist = Math.sqrt(dx * dx + dy * dy);
  return dist < (a.w + b.w) / 2;
}

function dist(a: { x: number; y: number }, b: { x: number; y: number }): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
}

function normalize(x: number, y: number): { x: number; y: number } {
  const len = Math.sqrt(x * x + y * y);
  if (len === 0) return { x: 0, y: 0 };
  return { x: x / len, y: y / len };
}

function tryMove(game: GameData, entity: { x: number; y: number; w: number; h: number }, dx: number, dy: number): void {
  const hw = entity.w / 2 - 1;
  const hh = entity.h / 2 - 1;

  // Try X
  const nx = entity.x + dx;
  if (!isWall(game.dungeon, nx - hw, entity.y - hh) &&
    !isWall(game.dungeon, nx + hw, entity.y - hh) &&
    !isWall(game.dungeon, nx - hw, entity.y + hh) &&
    !isWall(game.dungeon, nx + hw, entity.y + hh)) {
    entity.x = nx;
  }

  // Try Y
  const ny = entity.y + dy;
  if (!isWall(game.dungeon, entity.x - hw, ny - hh) &&
    !isWall(game.dungeon, entity.x + hw, ny - hh) &&
    !isWall(game.dungeon, entity.x - hw, ny + hh) &&
    !isWall(game.dungeon, entity.x + hw, ny + hh)) {
    entity.y = ny;
  }
}

function updatePlayer(game: GameData, dt: number): void {
  const p = game.player;
  const input = game.input;

  // Movement direction
  let mx = 0, my = 0;
  if (input.touchMove) {
    mx = input.touchMove.x;
    my = input.touchMove.y;
  } else {
    if (input.left) mx -= 1;
    if (input.right) mx += 1;
    if (input.up) my -= 1;
    if (input.down) my += 1;
  }

  const mNorm = normalize(mx, my);
  mx = mNorm.x;
  my = mNorm.y;

  // Update facing
  if (mx !== 0 || my !== 0) {
    p.facing = { x: mx, y: my };
  }

  // Dash
  if (p.dashTimer > 0) {
    p.dashTimer -= dt;
    if (p.dashTimer <= 0) {
      p.isDashing = false;
    }
  }

  p.dashCooldown = Math.max(0, p.dashCooldown - dt);

  if ((input.dash) && p.dashCooldown <= 0 && (mx !== 0 || my !== 0) && !p.isDashing) {
    p.isDashing = true;
    p.dashTimer = PLAYER_DASH_DURATION;
    p.dashCooldown = PLAYER_DASH_COOLDOWN;
    p.dashVx = mx * PLAYER_DASH_SPEED;
    p.dashVy = my * PLAYER_DASH_SPEED;
    p.invincibleTimer = Math.max(p.invincibleTimer, PLAYER_DASH_DURATION);
    Audio.playDash();
    // Dash particles
    for (let i = 0; i < 5; i++) {
      game.particles.push(trailParticle(p.x, p.y, '#5dade2'));
    }
    input.dash = false;
  }

  // Apply movement
  if (p.isDashing) {
    tryMove(game, p, p.dashVx * dt, p.dashVy * dt);
    // Trail
    if (Math.random() < 0.5) {
      game.particles.push(trailParticle(p.x, p.y, '#5dade2'));
    }
  } else {
    const speed = PLAYER_SPEED;
    tryMove(game, p, mx * speed * dt, my * speed * dt);
  }

  // Animation
  if (mx !== 0 || my !== 0) {
    p.animTimer += dt;
    if (p.animTimer > 0.12) {
      p.animTimer = 0;
      p.animFrame = (p.animFrame + 1) % 4;
    }
  } else {
    p.animFrame = 0;
    p.animTimer = 0;
  }

  // Attack
  p.attackTimer = Math.max(0, p.attackTimer - dt);

  if ((input.attack || input.touchAttack) && p.attackTimer <= 0 && !p.isDashing) {
    p.isAttacking = true;
    p.attackAnimTimer = 0.2;
    p.attackTimer = PLAYER_ATTACK_COOLDOWN;
    p.swingAngle = Math.atan2(p.facing.y, p.facing.x);

    Audio.playSlash();

    // Sword swing particles
    for (let i = 0; i < 4; i++) {
      const angle = p.swingAngle + (Math.random() - 0.5) * 1.2;
      const sx = p.x + Math.cos(angle) * PLAYER_ATTACK_RANGE;
      const sy = p.y + Math.sin(angle) * PLAYER_ATTACK_RANGE;
      game.particles.push(...sparkParticles(sx, sy, 2, '#ffd700'));
    }

    // Hit enemies
    let hitAny = false;
    for (const enemy of game.enemies) {
      if (enemy.isDead) continue;
      const ex = enemy.x - p.x;
      const ey = enemy.y - p.y;
      const eDist = Math.sqrt(ex * ex + ey * ey);
      if (eDist > PLAYER_ATTACK_RANGE + enemy.w / 2 + 8) continue;

      // Angle check
      const eAngle = Math.atan2(ey, ex);
      let angleDiff = eAngle - p.swingAngle;
      while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
      while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
      if (Math.abs(angleDiff) < Math.PI * 0.6) {
        damageEnemy(game, enemy, PLAYER_ATTACK_DAMAGE);
        hitAny = true;
      }
    }

    if (hitAny) {
      game.combo++;
      game.comboTimer = 2;
      if (game.combo > 1) {
        Audio.playCombo();
        game.particles.push(textParticle(p.x, p.y - 20, `${game.combo}x COMBO!`, '#ffd700', 16));
        game.score += game.combo * 10;
      }
      shakeCamera(game.camera, 4, 0.1);
      game.slowMotion = 0.3;
      game.slowMotionTimer = 0.05;
    }

    input.attack = false;
    input.touchAttack = false;
  }

  if (p.attackAnimTimer > 0) {
    p.attackAnimTimer -= dt;
    if (p.attackAnimTimer <= 0) {
      p.isAttacking = false;
    }
  }

  // Invincibility
  p.invincibleTimer = Math.max(0, p.invincibleTimer - dt);

  // Combo decay
  if (game.comboTimer > 0) {
    game.comboTimer -= dt;
    if (game.comboTimer <= 0) {
      game.combo = 0;
    }
  }

  // Reveal dungeon
  revealAround(game.dungeon, p.x, p.y, 7);

  // Check stairs
  const tile = getTile(game.dungeon, p.x, p.y);
  if (tile && tile.type === 'stairs') {
    nextFloor(game);
  }
}

function damageEnemy(game: GameData, enemy: Enemy, damage: number): void {
  enemy.hp -= damage;
  enemy.hitFlashTimer = 0.15;
  enemy.stunTimer = 0.2;

  // Knockback
  const dx = enemy.x - game.player.x;
  const dy = enemy.y - game.player.y;
  const n = normalize(dx, dy);
  enemy.vx = n.x * 200;
  enemy.vy = n.y * 200;

  Audio.playHit();
  game.particles.push(...burstParticles(enemy.x, enemy.y, 6, enemy.hitFlashTimer > 0 ? '#fff' : '#ff4444', 80, 3, 0.3));

  if (enemy.hp <= 0) {
    killEnemy(game, enemy);
  }
}

function killEnemy(game: GameData, enemy: Enemy): void {
  enemy.isDead = true;
  enemy.deathTimer = 0.5;
  game.killCount++;

  const baseScore = enemy.type === 'boss' ? 500 : enemy.type === 'wizard' ? 100 : 50;
  const score = baseScore * (1 + game.combo * 0.2);
  game.score += Math.floor(score);

  Audio.playEnemyDeath();
  shakeCamera(game.camera, enemy.type === 'boss' ? 12 : 6, 0.2);
  game.screenFlash = 0.1;

  // Death particles
  const color = enemy.type === 'skeleton' ? '#d5d0c8' :
    enemy.type === 'slime' ? '#27ae60' :
      enemy.type === 'bat' ? '#8b4c8b' :
        enemy.type === 'wizard' ? '#9b59b6' : '#e74c3c';

  game.particles.push(...burstParticles(enemy.x, enemy.y, 15, color, 150, 4, 0.6));
  game.particles.push(...sparkParticles(enemy.x, enemy.y, 8, '#ffd700'));
  game.particles.push(textParticle(enemy.x, enemy.y - 10, `+${Math.floor(score)}`, '#ffd700'));

  // Drop coin
  if (Math.random() < 0.6) {
    game.pickups.push({
      x: enemy.x, y: enemy.y, w: 12, h: 12, vx: (Math.random() - 0.5) * 80, vy: (Math.random() - 0.5) * 80,
      type: 'coin', value: enemy.type === 'boss' ? 10 : Math.ceil(Math.random() * 3),
      bobTimer: 0, collected: false, magnetTimer: 0,
    });
  }

  // Sometimes drop health
  if (Math.random() < 0.2 && game.player.hp < game.player.maxHp) {
    game.pickups.push({
      x: enemy.x + (Math.random() - 0.5) * 10, y: enemy.y + (Math.random() - 0.5) * 10,
      w: 12, h: 12, vx: (Math.random() - 0.5) * 50, vy: (Math.random() - 0.5) * 50,
      type: 'health', value: 1,
      bobTimer: 0, collected: false, magnetTimer: 0,
    });
  }
}

function updateEnemies(game: GameData, dt: number): void {
  for (const e of game.enemies) {
    if (e.isDead) {
      e.deathTimer -= dt;
      continue;
    }

    e.hitFlashTimer = Math.max(0, e.hitFlashTimer - dt);
    e.stunTimer = Math.max(0, e.stunTimer - dt);
    e.attackTimer = Math.max(0, e.attackTimer - dt);
    e.animTimer += dt;
    if (e.animTimer > 0.2) {
      e.animTimer = 0;
      e.animFrame = (e.animFrame + 1) % 4;
    }

    // Apply velocity (knockback)
    if (Math.abs(e.vx) > 1 || Math.abs(e.vy) > 1) {
      tryMove(game, e, e.vx * dt, e.vy * dt);
      e.vx *= 0.85;
      e.vy *= 0.85;
    }

    if (e.stunTimer > 0) continue;

    const d = dist(e, game.player);

    switch (e.ai) {
      case 'chase': {
        if (d < 300) {
          const n = normalize(game.player.x - e.x, game.player.y - e.y);
          tryMove(game, e, n.x * e.speed * dt, n.y * e.speed * dt);

          if (d < e.attackRange && e.attackTimer <= 0) {
            attackPlayer(game, e);
          }
        }
        break;
      }
      case 'patrol': {
        e.patrolAngle += dt * 0.5;
        if (d < 200) {
          const n = normalize(game.player.x - e.x, game.player.y - e.y);
          tryMove(game, e, n.x * e.speed * dt, n.y * e.speed * dt);
          if (d < e.attackRange && e.attackTimer <= 0) {
            attackPlayer(game, e);
          }
        } else {
          tryMove(game, e,
            Math.cos(e.patrolAngle) * e.speed * 0.5 * dt,
            Math.sin(e.patrolAngle) * e.speed * 0.5 * dt);
        }
        break;
      }
      case 'ranged': {
        if (d < 250) {
          if (d < 100) {
            // Move away
            const n = normalize(e.x - game.player.x, e.y - game.player.y);
            tryMove(game, e, n.x * e.speed * dt, n.y * e.speed * dt);
          }
          e.shootTimer -= dt;
          if (e.shootTimer <= 0) {
            shootProjectile(game, e);
            e.shootTimer = e.attackCooldown;
          }
        }
        break;
      }
    }
  }

  // Remove fully dead enemies
  game.enemies = game.enemies.filter(e => !e.isDead || e.deathTimer > 0);
}

function attackPlayer(game: GameData, enemy: Enemy): void {
  const p = game.player;
  if (p.invincibleTimer > 0) return;

  enemy.attackTimer = enemy.attackCooldown;
  p.hp--;
  p.invincibleTimer = PLAYER_INVINCIBLE_TIME;

  Audio.playHurt();
  shakeCamera(game.camera, 8, 0.2);
  game.screenFlash = 0.15;
  game.particles.push(...burstParticles(p.x, p.y, 8, '#e74c3c', 100, 3, 0.4));
  game.particles.push(textParticle(p.x, p.y - 20, '-1 HP', '#e74c3c', 14));
  game.combo = 0;
  game.comboTimer = 0;

  // Knockback player
  const n = normalize(p.x - enemy.x, p.y - enemy.y);
  tryMove(game, p, n.x * 40, n.y * 40);

  if (p.hp <= 0) {
    gameOver(game);
  }
}

function shootProjectile(game: GameData, enemy: Enemy): void {
  const n = normalize(game.player.x - enemy.x, game.player.y - enemy.y);
  const speed = 150;
  game.projectiles.push({
    x: enemy.x, y: enemy.y, w: 6, h: 6,
    vx: n.x * speed, vy: n.y * speed,
    fromEnemy: true,
    damage: 1,
    lifetime: 3,
    color: '#9b59b6',
  });
}

function updateProjectiles(game: GameData, dt: number): void {
  for (const proj of game.projectiles) {
    proj.x += proj.vx * dt;
    proj.y += proj.vy * dt;
    proj.lifetime -= dt;

    // Trail
    if (Math.random() < 0.5) {
      game.particles.push(trailParticle(proj.x, proj.y, proj.color, 3));
    }

    // Check wall collision
    if (isWall(game.dungeon, proj.x, proj.y)) {
      proj.lifetime = 0;
      game.particles.push(...sparkParticles(proj.x, proj.y, 4, proj.color));
    }

    // Check player collision
    if (proj.fromEnemy && collides(proj, game.player) && game.player.invincibleTimer <= 0) {
      proj.lifetime = 0;
      game.player.hp -= proj.damage;
      game.player.invincibleTimer = PLAYER_INVINCIBLE_TIME;
      Audio.playHurt();
      shakeCamera(game.camera, 6, 0.15);
      game.screenFlash = 0.1;
      game.particles.push(...burstParticles(game.player.x, game.player.y, 6, '#e74c3c'));
      game.particles.push(textParticle(game.player.x, game.player.y - 20, '-1 HP', '#e74c3c', 14));
      game.combo = 0;
      if (game.player.hp <= 0) {
        gameOver(game);
      }
    }
  }
  game.projectiles = game.projectiles.filter(p => p.lifetime > 0);
}

function updatePickups(game: GameData, dt: number): void {
  const p = game.player;
  for (const pickup of game.pickups) {
    if (pickup.collected) continue;

    pickup.bobTimer += dt * 3;

    // Apply velocity (for dropped items)
    if (Math.abs(pickup.vx) > 1 || Math.abs(pickup.vy) > 1) {
      pickup.x += pickup.vx * dt;
      pickup.y += pickup.vy * dt;
      pickup.vx *= 0.9;
      pickup.vy *= 0.9;
    }

    // Magnet effect
    const d = dist(pickup, p);
    if (d < 60) {
      const n = normalize(p.x - pickup.x, p.y - pickup.y);
      const magnetSpeed = 200 * (1 - d / 60);
      pickup.x += n.x * magnetSpeed * dt;
      pickup.y += n.y * magnetSpeed * dt;
    }

    if (d < 14) {
      pickup.collected = true;

      switch (pickup.type) {
        case 'health':
          p.hp = Math.min(p.maxHp, p.hp + pickup.value);
          Audio.playPickup();
          game.particles.push(textParticle(pickup.x, pickup.y - 10, `+${pickup.value} HP`, '#e74c3c'));
          game.particles.push(...burstParticles(pickup.x, pickup.y, 8, '#e74c3c', 60, 3, 0.3));
          break;
        case 'coin':
          game.coins += pickup.value;
          game.score += pickup.value * 10;
          Audio.playCoin();
          game.particles.push(textParticle(pickup.x, pickup.y - 10, `+${pickup.value * 10}`, '#ffd700'));
          game.particles.push(...sparkParticles(pickup.x, pickup.y, 5, '#ffd700'));
          break;
        case 'key':
          game.keys++;
          Audio.playPickup();
          game.particles.push(textParticle(pickup.x, pickup.y - 10, 'KEY!', '#e67e22'));
          break;
        case 'powerup':
          p.maxHp++;
          p.hp = p.maxHp;
          Audio.playPickup();
          game.particles.push(textParticle(pickup.x, pickup.y - 10, 'MAX HP UP!', '#3498db', 16));
          game.particles.push(...burstParticles(pickup.x, pickup.y, 12, '#3498db', 100, 4, 0.5));
          break;
      }
    }
  }
  game.pickups = game.pickups.filter(p => !p.collected);
}

function updateCamera(game: GameData, dt: number): void {
  const cam = game.camera;
  const p = game.player;

  // Smooth follow
  cam.x += (p.x - cam.x) * 8 * dt;
  cam.y += (p.y - cam.y) * 8 * dt;

  // Shake
  if (cam.shakeIntensity > 0) {
    cam.shakeTimer += dt;
    const decay = 1 - cam.shakeTimer / cam.shakeDuration;
    if (decay <= 0) {
      cam.shakeIntensity = 0;
      cam.shakeX = 0;
      cam.shakeY = 0;
    } else {
      cam.shakeX = (Math.random() - 0.5) * 2 * cam.shakeIntensity * decay;
      cam.shakeY = (Math.random() - 0.5) * 2 * cam.shakeIntensity * decay;
    }
  }

  // Zoom
  cam.zoom += (cam.targetZoom - cam.zoom) * 4 * dt;
}

function gameOver(game: GameData): void {
  game.state = 'gameover';
  Audio.playDeath();
  shakeCamera(game.camera, 15, 0.5);
  game.screenFlash = 0.3;
  game.particles.push(...burstParticles(game.player.x, game.player.y, 30, '#e74c3c', 200, 5, 1));
  game.particles.push(...sparkParticles(game.player.x, game.player.y, 15, '#ffd700'));

  // Save high score
  saveHighScore(game);
}

export function saveHighScore(game: GameData): void {
  try {
    const scores = getHighScores();
    scores.push({
      score: game.score,
      floor: game.floor,
      kills: game.killCount,
      date: new Date().toLocaleDateString(),
    });
    scores.sort((a, b) => b.score - a.score);
    localStorage.setItem('dungeon-lite-scores', JSON.stringify(scores.slice(0, 10)));
  } catch {
    // localStorage not available
  }
}

export function getHighScores(): { score: number; floor: number; kills: number; date: string }[] {
  try {
    const data = localStorage.getItem('dungeon-lite-scores');
    if (data) return JSON.parse(data);
  } catch {
    // localStorage not available
  }
  return [];
}

export function updateGame(game: GameData, dt: number): void {
  if (game.state !== 'playing') {
    // Still update particles and time for visual effects
    game.particles = updateParticles(game.particles, dt);
    game.time += dt;
    // Slowly rotate camera on start screen
    if (game.state === 'start') {
      game.camera.x = game.player.x + Math.sin(game.time * 0.3) * 30;
      game.camera.y = game.player.y + Math.cos(game.time * 0.3) * 30;
    }
    return;
  }

  // Slow motion
  let effectiveDt = dt;
  if (game.slowMotionTimer > 0) {
    game.slowMotionTimer -= dt;
    effectiveDt = dt * game.slowMotion;
    if (game.slowMotionTimer <= 0) {
      game.slowMotion = 1;
    }
  }

  game.time += effectiveDt;
  game.screenFlash = Math.max(0, game.screenFlash - dt);

  updatePlayer(game, effectiveDt);
  updateEnemies(game, effectiveDt);
  updateProjectiles(game, effectiveDt);
  updatePickups(game, effectiveDt);
  updateCamera(game, dt); // Camera always smooth
  game.particles = updateParticles(game.particles, dt);

  // Ambient dust particles (sparse, for atmosphere)
  if (Math.random() < 0.03 && game.particles.length < 200) {
    const px = game.player.x + (Math.random() - 0.5) * 300;
    const py = game.player.y + (Math.random() - 0.5) * 300;
    if (!isWall(game.dungeon, px, py)) {
      game.particles.push(trailParticle(px, py, 'rgba(200,190,170,0.3)', 1.5));
    }
  }
}
