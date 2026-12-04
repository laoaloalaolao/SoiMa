import { useEffect, useLayoutEffect, useState } from 'react';
import * as THREE from 'three';

export interface SceneGeometries {
  // Log seat
  seatLog: THREE.CylinderGeometry;
  seatLogCap: THREE.CylinderGeometry;

  // Articulated body
  hips: THREE.BoxGeometry;
  thigh: THREE.BoxGeometry;
  shin: THREE.BoxGeometry;
  bootCuff: THREE.BoxGeometry;
  bootFoot: THREE.BoxGeometry;
  bootSole: THREE.BoxGeometry;
  torso: THREE.CylinderGeometry;
  belt: THREE.CylinderGeometry;
  beltBuckle: THREE.BoxGeometry;
  scarfCollar: THREE.TorusGeometry;
  scarfTail: THREE.BoxGeometry;
  neck: THREE.CylinderGeometry;
  upperArm: THREE.BoxGeometry;
  forearm: THREE.BoxGeometry;
  hand: THREE.IcosahedronGeometry;
  head: THREE.BoxGeometry;
  headPreview: THREE.DodecahedronGeometry;
  eyeSclera: THREE.BoxGeometry;
  eyePupil: THREE.BoxGeometry;
  eyebrow: THREE.BoxGeometry;
  nose: THREE.BoxGeometry;

  // Hats (all 6 styles)
  beanieBrim: THREE.CylinderGeometry;
  beanieDome: THREE.SphereGeometry;
  beaniePom: THREE.IcosahedronGeometry;

  witchBrim: THREE.CylinderGeometry;
  witchBand: THREE.CylinderGeometry;
  witchCone: THREE.ConeGeometry;

  strawBrim: THREE.CylinderGeometry;
  strawBand: THREE.CylinderGeometry;
  strawCrown: THREE.CylinderGeometry;

  crownBand: THREE.CylinderGeometry;
  crownSpike: THREE.ConeGeometry;
  crownGem: THREE.OctahedronGeometry;

  bandanaWrap: THREE.BoxGeometry;
  bandanaTop: THREE.BoxGeometry;
  bandanaKnot: THREE.IcosahedronGeometry;
  bandanaTail: THREE.BoxGeometry;

  hairTop: THREE.BoxGeometry;
  hairBack: THREE.BoxGeometry;
  hairBangs: THREE.BoxGeometry;

  // Role & status visuals
  wolfEarOuter: THREE.ConeGeometry;
  wolfEarInner: THREE.ConeGeometry;
  mayorSash: THREE.BoxGeometry;
  mayorBadge: THREE.OctahedronGeometry;
  padlockTape: THREE.BoxGeometry;
  padlockBody: THREE.BoxGeometry;
  padlockShackle: THREE.TorusGeometry;

  // Rings & indicators
  groundRing: THREE.RingGeometry;
  speakingPulseRing: THREE.RingGeometry;
  auraRing: THREE.RingGeometry;
  dousedDrop: THREE.ConeGeometry;
  dousedDropBase: THREE.SphereGeometry;
  spiritWisp: THREE.OctahedronGeometry;

  // Tombstone (dead players)
  tombstoneBase: THREE.BoxGeometry;
  tombstoneSlab: THREE.BoxGeometry;
  tombstoneCap: THREE.CylinderGeometry;
  tombstoneCrossV: THREE.BoxGeometry;
  tombstoneCrossH: THREE.BoxGeometry;
}

