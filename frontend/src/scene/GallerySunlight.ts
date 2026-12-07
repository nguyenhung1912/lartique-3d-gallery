import * as THREE from 'three';
import { ROOM_H, ROOM_R, ROOM_RIN } from '../utils/galleryMath';

const DESKTOP_MOTES = 90;
const MOBILE_MOTES = 36;
const LIGHT_HEIGHT = 4.6;
// Six evenly spaced sunlit pools around the circular corridor, starting right in the opening view.
const SUNLIT_ANGLES = [-0.22, 0.83, 1.88, 2.93, 3.98, 5.03];

interface SunlitArea {
  anchor: THREE.Group;
  drift: THREE.Group;
  wallDrift: THREE.Group;
  beamGroup: THREE.Group;
  bounds: THREE.Sphere;
  dust: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>;
  positions: THREE.BufferAttribute;
  colors: THREE.BufferAttribute;
  seeds: Float32Array;
  baseAngle: number;
  phase: number;
}

/** Crisp-yet-soft six-pane clerestory window light patch, generated procedurally. */
function createSunPatchTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Soft outer penumbra + defined warm window panes so the mullion pattern reads clearly.
  const passes: Array<[number, number]> = [
    [22, 0.42],
    [8, 0.65],
    [2, 0.78],
  ];
  for (const [blur, opacity] of passes) {
    ctx.save();
    ctx.filter = `blur(${blur}px)`;
    ctx.globalAlpha = opacity;
    ctx.setTransform(1, 0.16, -0.24, 1, 96, 18);
    const light = ctx.createLinearGradient(0, 44, 0, 420);
    light.addColorStop(0, 'rgba(255, 244, 210, 0.65)');
    light.addColorStop(0.35, 'rgba(255, 250, 232, 1)');
    light.addColorStop(1, 'rgba(255, 236, 190, 0.72)');
    ctx.fillStyle = light;
    for (let column = 0; column < 3; column++) {
      for (let row = 0; row < 2; row++) {
        ctx.fillRect(42 + column * 112, 46 + row * 176, 92, 152);
      }
    }
    ctx.restore();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** Soft volumetric sunbeam gradient for slanted light shafts. */
function createSunbeamTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Vertical attenuation: brighter near the upper skylight, fading smoothly toward the floor.
  const vGrad = ctx.createLinearGradient(0, 0, 0, 512);
  vGrad.addColorStop(0, 'rgba(255, 236, 185, 0)');
  vGrad.addColorStop(0.18, 'rgba(255, 238, 192, 0.85)');
  vGrad.addColorStop(0.55, 'rgba(255, 230, 172, 0.52)');
  vGrad.addColorStop(0.88, 'rgba(255, 224, 160, 0.16)');
  vGrad.addColorStop(1, 'rgba(255, 220, 150, 0)');
  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, 256, 512);

  // Horizontal window-ray streaks masked with soft edges so plane borders are invisible.
  ctx.globalCompositeOperation = 'destination-in';
  const hGrad = ctx.createLinearGradient(0, 0, 256, 0);
  hGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
  hGrad.addColorStop(0.16, 'rgba(255, 255, 255, 0.65)');
  hGrad.addColorStop(0.32, 'rgba(255, 255, 255, 0.95)');
  hGrad.addColorStop(0.46, 'rgba(255, 255, 255, 0.45)');
  hGrad.addColorStop(0.58, 'rgba(255, 255, 255, 1)');
  hGrad.addColorStop(0.76, 'rgba(255, 255, 255, 0.72)');
  hGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = hGrad;
  ctx.fillRect(0, 0, 256, 512);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** Warm golden mote sprite with bright core and soft halo, readable against pale walls. */
function createDustTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const glow = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  glow.addColorStop(0, 'rgba(255, 252, 232, 1)');
  glow.addColorStop(0.24, 'rgba(255, 228, 156, 0.92)');
  glow.addColorStop(0.52, 'rgba(235, 188, 102, 0.36)');
  glow.addColorStop(1, 'rgba(235, 188, 102, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 64, 64);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** Curved patch hugging the inner gallery cylinder wall (ROOM_RIN). */
function createCurvedWallPatchGeometry(): THREE.BufferGeometry {
  const radius = ROOM_RIN + 0.04;
  const arc = 0.34;
  const height = 3.8;
  const geom = new THREE.CylinderGeometry(
    radius,
    radius,
    height,
    20,
    1,
    true,
    -arc / 2,
    arc,
  );
  // Orient outward toward the corridor (normal facing +r) and center in local anchor space.
  geom.rotateY(Math.PI / 2);
  return geom;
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
  private readonly beamTexture = createSunbeamTexture();
  private readonly dustTexture = createDustTexture();

  private readonly floorGeometry = new THREE.PlaneGeometry(5.6, 4.1);
  private readonly wallGeometry = createCurvedWallPatchGeometry();
  private readonly beamGeometry = new THREE.PlaneGeometry(4.4, ROOM_H * 0.94);

  // Two-layer floor sunlight: warm amber tint + bright golden additive highlight
  // so the sun patch stands out clearly even on bright travertine stone.
  private readonly floorWarmMaterial = new THREE.MeshBasicMaterial({
    map: this.sunTexture,
    color: '#F2BC63',
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
    toneMapped: false,
    fog: true,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  private readonly floorGlowMaterial = new THREE.MeshBasicMaterial({
    map: this.sunTexture,
    color: '#FFE9B5',
    transparent: true,
    opacity: 0.36,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
    fog: true,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  // Warm slanted sunlight creeping slowly across the inner gallery wall.
  private readonly wallWarmMaterial = new THREE.MeshBasicMaterial({
    map: this.sunTexture,
    color: '#F0BC66',
    transparent: true,
    opacity: 0.24,
    side: THREE.FrontSide,
    depthWrite: false,
    toneMapped: false,
    fog: true,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  private readonly wallGlowMaterial = new THREE.MeshBasicMaterial({
    map: this.sunTexture,
    color: '#FFE6AD',
    transparent: true,
    opacity: 0.22,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
    depthWrite: false,
    toneMapped: false,
    fog: true,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  // Subtle volumetric light shaft angling down from the upper skylight.
  private readonly beamMaterial = new THREE.MeshBasicMaterial({
    map: this.beamTexture,
    color: '#F6CB77',
    transparent: true,
    opacity: 0.16,
    side: THREE.DoubleSide,
    depthWrite: false,
    toneMapped: false,
    fog: true,
  });

  // NormalBlending warm golden motes remain readable against light ivory plaster walls.
  private readonly dustMaterial = new THREE.PointsMaterial({
    map: this.dustTexture,
    color: '#FFFFFF',
    size: 0.068,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.88,
    vertexColors: true,
    depthWrite: false,
    toneMapped: false,
    fog: true,
  });

  private readonly frustum = new THREE.Frustum();
  private readonly viewProjection = new THREE.Matrix4();
  private readonly dustGold = new THREE.Color('#D99A3B');
  private readonly dustBright = new THREE.Color('#FFF3C4');
  private readonly tempColor = new THREE.Color();
  private elapsed = 0;
  private particleCount = DESKTOP_MOTES;
  private motionEnabled = true;

  constructor(scene: THREE.Scene) {
    this.root.name = 'gallery-sunlight';
    const radius = (ROOM_R + ROOM_RIN) / 2;

    for (const [index, angle] of SUNLIT_ANGLES.entries()) {
      const anchor = new THREE.Group();
      anchor.position.set(Math.cos(angle) * radius, 0, Math.sin(angle) * radius);
      anchor.rotation.y = Math.PI / 2 - angle;

      const drift = new THREE.Group();
      anchor.add(drift);

      // Floor sunlight (warm base + bright golden highlight)
      const floorWarm = new THREE.Mesh(this.floorGeometry, this.floorWarmMaterial);
      floorWarm.name = 'sunlit-floor-warm';
      floorWarm.rotation.x = -Math.PI / 2;
      floorWarm.position.y = 0.012;
      drift.add(floorWarm);

      const floorGlow = new THREE.Mesh(this.floorGeometry, this.floorGlowMaterial);
      floorGlow.name = 'sunlit-floor-glow';
      floorGlow.rotation.x = -Math.PI / 2;
      floorGlow.position.y = 0.015;
      drift.add(floorGlow);

      // Slanted volumetric sunbeam shaft descending from the upper outer skylight toward the floor & inner wall
      const beamGroup = new THREE.Group();
      beamGroup.position.set(0, 2.95, 0.35);
      beamGroup.rotation.x = -0.34;
      beamGroup.rotation.z = 0.14;

      const beamA = new THREE.Mesh(this.beamGeometry, this.beamMaterial);
      beamA.name = 'sunlit-beam-a';
      const beamB = new THREE.Mesh(this.beamGeometry, this.beamMaterial);
      beamB.name = 'sunlit-beam-b';
      beamB.rotation.y = Math.PI * 0.36;
      beamGroup.add(beamA, beamB);
      drift.add(beamGroup);

      // Curved sunlight patch gliding slowly across the inner gallery wall
      const wallDrift = new THREE.Group();
      wallDrift.position.set(0, 2.35, 0);
      wallDrift.rotation.y = -angle;
      const wallWarm = new THREE.Mesh(this.wallGeometry, this.wallWarmMaterial);
      wallWarm.name = 'sunlit-wall-warm';
      const wallGlow = new THREE.Mesh(this.wallGeometry, this.wallGlowMaterial);
      wallGlow.name = 'sunlit-wall-glow';
      wallDrift.add(wallWarm, wallGlow);
      this.root.add(wallDrift);

      // Shimmering dust motes suspended in the sunbeam
      const geometry = new THREE.BufferGeometry();
      const positions = new THREE.BufferAttribute(new Float32Array(DESKTOP_MOTES * 3), 3);
      const colors = new THREE.BufferAttribute(new Float32Array(DESKTOP_MOTES * 3), 3);
      positions.setUsage(THREE.DynamicDrawUsage);
      colors.setUsage(THREE.DynamicDrawUsage);
      geometry.setAttribute('position', positions);
      geometry.setAttribute('color', colors);
      geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 2.3, 0.2), 4.2);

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
        wallDrift,
        beamGroup,
        bounds: new THREE.Sphere(anchor.position.clone().setY(2.2), 5.2),
        dust,
        positions,
        colors,
        seeds,
        baseAngle: angle,
        phase: index * 1.35,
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

    // Gentle, perceptible drift (~3.5 cm/s) so the gallery feels alive as time passes.
    const driftX = 0.72 * Math.sin(time * 0.055 + phase);
    const driftZ = 0.28 * Math.sin(time * 0.036 + phase + 0.6);
    area.drift.position.set(driftX, 0, driftZ);
    area.drift.rotation.y = 0.055 * Math.sin(time * 0.03 + phase);

    // Sync the curved wall patch to glide along the inner wall with the floor sunbeam.
    area.wallDrift.rotation.y = -area.baseAngle + 0.048 * Math.sin(time * 0.055 + phase);
    area.wallDrift.position.y = 2.35 + 0.18 * Math.sin(time * 0.036 + phase + 0.6);

    // Subtle skylight angle shift
    area.beamGroup.rotation.z = 0.14 + 0.045 * Math.sin(time * 0.042 + phase);

    for (let i = 0; i < this.particleCount; i++) {
      const offset = i * 4;
      const x = area.seeds[offset];
      const y = area.seeds[offset + 1];
      const z = area.seeds[offset + 2];
      const speed = area.seeds[offset + 3];

      // Smooth continuous buoyancy without wrap-around popping.
      const driftY = Math.sin(time * (0.24 + speed * 0.22) + y * Math.PI * 2) * 0.12;
      const height = Math.max(0.04, Math.min(0.96, 0.12 + y * 0.76 + driftY));
      const sway = time * 0.42 + y * Math.PI * 2 + x * 4.0;

      // Distribute motes along the slanted sunbeam column from floor to upper air.
      const beamSlantZ = (height - 0.5) * 1.1;
      const beamSlantX = (height - 0.5) * 0.45;
      area.positions.setXYZ(
        i,
        (x - 0.5) * 3.8 + beamSlantX + Math.sin(sway) * 0.16,
        0.18 + height * LIGHT_HEIGHT,
        (z - 0.5) * 2.1 + beamSlantZ + Math.cos(sway * 0.75) * 0.12,
      );

      // Gentle twinkle as motes catch the sunlight.
      const twinkle = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(time * (1.2 + speed * 1.4) + offset));
      this.tempColor.lerpColors(this.dustGold, this.dustBright, twinkle);
      area.colors.setXYZ(i, this.tempColor.r, this.tempColor.g, this.tempColor.b);
    }
    area.positions.needsUpdate = true;
    area.colors.needsUpdate = true;
  }

  dispose() {
    this.root.removeFromParent();
    for (const area of this.areas) area.dust.geometry.dispose();
    this.floorGeometry.dispose();
    this.wallGeometry.dispose();
    this.beamGeometry.dispose();
    this.floorWarmMaterial.dispose();
    this.floorGlowMaterial.dispose();
    this.wallWarmMaterial.dispose();
    this.wallGlowMaterial.dispose();
    this.beamMaterial.dispose();
    this.dustMaterial.dispose();
    this.sunTexture.dispose();
    this.beamTexture.dispose();
    this.dustTexture.dispose();
  }
}
