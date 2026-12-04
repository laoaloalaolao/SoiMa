import { useLayoutEffect, useState } from 'react';
import * as THREE from 'three';
import type { CharacterSkinId } from '../../types/game';

export type HeroicMaleSkinId =
  | 'piccolo'
  | 'uchiha'
  | 'sung_jin_woo'
  | 'gohan'
  | 'batman'
  | 'gojo'
  | 'jotaro'
  | 'aizen';

export const HEROIC_MALE_SKINS = new Set<CharacterSkinId>([
  'piccolo',
  'uchiha',
  'sung_jin_woo',
  'gohan',
  'batman',
  'gojo',
  'jotaro',
  'aizen',
]);

export function isHeroicMaleSkin(skin: CharacterSkinId): skin is HeroicMaleSkinId {
  return HEROIC_MALE_SKINS.has(skin);
}

export interface HeroicMaleGeometries {
  heroicHead: THREE.BufferGeometry;
  heroicFacePatch: THREE.CylinderGeometry;
  heroicTorso: THREE.LatheGeometry;
  heroicShoulderCap: THREE.DodecahedronGeometry;
  heroicUpperArm: THREE.CylinderGeometry;
  heroicForearm: THREE.CylinderGeometry;
  heroicFist: THREE.BoxGeometry;
  heroicThigh: THREE.CylinderGeometry;
  heroicShin: THREE.CylinderGeometry;
  heroicBoot: THREE.CylinderGeometry;
  heroicBootToe: THREE.BoxGeometry;
  heroicTrenchSkirt: THREE.LatheGeometry;

  // Signature Heroic Weapons
  daggerBlade: THREE.ConeGeometry;
  daggerGuard: THREE.BoxGeometry;
  daggerHilt: THREE.CylinderGeometry;
  katanaBlade: THREE.BoxGeometry;
  katanaGuard: THREE.CylinderGeometry;
  katanaHilt: THREE.CylinderGeometry;
  batarangWing: THREE.BoxGeometry;
}

export interface HeroicMaleSkinPack {
  faceTex: THREE.CanvasTexture | null;
  torsoTex: THREE.CanvasTexture | null;
  skinMat: THREE.MeshStandardMaterial;
  faceMat: THREE.MeshStandardMaterial;
  torsoMat: THREE.MeshStandardMaterial;
  armMat: THREE.MeshStandardMaterial;
  pantsMat: THREE.MeshStandardMaterial;
  bootMat: THREE.MeshStandardMaterial;
  trenchMat?: THREE.MeshStandardMaterial;
}

export interface HeroicMaleBaseAssets {
  geometries: HeroicMaleGeometries;
  daggerKasakaMat: THREE.MeshStandardMaterial;
  daggerKnightMat: THREE.MeshStandardMaterial;
  katanaSteelMat: THREE.MeshStandardMaterial;
  batarangMat: THREE.MeshStandardMaterial;
  packs: Map<HeroicMaleSkinId, HeroicMaleSkinPack>;
}

