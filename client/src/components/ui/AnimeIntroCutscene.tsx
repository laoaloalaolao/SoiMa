import React, { useCallback, useEffect, useRef } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Moon, SkipForward, Sparkles, Users } from 'lucide-react';
import { ANIME_ART_URLS } from '../../config/animeArt';

export type AnimeIntroCutsceneMode = 'launch' | 'match_start';

export const INTRO_SEEN_STORAGE_KEY = 'ms3d_intro_seen_v1';

const LAUNCH_DURATION_MS = 3500;
const MATCH_START_DURATION_MS = 2300;

interface EmberSpec {
  left: string;
  bottom: string;
  size: number;
  driftX: number;
  riseY: number;
  duration: number;
  delay: number;
  tone: 'crimson' | 'gold' | 'amethyst';
}

const CUTSCENE_EMBERS: readonly EmberSpec[] = [
  { left: '6%', bottom: '8%', size: 4, driftX: 16, riseY: -180, duration: 2.6, delay: 0.0, tone: 'crimson' },
  { left: '12%', bottom: '18%', size: 3, driftX: -12, riseY: -150, duration: 2.2, delay: 0.3, tone: 'gold' },
  { left: '18%', bottom: '4%', size: 5, driftX: 22, riseY: -220, duration: 2.9, delay: 0.15, tone: 'crimson' },
  { left: '24%', bottom: '12%', size: 3, driftX: 10, riseY: -170, duration: 2.4, delay: 0.5, tone: 'amethyst' },
  { left: '31%', bottom: '6%', size: 4, driftX: -18, riseY: -200, duration: 2.7, delay: 0.25, tone: 'gold' },
  { left: '38%', bottom: '14%', size: 5, driftX: 14, riseY: -230, duration: 3.1, delay: 0.1, tone: 'crimson' },
  { left: '44%', bottom: '5%', size: 3, driftX: -8, riseY: -165, duration: 2.3, delay: 0.65, tone: 'gold' },
  { left: '52%', bottom: '10%', size: 4, driftX: 20, riseY: -210, duration: 2.8, delay: 0.2, tone: 'crimson' },
  { left: '59%', bottom: '3%', size: 5, driftX: -16, riseY: -240, duration: 3.0, delay: 0.4, tone: 'amethyst' },
  { left: '66%', bottom: '16%', size: 3, driftX: 14, riseY: -160, duration: 2.1, delay: 0.05, tone: 'gold' },
  { left: '72%', bottom: '7%', size: 4, driftX: -22, riseY: -215, duration: 2.7, delay: 0.35, tone: 'crimson' },
  { left: '78%', bottom: '12%', size: 5, driftX: 18, riseY: -225, duration: 2.9, delay: 0.55, tone: 'gold' },
  { left: '84%', bottom: '4%', size: 3, driftX: -14, riseY: -175, duration: 2.5, delay: 0.2, tone: 'crimson' },
  { left: '90%', bottom: '15%', size: 4, driftX: 12, riseY: -195, duration: 2.6, delay: 0.45, tone: 'amethyst' },
  { left: '95%', bottom: '9%', size: 3, driftX: -10, riseY: -155, duration: 2.2, delay: 0.1, tone: 'gold' },
];

function getEmberStyle(tone: EmberSpec['tone']): { bg: string; glow: string } {
  switch (tone) {
    case 'gold':
      return { bg: '#fbbf24', glow: '0 0 12px rgba(251, 191, 36, 0.85)' };
    case 'amethyst':
      return { bg: '#a78bfa', glow: '0 0 12px rgba(167, 139, 250, 0.85)' };
    case 'crimson':
    default:
      return { bg: '#fb7185', glow: '0 0 12px rgba(225, 29, 72, 0.9)' };
  }
}

export interface AnimeIntroCutsceneProps {
  mode: AnimeIntroCutsceneMode;
  playerCount?: number;
  onComplete: () => void;
}

