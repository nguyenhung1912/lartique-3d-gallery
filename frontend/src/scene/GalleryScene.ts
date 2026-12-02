import * as THREE from 'three';
import {
  ARTWORK_SHEET_FALLBACK_URL,
  ARTWORK_SHEET_URL,
  PRINTS,
} from '../data/prints';
import {
  createWarm3000KWashTexture,
  PictureLightInstance,
  PictureLightLibrary,
} from './PictureLight3D';
import {
  CameraPose,
  computeSmoothWalkAngle,
  easeOutExpo,
  getCameraPositionAndTarget,
  getFocusPose,
  getPrintCrop,
  getWalkOffset,
  getWalkPose,
  INNER_COUNT,
  interpolateFocusPose,
  nearestOuterSlotAngle,
  OUTER_COUNT,
  PRINT_H,
  PRINT_W,
  PRINT_Y,
  ROOM_H,
  ROOM_R,
  ROOM_RIN,
  shortestAngleCopy,
  SLOT_STEP,
  SMALL_SCREEN_QUERY,
  stepWalkSlot,
  WallSide,
} from '../utils/galleryMath';

export interface ProjectedRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface PrintMeshMeta {
  printId: number;
  wall: WallSide;
  angle: number;
  slotIndex: number;
}

export interface PillState {
  visible: boolean;
  x: number;
  y: number;
  label?: string;
}

export interface FocusedPlaqueState {
  printId: number;
  left: number;
  top: number;
  width: number;
}

export interface GallerySceneCallbacks {
  onFocusChange: (focusedPrintId: number | null) => void;
  onFocusedPlaqueChange?: (plaque: FocusedPlaqueState | null) => void;
  onOpenPrint: (printId: number, rect: ProjectedRect) => void;
  onPillChange: (pill: PillState) => void;
  onCursorChange: (cursor: 'grab' | 'grabbing' | 'pointer') => void;
  onTextureReady: () => void;
  onContextLostChange?: (lost: boolean) => void;
  onDebugStateChange?: (state: {
    mode: string;
    theta: number;
    focusedPrintId: number | null;
  }) => void;
}

type SceneMode = 'intro' | 'walk' | 'glideToFocus' | 'focused' | 'glideToWalk';

function isSoftwareRenderer(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

function createVerticalGradientTexture(
  stops: Array<[number, string]>,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 4;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  for (const [offset, color] of stops) {
    grad.addColorStop(offset, color);
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 4, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createFloorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const innerRadius = (256 * ROOM_RIN) / ROOM_R;
  ctx.fillStyle = '#EDD6B0';
  ctx.fillRect(0, 0, 512, 512);
  const grad = ctx.createRadialGradient(256, 256, innerRadius, 256, 256, 256);
  grad.addColorStop(0, '#EDD6B0');
  grad.addColorStop(0.55, '#F3E1C3');
  grad.addColorStop(1, '#EFDAB8');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createRadialTexture(
  innerColor: string,
  innerStop: number,
  outerColor: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  grad.addColorStop(0, innerColor);
  grad.addColorStop(innerStop, innerColor);
  grad.addColorStop(1, outerColor);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const LABEL_CANVAS_W = 1024;
const LABEL_CANVAS_H = 256;

function createLabelCanvas(printId: number): {
  canvas: HTMLCanvasElement;
  redraw: () => void;
} {
  const print = PRINTS[printId];
  const canvas = document.createElement('canvas');
  canvas.width = LABEL_CANVAS_W;
  canvas.height = LABEL_CANVAS_H;

  const redraw = () => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, LABEL_CANVAS_W, LABEL_CANVAS_H);
    ctx.textBaseline = 'alphabetic';

    ctx.globalAlpha = 1;
    ctx.fillStyle = '#0D0B14';
    ctx.font = '700 66px "Be Vietnam Pro", -apple-system, sans-serif';
    ctx.fillText(print.artist, 20, 80);

    ctx.fillStyle = '#181524';
    ctx.font = '600 54px "Be Vietnam Pro", -apple-system, sans-serif';
    ctx.fillText(print.title, 20, 152);

    ctx.fillStyle = '#332E47';
    ctx.font = '600 38px "Be Vietnam Pro", -apple-system, sans-serif';
    ctx.fillText(`${print.year} · BẢN IN`, 20, 212);
  };

  redraw();
  return { canvas, redraw };
}

function createFallbackSheetCanvas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 1744;
  canvas.height = 2336;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, 1744, 2336);
  const palettes = [
    ['#F7E372', '#4E6FB8', '#FBF3E0'],
    ['#F48C42', '#F4C6C6', '#FFF6E8'],
    ['#F5D25B', '#EC8FA3', '#3857A4'],
    ['#F2DC6D', '#4B7B54', '#FAF1DC'],
    ['#E8EEF5', '#4260A8', '#F6D959'],
    ['#2E447E', '#E35737', '#FBF5EA'],
    ['#CBE0F2', '#527E51', '#F7DA59'],
    ['#F4978E', '#F9DFC6', '#46619C'],
    ['#F7D5D5', '#FFFFFF', '#4D6AA8'],
  ];
  for (let i = 0; i < 9; i++) {
    const crop = getPrintCrop(i);
    const [bg, accent, sub] = palettes[i];
    ctx.fillStyle = bg;
    ctx.fillRect(crop.x, crop.y, crop.w, crop.h);
    ctx.fillStyle = sub;
    ctx.fillRect(crop.x + 36, crop.y + crop.h * 0.55, crop.w - 72, crop.h * 0.36);
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(crop.x + crop.w * 0.5, crop.y + crop.h * 0.44, crop.w * 0.24, 0, Math.PI * 2);
    ctx.fill();
  }
  return canvas;
}

