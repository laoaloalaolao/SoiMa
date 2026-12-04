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
          className={`px-4 py-2 rounded-full border shadow-lg transition-colors ${
            isUrgent
              ? 'border-red-500/70 bg-red-950/80 text-red-100 animate-pulse motion-reduce:animate-none'
              : 'border-slate-700/70 bg-slate-900/85 text-slate-200'
          }`}
          aria-live="off"
        >
          <p className="text-sm font-medium tracking-wide">
            Bắt đầu đêm đầu tiên sau{' '}
            <span className="font-mono font-bold text-amber-400 tabular-nums">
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
          className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-xs font-bold shadow-md backdrop-blur-xl transition-colors ${
            isUrgent
              ? 'border-red-500/80 bg-red-950/85 text-red-100 animate-pulse motion-reduce:animate-none'
              : 'border-white/15 bg-slate-950/80 text-slate-100'
          }`}
          aria-label={`Còn ${remainingSec} giây`}
        >
          <Clock
            className={`h-3.5 w-3.5 shrink-0 ${
              isUrgent ? 'text-red-400' : isNight ? 'text-indigo-300' : 'text-amber-400'
            }`}
            aria-hidden="true"
          />
          <span className="font-mono tabular-nums tracking-wider">
            {formatCountdown(remainingSec)}
          </span>
        </div>
      );
    }

    return (
      <div
        className={`pointer-events-auto flex min-w-[180px] flex-col gap-1.5 rounded-2xl border px-4 py-2 shadow-xl backdrop-blur-xl transition-colors ${
          isUrgent
            ? 'animate-pulse motion-reduce:animate-none border-red-500/80 bg-red-950/85 text-red-100 shadow-red-600/30'
            : 'border-white/15 bg-slate-950/80 text-slate-100'
        }`}
        aria-label={`Thời gian còn lại ${remainingSec} giây`}
      >
        <div className="flex items-center justify-center gap-2">
          <Clock
            className={`h-4 w-4 shrink-0 ${
              isUrgent ? 'text-red-400' : isNight ? 'text-indigo-300' : 'text-amber-400'
            }`}
            aria-hidden="true"
          />
          <span className="font-mono text-lg font-extrabold tracking-wider tabular-nums">
            {formatCountdown(remainingSec)}
          </span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
          <div
            className={`h-full rounded-full transition-all duration-200 ${
              isUrgent
                ? 'bg-gradient-to-r from-red-500 to-orange-400'
                : isNight
                  ? 'bg-gradient-to-r from-indigo-500 to-sky-400'
                  : 'bg-gradient-to-r from-amber-500 to-yellow-400'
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
