// ABOUTME: Cached loader for realistic rigged human GLBs, Poly Haven casino props,
// ABOUTME: PBR material texture sets, CC0 skin complexions, and HDRI casino IBL lighting.
import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

export type Gender = 'male' | 'female';
export type SkinTone = 'fair' | 'bronze' | 'asian' | 'tan' | 'deep';
export type CasinoPropName =
  | 'chandelier'
  | 'sofa'
  | 'armchair'
  | 'bar_stool'
  | 'wine_bottles'
  | 'frame_1'
  | 'frame_2'
  | 'plant'
  | 'goblets'
  | 'candles'
  | 'clock'
  | 'coffee_table'
  | 'poker_chair'
  | 'floor_lamp'
  | 'wall_sconce'
  | 'cocktail_tray';

export interface BoneRest {
  restPos: THREE.Vector3;
  restQ: THREE.Quaternion;
  restWorldQ: THREE.Quaternion;
  restWorldQInv: THREE.Quaternion;
}

export interface HumanTemplate {
  scene: THREE.Object3D;
  restByBone: Map<string, BoneRest>;
  standingHeight: number;
  footMinY: number;
}

export interface ClonedHumanRig {
  root: THREE.Object3D;
  bones: Map<string, THREE.Bone>;
  restByBone: Map<string, BoneRest>;
  meshes: Map<string, THREE.Mesh>;
  standingHeight: number;
  footMinY: number;
}

export interface PBRMaps {
  map?: THREE.Texture;
  normalMap?: THREE.Texture;
  roughnessMap?: THREE.Texture;
}

const isBrowser = () => typeof window !== 'undefined' && typeof document !== 'undefined';

let gltfLoaderSingleton: GLTFLoader | null = null;
function getGltfLoader(): GLTFLoader {
  if (gltfLoaderSingleton) return gltfLoaderSingleton;
  const loader = new GLTFLoader();
  const draco = new DRACOLoader();
  draco.setDecoderPath('/draco/');
  loader.setDRACOLoader(draco);
  gltfLoaderSingleton = loader;
  return loader;
}

const texLoader = new THREE.TextureLoader();

const humanCache = new Map<Gender, Promise<HumanTemplate | null>>();
const propCache = new Map<CasinoPropName, Promise<THREE.Object3D | null>>();
const propResolvedCache = new Map<CasinoPropName, THREE.Object3D>();
const skinCache = new Map<string, Promise<THREE.Texture | null>>();
const pbrCache = new Map<string, PBRMaps>();
const readyListeners = new Set<() => void>();

/** Notify the 3D loop whenever an async GLB/texture attaches so static views re-render. */
export function onAssets3DReady(cb: () => void): () => void {
  readyListeners.add(cb);
  return () => {
    readyListeners.delete(cb);
  };
}

export function notifyAssets3DReady() {
  for (const cb of readyListeners) cb();
}

export function loadHumanTemplate(gender: Gender): Promise<HumanTemplate | null> {
  if (!isBrowser()) return Promise.resolve(null);
  const existing = humanCache.get(gender);
  if (existing) return existing;
  const url = `/3d/models/human_${gender}.glb`;
  const promise = new Promise<HumanTemplate | null>((resolve) => {
    getGltfLoader().load(
      url,
      (gltf: GLTF) => {
        const scene = gltf.scene;
        scene.updateMatrixWorld(true);
        const restByBone = new Map<string, BoneRest>();
        scene.traverse((obj) => {
          if ((obj as THREE.Bone).isBone) {
            const bone = obj as THREE.Bone;
            const restWorldQ = new THREE.Quaternion();
            bone.getWorldQuaternion(restWorldQ);
            restByBone.set(bone.name, {
              restPos: bone.position.clone(),
              restQ: bone.quaternion.clone(),
              restWorldQ,
              restWorldQInv: restWorldQ.clone().invert(),
            });
          }
        });
        const box = new THREE.Box3().setFromObject(scene);
        const standingHeight = Math.max(1.2, box.max.y - box.min.y);
        const footMinY = Number.isFinite(box.min.y) ? box.min.y : 0;
        resolve({ scene, restByBone, standingHeight, footMinY });
        notifyAssets3DReady();
      },
      undefined,
      (err) => {
        console.warn(`[table3d] failed to load ${url}:`, err);
        resolve(null);
      },
    );
  });
  humanCache.set(gender, promise);
  return promise;
}

