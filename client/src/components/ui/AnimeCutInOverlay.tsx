import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Flame, Sparkles, Swords, Zap } from 'lucide-react';
import {
  CHARACTER_SIGNATURE_META,
  CHARACTER_SKIN_OPTIONS,
  type SignatureEmoteSpec,
  type SignatureScreenEffect,
} from '../../config/constants';
import { getCharacterPortraitUrl } from '../../config/animeArt';
import { useMysticApp, type MysticCutInState } from './MysticPrimitives';

export interface AnimeCutInOverlayProps {
  activeCutIn?: MysticCutInState | null;
  durationMs?: number;
  className?: string;
}

const DEFAULT_CUT_IN_DURATION_MS = 2800;

function resolveVignetteGradient(
  effect: SignatureScreenEffect | undefined,
  accentColor: string,
  secondaryColor: string
): string {
  switch (effect) {
    case 'time_stop':
      return 'radial-gradient(ellipse at center, rgba(6,7,17,0) 48%, rgba(147,51,234,0.34) 82%, rgba(251,191,36,0.42) 100%)';
    case 'void_invert':
      return 'radial-gradient(ellipse at center, rgba(6,7,17,0) 45%, rgba(88,28,135,0.42) 78%, rgba(56,189,248,0.48) 100%)';
    case 'crimson_flash':
      return 'radial-gradient(ellipse at center, rgba(6,7,17,0) 48%, rgba(159,18,57,0.38) 80%, rgba(244,63,94,0.52) 100%)';
    case 'shadow_vignette':
      return 'radial-gradient(ellipse at center, rgba(6,7,17,0) 42%, rgba(15,23,42,0.58) 76%, rgba(139,92,246,0.48) 100%)';
    case 'gold_burst':
      return 'radial-gradient(ellipse at center, rgba(6,7,17,0) 50%, rgba(245,158,11,0.28) 80%, rgba(253,224,71,0.46) 100%)';
    case 'electro_flash':
      return 'radial-gradient(ellipse at center, rgba(6,7,17,0) 48%, rgba(168,85,247,0.36) 78%, rgba(226,232,240,0.48) 100%)';
    case 'explosion_shake':
      return 'radial-gradient(ellipse at center, rgba(6,7,17,0) 44%, rgba(220,38,38,0.42) 76%, rgba(251,146,60,0.56) 100%)';
    default:
      return `radial-gradient(ellipse at center, rgba(6,7,17,0) 54%, ${accentColor}33 84%, ${secondaryColor}44 100%)`;
  }
}

function renderEffectIcon(spec: SignatureEmoteSpec): React.ReactNode {
  switch (spec.screenEffect) {
    case 'electro_flash':
    case 'time_stop':
      return <Zap className="h-4 w-4 shrink-0" aria-hidden="true" />;
    case 'explosion_shake':
    case 'crimson_flash':
      return <Flame className="h-4 w-4 shrink-0" aria-hidden="true" />;
    case 'gold_burst':
      return <Swords className="h-4 w-4 shrink-0" aria-hidden="true" />;
    default:
      return <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />;
  }
}

