import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { Gamepad2 } from 'lucide-react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { OutlineEffect } from 'three/examples/jsm/effects/OutlineEffect.js';
import { PixelCursorIcon } from './PixelDecor.jsx';
import { createComicToonMaterial, createToonGradientMap } from '../utils/comicShader.js';

// Verified CRT glass geometry (see docs/ARCADE_MONITOR_GEOMETRY.md)
const MONITOR_TARGET_OFFSET = { x: 0.1476, y: 0.2296, z: -0.0008 };
const MONITOR_HEIGHT_RATIO = 0.1844;
const MONITOR_ASPECT = 1.254;
// Idle pose matching original camera-orbit="65deg 78deg 105%"
const IDLE_THETA_RAD = (65 * Math.PI) / 180;
const IDLE_PHI_RAD = (78 * Math.PI) / 180;
const DEFAULT_FOV_DEG = 30;
// Full 360° whip-rotate landing at 45° horizontally (screen facing top-right)
const HERO_THETA_RAD = ((45 + 360) * Math.PI) / 180;
const HERO_PHI_RAD = (82 * Math.PI) / 180;
// Final aligned monitor-face pose (+45° arc from 405° onto +X front, parallel to 15° glass)
const MONITOR_THETA_RAD = ((90 + 360) * Math.PI) / 180;
const MONITOR_PHI_RAD = (75 * Math.PI) / 180;

// Clean, fast 5-beat sequence (~2.26s total)
const PHASE_GLIDE_MS = 560;
const PHASE_WHIP_MS = 700;
const PHASE_HOLD_MS = 180;
const PHASE_FACE_MS = 380;
const PHASE_DIVE_MS = 440;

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

function setCameraFromSpherical(camera, target, thetaRad, phiRad, radius, fovDeg) {
  const sinPhi = Math.sin(phiRad);
  camera.position.set(
    target.x + radius * sinPhi * Math.sin(thetaRad),
    target.y + radius * Math.cos(phiRad),
    target.z + radius * sinPhi * Math.cos(thetaRad),
  );
  camera.lookAt(target.x, target.y, target.z);
  if (fovDeg !== undefined && camera.fov !== fovDeg) {
    camera.fov = fovDeg;
    camera.updateProjectionMatrix();
  }
}

function getSphericalFromCamera(camera, target) {
  const offset = new THREE.Vector3().subVectors(camera.position, target);
  const spherical = new THREE.Spherical().setFromVector3(offset);
  return {
    theta: spherical.theta,
    phi: spherical.phi,
    radius: spherical.radius,
  };
}

