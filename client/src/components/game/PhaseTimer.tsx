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
          className={`inline-flex items-center gap-2 rounded-xl border-2 px-4 py-1.5 shadow-paper-sm transition-colors ${
            isUrgent
              ? 'border-[var(--border-ink)] bg-[var(--vermilion-paper)] text-[var(--vermilion-ink)] animate-paper-pulse'
              : 'border-[var(--border-ink)] bg-[var(--paper-cream)] text-[var(--ink-primary)]'
          }`}
          aria-live="off"
        >
          <Clock
            className={`h-3.5 w-3.5 shrink-0 ${
              isUrgent ? 'text-[var(--vermilion-ink)]' : 'text-[var(--gold-text)]'
            }`}
            aria-hidden="true"
          />
          <p className="text-xs sm:text-sm font-bold tracking-wide">
            Bắt đầu đêm đầu tiên sau{' '}
            <span className="font-mono-code font-extrabold text-[var(--gold-text)] tabular-nums">
              {remainingSec}s
            </span>
          </p>
        </div>
      );
    }

    if (variant === 'compact') {
      return (
        <div
          className={`inline-flex items-center gap-1.5 rounded-lg border-2 px-2 py-0.5 text-xs font-extrabold shadow-paper-xs transition-colors ${
            isUrgent
              ? 'border-[var(--border-solid-btn)] bg-[var(--vermilion-fill)] text-white animate-paper-pulse'
              : 'border-[var(--border-ink)] bg-[var(--paper-ivory)] text-[var(--ink-primary)]'
          }`}
          aria-label={`Còn ${remainingSec} giây`}
        >
          <Clock
            className={`h-3.5 w-3.5 shrink-0 ${
              isUrgent ? 'text-white' : isNight ? 'text-[var(--sky-ink)]' : 'text-[var(--gold-text)]'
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
        className={`pointer-events-auto inline-flex min-w-[104px] sm:min-w-[116px] flex-col gap-1 rounded-lg border-2 px-2.5 py-1 shadow-paper-xs transition-colors ${
          isUrgent
            ? 'border-[var(--border-solid-btn)] bg-[var(--vermilion-paper)] text-[var(--vermilion-ink)] animate-paper-pulse'
            : 'border-[var(--border-ink)] bg-[var(--paper-ivory)] text-[var(--ink-primary)]'
        }`}
        aria-label={`Thời gian còn lại ${remainingSec} giây`}
      >
        <div className="flex items-center justify-center gap-1.5">
          <Clock
            className={`h-3.5 w-3.5 shrink-0 ${
              isUrgent
                ? 'text-[var(--vermilion-ink)]'
                : isNight
                  ? 'text-[var(--sky-ink)]'
                  : 'text-[var(--gold-text)]'
            }`}
            aria-hidden="true"
          />
          <span className="font-mono-code text-xs sm:text-sm font-extrabold tracking-wider tabular-nums leading-none">
            {formatCountdown(remainingSec)}
          </span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-[3px] border border-[var(--border-ink)] bg-[var(--paper-parchment)]">
          <div
            className={`h-full transition-[width] duration-200 ease-linear ${
              isUrgent
                ? 'bg-[var(--vermilion-fill)]'
                : isNight
                  ? 'bg-[var(--sky-fill)]'
                  : 'bg-[var(--gold-main)]'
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
