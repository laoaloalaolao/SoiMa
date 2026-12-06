import React from 'react';

export type IconMedallionTone = 'gold' | 'jade' | 'vermilion' | 'sky' | 'lacquer';

export interface IconMedallionProps {
  children: React.ReactNode;
  tone?: IconMedallionTone;
  variant?: IconMedallionTone;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const TONE_CLASSES: Record<IconMedallionTone, string> = {
  gold: 'bg-[#FFF5D6] dark:bg-[#282114] text-[#8F5E08] dark:text-[#F3CA68] border-[#241C14] dark:border-[#5A4A35]',
  jade: 'bg-[#DDF5E9] dark:bg-[#13251F] text-[#145940] dark:text-[#4ED1A0] border-[#241C14] dark:border-[#5A4A35]',
  vermilion:
    'bg-[#FDE4DE] dark:bg-[#2A1716] text-[#8F2318] dark:text-[#F87171] border-[#241C14] dark:border-[#5A4A35]',
  sky: 'bg-[#DFF0FC] dark:bg-[#13263A] text-[#194E78] dark:text-[#7DD3FC] border-[#241C14] dark:border-[#5A4A35]',
  lacquer:
    'bg-[#F7F0E0] dark:bg-[#231E18] text-[#241C14] dark:text-[#F4EDE0] border-[#241C14] dark:border-[#5A4A35]',
};

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'h-7 w-7 rounded-[7px]',
  md: 'h-8 w-8 rounded-[8px]',
  lg: 'h-9 w-9 rounded-[8px]',
};

export const IconMedallion = React.memo<IconMedallionProps>(function IconMedallion({
  children,
  tone,
  variant,
  size = 'md',
  className = '',
}) {
  const resolvedTone = tone ?? variant ?? 'gold';
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center border-2 shadow-paper-badge ${TONE_CLASSES[resolvedTone]} ${SIZE_CLASSES[size]} ${className}`}
    >
      {children}
    </span>
  );
});

export const SettingIconMedallion = IconMedallion;
