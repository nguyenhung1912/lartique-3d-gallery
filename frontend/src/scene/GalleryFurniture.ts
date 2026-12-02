import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { INNER_COUNT } from '../utils/galleryMath';

export type FurnitureAssetKey =
  | 'crescent_bench'
  | 'folded_sun_sculpture'
  | 'olive_ceramic_vase'
  | 'welcome_sign';

const FURNITURE_URLS: Record<FurnitureAssetKey, string> = {
  crescent_bench: '/models/furniture/01_Crescent_Bench.glb',
  folded_sun_sculpture: '/models/furniture/02_Folded_Sun_Sculpture.glb',
  olive_ceramic_vase: '/models/furniture/03_Olive_Ceramic_Vase.glb',
  welcome_sign: '/models/furniture/04_Exhibition_Welcome_Sign.glb',
};

interface FurniturePlacement {
  asset: FurnitureAssetKey;
  /** Polar angle around the circular gallery (radians). */
  angle: number;
  /** Radial distance from gallery center (metres; corridor spans 12.2m..18.0m). */
  radius: number;
  /** Uniform scale multiplier. */
  scale?: number;
  /**
   * Facing mode:
   * - 'outward': +Z points radially outward toward the outer wall (tangent curve alignment)
   * - 'inward': +Z points radially inward toward the inner pillar
   * - 'visitorStart': +Z faces the visitor's initial arrival camera position
   */
  facing: 'outward' | 'inward' | 'visitorStart';
  /** Optional fine yaw offset in radians. */
  yawOffset?: number;
  /** Contact shadow opacity multiplier. */
  shadowOpacity?: number;
}

const INNER_STEP = (2 * Math.PI) / INNER_COUNT; // 0.261799 rad; exact midpoints between inner prints are k * INNER_STEP

/**
 * Curated Phase 2 Luxury Gallery furniture layout.
 * Corridor geometry:
 *   - Inner wall: r = 12.2m (inner prints at (k + 0.5) * INNER_STEP)
 *   - Outer wall: r = 18.0m (outer prints at s * 2pi/36)
 *   - Walk camera path: r = 15.6m (desktop) / 15.4m (mobile), starting at th = 0.14
 * All placements sit cleanly outside the walk lane and never obstruct any artwork.
 */
const CURATED_PLACEMENTS: FurniturePlacement[] = [
  // 1. Welcome Sign — placed at the start of the exhibition journey, facing the arriving visitor
  {
    asset: 'welcome_sign',
    angle: 0.3,
    radius: 13.55,
    scale: 1.0,
    facing: 'visitorStart',
    shadowOpacity: 0.9,
  },

  // 2. Crescent Bouclé Benches — 3 benches spaced 120° apart along the wide inner-center curve
  {
    asset: 'crescent_bench',
    angle: 0.78,
    radius: 14.35,
    scale: 1.0,
    facing: 'outward',
    shadowOpacity: 1.0,
  },
  {
    asset: 'crescent_bench',
    angle: 0.78 + (2 * Math.PI) / 3,
    radius: 14.35,
    scale: 1.0,
    facing: 'outward',
    shadowOpacity: 1.0,
  },
  {
    asset: 'crescent_bench',
    angle: 0.78 + (4 * Math.PI) / 3,
    radius: 14.35,
    scale: 1.0,
    facing: 'outward',
    shadowOpacity: 1.0,
  },

  // 3. Folded Sun Sculptures — 2 pieces at exact open-wall midpoints between inner paintings
  {
    asset: 'folded_sun_sculpture',
    angle: 5 * INNER_STEP,
    radius: 13.2,
    scale: 1.0,
    facing: 'outward',
    yawOffset: 0.22,
    shadowOpacity: 0.95,
  },
  {
    asset: 'folded_sun_sculpture',
    angle: 16 * INNER_STEP,
    radius: 13.2,
    scale: 1.0,
    facing: 'outward',
    yawOffset: -0.22,
    shadowOpacity: 0.95,
  },

  // 4. Olive Ceramic Vases — 3 understated vases tucked into open wall gaps along the inner wall
  {
    asset: 'olive_ceramic_vase',
    angle: 2 * INNER_STEP,
    radius: 12.78,
    scale: 1.0,
    facing: 'outward',
    yawOffset: 0.35,
    shadowOpacity: 0.85,
  },
  {
    asset: 'olive_ceramic_vase',
    angle: 8 * INNER_STEP,
    radius: 12.78,
    scale: 1.0,
    facing: 'outward',
    yawOffset: -0.4,
    shadowOpacity: 0.85,
  },
  {
    asset: 'olive_ceramic_vase',
    angle: 14 * INNER_STEP,
    radius: 12.78,
    scale: 1.0,
    facing: 'outward',
    yawOffset: 0.2,
    shadowOpacity: 0.85,
  },
];

