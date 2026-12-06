import React from 'react';
import { OrnateCornerFiligree, type CornerFiligreeTone } from './OrnateCornerFiligree';

export type GamePanelVariant =
  | 'default'
  | 'paper'
  | 'elevated'
  | 'gilded'
  | 'crimson'
  | 'vermilion'
  | 'jade'
  | 'dzo';

export type GamePanelPadding = 'none' | 'sm' | 'md' | 'lg';

export interface GamePanelProps extends React.HTMLAttributes<HTMLElement> {
  as?: 'div' | 'section' | 'article' | 'aside' | 'header';
  variant?: GamePanelVariant;
  ornateCorners?: boolean;
  ornate?: boolean;
  header?: React.ReactNode;
  headerRight?: React.ReactNode;
  noPadding?: boolean;
  padding?: GamePanelPadding;
}

const DEFAULT_PANEL =
  'bg-[#FFFCF5] dark:bg-[#1A1612] border-[#241C14] dark:border-[#5A4A35] text-[#241C14] dark:text-[#F4EDE0] shadow-paper-sm';
const CRIMSON_PANEL =
  'bg-[#FDE4DE] dark:bg-[#2A1716] border-[#C93B2B] dark:border-[#C93B2B] text-[#241C14] dark:text-[#F4EDE0] shadow-paper-md';

const PANEL_CLASSES: Record<GamePanelVariant, string> = {
  default: DEFAULT_PANEL,
  paper: DEFAULT_PANEL,
  elevated:
    'bg-[#FFFCF5] dark:bg-[#1E1914] border-[#241C14] dark:border-[#5A4A35] text-[#241C14] dark:text-[#F4EDE0] shadow-paper-md',
  gilded:
    'bg-[#FFF5D6] dark:bg-[#282114] border-[#241C14] dark:border-[#D4A548] text-[#241C14] dark:text-[#F4EDE0] shadow-paper-md',
  crimson: CRIMSON_PANEL,
  vermilion: CRIMSON_PANEL,
  jade:
    'bg-[#DDF5E9] dark:bg-[#13251F] border-[#1F8260] dark:border-[#1F8260] text-[#241C14] dark:text-[#F4EDE0] shadow-paper-md',
  dzo:
    'bg-[#251F18] dark:bg-[#161310] border-[#D4A548] dark:border-[#D4A548] text-[#FFF9EB] shadow-paper-lg',
};

const DEFAULT_HEADER =
  'bg-[#F7F0E0] dark:bg-[#231E18] border-b-2 border-[#241C14] dark:border-[#5A4A35]';
const CRIMSON_HEADER = 'bg-[#F9CEC4] dark:bg-[#351715] border-b-2 border-[#C93B2B]';

const HEADER_CLASSES: Record<GamePanelVariant, string> = {
  default: DEFAULT_HEADER,
  paper: DEFAULT_HEADER,
  elevated: DEFAULT_HEADER,
  gilded: 'bg-[#FCE8A6] dark:bg-[#332917] border-b-2 border-[#241C14] dark:border-[#D4A548]',
  crimson: CRIMSON_HEADER,
  vermilion: CRIMSON_HEADER,
  jade: 'bg-[#C4ECDA] dark:bg-[#132E24] border-b-2 border-[#1F8260]',
  dzo: 'bg-[#2F271E] dark:bg-[#231E18] border-b-2 border-[#D4A548]',
};

const PADDING_CLASSES: Record<GamePanelPadding, string> = {
  none: '',
  sm: 'p-2.5',
  md: 'p-3.5',
  lg: 'p-4',
};

function resolveCornerTone(variant: GamePanelVariant): CornerFiligreeTone {
  if (variant === 'crimson' || variant === 'vermilion') return 'vermilion';
  if (variant === 'jade') return 'jade';
  if (variant === 'dzo') return 'dzo';
  return 'gold';
}

export const GamePanel = React.memo<GamePanelProps>(function GamePanel({
  as = 'div',
  variant = 'default',
  ornateCorners = false,
  ornate = false,
  header,
  headerRight,
  noPadding = false,
  padding,
  className = '',
  children,
  ...rest
}) {
  const Tag = as;
  const showOrnate = ornateCorners || ornate;
  const hasHeader = Boolean(header || headerRight);
  const paddingClass =
    padding !== undefined ? PADDING_CLASSES[padding] : noPadding ? '' : 'p-3';

  return (
    <Tag
      className={`relative rounded-[11px] border-2 anime-paper-surface overflow-hidden ${PANEL_CLASSES[variant]} ${
        hasHeader ? '' : paddingClass
      } ${className}`}
      {...rest}
    >
      {/* Inner craft stitch line */}
      <div
        aria-hidden="true"
        data-panel-chrome="true"
        className="pointer-events-none absolute inset-[3px] rounded-[8px] border border-[#D4C3A3]/75 dark:border-[#4A3F2E]/70 z-0"
      />

      {showOrnate && <OrnateCornerFiligree tone={resolveCornerTone(variant)} />}

      {hasHeader ? (
        <>
          <div
            className={`relative z-10 flex items-center justify-between gap-2 px-3.5 py-2 ${HEADER_CLASSES[variant]}`}
          >
            <div className="min-w-0 font-display text-sm font-extrabold tracking-wide truncate">
              {header}
            </div>
            {headerRight && (
              <div className="flex shrink-0 items-center gap-1.5">{headerRight}</div>
            )}
          </div>
          <div className={`relative z-10 ${paddingClass}`}>{children}</div>
        </>
      ) : (
        children
      )}
    </Tag>
  );
});
