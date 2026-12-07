import React, { forwardRef } from 'react';
import { Loader2 } from 'lucide-react';
import { uiAudio } from '../../hooks/useUiSound';

export type GameButtonVariant = 'gold' | 'jade' | 'vermilion' | 'lacquer' | 'ghost';
export type GameButtonSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'icon';

export interface GameButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: GameButtonVariant;
  size?: GameButtonSize;
  icon?: React.ReactNode;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  badge?: string | number;
  active?: boolean;
  fullWidth?: boolean;
  loading?: boolean;
  playSound?: boolean;
}

const VARIANT_CLASSES: Record<GameButtonVariant, string> = {
  gold: 'btn-cel-gold border-2 shadow-paper-sm font-extrabold',
  jade: 'btn-cel-jade border-2 shadow-paper-sm font-extrabold',
  vermilion: 'btn-cel-vermilion border-2 shadow-paper-sm font-extrabold',
  lacquer: 'btn-cel-lacquer border-2 shadow-paper-sm font-bold',
  ghost:
    'bg-transparent border-2 border-transparent text-[#241C14] dark:text-[#F4EDE0] font-bold hover:bg-[#EDE1C9]/70 dark:hover:bg-[#231E18] hover:border-[#241C14] dark:hover:border-[#5A4A35]',
};

const SIZE_CLASSES: Record<GameButtonSize, string> = {
  xs: 'min-h-[34px] sm:min-h-[28px] px-2.5 sm:px-2 py-1 text-xs gap-1 rounded-[7px]',
  icon: 'h-9 w-9 sm:h-8 sm:w-8 p-0 text-xs rounded-[7px]',
  sm: 'min-h-[36px] sm:min-h-[34px] px-2.5 py-1.5 text-xs gap-1.5 rounded-[8px]',
  md: 'min-h-[42px] sm:min-h-[40px] px-3.5 py-2 text-sm gap-2 rounded-[9px]',
  lg: 'min-h-[48px] px-4 py-2 text-sm gap-2.5 rounded-[10px]',
  xl: 'min-h-[54px] px-5 py-2.5 text-base gap-3 rounded-[11px]',
};

const GameButtonBase = forwardRef<HTMLButtonElement, GameButtonProps>(
  function GameButton(
    {
      variant = 'lacquer',
      size = 'md',
      icon,
      leftIcon,
      rightIcon,
      badge,
      active = false,
      fullWidth = false,
      loading = false,
      disabled = false,
      playSound = true,
      type = 'button',
      className = '',
      onMouseEnter,
      onClick,
      children,
      ...rest
    },
    ref
  ) {
    const isDisabled = disabled || loading;
    const isGold = variant === 'gold';
    const isLarge = size === 'lg' || size === 'xl';
    const isMini = size === 'xs' || size === 'icon';
    const resolvedIcon = icon ?? leftIcon;

    const handleMouseEnter = (e: React.MouseEvent<HTMLButtonElement>) => {
      if (playSound && !isDisabled) {
        uiAudio.playHoverTick();
      }
      onMouseEnter?.(e);
    };

    const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
      if (playSound && !isDisabled) {
        uiAudio.playClick();
      }
      onClick?.(e);
    };

    const activeClass =
      active && variant !== 'gold'
        ? 'ring-2 ring-[#D4A548] border-[#D4A548] dark:border-[#D4A548]'
        : '';

    const medallionBg =
      variant === 'gold'
        ? 'bg-[#FFF5D6] text-[#5C3B04] border-[#241C14]'
        : variant === 'jade'
          ? 'bg-[#16664B] text-[#FFFCF5] border-[#241C14]'
          : variant === 'vermilion'
            ? 'bg-[#A22B1E] text-[#FFFCF5] border-[#241C14]'
            : 'bg-[#F7F0E0] dark:bg-[#1A1612] text-[#8F5E08] dark:text-[#F3CA68] border-[#241C14] dark:border-[#5A4A35]';

    return (
      <button
        ref={ref}
        type={type}
        disabled={isDisabled}
        aria-busy={loading || undefined}
        data-keep-ink={isGold ? 'true' : undefined}
        onMouseEnter={handleMouseEnter}
        onClick={handleClick}
        className={[
          'inline-flex max-w-full items-center justify-center select-none touch-manipulation whitespace-nowrap leading-none',
          variant !== 'ghost' ? 'game-btn-sheen' : '',
          variant !== 'ghost' ? (isMini ? 'paper-press-mini shadow-paper-xs' : 'paper-press') : 'transition-colors duration-100',
          'disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none',
          VARIANT_CLASSES[variant],
          SIZE_CLASSES[size],
          activeClass,
          fullWidth ? 'w-full' : '',
          className,
        ]
          .filter(Boolean)
          .join(' ')}
        {...rest}
      >
        {loading ? (
          <Loader2
            className="relative z-10 h-4 w-4 shrink-0 animate-spin"
            aria-hidden="true"
          />
        ) : resolvedIcon ? (
          isLarge ? (
            <span
              aria-hidden="true"
              className={`relative z-10 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[7px] border-2 shadow-paper-badge ${medallionBg}`}
            >
              {resolvedIcon}
            </span>
          ) : (
            <span
              aria-hidden="true"
              className="relative z-10 inline-flex shrink-0 items-center justify-center"
            >
              {resolvedIcon}
            </span>
          )
        ) : null}

        {children !== undefined && children !== null && (
          <span className="relative z-10 truncate font-display tracking-wide">
            {children}
          </span>
        )}

        {badge !== undefined && badge !== null && badge !== '' && (
          <span
            data-keep-ink="true"
            className="relative z-10 ml-0.5 inline-flex min-w-[20px] items-center justify-center rounded-[5px] border-[1.5px] border-[#241C14] bg-[#FCE8A6] px-1.5 py-0.5 font-mono-code text-[11px] font-extrabold tabular-nums leading-none shadow-paper-badge"
          >
            {badge}
          </span>
        )}

        {!loading && rightIcon && (
          <span
            aria-hidden="true"
            className="relative z-10 inline-flex shrink-0 items-center justify-center"
          >
            {rightIcon}
          </span>
        )}
      </button>
    );
  }
);

export const GameButton = React.memo(GameButtonBase);
