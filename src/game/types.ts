export interface Vec2 {
  x: number;
  y: number;
}

export interface Entity {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
}

export interface Player extends Entity {
  hp: number;
  maxHp: number;
  attackCooldown: number;
  attackTimer: number;
  facing: Vec2;
  invincibleTimer: number;
  dashCooldown: number;
  dashTimer: number;
  isDashing: boolean;
  dashVx: number;
  dashVy: number;
  animFrame: number;
  animTimer: number;
  swingAngle: number;
  isAttacking: boolean;
  attackAnimTimer: number;
  combo: number;
  comboTimer: number;
}

export interface Enemy extends Entity {
  hp: number;
  maxHp: number;
  type: EnemyType;
  speed: number;
  attackRange: number;
  attackCooldown: number;
  attackTimer: number;
  stunTimer: number;
  animFrame: number;
  animTimer: number;
  hitFlashTimer: number;
  deathTimer: number;
  isDead: boolean;
  ai: 'chase' | 'patrol' | 'ranged';
  patrolAngle: number;
  shootTimer: number;
}

export type EnemyType = 'skeleton' | 'slime' | 'bat' | 'wizard' | 'boss';

export interface Projectile extends Entity {
  fromEnemy: boolean;
  damage: number;
  lifetime: number;
  color: string;
}

export interface Pickup extends Entity {
  type: 'health' | 'coin' | 'key' | 'powerup';
  value: number;
  bobTimer: number;
  collected: boolean;
  magnetTimer: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
  decay: number;
  gravity: number;
  type: 'normal' | 'spark' | 'text' | 'trail';
  text?: string;
  fontSize?: number;
  rotation: number;
  rotSpeed: number;
}

export interface Tile {
  type: 'floor' | 'wall' | 'door' | 'stairs' | 'pit' | 'spikes';
  variant: number;
  revealed: boolean;
}

export interface Room {
  x: number;
  y: number;
  w: number;
  h: number;
  connected: boolean;
  isStart: boolean;
  isEnd: boolean;
  enemies: Enemy[];
  pickups: Pickup[];
  cleared: boolean;
}

export interface DungeonLevel {
  tiles: Tile[][];
  rooms: Room[];
  width: number;
  height: number;
}

export interface Camera {
  x: number;
  y: number;
  shakeX: number;
  shakeY: number;
  shakeIntensity: number;
  shakeDuration: number;
  shakeTimer: number;
  zoom: number;
  targetZoom: number;
}

export type GameState = 'start' | 'playing' | 'paused' | 'gameover' | 'levelup';

export interface GameData {
  state: GameState;
  player: Player;
  enemies: Enemy[];
  projectiles: Projectile[];
  pickups: Pickup[];
  particles: Particle[];
  dungeon: DungeonLevel;
  camera: Camera;
  score: number;
  coins: number;
  keys: number;
  floor: number;
  killCount: number;
  time: number;
  input: InputState;
  combo: number;
  comboTimer: number;
  screenFlash: number;
  slowMotion: number;
  slowMotionTimer: number;
}

export interface InputState {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  attack: boolean;
  dash: boolean;
  touchMove: Vec2 | null;
  touchAttack: boolean;
}

export interface HighScore {
  score: number;
  floor: number;
  kills: number;
  date: string;
}
