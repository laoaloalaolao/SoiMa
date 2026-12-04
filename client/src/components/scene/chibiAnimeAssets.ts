import { useLayoutEffect, useState } from 'react';
import * as THREE from 'three';

export interface ChibiAnimeGeometries {
  // Shared Nendoroid-Chibi head & face patch
  headBase: THREE.SphereGeometry;
  facePatch: THREE.CylinderGeometry;

  // Rimuru Form 1 (Navy Penguin Kigurumi Onesie)
  rimuruOnesieTorso: THREE.LatheGeometry;
  penguinHoodDome: THREE.SphereGeometry;
  penguinHoodRim: THREE.TorusGeometry;
  penguinBeak: THREE.ConeGeometry;
  penguinHoodEyeRing: THREE.SphereGeometry;
  penguinHoodEyePupil: THREE.SphereGeometry;
  penguinHoodBlush: THREE.SphereGeometry;
  penguinFlipperSleeve: THREE.LatheGeometry;
  penguinFoot: THREE.SphereGeometry;
  rimuruBangCenter: THREE.BufferGeometry;
  rimuruBangL: THREE.BufferGeometry;
  rimuruBangR: THREE.BufferGeometry;
  rimuruSideLockL: THREE.BufferGeometry;
  rimuruSideLockR: THREE.BufferGeometry;

  // Rimuru Slime Splash Transformation FX
  slimeSplashDisc: THREE.CircleGeometry;
  slimeMistVeil: THREE.CylinderGeometry;
  slimeBubbleGeo: THREE.SphereGeometry;

  // Astolfo (Saber Maid-Knight with Black Bunny Ears)
  astolfoTorso: THREE.LatheGeometry;
  astolfoSkirtBell: THREE.LatheGeometry;
  astolfoPetticoat: THREE.LatheGeometry;
  astolfoHairCap: THREE.SphereGeometry;
  astolfoBang0: THREE.BufferGeometry;
  astolfoBang1: THREE.BufferGeometry;
  astolfoBang2: THREE.BufferGeometry;
  astolfoBang3: THREE.BufferGeometry;
  astolfoSideL: THREE.BufferGeometry;
  astolfoSideR: THREE.BufferGeometry;
  astolfoWhiteStreak: THREE.BufferGeometry;
  astolfoTwinTailL: THREE.BufferGeometry;
  astolfoTwinTailR: THREE.BufferGeometry;
  astolfoTwinTailSubL: THREE.BufferGeometry;
  astolfoTwinTailSubR: THREE.BufferGeometry;
  astolfoBunnyEarL: THREE.BufferGeometry;
  astolfoBunnyEarR: THREE.BufferGeometry;
  astolfoGauntletCuff: THREE.LatheGeometry;
  astolfoStarFin: THREE.ConeGeometry;
  astolfoArmBand: THREE.CylinderGeometry;
  astolfoSwordBlade: THREE.BoxGeometry;
  astolfoSwordGuard: THREE.BoxGeometry;
  astolfoSwordHilt: THREE.CylinderGeometry;
}

export interface ChibiAnimeTextures {
  rimuruPenguinFaceTex: THREE.CanvasTexture | null;
  rimuruPenguinTorsoTex: THREE.CanvasTexture | null;
  slimeSplashTex: THREE.CanvasTexture | null;
  astolfoFaceTex: THREE.CanvasTexture | null;
  astolfoBodiceTex: THREE.CanvasTexture | null;
  astolfoSkirtTex: THREE.CanvasTexture | null;
}

