import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Gamepad2 } from 'lucide-react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { OutlineEffect } from 'three/examples/jsm/effects/OutlineEffect.js';
import { PixelCursorIcon } from './PixelDecor.jsx';
import { createComicToonMaterial, createToonGradientMap } from '../utils/comicShader.js';
import { createCrtPacMan } from '../utils/crtPacMan.js';
import { playSfx, preloadSounds, unlockAudio } from '../utils/arcadeSounds.js';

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

// Outward normal of the 15°-tilted CRT glass plane
const CRT_NORMAL = { x: 0.965926, y: 0.258817, z: -0.00066 };

// Focus targets (origin-independent offsets from boxCenter & boxSize):
// - Desktop: frames BOTH CRT monitor (y ~113..146) AND control panel (y ~104..110, x ~76)
const DESKTOP_FOCUS_OFFSET = { x: 0.1928, y: 0.2064, z: -0.0008 };
const DESKTOP_FOCUS_PHI_RAD = (77 * Math.PI) / 180;
const DESKTOP_FOCUS_H_RATIO = 0.28; // ~50 units vertical (monitor + controls)
const DESKTOP_FOCUS_W_RATIO = 0.78; // ~52 units horizontal (full bezel + panel)

// - Mobile: original framing — whole cabinet (monitor + controls + lower
//   coin door) stays visible; a bigger 2D game screen overlay (mobile only)
//   makes Pac-Man playable at a comfortable size instead of zooming in.
const MOBILE_FOCUS_OFFSET = { x: 0.1928, y: 0.1165, z: -0.0008 };
const MOBILE_FOCUS_PHI_RAD = (79 * Math.PI) / 180;
const MOBILE_FOCUS_H_RATIO = 0.42; // ~75 units vertical (monitor + controls + coin door)
const MOBILE_FOCUS_W_RATIO = 0.9; // ~60 units horizontal

// Clean 4-beat sequence ending locked on the playable CRT (~1.92s total)
const PHASE_GLIDE_MS = 560;
const PHASE_WHIP_MS = 700;
const PHASE_HOLD_MS = 180;
const PHASE_FACE_MS = 480; // smooth easeInOutCubic settle onto monitor + controls -> 'playing'

const T1 = PHASE_GLIDE_MS;
const T2 = T1 + PHASE_WHIP_MS;
const T3 = T2 + PHASE_HOLD_MS;
const T4 = T3 + PHASE_FACE_MS;

