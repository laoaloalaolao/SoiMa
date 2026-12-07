import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Bot,
  Check,
  ChevronLeft,
  ChevronRight,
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
import { useGameApp } from '../../stores/gameAppContext';
import { useUiPreferences } from '../../stores/uiPreferences';
import { GameBadge, GameButton, GameDrawer, IconMedallion } from '../ui';

const MIN_WIDTH = 172;
const MAX_WIDTH = 340;
const DEFAULT_WIDTH = 224;

interface AnimatedVoteBadgeProps {
  votes: number;
  reducedEffects: boolean;
}

const AnimatedVoteBadge: React.FC<AnimatedVoteBadgeProps> = React.memo(
  function AnimatedVoteBadge({ votes, reducedEffects }) {
    const [displayVotes, setDisplayVotes] = useState(votes);
    const [flash, setFlash] = useState<'up' | 'down' | null>(null);
    const prevRef = useRef(votes);

    useEffect(() => {
      const prev = prevRef.current;
      prevRef.current = votes;
      if (prev === votes) return;

      if (reducedEffects) {
        setDisplayVotes(votes);
        setFlash(null);
        return;
      }

      setFlash(votes > prev ? 'up' : 'down');
      let rafId = 0;
      const start = performance.now();
      const duration = 220;

      const step = (now: number) => {
        const t = Math.min(1, (now - start) / duration);
        const val = Math.round(prev + (votes - prev) * t);
        setDisplayVotes(val);
        if (t < 1) {
          rafId = requestAnimationFrame(step);
        }
      };
      rafId = requestAnimationFrame(step);

      const timer = window.setTimeout(() => setFlash(null), 420);
      return () => {
        cancelAnimationFrame(rafId);
        window.clearTimeout(timer);
      };
    }, [votes, reducedEffects]);

    if (votes <= 0) return null;

    return (
      <span
        className={`inline-flex items-center rounded-[6px] border-[1.5px] border-[var(--border-ink)] px-1.5 py-0.5 font-mono-code text-[10px] font-extrabold tabular-nums leading-none shadow-paper-badge transition-colors ${
          flash === 'up'
            ? 'bg-[var(--vermilion-fill)] text-white'
            : flash === 'down'
              ? 'bg-[var(--jade-paper)] text-[var(--jade-ink)]'
              : 'bg-[var(--vermilion-paper)] text-[var(--vermilion-ink)]'
        }`}
      >
        {displayVotes} phiếu
      </span>
    );
  }
);

