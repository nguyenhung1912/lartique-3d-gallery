import * as THREE from 'three';
import {
  ACTIVE_EXHIBITION,
  ExhibitionMetadata,
} from '../data/prints';
import { INNER_COUNT, PRINT_Y, ROOM_RIN } from '../utils/galleryMath';

const INNER_STEP = (2 * Math.PI) / INNER_COUNT; // Exact gap between inner prints 0 and 1 is 1 * INNER_STEP = 0.2618 rad
const BRAND_WALL_ANGLE = INNER_STEP; // 0.2618 rad — open curved wall right at the start of the exhibition tour
const ARC_WIDTH_M = 1.46; // Comfortably inside the 1.75m open wall gap between inner prints 0 and 1
const PANEL_HEIGHT_M = 1.64;

/**
 * Helper to wrap Vietnamese text cleanly within a given pixel width.
 */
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
 * Renders the 3D embossed L'ARTIQUE logo mask/face onto a high-res canvas.
 * Preserves the official Playfair Display serif typography, apostrophe, and tracking.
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
  ctx.font = '700 116px "Playfair Display", Georgia, serif';
  ctx.fillStyle = fillStyle;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Manual subtle letter-spacing (0.09em) to match official L'ARTIQUE wordmark
  const chars = Array.from(brandName);
  const tracking = 10.5;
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
 * Renders the Exhibition Title ("Mùa Nắng Hạ") and Curatorial Statement directly onto the plaster wall.
 * Reuses the warm terracotta-crimson & burnt-orange palette and full Vietnamese diacritics.
 */
function drawSignageCanvas(
  canvas: HTMLCanvasElement,
  exhibition: ExhibitionMetadata,
): void {
  const ctx = canvas.getContext('2d')!;
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  // 1. Subtle architectural hairline rule separating the 3D bronze logo above from the title
  ctx.save();
  ctx.strokeStyle = 'rgba(138, 108, 78, 0.38)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(w * 0.41, h * 0.255);
  ctx.lineTo(w * 0.59, h * 0.255);
  ctx.stroke();
  ctx.restore();

  // 2. Collection Title ("Mùa Nắng Hạ") — terracotta-crimson to warm burnt-orange gradient
  ctx.save();
  ctx.font = 'italic 600 94px "Playfair Display", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const titleGrad = ctx.createLinearGradient(w * 0.22, h * 0.34, w * 0.78, h * 0.42);
  titleGrad.addColorStop(0.0, '#7F2B1D'); // Deep terracotta crimson
  titleGrad.addColorStop(0.52, '#A84222'); // Warm rust-red
  titleGrad.addColorStop(1.0, '#C86A2B'); // Sunlit burnt orange
  ctx.fillStyle = titleGrad;
  ctx.fillText(exhibition.collectionTitle, w / 2, h * 0.365);
  ctx.restore();

  // 3. Curatorial Statement — calm, legible museum wall lettering
  ctx.save();
  ctx.font = '400 33px "Inter", "Be Vietnam Pro", system-ui, sans-serif';
  ctx.fillStyle = '#4B4036';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';

  const maxTextWidth = w * 0.78;
  const lines = wrapTextLines(ctx, exhibition.statement, maxTextWidth);
  const lineHeight = 54;
  let y = h * 0.49;

  for (const line of lines) {
    ctx.fillText(line, w / 2, y);
    y += lineHeight;
  }
  ctx.restore();
}

/**
 * Creates a curved cylinder-arc segment hugging the inner gallery pillar at `radius`
 * centered at `BRAND_WALL_ANGLE` so text and 3D bronze lettering follow the wall curvature
 * with zero distortion and zero clipping.
 */
function createCurvedArcGeometry(
  radius: number,
  arcWidth: number,
  height: number,
): THREE.CylinderGeometry {
  const thetaLength = arcWidth / radius;
  const cylCenterTheta = Math.PI / 2 - BRAND_WALL_ANGLE;
  const thetaStart = cylCenterTheta - thetaLength / 2;
  return new THREE.CylinderGeometry(
    radius,
    radius,
    height,
    28,
    1,
    true,
    thetaStart,
    thetaLength,
  );
}