// Desktop vs mobile focus framing: keeps CRT (+ controls, + lower cabinet
// on mobile) crisp through launch and window resize while playing.
function computeFocusPose(vpW, vpH, boxCenter, boxSize, fovDeg) {
  const vpAspect = vpW / Math.max(vpH, 1);
  const isMobile = vpW < 640 || vpAspect < 0.85;
  const offset = isMobile ? MOBILE_FOCUS_OFFSET : DESKTOP_FOCUS_OFFSET;
  const phiRad = isMobile ? MOBILE_FOCUS_PHI_RAD : DESKTOP_FOCUS_PHI_RAD;
  const focusH = boxSize.y * (isMobile ? MOBILE_FOCUS_H_RATIO : DESKTOP_FOCUS_H_RATIO);
  const focusW = boxSize.z * (isMobile ? MOBILE_FOCUS_W_RATIO : DESKTOP_FOCUS_W_RATIO);

  const target = new THREE.Vector3(
    boxCenter.x + boxSize.x * offset.x,
    boxCenter.y + boxSize.y * offset.y,
    boxCenter.z + boxSize.z * offset.z,
  );

  const fovRad = (fovDeg * Math.PI) / 180;
  const tanHalfVFov = Math.tan(fovRad / 2);
  const tanHalfHFov = tanHalfVFov * Math.max(vpAspect, 0.25);

  const fitH = focusH / (isMobile ? 0.82 : 0.78) / (2 * tanHalfVFov);
  const fitW = focusW / (isMobile ? 0.88 : 0.78) / (2 * tanHalfHFov);
  const radius = Math.max(fitH, fitW, 38); // safe clearance ahead of speaker/joystick

  return { target, thetaRad: MONITOR_THETA_RAD, phiRad, radius, isMobile };
}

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
  const hostRef = useRef(null);
  const stageRef = useRef(null);
  const pointerDownPos = useRef(null);
  const animRafRef = useRef(null);
  const prevOverflowRef = useRef('');
  const backdropRef = useRef(null);
  const mobileScreenRef = useRef(null);
  const mobileScreenWrapRef = useRef(null);
  const engineRef = useRef(null);
  const isAnimatingRef = useRef(false);
  const isPlayingRef = useRef(false);

  // Live Pac-Man-on-CRT engine (created once; drives the CanvasTexture HUD sync)
  const pacRef = useRef(null);
  const hasPlayedStartRef = useRef(false);
  if (pacRef.current === null) {
    pacRef.current = createCrtPacMan((nextState) => setGameHud(nextState));
  }

  const [phase, setPhase] = useState('idle'); // 'idle' | 'gliding' | 'whipping' | 'holding' | 'facing' | 'playing'
  const [gameHud, setGameHud] = useState(() => pacRef.current.getState());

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
    // No user rotation of the model (middle-click drag / mobile touch
    // rotate removed) — orientation is driven only by the animations.
    // controls object remains for target/camera state management.
    // Disabled entirely + touch-action restored so vertical swipes on
    // the canvas scroll the page instead of being swallowed by
    // OrbitControls' touch handlers (it sets touch-action:none).
    controls.enabled = false;
    controls.enableRotate = false;
    renderer.domElement.style.touchAction = 'auto';
    controls.enableZoom = false;
    controls.enablePan = false;
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minPolarAngle = 0.15;
    controls.maxPolarAngle = Math.PI - 0.15;
    // No mouse-button rotation at all (middle-click left reserved out too);
    // left-click reserved for launching Pac-Man via stage handlers
    controls.mouseButtons = {
      LEFT: null,
      MIDDLE: null,
      RIGHT: null,
    };
    controls.touches = { ONE: null, TWO: null };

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
    state.frameIdleCamera = frameIdleCamera;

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

      // Live playable Pac-Man rendered directly on the 3D CRT glass quad
      const pacGame = pacRef.current;
      const crtWidth = state.boxSize.y * MONITOR_HEIGHT_RATIO * MONITOR_ASPECT;
      const crtHeight = state.boxSize.y * MONITOR_HEIGHT_RATIO;
      const crtNormal = new THREE.Vector3(CRT_NORMAL.x, CRT_NORMAL.y, CRT_NORMAL.z).normalize();
      const crtCenter = new THREE.Vector3(
        state.boxCenter.x + state.boxSize.x * MONITOR_TARGET_OFFSET.x,
        state.boxCenter.y + state.boxSize.y * MONITOR_TARGET_OFFSET.y,
        state.boxCenter.z + state.boxSize.z * MONITOR_TARGET_OFFSET.z,
      );

      const screenTexture = new THREE.CanvasTexture(pacGame.canvas);
      screenTexture.colorSpace = THREE.SRGBColorSpace;
      screenTexture.minFilter = THREE.LinearFilter;
      screenTexture.magFilter = THREE.LinearFilter;
      screenTexture.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 4);

      const screenGeo = new THREE.PlaneGeometry(crtWidth * 0.96, crtHeight * 0.96);
      const screenMat = new THREE.MeshBasicMaterial({
        map: screenTexture,
        toneMapped: false,
      });
      // Prevent OutlineEffect from drawing a thick black rectangle around the glowing CRT screen
      screenMat.userData.outlineParameters = { visible: false };

      const screenMesh = new THREE.Mesh(screenGeo, screenMat);
      // PlaneGeometry's local +Z faces outward along crtNormal via lookAt
      screenMesh.position.copy(crtCenter).addScaledVector(crtNormal, 0.35);
      screenMesh.lookAt(
        screenMesh.position.x + crtNormal.x,
        screenMesh.position.y + crtNormal.y,
        screenMesh.position.z + crtNormal.z,
      );
      screenMesh.name = 'crt_pacman_screen';
      scene.add(screenMesh);

      state.geometries.push(screenGeo);
      state.materials.push(screenMat);
      state.pacGame = pacGame;
      state.screenTexture = screenTexture;
      state.screenMesh = screenMesh;

      pacGame.drawAttract();
      screenTexture.needsUpdate = true;

      frameIdleCamera(camera.aspect);
      updateComicLights();
    });

    const renderLoop = () => {
      if (disposed) return;
      state.renderRaf = requestAnimationFrame(renderLoop);
      if (!isAnimatingRef.current) {
        controls.update();
      }
      // Advance the CRT Pac-Man sim (only simulates while playing) and
      // upload the canvas to the 3D monitor texture when it changed
      if (state.pacGame && state.screenTexture) {
        const shouldTick = isPlayingRef.current;
        // update() returns true only when the canvas actually changed
        // (idle attract = still image; paused/gameover throttled to ~4fps)
        if (state.pacGame.update(performance.now(), shouldTick)) {
          state.screenTexture.needsUpdate = true;
          // Mobile-only enlarged 2D screen mirrors the CRT canvas (the
          // cabinet itself stays at its original size, behind it) — only
          // copied on dirty frames, not every rAF
          const mobileCanvas = mobileScreenRef.current;
          if (mobileCanvas) {
            const mobileCtx = mobileCanvas.getContext('2d');
            if (mobileCtx) {
              mobileCtx.drawImage(state.pacGame.canvas, 0, 0, mobileCanvas.width, mobileCanvas.height);
            }
          }
        }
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
      if (state.screenTexture) {
        state.screenTexture.dispose();
        state.screenTexture = null;
      }
      if (pacRef.current) {
        pacRef.current.dispose();
      }
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
      renderer.dispose();
      document.body.style.overflow = prevOverflowRef.current;
      engineRef.current = null;
    };
  }, []);

  const touchScreenTexture = () => {
    const engine = engineRef.current;
    if (engine && engine.screenTexture) {
      engine.screenTexture.needsUpdate = true;
    }
  };

  // Reduced-motion path: jump straight to the focused playable pose
  const jumpToPlayingPose = useCallback(() => {
    const engine = engineRef.current;
    const stageEl = stageRef.current;
    if (!engine || !stageEl || !engine.loaded) return false;

    const { renderer, camera, controls, boxCenter, boxSize } = engine;
    const vpW = window.innerWidth;
    const vpH = window.innerHeight;

    prevOverflowRef.current = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    stageEl.style.position = 'fixed';
    stageEl.style.zIndex = '90';
    stageEl.style.top = '0px';
    stageEl.style.left = '0px';
    stageEl.style.width = '100vw';
    stageEl.style.height = '100dvh';
    stageEl.style.transformOrigin = '50% 50%';
    stageEl.style.willChange = 'transform';
    stageEl.style.transform = 'translate3d(0, 0, 0) scale(1)';

    camera.aspect = vpW / Math.max(vpH, 1);
    camera.updateProjectionMatrix();
    renderer.setSize(vpW, vpH, false);

    const pose = computeFocusPose(vpW, vpH, boxCenter, boxSize, camera.fov);
    controls.target.copy(pose.target);
    setCameraFromSpherical(camera, pose.target, pose.thetaRad, pose.phiRad, pose.radius, camera.fov);
    controls.enabled = false;
    isPlayingRef.current = true;
    setPhase('playing');
    return true;
  }, []);

  // Instant cleanup shared by the animated exit's final frame and the
  // reduced-motion / unavailable-engine fallbacks
  const finishExitArcade = () => {
    const pac = pacRef.current;

    isAnimatingRef.current = false;
    isPlayingRef.current = false;
    setPhase('idle');

    const stageEl = stageRef.current;
    if (stageEl) {
      ['position', 'zIndex', 'top', 'left', 'width', 'height', 'transformOrigin', 'willChange', 'transform'].forEach(
        (prop) => {
          stageEl.style[prop] = '';
        },
      );
    }

    if (backdropRef.current) {
      backdropRef.current.style.animation = '';
      backdropRef.current.style.opacity = '';
    }

    document.body.style.overflow = prevOverflowRef.current;

    const engine = engineRef.current;
    const host = hostRef.current;
    if (engine && host) {
      const w = Math.max(host.clientWidth, 1);
      const h = Math.max(host.clientHeight, 1);
      engine.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      engine.renderer.setSize(w, h, false);
      engine.camera.aspect = w / h;
      engine.camera.updateProjectionMatrix();
      if (typeof engine.frameIdleCamera === 'function') {
        engine.frameIdleCamera(w / h);
      }
      engine.controls.enabled = false; // stays disabled: no user rotation, page swipe/scroll passes through
    }

    if (pac) {
      pac.drawAttract();
      setGameHud(pac.getState());
    }
    if (engine && engine.screenTexture) {
      engine.screenTexture.needsUpdate = true;
    }
  };

  // Short out-animation that retraces the entrance beats in reverse
  // (no whip rotation): first pull back from the focused CRT pose to the
  // centered hero pose, then glide/shrink the stage back into its hero
  // slot as the camera settles to idle — each segment uses the same
  // easeInOutCubic as its entrance counterpart, not one linear blend.
  const exitArcade = useCallback(() => {
    if (animRafRef.current !== null) {
      cancelAnimationFrame(animRafRef.current);
      animRafRef.current = null;
    }

    const pac = pacRef.current;
    if (pac && pac.getState().status === 'playing') {
      pac.togglePause();
    }

    const engine = engineRef.current;
    const stageEl = stageRef.current;
    if (
      !engine ||
      !stageEl ||
      !engine.loaded ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      finishExitArcade();
      return;
    }

    const { camera, controls, boxCenter, boxSize } = engine;

    // Hero slot the stage returns to (root placeholder stays in flow)
    const slotRect = stageEl.parentElement
      ? stageEl.parentElement.getBoundingClientRect()
      : stageEl.getBoundingClientRect();
    const vpW = window.innerWidth;
    const vpH = window.innerHeight;
    const endTx = slotRect.left + slotRect.width / 2 - vpW / 2;
    const endTy = slotRect.top + slotRect.height / 2 - vpH / 2;
    const endScale = Math.max(slotRect.height / Math.max(vpH, 1), 0.18);

    const startFov = camera.fov;

    // Entrance poses retraced in reverse: focused CRT pose -> hero pose
    const focusPose = computeFocusPose(vpW, vpH, boxCenter, boxSize, startFov);
    const heroTarget = new THREE.Vector3(
      boxCenter.x,
      boxCenter.y + boxSize.y * 0.06,
      boxCenter.z,
    );
    const vpAspectNow = vpW / Math.max(vpH, 1);
    const heroFovRad = (startFov * Math.PI) / 180;
    const heroTanHalfV = Math.tan(heroFovRad / 2);
    const heroTanHalfH = heroTanHalfV * vpAspectNow;
    const isMobileVpNow = vpW < 640 || vpAspectNow < 0.85;
    const heroFitH =
      boxSize.y / (isMobileVpNow ? 0.72 : 0.82) / (2 * heroTanHalfV);
    const heroFitW =
      Math.max(boxSize.x, boxSize.z) /
      (isMobileVpNow ? 0.76 : 0.84) /
      (2 * heroTanHalfH);
    const heroRadius = Math.max(heroFitH, heroFitW);
    // Idle theta on the +360° branch next to the facing angle (450° -> 425°):
    // exit rotation runs decreasing (the other direction) landing exactly
    // on the idle direction — lagged behind the glide on desktop
    // (back moves first, front rotates after), plain lerp on mobile.
    const idleThetaLong = IDLE_THETA_RAD + Math.PI * 2;

    // Idle radius for the slot aspect (mirrors frameIdleCamera's framing)
    const slotAspect = slotRect.width / Math.max(slotRect.height, 1);
    const idleFovRad = (DEFAULT_FOV_DEG * Math.PI) / 180;
    const idleTanHalf = Math.tan(idleFovRad / 2);
    const isMobileIdle = vpW < 640 || slotAspect < 0.85;
    const idleFitH =
      boxSize.y / (isMobileIdle ? 0.74 : 0.88) / (2 * idleTanHalf);
    const idleFitW =
      Math.max(boxSize.x, boxSize.z) /
      (isMobileIdle ? 0.72 : 0.86) /
      (2 * idleTanHalf * Math.max(slotAspect, 0.25));
    const idleRadius = Math.max(idleFitH, idleFitW) * (isMobileIdle ? 1.04 : 0.96);

    const backdropEl = backdropRef.current;
    if (backdropEl) {
      // CSS entrance animation fills forwards and would override inline
      // opacity — disable it so the JS-driven fade-out controls opacity
      backdropEl.style.animation = 'none';
      backdropEl.style.opacity = '1';
    }

    isPlayingRef.current = false;
    isAnimatingRef.current = true;
    controls.enabled = false;
    setPhase('exiting');

    const tempTarget = new THREE.Vector3();
    // Mobile exit: retraces the entrance beats (480ms reverse-FACE +
    // 560ms reverse-GLIDE, easeInOutCubic) — unchanged.
    // Desktop exit: ONE continuous flight home (1560ms) instead of the
    // old segmented swing. Every channel runs the whole way on its own
    // smootherstep window (zero velocity + acceleration at both ends, so
    // nothing starts/stops abruptly, freezes mid-beat, or runs linear):
    // theta completes a single 335° turn spread over ~1.4s (peak speed
    // ~1/3 of the old 560ms swing), the target follows a raised arc,
    // radius breathes out mid-flight, phi arcs up then settles, and the
    // stage only starts flying home once the camera has pulled back.
    const PHASE_EXIT_FACE_MS = PHASE_FACE_MS; // 480ms, mobile only
    const PHASE_EXIT_GLIDE_MS = PHASE_GLIDE_MS; // 560ms, mobile only
    const PHASE_EXIT_TOTAL_MS = PHASE_EXIT_FACE_MS + PHASE_EXIT_GLIDE_MS; // mobile only
    const PHASE_EXIT_DESKTOP_MS = 690;
    const isDesktopExit = !isMobileVpNow;
    const smootherstep = (x) => {
      const c = Math.min(1, Math.max(0, x));
      return c * c * c * (c * (c * 6 - 15) + 10);
    };
    const exitWindow = (t, a, b) => smootherstep((t - a) / (b - a));
    // Idle direction on the branch the 450° facing pose unwinds onto (785°)
    const idleThetaEndDesktop = idleThetaLong + Math.PI * 2;
    // Raised midpoint so the camera target arcs instead of cutting a chord
    const exitArcCtrl = heroTarget.clone();
    exitArcCtrl.y += boxSize.y * 0.055;
    const startTime = performance.now();

    const tick = (now) => {
      const elapsed = now - startTime;

      if (backdropEl) {
        // Desktop fades on the flight's own smootherstep (slow-fast-slow,
        // never linear); mobile keeps its linear fade over its segments.
        backdropEl.style.opacity = String(
          isDesktopExit
            ? 1 - smootherstep(elapsed / PHASE_EXIT_DESKTOP_MS)
            : Math.max(0, 1 - elapsed / PHASE_EXIT_TOTAL_MS),
        );
      }

      if (isDesktopExit) {
        if (elapsed < PHASE_EXIT_DESKTOP_MS) {
          const rawT = elapsed / PHASE_EXIT_DESKTOP_MS;
          const thetaT = exitWindow(rawT, 0.04, 0.96);
          const targetT = exitWindow(rawT, 0.02, 0.9);
          const stageT = exitWindow(rawT, 0.18, 1);
          const settleT = exitWindow(rawT, 0, 1);
          // Quadratic bezier focus -> raised hero arc -> cabinet center
          const mt = 1 - targetT;
          tempTarget.set(
            mt * mt * focusPose.target.x + 2 * mt * targetT * exitArcCtrl.x + targetT * targetT * boxCenter.x,
            mt * mt * focusPose.target.y + 2 * mt * targetT * exitArcCtrl.y + targetT * targetT * boxCenter.y,
            mt * mt * focusPose.target.z + 2 * mt * targetT * exitArcCtrl.z + targetT * targetT * boxCenter.z,
          );
          const arcBump = Math.sin(settleT * Math.PI);
          setCameraFromSpherical(
            camera,
            tempTarget,
            lerp(MONITOR_THETA_RAD, idleThetaEndDesktop, thetaT),
            lerp(focusPose.phiRad, IDLE_PHI_RAD, settleT) + arcBump * 0.09,
            lerp(focusPose.radius, idleRadius, settleT) + arcBump * idleRadius * 0.055,
            lerp(startFov, DEFAULT_FOV_DEG, settleT),
          );
          stageEl.style.transform = `translate3d(${lerp(0, endTx, stageT)}px, ${lerp(0, endTy, stageT)}px, 0) scale(${lerp(1, endScale, stageT)})`;
          animRafRef.current = requestAnimationFrame(tick);
          return;
        }
        animRafRef.current = null;
        finishExitArcade();
        return;
      }

      // --- Mobile path below (desktop handled above) ---
      if (elapsed < PHASE_EXIT_FACE_MS) {
        // Reverse FACE: focused CRT pose -> centered hero pose (stage stays
        // fullscreen), theta frozen at the facing angle (450°).
        const t = easeInOutCubic(elapsed / PHASE_EXIT_FACE_MS);
        stageEl.style.transform = 'translate3d(0, 0, 0) scale(1)';
        tempTarget.lerpVectors(focusPose.target, heroTarget, t);
        setCameraFromSpherical(
          camera,
          tempTarget,
          MONITOR_THETA_RAD,
          lerp(focusPose.phiRad, HERO_PHI_RAD, t),
          lerp(focusPose.radius, heroRadius, t),
          startFov,
        );
        animRafRef.current = requestAnimationFrame(tick);
        return;
      }

      if (elapsed < PHASE_EXIT_TOTAL_MS) {
        // Mobile reverse GLIDE: plain eased lerp — face rotates
        // continuously as the back moves to its place.
        const rawT = (elapsed - PHASE_EXIT_FACE_MS) / PHASE_EXIT_GLIDE_MS;
        const tStage = easeInOutCubic(rawT);
        const theta = lerp(MONITOR_THETA_RAD, idleThetaEndDesktop, tStage);
        stageEl.style.transform = `translate3d(${lerp(0, endTx, tStage)}px, ${lerp(0, endTy, tStage)}px, 0) scale(${lerp(1, endScale, tStage)})`;
        tempTarget.lerpVectors(heroTarget, boxCenter, tStage);
        setCameraFromSpherical(
          camera,
          tempTarget,
          theta,
          lerp(HERO_PHI_RAD, IDLE_PHI_RAD, tStage),
          lerp(heroRadius, idleRadius, tStage),
          lerp(startFov, DEFAULT_FOV_DEG, tStage),
        );
        animRafRef.current = requestAnimationFrame(tick);
        return;
      }

      animRafRef.current = null;
      finishExitArcade();
    };

    animRafRef.current = requestAnimationFrame(tick);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Projected on-screen rect of the 3D CRT screen mesh (px), or null
  const getCrtScreenRect = () => {
    const engine = engineRef.current;
    if (!engine || !engine.screenMesh) return null;
    try {
      const mesh = engine.screenMesh;
      mesh.updateWorldMatrix(true, false);
      const posAttr = mesh.geometry.attributes.position;
      const projected = new THREE.Vector3();
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      for (let i = 0; i < posAttr.count; i++) {
        projected.fromBufferAttribute(posAttr, i);
        projected.applyMatrix4(mesh.matrixWorld);
        projected.project(engine.camera);
        if (projected.z > 1) return null;
        const px = (projected.x * 0.5 + 0.5) * window.innerWidth;
        const py = (-projected.y * 0.5 + 0.5) * window.innerHeight;
        minX = Math.min(minX, px);
        maxX = Math.max(maxX, px);
        minY = Math.min(minY, py);
        maxY = Math.max(maxY, py);
      }
      if (!(maxX > minX && maxY > minY)) return null;
      return { cx: (minX + maxX) / 2, cy: (minY + maxY) / 2, w: maxX - minX, h: maxY - minY };
    } catch {
      return null;
    }
  };

  // Mobile enlarged screen pops OUT of the cabinet's CRT: animate from
  // the 3D screen mesh's projected on-screen rect to the overlay rect
  // (WAAPI overrides the CSS fallback animation while running).
  useEffect(() => {
    if (phase !== 'playing') return undefined;
    const wrapEl = mobileScreenWrapRef.current;
    const engine = engineRef.current;
    if (!wrapEl || !engine || !engine.screenMesh || typeof wrapEl.animate !== 'function') {
      return undefined;
    }
    if (window.innerWidth >= 640 && window.innerWidth / Math.max(window.innerHeight, 1) >= 0.85) {
      return undefined; // mobile only
    }

    const raf = requestAnimationFrame(() => {
      const finalW = wrapEl.offsetWidth;
      const finalH = wrapEl.offsetHeight;
      if (!finalW || !finalH) return;
      const finalCx = window.innerWidth / 2;
      const finalCy = wrapEl.offsetTop + finalH / 2;

      // Fallback generic pop if projection is unavailable
      let startScaleX = 0.45;
      let startScaleY = 0.45;
      let deltaX = 0;
      let deltaY = 40;
      const crtRect = getCrtScreenRect();
      if (crtRect) {
        startScaleX = Math.max(crtRect.w / finalW, 0.05);
        startScaleY = Math.max(crtRect.h / finalH, 0.05);
        deltaX = crtRect.cx - finalCx;
        deltaY = crtRect.cy - finalCy;
      }

      wrapEl.animate(
        [
          {
            opacity: 0.35,
            transform: `translate(calc(-50% + ${deltaX}px), ${deltaY}px) scale(${startScaleX}, ${startScaleY})`,
          },
          { opacity: 1, transform: 'translate(-50%, 0px) scale(1, 1)' },
        ],
        { duration: 560, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'none' },
      );
    });

    return () => cancelAnimationFrame(raf);
  }, [phase]);

  // Mobile game-screen OUT: no shrink/reverse animation — just fade
  // the enlarged screen out as the cabinet exits.
  useEffect(() => {
    if (phase !== 'exiting') return undefined;
    const wrapEl = mobileScreenWrapRef.current;
    if (!wrapEl || typeof wrapEl.animate !== 'function') return undefined;
    if (window.innerWidth >= 640 && window.innerWidth / Math.max(window.innerHeight, 1) >= 0.85) {
      return undefined; // mobile only
    }

    const raf = requestAnimationFrame(() => {
      wrapEl.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: 320,
        easing: 'ease-out',
        fill: 'forwards',
      });
    });

    return () => cancelAnimationFrame(raf);
  }, [phase]);

  // Keyboard controls — active ONLY while playing on the 3D CRT
  useEffect(() => {
    if (phase !== 'playing') return undefined;

    const onKeyDown = (e) => {
      const pac = pacRef.current;
      if (!pac) return;
      const key = e.key.toLowerCase();

      if (key === 'arrowup' || key === 'w') {
        e.preventDefault();
        pac.queueDirection('up');
      } else if (key === 'arrowdown' || key === 's') {
        e.preventDefault();
        pac.queueDirection('down');
      } else if (key === 'arrowleft' || key === 'a') {
        e.preventDefault();
        pac.queueDirection('left');
      } else if (key === 'arrowright' || key === 'd') {
        e.preventDefault();
        pac.queueDirection('right');
      } else if (key === 'p') {
        pac.togglePause();
      } else if (key === 'enter' || key === ' ') {
        e.preventDefault();
        pac.handleActionKey();
      } else if (key === 'escape') {
        exitArcade();
        return;
      }
      touchScreenTexture();
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, exitArcade]);

  // Keep desktop/mobile focus framing crisp when the viewport changes mid-game
  useEffect(() => {
    if (phase !== 'playing') return undefined;

    const onResize = () => {
      const engine = engineRef.current;
      if (!engine || !engine.loaded) return;
      const vpW = window.innerWidth;
      const vpH = window.innerHeight;
      engine.renderer.setSize(vpW, vpH, false);
      engine.camera.aspect = vpW / Math.max(vpH, 1);
      engine.camera.updateProjectionMatrix();
      const pose = computeFocusPose(vpW, vpH, engine.boxCenter, engine.boxSize, engine.camera.fov);
      engine.controls.target.copy(pose.target);
      setCameraFromSpherical(
        engine.camera,
        pose.target,
        pose.thetaRad,
        pose.phiRad,
        pose.radius,
        engine.camera.fov,
      );
    };

    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [phase]);

  const launchArcade = () => {
    if (isAnimatingRef.current || phase !== 'idle') return;

    // Play the classic Pac-Man start music on the very first click on the cabinet
    if (!hasPlayedStartRef.current) {
      hasPlayedStartRef.current = true;
      unlockAudio();
      preloadSounds();
      playSfx('start', { volume: 0.25, singleton: true });
    }

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      jumpToPlayingPose();
      return;
    }

    const engine = engineRef.current;
    const stageEl = stageRef.current;
    if (!engine || !stageEl || !engine.loaded) {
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
    const fovRad = (startFov * Math.PI) / 180;
    const tanHalfVFov = Math.tan(fovRad / 2);
    const tanHalfHFov = tanHalfVFov * vpAspect;

    const isMobileVp = vpW < 640 || vpAspect < 0.85;
    const heroFitH = boxSize.y / (isMobileVp ? 0.72 : 0.82) / (2 * tanHalfVFov);
    const heroFitW = Math.max(boxSize.x, boxSize.z) / (isMobileVp ? 0.76 : 0.84) / (2 * tanHalfHFov);
    const heroRadius = Math.max(heroFitH, heroFitW);

    // Final focus: desktop frames monitor + control panel; mobile also
    // exposes the lower cabinet/coin door behind the touch D-pad
    const focusPose = computeFocusPose(vpW, vpH, boxCenter, boxSize, startFov);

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

        tempTarget.lerpVectors(heroTarget, focusPose.target, t);
        setCameraFromSpherical(
          camera,
          tempTarget,
          lerp(HERO_THETA_RAD, focusPose.thetaRad, t),
          lerp(HERO_PHI_RAD, focusPose.phiRad, t),
          lerp(heroRadius, focusPose.radius, t),
          startFov,
        );
        animRafRef.current = requestAnimationFrame(tick);
        return;
      }

      // Done: locked onto the focused monitor + controls — Pac-Man is now
      // live and playable right on the 3D CRT (no cover fade, no navigate)
      setCameraFromSpherical(
        camera,
        focusPose.target,
        focusPose.thetaRad,
        focusPose.phiRad,
        focusPose.radius,
        startFov,
      );
      controls.target.copy(focusPose.target);
      stageEl.style.transform = 'translate3d(0, 0, 0) scale(1)';
      animRafRef.current = null;
      isAnimatingRef.current = false;
      isPlayingRef.current = true;
      controls.enabled = false;
      setPhase('playing');
    };

    animRafRef.current = requestAnimationFrame(tick);
  };

  const handlePointerDown = (e) => {
    if (e.button !== 0) return;
    if (phase !== 'idle' && phase !== 'playing') return;
    pointerDownPos.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerUp = (e) => {
    if (e.button !== 0 || !pointerDownPos.current) return;
    const dx = e.clientX - pointerDownPos.current.x;
    const dy = e.clientY - pointerDownPos.current.y;
    pointerDownPos.current = null;
    if (Math.hypot(dx, dy) >= 8) return;
    if (phase === 'playing') {
      // Clicking the glowing CRT starts / resumes / restarts Pac-Man
      if (gameHud.status !== 'playing') {
        pacRef.current.handleActionKey();
        touchScreenTexture();
      }
      return;
    }
    launchArcade();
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
              ref={backdropRef}
              className="fx-bg-fade pointer-events-none fixed inset-0 z-[80] overflow-hidden"
              style={{
                position: 'fixed',
                zIndex: 80,
                background:
                  'radial-gradient(circle at 50% 50%, rgba(155,93,229,0.72) 0%, rgba(255,59,154,0.46) 46%, rgba(16,19,38,0.92) 92%)',
                // No backdrop-filter blur: fullscreen blur repainting behind
                // the animated WebGL canvas is a major mobile lag source;
                // the chromatic gradients alone carry the look.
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

            {(phase === 'playing' || phase === 'exiting') && (
              <div
                className="pointer-events-none fixed inset-0 z-[95]"
                style={{ position: 'fixed', zIndex: 95 }}
              >
                {/* HUD buttons below render only while playing; the mobile
                    game screen above stays mounted through 'exiting' so
                    its reverse pop-out animation can play into the CRT */}
                {/* Mobile only: enlarged 2D game screen (mirrors the CRT
                    canvas every frame) — bigger to play than the 3D texture,
                    no need to zoom the cabinet itself in */}
                <div
                  ref={mobileScreenWrapRef}
                  className="animate-mobile-screen-in absolute left-1/2 top-[11dvh] aspect-[640/512] w-[94vw] max-w-[480px] -translate-x-1/2 overflow-hidden rounded-xl border-2 border-white/25 bg-[#050712] shadow-[0_0_18px_rgba(0,0,0,0.45)] sm:hidden"
                >
                  <canvas
                    ref={mobileScreenRef}
                    width={640}
                    height={512}
                    className="block h-full w-full"
                    style={{ imageRendering: 'pixelated' }}
                  />
                </div>

                {phase === 'playing' && (
                  <>
                {/* Top bar: Exit (left) + SFX / Pause / Reset pixel-art icons (right);
                    bigger hit targets on mobile with clear spacing between them */}
                <div className="absolute left-0 right-0 top-0 flex items-start justify-between gap-3 p-3 sm:p-4">
                  <button
                    type="button"
                    onClick={exitArcade}
                    className="comic-border comic-shadow-sm comic-press pointer-events-auto inline-flex items-center gap-2 rounded-lg bg-popPink px-3.5 py-2.5 font-pixel text-[9px] uppercase text-white sm:py-2"
                    aria-label="Exit cabinet"
                  >
                    <img src="./assets/effects/pixel-arrow-left.svg" alt="" className="h-4 w-4" draggable={false} />
                    Exit Cabinet
                  </button>
                  <div className="flex items-center gap-2.5 sm:gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        pacRef.current.setSoundEnabled(!gameHud.soundOn);
                        touchScreenTexture();
                      }}
                      className="comic-border comic-shadow-sm pointer-events-auto inline-flex h-11 w-11 items-center justify-center rounded-lg bg-paper text-ink sm:h-9 sm:w-9"
                      aria-label={gameHud.soundOn ? 'Mute sound' : 'Enable sound'}
                    >
                      <img
                        src={
                          gameHud.soundOn
                            ? './assets/effects/pixel-volume.svg'
                            : './assets/effects/pixel-volume-x.svg'
                        }
                        alt=""
                        className="h-5 w-5 sm:h-4 sm:w-4"
                        draggable={false}
                      />
                    </button>
                    {/* Pause only (while playing) — resuming is tap-anywhere,
                        so no separate Resume/Play button when paused */}
                    {gameHud.status === 'playing' && (
                      <button
                        type="button"
                        onClick={() => {
                          pacRef.current.togglePause();
                          touchScreenTexture();
                        }}
                        className="comic-border comic-shadow-sm pointer-events-auto inline-flex h-11 w-11 items-center justify-center rounded-lg bg-popCyan text-ink sm:h-9 sm:w-9"
                        aria-label="Pause game"
                      >
                        <img src="./assets/effects/pixel-pause.svg" alt="" className="h-5 w-5 sm:h-4 sm:w-4" draggable={false} />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        pacRef.current.startNewGame();
                        touchScreenTexture();
                      }}
                      className="comic-border comic-shadow-sm pointer-events-auto inline-flex h-11 w-11 items-center justify-center rounded-lg bg-popYellow text-ink sm:h-9 sm:w-9"
                      aria-label="Reset game"
                    >
                      <img src="./assets/effects/pixel-reset.svg" alt="" className="h-5 w-5 sm:h-4 sm:w-4" draggable={false} />
                    </button>
                  </div>
                </div>
                  </>
                )}

                {phase === 'playing' && (
                  <>
                {/* Desktop bottom hint pill — no Start/Resume/Retry button
                    and no external tap bubble: what to press lives inside
                    the game canvas itself (PRESS START etc.) */}
                <div className="absolute bottom-4 left-1/2 hidden -translate-x-1/2 items-center gap-3 rounded-full border-2 border-ink bg-ink/85 px-4 py-2 sm:flex">
                  <span className="font-mono text-[11px] font-bold text-white">
                    Arrow Keys / WASD · P = Pause · Esc = Exit
                  </span>
                </div>
                  </>
                )}

                {phase === 'playing' && (
                  <>
                {/* Mobile touch controls at the BOTTOM (7dvh above bottom edge)
                    for comfortable thumb reach and extra breathing room below
                    the enlarged game screen. */}
                <div className="absolute bottom-[7dvh] left-0 right-0 flex flex-col items-center gap-4 sm:hidden">
                  {/* No tap bubble/button here — TAP TO START/RETRY/etc is
                      printed inside the enlarged game screen canvas */}
                  <div className="grid grid-cols-3 gap-4">
                    <div />
                    <button
                      type="button"
                      aria-label="Move Up"
                      onPointerDown={(e) => {
                        e.preventDefault();
                        pacRef.current.queueDirection('up');
                        touchScreenTexture();
                      }}
                      className="comic-border comic-shadow-sm pointer-events-auto flex h-20 w-20 touch-none items-center justify-center rounded-2xl bg-popYellow text-ink active:translate-y-0.5"
                    >
                      <img src="./assets/effects/pixel-arrow-up.svg" alt="" className="h-10 w-10" draggable={false} />
                    </button>
                    <div />
                    <button
                      type="button"
                      aria-label="Move Left"
                      onPointerDown={(e) => {
                        e.preventDefault();
                        pacRef.current.queueDirection('left');
                        touchScreenTexture();
                      }}
                      className="comic-border comic-shadow-sm pointer-events-auto flex h-20 w-20 touch-none items-center justify-center rounded-2xl bg-popYellow text-ink active:translate-y-0.5"
                    >
                      <img src="./assets/effects/pixel-arrow-left.svg" alt="" className="h-10 w-10" draggable={false} />
                    </button>
                    <button
                      type="button"
                      aria-label="Move Down"
                      onPointerDown={(e) => {
                        e.preventDefault();
                        pacRef.current.queueDirection('down');
                        touchScreenTexture();
                      }}
                      className="comic-border comic-shadow-sm pointer-events-auto flex h-20 w-20 touch-none items-center justify-center rounded-2xl bg-popYellow text-ink active:translate-y-0.5"
                    >
                      <img src="./assets/effects/pixel-arrow-down.svg" alt="" className="h-10 w-10" draggable={false} />
                    </button>
                    <button
                      type="button"
                      aria-label="Move Right"
                      onPointerDown={(e) => {
                        e.preventDefault();
                        pacRef.current.queueDirection('right');
                        touchScreenTexture();
                      }}
                      className="comic-border comic-shadow-sm pointer-events-auto flex h-20 w-20 touch-none items-center justify-center rounded-2xl bg-popYellow text-ink active:translate-y-0.5"
                    >
                      <img src="./assets/effects/pixel-arrow-right.svg" alt="" className="h-10 w-10" draggable={false} />
                    </button>
                  </div>
                </div>
                  </>
                )}
              </div>
            )}
          </>,
          document.body,
        )}
    </div>
  );
}
