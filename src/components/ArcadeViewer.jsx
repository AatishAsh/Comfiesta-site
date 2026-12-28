import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { Gamepad2 } from 'lucide-react';
import { PixelCursorIcon } from './PixelDecor.jsx';
import { applyComicHalftoneShader } from '../utils/comicShader.js';

// Verified CRT glass geometry (see docs/ARCADE_MONITOR_GEOMETRY.md)
const MONITOR_TARGET_OFFSET = { x: 0.1476, y: 0.2296, z: -0.0008 };
const MONITOR_HEIGHT_RATIO = 0.1844;
const MONITOR_ASPECT = 1.254;
// Full 360° whip-rotate landing at 45° horizontally (screen facing top-right)
const HERO_THETA_RAD = ((45 + 360) * Math.PI) / 180;
const HERO_PHI_RAD = (82 * Math.PI) / 180;
// Final aligned monitor-face pose (+45° arc from 405° onto +X front, parallel to 15° glass)
const MONITOR_THETA_RAD = ((90 + 360) * Math.PI) / 180;
const MONITOR_PHI_RAD = (75 * Math.PI) / 180;

// Clean, fast 5-beat sequence (~2.25s total)
const PHASE_GLIDE_MS = 560; // Beat 1: Ascend (mobile) / glide to center (desktop) + chromatic blur backdrop
const PHASE_WHIP_MS = 700; // Beat 2: Full 360° whip-rotate -> 45° top-right + wavy circles pop
const PHASE_HOLD_MS = 180; // Beat 3: Clean hero pose beat (nothing blocking the monitor)
const PHASE_FACE_MS = 380; // Beat 4: Rotate straight onto the parallel CRT face
const PHASE_DIVE_MS = 440; // Beat 5: Safe zoom into glass + dark CRT fade -> /arcade

const T1 = PHASE_GLIDE_MS;
const T2 = T1 + PHASE_WHIP_MS;
const T3 = T2 + PHASE_HOLD_MS;
const T4 = T3 + PHASE_FACE_MS;
const T5 = T4 + PHASE_DIVE_MS;

const easeOutExpo = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
const easeInExpo = (t) => (t <= 0 ? 0 : Math.pow(2, 10 * t - 10));
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
const easeInOutCubic = (t) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const lerp = (a, b, t) => a + (b - a) * t;

