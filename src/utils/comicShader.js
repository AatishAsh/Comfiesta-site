/**
 * Blender-inspired NPR Comic Book Shader for <model-viewer>.
 *
 * Mirrors the classic free Blender NPR Comic node tree (Sun/Key lamp + Shader-to-RGB):
 *   1. Directional key-light NdotL (blended with real scene shadows/IBL) -> 3-stop
 *      ColorRamp terminator (preserves original GLB textures & depth instead of
 *      flattening under uniform neutral IBL).
 *   2. Shadow Terminator Halftone Mask -> 45° rotated Ben-Day dot screen ONLY along
 *      the lit-to-shadow transition edge (lit artwork and deep shadow stay clean).
 *   3. Crisp comic specular highlight shapes with halftone dot breakup.
 *   4. Layer Weight (Fresnel) -> view-dependent cyan comic rim catch-light + subtle
 *      rotating inner ink crease.
 *   5. Solidify + Flip Normals (Inverted Hull) -> pure-black view-dependent ink
 *      outline mesh with aspect-corrected clip-space width.
 *
 * NOTE: Uses <model-viewer>'s undocumented internal Symbol('scene') escape hatch
 * and Three.js material.onBeforeCompile (not part of the official public API).
 */

const CACHE_KEY = 'comfiesta-blender-npr-comic-v6';
const OUTLINE_CACHE_KEY = 'comfiesta-blender-npr-outline-v6';
const THREE_BACK_SIDE = 1; // THREE.BackSide

const COMIC_UNIFORMS_GLSL = /* glsl */ `
uniform float uComicDpr;
uniform float uComicDotSpacing;
uniform float uComicRimStrength;
uniform float uComicCreaseStrength;

float _comicDotScreen(vec2 cssCoord, float cellPx, float coverage) {
  mat2 rot45 = mat2(0.70710678, -0.70710678, 0.70710678, 0.70710678);
  vec2 p = fract((rot45 * cssCoord) / max(cellPx, 2.0)) - 0.5;
  float dist = length(p);
  float radius = sqrt(clamp(coverage, 0.0, 1.0)) * 0.49;
  float aa = clamp(length(vec2(dFdx(dist), dFdy(dist))) * 0.70710678, 0.002, 0.08);
  return 1.0 - smoothstep(radius - aa, radius + aa, dist);
}
`;

