import { useLayoutEffect, useState } from 'react';
import * as THREE from 'three';

export interface KurumiGeometries {
  headBase: THREE.SphereGeometry;
  facePatch: THREE.CylinderGeometry;
  chibiTorso: THREE.LatheGeometry;
  astralSkirtBell: THREE.LatheGeometry;
  astralOverskirt: THREE.LatheGeometry;
  casualSkirtBell: THREE.LatheGeometry;
  petticoatRuffle: THREE.LatheGeometry;

  chibiLimbUpper: THREE.CylinderGeometry;
  chibiLimbForearm: THREE.CylinderGeometry;
  chibiThigh: THREE.CylinderGeometry;
  chibiShin: THREE.CylinderGeometry;
  chibiBootShaft: THREE.CylinderGeometry;
  chibiBootToe: THREE.SphereGeometry;
  chibiHand: THREE.SphereGeometry;

  hairCap: THREE.SphereGeometry;
  bangCenter: THREE.BufferGeometry;
  bangLeft: THREE.BufferGeometry;
  bangRight: THREE.BufferGeometry;
  bangOuterL: THREE.BufferGeometry;
  bangOuterR: THREE.BufferGeometry;
  sideLockL: THREE.BufferGeometry;
  sideLockR: THREE.BufferGeometry;

  twinTailMainL: THREE.BufferGeometry;
  twinTailMainR: THREE.BufferGeometry;
  twinTailSecondaryL: THREE.BufferGeometry;
  twinTailSecondaryR: THREE.BufferGeometry;
  twinTailWispL: THREE.BufferGeometry;
  twinTailWispR: THREE.BufferGeometry;

  looseHairCurtain: THREE.LatheGeometry;
  looseHairLock0: THREE.BufferGeometry;
  looseHairLock1: THREE.BufferGeometry;
  looseHairLock2: THREE.BufferGeometry;
  looseHairLock3: THREE.BufferGeometry;
  looseHairLock4: THREE.BufferGeometry;

  headdressArch: THREE.TorusGeometry;
  headdressLattice: THREE.TorusGeometry;
  headdressRibbonL: THREE.BufferGeometry;
  headdressRibbonR: THREE.BufferGeometry;

  roseCupOuter: THREE.LatheGeometry;
  roseCupMid: THREE.LatheGeometry;
  roseBudCore: THREE.SphereGeometry;

  flintlockStock: THREE.BoxGeometry;
  flintlockBarrel: THREE.CylinderGeometry;
  flintlockMuzzle: THREE.CylinderGeometry;
  flintlockHammer: THREE.BoxGeometry;

  musketStock: THREE.BoxGeometry;
  musketBarrel: THREE.CylinderGeometry;
  musketMuzzle: THREE.CylinderGeometry;
  musketBand: THREE.CylinderGeometry;

  zafkielHaloDisc: THREE.CircleGeometry;
  zafkielGroundSigil: THREE.CircleGeometry;
  shadowMistVeil: THREE.CylinderGeometry;
  rosePetalSingle: THREE.BufferGeometry;
}

export interface KurumiTextures {
  faceSpiritTex: THREE.CanvasTexture | null;
  faceCasualTex: THREE.CanvasTexture | null;
  astralSkirtTex: THREE.CanvasTexture | null;
  astralBodiceTex: THREE.CanvasTexture | null;
  casualSkirtTex: THREE.CanvasTexture | null;
  zafkielClockTex: THREE.CanvasTexture | null;
}

export interface KurumiMaterials {
  skinSmooth: THREE.MeshStandardMaterial;
  hairGlossy: THREE.MeshStandardMaterial;
  faceSpiritMat: THREE.MeshStandardMaterial;
  faceCasualMat: THREE.MeshStandardMaterial;
  astralSkirtMat: THREE.MeshStandardMaterial;
  astralBodiceMat: THREE.MeshStandardMaterial;
  astralBlackVelvet: THREE.MeshStandardMaterial;
  casualSkirtMat: THREE.MeshStandardMaterial;
  casualWhiteLace: THREE.MeshStandardMaterial;
  roseVelvetOuter: THREE.MeshStandardMaterial;
  roseVelvetInner: THREE.MeshStandardMaterial;
  eyepatchWhite: THREE.MeshStandardMaterial;
  gunWoodDark: THREE.MeshStandardMaterial;
  gunBrassGold: THREE.MeshStandardMaterial;
  zafkielHaloMat: THREE.MeshBasicMaterial;
  zafkielGroundMat: THREE.MeshBasicMaterial;
  shadowMistMat: THREE.MeshBasicMaterial;
  rosePetalMat: THREE.MeshStandardMaterial;
}

