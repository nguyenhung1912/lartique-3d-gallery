import * as THREE from 'three';

// Deterministic fast hash for seamless tileable procedural textures
function hash2(ix: number, iy: number, seed: number): number {
  let n = ix * 374761393 + iy * 668265263 + seed * 1442695041;
  n = (n ^ (n >> 13)) * 1274126177;
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

function smoothstep(t: number): number {
  return t * t * (3 - 2 * t);
}

/** Seamless tileable 2D value noise in [0, 1]. */
function tileNoise(
  u: number,
  v: number,
  freqX: number,
  freqY: number,
  seed: number,
): number {
  const x = u * freqX;
  const y = v * freqY;
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = smoothstep(x - ix);
  const fy = smoothstep(y - iy);

  const x0 = ((ix % freqX) + freqX) % freqX;
  const x1 = (x0 + 1) % freqX;
  const y0 = ((iy % freqY) + freqY) % freqY;
  const y1 = (y0 + 1) % freqY;

  const v00 = hash2(x0, y0, seed);
  const v10 = hash2(x1, y0, seed);
  const v01 = hash2(x0, y1, seed);
  const v11 = hash2(x1, y1, seed);

  const a = v00 + (v10 - v00) * fx;
  const b = v01 + (v11 - v01) * fx;
  return a + (b - a) * fy;
}

/** Multi-octave seamless FBM in [0, 1]. */
function fbmTile(
  u: number,
  v: number,
  baseFreqX: number,
  baseFreqY: number,
  seed: number,
  octaves = 4,
): number {
  let value = 0;
  let amp = 0.5;
  let norm = 0;
  let fx = baseFreqX;
  let fy = baseFreqY;
  for (let i = 0; i < octaves; i++) {
    value += tileNoise(u, v, fx, fy, seed + i * 31) * amp;
    norm += amp;
    amp *= 0.5;
    fx *= 2;
    fy *= 2;
  }
  return value / norm;
}

export interface TravertineFloorPBR {
  material: THREE.MeshStandardMaterial;
  disposables: Array<{ dispose: () => void }>;
}

/**
 * Phase 2C Beige Travertine Stone Floor (#CFC0AA reference — visibly darker than #F0EBE2 walls).
 * Features layered organic veining, subtle mineral pores, honed satin sheen (non-mirror),
 * and seamless tiling without obvious grid repetition.
 */
export function createTravertineFloorPBR(
  maxAnisotropy: number,
): TravertineFloorPBR {
  const size = 512;
  const albedoCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  const normalCanvas = document.createElement('canvas');
  albedoCanvas.width = roughCanvas.width = normalCanvas.width = size;
  albedoCanvas.height = roughCanvas.height = normalCanvas.height = size;

  const albedoCtx = albedoCanvas.getContext('2d')!;
  const roughCtx = roughCanvas.getContext('2d')!;
  const normalCtx = normalCanvas.getContext('2d')!;

  const albedoImg = albedoCtx.createImageData(size, size);
  const roughImg = roughCtx.createImageData(size, size);
  const heightField = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;

      // Subtle large-format organic stone variation (no harsh grid seams)
      const warp = fbmTile(u, v, 3, 3, 17) * 0.12;
      const vein1 = fbmTile(u + warp, v * 0.5 + warp * 0.4, 3, 10, 41);
      const vein2 = fbmTile(u * 0.6 - warp * 0.5, v + warp * 0.3, 6, 16, 79);
      const mineralBand = Math.sin((v * 5 + warp * 4) * Math.PI * 2) * 0.5 + 0.5;
      const fineGrain = tileNoise(u, v, 48, 48, 113);
      const poreNoise = tileNoise(u, v, 72, 24, 151);

      const isPore = poreNoise < 0.055 ? (0.055 - poreNoise) / 0.055 : 0;

      // Reference Beige Travertine #CFC0AA = RGB(207, 192, 170)
      const tone =
        (vein1 - 0.5) * 20 +
        (vein2 - 0.5) * 12 +
        (mineralBand - 0.5) * 9 +
        (fineGrain - 0.5) * 5 -
        isPore * 22;

      const r = Math.max(0, Math.min(255, 207 + tone));
      const g = Math.max(0, Math.min(255, 192 + tone * 0.94));
      const b = Math.max(0, Math.min(255, 170 + tone * 0.88));

      const idx = (y * size + x) * 4;
      albedoImg.data[idx] = Math.round(r);
      albedoImg.data[idx + 1] = Math.round(g);
      albedoImg.data[idx + 2] = Math.round(b);
      albedoImg.data[idx + 3] = 255;

      // Honed satin travertine roughness: 0.46..0.78 (subtle natural sheen, never a mirror)
      const roughVal = Math.min(
        0.92,
        Math.max(0.46, 0.54 + (1 - vein1) * 0.16 + fineGrain * 0.06 + isPore * 0.24),
      );
      const roughByte = Math.round(roughVal * 255);
      roughImg.data[idx] = roughByte;
      roughImg.data[idx + 1] = roughByte;
      roughImg.data[idx + 2] = roughByte;
      roughImg.data[idx + 3] = 255;

      heightField[y * size + x] =
        vein1 * 0.42 + vein2 * 0.25 + fineGrain * 0.14 - isPore * 0.45;
    }
  }

  albedoCtx.putImageData(albedoImg, 0, 0);
  roughCtx.putImageData(roughImg, 0, 0);

  // Convert height field into a crisp Sobel tangent-space normal map
  const normalImg = normalCtx.createImageData(size, size);
  const strength = 2.6;
  for (let y = 0; y < size; y++) {
    const ym1 = (y - 1 + size) % size;
    const yp1 = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm1 = (x - 1 + size) % size;
      const xp1 = (x + 1) % size;

      const tl = heightField[ym1 * size + xm1];
      const tc = heightField[ym1 * size + x];
      const tr = heightField[ym1 * size + xp1];
      const ml = heightField[y * size + xm1];
      const mr = heightField[y * size + xp1];
      const bl = heightField[yp1 * size + xm1];
      const bc = heightField[yp1 * size + x];
      const br = heightField[yp1 * size + xp1];

      const dx = (tr + 2 * mr + br - (tl + 2 * ml + bl)) * strength;
      const dy = (bl + 2 * bc + br - (tl + 2 * tc + tr)) * strength;
      const dz = 1.0;
      const invLen = 1 / Math.sqrt(dx * dx + dy * dy + dz * dz);

      const idx = (y * size + x) * 4;
      normalImg.data[idx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      normalImg.data[idx + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      normalImg.data[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      normalImg.data[idx + 3] = 255;
    }
  }
  normalCtx.putImageData(normalImg, 0, 0);

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(7, 7);
  map.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(7, 7);
  roughnessMap.anisotropy = maxAnisotropy;

  const normalMap = new THREE.CanvasTexture(normalCanvas);
  normalMap.wrapS = THREE.RepeatWrapping;
  normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.repeat.set(7, 7);
  normalMap.anisotropy = maxAnisotropy;

  const material = new THREE.MeshStandardMaterial({
    map,
    roughnessMap,
    normalMap,
    normalScale: new THREE.Vector2(0.42, 0.42),
    roughness: 1.0,
    metalness: 0.03,
    envMapIntensity: 0.62,
  });

  return {
    material,
    disposables: [map, roughnessMap, normalMap, material],
  };
}

export interface IvoryPlasterPBR {
  outerMaterial: THREE.MeshStandardMaterial;
  innerMaterial: THREE.MeshStandardMaterial;
  ceilingMaterial: THREE.MeshStandardMaterial;
  disposables: Array<{ dispose: () => void }>;
}

/**
 * Phase 2C Fine Matte Warm Ivory Plaster (#F0EBE2 walls, #E6DED0 ceiling).
 * Includes subtle trowel variation and gentle architectural vertical light falloff.
 */
export function createIvoryPlasterPBR(maxAnisotropy: number): IvoryPlasterPBR {
  const size = 512;
  const albedoCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  const bumpCanvas = document.createElement('canvas');
  albedoCanvas.width = roughCanvas.width = bumpCanvas.width = size;
  albedoCanvas.height = roughCanvas.height = bumpCanvas.height = size;

  const albedoCtx = albedoCanvas.getContext('2d')!;
  const roughCtx = roughCanvas.getContext('2d')!;
  const bumpCtx = bumpCanvas.getContext('2d')!;

  const albedoImg = albedoCtx.createImageData(size, size);
  const roughImg = roughCtx.createImageData(size, size);
  const bumpImg = bumpCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    // Gentle architectural vertical gradient: softly brighter near upper cove, grounded near floor
    const verticalTone = 1.015 - Math.pow(v, 1.35) * 0.065;

    for (let x = 0; x < size; x++) {
      const u = x / size;
      const trowel = fbmTile(u, v, 5, 4, 211);
      const grain = tileNoise(u, v, 64, 64, 263);

      // Reference Warm Ivory #F0EBE2 = RGB(240, 235, 226)
      const delta = (trowel - 0.5) * 11 + (grain - 0.5) * 4;
      const r = Math.max(0, Math.min(255, (240 + delta) * verticalTone));
      const g = Math.max(0, Math.min(255, (235 + delta * 0.96) * verticalTone));
      const b = Math.max(0, Math.min(255, (226 + delta * 0.92) * verticalTone));

      const idx = (y * size + x) * 4;
      albedoImg.data[idx] = Math.round(r);
      albedoImg.data[idx + 1] = Math.round(g);
      albedoImg.data[idx + 2] = Math.round(b);
      albedoImg.data[idx + 3] = 255;

      // Matte velvet plaster roughness (0.86..0.96)
      const roughByte = Math.round((0.86 + trowel * 0.07 + grain * 0.03) * 255);
      roughImg.data[idx] = roughByte;
      roughImg.data[idx + 1] = roughByte;
      roughImg.data[idx + 2] = roughByte;
      roughImg.data[idx + 3] = 255;

      const bumpByte = Math.round((0.42 + trowel * 0.38 + grain * 0.2) * 255);
      bumpImg.data[idx] = bumpByte;
      bumpImg.data[idx + 1] = bumpByte;
      bumpImg.data[idx + 2] = bumpByte;
      bumpImg.data[idx + 3] = 255;
    }
  }

  albedoCtx.putImageData(albedoImg, 0, 0);
  roughCtx.putImageData(roughImg, 0, 0);
  bumpCtx.putImageData(bumpImg, 0, 0);

  const wallMap = new THREE.CanvasTexture(albedoCanvas);
  wallMap.colorSpace = THREE.SRGBColorSpace;
  wallMap.wrapS = THREE.RepeatWrapping;
  wallMap.wrapT = THREE.ClampToEdgeWrapping;
  wallMap.repeat.set(10, 1);
  wallMap.anisotropy = maxAnisotropy;

  const roughMap = new THREE.CanvasTexture(roughCanvas);
  roughMap.wrapS = THREE.RepeatWrapping;
  roughMap.wrapT = THREE.ClampToEdgeWrapping;
  roughMap.repeat.set(10, 1);
  roughMap.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.ClampToEdgeWrapping;
  bumpMap.repeat.set(10, 1);
  bumpMap.anisotropy = maxAnisotropy;

  const outerMaterial = new THREE.MeshStandardMaterial({
    map: wallMap,
    roughnessMap: roughMap,
    bumpMap,
    bumpScale: 0.018,
    roughness: 1.0,
    metalness: 0.0,
    envMapIntensity: 0.3,
    side: THREE.BackSide,
  });

  const innerMaterial = new THREE.MeshStandardMaterial({
    map: wallMap,
    roughnessMap: roughMap,
    bumpMap,
    bumpScale: 0.018,
    roughness: 1.0,
    metalness: 0.0,
    envMapIntensity: 0.32,
    side: THREE.FrontSide,
  });

  // Ceiling #E6DED0 — clearly differentiated from #F0EBE2 walls and #CFC0AA floor
  const ceilingMaterial = new THREE.MeshStandardMaterial({
    color: 0xe6ded0,
    roughnessMap: roughMap,
    bumpMap,
    bumpScale: 0.01,
    roughness: 0.94,
    metalness: 0.0,
    envMapIntensity: 0.26,
    side: THREE.BackSide,
  });

  return {
    outerMaterial,
    innerMaterial,
    ceilingMaterial,
    disposables: [
      wallMap,
      roughMap,
      bumpMap,
      outerMaterial,
      innerMaterial,
      ceilingMaterial,
    ],
  };
}