const COMIC_BODY_GLSL = /* glsl */ `
#include <dithering_fragment>
{
  // Perceptual sRGB space right after tonemapping + colorspace_fragment
  vec3 _baseSrgb = clamp(gl_FragColor.rgb, 0.0, 1.0);
  vec3 _lumaW = vec3(0.2126, 0.7152, 0.0722);
  float _albedoLum = dot(diffuseColor.rgb, _lumaW);

  // Use world-space key light direction (like Blender Sun Lamp) combined with
  // GLB normal-map detail + real scene shadow energy so neutral IBL never washes out shadows.
  vec3 _n = normalize(normal);
  vec3 _viewDir = normalize(vViewPosition);
  vec3 _worldN = normalize(inverseTransformDirection(_n, viewMatrix));
  vec3 _keyDir = normalize(vec3(0.68, 0.72, 0.42));
  float _keyNdotL = dot(_worldN, _keyDir) * 0.5 + 0.5;

  // Modulate slightly by real scene diffuse brightness so real cast shadows still count
  float _sceneDiff = dot(reflectedLight.directDiffuse + reflectedLight.indirectDiffuse, _lumaW);
  float _sceneMod = clamp(_sceneDiff / max(_albedoLum * 0.9, 0.08), 0.75, 1.15);
  float _litVal = clamp(_keyNdotL * mix(1.0, _sceneMod, 0.32), 0.0, 1.0);

  // 1. Blender ColorRamp (3 distinct comic tonal bands over real textured sRGB)
  float _bandMid = smoothstep(0.38, 0.44, _litVal);
  float _bandLit = smoothstep(0.64, 0.70, _litVal);
  float _shadeGain = mix(0.58, mix(0.92, 1.12, _bandLit), _bandMid);
  // Comic shadow tint: cool purple-indigo in deep shadow, clean neutral in mid/lit
  vec3 _shadowTint = mix(vec3(0.76, 0.70, 1.14), mix(vec3(0.95, 0.93, 1.04), vec3(1.0), _bandLit), _bandMid);
  vec3 _col = clamp(_baseSrgb * _shadeGain * _shadowTint, 0.0, 1.0);

  // Keep near-black CRT glass dot-free and clean when zooming in
  float _texMask = smoothstep(0.012, 0.045, _albedoLum);
  vec2 _cssCoord = gl_FragCoord.xy / max(uComicDpr, 1.0);

  // 2. Shadow Terminator Halftone Band ONLY (dots live strictly along the shadow edge!)
  float _termIn = smoothstep(0.24, 0.38, _litVal);
  float _termOut = 1.0 - smoothstep(0.46, 0.66, _litVal);
  float _terminatorMask = _termIn * _termOut;
  float _dotCoverage = clamp(1.0 - smoothstep(0.26, 0.64, _litVal), 0.0, 1.0) * 0.92;
  float _termDots = _comicDotScreen(_cssCoord, uComicDotSpacing, _dotCoverage) * _terminatorMask * _texMask;
  vec3 _inkColor = vec3(0.05, 0.04, 0.12);
  _col = mix(_col, _inkColor, _termDots * 0.85);

  // 3. Crisp Comic Specular Shape (Blinn-Phong against key light) + edge dot breakup
  vec3 _keyViewDir = normalize((viewMatrix * vec4(_keyDir, 0.0)).xyz);
  vec3 _halfVec = normalize(_keyViewDir + _viewDir);
  float _specRaw = max(dot(_n, _halfVec), 0.0);
  float _specHard = smoothstep(0.86, 0.90, _specRaw);
  float _specDots = _comicDotScreen(_cssCoord, uComicDotSpacing * 0.85, smoothstep(0.72, 0.88, _specRaw));
  float _specShape = clamp(_specHard + smoothstep(0.74, 0.86, _specRaw) * _specDots * 0.6, 0.0, 1.0);
  _col = mix(_col, clamp(_col + vec3(0.32, 0.30, 0.35), 0.0, 1.0), _specShape * 0.65 * _texMask);

  // 4. Layer Weight (Fresnel) -> View-dependent comic cyan rim + rotating crease ink
  float _ndotv = abs(dot(_n, _viewDir));
  float _facing = 1.0 - _ndotv;
  float _rimBand = smoothstep(0.58, 0.68, _facing) * _bandMid;
  _col += vec3(0.08, 0.28, 0.36) * _rimBand * uComicRimStrength;

  // Inner view-dependent ink crease complementing outer inverted-hull outline
  float _crease = 1.0 - smoothstep(0.12, 0.22, _ndotv);
  _col = mix(_col, vec3(0.03, 0.03, 0.05), _crease * uComicCreaseStrength);

  gl_FragColor.rgb = clamp(_col, 0.0, 1.0);
}
`;

const OUTLINE_VERT_UNIFORMS = /* glsl */ `
uniform float uOutlineWidth;
uniform float uOutlineAspect;
`;

const OUTLINE_VERT_EXTRUDE = /* glsl */ `
#include <project_vertex>
{
  vec3 _outN = normalize(transformedNormal);
  vec2 _clipN = (projectionMatrix * vec4(_outN, 0.0)).xy;
  float _clipLen = length(_clipN);
  if (_clipLen > 0.0001) {
    gl_Position.xy += (_clipN / _clipLen) * uOutlineWidth * gl_Position.w
      * vec2(1.0 / max(uOutlineAspect, 0.25), 1.0);
  }
}
`;

