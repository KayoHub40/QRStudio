import { GameData, Enemy, Particle, Player, Pickup } from './types';
import { TILE_SIZE, COLORS } from './constants';

export function renderGame(
  ctx: CanvasRenderingContext2D,
  game: GameData,
  canvasW: number,
  canvasH: number
): void {
  const cam = game.camera;
  const zoom = cam.zoom;

  ctx.save();
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, canvasW, canvasH);

  // Screen flash
  if (game.screenFlash > 0) {
    ctx.fillStyle = `rgba(255,255,255,${game.screenFlash * 2})`;
    ctx.fillRect(0, 0, canvasW, canvasH);
  }

  // Camera transform
  const cx = canvasW / 2 - (cam.x + cam.shakeX) * zoom;
  const cy = canvasH / 2 - (cam.y + cam.shakeY) * zoom;
  ctx.translate(cx, cy);
  ctx.scale(zoom, zoom);

  // Determine visible area
  const viewL = cam.x - canvasW / 2 / zoom - TILE_SIZE;
  const viewR = cam.x + canvasW / 2 / zoom + TILE_SIZE;
  const viewT = cam.y - canvasH / 2 / zoom - TILE_SIZE;
  const viewB = cam.y + canvasH / 2 / zoom + TILE_SIZE;

  const tileL = Math.max(0, Math.floor(viewL / TILE_SIZE));
  const tileR = Math.min(game.dungeon.width - 1, Math.ceil(viewR / TILE_SIZE));
  const tileT = Math.max(0, Math.floor(viewT / TILE_SIZE));
  const tileB = Math.min(game.dungeon.height - 1, Math.ceil(viewB / TILE_SIZE));

  // Draw tiles
  for (let y = tileT; y <= tileB; y++) {
    for (let x = tileL; x <= tileR; x++) {
      const tile = game.dungeon.tiles[y][x];
      if (!tile.revealed) continue;

      const px = x * TILE_SIZE;
      const py = y * TILE_SIZE;

      // Distance-based dimming
      const tdx = (px + TILE_SIZE / 2) - game.player.x;
      const tdy = (py + TILE_SIZE / 2) - game.player.y;
      const tileDist = Math.sqrt(tdx * tdx + tdy * tdy);
      const dimFactor = Math.min(1, Math.max(0, (tileDist - 100) / 200));

      switch (tile.type) {
        case 'floor': {
          const shade = (tile.variant % 2 === 0) ? COLORS.floor1 : COLORS.floor2;
          ctx.fillStyle = shade;
          ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
          // Subtle grid lines
          ctx.strokeStyle = 'rgba(255,255,255,0.03)';
          ctx.lineWidth = 0.5;
          ctx.strokeRect(px, py, TILE_SIZE, TILE_SIZE);
          break;
        }
        case 'wall': {
          // Wall face
          ctx.fillStyle = COLORS.wall;
          ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
          // Wall top highlight
          ctx.fillStyle = COLORS.wallTop;
          ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE * 0.3);
          // Edge highlight
          ctx.fillStyle = COLORS.wallHighlight;
          ctx.fillRect(px, py, TILE_SIZE, 2);
          // Brick pattern
          if (tile.variant < 2) {
            ctx.fillStyle = 'rgba(0,0,0,0.15)';
            ctx.fillRect(px + TILE_SIZE / 2 - 0.5, py + TILE_SIZE * 0.3, 1, TILE_SIZE * 0.7);
            ctx.fillRect(px, py + TILE_SIZE * 0.6, TILE_SIZE, 1);
          }
          break;
        }
        case 'stairs': {
          ctx.fillStyle = COLORS.floor1;
          ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
          // Stair icon
          ctx.fillStyle = COLORS.stairs;
          const time = game.time * 2;
          const glow = 0.5 + Math.sin(time) * 0.3;
          ctx.globalAlpha = glow + 0.5;
          ctx.fillRect(px + 4, py + 4, TILE_SIZE - 8, TILE_SIZE - 8);
          ctx.fillStyle = '#fff';
          ctx.globalAlpha = glow * 0.5;
          // Arrow down
          ctx.beginPath();
          ctx.moveTo(px + TILE_SIZE / 2, py + TILE_SIZE - 8);
          ctx.lineTo(px + 8, py + TILE_SIZE / 2);
          ctx.lineTo(px + TILE_SIZE - 8, py + TILE_SIZE / 2);
          ctx.fill();
          ctx.globalAlpha = 1;
          break;
        }
        default:
          ctx.fillStyle = COLORS.floor1;
          ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
      }

      // Apply distance fog
      if (dimFactor > 0.05) {
        ctx.fillStyle = `rgba(10,10,15,${dimFactor * 0.6})`;
        ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
      }
    }
  }

  // Player torch light
  const lightRadius = 120 + Math.sin(game.time * 3) * 8;
  const lightGrad = ctx.createRadialGradient(
    game.player.x, game.player.y, 0,
    game.player.x, game.player.y, lightRadius
  );
  lightGrad.addColorStop(0, 'rgba(255,200,100,0.06)');
  lightGrad.addColorStop(0.5, 'rgba(255,180,80,0.03)');
  lightGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = lightGrad;
  ctx.fillRect(
    game.player.x - lightRadius, game.player.y - lightRadius,
    lightRadius * 2, lightRadius * 2
  );

  // Draw shadows under entities
  ctx.fillStyle = COLORS.shadow;
  for (const enemy of game.enemies) {
    if (enemy.isDead && enemy.deathTimer < 0.2) continue;
    drawShadow(ctx, enemy.x, enemy.y + enemy.h / 2, enemy.w * 0.7, 4);
  }
  drawShadow(ctx, game.player.x, game.player.y + game.player.h / 2, 14, 5);

  // Draw pickups
  for (const pickup of game.pickups) {
    if (pickup.collected) continue;
    drawPickup(ctx, pickup, game.time);
  }

  // Draw enemies
  for (const enemy of game.enemies) {
    if (enemy.isDead) {
      if (enemy.deathTimer > 0) {
        ctx.globalAlpha = enemy.deathTimer * 2;
        drawEnemy(ctx, enemy, game.time);
        ctx.globalAlpha = 1;
      }
      continue;
    }
    drawEnemy(ctx, enemy, game.time);
  }

  // Draw projectiles
  for (const proj of game.projectiles) {
    ctx.fillStyle = proj.color;
    ctx.beginPath();
    ctx.arc(proj.x, proj.y, proj.w / 2, 0, Math.PI * 2);
    ctx.fill();
    // Glow
    ctx.fillStyle = proj.color + '44';
    ctx.beginPath();
    ctx.arc(proj.x, proj.y, proj.w, 0, Math.PI * 2);
    ctx.fill();
  }

  // Draw player
  drawPlayer(ctx, game.player, game);

  // Draw particles
  drawParticles(ctx, game.particles);

  ctx.restore();

  // Draw vignette
  const vgGrad = ctx.createRadialGradient(canvasW / 2, canvasH / 2, canvasW * 0.3, canvasW / 2, canvasH / 2, canvasW * 0.7);
  vgGrad.addColorStop(0, 'rgba(0,0,0,0)');
  vgGrad.addColorStop(1, 'rgba(0,0,0,0.4)');
  ctx.fillStyle = vgGrad;
  ctx.fillRect(0, 0, canvasW, canvasH);

  // Draw HUD
  drawHUD(ctx, game, canvasW, canvasH);

  // Touch joystick visual
  if (game.input.touchMove) {
    const jx = 80;
    const jy = canvasH - 100;
    ctx.globalAlpha = 0.2;
    ctx.strokeStyle = '#5dade2';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(jx, jy, 40, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#5dade2';
    ctx.beginPath();
    ctx.arc(jx + game.input.touchMove.x * 30, jy + game.input.touchMove.y * 30, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

function drawShadow(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPlayer(ctx: CanvasRenderingContext2D, p: Player, game: GameData): void {
  ctx.save();
  ctx.translate(p.x, p.y);

  // Invincibility flash
  if (p.invincibleTimer > 0 && Math.floor(p.invincibleTimer * 10) % 2 === 0) {
    ctx.globalAlpha = 0.5;
  }

  // Dash effect
  if (p.isDashing) {
    ctx.globalAlpha = 0.7;
  }

  const bobY = Math.sin(p.animFrame * Math.PI * 0.5) * 2;

  // Body
  ctx.fillStyle = COLORS.playerOutline;
  ctx.fillRect(-9, -10 + bobY, 18, 20);
  ctx.fillStyle = COLORS.player;
  ctx.fillRect(-8, -9 + bobY, 16, 18);

  // Eyes
  const eyeOffX = p.facing.x * 2;
  const eyeOffY = p.facing.y * 1;
  ctx.fillStyle = '#fff';
  ctx.fillRect(-4 + eyeOffX, -5 + bobY + eyeOffY, 3, 3);
  ctx.fillRect(2 + eyeOffX, -5 + bobY + eyeOffY, 3, 3);
  ctx.fillStyle = '#1a1a2e';
  ctx.fillRect(-3 + eyeOffX, -4 + bobY + eyeOffY, 2, 2);
  ctx.fillRect(3 + eyeOffX, -4 + bobY + eyeOffY, 2, 2);

  // Sword
  if (p.isAttacking) {
    ctx.save();
    const swingProgress = p.attackAnimTimer / 0.2;
    const swingAngle = p.swingAngle + (1 - swingProgress) * Math.PI * 0.8 - Math.PI * 0.4;
    ctx.rotate(swingAngle);
    // Sword blade
    ctx.fillStyle = COLORS.playerSwordGlow;
    ctx.globalAlpha = 0.3;
    ctx.fillRect(4, -3, 26, 6);
    ctx.globalAlpha = 1;
    ctx.fillStyle = COLORS.playerSword;
    ctx.fillRect(6, -2, 22, 4);
    ctx.fillStyle = '#fff';
    ctx.fillRect(6, -2, 22, 1);
    // Handle
    ctx.fillStyle = '#8B4513';
    ctx.fillRect(2, -3, 6, 6);
    ctx.fillStyle = COLORS.playerSwordGlow;
    ctx.fillRect(8, -3, 2, 6);
    ctx.restore();
  } else {
    // Idle sword
    ctx.save();
    const idleAngle = p.facing.x >= 0 ? -0.3 : Math.PI + 0.3;
    ctx.rotate(idleAngle);
    ctx.fillStyle = COLORS.playerSword;
    ctx.fillRect(8, -1.5, 16, 3);
    ctx.fillStyle = '#8B4513';
    ctx.fillRect(4, -2.5, 6, 5);
    ctx.restore();
  }

  ctx.restore();

  // HP bar above player
  const barW = 24;
  const barH = 3;
  const barX = p.x - barW / 2;
  const barY = p.y - 18;
  ctx.fillStyle = COLORS.hpBarBg;
  ctx.fillRect(barX, barY, barW, barH);
  ctx.fillStyle = p.hp <= 1 ? '#ff4444' : COLORS.hpBar;
  ctx.fillRect(barX, barY, barW * (p.hp / p.maxHp), barH);

  // Combo indicator
  if (game.combo > 1) {
    ctx.font = 'bold 10px monospace';
    ctx.fillStyle = COLORS.gold;
    ctx.textAlign = 'center';
    ctx.fillText(`${game.combo}x`, p.x, barY - 4);
  }
}

function drawEnemy(ctx: CanvasRenderingContext2D, e: Enemy, time: number): void {
  ctx.save();
  ctx.translate(e.x, e.y);

  if (e.hitFlashTimer > 0) {
    ctx.fillStyle = '#fff';
  }

  const bob = Math.sin(time * 4 + e.x) * 2;

  switch (e.type) {
    case 'skeleton': {
      const color = e.hitFlashTimer > 0 ? '#fff' : COLORS.skeleton;
      const boneColor = e.hitFlashTimer > 0 ? '#fff' : COLORS.skeletonBone;
      // Body
      ctx.fillStyle = boneColor;
      ctx.fillRect(-8, -8 + bob, 16, 16);
      ctx.fillStyle = color;
      ctx.fillRect(-7, -7 + bob, 14, 14);
      // Skull
      ctx.fillStyle = color;
      ctx.fillRect(-6, -10 + bob, 12, 10);
      // Eyes
      ctx.fillStyle = '#e74c3c';
      ctx.fillRect(-4, -7 + bob, 3, 3);
      ctx.fillRect(2, -7 + bob, 3, 3);
      // Mouth
      ctx.fillStyle = '#1a1a2e';
      ctx.fillRect(-3, -2 + bob, 2, 2);
      ctx.fillRect(0, -2 + bob, 2, 2);
      ctx.fillRect(2, -2 + bob, 2, 2);
      break;
    }
    case 'slime': {
      const color = e.hitFlashTimer > 0 ? '#fff' : COLORS.slime;
      const shineColor = e.hitFlashTimer > 0 ? '#fff' : COLORS.slimeShine;
      const squash = 1 + Math.sin(time * 3) * 0.1;
      ctx.scale(1 / squash, squash);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(0, bob, 10, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      // Shine
      ctx.fillStyle = shineColor;
      ctx.beginPath();
      ctx.ellipse(-3, -3 + bob, 3, 2, -0.3, 0, Math.PI * 2);
      ctx.fill();
      // Eyes
      ctx.fillStyle = '#fff';
      ctx.fillRect(-4, -2 + bob, 3, 3);
      ctx.fillRect(2, -2 + bob, 3, 3);
      ctx.fillStyle = '#1a1a2e';
      ctx.fillRect(-3, -1 + bob, 2, 2);
      ctx.fillRect(3, -1 + bob, 2, 2);
      break;
    }
    case 'bat': {
      const color = e.hitFlashTimer > 0 ? '#fff' : COLORS.bat;
      const wingColor = e.hitFlashTimer > 0 ? '#fff' : COLORS.batWing;
      const wingFlap = Math.sin(time * 8) * 0.4;
      // Body
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(0, bob, 6, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      // Wings
      ctx.save();
      ctx.fillStyle = wingColor;
      ctx.translate(-6, -2 + bob);
      ctx.rotate(-0.3 + wingFlap);
      ctx.fillRect(-10, -2, 12, 6);
      ctx.restore();
      ctx.save();
      ctx.fillStyle = wingColor;
      ctx.translate(6, -2 + bob);
      ctx.rotate(0.3 - wingFlap);
      ctx.fillRect(-2, -2, 12, 6);
      ctx.restore();
      // Eyes
      ctx.fillStyle = '#ff4444';
      ctx.fillRect(-3, -2 + bob, 2, 2);
      ctx.fillRect(2, -2 + bob, 2, 2);
      break;
    }
    case 'wizard': {
      const color = e.hitFlashTimer > 0 ? '#fff' : COLORS.wizard;
      const glowColor = e.hitFlashTimer > 0 ? '#fff' : COLORS.wizardGlow;
      // Robe
      ctx.fillStyle = color;
      ctx.fillRect(-8, -4 + bob, 16, 14);
      // Hat
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(-8, -4 + bob);
      ctx.lineTo(0, -16 + bob);
      ctx.lineTo(8, -4 + bob);
      ctx.fill();
      // Glow
      ctx.fillStyle = glowColor;
      ctx.globalAlpha = 0.3 + Math.sin(time * 4) * 0.2;
      ctx.beginPath();
      ctx.arc(0, bob, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      // Eyes
      ctx.fillStyle = '#ffd700';
      ctx.fillRect(-4, -1 + bob, 3, 3);
      ctx.fillRect(2, -1 + bob, 3, 3);
      break;
    }
    case 'boss': {
      const color = e.hitFlashTimer > 0 ? '#fff' : COLORS.boss;
      const glowColor = e.hitFlashTimer > 0 ? '#fff' : COLORS.bossGlow;
      // Glow aura
      ctx.fillStyle = glowColor;
      ctx.globalAlpha = 0.15 + Math.sin(time * 3) * 0.1;
      ctx.beginPath();
      ctx.arc(0, bob, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      // Body
      ctx.fillStyle = '#1a1a2e';
      ctx.fillRect(-14, -14 + bob, 28, 28);
      ctx.fillStyle = color;
      ctx.fillRect(-12, -12 + bob, 24, 24);
      // Horns
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(-10, -12 + bob);
      ctx.lineTo(-6, -22 + bob);
      ctx.lineTo(-4, -12 + bob);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(4, -12 + bob);
      ctx.lineTo(6, -22 + bob);
      ctx.lineTo(10, -12 + bob);
      ctx.fill();
      // Eyes
      ctx.fillStyle = '#ffd700';
      ctx.fillRect(-6, -6 + bob, 4, 4);
      ctx.fillRect(3, -6 + bob, 4, 4);
      ctx.fillStyle = '#1a1a2e';
      ctx.fillRect(-5, -5 + bob, 2, 2);
      ctx.fillRect(4, -5 + bob, 2, 2);
      // Mouth
      ctx.fillStyle = '#ffd700';
      ctx.fillRect(-5, 2 + bob, 10, 2);
      break;
    }
  }

  ctx.restore();

  // Enemy HP bar
  if (e.hp < e.maxHp && !e.isDead) {
    const barW = e.w + 4;
    const barH = 2;
    const barX = e.x - barW / 2;
    const barY = e.y - e.h / 2 - 8;
    ctx.fillStyle = COLORS.hpBarBg;
    ctx.fillRect(barX, barY, barW, barH);
    ctx.fillStyle = '#e74c3c';
    ctx.fillRect(barX, barY, barW * (e.hp / e.maxHp), barH);
  }
}

function drawPickup(ctx: CanvasRenderingContext2D, pickup: Pickup, time: number): void {
  const bob = Math.sin(pickup.bobTimer + time) * 3;
  ctx.save();
  ctx.translate(pickup.x, pickup.y + bob);

  switch (pickup.type) {
    case 'health': {
      // Glow
      ctx.fillStyle = COLORS.healthGlow + '33';
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.fill();
      // Heart
      ctx.fillStyle = COLORS.health;
      ctx.beginPath();
      ctx.moveTo(0, 4);
      ctx.bezierCurveTo(-6, 0, -6, -6, 0, -3);
      ctx.bezierCurveTo(6, -6, 6, 0, 0, 4);
      ctx.fill();
      ctx.fillStyle = '#ff8888';
      ctx.fillRect(-2, -3, 2, 2);
      break;
    }
    case 'coin': {
      // Glow
      ctx.fillStyle = COLORS.coinGlow + '33';
      ctx.beginPath();
      ctx.arc(0, 0, 8, 0, Math.PI * 2);
      ctx.fill();
      // Coin
      ctx.fillStyle = COLORS.coin;
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffeaa7';
      ctx.beginPath();
      ctx.arc(-1, -1, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#d4ac0d';
      ctx.font = 'bold 7px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('$', 0, 0);
      break;
    }
    case 'key': {
      ctx.fillStyle = COLORS.key;
      ctx.fillRect(-3, -5, 6, 10);
      ctx.fillRect(-5, -5, 10, 4);
      ctx.fillStyle = '#1a1a2e';
      ctx.fillRect(-1, 2, 2, 3);
      break;
    }
    case 'powerup': {
      ctx.fillStyle = COLORS.powerupGlow + '44';
      ctx.beginPath();
      ctx.arc(0, 0, 10 + Math.sin(time * 4) * 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = COLORS.powerup;
      ctx.beginPath();
      ctx.arc(0, 0, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 8px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('↑', 0, 0);
      break;
    }
  }

  ctx.restore();
}

function drawParticles(ctx: CanvasRenderingContext2D, particles: Particle[]): void {
  for (const p of particles) {
    const alpha = Math.min(1, p.life / p.maxLife * 2);
    ctx.globalAlpha = alpha;

    switch (p.type) {
      case 'text': {
        ctx.font = `bold ${p.fontSize || 14}px monospace`;
        ctx.fillStyle = p.color;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(p.text || '', p.x, p.y);
        // Shadow
        ctx.fillStyle = '#000';
        ctx.globalAlpha = alpha * 0.5;
        ctx.fillText(p.text || '', p.x + 1, p.y + 1);
        break;
      }
      case 'spark': {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.size;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.02, p.y - p.vy * 0.02);
        ctx.stroke();
        break;
      }
      case 'trail': {
        ctx.fillStyle = p.color;
        ctx.globalAlpha = alpha * 0.6;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * alpha, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      default: {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;
        const s = p.size * (0.5 + alpha * 0.5);
        ctx.fillRect(-s / 2, -s / 2, s, s);
        ctx.restore();
        break;
      }
    }
  }
  ctx.globalAlpha = 1;
}

function drawHUD(ctx: CanvasRenderingContext2D, game: GameData, w: number, h: number): void {
  const scale = Math.min(w / 400, h / 300);
  const padding = 12 * scale;
  const fontSize = Math.max(12, 14 * scale);

  ctx.save();

  // Top left - Floor & Score
  ctx.font = `bold ${fontSize}px monospace`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';

  // Floor indicator
  ctx.fillStyle = '#8a8070';
  ctx.fillText(`FLOOR ${game.floor}`, padding, padding);

  // Score
  ctx.fillStyle = COLORS.gold;
  ctx.fillText(`${game.score}`, padding, padding + fontSize + 4);

  // Top right - Coins & Kills
  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.coin;
  ctx.fillText(`💰 ${game.coins}`, w - padding, padding);
  ctx.fillStyle = '#e74c3c';
  ctx.fillText(`💀 ${game.killCount}`, w - padding, padding + fontSize + 4);

  // HP hearts at bottom left
  const heartSize = 14 * scale;
  const heartY = h - padding - heartSize;
  for (let i = 0; i < game.player.maxHp; i++) {
    const hx = padding + i * (heartSize + 4);
    if (i < game.player.hp) {
      ctx.fillStyle = COLORS.health;
      drawHeart(ctx, hx, heartY, heartSize);
    } else {
      ctx.fillStyle = '#333';
      drawHeart(ctx, hx, heartY, heartSize);
    }
  }

  // Dash cooldown indicator
  const dashReady = game.player.dashCooldown <= 0;
  const dashX = padding;
  const dashY = heartY - heartSize - 8;
  ctx.font = `${Math.max(10, 11 * scale)}px monospace`;
  ctx.textAlign = 'left';
  if (dashReady) {
    ctx.fillStyle = '#5dade2';
    ctx.fillText('⚡ DASH READY', dashX, dashY);
  } else {
    ctx.fillStyle = '#555';
    const pct = 1 - game.player.dashCooldown / 0.8;
    ctx.fillText(`⚡ DASH ${Math.floor(pct * 100)}%`, dashX, dashY);
  }

  // Minimap
  drawMinimap(ctx, game, w, h, scale);

  ctx.restore();
}

function drawHeart(ctx: CanvasRenderingContext2D, x: number, y: number, size: number): void {
  const s = size / 14;
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.moveTo(7 * s, 12 * s);
  ctx.bezierCurveTo(0, 8 * s, 0, 2 * s, 7 * s, 5 * s);
  ctx.bezierCurveTo(14 * s, 2 * s, 14 * s, 8 * s, 7 * s, 12 * s);
  ctx.fill();
  ctx.restore();
}

function drawMinimap(ctx: CanvasRenderingContext2D, game: GameData, canvasW: number, canvasH: number, scale: number): void {
  const mapSize = 80 * scale;
  const mx = canvasW - mapSize - 10 * scale;
  const my = canvasH - mapSize - 10 * scale;

  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(mx - 2, my - 2, mapSize + 4, mapSize + 4);
  ctx.strokeStyle = '#4a3f5c';
  ctx.lineWidth = 1;
  ctx.strokeRect(mx - 2, my - 2, mapSize + 4, mapSize + 4);

  const tileScale = mapSize / (game.dungeon.width * TILE_SIZE);
  ctx.save();
  ctx.translate(mx, my);

  // Draw revealed tiles
  const pixelsPerTile = TILE_SIZE * tileScale;
  for (let y = 0; y < game.dungeon.height; y++) {
    for (let x = 0; x < game.dungeon.width; x++) {
      const tile = game.dungeon.tiles[y][x];
      if (!tile.revealed) continue;
      if (tile.type === 'floor' || tile.type === 'stairs') {
        ctx.fillStyle = tile.type === 'stairs' ? '#4a9c5e' : '#2a2438';
        ctx.fillRect(x * pixelsPerTile, y * pixelsPerTile, Math.max(1, pixelsPerTile), Math.max(1, pixelsPerTile));
      }
    }
  }

  // Player dot
  const px = game.player.x * tileScale;
  const py = game.player.y * tileScale;
  ctx.fillStyle = '#5dade2';
  ctx.fillRect(px - 2, py - 2, 4, 4);

  // Enemy dots
  for (const e of game.enemies) {
    if (e.isDead) continue;
    const ex = e.x * tileScale;
    const ey = e.y * tileScale;
    ctx.fillStyle = '#e74c3c';
    ctx.fillRect(ex - 1, ey - 1, 2, 2);
  }

  ctx.restore();
}
