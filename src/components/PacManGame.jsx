import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  SFX_DURATION_MS,
  isSoundEnabled,
  playSfx,
  playWaka,
  preloadSounds,
  stopAllSfx,
  stopSfx,
  subscribeSound,
  toggleSound,
  unlockAudio,
} from '../utils/arcadeSounds.js';

// Classic compact 19x21 maze
// # = wall, . = pellet, o = power pellet, ' ' = empty, G = ghost house interior, - = gate
const BASE_MAZE = [
  '###################',
  '#........#........#',
  '#o##.###.#.###.##o#',
  '#.................#',
  '#.##.#.#####.#.##.#',
  '#....#...#...#....#',
  '####.### # ###.####',
  '   #.#       #.#   ',
  '####.# ##-## #.####',
  '    .  #GGG#  .    ',
  '####.# ##### #.####',
  '   #.#       #.#   ',
  '####.# ##### #.####',
  '#........#........#',
  '#.##.###.#.###.##.#',
  '#o.#..... .....#.o#',
  '##.#.#.#####.#.#.##',
  '#....#...#...#....#',
  '#.######.#.######.#',
  '#.................#',
  '###################',
];

const ROWS = BASE_MAZE.length;
const COLS = BASE_MAZE[0].length;
const TILE = 24;
const CANVAS_W = COLS * TILE;
const CANVAS_H = ROWS * TILE;

const DIRS = {
  up: { x: 0, y: -1, angle: -Math.PI / 2 },
  down: { x: 0, y: 1, angle: Math.PI / 2 },
  left: { x: -1, y: 0, angle: Math.PI },
  right: { x: 1, y: 0, angle: 0 },
};

const GHOST_COLORS = ['#ff2a2a', '#ff77cc', '#00f0ff', '#ff9f1c'];
const HIGH_SCORE_KEY = 'comfiesta_pacman_high';

function cloneMaze() {
  return BASE_MAZE.map((row) => row.split(''));
}

function countPellets(maze) {
  let count = 0;
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (maze[r][c] === '.' || maze[r][c] === 'o') count++;
    }
  }
  return count;
}

function isWallFor(maze, col, row, isGhost = false) {
  if (row < 0 || row >= ROWS) return true;
  if (col < 0 || col >= COLS) return false; // tunnel wrap
  const cell = maze[row][col];
  if (cell === '#') return true;
  if (cell === '-' && !isGhost) return true;
  return false;
}

