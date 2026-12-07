import * as THREE from 'three';
import {
  ACTIVE_EXHIBITION,
  ExhibitionChapter,
  ExhibitionMetadata,
} from '../data/prints';
import { INNER_COUNT, PRINT_Y, ROOM_R, ROOM_RIN } from '../utils/galleryMath';

const INNER_STEP = (2 * Math.PI) / INNER_COUNT; // Exact open-wall midpoints between inner prints: k * INNER_STEP
const LOGO_ARC_WIDTH_M = 1.38; // Generous negative space inside the 1.75m open wall gap
const CHAPTER_ARC_WIDTH_M = 1.44;
// Six grand architectural brand friezes evenly spaced around the upper outer curved wall
// so "L'ARTIQUE · Mùa Nắng Hạ" glides into view prominently as the visitor scrolls.
const OUTER_FRIEZE_COUNT = 6;
const OUTER_FRIEZE_BASE_ANGLE = -0.36;
const OUTER_LOGO_ARC_WIDTH_M = 4.6;
const OUTER_LOGO_HEIGHT_M = 1.02;
const OUTER_LOGO_Y = 4.62;

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = candidate;
    }
  }
  if (current) lines.push(current);
  return lines;
}

/**
 * Renders the official L'ARTIQUE wordmark in Playfair Display with subtle tracking.
 */
function drawLogoCanvas(
  canvas: HTMLCanvasElement,
  brandName: string,
  fillStyle: string,
  blurPx = 0,
): void {
  const ctx = canvas.getContext('2d')!;
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  ctx.save();
  if (blurPx > 0) {
    ctx.filter = `blur(${blurPx}px)`;
  }
  ctx.font = '700 112px "Playfair Display", Georgia, serif';
  ctx.fillStyle = fillStyle;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const chars = Array.from(brandName);
  const tracking = 10;
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const totalW =
    widths.reduce((sum, cw) => sum + cw, 0) + tracking * (chars.length - 1);

  let cursorX = (w - totalW) / 2;
  const centerY = h * 0.52;
  for (let i = 0; i < chars.length; i++) {
    ctx.fillText(chars[i], cursorX + widths[i] / 2, centerY);
    cursorX += widths[i] + tracking;
  }
  ctx.restore();
}

/**
 * Renders the understated collection caption directly below Zone 01's 3D bronze logo.
 */
function drawBrandSubcaptionCanvas(
  canvas: HTMLCanvasElement,
  collectionTitle: string,
): void {
  const ctx = canvas.getContext('2d')!;
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  // Whisper-thin architectural rule
  ctx.save();
  ctx.strokeStyle = 'rgba(126, 98, 72, 0.36)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(w * 0.42, h * 0.24);
  ctx.lineTo(w * 0.58, h * 0.24);
  ctx.stroke();

  // Minimalist exhibition subtitle
  ctx.font = 'italic 500 56px "Playfair Display", Georgia, serif';
  ctx.fillStyle = '#8B3A22';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(collectionTitle, w / 2, h * 0.62);
  ctx.restore();
}

/**
 * Renders a Quiet Luxury Storytelling Chapter directly on the curved plaster wall:
 * subtle chapter numeral, artistic terracotta/burnt-orange title, and poetic subtitle.
 * Zero background box, zero border, zero glow.
 */
function drawChapterCanvas(
  canvas: HTMLCanvasElement,
  chapter: ExhibitionChapter,
): void {
  const ctx = canvas.getContext('2d')!;
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  // 1. Subtle chapter index numeral (02, 03, 04)
  ctx.save();
  ctx.font = '500 28px "Inter", "Be Vietnam Pro", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(118, 92, 68, 0.72)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`—  ${chapter.indexLabel}  —`, w / 2, h * 0.22);
  ctx.restore();

  // 2. Artistic Vietnamese chapter title in brand terracotta / burnt-orange gradient
  ctx.save();
  ctx.font = 'italic 600 84px "Playfair Display", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const grad = ctx.createLinearGradient(w * 0.18, h * 0.36, w * 0.82, h * 0.44);
  grad.addColorStop(0.0, chapter.accentFrom);
  grad.addColorStop(1.0, chapter.accentTo);
  ctx.fillStyle = grad;
  ctx.fillText(chapter.title, w / 2, h * 0.40);
  ctx.restore();

  // 3. Thin quiet hairline
  ctx.save();
  ctx.strokeStyle = 'rgba(138, 108, 78, 0.34)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(w * 0.43, h * 0.52);
  ctx.lineTo(w * 0.57, h * 0.52);
  ctx.stroke();
  ctx.restore();

  // 4. Poetic subtitle / quote directly on the wall
  ctx.save();
  ctx.font = '400 36px "Inter", "Be Vietnam Pro", system-ui, sans-serif';
  ctx.fillStyle = '#4A3F35';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';

  const lines = wrapTextLines(ctx, `“${chapter.subtitle}”`, w * 0.78);
  const lineHeight = 56;
  let y = h * 0.59;
  for (const line of lines) {
    ctx.fillText(line, w / 2, y);
    y += lineHeight;
  }
  ctx.restore();
}

