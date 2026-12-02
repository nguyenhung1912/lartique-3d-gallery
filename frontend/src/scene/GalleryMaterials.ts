import * as THREE from 'three';

/**
 * Deterministic 2D hash for seamless procedural stone & plaster micro-textures.
 */
function hash2(x: number, y: number, seed = 17): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

/**
 * Seamless tileable 2D value noise over period (px, py).
 */
function tileNoise(
  u: number,
  v: number,
  px: number,
  py: number,
  seed = 17,
): number {
  const x = u * px;
  const y = v * py;
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);

  const ix0 = ((x0 % px) + px) % px;
  const iy0 = ((y0 % py) + py) % py;
  const ix1 = (ix0 + 1) % px;
  const iy1 = (iy0 + 1) % py;

  const a = hash2(ix0, iy0, seed);
  const b = hash2(ix1, iy0, seed);
  const c = hash2(ix0, iy1, seed);
  const d = hash2(ix1, iy1, seed);

  const top = a + (b - a) * sx;
  const bottom = c + (d - c) * sx;
  return top + (bottom - top) * sy;
}

function fbmTile(u: number, v: number, baseX: number, baseY: number, seed: number): number {
  let val = 0;
  let amp = 0.52;
  let freqX = baseX;
  let freqY = baseY;
  for (let o = 0; o < 4; o++) {
    val += amp * tileNoise(u, v, freqX, freqY, seed + o * 13);
    freqX *= 2;
    freqY *= 2;
    amp *= 0.48;
  }
  return val;
}

/**
 * Converts a scalar heightfield [0..1] (size x size) into a tangent-space normal map.
 */
