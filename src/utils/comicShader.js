import * as THREE from 'three';

/**
 * Simple native Three.js cel (toon) shader material builder.
 *
 * Uses built-in MeshToonMaterial + NearestFilter 3-band gradientMap
 * (paired with OutlineEffect for crisp view-dependent ink outlines).
 * Preserves the GLB's original albedo texture, normal map, and emissive.
 */

export function createToonGradientMap() {
  // 3 crisp cel bands (shadow / midtone / lit) — RGBAFormat works on all WebGL2 GPUs
  const data = new Uint8Array([
    112, 108, 138, 255, // shadow band
    198, 196, 212, 255, // midtone band
    255, 255, 255, 255, // lit band
  ]);
  const tex = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  tex.colorSpace = THREE.NoColorSpace;
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Converts a loaded glTF material into a simple MeshToonMaterial while
 * preserving original textures and normal maps.
 */
export function createComicToonMaterial(srcMat, gradientMap, options = {}) {
  const mat = new THREE.MeshToonMaterial({
    color: srcMat?.color ? srcMat.color.clone() : new THREE.Color(0xffffff),
    map: srcMat?.map || null,
    normalMap: srcMat?.normalMap || null,
    normalScale: srcMat?.normalScale ? srcMat.normalScale.clone() : new THREE.Vector2(1, 1),
    emissive: srcMat?.emissive ? srcMat.emissive.clone() : new THREE.Color(0x000000),
    emissiveMap: srcMat?.emissiveMap || null,
    emissiveIntensity: srcMat?.emissiveIntensity ?? 1,
    gradientMap,
    transparent: Boolean(srcMat?.transparent),
    opacity: srcMat?.opacity ?? 1,
    alphaTest: srcMat?.alphaTest ?? 0,
    side: srcMat?.side ?? THREE.FrontSide,
  });

  // OutlineEffect reads per-material outlineParameters directly from userData
  mat.userData.outlineParameters = {
    thickness: options.outlineThickness ?? 0.0045,
    color: options.outlineColor ?? [0.055, 0.045, 0.085],
    alpha: 1.0,
    visible: true,
    keepAlive: true,
  };

  return mat;
}
