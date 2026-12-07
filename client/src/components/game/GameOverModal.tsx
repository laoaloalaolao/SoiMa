import React, { useMemo, useState } from 'react';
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
  Scale,
  Skull,
  Sparkles,
  Trophy,
} from 'lucide-react';
import type {
  PrivatePlayerState,
  PublicPlayer,
  RoomState,
  WinnerFaction,
} from '../../types/game';
import { getCharacterPortraitUrl } from '../../config/animeArt';
import { ROLE_INFO } from '../../config/constants';
import { useGameApp } from '../../stores/gameAppContext';
import {
  GameBadge,
  GameButton,
  GameModal,
  GamePanel,
  IconMedallion,
  type GameBadgeVariant,
} from '../ui';
import { renderRoleIconByKey } from './RoleCardReveal';

export interface GameOverModalProps {
  room: RoomState;
  privateState?: PrivatePlayerState | null;
  myPlayerId: string;
  onPlayAgain: () => void;
  onLeaveRoom: () => void;
}

function getWinnerMeta(faction?: WinnerFaction): {
  title: string;
  panelVariant: 'jade' | 'vermilion' | 'gilded' | 'paper';
  badgeVariant: GameBadgeVariant;
} {
  switch (faction) {
    case 'VILLAGER':
      return {
        title: 'Phe Dân Làng Chiến Thắng!',
        panelVariant: 'jade',
        badgeVariant: 'jade',
      };
    case 'WEREWOLF':
      return {
        title: 'Phe Ma Sói Chiến Thắng!',
        panelVariant: 'vermilion',
        badgeVariant: 'vermilion',
      };
    case 'LOVERS':
      return {
        title: 'Cặp Đôi Chiến Thắng!',
        panelVariant: 'vermilion',
        badgeVariant: 'vermilion',
      };
    case 'NEUTRAL':
      return {
        title: 'Phe Thứ 3 Chiến Thắng!',
        panelVariant: 'gilded',
        badgeVariant: 'gold',
      };
    case 'DRAW':
      return {
        title: 'Trận Đấu HÒA!',
        panelVariant: 'paper',
        badgeVariant: 'gold',
      };
    default:
      return {
        title: 'Trận Đấu Kết Thúc!',
        panelVariant: 'paper',
        badgeVariant: 'gold',
      };
  }
}

const PlayerRowTags: React.FC<{
  player: PublicPlayer;
  privateState?: PrivatePlayerState | null;
  myPlayerId: string;
}> = ({ player, privateState, myPlayerId }) => {
  const isMe = player.id === myPlayerId;
  const roleInfo = player.revealedRole ? ROLE_INFO[player.revealedRole] : undefined;
  const isNeutralRole = roleInfo?.faction === 'NEUTRAL';
  const isMyTurnedWolf = isMe && Boolean(privateState?.turnedWerewolf);
  const isMyCharmed = isMe && Boolean(privateState?.isCharmed);
  const isMyElderWithLives =
    isMe && player.revealedRole === 'ELDER' && typeof privateState?.elderLives === 'number';
  const isDousedByMe = Boolean(privateState?.dousedPlayerIds?.includes(player.id));
  const isCharmedPeer = Boolean(privateState?.charmedPeerIds?.includes(player.id));

  const roleBadgeVariant: GameBadgeVariant =
    roleInfo?.faction === 'WEREWOLF'
      ? 'vermilion'
      : roleInfo?.faction === 'VILLAGER'
        ? 'jade'
        : 'gold';

  return (
    <div className="flex flex-wrap items-center gap-1">
      {roleInfo ? (
        <GameBadge
          variant={roleBadgeVariant}
          size="sm"
          icon={renderRoleIconByKey(roleInfo.iconKey, 'h-3 w-3')}
        >
          {roleInfo.name}
        </GameBadge>
      ) : (
        <GameBadge variant="paper" size="sm">
          Ẩn danh
        </GameBadge>
      )}
      {isNeutralRole && (
        <GameBadge variant="gold" size="sm">
          Phe 3
        </GameBadge>
      )}
      {isMyTurnedWolf && (
        <GameBadge variant="vermilion" size="sm" icon={<Flame className="h-3 w-3" />}>
          Hóa Sói
        </GameBadge>
      )}
      {(isMyCharmed || isCharmedPeer) && (
        <GameBadge variant="sky" size="sm" icon={<Music className="h-3 w-3" />}>
          Mê hoặc
        </GameBadge>
      )}
      {isDousedByMe && (
        <GameBadge variant="gold" size="sm" icon={<Droplets className="h-3 w-3" />}>
          Tẩm xăng
        </GameBadge>
      )}
      {isMyElderWithLives && (
        <GameBadge variant="jade" size="sm">
          Già Làng {privateState?.elderLives}/2
        </GameBadge>
      )}
    </div>
  );
};

