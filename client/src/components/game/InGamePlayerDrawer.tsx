import React, { useMemo } from 'react';
import {
  Award,
  Bot,
  Check,
  Crosshair,
  Crown,
  Droplets,
  Ghost,
  Heart,
  Music,
  Skull,
  Users,
  VolumeX,
  ZoomIn,
} from 'lucide-react';
import type { PrivatePlayerState, PublicPlayer, RoomState } from '../../types/game';
import { getCharacterPortraitUrl } from '../../config/animeArt';
import { ROLE_INFO } from '../../config/constants';
import { MysticBadge, MysticButton, MysticDrawer } from '../ui/MysticPrimitives';

export interface InGamePlayerDrawerProps {
  open: boolean;
  onClose: () => void;
  room: RoomState;
  privateState: PrivatePlayerState | null;
  myPlayerId: string;
  selectedTargetIds: string[];
  canPickTarget: boolean;
  disabledTargetIds?: string[];
  maxTargetCount?: number;
  onSelectTarget: (targetId: string) => void;
  focusedPlayerId?: string | null;
  onFocusPlayer?: (playerId: string | null) => void;
}

export const InGamePlayerDrawer: React.FC<InGamePlayerDrawerProps> = React.memo(
  function InGamePlayerDrawer({
    open,
    onClose,
    room,
    privateState,
    myPlayerId,
    selectedTargetIds,
    canPickTarget,
    disabledTargetIds,
    maxTargetCount = 1,
    onSelectTarget,
    focusedPlayerId = null,
    onFocusPlayer,
  }) {
    const disabledSet = useMemo(
      () => new Set(disabledTargetIds ?? []),
      [disabledTargetIds]
    );

    const werewolfTeammateSet = useMemo(
      () => new Set(privateState?.werewolfTeammateIds ?? []),
      [privateState?.werewolfTeammateIds]
    );

    const dousedSet = useMemo(
      () =>
        new Set(
          privateState?.nightPrompt?.dousedPlayerIds ??
            privateState?.dousedPlayerIds ??
            []
        ),
      [privateState?.nightPrompt?.dousedPlayerIds, privateState?.dousedPlayerIds]
    );

    const charmedSet = useMemo(
      () =>
        new Set(
          privateState?.nightPrompt?.charmedPlayerIds ??
            privateState?.charmedPeerIds ??
            []
        ),
      [privateState?.nightPrompt?.charmedPlayerIds, privateState?.charmedPeerIds]
    );

    const playerNameMap = useMemo(() => {
      const map = new Map<string, string>();
      for (const p of room.players) {
        map.set(p.id, p.name);
      }
      return map;
    }, [room.players]);

    const livingPlayers = useMemo(
      () => room.players.filter((p) => p.isAlive),
      [room.players]
    );

    const deadPlayers = useMemo(
      () => room.players.filter((p) => !p.isAlive),
      [room.players]
    );

    const werewolfTeammates = useMemo(
      () =>
        room.players.filter(
          (p) => p.id !== myPlayerId && werewolfTeammateSet.has(p.id)
        ),
      [room.players, myPlayerId, werewolfTeammateSet]
    );

    const isAnonLive =
      Boolean(room.settings?.rules?.anonymousVoting) && room.phase === 'DAY_VOTING';

    const isMediumPhase = room.phase === 'NIGHT_MEDIUM';
    const isWitchPoisonAllowed = Boolean(
      privateState?.witchPotions?.hasPoison &&
        !privateState?.nightPrompt?.noFirstNightKillActive
    );

    const canSelectPlayer = (p: PublicPlayer): boolean => {
      if (!canPickTarget) return false;
      if (disabledSet.has(p.id)) return false;

      if (room.phase === 'NIGHT_ALPHA_WOLF') return false;
      if (room.phase === 'NIGHT_WITCH' && !isWitchPoisonAllowed) return false;

      if (isMediumPhase) {
        return !p.isAlive;
      }

      if (!p.isAlive) return false;

      if (
        (room.phase === 'DAY_VOTING' ||
          room.phase === 'HUNTER_SHOT' ||
          room.phase === 'NIGHT_SEER' ||
          room.phase === 'NIGHT_DETECTIVE' ||
          room.phase === 'NIGHT_SERIAL_KILLER' ||
          room.phase === 'NIGHT_WHITE_WOLF' ||
          room.phase === 'NIGHT_WITCH') &&
        p.id === myPlayerId
      ) {
        return false;
      }

      if (room.phase === 'NIGHT_ARSONIST' && (p.id === myPlayerId || dousedSet.has(p.id))) {
        return false;
      }

      if (room.phase === 'NIGHT_PIPER' && (p.id === myPlayerId || charmedSet.has(p.id))) {
        return false;
      }

      return true;
    };

    const handlePickFromDrawer = (playerId: string) => {
      const alreadySelected = selectedTargetIds.includes(playerId);
      onSelectTarget(playerId);

      if (alreadySelected) return;

      if (maxTargetCount <= 1) {
        onClose();
      } else if (selectedTargetIds.length + 1 >= maxTargetCount) {
        onClose();
      }
    };

    const subtitle = isAnonLive
      ? `${livingPlayers.length}/${room.players.length} sống · Bỏ phiếu kín`
      : canPickTarget
        ? `${livingPlayers.length}/${room.players.length} sống · Chạm Chọn để nhắm mục tiêu`
        : `${livingPlayers.length}/${room.players.length} người còn sống`;

    const renderPlayerRow = (p: PublicPlayer) => {
      const isMe = p.id === myPlayerId;
      const isSelected = selectedTargetIds.includes(p.id);
      const selectOrder = isSelected ? selectedTargetIds.indexOf(p.id) + 1 : 0;
      const selectable = canSelectPlayer(p);
      const votesCount = p.votesReceived ?? 0;
      const isWolfTeammate = !isMe && werewolfTeammateSet.has(p.id);
      const isLover = privateState?.loverId === p.id;
      const isMayor = Boolean(p.isMayorRevealed || room.revealedMayorId === p.id);
      const isDoused = dousedSet.has(p.id);
      const isCharmed = charmedSet.has(p.id);
      const isFocused = focusedPlayerId === p.id;
      const revealedRoleMeta = p.revealedRole ? ROLE_INFO[p.revealedRole] : null;
      const portraitUrl = getCharacterPortraitUrl(
        p.appearance?.characterSkin,
        p.appearance?.characterForm
      );
      const portraitBorderClass = !p.isAlive
        ? 'border-cyan-400/35 bg-[#070914] shadow-[0_0_12px_-3px_rgba(56,189,248,0.35)]'
        : isWolfTeammate
          ? 'border-rose-500/90 ring-1 ring-rose-500/40 bg-[#090b18] shadow-[0_0_14px_-2px_rgba(244,63,94,0.65)]'
          : p.isHost
            ? 'border-amber-400/85 ring-1 ring-amber-400/35 bg-[#090b18] shadow-[0_0_12px_-2px_rgba(251,191,36,0.55)]'
            : isMe
              ? 'border-violet-400/85 ring-1 ring-violet-400/35 bg-[#090b18] shadow-[0_0_12px_-2px_rgba(167,139,250,0.5)]'
              : 'border-emerald-400/70 bg-[#090b18] shadow-[0_0_10px_-3px_rgba(52,211,153,0.45)]';

      return (
        <div
          key={p.id}
          className={`flex items-center justify-between gap-2.5 rounded-xl border px-3 py-2.5 transition-[background-color,border-color,opacity] duration-150 ${
            isSelected
              ? 'border-amber-400/75 bg-amber-500/15 shadow-[0_0_16px_-6px_rgba(245,158,11,0.45)]'
              : !p.isAlive
                ? 'border-violet-500/15 bg-[#060711]/55 opacity-75'
                : 'border-violet-500/20 bg-[#13162b]/80 hover:border-violet-400/40'
          }`}
        >
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            {/* Framed Anime Character Portrait + Alive/Dead/Host/Wolf-Ally Accents */}
            <div className="relative h-10 w-10 shrink-0">
              <div
                className={`relative h-full w-full overflow-hidden rounded-xl border-2 ${portraitBorderClass}`}
              >
                <img
                  src={portraitUrl}
                  alt={p.name}
                  loading="lazy"
                  decoding="async"
                  className={`h-full w-full object-cover object-top ${
                    p.isAlive ? '' : 'grayscale opacity-55 contrast-90'
                  }`}
                />
                {!p.isAlive && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-cyan-950/75 via-violet-950/35 to-cyan-300/15"
                  />
                )}
              </div>
              {!p.isAlive ? (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full border border-cyan-400/50 bg-[#060711] text-cyan-200"
                >
                  <Skull className="h-2.5 w-2.5" />
                </span>
              ) : (
                <span
                  className={`pointer-events-none absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#0c0e1d] ${
                    isWolfTeammate
                      ? 'bg-rose-500'
                      : p.isConnected
                        ? 'bg-emerald-400'
                        : 'bg-amber-400'
                  }`}
                  aria-hidden="true"
                />
              )}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1">
                <span
                  className={`truncate text-sm font-semibold ${
                    p.isAlive ? 'text-[#f1f5f9]' : 'text-[#94a3b8] line-through'
                  }`}
                >
                  {p.name}
                </span>

                {isMe && (
                  <span className="rounded bg-violet-500/25 px-1.5 py-0.5 text-[10px] font-bold text-violet-200">
                    Bạn
                  </span>
                )}

                {p.isHost && (
                  <Crown
                    className="h-3.5 w-3.5 shrink-0 text-amber-400"
                    aria-label="Chủ phòng"
                  />
                )}

                {p.isBot && (
                  <span className="inline-flex items-center gap-0.5 rounded bg-violet-500/20 px-1.5 py-0.5 text-[10px] font-bold text-violet-200 border border-violet-400/25">
                    <Bot className="h-2.5 w-2.5" aria-hidden="true" />
                    BOT
                  </span>
                )}
              </div>

              {/* Status & Role Badges */}
              <div className="mt-1 flex flex-wrap items-center gap-1">
                {revealedRoleMeta ? (
                  <span
                    className="inline-flex items-center rounded-full border px-1.5 py-0.5 text-[10px] font-bold leading-none"
                    style={{
                      color: revealedRoleMeta.color,
                      borderColor: `${revealedRoleMeta.color}55`,
                      backgroundColor: `${revealedRoleMeta.color}18`,
                    }}
                  >
                    {revealedRoleMeta.name}
                  </span>
                ) : (
                  <span
                    className={`text-[11px] font-medium ${
                      p.isAlive ? 'text-emerald-300/90' : 'text-slate-400'
                    }`}
                  >
                    {p.isAlive ? 'Còn sống' : 'Đã hy sinh'}
                  </span>
                )}

                {isWolfTeammate && (
                  <MysticBadge
                    variant="crimson"
                    size="xs"
                    icon={<Skull className="h-2.5 w-2.5" />}
                  >
                    Đồng đội Sói
                  </MysticBadge>
                )}

                {isLover && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-pink-400/45 bg-pink-500/20 px-2 py-0.5 text-[10px] font-bold text-pink-200 leading-none">
                    <Heart className="h-2.5 w-2.5 fill-pink-400 text-pink-300" aria-hidden="true" />
                    Cặp Đôi
                  </span>
                )}

                {isMayor && (
                  <MysticBadge
                    variant="gold"
                    size="xs"
                    icon={<Award className="h-2.5 w-2.5" />}
                  >
                    Thị Trưởng
                  </MysticBadge>
                )}

                {p.isSilenced && p.isAlive && (
                  <MysticBadge
                    variant="amethyst"
                    size="xs"
                    icon={<VolumeX className="h-2.5 w-2.5" />}
                  >
                    Bị Câm
                  </MysticBadge>
                )}

                {isDoused && p.isAlive && (
                  <MysticBadge
                    variant="gold"
                    size="xs"
                    icon={<Droplets className="h-2.5 w-2.5" />}
                  >
                    Tẩm xăng
                  </MysticBadge>
                )}

                {isCharmed && p.isAlive && (
                  <MysticBadge
                    variant="amethyst"
                    size="xs"
                    icon={<Music className="h-2.5 w-2.5" />}
                  >
                    Mê hoặc
                  </MysticBadge>
                )}
              </div>

              {/* Live Day Voting Attribution */}
              {room.phase === 'DAY_VOTING' && p.isAlive && p.hasVoted && (
                <p className="mt-1 text-[11px] font-medium text-emerald-300/90 truncate">
                  {isAnonLive
                    ? '✓ Đã bỏ phiếu'
                    : p.votedForId === 'SKIP'
                      ? '✓ Chọn: Bỏ qua'
                      : p.votedForId
                        ? `✓ Bầu: ${playerNameMap.get(p.votedForId) ?? 'Không rõ'}`
                        : '✓ Đã bỏ phiếu'}
                </p>
              )}
            </div>
          </div>

          {/* Right side: Vote Tally + Close-up Focus + Direct Target-Select CTA */}
          <div className="flex shrink-0 flex-col items-end gap-1.5">
            {!isAnonLive && votesCount > 0 && (
              <MysticBadge variant="crimson" size="xs">
                <span className="font-mono-code tabular-nums">{votesCount} phiếu</span>
              </MysticBadge>
            )}

            <div className="flex items-center gap-1.5">
              {onFocusPlayer && (
                <button
                  type="button"
                  data-testid={`drawer-focus-player-${p.id}`}
                  onClick={() => {
                    onFocusPlayer(p.id);
                    onClose();
                  }}
                  aria-pressed={isFocused}
                  aria-label={`Soi cận cảnh ${p.name}`}
                  title={`Soi cận cảnh ${p.name}`}
                  className={`inline-flex min-h-[38px] min-w-[38px] items-center justify-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-[background-color,border-color,transform] duration-150 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                    isFocused
                      ? 'border-amber-400/80 bg-amber-500/25 text-amber-100 shadow-[0_0_12px_-4px_rgba(245,158,11,0.55)]'
                      : 'border-violet-400/30 bg-[#0c0e1d]/85 text-violet-200 hover:border-amber-400/55 hover:bg-violet-950/70 hover:text-amber-100'
                  }`}
                >
                  <ZoomIn className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className={selectable ? 'hidden sm:inline' : 'inline'}>
                    Soi cận cảnh
                  </span>
                </button>
              )}

              {selectable && (
                <button
                  type="button"
                  onClick={() => handlePickFromDrawer(p.id)}
                  className={`inline-flex min-h-[38px] items-center justify-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-bold transition-[background-color,border-color,transform] duration-150 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                    isSelected
                      ? 'border-amber-300/80 bg-gradient-to-r from-amber-500 to-yellow-400 text-[#060711] shadow-[0_4px_14px_-4px_rgba(245,158,11,0.55)]'
                      : 'border-violet-400/40 bg-violet-600/25 text-violet-100 hover:border-amber-400/60 hover:bg-violet-500/35'
                  }`}
                >
                  {isSelected ? (
                    <>
                      <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        {maxTargetCount > 1 ? `Đã chọn #${selectOrder}` : 'Đã chọn'}
                      </span>
                    </>
                  ) : (
                    <>
                      <Crosshair className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Chọn</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        </div>
      );
    };

    const selectedNames = selectedTargetIds
      .map((id) => playerNameMap.get(id))
      .filter((name): name is string => Boolean(name));

    const drawerFooter =
      canPickTarget && selectedNames.length > 0 ? (
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-amber-300/90">
              Mục tiêu đã chọn ({selectedNames.length}
              {maxTargetCount > 1 ? `/${maxTargetCount}` : ''})
            </p>
            <p className="truncate text-xs font-bold text-[#f1f5f9]">
              {selectedNames.join(', ')}
            </p>
          </div>
          <MysticButton variant="primary" size="sm" onClick={onClose}>
            Xác nhận
          </MysticButton>
        </div>
      ) : undefined;

    const sections = isMediumPhase
      ? [
          {
            key: 'dead',
            label: `Linh hồn đã khuất (${deadPlayers.length})`,
            icon: <Ghost className="h-3.5 w-3.5 text-violet-300" aria-hidden="true" />,
            players: deadPlayers,
          },
          {
            key: 'living',
            label: `Còn sống (${livingPlayers.length})`,
            icon: <Users className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />,
            players: livingPlayers,
          },
        ]
      : [
          {
            key: 'living',
            label: `Còn sống (${livingPlayers.length})`,
            icon: <Users className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />,
            players: livingPlayers,
          },
          {
            key: 'dead',
            label: `Đã hy sinh (${deadPlayers.length})`,
            icon: <Ghost className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />,
            players: deadPlayers,
          },
        ];

    return (
      <MysticDrawer
        open={open}
        onClose={onClose}
        side="left"
        title="Danh Sách Người Chơi"
        subtitle={subtitle}
        icon={<Users className="h-4 w-4 text-violet-300" />}
        footer={drawerFooter}
      >
        <div className="space-y-4">
          {/* Private Alliance Strip (Werewolf pack / Lover) */}
          {(werewolfTeammates.length > 0 || privateState?.loverName) && (
            <div className="space-y-2">
              {werewolfTeammates.length > 0 && (
                <div className="rounded-xl border border-rose-500/35 bg-rose-950/35 px-3 py-2 text-xs">
                  <div className="flex items-center gap-1.5 font-bold text-rose-200">
                    <Skull className="h-3.5 w-3.5 text-rose-400 shrink-0" aria-hidden="true" />
                    <span>Bầy Sói cùng phe:</span>
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    {werewolfTeammates.map((w) => (
                      <span
                        key={w.id}
                        className={`inline-flex items-center gap-1.5 rounded-full border border-rose-500/45 bg-[#090b18]/85 pl-1 pr-2.5 py-0.5 text-[11px] font-semibold ${
                          w.isAlive ? 'text-rose-100' : 'text-slate-400 line-through'
                        }`}
                      >
                        <img
                          src={getCharacterPortraitUrl(
                            w.appearance?.characterSkin,
                            w.appearance?.characterForm
                          )}
                          alt=""
                          aria-hidden="true"
                          loading="lazy"
                          className={`h-5 w-5 rounded-full border border-rose-400/60 object-cover object-top ${
                            w.isAlive ? '' : 'grayscale opacity-60'
                          }`}
                        />
                        <span>{w.name}</span>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {privateState?.loverName && (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-pink-500/35 bg-pink-950/35 px-3 py-2 text-xs text-pink-100">
                  <div className="flex items-center gap-1.5 min-w-0 font-semibold">
                    <Heart
                      className="h-3.5 w-3.5 fill-pink-400 text-pink-400 shrink-0"
                      aria-hidden="true"
                    />
                    <span className="truncate">Cặp Đôi: {privateState.loverName}</span>
                  </div>
                  {privateState.loversMixedFaction && (
                    <MysticBadge variant="crimson" size="xs">
                      Phe Thứ 3
                    </MysticBadge>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Player Sections */}
          {sections.map(
            (section) =>
              section.players.length > 0 && (
                <section key={section.key} className="space-y-2">
                  <div className="flex items-center gap-1.5 px-0.5 text-[11px] font-bold uppercase tracking-wider text-[#94a3b8]">
                    {section.icon}
                    <span>{section.label}</span>
                  </div>
                  <div className="space-y-2">{section.players.map(renderPlayerRow)}</div>
                </section>
              )
          )}
        </div>
      </MysticDrawer>
    );
  }
);

InGamePlayerDrawer.displayName = 'InGamePlayerDrawer';

export default InGamePlayerDrawer;
