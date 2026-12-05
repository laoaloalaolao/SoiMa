import React, { useCallback, useEffect, useId, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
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
import { MysticBadge, MysticButton, type MysticBadgeVariant } from '../ui/MysticPrimitives';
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
  const props = { className, style, strokeWidth: 1.8, 'aria-hidden': true as const };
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

interface FactionVisualTheme {
  accentHex: string;
  secondaryHex: string;
  badgeVariant: MysticBadgeVariant;
  cardBorderClass: string;
  cardGlowShadow: string;
  titleColorClass: string;
  auraBackground: string;
}

function getFactionVisualTheme(faction: Faction): FactionVisualTheme {
  switch (faction) {
    case 'VILLAGER':
      return {
        accentHex: '#10b981',
        secondaryHex: '#34d399',
        badgeVariant: 'emerald',
        cardBorderClass: 'border-emerald-400/60',
        cardGlowShadow:
          '0 18px 42px -14px rgba(6, 7, 17, 0.95), 0 0 36px -8px rgba(16, 185, 129, 0.4)',
        titleColorClass: 'text-emerald-300',
        auraBackground:
          'radial-gradient(circle at 50% 18%, rgba(16, 185, 129, 0.24), transparent 62%)',
      };
    case 'WEREWOLF':
      return {
        accentHex: '#e11d48',
        secondaryHex: '#fb7185',
        badgeVariant: 'crimson',
        cardBorderClass: 'border-rose-500/65',
        cardGlowShadow:
          '0 18px 42px -14px rgba(6, 7, 17, 0.95), 0 0 38px -8px rgba(225, 29, 72, 0.45)',
        titleColorClass: 'text-rose-300',
        auraBackground:
          'radial-gradient(circle at 50% 18%, rgba(225, 29, 72, 0.26), transparent 62%)',
      };
    default:
      // NEUTRAL / LOVERS — Moonlit Amethyst & Arcane Gold
      return {
        accentHex: '#f59e0b',
        secondaryHex: '#a78bfa',
        badgeVariant: 'gold',
        cardBorderClass: 'border-amber-400/65',
        cardGlowShadow:
          '0 18px 42px -14px rgba(6, 7, 17, 0.95), 0 0 38px -8px rgba(139, 92, 246, 0.4), 0 0 28px -10px rgba(245, 158, 11, 0.35)',
        titleColorClass: 'text-amber-300',
        auraBackground:
          'radial-gradient(circle at 50% 18%, rgba(139, 92, 246, 0.24), rgba(245, 158, 11, 0.12) 45%, transparent 68%)',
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
    const [flipped, setFlipped] = useState(false);
    const [acknowledged, setAcknowledged] = useState(false);
    const reducedMotion = useReducedMotion();
    const titleId = useId();
    const info = ROLE_INFO[role];
    const isWolfPack = Boolean(privateState?.isWolfPack || info.isWolfPack);
    const isWhiteWolf = role === 'WHITE_WOLF';
    const factionTheme = getFactionVisualTheme(info.faction);

    useEffect(() => {
      const timer = window.setTimeout(() => {
        setFlipped(true);
        onCardFlip?.();
      }, 500);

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

    // Minimized docked pill after clicking "Đã Hiểu / Vào Trận"
    if (acknowledged) {
      return (
        <div className="fixed inset-x-3 bottom-4 z-50 flex justify-center pointer-events-none">
          <motion.div
            initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.94 }}
            animate={reducedMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            className="pointer-events-auto relative flex flex-wrap items-center justify-center gap-3 rounded-2xl mystic-glass-strong mystic-card-foil px-4 py-2.5 shadow-2xl max-w-full"
          >
            <div className="flex items-center gap-2 min-w-0">
              <MysticBadge variant={factionTheme.badgeVariant} size="sm">
                {info.name}
              </MysticBadge>
              <span className="text-xs text-[#cbd5e1] truncate">
                Đã sẵn sàng vào đêm
              </span>
            </div>
            <PhaseTimer
              phaseEndsAt={phaseEndsAt}
              phaseDurationSec={phaseDurationSec}
              isNight={true}
              variant="compact"
            />
            <MysticButton
              variant="secondary"
              size="sm"
              onClick={() => setAcknowledged(false)}
              icon={<RotateCcw className="h-3.5 w-3.5" />}
            >
              Xem lại lá bài
            </MysticButton>
          </motion.div>
        </div>
      );
    }

    return (
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: reducedMotion ? 0.05 : 0.24, ease: 'easeOut' }}
        className="fixed inset-0 z-50 overflow-y-auto overscroll-contain bg-[#060711]/85 backdrop-blur-md p-3 sm:p-5"
      >
        <div className="min-h-full w-full flex flex-col items-center justify-center py-2">
          <div className="relative flex w-full max-w-[348px] sm:max-w-[376px] flex-col items-center gap-4">
            {/* Radiating Aura Burst Behind Revealed Tarot Card (GPU-only transform + opacity) */}
            {flipped && !reducedMotion && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-[396px] sm:h-[432px] flex items-center justify-center overflow-visible"
              >
                <motion.div
                  initial={{ scale: 0.42, opacity: 0.92 }}
                  animate={{ scale: 1.72, opacity: 0 }}
                  transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
                  style={{
                    borderColor: factionTheme.secondaryHex,
                    boxShadow: `0 0 42px ${factionTheme.accentHex}, inset 0 0 28px ${factionTheme.secondaryHex}`,
                  }}
                  className="h-64 w-64 rounded-full border-2 will-change-transform"
                />
                <motion.div
                  initial={{ scale: 0.72, opacity: 0 }}
                  animate={{ scale: [0.96, 1.08, 0.96], opacity: [0.35, 0.65, 0.35] }}
                  transition={{
                    duration: 3.2,
                    repeat: Infinity,
                    ease: 'easeInOut',
                  }}
                  style={{
                    background: `radial-gradient(circle, ${factionTheme.accentHex}44 0%, ${factionTheme.secondaryHex}1f 42%, transparent 72%)`,
                  }}
                  className="absolute h-[360px] w-[360px] sm:h-[420px] sm:w-[420px] rounded-full will-change-transform"
                />
              </div>
            )}

            {/* Tarot Flip Card with Spring 3D Flip + Foil Shimmer */}
            <div
              className="relative z-10 w-full h-[396px] sm:h-[432px] shrink-0 perspective-1000 cursor-pointer select-none rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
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
              <motion.div
                initial={reducedMotion ? false : { rotateY: 0, scale: 0.92, y: 12 }}
                animate={{
                  rotateY: flipped ? 180 : 0,
                  scale: 1,
                  y: 0,
                }}
                transition={
                  reducedMotion
                    ? { duration: 0.05 }
                    : {
                        rotateY: {
                          type: 'spring',
                          stiffness: 165,
                          damping: 19,
                          mass: 0.92,
                        },
                        scale: { type: 'spring', stiffness: 260, damping: 22 },
                        y: { type: 'spring', stiffness: 260, damping: 24 },
                      }
                }
                style={{ transformStyle: 'preserve-3d' }}
                className="relative w-full h-full transform-style-3d will-change-transform"
              >
                {/* Tarot Card Back */}
                <div
                  className="mystic-card-foil w-full h-full rounded-2xl border-2 border-violet-400/55 bg-gradient-to-b from-[#13162b] via-[#0c0e1d] to-[#060711] overflow-hidden flex flex-col items-center justify-center p-6"
                  style={{
                    position: 'absolute',
                    inset: 0,
                    backfaceVisibility: 'hidden',
                    WebkitBackfaceVisibility: 'hidden',
                    boxShadow:
                      '0 18px 42px -14px rgba(6, 7, 17, 0.95), 0 0 38px -8px rgba(139, 92, 246, 0.48)',
                    backgroundImage:
                      'radial-gradient(circle at 50% 20%, rgba(139, 92, 246, 0.28), transparent 62%), radial-gradient(circle at 50% 85%, rgba(245, 158, 11, 0.18), transparent 55%)',
                  }}
                >
                  {/* Tarot Altar Key Art + Dark Gradient Veil */}
                  <img
                    src={ANIME_ART_URLS.tarotAltar}
                    alt=""
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-35"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#060711]/75 via-[#0c0e1d]/60 to-[#060711]/92"
                  />

                  {/* Ornate Tarot Corners */}
                  <div className="pointer-events-none absolute inset-3 rounded-xl border border-violet-300/30" />
                  <div className="pointer-events-none absolute inset-5 rounded-lg border border-amber-400/25" />

                  <div className="relative z-10 flex flex-col items-center text-center gap-4">
                    <div className="relative flex items-center justify-center w-24 h-24 rounded-full border border-amber-400/55 bg-[#0c0e1d]/90 shadow-[0_0_32px_rgba(139,92,246,0.52)]">
                      <div className="absolute inset-1.5 rounded-full border border-violet-300/30" />
                      <Moon
                        className="w-11 h-11 text-amber-300 drop-shadow-[0_0_12px_rgba(251,191,36,0.75)]"
                        strokeWidth={1.6}
                        aria-hidden="true"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <p className="text-[11px] uppercase tracking-[0.26em] text-violet-300/90 font-semibold">
                        Nguyệt Thực Huyền Bí
                      </p>
                      <h2 className="font-mystic text-xl sm:text-2xl font-bold text-[#f1f5f9]">
                        Lá Bài Định Mệnh
                      </h2>
                    </div>

                    <span className="mt-1 text-xs text-amber-200/85 animate-mystic-pulse">
                      Chạm để lật ngay
                    </span>
                  </div>
                </div>

                {/* Tarot Card Front */}
                <div
                  className={`mystic-card-foil w-full h-full rounded-2xl border-2 bg-gradient-to-b from-[#13162b] via-[#0c0e1d] to-[#060711] overflow-hidden flex flex-col p-4 sm:p-5 text-center ${factionTheme.cardBorderClass}`}
                  style={{
                    position: 'absolute',
                    inset: 0,
                    transform: 'rotateY(180deg)',
                    backfaceVisibility: 'hidden',
                    WebkitBackfaceVisibility: 'hidden',
                    boxShadow: factionTheme.cardGlowShadow,
                    backgroundImage: factionTheme.auraBackground,
                  }}
                >
                  {/* Animated Holographic Tarot Foil Sweep */}
                  {flipped && !reducedMotion && (
                    <motion.div
                      aria-hidden="true"
                      initial={{ x: '-140%', opacity: 0 }}
                      animate={{ x: '230%', opacity: [0, 0.8, 0] }}
                      transition={{
                        duration: 1.15,
                        delay: 0.22,
                        ease: [0.16, 1, 0.3, 1],
                      }}
                      className="pointer-events-none absolute -inset-y-10 left-0 z-20 w-2/5 skew-x-[-22deg] bg-gradient-to-r from-transparent via-amber-200/40 to-transparent will-change-transform"
                    />
                  )}

                  {/* Tarot Inner Frame + Corner Diamonds */}
                  <div
                    className="pointer-events-none absolute inset-2.5 rounded-xl border opacity-35"
                    style={{ borderColor: factionTheme.accentHex }}
                  />
                  <div className="pointer-events-none absolute inset-4 rounded-lg border border-amber-300/20" />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-3.5 left-3.5 h-2 w-2 rotate-45 border border-amber-300/75 bg-amber-400/45"
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-3.5 right-3.5 h-2 w-2 rotate-45 border border-amber-300/75 bg-amber-400/45"
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute bottom-3.5 left-3.5 h-2 w-2 rotate-45 border border-amber-300/75 bg-amber-400/45"
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute bottom-3.5 right-3.5 h-2 w-2 rotate-45 border border-amber-300/75 bg-amber-400/45"
                  />

                  {/* Faction Badge */}
                  <div className="relative z-10 w-full flex flex-wrap items-center justify-center gap-1.5 pt-0.5 shrink-0">
                    <MysticBadge variant={factionTheme.badgeVariant} size="sm" dot>
                      {info.factionLabel}
                    </MysticBadge>
                    {isWhiteWolf && (
                      <MysticBadge variant="crimson" size="xs">
                        Ẩn mình trong Bầy Sói
                      </MysticBadge>
                    )}
                  </div>

                  {/* Scrollable Tarot Card Content (prevents clipping on dense roles) */}
                  <div className="relative z-10 flex-1 min-h-0 overflow-y-auto overscroll-contain my-2 px-1 flex flex-col items-center justify-center gap-2.5">
                    <motion.div
                      initial={reducedMotion ? false : { scale: 0.78 }}
                      animate={flipped ? { scale: 1 } : { scale: 0.78 }}
                      transition={{
                        type: 'spring',
                        stiffness: 290,
                        damping: 20,
                        delay: reducedMotion ? 0 : 0.16,
                      }}
                      className="relative w-20 h-20 sm:w-24 sm:h-24 shrink-0 rounded-full flex items-center justify-center border-2 bg-[#060711]/85"
                      style={{
                        borderColor: `${factionTheme.accentHex}aa`,
                        boxShadow: `0 0 32px ${factionTheme.accentHex}55, inset 0 0 18px ${factionTheme.secondaryHex}28`,
                      }}
                    >
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute -inset-1.5 rounded-full border border-dashed opacity-45"
                        style={{ borderColor: factionTheme.secondaryHex }}
                      />
                      {renderRoleIconByKey(info.iconKey, 'w-10 h-10 sm:w-12 sm:h-12', {
                        color: factionTheme.secondaryHex,
                      })}
                    </motion.div>

                    <div className="space-y-1.5">
                      <h2
                        id={titleId}
                        className={`font-mystic text-2xl font-extrabold tracking-wide ${factionTheme.titleColorClass}`}
                        style={{
                          textShadow: `0 2px 16px ${factionTheme.accentHex}55`,
                        }}
                      >
                        {info.name}
                      </h2>
                      <p className="text-xs sm:text-sm leading-relaxed text-[#cbd5e1] px-1">
                        {info.description}
                      </p>
                    </div>

                    {info.nightInstruction && (
                      <div className="w-full rounded-xl border border-violet-500/25 bg-[#060711]/65 px-3 py-2 text-[11px] text-violet-200/95 leading-snug">
                        <span className="font-semibold text-amber-300">Ban đêm: </span>
                        {info.nightInstruction}
                      </div>
                    )}

                    {/* Werewolf Packmates */}
                    {isWolfPack && werewolfTeammates.length > 0 && (
                      <div className="w-full rounded-xl border border-rose-500/40 bg-rose-950/45 px-3 py-2 text-left">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-rose-200 mb-1.5 text-center">
                          {isWhiteWolf
                            ? 'Bầy Sói cùng thức dậy (Mục tiêu riêng)'
                            : 'Đồng đội Bầy Sói'}
                        </p>
                        <div className="flex flex-wrap items-center justify-center gap-1.5">
                          {werewolfTeammates.map((teammate) => (
                            <MysticBadge key={teammate.id} variant="crimson" size="xs">
                              {teammate.name}
                            </MysticBadge>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </motion.div>
            </div>

            {/* Countdown + Prominent CTA Button (always reachable on 720p & mobile) */}
            <div className="relative z-10 w-full flex flex-col items-center gap-2.5 shrink-0">
              <PhaseTimer
                phaseEndsAt={phaseEndsAt}
                phaseDurationSec={phaseDurationSec}
                isNight={true}
                variant="card"
              />

              <MysticButton
                variant="primary"
                size="md"
                fullWidth
                onClick={handleAcknowledge}
                icon={<Check className="h-4 w-4" />}
                className="min-h-[44px]"
              >
                Đã Hiểu / Vào Trận
              </MysticButton>
            </div>
          </div>
        </div>
      </motion.div>
    );
  }
);

export default RoleCardReveal;
