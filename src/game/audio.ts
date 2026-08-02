// Tiny audio synthesizer for game sounds using Web Audio API
let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext {
  if (!audioCtx) {
    audioCtx = new AudioContext();
  }
  return audioCtx;
}

export function resumeAudio(): void {
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
}

function playTone(
  freq: number, duration: number, volume: number = 0.15,
  type: OscillatorType = 'square',
  freqEnd?: number, attack: number = 0.01, _decay?: number
): void {
  try {
    const ctx = getCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (freqEnd !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(freqEnd, 20), ctx.currentTime + duration);
    }
    gain.gain.setValueAtTime(0, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(volume, ctx.currentTime + attack);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + duration + 0.05);
  } catch {
    // Audio not available
  }
}

export function playHit(): void {
  playTone(200, 0.1, 0.12, 'square', 80);
  playTone(400, 0.08, 0.08, 'sawtooth', 100);
}

export function playSlash(): void {
  playTone(600, 0.08, 0.1, 'sawtooth', 200);
  playTone(800, 0.05, 0.06, 'square', 300);
}

export function playDash(): void {
  playTone(300, 0.15, 0.08, 'sine', 600);
}

export function playPickup(): void {
  playTone(523, 0.08, 0.1, 'square');
  setTimeout(() => playTone(659, 0.08, 0.1, 'square'), 60);
  setTimeout(() => playTone(784, 0.12, 0.1, 'square'), 120);
}

export function playCoin(): void {
  playTone(1200, 0.06, 0.08, 'square');
  setTimeout(() => playTone(1600, 0.08, 0.08, 'square'), 50);
}

export function playHurt(): void {
  playTone(200, 0.2, 0.15, 'sawtooth', 60);
  playTone(150, 0.15, 0.1, 'square', 40);
}

export function playDeath(): void {
  playTone(400, 0.3, 0.15, 'sawtooth', 50);
  setTimeout(() => playTone(200, 0.4, 0.12, 'square', 30), 200);
}

export function playStairs(): void {
  playTone(400, 0.15, 0.1, 'sine');
  setTimeout(() => playTone(500, 0.15, 0.1, 'sine'), 100);
  setTimeout(() => playTone(600, 0.15, 0.1, 'sine'), 200);
  setTimeout(() => playTone(800, 0.25, 0.12, 'sine'), 300);
}

export function playEnemyDeath(): void {
  playTone(300, 0.1, 0.1, 'square', 100);
  playTone(250, 0.15, 0.08, 'sawtooth', 60);
}

export function playCombo(): void {
  playTone(800, 0.1, 0.1, 'square', 1200);
}
