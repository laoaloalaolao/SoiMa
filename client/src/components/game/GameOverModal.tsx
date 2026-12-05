import React, { useId, useMemo } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  Award,
  Bot,
  Crown,
  Droplets,
  Flame,
  Heart,
  LogOut,
  Music,
  RotateCcw,
  Skull,
  Sparkles,
  Trophy,
} from 'lucide-react';
import type { Faction, PrivatePlayerState, PublicPlayer, RoomState } from '../../types/game';
import { getCharacterPortraitUrl } from '../../config/animeArt';
import { ROLE_INFO } from '../../config/constants';
import {
  MysticBadge,
  MysticButton,
  MysticCard,
  useMysticApp,
  type MysticBadgeVariant,
} from '../ui/MysticPrimitives';
import { renderRoleIconByKey } from './RoleCardReveal';

export interface GameOverModalProps {
  room: RoomState;
  privateState?: PrivatePlayerState | null;
  myPlayerId: string;
  onPlayAgain: () => void;
  onLeaveRoom: () => void;
}

interface WinnerTheme {
  bannerTitle: string;
  badgeVariant: MysticBadgeVariant;
  borderGlowClass: string;
  headerGradientClass: string;
  iconBoxClass: string;
  titleTextClass: string;
  emberPrimary: string;
  emberSecondary: string;
}

const VICTORIOUS_EMBERS = [
  { left: '12%', delay: 0.0, duration: 3.1, size: 5 },
  { left: '24%', delay: 0.6, duration: 2.7, size: 4 },
  { left: '38%', delay: 0.25, duration: 3.4, size: 6 },
  { left: '54%', delay: 0.9, duration: 2.8, size: 5 },
  { left: '68%', delay: 0.4, duration: 3.2, size: 4 },
  { left: '82%', delay: 1.1, duration: 2.9, size: 6 },
  { left: '90%', delay: 0.15, duration: 3.3, size: 4 },
] as const;

function getWinnerTheme(faction?: Faction): WinnerTheme {
  switch (faction) {
    case 'VILLAGER':
      return {
        bannerTitle: 'PHE DÂN LÀNG CHIẾN THẮNG!',
        badgeVariant: 'emerald',
        borderGlowClass:
          'border-emerald-500/45 shadow-[0_18px_48px_-14px_rgba(6,7,17,0.95),0_0_32px_-8px_rgba(16,185,129,0.32)]',
        headerGradientClass:
          'from-emerald-950/90 via-[#0c0e1d]/90 to-amber-950/40 border-emerald-500/30',
        iconBoxClass:
          'border-emerald-400/50 bg-emerald-500/20 text-emerald-300',
        titleTextClass:
          'bg-gradient-to-r from-emerald-300 via-amber-200 to-amber-400 bg-clip-text text-transparent',
        emberPrimary: '#34d399',
        emberSecondary: '#fbbf24',
      };
    case 'WEREWOLF':
      return {
        bannerTitle: 'PHE MA SÓI CHIẾN THẮNG!',
        badgeVariant: 'crimson',
        borderGlowClass:
          'border-rose-500/50 shadow-[0_18px_48px_-14px_rgba(6,7,17,0.95),0_0_34px_-8px_rgba(225,29,72,0.38)]',
        headerGradientClass:
          'from-rose-950/95 via-[#170914]/90 to-[#0c0e1d]/95 border-rose-500/35',
        iconBoxClass: 'border-rose-400/50 bg-rose-500/20 text-rose-300',
        titleTextClass:
          'bg-gradient-to-r from-rose-300 via-rose-400 to-amber-300 bg-clip-text text-transparent',
        emberPrimary: '#fb7185',
        emberSecondary: '#f59e0b',
      };
    case 'LOVERS':
      return {
        bannerTitle: 'CẶP ĐÔI CHIẾN THẮNG!',
        badgeVariant: 'crimson',
        borderGlowClass:
          'border-rose-400/50 shadow-[0_18px_48px_-14px_rgba(6,7,17,0.95),0_0_32px_-8px_rgba(225,29,72,0.32)]',
        headerGradientClass:
          'from-rose-950/90 via-violet-950/75 to-[#0c0e1d]/95 border-rose-400/35',
        iconBoxClass: 'border-rose-400/50 bg-rose-500/20 text-rose-300',
        titleTextClass:
          'bg-gradient-to-r from-rose-300 via-violet-200 to-amber-300 bg-clip-text text-transparent',
        emberPrimary: '#f472b6',
        emberSecondary: '#fbbf24',
      };
    case 'NEUTRAL':
      return {
        bannerTitle: 'PHE THỨ 3 CHIẾN THẮNG!',
        badgeVariant: 'gold',
        borderGlowClass:
          'border-amber-400/50 shadow-[0_18px_48px_-14px_rgba(6,7,17,0.95),0_0_32px_-8px_rgba(245,158,11,0.35)]',
        headerGradientClass:
          'from-violet-950/90 via-amber-950/55 to-[#0c0e1d]/95 border-amber-400/35',
        iconBoxClass: 'border-amber-400/50 bg-amber-500/20 text-amber-300',
        titleTextClass:
          'bg-gradient-to-r from-amber-200 via-amber-400 to-violet-300 bg-clip-text text-transparent',
        emberPrimary: '#fbbf24',
        emberSecondary: '#a78bfa',
      };
    default:
      return {
        bannerTitle: 'TRẬN ĐẤU KẾT THÚC!',
        badgeVariant: 'amethyst',
        borderGlowClass: 'mystic-border-glow',
        headerGradientClass:
          'from-[#13162b] via-[#0c0e1d] to-[#060711] border-violet-500/30',
        iconBoxClass: 'border-violet-400/45 bg-violet-500/20 text-violet-200',
        titleTextClass: 'text-[#f1f5f9]',
        emberPrimary: '#a78bfa',
        emberSecondary: '#fbbf24',
      };
  }
}

