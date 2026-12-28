# `defender_arcade.glb` Monitor Geometry & Camera Alignment Guide

Verified directly from `public/assets/3d/defender_arcade.glb` (the file served by Vite at `./assets/3d/defender_arcade.glb`, size `2,153,660` bytes).

> **Note:** `assets/3d/defender_arcade.glb` (`2,154,028` bytes) has the same geometry/normals but different material flags (`doubleSided: true`, `blend`). `public/assets/3d/defender_arcade.glb` uses a single material (`Material.001`) with `doubleSided: false` and `opaque` mode — meaning **backface culling is active**. Never push the camera inside/behind the front glass plane or you will see the inside-out rear wall.

## 1. World-Space Coordinate System & Global Bounds

Exported in centimeters (Y-up, treated as meters `m` by `<model-viewer>`). After applying the scene hierarchy matrices (`node 0: Sketchfab_model` → `node 1: Collada visual scene group` → child mesh transform):

- **Global min:** `(3.15, -0.75, -28.95)`
- **Global max:** `(79.43, 177.28, 37.25)`
- **Global center:** `(41.29, 88.26, 4.15)`
- **Global size:** `(76.29, 178.03, 66.19)`
- **Cabinet front faces:** **`+X`** (NOT `+Z`!)

### Component Bounds (for clearance checks)
| Node | Min `(x, y, z)` | Max `(x, y, z)` | Role |
|---|---|---|---|
| `speaker_low` | `(49.05, 149.74, -6.35)` | `(61.69, 156.66, 14.65)` | Speaker above monitor |
| `front_low` | `(3.15, -0.75, -26.97)` | `(78.73, 177.28, 35.26)` | Front shell, marquee, bezel & CRT |
| `joystick_low` | `(63.60, 105.41, 19.28)` | `(67.08, 109.95, 22.59)` | Control panel joystick |
| `buttons_low` | `(63.13, 104.07, -14.30)` | `(75.56, 106.52, 17.66)` | Control panel buttons |
| `coinPlane_low` | `(77.91, 72.25, -11.53)` | `(78.74, 98.12, 19.83)` | Lower coin door |
| `sides_low` | `(3.43, -0.75, -28.95)` | `(79.43, 176.96, 37.25)` | Side art panels |

## 2. Monitor Face Vertices (`front_low`, Node 17 / Mesh 7)

The monitor bezel + screen quad consists of **triangles 4 and 5** (indices `12..17`) in mesh `front_low`:

| Vertex Index | World Position `(x, y, z)` | UV `(u, v)` | Corner |
|---|---|---|---|
| `8` | `(59.347, 103.853, 35.263)` | `(0.6496, 0.3264)` | Bottom-left |
| `9` | `(47.144, 149.236, -26.967)` | `(0.8965, 0.0012)` | Top-right |
| `10` | `(47.144, 149.395, 35.263)` | `(0.8965, 0.3270)` | Top-left |
| `11` | `(59.347, 103.694, -26.967)` | `(0.6496, 0.0006)` | Bottom-right |

- **Exact outward face normal:** `(+0.965926, +0.258817, -0.000660)`
- **Tilt angle:** Tilted backward **`15.0°`** from vertical (`cos 15° = 0.9659`, `sin 15° = 0.2588`)
- **Outer bezel quad center:** `(53.25, 126.54, 4.15)`
- **Outer bezel quad size:** `62.23` wide (`Z`) × `47.31` tall (along the tilted plane)

## 3. Actual CRT Glass Inside the Texture Atlas

Inside the embedded `1024 × 1024` base-color texture (`image 0`), the CRT glass sits in the top-right bezel area as solid dark charcoal `RGB(23, 23, 23)` and is shifted **slightly upward** relative to the outer bezel quad:

- **Pixel rect:** `x = [718, 894]` (`w = 176`), `y = [57, 278]` (`h = 221`)
- **UV rect:** `u = [0.7012, 0.8730]`, `v = [0.0557, 0.2715]`
- **Relative position in bezel quad:** `tu = [0.2089, 0.9050]` (`mid = 0.5569`), `tv = [0.1687, 0.8299]` (`mid = 0.4993`)
- **Actual CRT glass 3D center:** `(52.55, 129.14, 4.10)`
- **Actual CRT glass 3D size:** `41.15` wide (`Z`) × `32.82` tall (along tilted glass)
- **CRT glass aspect ratio:** **`1.254`** (~5:4 classic arcade monitor)

