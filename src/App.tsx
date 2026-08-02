import { useRef, useEffect, useState, useCallback } from 'react';
import { createGameData, updateGame, resetGame, getHighScores } from './game/engine';
import { renderGame } from './game/renderer';
import { setupInput } from './game/input';
import { resumeAudio } from './game/audio';
import type { GameData, GameState, HighScore } from './game/types';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameRef = useRef<GameData | null>(null);
  const [uiState, setUiState] = useState<GameState>('start');
  const [scores, setScores] = useState<HighScore[]>([]);
  const [finalScore, setFinalScore] = useState({ score: 0, floor: 0, kills: 0 });
  const [showControls, setShowControls] = useState(false);

  const updateUI = useCallback(() => {
    const game = gameRef.current;
    if (!game) return;
    setUiState(game.state);
    if (game.state === 'gameover') {
      setFinalScore({ score: game.score, floor: game.floor, kills: game.killCount });
      setScores(getHighScores());
    }
  }, []);

  const startGame = useCallback(() => {
    resumeAudio();
    const game = gameRef.current;
    if (!game) return;
    if (game.state === 'start' || game.state === 'gameover') {
      resetGame(game);
    }
    game.state = 'playing';
    setUiState('playing');
  }, []);

  const togglePause = useCallback(() => {
    const game = gameRef.current;
    if (!game) return;
    if (game.state === 'playing') {
      game.state = 'paused';
      setUiState('paused');
    } else if (game.state === 'paused') {
      game.state = 'playing';
      setUiState('playing');
    }
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const game = createGameData();
    gameRef.current = game;
    setScores(getHighScores());

    const ctx = canvas.getContext('2d')!;
    let animId: number;
    let lastTime = performance.now();

    // Resize handler
    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      canvas.style.width = window.innerWidth + 'px';
      canvas.style.height = window.innerHeight + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Adjust zoom based on screen size
      const minDim = Math.min(window.innerWidth, window.innerHeight);
      game.camera.targetZoom = minDim < 500 ? 1.8 : minDim < 800 ? 2.2 : 2.5;
    };

    resize();
    window.addEventListener('resize', resize);

    // Input
    const handleAnyKey = () => {
      if (game.state === 'start' || game.state === 'gameover') {
        startGame();
      }
    };

    const cleanupInput = setupInput(canvas, game.input, togglePause, handleAnyKey);

    // Track state changes without stale closures
    let prevState = game.state;

    // Game loop
    const loop = (now: number) => {
      let dt = (now - lastTime) / 1000;
      lastTime = now;
      dt = Math.min(dt, 1 / 30); // Cap dt

      updateGame(game, dt);

      const w = window.innerWidth;
      const h = window.innerHeight;
      ctx.save();
      ctx.clearRect(0, 0, w, h);
      renderGame(ctx, game, w, h);
      ctx.restore();

      // Check for state changes
      if (game.state !== prevState) {
        prevState = game.state;
        updateUI();
      }

      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
      cleanupInput();
    };
  }, []);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0a0a0f]">
      <canvas
        ref={canvasRef}
        className="block w-full h-full"
      />

      {/* Start Screen */}
      {uiState === 'start' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0a0a0f]/90 z-10">
          <div className="text-center animate-fadeIn">
            {/* Title */}
            <div className="mb-2">
              <h1
                className="text-4xl sm:text-6xl font-bold tracking-wider animate-glow"
                style={{ fontFamily: 'monospace', color: '#ffd700' }}
              >
                DUNGEON LITE
              </h1>
              <p className="text-lg sm:text-xl mt-2" style={{ color: '#8a8070', fontFamily: 'monospace' }}>
                ⚔️ A Roguelike Adventure ⚔️
              </p>
            </div>

            {/* Decorative dungeon pixel art */}
            <div className="my-6 flex justify-center gap-1">
              {['🧱','🧱','🚪','🧱','🧱'].map((e, i) => (
                <span key={i} className="text-2xl sm:text-3xl">{e}</span>
              ))}
            </div>

            {/* Start button */}
            <button
              onClick={startGame}
              className="animate-pulse-slow px-8 py-3 text-lg sm:text-xl font-bold rounded-lg transition-all duration-200 hover:scale-110 active:scale-95 cursor-pointer"
              style={{
                fontFamily: 'monospace',
                background: 'linear-gradient(180deg, #d4ac0d 0%, #b7950b 100%)',
                color: '#1a1a2e',
                border: '2px solid #ffd700',
                boxShadow: '0 0 20px rgba(255,215,0,0.3), 0 4px 15px rgba(0,0,0,0.5)',
              }}
            >
              ▶ START ADVENTURE
            </button>

            <p className="mt-4 text-sm" style={{ color: '#555', fontFamily: 'monospace' }}>
              Press any key or tap to start
            </p>

            {/* Controls toggle */}
            <button
              onClick={() => setShowControls(!showControls)}
              className="mt-4 text-sm underline cursor-pointer"
              style={{ color: '#666', fontFamily: 'monospace' }}
            >
              {showControls ? 'Hide Controls' : 'Show Controls'}
            </button>

            {showControls && (
              <div className="mt-3 animate-fadeIn p-4 rounded-lg max-w-md mx-auto" style={{ background: 'rgba(42,36,56,0.8)', border: '1px solid #4a3f5c' }}>
                <div className="grid grid-cols-2 gap-2 text-left text-sm" style={{ color: '#e8e0d0', fontFamily: 'monospace' }}>
                  <span style={{ color: '#5dade2' }}>WASD / Arrows</span><span>Move</span>
                  <span style={{ color: '#5dade2' }}>Space / J</span><span>Attack</span>
                  <span style={{ color: '#5dade2' }}>Shift / K</span><span>Dash</span>
                  <span style={{ color: '#5dade2' }}>ESC / P</span><span>Pause</span>
                  <span style={{ color: '#ffd700' }} className="col-span-2 mt-2 text-center">📱 Touch: Left side = Move, Right side = Attack, Double-tap = Dash</span>
                </div>
              </div>
            )}

            {/* High Scores */}
            {scores.length > 0 && (
              <div className="mt-6 animate-fadeIn">
                <h3 className="text-base font-bold mb-2" style={{ color: '#ffd700', fontFamily: 'monospace' }}>
                  🏆 HIGH SCORES
                </h3>
                <div className="max-w-xs mx-auto">
                  {scores.slice(0, 5).map((s, i) => (
                    <div
                      key={i}
                      className="flex justify-between px-3 py-1 text-sm rounded"
                      style={{
                        fontFamily: 'monospace',
                        color: i === 0 ? '#ffd700' : '#8a8070',
                        background: i === 0 ? 'rgba(255,215,0,0.1)' : 'transparent',
                      }}
                    >
                      <span>#{i + 1}</span>
                      <span>{s.score.toLocaleString()}</span>
                      <span>F{s.floor}</span>
                      <span>{s.kills}💀</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Pause Screen */}
      {uiState === 'paused' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0a0a0f]/80 z-10">
          <div className="text-center animate-slideDown">
            <h2 className="text-4xl sm:text-5xl font-bold mb-6" style={{ fontFamily: 'monospace', color: '#e8e0d0' }}>
              ⏸ PAUSED
            </h2>
            <div className="flex flex-col gap-3">
              <button
                onClick={togglePause}
                className="px-8 py-3 text-lg font-bold rounded-lg transition-all hover:scale-105 active:scale-95 cursor-pointer"
                style={{
                  fontFamily: 'monospace',
                  background: 'linear-gradient(180deg, #5dade2 0%, #2e86c1 100%)',
                  color: '#fff',
                  border: '2px solid #5dade2',
                  boxShadow: '0 0 15px rgba(93,173,226,0.3)',
                }}
              >
                ▶ RESUME
              </button>
              <button
                onClick={() => {
                  const game = gameRef.current;
                  if (game) {
                    resetGame(game);
                    setUiState('playing');
                  }
                }}
                className="px-8 py-3 text-lg font-bold rounded-lg transition-all hover:scale-105 active:scale-95 cursor-pointer"
                style={{
                  fontFamily: 'monospace',
                  background: 'rgba(42,36,56,0.8)',
                  color: '#8a8070',
                  border: '2px solid #4a3f5c',
                }}
              >
                🔄 RESTART
              </button>
            </div>
            <p className="mt-4 text-sm" style={{ color: '#555', fontFamily: 'monospace' }}>
              Press ESC or P to resume
            </p>
          </div>
        </div>
      )}

      {/* Game Over Screen */}
      {uiState === 'gameover' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0a0a0f]/85 z-10">
          <div className="text-center animate-fadeIn max-w-sm w-full px-4">
            <h2 className="text-4xl sm:text-5xl font-bold mb-2" style={{ fontFamily: 'monospace', color: '#e74c3c' }}>
              💀 DEFEATED
            </h2>
            <p className="text-lg mb-6" style={{ fontFamily: 'monospace', color: '#8a8070' }}>
              The dungeon claims another soul...
            </p>

            {/* Stats */}
            <div
              className="p-4 rounded-lg mb-6 mx-auto"
              style={{ background: 'rgba(42,36,56,0.8)', border: '1px solid #4a3f5c' }}
            >
              <div className="grid grid-cols-3 gap-4 text-center" style={{ fontFamily: 'monospace' }}>
                <div>
                  <div className="text-2xl font-bold" style={{ color: '#ffd700' }}>
                    {finalScore.score.toLocaleString()}
                  </div>
                  <div className="text-xs" style={{ color: '#8a8070' }}>SCORE</div>
                </div>
                <div>
                  <div className="text-2xl font-bold" style={{ color: '#5dade2' }}>
                    {finalScore.floor}
                  </div>
                  <div className="text-xs" style={{ color: '#8a8070' }}>FLOOR</div>
                </div>
                <div>
                  <div className="text-2xl font-bold" style={{ color: '#e74c3c' }}>
                    {finalScore.kills}
                  </div>
                  <div className="text-xs" style={{ color: '#8a8070' }}>KILLS</div>
                </div>
              </div>
            </div>

            {/* Restart */}
            <button
              onClick={startGame}
              className="animate-pulse-slow px-8 py-3 text-lg font-bold rounded-lg transition-all hover:scale-110 active:scale-95 cursor-pointer"
              style={{
                fontFamily: 'monospace',
                background: 'linear-gradient(180deg, #d4ac0d 0%, #b7950b 100%)',
                color: '#1a1a2e',
                border: '2px solid #ffd700',
                boxShadow: '0 0 20px rgba(255,215,0,0.3)',
              }}
            >
              🔄 PLAY AGAIN
            </button>

            <p className="mt-3 text-sm" style={{ color: '#555', fontFamily: 'monospace' }}>
              Press any key to restart
            </p>

            {/* High Scores */}
            {scores.length > 0 && (
              <div className="mt-5">
                <h3 className="text-sm font-bold mb-2" style={{ color: '#ffd700', fontFamily: 'monospace' }}>
                  🏆 HIGH SCORES
                </h3>
                <div className="max-w-xs mx-auto">
                  {scores.slice(0, 5).map((s, i) => (
                    <div
                      key={i}
                      className="flex justify-between px-3 py-1 text-xs rounded"
                      style={{
                        fontFamily: 'monospace',
                        color: i === 0 ? '#ffd700' : '#8a8070',
                        background: s.score === finalScore.score && i === scores.findIndex(sc => sc.score === finalScore.score) ? 'rgba(255,215,0,0.15)' : 'transparent',
                      }}
                    >
                      <span>#{i + 1}</span>
                      <span>{s.score.toLocaleString()}</span>
                      <span>F{s.floor}</span>
                      <span>{s.kills}💀</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Mobile touch controls hint */}
      {uiState === 'playing' && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10 pointer-events-none sm:hidden">
          <p className="text-xs opacity-30 transition-opacity duration-1000" style={{ fontFamily: 'monospace', color: '#8a8070' }}>
            ← Move | Attack →
          </p>
        </div>
      )}

      {/* Pause button for mobile */}
      {uiState === 'playing' && (
        <button
          onClick={togglePause}
          className="absolute top-3 left-1/2 -translate-x-1/2 z-10 px-3 py-1 rounded opacity-40 hover:opacity-80 transition-opacity cursor-pointer"
          style={{
            fontFamily: 'monospace',
            background: 'rgba(0,0,0,0.5)',
            color: '#e8e0d0',
            border: '1px solid #4a3f5c',
            fontSize: '12px',
          }}
        >
          ⏸ PAUSE
        </button>
      )}
    </div>
  );
}
