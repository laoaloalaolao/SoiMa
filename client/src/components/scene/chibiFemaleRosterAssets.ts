import { useLayoutEffect, useState } from 'react';
import * as THREE from 'three';
import type { CharacterFormIndex, CharacterSkinId } from '../../types/game';

export type FemaleRosterChibiSkinId =
  | 'nezuko_kamado'
  | 'rem'
  | 'zero_two'
  | 'hatsune_miku'
  | 'megumin'
  | 'saber_artoria'
  | 'makima'
  | 'raiden_shogun'
  | 'yor_forger'
  | 'frieren'
  | 'asuna_yuuki'
  | 'hu_tao';

export const FEMALE_ROSTER_CHIBI_SKINS = new Set<CharacterSkinId>([
  'nezuko_kamado',
  'rem',
  'zero_two',
  'hatsune_miku',
  'megumin',
  'saber_artoria',
  'makima',
  'raiden_shogun',
  'yor_forger',
  'frieren',
  'asuna_yuuki',
  'hu_tao',
]);

export function isFemaleRosterChibiSkin(skin: CharacterSkinId): skin is FemaleRosterChibiSkinId {
  return FEMALE_ROSTER_CHIBI_SKINS.has(skin);
}

export interface ChibiFemaleGeometries {
  headBase: THREE.SphereGeometry;
  facePatch: THREE.CylinderGeometry;
  chibiTorso: THREE.LatheGeometry;
  skirtFlaredBell: THREE.LatheGeometry;
  skirtPleatedShort: THREE.LatheGeometry;
  kimonoLower: THREE.LatheGeometry;
  trenchCoatLower: THREE.LatheGeometry;
  petticoatWhite: THREE.LatheGeometry;

  hairCap: THREE.SphereGeometry;
  bangCenter: THREE.BufferGeometry;
  bangLeft: THREE.BufferGeometry;
  bangRight: THREE.BufferGeometry;
  sideLockL: THREE.BufferGeometry;
  sideLockR: THREE.BufferGeometry;
  remAsymBangR: THREE.BufferGeometry;
  bobHairCurtain: THREE.LatheGeometry;
  longHairCurtain: THREE.LatheGeometry;
  ultraTwinTailL: THREE.BufferGeometry;
  ultraTwinTailR: THREE.BufferGeometry;
  midTwinTailL: THREE.BufferGeometry;
  midTwinTailR: THREE.BufferGeometry;
  braidBackLong: THREE.BufferGeometry;
  saberBun: THREE.SphereGeometry;
  saberAhoge: THREE.BufferGeometry;

  // Nezuko Blood-Flame 1.1s Transformation FX
  nezukoBloodSigil: THREE.CircleGeometry;
  nezukoFlameVeil: THREE.CylinderGeometry;
  nezukoFlameEmber: THREE.BufferGeometry;

  // Signature Accessories
  mikuLeekStalk: THREE.CylinderGeometry;
  mikuLeekLeaf: THREE.ConeGeometry;
}

export interface ChibiFemaleSkinPack {
  faceTex: THREE.CanvasTexture | null;
  torsoTex: THREE.CanvasTexture | null;
  skirtTex: THREE.CanvasTexture | null;
  faceMat: THREE.MeshStandardMaterial;
  torsoMat: THREE.MeshStandardMaterial;
  skirtMat: THREE.MeshStandardMaterial;
  hairMat: THREE.MeshStandardMaterial;
  hairTipMat?: THREE.MeshStandardMaterial;
}

export interface ChibiFemaleBaseAssets {
  geometries: ChibiFemaleGeometries;
  skinSmooth: THREE.MeshStandardMaterial;
  whiteLaceMat: THREE.MeshStandardMaterial;
  nezukoSigilTex: THREE.CanvasTexture | null;
  nezukoSigilMat: THREE.MeshBasicMaterial;
  nezukoFlameVeilMat: THREE.MeshBasicMaterial;
  nezukoFlameEmberMat: THREE.MeshStandardMaterial;
  mikuLeekWhiteMat: THREE.MeshStandardMaterial;
  mikuLeekGreenMat: THREE.MeshStandardMaterial;
  packs: Map<string, ChibiFemaleSkinPack>;
}

