import React, { useId } from 'react';

export interface GameSliderProps {
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  onCommit?: (value: number) => void;
  disabled?: boolean;
  label?: string;
  valueDisplay?: string;
  ariaLabel?: string;
  id?: string;
  'data-testid'?: string;
  className?: string;
}

export const GameSlider = React.memo<GameSliderProps>(function GameSlider({
  value,
  min,
  max,
  step = 1,
  onChange,
  onCommit,
  disabled = false,
  label,
  valueDisplay,
  ariaLabel,
  id: propId,
  'data-testid': testId,
  className = '',
}) {
  const autoId = useId();
  const sliderId = propId ?? autoId;
  const span = Math.max(0.0001, max - min);
  const pct = Math.max(0, Math.min(100, ((value - min) / span) * 100));

  const commit = () => {
    if (!disabled) {
      onCommit?.(value);
    }
  };

  return (
    <div className={`w-full ${className}`}>
      {(label || valueDisplay) && (
        <div className="mb-1.5 flex items-center justify-between gap-2">
          {label && (
            <label
              htmlFor={sliderId}
              className="text-xs font-bold text-[#241C14] dark:text-[#F4EDE0] truncate"
            >
              {label}
            </label>
          )}
          {valueDisplay && (
            <span
              data-keep-ink="true"
              className="inline-flex shrink-0 items-center rounded-[5px] border-[1.5px] border-[#241C14] bg-[#FCE8A6] px-1.5 py-0.5 font-mono-code text-[11px] font-extrabold tabular-nums leading-none shadow-paper-badge"
            >
              {valueDisplay}
            </span>
          )}
        </div>
      )}

      <div className={`relative flex h-7 w-full items-center ${disabled ? 'opacity-50' : ''}`}>
        {/* Visual paper groove */}
        <div className="pointer-events-none relative h-3 w-full overflow-hidden rounded-[5px] border-2 border-[#241C14] dark:border-[#5A4A35] bg-[#EDE1C9] dark:bg-[#13100D] shadow-[inset_0_2px_0_rgba(36,28,20,0.12)]">
          {/* 3-Band Stepped Gold Fill */}
          <div
            className="h-full"
            style={{
              width: `${pct}%`,
              background:
                'linear-gradient(180deg, #FCE8A6 0%, #FCE8A6 25%, #E5B33A 25%, #E5B33A 78%, #C9921F 78%, #C9921F 100%)',
            }}
          />
        </div>

        {/* Native accessible range input overlaid cleanly */}
        <input
          id={sliderId}
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          disabled={disabled}
          aria-label={ariaLabel ?? label}
          data-testid={testId}
          onChange={(e) => onChange(Number(e.target.value))}
          onMouseUp={commit}
          onTouchEnd={commit}
          onKeyUp={commit}
          onBlur={commit}
          className="peer absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
        />

        {/* 45-degree Rotated Diamond Thumb */}
        <span
          aria-hidden="true"
          style={{ left: `calc(${pct}% - 8px)` }}
          className="pointer-events-none absolute top-1/2 z-0 h-4 w-4 -translate-y-1/2 rotate-45 rounded-[3px] border-2 border-[#241C14] bg-[#FCE8A6] shadow-paper-badge transition-transform peer-hover:scale-110 peer-focus-visible:scale-125 peer-focus-visible:ring-2 peer-focus-visible:ring-[#D98A00]"
        />
      </div>
    </div>
  );
});
