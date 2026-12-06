import React from 'react';
import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { CharacterModelId, Role, WolfStyleId } from '../../types/game';

export const MODEL_PATHS = {
  // Wolves
  wolf: '/models/wolves/wolf.glb',
  husky: '/models/wolves/husky.glb',
  fox: '/models/wolves/fox.glb',
  // Characters
  farmer: '/models/characters/farmer.glb',
  medieval: '/models/characters/medieval.glb',
  witch: '/models/characters/witch.glb',
  knight: '/models/characters/knight.glb',
  rogue: '/models/characters/rogue.glb',
  mage: '/models/characters/mage.glb',
  barbarian: '/models/characters/barbarian.glb',
  skeleton_ghost: '/models/characters/skeleton_ghost.glb',
  // Environment
  bonfire_lit: '/models/env/bonfire_lit.glb',
  house_1: '/models/env/house_1.glb',
  house_2: '/models/env/house_2.glb',
  well: '/models/env/well.glb',
  cauldron: '/models/env/cauldron.glb',
} as const;

export type GlbModelKey = keyof typeof MODEL_PATHS;

export interface ModelErrorBoundaryProps {
  fallback: React.ReactNode;
  children: React.ReactNode;
  /** Changing resetKey clears any latched error state without unmounting children. */
  resetKey?: string | number;
}

interface ModelErrorBoundaryState {
  hasError: boolean;
  lastResetKey?: string | number;
}

/**
 * Silently catches GLB loading or rendering exceptions and renders the
 * procedural fallback so 3D scenes never crash if an asset is missing/slow.
 */
export class ModelErrorBoundary extends React.Component<
  ModelErrorBoundaryProps,
  ModelErrorBoundaryState