// Shared GLTF loader & parsed template cache across instances
const sharedLoader = new GLTFLoader();
const templateCache = new Map<FurnitureAssetKey, Promise<THREE.Group>>();

function loadFurnitureTemplate(
  key: FurnitureAssetKey,
  maxAnisotropy: number,
): Promise<THREE.Group> {
  const cached = templateCache.get(key);
  if (cached) return cached;

  const promise = new Promise<THREE.Group>((resolve, reject) => {
    sharedLoader.load(
      FURNITURE_URLS[key],
      (gltf) => {
        const root = gltf.scene;
        root.traverse((obj) => {
          if (!(obj instanceof THREE.Mesh)) return;
          const mats = Array.isArray(obj.material)
            ? obj.material
            : [obj.material];
          for (const mat of mats) {
            if (mat instanceof THREE.MeshStandardMaterial) {
              // Gentle environment reflection: subtle sheen on champagne metal, calm matte on fabric/stone
              mat.envMapIntensity = mat.metalness >= 0.4 ? 0.78 : 0.42;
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
        templateCache.delete(key);
        reject(err);
      },
    );
  });

  templateCache.set(key, promise);
  return promise;
}

/**
 * Shared soft radial contact shadow texture placed directly beneath each furniture piece.
 */
function createFurnitureContactShadowTexture(): THREE.CanvasTexture {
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
  grad.addColorStop(0.0, 'rgba(68, 52, 36, 0.34)');
  grad.addColorStop(0.42, 'rgba(74, 58, 40, 0.20)');
  grad.addColorStop(0.75, 'rgba(82, 66, 48, 0.06)');
  grad.addColorStop(1.0, 'rgba(82, 66, 48, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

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

    const shadowTex = createFurnitureContactShadowTexture();
    const shadowGeo = new THREE.PlaneGeometry(1, 1);
    this.disposables.push(shadowTex, shadowGeo);

    // Load all 4 unique GLB templates in parallel (cached & shared)
    const keys: FurnitureAssetKey[] = [
      'welcome_sign',
      'crescent_bench',
      'folded_sun_sculpture',
      'olive_ceramic_vase',
    ];

    const results = await Promise.allSettled(
      keys.map(async (key) => ({
        key,
        template: await loadFurnitureTemplate(key, maxAnisotropy),
      })),
    );

    if (this.disposed) return;

    const templates = new Map<FurnitureAssetKey, THREE.Group>();
    for (const res of results) {
      if (res.status === 'fulfilled') {
        templates.set(res.value.key, res.value.template);
      } else {
        console.warn('[LARTIQUE] Failed to load furniture GLB:', res.reason);
      }
    }

    // Visitor arrival camera world position (th = 0.14, r = 15.6)
    const visitorStartPos = new THREE.Vector3(
      15.6 * Math.cos(0.14),
      0,
      15.6 * Math.sin(0.14),
    );

    for (const placement of CURATED_PLACEMENTS) {
      const template = templates.get(placement.asset);
      if (!template) continue;

      const wrapper = new THREE.Group();
      const instance = template.clone(true);

      const scale = placement.scale ?? 1.0;
      instance.scale.setScalar(scale);

      // Measure bounding box to guarantee exact y=0 floor grounding and shadow footprint
      instance.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(instance);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);

      // Ground strictly on y = 0 and center horizontally inside wrapper
      instance.position.set(-center.x, -box.min.y, -center.z);
      wrapper.add(instance);

      // Add soft static contact shadow plane directly beneath the piece
      const shadowMat = new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        opacity: placement.shadowOpacity ?? 0.9,
        depthWrite: false,
        fog: true,
      });
      this.disposables.push(shadowMat);

      const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
      shadowMesh.rotation.x = -Math.PI / 2;
      shadowMesh.position.y = 0.004;
      shadowMesh.scale.set(
        Math.max(0.55, size.x * 1.24),
        Math.max(0.55, size.z * 1.28),
        1,
      );
      shadowMesh.renderOrder = 1;
      wrapper.add(shadowMesh);

      // Position in circular corridor
      const wx = placement.radius * Math.cos(placement.angle);
      const wz = placement.radius * Math.sin(placement.angle);
      wrapper.position.set(wx, 0, wz);

      // Orient +Z front face according to architectural curve or visitor arrival
      if (placement.facing === 'outward') {
        wrapper.lookAt(wx * 2, 0, wz * 2);
      } else if (placement.facing === 'inward') {
        wrapper.lookAt(0, 0, 0);
      } else {
        wrapper.lookAt(visitorStartPos.x, 0, visitorStartPos.z);
      }

      if (placement.yawOffset) {
        wrapper.rotation.y += placement.yawOffset;
      }

      this.rootGroup.add(wrapper);
    }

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
