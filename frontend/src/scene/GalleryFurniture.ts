import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const CRESCENT_BENCH_URL = '/models/furniture/01_Crescent_Bench.glb';

// Shared GLTF loader & parsed template cache
const sharedLoader = new GLTFLoader();
let benchTemplatePromise: Promise<THREE.Group> | null = null;

function loadQuietLuxuryBench(maxAnisotropy: number): Promise<THREE.Group> {
  if (benchTemplatePromise) return benchTemplatePromise;

  benchTemplatePromise = new Promise<THREE.Group>((resolve, reject) => {
    sharedLoader.load(
      CRESCENT_BENCH_URL,
      (gltf) => {
        const root = gltf.scene;
        // Phase 2C: Warm taupe / deep oatmeal — distinctly darker than the #CFC0AA beige travertine floor
        const taupeFabric = new THREE.Color(0xa99882);
        const bronzeTaupePlinth = new THREE.Color(0x6e5f4e);
        root.traverse((obj) => {
          if (!(obj instanceof THREE.Mesh)) return;
          const mats = Array.isArray(obj.material)
            ? obj.material
            : [obj.material];
          for (const mat of mats) {
            if (mat instanceof THREE.MeshStandardMaterial) {
              if (mat.metalness >= 0.35) {
                mat.color.lerp(bronzeTaupePlinth, 0.6);
                mat.roughness = Math.max(mat.roughness, 0.55);
                mat.envMapIntensity = 0.42;
              } else {
                mat.color.lerp(taupeFabric, 0.72);
                mat.roughness = Math.max(mat.roughness, 0.92);
                mat.envMapIntensity = 0.22;
              }
              if (mat.map) {
                mat.map.anisotropy = maxAnisotropy;
              }
              mat.needsUpdate = true;
            }
          }
        });
        resolve(root);
      },
      undefined,
      (err) => {
        benchTemplatePromise = null;
        reject(err);
      },
    );
  });

  return benchTemplatePromise;
}

/**
 * Shared soft radial contact shadow texture placed directly beneath the bench.
 */
function createBenchContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.08,
    size / 2,
    size / 2,
    size * 0.5,
  );
  grad.addColorStop(0.0, 'rgba(54, 42, 30, 0.38)');
  grad.addColorStop(0.45, 'rgba(62, 48, 34, 0.22)');
  grad.addColorStop(0.78, 'rgba(72, 56, 40, 0.06)');
  grad.addColorStop(1.0, 'rgba(72, 56, 40, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Quiet Luxury Gallery Furniture Controller:
 * Places a single, sleek, low-profile curved oat/cream bouclé bench along the
 * spacious corridor curve — zero visual clutter, artworks remain the sole hero.
 */
export class GalleryFurnitureController {
  private readonly rootGroup = new THREE.Group();
  private readonly disposables: Array<{ dispose: () => void }> = [];
  private disposed = false;

  constructor() {
    this.rootGroup.name = 'GalleryFurnitureRoot';
  }

  public async mount(
    scene: THREE.Scene,
    maxAnisotropy: number,
    onReady?: () => void,
  ): Promise<void> {
    scene.add(this.rootGroup);

    const shadowTex = createBenchContactShadowTexture();
    const shadowGeo = new THREE.PlaneGeometry(1, 1);
    this.disposables.push(shadowTex, shadowGeo);

    let template: THREE.Group;
    try {
      template = await loadQuietLuxuryBench(maxAnisotropy);
    } catch (err) {
      console.warn('[LARTIQUE] Failed to load crescent bench GLB:', err);
      return;
    }

    if (this.disposed) return;

    const wrapper = new THREE.Group();
    const bench = template.clone(true);

    // Realistic gallery bench scale (~1.70m wide × 0.39m high × 0.58m deep)
    bench.scale.set(0.88, 0.82, 0.84);

    bench.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(bench);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    // Ground strictly at y = 0 and center horizontally
    bench.position.set(-center.x, -box.min.y, -center.z);
    wrapper.add(bench);

    // Subtle soft contact shadow beneath the bench
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      fog: true,
    });
    this.disposables.push(shadowMat);

    const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.position.y = 0.004;
    shadowMesh.scale.set(size.x * 1.18, size.z * 1.24, 1);
    shadowMesh.renderOrder = 1;
    wrapper.add(shadowMesh);

    // Single central curved bench resting quietly along the inner-center curve
    const angle = 0.72;
    const radius = 14.3;
    const wx = radius * Math.cos(angle);
    const wz = radius * Math.sin(angle);
    wrapper.position.set(wx, 0, wz);
    wrapper.lookAt(wx * 2, 0, wz * 2);

    this.rootGroup.add(wrapper);
    onReady?.();
  }

  public dispose(scene?: THREE.Scene): void {
    this.disposed = true;
    if (scene) {
      scene.remove(this.rootGroup);
    }
    for (const item of this.disposables) {
      item.dispose();
    }
    this.disposables.length = 0;
    this.rootGroup.clear();
  }
}