export interface InGamePlayerSidebarProps {
  isDesktop: boolean;
  desktopCollapsed: boolean;
  onToggleDesktopCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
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

export const InGamePlayerSidebar: React.FC<InGamePlayerSidebarProps> = React.memo(
  function InGamePlayerSidebar({
    isDesktop,
    desktopCollapsed,
    onToggleDesktopCollapse,
    mobileOpen,
    onCloseMobile,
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
    const { reducedEffects } = useUiPreferences();
    const { isMobileLandscape = false } = useGameApp() as ReturnType<typeof useGameApp> & {
      isMobileLandscape?: boolean;
    };
    const effectiveIsDesktop = isDesktop && !isMobileLandscape;
    const [width, setWidth] = useState<number>(DEFAULT_WIDTH);
    const resizingRef = useRef(false);
    const dragCleanupRef = useRef<(() => void) | null>(null);

    useEffect(() => {
      return () => {
        dragCleanupRef.current?.();
      };
    }, []);

    const startResize = useCallback(
      (event: React.MouseEvent<HTMLDivElement>) => {
        event.preventDefault();
        dragCleanupRef.current?.();
        resizingRef.current = true;
        const startX = event.clientX;
        const startWidth = width;

        const onMove = (moveEvent: MouseEvent) => {
          if (!resizingRef.current) return;
          const next = Math.max(
            MIN_WIDTH,
            Math.min(MAX_WIDTH, startWidth + (moveEvent.clientX - startX))
          );
          setWidth(next);
        };

        const cleanup = () => {
          resizingRef.current = false;
          window.removeEventListener('mousemove', onMove);
          window.removeEventListener('mouseup', onUp);
          if (dragCleanupRef.current === cleanup) {
            dragCleanupRef.current = null;
          }
        };

        const onUp = () => {
          cleanup();
        };

        dragCleanupRef.current = cleanup;
        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onUp);
      },
      [width]
    );

    const handleResizeKeyDown = useCallback((event: React.KeyboardEvent<HTMLDivElement>) => {
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        setWidth((prev) => Math.max(MIN_WIDTH, prev - 12));
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        setWidth((prev) => Math.min(MAX_WIDTH, prev + 12));
      }
    }, []);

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

    const isDeadTargetPhase =
      room.phase === 'NIGHT_MEDIUM' || room.phase === 'NIGHT_NECROMANCER';
    const isWitchPoisonAllowed = Boolean(
      privateState?.witchPotions?.hasPoison &&
        !privateState?.nightPrompt?.noFirstNightKillActive
    );

    const canSelectPlayer = useCallback(
      (p: PublicPlayer): boolean => {
        if (!canPickTarget) return false;
        if (disabledSet.has(p.id)) return false;

        if (room.phase === 'NIGHT_ALPHA_WOLF') return false;
        if (room.phase === 'NIGHT_WITCH' && !isWitchPoisonAllowed) return false;

        if (isDeadTargetPhase) {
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

        if (
          room.phase === 'NIGHT_ARSONIST' &&
          (p.id === myPlayerId || dousedSet.has(p.id))
        ) {
          return false;
        }

        if (
          room.phase === 'NIGHT_PIPER' &&
          (p.id === myPlayerId || charmedSet.has(p.id))
        ) {
          return false;
        }

        return true;
      },
      [
        canPickTarget,
        disabledSet,
        room.phase,
        isWitchPoisonAllowed,
        isDeadTargetPhase,
        myPlayerId,
        dousedSet,
        charmedSet,
      ]
    );

    const handlePick = useCallback(
      (playerId: string) => {
        const alreadySelected = selectedTargetIds.includes(playerId);
        onSelectTarget(playerId);
        if (!effectiveIsDesktop && !alreadySelected) {
          if (maxTargetCount <= 1 || selectedTargetIds.length + 1 >= maxTargetCount) {
            onCloseMobile();
          }
        }
      },
      [selectedTargetIds, onSelectTarget, effectiveIsDesktop, maxTargetCount, onCloseMobile]
    );

    const renderPlayerCard = (p: PublicPlayer) => {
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
      const myPlayer = room.players.find((pl) => pl.id === myPlayerId);
      const isDeadSpectator = Boolean(
        myPlayer && !myPlayer.isAlive && room.phase !== 'LOBBY' && room.phase !== 'GAME_OVER'
      );
      const effectiveRole =
        p.revealedRole ??
        (isDeadSpectator ? (privateState?.spectatorRoles?.[p.id] ?? null) : null);
      const revealedRoleMeta = effectiveRole ? ROLE_INFO[effectiveRole] : null;
      const portraitUrl = getCharacterPortraitUrl(
        p.appearance?.characterSkin,
        p.appearance?.characterForm
      );

      const leftStripeColor = !p.isAlive
        ? 'bg-[var(--ink-muted)]'
        : isSelected
          ? 'bg-[var(--gold-main)]'
          : isWolfTeammate
            ? 'bg-[var(--vermilion-fill)]'
            : isMe
              ? 'bg-[var(--jade-fill)]'
              : 'bg-[var(--border-brass)]';

      return (
        <div
          key={p.id}
          className={`relative overflow-hidden rounded-xl border-2 pl-2.5 pr-2 py-2 transition-colors ${
            isSelected
              ? 'border-[var(--gold-deep)] bg-[var(--paper-gold-tint)] shadow-paper-xs ring-2 ring-[var(--gold-main)]'
              : !p.isAlive
                ? 'border-[var(--ink-hairline)] bg-[var(--paper-parchment)] opacity-80'
                : isMe
                  ? 'border-[var(--jade-fill)] bg-[var(--jade-paper)] shadow-paper-xs'
                  : 'border-[var(--border-ink)] bg-[var(--paper-ivory)] hover:bg-[var(--paper-gold-tint)]'
          }`}
        >
          {/* 4px left identity stripe */}
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute inset-y-0 left-0 w-1 ${leftStripeColor}`}
          />

          {/* Diagonal vermilion ĐÃ LOẠI ribbon for dead players */}
          {!p.isAlive && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -right-6 top-2.5 rotate-[28deg] bg-[var(--vermilion-fill)] px-6 py-0.5 text-[8px] font-black uppercase tracking-wider text-white shadow-sm"
            >
              ĐÃ LOẠI
            </span>
          )}

          <div className="flex items-start gap-2">
            {/* Portrait */}
            <div className="relative h-9 w-9 shrink-0">
              <div className="h-full w-full overflow-hidden rounded-lg border-2 border-[var(--border-ink)] bg-[var(--bg-lacquer-surface)]">
                <img
                  src={portraitUrl}
                  alt={p.name}
                  loading="lazy"
                  decoding="async"
                  className={`h-full w-full object-cover object-[50%_20%] ${
                    p.isAlive ? '' : 'grayscale opacity-60'
                  }`}
                />
              </div>
              {!p.isAlive ? (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full border border-[var(--border-ink)] bg-[var(--vermilion-fill)] text-white"
                >
                  <Skull className="h-2.5 w-2.5" />
                </span>
              ) : (
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[var(--paper-cream)] ${
                    isWolfTeammate
                      ? 'bg-[var(--vermilion-fill)]'
                      : p.isConnected
                        ? 'bg-[var(--jade-fill)]'
                        : 'bg-[var(--gold-main)]'
                  }`}
                />
              )}
            </div>

            {/* Name & Status */}
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1 min-w-0">
                <span
                  className={`truncate text-xs font-extrabold ${
                    p.isAlive
                      ? 'text-[var(--ink-primary)]'
                      : 'text-[var(--ink-muted)] line-through'
                  }`}
                >
                  {p.name}
                </span>
                {p.isHost && (
                  <Crown
                    className="h-3 w-3 shrink-0 text-[var(--gold-text)]"
                    aria-label="Chủ phòng"
                  />
                )}
                {p.isBot && (
                  <span className="inline-flex shrink-0 items-center gap-0.5 rounded border border-[var(--border-ink)] bg-[var(--paper-cream)] px-1 py-0 text-[9px] font-extrabold text-[var(--ink-secondary)]">
                    <Bot className="h-2.5 w-2.5" aria-hidden="true" />
                    BOT
                  </span>
                )}
              </div>

              <div className="mt-1 flex flex-wrap items-center gap-1">
                {isMe && (
                  <GameBadge variant="jade" size="sm">
                    Bạn
                  </GameBadge>
                )}

                {revealedRoleMeta && (
                  <GameBadge variant="gold" size="sm">
                    {revealedRoleMeta.name}
                  </GameBadge>
                )}

                {isWolfTeammate && (
                  <GameBadge
                    variant="vermilion"
                    size="sm"
                    icon={<Skull className="h-2.5 w-2.5" />}
                  >
                    Sói
                  </GameBadge>
                )}

                {isLover && (
                  <GameBadge
                    variant="vermilion"
                    size="sm"
                    icon={<Heart className="h-2.5 w-2.5" />}
                  >
                    Đôi
                  </GameBadge>
                )}

                {isMayor && (
                  <GameBadge
                    variant="gold"
                    size="sm"
                    icon={<Award className="h-2.5 w-2.5" />}
                  >
                    Thị Trưởng
                  </GameBadge>
                )}

                {p.isSilenced && p.isAlive && (
                  <GameBadge
                    variant="sky"
                    size="sm"
                    icon={<VolumeX className="h-2.5 w-2.5" />}
                  >
                    Câm
                  </GameBadge>
                )}

                {isDoused && p.isAlive && (
                  <GameBadge
                    variant="gold"
                    size="sm"
                    icon={<Droplets className="h-2.5 w-2.5" />}
                  >
                    Xăng
                  </GameBadge>
                )}

                {isCharmed && p.isAlive && (
                  <GameBadge
                    variant="sky"
                    size="sm"
                    icon={<Music className="h-2.5 w-2.5" />}
                  >
                    Mê
                  </GameBadge>
                )}

                {!isAnonLive && votesCount > 0 && (
                  <AnimatedVoteBadge votes={votesCount} reducedEffects={reducedEffects} />
                )}
              </div>

              {room.phase === 'DAY_VOTING' && p.isAlive && p.hasVoted && (
                <p className="mt-1 truncate text-[10px] font-bold text-[var(--jade-ink)]">
                  {isAnonLive
                    ? '✓ Đã bỏ phiếu'
                    : p.votedForId === 'SKIP'
                      ? '✓ Bỏ qua'
                      : p.votedForId
                        ? `✓ Bầu ${playerNameMap.get(p.votedForId) ?? '?'}`
                        : '✓ Đã bỏ phiếu'}
                </p>
              )}
            </div>
          </div>

          {/* Action Row: Focus 3D + Target Select */}
          {(onFocusPlayer || selectable) && (
            <div className="mt-2 flex items-center justify-end gap-1.5">
              {onFocusPlayer && (
                <button
                  type="button"
                  data-testid={`drawer-focus-player-${p.id}`}
                  onClick={() => {
                    onFocusPlayer(p.id);
                    if (!effectiveIsDesktop) onCloseMobile();
                  }}
                  aria-pressed={isFocused}
                  aria-label={`Soi cận cảnh ${p.name}`}
                  title={`Soi cận cảnh ${p.name}`}
                  data-keep-ink={isFocused ? 'true' : undefined}
                  className={`inline-flex min-h-[34px] sm:min-h-[28px] items-center justify-center gap-1 rounded-lg border-2 px-2.5 sm:px-2 text-[11px] sm:text-[10px] font-extrabold transition-colors ${
                    isFocused
                      ? 'border-[var(--border-solid-btn)] bg-[var(--gold-main)] text-[#241C14] shadow-paper-xs'
                      : 'border-[var(--border-ink)] bg-[var(--paper-cream)] text-[var(--ink-secondary)] hover:bg-[var(--paper-gold-tint)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  <ZoomIn className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>Soi 3D</span>
                </button>
              )}

              {selectable && (
                <button
                  type="button"
                  onClick={() => handlePick(p.id)}
                  data-keep-ink={isSelected ? 'true' : undefined}
                  className={`inline-flex min-h-[34px] sm:min-h-[28px] items-center justify-center gap-1 rounded-lg border-2 px-3 sm:px-2.5 text-[11px] sm:text-[10px] font-extrabold transition-colors ${
                    isSelected
                      ? 'border-[var(--border-solid-btn)] bg-[var(--gold-main)] text-[#241C14] shadow-paper-xs'
                      : 'border-[var(--border-ink)] bg-[var(--jade-paper)] text-[var(--jade-ink)] hover:bg-[var(--paper-gold-tint)]'
                  }`}
                >
                  {isSelected ? (
                    <>
                      <Check className="h-3 w-3 shrink-0" aria-hidden="true" />
                      <span>{maxTargetCount > 1 ? `#${selectOrder}` : 'Đã chọn'}</span>
                    </>
                  ) : (
                    <>
                      <Crosshair className="h-3 w-3 shrink-0" aria-hidden="true" />
                      <span>Chọn</span>
                    </>
                  )}
                </button>
              )}
            </div>
          )}
        </div>
      );
    };

    const sections = isDeadTargetPhase
      ? [
          {
            key: 'dead',
            label: `Linh hồn (${deadPlayers.length})`,
            icon: <Ghost className="h-3.5 w-3.5 text-[var(--sky-ink)]" aria-hidden="true" />,
            players: deadPlayers,
          },
          {
            key: 'living',
            label: `Còn sống (${livingPlayers.length})`,
            icon: <Users className="h-3.5 w-3.5 text-[var(--jade-ink)]" aria-hidden="true" />,
            players: livingPlayers,
          },
        ]
      : [
          {
            key: 'living',
            label: `Còn sống (${livingPlayers.length})`,
            icon: <Users className="h-3.5 w-3.5 text-[var(--jade-ink)]" aria-hidden="true" />,
            players: livingPlayers,
          },
          {
            key: 'dead',
            label: `Đã loại (${deadPlayers.length})`,
            icon: <Ghost className="h-3.5 w-3.5 text-[var(--ink-muted)]" aria-hidden="true" />,
            players: deadPlayers,
          },
        ];

    const mySidebarPlayer = room.players.find((pl) => pl.id === myPlayerId);
    const showNecroLockdownBanner = Boolean(
      room.necromancerLockdownActive &&
        mySidebarPlayer &&
        !mySidebarPlayer.isAlive &&
        room.phase !== 'LOBBY' &&
        room.phase !== 'GAME_OVER'
    );

    const listBody = (
      <div className="space-y-3 pb-safe">
        {showNecroLockdownBanner && (
          <div className="rounded-lg border-2 border-purple-500/60 bg-purple-950/35 px-2.5 py-2 text-[11px] font-bold text-purple-200 leading-snug">
            🕯️ Chiêu Hồn Sư có mặt trong trận: Người chết bị khóa xem vai trò &amp; nghe thoại ban đêm cho đến hết trận.
          </div>
        )}
        {(werewolfTeammates.length > 0 || privateState?.loverName) && (
          <div className="space-y-1.5">
            {werewolfTeammates.length > 0 && (
              <div className="rounded-lg border-2 border-[var(--vermilion-fill)] bg-[var(--vermilion-paper)] px-2.5 py-1.5 text-[11px] font-bold text-[var(--vermilion-ink)]">
                <div className="flex items-center gap-1 font-extrabold">
                  <Skull className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>Bầy Sói:</span>
                </div>
                <p className="mt-0.5 truncate">
                  {werewolfTeammates.map((w) => w.name).join(', ')}
                </p>
              </div>
            )}

            {privateState?.loverName && (
              <div className="flex items-center justify-between gap-1.5 rounded-lg border-2 border-[var(--vermilion-fill)] bg-[var(--vermilion-paper)] px-2.5 py-1.5 text-[11px] font-bold text-[var(--vermilion-ink)]">
                <span className="inline-flex items-center gap-1 truncate">
                  <Heart className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span className="truncate">{privateState.loverName}</span>
                </span>
                {privateState.loversMixedFaction && (
                  <GameBadge variant="vermilion" size="sm">
                    Phe 3
                  </GameBadge>
                )}
              </div>
            )}
          </div>
        )}

        {sections.map(
          (section) =>
            section.players.length > 0 && (
              <section key={section.key} className="space-y-1.5">
                <div className="flex items-center gap-1.5 px-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[var(--ink-secondary)]">
                  {section.icon}
                  <span>{section.label}</span>
                </div>
                <div className="space-y-1.5">{section.players.map(renderPlayerCard)}</div>
              </section>
            )
        )}
      </div>
    );

    // Mobile/Tablet & Mobile Landscape Overlay Drawer (< 1120px or isMobileLandscape)
    if (!effectiveIsDesktop) {
      return (
        <GameDrawer
          open={mobileOpen}
          onClose={onCloseMobile}
          side="left"
          title="Người Chơi"
          subtitle={`${livingPlayers.length}/${room.players.length} còn sống`}
          icon={<Users className="h-4 w-4" />}
        >
          {listBody}
        </GameDrawer>
      );
    }

    // Desktop Collapsed Mini-Rail (52px)
    if (desktopCollapsed) {
      return (
        <aside
          aria-label="Thanh người chơi thu gọn"
          className="relative z-20 flex h-full w-[52px] shrink-0 flex-col items-center gap-2 border-r-2 border-[var(--border-ink)] bg-[var(--paper-cream)] py-2.5 shadow-paper-sm"
        >
          <GameButton
            size="icon"
            variant="gold"
            onClick={onToggleDesktopCollapse}
            aria-label="Mở rộng danh sách người chơi"
            title="Mở rộng danh sách người chơi ([)"
          >
            <ChevronRight className="h-4 w-4" />
          </GameButton>

          <span className="rounded-md border border-[var(--border-ink)] bg-[var(--jade-paper)] px-1 py-0.5 font-mono-code text-[10px] font-extrabold tabular-nums text-[var(--jade-ink)]">
            {livingPlayers.length}/{room.players.length}
          </span>

          <div className="flex-1 w-full overflow-y-auto custom-scrollbar flex flex-col items-center gap-1.5 px-1">
            {room.players.map((p) => {
              const isSelected = selectedTargetIds.includes(p.id);
              const portraitUrl = getCharacterPortraitUrl(
                p.appearance?.characterSkin,
                p.appearance?.characterForm
              );
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    if (canSelectPlayer(p)) {
                      handlePick(p.id);
                    } else if (onFocusPlayer) {
                      onFocusPlayer(p.id);
                    }
                  }}
                  title={`${p.name}${p.isAlive ? '' : ' (Đã loại)'}`}
                  className={`relative h-8 w-8 shrink-0 overflow-hidden rounded-lg border-2 transition-transform hover:scale-105 ${
                    isSelected
                      ? 'border-[var(--gold-deep)] ring-2 ring-[var(--gold-main)]'
                      : p.id === myPlayerId
                        ? 'border-[var(--jade-fill)]'
                        : 'border-[var(--border-ink)]'
                  } ${p.isAlive ? '' : 'grayscale opacity-50'}`}
                >
                  <img
                    src={portraitUrl}
                    alt={p.name}
                    loading="lazy"
                    className="h-full w-full object-cover object-[50%_20%]"
                  />
                </button>
              );
            })}
          </div>
        </aside>
      );
    }

    // Desktop Resizable Docked Sidebar (172px - 340px)
    return (
      <aside
        aria-label="Danh sách người chơi"
        style={{ width }}
        className="anime-paper-surface relative z-20 flex h-full shrink-0 flex-col border-r-2 border-[var(--border-ink)] bg-[var(--paper-cream)] shadow-paper-md"
      >
        <div className="flex items-center justify-between gap-2 border-b-2 border-[var(--border-ink)] bg-[var(--paper-ivory)] px-3 py-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <IconMedallion variant="jade" size="sm">
              <Users className="h-3.5 w-3.5" />
            </IconMedallion>
            <div className="min-w-0">
              <h2 className="font-display text-xs font-extrabold text-[var(--ink-primary)] truncate">
                Người Chơi
              </h2>
              <p className="font-mono-code text-[10px] font-bold tabular-nums text-[var(--jade-ink)]">
                {livingPlayers.length}/{room.players.length} sống
              </p>
            </div>
          </div>

          <GameButton
            size="icon"
            variant="lacquer"
            onClick={onToggleDesktopCollapse}
            aria-label="Thu gọn danh sách người chơi"
            title="Thu gọn ([)"
          >
            <ChevronLeft className="h-4 w-4" />
          </GameButton>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain custom-scrollbar p-2.5">
          {listBody}
        </div>

        {/* Right-edge Drag & Keyboard Resizer */}
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Kéo để thay đổi độ rộng danh sách người chơi"
          aria-valuemin={MIN_WIDTH}
          aria-valuemax={MAX_WIDTH}
          aria-valuenow={width}
          tabIndex={0}
          onMouseDown={startResize}
          onKeyDown={handleResizeKeyDown}
          className="absolute inset-y-0 -right-1 z-30 w-2 cursor-col-resize hover:bg-[var(--gold-main)]/40 focus-visible:bg-[var(--gold-main)]/60"
        />
      </aside>
    );
  }
);

InGamePlayerSidebar.displayName = 'InGamePlayerSidebar';
export default InGamePlayerSidebar;
