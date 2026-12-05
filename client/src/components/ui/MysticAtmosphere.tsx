import React, { useEffect, useRef } from 'react';

export interface MysticAtmosphereProps {
  variant?: 'eclipse' | 'blood_moon' | 'waiting_room';
  particleCount?: number;
  intensity?: number;
  className?: string;
}

type EmberKind = 'gold' | 'crimson' | 'violet';

interface AmbientParticle {
  nx: number;
  ny: number;
  z: number;
  radius: number;
  vy: number;
  vx: number;
  swayAmp: number;
  swayFreq: number;
  phase: number;
  baseAlpha: number;
  kind: EmberKind;
}

const MIN_PARTICLES = 45;
const MAX_PARTICLES = 60;
const DEFAULT_PARTICLES = 54;
const MAX_DPR = 1.5;

function clampParticleCount(count?: number): number {
  if (typeof count !== 'number' || Number.isNaN(count)) {
    return DEFAULT_PARTICLES;
  }
  return Math.max(MIN_PARTICLES, Math.min(MAX_PARTICLES, Math.round(count)));
}

function createParticles(count: number): AmbientParticle[] {
  const particles: AmbientParticle[] = [];
  for (let i = 0; i < count; i += 1) {
    // Deterministic Halton/LCG-inspired distribution with organic variation
    const s1 = ((i * 73 + 19) % 997) / 997;
    const s2 = ((i * 137 + 53) % 991) / 991;
    const s3 = ((i * 251 + 89) % 983) / 983;
    const s4 = ((i * 389 + 31) % 977) / 977;

    const kindRoll = i % 10;
    const kind: EmberKind =
      kindRoll < 4 ? 'gold' : kindRoll < 7 ? 'crimson' : 'violet';

    const z = 0.28 + s3 * 0.72;
    const isStarDust = kind === 'violet';

    particles.push({
      nx: s1,
      ny: s2,
      z,
      radius: isStarDust ? 0.9 + z * 1.45 : 1.1 + z * 2.05,
      vy: isStarDust ? 0.004 + s4 * 0.008 : 0.011 + s4 * 0.019,
      vx: (s4 - 0.5) * 0.006,
      swayAmp: 6 + s3 * 16,
      swayFreq: 0.45 + s4 * 0.95,
      phase: s1 * Math.PI * 2,
      baseAlpha: isStarDust ? 0.28 + z * 0.42 : 0.34 + z * 0.48,
      kind,
    });
  }
  return particles;
}

function buildMoonCoronaSprite(
  moonRadius: number,
  dpr: number,
  isBloodIntense: boolean
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const spriteExtent = Math.ceil(moonRadius * 4.4);
  const sizePx = Math.max(64, Math.ceil(spriteExtent * 2 * dpr));
  const offscreen = document.createElement('canvas');
  offscreen.width = sizePx;
  offscreen.height = sizePx;
  const ctx = offscreen.getContext('2d');
  if (!ctx) return null;

  ctx.scale(dpr, dpr);
  const cx = spriteExtent;
  const cy = spriteExtent;

  // Wide atmospheric crimson-amethyst nebula halo
  const outerHalo = ctx.createRadialGradient(
    cx,
    cy,
    moonRadius * 0.75,
    cx,
    cy,
    moonRadius * 4.2
  );
  outerHalo.addColorStop(
    0,
    isBloodIntense ? 'rgba(225, 29, 72, 0.28)' : 'rgba(139, 92, 246, 0.22)'
  );
  outerHalo.addColorStop(
    0.32,
    isBloodIntense ? 'rgba(245, 158, 11, 0.16)' : 'rgba(225, 29, 72, 0.14)'
  );
  outerHalo.addColorStop(0.65, 'rgba(88, 28, 135, 0.08)');
  outerHalo.addColorStop(1, 'rgba(6, 7, 17, 0)');
  ctx.fillStyle = outerHalo;
  ctx.beginPath();
  ctx.arc(cx, cy, moonRadius * 4.2, 0, Math.PI * 2);
  ctx.fill();

  // Tight Blood-Gold solar/lunar corona rim glow
  const rimGlow = ctx.createRadialGradient(
    cx,
    cy,
    moonRadius * 0.88,
    cx,
    cy,
    moonRadius * 1.48
  );
  rimGlow.addColorStop(0, 'rgba(251, 191, 36, 0)');
  rimGlow.addColorStop(0.22, 'rgba(251, 191, 36, 0.62)');
  rimGlow.addColorStop(0.46, 'rgba(225, 29, 72, 0.44)');
  rimGlow.addColorStop(0.76, 'rgba(139, 92, 246, 0.18)');
  rimGlow.addColorStop(1, 'rgba(6, 7, 17, 0)');
  ctx.fillStyle = rimGlow;
  ctx.beginPath();
  ctx.arc(cx, cy, moonRadius * 1.48, 0, Math.PI * 2);
  ctx.fill();

  return offscreen;
}