export interface NaturalOakFramePBR {
  material: THREE.MeshStandardMaterial;
  disposables: Array<{ dispose: () => void }>;
}

/**
 * Phase 2C Natural Warm Oak Wood PBR for museum picture frames.
 * Organic longitudinal grain, matte-satin finish (roughness 0.54..0.70), subtle bump.
 */
export function createNaturalOakPBR(maxAnisotropy: number): NaturalOakFramePBR {
  const size = 256;
  const albedoCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  const bumpCanvas = document.createElement('canvas');
  albedoCanvas.width = roughCanvas.width = bumpCanvas.width = size;
  albedoCanvas.height = roughCanvas.height = bumpCanvas.height = size;

  const albedoCtx = albedoCanvas.getContext('2d')!;
  const roughCtx = roughCanvas.getContext('2d')!;
  const bumpCtx = bumpCanvas.getContext('2d')!;

  const albedoImg = albedoCtx.createImageData(size, size);
  const roughImg = roughCtx.createImageData(size, size);
  const bumpImg = bumpCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      // Elongated natural oak grain along U
      const grainWarp = fbmTile(u, v, 2, 10, 307) * 0.25;
      const ring = Math.sin((v * 14 + grainWarp * 6) * Math.PI * 2) * 0.5 + 0.5;
      const fiber = fbmTile(u, v, 4, 32, 353);

      // Warm natural oak base RGB(166, 128, 88)
      const delta = (ring - 0.5) * 24 + (fiber - 0.5) * 14;
      const r = Math.max(0, Math.min(255, 166 + delta));
      const g = Math.max(0, Math.min(255, 128 + delta * 0.85));
      const b = Math.max(0, Math.min(255, 88 + delta * 0.7));

      const idx = (y * size + x) * 4;
      albedoImg.data[idx] = Math.round(r);
      albedoImg.data[idx + 1] = Math.round(g);
      albedoImg.data[idx + 2] = Math.round(b);
      albedoImg.data[idx + 3] = 255;

      const roughByte = Math.round((0.56 + (1 - ring) * 0.12 + fiber * 0.06) * 255);
      roughImg.data[idx] = roughByte;
      roughImg.data[idx + 1] = roughByte;
      roughImg.data[idx + 2] = roughByte;
      roughImg.data[idx + 3] = 255;

      const bumpByte = Math.round((0.4 + ring * 0.35 + fiber * 0.25) * 255);
      bumpImg.data[idx] = bumpByte;
      bumpImg.data[idx + 1] = bumpByte;
      bumpImg.data[idx + 2] = bumpByte;
      bumpImg.data[idx + 3] = 255;
    }
  }

  albedoCtx.putImageData(albedoImg, 0, 0);
  roughCtx.putImageData(roughImg, 0, 0);
  bumpCtx.putImageData(bumpImg, 0, 0);

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 2);
  map.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(2, 2);

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 2);

  const material = new THREE.MeshStandardMaterial({
    map,
    roughnessMap,
    bumpMap,
    bumpScale: 0.015,
    roughness: 1.0,
    metalness: 0.04,
    envMapIntensity: 0.48,
  });

  return {
    material,
    disposables: [map, roughnessMap, bumpMap, material],
  };
}

