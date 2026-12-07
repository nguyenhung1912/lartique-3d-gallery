import * as THREE from 'three';
import { ROOM_R, ROOM_RIN } from '../utils/galleryMath';

const DESKTOP_MOTES = 54;
const MOBILE_MOTES = 22;
const LIGHT_HEIGHT = 3.6;

interface SunlitArea {
  anchor: THREE.Group;
  drift: THREE.Group;
  bounds: THREE.Sphere;
  dust: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>;
  positions: THREE.BufferAttribute;
  colors: THREE.BufferAttribute;
  seeds: Float32Array;
  phase: number;
}

/** Soft window-shaped daylight, generated locally without external image assets. */
function createSunPatchTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // A skewed six-pane silhouette with a wide penumbra and a softer bright center.
  // Leave transparent margins so the plane's rectangular edges never show.
  for (const [blur, opacity] of [[18, 0.48], [6, 0.52]]) {
    ctx.save();
    ctx.filter = `blur(${blur}px)`;
    ctx.globalAlpha = opacity;
    ctx.setTransform(1, 0.18, -0.22, 1, 90, 12);
    const light = ctx.createLinearGradient(0, 50, 0, 400);
    light.addColorStop(0, 'rgba(255, 255, 255, 0.55)');
    light.addColorStop(0.35, 'rgba(255, 255, 255, 1)');
    light.addColorStop(1, 'rgba(255, 255, 255, 0.65)');
    ctx.fillStyle = light;
    for (let column = 0; column < 3; column++) {
      for (let row = 0; row < 2; row++) {
        ctx.fillRect(45 + column * 108, 48 + row * 173, 94, 156);
      }
    }
    ctx.restore();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createDustTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 32;
  const ctx = canvas.getContext('2d')!;
  const glow = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  glow.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
  glow.addColorStop(0.2, 'rgba(255, 255, 255, 0.6)');
  glow.addColorStop(0.55, 'rgba(255, 255, 255, 0.12)');
  glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 32, 32);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// Repeatable placement keeps the lighting consistent across mounts and screenshots.
function seed(index: number): number {
  const value = Math.sin(index * 127.1 + 311.7) * 43758.5453;
  return value - Math.floor(value);
}

export class GallerySunlight {
  private readonly root = new THREE.Group();
  private readonly areas: SunlitArea[] = [];
  private readonly sunTexture = createSunPatchTexture();
  private readonly dustTexture = createDustTexture();
  private readonly floorGeometry = new THREE.PlaneGeometry(5.4, 3.8);
  private readonly floorMaterial = new THREE.MeshBasicMaterial({
    map: this.sunTexture,
    color: '#FFF1CA',
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
    toneMapped: false,
    fog: true,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  private readonly dustMaterial = new THREE.PointsMaterial({
    map: this.dustTexture,
    color: '#FFF2CD',
    size: 0.038,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.48,
    blending: THREE.AdditiveBlending,
    vertexColors: true,
    depthWrite: false,
    toneMapped: false,
    fog: true,
  });
  private readonly frustum = new THREE.Frustum();
  private readonly viewProjection = new THREE.Matrix4();
  private readonly dustColor = new THREE.Color('#FFF5DC');
  private elapsed = 0;
  private particleCount = DESKTOP_MOTES;
  private motionEnabled = true;

  constructor(scene: THREE.Scene) {
    this.root.name = 'gallery-sunlight';
    // Three quiet pools around the circular corridor, including the opening view.
    const radius = (ROOM_R + ROOM_RIN) / 2;
    for (const [index, angle] of [-0.16, 1.93, 4.02].entries()) {
      const anchor = new THREE.Group();
      anchor.position.set(Math.cos(angle) * radius, 0, Math.sin(angle) * radius);
      anchor.rotation.y = Math.PI / 2 - angle;
      const drift = new THREE.Group();
      anchor.add(drift);

      const floor = new THREE.Mesh(this.floorGeometry, this.floorMaterial);
      floor.name = 'sunlit-floor';
      floor.rotation.x = -Math.PI / 2;
      floor.position.y = 0.012;
      drift.add(floor);

      const geometry = new THREE.BufferGeometry();
      const positions = new THREE.BufferAttribute(new Float32Array(DESKTOP_MOTES * 3), 3);
      const colors = new THREE.BufferAttribute(new Float32Array(DESKTOP_MOTES * 3), 3);
      positions.setUsage(THREE.DynamicDrawUsage);
      colors.setUsage(THREE.DynamicDrawUsage);
      geometry.setAttribute('position', positions);
      geometry.setAttribute('color', colors);
      // Fixed bounds include all particle drift; no per-frame bounds allocation.
      geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.8, 0.2), 3.4);
      const dust = new THREE.Points(geometry, this.dustMaterial);
      dust.name = 'sunlit-dust';
      drift.add(dust);

      const seeds = new Float32Array(DESKTOP_MOTES * 4);
      for (let i = 0; i < seeds.length; i++) {
        seeds[i] = seed(i + 1 + index * seeds.length);
      }
      const area: SunlitArea = {
        anchor,
        drift,
        bounds: new THREE.Sphere(anchor.position.clone().setY(1.8), 4),
        dust,
        positions,
        colors,
        seeds,
        phase: index * 2.1,
      };
      this.updateArea(area);
      this.areas.push(area);
      this.root.add(anchor);
    }
    scene.add(this.root);
  }