/**
 * Creates a precision curved cylinder-arc segment hugging either the inner pillar
 * (facing outward) or the outer gallery wall (facing inward with flipped UVs so text reads left-to-right).
 */
function createCurvedArcGeometry(
  radius: number,
  angle: number,
  arcWidth: number,
  height: number,
  facingInward = false,
): THREE.CylinderGeometry {
  const thetaLength = arcWidth / radius;
  const cylCenterTheta = Math.PI / 2 - angle;
  const thetaStart = cylCenterTheta - thetaLength / 2;
  const geo = new THREE.CylinderGeometry(
    radius,
    radius,
    height,
    24,
    1,
    true,
    thetaStart,
    thetaLength,
  );
  if (facingInward) {
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setX(i, 1 - uv.getX(i));
    }
    uv.needsUpdate = true;
  }
  return geo;
}

/**
 * Phase 3 — Gallery Storytelling & Brand Identity (Quiet Luxury Gallery).
 * Distributes 4 distinct curatorial typography zones evenly around the circular corridor:
 *   Zone 01: 3D Embossed Matte-Bronze "L'ARTIQUE" wordmark + quiet collection title
 *   Zone 02: "Sắc màu mùa hạ" (floral & greenery section)
 *   Zone 03: "Hương vị mùa hè" (fruit & still-life section)
 *   Zone 04: "Dư âm mùa nắng" (closing poetic quote)
 */
export class GalleryBrandWall {
  private readonly rootGroup = new THREE.Group();
  private readonly disposables: Array<{ dispose: () => void }> = [];
  private readonly redrawCallbacks: Array<() => void> = [];

  constructor(
    private readonly exhibition: ExhibitionMetadata = ACTIVE_EXHIBITION,
  ) {
    this.rootGroup.name = 'GalleryBrandWall';
  }

  public mount(scene: THREE.Scene, maxAnisotropy: number): void {
    this.mountZone01BrandLogo(maxAnisotropy);

    for (const chapter of this.exhibition.chapters) {
      this.mountStorytellingChapter(chapter, maxAnisotropy);
    }

    scene.add(this.rootGroup);
  }

