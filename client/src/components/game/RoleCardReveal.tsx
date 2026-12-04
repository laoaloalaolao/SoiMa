import React, { useEffect, useId, useState } from 'react';
import {
  Award,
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
import type { PrivatePlayerState, PublicPlayer, Role } from '../../types/game';
import { ROLE_INFO, type RoleIconKey } from '../../config/constants';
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

export const RoleCardReveal: React.FC<RoleCardRevealProps> = ({
  role,
  privateState,
  werewolfTeammates,
  phaseEndsAt,
  phaseDurationSec,
  onCardFlip,
}) => {
  const [flipped, setFlipped] = useState(false);
  const titleId = useId();
  const info = ROLE_INFO[role];
  const isWolfPack = Boolean(privateState?.isWolfPack || info.isWolfPack);
  const isWhiteWolf = role === 'WHITE_WOLF';

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setFlipped(true);
      onCardFlip?.();
    }, 550);

    return () => window.clearTimeout(timer);
  }, [onCardFlip]);

  const handleManualFlip = () => {
    if (!flipped) {
      setFlipped(true);
      onCardFlip?.();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#070A14]/[0.88] backdrop-blur-md p-4"
    >
      <div className="flex flex-col items-center gap-5 max-w-full">
        <div
          className="w-72 sm:w-80 h-[436px] perspective-1000 cursor-pointer select-none rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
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
            className={`relative w-full h-full transition-transform duration-700 ease-out transform-style-3d ${
              flipped ? 'rotate-y-180' : ''
            }`}
          >
            {/* Card Back */}
            <div className="absolute inset-0 w-full h-full backface-hidden rounded-2xl border-2 border-indigo-400/40 bg-gradient-to-b from-slate-900 via-indigo-950 to-[#070A14] shadow-[0_0_50px_rgba(99,102,241,0.3)] overflow-hidden flex flex-col items-center justify-center p-6">
              <div className="pointer-events-none absolute inset-3 rounded-xl border border-indigo-300/20" />
              <div className="pointer-events-none absolute inset-5 rounded-lg border border-indigo-300/10" />
              <div className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-64 h-64 rounded-full bg-indigo-500/20 blur-3xl" />

              <div className="relative flex flex-col items-center text-center gap-5">
                <div className="relative flex items-center justify-center w-24 h-24 rounded-full border border-indigo-300/40 bg-indigo-950/80 shadow-[0_0_35px_rgba(129,140,248,0.55)]">
                  <div className="absolute inset-1.5 rounded-full border border-indigo-200/20" />
                  <Moon
                    className="w-12 h-12 text-indigo-200 drop-shadow-[0_0_12px_rgba(199,210,254,0.9)]"
                    strokeWidth={1.6}
                    aria-hidden="true"
                  />
                </div>

                <div className="space-y-2">
                  <p className="text-[11px] uppercase tracking-[0.28em] text-indigo-300/80 font-medium">
                    Ma Sói 3D — Đêm Lửa Trại
                  </p>
                  <h2 className="text-xl font-bold tracking-wide text-indigo-100 drop-shadow-[0_0_10px_rgba(165,180,252,0.4)]">
                    Lá Bài Định Mệnh
                  </h2>
                </div>

                <span className="mt-2 text-xs text-indigo-200/80 animate-pulse motion-reduce:animate-none">
                  Chạm để lật ngay
                </span>
              </div>
            </div>

            {/* Card Front */}
            <div
              className="absolute inset-0 w-full h-full backface-hidden rotate-y-180 rounded-2xl border-2 bg-gradient-to-b from-slate-900 via-slate-950 to-[#070A14] overflow-hidden flex flex-col items-center justify-between p-5 text-center"
              style={{
                borderColor: info.color,
                boxShadow: `0 0 45px ${info.color}45, inset 0 0 28px ${info.color}1a`,
              }}
            >
              <div
                className="pointer-events-none absolute -top-20 left-1/2 -translate-x-1/2 w-60 h-60 rounded-full blur-3xl opacity-25"
                style={{ backgroundColor: info.color }}
              />
              <div
                className="pointer-events-none absolute inset-3 rounded-xl border opacity-25"
                style={{ borderColor: info.color }}
              />

              {/* Faction Badge */}
              <div className="relative z-10 w-full flex flex-wrap items-center justify-center gap-1.5 pt-1">
                <span
                  className="inline-flex items-center px-3 py-1 rounded-full text-[11px] font-semibold uppercase tracking-wider border"
                  style={{
                    color: info.color,
                    borderColor: `${info.color}66`,
                    backgroundColor: `${info.color}1a`,
                  }}
                >
                  {info.factionLabel}
                </span>
                {isWhiteWolf && (
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border border-red-400/50 bg-red-500/15 text-red-200">
                    Ẩn mình trong Bầy Sói
                  </span>
                )}
              </div>

              {/* Icon & Role Name */}
              <div className="relative z-10 flex flex-col items-center gap-3 my-auto">
                <div
                  className="w-20 h-20 sm:w-24 sm:h-24 rounded-full flex items-center justify-center border-2 bg-slate-900/90"
                  style={{
                    borderColor: `${info.color}99`,
                    boxShadow: `0 0 30px ${info.color}40`,
                  }}
                >
                  {renderRoleIconByKey(info.iconKey, 'w-11 h-11 sm:w-12 sm:h-12', {
                    color: info.color,
                    filter: `drop-shadow(0 0 12px ${info.color}99)`,
                  })}
                </div>

                <div className="space-y-1.5 mt-1">
                  <h2
                    id={titleId}
                    className="text-2xl font-extrabold tracking-wide"
                    style={{
                      color: info.color,
                      textShadow: `0 0 16px ${info.color}55`,
                    }}
                  >
                    {info.name}
                  </h2>
                  <p className="text-xs sm:text-sm leading-relaxed text-slate-200 px-1">
                    {info.description}
                  </p>
                </div>
              </div>

              {/* Werewolf Packmates (shown for ALL isWolfPack roles including Wolf Cub, Wolf Seer, Alpha, Shadow, White Wolf, turned) */}
              <div className="relative z-10 w-full min-h-[20px]">
                {isWolfPack && werewolfTeammates.length > 0 && (
                  <div className="mt-2 rounded-xl border border-red-500/40 bg-red-950/45 px-3 py-2 text-left">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-red-200 mb-1.5 text-center">
                      {isWhiteWolf ? 'Bầy Sói cùng thức dậy (Mục tiêu riêng)' : 'Đồng đội Bầy Sói'}
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-1.5">
                      {werewolfTeammates.map((teammate) => (
                        <span
                          key={teammate.id}
                          className="px-2.5 py-0.5 rounded-full text-xs font-semibold text-red-200 bg-red-500/20 border border-red-400/35"
                        >
                          {teammate.name}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Isolated Countdown */}
        <PhaseTimer
          phaseEndsAt={phaseEndsAt}
          phaseDurationSec={phaseDurationSec}
          isNight={true}
          variant="card"
        />
      </div>
    </div>
  );
};

export default RoleCardReveal;