export async function cloneHumanRig(gender: Gender): Promise<ClonedHumanRig | null> {
  const tpl = await loadHumanTemplate(gender);
  if (!tpl) return null;
  const root = SkeletonUtils.clone(tpl.scene);
  const bones = new Map<string, THREE.Bone>();
  const meshes = new Map<string, THREE.Mesh>();
  root.traverse((obj) => {
    if ((obj as THREE.Bone).isBone) {
      bones.set(obj.name, obj as THREE.Bone);
    }
    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      // Clone materials per character instance so customization never leaks across seats.
      if (Array.isArray(mesh.material)) {
        mesh.material = mesh.material.map((m) => m.clone());
      } else if (mesh.material) {
        mesh.material = mesh.material.clone();
      }
      meshes.set(mesh.name, mesh);
    }
  });
  return {
    root,
    bones,
    restByBone: tpl.restByBone,
    meshes,
    standingHeight: tpl.standingHeight,
    footMinY: tpl.footMinY,
  };
}

export function loadSkinTexture(gender: Gender, tone: SkinTone): Promise<THREE.Texture | null> {
  if (!isBrowser()) return Promise.resolve(null);
  const key = `${gender}_${tone}`;
  const existing = skinCache.get(key);
  if (existing) return existing;
  const url = `/3d/textures/skins/${key}.jpg`;
  const promise = new Promise<THREE.Texture | null>((resolve) => {
    texLoader.load(
      url,
      (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.flipY = false;
        tex.anisotropy = 4;
        tex.needsUpdate = true;
        resolve(tex);
        notifyAssets3DReady();
      },
      undefined,
      () => resolve(null),
    );
  });
  skinCache.set(key, promise);
  return promise;
}

export function getCachedCasinoProp(name: CasinoPropName): THREE.Object3D | null {
  const src = propResolvedCache.get(name);
  return src ? src.clone(true) : null;
}

export function loadCasinoProp(name: CasinoPropName): Promise<THREE.Object3D | null> {
  if (!isBrowser()) return Promise.resolve(null);
  let promise = propCache.get(name);
  if (!promise) {
    const url = `/3d/models/props/${name}.glb`;
    promise = new Promise<THREE.Object3D | null>((resolve) => {
      getGltfLoader().load(
        url,
        (gltf: GLTF) => {
          gltf.scene.traverse((obj) => {
            if ((obj as THREE.Mesh).isMesh) {
              const m = obj as THREE.Mesh;
              m.castShadow = true;
              m.receiveShadow = true;
            }
          });
          propResolvedCache.set(name, gltf.scene);
          resolve(gltf.scene);
          notifyAssets3DReady();
        },
        undefined,
        (err) => {
          console.warn(`[table3d] failed to load prop ${url}:`, err);
          resolve(null);
        },
      );
    });
    propCache.set(name, promise);
  }
  return promise.then((src) => (src ? src.clone(true) : null));
}

/** Load a Poly Haven PBR map set (diff + normal + roughness) with wrapping & anisotropy. */
export function loadPBRMaps(
  pack:
    | 'herringbone_parquet'
    | 'dark_wood'
    | 'black_walnut_veneer_01'
    | 'brown_leather'
    | 'velour_velvet'
    | 'marble_01'
    | 'poly_wool_herringbone',
  repeatX = 1,
  repeatY = 1,
  anisotropy = 4,
): PBRMaps {
  if (!isBrowser()) return {};
  const cacheKey = `${pack}:${repeatX}x${repeatY}`;
  const cached = pbrCache.get(cacheKey);
  if (cached) return cached;

  const configure = (url: string, srgb: boolean) => {
    const tex = texLoader.load(url, () => notifyAssets3DReady());
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = anisotropy;
    tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    return tex;
  };

  const maps: PBRMaps = {
    map: configure(`/3d/textures/${pack}/diff.jpg`, true),
    normalMap: configure(`/3d/textures/${pack}/nor.jpg`, false),
    roughnessMap: configure(`/3d/textures/${pack}/rough.jpg`, false),
  };
  pbrCache.set(cacheKey, maps);
  return maps;
}

/** Load the warm luxury bar/casino HDRI environment map for realistic PBR reflections. */
export function loadCasinoHDRI(
  renderer: THREE.WebGLRenderer,
  onReady: (envMap: THREE.Texture) => void,
): () => void {
  if (!isBrowser()) return () => {};
  let cancelled = false;
  let envRT: THREE.WebGLRenderTarget | null = null;
  const loader = new RGBELoader();
  loader.load(
    '/3d/env/warm_bar_1k.hdr',
    (hdr) => {
      if (cancelled) {
        hdr.dispose();
        return;
      }
      const pmrem = new THREE.PMREMGenerator(renderer);
      pmrem.compileEquirectangularShader();
      envRT = pmrem.fromEquirectangular(hdr);
      hdr.dispose();
      pmrem.dispose();
      onReady(envRT.texture);
      notifyAssets3DReady();
    },
    undefined,
    (err) => {
      console.warn('[table3d] HDRI load failed, keeping fallback environment:', err);
    },
  );
  return () => {
    cancelled = true;
    envRT?.dispose();
  };
}
