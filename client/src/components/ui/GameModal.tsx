import React, { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { OrnateCornerFiligree, type CornerFiligreeTone } from './OrnateCornerFiligree';
import { IconMedallion, type IconMedallionTone } from './IconMedallion';
import { GameButton } from './GameButton';
import { ESC_PRIORITY, useEscapeHandler } from '../../hooks/useEscapeManager';
import { useGameApp } from '../../stores/gameAppContext';

export type GameModalTone = 'gold' | 'jade' | 'vermilion';
export type GameModalSize = 'sm' | 'md' | 'lg' | 'xl' | 'full';

export interface GameModalProps {
  open: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  icon?: React.ReactNode;
  tone?: GameModalTone;
  size?: GameModalSize;
  footer?: React.ReactNode;
  closeOnBackdrop?: boolean;
  closeOnEscape?: boolean;
  showCloseButton?: boolean;
  className?: string;
  bodyClassName?: string;
  children: React.ReactNode;
}

const SIZE_CLASSES: Record<GameModalSize, string> = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-2xl',
  xl: 'max-w-4xl',
  full: 'max-w-[96vw] h-[calc(var(--app-height,100dvh)-1.25rem)]',
};

const HEADER_TONE_CLASSES: Record<GameModalTone, string> = {
  gold: 'bg-[#FFF5D6] dark:bg-[#282114] border-b-2 border-[#241C14] dark:border-[#5A4A35]',
  jade: 'bg-[#DDF5E9] dark:bg-[#13251F] border-b-2 border-[#1F8260]',
  vermilion: 'bg-[#FDE4DE] dark:bg-[#2A1716] border-b-2 border-[#C93B2B]',
};

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export const GameModal = React.memo<GameModalProps>(function GameModal({
  open,
  onClose,
  title,
  icon,
  tone = 'gold',
  size = 'md',
  footer,
  closeOnBackdrop = true,
  closeOnEscape = true,
  showCloseButton = true,
  className = '',
  bodyClassName = '',
  children,
}) {
  const { isMobileLandscape = false } = useGameApp() as ReturnType<typeof useGameApp> & {
    isMobileLandscape?: boolean;
  };
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const pointerDownOnBackdropRef = useRef(false);

  useEscapeHandler(open && closeOnEscape, ESC_PRIORITY.MODAL, onClose);

  // Focus trap & restore focus on close
  useEffect(() => {
    if (!open) return;
    previousFocusRef.current = document.activeElement as HTMLElement | null;

    const panel = panelRef.current;
    if (panel) {
      const alreadyFocusedInside =
        document.activeElement instanceof HTMLElement &&
        panel.contains(document.activeElement) &&
        document.activeElement !== panel;
      if (!alreadyFocusedInside) {
        const autoFocusTarget = panel.querySelector<HTMLElement>('[data-autofocus="true"], [autofocus]');
        if (autoFocusTarget) {
          autoFocusTarget.focus();
        } else {
          const focusables = panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR);
          if (focusables.length > 0) {
            focusables[0].focus();
          } else {
            panel.focus();
          }
        }
      }
    }

    const handleTab = (event: KeyboardEvent) => {
      if (event.key !== 'Tab' || !panelRef.current) return;
      const focusables = Array.from(
        panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
      ).filter((el) => el.offsetParent !== null);
      if (focusables.length === 0) {
        event.preventDefault();
        return;
      }
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey) {
        if (document.activeElement === first || !panelRef.current.contains(document.activeElement)) {
          event.preventDefault();
          last.focus();
        }
      } else if (document.activeElement === last || !panelRef.current.contains(document.activeElement)) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener('keydown', handleTab);
    return () => {
      window.removeEventListener('keydown', handleTab);
      const prev = previousFocusRef.current;
      if (prev && typeof prev.focus === 'function' && document.contains(prev)) {
        prev.focus();
      }
    };
  }, [open]);

  if (!open) return null;

  const filigreeTone: CornerFiligreeTone =
    tone === 'vermilion' ? 'vermilion' : tone === 'jade' ? 'jade' : 'gold';
  const medallionTone: IconMedallionTone =
    tone === 'vermilion' ? 'vermilion' : tone === 'jade' ? 'jade' : 'gold';

  const modalNode = (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center bg-[#140F0B]/82 dark:bg-[#050403]/88 animate-modal-backdrop-in px-safe pt-safe pb-safe ${
        isMobileLandscape ? '' : 'md:p-4'
      }`}
      onMouseDown={(e) => {
        pointerDownOnBackdropRef.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        if (
          closeOnBackdrop &&
          pointerDownOnBackdropRef.current &&
          e.target === e.currentTarget
        ) {
          onClose();
        }
        pointerDownOnBackdropRef.current = false;
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        tabIndex={-1}
        style={{ maxHeight: 'min(calc(var(--app-height, 100dvh) - 1.25rem), 100%)' }}
        className={`relative w-full max-h-[calc(var(--app-height,100dvh)-1.25rem)] flex flex-col rounded-[13px] border-[2.5px] border-[#241C14] dark:border-[#5A4A35] bg-[#FFFCF5] dark:bg-[#1A1612] text-[#241C14] dark:text-[#F4EDE0] shadow-paper-modal anime-paper-surface overflow-hidden animate-modal-panel-in outline-none ${SIZE_CLASSES[size]} ${className}`}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-[3px] rounded-[9px] border border-[#D4C3A3]/75 dark:border-[#4A3F2E]/70 z-10"
        />
        <OrnateCornerFiligree tone={filigreeTone} />

        {(title || showCloseButton) && (
          <div
            className={`relative z-20 flex items-center justify-between gap-2.5 shrink-0 ${
              isMobileLandscape ? 'px-3 py-2' : 'px-3.5 sm:px-4 py-2.5 sm:py-3'
            } ${HEADER_TONE_CLASSES[tone]}`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {icon && (
                <IconMedallion tone={medallionTone} size={isMobileLandscape ? 'sm' : 'md'}>
                  {icon}
                </IconMedallion>
              )}
              {title && (
                <h2
                  id={titleId}
                  className={`font-display font-extrabold tracking-wide text-[#241C14] dark:text-[#F4EDE0] truncate leading-tight ${
                    isMobileLandscape ? 'text-base' : 'text-base sm:text-lg'
                  }`}
                >
                  {title}
                </h2>
              )}
            </div>

            {showCloseButton && (
              <GameButton
                variant="lacquer"
                size="xs"
                onClick={onClose}
                aria-label="Đóng"
                title="Đóng (Esc)"
                className="h-8 w-8 px-0 shrink-0"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </GameButton>
            )}
          </div>
        )}

        <div
          className={`relative z-10 flex-1 min-h-0 overflow-y-auto overscroll-contain custom-scrollbar ${
            isMobileLandscape ? 'p-3' : 'p-3.5 sm:p-4'
          } ${bodyClassName}`}
        >
          {children}
        </div>

        {footer && (
          <div
            className={`relative z-20 flex items-center justify-end gap-2 border-t-2 border-[#241C14] dark:border-[#5A4A35] bg-[#F7F0E0] dark:bg-[#16120F] shrink-0 ${
              isMobileLandscape ? 'px-3 py-2' : 'px-3.5 sm:px-4 py-2.5 sm:py-3'
            }`}
          >
            {footer}
          </div>
        )}
      </div>
    </div>
  );

  if (typeof document !== 'undefined' && document.body) {
    return createPortal(modalNode, document.body);
  }
  return modalNode;
});
