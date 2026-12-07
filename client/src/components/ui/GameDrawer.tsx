import React, { useId } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { OrnateCornerFiligree } from './OrnateCornerFiligree';
import { IconMedallion } from './IconMedallion';
import { GameButton } from './GameButton';
import { ESC_PRIORITY, useEscapeHandler } from '../../hooks/useEscapeManager';
import { useGameApp } from '../../stores/gameAppContext';

export interface GameDrawerProps {
  open: boolean;
  onClose: () => void;
  side?: 'left' | 'right';
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  icon?: React.ReactNode;
  footer?: React.ReactNode;
  closeOnBackdrop?: boolean;
  closeOnEscape?: boolean;
  className?: string;
  children: React.ReactNode;
}

export const GameDrawer = React.memo<GameDrawerProps>(function GameDrawer({
  open,
  onClose,
  side = 'right',
  title,
  subtitle,
  icon,
  footer,
  closeOnBackdrop = true,
  closeOnEscape = true,
  className = '',
  children,
}) {
  const { isMobileLandscape = false } = useGameApp() as ReturnType<typeof useGameApp> & {
    isMobileLandscape?: boolean;
  };
  const titleId = useId();

  useEscapeHandler(open && closeOnEscape, ESC_PRIORITY.DRAWER, onClose);

  if (!open) return null;

  const sideBorder =
    side === 'left'
      ? 'border-r-[2.5px] rounded-r-[13px]'
      : 'border-l-[2.5px] rounded-l-[13px]';

  const drawerNode = (
    <div
      className={`fixed inset-0 z-40 flex ${
        side === 'left' ? 'justify-start' : 'justify-end'
      }`}
    >
      <div
        aria-hidden="true"
        onClick={() => {
          if (closeOnBackdrop) onClose();
        }}
        className="fixed inset-0 bg-[#140F0B]/72 dark:bg-[#050403]/82 animate-modal-backdrop-in"
      />

      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        className={`relative z-10 h-[var(--app-height,100dvh)] w-full ${
          isMobileLandscape ? 'max-w-[min(84vw,380px)]' : 'max-w-[min(92vw,420px)]'
        } ${
          side === 'left' ? 'pl-safe' : 'pr-safe'
        } flex flex-col border-[#241C14] dark:border-[#5A4A35] bg-[#FFFCF5] dark:bg-[#1A1612] text-[#241C14] dark:text-[#F4EDE0] shadow-paper-modal anime-paper-surface overflow-hidden animate-ui-pop-in ${sideBorder} ${className}`}
      >
        <OrnateCornerFiligree tone="gold" />

        <div
          className={`relative z-20 flex items-center justify-between gap-2.5 border-b-2 border-[#241C14] dark:border-[#5A4A35] bg-[#FFF5D6] dark:bg-[#282114] px-3.5 ${
            isMobileLandscape ? 'pb-1.5' : 'pb-2.5'
          } pt-safe shrink-0`}
        >
          <div className="flex items-center gap-2 min-w-0">
            {icon && <IconMedallion size="sm">{icon}</IconMedallion>}
            <div className="min-w-0">
              {title && (
                <h2
                  id={titleId}
                  className="font-display text-base font-extrabold text-[#241C14] dark:text-[#F4EDE0] truncate leading-tight"
                >
                  {title}
                </h2>
              )}
              {subtitle && (
                <p className="text-[11px] font-bold text-[#584836] dark:text-[#C6B9A4] truncate">
                  {subtitle}
                </p>
              )}
            </div>
          </div>
          <GameButton
            variant="lacquer"
            size="xs"
            onClick={onClose}
            aria-label="Đóng"
            className="h-8 w-8 px-0 shrink-0"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </GameButton>
        </div>

        <div className="relative z-10 flex-1 min-h-0 overflow-y-auto overscroll-contain custom-scrollbar p-3.5">
          {children}
        </div>

        {footer && (
          <div
            className={`relative z-20 border-t-2 border-[#241C14] dark:border-[#5A4A35] bg-[#F7F0E0] dark:bg-[#16120F] px-3.5 ${
              isMobileLandscape ? 'pt-1.5' : 'pt-2.5'
            } pb-safe shrink-0`}
          >
            {footer}
          </div>
        )}
      </aside>
    </div>
  );

  if (typeof document !== 'undefined' && document.body) {
    return createPortal(drawerNode, document.body);
  }
  return drawerNode;
});
