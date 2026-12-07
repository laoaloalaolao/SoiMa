import React, { useCallback, useEffect, useId, useState } from 'react';
import {
  Award,
  Check,
  Crosshair,
  Eye,
  EyeOff,
  Flame,
  FlaskConical,
  Ghost,
  Heart,
  Moon,
  MoonStar,
  Music,
  PawPrint,
  RotateCcw,
  ScanEye,
  Search,
  Shield,
  Skull,
  Smile,
  Sparkles,
  Sword,
  Swords,
  Trophy,
  Users,
  VolumeX,
} from 'lucide-react';
import type { Faction, PrivatePlayerState, PublicPlayer, Role } from '../../types/game';
import { ROLE_INFO, type RoleIconKey } from '../../config/constants';
import { ANIME_ART_URLS } from '../../config/animeArt';
import { ESC_PRIORITY, useEscapeHandler } from '../../hooks/useEscapeManager';
import { useGameApp } from '../../stores/gameAppContext';
import {
  GameBadge,
  GameButton,
  GamePanel,
  OrnateCornerFiligree,
  type GameBadgeVariant,
} from '../ui';
import { PhaseTimer } from './PhaseTimer';

export interface RoleCardRevealProps {
  role: Role;
  privateState?: PrivatePlayerState | null;
  werewolfTeammates: PublicPlayer[];
  phaseEndsAt: number | null;
  phaseDurationSec: number;
  onCardFlip?: () => void;
}

export function renderRoleIconByKey(
  iconKey: RoleIconKey | undefined,
  className: string,
  style?: React.CSSProperties
): React.ReactNode {
  const props = { className, style, strokeWidth: 2, 'aria-hidden': true as const };
  switch (iconKey) {
    case 'users':
      return <Users {...props} />;
    case 'shield':
      return <Shield {...props} />;
    case 'crosshair':
      return <Crosshair {...props} />;
    case 'flask':
      return <FlaskConical {...props} />;
    case 'crown':
      return <Trophy {...props} />;
    case 'volume-x':
      return <VolumeX {...props} />;
    case 'eye':
      return <Eye {...props} />;
    case 'heart':
      return <Heart {...props} />;
    case 'moon-star':
      return <MoonStar {...props} />;
    case 'award':
      return <Award {...props} />;
    case 'search':
      return <Search {...props} />;
    case 'sparkles':
      return <Sparkles {...props} />;
    case 'sword':
      return <Sword {...props} />;
    case 'flame':
    case 'fire':
      return <Flame {...props} />;
    case 'paw':
      return <PawPrint {...props} />;
    case 'scan-eye':
      return <ScanEye {...props} />;
    case 'skull':
      return <Skull {...props} />;
    case 'eye-off':
      return <EyeOff {...props} />;
    case 'ghost':
      return <Ghost {...props} />;
    case 'smile':
      return <Smile {...props} />;
    case 'swords':
      return <Swords {...props} />;
    case 'music':
      return <Music {...props} />;
    default:
      return <Users {...props} />;
  }
}

function getFactionTheme(faction: Faction): {
  badgeVariant: GameBadgeVariant;
  filigreeColor: string;
  accentBg: string;
  accentText: string;
} {
  switch (faction) {
    case 'VILLAGER':
      return {
        badgeVariant: 'jade',
        filigreeColor: '#1F8260',
        accentBg: 'bg-[var(--jade-paper)]',
        accentText: 'text-[var(--jade-ink)]',
      };
    case 'WEREWOLF':
      return {
        badgeVariant: 'vermilion',
        filigreeColor: '#C93B2B',
        accentBg: 'bg-[var(--vermilion-paper)]',
        accentText: 'text-[var(--vermilion-ink)]',
      };
    default:
      return {
        badgeVariant: 'gold',
        filigreeColor: '#E5B33A',
        accentBg: 'bg-[var(--paper-gold-tint)]',
        accentText: 'text-[var(--gold-text)]',
      };
  }
}

