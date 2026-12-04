import { useLayoutEffect, useState } from 'react';
import * as THREE from 'three';
import type { CharacterFormIndex, CharacterSkinId } from '../../../types/game';
import { createRigGeometryAtlas, RigGeometryAtlas } from './anatomyGeometry';
import {
  getRigCategory,
  getSkinBaseColor,
  paintSeamlessFaceTexture,
  paintSkirtTexture,
  paintTorsoTexture,
  paintZafkielClockTexture,
  RigCategory,
} from './faceAndOutfitPainter';
import {
  createAnimeToonMat,
  createHeroicPbrMat,
  createInkOutlineMat,
} from './toonShaders';

export interface CharacterMaterialPack {
  category: RigCategory;
  faceTex: THREE.CanvasTexture | null;
  torsoTex: THREE.CanvasTexture | null;
  skirtTex: THREE.CanvasTexture | null;
  headMat: THREE.Material;
  blinkLidMat: THREE.Material;
  torsoMat: THREE.Material;
  skirtMat: THREE.Material;
  armMat: THREE.Material;
  forearmMat: THREE.Material;
  handMat: THREE.Material;
  legMat: THREE.Material;
  bootMat: THREE.Material;
  hairMat: THREE.Material;
}

export interface ThreeRigSharedStore {
  geometries: RigGeometryAtlas;
  outlineMat: THREE.MeshBasicMaterial;
  whiteToon: THREE.MeshToonMaterial;
  blackToon: THREE.MeshToonMaterial;
  crimsonToon: THREE.MeshToonMaterial;
  orangeToon: THREE.MeshToonMaterial;
  goldMetal: THREE.MeshStandardMaterial;
  steelMetal: THREE.MeshStandardMaterial;
  roseOuter: THREE.MeshToonMaterial;
  roseInner: THREE.MeshToonMaterial;
  penguinNavy: THREE.MeshToonMaterial;
  penguinYellow: THREE.MeshToonMaterial;
  astolfoWhite: THREE.MeshToonMaterial;
  astolfoGreenBow: THREE.MeshToonMaterial;
  astolfoCrimson: THREE.MeshToonMaterial;
  daggerKasaka: THREE.MeshStandardMaterial;
  daggerKnight: THREE.MeshStandardMaterial;
  batarangMat: THREE.MeshStandardMaterial;
  zafkielTex: THREE.CanvasTexture | null;
  zafkielHaloMat: THREE.MeshBasicMaterial;
  leekWhite: THREE.MeshToonMaterial;
  leekGreen: THREE.MeshToonMaterial;
  packs: Map<string, CharacterMaterialPack>;
}

const HAIR_COLORS: Partial<Record<CharacterSkinId, string>> = {
  kurumi_tokisaki: '#14111a',
  rimuru_tempest: '#7dd3fc',
  astolfo: '#f497b6',
  nezuko_kamado: '#171219',
  rem: '#60a5fa',
  zero_two: '#f9a8d4',
  hatsune_miku: '#22d3ee',
  megumin: '#451a03',
  saber_artoria: '#facc15',
  makima: '#ea580c',
  raiden_shogun: '#581c87',
  yor_forger: '#14111a',
  frieren: '#e2e8f0',
  asuna_yuuki: '#c2783e',
  hu_tao: '#3f1d0d',
  piccolo: '#22c55e',
  uchiha: '#14141c',
  sung_jin_woo: '#11131c',
  gohan: '#cbd5e1',
  batman: '#11131a',
  gojo: '#f8fafc',
  jotaro: '#131c36',
  aizen: '#5c3a21',
  none: '#3b2518',
};

const ARM_COLORS: Partial<Record<CharacterSkinId, string>> = {
  piccolo: '#22c55e',
  uchiha: '#14141c',
  sung_jin_woo: '#11131c',
  gohan: '#3b1d6e',
  batman: '#1e293b',
  gojo: '#172038',
  jotaro: '#131c36',
  aizen: '#f8fafc',
  rimuru_tempest: '#1f305c',
  zero_two: '#dc2626',
  megumin: '#b91c1c',
  saber_artoria: '#e2e8f0',
  raiden_shogun: '#6d28d9',
  frieren: '#f8fafc',
  asuna_yuuki: '#f8fafc',
  hu_tao: '#291a14',
};

