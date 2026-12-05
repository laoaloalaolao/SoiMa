import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  Crosshair,
  Flame,
  Moon,
  Scale,
  Skull,
  Sparkles,
  Sun,
} from 'lucide-react';
import { GAME_EVENTS, PHASE_INFO } from '../../config/constants';
import type { ActiveGameEvent, GamePhase, RoomState } from '../../types/game';

export interface PhaseTransitionBannerProps {
  room?: Pick<RoomState, 'phase' | 'dayNumber' | 'activeEvent'> | null;
  phase?: GamePhase | null;
  dayNumber?: number;
  activeEvent?: ActiveGameEvent | null;
  durationMs?: number;
  className?: string;
}

type BannerThemeKind =
  | 'blood_moon'
  | 'night'
  | 'morning'
  | 'discussion'
  | 'voting'
  | 'hunter'
  | 'role_reveal';

interface BannerState {
  id: string;
  theme: BannerThemeKind;
  eyebrow: string;
  title: string;
  subtitle: string;
  primaryColor: string;
  secondaryColor: string;
}

const DEFAULT_BANNER_DURATION_MS = 2400;

function isTriggerablePhase(phase: GamePhase | null | undefined): phase is GamePhase {
  if (!phase) return false;
  if (phase.startsWith('NIGHT_')) return true;
  return (
    phase === 'ROLE_REVEAL' ||
    phase === 'MORNING_ANNOUNCEMENT' ||
    phase === 'DAY_DISCUSSION' ||
    phase === 'DAY_VOTING' ||
    phase === 'HUNTER_SHOT'
  );
}

function buildBannerState(
  phase: GamePhase,
  dayNumber: number,
  activeEvent: ActiveGameEvent | null | undefined,
  forceBloodMoonHighlight: boolean,
  seq: number
): BannerState {
  const safeDay = Math.max(1, dayNumber || 1);
  const info = PHASE_INFO[phase] ?? {
    title: phase,
    subtitle: '',
  };
  const isNight = phase.startsWith('NIGHT_');
  const isBloodMoon =
    activeEvent?.id === 'BLOOD_MOON' && (isNight || forceBloodMoonHighlight);

  if (isBloodMoon) {
    return {
      id: `blood-moon-${safeDay}-${phase}-${seq}`,
      theme: 'blood_moon',
      eyebrow: `ĐÊM THỨ ${safeDay} · DỊ TƯỢNG HUYẾT NGUYỆT`,
      title: isNight ? `Trăng Máu — ${info.title.replace(/^Ban Đêm —\s*/, '')}` : GAME_EVENTS.BLOOD_MOON.title,
      subtitle: GAME_EVENTS.BLOOD_MOON.description,
      primaryColor: '#e11d48',
      secondaryColor: '#fbbf24',
    };
  }

  if (phase === 'ROLE_REVEAL') {
    return {
      id: `phase-${phase}-${seq}`,
      theme: 'role_reveal',
      eyebrow: 'KHỞI ĐẦU ĐỊNH MỆNH · KHẾ ƯỚC HẮC NGUYỆT',
      title: info.title,
      subtitle: info.subtitle,
      primaryColor: '#f59e0b',
      secondaryColor: '#a78bfa',
    };
  }

  if (phase === 'HUNTER_SHOT') {
    return {
      id: `phase-${phase}-${seq}`,
      theme: 'hunter',
      eyebrow: 'KHOẢNH KHẮC SINH TỬ · PHẢN KÍCH',
      title: info.title,
      subtitle: info.subtitle,
      primaryColor: '#f97316',
      secondaryColor: '#ef4444',
    };
  }

  if (phase === 'MORNING_ANNOUNCEMENT') {
    return {
      id: `phase-${phase}-${safeDay}-${seq}`,
      theme: 'morning',
      eyebrow: `NGÀY THỨ ${safeDay} · BÌNH MINH LÓ DẠNG`,
      title: info.title,
      subtitle: info.subtitle,
      primaryColor: '#fbbf24',
      secondaryColor: '#fb7185',
    };
  }

  if (phase === 'DAY_DISCUSSION') {
    return {
      id: `phase-${phase}-${safeDay}-${seq}`,
      theme: 'discussion',
      eyebrow: `NGÀY THỨ ${safeDay} · HỘI NGHỊ DÂN LÀNG`,
      title: info.title,
      subtitle: info.subtitle,
      primaryColor: '#f59e0b',
      secondaryColor: '#38bdf8',
    };
  }

  if (phase === 'DAY_VOTING') {
    return {
      id: `phase-${phase}-${safeDay}-${seq}`,
      theme: 'voting',
      eyebrow: `NGÀY THỨ ${safeDay} · GIỜ PHÁN QUYẾT`,
      title: info.title,
      subtitle: info.subtitle,
      primaryColor: '#f43f5e',
      secondaryColor: '#fbbf24',
    };
  }

  return {
    id: `phase-${phase}-${safeDay}-${seq}`,
    theme: 'night',
    eyebrow: `ĐÊM THỨ ${safeDay} · HUYẾT NGUYỆT MA PHÁP`,
    title: info.title,
    subtitle: info.subtitle,
    primaryColor: '#8b5cf6',
    secondaryColor: '#fbbf24',
  };
}

