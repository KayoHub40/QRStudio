import { Particle } from './types';

export function createParticle(
  x: number, y: number,
  vx: number, vy: number,
  color: string, size: number,
  life: number,
  opts: Partial<Particle> = {}
): Particle {
  return {
    x, y, vx, vy,
    color, size,
    life, maxLife: life,
    decay: opts.decay ?? 1,
    gravity: opts.gravity ?? 0,
    type: opts.type ?? 'normal',
    text: opts.text,
    fontSize: opts.fontSize,
    rotation: opts.rotation ?? 0,
    rotSpeed: opts.rotSpeed ?? 0,
  };
}

export function burstParticles(
  x: number, y: number,
  count: number, color: string,
  speed: number = 100, size: number = 3, life: number = 0.5
): Particle[] {
  const particles: Particle[] = [];
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
    const spd = speed * (0.5 + Math.random() * 0.5);
    particles.push(createParticle(
      x, y,
      Math.cos(angle) * spd,
      Math.sin(angle) * spd,
      color, size * (0.5 + Math.random() * 0.5),
      life * (0.7 + Math.random() * 0.3),
      { gravity: 100, rotSpeed: (Math.random() - 0.5) * 10 }
    ));
  }
  return particles;
}

export function sparkParticles(x: number, y: number, count: number, color: string): Particle[] {
  const particles: Particle[] = [];
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const spd = 50 + Math.random() * 150;
    particles.push(createParticle(
      x, y,
      Math.cos(angle) * spd,
      Math.sin(angle) * spd,
      color, 1 + Math.random() * 2,
      0.2 + Math.random() * 0.3,
      { type: 'spark', decay: 2 }
    ));
  }
  return particles;
}

export function textParticle(x: number, y: number, text: string, color: string, size: number = 14): Particle {
  return createParticle(
    x, y, 0, -60, color, 0, 1,
    { type: 'text', text, fontSize: size, decay: 0.8 }
  );
}

export function trailParticle(x: number, y: number, color: string, size: number = 4): Particle {
  return createParticle(
    x, y,
    (Math.random() - 0.5) * 20,
    (Math.random() - 0.5) * 20,
    color, size, 0.3,
    { type: 'trail', decay: 2 }
  );
}

export function updateParticles(particles: Particle[], dt: number): Particle[] {
  for (const p of particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += p.gravity * dt;
    p.life -= dt * p.decay;
    p.rotation += p.rotSpeed * dt;
    p.vx *= 0.98;
    p.vy *= 0.98;
  }
  return particles.filter(p => p.life > 0);
}