export const MysticAtmosphere = React.memo<MysticAtmosphereProps>(
  function MysticAtmosphere({
    variant = 'eclipse',
    particleCount = DEFAULT_PARTICLES,
    intensity = 1,
    className,
  }) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas || typeof window === 'undefined') return;

      const ctx = canvas.getContext('2d', { alpha: true });
      if (!ctx) return;

      const resolvedCount = clampParticleCount(particleCount);
      const particles = createParticles(resolvedCount);
      const isBloodIntense = variant === 'blood_moon';
      const clampedIntensity = Math.max(0.35, Math.min(1.5, intensity));

      let width = 0;
      let height = 0;
      let dpr = 1;
      let moonRadius = 68;
      let moonSprite: HTMLCanvasElement | null = null;
      let moonSpriteHalfCss = 0;

      let rafId: number | null = null;
      let lastTimeMs = 0;
      let elapsedSec = 0;

      let targetMouseX = 0;
      let targetMouseY = 0;
      let smoothMouseX = 0;
      let smoothMouseY = 0;

      const motionQuery =
        typeof window.matchMedia === 'function'
          ? window.matchMedia('(prefers-reduced-motion: reduce)')
          : null;
      let prefersReducedMotion = Boolean(motionQuery?.matches);

      const syncSize = () => {
        width = Math.max(1, window.innerWidth || 1280);
        height = Math.max(1, window.innerHeight || 720);
        dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);

        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);

        const minDim = Math.min(width, height);
        moonRadius = Math.max(46, Math.min(92, minDim * 0.095));
        moonSprite = buildMoonCoronaSprite(moonRadius, dpr, isBloodIntense);
        moonSpriteHalfCss = Math.ceil(moonRadius * 4.4);
      };

      const drawArcaneRunes = (
        cx: number,
        cy: number,
        r: number,
        t: number
      ) => {
        // Outer clockwise arcane rune circle with 12 celestial pillars
        const outerR = r * 1.66;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(t * 0.055);

        ctx.strokeStyle = `rgba(251, 191, 36, ${0.2 * clampedIntensity})`;
        ctx.lineWidth = 1;
        ctx.setLineDash([7, 9]);
        ctx.beginPath();
        ctx.arc(0, 0, outerR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.strokeStyle = `rgba(167, 139, 250, ${0.16 * clampedIntensity})`;
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.arc(0, 0, outerR * 1.07, 0, Math.PI * 2);
        ctx.stroke();

        for (let i = 0; i < 12; i += 1) {
          const angle = (i * Math.PI) / 6;
          const cos = Math.cos(angle);
          const sin = Math.sin(angle);
          const innerTick = outerR * 0.94;
          const outerTick = outerR * 1.06;

          ctx.strokeStyle =
            i % 3 === 0
              ? `rgba(251, 191, 36, ${0.42 * clampedIntensity})`
              : `rgba(196, 181, 253, ${0.24 * clampedIntensity})`;
          ctx.lineWidth = i % 3 === 0 ? 1.3 : 0.9;
          ctx.beginPath();
          ctx.moveTo(cos * innerTick, sin * innerTick);
          ctx.lineTo(cos * outerTick, sin * outerTick);
          ctx.stroke();

          if (i % 2 === 0) {
            const gx = cos * (outerR * 1.12);
            const gy = sin * (outerR * 1.12);
            ctx.fillStyle =
              i % 4 === 0
                ? `rgba(251, 191, 36, ${0.45 * clampedIntensity})`
                : `rgba(244, 63, 94, ${0.38 * clampedIntensity})`;
            ctx.beginPath();
            ctx.arc(gx, gy, 1.7, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();

        // Inner counter-rotating sacred hexagram & crimson-violet seal
        const hexR = r * 1.34;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(-t * 0.085);

        ctx.strokeStyle = `rgba(225, 29, 72, ${0.22 * clampedIntensity})`;
        ctx.lineWidth = 0.95;
        ctx.beginPath();
        ctx.arc(0, 0, hexR, 0, Math.PI * 2);
        ctx.stroke();

        for (let tri = 0; tri < 2; tri += 1) {
          const offset = (tri * Math.PI) / 3;
          ctx.strokeStyle =
            tri === 0
              ? `rgba(251, 191, 36, ${0.22 * clampedIntensity})`
              : `rgba(167, 139, 250, ${0.22 * clampedIntensity})`;
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          for (let v = 0; v < 3; v += 1) {
            const a = offset + (v * Math.PI * 2) / 3;
            const px = Math.cos(a) * hexR;
            const py = Math.sin(a) * hexR;
            if (v === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.stroke();
        }
        ctx.restore();
      };

      const renderFrame = (dtSec: number, isStatic: boolean) => {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, width, height);

        if (!isStatic) {
          smoothMouseX += (targetMouseX - smoothMouseX) * 0.055;
          smoothMouseY += (targetMouseY - smoothMouseY) * 0.055;
        }

        // Subtle horizon blood-violet ambient mist at bottom
        const bottomMist = ctx.createLinearGradient(0, height * 0.58, 0, height);
        bottomMist.addColorStop(0, 'rgba(6, 7, 17, 0)');
        bottomMist.addColorStop(
          0.65,
          isBloodIntense
            ? `rgba(136, 19, 55, ${0.12 * clampedIntensity})`
            : `rgba(76, 29, 149, ${0.09 * clampedIntensity})`
        );
        bottomMist.addColorStop(
          1,
          `rgba(245, 158, 11, ${0.07 * clampedIntensity})`
        );
        ctx.fillStyle = bottomMist;
        ctx.fillRect(0, height * 0.58, width, height * 0.42);

        // Position Blood-Gold Eclipse Moon in upper sky (upper-right on desktop, centered-upper on mobile)
        const baseMoonX = width < 768 ? width * 0.5 : width * 0.76;
        const baseMoonY = width < 768 ? height * 0.16 : height * 0.21;
        const moonX = baseMoonX - smoothMouseX * 10;
        const moonY = baseMoonY - smoothMouseY * 7;

        // 1. Pre-rendered corona sprite
        if (moonSprite) {
          const pulse = isStatic
            ? 1
            : 0.94 + Math.sin(elapsedSec * 1.35) * 0.06;
          ctx.save();
          ctx.globalAlpha = Math.min(1, pulse * clampedIntensity);
          ctx.drawImage(
            moonSprite,
            moonX - moonSpriteHalfCss,
            moonY - moonSpriteHalfCss,
            moonSpriteHalfCss * 2,
            moonSpriteHalfCss * 2
          );
          ctx.restore();
        }

        // 2. Rotating arcane rune circles
        drawArcaneRunes(moonX, moonY, moonRadius, elapsedSec);

        // 3. Crisp Blood-Gold Eclipse umbral disc + crescent rim
        ctx.save();
        ctx.beginPath();
        ctx.arc(moonX, moonY, moonRadius * 1.03, 0, Math.PI * 2);
        ctx.strokeStyle = isBloodIntense
          ? 'rgba(244, 63, 94, 0.78)'
          : 'rgba(251, 191, 36, 0.72)';
        ctx.lineWidth = 2.1;
        ctx.stroke();

        const umbralGrad = ctx.createRadialGradient(
          moonX + moonRadius * 0.14,
          moonY + moonRadius * 0.12,
          moonRadius * 0.1,
          moonX,
          moonY,
          moonRadius
        );
        umbralGrad.addColorStop(0, '#05060f');
        umbralGrad.addColorStop(0.78, '#090b19');
        umbralGrad.addColorStop(1, '#1a1028');
        ctx.fillStyle = umbralGrad;
        ctx.beginPath();
        ctx.arc(moonX, moonY, moonRadius, 0, Math.PI * 2);
        ctx.fill();

        // Solar diamond-ring crest flare on upper-left limb
        const diamondAngle = -Math.PI * 0.72;
        const dx = moonX + Math.cos(diamondAngle) * moonRadius;
        const dy = moonY + Math.sin(diamondAngle) * moonRadius;
        const flareRadius =
          moonRadius * (isStatic ? 0.34 : 0.32 + Math.sin(elapsedSec * 2.1) * 0.04);
        const flareGrad = ctx.createRadialGradient(dx, dy, 0, dx, dy, flareRadius);
        flareGrad.addColorStop(0, 'rgba(255, 251, 235, 0.95)');
        flareGrad.addColorStop(0.28, 'rgba(251, 191, 36, 0.65)');
        flareGrad.addColorStop(0.65, 'rgba(244, 63, 94, 0.25)');
        flareGrad.addColorStop(1, 'rgba(244, 63, 94, 0)');
        ctx.fillStyle = flareGrad;
        ctx.beginPath();
        ctx.arc(dx, dy, flareRadius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // 4. Drifting gold/crimson embers & violet star dust (45-60 particles)
        for (let i = 0; i < particles.length; i += 1) {
          const p = particles[i];
          if (!isStatic && dtSec > 0) {
            p.ny -= p.vy * dtSec;
            p.nx += p.vx * dtSec;
            if (p.ny < -0.04) {
              p.ny = 1.04;
              p.nx = (p.nx + 0.37) % 1;
            }
            if (p.nx < -0.04) p.nx += 1.08;
            else if (p.nx > 1.04) p.nx -= 1.08;
          }

          const sway = isStatic
            ? 0
            : Math.sin(elapsedSec * p.swayFreq + p.phase) * p.swayAmp * p.z;
          const px = p.nx * width + sway + smoothMouseX * 22 * p.z;
          const py = p.ny * height + smoothMouseY * 14 * p.z;

          const twinkle = isStatic
            ? 0.85
            : 0.62 + 0.38 * Math.sin(elapsedSec * 2.2 + p.phase);
          const alpha = Math.min(1, p.baseAlpha * twinkle * clampedIntensity);

          let coreColor: string;
          let haloColor: string;
          if (p.kind === 'gold') {
            coreColor = `rgba(253, 224, 71, ${alpha})`;
            haloColor = `rgba(245, 158, 11, ${alpha * 0.32})`;
          } else if (p.kind === 'crimson') {
            coreColor = `rgba(251, 113, 133, ${alpha})`;
            haloColor = `rgba(225, 29, 72, ${alpha * 0.34})`;
          } else {
            coreColor = `rgba(221, 214, 254, ${alpha})`;
            haloColor = `rgba(139, 92, 246, ${alpha * 0.28})`;
          }

          // Soft outer ember halo
          ctx.fillStyle = haloColor;
          ctx.beginPath();
          ctx.arc(px, py, p.radius * 2.6, 0, Math.PI * 2);
          ctx.fill();

          // Bright core spark
          ctx.fillStyle = coreColor;
          ctx.beginPath();
          ctx.arc(px, py, p.radius, 0, Math.PI * 2);
          ctx.fill();
        }
      };

      const stopLoop = () => {
        if (rafId !== null) {
          window.cancelAnimationFrame(rafId);
          rafId = null;
        }
      };

      const tick = (nowMs: number) => {
        if (document.hidden || prefersReducedMotion) {
          rafId = null;
          return;
        }
        const dtSec =
          lastTimeMs > 0 ? Math.min(0.05, (nowMs - lastTimeMs) / 1000) : 0.016;
        lastTimeMs = nowMs;
        elapsedSec += dtSec;

        renderFrame(dtSec, false);
        rafId = window.requestAnimationFrame(tick);
      };

      const startOrRenderStatic = () => {
        stopLoop();
        if (prefersReducedMotion) {
          renderFrame(0, true);
          return;
        }
        if (document.hidden) {
          return;
        }
        lastTimeMs = 0;
        rafId = window.requestAnimationFrame(tick);
      };

      const handleResize = () => {
        syncSize();
        if (prefersReducedMotion || document.hidden) {
          renderFrame(0, prefersReducedMotion);
        }
      };

      const handleVisibilityChange = () => {
        if (document.hidden) {
          stopLoop();
        } else {
          startOrRenderStatic();
        }
      };

      const handlePointerMove = (event: PointerEvent) => {
        if (prefersReducedMotion || event.pointerType !== 'mouse') return;
        if (width <= 0 || height <= 0) return;
        targetMouseX = (event.clientX / width - 0.5) * 2;
        targetMouseY = (event.clientY / height - 0.5) * 2;
      };

      const handleMotionPrefChange = (event: MediaQueryListEvent) => {
        prefersReducedMotion = event.matches;
        startOrRenderStatic();
      };

      syncSize();
      startOrRenderStatic();

      window.addEventListener('resize', handleResize, { passive: true });
      window.addEventListener('pointermove', handlePointerMove, { passive: true });
      document.addEventListener('visibilitychange', handleVisibilityChange);
      if (motionQuery) {
        if (typeof motionQuery.addEventListener === 'function') {
          motionQuery.addEventListener('change', handleMotionPrefChange);
        } else if (typeof motionQuery.addListener === 'function') {
          motionQuery.addListener(handleMotionPrefChange);
        }
      }

      return () => {
        stopLoop();
        window.removeEventListener('resize', handleResize);
        window.removeEventListener('pointermove', handlePointerMove);
        document.removeEventListener('visibilitychange', handleVisibilityChange);
        if (motionQuery) {
          if (typeof motionQuery.removeEventListener === 'function') {
            motionQuery.removeEventListener('change', handleMotionPrefChange);
          } else if (typeof motionQuery.removeListener === 'function') {
            motionQuery.removeListener(handleMotionPrefChange);
          }
        }
      };
    }, [intensity, particleCount, variant]);

    return (
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-0 z-0 overflow-hidden select-none ${className ?? ''}`}
      >
        <canvas
          ref={canvasRef}
          className="block h-full w-full pointer-events-none"
        />
      </div>
    );
  }
);

export default MysticAtmosphere;