function buildMaterialPack(
  skin: CharacterSkinId,
  form: CharacterFormIndex,
  skinColor: string,
  shirtColor: string
): CharacterMaterialPack {
  const category = getRigCategory(skin);
  const baseSkin = getSkinBaseColor(skin, skinColor);
  const faceTex = paintSeamlessFaceTexture(skin, form, baseSkin);
  const torsoTex = paintTorsoTexture(skin, form, shirtColor);
  const skirtTex = category === 'chibi_female' ? paintSkirtTexture(skin, form) : null;

  const isToon = category === 'chibi_female';
  const makeMat = (color: string, map?: THREE.Texture | null, side: THREE.Side = THREE.FrontSide) =>
    isToon
      ? createAnimeToonMat({ color, map, side })
      : createHeroicPbrMat({ color, map, side, flatShading: category === 'heroic_male' });

  const armCol =
    skin === 'none'
      ? shirtColor
      : skin === 'yor_forger'
        ? baseSkin
        : ARM_COLORS[skin] ?? '#16141e';

  const forearmCol =
    (skin === 'kurumi_tokisaki' && form === 1) || skin === 'yor_forger'
      ? baseSkin
      : skin === 'astolfo'
        ? '#f8fafc'
        : armCol;

  const legCol =
    skin === 'piccolo' || skin === 'gohan'
      ? '#3b1d6e'
      : skin === 'aizen'
        ? '#f8fafc'
        : skin === 'none'
          ? '#2c3e50'
          : '#16141e';

  const bootCol =
    skin === 'rimuru_tempest' && form === 1
      ? '#facc15'
      : skin === 'zero_two' || skin === 'asuna_yuuki'
        ? '#f8fafc'
        : skin === 'piccolo' || skin === 'frieren'
          ? '#78350f'
          : '#11131a';

  return {
    category,
    faceTex,
    torsoTex,
    skirtTex,
    headMat: makeMat('#ffffff', faceTex),
    blinkLidMat: makeMat(baseSkin),
    torsoMat: makeMat('#ffffff', torsoTex),
    skirtMat: makeMat('#ffffff', skirtTex, THREE.DoubleSide),
    armMat: makeMat(armCol),
    forearmMat: makeMat(forearmCol),
    handMat: makeMat(skin === 'astolfo' || skin === 'batman' ? '#1c1a24' : baseSkin),
    legMat: makeMat(legCol),
    bootMat: makeMat(bootCol),
    hairMat: makeMat(HAIR_COLORS[skin] ?? '#18181b', null, THREE.DoubleSide),
  };
}

function createStore(): ThreeRigSharedStore {
  const zafkielTex = paintZafkielClockTexture();
  return {
    geometries: createRigGeometryAtlas(),
    outlineMat: createInkOutlineMat('#120a18'),
    whiteToon: createAnimeToonMat({ color: '#f8fafc', side: THREE.DoubleSide }),
    blackToon: createAnimeToonMat({ color: '#14111a', side: THREE.DoubleSide }),
    crimsonToon: createAnimeToonMat({ color: '#dc2626', side: THREE.DoubleSide }),
    orangeToon: createAnimeToonMat({ color: '#f97316', side: THREE.DoubleSide }),
    goldMetal: createHeroicPbrMat({ color: '#facc15', roughness: 0.24, metalness: 0.82 }),
    steelMetal: createHeroicPbrMat({ color: '#cbd5e1', roughness: 0.22, metalness: 0.86 }),
    roseOuter: createAnimeToonMat({ color: '#b91c1c', side: THREE.DoubleSide }),
    roseInner: createAnimeToonMat({ color: '#ef4444', side: THREE.DoubleSide }),
    penguinNavy: createAnimeToonMat({ color: '#1f305c', side: THREE.DoubleSide }),
    penguinYellow: createAnimeToonMat({ color: '#facc15' }),
    astolfoWhite: createAnimeToonMat({ color: '#f8fafc', side: THREE.DoubleSide }),
    astolfoGreenBow: createAnimeToonMat({ color: '#1e3a2f' }),
    astolfoCrimson: createAnimeToonMat({ color: '#991b1b' }),
    daggerKasaka: new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#0284c7',
      emissiveIntensity: 1.15,
      roughness: 0.2,
      metalness: 0.8,
      toneMapped: false,
    }),
    daggerKnight: new THREE.MeshStandardMaterial({
      color: '#f43f5e',
      emissive: '#be123c',
      emissiveIntensity: 1.15,
      roughness: 0.2,
      metalness: 0.8,
      toneMapped: false,
    }),
    batarangMat: createHeroicPbrMat({ color: '#1e293b', roughness: 0.28, metalness: 0.88 }),
    zafkielTex,
    zafkielHaloMat: new THREE.MeshBasicMaterial({
      map: zafkielTex ?? undefined,
      color: '#fde68a',
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    }),
    leekWhite: createAnimeToonMat({ color: '#f8fafc' }),
    leekGreen: createAnimeToonMat({ color: '#22c55e' }),
    packs: new Map(),
  };
}