function createTaperedTube(
  points: THREE.Vector3[],
  radiusStart: number,
  radiusEnd: number,
  tubularSegments = 18,
  radialSegments = 7,
  bulgeMid = 1.0
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const vertex = new THREE.Vector3();
  const normal = new THREE.Vector3();

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    const p = curve.getPointAt(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    const r =
      THREE.MathUtils.lerp(radiusStart, radiusEnd, Math.pow(t, 0.85)) *
      (1 + (bulgeMid - 1) * Math.sin(Math.PI * t));
    for (let j = 0; j <= radialSegments; j++) {
      const v = (j / radialSegments) * Math.PI * 2;
      const sin = Math.sin(v);
      const cos = -Math.cos(v);
      normal.x = cos * N.x + sin * B.x;
      normal.y = cos * N.y + sin * B.y;
      normal.z = cos * N.z + sin * B.z;
      normal.normalize();
      vertex.x = p.x + r * normal.x;
      vertex.y = p.y + r * normal.y;
      vertex.z = p.z + r * normal.z;
      positions.push(vertex.x, vertex.y, vertex.z);
      uvs.push(j / radialSegments, t);
    }
  }
  for (let j = 1; j <= tubularSegments; j++) {
    for (let i = 1; i <= radialSegments; i++) {
      const a = (radialSegments + 1) * (j - 1) + (i - 1);
      const b = (radialSegments + 1) * j + (i - 1);
      const c = (radialSegments + 1) * j + i;
      const d = (radialSegments + 1) * (j - 1) + i;
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setIndex(indices);
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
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

function paintAnimeEye(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  topCol: string,
  midCol: string,
  glowCol: string,
  opts?: {
    slit?: boolean;
    redEyeliner?: boolean;
    spiral?: boolean;
    plumStar?: boolean;
  }
) {
  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(cx, cy, r * 1.06, r * 0.94, 0, 0, Math.PI * 2);
  ctx.fill();

  const grad = ctx.createRadialGradient(cx, cy - r * 0.12, r * 0.08, cx, cy + r * 0.1, r * 0.85);
  grad.addColorStop(0, topCol);
  grad.addColorStop(0.55, midCol);
  grad.addColorStop(0.88, glowCol);
  grad.addColorStop(1, topCol);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(cx, cy + r * 0.04, r * 0.78, r * 0.82, 0, 0, Math.PI * 2);
  ctx.fill();

  if (opts?.spiral) {
    ctx.strokeStyle = '#7c2d12';
    ctx.lineWidth = r * 0.08;
    for (const sr of [0.28, 0.5, 0.7]) {
      ctx.beginPath();
      ctx.arc(cx, cy + r * 0.04, r * sr, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (opts?.plumStar) {
    ctx.fillStyle = '#fef08a';
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * r * 0.24, cy + r * 0.04 + Math.sin(a) * r * 0.24, r * 0.16, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#991b1b';
    ctx.beginPath();
    ctx.arc(cx, cy + r * 0.04, r * 0.14, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.42)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + r * 0.44, r * 0.4, r * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#181018';
    ctx.beginPath();
    ctx.ellipse(cx, cy + r * 0.02, opts?.slit ? r * 0.12 : r * 0.3, opts?.slit ? r * 0.58 : r * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Catchlights
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx - r * 0.32, cy - r * 0.3, r * 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx + r * 0.28, cy + r * 0.26, r * 0.1, 0, Math.PI * 2);
  ctx.fill();

  if (opts?.redEyeliner) {
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = r * 0.16;
    ctx.beginPath();
    ctx.moveTo(cx - r * 1.15, cy + r * 0.12);
    ctx.quadraticCurveTo(cx, cy + r * 0.72, cx + r * 1.15, cy + r * 0.12);
    ctx.stroke();
  }

  ctx.strokeStyle = '#140c14';
  ctx.lineWidth = r * 0.24;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - r * 1.08, cy - r * 0.14);
  ctx.quadraticCurveTo(cx, cy - r * 1.14, cx + r * 1.08, cy - r * 0.14);
  ctx.stroke();
  ctx.restore();
}

function buildSkinPack(skinId: FemaleRosterChibiSkinId, form: CharacterFormIndex): ChibiFemaleSkinPack {
  const hairColors: Record<FemaleRosterChibiSkinId, string> = {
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
  };

  const faceTex = drawTex(512, (ctx, s) => {
    ctx.fillStyle = '#fde4d4';
    ctx.fillRect(0, 0, s, s);
    // Soft rosy blush
    for (const bx of [s * 0.27, s * 0.73]) {
      const bl = ctx.createRadialGradient(bx, s * 0.64, 4, bx, s * 0.64, s * 0.095);
      bl.addColorStop(0, 'rgba(244, 114, 150, 0.42)');
      bl.addColorStop(1, 'rgba(244, 114, 150, 0)');
      ctx.fillStyle = bl;
      ctx.beginPath();
      ctx.ellipse(bx, s * 0.64, s * 0.095, s * 0.055, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    const r = s * 0.092;
    switch (skinId) {
      case 'nezuko_kamado':
        if (form === 1) {
          paintAnimeEye(ctx, s * 0.31, s * 0.49, r, '#831843', '#ec4899', '#fbcfe8', { slit: true });
          paintAnimeEye(ctx, s * 0.69, s * 0.49, r, '#831843', '#ec4899', '#fbcfe8', { slit: true });
          // Crimson rose-vine demon markings on forehead & cheek
          ctx.strokeStyle = '#991b1b';
          ctx.lineWidth = 7;
          ctx.beginPath();
          ctx.moveTo(s * 0.22, s * 0.24);
          ctx.quadraticCurveTo(s * 0.32, s * 0.34, s * 0.2, s * 0.42);
          ctx.moveTo(s * 0.76, s * 0.56);
          ctx.quadraticCurveTo(s * 0.68, s * 0.66, s * 0.78, s * 0.74);
          ctx.stroke();
        } else {
          paintAnimeEye(ctx, s * 0.31, s * 0.49, r, '#9d174d', '#f472b6', '#fce7f3');
          paintAnimeEye(ctx, s * 0.69, s * 0.49, r, '#9d174d', '#f472b6', '#fce7f3');
        }
        break;
      case 'rem':
        paintAnimeEye(ctx, s * 0.31, s * 0.49, r, '#1d4ed8', '#38bdf8', '#bae6fd');
        paintAnimeEye(ctx, s * 0.69, s * 0.49, r, '#1d4ed8', '#38bdf8', '#bae6fd');
        break;
      case 'zero_two':
        paintAnimeEye(ctx, s * 0.31, s * 0.49, r, '#0f766e', '#14b8a6', '#99f6e4', { redEyeliner: true });
        paintAnimeEye(ctx, s * 0.69, s * 0.49, r, '#0f766e', '#14b8a6', '#99f6e4', { redEyeliner: true });
        break;
      case 'hatsune_miku':
        paintAnimeEye(ctx, s * 0.31, s * 0.49, r, '#0e7490', '#06b6d4', '#a5f3fc');
        paintAnimeEye(ctx, s * 0.69, s * 0.49, r, '#0e7490', '#06b6d4', '#a5f3fc');
        break;
      case 'megumin':
        paintAnimeEye(ctx, s * 0.31, s * 0.49, r, '#7f1d1d', '#dc2626', '#fca5a5');
        paintAnimeEye(ctx, s * 0.69, s * 0.49, r, '#7f1d1d', '#dc2626', '#fca5a5');
        break;
      case 'saber_artoria':
      case 'frieren':
        paintAnimeEye(ctx, s * 0.31, s * 0.49, r, '#065f46', '#10b981', '#a7f3d0');
        paintAnimeEye(ctx, s * 0.69, s * 0.49, r, '#065f46', '#10b981', '#a7f3d0');
        break;
      case 'makima':
        paintAnimeEye(ctx, s * 0.31, s * 0.49, r, '#b45309', '#f59e0b', '#fef08a', { spiral: true });
        paintAnimeEye(ctx, s * 0.69, s * 0.49, r, '#b45309', '#f59e0b', '#fef08a', { spiral: true });
        break;
      case 'raiden_shogun':
        paintAnimeEye(ctx, s * 0.31, s * 0.49, r, '#4c1d95', '#9333ea', '#e9d5ff');
        paintAnimeEye(ctx, s * 0.69, s * 0.49, r, '#4c1d95', '#9333ea', '#e9d5ff');
        ctx.fillStyle = '#3b0764';
        ctx.beginPath();
        ctx.arc(s * 0.72, s * 0.61, 4.5, 0, Math.PI * 2);
        ctx.fill();
        break;
      case 'yor_forger':
        paintAnimeEye(ctx, s * 0.31, s * 0.49, r, '#881337', '#e11d48', '#fda4af');
        paintAnimeEye(ctx, s * 0.69, s * 0.49, r, '#881337', '#e11d48', '#fda4af');
        break;
      case 'asuna_yuuki':
        paintAnimeEye(ctx, s * 0.31, s * 0.49, r, '#78350f', '#d97706', '#fde68a');
        paintAnimeEye(ctx, s * 0.69, s * 0.49, r, '#78350f', '#d97706', '#fde68a');
        break;
      case 'hu_tao':
        paintAnimeEye(ctx, s * 0.31, s * 0.49, r, '#7f1d1d', '#dc2626', '#fca5a5', { plumStar: true });
        paintAnimeEye(ctx, s * 0.69, s * 0.49, r, '#7f1d1d', '#dc2626', '#fca5a5', { plumStar: true });
        break;
    }

    // Sweet anime smile (suppressed behind Nezuko Form 0 bamboo muzzle)
    if (!(skinId === 'nezuko_kamado' && form === 0)) {
      ctx.strokeStyle = '#9f3b4d';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(s * 0.44, s * 0.74);
      ctx.quadraticCurveTo(s * 0.5, s * 0.79, s * 0.56, s * 0.74);
      ctx.stroke();
    }
  });

  const torsoTex = drawTex(512, (ctx, s) => {
    switch (skinId) {
      case 'nezuko_kamado':
        ctx.fillStyle = '#f472b6';
        ctx.fillRect(0, 0, s, s);
        ctx.fillStyle = '#1f161a';
        ctx.fillRect(0, 0, s * 0.35, s);
        ctx.fillRect(s * 0.65, 0, s * 0.35, s);
        // Red & white checkered obi
        for (let i = 0; i < 8; i++) {
          ctx.fillStyle = i % 2 === 0 ? '#dc2626' : '#f8fafc';
          ctx.fillRect(i * (s / 8), s * 0.66, s / 8, s * 0.24);
        }
        break;
      case 'rem':
        ctx.fillStyle = '#14121b';
        ctx.fillRect(0, 0, s, s);
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(s * 0.36, s * 0.22, s * 0.28, s * 0.78);
        break;
      case 'zero_two':
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(0, 0, s, s);
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(s * 0.4, 0, s * 0.2, s * 0.28);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(s * 0.48, s * 0.28, s * 0.04, s * 0.72);
        break;
      case 'hatsune_miku':
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(0, 0, s, s);
        ctx.fillStyle = '#22d3ee';
        ctx.fillRect(s * 0.45, s * 0.14, s * 0.1, s * 0.78);
        ctx.fillStyle = '#ec4899';
        ctx.fillRect(0, s * 0.88, s, s * 0.08);
        break;
      case 'megumin':
        ctx.fillStyle = '#b91c1c';
        ctx.fillRect(0, 0, s, s);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(0, 0, s, s * 0.1);
        ctx.fillRect(0, s * 0.78, s, s * 0.12);
        break;
      case 'saber_artoria':
        ctx.fillStyle = '#1d4ed8';
        ctx.fillRect(0, 0, s, s);
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(s * 0.3, s * 0.14, s * 0.4, s * 0.56);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(s * 0.3, s * 0.14, s * 0.4, s * 0.06);
        break;
      case 'makima':
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(0, 0, s, s);
        ctx.fillStyle = '#18181b';
        ctx.fillRect(s * 0.46, s * 0.1, s * 0.08, s * 0.85);
        break;
      case 'raiden_shogun':
        ctx.fillStyle = '#6d28d9';
        ctx.fillRect(0, 0, s, s);
        ctx.fillStyle = '#3b0764';
        ctx.fillRect(0, s * 0.62, s, s * 0.38);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(0, s * 0.62, s, s * 0.06);
        break;
      case 'yor_forger':
        ctx.fillStyle = '#14111a';
        ctx.fillRect(0, 0, s, s);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(s * 0.34, s * 0.18, s * 0.32, s * 0.05);
        break;
      case 'frieren':
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(0, 0, s, s);
        ctx.fillStyle = '#eab308';
        ctx.fillRect(0, s * 0.82, s, s * 0.1);
        break;
      case 'asuna_yuuki':
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(0, 0, s, s);
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(s * 0.45, 0, s * 0.1, s);
        ctx.fillRect(0, s * 0.34, s, s * 0.1);
        break;
      case 'hu_tao':
        ctx.fillStyle = '#291a14';
        ctx.fillRect(0, 0, s, s);
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(0, 0, s, s * 0.12);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(s * 0.47, s * 0.14, s * 0.06, s * 0.72);
        break;
    }
  });

  const skirtTex = drawTex(512, (ctx, s) => {
    const baseColors: Record<FemaleRosterChibiSkinId, [string, string]> = {
      nezuko_kamado: ['#f472b6', '#be185d'],
      rem: ['#181622', '#f8fafc'],
      zero_two: ['#dc2626', '#f8fafc'],
      hatsune_miku: ['#1e293b', '#22d3ee'],
      megumin: ['#b91c1c', '#facc15'],
      saber_artoria: ['#1d4ed8', '#facc15'],
      makima: ['#1f2937', '#111827'],
      raiden_shogun: ['#4c1d95', '#c084fc'],
      yor_forger: ['#14111a', '#be123c'],
      frieren: ['#f8fafc', '#eab308'],
      asuna_yuuki: ['#f8fafc', '#dc2626'],
      hu_tao: ['#291a14', '#dc2626'],
    };
    const [base, trim] = baseColors[skinId];
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 16; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.16)';
      ctx.fillRect((i / 16) * s, 0, s / 16, s);
    }
    ctx.fillStyle = trim;
    ctx.fillRect(0, s * 0.84, s, s * 0.16);
  });

  return {
    faceTex,
    torsoTex,
    skirtTex,
    faceMat: new THREE.MeshStandardMaterial({
      map: faceTex ?? undefined,
      color: '#ffffff',
      roughness: 0.52,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
    torsoMat: new THREE.MeshStandardMaterial({
      map: torsoTex ?? undefined,
      color: '#ffffff',
      roughness: 0.58,
    }),
    skirtMat: new THREE.MeshStandardMaterial({
      map: skirtTex ?? undefined,
      color: '#ffffff',
      roughness: 0.56,
      side: THREE.DoubleSide,
    }),
    hairMat: new THREE.MeshStandardMaterial({
      color: hairColors[skinId],
      roughness: 0.4,
      metalness: 0.08,
    }),
    ...(skinId === 'nezuko_kamado'
      ? {
          hairTipMat: new THREE.MeshStandardMaterial({
            color: '#ea580c',
            emissive: '#9a3412',
            emissiveIntensity: 0.2,
            roughness: 0.45,
          }),
        }
      : {}),
  };
}

function createBaseAssets(): ChibiFemaleBaseAssets {
  const torsoPts = [
    new THREE.Vector2(0.21, 0.0),
    new THREE.Vector2(0.16, 0.16),
    new THREE.Vector2(0.155, 0.28),
    new THREE.Vector2(0.21, 0.46),
    new THREE.Vector2(0.19, 0.58),
    new THREE.Vector2(0.11, 0.65),
  ];
  const bellPts = [
    new THREE.Vector2(0.53, -0.4),
    new THREE.Vector2(0.47, -0.24),
    new THREE.Vector2(0.38, -0.06),
    new THREE.Vector2(0.24, 0.06),
    new THREE.Vector2(0.175, 0.12),
  ];
  const shortPts = [
    new THREE.Vector2(0.46, -0.32),
    new THREE.Vector2(0.4, -0.18),
    new THREE.Vector2(0.28, 0.0),
    new THREE.Vector2(0.175, 0.12),
  ];
  const kimonoPts = [
    new THREE.Vector2(0.42, -0.44),
    new THREE.Vector2(0.38, -0.22),
    new THREE.Vector2(0.26, 0.02),
    new THREE.Vector2(0.19, 0.12),
  ];
  const coatPts = [
    new THREE.Vector2(0.4, -0.46),
    new THREE.Vector2(0.36, -0.22),
    new THREE.Vector2(0.25, 0.02),
    new THREE.Vector2(0.2, 0.12),
  ];
  const pettiPts = [
    new THREE.Vector2(0.5, -0.44),
    new THREE.Vector2(0.44, -0.34),
    new THREE.Vector2(0.38, -0.24),
  ];
  const bobPts = [
    new THREE.Vector2(0.27, -0.22),
    new THREE.Vector2(0.285, -0.08),
    new THREE.Vector2(0.265, 0.08),
  ];
  const longPts = [
    new THREE.Vector2(0.34, -0.76),
    new THREE.Vector2(0.32, -0.46),
    new THREE.Vector2(0.28, -0.16),
    new THREE.Vector2(0.26, 0.06),
  ];

  const makeTwinTail = (side: -1 | 1, len: number) =>
    createTaperedTube(
      [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(side * 0.16, 0.02, -0.06),
        new THREE.Vector3(side * 0.3, -len * 0.45, -0.1),
        new THREE.Vector3(side * 0.24, -len, -0.04),
      ],
      0.064,
      0.012,
      20,
      7,
      1.15
    );

  const emberGeo = new THREE.PlaneGeometry(0.09, 0.12, 2, 2);

  const nezukoSigilTex = drawTex(512, (ctx, s) => {
    ctx.clearRect(0, 0, s, s);
    const cx = s / 2;
    const cy = s / 2;
    const grad = ctx.createRadialGradient(cx, cy, s * 0.08, cx, cy, s * 0.48);
    grad.addColorStop(0, 'rgba(244, 63, 94, 0.35)');
    grad.addColorStop(0.65, 'rgba(236, 72, 153, 0.45)');
    grad.addColorStop(1, 'rgba(136, 19, 55, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, s * 0.48, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fb7185';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(cx, cy, s * 0.42, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.ellipse(cx + Math.cos(a) * s * 0.22, cy + Math.sin(a) * s * 0.22, s * 0.12, s * 0.05, a, 0, Math.PI * 2);
      ctx.stroke();
    }
  });

  return {
    geometries: {
      headBase: new THREE.SphereGeometry(0.245, 24, 18),
      facePatch: new THREE.CylinderGeometry(0.249, 0.236, 0.33, 28, 1, true, -Math.PI * 0.42, Math.PI * 0.84),
      chibiTorso: new THREE.LatheGeometry(torsoPts, 20),
      skirtFlaredBell: new THREE.LatheGeometry(bellPts, 26),
      skirtPleatedShort: new THREE.LatheGeometry(shortPts, 24),
      kimonoLower: new THREE.LatheGeometry(kimonoPts, 24),
      trenchCoatLower: new THREE.LatheGeometry(coatPts, 22),
      petticoatWhite: new THREE.LatheGeometry(pettiPts, 22),

      hairCap: new THREE.SphereGeometry(0.266, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.66),
      bangCenter: createTaperedTube(
        [new THREE.Vector3(0, 0.23, 0.14), new THREE.Vector3(0, 0.16, 0.246), new THREE.Vector3(-0.01, 0.08, 0.258)],
        0.044,
        0.008,
        10,
        6
      ),
      bangLeft: createTaperedTube(
        [new THREE.Vector3(-0.085, 0.22, 0.13), new THREE.Vector3(-0.1, 0.15, 0.238), new THREE.Vector3(-0.11, 0.075, 0.248)],
        0.042,
        0.008,
        10,
        6
      ),
      bangRight: createTaperedTube(
        [new THREE.Vector3(0.085, 0.22, 0.13), new THREE.Vector3(0.1, 0.15, 0.238), new THREE.Vector3(0.11, 0.075, 0.248)],
        0.042,
        0.008,
        10,
        6
      ),
      sideLockL: createTaperedTube(
        [new THREE.Vector3(-0.21, 0.14, 0.09), new THREE.Vector3(-0.235, -0.02, 0.14), new THREE.Vector3(-0.215, -0.24, 0.12)],
        0.046,
        0.01,
        12,
        6
      ),
      sideLockR: createTaperedTube(
        [new THREE.Vector3(0.21, 0.14, 0.09), new THREE.Vector3(0.235, -0.02, 0.14), new THREE.Vector3(0.215, -0.24, 0.12)],
        0.046,
        0.01,
        12,
        6
      ),
      remAsymBangR: createTaperedTube(
        [new THREE.Vector3(0.04, 0.22, 0.16), new THREE.Vector3(0.1, 0.08, 0.255), new THREE.Vector3(0.14, -0.09, 0.24)],
        0.064,
        0.014,
        12,
        6
      ),
      bobHairCurtain: new THREE.LatheGeometry(bobPts, 18, Math.PI * 0.52, Math.PI * 0.96),
      longHairCurtain: new THREE.LatheGeometry(longPts, 18, Math.PI * 0.56, Math.PI * 0.88),
      ultraTwinTailL: makeTwinTail(-1, 1.08),
      ultraTwinTailR: makeTwinTail(1, 1.08),
      midTwinTailL: makeTwinTail(-1, 0.72),
      midTwinTailR: makeTwinTail(1, 0.72),
      braidBackLong: createTaperedTube(
        [new THREE.Vector3(0, 0.04, -0.22), new THREE.Vector3(0.02, -0.28, -0.26), new THREE.Vector3(-0.02, -0.68, -0.22)],
        0.068,
        0.02,
        16,
        7
      ),
      saberBun: new THREE.SphereGeometry(0.115, 12, 10),
      saberAhoge: createTaperedTube(
        [new THREE.Vector3(0, 0.24, 0.04), new THREE.Vector3(0.03, 0.36, 0.08), new THREE.Vector3(0.08, 0.34, 0.14)],
        0.022,
        0.005,
        10,
        5
      ),

      nezukoBloodSigil: new THREE.CircleGeometry(1.18, 32),
      nezukoFlameVeil: new THREE.CylinderGeometry(0.62, 0.8, 1.65, 18, 1, true),
      nezukoFlameEmber: emberGeo,

      mikuLeekStalk: new THREE.CylinderGeometry(0.022, 0.026, 0.42, 8),
      mikuLeekLeaf: new THREE.ConeGeometry(0.036, 0.22, 6),
    },
    skinSmooth: new THREE.MeshStandardMaterial({ color: '#fde4d4', roughness: 0.62, metalness: 0.02 }),
    whiteLaceMat: new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.58, side: THREE.DoubleSide }),
    nezukoSigilTex,
    nezukoSigilMat: new THREE.MeshBasicMaterial({
      map: nezukoSigilTex ?? undefined,
      color: '#fb7185',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    }),
    nezukoFlameVeilMat: new THREE.MeshBasicMaterial({
      color: '#e11d48',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    }),
    nezukoFlameEmberMat: new THREE.MeshStandardMaterial({
      color: '#fb7185',
      emissive: '#f43f5e',
      emissiveIntensity: 1.4,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      toneMapped: false,
    }),
    mikuLeekWhiteMat: new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.5 }),
    mikuLeekGreenMat: new THREE.MeshStandardMaterial({ color: '#22c55e', roughness: 0.45 }),
    packs: new Map(),
  };
}

let activeFemaleBase: ChibiFemaleBaseAssets | null = null;
let femaleRefCount = 0;

function acquireFemaleBase(): ChibiFemaleBaseAssets {
  if (!activeFemaleBase) {
    activeFemaleBase = createBaseAssets();
  }
  femaleRefCount += 1;
  return activeFemaleBase;
}

function releaseFemaleBase(): void {
  femaleRefCount = Math.max(0, femaleRefCount - 1);
  if (femaleRefCount === 0 && activeFemaleBase) {
    Object.values(activeFemaleBase.geometries).forEach((g) => g.dispose());
    activeFemaleBase.skinSmooth.dispose();
    activeFemaleBase.whiteLaceMat.dispose();
    activeFemaleBase.nezukoSigilTex?.dispose();
    activeFemaleBase.nezukoSigilMat.dispose();
    activeFemaleBase.nezukoFlameVeilMat.dispose();
    activeFemaleBase.nezukoFlameEmberMat.dispose();
    activeFemaleBase.mikuLeekWhiteMat.dispose();
    activeFemaleBase.mikuLeekGreenMat.dispose();
    activeFemaleBase.packs.forEach((p) => {
      p.faceTex?.dispose();
      p.torsoTex?.dispose();
      p.skirtTex?.dispose();
      p.faceMat.dispose();
      p.torsoMat.dispose();
      p.skirtMat.dispose();
      p.hairMat.dispose();
      p.hairTipMat?.dispose();
    });
    activeFemaleBase.packs.clear();
    activeFemaleBase = null;
  }
}

export interface ChibiFemaleHookResult {
  base: ChibiFemaleBaseAssets;
  pack: ChibiFemaleSkinPack;
}

export function useChibiFemaleAssets(
  skinId: CharacterSkinId,
  form: CharacterFormIndex = 0
): ChibiFemaleHookResult | null {
  const enabled = isFemaleRosterChibiSkin(skinId);
  const [result, setResult] = useState<ChibiFemaleHookResult | null>(null);

  useLayoutEffect(() => {
    if (!enabled) {
      setResult(null);
      return;
    }
    const base = acquireFemaleBase();
    const key = `${skinId}:${skinId === 'nezuko_kamado' ? form : 0}`;
    let pack = base.packs.get(key);
    if (!pack) {
      pack = buildSkinPack(skinId, form);
      base.packs.set(key, pack);
    }
    setResult({ base, pack });
    return () => {
      releaseFemaleBase();
    };
  }, [enabled, skinId, form]);

  return result;
}