function createSculptedHeroicHead(): THREE.BufferGeometry {
  // Angular chiseled Valorant/Fortnite-style heroic head (defined jaw & cheekbones, NOT a cube and NOT a chibi ball)
  const geo = new THREE.SphereGeometry(0.215, 14, 12);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    // Elongate vertically slightly and taper jawline cleanly
    y *= 1.12;
    if (y < -0.02) {
      const t = Math.min(1, (-y - 0.02) / 0.22);
      x *= 1 - t * 0.28;
      z *= 1 - t * 0.16;
    }
    // Slight angular flatten on cheeks/sides
    x *= 0.94;
    pos.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function drawTex(
  size: number,
  drawFn: (ctx: CanvasRenderingContext2D, s: number) => void
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  drawFn(ctx, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function drawStoicEye(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  irisCol: string,
  opts?: { sharingan?: boolean; glowWhite?: boolean }
) {
  ctx.save();
  if (opts?.glowWhite) {
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(cx - w, cy);
    ctx.lineTo(cx, cy - h * 0.65);
    ctx.lineTo(cx + w, cy);
    ctx.lineTo(cx, cy + h * 0.55);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    return;
  }

  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.moveTo(cx - w, cy);
  ctx.lineTo(cx - w * 0.3, cy - h);
  ctx.lineTo(cx + w, cy - h * 0.35);
  ctx.lineTo(cx + w * 0.5, cy + h * 0.65);
  ctx.lineTo(cx - w * 0.6, cy + h * 0.65);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = irisCol;
  ctx.beginPath();
  ctx.arc(cx, cy, h * 0.72, 0, Math.PI * 2);
  ctx.fill();

  if (opts?.sharingan) {
    ctx.strokeStyle = '#18181b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, h * 0.48, 0, Math.PI * 2);
    ctx.stroke();
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2;
      ctx.fillStyle = '#18181b';
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * h * 0.46, cy + Math.sin(a) * h * 0.46, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.fillStyle = '#09090b';
  ctx.beginPath();
  ctx.arc(cx, cy, h * 0.28, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(cx - w * 1.05, cy - h * 0.1);
  ctx.lineTo(cx + w * 1.05, cy - h * 0.55);
  ctx.stroke();
  ctx.restore();
}

function buildMalePack(skinId: HeroicMaleSkinId): HeroicMaleSkinPack {
  const skinColors: Record<HeroicMaleSkinId, string> = {
    piccolo: '#22c55e',
    uchiha: '#f4d3bc',
    sung_jin_woo: '#f1d4c2',
    gohan: '#f3cfb4',
    batman: '#e8c4ab',
    gojo: '#f8dfd0',
    jotaro: '#ecc4a5',
    aizen: '#f4d4be',
  };

  const faceTex = drawTex(512, (ctx, s) => {
    const baseSkin = skinColors[skinId];
    ctx.fillStyle = baseSkin;
    ctx.fillRect(0, 0, s, s);

    // Subtle angular cheekbone / nose bridge comic shading
    ctx.fillStyle = 'rgba(0,0,0,0.08)';
    ctx.fillRect(0, 0, s * 0.16, s);
    ctx.fillRect(s * 0.84, 0, s * 0.16, s);

    if (skinId === 'batman') {
      // Matte dark Kevlar Bat-Cowl covering upper 64% of face, exposed chiseled chin
      ctx.fillStyle = '#11131a';
      ctx.fillRect(0, 0, s, s * 0.64);
      ctx.fillStyle = baseSkin;
      ctx.beginPath();
      ctx.moveTo(s * 0.26, s * 0.62);
      ctx.lineTo(s * 0.74, s * 0.62);
      ctx.lineTo(s * 0.68, s);
      ctx.lineTo(s * 0.32, s);
      ctx.closePath();
      ctx.fill();
      drawStoicEye(ctx, s * 0.31, s * 0.46, s * 0.09, s * 0.04, '#ffffff', { glowWhite: true });
      drawStoicEye(ctx, s * 0.69, s * 0.46, s * 0.09, s * 0.04, '#ffffff', { glowWhite: true });
    } else if (skinId === 'gojo') {
      // Sleek jet-black blindfold with subtle cyan Six-Eyes shimmer
      ctx.fillStyle = '#0f1016';
      ctx.fillRect(0, s * 0.34, s, s * 0.24);
      const glow = ctx.createRadialGradient(s * 0.31, s * 0.46, 2, s * 0.31, s * 0.46, 36);
      glow.addColorStop(0, 'rgba(34, 211, 238, 0.42)');
      glow.addColorStop(1, 'rgba(34, 211, 238, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(s * 0.18, s * 0.35, s * 0.26, s * 0.22);
      const glowR = ctx.createRadialGradient(s * 0.69, s * 0.46, 2, s * 0.69, s * 0.46, 36);
      glowR.addColorStop(0, 'rgba(34, 211, 238, 0.42)');
      glowR.addColorStop(1, 'rgba(34, 211, 238, 0)');
      ctx.fillStyle = glowR;
      ctx.fillRect(s * 0.56, s * 0.35, s * 0.26, s * 0.22);
    } else {
      const eyeMap: Record<Exclude<HeroicMaleSkinId, 'batman' | 'gojo'>, { col: string; sharingan?: boolean }> = {
        piccolo: { col: '#18181b' },
        uchiha: { col: '#dc2626', sharingan: true },
        sung_jin_woo: { col: '#38bdf8' },
        gohan: { col: '#ef4444' },
        jotaro: { col: '#14b8a6' },
        aizen: { col: '#92400e' },
      };
      const cfg = eyeMap[skinId];
      drawStoicEye(ctx, s * 0.31, s * 0.46, s * 0.088, s * 0.052, cfg.col, { sharingan: cfg.sharingan });
      drawStoicEye(ctx, s * 0.69, s * 0.46, s * 0.088, s * 0.052, cfg.col, { sharingan: cfg.sharingan });

      // Sharp furrowed heroic eyebrows
      ctx.strokeStyle = skinId === 'gohan' ? '#cbd5e1' : '#111116';
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(s * 0.2, s * 0.34);
      ctx.lineTo(s * 0.42, s * 0.39);
      ctx.moveTo(s * 0.8, s * 0.34);
      ctx.lineTo(s * 0.58, s * 0.39);
      ctx.stroke();

      // JoJo heavy comic shadow ink lines for Jotaro
      if (skinId === 'jotaro') {
        ctx.strokeStyle = '#18181b';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(s * 0.28, s * 0.54);
        ctx.lineTo(s * 0.32, s * 0.7);
        ctx.moveTo(s * 0.72, s * 0.54);
        ctx.lineTo(s * 0.68, s * 0.7);
        ctx.stroke();
      }
    }

    // Chiseled nose shadow & stoic mouth / smirk
    ctx.strokeStyle = 'rgba(20, 15, 15, 0.45)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(s * 0.5, s * 0.46);
    ctx.lineTo(s * 0.48, s * 0.63);
    ctx.lineTo(s * 0.53, s * 0.64);
    ctx.stroke();

    ctx.strokeStyle = '#271a1a';
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    if (skinId === 'aizen' || skinId === 'gojo') {
      // Confident scheming smirk
      ctx.moveTo(s * 0.41, s * 0.77);
      ctx.quadraticCurveTo(s * 0.51, s * 0.79, s * 0.61, s * 0.73);
    } else {
      // Stoic stern line
      ctx.moveTo(s * 0.41, s * 0.77);
      ctx.lineTo(s * 0.59, s * 0.76);
    }
    ctx.stroke();
  });

  const torsoTex = drawTex(512, (ctx, s) => {
    switch (skinId) {
      case 'piccolo':
      case 'gohan':
        ctx.fillStyle = '#3b1d6e';
        ctx.fillRect(0, 0, s, s);
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(0, s * 0.76, s, s * 0.16);
        // Subtle martial arts gi V-fold
        ctx.strokeStyle = '#1e1b4b';
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.moveTo(s * 0.36, 0);
        ctx.lineTo(s * 0.5, s * 0.48);
        ctx.lineTo(s * 0.64, 0);
        ctx.stroke();
        break;
      case 'uchiha':
        ctx.fillStyle = '#14141c';
        ctx.fillRect(0, 0, s, s);
        ctx.fillStyle = '#b91c1c';
        ctx.fillRect(0, 0, s, s * 0.12);
        ctx.fillRect(s * 0.47, s * 0.12, s * 0.06, s * 0.88);
        break;
      case 'sung_jin_woo':
        ctx.fillStyle = '#11131c';
        ctx.fillRect(0, 0, s, s);
        ctx.strokeStyle = '#6366f1';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(s * 0.38, 0);
        ctx.lineTo(s * 0.46, s);
        ctx.moveTo(s * 0.62, 0);
        ctx.lineTo(s * 0.54, s);
        ctx.stroke();
        break;
      case 'batman':
        ctx.fillStyle = '#334155';
        ctx.fillRect(0, 0, s, s);
        // Bold sculpted black Bat-emblem on chest center (u = 0.5)
        ctx.fillStyle = '#09090b';
        ctx.beginPath();
        ctx.moveTo(s * 0.32, s * 0.26);
        ctx.lineTo(s * 0.44, s * 0.32);
        ctx.lineTo(s * 0.5, s * 0.24);
        ctx.lineTo(s * 0.56, s * 0.32);
        ctx.lineTo(s * 0.68, s * 0.26);
        ctx.lineTo(s * 0.6, s * 0.42);
        ctx.lineTo(s * 0.5, s * 0.48);
        ctx.lineTo(s * 0.4, s * 0.42);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#eab308';
        ctx.fillRect(0, s * 0.82, s, s * 0.12);
        break;
      case 'gojo':
        ctx.fillStyle = '#172038';
        ctx.fillRect(0, 0, s, s);
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(s * 0.5, s * 0.22, 16, 0, Math.PI * 2);
        ctx.fill();
        break;
      case 'jotaro':
        ctx.fillStyle = '#131c36';
        ctx.fillRect(0, 0, s, s);
        ctx.fillStyle = '#be185d';
        ctx.fillRect(s * 0.42, 0, s * 0.16, s * 0.48);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(s * 0.46, s * 0.1, s * 0.08, s * 0.12);
        break;
      case 'aizen':
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(0, 0, s, s);
        ctx.fillStyle = '#18181b';
        ctx.fillRect(0, s * 0.72, s, s * 0.18);
        // Glowing Hogyoku chest core
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(s * 0.5, s * 0.34, 24, 0, Math.PI * 2);
        ctx.fill();
        break;
    }
  });

  const palette: Record<HeroicMaleSkinId, { arm: string; pants: string; boot: string; trench?: string }> = {
    piccolo: { arm: '#22c55e', pants: '#3b1d6e', boot: '#78350f' },
    uchiha: { arm: '#14141c', pants: '#18181b', boot: '#09090b', trench: '#14141c' },
    sung_jin_woo: { arm: '#11131c', pants: '#0f172a', boot: '#09090b', trench: '#11131c' },
    gohan: { arm: '#3b1d6e', pants: '#3b1d6e', boot: '#1e1b4b' },
    batman: { arm: '#1e293b', pants: '#334155', boot: '#09090b' },
    gojo: { arm: '#172038', pants: '#172038', boot: '#09090b' },
    jotaro: { arm: '#131c36', pants: '#131c36', boot: '#09090b', trench: '#131c36' },
    aizen: { arm: '#f8fafc', pants: '#f8fafc', boot: '#18181b', trench: '#f8fafc' },
  };
  const pal = palette[skinId];

  return {
    faceTex,
    torsoTex,
    skinMat: new THREE.MeshStandardMaterial({ color: skinColors[skinId], roughness: 0.66, flatShading: true }),
    faceMat: new THREE.MeshStandardMaterial({
      map: faceTex ?? undefined,
      color: '#ffffff',
      roughness: 0.56,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
    torsoMat: new THREE.MeshStandardMaterial({
      map: torsoTex ?? undefined,
      color: '#ffffff',
      roughness: 0.58,
      flatShading: true,
    }),
    armMat: new THREE.MeshStandardMaterial({ color: pal.arm, roughness: 0.62, flatShading: true }),
    pantsMat: new THREE.MeshStandardMaterial({ color: pal.pants, roughness: 0.68, flatShading: true }),
    bootMat: new THREE.MeshStandardMaterial({ color: pal.boot, roughness: 0.5, metalness: 0.25, flatShading: true }),
    ...(pal.trench
      ? {
          trenchMat: new THREE.MeshStandardMaterial({
            color: pal.trench,
            roughness: 0.6,
            flatShading: true,
            side: THREE.DoubleSide,
          }),
        }
      : {}),
  };
}

function createHeroicBase(): HeroicMaleBaseAssets {
  // Broad muscular V-tapered Valorant/Fortnite Heroic Torso
  const torsoPts = [
    new THREE.Vector2(0.21, 0.0),
    new THREE.Vector2(0.175, 0.16),
    new THREE.Vector2(0.21, 0.34),
    new THREE.Vector2(0.28, 0.52),
    new THREE.Vector2(0.295, 0.64),
    new THREE.Vector2(0.14, 0.72),
  ];
  const trenchPts = [
    new THREE.Vector2(0.4, -0.46),
    new THREE.Vector2(0.35, -0.22),
    new THREE.Vector2(0.24, 0.02),
    new THREE.Vector2(0.21, 0.12),
  ];

  return {
    geometries: {
      heroicHead: createSculptedHeroicHead(),
      heroicFacePatch: new THREE.CylinderGeometry(
        0.216,
        0.194,
        0.3,
        20,
        1,
        true,
        -Math.PI * 0.4,
        Math.PI * 0.8
      ),
      heroicTorso: new THREE.LatheGeometry(torsoPts, 10),
      heroicShoulderCap: new THREE.DodecahedronGeometry(0.115, 0),
      heroicUpperArm: new THREE.CylinderGeometry(0.084, 0.068, 0.34, 8),
      heroicForearm: new THREE.CylinderGeometry(0.068, 0.054, 0.34, 8),
      heroicFist: new THREE.BoxGeometry(0.095, 0.105, 0.105),
      heroicThigh: new THREE.CylinderGeometry(0.1, 0.082, 0.38, 8),
      heroicShin: new THREE.CylinderGeometry(0.078, 0.062, 0.36, 8),
      heroicBoot: new THREE.CylinderGeometry(0.082, 0.074, 0.24, 8),
      heroicBootToe: new THREE.BoxGeometry(0.15, 0.11, 0.26),
      heroicTrenchSkirt: new THREE.LatheGeometry(trenchPts, 10),

      daggerBlade: new THREE.ConeGeometry(0.036, 0.38, 4),
      daggerGuard: new THREE.BoxGeometry(0.11, 0.025, 0.035),
      daggerHilt: new THREE.CylinderGeometry(0.018, 0.018, 0.14, 6),
      katanaBlade: new THREE.BoxGeometry(0.032, 0.94, 0.014),
      katanaGuard: new THREE.CylinderGeometry(0.055, 0.055, 0.018, 8),
      katanaHilt: new THREE.CylinderGeometry(0.02, 0.02, 0.22, 6),
      batarangWing: new THREE.BoxGeometry(0.28, 0.08, 0.016),
    },
    daggerKasakaMat: new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#0284c7',
      emissiveIntensity: 1.1,
      roughness: 0.2,
      metalness: 0.8,
      toneMapped: false,
    }),
    daggerKnightMat: new THREE.MeshStandardMaterial({
      color: '#f43f5e',
      emissive: '#be123c',
      emissiveIntensity: 1.1,
      roughness: 0.2,
      metalness: 0.8,
      toneMapped: false,
    }),
    katanaSteelMat: new THREE.MeshStandardMaterial({
      color: '#e2e8f0',
      roughness: 0.18,
      metalness: 0.9,
    }),
    batarangMat: new THREE.MeshStandardMaterial({
      color: '#1e293b',
      roughness: 0.28,
      metalness: 0.88,
    }),
    packs: new Map(),
  };
}

let activeHeroicBase: HeroicMaleBaseAssets | null = null;
let heroicRefCount = 0;

function acquireHeroicBase(): HeroicMaleBaseAssets {
  if (!activeHeroicBase) {
    activeHeroicBase = createHeroicBase();
  }
  heroicRefCount += 1;
  return activeHeroicBase;
}

function releaseHeroicBase(): void {
  heroicRefCount = Math.max(0, heroicRefCount - 1);
  if (heroicRefCount === 0 && activeHeroicBase) {
    Object.values(activeHeroicBase.geometries).forEach((g) => g.dispose());
    activeHeroicBase.daggerKasakaMat.dispose();
    activeHeroicBase.daggerKnightMat.dispose();
    activeHeroicBase.katanaSteelMat.dispose();
    activeHeroicBase.batarangMat.dispose();
    activeHeroicBase.packs.forEach((p) => {
      p.faceTex?.dispose();
      p.torsoTex?.dispose();
      p.skinMat.dispose();
      p.faceMat.dispose();
      p.torsoMat.dispose();
      p.armMat.dispose();
      p.pantsMat.dispose();
      p.bootMat.dispose();
      p.trenchMat?.dispose();
    });
    activeHeroicBase.packs.clear();
    activeHeroicBase = null;
  }
}

export interface HeroicMaleHookResult {
  base: HeroicMaleBaseAssets;
  pack: HeroicMaleSkinPack;
}

export function useHeroicMaleAssets(skinId: CharacterSkinId): HeroicMaleHookResult | null {
  const enabled = isHeroicMaleSkin(skinId);
  const [result, setResult] = useState<HeroicMaleHookResult | null>(null);

  useLayoutEffect(() => {
    if (!enabled) {
      setResult(null);
      return;
    }
    const base = acquireHeroicBase();
    let pack = base.packs.get(skinId);
    if (!pack) {
      pack = buildMalePack(skinId);
      base.packs.set(skinId, pack);
    }
    setResult({ base, pack });
    return () => {
      releaseHeroicBase();
    };
  }, [enabled, skinId]);

  return result;
}