  private mountZone01BrandLogo(maxAnisotropy: number): void {
    const angle = this.exhibition.brandWallGapIndex * INNER_STEP;
    const logoArcH = 0.34;
    const logoCenterY = PRINT_Y + 0.14;

    // 1. Soft wall contact shadow behind the 3D bronze logo
    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 1024;
    shadowCanvas.height = 256;
    drawLogoCanvas(shadowCanvas, this.exhibition.brandName, 'rgba(42, 31, 20, 0.36)', 7);

    const shadowTex = new THREE.CanvasTexture(shadowCanvas);
    shadowTex.colorSpace = THREE.SRGBColorSpace;
    shadowTex.anisotropy = maxAnisotropy;

    const shadowGeo = createCurvedArcGeometry(
      ROOM_RIN + 0.011,
      angle,
      LOGO_ARC_WIDTH_M,
      logoArcH,
    );
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      fog: true,
      side: THREE.FrontSide,
    });
    const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    shadowMesh.position.y = logoCenterY - 0.013;
    shadowMesh.rotation.y = -0.0009;
    shadowMesh.renderOrder = 2;
    this.rootGroup.add(shadowMesh);
    this.disposables.push(shadowTex, shadowGeo, shadowMat);

    // 2. 3D Embossed Matte-Bronze L'ARTIQUE wordmark (5-layer curved relief stack)
    const sideCanvas = document.createElement('canvas');
    sideCanvas.width = 1024;
    sideCanvas.height = 256;
    drawLogoCanvas(sideCanvas, this.exhibition.brandName, '#4A3828');

    const sideTex = new THREE.CanvasTexture(sideCanvas);
    sideTex.colorSpace = THREE.SRGBColorSpace;
    sideTex.anisotropy = maxAnisotropy;

    const faceCanvas = document.createElement('canvas');
    faceCanvas.width = 1024;
    faceCanvas.height = 256;
    drawLogoCanvas(faceCanvas, this.exhibition.brandName, '#6E553D');

    const faceTex = new THREE.CanvasTexture(faceCanvas);
    faceTex.colorSpace = THREE.SRGBColorSpace;
    faceTex.anisotropy = maxAnisotropy;

    const bronzeSideMat = new THREE.MeshStandardMaterial({
      map: sideTex,
      transparent: true,
      alphaTest: 0.25,
      roughness: 0.64,
      metalness: 0.42,
      envMapIntensity: 0.44,
      side: THREE.FrontSide,
    });
    const bronzeFaceMat = new THREE.MeshStandardMaterial({
      map: faceTex,
      transparent: true,
      alphaTest: 0.25,
      roughness: 0.52,
      metalness: 0.48,
      envMapIntensity: 0.56,
      side: THREE.FrontSide,
    });
    this.disposables.push(sideTex, faceTex, bronzeSideMat, bronzeFaceMat);

    const reliefLayers = 5;
    for (let i = 0; i < reliefLayers; i++) {
      const isFront = i === reliefLayers - 1;
      const layerRadius = ROOM_RIN + 0.015 + i * 0.0038;
      const geo = createCurvedArcGeometry(
        layerRadius,
        angle,
        LOGO_ARC_WIDTH_M,
        logoArcH,
      );
      const mesh = new THREE.Mesh(geo, isFront ? bronzeFaceMat : bronzeSideMat);
      mesh.position.y = logoCenterY;
      this.rootGroup.add(mesh);
      this.disposables.push(geo);
    }

    // 3. Quiet collection sub-caption beneath the logo (ample breathing room)
    const subCanvas = document.createElement('canvas');
    subCanvas.width = 1024;
    subCanvas.height = 256;
    drawBrandSubcaptionCanvas(subCanvas, this.exhibition.collectionTitle);

    const subTex = new THREE.CanvasTexture(subCanvas);
    subTex.colorSpace = THREE.SRGBColorSpace;
    subTex.anisotropy = maxAnisotropy;

    const subGeo = createCurvedArcGeometry(
      ROOM_RIN + 0.013,
      angle,
      LOGO_ARC_WIDTH_M * 0.86,
      0.26,
    );
    const subMat = new THREE.MeshBasicMaterial({
      map: subTex,
      transparent: true,
      depthWrite: false,
      fog: true,
      toneMapped: false,
      side: THREE.FrontSide,
    });
    const subMesh = new THREE.Mesh(subGeo, subMat);
    subMesh.position.y = logoCenterY - 0.28;
    subMesh.renderOrder = 3;
    this.rootGroup.add(subMesh);
    this.disposables.push(subTex, subGeo, subMat);

    this.redrawCallbacks.push(() => {
      drawLogoCanvas(shadowCanvas, this.exhibition.brandName, 'rgba(42, 31, 20, 0.36)', 7);
      drawLogoCanvas(sideCanvas, this.exhibition.brandName, '#4A3828');
      drawLogoCanvas(faceCanvas, this.exhibition.brandName, '#6E553D');
      drawBrandSubcaptionCanvas(subCanvas, this.exhibition.collectionTitle);
      shadowTex.needsUpdate = true;
      sideTex.needsUpdate = true;
      faceTex.needsUpdate = true;
      subTex.needsUpdate = true;
    });

    // 4. Grand architectural L'ARTIQUE friezes on the upper outer curved wall (visible while scrolling)
    const outerShadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      fog: true,
      side: THREE.BackSide,
    });
    const outerSideMat = new THREE.MeshStandardMaterial({
      map: sideTex,
      transparent: true,
      alphaTest: 0.25,
      roughness: 0.62,
      metalness: 0.44,
      envMapIntensity: 0.48,
      side: THREE.BackSide,
    });
    const outerFaceMat = new THREE.MeshStandardMaterial({
      map: faceTex,
      transparent: true,
      alphaTest: 0.25,
      roughness: 0.48,
      metalness: 0.52,
      envMapIntensity: 0.62,
      side: THREE.BackSide,
    });
    const outerSubMat = new THREE.MeshBasicMaterial({
      map: subTex,
      transparent: true,
      depthWrite: false,
      fog: true,
      toneMapped: false,
      side: THREE.BackSide,
    });
    this.disposables.push(outerShadowMat, outerSideMat, outerFaceMat, outerSubMat);

    const outerStep = (2 * Math.PI) / OUTER_FRIEZE_COUNT;
    for (let k = 0; k < OUTER_FRIEZE_COUNT; k++) {
      const friezeAngle = OUTER_FRIEZE_BASE_ANGLE + k * outerStep;

      const outerShadowGeo = createCurvedArcGeometry(
        ROOM_R - 0.014,
        friezeAngle,
        OUTER_LOGO_ARC_WIDTH_M,
        OUTER_LOGO_HEIGHT_M,
        true,
      );
      const outerShadowMesh = new THREE.Mesh(outerShadowGeo, outerShadowMat);
      outerShadowMesh.position.y = OUTER_LOGO_Y - 0.032;
      outerShadowMesh.rotation.y = 0.0014;
      outerShadowMesh.renderOrder = 2;
      this.rootGroup.add(outerShadowMesh);
      this.disposables.push(outerShadowGeo);

      for (let i = 0; i < reliefLayers; i++) {
        const isFront = i === reliefLayers - 1;
        const layerRadius = ROOM_R - 0.02 - i * 0.0065;
        const geo = createCurvedArcGeometry(
          layerRadius,
          friezeAngle,
          OUTER_LOGO_ARC_WIDTH_M,
          OUTER_LOGO_HEIGHT_M,
          true,
        );
        const mesh = new THREE.Mesh(geo, isFront ? outerFaceMat : outerSideMat);
        mesh.position.y = OUTER_LOGO_Y;
        this.rootGroup.add(mesh);
        this.disposables.push(geo);
      }

      const outerSubGeo = createCurvedArcGeometry(
        ROOM_R - 0.018,
        friezeAngle,
        OUTER_LOGO_ARC_WIDTH_M * 0.84,
        0.68,
        true,
      );
      const outerSubMesh = new THREE.Mesh(outerSubGeo, outerSubMat);
      outerSubMesh.position.y = OUTER_LOGO_Y - 0.66;
      outerSubMesh.renderOrder = 3;
      this.rootGroup.add(outerSubMesh);
      this.disposables.push(outerSubGeo);
    }
  }

  private mountStorytellingChapter(
    chapter: ExhibitionChapter,
    maxAnisotropy: number,
  ): void {
    const angle = chapter.wallGapIndex * INNER_STEP;

    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 768;
    drawChapterCanvas(canvas, chapter);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAnisotropy;
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;

    const geo = createCurvedArcGeometry(
      ROOM_RIN + 0.013,
      angle,
      CHAPTER_ARC_WIDTH_M,
      1.08,
    );
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      fog: true,
      toneMapped: false,
      side: THREE.FrontSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = PRINT_Y + 0.04;
    mesh.renderOrder = 3;

    this.rootGroup.add(mesh);
    this.disposables.push(tex, geo, mat);

    this.redrawCallbacks.push(() => {
      drawChapterCanvas(canvas, chapter);
      tex.needsUpdate = true;
    });
  }

  public redraw(): void {
    for (const fn of this.redrawCallbacks) {
      fn();
    }
  }

  public dispose(scene?: THREE.Scene): void {
    if (scene) {
      scene.remove(this.rootGroup);
    }
    for (const item of this.disposables) {
      item.dispose();
    }
    this.disposables.length = 0;
    this.redrawCallbacks.length = 0;
    this.rootGroup.clear();
  }
}