const OUTLINE_FRAG_REPLACE = /* glsl */ `
#include <dithering_fragment>
gl_FragColor = vec4(0.03, 0.025, 0.055, 1.0);
`;

function patchComicMaterial(material, sharedUniforms, options) {
  if (!material || material.isShadowMaterial || material.colorWrite === false) return false;
  if (
    !material.isMeshStandardMaterial &&
    !material.isMeshPhysicalMaterial &&
    typeof material.onBeforeCompile !== 'function'
  ) {
    return false;
  }

  material.userData = material.userData || {};
  if (material.userData.__comicHalftonePatched === CACHE_KEY) return false;

  const prevCompile = material.userData.__comicOrigOnBeforeCompile || material.onBeforeCompile;
  material.userData.__comicOrigOnBeforeCompile = prevCompile;
  material.userData.__comicHalftonePatched = CACHE_KEY;

  material.onBeforeCompile = (shader, renderer) => {
    if (typeof prevCompile === 'function') {
      prevCompile(shader, renderer);
    }

    if (
      !shader.fragmentShader.includes('#include <common>') ||
      !shader.fragmentShader.includes('#include <dithering_fragment>')
    ) {
      return;
    }

    shader.uniforms.uComicDpr = sharedUniforms.uComicDpr;
    shader.uniforms.uComicDotSpacing = { value: options.dotSpacing };
    shader.uniforms.uComicRimStrength = { value: options.rimStrength };
    shader.uniforms.uComicCreaseStrength = { value: options.creaseStrength };

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <common>',
      `#include <common>\n${COMIC_UNIFORMS_GLSL}`,
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <dithering_fragment>',
      COMIC_BODY_GLSL,
    );
  };

  material.customProgramCacheKey = () => CACHE_KEY;
  material.needsUpdate = true;
  return true;
}

function createOutlineMaterial(baseMaterial, sharedUniforms, outlineWidth) {
  const mat = baseMaterial.clone();
  mat.side = THREE_BACK_SIDE;
  mat.depthTest = true;
  mat.depthWrite = true;
  mat.map = null;
  mat.normalMap = null;
  mat.roughnessMap = null;
  mat.metalnessMap = null;
  mat.emissiveMap = null;
  mat.userData = { __isComicOutlineMat: true };

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uOutlineWidth = { value: outlineWidth };
    shader.uniforms.uOutlineAspect = sharedUniforms.uOutlineAspect;

    if (
      shader.vertexShader.includes('#include <common>') &&
      shader.vertexShader.includes('#include <project_vertex>')
    ) {
      shader.vertexShader = shader.vertexShader.replace(
        '#include <common>',
        `#include <common>\n${OUTLINE_VERT_UNIFORMS}`,
      );
      shader.vertexShader = shader.vertexShader.replace(
        '#include <project_vertex>',
        OUTLINE_VERT_EXTRUDE,
      );
    }

    if (shader.fragmentShader.includes('#include <dithering_fragment>')) {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <dithering_fragment>',
        OUTLINE_FRAG_REPLACE,
      );
    }
  };

  mat.customProgramCacheKey = () => OUTLINE_CACHE_KEY;
  mat.needsUpdate = true;
  return mat;
}

function removeOldOutlines(root) {
  const toRemove = [];
  root.traverse((node) => {
    if (node.userData?.__isComicOutline) {
      toRemove.push(node);
    }
  });
  for (const node of toRemove) {
    if (node.parent) node.parent.remove(node);
    node.material?.dispose?.();
  }
}

function getViewportAspect(viewer) {
  const rect = viewer.getBoundingClientRect?.();
  if (rect && rect.width > 0 && rect.height > 0) {
    return rect.width / rect.height;
  }
  return window.innerWidth / Math.max(window.innerHeight, 1);
}

/**
 * Applies the Blender-style NPR Comic Book shader + view-dependent inverted-hull
 * ink outline onto every mesh inside <model-viewer>.
 * Returns a cleanup callback that removes resize listener and outline hulls.
 */
