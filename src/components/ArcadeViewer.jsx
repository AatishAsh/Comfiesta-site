import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Gamepad2 } from 'lucide-react';
import { PixelCursorIcon } from './PixelDecor.jsx';

export default function ArcadeViewer() {
  const navigate = useNavigate();
  const viewerRef = useRef(null);
  const pointerDownPos = useRef(null);
  const [zooming, setZooming] = useState(false);

  const launchArcade = () => {
    if (zooming) return;
    setZooming(true);

    // Zoom camera smoothly toward the arcade cabinet screen before routing
    if (viewerRef.current) {
      viewerRef.current.setAttribute('camera-orbit', '0deg 82deg 38%');
      viewerRef.current.setAttribute('field-of-view', '22deg');
    }

    setTimeout(() => {
      navigate('/arcade');
    }, 580);
  };

  const handlePointerDown = (e) => {
    pointerDownPos.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerUp = (e) => {
    if (!pointerDownPos.current) return;
    const dx = e.clientX - pointerDownPos.current.x;
    const dy = e.clientY - pointerDownPos.current.y;
    pointerDownPos.current = null;
    // Treat as a click only if user didn't drag to orbit the cabinet
    if (Math.hypot(dx, dy) < 8) {
      launchArcade();
    }
  };

  return (
    <div className="relative flex h-[390px] w-full flex-col items-center justify-center sm:h-[470px] lg:h-[520px]">
      {/* Transparent floating 3D cabinet — no background card */}
      <div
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
        className={`relative h-full w-full select-none transition-all duration-500 ease-in ${
          zooming
            ? 'scale-[2.3] opacity-0 blur-[1px]'
            : 'animate-float-arcade hover:scale-[1.03]'
        }`}
      >
        <model-viewer
          ref={viewerRef}
          src="./assets/3d/defender_arcade.glb"
          alt="3D Defender arcade cabinet — click to play Pac-Man"
          disable-zoom
          shadow-intensity="0.8"
          exposure="1.2"
          environment-image="neutral"
          camera-orbit="65deg 78deg 105%"
          interaction-prompt="none"
          style={{ width: '100%', height: '100%', background: 'transparent' }}
        />
      </div>

      {/* Subtle floating pixel cues (no backdrop box) */}
      <div
        className={`pointer-events-none absolute right-2 top-6 z-20 hidden transition-opacity duration-300 sm:block ${
          zooming ? 'opacity-0' : 'animate-cursor-bob opacity-100'
        }`}
      >
        <PixelCursorIcon className="h-9 w-9" fill="#ffe600" />
      </div>

      <button
        type="button"
        onClick={launchArcade}
        className={`sticker-cutout comic-press absolute bottom-3 z-20 inline-flex items-center gap-2 rounded-xl bg-popYellow px-4 py-2 font-pixel text-[9px] uppercase text-ink transition-opacity duration-300 sm:text-[10px] ${
          zooming ? 'opacity-0' : 'opacity-100'
        }`}
      >
        <Gamepad2 className="h-4 w-4" />
        <span className="animate-blink-step">Click to Play Pac-Man</span>
      </button>

      <span
        className={`pointer-events-none absolute left-2 top-2 inline-flex items-center gap-1 rounded border-2 border-popCyan bg-ink/80 px-2 py-0.5 font-mono text-[10px] font-bold text-popCyan transition-opacity duration-300 ${
          zooming ? 'opacity-0' : 'opacity-100'
        }`}
      >
        CLICK CABINET
      </span>
    </div>
  );
}
