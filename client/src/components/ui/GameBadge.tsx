import React from 'react';

export type GameBadgeVariant = 'gold' | 'jade' | 'vermilion' | 'sky' | 'neutral' | 'paper';
export type GameBadgeSize = 'xs' | 'sm' | 'md';

export interface GameBadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: GameBadgeVariant;
  size?: GameBadgeSize;
  pulse?: boolean;
  icon?: React.ReactNode;
}

const VARIANT_CLASSES: Record<GameBadgeVariant, string> = {
  gold: 'bg-[#FCE8A6] border-[#241C14] text-[#241C14]',
  jade: 'bg-[#DDF5E9] dark:bg-[#132E24] border-[#1F8260] dark:border-[#4ED1A0] text-[#145940] dark:text-[#6EE7B7]',
  vermilion:
    'bg-[#FDE4DE] dark:bg-[#351715] border-[#C93B2B] dark:border-[#F87171] text-[#8F2318] dark:text-[#FCA5A5]',
  sky: 'bg-[#DFF0FC] dark:bg-[#13263A] border-[#256FA8] dark:border-[#7DD3FC] text-[#194E78] dark:text-[#7DD3FC]',
  neutral:
    'bg-[#F7F0E0] dark:bg-[#231E18] border-[#241C14] dark:border-[#5A4A35] text-[#584836] dark:text-[#C6B9A4]',
  paper:
    'bg-[#F7F0E0] dark:bg-[#231E18] border-[#241C14] dark:border-[#5A4A35] text-[#584836] dark:text-[#C6B9A4]',
};

const PIP_CLASSES: Record<GameBadgeVariant, string> = {
  gold: 'bg-[#8F5E08]',
  jade: 'bg-[#1F8260] dark:bg-[#4ED1A0]',
  vermilion: 'bg-[#C93B2B] dark:bg-[#F87171]',
  sky: 'bg-[#256FA8] dark:bg-[#7DD3FC]',
  neutral: 'bg-[#786753] dark:bg-[#988B77]',
  paper: 'bg-[#786753] dark:bg-[#988B77]',
};

const SIZE_CLASSES: Record<GameBadgeSize, string> = {
  xs: 'px-1.5 py-0.5 text-[10px] gap-1 rounded-[5px]',
  sm: 'px-2 py-0.5 text-[11px] gap-1.5 rounded-[6px]',
  md: 'px-2.5 py-1 text-xs gap-1.5 rounded-[7px]',
};

export const GameBadge = React.memo<GameBadgeProps>(function GameBadge({
  variant = 'neutral',
  size = 'sm',
  pulse = false,
  icon,
  className = '',
  children,
  ...rest
}) {
  return (
    <span
      data-keep-ink={variant === 'gold' ? 'true' : undefined}
      className={`inline-flex items-center min-w-0 font-bold border-[1.5px] shadow-paper-badge leading-none whitespace-nowrap ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...rest}
    >
      {pulse && (
        <span
          aria-hidden="true"
          className={`h-1.5 w-1.5 shrink-0 rotate-45 animate-diamond-pulse ${PIP_CLASSES[variant]}`}
        />
      )}
      {icon && (
        <span aria-hidden="true" className="inline-flex shrink-0 items-center">
          {icon}
        </span>
      )}
      <span className="min-w-0 truncate">{children}</span>
    </span>
  );
});