let activeStore: ThreeRigSharedStore | null = null;
let storeRefCount = 0;

function acquireStore(): ThreeRigSharedStore {
  if (!activeStore) activeStore = createStore();
  storeRefCount += 1;
  return activeStore;
}

function releaseStore(): void {
  storeRefCount = Math.max(0, storeRefCount - 1);
  if (storeRefCount === 0 && activeStore) {
    Object.values(activeStore.geometries).forEach((g) => g.dispose());
    activeStore.outlineMat.dispose();
    activeStore.whiteToon.dispose();
    activeStore.blackToon.dispose();
    activeStore.crimsonToon.dispose();
    activeStore.orangeToon.dispose();
    activeStore.goldMetal.dispose();
    activeStore.steelMetal.dispose();
    activeStore.roseOuter.dispose();
    activeStore.roseInner.dispose();
    activeStore.penguinNavy.dispose();
    activeStore.penguinYellow.dispose();
    activeStore.astolfoWhite.dispose();
    activeStore.astolfoGreenBow.dispose();
    activeStore.astolfoCrimson.dispose();
    activeStore.daggerKasaka.dispose();
    activeStore.daggerKnight.dispose();
    activeStore.batarangMat.dispose();
    activeStore.zafkielTex?.dispose();
    activeStore.zafkielHaloMat.dispose();
    activeStore.leekWhite.dispose();
    activeStore.leekGreen.dispose();
    activeStore.packs.forEach((p) => {
      p.faceTex?.dispose();
      p.torsoTex?.dispose();
      p.skirtTex?.dispose();
      p.headMat.dispose();
      p.blinkLidMat.dispose();
      p.torsoMat.dispose();
      p.skirtMat.dispose();
      p.armMat.dispose();
      p.forearmMat.dispose();
      p.handMat.dispose();
      p.legMat.dispose();
      p.bootMat.dispose();
      p.hairMat.dispose();
    });
    activeStore.packs.clear();
    activeStore = null;
  }
}

export interface ThreeRigHookResult {
  store: ThreeRigSharedStore;
  pack: CharacterMaterialPack;
}

export function useThreeRigAssets(
  skin: CharacterSkinId,
  form: CharacterFormIndex,
  skinColor: string,
  shirtColor: string
): ThreeRigHookResult | null {
  const [res, setRes] = useState<ThreeRigHookResult | null>(null);

  useLayoutEffect(() => {
    const store = acquireStore();
    const key =
      skin === 'none'
        ? `none:${skinColor}:${shirtColor}`
        : `${skin}:${form}`;
    let pack = store.packs.get(key);
    if (!pack) {
      pack = buildMaterialPack(skin, form, skinColor, shirtColor);
      store.packs.set(key, pack);
    }
    setRes({ store, pack });
    return () => {
      releaseStore();
    };
  }, [skin, form, skinColor, shirtColor]);

  return res;
}