export const AnimeCutInOverlay = React.memo<AnimeCutInOverlayProps>(
  function AnimeCutInOverlay({
    activeCutIn: activeCutInProp,
    durationMs = DEFAULT_CUT_IN_DURATION_MS,
    className,
  }) {
    const { activeCutIn: contextCutIn } = useMysticApp();
    const reducedMotion = useReducedMotion();

    const sourceCutIn =
      activeCutInProp !== undefined ? activeCutInProp : contextCutIn;

    const [dismissedTriggerId, setDismissedTriggerId] = useState<number | null>(
      null
    );

    useEffect(() => {
      if (!sourceCutIn) return;
      const currentTriggerId = sourceCutIn.triggerId;
      const specMeta = CHARACTER_SIGNATURE_META[sourceCutIn.emoteId];
      const effectiveMs = Math.max(
        durationMs,
        Math.min(9800, (specMeta?.voiceDurationMs ?? durationMs) + 450)
      );
      const timerId = window.setTimeout(() => {
        setDismissedTriggerId(currentTriggerId);
      }, effectiveMs);
      return () => {
        window.clearTimeout(timerId);
      };
    }, [sourceCutIn, durationMs]);

    const visibleCutIn =
      sourceCutIn && sourceCutIn.triggerId !== dismissedTriggerId
        ? sourceCutIn
        : null;

    const spec: SignatureEmoteSpec | undefined = visibleCutIn
      ? CHARACTER_SIGNATURE_META[visibleCutIn.emoteId]
      : undefined;

    const characterLabel = useMemo(() => {
      if (!spec) return '';
      const skinOption = CHARACTER_SKIN_OPTIONS.find(
        (opt) => opt.value === spec.skinId
      );
      return skinOption?.label ?? spec.title;
    }, [spec]);

    const portraitUrl = spec ? getCharacterPortraitUrl(spec.skinId) : null;

    const isTimeStop = spec?.screenEffect === 'time_stop';
    const isExplosion = spec?.screenEffect === 'explosion_shake';
    const isVoidInvert = spec?.screenEffect === 'void_invert';

    return (
      <div
        aria-live="polite"
        aria-atomic="true"
        className={`pointer-events-none fixed inset-0 z-[55] overflow-hidden select-none ${className ?? ''}`}
      >
        <AnimatePresence mode="wait">
          {visibleCutIn && spec && (
            <motion.div
              key={`cutin-${visibleCutIn.triggerId}`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{
                opacity: 0,
                transition: { duration: reducedMotion ? 0.05 : 0.24, ease: 'easeIn' },
              }}
              transition={{ duration: reducedMotion ? 0.05 : 0.14, ease: 'easeOut' }}
              className="pointer-events-none absolute inset-0 overflow-hidden"
            >
              {/* 1. Za Warudo radial expanding invert/desaturate ring wave (0.95s, skipped under reducedMotion) */}
              {!reducedMotion && isTimeStop && (
                <>
                  <div aria-hidden="true" className="za-warudo-ripple" />
                  <motion.div
                    aria-hidden="true"
                    initial={{ scale: 0.12, opacity: 0.95 }}
                    animate={{ scale: 2.15, opacity: 0 }}
                    transition={{
                      duration: 0.95,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    style={{
                      borderColor: spec.secondaryColor,
                      boxShadow: `0 0 40px ${spec.accentColor}, inset 0 0 32px ${spec.secondaryColor}`,
                    }}
                    className="pointer-events-none absolute left-1/2 top-1/2 -ml-[32vmax] -mt-[32vmax] h-[64vmax] w-[64vmax] rounded-full border-2 will-change-transform"
                  />
                </>
              )}

              {/* 1b. Void Invert singularity ring for Gojo / Aizen */}
              {!reducedMotion && isVoidInvert && (
                <motion.div
                  aria-hidden="true"
                  initial={{ scale: 1.45, opacity: 0.72 }}
                  animate={{ scale: 0.18, opacity: 0 }}
                  transition={{ duration: 0.78, ease: [0.22, 1, 0.36, 1] }}
                  style={{
                    borderColor: spec.accentColor,
                    boxShadow: `0 0 42px ${spec.accentColor}, inset 0 0 28px ${spec.secondaryColor}`,
                  }}
                  className="pointer-events-none absolute left-1/2 top-1/2 -ml-[30vmax] -mt-[30vmax] h-[60vmax] w-[60vmax] rounded-full border-2 mix-blend-screen will-change-transform"
                />
              )}

              {/* 2. Classy peripheral screen-edge aura vignette flash (leaves center 3D face clear) */}
              <motion.div
                aria-hidden="true"
                initial={{ opacity: 0 }}
                animate={
                  reducedMotion
                    ? { opacity: 0.55 }
                    : { opacity: [0, 0.92, 0.55, 0.25] }
                }
                transition={{
                  duration: reducedMotion ? 0.1 : 1.4,
                  times: [0, 0.18, 0.55, 1],
                  ease: 'easeOut',
                }}
                style={{
                  backgroundImage: resolveVignetteGradient(
                    spec.screenEffect,
                    spec.accentColor,
                    spec.secondaryColor
                  ),
                }}
                className="pointer-events-none absolute inset-0"
              />

              {/* 3. Upper-band sleek skill crest tag (tucked above center 3D face) */}
              <motion.div
                initial={
                  reducedMotion
                    ? { opacity: 0 }
                    : { opacity: 0, x: 48, skewX: -12 }
                }
                animate={
                  reducedMotion
                    ? { opacity: 1 }
                    : { opacity: 1, x: 0, skewX: -12 }
                }
                exit={
                  reducedMotion
                    ? { opacity: 0 }
                    : { opacity: 0, x: 36, transition: { duration: 0.18 } }
                }
                transition={{
                  type: 'spring',
                  stiffness: 420,
                  damping: 30,
                  mass: 0.65,
                }}
                style={{
                  borderColor: `${spec.accentColor}88`,
                  boxShadow: `0 8px 26px -8px rgba(6,7,17,0.92), 0 0 22px -6px ${spec.accentColor}88`,
                }}
                className="pointer-events-none absolute top-14 sm:top-16 right-3 sm:right-8 max-w-[88vw] rounded-lg border bg-[#080a18]/90 backdrop-blur-md px-3.5 py-1.5"
              >
                <div className="flex items-center gap-2 skew-x-[12deg]">
                  <span
                    style={{ color: spec.secondaryColor }}
                    className="inline-flex items-center"
                  >
                    {renderEffectIcon(spec)}
                  </span>
                  <span className="text-[11px] sm:text-xs font-extrabold uppercase tracking-[0.16em] text-amber-200 truncate">
                    {spec.title}
                  </span>
                  <span
                    aria-hidden="true"
                    className="hidden sm:inline-block h-3 w-px bg-white/20"
                  />
                  <span className="hidden sm:inline text-[11px] font-semibold text-slate-300 truncate">
                    {characterLabel}
                  </span>
                </div>
              </motion.div>

              {/* 4. Lower-third diagonal kinetic Cut-In ribbon (never blocks center 3D character face!) */}
              <motion.div
                initial={
                  reducedMotion
                    ? { opacity: 0 }
                    : { opacity: 0, x: '-18%', scaleY: 0.72, rotate: -2.4 }
                }
                animate={
                  reducedMotion
                    ? { opacity: 1 }
                    : isExplosion
                      ? {
                          opacity: 1,
                          x: ['0%', '-1.2%', '1.2%', '-0.6%', '0.4%', '0%'],
                          scaleY: 1,
                          rotate: -2.4,
                        }
                      : { opacity: 1, x: '0%', scaleY: 1, rotate: -2.4 }
                }
                exit={
                  reducedMotion
                    ? { opacity: 0 }
                    : {
                        opacity: 0,
                        x: '14%',
                        scaleY: 0.82,
                        rotate: -2.4,
                        transition: { duration: 0.2, ease: 'easeIn' },
                      }
                }
                transition={
                  isExplosion && !reducedMotion
                    ? {
                        opacity: { duration: 0.14 },
                        scaleY: { type: 'spring', stiffness: 460, damping: 28 },
                        x: { duration: 0.42, ease: 'easeOut' },
                      }
                    : {
                        type: 'spring',
                        stiffness: 430,
                        damping: 30,
                        mass: 0.7,
                      }
                }
                style={{
                  borderTopColor: spec.accentColor,
                  borderBottomColor: spec.secondaryColor,
                  boxShadow: `0 16px 42px -10px rgba(6,7,17,0.95), 0 0 36px -8px ${spec.accentColor}75`,
                }}
                className="pointer-events-none absolute inset-x-[-4%] bottom-[11%] sm:bottom-[12%] anime-speedlines border-y-2 backdrop-blur-md py-2.5 sm:py-3.5 px-7 sm:px-12 will-change-transform"
              >
                {/* Glowing character accent streak across top & bottom edges */}
                <div
                  aria-hidden="true"
                  style={{
                    background: `linear-gradient(90deg, transparent 0%, ${spec.accentColor}55 22%, ${spec.secondaryColor}66 55%, transparent 100%)`,
                  }}
                  className="pointer-events-none absolute inset-x-0 top-0 h-1"
                />

                <div className="relative mx-auto flex max-w-5xl items-center gap-3.5 sm:gap-6">
                  {/* Slanted Persona / Honkai-Style Parallelogram Portrait Cut-In */}
                  {portraitUrl && (
                    <motion.div
                      initial={
                        reducedMotion
                          ? { opacity: 0 }
                          : { opacity: 0, x: -32, scale: 0.9 }
                      }
                      animate={{ opacity: 1, x: 0, scale: 1 }}
                      transition={
                        reducedMotion
                          ? { duration: 0.08 }
                          : {
                              type: 'spring',
                              stiffness: 420,
                              damping: 26,
                              mass: 0.7,
                            }
                      }
                      style={{
                        borderColor: spec.secondaryColor,
                        boxShadow: `0 0 24px -2px ${spec.accentColor}, 0 0 12px ${spec.secondaryColor}88, inset 0 0 18px ${spec.accentColor}66`,
                        background: `radial-gradient(circle at 50% 35%, ${spec.accentColor}44, rgba(6,7,17,0.95) 82%)`,
                      }}
                      className="relative h-20 w-24 sm:h-28 sm:w-36 md:h-32 md:w-40 shrink-0 -skew-x-12 overflow-hidden rounded-md border-2 will-change-transform"
                    >
                      <img
                        src={portraitUrl}
                        alt={characterLabel}
                        data-testid="cutin-portrait"
                        className="h-full w-full skew-x-12 scale-[1.24] object-cover object-top"
                      />
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-[#060711]/50 via-transparent to-white/15"
                      />
                      <div
                        aria-hidden="true"
                        style={{
                          backgroundColor: spec.secondaryColor,
                          boxShadow: `0 0 12px ${spec.secondaryColor}`,
                        }}
                        className="pointer-events-none absolute inset-y-0 right-0 w-1 opacity-90"
                      />
                    </motion.div>
                  )}

                  <div className="min-w-0 flex-1 flex flex-col gap-1 sm:gap-1.5">
                    {/* Player badge + Character signature badge */}
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        style={{
                          backgroundColor: `${spec.accentColor}2e`,
                          borderColor: `${spec.accentColor}99`,
                          color: '#fff',
                        }}
                        className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] sm:text-xs font-bold tracking-wide shadow-sm"
                      >
                        <span
                          aria-hidden="true"
                          style={{ backgroundColor: spec.secondaryColor }}
                          className="h-1.5 w-1.5 rounded-full"
                        />
                        <span className="max-w-[180px] truncate">
                          {visibleCutIn.playerName}
                        </span>
                      </span>

                      <span className="text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-amber-300/90 truncate">
                        {characterLabel}
                      </span>
                    </div>

                    {/* Bold Japanese Signature Quote */}
                    <p
                      style={{
                        textShadow: `0 2px 14px ${spec.accentColor}99, 0 1px 2px rgba(0,0,0,0.95)`,
                      }}
                      className="font-mystic text-base sm:text-2xl md:text-[26px] font-black tracking-wide text-white leading-snug"
                    >
                      「{spec.japaneseLine}」
                    </p>

                    {/* Romaji + Vietnamese Translation */}
                    <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-0.5 sm:gap-4">
                      <p className="text-[11px] sm:text-xs italic font-medium text-slate-300/95 leading-snug truncate">
                        {spec.romaji}
                      </p>
                      <p
                        style={{ color: spec.secondaryColor }}
                        className="text-xs sm:text-sm font-bold tracking-wide drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)] leading-snug"
                      >
                        {spec.vietnameseLine}
                      </p>
                    </div>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  }
);

export default AnimeCutInOverlay;