export class GallerySceneController {
  private container: HTMLElement;
  private callbacks: GallerySceneCallbacks;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2();

  private printMeshes: THREE.Mesh[] = [];
  private printGroups: THREE.Group[] = [];
  private outerMeshes: THREE.Mesh[] = [];
  private lampInstances: PictureLightInstance[] = [];
  private lampHitMeshes: THREE.Mesh[] = [];
  private meshToLamp = new Map<THREE.Mesh, PictureLightInstance>();
  private printToLabelMesh = new Map<THREE.Mesh, THREE.Mesh>();
  private hiddenLabelMesh: THREE.Mesh | null = null;
  private printMaterials: THREE.MeshBasicMaterial[] = [];
  private labelTextures: THREE.CanvasTexture[] = [];
  private labelRedraws: Array<() => void> = [];
  private disposables: Array<{ dispose: () => void }> = [];

  private mode: SceneMode = 'intro';
  private isOverlayOpen = false;
  private isReducedMotion = false;
  private isSmallScreen = false;
  private isPortraitSmall = false;

  private pose: CameraPose;
  private targetTh: number;
  private focusedMesh: THREE.Mesh | null = null;
  private lastFocusedPrintId = 0;

  // Glide state
  private glideFrom: CameraPose | null = null;
  private glideTo: CameraPose | null = null;
  private glideStart = 0;
  private glideDuration = 950;
  private introStarted = false;
  private introStart = 0;
  private introFrom: CameraPose | null = null;

  // Pointer drag state
  private pointerDown = false;
  private isDragging = false;
  private downX = 0;
  private downY = 0;
  private downTargetTh = 0;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private hasPointerMoved = false;
  private wheelVelocityTh = 0;

  // Render scheduling
  private frameId = 0;
  private lastFrameTime = 0;
  private isDestroyed = false;
  private renderPending = false;
  private dirty = true;

  // Scratch vectors (zero GC)
  private _corner = new THREE.Vector3();
  private _lastDebugEmit = 0;

  private smallScreenMql: MediaQueryList;
  private reducedMotionMql: MediaQueryList;