> {
  constructor(props: ModelErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, lastResetKey: props.resetKey };
  }

  static getDerivedStateFromProps(
    props: ModelErrorBoundaryProps,
    state: ModelErrorBoundaryState
  ): Partial<ModelErrorBoundaryState> | null {
    if (props.resetKey !== state.lastResetKey) {
      return { hasError: false, lastResetKey: props.resetKey };
    }
    return null;
  }

  static getDerivedStateFromError(): Partial<ModelErrorBoundaryState> {
    return { hasError: true };
  }

  componentDidCatch(_error: Error, _info: React.ErrorInfo): void {
    // Intentionally silent — fallback procedural rig takes over cleanly.
  }

  render(): React.ReactNode {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

interface RawGlbBounds {
  minY: number;
  sizeY: number;
  centerX: number;
  centerZ: number;
}

const WEAPON_PROP_MESH_RE =
  /pole|excalibur|kyokasuigetsu|kusanagi|sword|katana|dagger|weapon|staff|equip_|zafkiel|clock|halo/i;

const rawBoundsCache = new Map<string, RawGlbBounds>();

let sharedFallbackGhostMat: THREE.MeshStandardMaterial | null = null;

function getSharedFallbackGhostMaterial(): THREE.MeshStandardMaterial {
  if (!sharedFallbackGhostMat) {
    sharedFallbackGhostMat = new THREE.MeshStandardMaterial({
      color: '#7dd3fc',
      emissive: '#38bdf8',
      emissiveIntensity: 0.55,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
      roughness: 0.25,
      metalness: 0.1,
    });
  }
  return sharedFallbackGhostMat;
}

export interface NormalizedGlbResult {
  scene: THREE.Object3D;
  scale: number;
  yOffset: number;
  centerOffsetX: number;
  centerOffsetZ: number;
}

/**
 * Deeply clones a GLB scene using SkeletonUtils.clone (safe for SkinnedMeshes),
 * wraps it in an identity Group so caller transforms never overwrite GLB root
 * armature transforms, computes cached exact world-space bounds (handling
 * Blender/Quaternius scale=100 armatures), and enables shadows on all meshes.
 */
export function cloneNormalizedGlb(
  url: string,
  gltfScene: THREE.Object3D,
  targetHeight: number
): NormalizedGlbResult {
  const cloned = SkeletonUtils.clone(gltfScene);
  const wrapper = new THREE.Group();
  wrapper.name = `glb_wrapper_${url}`;
  wrapper.add(cloned);

  wrapper.updateMatrixWorld(true);

  wrapper.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) {
        const skinned = mesh as THREE.SkinnedMesh;
        skinned.frustumCulled = false;
        skinned.skeleton?.update();
      }
    }
  });

  let raw = rawBoundsCache.get(url);
  if (!raw) {
    // Compute body-only bounding box (excluding tall polearms/swords/props so weapons never shrink or shift characters!)
    const bodyBox = new THREE.Box3();
    const meshBox = new THREE.Box3();
    let hipsBone: THREE.Object3D | null = null;
    let headBone: THREE.Object3D | null = null;

    wrapper.traverse((obj) => {
      if (obj.name === 'J_Bip_C_Hips') hipsBone = obj;
      else if (obj.name === 'J_Bip_C_Head') headBone = obj;
      if ((obj as THREE.Mesh).isMesh && !WEAPON_PROP_MESH_RE.test(obj.name || '')) {
        meshBox.setFromObject(obj);
        if (!meshBox.isEmpty()) {
          bodyBox.union(meshBox);
        }
      }
    });

    if (bodyBox.isEmpty()) {
      bodyBox.setFromObject(wrapper);
    }

    const size = new THREE.Vector3();
    bodyBox.getSize(size);
    if (
      !bodyBox.isEmpty() &&
      Number.isFinite(size.y) &&
      size.y >= 1e-4 &&
      Number.isFinite(bodyBox.min.y)
    ) {
      let effectiveMaxY = bodyBox.max.y;
      if (headBone) {
        const headPos = new THREE.Vector3();
        (headBone as THREE.Object3D).getWorldPosition(headPos);
        // Prevent giant spiky hair (e.g. Gohan Beast) from shrinking the character's body height!
        if (effectiveMaxY - headPos.y > 0.42) {
          effectiveMaxY = headPos.y + 0.30;
        }
      }
      const effectiveSizeY = Math.max(effectiveMaxY - bodyBox.min.y, 1e-4);

      // Center on J_Bip_C_Hips (body center) rather than weapon/cape extremities!
      let centerX = (bodyBox.min.x + bodyBox.max.x) * 0.5;
      let centerZ = (bodyBox.min.z + bodyBox.max.z) * 0.5;
      if (hipsBone) {
        const hipsPos = new THREE.Vector3();
        (hipsBone as THREE.Object3D).getWorldPosition(hipsPos);
        if (Number.isFinite(hipsPos.x) && Number.isFinite(hipsPos.z)) {
          centerX = hipsPos.x;
          centerZ = hipsPos.z;
        }
      }

      raw = {
        minY: bodyBox.min.y,
        sizeY: effectiveSizeY,
        centerX,
        centerZ,
      };
      rawBoundsCache.set(url, raw);
    }
  }

  if (!raw || raw.sizeY < 1e-4) {
    return {
      scene: wrapper,
      scale: 1,
      yOffset: 0,
      centerOffsetX: 0,
      centerOffsetZ: 0,
    };
  }

  const scale = targetHeight / raw.sizeY;
  const yOffset = -raw.minY * scale;
  const centerOffsetX = -raw.centerX * scale;
  const centerOffsetZ = -raw.centerZ * scale;

  return {
    scene: wrapper,
    scale,
    yOffset,
    centerOffsetX,
    centerOffsetZ,
  };
}

export interface CharacterMaterialTintOptions {
  modelId: Exclude<CharacterModelId, 'classic'> | 'skeleton_ghost';
  shirtColor: string;
  skinColor?: string;
  isGhost?: boolean;
  ghostMaterial?: THREE.Material | null;
}

