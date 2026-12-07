import React from 'react';
import type { ReviveEffectPayload } from '../../types/game';

export interface ReviveEffectOverlayProps {
  effect: ReviveEffectPayload | null;
}

const EFFECT_META: Record<
  ReviveEffectPayload['effect'],
  {
    title: string;
    subtitle: (name: string) => string;
    img?: string;
    borderClass: string;
    bgClass: string;
    accentText: string;
  }
> = {
  monster_reborn: {
    title: 'MONSTER REBORN!',
    subtitle: (name) => `"You triggered my trap card!" — ${name} hồi sinh từ cõi chết!`,
    img: '/images/revive/monster_reborn_card.png',
    borderClass: 'border-[#d946ef]',
    bgClass: 'bg-[#240a29]/92',
    accentText: 'text-[#f0abfc]',
  },
  totem_of_undying: {
    title: 'TOTEM OF UNDYING!',
    subtitle: (name) => `${name} kích hoạt Totem bất tử, thoát chết ngoạn mục!`,
    img: '/images/revive/totem_of_undying.png',
    borderClass: 'border-[#facc15]',
    bgClass: 'bg-[#1f1a0a]/92',
    accentText: 'text-[#fde047]',
  },
  subaru_rbd: {
    title: '死に戻り · RETURN BY DEATH',
    subtitle: (name) => `Thời gian đảo ngược — ${name} sống lại từ cõi chết!`,
    borderClass: 'border-[#a855f7]',
    bgClass: 'bg-[#160824]/94',
    accentText: 'text-[#d8b4fe]',
  },
  uno_reverse: {
    title: 'UNO REVERSE!',
    subtitle: (name) => `${name} quăng thẻ đảo ngược cái chết!`,
    img: '/images/revive/uno_reverse_card.png',
    borderClass: 'border-[#ef4444]',
    bgClass: 'bg-[#2a0c0e]/92',
    accentText: 'text-[#fca5a5]',
  },
};

export const ReviveEffectOverlay: React.FC<ReviveEffectOverlayProps> = React.memo(
  ({ effect }) => {
    if (!effect) return null;
    const meta = EFFECT_META[effect.effect];

    return (
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-0 z-[75] flex flex-col items-center justify-center px-4"
      >
        {/* Subaru eerie dark-purple vignette pulse */}
        {effect.effect === 'subaru_rbd' && (
          <div
            className="fixed inset-0 animate-pulse"
            style={{
              background:
                'radial-gradient(circle at center, rgba(88,28,135,0.12) 25%, rgba(20,4,36,0.78) 100%)',
            }}
          />
        )}

        {/* Classic Minecraft Totem center-screen pop */}
        {effect.effect === 'totem_of_undying' && meta.img && (
          <img
            src={meta.img}
            alt="Totem of Undying"
            className="mb-3 h-28 w-28 sm:h-36 sm:w-36 object-contain drop-shadow-[0_0_24px_rgba(250,204,21,0.85)] animate-bounce"
          />
        )}

        {/* Card / Banner */}
        <div
          className={`relative flex items-center gap-3 rounded-2xl border-2 ${meta.borderClass} ${meta.bgClass} px-4 py-3 shadow-2xl backdrop-blur-md animate-ui-pop-in max-w-md w-full`}
        >
          {meta.img && effect.effect !== 'totem_of_undying' && (
            <img
              src={meta.img}
              alt={meta.title}
              className="h-20 w-14 shrink-0 rounded-lg border border-white/25 object-cover shadow-lg"
            />
          )}
          <div className="min-w-0 flex-1">
            <div className={`font-display text-base sm:text-lg font-black tracking-wide ${meta.accentText}`}>
              {meta.title}
            </div>
            <p className="mt-0.5 text-xs sm:text-sm font-bold text-[#FAF3E6] leading-snug">
              {meta.subtitle(effect.targetName)}
            </p>
          </div>
        </div>
      </div>
    );
  }
);
