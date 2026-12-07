import React, { forwardRef, useId } from 'react';

export interface GameInputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string | null;
  icon?: React.ReactNode;
  rightSlot?: React.ReactNode;
  containerClassName?: string;
}

const GameInputBase = forwardRef<HTMLInputElement, GameInputProps>(function GameInput(
  {
    label,
    error,
    icon,
    rightSlot,
    id: propId,
    className = '',
    containerClassName = '',
    ...rest
  },
  ref
) {
  const autoId = useId();
  const inputId = propId ?? autoId;
  const errorId = `${inputId}-error`;
  const hasError = Boolean(error);

  return (
    <div className={`w-full ${containerClassName}`}>
      {label && (
        <label
          htmlFor={inputId}
          className="mb-1 block font-display text-xs font-extrabold uppercase tracking-wider text-[#584836] dark:text-[#C6B9A4]"
        >
          {label}
        </label>
      )}
      <div
        className={`relative flex min-w-0 items-center rounded-[9px] border-2 bg-[#FFFCF5] dark:bg-[#15120E] shadow-[inset_0_2px_0_rgba(36,28,20,0.08),2px_2px_0_var(--ui-shadow-color)] transition-colors focus-within:ring-2 focus-within:ring-[#E5B33A] ${
          hasError
            ? 'border-[#C93B2B] dark:border-[#F87171]'
            : 'border-[#241C14] dark:border-[#5A4A35] focus-within:border-[#D4A548]'
        }`}
      >
        {icon && (
          <span
            aria-hidden="true"
            className="pointer-events-none pl-2.5 text-[#786753] dark:text-[#988B77] shrink-0"
          >
            {icon}
          </span>
        )}
        <input
          ref={ref}
          id={inputId}
          aria-invalid={hasError || undefined}
          aria-describedby={hasError ? errorId : undefined}
          className={`min-h-[42px] sm:min-h-[38px] min-w-0 w-full bg-transparent px-3 py-1.5 text-base sm:text-sm font-semibold text-[#241C14] dark:text-[#F4EDE0] placeholder:text-[#786753]/70 dark:placeholder:text-[#988B77]/70 outline-none focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-55 ${
            icon ? 'pl-2' : ''
          } ${rightSlot ? 'pr-2' : ''} ${className}`}
          {...rest}
        />
        {rightSlot && (
          <div className="pr-2 shrink-0 flex items-center">{rightSlot}</div>
        )}
      </div>
      {hasError && (
        <p
          id={errorId}
          role="alert"
          className="mt-1 text-xs font-bold text-[#8F2318] dark:text-[#F87171]"
        >
          {error}
        </p>
      )}
    </div>
  );
});

export const GameInput = React.memo(GameInputBase);