function setStandardMaterialColor(mat: THREE.Material, hex: string): void {
  if ('color' in mat && mat.color instanceof THREE.Color) {
    mat.color.set(hex);
  }
}

/**
 * Applies role/player appearance tinting to cloned GLB character scenes.
 * Clones ONLY materials that actually change and returns a `dispose()` cleanup
 * that frees only those cloned materials (never touching shared useGLTF assets).
 */
export function applyCharacterMaterialTint(
  root: THREE.Object3D,
  options: CharacterMaterialTintOptions
): { dispose: () => void } {
  const { modelId, shirtColor, skinColor, isGhost = false, ghostMaterial } = options;
  const clonedMaterials: THREE.Material[] = [];
  const restorations: Array<{
    mesh: THREE.Mesh;
    material: THREE.Material | THREE.Material[];
    castShadow: boolean;
    receiveShadow: boolean;
  }> = [];

  const restoreAll = () => {
    for (const entry of restorations) {
      entry.mesh.material = entry.material;
      entry.mesh.castShadow = entry.castShadow;
      entry.mesh.receiveShadow = entry.receiveShadow;
    }
    restorations.length = 0;
    for (const mat of clonedMaterials) {
      mat.dispose();
    }
    clonedMaterials.length = 0;
  };

  if (isGhost) {
    const ghostMat = ghostMaterial ?? getSharedFallbackGhostMaterial();
    root.traverse((obj) => {
      if (!(obj as THREE.Mesh).isMesh) return;
      const mesh = obj as THREE.Mesh;
      restorations.push({
        mesh,
        material: mesh.material,
        castShadow: mesh.castShadow,
        receiveShadow: mesh.receiveShadow,
      });
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      if (Array.isArray(mesh.material)) {
        mesh.material = mesh.material.map(() => ghostMat);
      } else {
        mesh.material = ghostMat;
      }
    });
    return {
      dispose: restoreAll,
    };
  }

  // KayKit models (rogue, mage, barbarian, skeleton_ghost) use crisp UV atlas
  // textures — keep them intact without darkening/muddying color multiplication.
  if (
    modelId === 'rogue' ||
    modelId === 'mage' ||
    modelId === 'barbarian' ||
    modelId === 'skeleton_ghost'
  ) {
    return {
      dispose: restoreAll,
    };
  }

  const cloneAndTint = (
    mat: THREE.Material,
    meshName: string
  ): THREE.Material => {
    const matName = (mat.name || '').trim();
    const lowerMat = matName.toLowerCase();
    const lowerMesh = meshName.toLowerCase();

    let targetHex: string | null = null;

    if (skinColor && (lowerMat === 'skin' || lowerMat.includes('skin'))) {
      targetHex = skinColor;
    } else if (modelId === 'farmer') {
      if (lowerMat === 'lightblue' || lowerMat.includes('lightblue')) {
        targetHex = shirtColor;
      }
    } else if (modelId === 'medieval') {
      // Medieval_Body uses 'Black' for primary tunic while Medieval_Head uses
      // 'Black' for eyes/brows — avoid tinting head eyes.
      const isHeadMesh = lowerMesh.includes('head');
      if (!isHeadMesh && (lowerMat === 'black' || lowerMat === 'brown')) {
        if (lowerMesh.includes('body') || lowerMat === 'black') {
          targetHex = shirtColor;
        }
      }
    } else if (modelId === 'witch') {
      if (lowerMat === 'purple' || lowerMat.includes('purple')) {
        targetHex = shirtColor;
      }
    } else if (modelId === 'knight') {
      if (lowerMat === 'armor' || lowerMat.includes('armor')) {
        targetHex = shirtColor;
      }
    }

    if (!targetHex) {
      return mat;
    }

    const cloned = mat.clone();
    setStandardMaterialColor(cloned, targetHex);
    cloned.needsUpdate = true;
    clonedMaterials.push(cloned);
    return cloned;
  };

  root.traverse((obj) => {
    if (!(obj as THREE.Mesh).isMesh) return;
    const mesh = obj as THREE.Mesh;
    const origMat = mesh.material;
    const origCast = mesh.castShadow;
    const origReceive = mesh.receiveShadow;

    if (Array.isArray(mesh.material)) {
      let changed = false;
      const next = mesh.material.map((m) => {
        const res = cloneAndTint(m, mesh.name || '');
        if (res !== m) changed = true;
        return res;
      });
      if (changed) {
        restorations.push({
          mesh,
          material: origMat,
          castShadow: origCast,
          receiveShadow: origReceive,
        });
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.material = next;
      }
    } else if (mesh.material) {
      const res = cloneAndTint(mesh.material, mesh.name || '');
      if (res !== mesh.material) {
        restorations.push({
          mesh,
          material: origMat,
          castShadow: origCast,
          receiveShadow: origReceive,
        });
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.material = res;
      }
    }
  });

  return {
    dispose: restoreAll,
  };
}