export interface ChibiAnimeMaterials {
  skinSmooth: THREE.MeshStandardMaterial;
  // Rimuru Penguin
  rimuruPenguinFaceMat: THREE.MeshStandardMaterial;
  rimuruPenguinTorsoMat: THREE.MeshStandardMaterial;
  penguinNavy: THREE.MeshStandardMaterial;
  penguinYellow: THREE.MeshStandardMaterial;
  penguinWhite: THREE.MeshStandardMaterial;
  penguinEyeBlack: THREE.MeshStandardMaterial;
  penguinBlushPink: THREE.MeshStandardMaterial;
  rimuruSkyHair: THREE.MeshStandardMaterial;
  slimeSplashMat: THREE.MeshBasicMaterial;
  slimeMistMat: THREE.MeshBasicMaterial;
  slimeBubbleMat: THREE.MeshStandardMaterial;
  // Astolfo
  astolfoFaceMat: THREE.MeshStandardMaterial;
  astolfoBodiceMat: THREE.MeshStandardMaterial;
  astolfoSkirtMat: THREE.MeshStandardMaterial;
  astolfoPinkHair: THREE.MeshStandardMaterial;
  astolfoWhiteStreakMat: THREE.MeshStandardMaterial;
  astolfoBunnyBlack: THREE.MeshStandardMaterial;
  astolfoBowGreen: THREE.MeshStandardMaterial;
  astolfoGoldTrim: THREE.MeshStandardMaterial;
  astolfoCrimsonBand: THREE.MeshStandardMaterial;
  astolfoWhiteArmor: THREE.MeshStandardMaterial;
  astolfoSwordSilver: THREE.MeshStandardMaterial;
  astolfoSwordBlue: THREE.MeshStandardMaterial;
}

export interface ChibiAnimeAssets {
  geometries: ChibiAnimeGeometries;
  textures: ChibiAnimeTextures;
  materials: ChibiAnimeMaterials;
}

function createTaperedTube(
  points: THREE.Vector3[],
  radiusStart: number,
  radiusEnd: number,
  tubularSegments = 18,
  radialSegments = 8,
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

function drawCanvasTexture(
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

function drawAnimeEye(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  topColor: string,
  midColor: string,
  glowColor: string,
  lashColor: string
) {
  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(cx, cy, r * 1.05, r * 0.94, 0, 0, Math.PI * 2);
  ctx.fill();

  const grad = ctx.createRadialGradient(cx, cy - r * 0.12, r * 0.08, cx, cy + r * 0.1, r * 0.85);
  grad.addColorStop(0, topColor);
  grad.addColorStop(0.55, midColor);
  grad.addColorStop(0.88, glowColor);
  grad.addColorStop(1, topColor);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(cx, cy + r * 0.04, r * 0.78, r * 0.82, 0, 0, Math.PI * 2);
  ctx.fill();

  // Lower bright crescent
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + r * 0.44, r * 0.42, r * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Pupil
  ctx.fillStyle = '#181018';
  ctx.beginPath();
  ctx.ellipse(cx, cy + r * 0.02, r * 0.3, r * 0.36, 0, 0, Math.PI * 2);
  ctx.fill();

  // Twin anime specular catchlights
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx - r * 0.32, cy - r * 0.3, r * 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx + r * 0.28, cy + r * 0.26, r * 0.1, 0, Math.PI * 2);
  ctx.fill();

  // Upper lash
  ctx.strokeStyle = lashColor;
  ctx.lineWidth = r * 0.24;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - r * 1.08, cy - r * 0.14);
  ctx.quadraticCurveTo(cx, cy - r * 1.12, cx + r * 1.08, cy - r * 0.14);
  ctx.stroke();

  // Lower lash
  ctx.lineWidth = r * 0.07;
  ctx.beginPath();
  ctx.arc(cx, cy + r * 0.1, r * 0.86, Math.PI * 0.22, Math.PI * 0.78);
  ctx.stroke();
  ctx.restore();
}

