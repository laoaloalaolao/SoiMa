import React, { useId } from 'react';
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
import type { PrivatePlayerState, RoomState } from '../../types/game';
import { ROLE_INFO } from '../../config/constants';
import { renderRoleIconByKey } from './RoleCardReveal';

export interface GameOverModalProps {
  room: RoomState;
  privateState?: PrivatePlayerState | null;
  myPlayerId: string;
  onPlayAgain: () => void;
  onLeaveRoom: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  room,
  privateState,
  myPlayerId,
  onPlayAgain,
  onLeaveRoom,
}) => {
  const titleId = useId();
  const isVillagersWin = room.winner?.faction === 'VILLAGER';
  const isWerewolvesWin = room.winner?.faction === 'WEREWOLF';
  const isLoversWin = room.winner?.faction === 'LOVERS';
  const isNeutralWin = room.winner?.faction === 'NEUTRAL';
  const isHost = room.hostId === myPlayerId;
  const winnerIdSet = new Set(room.winner?.winnerIds ?? []);
  const aliveCount = room.players.filter((p) => p.isAlive).length;

  const bannerTitle = isVillagersWin
    ? 'PHE DÂN LÀNG CHIẾN THẮNG!'
    : isWerewolvesWin
      ? 'PHE MA SÓI CHIẾN THẮNG!'
      : isLoversWin
        ? 'CẶP ĐÔI CHIẾN THẮNG!'
        : isNeutralWin
          ? 'PHE THỨ 3 CHIẾN THẮNG!'
          : 'TRẬN ĐẤU KẾT THÚC!';

  const modalBorderClass = isVillagersWin
    ? 'border-emerald-500/45 shadow-emerald-950/60'
    : isWerewolvesWin
      ? 'border-rose-500/45 shadow-rose-950/60'
      : isLoversWin
        ? 'border-pink-500/45 shadow-pink-950/60'
        : isNeutralWin
          ? 'border-amber-400/50 shadow-amber-950/60'
          : 'border-slate-700/70 shadow-slate-950/60';

  const headerGradientClass = isVillagersWin
    ? 'from-emerald-950/95 via-emerald-900/60 to-amber-950/40 border-emerald-500/35'
    : isWerewolvesWin
      ? 'from-rose-950/95 via-red-950/75 to-slate-900/85 border-rose-500/35'
      : isLoversWin
        ? 'from-pink-950/95 via-rose-950/70 to-slate-900/85 border-pink-500/35'
        : isNeutralWin
          ? 'from-amber-950/95 via-orange-950/70 to-slate-900/85 border-amber-400/35'
          : 'from-slate-900 via-slate-800/80 to-slate-900 border-slate-700/50';

  const bannerTitleClass = isVillagersWin
    ? 'bg-gradient-to-r from-emerald-300 via-amber-200 to-amber-400 bg-clip-text text-transparent'
    : isWerewolvesWin
      ? 'bg-gradient-to-r from-rose-300 via-red-400 to-rose-500 bg-clip-text text-transparent'
      : isLoversWin
        ? 'bg-gradient-to-r from-pink-300 via-rose-300 to-amber-200 bg-clip-text text-transparent'
        : isNeutralWin
          ? 'bg-gradient-to-r from-amber-200 via-orange-300 to-fuchsia-300 bg-clip-text text-transparent'
          : 'text-slate-100';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#070A14]/85 backdrop-blur-md p-3 sm:p-4"
    >
      <div
        className={`w-full max-w-3xl max-h-[92dvh] flex flex-col overflow-hidden rounded-2xl border bg-slate-900/95 shadow-2xl ${modalBorderClass}`}
      >
        {/* Header Banner */}
        <div
          className={`relative flex flex-col items-center justify-center border-b bg-gradient-to-br px-5 py-6 text-center ${headerGradientClass}`}
        >
          <div
            className={`mb-3 flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-2xl border shadow-lg ${
              isVillagersWin
                ? 'border-amber-400/50 bg-gradient-to-br from-emerald-500/20 to-amber-500/30 text-amber-300'
                : isWerewolvesWin
                  ? 'border-rose-400/50 bg-rose-500/20 text-rose-300'
                  : isLoversWin
                    ? 'border-pink-400/50 bg-pink-500/20 text-pink-300'
                    : isNeutralWin
                      ? 'border-amber-400/50 bg-amber-500/20 text-amber-300'
                      : 'border-slate-500/40 bg-slate-700/40 text-slate-200'
            }`}
          >
            {isWerewolvesWin ? (
              <Skull className="h-8 w-8" aria-hidden="true" />
            ) : isLoversWin ? (
              <Heart className="h-8 w-8" aria-hidden="true" />
            ) : isNeutralWin ? (
              <Sparkles className="h-8 w-8" aria-hidden="true" />
            ) : (
              <Trophy className="h-8 w-8" aria-hidden="true" />
            )}
          </div>

          <h2 id={titleId} className={`text-xl sm:text-3xl font-extrabold tracking-wide ${bannerTitleClass}`}>
            {bannerTitle}
          </h2>

          {room.winner?.reason && (
            <p className="mt-2 max-w-xl text-xs sm:text-sm leading-relaxed text-slate-200">
              {room.winner.reason}
            </p>
          )}

          {/* Match Summary Pills */}
          <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2 text-xs">
            <span className="rounded-full border border-white/15 bg-slate-950/70 px-3 py-1 font-mono text-slate-200">
              Ngày kết thúc: <strong className="text-amber-300">{room.dayNumber}</strong>
            </span>
            <span className="rounded-full border border-white/15 bg-slate-950/70 px-3 py-1 font-mono text-slate-200">
              Sống sót: <strong className="text-emerald-300">{aliveCount}/{room.players.length}</strong>
            </span>
            {room.activeEvent && (
              <span className="rounded-full border border-indigo-400/35 bg-indigo-950/60 px-3 py-1 text-indigo-200">
                Sự kiện cuối: <strong>{room.activeEvent.title}</strong>
              </span>
            )}
          </div>
        </div>

        {/* Scrollable Player Summary Table */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              Lộ diện toàn bộ vai trò ({room.players.length} người chơi)
            </h3>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-800/90 bg-slate-950/65">
            <table className="w-full border-collapse text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-800/90 bg-slate-900/80 text-[11px] uppercase tracking-wider text-slate-300">
                  <th className="px-3 sm:px-4 py-3 font-semibold">Người chơi</th>
                  <th className="px-3 sm:px-4 py-3 font-semibold">Vai trò</th>
                  <th className="px-3 sm:px-4 py-3 text-right font-semibold">Kết quả</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {room.players.map((p) => {
                  const isMe = p.id === myPlayerId;
                  const isPlayerHost = p.id === room.hostId;
                  const roleInfo = p.revealedRole ? ROLE_INFO[p.revealedRole] : undefined;
                  const isWinner = winnerIdSet.has(p.id);
                  const isNeutralRole = roleInfo?.faction === 'NEUTRAL';
                  const shirtColor = p.appearance?.shirtColor ?? '#64748b';
                  const isMyTurnedWolf = isMe && Boolean(privateState?.turnedWerewolf);
                  const isMyCharmed = isMe && Boolean(privateState?.isCharmed);
                  const isMyElderWithLives =
                    isMe && p.revealedRole === 'ELDER' && typeof privateState?.elderLives === 'number';
                  const isDousedByMe = Boolean(
                    privateState?.dousedPlayerIds?.includes(p.id)
                  );
                  const isCharmedPeer = Boolean(
                    privateState?.charmedPeerIds?.includes(p.id)
                  );

                  return (
                    <tr
                      key={p.id}
                      className={`transition-colors ${
                        isWinner
                          ? 'bg-amber-500/10'
                          : isNeutralRole
                            ? 'bg-fuchsia-950/15'
                            : isMe
                              ? 'bg-slate-800/50'
                              : 'hover:bg-slate-900/55'
                      } ${!p.isAlive ? 'opacity-85' : ''}`}
                    >
                      {/* Player Swatch & Name */}
                      <td className="px-3 sm:px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <span
                            className="h-7 w-7 shrink-0 rounded-full border-2 border-white/25 shadow-inner"
                            style={{ backgroundColor: shirtColor }}
                            aria-hidden="true"
                          />
                          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                            <span className="truncate font-semibold text-slate-100">
                              {p.name}
                            </span>
                            {isPlayerHost && (
                              <span
                                title="Chủ phòng"
                                className="inline-flex items-center text-amber-400"
                              >
                                <Crown className="h-3.5 w-3.5" aria-hidden="true" />
                              </span>
                            )}
                            {isMe && (
                              <span className="rounded-md border border-sky-400/40 bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-bold text-sky-200">
                                Bạn
                              </span>
                            )}
                            {p.isBot && (
                              <span className="inline-flex items-center gap-0.5 rounded-md border border-cyan-400/35 bg-cyan-500/15 px-1.5 py-0.5 text-[10px] font-bold text-cyan-200">
                                <Bot className="h-3 w-3" aria-hidden="true" />
                                BOT
                              </span>
                            )}
                            {p.isMayorRevealed && (
                              <span className="inline-flex items-center gap-0.5 rounded-md border border-amber-400/40 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-200">
                                <Award className="h-3 w-3" aria-hidden="true" />
                                Thị Trưởng
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Revealed Role Badge + Status Modifiers */}
                      <td className="px-3 sm:px-4 py-3">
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
                            <span className="inline-flex items-center rounded-full border border-slate-700 bg-slate-800/70 px-2.5 py-0.5 text-xs font-medium text-slate-300">
                              Ẩn danh
                            </span>
                          )}

                          {isNeutralRole && (
                            <span className="rounded-md border border-amber-400/35 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-200">
                              Phe Thứ 3
                            </span>
                          )}
                          {isMyTurnedWolf && (
                            <span className="inline-flex items-center gap-0.5 rounded-md border border-red-400/40 bg-red-500/15 px-1.5 py-0.5 text-[10px] font-bold text-red-200">
                              <Flame className="h-3 w-3" aria-hidden="true" />
                              Hóa Sói
                            </span>
                          )}
                          {(isMyCharmed || isCharmedPeer) && (
                            <span className="inline-flex items-center gap-0.5 rounded-md border border-fuchsia-400/40 bg-fuchsia-500/15 px-1.5 py-0.5 text-[10px] font-bold text-fuchsia-200">
                              <Music className="h-3 w-3" aria-hidden="true" />
                              Bị mê hoặc
                            </span>
                          )}
                          {isDousedByMe && (
                            <span className="inline-flex items-center gap-0.5 rounded-md border border-orange-400/40 bg-orange-500/15 px-1.5 py-0.5 text-[10px] font-bold text-orange-200">
                              <Droplets className="h-3 w-3" aria-hidden="true" />
                              Tẩm xăng
                            </span>
                          )}
                          {isMyElderWithLives && (
                            <span className="rounded-md border border-yellow-400/35 bg-yellow-500/15 px-1.5 py-0.5 text-[10px] font-mono text-yellow-200">
                              Già Làng {privateState?.elderLives}/2
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Status & Winner Badge */}
                      <td className="px-3 sm:px-4 py-3 text-right">
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          {isWinner && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/50 bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-bold text-amber-200">
                              <Trophy className="h-3 w-3" aria-hidden="true" />
                              Thắng
                            </span>
                          )}
                          {p.isAlive ? (
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-200">
                              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
                              Sống sót
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-700/80 bg-slate-800/80 px-2.5 py-0.5 text-[11px] font-medium text-slate-300">
                              <Skull className="h-3.5 w-3.5 text-rose-400" aria-hidden="true" />
                              Bị loại
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-col-reverse sm:flex-row items-center justify-between gap-3 border-t border-slate-800/90 bg-slate-950/75 px-5 py-4">
          <button
            type="button"
            onClick={onLeaveRoom}
            className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800/85 px-5 py-2.5 text-sm font-semibold text-slate-100 transition hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>Rời phòng</span>
          </button>

          {isHost ? (
            <button
              type="button"
              onClick={onPlayAgain}
              className={`w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl px-6 py-2.5 text-sm font-bold text-white shadow-lg transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                isVillagersWin
                  ? 'bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400'
                  : isWerewolvesWin
                    ? 'bg-gradient-to-r from-rose-600 to-red-500 hover:from-rose-500 hover:to-red-400'
                    : 'bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 hover:brightness-110'
              }`}
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Chơi ván mới</span>
            </button>
          ) : (
            <p className="text-center sm:text-right text-sm italic text-slate-300">
              Đang chờ chủ phòng bắt đầu ván mới...
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

export default GameOverModal;