interface PlayerResultBadgesProps {
  player: PublicPlayer;
  room: RoomState;
  privateState?: PrivatePlayerState | null;
  myPlayerId: string;
  isWinner: boolean;
}

const PlayerRoleTags: React.FC<PlayerResultBadgesProps> = ({
  player,
  privateState,
  myPlayerId,
}) => {
  const isMe = player.id === myPlayerId;
  const roleInfo = player.revealedRole ? ROLE_INFO[player.revealedRole] : undefined;
  const isNeutralRole = roleInfo?.faction === 'NEUTRAL';
  const isMyTurnedWolf = isMe && Boolean(privateState?.turnedWerewolf);
  const isMyCharmed = isMe && Boolean(privateState?.isCharmed);
  const isMyElderWithLives =
    isMe && player.revealedRole === 'ELDER' && typeof privateState?.elderLives === 'number';
  const isDousedByMe = Boolean(privateState?.dousedPlayerIds?.includes(player.id));
  const isCharmedPeer = Boolean(privateState?.charmedPeerIds?.includes(player.id));

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {roleInfo ? (
        <span
          className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold"
          style={{
            color: roleInfo.color,
            borderColor: `${roleInfo.color}66`,
            backgroundColor: `${roleInfo.color}1F`,
          }}
        >
          {renderRoleIconByKey(roleInfo.iconKey, 'h-3.5 w-3.5 shrink-0')}
          <span>{roleInfo.name}</span>
        </span>
      ) : (
        <MysticBadge variant="slate" size="xs">
          Ẩn danh
        </MysticBadge>
      )}

      {isNeutralRole && (
        <MysticBadge variant="gold" size="xs">
          Phe Thứ 3
        </MysticBadge>
      )}
      {isMyTurnedWolf && (
        <MysticBadge variant="crimson" size="xs" icon={<Flame className="h-3 w-3" />}>
          Hóa Sói
        </MysticBadge>
      )}
      {(isMyCharmed || isCharmedPeer) && (
        <MysticBadge variant="amethyst" size="xs" icon={<Music className="h-3 w-3" />}>
          Bị mê hoặc
        </MysticBadge>
      )}
      {isDousedByMe && (
        <MysticBadge variant="gold" size="xs" icon={<Droplets className="h-3 w-3" />}>
          Tẩm xăng
        </MysticBadge>
      )}
      {isMyElderWithLives && (
        <MysticBadge variant="gold" size="xs">
          Già Làng {privateState?.elderLives}/2
        </MysticBadge>
      )}
    </div>
  );
};