export default function PacManGame() {
  const canvasRef = useRef(null);

  const [soundOn, setSoundOn] = useState(() => isSoundEnabled());
  const [status, setStatus] = useState('idle'); // idle | playing | paused | gameover | levelup
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(() => {
    try {
      return Number(localStorage.getItem(HIGH_SCORE_KEY) || 0);
    } catch {
      return 0;
    }
  });
  const [lives, setLives] = useState(3);
  const [level, setLevel] = useState(1);

  const gameRef = useRef({
    maze: cloneMaze(),
    pelletsLeft: 0,
    score: 0,
    highScore: 0,
    lives: 3,
    level: 1,
    status: 'idle',
    phaseTimer: 0,
    phaseDuration: 0,
    deathPopPlayed: false,
    frightenedTimer: 0,
    ghostCombo: 0,
    tick: 0,
    pac: { x: 9, y: 15, dir: 'left', nextDir: 'left', progress: 0 },
    ghosts: [],
  });

  const resetPositions = useCallback(() => {
    const g = gameRef.current;
    g.pac = { x: 9, y: 15, prevX: 9, prevY: 15, dir: 'left', nextDir: 'left' };
    g.ghosts = [
      { x: 9, y: 7, prevX: 9, prevY: 7, dir: 'left', color: GHOST_COLORS[0], eaten: false, releaseDelay: 0 },
      { x: 8, y: 9, prevX: 8, prevY: 9, dir: 'up', color: GHOST_COLORS[1], eaten: false, releaseDelay: 4 },
      { x: 9, y: 9, prevX: 9, prevY: 9, dir: 'up', color: GHOST_COLORS[2], eaten: false, releaseDelay: 8 },
      { x: 10, y: 9, prevX: 10, prevY: 9, dir: 'up', color: GHOST_COLORS[3], eaten: false, releaseDelay: 12 },
    ];
    g.frightenedTimer = 0;
    g.ghostCombo = 0;
  }, []);

  const ensureAudio = useCallback(() => {
    unlockAudio();
    preloadSounds(['eat_dot_0', 'eat_dot_1', 'eat_fruit', 'eat_ghost', 'death_0', 'start', 'intermission']);
  }, []);

  const syncHighScore = useCallback((nextScore) => {
    const g = gameRef.current;
    if (nextScore > g.highScore) {
      g.highScore = nextScore;
      setHighScore(nextScore);
      try {
        localStorage.setItem(HIGH_SCORE_KEY, String(nextScore));
      } catch {
        // ignore storage errors
      }
    }
  }, []);

  const startNewGame = useCallback(() => {
    ensureAudio();
    stopAllSfx();
    const g = gameRef.current;
    g.maze = cloneMaze();
    g.pelletsLeft = countPellets(g.maze);
    g.score = 0;
    g.lives = 3;
    g.level = 1;
    g.status = 'ready';
    g.phaseDuration = SFX_DURATION_MS.start;
    g.phaseTimer = SFX_DURATION_MS.start;
    g.deathPopPlayed = false;
    g.tick = 0;
    resetPositions();
    setScore(0);
    setLives(3);
    setLevel(1);
    setStatus('ready');
    playSfx('start', { volume: 0.25, singleton: true });
  }, [ensureAudio, resetPositions]);

  const startNextLevel = useCallback(() => {
    stopSfx('intermission');
    const g = gameRef.current;
    g.maze = cloneMaze();
    g.pelletsLeft = countPellets(g.maze);
    g.level += 1;
    g.status = 'ready';
    g.phaseDuration = 1600;
    g.phaseTimer = 1600;
    g.deathPopPlayed = false;
    resetPositions();
    setLevel(g.level);
    setStatus('ready');
  }, [resetPositions]);

  const togglePause = useCallback(() => {
    const g = gameRef.current;
    if (g.status === 'playing') {
      g.status = 'paused';
      setStatus('paused');
    } else if (g.status === 'paused') {
      g.status = 'playing';
      setStatus('playing');
    }
  }, []);

  const queueDirection = useCallback(
    (dir) => {
      ensureAudio();
      const g = gameRef.current;
      g.pac.nextDir = dir;
      if (g.status === 'idle') {
        startNewGame();
      }
    },
    [ensureAudio, startNewGame]
  );

  // Sync mute state with global arcade sound engine
  useEffect(() => subscribeSound(setSoundOn), []);

  // Initialize game state once on mount (do NOT depend on highScore, or beating
  // the high score mid-game would reset Pac-Man and all ghosts!)
  useEffect(() => {
    try {
      gameRef.current.highScore = Number(localStorage.getItem(HIGH_SCORE_KEY) || 0);
    } catch {
      gameRef.current.highScore = 0;
    }
    gameRef.current.pelletsLeft = countPellets(gameRef.current.maze);
    resetPositions();
  }, [resetPositions]);

  // Stop lingering audio when unmounting the arcade page
  useEffect(() => () => stopAllSfx(), []);

  // Keyboard controls
  useEffect(() => {
    const onKeyDown = (e) => {
      const key = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) {
        e.preventDefault();
      }
      if (key === 'arrowup' || key === 'w') queueDirection('up');
      else if (key === 'arrowdown' || key === 's') queueDirection('down');
      else if (key === 'arrowleft' || key === 'a') queueDirection('left');
      else if (key === 'arrowright' || key === 'd') queueDirection('right');
      else if (key === 'p') togglePause();
      else if (key === ' ' || key === 'enter') {
        const st = gameRef.current.status;
        if (st === 'idle' || st === 'gameover') startNewGame();
        else if (st === 'levelup') startNextLevel();
        else if (st === 'paused') togglePause();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [queueDirection, startNewGame, startNextLevel, togglePause]);

  // Main game loop + canvas rendering
  useEffect(() => {
    let rafId;
    let lastTime = performance.now();
    let stepAccumulator = 0;

    const movePac = (g) => {
      const p = g.pac;
      p.prevX = p.x;
      p.prevY = p.y;

      // Try buffered direction first
      const nextVec = DIRS[p.nextDir];
      if (!isWallFor(g.maze, p.x + nextVec.x, p.y + nextVec.y, false)) {
        p.dir = p.nextDir;
      }

      const vec = DIRS[p.dir];
      let nx = p.x + vec.x;
      let ny = p.y + vec.y;

      // Tunnel wrap
      if (nx < 0) nx = COLS - 1;
      else if (nx >= COLS) nx = 0;

      if (!isWallFor(g.maze, nx, ny, false)) {
        p.x = nx;
        p.y = ny;
      }

      // Eat pellet / power pellet
      const cell = g.maze[p.y][p.x];
      if (cell === '.' || cell === 'o') {
        g.maze[p.y][p.x] = ' ';
        g.pelletsLeft -= 1;
        if (cell === '.') {
          g.score += 10;
          playWaka(0.18);
        } else {
          g.score += 50;
          g.frightenedTimer = 42; // ticks (~6.5s)
          g.ghostCombo = 0;
          // Reverse ghosts on power pellet pickup (classic arcade feel)
          const opp = { up: 'down', down: 'up', left: 'right', right: 'left' };
          for (const gh of g.ghosts) {
            if (gh.releaseDelay <= 0) {
              gh.dir = opp[gh.dir] || gh.dir;
            }
          }
          playSfx('eat_fruit', { volume: 0.26 });
        }
        setScore(g.score);
        syncHighScore(g.score);

        if (g.pelletsLeft <= 0) {
          g.score += 500;
          setScore(g.score);
          syncHighScore(g.score);
          g.status = 'levelup';
          setStatus('levelup');
          playSfx('intermission', { volume: 0.25 });
        }
      }
    };

    const moveGhosts = (g) => {
      const opp = { up: 'down', down: 'up', left: 'right', right: 'left' };

      for (const gh of g.ghosts) {
        gh.prevX = gh.x;
        gh.prevY = gh.y;

        if (gh.releaseDelay > 0) {
          gh.releaseDelay -= 1;
          continue;
        }
        // Exit ghost house automatically
        if (g.maze[gh.y][gh.x] === 'G' || g.maze[gh.y][gh.x] === '-') {
          if (gh.x < 9) gh.x += 1;
          else if (gh.x > 9) gh.x -= 1;
          else gh.y -= 1;
          continue;
        }

        // Slow ghosts slightly when frightened
        if (g.frightenedTimer > 0 && g.tick % 2 === 0) continue;

        const choices = Object.keys(DIRS).filter((d) => {
          const v = DIRS[d];
          const nx = gh.x + v.x;
          const ny = gh.y + v.y;
          if (isWallFor(g.maze, nx, ny, false)) return false;
          return d !== opp[gh.dir];
        });

        const valid =
          choices.length > 0
            ? choices
            : Object.keys(DIRS).filter((d) => {
                const v = DIRS[d];
                return !isWallFor(g.maze, gh.x + v.x, gh.y + v.y, false);
              });

        if (valid.length === 0) continue;

        let chosen = valid[Math.floor(Math.random() * valid.length)];
        // Simple chase/flee heuristic
        if (Math.random() < (g.frightenedTimer > 0 ? 0.6 : 0.65)) {
          let bestDist = g.frightenedTimer > 0 ? -Infinity : Infinity;
          for (const d of valid) {
            const v = DIRS[d];
            const dist = Math.hypot(g.pac.x - (gh.x + v.x), g.pac.y - (gh.y + v.y));
            if (g.frightenedTimer > 0 ? dist > bestDist : dist < bestDist) {
              bestDist = dist;
              chosen = d;
            }
          }
        }

        gh.dir = chosen;
        gh.x += DIRS[chosen].x;
        gh.y += DIRS[chosen].y;

        if (gh.x < 0) gh.x = COLS - 1;
        else if (gh.x >= COLS) gh.x = 0;
      }
    };

    const checkCollisions = (g) => {
      for (const gh of g.ghosts) {
        if (gh.x === g.pac.x && gh.y === g.pac.y) {
          if (g.frightenedTimer > 0) {
            g.ghostCombo += 1;
            const bonus = 200 * Math.pow(2, g.ghostCombo - 1);
            g.score += bonus;
            setScore(g.score);
            syncHighScore(g.score);
            gh.x = 9;
            gh.y = 9;
            gh.prevX = 9;
            gh.prevY = 9;
            gh.dir = 'up';
            gh.releaseDelay = 8;
            playSfx('eat_ghost', { volume: 0.3 });
          } else {
            // Freeze board and play authentic death sequence before respawn / gameover
            g.status = 'dying';
            g.phaseDuration = SFX_DURATION_MS.death_0 + SFX_DURATION_MS.death_1;
            g.phaseTimer = g.phaseDuration;
            g.deathPopPlayed = false;
            setStatus('dying');
            stopSfx('start');
            stopSfx('eat_fruit');
            playSfx('death_0', { volume: 0.28, singleton: true });
            return;
          }
        }
      }
    };

    const lerpPos = (entity, t) => {
      const px = entity.prevX ?? entity.x;
      const py = entity.prevY ?? entity.y;
      const dx = entity.x - px;
      const dy = entity.y - py;
      // Don't interpolate across the horizontal tunnel wrap
      if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
        return { x: entity.x, y: entity.y };
      }
      return { x: px + dx * t, y: py + dy * t };
    };

    const draw = (ctx, g, now, alpha) => {
      ctx.fillStyle = '#050712';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      // Draw maze walls, pellets, and gate
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const cell = g.maze[r][c];
          const x = c * TILE;
          const y = r * TILE;

          if (cell === '#') {
            ctx.fillStyle = '#182b9c';
            ctx.fillRect(x + 1, y + 1, TILE - 2, TILE - 2);
            ctx.strokeStyle = '#00f0ff';
            ctx.lineWidth = 1.6;
            ctx.strokeRect(x + 2.5, y + 2.5, TILE - 5, TILE - 5);
          } else if (cell === '-') {
            ctx.fillStyle = '#ff3b9a';
            ctx.fillRect(x, y + TILE / 2 - 2, TILE, 4);
          } else if (cell === '.') {
            ctx.fillStyle = '#ffe600';
            ctx.beginPath();
            ctx.arc(x + TILE / 2, y + TILE / 2, 2.7, 0, Math.PI * 2);
            ctx.fill();
          } else if (cell === 'o') {
            const pulse = 5 + Math.sin(now / 140) * 1.8;
            ctx.fillStyle = '#fff7e8';
            ctx.beginPath();
            ctx.arc(x + TILE / 2, y + TILE / 2, pulse, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // Draw Pac-Man (smoothly interpolated while playing, shrinking while dying)
      const pacPos = g.status === 'playing' ? lerpPos(g.pac, alpha) : g.pac;
      const px = pacPos.x * TILE + TILE / 2;
      const py = pacPos.y * TILE + TILE / 2;
      const angle = DIRS[g.pac.dir].angle;

      if (g.status === 'dying') {
        const progress = Math.min(1, Math.max(0, 1 - g.phaseTimer / Math.max(1, g.phaseDuration)));
        const dieMouth = 0.2 + progress * (Math.PI - 0.05);
        if (progress < 0.96) {
          ctx.fillStyle = '#ffe600';
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.arc(px, py, TILE * 0.43 * (1 - progress * 0.25), angle + dieMouth, angle + Math.PI * 2 - dieMouth);
          ctx.closePath();
          ctx.fill();
        }
      } else {
        const mouthOpen =
          g.status === 'playing' ? 0.15 + Math.abs(Math.sin(now / 95)) * 0.55 : 0.35;
        ctx.fillStyle = '#ffe600';
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.arc(px, py, TILE * 0.43, angle + mouthOpen, angle + Math.PI * 2 - mouthOpen);
        ctx.closePath();
        ctx.fill();
      }

      // Draw Ghosts (hidden during final stretch of death animation)
      if (g.status !== 'dying') {
      for (const gh of g.ghosts) {
        const ghPos = g.status === 'playing' ? lerpPos(gh, alpha) : gh;
        const gx = ghPos.x * TILE + TILE / 2;
        const gy = ghPos.y * TILE + TILE / 2;
        const isFright = g.frightenedTimer > 0;
        const flashWhite = isFright && g.frightenedTimer < 12 && Math.floor(now / 140) % 2 === 0;

        ctx.fillStyle = isFright ? (flashWhite ? '#ffffff' : '#2563eb') : gh.color;
        ctx.beginPath();
        ctx.arc(gx, gy - 2, TILE * 0.4, Math.PI, 0, false);
        ctx.lineTo(gx + TILE * 0.4, gy + TILE * 0.38);
        ctx.lineTo(gx + TILE * 0.2, gy + TILE * 0.24);
        ctx.lineTo(gx, gy + TILE * 0.38);
        ctx.lineTo(gx - TILE * 0.2, gy + TILE * 0.24);
        ctx.lineTo(gx - TILE * 0.4, gy + TILE * 0.38);
        ctx.closePath();
        ctx.fill();

        // Eyes
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(gx - 4, gy - 3, 2.7, 0, Math.PI * 2);
        ctx.arc(gx + 4, gy - 3, 2.7, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = isFright ? '#ffe600' : '#0e0e0e';
        ctx.beginPath();
        ctx.arc(gx - 4 + DIRS[gh.dir].x, gy - 3 + DIRS[gh.dir].y, 1.3, 0, Math.PI * 2);
        ctx.arc(gx + 4 + DIRS[gh.dir].x, gy - 3 + DIRS[gh.dir].y, 1.3, 0, Math.PI * 2);
        ctx.fill();
      }
      }

      // Classic golden READY! prompt below ghost house during start/respawn music
      if (g.status === 'ready') {
        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = 'bold 16px "Press Start 2P", "Space Mono", monospace';
        ctx.fillStyle = '#050712';
        ctx.fillRect(CANVAS_W / 2 - 58, 11 * TILE + 2, 116, TILE - 4);
        ctx.fillStyle = '#ffe600';
        ctx.fillText('READY!', CANVAS_W / 2, 11 * TILE + TILE / 2 + 1);
        ctx.restore();
      }
    };

    const loop = (now) => {
      // Clamp dt to prevent huge jumps after tab switch or pause
      const dt = Math.min(now - lastTime, 250);
      lastTime = now;
      const g = gameRef.current;
      const tickMs = Math.max(105, 165 - (g.level - 1) * 10);

      if (g.status === 'ready') {
        stepAccumulator = 0;
        g.phaseTimer -= dt;
        if (g.phaseTimer <= 0) {
          g.phaseTimer = 0;
          g.status = 'playing';
          setStatus('playing');
        }
      } else if (g.status === 'dying') {
        stepAccumulator = 0;
        g.phaseTimer -= dt;
        if (!g.deathPopPlayed && g.phaseTimer <= SFX_DURATION_MS.death_1) {
          g.deathPopPlayed = true;
          playSfx('death_1', { volume: 0.28, singleton: true });
        }
        if (g.phaseTimer <= 0) {
          g.phaseTimer = 0;
          g.lives -= 1;
          setLives(g.lives);
          if (g.lives <= 0) {
            g.status = 'gameover';
            setStatus('gameover');
          } else {
            resetPositions();
            g.status = 'ready';
            g.phaseDuration = 1400;
            g.phaseTimer = 1400;
            setStatus('ready');
          }
        }
      } else if (g.status === 'playing') {
        stepAccumulator += dt;
        while (stepAccumulator >= tickMs) {
          stepAccumulator -= tickMs;
          g.tick += 1;
          if (g.frightenedTimer > 0) g.frightenedTimer -= 1;
          movePac(g);
          if (g.status !== 'playing') break;
          checkCollisions(g);
          if (g.status !== 'playing') break;
          moveGhosts(g);
          checkCollisions(g);
        }
      } else {
        stepAccumulator = 0;
      }

      const alpha = g.status === 'playing' ? Math.min(1, stepAccumulator / tickMs) : 1;
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) draw(ctx, g, now, alpha);
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [resetPositions, syncHighScore]);

  return (
    <div className="flex flex-col items-center gap-4" data-sfx-scope="none">
      {/* Top Arcade Score HUD */}
      <div className="grid w-full max-w-[456px] grid-cols-4 gap-2 rounded-xl border-4 border-ink bg-ink p-2.5 text-center font-pixel text-[8px] text-white sm:text-[9px]">
        <div>
          <span className="block text-popCyan">SCORE</span>
          <span className="mt-1 block text-popYellow">{score}</span>
        </div>
        <div>
          <span className="block text-popPink">HIGH</span>
          <span className="mt-1 block text-white">{highScore}</span>
        </div>
        <div>
          <span className="block text-popGreen">LVL</span>
          <span className="mt-1 block text-white">{level}</span>
        </div>
        <div>
          <span className="block text-popYellow">LIVES</span>
          <span className="mt-1 block text-popYellow">
            {Array.from({ length: Math.max(0, lives) })
              .map(() => '●')
              .join(' ') || '0'}
          </span>
        </div>
      </div>

      {/* CRT Canvas Screen */}
      <div className="relative w-full max-w-[456px] overflow-hidden rounded-xl border-4 border-popCyan bg-[#050712] shadow-[0_0_28px_rgba(0,240,255,0.28)]">
        <canvas
          ref={canvasRef}
          width={CANVAS_W}
          height={CANVAS_H}
          className="block h-auto w-full"
          style={{ imageRendering: 'pixelated' }}
        />

        {/* Overlay States (hidden during active play, READY! intro, and dying animation) */}
        {status !== 'playing' && status !== 'ready' && status !== 'dying' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#050712]/80 p-4 text-center backdrop-blur-[1px]">
            {status === 'idle' && (
              <>
                <div className="font-display text-5xl tracking-wider text-popYellow">
                  PAC-MAN
                </div>
                <p className="mt-2 font-pixel text-[9px] text-popCyan">
                  COMFIESTA 2026 ARCADE
                </p>
                <button
                  type="button"
                  onClick={startNewGame}
                  className="comic-border comic-shadow-sm comic-press mt-5 inline-flex items-center gap-2 rounded-lg bg-popYellow px-5 py-2.5 font-pixel text-[10px] uppercase text-ink"
                >
                  <Play className="h-4 w-4 fill-ink" />
                  Insert Coin · Start
                </button>
              </>
            )}

            {status === 'paused' && (
              <>
                <div className="font-display text-5xl text-popCyan">PAUSED</div>
                <button
                  type="button"
                  onClick={togglePause}
                  className="comic-border comic-shadow-sm mt-4 inline-flex items-center gap-2 rounded-lg bg-popGreen px-5 py-2.5 font-pixel text-[10px] uppercase text-ink"
                >
                  <Play className="h-4 w-4 fill-ink" />
                  Resume
                </button>
              </>
            )}

            {status === 'gameover' && (
              <>
                <div className="font-display text-5xl text-popRed">GAME OVER</div>
                <p className="mt-2 font-pixel text-[10px] text-popYellow">
                  FINAL SCORE: {score}
                </p>
                <button
                  type="button"
                  onClick={startNewGame}
                  className="comic-border comic-shadow-sm comic-press mt-5 inline-flex items-center gap-2 rounded-lg bg-popPink px-5 py-2.5 font-pixel text-[10px] uppercase text-white"
                >
                  <RotateCcw className="h-4 w-4" />
                  Play Again
                </button>
              </>
            )}

            {status === 'levelup' && (
              <>
                <div className="font-display text-5xl text-popGreen">STAGE CLEAR!</div>
                <p className="mt-2 font-pixel text-[10px] text-popYellow">
                  +500 BONUS
                </p>
                <button
                  type="button"
                  onClick={startNextLevel}
                  className="comic-border comic-shadow-sm comic-press mt-5 inline-flex items-center gap-2 rounded-lg bg-popYellow px-5 py-2.5 font-pixel text-[10px] uppercase text-ink"
                >
                  <Play className="h-4 w-4 fill-ink" />
                  Next Level
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {/* Controls Row */}
      <div className="flex w-full max-w-[456px] flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-[11px] font-bold text-slate-300">
          Arrow Keys / WASD · P = Pause
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => toggleSound()}
            className="comic-border inline-flex items-center gap-1 rounded bg-paper px-2.5 py-1.5 font-mono text-[11px] font-bold text-ink"
            aria-label={soundOn ? 'Mute sound' : 'Enable sound'}
          >
            {soundOn ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            {soundOn ? 'SFX ON' : 'MUTED'}
          </button>
          <button
            type="button"
            onClick={togglePause}
            disabled={status !== 'playing' && status !== 'paused'}
            className="comic-border inline-flex items-center gap-1 rounded bg-popCyan px-2.5 py-1.5 font-mono text-[11px] font-bold text-ink disabled:opacity-40"
          >
            {status === 'paused' ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
            {status === 'paused' ? 'Resume' : 'Pause'}
          </button>
          <button
            type="button"
            onClick={startNewGame}
            className="comic-border inline-flex items-center gap-1 rounded bg-popYellow px-2.5 py-1.5 font-mono text-[11px] font-bold text-ink"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        </div>
      </div>

      {/* Mobile Touch D-Pad */}
      <div className="mt-6 grid grid-cols-3 gap-2 sm:hidden">
        <div />
        <button
          type="button"
          onClick={() => queueDirection('up')}
          className="comic-border comic-shadow-sm flex h-12 w-12 items-center justify-center rounded-lg bg-popYellow text-ink active:translate-y-0.5"
          aria-label="Move Up"
        >
          <ArrowUp className="h-5 w-5" />
        </button>
        <div />
        <button
          type="button"
          onClick={() => queueDirection('left')}
          className="comic-border comic-shadow-sm flex h-12 w-12 items-center justify-center rounded-lg bg-popYellow text-ink active:translate-y-0.5"
          aria-label="Move Left"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={() => queueDirection('down')}
          className="comic-border comic-shadow-sm flex h-12 w-12 items-center justify-center rounded-lg bg-popYellow text-ink active:translate-y-0.5"
          aria-label="Move Down"
        >
          <ArrowDown className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={() => queueDirection('right')}
          className="comic-border comic-shadow-sm flex h-12 w-12 items-center justify-center rounded-lg bg-popYellow text-ink active:translate-y-0.5"
          aria-label="Move Right"
        >
          <ArrowRight className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
}