interface WolfTintPreset {
  scaleMultiplier: number;
  primaryFur?: string;
  secondaryFur?: string;
  noseColor?: string;
  eyeColor: string;
  eyeEmissiveIntensity: number;
  opacity?: number;
  keepOriginalFur?: boolean;
}

const SPECIAL_WOLF_ROLE_PRESETS: Partial<Record<Role, WolfTintPreset>> = {
  ALPHA_WOLF: {
    scaleMultiplier: 1.18,
    primaryFur: '#1e1b24',
    secondaryFur: '#7f1d1d',
    noseColor: '#09090b',
    eyeColor: '#ef4444',
    eyeEmissiveIntensity: 2.6,
  },
  WHITE_WOLF: {
    scaleMultiplier: 1.08,
    primaryFur: '#e2e8f0',
    secondaryFur: '#f8fafc',
    noseColor: '#334155',
    eyeColor: '#38bdf8',
    eyeEmissiveIntensity: 2.4,
  },
  WOLF_CUB: {
    scaleMultiplier: 0.78,
    primaryFur: '#7c4a2d',
    secondaryFur: '#d6b08c',
    noseColor: '#1c1917',
    eyeColor: '#f59e0b',
    eyeEmissiveIntensity: 2.0,
  },
  WOLF_SEER: {
    scaleMultiplier: 1.02,
    primaryFur: '#1e1b4b',
    secondaryFur: '#4c1d95',
    noseColor: '#0f172a',
    eyeColor: '#d946ef',
    eyeEmissiveIntensity: 2.5,
  },
  SHADOW_WOLF: {
    scaleMultiplier: 1.0,
    primaryFur: '#18181b',
    secondaryFur: '#27272a',
    noseColor: '#09090b',
    eyeColor: '#dc2626',
    eyeEmissiveIntensity: 2.4,
    opacity: 0.82,
  },
};

const WOLF_STYLE_PRESETS: Record<WolfStyleId, WolfTintPreset> = {
  timber: {
    scaleMultiplier: 1.0,
    primaryFur: '#475569',
    secondaryFur: '#cbd5e1',
    noseColor: '#1e293b',
    eyeColor: '#ef4444',
    eyeEmissiveIntensity: 2.2,
  },
  crimson: {
    scaleMultiplier: 1.04,
    primaryFur: '#1f161b',
    secondaryFur: '#991b1b',
    noseColor: '#09090b',
    eyeColor: '#f43f5e',
    eyeEmissiveIntensity: 2.4,
  },
  frost: {
    scaleMultiplier: 1.02,
    primaryFur: '#e2e8f0',
    secondaryFur: '#f8fafc',
    noseColor: '#334155',
    eyeColor: '#38bdf8',
    eyeEmissiveIntensity: 2.3,
  },
  husky: {
    scaleMultiplier: 1.0,
    keepOriginalFur: true,
    eyeColor: '#38bdf8',
    eyeEmissiveIntensity: 2.2,
  },
  fox: {
    scaleMultiplier: 0.94,
    keepOriginalFur: true,
    eyeColor: '#f97316',
    eyeEmissiveIntensity: 2.3,
  },
};