/**
 * Soft 3200K warm indirect cove light wash running along the upper curved walls.
 */
export function createCoveLightWashTexture(
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 8;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, 'rgba(255, 240, 208, 0.44)');
  grad.addColorStop(0.22, 'rgba(255, 234, 196, 0.24)');
  grad.addColorStop(0.6, 'rgba(255, 230, 188, 0.08)');
  grad.addColorStop(1.0, 'rgba(255, 228, 184, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 8, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Soft architectural floor-to-wall Ambient Occlusion gradient strip.
 * Grounds the curved walls onto the travertine floor without heavy real-time shadows.
 */
export function createFloorWallAOTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 8;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0.0, 'rgba(66, 52, 38, 0.0)');
  grad.addColorStop(0.58, 'rgba(66, 52, 38, 0.06)');
  grad.addColorStop(0.86, 'rgba(62, 48, 34, 0.16)');
  grad.addColorStop(1.0, 'rgba(56, 44, 30, 0.28)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 8, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Rectangular soft museum drop-shadow behind each framed artwork.
 * Two-stage umbra + penumbra gives realistic depth for frames standing off the wall.
 */
export function createFrameDropShadowTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 320;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  // Soft outer penumbra
  ctx.save();
  ctx.filter = 'blur(18px)';
  ctx.fillStyle = 'rgba(58, 44, 30, 0.24)';
  ctx.fillRect(36, 36, w - 72, h - 72);
  ctx.restore();

  // Tighter inner contact umbra
  ctx.save();
  ctx.filter = 'blur(7px)';
  ctx.fillStyle = 'rgba(48, 36, 24, 0.28)';
  ctx.fillRect(46, 46, w - 92, h - 92);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Subtle warm gallery wall-wash accent behind each artwork.
 */
export function createSoftWallWashTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 108, 14, 128, 128, 128);
  grad.addColorStop(0.0, 'rgba(255, 242, 218, 0.20)');
  grad.addColorStop(0.48, 'rgba(255, 238, 208, 0.08)');
  grad.addColorStop(1.0, 'rgba(255, 235, 202, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates a lightweight PMREM warm gallery studio environment map so PBR materials
 * (beige travertine floor, warm oak frames, taupe bench) catch soft realistic reflections.
 */
export function createWarmGalleryEnvironment(
  renderer: THREE.WebGLRenderer,
): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0xe6ded0);

  const panelGeo = new THREE.PlaneGeometry(14, 14);
  const topPanelMat = new THREE.MeshBasicMaterial({
    color: 0xfff3de,
    side: THREE.DoubleSide,
  });
  const topPanel = new THREE.Mesh(panelGeo, topPanelMat);
  topPanel.position.set(0, 8, 0);
  topPanel.rotation.x = Math.PI / 2;
  envScene.add(topPanel);

  // Beige travertine floor bounce panel
  const floorPanelMat = new THREE.MeshBasicMaterial({
    color: 0xcfc0aa,
    side: THREE.DoubleSide,
  });
  const floorPanel = new THREE.Mesh(panelGeo, floorPanelMat);
  floorPanel.position.set(0, -8, 0);
  floorPanel.rotation.x = Math.PI / 2;
  envScene.add(floorPanel);

  // Warm ivory side bounce panels
  const sideMat = new THREE.MeshBasicMaterial({
    color: 0xf0ebe2,
    side: THREE.DoubleSide,
  });
  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2;
    const panel = new THREE.Mesh(panelGeo, sideMat);
    panel.position.set(Math.cos(angle) * 9, 1, Math.sin(angle) * 9);
    panel.lookAt(0, 1, 0);
    envScene.add(panel);
  }

  const renderTarget = pmrem.fromScene(envScene, 0.04);
  panelGeo.dispose();
  topPanelMat.dispose();
  floorPanelMat.dispose();
  sideMat.dispose();
  pmrem.dispose();

  return renderTarget.texture;
}
