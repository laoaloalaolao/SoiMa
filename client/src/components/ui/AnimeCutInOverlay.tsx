import React, { useEffect, useMemo, useState } from 'react';
import { Flame, Sparkles, Swords, Zap } from 'lucide-react';
import {
  CHARACTER_SIGNATURE_META,
  CHARACTER_SKIN_OPTIONS,
  type SignatureEmoteSpec,
} from '../../config/constants';
import { getCharacterPortraitUrl } from '../../config/animeArt';
import { useGameApp, type GameCutInState } from '../../stores/gameAppContext';

export interface AnimeCutInOverlayProps {
  activeCutIn?: GameCutInState | null;
  durationMs?: number;
  className?: string;
}

const DEFAULT_CUT_IN_DURATION_MS = 2800;

function renderEffectIcon(spec: SignatureEmoteSpec): React.ReactNode {
  switch (spec.screenEffect) {
    case 'electro_flash':
    case 'time_stop':
      return <Zap className="h-4 w-4 shrink-0" aria-hidden="true" />;
    case 'explosion_shake':
    case 'crimson_flash':
      return <Flame className="h-4 w-4 shrink-0" aria-hidden="true" />;
    case 'gold_burst':
      return <Swords className="h-4 w-4 shrink-0" aria-hidden="true" />;
    default:
      return <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />;
  }
}

