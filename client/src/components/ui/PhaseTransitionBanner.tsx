import React, { useEffect, useRef, useState } from 'react';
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
import { useGameApp } from '../../stores/gameAppContext';
import { GamePanel, IconMedallion } from './index';

export interface PhaseTransitionBannerProps {
  room?: Pick<RoomState, 'phase' | 'dayNumber' | 'activeEvent'> | null;
  phase?: GamePhase | null;
  dayNumber?: number;
  activeEvent?: ActiveGameEvent | null;
  durationMs?: number;
  inline?: boolean;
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
}

const DEFAULT_BANNER_DURATION_MS = 2300;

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
  const info = PHASE_INFO[phase] ?? { title: phase, subtitle: '' };
  const isNight = phase.startsWith('NIGHT_');
  const isBloodMoon =
    activeEvent?.id === 'BLOOD_MOON' && (isNight || forceBloodMoonHighlight);

  if (isBloodMoon) {
    return {
      id: `blood-moon-${safeDay}-${phase}-${seq}`,
      theme: 'blood_moon',
      eyebrow: `ĐÊM ${safeDay} · TRĂNG MÁU`,
      title: isNight
        ? `Trăng Máu — ${info.title.replace(/^Ban Đêm —\s*/, '')}`
        : GAME_EVENTS.BLOOD_MOON.title,
      subtitle: GAME_EVENTS.BLOOD_MOON.description,
    };
  }
  if (phase === 'ROLE_REVEAL') {
    return {
      id: `phase-${phase}-${seq}`,
      theme: 'role_reveal',
      eyebrow: 'KHỞI ĐẦU VÁN ĐẤU',
      title: info.title,
      subtitle: info.subtitle,
    };
  }
  if (phase === 'HUNTER_SHOT') {
    return {
      id: `phase-${phase}-${seq}`,
      theme: 'hunter',
      eyebrow: 'PHẢN KÍCH SINH TỬ',
      title: info.title,
      subtitle: info.subtitle,
    };
  }
  if (phase === 'MORNING_ANNOUNCEMENT') {
    return {
      id: `phase-${phase}-${safeDay}-${seq}`,
      theme: 'morning',
      eyebrow: `NGÀY ${safeDay} · BÌNH MINH`,
      title: info.title,
      subtitle: info.subtitle,
    };
  }
  if (phase === 'DAY_DISCUSSION') {
    return {
      id: `phase-${phase}-${safeDay}-${seq}`,
      theme: 'discussion',
      eyebrow: `NGÀY ${safeDay} · HỘI NGHỊ`,
      title: info.title,
      subtitle: info.subtitle,
    };
  }
  if (phase === 'DAY_VOTING') {
    return {
      id: `phase-${phase}-${safeDay}-${seq}`,
      theme: 'voting',
      eyebrow: `NGÀY ${safeDay} · PHÁN QUYẾT`,
      title: info.title,
      subtitle: info.subtitle,
    };
  }
  return {
    id: `phase-${phase}-${safeDay}-${seq}`,
    theme: 'night',
    eyebrow: `ĐÊM ${safeDay}`,
    title: info.title,
    subtitle: info.subtitle,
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
    inline = false,
    className,
  }) {
    const { isMobileLandscape = false } = useGameApp() as ReturnType<typeof useGameApp> & {
      isMobileLandscape?: boolean;
    };
    const resolvedPhase: GamePhase | null =
      phaseProp !== undefined ? phaseProp : room?.phase ?? null;
    const resolvedDay: number =
      dayNumberProp !== undefined ? dayNumberProp : room?.dayNumber ?? 1;
    const resolvedEvent: ActiveGameEvent | null =
      activeEventProp !== undefined ? activeEventProp : room?.activeEvent ?? null;
    const resolvedEventId = resolvedEvent?.id ?? null;
    const resolvedEventDay = resolvedEvent?.dayNumber ?? null;

    const [banner, setBanner] = useState<BannerState | null>(null);
    const prevPhaseRef = useRef<GamePhase | null>(null);
    const prevBloodMoonKeyRef = useRef<string | null>(null);
    const resolvedEventRef = useRef<ActiveGameEvent | null>(resolvedEvent);
    resolvedEventRef.current = resolvedEvent;
    const seqRef = useRef<number>(0);

    const bloodMoonKey =
      resolvedEventId === 'BLOOD_MOON' && resolvedEventDay !== null
        ? `BLOOD_MOON:${resolvedEventDay}`
        : null;

    useEffect(() => {
      if (!resolvedPhase || resolvedPhase === 'LOBBY' || resolvedPhase === 'GAME_OVER') {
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

      if (!phaseChanged && !bloodMoonTriggered) return;
      if (!isTriggerablePhase(resolvedPhase) && !bloodMoonTriggered) return;

      seqRef.current += 1;
      const nextBanner = buildBannerState(
        resolvedPhase,
        resolvedDay,
        resolvedEventRef.current,
        bloodMoonTriggered,
        seqRef.current
      );
      setBanner(nextBanner);
    }, [bloodMoonKey, resolvedDay, resolvedEventDay, resolvedEventId, resolvedPhase]);

    useEffect(() => {
      if (!banner) return;
      const bannerId = banner.id;
      const timerId = window.setTimeout(() => {
        setBanner((current) => (current?.id === bannerId ? null : current));
      }, durationMs);

      return () => window.clearTimeout(timerId);
    }, [banner?.id, durationMs]);

    if (!banner) return null;

    const isDanger =
      banner.theme === 'blood_moon' ||
      banner.theme === 'voting' ||
      banner.theme === 'hunter';

    return (
      <div
        aria-live="polite"
        aria-atomic="true"
        className={`pointer-events-none ${
          inline ? 'w-full' : 'absolute inset-x-0 top-14 z-30 pt-safe px-safe'
        } flex justify-center px-3 select-none ${className ?? ''}`}
      >
        <GamePanel
          key={banner.id}
          variant={isDanger ? 'vermilion' : 'gilded'}
          padding="sm"
          ornate
          className={`pointer-events-none w-full max-w-md max-h-[42dvh] overflow-y-auto overscroll-contain custom-scrollbar animate-panel-in ${
            isMobileLandscape ? 'px-3 py-1.5' : 'px-4 py-2.5'
          }`}
        >
          <div className="flex items-center gap-2.5 sm:gap-3">
            <IconMedallion
              variant={isDanger ? 'vermilion' : 'gold'}
              size={isMobileLandscape ? 'sm' : 'md'}
            >
              {renderBannerIcon(banner.theme)}
            </IconMedallion>
            <div className="min-w-0 flex-1">
              <p
                className={`text-[10px] font-extrabold uppercase tracking-[0.18em] truncate ${
                  isDanger ? 'text-[var(--vermilion-ink)]' : 'text-[var(--gold-text)]'
                }`}
              >
                {banner.eyebrow}
              </p>
              <h3
                className={`font-display font-extrabold text-[var(--ink-primary)] truncate ${
                  isMobileLandscape ? 'text-sm' : 'text-base sm:text-lg'
                }`}
              >
                {banner.title}
              </h3>
              {banner.subtitle && (
                <p className="text-xs font-semibold text-[var(--ink-secondary)] line-clamp-1">
                  {banner.subtitle}
                </p>
              )}
            </div>
          </div>
        </GamePanel>
      </div>
    );
  }
);

export default PhaseTransitionBanner;
