import * as THREE from 'three';
import type { CharacterFormIndex, CharacterSkinId } from '../../../types/game';

export type RigCategory = 'chibi_female' | 'heroic_male' | 'stylized_villager';

const HEROIC_SET = new Set<CharacterSkinId>([
  'piccolo',
  'uchiha',
  'sung_jin_woo',
  'gohan',
  'batman',
  'gojo',
  'jotaro',
  'aizen',
]);

export function getRigCategory(skin: CharacterSkinId): RigCategory {
  if (skin === 'none') return 'stylized_villager';
  if (HEROIC_SET.has(skin)) return 'heroic_male';
  return 'chibi_female';
}

function drawCanvas(
  size: number,
  fn: (ctx: CanvasRenderingContext2D, s: number) => void
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  fn(ctx, size);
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
  top: string,
  mid: string,
  glow: string,
  opts?: {
    clock?: boolean;
    slit?: boolean;
    redLiner?: boolean;
    spiral?: boolean;
    plumStar?: boolean;
    lashColor?: string;
  }
) {
  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(cx, cy, r * 1.06, r * 0.94, 0, 0, Math.PI * 2);
  ctx.fill();

  const grad = ctx.createRadialGradient(cx, cy - r * 0.12, r * 0.08, cx, cy + r * 0.1, r * 0.86);
  grad.addColorStop(0, top);
  grad.addColorStop(0.55, mid);
  grad.addColorStop(0.88, glow);
  grad.addColorStop(1, top);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(cx, cy + r * 0.04, r * 0.78, r * 0.82, 0, 0, Math.PI * 2);
  ctx.fill();

  if (opts?.clock) {
    ctx.strokeStyle = '#1c1208';
    ctx.lineWidth = r * 0.07;
    ctx.beginPath();
    ctx.arc(cx, cy + r * 0.04, r * 0.62, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r * 0.45, cy + r * 0.04 + Math.sin(a) * r * 0.45);
      ctx.lineTo(cx + Math.cos(a) * r * 0.64, cy + r * 0.04 + Math.sin(a) * r * 0.64);
      ctx.stroke();
    }
    ctx.lineWidth = r * 0.1;
    ctx.beginPath();
    ctx.moveTo(cx, cy + r * 0.04);
    ctx.lineTo(cx - r * 0.34, cy - r * 0.2);
    ctx.moveTo(cx, cy + r * 0.04);
    ctx.lineTo(cx + r * 0.36, cy - r * 0.14);
    ctx.stroke();
  } else if (opts?.spiral) {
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
    ctx.fillStyle = 'rgba(255,255,255,0.44)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + r * 0.44, r * 0.42, r * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#181018';
    ctx.beginPath();
    ctx.ellipse(cx, cy + r * 0.02, opts?.slit ? r * 0.12 : r * 0.3, opts?.slit ? r * 0.58 : r * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx - r * 0.32, cy - r * 0.3, r * 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx + r * 0.28, cy + r * 0.26, r * 0.1, 0, Math.PI * 2);
  ctx.fill();

  if (opts?.redLiner) {
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = r * 0.16;
    ctx.beginPath();
    ctx.moveTo(cx - r * 1.15, cy + r * 0.12);
    ctx.quadraticCurveTo(cx, cy + r * 0.72, cx + r * 1.15, cy + r * 0.12);
    ctx.stroke();
  }

  ctx.strokeStyle = opts?.lashColor ?? '#140c14';
  ctx.lineWidth = r * 0.24;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - r * 1.08, cy - r * 0.14);
  ctx.quadraticCurveTo(cx, cy - r * 1.14, cx + r * 1.08, cy - r * 0.14);
  ctx.stroke();
  ctx.restore();
}