export interface KurumiAssets {
  geometries: KurumiGeometries;
  textures: KurumiTextures;
  materials: KurumiMaterials;
}

function createTaperedTube(
  points: THREE.Vector3[],
  radiusStart: number,
  radiusEnd: number,
  tubularSegments = 20,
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

function createCurvedRosePetal(): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(0.085, 0.11, 2, 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    pos.setZ(i, -(x * x * 14 + y * y * 8));
  }
  pos.needsUpdate = true;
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

function drawRubyEye(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, flipWing = false) {
  ctx.save();
  // White sclera
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(cx, cy, r * 1.06, r * 0.96, 0, 0, Math.PI * 2);
  ctx.fill();

  // Deep burgundy-to-ruby iris gradient
  const grad = ctx.createRadialGradient(cx, cy - r * 0.15, r * 0.1, cx, cy + r * 0.1, r * 0.85);
  grad.addColorStop(0, '#4c0519');
  grad.addColorStop(0.55, '#be123c');
  grad.addColorStop(0.85, '#f43f5e');
  grad.addColorStop(1, '#3b0712');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(cx, cy + r * 0.04, r * 0.78, r * 0.82, 0, 0, Math.PI * 2);
  ctx.fill();

  // Lower luminous crimson crescent
  ctx.fillStyle = 'rgba(255, 130, 160, 0.55)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + r * 0.44, r * 0.44, r * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();

  // Pupil
  ctx.fillStyle = '#140308';
  ctx.beginPath();
  ctx.ellipse(cx, cy + r * 0.02, r * 0.32, r * 0.38, 0, 0, Math.PI * 2);
  ctx.fill();

  // Twin sparkling anime catchlights
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx - r * 0.34, cy - r * 0.32, r * 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx + r * 0.3, cy + r * 0.28, r * 0.1, 0, Math.PI * 2);
  ctx.fill();

  // Thick gothic winged upper eyelash
  ctx.strokeStyle = '#110a0f';
  ctx.lineWidth = r * 0.26;
  ctx.lineCap = 'round';
  ctx.beginPath();
  const dir = flipWing ? 1 : -1;
  ctx.moveTo(cx + dir * r * 1.18, cy - r * 0.15);
  ctx.quadraticCurveTo(cx, cy - r * 1.18, cx - dir * r * 1.0, cy - r * 0.2);
  ctx.stroke();

  // Delicate lower lash
  ctx.lineWidth = r * 0.08;
  ctx.beginPath();
  ctx.arc(cx, cy + r * 0.1, r * 0.88, Math.PI * 0.22, Math.PI * 0.78);
  ctx.stroke();
  ctx.restore();
}

function drawClockEye(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  ctx.save();
  // White sclera
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(cx, cy, r * 1.06, r * 0.96, 0, 0, Math.PI * 2);
  ctx.fill();

  // Glowing golden Zafkiel iris
  const grad = ctx.createRadialGradient(cx, cy, r * 0.08, cx, cy, r * 0.86);
  grad.addColorStop(0, '#fef08a');
  grad.addColorStop(0.55, '#f59e0b');
  grad.addColorStop(0.88, '#d97706');
  grad.addColorStop(1, '#78350f');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(cx, cy + r * 0.04, r * 0.8, r * 0.84, 0, 0, Math.PI * 2);
  ctx.fill();

  // Inner clock ring + 12 radial ticks
  ctx.strokeStyle = '#1c1208';
  ctx.lineWidth = r * 0.07;
  ctx.beginPath();
  ctx.arc(cx, cy + r * 0.04, r * 0.62, 0, Math.PI * 2);
  ctx.stroke();

  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.lineWidth = i % 3 === 0 ? r * 0.08 : r * 0.045;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r * 0.44, cy + r * 0.04 + Math.sin(a) * r * 0.44);
    ctx.lineTo(cx + Math.cos(a) * r * 0.64, cy + r * 0.04 + Math.sin(a) * r * 0.64);
    ctx.stroke();
  }

  // Clock hands (10:10)
  ctx.lineWidth = r * 0.1;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, cy + r * 0.04);
  ctx.lineTo(cx - r * 0.34, cy - r * 0.22);
  ctx.moveTo(cx, cy + r * 0.04);
  ctx.lineTo(cx + r * 0.38, cy - r * 0.16);
  ctx.stroke();

  // Center pin & highlights
  ctx.fillStyle = '#1c1208';
  ctx.beginPath();
  ctx.arc(cx, cy + r * 0.04, r * 0.1, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx - r * 0.32, cy - r * 0.3, r * 0.18, 0, Math.PI * 2);
  ctx.fill();

  // Winged gothic upper eyelash (mirrored on viewer's right)
  ctx.strokeStyle = '#110a0f';
  ctx.lineWidth = r * 0.26;
  ctx.beginPath();
  ctx.moveTo(cx + r * 1.18, cy - r * 0.15);
  ctx.quadraticCurveTo(cx, cy - r * 1.18, cx - r * 1.0, cy - r * 0.2);
  ctx.stroke();

  ctx.lineWidth = r * 0.08;
  ctx.beginPath();
  ctx.arc(cx, cy + r * 0.1, r * 0.88, Math.PI * 0.22, Math.PI * 0.78);
  ctx.stroke();
  ctx.restore();
}

