import { InputState, Vec2 } from './types';
import { resumeAudio } from './audio';

export function setupInput(
  canvas: HTMLCanvasElement,
  input: InputState,
  onPause: () => void,
  onAnyKey: () => void
): () => void {
  const keyDown = (e: KeyboardEvent) => {
    onAnyKey();
    resumeAudio();

    switch (e.code) {
      case 'ArrowLeft': case 'KeyA': input.left = true; e.preventDefault(); break;
      case 'ArrowRight': case 'KeyD': input.right = true; e.preventDefault(); break;
      case 'ArrowUp': case 'KeyW': input.up = true; e.preventDefault(); break;
      case 'ArrowDown': case 'KeyS': input.down = true; e.preventDefault(); break;
      case 'Space': case 'KeyJ': input.attack = true; e.preventDefault(); break;
      case 'ShiftLeft': case 'ShiftRight': case 'KeyK': input.dash = true; e.preventDefault(); break;
      case 'Escape': case 'KeyP': onPause(); e.preventDefault(); break;
    }
  };

  const keyUp = (e: KeyboardEvent) => {
    switch (e.code) {
      case 'ArrowLeft': case 'KeyA': input.left = false; break;
      case 'ArrowRight': case 'KeyD': input.right = false; break;
      case 'ArrowUp': case 'KeyW': input.up = false; break;
      case 'ArrowDown': case 'KeyS': input.down = false; break;
    }
  };

  // Touch input
  let moveTouchId: number | null = null;
  let attackTouchId: number | null = null;
  let moveStartX = 0;
  let moveStartY = 0;

  const touchStart = (e: TouchEvent) => {
    e.preventDefault();
    onAnyKey();
    resumeAudio();

    for (const touch of Array.from(e.changedTouches)) {
      const rect = canvas.getBoundingClientRect();
      const tx = touch.clientX - rect.left;
      const isLeftSide = tx < rect.width / 2;

      if (isLeftSide && moveTouchId === null) {
        moveTouchId = touch.identifier;
        moveStartX = touch.clientX;
        moveStartY = touch.clientY;
      } else if (!isLeftSide && attackTouchId === null) {
        attackTouchId = touch.identifier;
        input.touchAttack = true;
        input.attack = true;
      }
    }
  };

  const touchMove = (e: TouchEvent) => {
    e.preventDefault();
    for (const touch of Array.from(e.changedTouches)) {
      if (touch.identifier === moveTouchId) {
        const dx = touch.clientX - moveStartX;
        const dy = touch.clientY - moveStartY;
        const deadzone = 10;
        const maxDist = 60;

        if (Math.abs(dx) > deadzone || Math.abs(dy) > deadzone) {
          const dist = Math.sqrt(dx * dx + dy * dy);
          const norm = Math.min(dist, maxDist) / maxDist;
          const angle = Math.atan2(dy, dx);
          input.touchMove = {
            x: Math.cos(angle) * norm,
            y: Math.sin(angle) * norm,
          } as Vec2;
        } else {
          input.touchMove = null;
        }
      }
    }
  };

  const touchEnd = (e: TouchEvent) => {
    e.preventDefault();
    for (const touch of Array.from(e.changedTouches)) {
      if (touch.identifier === moveTouchId) {
        moveTouchId = null;
        input.touchMove = null;
      }
      if (touch.identifier === attackTouchId) {
        attackTouchId = null;
      }
    }
  };

  // Double-tap right side for dash
  let lastTapTime = 0;
  const doubleTap = (e: TouchEvent) => {
    for (const touch of Array.from(e.changedTouches)) {
      const rect = canvas.getBoundingClientRect();
      const tx = touch.clientX - rect.left;
      if (tx >= rect.width / 2) {
        const now = Date.now();
        if (now - lastTapTime < 300) {
          input.dash = true;
        }
        lastTapTime = now;
      }
    }
  };

  window.addEventListener('keydown', keyDown);
  window.addEventListener('keyup', keyUp);
  canvas.addEventListener('touchstart', touchStart, { passive: false });
  canvas.addEventListener('touchmove', touchMove, { passive: false });
  canvas.addEventListener('touchend', touchEnd, { passive: false });
  canvas.addEventListener('touchstart', doubleTap, { passive: false });

  return () => {
    window.removeEventListener('keydown', keyDown);
    window.removeEventListener('keyup', keyUp);
    canvas.removeEventListener('touchstart', touchStart);
    canvas.removeEventListener('touchmove', touchMove);
    canvas.removeEventListener('touchend', touchEnd);
    canvas.removeEventListener('touchstart', doubleTap);
  };
}
