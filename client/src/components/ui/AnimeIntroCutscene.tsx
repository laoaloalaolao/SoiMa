import React, { useCallback, useEffect, useRef } from 'react';
import { Moon, SkipForward, Sparkles, Users } from 'lucide-react';
import { ANIME_ART_URLS } from '../../config/animeArt';
import { ESC_PRIORITY, useEscapeHandler } from '../../hooks/useEscapeManager';
import { useUiPreferences } from '../../stores/uiPreferences';
import { GameBadge, GameButton } from './index';

export type AnimeIntroCutsceneMode = 'launch' | 'match_start';

export const INTRO_SEEN_STORAGE_KEY = 'ms3d_intro_seen_v1';

const LAUNCH_DURATION_MS = 3500;
const MATCH_START_DURATION_MS = 2300;

export interface AnimeIntroCutsceneProps {
  mode: AnimeIntroCutsceneMode;
  playerCount?: number;
  onComplete: () => void;
}

export const AnimeIntroCutscene: React.FC<AnimeIntroCutsceneProps> = React.memo(
  function AnimeIntroCutscene({ mode, playerCount, onComplete }) {
    const { reducedEffects } = useUiPreferences();
    const completedRef = useRef(false);
    const onCompleteRef = useRef(onComplete);
    onCompleteRef.current = onComplete;

    const durationMs =
      mode === 'match_start' ? MATCH_START_DURATION_MS : LAUNCH_DURATION_MS;
    const artworkUrl =
      mode === 'match_start' ? ANIME_ART_URLS.matchStart : ANIME_ART_URLS.heroEclipse;

    const finish = useCallback(() => {
      if (completedRef.current) return;
      completedRef.current = true;
      onCompleteRef.current();
    }, []);

    useEscapeHandler(!reducedEffects, ESC_PRIORITY.MODAL + 20, finish);

    useEffect(() => {
      completedRef.current = false;

      if (reducedEffects) {
        finish();
        return;
      }

      const timerId = window.setTimeout(finish, durationMs);
      const handleKeyDown = (event: KeyboardEvent) => {
        if (event.key !== ' ') return;
        const target = event.target;
        if (
          target instanceof HTMLElement &&
          (target.tagName === 'BUTTON' ||
            target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.isContentEditable)
        ) {
          return;
        }
        event.preventDefault();
        event.stopPropagation();
        finish();
      };

      window.addEventListener('keydown', handleKeyDown);
      return () => {
        window.clearTimeout(timerId);
        window.removeEventListener('keydown', handleKeyDown);
      };
    }, [mode, durationMs, reducedEffects, finish]);

    const isMatchStart = mode === 'match_start';

    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label={
          isMatchStart
            ? 'Màn đêm buông xuống — Trò chơi bắt đầu'
            : 'Ma Sói 3D: Huyết Nguyệt — Đoạn giới thiệu'
        }
        data-testid={`anime-cutscene-${mode}`}
        className="fixed inset-0 z-[58] overflow-hidden select-none bg-[#1C1712] animate-modal-backdrop-in"
      >
        {/* Background Key-Art */}
        <img
          key={`cutscene-bg-${mode}`}
          src={artworkUrl}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover scale-105 transition-transform duration-[3200ms] ease-out"
        />

        {/* Warm Royal Lacquer Vignette */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#1C1712]/75 via-[#1C1712]/40 to-[#14110E]/92"
        />

        {/* Top-Right Skip Button */}
        <div className="absolute top-4 right-4 sm:top-6 sm:right-6 z-20 pt-safe pr-safe">
          <GameButton
            variant="gold"
            size="md"
            data-testid="cutscene-skip-btn"
            onClick={finish}
            aria-label="Bỏ qua đoạn giới thiệu"
            leftIcon={<SkipForward className="h-4 w-4" />}
          >
            <span>Bỏ qua</span>
            <kbd className="hidden sm:inline-block ml-1 rounded border border-[#241C14] bg-[#FFFCF5] px-1.5 py-0.5 font-mono-code text-[10px] font-extrabold text-[#241C14]">
              Esc
            </kbd>
          </GameButton>
        </div>

        {/* Center Title Lockup */}
        <div className="relative z-10 flex h-full w-full flex-col items-center justify-center px-5 text-center">
          <div className="relative flex max-w-3xl flex-col items-center gap-3.5 animate-panel-in">
            <div className="flex flex-wrap items-center justify-center gap-2">
              <GameBadge
                variant={isMatchStart ? 'vermilion' : 'gold'}
                size="md"
                icon={
                  isMatchStart ? (
                    <Moon className="h-3.5 w-3.5" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )
                }
              >
                {isMatchStart ? 'Huyết Nguyệt Giáng Lâm' : 'Huyền Thoại Đêm Trăng Máu'}
              </GameBadge>

              {isMatchStart && typeof playerCount === 'number' && playerCount > 0 && (
                <GameBadge variant="paper" size="md" icon={<Users className="h-3.5 w-3.5" />}>
                  {playerCount} Người Chơi
                </GameBadge>
              )}
            </div>

            <h1 className="cartoon-text-stroke font-display text-3xl sm:text-5xl font-extrabold tracking-wide text-[#FFF9EB] leading-tight">
              {isMatchStart
                ? 'MÀN ĐÊM BUÔNG XUỐNG'
                : 'MA SÓI 3D: HUYẾT NGUYỆT'}
            </h1>

            <div className="h-1 w-48 sm:w-64 rounded-full bg-[#E5B33A] border border-[#241C14]" />

            <p className="max-w-xl text-xs sm:text-base font-bold text-[#F4EDE0]">
              {isMatchStart
                ? 'Bóng tối phủ kín ngôi làng — Chuẩn bị nhận lá bài định mệnh.'
                : 'Dưới vầng trăng máu, niềm tin và phản bội chỉ cách nhau một ánh nhìn.'}
            </p>
          </div>
        </div>
      </div>
    );
  }
);

export default AnimeIntroCutscene;
