import { DungeonLevel, Room, Tile, Enemy, Pickup, EnemyType } from './types';
import {
  DUNGEON_WIDTH, DUNGEON_HEIGHT, DUNGEON_MIN_ROOMS, DUNGEON_MAX_ROOMS,
  ROOM_MIN_SIZE, ROOM_MAX_SIZE, TILE_SIZE,
  ENEMY_SKELETON_SPEED, ENEMY_SLIME_SPEED, ENEMY_BAT_SPEED, ENEMY_WIZARD_SPEED,
} from './constants';

function rand(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function createTiles(w: number, h: number): Tile[][] {
  const tiles: Tile[][] = [];
  for (let y = 0; y < h; y++) {
    tiles[y] = [];
    for (let x = 0; x < w; x++) {
      tiles[y][x] = { type: 'wall', variant: rand(0, 3), revealed: false };
    }
  }
  return tiles;
}

function roomsOverlap(a: Room, b: Room, padding: number = 2): boolean {
  return !(a.x + a.w + padding < b.x ||
    b.x + b.w + padding < a.x ||
    a.y + a.h + padding < b.y ||
    b.y + b.h + padding < a.y);
}

function carveRoom(tiles: Tile[][], room: Room): void {
  for (let y = room.y; y < room.y + room.h; y++) {
    for (let x = room.x; x < room.x + room.w; x++) {
      if (y >= 0 && y < tiles.length && x >= 0 && x < tiles[0].length) {
        tiles[y][x] = { type: 'floor', variant: rand(0, 5), revealed: false };
      }
    }
  }
}

function carveCorridor(tiles: Tile[][], x1: number, y1: number, x2: number, y2: number): void {
  let x = x1;
  let y = y1;
  while (x !== x2) {
    if (y >= 0 && y < tiles.length && x >= 0 && x < tiles[0].length) {
      tiles[y][x] = { type: 'floor', variant: rand(0, 5), revealed: false };
      if (y + 1 < tiles.length) tiles[y + 1][x] = { type: 'floor', variant: rand(0, 5), revealed: false };
    }
    x += x < x2 ? 1 : -1;
  }
  while (y !== y2) {
    if (y >= 0 && y < tiles.length && x >= 0 && x < tiles[0].length) {
      tiles[y][x] = { type: 'floor', variant: rand(0, 5), revealed: false };
      if (x + 1 < tiles[0].length) tiles[y][x + 1] = { type: 'floor', variant: rand(0, 5), revealed: false };
    }
    y += y < y2 ? 1 : -1;
  }
}

function createEnemy(x: number, y: number, type: EnemyType, floor: number): Enemy {
  const configs: Record<EnemyType, { hp: number; speed: number; ai: Enemy['ai']; range: number }> = {
    skeleton: { hp: 2, speed: ENEMY_SKELETON_SPEED, ai: 'chase', range: 24 },
    slime: { hp: 3, speed: ENEMY_SLIME_SPEED, ai: 'patrol', range: 20 },
    bat: { hp: 1, speed: ENEMY_BAT_SPEED, ai: 'chase', range: 18 },
    wizard: { hp: 2, speed: ENEMY_WIZARD_SPEED, ai: 'ranged', range: 150 },
    boss: { hp: 10 + floor * 5, speed: 50, ai: 'chase', range: 30 },
  };
  const cfg = configs[type];
  const hpScale = 1 + (floor - 1) * 0.3;
  const hp = Math.ceil(cfg.hp * hpScale);
  return {
    x: x * TILE_SIZE + TILE_SIZE / 2,
    y: y * TILE_SIZE + TILE_SIZE / 2,
    w: type === 'boss' ? 28 : type === 'slime' ? 18 : 20,
    h: type === 'boss' ? 28 : type === 'slime' ? 18 : 20,
    vx: 0, vy: 0,
    hp, maxHp: hp,
    type,
    speed: cfg.speed * (1 + (floor - 1) * 0.05),
    attackRange: cfg.range,
    attackCooldown: type === 'wizard' ? 2 : 1,
    attackTimer: 0,
    stunTimer: 0,
    animFrame: 0,
    animTimer: 0,
    hitFlashTimer: 0,
    deathTimer: 0,
    isDead: false,
    ai: cfg.ai,
    patrolAngle: Math.random() * Math.PI * 2,
    shootTimer: 0,
  };
}

function createPickup(x: number, y: number, type: Pickup['type'], value: number): Pickup {
  return {
    x: x * TILE_SIZE + TILE_SIZE / 2,
    y: y * TILE_SIZE + TILE_SIZE / 2,
    w: 12, h: 12,
    vx: 0, vy: 0,
    type, value,
    bobTimer: Math.random() * Math.PI * 2,
    collected: false,
    magnetTimer: 0,
  };
}

export function generateDungeon(floor: number): DungeonLevel {
  const width = DUNGEON_WIDTH;
  const height = DUNGEON_HEIGHT;
  const tiles = createTiles(width, height);
  const rooms: Room[] = [];
  const numRooms = rand(DUNGEON_MIN_ROOMS + Math.min(floor, 4), DUNGEON_MAX_ROOMS + Math.min(floor, 4));

  for (let i = 0; i < 200 && rooms.length < numRooms; i++) {
    const rw = rand(ROOM_MIN_SIZE, ROOM_MAX_SIZE);
    const rh = rand(ROOM_MIN_SIZE, ROOM_MAX_SIZE);
    const rx = rand(2, width - rw - 2);
    const ry = rand(2, height - rh - 2);
    const newRoom: Room = {
      x: rx, y: ry, w: rw, h: rh,
      connected: false, isStart: false, isEnd: false,
      enemies: [], pickups: [], cleared: false,
    };
    let overlaps = false;
    for (const r of rooms) {
      if (roomsOverlap(r, newRoom)) { overlaps = true; break; }
    }
    if (!overlaps) {
      rooms.push(newRoom);
      carveRoom(tiles, newRoom);
    }
  }

  // Connect rooms with corridors
  for (let i = 1; i < rooms.length; i++) {
    const a = rooms[i - 1];
    const b = rooms[i];
    const ax = Math.floor(a.x + a.w / 2);
    const ay = Math.floor(a.y + a.h / 2);
    const bx = Math.floor(b.x + b.w / 2);
    const by = Math.floor(b.y + b.h / 2);
    carveCorridor(tiles, ax, ay, bx, by);
    a.connected = true;
    b.connected = true;
  }

  // Mark start and end rooms
  rooms[0].isStart = true;
  rooms[rooms.length - 1].isEnd = true;

  // Place stairs in end room
  const endRoom = rooms[rooms.length - 1];
  const sx = Math.floor(endRoom.x + endRoom.w / 2);
  const sy = Math.floor(endRoom.y + endRoom.h / 2);
  tiles[sy][sx] = { type: 'stairs', variant: 0, revealed: false };

  // Populate rooms with enemies and pickups
  const enemyTypes: EnemyType[] = ['skeleton', 'slime', 'bat'];
  if (floor >= 3) enemyTypes.push('wizard');

  for (let i = 0; i < rooms.length; i++) {
    const room = rooms[i];
    if (room.isStart) continue;

    // Enemies
    const enemyCount = room.isEnd ? rand(3, 4 + floor) : rand(1, 2 + Math.min(floor, 4));
    for (let e = 0; e < enemyCount; e++) {
      const ex = rand(room.x + 1, room.x + room.w - 2);
      const ey = rand(room.y + 1, room.y + room.h - 2);
      const type = room.isEnd && floor % 5 === 0 && e === 0
        ? 'boss'
        : enemyTypes[rand(0, enemyTypes.length - 1)];
      room.enemies.push(createEnemy(ex, ey, type, floor));
    }

    // Pickups
    if (Math.random() < 0.4) {
      const px = rand(room.x + 1, room.x + room.w - 2);
      const py = rand(room.y + 1, room.y + room.h - 2);
      room.pickups.push(createPickup(px, py, 'health', 1));
    }
    const coinCount = rand(0, 3);
    for (let c = 0; c < coinCount; c++) {
      const px = rand(room.x + 1, room.x + room.w - 2);
      const py = rand(room.y + 1, room.y + room.h - 2);
      room.pickups.push(createPickup(px, py, 'coin', rand(1, 3)));
    }
  }

  return { tiles, rooms, width, height };
}

export function getPlayerStart(dungeon: DungeonLevel): { x: number; y: number } {
  const startRoom = dungeon.rooms.find(r => r.isStart)!;
  return {
    x: (startRoom.x + Math.floor(startRoom.w / 2)) * TILE_SIZE + TILE_SIZE / 2,
    y: (startRoom.y + Math.floor(startRoom.h / 2)) * TILE_SIZE + TILE_SIZE / 2,
  };
}

export function isWall(dungeon: DungeonLevel, px: number, py: number): boolean {
  const tx = Math.floor(px / TILE_SIZE);
  const ty = Math.floor(py / TILE_SIZE);
  if (tx < 0 || tx >= dungeon.width || ty < 0 || ty >= dungeon.height) return true;
  return dungeon.tiles[ty][tx].type === 'wall';
}

export function getTile(dungeon: DungeonLevel, px: number, py: number): Tile | null {
  const tx = Math.floor(px / TILE_SIZE);
  const ty = Math.floor(py / TILE_SIZE);
  if (tx < 0 || tx >= dungeon.width || ty < 0 || ty >= dungeon.height) return null;
  return dungeon.tiles[ty][tx];
}

export function revealAround(dungeon: DungeonLevel, px: number, py: number, radius: number = 6): void {
  const tx = Math.floor(px / TILE_SIZE);
  const ty = Math.floor(py / TILE_SIZE);
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      const nx = tx + dx;
      const ny = ty + dy;
      if (nx >= 0 && nx < dungeon.width && ny >= 0 && ny < dungeon.height) {
        if (dx * dx + dy * dy <= radius * radius) {
          dungeon.tiles[ny][nx].revealed = true;
        }
      }
    }
  }
}