function heightFieldToNormalTexture(
  height: Float32Array,
  size: number,
  strength: number,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const d = img.data;

  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;

      const dx = (height[y * size + xp] - height[y * size + xm]) * strength;
      const dy = (height[yp * size + x] - height[ym * size + x]) * strength;
      const dz = 1.0;
      const invLen = 1 / Math.sqrt(dx * dx + dy * dy + dz * dz);

      const idx = (y * size + x) * 4;
      d[idx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      d[idx + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      d[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      d[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export interface TravertineFloorBundle {
  material: THREE.MeshStandardMaterial;
  disposables: Array<{ dispose: () => void }>;
}

/**
 * Creates a seamless cream Travertine stone PBR material (albedo + roughness + normal)
 * with organic sedimentary veining, micro-pores, and soft satin stone sheen (not mirror-like).
 */
export function createTravertineFloorPBR(
  maxAnisotropy: number,
): TravertineFloorBundle {
  const size = 512;
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const albedoCtx = albedoCanvas.getContext('2d')!;
  const albedoImg = albedoCtx.createImageData(size, size);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const roughCtx = roughCanvas.getContext('2d')!;
  const roughImg = roughCtx.createImageData(size, size);

  const height = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;

      // Broad stone tone variation + elongated horizontal travertine veins
      const broad = fbmTile(u, v, 3, 3, 11);
      const warp = fbmTile(u, v, 4, 6, 37) * 0.14;
      const vein = fbmTile(u, (v + warp) % 1, 3, 14, 71);
      const fine = tileNoise(u, v, 48, 48, 103);

      // Subtle travertine pores (rare tiny recessed mineral pits)
      const poreNoise = tileNoise(u, v, 32, 64, 149);
      const pore = poreNoise > 0.88 ? (poreNoise - 0.88) / 0.12 : 0;

      // Subtle large-format honed slab joints (2x2 slabs per tile, soft low-contrast seam)
      const slabX = (u * 2) % 1;
      const slabY = (v * 2) % 1;
      const edgeDist = Math.min(slabX, 1 - slabX, slabY, 1 - slabY);
      const grout = edgeDist < 0.0045 ? (0.0045 - edgeDist) / 0.0045 : 0;

      // Cream travertine palette: Ivory #F2E8D5 <-> Sand #E2D1B4 <-> Warm mineral #D5C1A0
      const veinMix = Math.max(0, Math.min(1, vein * 0.72 + broad * 0.28));
      let r = 240 - veinMix * 20 - pore * 14 - grout * 16 + (fine - 0.5) * 4;
      let g = 229 - veinMix * 24 - pore * 16 - grout * 17 + (fine - 0.5) * 4;
      let b = 208 - veinMix * 28 - pore * 17 - grout * 18 + (fine - 0.5) * 3;

      r = Math.max(0, Math.min(255, r));
      g = Math.max(0, Math.min(255, g));
      b = Math.max(0, Math.min(255, b));

      const idx = (y * size + x) * 4;
      albedoImg.data[idx] = Math.round(r);
      albedoImg.data[idx + 1] = Math.round(g);
      albedoImg.data[idx + 2] = Math.round(b);
      albedoImg.data[idx + 3] = 255;

      // Honed satin roughness: 0.44 in smooth veins, 0.64 in mineral bands, 0.85 in pores/grout
      const roughVal = Math.min(
        1,
        0.44 + veinMix * 0.18 + fine * 0.05 + pore * 0.28 + grout * 0.35,
      );
      const roughByte = Math.round(roughVal * 255);
      roughImg.data[idx] = roughByte;
      roughImg.data[idx + 1] = roughByte;
      roughImg.data[idx + 2] = roughByte;
      roughImg.data[idx + 3] = 255;

      height[y * size + x] =
        0.55 + (broad - 0.5) * 0.15 + (vein - 0.5) * 0.22 - pore * 0.35 - grout * 0.45;
    }
  }

  albedoCtx.putImageData(albedoImg, 0, 0);
  roughCtx.putImageData(roughImg, 0, 0);

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(9, 9);
  map.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(9, 9);
  roughnessMap.anisotropy = maxAnisotropy;

  const normalMap = heightFieldToNormalTexture(height, size, 1.8, maxAnisotropy);
  normalMap.repeat.set(9, 9);

  const material = new THREE.MeshStandardMaterial({
    map,
    roughnessMap,
    normalMap,
    normalScale: new THREE.Vector2(0.28, 0.28),
    roughness: 1.0, // Driven by roughnessMap (0.44..0.85 honed satin)
    metalness: 0.04,
    envMapIntensity: 0.55,
  });

  return {
    material,
    disposables: [map, roughnessMap, normalMap, material],
  };
}

export interface IvoryPlasterBundle {
  outerMaterial: THREE.MeshStandardMaterial;
  innerMaterial: THREE.MeshStandardMaterial;
  ceilingMaterial: THREE.MeshStandardMaterial;
  disposables: Array<{ dispose: () => void }>;
}

/**
 * Creates subtle matte Ivory (#F5EFE3) Venetian plaster PBR materials
 * for the curved outer wall, inner pillar, and ceiling.
 */
export function createIvoryPlasterPBR(
  maxAnisotropy: number,
): IvoryPlasterBundle {
  const size = 512;
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const albedoCtx = albedoCanvas.getContext('2d')!;
  const albedoImg = albedoCtx.createImageData(size, size);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const roughCtx = roughCanvas.getContext('2d')!;
  const roughImg = roughCtx.createImageData(size, size);

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bumpCtx = bumpCanvas.getContext('2d')!;
  const bumpImg = bumpCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    // Gentle architectural vertical tone: slightly brighter near cove, grounded near floor
    const verticalTone = 1.0 + (0.5 - Math.abs(v - 0.32)) * 0.025 - v * 0.028;

    for (let x = 0; x < size; x++) {
      const u = x / size;
      const trowel = fbmTile(u, v, 5, 4, 211);
      const grain = tileNoise(u, v, 64, 64, 263);

      // Base Ivory #F5EFE3 = RGB(245, 239, 227)
      const delta = (trowel - 0.5) * 9 + (grain - 0.5) * 3.5;
      const r = Math.max(0, Math.min(255, (245 + delta) * verticalTone));
      const g = Math.max(0, Math.min(255, (239 + delta * 0.96) * verticalTone));
      const b = Math.max(0, Math.min(255, (227 + delta * 0.9) * verticalTone));

      const idx = (y * size + x) * 4;
      albedoImg.data[idx] = Math.round(r);
      albedoImg.data[idx + 1] = Math.round(g);
      albedoImg.data[idx + 2] = Math.round(b);
      albedoImg.data[idx + 3] = 255;

      // Matte velvet plaster roughness (0.85..0.95)
      const roughByte = Math.round((0.86 + trowel * 0.07 + grain * 0.03) * 255);
      roughImg.data[idx] = roughByte;
      roughImg.data[idx + 1] = roughByte;
      roughImg.data[idx + 2] = roughByte;
      roughImg.data[idx + 3] = 255;

      const bumpByte = Math.round((0.45 + trowel * 0.35 + grain * 0.2) * 255);
      bumpImg.data[idx] = bumpByte;
      bumpImg.data[idx + 1] = bumpByte;
      bumpImg.data[idx + 2] = bumpByte;
      bumpImg.data[idx + 3] = 255;
    }
  }

  albedoCtx.putImageData(albedoImg, 0, 0);
  roughCtx.putImageData(roughImg, 0, 0);
  bumpCtx.putImageData(bumpImg, 0, 0);

  const outerMap = new THREE.CanvasTexture(albedoCanvas);
  outerMap.colorSpace = THREE.SRGBColorSpace;
  outerMap.wrapS = THREE.RepeatWrapping;
  outerMap.wrapT = THREE.ClampToEdgeWrapping;
  outerMap.repeat.set(10, 1);
  outerMap.anisotropy = maxAnisotropy;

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
    map: outerMap,
    roughnessMap: roughMap,
    bumpMap,
    bumpScale: 0.012,
    roughness: 1.0,
    metalness: 0.0,
    envMapIntensity: 0.38,
    side: THREE.BackSide,
  });

  const innerMaterial = new THREE.MeshStandardMaterial({
    map: outerMap,
    roughnessMap: roughMap,
    bumpMap,
    bumpScale: 0.012,
    roughness: 1.0,
    metalness: 0.0,
    envMapIntensity: 0.42,
    side: THREE.FrontSide,
  });

  const ceilingMaterial = new THREE.MeshStandardMaterial({
    color: 0xf4ede0,
    roughness: 0.92,
    metalness: 0.0,
    envMapIntensity: 0.35,
    side: THREE.BackSide,
  });

  return {
    outerMaterial,
    innerMaterial,
    ceilingMaterial,
    disposables: [
      outerMap,
      roughMap,
      bumpMap,
      outerMaterial,
      innerMaterial,
      ceilingMaterial,
    ],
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
  grad.addColorStop(0.0, 'rgba(255, 240, 208, 0.42)');
  grad.addColorStop(0.18, 'rgba(255, 236, 200, 0.24)');
  grad.addColorStop(0.55, 'rgba(255, 232, 192, 0.08)');
  grad.addColorStop(1.0, 'rgba(255, 230, 188, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 8, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Rectangular soft museum drop-shadow behind each framed artwork.
 */
export function createFrameDropShadowTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 320;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  // Soft outer ambient shadow
  ctx.save();
  ctx.shadowColor = 'rgba(38, 28, 16, 0.32)';
  ctx.shadowBlur = 32;
  ctx.shadowOffsetX = 4;
  ctx.shadowOffsetY = 10;
  ctx.fillStyle = 'rgba(38, 28, 16, 0.24)';
  ctx.fillRect(40, 36, w - 80, h - 82);
  ctx.restore();

  // Tighter contact occlusion shadow right behind frame edge
  ctx.save();
  ctx.shadowColor = 'rgba(28, 20, 12, 0.34)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetX = 2;
  ctx.shadowOffsetY = 5;
  ctx.fillStyle = 'rgba(28, 20, 12, 0.18)';
  ctx.fillRect(42, 38, w - 84, h - 86);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Whisper-soft warm gallery accent behind each artwork (replaces the old harsh 0.95 white halo).
 */
export function createSoftWallWashTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 118, 12, 128, 128, 124);
  grad.addColorStop(0, 'rgba(255, 245, 224, 0.18)');
  grad.addColorStop(0.45, 'rgba(255, 242, 218, 0.08)');
  grad.addColorStop(1, 'rgba(255, 240, 214, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates a lightweight warm ivory & champagne PMREM environment map
 * so travertine stone, champagne frames, and Ivory Dome lights have authentic soft reflections.
 */
export function createWarmGalleryEnvironment(
  renderer: THREE.WebGLRenderer,
): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0xf3eadb);

  // Soft warm 3300K overhead studio light panels
  const panelGeo = new THREE.PlaneGeometry(14, 14);
  const topPanelMat = new THREE.MeshBasicMaterial({
    color: 0xfff5e4,
    side: THREE.DoubleSide,
  });
  const topPanel = new THREE.Mesh(panelGeo, topPanelMat);
  topPanel.position.set(0, 8, 0);
  topPanel.rotation.x = Math.PI / 2;
  envScene.add(topPanel);

  // Warm sand floor bounce panel
  const floorPanelMat = new THREE.MeshBasicMaterial({
    color: 0xe2d1b4,
    side: THREE.DoubleSide,
  });
  const floorPanel = new THREE.Mesh(panelGeo, floorPanelMat);
  floorPanel.position.set(0, -8, 0);
  floorPanel.rotation.x = Math.PI / 2;
  envScene.add(floorPanel);

  // Champagne-warm side bounce panels for subtle metallic highlights on frames & lamps
  const sideMat = new THREE.MeshBasicMaterial({
    color: 0xf7efe2,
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
