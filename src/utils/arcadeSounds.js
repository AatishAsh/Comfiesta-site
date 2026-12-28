// Shared Pac-Man arcade sound engine using real .wav assets in public/assets/sounds/
// Used exclusively by the Pac-Man arcade games (3D CRT cabinet & /arcade route).

const SFX_STORAGE_KEY = 'comfiesta_sfx_enabled';

const SOUND_FILES = {
  credit: './assets/sounds/credit.wav',
  start: './assets/sounds/start.wav',
  eat_dot_0: './assets/sounds/eat_dot_0.wav',
  eat_dot_1: './assets/sounds/eat_dot_1.wav',
  eat_fruit: './assets/sounds/eat_fruit.wav',
  eat_ghost: './assets/sounds/eat_ghost.wav',
  death_0: './assets/sounds/death_0.wav',
  death_1: './assets/sounds/death_1.wav',
  extend: './assets/sounds/extend.wav',
  fright: './assets/sounds/fright.wav',
  intermission: './assets/sounds/intermission.wav',
};

// Approximate durations (ms) matching the real .wav headers
export const SFX_DURATION_MS = {
  start: 4210,
  death_0: 2950,
  death_1: 200,
  intermission: 5280,
};

let audioCtx = null;
const bufferCache = new Map();
const pendingLoads = new Map();
const activeSources = new Map(); // name -> Set<AudioBufferSourceNode>
let wakaIndex = 0;

let soundEnabled = (() => {
  if (typeof window === 'undefined') return true;
  try {
    const saved = localStorage.getItem(SFX_STORAGE_KEY);
    return saved === null ? true : saved === 'true';
  } catch {
    return true;
  }
})();

const listeners = new Set();

function notify() {
  for (const cb of listeners) cb(soundEnabled);
}

export function isSoundEnabled() {
  return soundEnabled;
}

export function setSoundEnabled(next) {
  soundEnabled = Boolean(next);
  try {
    localStorage.setItem(SFX_STORAGE_KEY, String(soundEnabled));
  } catch {
    // ignore storage errors
  }
  if (!soundEnabled) {
    stopAllSfx();
  }
  notify();
}

export function toggleSound() {
  setSoundEnabled(!soundEnabled);
  return soundEnabled;
}

export function subscribeSound(cb) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

function getContext() {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) audioCtx = new AC();
  }
  return audioCtx;
}

export function unlockAudio() {
  if (!soundEnabled) return null;
  const ctx = getContext();
  if (!ctx) return null;
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  return ctx;
}

async function loadBuffer(name) {
  if (bufferCache.has(name)) return bufferCache.get(name);
  if (pendingLoads.has(name)) return pendingLoads.get(name);

  const url = SOUND_FILES[name];
  const ctx = getContext();
  if (!url || !ctx) return null;

  const promise = fetch(url)
    .then((res) => {
      if (!res.ok) throw new Error(`Failed to fetch ${url}`);
      return res.arrayBuffer();
    })
    .then((data) => ctx.decodeAudioData(data))
    .then((buf) => {
      bufferCache.set(name, buf);
      pendingLoads.delete(name);
      return buf;
    })
    .catch(() => {
      pendingLoads.delete(name);
      return null;
    });

  pendingLoads.set(name, promise);
  return promise;
}

export function preloadSounds(
  names = ['start', 'eat_dot_0', 'eat_dot_1', 'eat_fruit', 'eat_ghost', 'death_0', 'death_1', 'intermission']
) {
  if (typeof window === 'undefined') return;
  for (const name of names) {
    loadBuffer(name);
  }
}

export function stopSfx(name) {
  const set = activeSources.get(name);
  if (!set) return;
  for (const src of set) {
    try {
      src.stop();
    } catch {
      // already stopped
    }
  }
  set.clear();
}

export function stopAllSfx() {
  for (const name of activeSources.keys()) {
    stopSfx(name);
  }
}

export function playSfx(name, { volume = 0.28, playbackRate = 1, singleton = false } = {}) {
  if (!soundEnabled) return;
  const ctx = unlockAudio();
  if (!ctx) return;

  if (singleton) {
    stopSfx(name);
  }

  const startBuffer = (buffer) => {
    if (!buffer || !soundEnabled) return;
    try {
      const source = ctx.createBufferSource();
      const gain = ctx.createGain();
      source.buffer = buffer;
      source.playbackRate.value = playbackRate;
      gain.gain.value = volume;
      source.connect(gain);
      gain.connect(ctx.destination);

      let set = activeSources.get(name);
      if (!set) {
        set = new Set();
        activeSources.set(name, set);
      }
      set.add(source);
      source.onended = () => set.delete(source);

      source.start(0);
    } catch {
      // ignore playback errors
    }
  };

  const cached = bufferCache.get(name);
  if (cached) {
    startBuffer(cached);
  } else {
    loadBuffer(name).then(startBuffer);
  }
}

/** Alternating authentic Pac-Man pellet waka sound */
export function playWaka(volume = 0.2) {
  const name = wakaIndex % 2 === 0 ? 'eat_dot_0' : 'eat_dot_1';
  wakaIndex += 1;
  playSfx(name, { volume });
}
