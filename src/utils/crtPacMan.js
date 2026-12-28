// Self-contained Pac-Man engine rendering to a 640x512 offscreen canvas
// (aspect 1.25, matching the 1.254 CRT glass) driving a THREE.CanvasTexture
// on the 3D arcade cabinet monitor. Rules/maze/colors mirror
// src/components/PacManGame.jsx so the standalone /arcade route plays identically.

import {
  SFX_DURATION_MS,
  isSoundEnabled,
  playSfx,
  playWaka,
  preloadSounds,
  stopAllSfx,
  stopSfx,
  unlockAudio,
} from './arcadeSounds.js';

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

const ROWS = BASE_MAZE.length; // 21
const COLS = BASE_MAZE[0].length; // 19
const TILE = 22;
const CANVAS_W = 640;
const CANVAS_H = 512;
const MAZE_W = COLS * TILE; // 418
const MAZE_H = ROWS * TILE; // 462
const OFFSET_X = (CANVAS_W - MAZE_W) / 2; // 111
const OFFSET_Y = (CANVAS_H - MAZE_H) / 2; // 25

const DIRS = {
  up: { x: 0, y: -1, angle: -Math.PI / 2 },
  down: { x: 0, y: 1, angle: Math.PI / 2 },
  left: { x: -1, y: 0, angle: Math.PI },
  right: { x: 1, y: 0, angle: 0 },
};

const GHOST_COLORS = ['#ff2a2a', '#ff77cc', '#00f0ff', '#ff9f1c'];
const HIGH_SCORE_KEY = 'comfiesta_pacman_high';
const CRT_FONT = 'bold 14px "Space Mono", monospace';
const CRT_FONT_BIG = 'bold 17px "Space Mono", monospace';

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

function loadHighScore() {
  try {
    return Number(localStorage.getItem(HIGH_SCORE_KEY) || 0) || 0;
  } catch {
    return 0;
  }
}