export const AnimeIntroCutscene: React.FC<AnimeIntroCutsceneProps> = React.memo(
  function AnimeIntroCutscene({ mode, playerCount, onComplete }) {
    const reducedMotion = useReducedMotion();
    const completedRef = useRef(false);
    const onCompleteRef = useRef(onComplete);
    onCompleteRef.current = onComplete;

    const durationMs =
      mode === 'match_start' ? MATCH_START_DURATION_MS : LAUNCH_DURATION_MS;
    const durationSec = durationMs / 1000;
    const artworkUrl =
      mode === 'match_start'
        ? ANIME_ART_URLS.matchStart
        : ANIME_ART_URLS.heroEclipse;

    const finish = useCallback(() => {
      if (completedRef.current) return;
      completedRef.current = true;
      onCompleteRef.current();
    }, []);

    useEffect(() => {
      completedRef.current = false;

      if (reducedMotion) {
        finish();
        return;
      }

      const timerId = window.setTimeout(finish, durationMs);
      const handleKeyDown = (event: KeyboardEvent) => {
        if (event.key === 'Escape' || event.key === ' ') {
          event.preventDefault();
          event.stopPropagation();
          finish();
        }
      };

      window.addEventListener('keydown', handleKeyDown);
      return () => {
        window.clearTimeout(timerId);
        window.removeEventListener('keydown', handleKeyDown);
      };
    }, [mode, durationMs, reducedMotion, finish]);

    const isMatchStart = mode === 'match_start';

    return (
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label={
          isMatchStart
            ? 'Màn đêm buông xuống — Trò chơi bắt đầu'
            : 'Ma Sói 3D: Huyết Nguyệt — Đoạn giới thiệu'
        }
        data-testid={`anime-cutscene-${mode}`}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: reducedMotion ? 0.01 : 0.28, ease: 'easeOut' }}
        className="fixed inset-0 z-[58] overflow-hidden select-none bg-[#060711]"
      >
        {/* Background Key-Art with Ken Burns Zoom (GPU transform + opacity only) */}
        <motion.img
          key={`cutscene-bg-${mode}`}
          src={artworkUrl}
          alt=""
          aria-hidden="true"
          initial={reducedMotion ? false : { scale: 1.0, opacity: 0.35 }}
          animate={{ scale: isMatchStart ? 1.09 : 1.11, opacity: 1 }}
          transition={
            reducedMotion
              ? { duration: 0.01 }
              : {
                  scale: { duration: durationSec, ease: 'easeOut' },
                  opacity: { duration: 0.45, ease: 'easeOut' },
                }
          }
          className="pointer-events-none absolute inset-0 h-full w-full object-cover will-change-transform"
        />

        {/* Atmospheric Dark Crimson-Obsidian Vignette */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#060711]/75 via-[#060711]/35 to-[#060711]/90"
        />
        <div
          aria-hidden="true"
          style={{
            background: isMatchStart
              ? 'radial-gradient(circle at 50% 42%, rgba(225, 29, 72, 0.26) 0%, rgba(139, 92, 246, 0.16) 40%, rgba(6, 7, 17, 0.88) 84%)'
              : 'radial-gradient(circle at 50% 45%, rgba(225, 29, 72, 0.2) 0%, rgba(139, 92, 246, 0.18) 44%, rgba(6, 7, 17, 0.86) 86%)',
          }}
          className="pointer-events-none absolute inset-0"
        />

        {/* Drifting Embers */}
        {!reducedMotion && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden"
          >
            {CUTSCENE_EMBERS.map((ember, idx) => {
              const style = getEmberStyle(ember.tone);
              return (
                <motion.span
                  key={`cutscene-ember-${idx}`}
                  initial={{ x: 0, y: 0, opacity: 0, scale: 0.6 }}
                  animate={{
                    x: ember.driftX,
                    y: ember.riseY,
                    opacity: [0, 0.95, 0.65, 0],
                    scale: [0.6, 1.2, 0.7],
                  }}
                  transition={{
                    duration: ember.duration,
                    delay: ember.delay,
                    repeat: Infinity,
                    ease: 'easeOut',
                  }}
                  style={{
                    left: ember.left,
                    bottom: ember.bottom,
                    width: `${ember.size}px`,
                    height: `${ember.size}px`,
                    backgroundColor: style.bg,
                    boxShadow: style.glow,
                  }}
                  className="absolute rounded-full will-change-transform"
                />
              );
            })}
          </div>
        )}

        {/* Crimson Eclipse Slash Sweep */}
        {!reducedMotion && (
          <motion.div
            aria-hidden="true"
            initial={{ x: '-120%', opacity: 0 }}
            animate={{ x: '130%', opacity: [0, 0.95, 0.85, 0] }}
            transition={{
              duration: 0.95,
              delay: 0.16,
              ease: [0.16, 1, 0.3, 1],
            }}
            style={{
              background:
                'linear-gradient(90deg, transparent 0%, rgba(225,29,72,0.55) 28%, rgba(251,191,36,0.92) 50%, rgba(167,139,250,0.48) 72%, transparent 100%)',
              boxShadow: '0 0 36px rgba(225, 29, 72, 0.75)',
            }}
            className="pointer-events-none absolute top-1/2 -mt-0.5 left-0 h-1.5 w-full -rotate-6 skew-x-[-24deg] will-change-transform"
          />
        )}

        {/* Top-Right Prominent Skip Button */}
        <div className="absolute top-4 right-4 sm:top-6 sm:right-6 z-20">
          <button
            type="button"
            data-testid="cutscene-skip-btn"
            onClick={finish}
            aria-label="Bỏ qua đoạn giới thiệu"
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-full border border-amber-400/55 bg-[#0c0e1d]/85 backdrop-blur-md text-xs sm:text-sm font-bold text-amber-100 shadow-[0_8px_24px_-6px_rgba(6,7,17,0.92),0_0_18px_-4px_rgba(245,158,11,0.45)] transition hover:border-amber-300 hover:bg-[#13162b] hover:text-white active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <SkipForward className="h-4 w-4 text-amber-300 shrink-0" aria-hidden="true" />
            <span>Bỏ qua (Skip)</span>
            <span className="hidden sm:inline-block rounded border border-white/15 bg-white/5 px-1.5 py-0.5 font-mono-code text-[10px] font-semibold uppercase tracking-wider text-slate-300">
              Esc / Space
            </span>
          </button>
        </div>

        {/* Center Theatrical Anime Title Lockup */}
        <div className="relative z-10 flex h-full w-full flex-col items-center justify-center px-5 text-center">
          {/* Concentric Arcane Eclipse Halo Behind Title */}
          {!reducedMotion && (
            <motion.div
              aria-hidden="true"
              initial={{ scale: 0.72, opacity: 0 }}
              animate={{ scale: 1.06, opacity: 0.75 }}
              transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
              style={{
                borderColor: isMatchStart
                  ? 'rgba(225, 29, 72, 0.48)'
                  : 'rgba(251, 191, 36, 0.38)',
                boxShadow: isMatchStart
                  ? '0 0 60px rgba(225, 29, 72, 0.32), inset 0 0 36px rgba(139, 92, 246, 0.24)'
                  : '0 0 56px rgba(139, 92, 246, 0.3), inset 0 0 32px rgba(245, 158, 11, 0.2)',
              }}
              className="pointer-events-none absolute h-64 w-64 sm:h-80 sm:w-80 rounded-full border will-change-transform"
            />
          )}

          <motion.div
            initial={reducedMotion ? false : { opacity: 0, y: 18, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{
              duration: reducedMotion ? 0.01 : 0.65,
              delay: reducedMotion ? 0 : 0.12,
              ease: [0.16, 1, 0.3, 1],
            }}
            className="relative flex max-w-3xl flex-col items-center gap-3 sm:gap-4"
          >
            {/* Crest Badge Row */}
            <div className="flex flex-wrap items-center justify-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1 text-[11px] sm:text-xs font-bold uppercase tracking-[0.22em] backdrop-blur-md ${
                  isMatchStart
                    ? 'border-rose-400/55 bg-rose-950/70 text-rose-200 shadow-[0_0_20px_-4px_rgba(225,29,72,0.55)]'
                    : 'border-amber-400/50 bg-[#0c0e1d]/80 text-amber-200 shadow-[0_0_20px_-4px_rgba(245,158,11,0.45)]'
                }`}
              >
                {isMatchStart ? (
                  <Moon className="h-3.5 w-3.5 text-rose-300" aria-hidden="true" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                )}
                <span>
                  {isMatchStart ? 'Huyết Nguyệt Giáng Lâm' : 'Huyền Thoại Đêm Trăng Máu'}
                </span>
              </span>

              {isMatchStart && typeof playerCount === 'number' && playerCount > 0 && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-400/45 bg-[#0c0e1d]/80 backdrop-blur-md px-3 py-1 text-[11px] sm:text-xs font-semibold text-violet-200">
                  <Users className="h-3.5 w-3.5 text-violet-300" aria-hidden="true" />
                  <span>{playerCount} Người Chơi</span>
                </span>
              )}
            </div>

            {/* Main Theatrical Headline */}
            <h1
              style={{
                textShadow: isMatchStart
                  ? '0 4px 28px rgba(225, 29, 72, 0.72), 0 2px 10px rgba(6, 7, 17, 0.95)'
                  : '0 4px 28px rgba(139, 92, 246, 0.65), 0 2px 12px rgba(245, 158, 11, 0.45)',
              }}
              className="font-mystic text-2xl sm:text-4xl md:text-5xl font-black tracking-wide text-white leading-tight"
            >
              {isMatchStart
                ? 'MÀN ĐÊM BUÔNG XUỐNG · TRÒ CHƠI BẮT ĐẦU'
                : '人狼 · MA SÓI 3D: HUYẾT NGUYỆT'}
            </h1>

            {/* Accent Divider */}
            <div
              aria-hidden="true"
              style={{
                background: isMatchStart
                  ? 'linear-gradient(90deg, transparent 0%, #e11d48 30%, #fbbf24 50%, #e11d48 70%, transparent 100%)'
                  : 'linear-gradient(90deg, transparent 0%, #8b5cf6 25%, #fbbf24 50%, #e11d48 75%, transparent 100%)',
              }}
              className="h-0.5 w-48 sm:w-72 rounded-full opacity-90"
            />

            {/* Atmospheric Subtitle */}
            <p className="max-w-xl text-xs sm:text-base font-medium text-slate-200/95 leading-relaxed drop-shadow-[0_2px_8px_rgba(6,7,17,0.95)]">
              {isMatchStart
                ? 'Bóng tối phủ kín ngôi làng — Hãy chuẩn bị đón nhận lá bài định mệnh của bạn.'
                : 'Dưới vầng trăng máu rực cháy, niềm tin và phản bội chỉ cách nhau một ánh nhìn.'}
            </p>
          </motion.div>
        </div>

        {/* Bottom Duration Progress Strip (GPU scaleX only) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-1 bg-white/10"
        >
          <motion.div
            key={`cutscene-bar-${mode}`}
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: reducedMotion ? 0.01 : durationSec, ease: 'linear' }}
            style={{
              transformOrigin: 'left center',
              background: isMatchStart
                ? 'linear-gradient(90deg, #e11d48, #fbbf24)'
                : 'linear-gradient(90deg, #8b5cf6, #fbbf24, #e11d48)',
            }}
            className="h-full w-full will-change-transform"
          />
        </div>
      </motion.div>
    );
  }
);

export default AnimeIntroCutscene;