function resolveWolfTintPreset(
  wolfStyle: WolfStyleId = 'timber',
  roleOverride?: Role | null
): WolfTintPreset {
  if (roleOverride && SPECIAL_WOLF_ROLE_PRESETS[roleOverride]) {
    return SPECIAL_WOLF_ROLE_PRESETS[roleOverride]!;
  }
  return WOLF_STYLE_PRESETS[wolfStyle] ?? WOLF_STYLE_PRESETS.timber;
}

export function resolveWolfModelPath(
  wolfStyle: WolfStyleId = 'timber',
  roleOverride?: Role | null
): string {
  if (roleOverride && SPECIAL_WOLF_ROLE_PRESETS[roleOverride]) {
    return MODEL_PATHS.wolf;
  }
  if (wolfStyle === 'husky') return MODEL_PATHS.husky;
  if (wolfStyle === 'fox') return MODEL_PATHS.fox;
  return MODEL_PATHS.wolf;
}

export function getWolfScaleMultiplier(
  wolfStyle: WolfStyleId = 'timber',
  roleOverride?: Role | null
): number {
  return resolveWolfTintPreset(wolfStyle, roleOverride).scaleMultiplier;
}

export interface WolfMaterialTintOptions {
  wolfStyle?: WolfStyleId;
  roleOverride?: Role | null;
  isGhost?: boolean;
  ghostMaterial?: THREE.Material | null;
}

/**
 * Applies werewolf pack fur, eye-glow, translucency, or ghost overrides to a
 * cloned wolf/husky/fox GLB. Clones only modified materials and returns a clean
 * `dispose()` callback + role/style `scaleMultiplier`.
 */