export const GameOverModal: React.FC<GameOverModalProps> = React.memo(
  function GameOverModal({
    room,
    privateState,
    myPlayerId,
    onPlayAgain,
    onLeaveRoom,
  }) {
    const { isActionPending, isMobileLandscape = false } = useGameApp() as ReturnType<
      typeof useGameApp
    > & {
      isMobileLandscape?: boolean;
    };
    const isPlayAgainPending = isActionPending('playAgain');
    const isLeavePending = isActionPending('leaveRoom');
    const [minimized, setMinimized] = useState(false);

    const winnerMeta = getWinnerMeta(room.winner?.faction);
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

    const headerIcon =
      room.winner?.faction === 'WEREWOLF' ? (
        <Skull className="h-5 w-5" />
      ) : room.winner?.faction === 'LOVERS' ? (
        <Heart className="h-5 w-5" />
      ) : room.winner?.faction === 'NEUTRAL' ? (
        <Sparkles className="h-5 w-5" />
      ) : room.winner?.faction === 'DRAW' ? (
        <Scale className="h-5 w-5" />
      ) : (
        <Trophy className="h-5 w-5" />
      );

    if (minimized) {
      return (
        <div className="fixed inset-x-3 bottom-2 z-40 flex justify-center pointer-events-none pb-safe px-safe">
          <GamePanel
            variant={winnerMeta.panelVariant}
            padding="sm"
            ornate
            className="pointer-events-auto flex flex-wrap items-center justify-center gap-2.5 px-4 py-2 animate-panel-in"
          >
            <GameBadge variant={winnerMeta.badgeVariant} size="md" icon={headerIcon}>
              {winnerMeta.title}
            </GameBadge>
            <GameButton
              variant="gold"
              size="sm"
              onClick={() => setMinimized(false)}
              leftIcon={<Trophy className="h-3.5 w-3.5" />}
            >
              Xem bảng kết quả
            </GameButton>
            {isHost && (
              <GameButton
                variant="jade"
                size="sm"
                onClick={onPlayAgain}
                loading={isPlayAgainPending}
                disabled={isLeavePending}
                leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
              >
                Chơi Lại
              </GameButton>
            )}
            <GameButton
              variant="lacquer"
              size="sm"
              onClick={onLeaveRoom}
              loading={isLeavePending}
              disabled={isPlayAgainPending}
              leftIcon={<LogOut className="h-3.5 w-3.5" />}
            >
              Rời Phòng
            </GameButton>
          </GamePanel>
        </div>
      );
    }

    return (
      <GameModal
        open
        onClose={() => setMinimized(true)}
        title={winnerMeta.title}
        icon={headerIcon}
        size="xl"
        className="max-w-3xl"
        closeOnBackdrop={false}
        footer={
          <div className="flex flex-col-reverse sm:flex-row w-full items-center justify-between gap-2.5">
            <GameButton
              variant="lacquer"
              size="md"
              onClick={onLeaveRoom}
              loading={isLeavePending}
              disabled={isPlayAgainPending}
              leftIcon={<LogOut className="h-4 w-4" />}
              className="w-full sm:w-auto"
            >
              Rời Phòng
            </GameButton>

            {isHost ? (
              <GameButton
                variant={
                  room.winner?.faction === 'VILLAGER'
                    ? 'jade'
                    : room.winner?.faction === 'WEREWOLF'
                      ? 'vermilion'
                      : 'gold'
                }
                size="md"
                onClick={onPlayAgain}
                loading={isPlayAgainPending}
                disabled={isLeavePending}
                leftIcon={<RotateCcw className="h-4 w-4" />}
                className="w-full sm:w-auto"
              >
                Chơi Lại
              </GameButton>
            ) : (
              <p className="text-xs font-bold text-[var(--ink-secondary)]">
                Đang chờ chủ phòng bắt đầu ván mới...
              </p>
            )}
          </div>
        }
      >
        <div className="space-y-4">
          {/* Winner Summary Banner */}
          <GamePanel
            variant={winnerMeta.panelVariant}
            padding={isMobileLandscape ? 'sm' : 'md'}
            ornate
            className="text-center"
          >
            <div className="flex flex-col items-center gap-1.5 sm:gap-2">
              <IconMedallion
                variant={
                  winnerMeta.badgeVariant === 'vermilion'
                    ? 'vermilion'
                    : winnerMeta.badgeVariant === 'jade'
                      ? 'jade'
                      : 'gold'
                }
                size={isMobileLandscape ? 'md' : 'lg'}
              >
                {headerIcon}
              </IconMedallion>

              <GameBadge variant={didIWin ? 'gold' : 'paper'} size="md">
                {room.winner?.faction === 'DRAW'
                  ? 'Kết quả Hòa — Không phe nào thắng'
                  : didIWin
                    ? 'Bạn thuộc phe chiến thắng'
                    : 'Trận đấu đã kết thúc'}
              </GameBadge>

              {room.winner?.reason && (
                <p className="max-w-xl text-xs sm:text-sm font-bold text-[var(--ink-primary)]">
                  {room.winner.reason}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <GameBadge variant="paper" size="sm">
                  Ngày: <span className="font-mono-code tabular-nums">{room.dayNumber}</span>
                </GameBadge>
                <GameBadge variant="jade" size="sm">
                  Sống sót:{' '}
                  <span className="font-mono-code tabular-nums">
                    {aliveCount}/{room.players.length}
                  </span>
                </GameBadge>
                {room.activeEvent && (
                  <GameBadge variant="gold" size="sm">
                    Sự kiện: {room.activeEvent.title}
                  </GameBadge>
                )}
              </div>
            </div>
          </GamePanel>

          {/* Player Roles Reveal List */}
          <div className="space-y-2">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[var(--ink-secondary)]">
              Lộ diện vai trò ({room.players.length})
            </h3>

            <div className="space-y-2">
              {room.players.map((p) => {
                const isMe = p.id === myPlayerId;
                const isPlayerHost = p.id === room.hostId;
                const isWinner = winnerIdSet.has(p.id);
                const portraitUrl = getCharacterPortraitUrl(
                  p.appearance?.characterSkin,
                  p.appearance?.characterForm
                );

                return (
                  <div
                    key={p.id}
                    className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-xl border-2 px-3 py-2.5 ${
                      isWinner
                        ? 'border-[var(--border-gold)] bg-[var(--paper-gold-tint)] shadow-paper-xs'
                        : 'border-[var(--border-ink)] bg-[var(--paper-ivory)]'
                    } ${!p.isAlive ? 'opacity-85' : ''}`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-lg border-2 border-[var(--border-ink)] bg-[var(--bg-lacquer-surface)]">
                        <img
                          src={portraitUrl}
                          alt={p.name}
                          loading="lazy"
                          className={`h-full w-full object-cover object-[50%_20%] ${
                            p.isAlive ? '' : 'grayscale opacity-60'
                          }`}
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate text-sm font-extrabold text-[var(--ink-primary)]">
                            {p.name}
                          </span>
                          {isPlayerHost && (
                            <Crown className="h-3.5 w-3.5 text-[var(--gold-text)]" aria-hidden="true" />
                          )}
                          {isMe && (
                            <GameBadge variant="jade" size="sm">
                              Bạn
                            </GameBadge>
                          )}
                          {p.isBot && (
                            <GameBadge variant="paper" size="sm" icon={<Bot className="h-3 w-3" />}>
                              BOT
                            </GameBadge>
                          )}
                          {p.isMayorRevealed && (
                            <GameBadge variant="gold" size="sm" icon={<Award className="h-3 w-3" />}>
                              Thị Trưởng
                            </GameBadge>
                          )}
                        </div>
                        <div className="mt-1">
                          <PlayerRowTags
                            player={p}
                            privateState={privateState}
                            myPlayerId={myPlayerId}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center justify-end gap-1.5">
                      {isWinner && (
                        <GameBadge variant="gold" size="sm" icon={<Trophy className="h-3 w-3" />}>
                          Thắng
                        </GameBadge>
                      )}
                      {p.isAlive ? (
                        <GameBadge variant="jade" size="sm">
                          Sống sót
                        </GameBadge>
                      ) : (
                        <GameBadge variant="vermilion" size="sm" icon={<Skull className="h-3 w-3" />}>
                          Bị loại
                        </GameBadge>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </GameModal>
    );
  }
);

export default GameOverModal;