## 4. Exact Instructions to Face the Monitor in `<model-viewer>`

`<model-viewer>` spherical coordinates (`camera-orbit="theta phi radius"`):
- `x = r * sin(phi) * sin(theta)`
- `y = r * cos(phi)`
- `z = r * sin(phi) * cos(theta)`

1. **Angles to face the CRT glass strictly straight-on and parallel to the viewport:**
   - **`theta` (azimuth around Y):** `atan2(+0.965926, -0.000660) = +90.04°` → use **`90deg`** (`Math.PI / 2`)
     - *Common bug:* `0deg` looks at `+Z` (the side panel of the cabinet), NOT the front!
   - **`phi` (polar angle from +Y):** `acos(+0.258817) = 75.00°` → use **`75deg`** (`75 * Math.PI / 180`)
     - Matches the `15°` backward tilt of the monitor so the glass plane stays 100% parallel to the viewport.

2. **Target the actual CRT glass center (origin-independent relative offsets):**
   Use normalized offsets from `viewer.getBoundingBoxCenter()` and `viewer.getDimensions()` so the target works regardless of whether `<model-viewer>` recenters the model origin:
   - `fx = (52.55 - 41.29) / 76.29  = +0.1476`
   - `fy = (129.14 - 88.26) / 178.03 = +0.2296`
   - `fz = (4.10 - 4.15) / 66.19    = -0.0008`
   - `crtHeightRatio = 32.82 / 178.03 = 0.1844`
   - `crtAspect = 1.254`

   ```js
   const boxCenter = viewer.getBoundingBoxCenter();
   const boxSize = viewer.getDimensions();
   const crtTarget = {
     x: boxCenter.x + boxSize.x * 0.1476,
     y: boxCenter.y + boxSize.y * 0.2296,
     z: boxCenter.z + boxSize.z * -0.0008,
   };
   ```

3. **Frame cleanly on BOTH desktop landscape and mobile portrait:**
   ```js
   const crtHeight = boxSize.y * 0.1844;
   const crtWidth = crtHeight * 1.254;
   const tanHalfVFov = Math.tan((fovDeg * Math.PI) / 360);
   const tanHalfHFov = tanHalfVFov * (viewportWidth / viewportHeight);

   const fitHeightRadius = (crtHeight / 0.72) / (2 * tanHalfVFov);
   const fitWidthRadius  = (crtWidth / 0.88) / (2 * tanHalfHFov);
   const frameRadius = Math.max(fitHeightRadius, fitWidthRadius);
   ```

4. **Safe minimum zoom distance (avoid backface culling / clipping):**
   Protrusions ahead of the glass plane along normal `(+0.9659, +0.2588, 0)`:
   - `joystick_low`: `~9.1m`
   - `speaker_low`: `~16.0m`

   Always keep the camera **at least `~24–26m` from `crtTarget`** (e.g. `Math.max(crtHeight * 0.85, frameRadius * 0.45, 26)`). Pair with container `scale` + a dark CRT overlay (`#101326`) to sell plunging into the screen without ever clipping behind `front_low`.

5. **Driving `<model-viewer>` smoothly in `requestAnimationFrame`:**
   - Set `min-camera-orbit="auto auto 1m"` and `min-field-of-view="10deg"` on `<model-viewer>`.
   - During the animation set `interpolation-decay="0"` and call `viewer.jumpCameraToGoal()` after setting `viewer.cameraOrbit`, `viewer.cameraTarget`, and `viewer.fieldOfView` so built-in exponential damping does not fight your easing curve.
   - Always compute `theta` delta along the shortest angular arc (`[-π, +π]`).
   - Do NOT conditionally wrap `<model-viewer>` inside `createPortal` — moving it in the React tree remounts it and reloads the 2MB GLB. Keep it in a fixed `stageRef` element mutated directly via `style`.