  constructor(container: HTMLElement, callbacks: GallerySceneCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    this.smallScreenMql = window.matchMedia(SMALL_SCREEN_QUERY);
    this.reducedMotionMql = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.syncMediaQueries();

    const width = window.innerWidth || 1440;
    const height = window.innerHeight || 900;

    // Create a single WebGLRenderer directly (never create & lose a probe context,
    // which causes Edge/Chrome to block WebGL for the domain after a few reloads)
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'default',
    });
    this.isSoftwareGl = isSoftwareRenderer(this.renderer.getContext());
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5),
    );
    this.renderer.setSize(width, height);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.domElement.className = 'gallery-canvas';
    this.renderer.domElement.setAttribute('data-testid', 'gallery-canvas');
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#FFF9EC');
    this.scene.fog = new THREE.Fog('#FFF9EC', 10, 46);

    const fov = width >= height ? 56 : 70;
    this.camera = new THREE.PerspectiveCamera(fov, width / height, 0.05, 100);

    // Spec lights (kept for parity)
    const hemi = new THREE.HemisphereLight(0xfffdf6, 0xe9cfa6, 1.55);
    const amb = new THREE.AmbientLight(0xfff6e6, 0.55);
    this.scene.add(hemi, amb);

    const walkOffset = getWalkOffset(this.isPortraitSmall);
    const startWalk = getWalkPose(walkOffset, this.isPortraitSmall);
    this.targetTh = walkOffset;
    this.pose = {
      ...startWalk,
      th: startWalk.th + 0.16,
      r: startWalk.r - 0.35,
    };
    this.introFrom = { ...this.pose };

    this.buildRoom();
    this.loadArtworkSheet();
    this.loadPictureLights();
    this.applyCameraPose(this.pose);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.requestRender();

    // Redraw labels after fonts finish loading
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (this.isDestroyed) return;
        this.redrawLabels();
        this.requestRender();
      });
    }
  }

  private syncMediaQueries() {
    const w = window.innerWidth || 1440;
    const h = window.innerHeight || 900;
    this.isSmallScreen = this.smallScreenMql.matches;
    this.isPortraitSmall = this.isSmallScreen && h > w;
    this.isReducedMotion = this.reducedMotionMql.matches;
  }

  private buildRoom() {
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    // Outer wall
    const outerGeo = new THREE.CylinderGeometry(ROOM_R, ROOM_R, ROOM_H, 160, 1, true);
    const outerTex = createVerticalGradientTexture(
      [
        [0, '#F5EBD8'],
        [0.2, '#FBF3E3'],
        [0.6, '#FBF3E3'],
        [0.86, '#F8EDD9'],
        [1, '#EFDFC4'],
      ],
      maxAniso,
    );
    const outerMat = new THREE.MeshBasicMaterial({
      map: outerTex,
      side: THREE.BackSide,
    });
    const outerMesh = new THREE.Mesh(outerGeo, outerMat);
    outerMesh.position.y = ROOM_H / 2;
    this.scene.add(outerMesh);
    this.disposables.push(outerGeo, outerTex, outerMat);

    // Inner pillar
    const innerGeo = new THREE.CylinderGeometry(ROOM_RIN, ROOM_RIN, ROOM_H, 120, 1, true);
    const innerTex = createVerticalGradientTexture(
      [
        [0, '#F7EEDD'],
        [0.3, '#FFFAF0'],
        [0.8, '#FDF5E6'],
        [1, '#F1E1C6'],
      ],
      maxAniso,
    );
    const innerMat = new THREE.MeshBasicMaterial({
      map: innerTex,
      side: THREE.FrontSide,
    });
    const innerMesh = new THREE.Mesh(innerGeo, innerMat);
    innerMesh.position.y = ROOM_H / 2;
    this.scene.add(innerMesh);
    this.disposables.push(innerGeo, innerTex, innerMat);

    // Floor
    const floorGeo = new THREE.CircleGeometry(ROOM_R, 160);
    const floorTex = createFloorTexture(maxAniso);
    const floorMat = new THREE.MeshBasicMaterial({ map: floorTex });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = 0;
    this.scene.add(floorMesh);
    this.disposables.push(floorGeo, floorTex, floorMat);

    // Ceiling
    const ceilGeo = new THREE.CircleGeometry(ROOM_R, 160);
    const ceilMat = new THREE.MeshBasicMaterial({
      color: 0xfaf1e0,
      side: THREE.BackSide,
    });
    const ceilMesh = new THREE.Mesh(ceilGeo, ceilMat);
    ceilMesh.rotation.x = -Math.PI / 2;
    ceilMesh.position.y = ROOM_H;
    this.scene.add(ceilMesh);
    this.disposables.push(ceilGeo, ceilMat);

    // Shared geometries & materials for prints
    const haloGeo = new THREE.PlaneGeometry(2.1 * PRINT_W, 1.75 * PRINT_H);
    const haloTex = createRadialTexture(
      'rgba(255,255,255,0.95)',
      0.35,
      'rgba(255,255,255,0)',
    );
    const haloMat = new THREE.MeshBasicMaterial({
      map: haloTex,
      transparent: true,
      depthWrite: false,
      fog: true,
    });

    const shadowGeo = new THREE.PlaneGeometry(1.25 * PRINT_W, 1.18 * PRINT_H);
    const shadowTex = createRadialTexture(
      'rgba(120,90,50,0.28)',
      0.25,
      'rgba(120,90,50,0)',
    );
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      fog: true,
    });

    const frameGeo = new THREE.BoxGeometry(PRINT_W + 0.07, PRINT_H + 0.07, 0.06);
    const frameMat = new THREE.MeshBasicMaterial({ color: 0xd3aa72 });

    const printGeo = new THREE.PlaneGeometry(PRINT_W, PRINT_H);
    const labelW = 1.32;
    const labelH = (labelW * LABEL_CANVAS_H) / LABEL_CANVAS_W;
    const labelGeo = new THREE.PlaneGeometry(labelW, labelH);

    this.disposables.push(
      haloGeo,
      haloTex,
      haloMat,
      shadowGeo,
      shadowTex,
      shadowMat,
      frameGeo,
      frameMat,
      printGeo,
      labelGeo,
    );

    // 9 shared print materials & 9 shared label materials
    const labelMaterials: THREE.MeshBasicMaterial[] = [];
    for (let i = 0; i < PRINTS.length; i++) {
      const pMat = new THREE.MeshBasicMaterial({ color: 0xf6ead8 });
      this.printMaterials.push(pMat);
      this.disposables.push(pMat);

      const { canvas, redraw } = createLabelCanvas(i);
      const lTex = new THREE.CanvasTexture(canvas);
      lTex.colorSpace = THREE.SRGBColorSpace;
      lTex.anisotropy = maxAniso;
      lTex.generateMipmaps = true;
      lTex.minFilter = THREE.LinearMipmapNearestFilter;
      lTex.magFilter = THREE.LinearFilter;
      this.labelTextures.push(lTex);
      this.labelRedraws.push(redraw);

      const lMat = new THREE.MeshBasicMaterial({
        map: lTex,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      });
      labelMaterials.push(lMat);
      this.disposables.push(lTex, lMat);
    }

    const addPrintGroup = (
      wall: WallSide,
      angle: number,
      radius: number,
      printId: number,
      slotIndex: number,
    ) => {
      const group = new THREE.Group();
      const gx = radius * Math.cos(angle);
      const gz = radius * Math.sin(angle);
      group.position.set(gx, 0, gz);
      if (wall === 'outer') {
        group.lookAt(0, 0, 0);
      } else {
        group.lookAt(gx * 2, 0, gz * 2);
      }

      const halo = new THREE.Mesh(haloGeo, haloMat);
      halo.position.set(0, PRINT_Y + 0.05, 0.005);
      halo.renderOrder = 1;

      const shadow = new THREE.Mesh(shadowGeo, shadowMat);
      shadow.position.set(0.05, PRINT_Y - 0.06, 0.01);
      shadow.renderOrder = 2;

      const frame = new THREE.Mesh(frameGeo, frameMat);
      frame.position.set(0, PRINT_Y, 0.045);

      const printMesh = new THREE.Mesh(printGeo, this.printMaterials[printId]);
      printMesh.position.set(0, PRINT_Y, 0.077);
      const meta: PrintMeshMeta = { printId, wall, angle, slotIndex };
      printMesh.userData = meta;

      const label = new THREE.Mesh(labelGeo, labelMaterials[printId]);
      label.position.set(
        -PRINT_W / 2 + labelW / 2 - 0.03,
        PRINT_Y - PRINT_H / 2 - 0.36,
        0.025,
      );
      label.renderOrder = 3;

      group.add(halo, shadow, frame, printMesh, label);
      this.scene.add(group);
      this.printGroups.push(group);
      this.printMeshes.push(printMesh);
      this.printToLabelMesh.set(printMesh, label);
      if (wall === 'outer') {
        this.outerMeshes[slotIndex] = printMesh;
      }
    };

    // Outer (right) wall: 36 prints
    for (let s = 0; s < OUTER_COUNT; s++) {
      const angle = s * SLOT_STEP;
      addPrintGroup('outer', angle, 17.98, s % PRINTS.length, s);
    }

    // Inner (left) wall: 24 prints
    for (let k = 0; k < INNER_COUNT; k++) {
      const angle = ((k + 0.5) * 2 * Math.PI) / INNER_COUNT;
      addPrintGroup('inner', angle, 12.22, (k + 4) % PRINTS.length, k);
    }
  }

  private applySheetTexture(baseTexture: THREE.Texture) {
    const maxAniso = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
    const sourceImage = baseTexture.image as
      | HTMLImageElement
      | HTMLCanvasElement
      | ImageBitmap
      | undefined;

    for (let i = 0; i < PRINTS.length; i++) {
      const print = PRINTS[i];
      if (print.imageUrl) {
        this.loadStandalonePrintTexture(i, print.imageUrl, maxAniso);
        continue;
      }

      const crop = getPrintCrop(i);
      let tileTex: THREE.Texture;

      // Crop each sprite-sheet artwork into a compact 512x682 tile canvas
      // instead of uploading 9 duplicate 1744x2336 textures (~12MB vs ~144MB VRAM!)
      if (sourceImage) {
        const tileCanvas = document.createElement('canvas');
        tileCanvas.width = 512;
        tileCanvas.height = 682;
        const ctx = tileCanvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#F6EAD8';
          ctx.fillRect(0, 0, tileCanvas.width, tileCanvas.height);
          ctx.drawImage(
            sourceImage,
            crop.x,
            crop.y,
            crop.w,
            crop.h,
            0,
            0,
            tileCanvas.width,
            tileCanvas.height,
          );
          tileTex = new THREE.CanvasTexture(tileCanvas);
        } else {
          tileTex = baseTexture.clone();
          tileTex.repeat.set(crop.repeatX, crop.repeatY);
          tileTex.offset.set(crop.offsetX, crop.offsetY);
          tileTex.needsUpdate = true;
        }
      } else {
        tileTex = baseTexture.clone();
        tileTex.repeat.set(crop.repeatX, crop.repeatY);
        tileTex.offset.set(crop.offsetX, crop.offsetY);
        tileTex.needsUpdate = true;
      }

      tileTex.colorSpace = THREE.SRGBColorSpace;
      tileTex.anisotropy = maxAniso;
      tileTex.wrapS = THREE.ClampToEdgeWrapping;
      tileTex.wrapT = THREE.ClampToEdgeWrapping;

      const mat = this.printMaterials[i];
      mat.color.setHex(0xffffff);
      mat.map = tileTex;
      mat.needsUpdate = true;
      this.disposables.push(tileTex);
    }

    // Release the full 1744x2336 source texture once all 9 compact tiles are extracted
    baseTexture.dispose();

    this.dirty = true;
    this.requestRender();
    this.callbacks.onTextureReady();
  }

  private loadStandalonePrintTexture(
    printIndex: number,
    imageUrl: string,
    maxAniso: number,
  ) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (this.isDestroyed) return;
      const canvas = document.createElement('canvas');
      canvas.width = 540;
      canvas.height = 720;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.fillStyle = '#F6EAD8';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = maxAniso;
      tex.needsUpdate = true;

      const mat = this.printMaterials[printIndex];
      if (mat) {
        mat.color.setHex(0xffffff);
        mat.map = tex;
        mat.needsUpdate = true;
      }
      this.disposables.push(tex);
      this.dirty = true;
      this.requestRender();
    };
    img.src = imageUrl;
  }

  private loadArtworkSheet() {
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');

    const loadFallbackProcedural = () => {
      if (this.isDestroyed) return;
      const canvas = createFallbackSheetCanvas();
      const tex = new THREE.CanvasTexture(canvas);
      this.applySheetTexture(tex);
    };

    const loadDirect = () => {
      if (this.isDestroyed) return;
      loader.load(
        ARTWORK_SHEET_FALLBACK_URL,
        (tex) => {
          if (this.isDestroyed) {
            tex.dispose();
            return;
          }
          this.applySheetTexture(tex);
        },
        undefined,
        () => loadFallbackProcedural(),
      );
    };

    loader.load(
      ARTWORK_SHEET_URL,
      (tex) => {
        if (this.isDestroyed) {
          tex.dispose();
          return;
        }
        this.applySheetTexture(tex);
      },
      undefined,
      () => loadDirect(),
    );
  }

  private loadPictureLights() {
    const library = new PictureLightLibrary();
    library
      .loadTemplate()
      .then(({ scene: templateScene, maxDim }) => {
        if (this.isDestroyed) return;

        const washTex = createWarm3000KWashTexture();
        const washGeo = new THREE.PlaneGeometry(PRINT_W * 1.45, PRINT_H * 1.38);
        const hitProxyGeo = new THREE.SphereGeometry(0.24, 10, 8);
        this.disposables.push(washTex, washGeo, hitProxyGeo);

        const mountY = PRINT_Y + PRINT_H / 2 + 0.22;
        const mountZ = 0.04;

        for (const group of this.printGroups) {
          const lamp = new PictureLightInstance(
            templateScene,
            maxDim,
            washGeo,
            washTex,
            hitProxyGeo,
            {
              artworkWidth: PRINT_W,
              artworkHeight: PRINT_H,
              initialOn: true,
            },
          );
          lamp.group.position.set(0, mountY, mountZ);
          group.add(lamp.group);

          this.lampInstances.push(lamp);
          for (const hitMesh of lamp.hitMeshes) {
            this.lampHitMeshes.push(hitMesh);
            this.meshToLamp.set(hitMesh, lamp);
          }
        }

        this.dirty = true;
        this.requestRender();
      })
      .catch((err) => {
        console.warn('Could not load Round_Gallery_Spotlight.glb:', err);
      });
  }

  public redrawLabels() {
    for (let i = 0; i < this.labelRedraws.length; i++) {
      this.labelRedraws[i]();
      this.labelTextures[i].needsUpdate = true;
    }
    this.dirty = true;
  }

  public startIntro(skipAnimation = false) {
    if (this.introStarted) return;
    this.introStarted = true;
    const walkOffset = getWalkOffset(this.isPortraitSmall);
    const walkTarget = getWalkPose(walkOffset, this.isPortraitSmall);
    this.targetTh = walkOffset;

    if (skipAnimation || this.isReducedMotion) {
      this.pose = { ...walkTarget };
      this.mode = 'walk';
      this.applyCameraPose(this.pose);
      this.dirty = true;
      this.requestRender();
      return;
    }

    this.introFrom = {
      ...walkTarget,
      th: walkTarget.th + 0.16,
      r: walkTarget.r - 0.35,
    };
    this.pose = { ...this.introFrom };
    this.mode = 'intro';
    this.introStart = performance.now();
    this.dirty = true;
    this.requestRender();
  }

  public setOverlayOpen(open: boolean) {
    this.isOverlayOpen = open;
    if (open) {
      this.callbacks.onPillChange({ visible: false, x: 0, y: 0 });
      this.clearFocusedDomPlaque();
    } else {
      this.dirty = true;
      this.updateSmallScreenPill();
      this.showFocusedDomPlaque();
      this.requestRender();
    }
  }

  public step(direction: 1 | -1) {
    if (this.isOverlayOpen) return;
    this.wheelVelocityTh = 0;
    if (this.mode === 'focused' || this.mode === 'glideToFocus') {
      this.stepBack();
      return;
    }
    if (this.mode === 'intro') {
      this.mode = 'walk';
    }
    const walkOffset = getWalkOffset(this.isPortraitSmall);
    this.targetTh = stepWalkSlot(this.targetTh, direction, walkOffset);
    if (this.isReducedMotion) {
      this.pose = getWalkPose(this.targetTh, this.isPortraitSmall);
      this.applyCameraPose(this.pose);
    }
    this.dirty = true;
    this.requestRender();
  }

  public stepBack() {
    if (this.mode !== 'focused' && this.mode !== 'glideToFocus') return;
    this.wheelVelocityTh = 0;
    const walkOffset = getWalkOffset(this.isPortraitSmall);
    const destTh = this.pose.th + walkOffset;
    this.targetTh = destTh;
    this.clearFocusedDomPlaque();
    this.focusedMesh = null;
    this.callbacks.onFocusChange(null);
    this.callbacks.onPillChange({ visible: false, x: 0, y: 0 });

    const dest = getWalkPose(destTh, this.isPortraitSmall);
    if (this.isReducedMotion) {
      this.pose = { ...dest };
      this.mode = 'walk';
      this.applyCameraPose(this.pose);
    } else {
      this.glideFrom = { ...this.pose };
      this.glideTo = dest;
      this.glideStart = performance.now();
      this.glideDuration = 950;
      this.mode = 'glideToWalk';
    }
    this.dirty = true;
    this.requestRender();
  }

  public focusPrintMesh(mesh: THREE.Mesh) {
    this.clearFocusedDomPlaque();
    const meta = mesh.userData as PrintMeshMeta;
    const targetAngle = shortestAngleCopy(meta.angle, this.pose.th);
    const dest = getFocusPose(meta.wall, targetAngle, this.isPortraitSmall);
    this.focusedMesh = mesh;
    this.lastFocusedPrintId = meta.printId;
    this.callbacks.onFocusChange(meta.printId);

    if (this.isReducedMotion) {
      this.pose = { ...dest };
      this.mode = 'focused';
      this.applyCameraPose(this.pose);
      this.updateSmallScreenPill();
      this.showFocusedDomPlaque();
    } else {
      this.glideFrom = { ...this.pose };
      this.glideTo = dest;
      this.glideStart = performance.now();
      this.glideDuration = 950;
      this.mode = 'glideToFocus';
    }
    this.dirty = true;
    this.requestRender();
  }

  public returnToPrintAndFocus(printId?: number) {
    const targetPrintId =
      typeof printId === 'number' ? printId : this.lastFocusedPrintId;
    const { slotIndex, angle } = nearestOuterSlotAngle(
      targetPrintId,
      this.pose.th,
    );
    const mesh = this.outerMeshes[slotIndex] || this.outerMeshes[0];
    if (!mesh) return;

    const walkOffset = getWalkOffset(this.isPortraitSmall);
    const startPose = getWalkPose(angle + walkOffset, this.isPortraitSmall);
    this.pose = { ...startPose };
    this.targetTh = angle + walkOffset;
    this.applyCameraPose(this.pose);
    this.focusPrintMesh(mesh);
  }

  public getProjectedRect(mesh: THREE.Mesh): ProjectedRect {
    mesh.updateMatrixWorld(true);
    this.camera.updateMatrixWorld(true);
    this.camera.updateProjectionMatrix();

    const w = window.innerWidth || 1440;
    const h = window.innerHeight || 900;
    const hw = PRINT_W / 2;
    const hh = PRINT_H / 2;

    const corners: Array<[number, number]> = [
      [-hw, -hh],
      [hw, -hh],
      [hw, hh],
      [-hw, hh],
    ];

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;

    for (const [cx, cy] of corners) {
      this._corner.set(cx, cy, 0).applyMatrix4(mesh.matrixWorld).project(this.camera);
      const sx = ((this._corner.x + 1) * 0.5) * w;
      const sy = ((1 - this._corner.y) * 0.5) * h;
      if (sx < minX) minX = sx;
      if (sx > maxX) maxX = sx;
      if (sy < minY) minY = sy;
      if (sy > maxY) maxY = sy;
    }

    return {
      left: minX,
      top: minY,
      width: Math.max(10, maxX - minX),
      height: Math.max(10, maxY - minY),
    };
  }

  private clearFocusedDomPlaque() {
    if (this.hiddenLabelMesh) {
      this.hiddenLabelMesh.visible = true;
      this.hiddenLabelMesh = null;
      this.dirty = true;
    }
    this.callbacks.onFocusedPlaqueChange?.(null);
  }

  private showFocusedDomPlaque() {
    if (this.isOverlayOpen || !this.focusedMesh || this.mode !== 'focused') {
      this.clearFocusedDomPlaque();
      return;
    }

    const meta = this.focusedMesh.userData as PrintMeshMeta;
    const rect = this.getProjectedRect(this.focusedMesh);

    if (this.hiddenLabelMesh && this.hiddenLabelMesh !== this.printToLabelMesh.get(this.focusedMesh)) {
      this.hiddenLabelMesh.visible = true;
    }
    const labelMesh = this.printToLabelMesh.get(this.focusedMesh) ?? null;
    if (labelMesh) {
      labelMesh.visible = false;
      this.hiddenLabelMesh = labelMesh;
      this.dirty = true;
    }

    this.callbacks.onFocusedPlaqueChange?.({
      printId: meta.printId,
      left: Math.round(rect.left),
      top: Math.round(rect.top + rect.height + 16),
      width: Math.round(rect.width),
    });
  }

  private updateSmallScreenPill() {
    if (this.isOverlayOpen || !this.focusedMesh) {
      this.callbacks.onPillChange({ visible: false, x: 0, y: 0 });
      return;
    }
    if (this.isSmallScreen && this.mode === 'focused') {
      const rect = this.getProjectedRect(this.focusedMesh);
      this.callbacks.onPillChange({
        visible: true,
        x: rect.left + rect.width * 0.5,
        y: rect.top + rect.height * 0.55,
      });
    } else if (!this.isSmallScreen && this.hasPointerMoved && this.mode === 'focused') {
      const hit = this.raycastPrints(this.lastPointerX, this.lastPointerY);
      if (hit === this.focusedMesh) {
        this.callbacks.onPillChange({
          visible: true,
          x: this.lastPointerX,
          y: this.lastPointerY,
        });
      } else {
        this.callbacks.onPillChange({ visible: false, x: 0, y: 0 });
      }
    }
  }

  private raycastLamps(clientX: number, clientY: number): PictureLightInstance | null {
    if (this.lampHitMeshes.length === 0) return null;
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObjects(this.lampHitMeshes, false);
    if (hits.length > 0) {
      return this.meshToLamp.get(hits[0].object as THREE.Mesh) ?? null;
    }
    return null;
  }

  private raycastPrints(clientX: number, clientY: number): THREE.Mesh | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObjects(this.printMeshes, false);
    if (hits.length > 0) {
      return hits[0].object as THREE.Mesh;
    }
    return null;
  }

  private applyCameraPose(pose: CameraPose) {
    const { position, lookAt } = getCameraPositionAndTarget(pose);
    this.camera.position.set(position[0], position[1], position[2]);
    this.camera.lookAt(lookAt[0], lookAt[1], lookAt[2]);
  }

  private onWheel = (e: WheelEvent) => {
    if (this.isOverlayOpen) return;
    e.preventDefault();
    if (this.mode === 'focused' || this.mode === 'glideToFocus') {
      this.stepBack();
      return;
    }
    if (this.mode === 'intro') {
      this.mode = 'walk';
    }
    let dy = e.deltaY;
    if (e.deltaMode === 1) {
      dy *= 18; // line mode
    } else if (e.deltaMode === 2) {
      dy *= 100; // page mode
    }

    // Clamp single impulse to prevent extreme trackpad swipes
    const clampedDy = Math.max(-120, Math.min(120, dy));
    // Accumulate smooth momentum velocity
    this.wheelVelocityTh += -clampedDy * 0.00018;

    if (this.isReducedMotion) {
      this.targetTh += -clampedDy * 0.0004;
      this.pose = getWalkPose(this.targetTh, this.isPortraitSmall);
      this.applyCameraPose(this.pose);
    }
    this.dirty = true;
    this.requestRender();
  };

  private onPointerDown = (e: PointerEvent) => {
    if (this.isOverlayOpen || e.button !== 0) return;
    this.wheelVelocityTh = 0;
    this.pointerDown = true;
    this.isDragging = false;
    this.downX = e.clientX;
    this.downY = e.clientY;
    this.downTargetTh = this.targetTh;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.hasPointerMoved = true;
    try {
      this.renderer.domElement.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events without active pointer
    }
  };

  private onPointerMove = (e: PointerEvent) => {
    if (this.isOverlayOpen) return;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.hasPointerMoved = true;

    if (this.pointerDown) {
      const dx = e.clientX - this.downX;
      const dy = e.clientY - this.downY;
      if (!this.isDragging && Math.hypot(dx, dy) > 6) {
        this.isDragging = true;
        this.callbacks.onCursorChange('grabbing');
        this.callbacks.onPillChange({ visible: false, x: 0, y: 0 });
        if (this.mode === 'focused' || this.mode === 'glideToFocus') {
          this.stepBack();
          this.downTargetTh = this.targetTh;
          this.downX = e.clientX;
          this.downY = e.clientY;
        } else if (this.mode === 'intro') {
          this.mode = 'walk';
        }
      }
      if (this.isDragging) {
        const curDx = e.clientX - this.downX;
        const curDy = e.clientY - this.downY;
        const primary = Math.abs(curDx) > Math.abs(curDy) ? curDx : curDy;
        const sensitivity = this.isSmallScreen ? 0.0042 : 0.0022;
        this.targetTh = this.downTargetTh + primary * sensitivity;
        if (this.isReducedMotion) {
          this.pose = getWalkPose(this.targetTh, this.isPortraitSmall);
          this.applyCameraPose(this.pose);
        }
        this.dirty = true;
        this.requestRender();
      }
      return;
    }

    // Hover raycast: check lamps first, then paintings
    const lampHit = this.raycastLamps(e.clientX, e.clientY);
    if (lampHit) {
      this.callbacks.onCursorChange('pointer');
      if (!this.isSmallScreen) {
        this.callbacks.onPillChange({
          visible: true,
          x: e.clientX,
          y: e.clientY,
          label: lampHit.getIsOn() ? 'BẤM ĐỂ TẮT ĐÈN' : 'BẤM ĐỂ BẬT ĐÈN',
        });
      }
      return;
    }

    const hit = this.raycastPrints(e.clientX, e.clientY);
    this.callbacks.onCursorChange(hit ? 'pointer' : 'grab');
    if (
      !this.isSmallScreen &&
      this.focusedMesh &&
      (this.mode === 'focused' || this.mode === 'glideToFocus') &&
      hit === this.focusedMesh
    ) {
      this.callbacks.onPillChange({
        visible: true,
        x: e.clientX,
        y: e.clientY,
      });
    } else if (!this.isSmallScreen) {
      this.callbacks.onPillChange({ visible: false, x: 0, y: 0 });
    }
  };

  private onPointerUp = (e: PointerEvent) => {
    if (!this.pointerDown) return;
    this.pointerDown = false;
    try {
      this.renderer.domElement.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events
    }

    if (this.isDragging) {
      this.isDragging = false;
      const hit = this.raycastPrints(e.clientX, e.clientY);
      this.callbacks.onCursorChange(hit ? 'pointer' : 'grab');
      return;
    }

    if (this.isOverlayOpen) return;

    const lampHit = this.raycastLamps(e.clientX, e.clientY);
    if (lampHit) {
      const nextOn = lampHit.toggle();
      if (!this.isSmallScreen) {
        this.callbacks.onPillChange({
          visible: true,
          x: e.clientX,
          y: e.clientY,
          label: nextOn ? 'BẤM ĐỂ TẮT ĐÈN' : 'BẤM ĐỂ BẬT ĐÈN',
        });
      }
      this.dirty = true;
      this.requestRender();
      return;
    }

    const hit = this.raycastPrints(e.clientX, e.clientY);
    if (hit) {
      const meta = hit.userData as PrintMeshMeta;
      if (
        this.focusedMesh === hit &&
        (this.mode === 'focused' || this.mode === 'glideToFocus')
      ) {
        this.lastFocusedPrintId = meta.printId;
        this.callbacks.onPillChange({ visible: false, x: 0, y: 0 });
        this.callbacks.onOpenPrint(meta.printId, this.getProjectedRect(hit));
      } else {
        this.focusPrintMesh(hit);
      }
    } else if (this.mode === 'focused' || this.mode === 'glideToFocus') {
      this.stepBack();
    }
  };

  private onPointerLeave = () => {
    if (!this.isSmallScreen) {
      this.callbacks.onPillChange({ visible: false, x: 0, y: 0 });
    }
  };

  private onResize = () => {
    this.syncMediaQueries();
    const width = window.innerWidth || 1440;
    const height = window.innerHeight || 900;
    this.camera.fov = width >= height ? 56 : 70;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );

    if (this.mode === 'walk') {
      this.pose = getWalkPose(this.pose.th, this.isPortraitSmall);
      this.applyCameraPose(this.pose);
    } else if (this.mode === 'focused' && this.focusedMesh) {
      const meta = this.focusedMesh.userData as PrintMeshMeta;
      this.pose = getFocusPose(
        meta.wall,
        shortestAngleCopy(meta.angle, this.pose.th),
        this.isPortraitSmall,
      );
      this.applyCameraPose(this.pose);
      this.updateSmallScreenPill();
      this.showFocusedDomPlaque();
    }

    this.dirty = true;
    this.requestRender();
  };

  private onContextLost = (e: Event) => {
    e.preventDefault();
    this.callbacks.onContextLostChange?.(true);
  };

  private onContextRestored = () => {
    this.callbacks.onContextLostChange?.(false);
    this.dirty = true;
    this.requestRender();
  };

  private bindEvents() {
    const dom = this.renderer.domElement;
    dom.addEventListener('wheel', this.onWheel, { passive: false });
    dom.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    dom.addEventListener('pointerleave', this.onPointerLeave);
    dom.addEventListener('webglcontextlost', this.onContextLost);
    dom.addEventListener('webglcontextrestored', this.onContextRestored);
    window.addEventListener('resize', this.onResize);
    this.smallScreenMql.addEventListener?.('change', this.onResize);
    this.reducedMotionMql.addEventListener?.('change', this.onResize);
  }

  private scheduleAfterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.isDestroyed) return;
      const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (status === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private requestRender() {
    if (this.isDestroyed || this.renderPending) return;
    this.renderPending = true;
    if (this.lastFrameTime === 0) {
      this.lastFrameTime = performance.now();
    }
    this.frameId = requestAnimationFrame(this.tick);
  }

  private tick = (now: number) => {
    this.renderPending = false;
    if (this.isDestroyed) return;

    const dt =
      this.lastFrameTime > 0
        ? Math.min(0.05, Math.max(0.008, (now - this.lastFrameTime) / 1000))
        : 0.016;
    this.lastFrameTime = now;

    let keepAnimating = false;

    if (this.mode === 'intro' && this.introStarted && this.introFrom) {
      const t = Math.min(1, (now - this.introStart) / 1400);
      const e = easeOutExpo(t);
      const walkTarget = getWalkPose(this.targetTh, this.isPortraitSmall);
      this.pose = {
        th: this.introFrom.th + (walkTarget.th - this.introFrom.th) * e,
        r: this.introFrom.r + (walkTarget.r - this.introFrom.r) * e,
        yaw: walkTarget.yaw,
        y: walkTarget.y,
        pitch: walkTarget.pitch,
      };
      this.applyCameraPose(this.pose);
      this.dirty = true;
      if (t >= 1) {
        this.pose = { ...walkTarget };
        this.applyCameraPose(this.pose);
        this.mode = 'walk';
      } else {
        keepAnimating = true;
      }
    } else if (
      (this.mode === 'glideToFocus' || this.mode === 'glideToWalk') &&
      this.glideFrom &&
      this.glideTo
    ) {
      const t = Math.min(1, (now - this.glideStart) / this.glideDuration);
      this.pose = interpolateFocusPose(this.glideFrom, this.glideTo, t);
      this.applyCameraPose(this.pose);
      this.dirty = true;
      if (t >= 1) {
        this.pose = { ...this.glideTo };
        this.applyCameraPose(this.pose);
        if (this.mode === 'glideToFocus') {
          this.mode = 'focused';
          this.updateSmallScreenPill();
          this.showFocusedDomPlaque();
        } else {
          this.mode = 'walk';
        }
      } else {
        keepAnimating = true;
      }
    } else if (this.mode === 'walk') {
      // Smooth inertial wheel momentum
      if (Math.abs(this.wheelVelocityTh) > 0.00001) {
        this.targetTh += this.wheelVelocityTh;
        this.wheelVelocityTh *= 0.86;
        keepAnimating = true;
      } else {
        this.wheelVelocityTh = 0;
      }

      const diff = this.targetTh - this.pose.th;
      if (Math.abs(diff) > 0.00025) {
        const nextTh = computeSmoothWalkAngle(this.pose.th, this.targetTh, dt || 0.016);
        this.pose = getWalkPose(nextTh, this.isPortraitSmall);
        this.applyCameraPose(this.pose);
        this.dirty = true;
        keepAnimating = true;
      } else if (Math.abs(diff) > 0) {
        this.pose = getWalkPose(this.targetTh, this.isPortraitSmall);
        this.applyCameraPose(this.pose);
        this.dirty = true;
      }
    }

    for (const lamp of this.lampInstances) {
      if (lamp.update(dt)) {
        keepAnimating = true;
        this.dirty = true;
      }
    }

    if (!keepAnimating) {
      this.lastFrameTime = 0;
    }

    if (this.dirty || keepAnimating) {
      this.dirty = false;
      this.renderer.render(this.scene, this.camera);
    }

    // Direct DOM dataset update to eliminate React re-render spikes during 60fps
    this.container.dataset.mode = this.mode;
    this.container.dataset.theta = String(Number(this.pose.th.toFixed(3)));
    this.container.dataset.focusedPrint = this.focusedMesh
      ? String((this.focusedMesh.userData as PrintMeshMeta).printId)
      : '';

    if (
      this.callbacks.onDebugStateChange &&
      (!keepAnimating || now - this._lastDebugEmit > 250)
    ) {
      this._lastDebugEmit = now;
      this.callbacks.onDebugStateChange({
        mode: this.mode,
        theta: Number(this.pose.th.toFixed(3)),
        focusedPrintId: this.focusedMesh
          ? (this.focusedMesh.userData as PrintMeshMeta).printId
          : null,
      });
    }

    if (keepAnimating && !this.isOverlayOpen) {
      this.renderPending = true;
      if (this.isSoftwareGl) {
        this.scheduleAfterDraw(() => {
          this.renderPending = false;
          if (!this.isDestroyed) {
            this.tick(performance.now());
          }
        });
      } else {
        this.frameId = requestAnimationFrame(this.tick);
      }
    }
  };

  public dispose() {
    this.isDestroyed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    const dom = this.renderer.domElement;
    dom.removeEventListener('wheel', this.onWheel);
    dom.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    dom.removeEventListener('pointerleave', this.onPointerLeave);
    dom.removeEventListener('webglcontextlost', this.onContextLost);
    dom.removeEventListener('webglcontextrestored', this.onContextRestored);
    window.removeEventListener('resize', this.onResize);
    this.smallScreenMql.removeEventListener?.('change', this.onResize);
    this.reducedMotionMql.removeEventListener?.('change', this.onResize);

    for (const lamp of this.lampInstances) {
      lamp.dispose();
    }
    for (const item of this.disposables) {
      item.dispose();
    }
    this.renderer.dispose();
    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}
