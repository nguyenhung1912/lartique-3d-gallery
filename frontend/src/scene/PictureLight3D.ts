import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export const GALLERY_LIGHT_GLB_URL =
  '/src/assets/models/Ivory_Dome_Gallery_Light.glb';
const WARM_3000K_HEX = 0xffd28a;
const TRANSITION_DURATION_S = 0.3; // 300ms smooth transition

export interface PictureLightOptions {
  /** Width of the artwork being lit, used to auto-scale the fixture. */
  artworkWidth: number;
  /** Height of the artwork being lit, used to size the 3000K light wash. */
  artworkHeight: number;
  /** Initial power state (default: true). */
  initialOn?: boolean;
}

/**
 * Creates a soft, natural 3000K warm light-wash texture (~50% reduced intensity)
 * using gentle warm amber tones without harsh white glare or washing out artwork colors.
 */
export function createWarm3000KWashTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 384;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const grad = ctx.createRadialGradient(128, 72, 12, 128, 180, 196);
  grad.addColorStop(0, 'rgba(255, 214, 145, 0.18)');
  grad.addColorStop(0.38, 'rgba(255, 206, 130, 0.10)');
  grad.addColorStop(0.72, 'rgba(255, 198, 118, 0.035)');
  grad.addColorStop(1, 'rgba(255, 194, 110, 0)');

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
    // Slightly larger scale for clear visibility & easy clicking
    const targetSize = Math.max(0.32, options.artworkWidth * 0.27);
    const scale = templateMaxDim > 0 ? targetSize / templateMaxDim : 1;
    fixture.scale.setScalar(scale);

    fixture.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      this.hitMeshes.push(obj);

      const meshName = obj.name.toUpperCase();
      const cloneIfLedLens = (m: THREE.Material): THREE.Material => {
        if (!(m instanceof THREE.MeshStandardMaterial)) return m;
        const matName = (m.name || '').toUpperCase();
        const isLedLens =
          meshName.includes('LED_LENS') ||
          matName.includes('LED_LENS') ||
          meshName.includes('LED') ||
          matName.includes('LED');

        if (!isLedLens) return m;

        const cloned = m.clone();
        cloned.emissive.setHex(WARM_3000K_HEX);
        const baseIntensity = Math.max(1.4, (m.emissiveIntensity || 2.0) * 0.65);
        cloned.emissiveIntensity = this.isOn ? baseIntensity : 0;
        this.emissiveMaterials.push({ mat: cloned, baseIntensity });
        return cloned;
      };

      if (Array.isArray(obj.material)) {
        obj.material = obj.material.map(cloneIfLedLens);
      } else if (obj.material) {
        obj.material = cloneIfLedLens(obj.material);
      }
    });

    // Enlarged invisible hit-zone around the dome light for easy clicking
    this.hitProxyMaterial = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const hitProxy = new THREE.Mesh(hitProxyGeo, this.hitProxyMaterial);
    hitProxy.position.set(0, 0, 0.14);
    this.hitMeshes.push(hitProxy);

    this.washMaterial = new THREE.MeshBasicMaterial({
      map: washTex,
      transparent: true,
      opacity: this.isOn ? 1 : 0,
      depthWrite: false,
      blending: THREE.NormalBlending,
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
   * Smoothly transitions light wash and LED_LENS emissive intensity over 300ms.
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

    const step = Math.min(Math.abs(diff), dt / TRANSITION_DURATION_S);
    this.currentLevel += Math.sign(diff) * step;
    this.applyLevel(this.currentLevel);
    return true;
  }

  private applyLevel(level: number) {
    // Ease-in-out curve for natural 300ms transition
    const eased = level * level * (3 - 2 * level);
    this.washMaterial.opacity = eased;
    for (const entry of this.emissiveMaterials) {
      entry.mat.emissiveIntensity = entry.baseIntensity * eased;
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