export function createCrtPacMan(onStateChange) {
  const canvas = document.createElement('canvas');
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;
  const ctx = canvas.getContext('2d');

  let soundOn = isSoundEnabled();
  let lastTime = null;
  let stepAccumulator = 0;
  let attractDrawn = false;
  let lastDrawTime = null;

  const g = {
    maze: cloneMaze(),
    pelletsLeft: 0,
    score: 0,
    highScore: loadHighScore(),
    lives: 3,
    level: 1,
    status: 'idle', // idle | ready | playing | paused | dying | gameover | levelup
    phaseTimer: 0,
    phaseDuration: 0,
    deathPopPlayed: false,
    frightenedTimer: 0,
    ghostCombo: 0,
    tick: 0,
    pac: { x: 9, y: 15, prevX: 9, prevY: 15, dir: 'left', nextDir: 'left' },
    ghosts: [],
  };
  g.pelletsLeft = countPellets(g.maze);

  function getState() {
    return {
      status: g.status,
      score: g.score,
      highScore: g.highScore,
      lives: g.lives,
      level: g.level,
      soundOn,
    };
  }

  function emit() {
    if (typeof onStateChange === 'function') {
      onStateChange(getState());
    }
  }

  function ensureAudio() {
    if (!soundOn) return;
    unlockAudio();
    preloadSounds(['eat_dot_0', 'eat_dot_1', 'eat_fruit', 'eat_ghost', 'death_0', 'start', 'intermission']);
  }

  function syncHighScore() {
    if (g.score > g.highScore) {
      g.highScore = g.score;
      try {
        localStorage.setItem(HIGH_SCORE_KEY, String(g.score));
      } catch {
        // ignore storage errors
      }
    }
  }

  function resetPositions() {
    g.pac = { x: 9, y: 15, prevX: 9, prevY: 15, dir: 'left', nextDir: 'left' };
    g.ghosts = [
      { x: 9, y: 7, prevX: 9, prevY: 7, dir: 'left', color: GHOST_COLORS[0], eaten: false, releaseDelay: 0 },
      { x: 8, y: 9, prevX: 8, prevY: 9, dir: 'up', color: GHOST_COLORS[1], eaten: false, releaseDelay: 4 },
      { x: 9, y: 9, prevX: 9, prevY: 9, dir: 'up', color: GHOST_COLORS[2], eaten: false, releaseDelay: 8 },
      { x: 10, y: 9, prevX: 10, prevY: 9, dir: 'up', color: GHOST_COLORS[3], eaten: false, releaseDelay: 12 },
    ];
    g.frightenedTimer = 0;
    g.ghostCombo = 0;
  }
  resetPositions();

  function startNewGame() {
    ensureAudio();
    stopAllSfx();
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
    stepAccumulator = 0;
    lastTime = null;
    lastDrawTime = null;
    resetPositions();
    emit();
    if (soundOn) playSfx('start', { volume: 0.25, singleton: true });
  }

  function startNextLevel() {
    stopSfx('intermission');
    g.maze = cloneMaze();
    g.pelletsLeft = countPellets(g.maze);
    g.level += 1;
    g.status = 'ready';
    g.phaseDuration = 1600;
    g.phaseTimer = 1600;
    g.deathPopPlayed = false;
    stepAccumulator = 0;
    lastTime = null;
    lastDrawTime = null;
    resetPositions();
    emit();
  }

  function togglePause() {
    if (g.status === 'playing') {
      g.status = 'paused';
      lastDrawTime = null;
      emit();
    } else if (g.status === 'paused') {
      g.status = 'playing';
      lastTime = null;
      lastDrawTime = null;
      emit();
    }
  }

  function queueDirection(dir) {
    if (!DIRS[dir]) return;
    ensureAudio();
    g.pac.nextDir = dir;
    if (g.status === 'idle') {
      startNewGame();
      g.pac.nextDir = dir; // startNewGame resets positions — keep the queued turn
    }
  }

  function handleActionKey() {
    if (g.status === 'idle' || g.status === 'gameover') {
      startNewGame();
    } else if (g.status === 'levelup') {
      startNextLevel();
    } else if (g.status === 'paused') {
      togglePause();
    }
  }

  function setSoundEnabled(enabled) {
    soundOn = Boolean(enabled);
    if (soundOn) ensureAudio();
    emit();
  }

  function movePac() {
    const p = g.pac;
    p.prevX = p.x;
    p.prevY = p.y;

    const nextVec = DIRS[p.nextDir];
    if (!isWallFor(g.maze, p.x + nextVec.x, p.y + nextVec.y, false)) {
      p.dir = p.nextDir;
    }

    const vec = DIRS[p.dir];
    let nx = p.x + vec.x;
    let ny = p.y + vec.y;

    if (nx < 0) nx = COLS - 1;
    else if (nx >= COLS) nx = 0;

    if (!isWallFor(g.maze, nx, ny, false)) {
      p.x = nx;
      p.y = ny;
    }

    const cell = g.maze[p.y][p.x];
    if (cell === '.' || cell === 'o') {
      g.maze[p.y][p.x] = ' ';
      g.pelletsLeft -= 1;
      if (cell === '.') {
        g.score += 10;
        if (soundOn) playWaka(0.18);
      } else {
        g.score += 50;
        g.frightenedTimer = 42; // ticks (~6.5s)
        g.ghostCombo = 0;
        const opp = { up: 'down', down: 'up', left: 'right', right: 'left' };
        for (const gh of g.ghosts) {
          if (gh.releaseDelay <= 0) {
            gh.dir = opp[gh.dir] || gh.dir;
          }
        }
        if (soundOn) playSfx('eat_fruit', { volume: 0.26 });
      }
      syncHighScore();
      emit();

      if (g.pelletsLeft <= 0) {
        g.score += 500;
        syncHighScore();
        g.status = 'levelup';
        emit();
        if (soundOn) playSfx('intermission', { volume: 0.25 });
      }
    }
  }

  function moveGhosts() {
    const opp = { up: 'down', down: 'up', left: 'right', right: 'left' };

    for (const gh of g.ghosts) {
      gh.prevX = gh.x;
      gh.prevY = gh.y;

      if (gh.releaseDelay > 0) {
        gh.releaseDelay -= 1;
        continue;
      }
      if (g.maze[gh.y][gh.x] === 'G' || g.maze[gh.y][gh.x] === '-') {
        if (gh.x < 9) gh.x += 1;
        else if (gh.x > 9) gh.x -= 1;
        else gh.y -= 1;
        continue;
      }

      if (g.frightenedTimer > 0 && g.tick % 2 === 0) continue;

      const choices = Object.keys(DIRS).filter((d) => {
        const v = DIRS[d];
        const nx = gh.x + v.x;
        const ny = gh.y + v.y;
        if (nx < 0 || nx >= COLS) return true; // tunnel mouth counts as open
        if (isWallFor(g.maze, nx, ny, false)) return false;
        return d !== opp[gh.dir];
      });

      const valid =
        choices.length > 0
          ? choices
          : Object.keys(DIRS).filter((d) => {
              const v = DIRS[d];
              const nx = gh.x + v.x;
              const ny = gh.y + v.y;
              if (nx < 0 || nx >= COLS) return true;
              return !isWallFor(g.maze, nx, ny, false);
            });

      if (valid.length === 0) continue;

      let chosen = valid[Math.floor(Math.random() * valid.length)];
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
  }

  function checkCollisions() {
    for (const gh of g.ghosts) {
      if (gh.x === g.pac.x && gh.y === g.pac.y) {
        if (g.frightenedTimer > 0) {
          g.ghostCombo += 1;
          const bonus = 200 * Math.pow(2, g.ghostCombo - 1);
          g.score += bonus;
          syncHighScore();
          emit();
          gh.x = 9;
          gh.y = 9;
          gh.prevX = 9;
          gh.prevY = 9;
          gh.dir = 'up';
          gh.releaseDelay = 8;
          if (soundOn) playSfx('eat_ghost', { volume: 0.3 });
        } else {
          // Freeze board and play authentic death sequence before respawn / gameover
          g.status = 'dying';
          g.phaseDuration = SFX_DURATION_MS.death_0 + SFX_DURATION_MS.death_1;
          g.phaseTimer = g.phaseDuration;
          g.deathPopPlayed = false;
          stopSfx('start');
          stopSfx('eat_fruit');
          if (soundOn) playSfx('death_0', { volume: 0.28, singleton: true });
          emit();
          return;
        }
      }
    }
  }

  function lerpPos(entity, t) {
    const px = entity.prevX ?? entity.x;
    const py = entity.prevY ?? entity.y;
    const dx = entity.x - px;
    const dy = entity.y - py;
    // Don't interpolate across the horizontal tunnel wrap
    if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
      return { x: entity.x, y: entity.y };
    }
    return { x: px + dx * t, y: py + dy * t };
  }

  function drawSideStrips() {
    ctx.font = CRT_FONT;
    // Left strip (x 12..99, right-aligned at x=99)
    ctx.textAlign = 'right';
    ctx.fillStyle = '#00f0ff';
    ctx.fillText('SCORE', 99, 168);
    ctx.fillStyle = '#ff3b9a';
    ctx.fillText('HIGH', 99, 238);
    ctx.font = CRT_FONT_BIG;
    ctx.fillStyle = '#ffe600';
    ctx.fillText(String(g.score), 99, 192);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(String(g.highScore), 99, 262);

    // Right strip (x 541..628, centered at x=584)
    ctx.textAlign = 'center';
    ctx.font = CRT_FONT;
    ctx.fillStyle = '#22c55e';
    ctx.fillText('LVL', 584, 168);
    ctx.fillStyle = '#ffe600';
    ctx.fillText('LIVES', 584, 238);
    ctx.font = CRT_FONT_BIG;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(String(g.level), 584, 192);
    ctx.fillStyle = '#ffe600';
    const livesText =
      Array.from({ length: Math.max(0, g.lives) })
        .map(() => '●')
        .join(' ') || '0';
    ctx.fillText(livesText, 584, 262);
    ctx.textAlign = 'left';
  }

  // Mobile (portrait/narrow) prompts read "TAP TO ..." inside the game
  // canvas itself — no external HUD bubble needed, tap-anywhere acts.
  function isTouchViewport() {
    return (
      typeof window !== 'undefined' &&
      (window.innerWidth < 640 || window.innerWidth / Math.max(window.innerHeight, 1) < 0.85)
    );
  }

  function drawStatusOverlay(now) {
    if (g.status === 'playing' || g.status === 'ready' || g.status === 'dying') return;
    const touch = isTouchViewport();

    const panelW = 348;
    const panelH = 156;
    const panelX = (CANVAS_W - panelW) / 2;
    const panelY = (CANVAS_H - panelH) / 2;

    ctx.fillStyle = 'rgba(5, 7, 18, 0.78)';
    ctx.fillRect(panelX, panelY, panelW, panelH);
    ctx.strokeStyle = '#00f0ff';
    ctx.lineWidth = 3;
    ctx.strokeRect(panelX, panelY, panelW, panelH);

    ctx.textAlign = 'center';
    ctx.font = CRT_FONT_BIG;

    if (g.status === 'idle') {
      const blink = Math.floor(now / 500) % 2 === 0;
      ctx.fillStyle = '#ffe600';
      ctx.font = 'bold 34px "Space Mono", monospace';
      ctx.fillText('PAC-MAN', CANVAS_W / 2, panelY + 52);
      ctx.font = CRT_FONT;
      ctx.fillStyle = '#ffffff';
      ctx.fillText('COMFIESTA 2026', CANVAS_W / 2, panelY + 84);
      if (blink) {
        ctx.fillStyle = '#00f0ff';
        ctx.fillText(touch ? 'TAP TO START' : 'PRESS START', CANVAS_W / 2, panelY + 122);
      }
    } else if (g.status === 'paused') {
      ctx.fillStyle = '#00f0ff';
      ctx.font = 'bold 30px "Space Mono", monospace';
      ctx.fillText('PAUSED', CANVAS_W / 2, panelY + 66);
      ctx.font = CRT_FONT;
      ctx.fillStyle = '#ffffff';
      ctx.fillText(touch ? 'TAP TO RESUME' : 'PRESS P / ENTER', CANVAS_W / 2, panelY + 106);
    } else if (g.status === 'gameover') {
      ctx.fillStyle = '#ff2a2a';
      ctx.font = 'bold 30px "Space Mono", monospace';
      ctx.fillText('GAME OVER', CANVAS_W / 2, panelY + 58);
      ctx.font = CRT_FONT;
      ctx.fillStyle = '#ffe600';
      ctx.fillText(`SCORE: ${g.score}`, CANVAS_W / 2, panelY + 92);
      ctx.fillStyle = '#00f0ff';
      ctx.fillText(touch ? 'TAP TO RETRY' : 'PRESS START', CANVAS_W / 2, panelY + 126);
    } else if (g.status === 'levelup') {
      ctx.fillStyle = '#22c55e';
      ctx.font = 'bold 28px "Space Mono", monospace';
      ctx.fillText('STAGE CLEAR', CANVAS_W / 2, panelY + 62);
      ctx.font = CRT_FONT;
      ctx.fillStyle = '#ffe600';
      ctx.fillText('+500 BONUS', CANVAS_W / 2, panelY + 96);
      ctx.fillStyle = '#00f0ff';
      ctx.fillText(touch ? 'TAP TO CONTINUE' : 'PRESS ENTER', CANVAS_W / 2, panelY + 126);
    }
    ctx.textAlign = 'left';
  }

  function draw(now, alpha) {
    if (!ctx) return;
    ctx.fillStyle = '#050712';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    ctx.save();
    ctx.translate(OFFSET_X, OFFSET_Y);

    // Maze walls, pellets, and gate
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
          ctx.arc(x + TILE / 2, y + TILE / 2, 2.5, 0, Math.PI * 2);
          ctx.fill();
        } else if (cell === 'o') {
          const pulse = 4.6 + Math.sin(now / 140) * 1.7;
          ctx.fillStyle = '#fff7e8';
          ctx.beginPath();
          ctx.arc(x + TILE / 2, y + TILE / 2, pulse, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Faint maze preview behind the attract overlay
    if (g.status === 'idle') {
      ctx.fillStyle = 'rgba(5, 7, 18, 0.5)';
      ctx.fillRect(0, 0, MAZE_W, MAZE_H);
    }

    // Pac-Man (smoothly interpolated while playing, shrinking while dying)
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

    // Ghosts (hidden during death animation)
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
      ctx.font = 'bold 14px "Space Mono", monospace';
      ctx.fillStyle = '#050712';
      ctx.fillRect(MAZE_W / 2 - 46, 11 * TILE + 2, 92, TILE - 4);
      ctx.fillStyle = '#ffe600';
      ctx.fillText('READY!', MAZE_W / 2, 11 * TILE + TILE / 2 + 1);
      ctx.restore();
    }

    ctx.restore();

    // Glowing cyan frame around the maze
    ctx.strokeStyle = '#00f0ff';
    ctx.lineWidth = 3;
    ctx.shadowColor = '#00f0ff';
    ctx.shadowBlur = 8;
    ctx.strokeRect(OFFSET_X, OFFSET_Y, MAZE_W, MAZE_H);
    ctx.shadowBlur = 0;

    drawSideStrips();
    drawStatusOverlay(now);

    // Inner CRT vignette
    const vignette = ctx.createRadialGradient(
      CANVAS_W / 2,
      CANVAS_H / 2,
      CANVAS_H * 0.32,
      CANVAS_W / 2,
      CANVAS_H / 2,
      CANVAS_H * 0.75,
    );
    vignette.addColorStop(0, 'rgba(0,0,0,0)');
    vignette.addColorStop(1, 'rgba(0,0,0,0.38)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // Ultra-light horizontal scanlines
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    for (let y = 0; y < CANVAS_H; y += 4) {
      ctx.fillRect(0, y, CANVAS_W, 1);
    }
  }

  function drawAttract() {
    g.maze = cloneMaze();
    g.pelletsLeft = countPellets(g.maze);
    g.status = 'idle';
    resetPositions();
    draw(performance.now(), 1);
    attractDrawn = true;
  }

  function update(nowMs, isActive) {
    if (!isActive) {
      // Attract screen only: draw once, then stop touching the texture
      if (!attractDrawn) {
        draw(nowMs, 1);
        attractDrawn = true;
        return true;
      }
      return false;
    }

    attractDrawn = false;
    const now = typeof nowMs === 'number' ? nowMs : performance.now();
    if (lastTime === null) lastTime = now;
    const dt = Math.min(now - lastTime, 250);
    lastTime = now;
    const tickMs = Math.max(105, 165 - (g.level - 1) * 10);

    if (g.status === 'ready') {
      stepAccumulator = 0;
      g.phaseTimer -= dt;
      if (g.phaseTimer <= 0) {
        g.phaseTimer = 0;
        g.status = 'playing';
        emit();
      }
    } else if (g.status === 'dying') {
      stepAccumulator = 0;
      g.phaseTimer -= dt;
      if (!g.deathPopPlayed && g.phaseTimer <= SFX_DURATION_MS.death_1) {
        g.deathPopPlayed = true;
        if (soundOn) playSfx('death_1', { volume: 0.28, singleton: true });
      }
      if (g.phaseTimer <= 0) {
        g.phaseTimer = 0;
        g.lives -= 1;
        if (g.lives <= 0) {
          g.status = 'gameover';
        } else {
          resetPositions();
          g.status = 'ready';
          g.phaseDuration = 1400;
          g.phaseTimer = 1400;
        }
        emit();
      }
    } else if (g.status === 'playing') {
      stepAccumulator += dt;
      while (stepAccumulator >= tickMs) {
        stepAccumulator -= tickMs;
        g.tick += 1;
        if (g.frightenedTimer > 0) g.frightenedTimer -= 1;
        movePac();
        if (g.status !== 'playing') break;
        checkCollisions();
        if (g.status !== 'playing') break;
        moveGhosts();
        checkCollisions();
        if (g.status !== 'playing') break;
      }
    } else {
      stepAccumulator = 0;
    }

    // Overhead guard: while not actively playing (paused/gameover/idle/
    // levelup on the CRT) the image is effectively still — only redraw at
    // ~4fps for the blinking prompt text instead of every rAF frame.
    // Live redraw-every-frame only happens during actual gameplay.
    if (g.status !== 'playing' && g.status !== 'ready' && g.status !== 'dying') {
      if (lastDrawTime !== null && now - lastDrawTime < 250) {
        return false;
      }
      lastDrawTime = now;
      draw(now, 1);
      return true;
    }

    lastDrawTime = now;
    const alpha = Math.min(1, stepAccumulator / tickMs);
    draw(now, alpha);
    return true;
  }

  function dispose() {
    // Shared arcadeSounds AudioContext stays alive across the site
  }

  return {
    canvas,
    startNewGame,
    startNextLevel,
    togglePause,
    queueDirection,
    handleActionKey,
    setSoundEnabled,
    getState,
    update,
    drawAttract,
    dispose,
  };
}