  configure(smallScreen: boolean, reducedMotion: boolean, softwareRenderer: boolean) {
    this.particleCount = smallScreen ? MOBILE_MOTES : DESKTOP_MOTES;
    // Software WebGL keeps static daylight without a perpetual redraw loop.
    this.motionEnabled = !reducedMotion && !softwareRenderer;
    for (const area of this.areas) {
      area.dust.visible = this.motionEnabled;
      area.dust.geometry.setDrawRange(0, this.particleCount);
      this.updateArea(area);
    }
  }

  /** Returns true only when visible daylight needs another animation frame. */
  update(dt: number, camera: THREE.PerspectiveCamera): boolean {
    if (!this.motionEnabled) return false;

    camera.updateMatrixWorld();
    this.viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.viewProjection);
    if (!this.areas.some((area) => this.frustum.intersectsSphere(area.bounds))) {
      return false;
    }

    this.elapsed += dt;
    for (const area of this.areas) {
      if (this.frustum.intersectsSphere(area.bounds)) this.updateArea(area);
    }
    return true;
  }

  private updateArea(area: SunlitArea) {
    const time = this.elapsed;
    const phase = area.phase;
    // A full sunlight sweep takes several minutes rather than visibly oscillating.
    area.drift.position.set(
      0.32 * Math.sin(time * 0.018 + phase),
      0,
      0.18 * Math.sin(time * 0.012 + phase),
    );
    area.drift.rotation.y = 0.045 * Math.sin(time * 0.009 + phase);

    for (let i = 0; i < this.particleCount; i++) {
      const offset = i * 4;
      const x = area.seeds[offset];
      const y = area.seeds[offset + 1];
      const z = area.seeds[offset + 2];
      const speed = area.seeds[offset + 3];
      const height = (y + time * (0.005 + speed * 0.004)) % 1;
      const sway = time * 0.19 + y * Math.PI * 2;
      area.positions.setXYZ(
        i,
        (x - 0.5) * 3.5 + Math.sin(sway) * 0.09,
        0.12 + height * LIGHT_HEIGHT,
        (z - 0.5) * 1.7 + height * 0.36 + Math.cos(sway * 0.7) * 0.06,
      );
      // Additive particles fade out at both ends, hiding the vertical wrap
      // without dark dots or a sudden sparkle against the pale gallery walls.
      const brightness = Math.sin(height * Math.PI) * (0.45 + speed * 0.55);
      area.colors.setXYZ(
        i,
        this.dustColor.r * brightness,
        this.dustColor.g * brightness,
        this.dustColor.b * brightness,
      );
    }
    area.positions.needsUpdate = true;
    area.colors.needsUpdate = true;
  }

  dispose() {
    this.root.removeFromParent();
    for (const area of this.areas) area.dust.geometry.dispose();
    this.floorGeometry.dispose();
    this.floorMaterial.dispose();
    this.dustMaterial.dispose();
    this.sunTexture.dispose();
    this.dustTexture.dispose();
  }
}