export default function ArcadeViewer() {
  const navigate = useNavigate();
  const viewerRef = useRef(null);
  const stageRef = useRef(null);
  const pointerDownPos = useRef(null);
  const middleDragRef = useRef(null);
  const rafRef = useRef(null);
  const prevOverflowRef = useRef('');
  const fadeRef = useRef(null);

  const [phase, setPhase] = useState('idle'); // 'idle' | 'gliding' | 'whipping' | 'holding' | 'facing' | 'diving'

  useEffect(() => {
    const img = new Image();
    img.src = './assets/effects/SNAP.png';

    const viewer = viewerRef.current;
    let cleanupShader = () => {};
    const handleModelLoad = () => {
      cleanupShader();
      cleanupShader = applyComicHalftoneShader(viewer);
    };

    if (viewer) {
      viewer.addEventListener('load', handleModelLoad);
      if (viewer.loaded) {
        handleModelLoad();
      }
    }

    return () => {
      if (viewer) {
        viewer.removeEventListener('load', handleModelLoad);
      }
      cleanupShader();
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      document.body.style.overflow = prevOverflowRef.current;
    };
  }, []);

  const launchArcade = () => {
    if (phase !== 'idle') return;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      navigate('/arcade', { state: { fromCabinet: true } });
      return;
    }

    const viewer = viewerRef.current;
    const stageEl = stageRef.current;
    if (
      !viewer ||
      !stageEl ||
      typeof viewer.getCameraOrbit !== 'function' ||
      typeof viewer.getCameraTarget !== 'function' ||
      typeof viewer.getFieldOfView !== 'function' ||
      typeof viewer.getBoundingBoxCenter !== 'function' ||
      typeof viewer.getDimensions !== 'function'
    ) {
      navigate('/arcade', { state: { fromCabinet: true } });
      return;
    }

    const startRect = stageEl.getBoundingClientRect();
    const vpW = window.innerWidth;
    const vpH = window.innerHeight;
    const vpAspect = vpW / Math.max(vpH, 1);

    // Pure GPU FLIP transform (fullscreen fixed canvas never resizes WebGL framebuffer)
    const startCx = startRect.left + startRect.width / 2;
    const startCy = startRect.top + startRect.height / 2;
    const startTx = startCx - vpW / 2;
    const startTy = startCy - vpH / 2;
    const startScale = Math.max(startRect.height / Math.max(vpH, 1), 0.25);

    prevOverflowRef.current = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const startOrbit = viewer.getCameraOrbit();
    const startTarget = viewer.getCameraTarget();
    const startFov = viewer.getFieldOfView();
    const boxCenter = viewer.getBoundingBoxCenter();
    const boxSize = viewer.getDimensions();

    const heroTarget = {
      x: boxCenter.x,
      y: boxCenter.y + boxSize.y * 0.06,
      z: boxCenter.z,
    };
    const crtTarget = {
      x: boxCenter.x + boxSize.x * MONITOR_TARGET_OFFSET.x,
      y: boxCenter.y + boxSize.y * MONITOR_TARGET_OFFSET.y,
      z: boxCenter.z + boxSize.z * MONITOR_TARGET_OFFSET.z,
    };

    const fovRad = (startFov * Math.PI) / 180;
    const tanHalfVFov = Math.tan(fovRad / 2);
    const tanHalfHFov = tanHalfVFov * vpAspect;

    const heroFitH = boxSize.y / 0.68 / (2 * tanHalfVFov);
    const heroFitW = Math.max(boxSize.x, boxSize.z) / 0.72 / (2 * tanHalfHFov);
    const heroRadius = Math.max(heroFitH, heroFitW);

    const crtHeight = Math.max(boxSize.y * MONITOR_HEIGHT_RATIO, 1);
    const crtWidth = crtHeight * MONITOR_ASPECT;
    const crtFitH = crtHeight / 0.72 / (2 * tanHalfVFov);
    const crtFitW = crtWidth / 0.88 / (2 * tanHalfHFov);
    const frameRadius = Math.max(crtFitH, crtFitW);

    // Stay strictly in front of single-sided glass & ~16m protruding speaker/joystick
    const safeEndRadius = Math.max(crtHeight * 0.85, frameRadius * 0.45, 26);
    const endFov = Math.max(20, Math.min(startFov, 24));

    stageEl.style.position = 'fixed';
    stageEl.style.zIndex = '90';
    stageEl.style.top = '0px';
    stageEl.style.left = '0px';
    stageEl.style.width = '100vw';
    stageEl.style.height = '100dvh';
    stageEl.style.transformOrigin = '50% 50%';
    stageEl.style.willChange = 'transform';
    stageEl.style.transform = `translate3d(${startTx}px, ${startTy}px, 0) scale(${startScale})`;

    if (typeof viewer.setAttribute === 'function') {
      viewer.setAttribute('interpolation-decay', '0');
    }

    const applyCamera = (thetaRad, phiRad, radius, target, fovDeg) => {
      viewer.cameraOrbit = `${thetaRad}rad ${phiRad}rad ${radius}m`;
      viewer.cameraTarget = `${target.x}m ${target.y}m ${target.z}m`;
      viewer.fieldOfView = `${fovDeg}deg`;
      if (typeof viewer.jumpCameraToGoal === 'function') {
        viewer.jumpCameraToGoal();
      }
    };

    setPhase('gliding');
    let currentPhase = 'gliding';
    const setPhaseIfChanged = (next) => {
      if (currentPhase !== next) {
        currentPhase = next;
        setPhase(next);
      }
    };

    const startTime = performance.now();

    const tick = (now) => {
      const elapsed = now - startTime;

      if (elapsed < T1) {
        const t = easeInOutCubic(elapsed / PHASE_GLIDE_MS);
        const tx = lerp(startTx, 0, t);
        const ty = lerp(startTy, 0, t);
        const scale = lerp(startScale, 1, t);
        stageEl.style.transform = `translate3d(${tx}px, ${ty}px, 0) scale(${scale})`;

        const radius = lerp(startOrbit.radius, heroRadius * 1.05, t);
        const target = {
          x: lerp(startTarget.x, heroTarget.x, t),
          y: lerp(startTarget.y, heroTarget.y, t),
          z: lerp(startTarget.z, heroTarget.z, t),
        };
        applyCamera(startOrbit.theta, startOrbit.phi, radius, target, startFov);
        rafRef.current = requestAnimationFrame(tick);
        return;
      }

      if (elapsed < T2) {
        const rawT = (elapsed - T1) / PHASE_WHIP_MS;
        setPhaseIfChanged('whipping');
        stageEl.style.transform = 'translate3d(0, 0, 0) scale(1)';

        const theta = lerp(startOrbit.theta, HERO_THETA_RAD, easeOutExpo(rawT));
        const phi = lerp(startOrbit.phi, HERO_PHI_RAD, easeOutCubic(rawT));
        const radius = lerp(heroRadius * 1.05, heroRadius, easeOutCubic(rawT));
        applyCamera(theta, phi, radius, heroTarget, startFov);
        rafRef.current = requestAnimationFrame(tick);
        return;
      }

      if (elapsed < T3) {
        setPhaseIfChanged('holding');
        stageEl.style.transform = 'translate3d(0, 0, 0) scale(1)';
        applyCamera(HERO_THETA_RAD, HERO_PHI_RAD, heroRadius, heroTarget, startFov);
        rafRef.current = requestAnimationFrame(tick);
        return;
      }

      if (elapsed < T4) {
        const rawT = (elapsed - T3) / PHASE_FACE_MS;
        const t = easeInOutCubic(rawT);
        setPhaseIfChanged('facing');
        stageEl.style.transform = 'translate3d(0, 0, 0) scale(1)';

        const theta = lerp(HERO_THETA_RAD, MONITOR_THETA_RAD, t);
        const phi = lerp(HERO_PHI_RAD, MONITOR_PHI_RAD, t);
        const radius = lerp(heroRadius, frameRadius, t);
        const target = {
          x: lerp(heroTarget.x, crtTarget.x, t),
          y: lerp(heroTarget.y, crtTarget.y, t),
          z: lerp(heroTarget.z, crtTarget.z, t),
        };
        applyCamera(theta, phi, radius, target, startFov);
        rafRef.current = requestAnimationFrame(tick);
        return;
      }

      if (elapsed < T5) {
        const rawT = (elapsed - T4) / PHASE_DIVE_MS;
        const tDive = easeInExpo(rawT);
        setPhaseIfChanged('diving');

        stageEl.style.transform = `translate3d(0, 0, 0) scale(${1 + tDive * 0.72})`;

        if (fadeRef.current) {
          fadeRef.current.style.opacity = String(Math.max(0, (rawT - 0.3) / 0.7));
        }

        const radius = lerp(frameRadius, safeEndRadius, tDive);
        const fov = lerp(startFov, endFov, easeInExpo(Math.min(1, rawT * 0.9)));
        applyCamera(MONITOR_THETA_RAD, MONITOR_PHI_RAD, radius, crtTarget, fov);
        rafRef.current = requestAnimationFrame(tick);
        return;
      }

      applyCamera(MONITOR_THETA_RAD, MONITOR_PHI_RAD, safeEndRadius, crtTarget, endFov);
      rafRef.current = null;
      navigate('/arcade', { state: { fromCabinet: true } });
    };

    rafRef.current = requestAnimationFrame(tick);
  };

  const handlePointerDown = (e) => {
    if (phase !== 'idle') return;

    // Middle-click drag rotates the 3D cabinet freely
    if (e.button === 1) {
      e.preventDefault();
      e.stopPropagation();
      const viewer = viewerRef.current;
      if (!viewer || typeof viewer.getCameraOrbit !== 'function') return;
      const orbit = viewer.getCameraOrbit();
      middleDragRef.current = {
        pointerId: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        theta: orbit.theta,
        phi: orbit.phi,
        radius: orbit.radius,
      };
      e.currentTarget.setPointerCapture?.(e.pointerId);
      return;
    }

    if (e.button !== 0) return;
    pointerDownPos.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerMove = (e) => {
    const drag = middleDragRef.current;
    if (!drag || e.pointerId !== drag.pointerId) return;
    e.preventDefault();

    const viewer = viewerRef.current;
    if (!viewer) return;

    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    const sensitivity = 0.009;
    const nextTheta = drag.theta - dx * sensitivity;
    const nextPhi = Math.max(0.15, Math.min(Math.PI - 0.15, drag.phi - dy * sensitivity));

    viewer.cameraOrbit = `${nextTheta}rad ${nextPhi}rad ${drag.radius}m`;
    if (typeof viewer.jumpCameraToGoal === 'function') {
      viewer.jumpCameraToGoal();
    }
  };

  const endMiddleDrag = (e) => {
    const drag = middleDragRef.current;
    if (!drag || (e.pointerId !== undefined && e.pointerId !== drag.pointerId)) return;
    middleDragRef.current = null;
    try {
      e.currentTarget.releasePointerCapture?.(drag.pointerId);
    } catch {
      // Ignore if pointer capture was already released
    }
  };

  const handlePointerUp = (e) => {
    if (middleDragRef.current) {
      endMiddleDrag(e);
      return;
    }
    if (e.button !== 0 || !pointerDownPos.current) return;
    const dx = e.clientX - pointerDownPos.current.x;
    const dy = e.clientY - pointerDownPos.current.y;
    pointerDownPos.current = null;
    if (Math.hypot(dx, dy) < 8) {
      launchArcade();
    }
  };

  const isAnimating = phase !== 'idle';
  const showWavyPop = phase === 'whipping' || phase === 'holding';

  return (
    <div className="relative flex h-[390px] w-full flex-col items-center justify-center sm:h-[470px] lg:h-[520px]">
      <div
        ref={stageRef}
        onMouseDown={(e) => {
          if (e.button === 1) e.preventDefault();
        }}
        onAuxClick={(e) => {
          if (e.button === 1) e.preventDefault();
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={endMiddleDrag}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            launchArcade();
          }
        }}
        role="button"
        tabIndex={0}
        aria-label="Click the 3D arcade cabinet to zoom in and play Pac-Man"
        className={`relative h-full w-full select-none ${
          isAnimating
            ? 'animate-none opacity-100'
            : 'animate-float-arcade transition-transform duration-300 ease-out hover:scale-[1.03]'
        }`}
      >
        <model-viewer
          ref={viewerRef}
          src="./assets/3d/defender_arcade.glb"
          alt="3D Defender arcade cabinet — click to play Pac-Man"
          disable-zoom
          min-camera-orbit="auto auto 1m"
          min-field-of-view="10deg"
          shadow-intensity="0.8"
          exposure="1.2"
          environment-image="neutral"
          camera-orbit="65deg 78deg 105%"
          interaction-prompt="none"
          style={{ width: '100%', height: '100%', background: 'transparent' }}
        />
      </div>

      {/* Subtle floating pixel cues */}
      <div
        className={`pointer-events-none absolute right-2 top-6 z-20 hidden transition-opacity duration-150 sm:block ${
          isAnimating ? 'opacity-0' : 'animate-cursor-bob opacity-100'
        }`}
      >
        <PixelCursorIcon className="h-9 w-9" fill="#ffe600" />
      </div>

      <button
        type="button"
        onClick={launchArcade}
        className={`sticker-cutout comic-press absolute bottom-3 z-20 inline-flex items-center gap-2 rounded-xl bg-popYellow px-4 py-2 font-pixel text-[9px] uppercase text-ink transition-opacity duration-150 sm:text-[10px] ${
          isAnimating ? 'opacity-0' : 'opacity-100'
        }`}
      >
        <Gamepad2 className="h-4 w-4" />
        <span className="animate-blink-step">Click to Play Pac-Man</span>
      </button>

      {/* Pure CSS Fall Guys lobby-style sunburst + chromatic blur backdrop + popping concentric rings (zero SVG) */}
      {isAnimating &&
        createPortal(
          <>
            <div
              className="fx-bg-fade pointer-events-none fixed inset-0 z-[80] overflow-hidden"
              style={{
                position: 'fixed',
                zIndex: 80,
                background:
                  'radial-gradient(circle at 50% 50%, rgba(155,93,229,0.72) 0%, rgba(255,59,154,0.46) 46%, rgba(16,19,38,0.92) 92%)',
                backdropFilter: 'blur(5px)',
                WebkitBackdropFilter: 'blur(5px)',
              }}
              aria-hidden="true"
            >
              {/* Static RGB chromatic-aberration gradient offset washes */}
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  transform: 'translate3d(-10px, 0, 0)',
                  background:
                    'radial-gradient(circle at 50% 50%, rgba(0,240,255,0.22) 0%, transparent 56%)',
                }}
              />
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  transform: 'translate3d(10px, 0, 0)',
                  background:
                    'radial-gradient(circle at 50% 50%, rgba(255,59,154,0.24) 0%, transparent 56%)',
                }}
              />

              {/* Rotating sunburst rays (pure repeating-conic-gradient) */}
              <div className="fx-lobby-sunburst" />

              {/* Concentric rounded circles pop cleanly when the cabinet hits center */}
              {showWavyPop && (
                <>
                  <div
                    className="fx-lobby-ring"
                    style={{
                      width: '62vmin',
                      height: '62vmin',
                      border: '14px solid rgba(255,230,0,0.85)',
                      '--s1': '2.1',
                      '--dur': '660ms',
                      '--delay': '0ms',
                    }}
                  />
                  <div
                    className="fx-lobby-ring"
                    style={{
                      width: '62vmin',
                      height: '62vmin',
                      border: '12px solid rgba(0,240,255,0.85)',
                      '--s1': '2.35',
                      '--dur': '720ms',
                      '--delay': '110ms',
                    }}
                  />
                  <div
                    className="fx-lobby-ring"
                    style={{
                      width: '62vmin',
                      height: '62vmin',
                      border: '10px solid rgba(255,255,255,0.75)',
                      '--s1': '2.55',
                      '--dur': '760ms',
                      '--delay': '210ms',
                    }}
                  />
                </>
              )}
            </div>

            {/* z-[95]: SNAP! sticker popped off the upper-right shoulder during the 45° pose */}
            {(phase === 'holding' || phase === 'facing') && (
              <div
                className="pointer-events-none fixed inset-0 z-[95] overflow-hidden"
                style={{ position: 'fixed', zIndex: 95 }}
                aria-hidden="true"
              >
                <img
                  src="./assets/effects/SNAP.png"
                  alt=""
                  className="fx-snap-sticker absolute h-auto w-24 select-none sm:w-36"
                  style={{
                    left: 'calc(50% + min(28vw, 210px))',
                    top: 'calc(50% - min(22dvh, 165px))',
                  }}
                />
              </div>
            )}

            {/* z-[100]: Clean #101326 CRT handoff cover */}
            <div
              ref={fadeRef}
              className="pointer-events-none fixed inset-0 z-[100]"
              style={{
                position: 'fixed',
                zIndex: 100,
                opacity: 0,
                backgroundColor: '#101326',
              }}
              aria-hidden="true"
            />
          </>,
          document.body,
        )}
    </div>
  );
}
