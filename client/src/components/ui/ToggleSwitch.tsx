import React from 'react';
import { uiAudio } from '../../hooks/useUiSound';

export interface ToggleSwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  ariaLabel?: string;
  ariaLabelledBy?: string;
  title?: string;
  'data-testid'?: string;
}

export const ToggleSwitch = React.memo<ToggleSwitchProps>(function ToggleSwitch({
  checked,
  onChange,
  disabled = false,
  ariaLabel,
  ariaLabelledBy,
  title,
  'data-testid': testId,
}) {
  const handleClick = () => {
    if (disabled) return;
    uiAudio.playClick();
    onChange(!checked);
  };

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      title={title}
      disabled={disabled}
      data-testid={testId}
      onMouseEnter={() => {
        if (!disabled) uiAudio.playHoverTick();
      }}
      onClick={handleClick}
      className={`relative inline-flex h-[28px] w-[50px] shrink-0 items-center rounded-[7px] border-2 border-[#241C14] dark:border-[#5A4A35] shadow-paper-badge transition-colors duration-150 ${
        checked ? 'bg-[#1F8260]' : 'bg-[#E5D8BF] dark:bg-[#231E18]'
      } ${disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'}`}
    >
      <span
        aria-hidden="true"
        className={`flex h-[20px] w-[20px] items-center justify-center rounded-[4px] border-2 border-[#241C14] bg-[#FFFCF5] shadow-[1px_1px_0_#241C14] transition-transform duration-150 ${
          checked ? 'translate-x-[24px]' : 'translate-x-[2px]'
        }`}
      >
        <span
          className={`h-[7px] w-[7px] rotate-45 transition-colors duration-150 ${
            checked ? 'bg-[#E5B33A]' : 'bg-[#A6957D]'
          }`}
        />
      </span>
    </button>
  );
});