/**
 * Phase 3 — Brand Identity & Exhibition Signage Wall (Quiet Luxury Gallery).
 * Mounts a 3D embossed matte-bronze "L'ARTIQUE" wordmark with soft wall contact shadow,
 * followed by the "Mùa Nắng Hạ" collection title and curatorial statement directly on the
 * curved inner plaster wall at the start of the exhibition tour.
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
    const logoArcH = 0.34;
    const logoCenterY = PRINT_Y + 0.62;

    // 1. Soft wall contact shadow behind the 3D embossed L'ARTIQUE bronze lettering
    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 1024;
    shadowCanvas.height = 256;
    drawLogoCanvas(shadowCanvas, this.exhibition.brandName, 'rgba(42, 31, 20, 0.38)', 7);

    const shadowTex = new THREE.CanvasTexture(shadowCanvas);
    shadowTex.colorSpace = THREE.SRGBColorSpace;
    shadowTex.anisotropy = maxAnisotropy;

    const shadowGeo = createCurvedArcGeometry(ROOM_RIN + 0.011, ARC_WIDTH_M, logoArcH);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      fog: true,
      side: THREE.FrontSide,
    });
    const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    shadowMesh.position.y = logoCenterY - 0.014;
    shadowMesh.rotation.y = -0.0009; // Subtle directional shadow offset
    shadowMesh.renderOrder = 2;
    this.rootGroup.add(shadowMesh);
    this.disposables.push(shadowTex, shadowGeo, shadowMat);

    // 2. 3D Embossed Matte Bronze Logo (multi-layer curved relief stack: 1.5cm physical depth)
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

    // Matte brushed dark-bronze material (no neon, no mirror sheen)
    const bronzeSideMat = new THREE.MeshStandardMaterial({
      map: sideTex,
      transparent: true,
      alphaTest: 0.25,
      roughness: 0.64,
      metalness: 0.42,
      envMapIntensity: 0.45,
      side: THREE.FrontSide,
    });
    const bronzeFaceMat = new THREE.MeshStandardMaterial({
      map: faceTex,
      transparent: true,
      alphaTest: 0.25,
      roughness: 0.52,
      metalness: 0.48,
      envMapIntensity: 0.58,
      side: THREE.FrontSide,
    });
    this.disposables.push(sideTex, faceTex, bronzeSideMat, bronzeFaceMat);

    const reliefLayers = 5;
    for (let i = 0; i < reliefLayers; i++) {
      const isFront = i === reliefLayers - 1;
      const layerRadius = ROOM_RIN + 0.015 + i * 0.0038;
      const geo = createCurvedArcGeometry(layerRadius, ARC_WIDTH_M, logoArcH);
      const mesh = new THREE.Mesh(geo, isFront ? bronzeFaceMat : bronzeSideMat);
      mesh.position.y = logoCenterY;
      this.rootGroup.add(mesh);
      this.disposables.push(geo);
    }

    // 3. Collection Title ("Mùa Nắng Hạ") + Curatorial Statement directly on the curved wall
    const signageCanvas = document.createElement('canvas');
    signageCanvas.width = 1024;
    signageCanvas.height = 1024;
    drawSignageCanvas(signageCanvas, this.exhibition);

    const signageTex = new THREE.CanvasTexture(signageCanvas);
    signageTex.colorSpace = THREE.SRGBColorSpace;
    signageTex.anisotropy = maxAnisotropy;
    signageTex.generateMipmaps = true;
    signageTex.minFilter = THREE.LinearMipmapLinearFilter;

    const signageGeo = createCurvedArcGeometry(
      ROOM_RIN + 0.013,
      ARC_WIDTH_M,
      PANEL_HEIGHT_M,
    );
    const signageMat = new THREE.MeshBasicMaterial({
      map: signageTex,
      transparent: true,
      depthWrite: false,
      fog: true,
      toneMapped: false,
      side: THREE.FrontSide,
    });
    const signageMesh = new THREE.Mesh(signageGeo, signageMat);
    signageMesh.position.y = PRINT_Y + 0.02;
    signageMesh.renderOrder = 3;
    this.rootGroup.add(signageMesh);
    this.disposables.push(signageTex, signageGeo, signageMat);

    // Register font-ready redraw so Playfair Display & Vietnamese diacritics render razor-sharp
    this.redrawCallbacks.push(() => {
      drawLogoCanvas(shadowCanvas, this.exhibition.brandName, 'rgba(42, 31, 20, 0.38)', 7);
      drawLogoCanvas(sideCanvas, this.exhibition.brandName, '#4A3828');
      drawLogoCanvas(faceCanvas, this.exhibition.brandName, '#6E553D');
      drawSignageCanvas(signageCanvas, this.exhibition);
      shadowTex.needsUpdate = true;
      sideTex.needsUpdate = true;
      faceTex.needsUpdate = true;
      signageTex.needsUpdate = true;
    });

    scene.add(this.rootGroup);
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