function drawHeroicEye(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  iris: string,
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

  ctx.fillStyle = iris;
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

export function getSkinBaseColor(skin: CharacterSkinId, fallbackSkinColor: string): string {
  if (skin === 'piccolo') return '#22c55e';
  if (skin === 'batman') return '#e8c4ab';
  if (skin === 'none') return fallbackSkinColor;
  if (HEROIC_SET.has(skin)) return '#f3d2bc';
  return '#fde4d4';
}

export function paintSeamlessFaceTexture(
  skin: CharacterSkinId,
  form: CharacterFormIndex,
  baseSkinColor: string
): THREE.CanvasTexture | null {
  return drawCanvas(512, (ctx, s) => {
    // Fill entire canvas (including 0.02,0.02 back-of-head corner) with base skin
    ctx.fillStyle = baseSkinColor;
    ctx.fillRect(0, 0, s, s);

    const lx = s * 0.34; // Viewer's left (-X)
    const rx = s * 0.66; // Viewer's right (+X)
    const ey = s * 0.5;  // Eye vertical center

    if (skin === 'none') {
      // Clean stylized default villager face
      drawAnimeEye(ctx, lx, ey, s * 0.068, '#1e293b', '#334155', '#94a3b8');
      drawAnimeEye(ctx, rx, ey, s * 0.068, '#1e293b', '#334155', '#94a3b8');
      ctx.strokeStyle = '#3b2518';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(lx - 32, ey - 48);
      ctx.quadraticCurveTo(lx, ey - 58, lx + 30, ey - 46);
      ctx.moveTo(rx - 30, ey - 46);
      ctx.quadraticCurveTo(rx, ey - 58, rx + 32, ey - 48);
      ctx.stroke();
      ctx.strokeStyle = '#8d5544';
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.moveTo(s * 0.44, s * 0.71);
      ctx.quadraticCurveTo(s * 0.5, s * 0.75, s * 0.56, s * 0.71);
      ctx.stroke();
      return;
    }

    if (HEROIC_SET.has(skin)) {
      // Heroic Action-Figure Male Faces
      if (skin === 'batman') {
        ctx.fillStyle = '#11131a';
        ctx.fillRect(0, 0, s, s * 0.63);
        ctx.fillStyle = baseSkinColor;
        ctx.beginPath();
        ctx.moveTo(s * 0.28, s * 0.62);
        ctx.lineTo(s * 0.72, s * 0.62);
        ctx.lineTo(s * 0.66, s * 0.94);
        ctx.lineTo(s * 0.34, s * 0.94);
        ctx.closePath();
        ctx.fill();
        drawHeroicEye(ctx, lx, ey - 8, s * 0.075, s * 0.036, '#ffffff', { glowWhite: true });
        drawHeroicEye(ctx, rx, ey - 8, s * 0.075, s * 0.036, '#ffffff', { glowWhite: true });
      } else if (skin === 'gojo') {
        ctx.fillStyle = '#0f1016';
        ctx.fillRect(0, s * 0.36, s, s * 0.22);
        for (const gx of [lx, rx]) {
          const glow = ctx.createRadialGradient(gx, ey - 6, 2, gx, ey - 6, 32);
          glow.addColorStop(0, 'rgba(34, 211, 238, 0.48)');
          glow.addColorStop(1, 'rgba(34, 211, 238, 0)');
          ctx.fillStyle = glow;
          ctx.fillRect(gx - 38, ey - 36, 76, 60);
        }
      } else {
        const cfg: Record<string, { col: string; sharingan?: boolean }> = {
          piccolo: { col: '#18181b' },
          uchiha: { col: '#dc2626', sharingan: true },
          sung_jin_woo: { col: '#38bdf8' },
          gohan: { col: '#ef4444' },
          jotaro: { col: '#14b8a6' },
          aizen: { col: '#92400e' },
        };
        const e = cfg[skin] ?? { col: '#18181b' };
        drawHeroicEye(ctx, lx, ey - 4, s * 0.074, s * 0.044, e.col, { sharingan: e.sharingan });
        drawHeroicEye(ctx, rx, ey - 4, s * 0.074, s * 0.044, e.col, { sharingan: e.sharingan });
        ctx.strokeStyle = skin === 'gohan' ? '#cbd5e1' : '#111116';
        ctx.lineWidth = 8.5;
        ctx.beginPath();
        ctx.moveTo(lx - 42, ey - 48);
        ctx.lineTo(lx + 36, ey - 26);
        ctx.moveTo(rx + 42, ey - 48);
        ctx.lineTo(rx - 36, ey - 26);
        ctx.stroke();
        if (skin === 'jotaro') {
          ctx.strokeStyle = '#18181b';
          ctx.lineWidth = 4.5;
          ctx.beginPath();
          ctx.moveTo(lx - 14, ey + 28);
          ctx.lineTo(lx + 4, ey + 86);
          ctx.moveTo(rx + 14, ey + 28);
          ctx.lineTo(rx - 4, ey + 86);
          ctx.stroke();
        }
      }
      ctx.strokeStyle = '#271a1a';
      ctx.lineWidth = 6;
      ctx.beginPath();
      if (skin === 'aizen' || skin === 'gojo') {
        ctx.moveTo(s * 0.42, s * 0.72);
        ctx.quadraticCurveTo(s * 0.51, s * 0.74, s * 0.6, s * 0.68);
      } else {
        ctx.moveTo(s * 0.42, s * 0.72);
        ctx.lineTo(s * 0.58, s * 0.71);
      }
      ctx.stroke();
      return;
    }

    // Female Anime Chibi Faces (soft rosy cheek blush)
    for (const bx of [lx - 14, rx + 14]) {
      const bl = ctx.createRadialGradient(bx, s * 0.62, 4, bx, s * 0.62, s * 0.085);
      bl.addColorStop(0, 'rgba(244, 114, 150, 0.45)');
      bl.addColorStop(1, 'rgba(244, 114, 150, 0)');
      ctx.fillStyle = bl;
      ctx.beginPath();
      ctx.ellipse(bx, s * 0.62, s * 0.085, s * 0.048, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    const r = s * 0.078;
    if (skin === 'kurumi_tokisaki') {
      if (form === 0) {
        drawAnimeEye(ctx, lx, ey, r, '#4c0519', '#be123c', '#f43f5e');
        drawAnimeEye(ctx, rx, ey, r, '#78350f', '#f59e0b', '#fef08a', { clock: true });
      } else {
        // Form 1: Open sparkling ruby right eye + crisp white medical eyepatch (NO Pocky!)
        drawAnimeEye(ctx, lx, ey, r, '#4c0519', '#be123c', '#f43f5e');
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 9;
        ctx.beginPath();
        ctx.moveTo(0, s * 0.39);
        ctx.lineTo(s, s * 0.43);
        ctx.moveTo(0, s * 0.62);
        ctx.lineTo(s, s * 0.55);
        ctx.stroke();
        const px = rx - 56;
        const py = ey - 44;
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.roundRect(px, py, 112, 88, 20);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.roundRect(px + 12, py + 10, 88, 68, 12);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    } else if (skin === 'rimuru_tempest') {
      drawAnimeEye(ctx, lx, ey, r, '#78350f', '#d97706', '#fde047', { lashColor: '#4a2511' });
      drawAnimeEye(ctx, rx, ey, r, '#78350f', '#d97706', '#fde047', { lashColor: '#4a2511' });
      // Shy anime sweatdrop
      ctx.fillStyle = '#e0f2fe';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(rx + 6, s * 0.61);
      ctx.quadraticCurveTo(rx + 20, s * 0.67, rx + 6, s * 0.7);
      ctx.quadraticCurveTo(rx - 8, s * 0.67, rx + 6, s * 0.61);
      ctx.fill();
      ctx.stroke();
    } else if (skin === 'astolfo') {
      // Joyful winking left + sparkling violet right + open fang grin!
      ctx.strokeStyle = '#1f1224';
      ctx.lineWidth = 12;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(lx - 42, ey + 6);
      ctx.quadraticCurveTo(lx, ey - 38, lx + 40, ey + 6);
      ctx.stroke();
      drawAnimeEye(ctx, rx, ey, r, '#4c1d95', '#a855f7', '#f472b6');
      ctx.fillStyle = '#e11d48';
      ctx.strokeStyle = '#7f1d1d';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(s * 0.41, s * 0.68);
      ctx.quadraticCurveTo(s * 0.5, s * 0.66, s * 0.59, s * 0.68);
      ctx.quadraticCurveTo(s * 0.57, s * 0.81, s * 0.5, s * 0.81);
      ctx.quadraticCurveTo(s * 0.43, s * 0.81, s * 0.41, s * 0.68);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(s * 0.43, s * 0.682);
      ctx.lineTo(s * 0.46, s * 0.682);
      ctx.lineTo(s * 0.445, s * 0.72);
      ctx.closePath();
      ctx.fill();
      return;
    } else if (skin === 'nezuko_kamado') {
      if (form === 1) {
        drawAnimeEye(ctx, lx, ey, r, '#831843', '#ec4899', '#fbcfe8', { slit: true });
        drawAnimeEye(ctx, rx, ey, r, '#831843', '#ec4899', '#fbcfe8', { slit: true });
        ctx.strokeStyle = '#991b1b';
        ctx.lineWidth = 6.5;
        ctx.beginPath();
        ctx.moveTo(lx - 36, ey - 70);
        ctx.quadraticCurveTo(lx, ey - 40, lx - 38, ey - 10);
        ctx.moveTo(rx + 28, ey + 28);
        ctx.quadraticCurveTo(rx - 4, ey + 60, rx + 34, ey + 90);
        ctx.stroke();
      } else {
        drawAnimeEye(ctx, lx, ey, r, '#9d174d', '#f472b6', '#fce7f3');
        drawAnimeEye(ctx, rx, ey, r, '#9d174d', '#f472b6', '#fce7f3');
      }
    } else {
      const eyeCfg: Record<string, [string, string, string, { redLiner?: boolean; spiral?: boolean; plumStar?: boolean }?]> = {
        rem: ['#1d4ed8', '#38bdf8', '#bae6fd'],
        zero_two: ['#0f766e', '#14b8a6', '#99f6e4', { redLiner: true }],
        hatsune_miku: ['#0e7490', '#06b6d4', '#a5f3fc'],
        megumin: ['#7f1d1d', '#dc2626', '#fca5a5'],
        saber_artoria: ['#065f46', '#10b981', '#a7f3d0'],
        makima: ['#b45309', '#f59e0b', '#fef08a', { spiral: true }],
        raiden_shogun: ['#4c1d95', '#9333ea', '#e9d5ff'],
        yor_forger: ['#881337', '#e11d48', '#fda4af'],
        frieren: ['#065f46', '#10b981', '#a7f3d0'],
        asuna_yuuki: ['#78350f', '#d97706', '#fde68a'],
        hu_tao: ['#7f1d1d', '#dc2626', '#fca5a5', { plumStar: true }],
      };
      const [t, m, g, o] = eyeCfg[skin] ?? ['#1d4ed8', '#38bdf8', '#bae6fd'];
      drawAnimeEye(ctx, lx, ey, r, t, m, g, o);
      drawAnimeEye(ctx, rx, ey, r, t, m, g, o);
      if (skin === 'raiden_shogun') {
        ctx.fillStyle = '#3b0764';
        ctx.beginPath();
        ctx.arc(rx + 18, ey + 52, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Sweet anime mouth (except Nezuko Form 0 bamboo muzzle)
    if (!(skin === 'nezuko_kamado' && form === 0)) {
      ctx.strokeStyle = '#9f3b4d';
      ctx.lineWidth = 5.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      if (skin === 'rimuru_tempest') {
        ctx.moveTo(s * 0.46, s * 0.72);
        ctx.quadraticCurveTo(s * 0.5, s * 0.7, s * 0.54, s * 0.72);
      } else {
        ctx.moveTo(s * 0.44, s * 0.71);
        ctx.quadraticCurveTo(s * 0.5, s * 0.76, s * 0.56, s * 0.71);
      }
      ctx.stroke();
    }
  });
}

export function paintTorsoTexture(
  skin: CharacterSkinId,
  form: CharacterFormIndex,
  shirtColor: string
): THREE.CanvasTexture | null {
  return drawCanvas(512, (ctx, s) => {
    if (skin === 'none') {
      ctx.fillStyle = shirtColor;
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(0, s * 0.78, s, s * 0.14);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(s * 0.46, s * 0.79, s * 0.08, s * 0.12);
      return;
    }
    switch (skin) {
      case 'kurumi_tokisaki':
        if (form === 0) {
          ctx.fillStyle = '#140c12';
          ctx.fillRect(0, 0, s, s);
          ctx.fillStyle = '#dc2626';
          ctx.fillRect(0, 0, s, s * 0.12);
          ctx.strokeStyle = '#ef4444';
          ctx.lineWidth = 10;
          for (let row = 0; row < 4; row++) {
            const y1 = s * (0.22 + row * 0.16);
            ctx.beginPath();
            ctx.moveTo(s * 0.42, y1);
            ctx.lineTo(s * 0.58, y1 + s * 0.14);
            ctx.moveTo(s * 0.58, y1);
            ctx.lineTo(s * 0.42, y1 + s * 0.14);
            ctx.stroke();
          }
        } else {
          ctx.fillStyle = '#f8fafc';
          ctx.fillRect(0, 0, s, s);
          ctx.fillStyle = '#15131c';
          ctx.fillRect(0, s * 0.54, s, s * 0.46);
        }
        break;
      case 'rimuru_tempest':
        ctx.fillStyle = '#1f305c';
        ctx.fillRect(0, 0, s, s);
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.ellipse(s * 0.5, s * 0.64, s * 0.16, s * 0.38, 0, 0, Math.PI * 2);
        ctx.fill();
        break;
      case 'astolfo':
        ctx.fillStyle = '#23212b';
        ctx.fillRect(0, 0, s, s);
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.moveTo(s * 0.38, 0);
        ctx.lineTo(s * 0.62, 0);
        ctx.lineTo(s * 0.5, s * 0.36);
        ctx.closePath();
        ctx.fill();
        ctx.fillRect(s * 0.36, s * 0.4, s * 0.28, s * 0.6);
        break;
      case 'nezuko_kamado':
        ctx.fillStyle = '#f472b6';
        ctx.fillRect(0, 0, s, s);
        ctx.fillStyle = '#1f161a';
        ctx.fillRect(0, 0, s * 0.35, s);
        ctx.fillRect(s * 0.65, 0, s * 0.35, s);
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
      case 'piccolo':
      case 'gohan':
        ctx.fillStyle = '#3b1d6e';
        ctx.fillRect(0, 0, s, s);
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(0, s * 0.76, s, s * 0.16);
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
        break;
      case 'aizen':
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(0, 0, s, s);
        ctx.fillStyle = '#18181b';
        ctx.fillRect(0, s * 0.72, s, s * 0.18);
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(s * 0.5, s * 0.34, 24, 0, Math.PI * 2);
        ctx.fill();
        break;
    }
  });
}

export function paintSkirtTexture(skin: CharacterSkinId, form: CharacterFormIndex): THREE.CanvasTexture | null {
  return drawCanvas(512, (ctx, s) => {
    if (skin === 'kurumi_tokisaki' && form === 0) {
      const grad = ctx.createLinearGradient(0, 0, 0, s);
      grad.addColorStop(0, '#b91c1c');
      grad.addColorStop(0.55, '#ea580c');
      grad.addColorStop(0.88, '#f59e0b');
      grad.addColorStop(1, '#120b10');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, s, s);
      const zigzag = (by: number, amp: number, th: number) => {
        ctx.fillStyle = '#120b10';
        ctx.beginPath();
        const step = s / 12;
        ctx.moveTo(0, by);
        for (let i = 0; i < 12; i++) {
          ctx.lineTo((i + 0.5) * step, by - amp);
          ctx.lineTo((i + 1) * step, by);
        }
        for (let i = 12; i >= 0; i--) {
          ctx.lineTo(i * step, by + th);
          if (i > 0) ctx.lineTo((i - 0.5) * step, by + th - amp * 0.7);
        }
        ctx.closePath();
        ctx.fill();
      };
      zigzag(s * 0.44, 42, 38);
      zigzag(s * 0.78, 46, 44);
      return;
    }
    if (skin === 'astolfo') {
      ctx.fillStyle = '#201e28';
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = '#eab308';
      ctx.fillRect(0, s * 0.86, s, s * 0.14);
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
      ctx.fillStyle = '#eab308';
      for (const gx of [s * 0.4, s * 0.6]) {
        ctx.fillRect(gx - 5, s * 0.52, 10, 32);
        ctx.fillRect(gx - 15, s * 0.56, 30, 10);
      }
      return;
    }

    const pair: Partial<Record<CharacterSkinId, [string, string]>> = {
      kurumi_tokisaki: ['#15131c', '#f8fafc'],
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
    const [base, trim] = pair[skin] ?? ['#1e293b', '#334155'];
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 16; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.16)';
      ctx.fillRect((i / 16) * s, 0, s / 16, s);
    }
    ctx.fillStyle = trim;
    ctx.fillRect(0, s * 0.84, s, s * 0.16);
  });
}

export function paintZafkielClockTexture(): THREE.CanvasTexture | null {
  return drawCanvas(512, (ctx, s) => {
    ctx.clearRect(0, 0, s, s);
    const cx = s / 2;
    const cy = s / 2;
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
    const nums = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
    ctx.fillStyle = '#fef08a';
    ctx.font = 'bold 30px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
      ctx.save();
      ctx.translate(cx + Math.cos(a) * s * 0.38, cy + Math.sin(a) * s * 0.38);
      ctx.rotate(a + Math.PI / 2);
      ctx.fillText(nums[i], 0, 0);
      ctx.restore();
    }
  });
}