export function applyComicHalftoneShader(viewer, opts = {}) {
  if (!viewer) return () => {};

  const options = {
    dotSpacing: opts.dotSpacing ?? 7.0,
    rimStrength: opts.rimStrength ?? 0.72,
    creaseStrength: opts.creaseStrength ?? 0.62,
    outlineWidth: opts.outlineWidth ?? 0.015,
  };

  const sceneSymbol = Object.getOwnPropertySymbols(viewer).find(
    (sym) => sym.description === 'scene',
  );
  if (!sceneSymbol) {
    if (import.meta.env?.DEV) {
      console.warn('[comicShader] Internal model-viewer scene symbol not found.');
    }
    return () => {};
  }

  const modelScene = viewer[sceneSymbol];
  if (!modelScene || typeof modelScene.traverse !== 'function') {
    if (import.meta.env?.DEV) {
      console.warn('[comicShader] Internal model-viewer scene object unavailable.');
    }
    return () => {};
  }

  const root =
    modelScene.target && typeof modelScene.target.traverse === 'function'
      ? modelScene.target
      : modelScene;

  removeOldOutlines(root);

  const sharedUniforms = {
    uComicDpr: { value: Math.max(window.devicePixelRatio || 1, 1) },
    uOutlineAspect: { value: getViewportAspect(viewer) },
  };

  const targetMeshes = [];
  let patchedCount = 0;

  root.traverse((node) => {
    if (!node.isMesh || !node.material || node.userData?.__isComicOutline) return;
    if (node.material.isShadowMaterial || node.material.colorWrite === false) return;

    const materials = Array.isArray(node.material) ? node.material : [node.material];
    let matched = false;
    for (const mat of materials) {
      if (patchComicMaterial(mat, sharedUniforms, options)) {
        patchedCount += 1;
      }
      if (mat && (mat.isMeshStandardMaterial || mat.isMeshPhysicalMaterial)) {
        matched = true;
      }
    }
    if (matched) {
      targetMeshes.push(node);
    }
  });

  let outlineMaterial = null;
  let outlineCount = 0;
  if (targetMeshes.length > 0 && targetMeshes[0].material) {
    const sampleMat = Array.isArray(targetMeshes[0].material)
      ? targetMeshes[0].material[0]
      : targetMeshes[0].material;
    if (sampleMat && typeof sampleMat.clone === 'function') {
      outlineMaterial = createOutlineMaterial(sampleMat, sharedUniforms, options.outlineWidth);
      for (const mesh of targetMeshes) {
        if (!mesh.geometry || !mesh.constructor) continue;
        const hull = new mesh.constructor(mesh.geometry, outlineMaterial);
        hull.name = `${mesh.name || 'mesh'}_comic_outline`;
        hull.userData = { __isComicOutline: true };
        hull.castShadow = false;
        hull.receiveShadow = false;
        hull.frustumCulled = mesh.frustumCulled;
        mesh.add(hull);
        outlineCount += 1;
      }
    }
  }

  if (import.meta.env?.DEV) {
    console.info('[comicShader] Applied:', {
      patchedMaterials: patchedCount,
      targetMeshes: targetMeshes.length,
      outlineHulls: outlineCount,
    });
  }

  const refreshRender = () => {
    if (typeof modelScene.queueRender === 'function') {
      modelScene.queueRender();
    }
    if (typeof viewer.requestUpdate === 'function') {
      viewer.requestUpdate();
    }
  };

  if (patchedCount > 0 || outlineCount > 0) {
    refreshRender();
  }

  const handleResize = () => {
    sharedUniforms.uComicDpr.value = Math.max(window.devicePixelRatio || 1, 1);
    sharedUniforms.uOutlineAspect.value = getViewportAspect(viewer);
    refreshRender();
  };
  window.addEventListener('resize', handleResize);

  return () => {
    window.removeEventListener('resize', handleResize);
    removeOldOutlines(root);
    outlineMaterial?.dispose?.();
  };
}