function createKurumiAssets(): KurumiAssets {
  // 1. High-Res Procedural CanvasTextures
  const faceSpiritTex = drawCanvasTexture(512, (ctx, s) => {
    ctx.fillStyle = '#fde4d4';
    ctx.fillRect(0, 0, s, s);

    // Subtle soft anime chin/cheek shading
    const bg = ctx.createRadialGradient(s * 0.5, s * 0.52, s * 0.08, s * 0.5, s * 0.5, s * 0.52);
    bg.addColorStop(0, 'rgba(255, 245, 238, 0.45)');
    bg.addColorStop(1, 'rgba(235, 185, 165, 0.28)');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, s, s);

    // Soft rosy cheek blush
    for (const bx of [s * 0.26, s * 0.74]) {
      const bl = ctx.createRadialGradient(bx, s * 0.64, 4, bx, s * 0.64, s * 0.095);
      bl.addColorStop(0, 'rgba(244, 114, 150, 0.42)');
      bl.addColorStop(1, 'rgba(244, 114, 150, 0)');
      ctx.fillStyle = bl;
      ctx.beginPath();
      ctx.ellipse(bx, s * 0.64, s * 0.095, s * 0.055, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Viewer's LEFT (u ~ 0.31): Crimson ruby eye; Viewer's RIGHT (u ~ 0.69): Golden Zafkiel clock eye
    drawRubyEye(ctx, s * 0.31, s * 0.48, s * 0.095, false);
    drawClockEye(ctx, s * 0.69, s * 0.48, s * 0.095);

    // Sleek dark anime eyebrows (playful mischievous angle)
    ctx.strokeStyle = '#181018';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(s * 0.21, s * 0.31);
    ctx.quadraticCurveTo(s * 0.31, s * 0.28, s * 0.41, s * 0.34);
    ctx.moveTo(s * 0.59, s * 0.34);
    ctx.quadraticCurveTo(s * 0.69, s * 0.28, s * 0.79, s * 0.31);
    ctx.stroke();

    // Dainty nose dot
    ctx.fillStyle = '#d49a80';
    ctx.beginPath();
    ctx.ellipse(s * 0.5, s * 0.62, 4, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Mischievous playful Spirit smirk
    ctx.strokeStyle = '#7c2d3b';
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.moveTo(s * 0.41, s * 0.735);
    ctx.quadraticCurveTo(s * 0.5, s * 0.795, s * 0.6, s * 0.725);
    ctx.stroke();
  });

  const faceCasualTex = drawCanvasTexture(512, (ctx, s) => {
    ctx.fillStyle = '#fde4d4';
    ctx.fillRect(0, 0, s, s);

    const bg = ctx.createRadialGradient(s * 0.5, s * 0.52, s * 0.08, s * 0.5, s * 0.5, s * 0.52);
    bg.addColorStop(0, 'rgba(255, 245, 238, 0.45)');
    bg.addColorStop(1, 'rgba(235, 185, 165, 0.26)');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, s, s);

    // Soft rosy cheek blush
    for (const bx of [s * 0.26, s * 0.74]) {
      const bl = ctx.createRadialGradient(bx, s * 0.64, 4, bx, s * 0.64, s * 0.1);
      bl.addColorStop(0, 'rgba(244, 114, 150, 0.5)');
      bl.addColorStop(1, 'rgba(244, 114, 150, 0)');
      ctx.fillStyle = bl;
      ctx.beginPath();
      ctx.ellipse(bx, s * 0.64, s * 0.1, s * 0.06, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Viewer's LEFT (u ~ 0.31): Open sparkling ruby-crimson anime eye
    drawRubyEye(ctx, s * 0.31, s * 0.48, s * 0.095, false);

    // Soft gentle left eyebrow
    ctx.strokeStyle = '#181018';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(s * 0.21, s * 0.32);
    ctx.quadraticCurveTo(s * 0.31, s * 0.28, s * 0.41, s * 0.32);
    ctx.stroke();

    // White medical eyepatch straps across face to viewer's right (u ~ 0.69)
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(0, s * 0.36);
    ctx.lineTo(s, s * 0.4);
    ctx.moveTo(0, s * 0.65);
    ctx.lineTo(s, s * 0.56);
    ctx.stroke();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, s * 0.37);
    ctx.lineTo(s, s * 0.41);
    ctx.moveTo(0, s * 0.66);
    ctx.lineTo(s, s * 0.57);
    ctx.stroke();

    // Crisp white medical gauze eyepatch over viewer's right eye
    const px = s * 0.55;
    const py = s * 0.36;
    const pw = s * 0.27;
    const ph = s * 0.22;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.18)';
    ctx.beginPath();
    ctx.roundRect(px - 3, py + 5, pw + 6, ph + 4, 24);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(px, py, pw, ph, 22);
    ctx.fill();
    ctx.stroke();

    // Quilted gauze inner stitching dots
    ctx.strokeStyle = '#cbd5e1';
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(px + 14, py + 12, pw - 28, ph - 24, 14);
    ctx.stroke();
    ctx.setLineDash([]);

    // Dainty nose + sweet gentle smile (NO Pocky, NO sweatdrop)
    ctx.fillStyle = '#d49a80';
    ctx.beginPath();
    ctx.ellipse(s * 0.5, s * 0.62, 4, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#9f3b4d';
    ctx.lineWidth = 5.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(s * 0.44, s * 0.745);
    ctx.quadraticCurveTo(s * 0.5, s * 0.785, s * 0.56, s * 0.745);
    ctx.stroke();
  });

  const astralSkirtTex = drawCanvasTexture(512, (ctx, s) => {
    // Crimson-vermilion fading to blazing amber-orange
    const grad = ctx.createLinearGradient(0, 0, 0, s);
    grad.addColorStop(0, '#b91c1c');
    grad.addColorStop(0.35, '#dc2626');
    grad.addColorStop(0.68, '#ea580c');
    grad.addColorStop(0.88, '#f59e0b');
    grad.addColorStop(1, '#181016');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, s, s);

    // Subtle vertical pleat shadows
    for (let i = 0; i < 16; i++) {
      const x = (i / 16) * s;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.12)' : 'rgba(255,220,160,0.08)';
      ctx.fillRect(x, 0, s / 16, s);
    }

    // Two bold jagged black flame-zigzag bands (iconic Astral Dress Elohim print)
    const drawZigzagBand = (baseY: number, amp: number, thickness: number, teeth: number) => {
      ctx.fillStyle = '#120b10';
      ctx.beginPath();
      const step = s / teeth;
      ctx.moveTo(0, baseY);
      for (let i = 0; i < teeth; i++) {
        ctx.lineTo((i + 0.5) * step, baseY - amp);
        ctx.lineTo((i + 1) * step, baseY);
      }
      for (let i = teeth; i >= 0; i--) {
        ctx.lineTo(i * step, baseY + thickness);
        if (i > 0) ctx.lineTo((i - 0.5) * step, baseY + thickness - amp * 0.7);
      }
      ctx.closePath();
      ctx.fill();
    };
    drawZigzagBand(s * 0.42, 42, 40, 12);
    drawZigzagBand(s * 0.76, 48, 46, 12);

    // Bottom scalloped jet-black gothic lace border
    ctx.fillStyle = '#0f090e';
    ctx.fillRect(0, s * 0.9, s, s * 0.1);
  });

  const astralBodiceTex = drawCanvasTexture(512, (ctx, s) => {
    ctx.fillStyle = '#140c12';
    ctx.fillRect(0, 0, s, s);

    // Upper crimson-orange ruffled edge
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(0, 0, s, s * 0.12);

    // Front crimson criss-cross corset lacing centered at u = 0.5
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 10;
    const cx = s * 0.5;
    for (let row = 0; row < 4; row++) {
      const y1 = s * (0.22 + row * 0.16);
      const y2 = y1 + s * 0.14;
      ctx.beginPath();
      ctx.moveTo(cx - 42, y1);
      ctx.lineTo(cx + 42, y2);
      ctx.moveTo(cx + 42, y1);
      ctx.lineTo(cx - 42, y2);
      ctx.stroke();
    }
  });

  const casualSkirtTex = drawCanvasTexture(512, (ctx, s) => {
    ctx.fillStyle = '#15131c';
    ctx.fillRect(0, 0, s, s);

    // Subtle pleated velvet shading
    for (let i = 0; i < 16; i++) {
      const x = (i / 16) * s;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.22)';
      ctx.fillRect(x, 0, s / 16, s);
    }

    // Crisp scalloped white eyelet-lace lower hem
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, s * 0.84, s, s * 0.16);
    ctx.fillStyle = '#15131c';
    for (let i = 0; i < 16; i++) {
      const cx = (i + 0.5) * (s / 16);
      ctx.beginPath();
      ctx.arc(cx, s * 0.84, s / 34, 0, Math.PI, false);
      ctx.fill();
    }
    // Delicate upper white lace trim line
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 6;
    ctx.setLineDash([12, 8]);
    ctx.beginPath();
    ctx.moveTo(0, s * 0.81);
    ctx.lineTo(s, s * 0.81);
    ctx.stroke();
    ctx.setLineDash([]);
  });

  const zafkielClockTex = drawCanvasTexture(512, (ctx, s) => {
    ctx.clearRect(0, 0, s, s);
    const cx = s / 2;
    const cy = s / 2;

    // Subtle dark crimson-gold dial backing glow
    const glow = ctx.createRadialGradient(cx, cy, s * 0.18, cx, cy, s * 0.48);
    glow.addColorStop(0, 'rgba(251, 191, 36, 0.14)');
    glow.addColorStop(0.7, 'rgba(185, 28, 28, 0.24)');
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, s * 0.48, 0, Math.PI * 2);
    ctx.fill();

    // Outer & inner golden ornate rings
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(cx, cy, s * 0.44, 0, Math.PI * 2);
    ctx.stroke();

    ctx.lineWidth = 5;
    ctx.strokeStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(cx, cy, s * 0.32, 0, Math.PI * 2);
    ctx.stroke();

    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, s * 0.16, 0, Math.PI * 2);
    ctx.stroke();

    // 12 Roman numerals around the dial
    const numerals = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
    ctx.fillStyle = '#fef08a';
    ctx.font = 'bold 30px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2 - Math.PI / 2;
      const nx = cx + Math.cos(angle) * s * 0.38;
      const ny = cy + Math.sin(angle) * s * 0.38;
      ctx.save();
      ctx.translate(nx, ny);
      ctx.rotate(angle + Math.PI / 2);
      ctx.fillText(numerals[i], 0, 0);
      ctx.restore();

      // Filigree spokes
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(angle) * s * 0.16, cy + Math.sin(angle) * s * 0.16);
      ctx.lineTo(cx + Math.cos(angle) * s * 0.31, cy + Math.sin(angle) * s * 0.31);
      ctx.stroke();
    }
  });

  // 2. Smooth Sculpted Nendoroid-Chibi Geometries
  const torsoPts = [
    new THREE.Vector2(0.22, 0.0),
    new THREE.Vector2(0.165, 0.16),
    new THREE.Vector2(0.155, 0.28),
    new THREE.Vector2(0.215, 0.46),
    new THREE.Vector2(0.195, 0.58),
    new THREE.Vector2(0.11, 0.65),
  ];

  const astralSkirtPts = [
    new THREE.Vector2(0.56, -0.42),
    new THREE.Vector2(0.51, -0.26),
    new THREE.Vector2(0.41, -0.08),
    new THREE.Vector2(0.26, 0.06),
    new THREE.Vector2(0.175, 0.12),
  ];

  const astralOverskirtPts = [
    new THREE.Vector2(0.41, -0.14),
    new THREE.Vector2(0.35, -0.03),
    new THREE.Vector2(0.24, 0.07),
    new THREE.Vector2(0.185, 0.12),
  ];

  const casualSkirtPts = [
    new THREE.Vector2(0.53, -0.4),
    new THREE.Vector2(0.48, -0.24),
    new THREE.Vector2(0.38, -0.06),
    new THREE.Vector2(0.24, 0.06),
    new THREE.Vector2(0.175, 0.12),
  ];

  const petticoatPts = [
    new THREE.Vector2(0.52, -0.45),
    new THREE.Vector2(0.47, -0.35),
    new THREE.Vector2(0.39, -0.24),
  ];

  const looseHairPts = [
    new THREE.Vector2(0.34, -0.78),
    new THREE.Vector2(0.32, -0.48),
    new THREE.Vector2(0.28, -0.18),
    new THREE.Vector2(0.26, 0.06),
  ];

  const roseOuterPts = [
    new THREE.Vector2(0.015, 0.0),
    new THREE.Vector2(0.058, 0.018),
    new THREE.Vector2(0.064, 0.042),
    new THREE.Vector2(0.048, 0.05),
  ];

  const roseMidPts = [
    new THREE.Vector2(0.01, 0.01),
    new THREE.Vector2(0.038, 0.028),
    new THREE.Vector2(0.042, 0.052),
    new THREE.Vector2(0.028, 0.058),
  ];

  // Sweeping twin-tail curves (anchored at pivot [0, 0, 0] -> rise slightly, sweep OUT and cascade DOWN!)
  const makeTwinTailMain = (side: -1 | 1) =>
    createTaperedTube(
      [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(side * 0.14, 0.06, -0.04),
        new THREE.Vector3(side * 0.28, -0.14, -0.08),
        new THREE.Vector3(side * 0.34, -0.46, -0.06),
        new THREE.Vector3(side * 0.26, -0.82, -0.02),
      ],
      0.068,
      0.014,
      22,
      8,
      1.18
    );

  const makeTwinTailSub = (side: -1 | 1) =>
    createTaperedTube(
      [
        new THREE.Vector3(0, -0.02, -0.02),
        new THREE.Vector3(side * 0.1, -0.04, -0.09),
        new THREE.Vector3(side * 0.22, -0.32, -0.14),
        new THREE.Vector3(side * 0.28, -0.64, -0.12),
        new THREE.Vector3(side * 0.21, -0.92, -0.08),
      ],
      0.056,
      0.01,
      20,
      8,
      1.12
    );

  const makeTwinTailWisp = (side: -1 | 1) =>
    createTaperedTube(
      [
        new THREE.Vector3(0, 0.01, 0.01),
        new THREE.Vector3(side * 0.18, 0.04, -0.02),
        new THREE.Vector3(side * 0.36, -0.18, -0.04),
        new THREE.Vector3(side * 0.42, -0.48, 0.0),
      ],
      0.036,
      0.008,
      16,
      6,
      1.05
    );

  const makeHeaddressRibbon = (side: -1 | 1) =>
    createTaperedTube(
      [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(side * 0.05, -0.09, 0.01),
        new THREE.Vector3(side * 0.09, -0.22, 0.02),
        new THREE.Vector3(side * 0.06, -0.34, 0.01),
      ],
      0.018,
      0.022,
      12,
      5,
      1.0
    );

  const makeLooseLock = (xOff: number, zOff: number, len: number) =>
    createTaperedTube(
      [
        new THREE.Vector3(xOff * 0.65, 0.04, zOff),
        new THREE.Vector3(xOff * 0.9, -len * 0.35, zOff - 0.04),
        new THREE.Vector3(xOff * 1.05, -len * 0.72, zOff - 0.02),
        new THREE.Vector3(xOff * 0.95, -len, zOff + 0.02),
      ],
      0.052,
      0.012,
      16,
      7,
      1.1
    );

  const geometries: KurumiGeometries = {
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
    chibiTorso: new THREE.LatheGeometry(torsoPts, 20),
    astralSkirtBell: new THREE.LatheGeometry(astralSkirtPts, 28),
    astralOverskirt: new THREE.LatheGeometry(astralOverskirtPts, 24),
    casualSkirtBell: new THREE.LatheGeometry(casualSkirtPts, 28),
    petticoatRuffle: new THREE.LatheGeometry(petticoatPts, 24),

    chibiLimbUpper: new THREE.CylinderGeometry(0.054, 0.048, 0.31, 12),
    chibiLimbForearm: new THREE.CylinderGeometry(0.046, 0.038, 0.32, 12),
    chibiThigh: new THREE.CylinderGeometry(0.072, 0.06, 0.35, 12),
    chibiShin: new THREE.CylinderGeometry(0.058, 0.048, 0.34, 12),
    chibiBootShaft: new THREE.CylinderGeometry(0.064, 0.054, 0.24, 12),
    chibiBootToe: new THREE.SphereGeometry(0.074, 12, 10),
    chibiHand: new THREE.SphereGeometry(0.052, 10, 8),

    hairCap: new THREE.SphereGeometry(0.264, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.66),
    bangCenter: createTaperedTube(
      [
        new THREE.Vector3(0, 0.23, 0.14),
        new THREE.Vector3(0, 0.17, 0.245),
        new THREE.Vector3(-0.01, 0.085, 0.258),
      ],
      0.042,
      0.008,
      10,
      6
    ),
    bangLeft: createTaperedTube(
      [
        new THREE.Vector3(-0.08, 0.22, 0.13),
        new THREE.Vector3(-0.095, 0.16, 0.235),
        new THREE.Vector3(-0.1, 0.08, 0.246),
      ],
      0.04,
      0.008,
      10,
      6
    ),
    bangRight: createTaperedTube(
      [
        new THREE.Vector3(0.08, 0.22, 0.13),
        new THREE.Vector3(0.095, 0.16, 0.235),
        new THREE.Vector3(0.1, 0.08, 0.246),
      ],
      0.04,
      0.008,
      10,
      6
    ),
    bangOuterL: createTaperedTube(
      [
        new THREE.Vector3(-0.15, 0.2, 0.1),
        new THREE.Vector3(-0.185, 0.12, 0.195),
        new THREE.Vector3(-0.195, 0.02, 0.21),
      ],
      0.038,
      0.008,
      10,
      6
    ),
    bangOuterR: createTaperedTube(
      [
        new THREE.Vector3(0.15, 0.2, 0.1),
        new THREE.Vector3(0.185, 0.12, 0.195),
        new THREE.Vector3(0.195, 0.02, 0.21),
      ],
      0.038,
      0.008,
      10,
      6
    ),
    sideLockL: createTaperedTube(
      [
        new THREE.Vector3(-0.21, 0.14, 0.09),
        new THREE.Vector3(-0.235, -0.02, 0.14),
        new THREE.Vector3(-0.215, -0.26, 0.12),
      ],
      0.046,
      0.01,
      12,
      6
    ),
    sideLockR: createTaperedTube(
      [
        new THREE.Vector3(0.21, 0.14, 0.09),
        new THREE.Vector3(0.235, -0.02, 0.14),
        new THREE.Vector3(0.215, -0.26, 0.12),
      ],
      0.046,
      0.01,
      12,
      6
    ),

    twinTailMainL: makeTwinTailMain(-1),
    twinTailMainR: makeTwinTailMain(1),
    twinTailSecondaryL: makeTwinTailSub(-1),
    twinTailSecondaryR: makeTwinTailSub(1),
    twinTailWispL: makeTwinTailWisp(-1),
    twinTailWispR: makeTwinTailWisp(1),

    looseHairCurtain: new THREE.LatheGeometry(looseHairPts, 18, Math.PI * 0.58, Math.PI * 0.84),
    looseHairLock0: makeLooseLock(-0.26, -0.04, 0.72),
    looseHairLock1: makeLooseLock(-0.14, -0.14, 0.8),
    looseHairLock2: makeLooseLock(0, -0.17, 0.84),
    looseHairLock3: makeLooseLock(0.14, -0.14, 0.8),
    looseHairLock4: makeLooseLock(0.26, -0.04, 0.72),

    headdressArch: new THREE.TorusGeometry(0.262, 0.044, 10, 24, Math.PI),
    headdressLattice: new THREE.TorusGeometry(0.272, 0.014, 8, 24, Math.PI),
    headdressRibbonL: makeHeaddressRibbon(-1),
    headdressRibbonR: makeHeaddressRibbon(1),

    roseCupOuter: new THREE.LatheGeometry(roseOuterPts, 10),
    roseCupMid: new THREE.LatheGeometry(roseMidPts, 8),
    roseBudCore: new THREE.SphereGeometry(0.022, 8, 6),

    flintlockStock: new THREE.BoxGeometry(0.042, 0.075, 0.22),
    flintlockBarrel: new THREE.CylinderGeometry(0.015, 0.02, 0.34, 8),
    flintlockMuzzle: new THREE.CylinderGeometry(0.026, 0.015, 0.055, 8),
    flintlockHammer: new THREE.BoxGeometry(0.018, 0.055, 0.04),

    musketStock: new THREE.BoxGeometry(0.046, 0.075, 0.42),
    musketBarrel: new THREE.CylinderGeometry(0.016, 0.021, 0.78, 8),
    musketMuzzle: new THREE.CylinderGeometry(0.028, 0.016, 0.065, 8),
    musketBand: new THREE.CylinderGeometry(0.028, 0.028, 0.025, 8),

    zafkielHaloDisc: new THREE.CircleGeometry(0.56, 32),
    zafkielGroundSigil: new THREE.CircleGeometry(1.18, 36),
    shadowMistVeil: new THREE.CylinderGeometry(0.64, 0.82, 1.72, 20, 1, true),
    rosePetalSingle: createCurvedRosePetal(),
  };

  const textures: KurumiTextures = {
    faceSpiritTex,
    faceCasualTex,
    astralSkirtTex,
    astralBodiceTex,
    casualSkirtTex,
    zafkielClockTex,
  };

  const materials: KurumiMaterials = {
    skinSmooth: new THREE.MeshStandardMaterial({
      color: '#fde4d4',
      roughness: 0.62,
      metalness: 0.02,
    }),
    hairGlossy: new THREE.MeshStandardMaterial({
      color: '#14111a',
      roughness: 0.34,
      metalness: 0.14,
    }),
    faceSpiritMat: new THREE.MeshStandardMaterial({
      map: faceSpiritTex ?? undefined,
      color: '#ffffff',
      roughness: 0.52,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
    faceCasualMat: new THREE.MeshStandardMaterial({
      map: faceCasualTex ?? undefined,
      color: '#ffffff',
      roughness: 0.52,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
    astralSkirtMat: new THREE.MeshStandardMaterial({
      map: astralSkirtTex ?? undefined,
      color: '#ffffff',
      roughness: 0.54,
      metalness: 0.06,
      side: THREE.DoubleSide,
    }),
    astralBodiceMat: new THREE.MeshStandardMaterial({
      map: astralBodiceTex ?? undefined,
      color: '#ffffff',
      roughness: 0.56,
      metalness: 0.08,
    }),
    astralBlackVelvet: new THREE.MeshStandardMaterial({
      color: '#140c12',
      roughness: 0.62,
      metalness: 0.08,
      side: THREE.DoubleSide,
    }),
    casualSkirtMat: new THREE.MeshStandardMaterial({
      map: casualSkirtTex ?? undefined,
      color: '#ffffff',
      roughness: 0.58,
      metalness: 0.05,
      side: THREE.DoubleSide,
    }),
    casualWhiteLace: new THREE.MeshStandardMaterial({
      color: '#f8fafc',
      roughness: 0.62,
      side: THREE.DoubleSide,
    }),
    roseVelvetOuter: new THREE.MeshStandardMaterial({
      color: '#b91c1c',
      emissive: '#7f1d1d',
      emissiveIntensity: 0.22,
      roughness: 0.48,
      side: THREE.DoubleSide,
    }),
    roseVelvetInner: new THREE.MeshStandardMaterial({
      color: '#dc2626',
      emissive: '#991b1b',
      emissiveIntensity: 0.28,
      roughness: 0.42,
      side: THREE.DoubleSide,
    }),
    eyepatchWhite: new THREE.MeshStandardMaterial({
      color: '#f8fafc',
      roughness: 0.48,
    }),
    gunWoodDark: new THREE.MeshStandardMaterial({
      color: '#231614',
      roughness: 0.55,
      metalness: 0.15,
    }),
    gunBrassGold: new THREE.MeshStandardMaterial({
      color: '#f59e0b',
      emissive: '#92400e',
      emissiveIntensity: 0.35,
      roughness: 0.24,
      metalness: 0.82,
    }),
    zafkielHaloMat: new THREE.MeshBasicMaterial({
      map: zafkielClockTex ?? undefined,
      color: '#fde68a',
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    }),
    zafkielGroundMat: new THREE.MeshBasicMaterial({
      map: zafkielClockTex ?? undefined,
      color: '#fbbf24',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    }),
    shadowMistMat: new THREE.MeshBasicMaterial({
      color: '#7f1d1d',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    }),
    rosePetalMat: new THREE.MeshStandardMaterial({
      color: '#e11d48',
      emissive: '#be123c',
      emissiveIntensity: 0.85,
      transparent: true,
      opacity: 0.95,
      roughness: 0.35,
      side: THREE.DoubleSide,
      toneMapped: false,
    }),
  };

  return { geometries, textures, materials };
}

function disposeKurumiAssets(assets: KurumiAssets): void {
  Object.values(assets.geometries).forEach((geo) => geo.dispose());
  Object.values(assets.textures).forEach((tex) => tex?.dispose());
  Object.values(assets.materials).forEach((mat) => mat.dispose());
}

let activeKurumiAssets: KurumiAssets | null = null;
let kurumiRefCount = 0;

export function acquireKurumiAssets(): KurumiAssets {
  if (!activeKurumiAssets) {
    activeKurumiAssets = createKurumiAssets();
  }
  kurumiRefCount += 1;
  return activeKurumiAssets;
}

export function releaseKurumiAssets(): void {
  kurumiRefCount = Math.max(0, kurumiRefCount - 1);
  if (kurumiRefCount === 0 && activeKurumiAssets) {
    disposeKurumiAssets(activeKurumiAssets);
    activeKurumiAssets = null;
  }
}

export function useKurumiAssets(enabled = true): KurumiAssets | null {
  const [assets, setAssets] = useState<KurumiAssets | null>(null);

  useLayoutEffect(() => {
    if (!enabled) {
      setAssets(null);
      return;
    }
    const acquired = acquireKurumiAssets();
    setAssets(acquired);
    return () => {
      releaseKurumiAssets();
    };
  }, [enabled]);

  return assets;
}