export interface SceneMaterials {
  seatLog: THREE.MeshStandardMaterial;
  seatLogCap: THREE.MeshStandardMaterial;
  pants: THREE.MeshStandardMaterial;
  pantsDark: THREE.MeshStandardMaterial;
  bootLeather: THREE.MeshStandardMaterial;
  bootCuff: THREE.MeshStandardMaterial;
  bootSole: THREE.MeshStandardMaterial;
  belt: THREE.MeshStandardMaterial;
  beltBuckle: THREE.MeshStandardMaterial;
  skin: THREE.MeshStandardMaterial;
  nose: THREE.MeshStandardMaterial;
  hair: THREE.MeshStandardMaterial;
  eyeSclera: THREE.MeshStandardMaterial;
  eyePupil: THREE.MeshStandardMaterial;
  eyebrow: THREE.MeshStandardMaterial;
  wolfEye: THREE.MeshStandardMaterial;
  wolfEarOuter: THREE.MeshStandardMaterial;
  wolfEarInner: THREE.MeshStandardMaterial;
  goldMetal: THREE.MeshStandardMaterial;
  witchBand: THREE.MeshStandardMaterial;
  strawBand: THREE.MeshStandardMaterial;
  mayorSash: THREE.MeshStandardMaterial;
  mayorBadge: THREE.MeshStandardMaterial;
  padlockTape: THREE.MeshStandardMaterial;
  padlockBody: THREE.MeshStandardMaterial;
  padlockShackle: THREE.MeshStandardMaterial;
  ghost: THREE.MeshStandardMaterial;
  tombstoneStone: THREE.MeshStandardMaterial;
  tombstoneDark: THREE.MeshStandardMaterial;
  tombstoneEngrave: THREE.MeshStandardMaterial;
  spiritWisp: THREE.MeshStandardMaterial;
  dousedFlame: THREE.MeshStandardMaterial;
  charmedAura: THREE.MeshBasicMaterial;
  dousedAura: THREE.MeshBasicMaterial;
}

export interface SceneAssets {
  geometries: SceneGeometries;
  materials: SceneMaterials;
}

let activeAssets: SceneAssets | null = null;
let assetsRefCount = 0;

interface CachedColorMaterial {
  material: THREE.MeshStandardMaterial;
  refs: number;
}

const colorMaterialCache = new Map<string, CachedColorMaterial>();