const PlayerIdentityTags: React.FC<{
  player: PublicPlayer;
  isPlayerHost: boolean;
  isMe: boolean;
  isWinner: boolean;
  isWolfAlly: boolean;
}> = ({ player, isPlayerHost, isMe, isWinner, isWolfAlly }) => {
  const portraitUrl = getCharacterPortraitUrl(
    player.appearance?.characterSkin,
    player.appearance?.characterForm
  );
  const portraitBorderClass = !player.isAlive
    ? 'border-cyan-400/40 bg-[#070914] shadow-[0_0_12px_-3px_rgba(56,189,248,0.35)]'
    : isWolfAlly
      ? 'border-rose-500/85 ring-1 ring-rose-500/35 bg-[#090b18] shadow-[0_0_12px_-2px_rgba(244,63,94,0.55)]'
      : isPlayerHost || isWinner
        ? 'border-amber-400/85 ring-1 ring-amber-400/35 bg-[#090b18] shadow-[0_0_12px_-2px_rgba(251,191,36,0.55)]'
        : isMe
          ? 'border-violet-400/85 ring-1 ring-violet-400/35 bg-[#090b18] shadow-[0_0_12px_-2px_rgba(167,139,250,0.5)]'
          : 'border-emerald-400/70 bg-[#090b18] shadow-[0_0_10px_-3px_rgba(52,211,153,0.45)]';

  return (
    <div className="flex items-center gap-2.5 min-w-0">
      <div className="relative h-10 w-10 shrink-0">
        <div
          className={`relative h-full w-full overflow-hidden rounded-xl border-2 ${portraitBorderClass}`}
        >
          <img
            src={portraitUrl}
            alt={player.name}
            loading="lazy"
            decoding="async"
            className={`h-full w-full object-cover object-top ${
              player.isAlive ? '' : 'grayscale opacity-60 contrast-90'
            }`}
          />
          {!player.isAlive && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-cyan-950/75 via-violet-950/35 to-cyan-300/15"
            />
          )}
        </div>
        {!player.isAlive ? (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full border border-cyan-400/50 bg-[#060711] text-cyan-200"
          >
            <Skull className="h-2.5 w-2.5" />
          </span>
        ) : (
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#060711] ${
              isWolfAlly
                ? 'bg-rose-500'
                : isWinner
                  ? 'bg-amber-400'
                  : 'bg-emerald-400'
            }`}
          />
        )}
      </div>
      <div className="flex flex-wrap items-center gap-1.5 min-w-0">
        <span className="truncate font-semibold text-[#f1f5f9]">{player.name}</span>
        {isPlayerHost && (
          <span title="Chủ phòng" className="inline-flex items-center text-amber-400">
            <Crown className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
        )}
        {isMe && (
          <MysticBadge variant="amethyst" size="xs">
            Bạn
          </MysticBadge>
        )}
        {player.isBot && (
          <MysticBadge variant="slate" size="xs" icon={<Bot className="h-3 w-3" />}>
            BOT
          </MysticBadge>
        )}
        {player.isMayorRevealed && (
          <MysticBadge variant="gold" size="xs" icon={<Award className="h-3 w-3" />}>
            Thị Trưởng
          </MysticBadge>
        )}
      </div>
    </div>
  );
};

const PlayerStatusTags: React.FC<{
  isWinner: boolean;
  isAlive: boolean;
}> = ({ isWinner, isAlive }) => (
  <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
    {isWinner && (
      <MysticBadge variant="gold" size="xs" icon={<Trophy className="h-3 w-3" />}>
        Thắng
      </MysticBadge>
    )}
    {isAlive ? (
      <MysticBadge variant="emerald" size="xs" dot>
        Sống sót
      </MysticBadge>
    ) : (
      <MysticBadge
        variant="slate"
        size="xs"
        icon={<Skull className="h-3 w-3 text-rose-400" />}
      >
        Bị loại
      </MysticBadge>
    )}
  </div>
);

export const GameOverModal: React.FC<GameOverModalProps> = React.memo(
  function GameOverModal({
    room,
    privateState,
    myPlayerId,
    onPlayAgain,
    onLeaveRoom,
  }) {
    const titleId = useId();
    const reducedMotion = useReducedMotion();
    const { isActionPending } = useMysticApp();
    const isPlayAgainPending = isActionPending('playAgain');
    const isLeavePending = isActionPending('leaveRoom');

    const winnerTheme = getWinnerTheme(room.winner?.faction);
    const isHost = room.hostId === myPlayerId;
    const winnerIdSet = useMemo(
      () => new Set(room.winner?.winnerIds ?? []),
      [room.winner?.winnerIds]
    );
    const aliveCount = useMemo(
      () => room.players.filter((p) => p.isAlive).length,
      [room.players]
    );
    const didIWin = winnerIdSet.has(myPlayerId);

    return (
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: reducedMotion ? 0.05 : 0.26, ease: 'easeOut' }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-[#060711]/82 backdrop-blur-md p-2.5 sm:p-4"
      >
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, scale: 0.92, y: 18 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={
            reducedMotion
              ? { duration: 0.05 }
              : { type: 'spring', stiffness: 310, damping: 26, mass: 0.85 }
          }
          className={`mystic-card-foil relative w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden rounded-2xl border mystic-glass-strong text-[#f1f5f9] will-change-transform ${winnerTheme.borderGlowClass}`}
        >
          {/* Winning Team Banner with Victorious Ember Glow & Foil Trophy Frame */}
          <div
            className={`relative flex flex-col items-center justify-center overflow-hidden border-b bg-gradient-to-br px-4 py-4 sm:px-6 sm:py-5 text-center shrink-0 ${winnerTheme.headerGradientClass}`}
          >
            {/* Victorious Ember Radial Glow */}
            <div
              aria-hidden="true"
              style={{
                background: `radial-gradient(ellipse 75% 80% at 50% 10%, ${winnerTheme.emberPrimary}33 0%, ${winnerTheme.emberSecondary}1a 46%, transparent 74%)`,
              }}
              className="pointer-events-none absolute inset-0"
            />

            {/* Floating Victorious Ember Sparks (GPU-only transform + opacity) */}
            {!reducedMotion && (
              <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
                {VICTORIOUS_EMBERS.map((ember, idx) => (
                  <motion.span
                    key={`victory-ember-${idx}`}
                    initial={{ y: 90, opacity: 0, scale: 0.6 }}
                    animate={{
                      y: [-12, -88],
                      opacity: [0, 0.9, 0],
                      scale: [0.65, 1.15, 0.55],
                    }}
                    transition={{
                      duration: ember.duration,
                      delay: ember.delay,
                      repeat: Infinity,
                      ease: 'easeOut',
                    }}
                    style={{
                      left: ember.left,
                      bottom: '-8px',
                      width: `${ember.size}px`,
                      height: `${ember.size}px`,
                      backgroundColor:
                        idx % 2 === 0
                          ? winnerTheme.emberSecondary
                          : winnerTheme.emberPrimary,
                      boxShadow: `0 0 10px ${
                        idx % 2 === 0
                          ? winnerTheme.emberSecondary
                          : winnerTheme.emberPrimary
                      }`,
                    }}
                    className="absolute rounded-full will-change-transform"
                  />
                ))}
              </div>
            )}

            {/* Foil Trophy Frame */}
            <div className="relative z-10 mb-3 flex items-center justify-center">
              {!reducedMotion && (
                <motion.div
                  aria-hidden="true"
                  animate={{ rotate: 360 }}
                  transition={{ duration: 18, repeat: Infinity, ease: 'linear' }}
                  style={{
                    borderColor: `${winnerTheme.emberSecondary}55`,
                  }}
                  className="pointer-events-none absolute h-[74px] w-[74px] sm:h-[84px] sm:w-[84px] rounded-full border border-dashed will-change-transform"
                />
              )}
              <motion.div
                initial={reducedMotion ? false : { scale: 0.62, rotate: -10 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={
                  reducedMotion
                    ? { duration: 0.05 }
                    : { type: 'spring', stiffness: 300, damping: 18, delay: 0.1 }
                }
                style={{
                  boxShadow: `0 0 32px -4px ${winnerTheme.emberPrimary}99, inset 0 0 18px ${winnerTheme.emberSecondary}33`,
                }}
                className={`mystic-card-foil relative flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-2xl border-2 shadow-xl ${winnerTheme.iconBoxClass}`}
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-1 -left-1 h-2 w-2 rotate-45 bg-amber-300/90"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-1 -right-1 h-2 w-2 rotate-45 bg-amber-300/90"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-1 -left-1 h-2 w-2 rotate-45 bg-amber-300/90"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-1 -right-1 h-2 w-2 rotate-45 bg-amber-300/90"
                />
                {room.winner?.faction === 'WEREWOLF' ? (
                  <Skull className="h-7 w-7 sm:h-8 sm:w-8" aria-hidden="true" />
                ) : room.winner?.faction === 'LOVERS' ? (
                  <Heart className="h-7 w-7 sm:h-8 sm:w-8" aria-hidden="true" />
                ) : room.winner?.faction === 'NEUTRAL' ? (
                  <Sparkles className="h-7 w-7 sm:h-8 sm:w-8" aria-hidden="true" />
                ) : (
                  <Trophy className="h-7 w-7 sm:h-8 sm:w-8" aria-hidden="true" />
                )}
              </motion.div>
            </div>

            <div className="relative z-10 mb-1.5">
              <MysticBadge variant={didIWin ? 'gold' : 'slate'} size="xs">
                {didIWin ? 'Bạn thuộc phe chiến thắng' : 'Trận đấu đã hạ màn'}
              </MysticBadge>
            </div>

            <h2
              id={titleId}
              className={`relative z-10 font-mystic text-lg sm:text-2xl md:text-3xl font-extrabold tracking-wide leading-tight ${winnerTheme.titleTextClass}`}
            >
              {winnerTheme.bannerTitle}
            </h2>

            {room.winner?.reason && (
              <p className="relative z-10 mt-1.5 max-w-xl text-xs sm:text-sm leading-relaxed text-[#cbd5e1]">
                {room.winner.reason}
              </p>
            )}

            {/* Match Summary Pills */}
            <div className="relative z-10 mt-3 flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 text-xs">
              <MysticBadge variant="amethyst" size="sm">
                Ngày kết thúc:{' '}
                <span className="font-mono-code font-bold text-amber-300">
                  {room.dayNumber}
                </span>
              </MysticBadge>
              <MysticBadge variant="emerald" size="sm">
                Sống sót:{' '}
                <span className="font-mono-code font-bold">
                  {aliveCount}/{room.players.length}
                </span>
              </MysticBadge>
              {room.activeEvent && (
                <MysticBadge variant="gold" size="sm">
                  Sự kiện: {room.activeEvent.title}
                </MysticBadge>
              )}
            </div>
          </div>

          {/* Scrollable Body (max-h-[90vh] container ensures footer buttons stay reachable) */}
          <div className="flex-1 overflow-y-auto overscroll-contain p-3.5 sm:p-5">
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#cbd5e1]">
                Lộ diện toàn bộ vai trò ({room.players.length} người chơi)
              </h3>
            </div>

            {/* Mobile Card List (< sm) — Zero horizontal overflow on 390px */}
            <div className="space-y-2 sm:hidden">
              {room.players.map((p) => {
                const isMe = p.id === myPlayerId;
                const isPlayerHost = p.id === room.hostId;
                const isWinner = winnerIdSet.has(p.id);
                const roleInfo = p.revealedRole ? ROLE_INFO[p.revealedRole] : undefined;
                const isWolfAlly =
                  (!isMe && Boolean(privateState?.werewolfTeammateIds?.includes(p.id))) ||
                  roleInfo?.faction === 'WEREWOLF';
                return (
                  <MysticCard
                    key={p.id}
                    variant={isWinner ? 'elevated' : 'ghost'}
                    glow={isWinner ? 'gold' : false}
                    padding="sm"
                    className={!p.isAlive ? 'opacity-85' : undefined}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <PlayerIdentityTags
                        player={p}
                        isPlayerHost={isPlayerHost}
                        isMe={isMe}
                        isWinner={isWinner}
                        isWolfAlly={isWolfAlly}
                      />
                      <PlayerStatusTags isWinner={isWinner} isAlive={p.isAlive} />
                    </div>
                    <div className="mt-2 pt-2 border-t border-violet-500/15">
                      <PlayerRoleTags
                        player={p}
                        room={room}
                        privateState={privateState}
                        myPlayerId={myPlayerId}
                        isWinner={isWinner}
                      />
                    </div>
                  </MysticCard>
                );
              })}
            </div>

            {/* Desktop/Tablet Clean Role-Reveal Table (>= sm) */}
            <div className="hidden sm:block overflow-hidden rounded-xl border border-violet-500/25 bg-[#060711]/65">
              <table className="w-full border-collapse text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-violet-500/20 bg-[#13162b]/80 text-[11px] uppercase tracking-wider text-[#cbd5e1]">
                    <th className="px-4 py-3 font-semibold">Người chơi</th>
                    <th className="px-4 py-3 font-semibold">Vai trò</th>
                    <th className="px-4 py-3 text-right font-semibold">Kết quả</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-violet-500/15">
                  {room.players.map((p) => {
                    const isMe = p.id === myPlayerId;
                    const isPlayerHost = p.id === room.hostId;
                    const roleInfo = p.revealedRole ? ROLE_INFO[p.revealedRole] : undefined;
                    const isWinner = winnerIdSet.has(p.id);
                    const isNeutralRole = roleInfo?.faction === 'NEUTRAL';
                    const isWolfAlly =
                      (!isMe &&
                        Boolean(privateState?.werewolfTeammateIds?.includes(p.id))) ||
                      roleInfo?.faction === 'WEREWOLF';

                    return (
                      <tr
                        key={p.id}
                        className={`transition-colors ${
                          isWinner
                            ? 'bg-amber-500/10'
                            : isNeutralRole
                              ? 'bg-violet-950/20'
                              : isMe
                                ? 'bg-violet-500/10'
                                : 'hover:bg-[#13162b]/55'
                        } ${!p.isAlive ? 'opacity-85' : ''}`}
                      >
                        <td className="px-4 py-3">
                          <PlayerIdentityTags
                            player={p}
                            isPlayerHost={isPlayerHost}
                            isMe={isMe}
                            isWinner={isWinner}
                            isWolfAlly={isWolfAlly}
                          />
                        </td>
                        <td className="px-4 py-3">
                          <PlayerRoleTags
                            player={p}
                            room={room}
                            privateState={privateState}
                            myPlayerId={myPlayerId}
                            isWinner={isWinner}
                          />
                        </td>
                        <td className="px-4 py-3 text-right">
                          <PlayerStatusTags isWinner={isWinner} isAlive={p.isAlive} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Sticky Footer Actions */}
          <div className="flex flex-col-reverse sm:flex-row items-center justify-between gap-2.5 border-t border-violet-500/20 bg-[#060711]/75 px-4 py-3.5 sm:px-5 shrink-0 pb-safe sm:pb-3.5">
            <MysticButton
              variant="secondary"
              size="md"
              onClick={onLeaveRoom}
              loading={isLeavePending}
              disabled={isPlayAgainPending}
              icon={<LogOut className="h-4 w-4" />}
              className="w-full sm:w-auto min-h-[44px]"
            >
              Rời Phòng
            </MysticButton>

            {isHost ? (
              <MysticButton
                variant={
                  room.winner?.faction === 'VILLAGER'
                    ? 'emerald'
                    : room.winner?.faction === 'WEREWOLF'
                      ? 'danger'
                      : 'primary'
                }
                size="md"
                onClick={onPlayAgain}
                loading={isPlayAgainPending}
                disabled={isLeavePending}
                icon={<RotateCcw className="h-4 w-4" />}
                className="w-full sm:w-auto min-h-[44px]"
              >
                Chơi Lại
              </MysticButton>
            ) : (
              <p className="text-center sm:text-right text-xs sm:text-sm italic text-[#cbd5e1]">
                Đang chờ chủ phòng bắt đầu ván mới...
              </p>
            )}
          </div>
        </motion.div>
      </motion.div>
    );
  }
);

export default GameOverModal;
