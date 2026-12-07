import React, { useRef } from 'react';
import { uiAudio } from '../../hooks/useUiSound';

export interface GameTabItem<T extends string = string> {
  id: T;
  label: string;
  icon?: React.ReactNode;
  badge?: number | string;
  disabled?: boolean;
}

export interface GameTabsProps<T extends string = string> {
  tabs: ReadonlyArray<GameTabItem<T>>;
  activeTab: T;
  onChange: (tabId: T) => void;
  size?: 'sm' | 'md';
  fullWidth?: boolean;
  ariaLabel?: string;
  className?: string;
}

function GameTabsInner<T extends string = string>({
  tabs,
  activeTab,
  onChange,
  size = 'md',
  fullWidth = false,
  ariaLabel = 'Điều hướng tab',
  className = '',
}: GameTabsProps<T>): React.ReactElement {
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const handleKeyDown = (event: React.KeyboardEvent, index: number) => {
    const enabledIndices = tabs
      .map((t, i) => (t.disabled ? -1 : i))
      .filter((i) => i !== -1);
    if (enabledIndices.length === 0) return;

    let targetIndex: number | null = null;
    if (event.key === 'ArrowRight') {
      const pos = enabledIndices.indexOf(index);
      targetIndex = enabledIndices[(pos + 1) % enabledIndices.length];
    } else if (event.key === 'ArrowLeft') {
      const pos = enabledIndices.indexOf(index);
      targetIndex =
        enabledIndices[(pos - 1 + enabledIndices.length) % enabledIndices.length];
    } else if (event.key === 'Home') {
      targetIndex = enabledIndices[0];
    } else if (event.key === 'End') {
      targetIndex = enabledIndices[enabledIndices.length - 1];
    }

    if (targetIndex !== null) {
      event.preventDefault();
      uiAudio.playClick();
      onChange(tabs[targetIndex].id);
      tabRefs.current[targetIndex]?.focus();
    }
  };

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`inline-flex items-center gap-1 overflow-x-auto overscroll-x-contain custom-scrollbar rounded-[10px] border-2 border-[#241C14] dark:border-[#5A4A35] bg-[#EDE1C9] dark:bg-[#15120E] p-1 shadow-[inset_0_2px_0_rgba(36,28,20,0.12)] ${
        fullWidth ? 'w-full' : 'max-w-full'
      } ${className}`}
    >
      {tabs.map((tab, idx) => {
        const isActive = tab.id === activeTab;
        const showBadge =
          tab.badge !== undefined && tab.badge !== null && tab.badge !== '';

        return (
          <button
            key={tab.id}
            ref={(el) => {
              tabRefs.current[idx] = el;
            }}
            type="button"
            role="tab"
            aria-selected={isActive}
            tabIndex={isActive ? 0 : -1}
            disabled={tab.disabled}
            data-keep-ink={isActive ? 'true' : undefined}
            onMouseEnter={() => {
              if (!tab.disabled && !isActive) uiAudio.playHoverTick();
            }}
            onClick={() => {
              if (!tab.disabled && tab.id !== activeTab) {
                uiAudio.playClick();
                onChange(tab.id);
              }
            }}
            onKeyDown={(e) => handleKeyDown(e, idx)}
            className={[
              'relative inline-flex items-center justify-center gap-1.5 shrink-0 rounded-[7px] font-display font-extrabold whitespace-nowrap select-none transition-colors duration-100',
              'disabled:opacity-45 disabled:cursor-not-allowed',
              size === 'sm' ? 'min-h-[36px] sm:min-h-[32px] px-2.5 py-1 text-xs' : 'min-h-[40px] sm:min-h-[36px] px-3.5 py-1.5 text-sm',
              fullWidth ? 'flex-1' : '',
              isActive
                ? 'btn-cel-gold border-2 border-[#241C14] shadow-paper-xs animate-tab-pill-in'
                : 'border-2 border-transparent text-[#584836] dark:text-[#C6B9A4] hover:bg-[#FFFCF5]/65 dark:hover:bg-[#231E18] hover:text-[#241C14] dark:hover:text-[#F4EDE0]',
            ]
              .filter(Boolean)
              .join(' ')}
          >
            {tab.icon && (
              <span aria-hidden="true" className="inline-flex shrink-0 items-center">
                {tab.icon}
              </span>
            )}
            <span className="truncate">{tab.label}</span>
            {showBadge && (
              <span
                className={`inline-flex min-w-[18px] h-[18px] items-center justify-center rounded-[5px] border border-[#241C14] px-1 font-mono-code text-[10px] font-extrabold tabular-nums leading-none ${
                  isActive
                    ? 'bg-[#FFFCF5] text-[#241C14]'
                    : 'bg-[#FFFCF5] dark:bg-[#231E18] text-[#584836] dark:text-[#F3CA68]'
                }`}
              >
                {tab.badge}
              </span>
            )}
            {/* Mandatory non-color active indicator bar (WCAG 1.4.1) */}
            {isActive && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute bottom-[2px] left-2.5 right-2.5 h-[3px] rounded-full bg-[#241C14]"
              />
            )}
          </button>
        );
      })}
    </div>
  );
}

export const GameTabs = React.memo(GameTabsInner) as <T extends string = string>(
  props: GameTabsProps<T>
) => React.ReactElement;