function createSceneAssets(): SceneAssets {
  const geometries: SceneGeometries = {
    seatLog: new THREE.CylinderGeometry(0.28, 0.3, 1.36, 9),
    seatLogCap: new THREE.CylinderGeometry(0.245, 0.245, 0.025, 9),

    hips: new THREE.BoxGeometry(0.5, 0.18, 0.36),
    thigh: new THREE.BoxGeometry(0.17, 0.17, 0.42),
    shin: new THREE.BoxGeometry(0.15, 0.34, 0.15),
    bootCuff: new THREE.BoxGeometry(0.18, 0.075, 0.18),
    bootFoot: new THREE.BoxGeometry(0.175, 0.15, 0.27),
    bootSole: new THREE.BoxGeometry(0.185, 0.035, 0.29),
    torso: new THREE.CylinderGeometry(0.23, 0.3, 0.66, 7),
    belt: new THREE.CylinderGeometry(0.295, 0.305, 0.085, 7),
    beltBuckle: new THREE.BoxGeometry(0.11, 0.095, 0.045),
    scarfCollar: new THREE.TorusGeometry(0.165, 0.055, 6, 12),
    scarfTail: new THREE.BoxGeometry(0.11, 0.24, 0.04),
    neck: new THREE.CylinderGeometry(0.095, 0.115, 0.11, 7),
    upperArm: new THREE.BoxGeometry(0.13, 0.33, 0.13),
    forearm: new THREE.BoxGeometry(0.115, 0.36, 0.115),
    hand: new THREE.IcosahedronGeometry(0.068, 0),
    head: new THREE.BoxGeometry(0.42, 0.42, 0.42),
    headPreview: new THREE.DodecahedronGeometry(0.32, 1),
    eyeSclera: new THREE.BoxGeometry(0.076, 0.076, 0.018),
    eyePupil: new THREE.BoxGeometry(0.044, 0.056, 0.022),
    eyebrow: new THREE.BoxGeometry(0.095, 0.024, 0.024),
    nose: new THREE.BoxGeometry(0.052, 0.052, 0.042),

    beanieBrim: new THREE.CylinderGeometry(0.265, 0.275, 0.12, 8),
    beanieDome: new THREE.SphereGeometry(0.255, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.55),
    beaniePom: new THREE.IcosahedronGeometry(0.08, 1),

    witchBrim: new THREE.CylinderGeometry(0.48, 0.5, 0.045, 10),
    witchBand: new THREE.CylinderGeometry(0.23, 0.25, 0.065, 9),
    witchCone: new THREE.ConeGeometry(0.24, 0.62, 8),

    strawBrim: new THREE.CylinderGeometry(0.5, 0.52, 0.04, 12),
    strawBand: new THREE.CylinderGeometry(0.248, 0.255, 0.055, 10),
    strawCrown: new THREE.CylinderGeometry(0.225, 0.245, 0.17, 10),

    crownBand: new THREE.CylinderGeometry(0.25, 0.24, 0.11, 8),
    crownSpike: new THREE.ConeGeometry(0.065, 0.14, 4),
    crownGem: new THREE.OctahedronGeometry(0.045, 0),

    bandanaWrap: new THREE.BoxGeometry(0.455, 0.11, 0.455),
    bandanaTop: new THREE.BoxGeometry(0.43, 0.06, 0.43),
    bandanaKnot: new THREE.IcosahedronGeometry(0.058, 0),
    bandanaTail: new THREE.BoxGeometry(0.045, 0.18, 0.025),

    hairTop: new THREE.BoxGeometry(0.45, 0.1, 0.44),
    hairBack: new THREE.BoxGeometry(0.44, 0.28, 0.08),
    hairBangs: new THREE.BoxGeometry(0.24, 0.07, 0.06),

    wolfEarOuter: new THREE.ConeGeometry(0.09, 0.22, 4),
    wolfEarInner: new THREE.ConeGeometry(0.05, 0.14, 4),
    mayorSash: new THREE.BoxGeometry(0.62, 0.095, 0.56),
    mayorBadge: new THREE.OctahedronGeometry(0.07, 0),
    padlockTape: new THREE.BoxGeometry(0.28, 0.045, 0.02),
    padlockBody: new THREE.BoxGeometry(0.13, 0.11, 0.05),
    padlockShackle: new THREE.TorusGeometry(0.045, 0.014, 6, 12, Math.PI),

    groundRing: new THREE.RingGeometry(0.78, 0.98, 28),
    speakingPulseRing: new THREE.RingGeometry(0.62, 0.74, 28),
    auraRing: new THREE.RingGeometry(0.98, 1.12, 28),
    dousedDrop: new THREE.ConeGeometry(0.065, 0.14, 6),
    dousedDropBase: new THREE.SphereGeometry(0.065, 6, 6),
    spiritWisp: new THREE.OctahedronGeometry(0.065, 0),

    tombstoneBase: new THREE.BoxGeometry(0.76, 0.14, 0.44),
    tombstoneSlab: new THREE.BoxGeometry(0.56, 0.62, 0.18),
    tombstoneCap: new THREE.CylinderGeometry(0.28, 0.28, 0.18, 10, 1, false, 0, Math.PI),
    tombstoneCrossV: new THREE.BoxGeometry(0.08, 0.34, 0.04),
    tombstoneCrossH: new THREE.BoxGeometry(0.24, 0.08, 0.04),
  };

  const materials: SceneMaterials = {
    seatLog: new THREE.MeshStandardMaterial({ color: '#5c3a21', roughness: 0.94, flatShading: true }),
    seatLogCap: new THREE.MeshStandardMaterial({ color: '#a47148', roughness: 0.88, flatShading: true }),
    pants: new THREE.MeshStandardMaterial({ color: '#2c3e50', roughness: 0.85, flatShading: true }),
    pantsDark: new THREE.MeshStandardMaterial({ color: '#243342', roughness: 0.86, flatShading: true }),
    bootLeather: new THREE.MeshStandardMaterial({ color: '#29201b', roughness: 0.88, flatShading: true }),
    bootCuff: new THREE.MeshStandardMaterial({ color: '#574134', roughness: 0.9, flatShading: true }),
    bootSole: new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.95, flatShading: true }),
    belt: new THREE.MeshStandardMaterial({ color: '#3b2f2f', roughness: 0.9, flatShading: true }),
    beltBuckle: new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.28, metalness: 0.72, flatShading: true }),
    skin: new THREE.MeshStandardMaterial({ color: '#f5cba7', roughness: 0.78, flatShading: true }),
    nose: new THREE.MeshStandardMaterial({ color: '#e8b48a', roughness: 0.8, flatShading: true }),
    hair: new THREE.MeshStandardMaterial({ color: '#3b2518', roughness: 0.9, flatShading: true }),
    eyeSclera: new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.35, flatShading: true }),
    eyePupil: new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.3, flatShading: true }),
    eyebrow: new THREE.MeshStandardMaterial({ color: '#2d1b12', roughness: 0.85, flatShading: true }),
    wolfEye: new THREE.MeshStandardMaterial({
      color: '#ef4444',
      emissive: '#dc2626',
      emissiveIntensity: 2.2,
      roughness: 0.2,
      flatShading: true,
      toneMapped: false,
    }),
    wolfEarOuter: new THREE.MeshStandardMaterial({ color: '#451a1a', roughness: 0.85, flatShading: true }),
    wolfEarInner: new THREE.MeshStandardMaterial({ color: '#fca5a5', roughness: 0.8, flatShading: true }),
    goldMetal: new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.28, metalness: 0.65, flatShading: true }),
    witchBand: new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.5, metalness: 0.2, flatShading: true }),
    strawBand: new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.75, flatShading: true }),
    mayorSash: new THREE.MeshStandardMaterial({
      color: '#facc15',
      emissive: '#b45309',
      emissiveIntensity: 0.35,
      roughness: 0.4,
      metalness: 0.35,
      flatShading: true,
    }),
    mayorBadge: new THREE.MeshStandardMaterial({
      color: '#fef08a',
      emissive: '#f59e0b',
      emissiveIntensity: 0.8,
      roughness: 0.2,
      metalness: 0.75,
      flatShading: true,
    }),
    padlockTape: new THREE.MeshStandardMaterial({
      color: '#facc15',
      emissive: '#ca8a04',
      emissiveIntensity: 0.6,
      flatShading: true,
    }),
    padlockBody: new THREE.MeshStandardMaterial({
      color: '#14b8a6',
      emissive: '#0d9488',
      emissiveIntensity: 0.7,
      metalness: 0.4,
      roughness: 0.3,
    }),
    padlockShackle: new THREE.MeshStandardMaterial({
      color: '#e2e8f0',
      metalness: 0.7,
      roughness: 0.25,
    }),
    ghost: new THREE.MeshStandardMaterial({
      color: '#7dd3fc',
      emissive: '#38bdf8',
      emissiveIntensity: 0.55,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
      flatShading: true,
      roughness: 0.25,
      metalness: 0.1,
    }),
    tombstoneStone: new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.94, flatShading: true }),
    tombstoneDark: new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.96, flatShading: true }),
    tombstoneEngrave: new THREE.MeshStandardMaterial({
      color: '#cbd5e1',
      emissive: '#38bdf8',
      emissiveIntensity: 0.25,
      roughness: 0.7,
      flatShading: true,
    }),
    spiritWisp: new THREE.MeshStandardMaterial({
      color: '#bae6fd',
      emissive: '#38bdf8',
      emissiveIntensity: 1.8,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
      flatShading: true,
      toneMapped: false,
    }),
    dousedFlame: new THREE.MeshStandardMaterial({
      color: '#fb923c',
      emissive: '#f97316',
      emissiveIntensity: 1.8,
      roughness: 0.25,
      flatShading: true,
      toneMapped: false,
    }),
    charmedAura: new THREE.MeshBasicMaterial({
      color: '#d946ef',
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
    dousedAura: new THREE.MeshBasicMaterial({
      color: '#f97316',
      transparent: true,
      opacity: 0.75,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  };

  return { geometries, materials };
}

function disposeSceneAssets(assets: SceneAssets): void {
  Object.values(assets.geometries).forEach((geo) => geo.dispose());
  Object.values(assets.materials).forEach((mat) => mat.dispose());
}

/**
 * Acquires the shared 3D geometry & material pool with reference counting.
 * Guarantees shared WebGL resources are created lazily and only disposed when
 * every active consumer releases them (safe across React StrictMode & playAgain).
 */
export function acquireSceneAssets(): SceneAssets {
  if (!activeAssets) {
    activeAssets = createSceneAssets();
  }
  assetsRefCount += 1;
  return activeAssets;
}

/**
 * Releases a reference to the shared 3D pool, disposing GPU resources only when
 * `refCount === 0`.
 */
export function releaseSceneAssets(): void {
  if (assetsRefCount <= 0) {
    assetsRefCount = 0;
    return;
  }
  assetsRefCount -= 1;
  if (assetsRefCount === 0 && activeAssets) {
    disposeSceneAssets(activeAssets);
    activeAssets = null;
  }
}

export function getSceneAssetsRefCount(): number {
  return assetsRefCount;
}

function makeColorKey(color: string, roughness: number, metalness: number): string {
  return `${color.toLowerCase()}|${roughness.toFixed(2)}|${metalness.toFixed(2)}`;
}

export function acquireColorMaterial(
  color: string,
  roughness = 0.82,
  metalness = 0.05
): THREE.MeshStandardMaterial {
  const key = makeColorKey(color, roughness, metalness);
  const existing = colorMaterialCache.get(key);
  if (existing) {
    existing.refs += 1;
    return existing.material;
  }
  const material = new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    flatShading: true,
  });
  colorMaterialCache.set(key, { material, refs: 1 });
  return material;
}