function createChibiAnimeAssets(): ChibiAnimeAssets {
  // 1. Rimuru Form 1 (Penguin Onesie) Face Texture (shy golden eyes + tiny pout + sweatdrop)
  const rimuruPenguinFaceTex = drawCanvasTexture(512, (ctx, s) => {
    ctx.fillStyle = '#fde4d4';
    ctx.fillRect(0, 0, s, s);

    // Soft cheek blush
    for (const bx of [s * 0.27, s * 0.73]) {
      const bl = ctx.createRadialGradient(bx, s * 0.64, 4, bx, s * 0.64, s * 0.095);
      bl.addColorStop(0, 'rgba(244, 114, 150, 0.44)');
      bl.addColorStop(1, 'rgba(244, 114, 150, 0)');
      ctx.fillStyle = bl;
      ctx.beginPath();
      ctx.ellipse(bx, s * 0.64, s * 0.095, s * 0.055, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Twin luminous golden-amber Rimuru eyes
    drawAnimeEye(ctx, s * 0.31, s * 0.49, s * 0.094, '#78350f', '#d97706', '#fde047', '#4a2511');
    drawAnimeEye(ctx, s * 0.69, s * 0.49, s * 0.094, '#78350f', '#d97706', '#fde047', '#4a2511');

    // Slightly shy/worried knitted eyebrows
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 6.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(s * 0.21, s * 0.35);
    ctx.quadraticCurveTo(s * 0.31, s * 0.32, s * 0.4, s * 0.31);
    ctx.moveTo(s * 0.6, s * 0.31);
    ctx.quadraticCurveTo(s * 0.69, s * 0.32, s * 0.79, s * 0.35);
    ctx.stroke();

    // Cute tiny shy pout mouth
    ctx.strokeStyle = '#9f4a52';
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.moveTo(s * 0.46, s * 0.745);
    ctx.quadraticCurveTo(s * 0.5, s * 0.725, s * 0.54, s * 0.745);
    ctx.stroke();

    // Adorable pale-blue anime sweatdrop on right cheek (viewer's right, u ~ 0.66)
    ctx.fillStyle = '#e0f2fe';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(s * 0.67, s * 0.61);
    ctx.quadraticCurveTo(s * 0.7, s * 0.68, s * 0.67, s * 0.71);
    ctx.quadraticCurveTo(s * 0.64, s * 0.68, s * 0.67, s * 0.61);
    ctx.fill();
    ctx.stroke();
  });

  // 2. Rimuru Penguin Onesie Belly Texture
  const rimuruPenguinTorsoTex = drawCanvasTexture(512, (ctx, s) => {
    ctx.fillStyle = '#1f305c';
    ctx.fillRect(0, 0, s, s);

    // Big rounded crisp white penguin belly centered at u = 0.5 (front)
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.ellipse(s * 0.5, s * 0.64, s * 0.16, s * 0.38, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle soft fabric fold lines on belly
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(s * 0.42, s * 0.58);
    ctx.quadraticCurveTo(s * 0.45, s * 0.72, s * 0.43, s * 0.85);
    ctx.moveTo(s * 0.58, s * 0.6);
    ctx.quadraticCurveTo(s * 0.56, s * 0.74, s * 0.58, s * 0.86);
    ctx.stroke();
  });

  // 3. Rimuru Slime Splash Ground Texture (for 1.1s transformation FX)
  const slimeSplashTex = drawCanvasTexture(512, (ctx, s) => {
    ctx.clearRect(0, 0, s, s);
    const cx = s / 2;
    const cy = s / 2;
    const grad = ctx.createRadialGradient(cx, cy, s * 0.08, cx, cy, s * 0.48);
    grad.addColorStop(0, 'rgba(186, 230, 253, 0.55)');
    grad.addColorStop(0.6, 'rgba(56, 189, 248, 0.42)');
    grad.addColorStop(1, 'rgba(2, 132, 199, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, s * 0.48, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(cx, cy, s * 0.4, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(cx, cy, s * 0.28, 0, Math.PI * 2);
    ctx.stroke();
  });

  // 4. Astolfo Face Texture (winking right eye on viewer's left, violet eye on viewer's right, energetic open fang grin!)
  const astolfoFaceTex = drawCanvasTexture(512, (ctx, s) => {
    ctx.fillStyle = '#fde4d4';
    ctx.fillRect(0, 0, s, s);

    // Warm rosy anime blush
    for (const bx of [s * 0.26, s * 0.74]) {
      const bl = ctx.createRadialGradient(bx, s * 0.62, 4, bx, s * 0.62, s * 0.105);
      bl.addColorStop(0, 'rgba(244, 114, 150, 0.55)');
      bl.addColorStop(1, 'rgba(244, 114, 150, 0)');
      ctx.fillStyle = bl;
      ctx.beginPath();
      ctx.ellipse(bx, s * 0.62, s * 0.105, s * 0.06, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Viewer's LEFT (u ~ 0.31): Energetic joyful closed winking eye!
    ctx.strokeStyle = '#1f1224';
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(s * 0.2, s * 0.51);
    ctx.quadraticCurveTo(s * 0.31, s * 0.38, s * 0.41, s * 0.51);
    ctx.stroke();

    // Viewer's RIGHT (u ~ 0.69): Sparkling violet-magenta anime eye!
    drawAnimeEye(ctx, s * 0.69, s * 0.49, s * 0.095, '#4c1d95', '#a855f7', '#f472b6', '#1f1224');

    // Playful eyebrows
    ctx.strokeStyle = '#db2777';
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.moveTo(s * 0.22, s * 0.33);
    ctx.quadraticCurveTo(s * 0.31, s * 0.28, s * 0.4, s * 0.33);
    ctx.moveTo(s * 0.6, s * 0.33);
    ctx.quadraticCurveTo(s * 0.69, s * 0.28, s * 0.78, s * 0.33);
    ctx.stroke();

    // Energetic open-mouth anime grin with cute tiny white fang!
    ctx.fillStyle = '#e11d48';
    ctx.strokeStyle = '#7f1d1d';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(s * 0.4, s * 0.7);
    ctx.quadraticCurveTo(s * 0.5, s * 0.68, s * 0.6, s * 0.7);
    ctx.quadraticCurveTo(s * 0.58, s * 0.85, s * 0.5, s * 0.85);
    ctx.quadraticCurveTo(s * 0.42, s * 0.85, s * 0.4, s * 0.7);
    ctx.fill();
    ctx.stroke();

    // Lighter pink tongue inside smile
    ctx.fillStyle = '#fb7185';
    ctx.beginPath();
    ctx.ellipse(s * 0.5, s * 0.8, s * 0.055, s * 0.032, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cute tiny white fang!
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(s * 0.43, s * 0.702);
    ctx.lineTo(s * 0.46, s * 0.702);
    ctx.lineTo(s * 0.445, s * 0.742);
    ctx.closePath();
    ctx.fill();
  });

  // 5. Astolfo Maid-Knight Bodice & Apron Texture
  const astolfoBodiceTex = drawCanvasTexture(512, (ctx, s) => {
    ctx.fillStyle = '#23212b';
    ctx.fillRect(0, 0, s, s);

    // White shirt V-collar at front center (u = 0.5)
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(s * 0.38, 0);
    ctx.lineTo(s * 0.62, 0);
    ctx.lineTo(s * 0.5, s * 0.36);
    ctx.closePath();
    ctx.fill();

    // White ruffled maid apron bib on lower front
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(s * 0.36, s * 0.4, s * 0.28, s * 0.6);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 4;
    ctx.strokeRect(s * 0.36, s * 0.4, s * 0.28, s * 0.6);
  });

  // 6. Astolfo Paladin Maid Skirt & Gold-Cross Tabard Texture
  const astolfoSkirtTex = drawCanvasTexture(512, (ctx, s) => {
    ctx.fillStyle = '#201e28';
    ctx.fillRect(0, 0, s, s);

    // Subtle pleats
    for (let i = 0; i < 16; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.22)';
      ctx.fillRect((i / 16) * s, 0, s / 16, s);
    }

    // Bold golden hem stripe
    ctx.fillStyle = '#eab308';
    ctx.fillRect(0, s * 0.86, s, s * 0.14);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(0, s * 0.88, s, s * 0.03);

    // Crisp white-and-gold notched Paladin front tabard apron (u ~ 0.35..0.65)
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#eab308';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(s * 0.34, 0);
    ctx.lineTo(s * 0.66, 0);
    ctx.lineTo(s * 0.69, s * 0.72);
    ctx.lineTo(s * 0.58, s * 0.72);
    ctx.lineTo(s * 0.5, s * 0.62);
    ctx.lineTo(s * 0.42, s * 0.72);
    ctx.lineTo(s * 0.31, s * 0.72);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Two golden Paladin cross emblems on the white tabard
    ctx.fillStyle = '#eab308';
    for (const gx of [s * 0.4, s * 0.6]) {
      ctx.fillRect(gx - 5, s * 0.52, 10, 32);
      ctx.fillRect(gx - 15, s * 0.56, 30, 10);
    }
  });

  // Geometries
  const onesiePts = [
    new THREE.Vector2(0.28, -0.06),
    new THREE.Vector2(0.31, 0.14),
    new THREE.Vector2(0.29, 0.36),
    new THREE.Vector2(0.24, 0.54),
    new THREE.Vector2(0.16, 0.64),
  ];

  const flipperPts = [
    new THREE.Vector2(0.02, -0.44),
    new THREE.Vector2(0.085, -0.34),
    new THREE.Vector2(0.115, -0.18),
    new THREE.Vector2(0.095, -0.02),
    new THREE.Vector2(0.07, 0.04),
  ];

  const astolfoTorsoPts = [
    new THREE.Vector2(0.21, 0.0),
    new THREE.Vector2(0.16, 0.16),
    new THREE.Vector2(0.155, 0.28),
    new THREE.Vector2(0.21, 0.46),
    new THREE.Vector2(0.19, 0.58),
    new THREE.Vector2(0.11, 0.65),
  ];

  const astolfoSkirtPts = [
    new THREE.Vector2(0.52, -0.38),
    new THREE.Vector2(0.47, -0.22),
    new THREE.Vector2(0.38, -0.06),
    new THREE.Vector2(0.24, 0.06),
    new THREE.Vector2(0.175, 0.12),
  ];

  const astolfoPetticoatPts = [
    new THREE.Vector2(0.5, -0.43),
    new THREE.Vector2(0.45, -0.34),
    new THREE.Vector2(0.38, -0.24),
  ];

  const gauntletPts = [
    new THREE.Vector2(0.055, -0.32),
    new THREE.Vector2(0.062, -0.2),
    new THREE.Vector2(0.092, -0.06),
    new THREE.Vector2(0.115, 0.02),
  ];

  const makeAstolfoTail = (side: -1 | 1, sub = false) =>
    createTaperedTube(
      sub
        ? [
            new THREE.Vector3(0, -0.02, -0.04),
            new THREE.Vector3(side * 0.14, -0.14, -0.16),
            new THREE.Vector3(side * 0.28, -0.48, -0.18),
            new THREE.Vector3(side * 0.22, -0.88, -0.12),
          ]
        : [
            new THREE.Vector3(0, 0, 0),
            new THREE.Vector3(side * 0.18, -0.08, -0.1),
            new THREE.Vector3(side * 0.34, -0.38, -0.12),
            new THREE.Vector3(side * 0.3, -0.78, -0.06),
          ],
      sub ? 0.048 : 0.058,
      0.012,
      20,
      8,
      1.15
    );

  const makeBunnyEar = (side: -1 | 1) =>
    createTaperedTube(
      [
        new THREE.Vector3(side * 0.04, 0, 0),
        new THREE.Vector3(side * 0.09, 0.14, -0.02),
        new THREE.Vector3(side * 0.14, 0.3, -0.04),
        new THREE.Vector3(side * 0.16, 0.42, -0.03),
      ],
      0.036,
      0.022,
      14,
      7,
      1.35
    );

  const geometries: ChibiAnimeGeometries = {
    headBase: new THREE.SphereGeometry(0.245, 24, 18),
    facePatch: new THREE.CylinderGeometry(
      0.249,
      0.236,
      0.33,
      28,
      1,
      true,
      -Math.PI * 0.42,
      Math.PI * 0.84
    ),

    rimuruOnesieTorso: new THREE.LatheGeometry(onesiePts, 22),
    penguinHoodDome: new THREE.SphereGeometry(0.325, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.68),
    penguinHoodRim: new THREE.TorusGeometry(0.268, 0.05, 10, 24),
    penguinBeak: new THREE.ConeGeometry(0.088, 0.13, 4),
    penguinHoodEyeRing: new THREE.SphereGeometry(0.044, 10, 8),
    penguinHoodEyePupil: new THREE.SphereGeometry(0.032, 10, 8),
    penguinHoodBlush: new THREE.SphereGeometry(0.026, 8, 6),
    penguinFlipperSleeve: new THREE.LatheGeometry(flipperPts, 14),
    penguinFoot: new THREE.SphereGeometry(0.092, 12, 10),
    rimuruBangCenter: createTaperedTube(
      [
        new THREE.Vector3(0, 0.22, 0.15),
        new THREE.Vector3(0, 0.15, 0.245),
        new THREE.Vector3(-0.01, 0.07, 0.256),
      ],
      0.044,
      0.01,
      10,
      6
    ),
    rimuruBangL: createTaperedTube(
      [
        new THREE.Vector3(-0.09, 0.21, 0.14),
        new THREE.Vector3(-0.11, 0.14, 0.238),
        new THREE.Vector3(-0.115, 0.06, 0.248),
      ],
      0.042,
      0.01,
      10,
      6
    ),
    rimuruBangR: createTaperedTube(
      [
        new THREE.Vector3(0.09, 0.21, 0.14),
        new THREE.Vector3(0.11, 0.14, 0.238),
        new THREE.Vector3(0.115, 0.06, 0.248),
      ],
      0.042,
      0.01,
      10,
      6
    ),
    rimuruSideLockL: createTaperedTube(
      [
        new THREE.Vector3(-0.19, 0.15, 0.1),
        new THREE.Vector3(-0.22, -0.02, 0.14),
        new THREE.Vector3(-0.19, -0.22, 0.13),
      ],
      0.05,
      0.014,
      12,
      6
    ),
    rimuruSideLockR: createTaperedTube(
      [
        new THREE.Vector3(0.19, 0.15, 0.1),
        new THREE.Vector3(0.22, -0.02, 0.14),
        new THREE.Vector3(0.19, -0.22, 0.13),
      ],
      0.05,
      0.014,
      12,
      6
    ),

    slimeSplashDisc: new THREE.CircleGeometry(1.15, 32),
    slimeMistVeil: new THREE.CylinderGeometry(0.62, 0.78, 1.55, 18, 1, true),
    slimeBubbleGeo: new THREE.SphereGeometry(0.085, 10, 8),

    astolfoTorso: new THREE.LatheGeometry(astolfoTorsoPts, 20),
    astolfoSkirtBell: new THREE.LatheGeometry(astolfoSkirtPts, 28),
    astolfoPetticoat: new THREE.LatheGeometry(astolfoPetticoatPts, 22),
    astolfoHairCap: new THREE.SphereGeometry(0.268, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.66),
    astolfoBang0: createTaperedTube(
      [
        new THREE.Vector3(0, 0.24, 0.14),
        new THREE.Vector3(0.01, 0.16, 0.25),
        new THREE.Vector3(-0.02, 0.075, 0.262),
      ],
      0.046,
      0.008,
      10,
      6
    ),
    astolfoBang1: createTaperedTube(
      [
        new THREE.Vector3(-0.085, 0.23, 0.13),
        new THREE.Vector3(-0.1, 0.15, 0.242),
        new THREE.Vector3(-0.11, 0.07, 0.252),
      ],
      0.044,
      0.008,
      10,
      6
    ),
    astolfoBang2: createTaperedTube(
      [
        new THREE.Vector3(0.085, 0.23, 0.13),
        new THREE.Vector3(0.1, 0.15, 0.242),
        new THREE.Vector3(0.11, 0.07, 0.252),
      ],
      0.044,
      0.008,
      10,
      6
    ),
    astolfoBang3: createTaperedTube(
      [
        new THREE.Vector3(-0.16, 0.2, 0.1),
        new THREE.Vector3(-0.2, 0.1, 0.19),
        new THREE.Vector3(-0.22, -0.02, 0.21),
      ],
      0.044,
      0.01,
      10,
      6
    ),
    astolfoSideL: createTaperedTube(
      [
        new THREE.Vector3(-0.21, 0.15, 0.08),
        new THREE.Vector3(-0.245, -0.02, 0.13),
        new THREE.Vector3(-0.22, -0.22, 0.11),
      ],
      0.048,
      0.012,
      12,
      6
    ),
    astolfoSideR: createTaperedTube(
      [
        new THREE.Vector3(0.21, 0.15, 0.08),
        new THREE.Vector3(0.245, -0.02, 0.13),
        new THREE.Vector3(0.22, -0.22, 0.11),
      ],
      0.048,
      0.012,
      12,
      6
    ),
    // Astolfo's signature crisp white side hair streak on viewer's right (+X)
    astolfoWhiteStreak: createTaperedTube(
      [
        new THREE.Vector3(0.18, 0.2, 0.08),
        new THREE.Vector3(0.255, 0.08, 0.13),
        new THREE.Vector3(0.28, -0.08, 0.12),
      ],
      0.044,
      0.01,
      12,
      6
    ),
    astolfoTwinTailL: makeAstolfoTail(-1, false),
    astolfoTwinTailR: makeAstolfoTail(1, false),
    astolfoTwinTailSubL: makeAstolfoTail(-1, true),
    astolfoTwinTailSubR: makeAstolfoTail(1, true),
    astolfoBunnyEarL: makeBunnyEar(-1),
    astolfoBunnyEarR: makeBunnyEar(1),
    astolfoGauntletCuff: new THREE.LatheGeometry(gauntletPts, 14),
    astolfoStarFin: new THREE.ConeGeometry(0.048, 0.16, 4),
    astolfoArmBand: new THREE.CylinderGeometry(0.068, 0.068, 0.055, 10),
    astolfoSwordBlade: new THREE.BoxGeometry(0.052, 0.96, 0.018),
    astolfoSwordGuard: new THREE.BoxGeometry(0.2, 0.042, 0.045),
    astolfoSwordHilt: new THREE.CylinderGeometry(0.022, 0.022, 0.2, 8),
  };

  const textures: ChibiAnimeTextures = {
    rimuruPenguinFaceTex,
    rimuruPenguinTorsoTex,
    slimeSplashTex,
    astolfoFaceTex,
    astolfoBodiceTex,
    astolfoSkirtTex,
  };

  const materials: ChibiAnimeMaterials = {
    skinSmooth: new THREE.MeshStandardMaterial({ color: '#fde4d4', roughness: 0.62, metalness: 0.02 }),
    rimuruPenguinFaceMat: new THREE.MeshStandardMaterial({
      map: rimuruPenguinFaceTex ?? undefined,
      color: '#ffffff',
      roughness: 0.52,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
    rimuruPenguinTorsoMat: new THREE.MeshStandardMaterial({
      map: rimuruPenguinTorsoTex ?? undefined,
      color: '#ffffff',
      roughness: 0.72,
    }),
    penguinNavy: new THREE.MeshStandardMaterial({ color: '#1f305c', roughness: 0.74 }),
    penguinYellow: new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.52 }),
    penguinWhite: new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.6 }),
    penguinEyeBlack: new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.35 }),
    penguinBlushPink: new THREE.MeshStandardMaterial({ color: '#f9a8d4', roughness: 0.6 }),
    rimuruSkyHair: new THREE.MeshStandardMaterial({ color: '#7dd3fc', roughness: 0.44, metalness: 0.08 }),
    slimeSplashMat: new THREE.MeshBasicMaterial({
      map: slimeSplashTex ?? undefined,
      color: '#38bdf8',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    }),
    slimeMistMat: new THREE.MeshBasicMaterial({
      color: '#0284c7',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    }),
    slimeBubbleMat: new THREE.MeshStandardMaterial({
      color: '#7dd3fc',
      emissive: '#38bdf8',
      emissiveIntensity: 0.9,
      transparent: true,
      opacity: 0.88,
      roughness: 0.15,
      toneMapped: false,
    }),

    astolfoFaceMat: new THREE.MeshStandardMaterial({
      map: astolfoFaceTex ?? undefined,
      color: '#ffffff',
      roughness: 0.52,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
    astolfoBodiceMat: new THREE.MeshStandardMaterial({
      map: astolfoBodiceTex ?? undefined,
      color: '#ffffff',
      roughness: 0.58,
    }),
    astolfoSkirtMat: new THREE.MeshStandardMaterial({
      map: astolfoSkirtTex ?? undefined,
      color: '#ffffff',
      roughness: 0.56,
      side: THREE.DoubleSide,
    }),
    astolfoPinkHair: new THREE.MeshStandardMaterial({ color: '#f497b6', roughness: 0.42, metalness: 0.08 }),
    astolfoWhiteStreakMat: new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.44 }),
    astolfoBunnyBlack: new THREE.MeshStandardMaterial({ color: '#1c1a24', roughness: 0.54 }),
    astolfoBowGreen: new THREE.MeshStandardMaterial({ color: '#1e3a2f', roughness: 0.6 }),
    astolfoGoldTrim: new THREE.MeshStandardMaterial({
      color: '#facc15',
      emissive: '#a16207',
      emissiveIntensity: 0.25,
      roughness: 0.28,
      metalness: 0.78,
    }),
    astolfoCrimsonBand: new THREE.MeshStandardMaterial({ color: '#991b1b', roughness: 0.58 }),
    astolfoWhiteArmor: new THREE.MeshStandardMaterial({
      color: '#f8fafc',
      roughness: 0.34,
      metalness: 0.22,
      side: THREE.DoubleSide,
    }),
    astolfoSwordSilver: new THREE.MeshStandardMaterial({
      color: '#e2e8f0',
      roughness: 0.22,
      metalness: 0.85,
    }),
    astolfoSwordBlue: new THREE.MeshStandardMaterial({
      color: '#bae6fd',
      emissive: '#38bdf8',
      emissiveIntensity: 0.35,
      roughness: 0.28,
      metalness: 0.4,
    }),
  };

  return { geometries, textures, materials };
}

function disposeChibiAnimeAssets(assets: ChibiAnimeAssets): void {
  Object.values(assets.geometries).forEach((geo) => geo.dispose());
  Object.values(assets.textures).forEach((tex) => tex?.dispose());
  Object.values(assets.materials).forEach((mat) => mat.dispose());
}

let activeChibiAssets: ChibiAnimeAssets | null = null;
let chibiRefCount = 0;

export function acquireChibiAnimeAssets(): ChibiAnimeAssets {
  if (!activeChibiAssets) {
    activeChibiAssets = createChibiAnimeAssets();
  }
  chibiRefCount += 1;
  return activeChibiAssets;
}

export function releaseChibiAnimeAssets(): void {
  chibiRefCount = Math.max(0, chibiRefCount - 1);
  if (chibiRefCount === 0 && activeChibiAssets) {
    disposeChibiAnimeAssets(activeChibiAssets);
    activeChibiAssets = null;
  }
}

export function useChibiAnimeAssets(enabled = true): ChibiAnimeAssets | null {
  const [assets, setAssets] = useState<ChibiAnimeAssets | null>(null);

  useLayoutEffect(() => {
    if (!enabled) {
      setAssets(null);
      return;
    }
    const acquired = acquireChibiAnimeAssets();
    setAssets(acquired);
    return () => {
      releaseChibiAnimeAssets();
    };
  }, [enabled]);

  return assets;
}