export const AnimeCutInOverlay = React.memo<AnimeCutInOverlayProps>(
  function AnimeCutInOverlay({
    activeCutIn: activeCutInProp,
    durationMs = DEFAULT_CUT_IN_DURATION_MS,
    className,
  }) {
    const { activeCutIn: contextCutIn, isMobileLandscape = false } =
      useGameApp() as ReturnType<typeof useGameApp> & {
        isMobileLandscape?: boolean;
      };
    const sourceCutIn = activeCutInProp !== undefined ? activeCutInProp : contextCutIn;
    const [dismissedTriggerId, setDismissedTriggerId] = useState<number | null>(null);

    useEffect(() => {
      if (!sourceCutIn) return;
      const currentTriggerId = sourceCutIn.triggerId;
      const specMeta = CHARACTER_SIGNATURE_META[sourceCutIn.emoteId];
      const effectiveMs = Math.max(
        durationMs,
        Math.min(9800, (specMeta?.voiceDurationMs ?? durationMs) + 450)
      );
      const timerId = window.setTimeout(() => {
        setDismissedTriggerId(currentTriggerId);
      }, effectiveMs);
      return () => window.clearTimeout(timerId);
    }, [sourceCutIn, durationMs]);

    const visibleCutIn =
      sourceCutIn && sourceCutIn.triggerId !== dismissedTriggerId ? sourceCutIn : null;

    const spec: SignatureEmoteSpec | undefined = visibleCutIn
      ? CHARACTER_SIGNATURE_META[visibleCutIn.emoteId]
      : undefined;

    const characterLabel = useMemo(() => {
      if (!spec) return '';
      const skinOption = CHARACTER_SKIN_OPTIONS.find((opt) => opt.value === spec.skinId);
      return skinOption?.label ?? spec.title;
    }, [spec]);

    const portraitUrl = spec ? getCharacterPortraitUrl(spec.skinId) : null;

    if (!visibleCutIn || !spec) return null;

    return (
      <div
        aria-live="polite"
        aria-atomic="true"
        className={`pointer-events-none fixed inset-0 z-[55] overflow-hidden select-none ${className ?? ''}`}
      >
        <div
          key={`cutin-${visibleCutIn.triggerId}`}
          className="pointer-events-none absolute inset-0 overflow-hidden animate-modal-backdrop-in"
        >
          {/* Warm Lacquer Peripheral Vignette */}
          <div
            aria-hidden="true"
            style={{
              backgroundImage: `radial-gradient(ellipse at center, transparent 48%, rgba(28,23,18,0.45) 82%, ${spec.accentColor}44 100%)`,
            }}
            className="pointer-events-none absolute inset-0"
          />

          {/* Top-Right Skill Crest Tag */}
          <div
            data-keep-ink="true"
            style={
              isMobileLandscape
                ? { right: 'calc(0.75rem + var(--safe-right, 0px))' }
                : undefined
            }
            className={`pointer-events-none absolute max-w-[88vw] -skew-x-12 rounded-lg border-2 border-[#241C14] bg-[#FCE8A6] shadow-paper-md animate-panel-in ${
              isMobileLandscape
                ? 'top-11 px-2.5 py-1'
                : 'top-14 sm:top-16 right-3 sm:right-8 px-3.5 py-1.5'
            }`}
          >
            <div className="flex items-center gap-2 skew-x-12 text-[#241C14]">
              {renderEffectIcon(spec)}
              <span className="font-display text-xs font-extrabold uppercase tracking-wider truncate">
                {spec.title}
              </span>
              <span className="hidden sm:inline text-[11px] font-bold opacity-80 truncate">
                · {characterLabel}
              </span>
            </div>
          </div>

          {/* Lower-Third Diagonal Cut-In Ribbon */}
          <div
            style={{
              borderTopColor: '#E5B33A',
              borderBottomColor: '#241C14',
            }}
            className={`pointer-events-none absolute inset-x-[-4%] -rotate-2 border-y-[3px] bg-[#1C1712]/95 shadow-paper-lg animate-panel-in ${
              isMobileLandscape
                ? 'bottom-[7%] py-1.5 px-8'
                : 'bottom-[11%] sm:bottom-[12%] py-2.5 sm:py-3.5 px-7 sm:px-12'
            }`}
          >
            <div
              className={`relative mx-auto flex max-w-5xl items-center ${
                isMobileLandscape ? 'gap-3 px-safe' : 'gap-3.5 sm:gap-6'
              }`}
            >
              {portraitUrl && (
                <div
                  className={`relative shrink-0 -skew-x-12 overflow-hidden rounded-lg border-[2.5px] border-[#E5B33A] bg-[#251F18] shadow-paper-md ${
                    isMobileLandscape
                      ? 'h-14 w-20'
                      : 'h-20 w-24 sm:h-28 sm:w-36 md:h-32 md:w-40'
                  }`}
                >
                  <img
                    src={portraitUrl}
                    alt={characterLabel}
                    data-testid="cutin-portrait"
                    className="h-full w-full skew-x-12 scale-[1.2] object-cover object-[50%_20%]"
                  />
                </div>
              )}

              <div className="min-w-0 flex-1 flex flex-col gap-0.5 sm:gap-1">
                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                  <span
                    data-keep-ink="true"
                    className="inline-flex items-center gap-1.5 rounded-md border-[1.5px] border-[#241C14] bg-[#E5B33A] px-2 py-0.5 text-[10px] sm:text-[11px] font-extrabold text-[#241C14]"
                  >
                    <span className="max-w-[160px] sm:max-w-[180px] truncate">
                      {visibleCutIn.playerName}
                    </span>
                  </span>
                  <span className="text-[10px] sm:text-[11px] font-extrabold uppercase tracking-wider text-[#F7DA7E] truncate">
                    {characterLabel}
                  </span>
                </div>

                <p
                  className={`font-display font-extrabold tracking-wide text-[#FFF9EB] ${
                    isMobileLandscape
                      ? 'text-sm leading-tight truncate'
                      : 'text-base sm:text-2xl md:text-[26px] leading-snug'
                  }`}
                >
                  「{spec.japaneseLine}」
                </p>

                <div
                  className={`flex ${
                    isMobileLandscape
                      ? 'flex-row items-baseline justify-between gap-2'
                      : 'flex-col sm:flex-row sm:items-baseline sm:justify-between gap-0.5 sm:gap-4'
                  }`}
                >
                  <p className="text-[10px] sm:text-xs italic font-semibold text-[#C6B9A4] truncate">
                    {spec.romaji}
                  </p>
                  <p
                    className={`font-extrabold text-[#F7DA7E] truncate ${
                      isMobileLandscape ? 'text-[11px]' : 'text-xs sm:text-sm'
                    }`}
                  >
                    {spec.vietnameseLine}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }
);

export default AnimeCutInOverlay;