export function releaseColorMaterial(
  color: string,
  roughness = 0.82,
  metalness = 0.05
): void {
  const key = makeColorKey(color, roughness, metalness);
  const existing = colorMaterialCache.get(key);
  if (!existing) return;
  existing.refs -= 1;
  if (existing.refs <= 0) {
    existing.material.dispose();
    colorMaterialCache.delete(key);
  }
}

export function useSceneAssets(): SceneAssets | null {
  const [assets, setAssets] = useState<SceneAssets | null>(null);

  useLayoutEffect(() => {
    const acquired = acquireSceneAssets();
    setAssets(acquired);
    return () => {
      releaseSceneAssets();
    };
  }, []);

  return assets;
}

export function useSharedColorMaterial(
  color: string,
  roughness = 0.82,
  metalness = 0.05
): THREE.MeshStandardMaterial | null {
  const [material, setMaterial] = useState<THREE.MeshStandardMaterial | null>(null);

  useLayoutEffect(() => {
    const mat = acquireColorMaterial(color, roughness, metalness);
    setMaterial(mat);
    return () => {
      releaseColorMaterial(color, roughness, metalness);
    };
  }, [color, roughness, metalness]);

  return material;
}

/**
 * Returns a slightly darker or complementary scarf hex derived from shirt color.
 */
export function deriveScarfColor(shirtHex: string): string {
  const c = new THREE.Color();
  try {
    c.set(shirtHex);
    const hsl = { h: 0, s: 0, l: 0 };
    c.getHSL(hsl);
    const nextH = (hsl.h + 0.08) % 1;
    const nextS = Math.min(0.95, Math.max(0.35, hsl.s * 0.9));
    const nextL = hsl.l > 0.55 ? hsl.l - 0.22 : Math.min(0.75, hsl.l + 0.18);
    c.setHSL(nextH, nextS, nextL);
    return `#${c.getHexString()}`;
  } catch {
    return '#b45309';
  }
}

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return false;
    }
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReduced(mq.matches);
    onChange();
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', onChange);
      return () => mq.removeEventListener('change', onChange);
    }
    mq.addListener(onChange);
    return () => mq.removeListener(onChange);
  }, []);

  return reduced;
}

export function useDocumentHidden(): boolean {
  const [hidden, setHidden] = useState<boolean>(() =>
    typeof document !== 'undefined' ? Boolean(document.hidden) : false
  );

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onVisibilityChange = () => setHidden(Boolean(document.hidden));
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, []);

  return hidden;
}