export const RoleCardReveal: React.FC<RoleCardRevealProps> = React.memo(
  function RoleCardReveal({
    role,
    privateState,
    werewolfTeammates,
    phaseEndsAt,
    phaseDurationSec,
    onCardFlip,
  }) {
    const { isMobileLandscape = false } = useGameApp() as ReturnType<typeof useGameApp> & {
      isMobileLandscape?: boolean;
    };
    const [flipped, setFlipped] = useState(false);
    const [acknowledged, setAcknowledged] = useState(false);
    const titleId = useId();
    const info = ROLE_INFO[role];
    const isWolfPack = Boolean(privateState?.isWolfPack || info.isWolfPack);
    const isWhiteWolf = role === 'WHITE_WOLF';
    const factionTheme = getFactionTheme(info.faction);

    useEffect(() => {
      const timer = window.setTimeout(() => {
        setFlipped(true);
        onCardFlip?.();
      }, 480);
      return () => window.clearTimeout(timer);
    }, [onCardFlip]);

    const handleManualFlip = useCallback(() => {
      if (!flipped) {
        setFlipped(true);
        onCardFlip?.();
      }
    }, [flipped, onCardFlip]);

    const handleAcknowledge = useCallback(() => {
      if (!flipped) {
        setFlipped(true);
        onCardFlip?.();
      }
      setAcknowledged(true);
    }, [flipped, onCardFlip]);

    useEscapeHandler(!acknowledged, ESC_PRIORITY.MODAL, handleAcknowledge);

    if (acknowledged) {
      return (
        <div className="fixed inset-x-3 bottom-2 z-50 flex justify-center pointer-events-none pb-safe px-safe">
          <GamePanel
            variant="gilded"
            padding="sm"
            className="pointer-events-auto flex flex-wrap items-center justify-center gap-3 px-4 py-2 animate-panel-in"
          >
            <div className="flex items-center gap-2 min-w-0">
              <GameBadge variant={factionTheme.badgeVariant} size="md">
                {info.name}
              </GameBadge>
              <span className="text-xs font-bold text-[var(--ink-secondary)] truncate">
                Đã sẵn sàng
              </span>
            </div>
            <PhaseTimer
              phaseEndsAt={phaseEndsAt}
              phaseDurationSec={phaseDurationSec}
              isNight
              variant="compact"
            />
            <GameButton
              variant="lacquer"
              size="sm"
              onClick={() => setAcknowledged(false)}
              leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
            >
              Xem lại lá bài
            </GameButton>
          </GamePanel>
        </div>
      );
    }

    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`fixed inset-0 z-50 h-[var(--app-height,100dvh)] overflow-y-auto overscroll-contain bg-[#120E0B]/85 px-safe pt-safe pb-safe animate-modal-backdrop-in ${
          isMobileLandscape ? '' : 'md:p-5'
        }`}
      >
        <div className="min-h-full w-full flex flex-col items-center justify-center py-1 sm:py-2">
          <div
            className={`relative flex w-full items-center ${
              isMobileLandscape
                ? 'max-w-2xl flex-row justify-center gap-4'
                : 'max-w-[356px] sm:max-w-[384px] flex-col gap-3 sm:gap-4'
            }`}
          >
            {/* Pure CSS 3D Paper Craft Tarot Card */}
            <div
              className={`relative z-10 shrink-0 perspective-1000 cursor-pointer select-none ${
                isMobileLandscape
                  ? 'w-[min(280px,46vw)] h-[min(310px,calc(var(--app-height,100dvh)-2rem))]'
                  : 'w-full h-[min(396px,calc(var(--app-height,100dvh)-10.5rem))] sm:h-[min(436px,calc(var(--app-height,100dvh)-10.5rem))]'
              }`}
              onClick={handleManualFlip}
              role="button"
              tabIndex={0}
              aria-label="Lật lá bài vai trò"
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleManualFlip();
                }
              }}
            >
              <div
                className="relative h-full w-full transform-style-3d transition-transform duration-700"
                style={{
                  transform: flipped ? 'rotateY(180deg)' : 'rotateY(0deg)',
                  transitionTimingFunction: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
                }}
              >
                {/* Card Back */}
                <div
                  className="absolute inset-0 flex flex-col items-center justify-center overflow-hidden rounded-2xl border-[2.5px] border-[var(--border-ink)] bg-[var(--bg-lacquer-surface)] p-6 shadow-paper-lg"
                  style={{
                    backfaceVisibility: 'hidden',
                    WebkitBackfaceVisibility: 'hidden',
                  }}
                >
                  <img
                    src={ANIME_ART_URLS.tarotAltar}
                    alt=""
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-35"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#1C1712]/70 via-[#251F18]/50 to-[#14110E]/90"
                  />
                  <OrnateCornerFiligree color="#E5B33A" />

                  <div className="relative z-10 flex flex-col items-center text-center gap-4">
                    <div className="flex h-20 w-20 items-center justify-center rounded-2xl border-2 border-[#E5B33A] bg-[#251F18] shadow-paper-md">
                      <Moon className="h-10 w-10 text-[#F7DA7E]" strokeWidth={2} aria-hidden="true" />
                    </div>
                    <div className="space-y-1">
                      <p className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-[#F7DA7E]">
                        Ma Sói 3D
                      </p>
                      <h2 className="font-display text-2xl font-extrabold text-[#FFF9EB]">
                        Lá Bài Định Mệnh
                      </h2>
                    </div>
                    <span className="text-xs font-bold text-[#FCE8A6] animate-paper-pulse">
                      Chạm để lật ngay
                    </span>
                  </div>
                </div>

                {/* Card Front */}
                <div
                  className="anime-paper-surface absolute inset-0 flex flex-col overflow-hidden rounded-2xl border-[2.5px] border-[var(--border-ink)] bg-[var(--paper-cream)] p-4 sm:p-5 text-center shadow-paper-lg"
                  style={{
                    transform: 'rotateY(180deg)',
                    backfaceVisibility: 'hidden',
                    WebkitBackfaceVisibility: 'hidden',
                  }}
                >
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-[4px] rounded-[11px] border border-[#D4C3A3]/80 dark:border-[#4A3F2E]/70"
                  />
                  <OrnateCornerFiligree color={factionTheme.filigreeColor} />

                  {/* Faction Badge */}
                  <div className="relative z-10 flex flex-wrap items-center justify-center gap-1.5 pt-1 shrink-0">
                    <GameBadge variant={factionTheme.badgeVariant} size="md">
                      {info.factionLabel}
                    </GameBadge>
                    {isWhiteWolf && (
                      <GameBadge variant="vermilion" size="sm">
                        Ẩn trong Bầy Sói
                      </GameBadge>
                    )}
                  </div>

                  {/* Body */}
                  <div className="relative z-10 flex-1 min-h-0 overflow-y-auto overscroll-contain custom-scrollbar my-2 px-1 flex flex-col items-center justify-center gap-2.5">
                    <div
                      className={`flex h-20 w-20 sm:h-22 sm:w-22 shrink-0 items-center justify-center rounded-2xl border-2 border-[var(--border-ink)] shadow-paper-sm ${factionTheme.accentBg} ${factionTheme.accentText}`}
                    >
                      {renderRoleIconByKey(info.iconKey, 'h-10 w-10')}
                    </div>

                    <div className="space-y-1">
                      <h2
                        id={titleId}
                        className={`font-display text-2xl font-extrabold tracking-wide ${factionTheme.accentText}`}
                      >
                        {info.name}
                      </h2>
                      <p className="text-xs sm:text-sm font-semibold leading-relaxed text-[var(--ink-secondary)] px-1">
                        {info.description}
                      </p>
                    </div>

                    {info.nightInstruction && (
                      <div className="w-full rounded-xl border-2 border-[var(--border-gold)] bg-[var(--paper-gold-tint)] px-3 py-2 text-[11px] font-bold text-[var(--ink-primary)] leading-snug">
                        <span className="text-[var(--gold-text)]">Ban đêm: </span>
                        {info.nightInstruction}
                      </div>
                    )}

                    {isWolfPack && werewolfTeammates.length > 0 && (
                      <div className="w-full rounded-xl border-2 border-[var(--vermilion-fill)] bg-[var(--vermilion-paper)] px-3 py-2">
                        <p className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--vermilion-ink)] mb-1">
                          {isWhiteWolf ? 'Bầy Sói cùng thức dậy' : 'Đồng đội Bầy Sói'}
                        </p>
                        <div className="flex flex-wrap items-center justify-center gap-1">
                          {werewolfTeammates.map((teammate) => (
                            <GameBadge key={teammate.id} variant="vermilion" size="sm">
                              {teammate.name}
                            </GameBadge>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Countdown + CTA */}
            <div
              className={`relative z-10 flex flex-col items-center gap-2.5 shrink-0 ${
                isMobileLandscape ? 'w-[min(240px,42vw)]' : 'w-full'
              }`}
            >
              <PhaseTimer
                phaseEndsAt={phaseEndsAt}
                phaseDurationSec={phaseDurationSec}
                isNight
                variant="card"
              />
              <GameButton
                variant="gold"
                size={isMobileLandscape ? 'md' : 'lg'}
                fullWidth
                onClick={handleAcknowledge}
                leftIcon={<Check className="h-4 w-4" />}
              >
                Đã Hiểu / Vào Trận
              </GameButton>
            </div>
          </div>
        </div>
      </div>
    );
  }
);

export default RoleCardReveal;
