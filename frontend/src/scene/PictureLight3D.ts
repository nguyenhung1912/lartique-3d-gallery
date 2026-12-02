import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export const GALLERY_LIGHT_GLB_URL =
  '/src/assets/models/Round_Gallery_Spotlight.glb';
const WARM_3000K_HEX = 0xffd28a;

export interface PictureLightOptions {
  /** Width of the artwork being lit, used to auto-scale the fixture. */
  artworkWidth: number;
  /** Height of the artwork being lit, used to size the 3000K light wash. */
  artworkHeight: number;
  /** Initial power state (default: true). */
  initialOn?: boolean;
}

/**
 * Creates a soft 3000K warm conical light-wash texture that simulates
 * museum-grade gallery spotlighting over the painting without exceeding
 * WebGL uniform limits or altering room-wide lighting.
 */
export function createWarm3000KWashTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 384;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const grad = ctx.createRadialGradient(128, 72, 10, 128, 175, 195);
  grad.addColorStop(0, 'rgba(255, 224, 160, 0.36)');
  grad.addColorStop(0.35, 'rgba(255, 214, 140, 0.21)');
  grad.addColorStop(0.7, 'rgba(255, 204, 122, 0.08)');
  grad.addColorStop(1, 'rgba(255, 200, 115, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class PictureLightInstance {
  public readonly group: THREE.Group;
  public readonly hitMeshes: THREE.Mesh[] = [];

  private isOn: boolean;
  private currentLevel: number;
  private targetLevel: number;
  private washMaterial: THREE.MeshBasicMaterial;
  private hitProxyMaterial: THREE.MeshBasicMaterial;
  private emissiveMaterials: Array<{
    mat: THREE.MeshStandardMaterial;
    baseIntensity: number;
  }> = [];

  constructor(
    templateScene: THREE.Group,
    templateMaxDim: number,
    washGeo: THREE.PlaneGeometry,
    washTex: THREE.CanvasTexture,
    hitProxyGeo: THREE.SphereGeometry,
    options: PictureLightOptions,
  ) {
    this.isOn = options.initialOn ?? true;
    this.currentLevel = this.isOn ? 1 : 0;
    this.targetLevel = this.currentLevel;

    this.group = new THREE.Group();

    const fixture = templateScene.clone(true);
    const targetSize = Math.max(0.24, options.artworkWidth * 0.22);
    const scale = templateMaxDim > 0 ? targetSize / templateMaxDim : 1;
    fixture.scale.setScalar(scale);

    fixture.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      this.hitMeshes.push(obj);

      const meshName = obj.name.toUpperCase();
      const cloneIfEmissive = (m: THREE.Material): THREE.Material => {
        if (!(m instanceof THREE.MeshStandardMaterial)) return m;
        const matName = (m.name || '').toUpperCase();
        const hasEmissiveColor =
          m.emissive && m.emissive.getHex() !== 0x000000;
        const isLedFace =
          hasEmissiveColor ||
          meshName.includes('LED') ||
          meshName.includes('DIFFUSER') ||
          meshName.includes('LENS') ||
          meshName.includes('BULB') ||
          meshName.includes('LIGHT') ||
          meshName.includes('EMISSIVE') ||
          meshName.includes('SWITCH') ||
          matName.includes('LED') ||
          matName.includes('EMISSIVE') ||
          matName.includes('LIGHT');

        if (!isLedFace) return m;

        const cloned = m.clone();
        cloned.emissive.setHex(WARM_3000K_HEX);
        const baseIntensity = Math.max(2.2, m.emissiveIntensity || 2.4);
        cloned.emissiveIntensity = this.isOn ? baseIntensity : 0;
        this.emissiveMaterials.push({ mat: cloned, baseIntensity });
        return cloned;
      };

      if (Array.isArray(obj.material)) {
        obj.material = obj.material.map(cloneIfEmissive);
      } else if (obj.material) {
        obj.material = cloneIfEmissive(obj.material);
      }
    });

    // Enlarged invisible hit-zone around the round spotlight for easy clicking
    this.hitProxyMaterial = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const hitProxy = new THREE.Mesh(hitProxyGeo, this.hitProxyMaterial);
    hitProxy.position.set(0, 0, 0.12);
    this.hitMeshes.push(hitProxy);

    this.washMaterial = new THREE.MeshBasicMaterial({
      map: washTex,
      transparent: true,
      opacity: this.isOn ? 1 : 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: true,
    });

    const washMesh = new THREE.Mesh(washGeo, this.washMaterial);
    washMesh.position.set(0, -options.artworkHeight * 0.54, 0.082);
    washMesh.renderOrder = 4;

    this.group.add(fixture, hitProxy, washMesh);
  }

  public getIsOn(): boolean {
    return this.isOn;
  }

  public toggle(): boolean {
    this.isOn = !this.isOn;
    this.targetLevel = this.isOn ? 1 : 0;
    return this.isOn;
  }

  /**
   * Smoothly interpolates light wash and LED emissive intensity.
   * Returns true while still animating.
   */
  public update(dt: number): boolean {
    const diff = this.targetLevel - this.currentLevel;
    if (Math.abs(diff) < 0.004) {
      if (this.currentLevel !== this.targetLevel) {
        this.currentLevel = this.targetLevel;
        this.applyLevel(this.currentLevel);
      }
      return false;
    }

    const speed = Math.min(1, dt * 10);
    this.currentLevel += diff * speed;
    this.applyLevel(this.currentLevel);
    return true;
  }

  private applyLevel(level: number) {
    this.washMaterial.opacity = level;
    for (const entry of this.emissiveMaterials) {
      entry.mat.emissiveIntensity = entry.baseIntensity * level;
    }
  }

  public dispose() {
    this.washMaterial.dispose();
    this.hitProxyMaterial.dispose();
    for (const entry of this.emissiveMaterials) {
      entry.mat.dispose();
    }
  }
}

export class PictureLightLibrary {
  private loader = new GLTFLoader();
  private templatePromise: Promise<{
    scene: THREE.Group;
    maxDim: number;
  }> | null = null;

  public loadTemplate(): Promise<{ scene: THREE.Group; maxDim: number }> {
    if (!this.templatePromise) {
      this.templatePromise = new Promise((resolve, reject) => {
        this.loader.load(
          GALLERY_LIGHT_GLB_URL,
          (gltf) => {
            const box = new THREE.Box3().setFromObject(gltf.scene);
            const size = new THREE.Vector3();
            box.getSize(size);
            const maxDim = Math.max(size.x, size.y, size.z, 0.001);
            resolve({ scene: gltf.scene, maxDim });
          },
          undefined,
          (err) => reject(err),
        );
      });
    }
    return this.templatePromise;
  }
}
