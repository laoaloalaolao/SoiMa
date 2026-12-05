import React, { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';
import type { PhaseTimerProps } from '../../types/game';

const formatCountdown = (totalSeconds: number): string => {
  const clamped = Math.max(0, totalSeconds);
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

export const PhaseTimer: React.FC<PhaseTimerProps> = React.memo(
  ({ phaseEndsAt, phaseDurationSec, isNight = false, variant = 'hud' }) => {
    const [now, setNow] = useState<number>(() => Date.now());

    useEffect(() => {
      if (!phaseEndsAt) return;
      setNow(Date.now());
      const intervalId = window.setInterval(() => {
        setNow(Date.now());
      }, 250);
      return () => window.clearInterval(intervalId);
    }, [phaseEndsAt]);

    if (!phaseEndsAt) {
      return null;
    }

    const remainingMs = Math.max(0, phaseEndsAt - now);
    const totalMs = Math.max(1000, (phaseDurationSec || 1) * 1000);
    const remainingSec = Math.ceil(remainingMs / 1000);
    const progressPct = Math.min(100, Math.max(0, (remainingMs / totalMs) * 100));
    const isUrgent = remainingMs > 0 && remainingSec <= 5;

    if (variant === 'card') {
      return (
        <div
          className={`inline-flex items-center gap-2 rounded-full border px-4 py-1.5 backdrop-blur-md shadow-[0_8px_24px_-10px_rgba(6,7,17,0.9)] transition-colors ${
            isUrgent
              ? 'border-rose-500/70 bg-rose-950/85 text-rose-100 animate-mystic-pulse motion-reduce:animate-none'
              : 'border-violet-500/35 bg-[#0c0e1d]/90 text-[#f1f5f9]'
          }`}
          aria-live="off"
        >
          <Clock
            className={`h-3.5 w-3.5 shrink-0 ${
              isUrgent ? 'text-rose-400' : 'text-amber-400'
            }`}
            aria-hidden="true"
          />
          <p className="text-xs sm:text-sm font-medium tracking-wide">
            Bắt đầu đêm đầu tiên sau{' '}
            <span className="font-mono-code font-bold text-amber-300 tabular-nums">
              {remainingSec}s
            </span>
            ...
          </p>
        </div>
      );
    }

    if (variant === 'compact') {
      return (
        <div
          className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-xs font-bold backdrop-blur-md transition-colors ${
            isUrgent
              ? 'border-rose-500/75 bg-rose-950/85 text-rose-100 shadow-[0_0_16px_-4px_rgba(225,29,72,0.55)] animate-mystic-pulse motion-reduce:animate-none'
              : isNight
                ? 'border-violet-400/35 bg-[#0c0e1d]/85 text-[#f1f5f9]'
                : 'border-amber-400/35 bg-[#0c0e1d]/85 text-[#f1f5f9]'
          }`}
          aria-label={`Còn ${remainingSec} giây`}
        >
          <Clock
            className={`h-3.5 w-3.5 shrink-0 ${
              isUrgent ? 'text-rose-400' : isNight ? 'text-violet-300' : 'text-amber-400'
            }`}
            aria-hidden="true"
          />
          <span className="font-mono-code tabular-nums tracking-wider">
            {formatCountdown(remainingSec)}
          </span>
        </div>
      );
    }

    return (
      <div
        className={`pointer-events-auto inline-flex min-w-[116px] sm:min-w-[132px] flex-col gap-1 rounded-xl border px-3 py-1.5 backdrop-blur-md transition-colors ${
          isUrgent
            ? 'border-rose-500/80 bg-rose-950/85 text-rose-100 shadow-[0_0_20px_-6px_rgba(225,29,72,0.6)] animate-mystic-pulse motion-reduce:animate-none'
            : isNight
              ? 'border-violet-400/35 bg-[#13162b]/85 text-[#f1f5f9]'
              : 'border-amber-400/35 bg-[#13162b]/85 text-[#f1f5f9]'
        }`}
        aria-label={`Thời gian còn lại ${remainingSec} giây`}
      >
        <div className="flex items-center justify-center gap-1.5">
          <Clock
            className={`h-3.5 w-3.5 shrink-0 ${
              isUrgent ? 'text-rose-400' : isNight ? 'text-violet-300' : 'text-amber-400'
            }`}
            aria-hidden="true"
          />
          <span className="font-mono-code text-sm sm:text-base font-bold tracking-wider tabular-nums leading-none">
            {formatCountdown(remainingSec)}
          </span>
        </div>
        <div className="h-1 w-full overflow-hidden rounded-full bg-white/10">
          <div
            className={`h-full rounded-full transition-[width] duration-200 ease-linear ${
              isUrgent
                ? 'bg-gradient-to-r from-rose-500 to-amber-400'
                : isNight
                  ? 'bg-gradient-to-r from-violet-500 to-purple-300'
                  : 'bg-gradient-to-r from-amber-500 to-yellow-300'
            }`}
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>
    );
  }
);

PhaseTimer.displayName = 'PhaseTimer';

export default PhaseTimer;