export default function ArcadeViewer() {
  const navigate = useNavigate();
  const hostRef = useRef(null);
  const stageRef = useRef(null);
  const pointerDownPos = useRef(null);
  const animRafRef = useRef(null);
  const prevOverflowRef = useRef('');
  const fadeRef = useRef(null);
  const engineRef = useRef(null);
  const isAnimatingRef = useRef(false);

  const [phase, setPhase] = useState('idle'); // 'idle' | 'gliding' | 'whipping' | 'holding' | 'facing' | 'diving'

  useEffect(() => {
    const img = new Image();
    img.src = './assets/effects/SNAP.png';

    const host = hostRef.current;
    if (!host) return undefined;

    const width = Math.max(host.clientWidth, 1);
    const height = Math.max(host.clientHeight, 1);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.setClearColor(0x000000, 0);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    host.appendChild(renderer.domElement);

    const effect = new OutlineEffect(renderer, {
      defaultThickness: 0.0048,
      defaultColor: [0.055, 0.045, 0.085],
      defaultAlpha: 1.0,
      defaultKeepAlive: true,
    });

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(DEFAULT_FOV_DEG, width / height, 1, 2000);

    // Camera-relative 3-point comic lighting rig so every side is shaded as you rotate
    const keyDir = new THREE.Vector3(0.62, 0.72, 0.48).normalize();
    const keyLight = new THREE.DirectionalLight(0xfffcf2, 2.4);
    keyLight.position.copy(keyDir).multiplyScalar(320);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 50;
    keyLight.shadow.camera.far = 700;
    keyLight.shadow.camera.left = -140;
    keyLight.shadow.camera.right = 140;
    keyLight.shadow.camera.top = 200;
    keyLight.shadow.camera.bottom = -120;
    keyLight.shadow.bias = -0.0002;
    keyLight.shadow.normalBias = 1.5;
    scene.add(keyLight);
    scene.add(keyLight.target);

    const fillLight = new THREE.DirectionalLight(0xc4b5fd, 1.15);
    scene.add(fillLight);
    scene.add(fillLight.target);

    const rimLight = new THREE.DirectionalLight(0x67e8f9, 1.45);
    scene.add(rimLight);
    scene.add(rimLight.target);

    const hemiLight = new THREE.HemisphereLight(0xd8ccff, 0x3b2663, 0.78);
    scene.add(hemiLight);

    // Reusable scratch vectors for camera-relative light updates (zero GC per frame)
    const lightFwd = new THREE.Vector3();
    const lightRight = new THREE.Vector3();
    const lightUp = new THREE.Vector3();
    const worldUp = new THREE.Vector3(0, 1, 0);
    const fillDir = new THREE.Vector3();
    const rimDir = new THREE.Vector3();

    const updateComicLights = () => {
      lightFwd.subVectors(camera.position, state.boxCenter);
      if (lightFwd.lengthSq() < 1e-6) return;
      lightFwd.normalize();
      lightRight.crossVectors(worldUp, lightFwd);
      if (lightRight.lengthSq() < 1e-6) {
        lightRight.set(1, 0, 0);
      } else {
        lightRight.normalize();
      }
      lightUp.crossVectors(lightFwd, lightRight).normalize();

      // Key light: upper-right-front relative to viewer
      keyDir
        .copy(lightFwd)
        .multiplyScalar(0.58)
        .addScaledVector(lightRight, 0.56)
        .addScaledVector(lightUp, 0.59)
        .normalize();
      keyLight.target.position.copy(state.boxCenter);
      keyLight.position.copy(state.boxCenter).addScaledVector(keyDir, 320);

      // Fill light: soft cool bounce opposite key (lower-left-front)
      fillDir
        .copy(lightFwd)
        .multiplyScalar(0.45)
        .addScaledVector(lightRight, -0.78)
        .addScaledVector(lightUp, 0.18)
        .normalize();
      fillLight.target.position.copy(state.boxCenter);
      fillLight.position.copy(state.boxCenter).addScaledVector(fillDir, 280);

      // Rim light: crisp cyan backlight behind-left-top
      rimDir
        .copy(lightFwd)
        .multiplyScalar(-0.72)
        .addScaledVector(lightRight, -0.52)
        .addScaledVector(lightUp, 0.45)
        .normalize();
      rimLight.target.position.copy(state.boxCenter);
      rimLight.position.copy(state.boxCenter).addScaledVector(rimDir, 280);
    };

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableZoom = false;
    controls.enablePan = false;
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minPolarAngle = 0.15;
    controls.maxPolarAngle = Math.PI - 0.15;
    // Middle-click drag rotates freely; left-click reserved for launching Pac-Man
    controls.mouseButtons = {
      LEFT: null,
      MIDDLE: THREE.MOUSE.ROTATE,
      RIGHT: null,
    };

    const gradientMap = createToonGradientMap();

    const state = {
      renderer,
      effect,
      scene,
      camera,
      controls,
      boxCenter: new THREE.Vector3(41.29, 88.26, 4.15),
      boxSize: new THREE.Vector3(76.29, 178.03, 66.19),
      loaded: false,
      root: null,
      materials: [],
      geometries: [],
      renderRaf: null,
    };
    engineRef.current = state;

    const frameIdleCamera = (aspect) => {
      const fovRad = (DEFAULT_FOV_DEG * Math.PI) / 180;
      const tanHalfVFov = Math.tan(fovRad / 2);
      const tanHalfHFov = tanHalfVFov * Math.max(aspect, 0.25);
      const isMobile = window.innerWidth < 640 || aspect < 0.85;
      const fillH = isMobile ? 0.74 : 0.88;
      const fillW = isMobile ? 0.72 : 0.86;
      const scaleMul = isMobile ? 1.04 : 0.96;
      const fitH = state.boxSize.y / fillH / (2 * tanHalfVFov);
      const fitW = Math.max(state.boxSize.x, state.boxSize.z) / fillW / (2 * tanHalfHFov);
      const idleRadius = Math.max(fitH, fitW) * scaleMul;

      controls.target.copy(state.boxCenter);
      setCameraFromSpherical(
        camera,
        state.boxCenter,
        IDLE_THETA_RAD,
        IDLE_PHI_RAD,
        idleRadius,
        DEFAULT_FOV_DEG,
      );
      controls.update();
    };

    frameIdleCamera(width / height);

    const loader = new GLTFLoader();
    let disposed = false;
    loader.load('./assets/3d/defender_arcade.glb', (gltf) => {
      if (disposed) return;
      const root = gltf.scene;
      const matCache = new Map();

      root.traverse((node) => {
        if (!node.isMesh) return;
        node.castShadow = true;
        node.receiveShadow = true;
        if (node.geometry && !state.geometries.includes(node.geometry)) {
          state.geometries.push(node.geometry);
        }

        const replaceMat = (srcMat) => {
          if (!srcMat) return srcMat;
          if (matCache.has(srcMat)) return matCache.get(srcMat);
          const toon = createComicToonMaterial(srcMat, gradientMap, {
            outlineThickness: 0.0045,
            outlineColor: [0.055, 0.045, 0.085],
          });
          matCache.set(srcMat, toon);
          state.materials.push(toon);
          srcMat.dispose();
          return toon;
        };

        if (Array.isArray(node.material)) {
          node.material = node.material.map(replaceMat);
        } else {
          node.material = replaceMat(node.material);
        }
      });

      const box = new THREE.Box3().setFromObject(root);
      if (!box.isEmpty()) {
        box.getCenter(state.boxCenter);
        box.getSize(state.boxSize);
      }

      // Re-center directional key/fill/rim rig onto actual cabinet center
      state.root = root;
      state.loaded = true;
      scene.add(root);
      frameIdleCamera(camera.aspect);
      updateComicLights();
    });

    const renderLoop = () => {
      if (disposed) return;
      state.renderRaf = requestAnimationFrame(renderLoop);
      if (!isAnimatingRef.current) {
        controls.update();
      }
      updateComicLights();
      effect.render(scene, camera);
    };
    state.renderRaf = requestAnimationFrame(renderLoop);

    const resizeObserver = new ResizeObserver(() => {
      if (disposed || isAnimatingRef.current) return;
      const w = Math.max(host.clientWidth, 1);
      const h = Math.max(host.clientHeight, 1);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    });
    resizeObserver.observe(host);

    return () => {
      disposed = true;
      if (state.renderRaf !== null) {
        cancelAnimationFrame(state.renderRaf);
        state.renderRaf = null;
      }
      if (animRafRef.current !== null) {
        cancelAnimationFrame(animRafRef.current);
        animRafRef.current = null;
      }
      resizeObserver.disconnect();
      controls.dispose();

      const seenTex = new Set();
      for (const mat of state.materials) {
        for (const key of ['map', 'normalMap', 'emissiveMap']) {
          if (mat[key] && !seenTex.has(mat[key])) {
            seenTex.add(mat[key]);
          }
        }
        mat.dispose();
      }
      for (const tex of seenTex) {
        tex.dispose();
      }
      gradientMap.dispose();
      for (const geo of state.geometries) {
        geo.dispose();
      }
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
      renderer.dispose();
      document.body.style.overflow = prevOverflowRef.current;
      engineRef.current = null;
    };
  }, []);

  const launchArcade = () => {
    if (isAnimatingRef.current || phase !== 'idle') return;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      navigate('/arcade', { state: { fromCabinet: true } });
      return;
    }

    const engine = engineRef.current;
    const stageEl = stageRef.current;
    if (!engine || !stageEl || !engine.loaded) {
      navigate('/arcade', { state: { fromCabinet: true } });
      return;
    }

    const { renderer, camera, controls, boxCenter, boxSize } = engine;
    const startRect = stageEl.getBoundingClientRect();
    const vpW = window.innerWidth;
    const vpH = window.innerHeight;
    const vpAspect = vpW / Math.max(vpH, 1);

    const startCx = startRect.left + startRect.width / 2;
    const startCy = startRect.top + startRect.height / 2;
    const startTx = startCx - vpW / 2;
    const startTy = startCy - vpH / 2;
    const startScale = Math.max(startRect.height / Math.max(vpH, 1), 0.25);

    const startTarget = controls.target.clone();
    const startOrbit = getSphericalFromCamera(camera, startTarget);
    const startFov = camera.fov;

    isAnimatingRef.current = true;
    controls.enabled = false;
    prevOverflowRef.current = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    // Resize WebGL framebuffer ONCE to full viewport, then drive pure GPU FLIP transform
    stageEl.style.position = 'fixed';
    stageEl.style.zIndex = '90';
    stageEl.style.top = '0px';
    stageEl.style.left = '0px';
    stageEl.style.width = '100vw';
    stageEl.style.height = '100dvh';
    stageEl.style.transformOrigin = '50% 50%';
    stageEl.style.willChange = 'transform';
    stageEl.style.transform = `translate3d(${startTx}px, ${startTy}px, 0) scale(${startScale})`;

    camera.aspect = vpAspect;
    camera.updateProjectionMatrix();
    renderer.setSize(vpW, vpH, false);

    const heroTarget = new THREE.Vector3(
      boxCenter.x,
      boxCenter.y + boxSize.y * 0.06,
      boxCenter.z,
    );
    const crtTarget = new THREE.Vector3(
      boxCenter.x + boxSize.x * MONITOR_TARGET_OFFSET.x,
      boxCenter.y + boxSize.y * MONITOR_TARGET_OFFSET.y,
      boxCenter.z + boxSize.z * MONITOR_TARGET_OFFSET.z,
    );

    const fovRad = (startFov * Math.PI) / 180;
    const tanHalfVFov = Math.tan(fovRad / 2);
    const tanHalfHFov = tanHalfVFov * vpAspect;

    const isMobileVp = vpW < 640 || vpAspect < 0.85;
    const heroFitH = boxSize.y / (isMobileVp ? 0.72 : 0.82) / (2 * tanHalfVFov);
    const heroFitW = Math.max(boxSize.x, boxSize.z) / (isMobileVp ? 0.76 : 0.84) / (2 * tanHalfHFov);
    const heroRadius = Math.max(heroFitH, heroFitW);

    const crtHeight = Math.max(boxSize.y * MONITOR_HEIGHT_RATIO, 1);
    const crtWidth = crtHeight * MONITOR_ASPECT;
    const crtFitH = crtHeight / 0.72 / (2 * tanHalfVFov);
    const crtFitW = crtWidth / 0.88 / (2 * tanHalfHFov);
    const frameRadius = Math.max(crtFitH, crtFitW);

    // Stay strictly in front of single-sided glass & ~16m protruding speaker/joystick
    const safeEndRadius = Math.max(crtHeight * 0.85, frameRadius * 0.45, 26);
    const endFov = Math.max(20, Math.min(startFov, 24));

    const tempTarget = new THREE.Vector3();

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
        stageEl.style.transform = `translate3d(${lerp(startTx, 0, t)}px, ${lerp(startTy, 0, t)}px, 0) scale(${lerp(startScale, 1, t)})`;

        tempTarget.lerpVectors(startTarget, heroTarget, t);
        setCameraFromSpherical(
          camera,
          tempTarget,
          startOrbit.theta,
          startOrbit.phi,
          lerp(startOrbit.radius, heroRadius * 1.05, t),
          startFov,
        );
        animRafRef.current = requestAnimationFrame(tick);
        return;
      }

      if (elapsed < T2) {
        const rawT = (elapsed - T1) / PHASE_WHIP_MS;
        setPhaseIfChanged('whipping');
        stageEl.style.transform = 'translate3d(0, 0, 0) scale(1)';

        setCameraFromSpherical(
          camera,
          heroTarget,
          lerp(startOrbit.theta, HERO_THETA_RAD, easeOutExpo(rawT)),
          lerp(startOrbit.phi, HERO_PHI_RAD, easeOutCubic(rawT)),
          lerp(heroRadius * 1.05, heroRadius, easeOutCubic(rawT)),
          startFov,
        );
        animRafRef.current = requestAnimationFrame(tick);
        return;
      }

      if (elapsed < T3) {
        setPhaseIfChanged('holding');
        stageEl.style.transform = 'translate3d(0, 0, 0) scale(1)';
        setCameraFromSpherical(camera, heroTarget, HERO_THETA_RAD, HERO_PHI_RAD, heroRadius, startFov);
        animRafRef.current = requestAnimationFrame(tick);
        return;
      }

      if (elapsed < T4) {
        const t = easeInOutCubic((elapsed - T3) / PHASE_FACE_MS);
        setPhaseIfChanged('facing');
        stageEl.style.transform = 'translate3d(0, 0, 0) scale(1)';

        tempTarget.lerpVectors(heroTarget, crtTarget, t);
        setCameraFromSpherical(
          camera,
          tempTarget,
          lerp(HERO_THETA_RAD, MONITOR_THETA_RAD, t),
          lerp(HERO_PHI_RAD, MONITOR_PHI_RAD, t),
          lerp(heroRadius, frameRadius, t),
          startFov,
        );
        animRafRef.current = requestAnimationFrame(tick);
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

        setCameraFromSpherical(
          camera,
          crtTarget,
          MONITOR_THETA_RAD,
          MONITOR_PHI_RAD,
          lerp(frameRadius, safeEndRadius, tDive),
          lerp(startFov, endFov, easeInExpo(Math.min(1, rawT * 0.9))),
        );
        animRafRef.current = requestAnimationFrame(tick);
        return;
      }

      setCameraFromSpherical(camera, crtTarget, MONITOR_THETA_RAD, MONITOR_PHI_RAD, safeEndRadius, endFov);
      animRafRef.current = null;
      navigate('/arcade', { state: { fromCabinet: true } });
    };

    animRafRef.current = requestAnimationFrame(tick);
  };

  const handlePointerDown = (e) => {
    if (phase !== 'idle' || e.button !== 0) return;
    pointerDownPos.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerUp = (e) => {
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
    <div className="relative flex h-[380px] w-full flex-col items-center justify-center sm:h-[520px] lg:h-[580px]">
      <div
        ref={stageRef}
        onMouseDown={(e) => {
          if (e.button === 1) e.preventDefault();
        }}
        onAuxClick={(e) => {
          if (e.button === 1) e.preventDefault();
        }}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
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
        <div ref={hostRef} className="h-full w-full" />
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

              <div className="fx-lobby-sunburst" />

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