function renderBannerIcon(theme: BannerThemeKind): React.ReactNode {
  switch (theme) {
    case 'blood_moon':
      return <Skull className="h-5 w-5" aria-hidden="true" />;
    case 'night':
      return <Moon className="h-5 w-5" aria-hidden="true" />;
    case 'morning':
      return <Sun className="h-5 w-5" aria-hidden="true" />;
    case 'discussion':
      return <Flame className="h-5 w-5" aria-hidden="true" />;
    case 'voting':
      return <Scale className="h-5 w-5" aria-hidden="true" />;
    case 'hunter':
      return <Crosshair className="h-5 w-5" aria-hidden="true" />;
    case 'role_reveal':
    default:
      return <Sparkles className="h-5 w-5" aria-hidden="true" />;
  }
}

export const PhaseTransitionBanner = React.memo<PhaseTransitionBannerProps>(
  function PhaseTransitionBanner({
    room,
    phase: phaseProp,
    dayNumber: dayNumberProp,
    activeEvent: activeEventProp,
    durationMs = DEFAULT_BANNER_DURATION_MS,
    className,
  }) {
    const reducedMotion = useReducedMotion();

    const resolvedPhase: GamePhase | null =
      phaseProp !== undefined ? phaseProp : room?.phase ?? null;
    const resolvedDay: number =
      dayNumberProp !== undefined ? dayNumberProp : room?.dayNumber ?? 1;
    const resolvedEvent: ActiveGameEvent | null =
      activeEventProp !== undefined
        ? activeEventProp
        : room?.activeEvent ?? null;

    const [banner, setBanner] = useState<BannerState | null>(null);
    const prevPhaseRef = useRef<GamePhase | null>(null);
    const prevBloodMoonKeyRef = useRef<string | null>(null);
    const seqRef = useRef<number>(0);

    const bloodMoonKey =
      resolvedEvent?.id === 'BLOOD_MOON'
        ? `BLOOD_MOON:${resolvedEvent.dayNumber}`
        : null;

    useEffect(() => {
      if (
        !resolvedPhase ||
        resolvedPhase === 'LOBBY' ||
        resolvedPhase === 'GAME_OVER'
      ) {
        prevPhaseRef.current = resolvedPhase;
        prevBloodMoonKeyRef.current = bloodMoonKey;
        setBanner(null);
        return;
      }

      const phaseChanged = prevPhaseRef.current !== resolvedPhase;
      const bloodMoonTriggered =
        bloodMoonKey !== null && prevBloodMoonKeyRef.current !== bloodMoonKey;

      prevPhaseRef.current = resolvedPhase;
      prevBloodMoonKeyRef.current = bloodMoonKey;

      if (!phaseChanged && !bloodMoonTriggered) {
        return;
      }

      if (!isTriggerablePhase(resolvedPhase) && !bloodMoonTriggered) {
        return;
      }

      seqRef.current += 1;
      const nextBanner = buildBannerState(
        resolvedPhase,
        resolvedDay,
        resolvedEvent,
        bloodMoonTriggered,
        seqRef.current
      );
      setBanner(nextBanner);

      const timerId = window.setTimeout(() => {
        setBanner((current) =>
          current?.id === nextBanner.id ? null : current
        );
      }, durationMs);

      return () => {
        window.clearTimeout(timerId);
      };
    }, [bloodMoonKey, durationMs, resolvedDay, resolvedEvent, resolvedPhase]);

    return (
      <div
        aria-live="polite"
        aria-atomic="true"
        className={`pointer-events-none fixed inset-x-0 top-16 sm:top-20 z-[45] flex justify-center px-3 sm:px-6 select-none ${className ?? ''}`}
      >
        <AnimatePresence mode="wait">
          {banner && (
            <motion.div
              key={banner.id}
              initial={
                reducedMotion
                  ? { opacity: 0 }
                  : { opacity: 0, y: -14, scale: 0.94 }
              }
              animate={
                reducedMotion
                  ? { opacity: 1 }
                  : { opacity: 1, y: 0, scale: 1 }
              }
              exit={
                reducedMotion
                  ? { opacity: 0, transition: { duration: 0.05 } }
                  : {
                      opacity: 0,
                      y: -10,
                      scale: 0.97,
                      transition: { duration: 0.22, ease: 'easeIn' },
                    }
              }
              transition={{
                type: 'spring',
                stiffness: 410,
                damping: 29,
                mass: 0.72,
              }}
              style={{
                borderColor: `${banner.primaryColor}70`,
                boxShadow: `0 18px 42px -14px rgba(6,7,17,0.94), 0 0 32px -8px ${banner.primaryColor}66`,
              }}
              className="pointer-events-none relative w-full max-w-lg overflow-hidden rounded-2xl mystic-glass-strong px-4 py-3 sm:px-6 sm:py-3.5 will-change-transform"
            >
              {/* Top & bottom arcane gradient trim */}
              <motion.div
                aria-hidden="true"
                initial={reducedMotion ? { scaleX: 1 } : { scaleX: 0.25 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                style={{
                  background: `linear-gradient(90deg, transparent 0%, ${banner.primaryColor} 35%, ${banner.secondaryColor} 65%, transparent 100%)`,
                }}
                className="pointer-events-none absolute inset-x-0 top-0 h-[2px] origin-center"
              />
              <div
                aria-hidden="true"
                style={{
                  background: `radial-gradient(ellipse 80% 90% at 50% 0%, ${banner.primaryColor}2b, transparent 72%)`,
                }}
                className="pointer-events-none absolute inset-0"
              />

              <div className="relative z-10 flex items-center gap-3.5">
                {/* Arcane Crest Medallion */}
                <div
                  aria-hidden="true"
                  style={{
                    borderColor: `${banner.secondaryColor}75`,
                    backgroundColor: `${banner.primaryColor}24`,
                    color: banner.secondaryColor,
                    boxShadow: `0 0 18px -4px ${banner.primaryColor}80`,
                  }}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border"
                >
                  {renderBannerIcon(banner.theme)}
                </div>

                {/* RPG Chapter Copy */}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span
                      style={{ color: banner.secondaryColor }}
                      className="text-[10px] sm:text-[11px] font-extrabold uppercase tracking-[0.18em] truncate"
                    >
                      {banner.eyebrow}
                    </span>
                    <span
                      aria-hidden="true"
                      style={{
                        background: `linear-gradient(90deg, ${banner.secondaryColor}66, transparent)`,
                      }}
                      className="hidden sm:block h-px flex-1"
                    />
                  </div>

                  <h3
                    style={{
                      textShadow: `0 2px 12px ${banner.primaryColor}75`,
                    }}
                    className="font-mystic text-base sm:text-xl font-bold text-[#f8fafc] leading-snug truncate"
                  >
                    {banner.title}
                  </h3>

                  {banner.subtitle && (
                    <p className="mt-0.5 text-xs text-[#cbd5e1] leading-snug line-clamp-2">
                      {banner.subtitle}
                    </p>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  }
);

export default PhaseTransitionBanner;