export function applyWolfMaterialTint(
  root: THREE.Object3D,
  options: WolfMaterialTintOptions
): { dispose: () => void; scaleMultiplier: number } {
  const {
    wolfStyle = 'timber',
    roleOverride = null,
    isGhost = false,
    ghostMaterial,
  } = options;

  const preset = resolveWolfTintPreset(wolfStyle, roleOverride);
  const clonedMaterials: THREE.Material[] = [];
  const restorations: Array<{
    mesh: THREE.Mesh;
    material: THREE.Material | THREE.Material[];
    castShadow: boolean;
    receiveShadow: boolean;
  }> = [];

  const restoreAll = () => {
    for (const entry of restorations) {
      entry.mesh.material = entry.material;
      entry.mesh.castShadow = entry.castShadow;
      entry.mesh.receiveShadow = entry.receiveShadow;
    }
    restorations.length = 0;
    for (const mat of clonedMaterials) {
      mat.dispose();
    }
    clonedMaterials.length = 0;
  };

  if (isGhost) {
    const ghostMat = ghostMaterial ?? getSharedFallbackGhostMaterial();
    root.traverse((obj) => {
      if (!(obj as THREE.Mesh).isMesh) return;
      const mesh = obj as THREE.Mesh;
      restorations.push({
        mesh,
        material: mesh.material,
        castShadow: mesh.castShadow,
        receiveShadow: mesh.receiveShadow,
      });
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      if (Array.isArray(mesh.material)) {
        mesh.material = mesh.material.map(() => ghostMat);
      } else {
        mesh.material = ghostMat;
      }
    });
    return {
      scaleMultiplier: preset.scaleMultiplier,
      dispose: restoreAll,
    };
  }

  const cloneAndTintWolfMat = (mat: THREE.Material): THREE.Material => {
    const lower = (mat.name || '').trim().toLowerCase();

    // Eyes matching: wolf.glb ('Eyes_Black'), fox.glb ('Eyes'), husky.glb ('Material.002')
    const isEye =
      lower === 'eyes_black' ||
      lower === 'eyes' ||
      lower.includes('eye') ||
      lower === 'material.002';

    const isNose =
      lower === 'nose' ||
      lower.includes('nose') ||
      lower === 'material.006' ||
      (wolfStyle === 'fox' && lower === 'black');

    const isSecondaryFur =
      lower === 'main_light' ||
      lower.includes('light') ||
      lower.includes('belly') ||
      lower === 'material.001';

    const isPrimaryFur =
      lower === 'main' ||
      lower === 'material' ||
      lower.includes('fur') ||
      lower.includes('body');

    if (isEye) {
      const cloned = mat.clone();
      setStandardMaterialColor(cloned, preset.eyeColor);
      if (cloned instanceof THREE.MeshStandardMaterial) {
        cloned.emissive.set(preset.eyeColor);
        cloned.emissiveIntensity = preset.eyeEmissiveIntensity;
        cloned.roughness = 0.18;
        cloned.toneMapped = false;
      }
      cloned.needsUpdate = true;
      clonedMaterials.push(cloned);
      return cloned;
    }

    if (preset.keepOriginalFur && preset.opacity === undefined) {
      return mat;
    }

    let nextColor: string | null = null;
    if (isNose && preset.noseColor) {
      nextColor = preset.noseColor;
    } else if (isSecondaryFur && preset.secondaryFur) {
      nextColor = preset.secondaryFur;
    } else if (isPrimaryFur && preset.primaryFur) {
      nextColor = preset.primaryFur;
    } else if (
      !preset.keepOriginalFur &&
      lower.startsWith('material') &&
      preset.primaryFur
    ) {
      nextColor = preset.primaryFur;
    }

    if (!nextColor && preset.opacity === undefined) {
      return mat;
    }

    const cloned = mat.clone();
    if (nextColor) {
      setStandardMaterialColor(cloned, nextColor);
    }
    if (preset.opacity !== undefined) {
      cloned.transparent = true;
      cloned.opacity = preset.opacity;
      cloned.depthWrite = false;
    }
    cloned.needsUpdate = true;
    clonedMaterials.push(cloned);
    return cloned;
  };

  root.traverse((obj) => {
    if (!(obj as THREE.Mesh).isMesh) return;
    const mesh = obj as THREE.Mesh;
    const origMat = mesh.material;
    const origCast = mesh.castShadow;
    const origReceive = mesh.receiveShadow;

    if (Array.isArray(mesh.material)) {
      let changed = false;
      const next = mesh.material.map((m) => {
        const res = cloneAndTintWolfMat(m);
        if (res !== m) changed = true;
        return res;
      });
      if (changed) {
        restorations.push({
          mesh,
          material: origMat,
          castShadow: origCast,
          receiveShadow: origReceive,
        });
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.material = next;
      }
    } else if (mesh.material) {
      const res = cloneAndTintWolfMat(mesh.material);
      if (res !== mesh.material) {
        restorations.push({
          mesh,
          material: origMat,
          castShadow: origCast,
          receiveShadow: origReceive,
        });
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.material = res;
      }
    }
  });

  return {
    scaleMultiplier: preset.scaleMultiplier,
    dispose: restoreAll,
  };
}

/**
 * Finds the best matching AnimationClip from a GLB's animations list by trying
 * exact names first, then case-insensitive substring matches.
 */
export function findAnimationClip(
  clips: THREE.AnimationClip[],
  preferredNames: string[]
): THREE.AnimationClip | null {
  if (!clips || clips.length === 0) return null;

  for (const name of preferredNames) {
    const exact = clips.find((c) => c.name === name);
    if (exact) return exact;
  }

  for (const name of preferredNames) {
    const target = name.toLowerCase();
    const partial = clips.find((c) => c.name.toLowerCase() === target);
    if (partial) return partial;
  }

  for (const name of preferredNames) {
    const target = name.toLowerCase();
    const contains = clips.find((c) => c.name.toLowerCase().includes(target));
    if (contains) return contains;
  }

  return null;
}
