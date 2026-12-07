import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Droplets,
  ExternalLink,
  Flame,
  FlaskConical,
  Ghost,
  Heart,
  Lock,
  MessageSquare,
  Music,
  RefreshCw,
  ScrollText,
  Send,
  Shield,
  Skull,
  Sparkles,
  Square,
  Volume2,
  Zap,
  ZoomIn,
} from 'lucide-react';
import type {
  AuraEmoteId,
  AuraPoseId,
  CharacterFormIndex,
  ChatMessage,
  PrivatePlayerState,
  RoomState,
} from '../../types/game';
import {
  AURA_EMOTE_OPTIONS,
  AURA_POSE_OPTIONS,
  CHARACTER_SIGNATURE_META,
  CHARACTER_SKIN_OPTIONS,
  DUAL_FORM_SKINS,
  EMOTE_MUSIC_TRACKS,
  ROLE_INFO,
  isDualFormSkin,
} from '../../config/constants';
import type { EmoteMusicSnapshot } from '../../services/emoteMusicService';
import { useGameApp } from '../../stores/gameAppContext';
import {
  GameBadge,
  GameButton,
  GameDrawer,
  GameInput,
  GameTabs,
  IconMedallion,
} from '../ui';
import { renderRoleIconByKey } from './RoleCardReveal';

export type RightPanelTab = 'chat' | 'intel' | 'aura';
type ChannelType = 'PUBLIC' | 'WEREWOLF' | 'GHOST';

const formatTime = (timestamp?: number): string => {
  if (!timestamp) return '';
  return new Date(timestamp).toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
  });
};

export interface InGameRightPanelProps {
  isDesktop: boolean;
  desktopCollapsed: boolean;
  onToggleDesktopCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  activeTab: RightPanelTab;
  onTabChange: (tab: RightPanelTab) => void;
  room: RoomState;
  privateState: PrivatePlayerState | null;
  myPlayerId: string;
  messages: ChatMessage[];
  onSendMessage: (channel: 'PUBLIC' | 'WEREWOLF' | 'GHOST', text: string) => void;
  onUnreadCountChange?: (count: number) => void;
  emoteMusicSnapshot?: EmoteMusicSnapshot;
  onSetAuraState: (state: {
    auraPose?: AuraPoseId;
    auraEmote?: AuraEmoteId;
    characterForm?: CharacterFormIndex;
  }) => void;
  focusedPlayerId?: string | null;
  onFocusPlayer?: (playerId: string | null) => void;
}

export const InGameRightPanel: React.FC<InGameRightPanelProps> = React.memo(
  function InGameRightPanel({
    isDesktop,
    desktopCollapsed,
    onToggleDesktopCollapse,
    mobileOpen,
    onCloseMobile,
    activeTab,
    onTabChange,
    room,
    privateState,
    myPlayerId,
    messages,
    onSendMessage,
    onUnreadCountChange,
    emoteMusicSnapshot,
    onSetAuraState,
    focusedPlayerId = null,
    onFocusPlayer,
  }) {
    const { isMobileLandscape = false } = useGameApp() as ReturnType<typeof useGameApp> & {
      isMobileLandscape?: boolean;
    };
    const effectiveIsDesktop = isDesktop && !isMobileLandscape;

    const [activeChannel, setActiveChannel] = useState<ChannelType>('PUBLIC');
    const [inputText, setInputText] = useState('');
    const [unreadByChannel, setUnreadByChannel] = useState<Record<ChannelType, number>>({
      PUBLIC: 0,
      WEREWOLF: 0,
      GHOST: 0,
    });

    const messagesEndRef = useRef<HTMLDivElement | null>(null);
    const seenMessageIdsRef = useRef<Set<string>>(new Set(messages.map((m) => m.id)));
    const prevIsAliveRef = useRef<boolean | undefined>(undefined);
    const prevPhaseRef = useRef<string>(room.phase);

    const isChatVisible =
      activeTab === 'chat' && (effectiveIsDesktop ? !desktopCollapsed : mobileOpen);

    const me = useMemo(
      () => room.players.find((p) => p.id === myPlayerId) ?? null,
      [room.players, myPlayerId]
    );

    const playerNameMap = useMemo(() => {
      const map = new Map<string, string>();
      for (const p of room.players) map.set(p.id, p.name);
      return map;
    }, [room.players]);

    const getPlayerName = useCallback(
      (id: string | null | undefined) => (id ? playerNameMap.get(id) ?? 'Không rõ' : 'Không rõ'),
      [playerNameMap]
    );

    const isAlive = me?.isAlive ?? true;
    const isDead = Boolean(me && !me.isAlive);
    const isWolfPack = Boolean(
      privateState?.isWolfPack || privateState?.effectiveFaction === 'WEREWOLF'
    );
    const allowGhostChat = room.settings?.rules?.allowGhostChat ?? true;
    const isSilenced = Boolean(privateState?.isSilenced);
    const isCursedSilence = room.activeEvent?.id === 'CURSED_SILENCE';
    const isNight = room.phase.startsWith('NIGHT');
    const isLobby = room.phase === 'LOBBY';
    const isGameOver = room.phase === 'GAME_OVER';
    const isRoleReveal = room.phase === 'ROLE_REVEAL';
    const isNecroNightChat = Boolean(
      isAlive &&
        privateState?.role === 'NECROMANCER' &&
        !privateState?.turnedWerewolf &&
        room.phase === 'NIGHT_NECROMANCER'
    );
    const canAccessGhostChannel = Boolean(
      (isDead || isNecroNightChat) && allowGhostChat && !isLobby && !isGameOver
    );

    const totalUnread = useMemo(
      () => unreadByChannel.PUBLIC + unreadByChannel.WEREWOLF + unreadByChannel.GHOST,
      [unreadByChannel]
    );

    useEffect(() => {
      onUnreadCountChange?.(totalUnread);
    }, [totalUnread, onUnreadCountChange]);

    // Auto-switch channels on death or NIGHT_WEREWOLF
    useEffect(() => {
      const prevAlive = prevIsAliveRef.current;
      const prevPhase = prevPhaseRef.current;

      if (prevAlive === true && isDead && allowGhostChat) {
        setActiveChannel('GHOST');
      } else if (isNecroNightChat && prevPhase !== 'NIGHT_NECROMANCER' && allowGhostChat) {
        setActiveChannel('GHOST');
      } else if (
        room.phase === 'NIGHT_WEREWOLF' &&
        prevPhase !== 'NIGHT_WEREWOLF' &&
        isAlive &&
        isWolfPack
      ) {
        setActiveChannel('WEREWOLF');
      } else if (activeChannel === 'WEREWOLF' && !isWolfPack) {
        setActiveChannel('PUBLIC');
      } else if (activeChannel === 'GHOST' && !canAccessGhostChannel) {
        setActiveChannel('PUBLIC');
      }

      prevIsAliveRef.current = me?.isAlive;
      prevPhaseRef.current = room.phase;
    }, [
      room.phase,
      isAlive,
      isDead,
      isNecroNightChat,
      canAccessGhostChannel,
      isWolfPack,
      allowGhostChat,
      activeChannel,
      me?.isAlive,
    ]);

    // Track per-channel unread counts
    useEffect(() => {
      if (messages.length === 0) {
        seenMessageIdsRef.current.clear();
        setUnreadByChannel({ PUBLIC: 0, WEREWOLF: 0, GHOST: 0 });
        return;
      }

      const deltas: Record<ChannelType, number> = { PUBLIC: 0, WEREWOLF: 0, GHOST: 0 };
      for (const msg of messages) {
        if (seenMessageIdsRef.current.has(msg.id)) continue;
        seenMessageIdsRef.current.add(msg.id);

        if (
          msg.senderId === myPlayerId ||
          (msg.senderId === 'necromancer_anon' && privateState?.role === 'NECROMANCER')
        ) {
          continue;
        }
        let targetChannel: ChannelType | null = null;
        if (msg.channel === 'PUBLIC' || msg.channel === 'SYSTEM') {
          targetChannel = 'PUBLIC';
        } else if (msg.channel === 'WEREWOLF' && isWolfPack) {
          targetChannel = 'WEREWOLF';
        } else if (msg.channel === 'GHOST' && canAccessGhostChannel) {
          targetChannel = 'GHOST';
        }
        if (targetChannel && (!isChatVisible || activeChannel !== targetChannel)) {
          deltas[targetChannel] += 1;
        }
      }

      if (seenMessageIdsRef.current.size > 400) {
        seenMessageIdsRef.current = new Set(messages.map((m) => m.id));
      }

      if (deltas.PUBLIC > 0 || deltas.WEREWOLF > 0 || deltas.GHOST > 0) {
        setUnreadByChannel((prev) => ({
          PUBLIC: prev.PUBLIC + deltas.PUBLIC,
          WEREWOLF: prev.WEREWOLF + deltas.WEREWOLF,
          GHOST: prev.GHOST + deltas.GHOST,
        }));
      }
    }, [
      messages,
      isChatVisible,
      activeChannel,
      myPlayerId,
      isWolfPack,
      canAccessGhostChannel,
      privateState?.role,
    ]);

    useEffect(() => {
      if (isChatVisible) {
        setUnreadByChannel((prev) => {
          if (prev[activeChannel] === 0) return prev;
          return { ...prev, [activeChannel]: 0 };
        });
      }
    }, [isChatVisible, activeChannel]);

    const filteredMessages = useMemo(
      () =>
        messages.filter((msg) =>
          activeChannel === 'PUBLIC'
            ? msg.channel === 'PUBLIC' || msg.channel === 'SYSTEM'
            : msg.channel === activeChannel
        ),
      [messages, activeChannel]
    );

    useEffect(() => {
      if (isChatVisible) {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      }
    }, [filteredMessages.length, activeChannel, isChatVisible]);

    const { canSend, lockHint } = useMemo(() => {
      if (activeChannel === 'PUBLIC') {
        if (isLobby || isGameOver) return { canSend: true, lockHint: '' };
        if (!me?.isAlive) return { canSend: false, lockHint: 'Hồn ma không thể chat công khai' };
        if (isSilenced) return { canSend: false, lockHint: 'Bạn đang bị yểm bùa câm' };
        if (isRoleReveal) return { canSend: false, lockHint: 'Đang phân vai...' };
        if (isNight) return { canSend: false, lockHint: 'Ban đêm không thể chat công khai' };
        return { canSend: true, lockHint: '' };
      }
      if (activeChannel === 'WEREWOLF') {
        if (isCursedSilence) return { canSend: false, lockHint: 'Đêm Tĩnh Lặng: khóa kênh Sói' };
        if (!me?.isAlive) return { canSend: false, lockHint: 'Hồn ma không thể chat kênh Sói' };
        if (!isNight) return { canSend: false, lockHint: 'Bầy Sói chỉ bàn bạc ban đêm' };
        return { canSend: true, lockHint: '' };
      }
      if (!allowGhostChat) return { canSend: false, lockHint: 'Kênh Hồn Ma đang tắt' };
      if (!isDead && !isNecroNightChat) return { canSend: false, lockHint: 'Chỉ dành cho Hồn Ma' };
      if (isLobby || isGameOver) return { canSend: false, lockHint: 'Chỉ mở trong trận đấu' };
      return { canSend: true, lockHint: '' };
    }, [
      activeChannel,
      isLobby,
      isGameOver,
      isRoleReveal,
      isNight,
      isSilenced,
      isCursedSilence,
      allowGhostChat,
      me?.isAlive,
      isDead,
      isNecroNightChat,
    ]);

    const handleSubmit = (e: React.FormEvent) => {
      e.preventDefault();
      const trimmed = inputText.trim();
      if (!trimmed || !canSend) return;
      onSendMessage(activeChannel, trimmed);
      setInputText('');
    };

    // Intel data
    const myRoleInfo = privateState?.role ? ROLE_INFO[privateState.role] : null;
    const werewolfTeammates = useMemo(() => {
      const ids = privateState?.werewolfTeammateIds ?? [];
      if (ids.length === 0) return [];
      const set = new Set(ids);
      return room.players.filter((p) => p.id !== myPlayerId && set.has(p.id));
    }, [room.players, privateState?.werewolfTeammateIds, myPlayerId]);

    const seerHistory = privateState?.seerHistory ?? [];
    const wolfSeerHistory = privateState?.wolfSeerHistory ?? [];
    const mediumHistory = privateState?.mediumHistory ?? [];
    const detectiveHistory = privateState?.detectiveHistory ?? [];
    const intelCount =
      seerHistory.length +
      wolfSeerHistory.length +
      mediumHistory.length +
      detectiveHistory.length +
      (privateState?.privateNotices?.length ?? 0);

    // Aura data
    const currentAuraPose: AuraPoseId = me?.appearance?.auraPose ?? 'none';
    const currentAuraEmote: AuraEmoteId = me?.appearance?.auraEmote ?? 'none';
    const currentCharacterSkin = me?.appearance?.characterSkin ?? 'none';
    const currentSkinLabel = useMemo(() => {
      return (
        CHARACTER_SKIN_OPTIONS.find((s) => s.value === currentCharacterSkin)?.label ??
        currentCharacterSkin
      );
    }, [currentCharacterSkin]);
    const isFocusedOnMe = Boolean(myPlayerId && focusedPlayerId === myPlayerId);
    const dualFormMeta = isDualFormSkin(currentCharacterSkin)
      ? DUAL_FORM_SKINS[currentCharacterSkin]
      : null;
    const currentFormIndex: CharacterFormIndex = me?.appearance?.characterForm === 1 ? 1 : 0;
    const currentEmoteMeta =
      AURA_EMOTE_OPTIONS.find((item) => item.value === currentAuraEmote) ?? AURA_EMOTE_OPTIONS[0];
    const activeTrackId = emoteMusicSnapshot?.activeTrackId ?? currentEmoteMeta?.trackId ?? null;
    const activeTrack = activeTrackId ? EMOTE_MUSIC_TRACKS[activeTrackId] : null;
    const isMusicPlaying = Boolean(
      emoteMusicSnapshot?.isPlaying && emoteMusicSnapshot.activeTrackId
    );
    const showMusicBanner = Boolean(isMusicPlaying && activeTrack && activeTrack.kind !== 'sfx');

    const exclusiveEmotes = useMemo(
      () => AURA_EMOTE_OPTIONS.filter((emote) => emote.characterSkin === currentCharacterSkin),
      [currentCharacterSkin]
    );
    const universalEmotes = useMemo(
      () => AURA_EMOTE_OPTIONS.filter((emote) => !emote.characterSkin),
      []
    );
    const youtubeTracks = useMemo(
      () => Object.values(EMOTE_MUSIC_TRACKS).filter((track) => Boolean(track.youtubeUrl)),
      []
    );

    const tabs = useMemo(
      () => [
        {
          id: 'chat',
          label: 'Chat',
          icon: <MessageSquare className="h-3.5 w-3.5" />,
          badge: totalUnread > 0 ? (totalUnread > 99 ? '99+' : totalUnread) : undefined,
        },
        {
          id: 'intel',
          label: 'Tình báo',
          icon: <ScrollText className="h-3.5 w-3.5" />,
          badge: intelCount > 0 ? intelCount : undefined,
        },
        {
          id: 'aura',
          label: 'Aura',
          icon: <Sparkles className="h-3.5 w-3.5" />,
        },
      ],
      [totalUnread, intelCount]
    );

    const chatBody = (
      <div className="flex h-full min-h-0 flex-col">
        {/* Channel Switcher */}
        <div className="flex items-center gap-1 border-b-2 border-[var(--ink-hairline)] bg-[var(--paper-ivory)] px-2.5 py-2 shrink-0">
          <button
            type="button"
            onClick={() => setActiveChannel('PUBLIC')}
            data-keep-ink={activeChannel === 'PUBLIC' ? 'true' : undefined}
            className={`flex flex-1 min-h-[34px] sm:min-h-[28px] items-center justify-center gap-1 rounded-lg border-2 px-2 py-1 text-[11px] font-extrabold transition-colors ${
              activeChannel === 'PUBLIC'
                ? 'border-[var(--border-solid-btn)] bg-[var(--gold-main)] text-[#241C14] shadow-paper-xs'
                : 'border-transparent text-[var(--ink-secondary)] hover:border-[var(--border-ink)] hover:bg-[var(--paper-cream)]'
            }`}
          >
            <MessageSquare className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span>Làng</span>
            {unreadByChannel.PUBLIC > 0 && (
              <span className="rounded bg-[var(--vermilion-fill)] px-1 font-mono-code text-[9px] text-white">
                {unreadByChannel.PUBLIC}
              </span>
            )}
          </button>

          {isWolfPack && (
            <button
              type="button"
              onClick={() => setActiveChannel('WEREWOLF')}
              className={`flex flex-1 min-h-[34px] sm:min-h-[28px] items-center justify-center gap-1 rounded-lg border-2 px-2 py-1 text-[11px] font-extrabold transition-colors ${
                activeChannel === 'WEREWOLF'
                  ? 'border-[var(--border-solid-btn)] bg-[var(--vermilion-fill)] text-white shadow-paper-xs'
                  : 'border-transparent text-[var(--vermilion-ink)] hover:border-[var(--vermilion-fill)] hover:bg-[var(--vermilion-paper)]'
              }`}
            >
              {isCursedSilence ? (
                <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
              ) : (
                <Flame className="h-3 w-3 shrink-0" aria-hidden="true" />
              )}
              <span>Sói</span>
              {unreadByChannel.WEREWOLF > 0 && (
                <span className="rounded bg-[var(--vermilion-fill)] px-1 font-mono-code text-[9px] text-white">
                  {unreadByChannel.WEREWOLF}
                </span>
              )}
            </button>
          )}

          {(isDead || isNecroNightChat) && allowGhostChat && (
            <button
              type="button"
              onClick={() => setActiveChannel('GHOST')}
              className={`flex flex-1 min-h-[34px] sm:min-h-[28px] items-center justify-center gap-1 rounded-lg border-2 px-2 py-1 text-[11px] font-extrabold transition-colors ${
                activeChannel === 'GHOST'
                  ? 'border-[var(--border-solid-btn)] bg-[var(--sky-fill)] text-white shadow-paper-xs'
                  : 'border-transparent text-[var(--sky-ink)] hover:border-[var(--sky-fill)] hover:bg-[var(--sky-paper)]'
              }`}
            >
              <Ghost className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>Hồn Ma</span>
              {unreadByChannel.GHOST > 0 && (
                <span className="rounded bg-[var(--sky-fill)] px-1 font-mono-code text-[9px] text-white">
                  {unreadByChannel.GHOST}
                </span>
              )}
            </button>
          )}
        </div>

        {/* Message List */}
        {activeChannel === 'GHOST' && (isNecroNightChat || (isDead && room.necromancerLockdownActive)) && (
          <div className="mx-2.5 mt-2 rounded-lg border border-purple-400/50 bg-purple-950/30 px-2.5 py-1.5 text-[11px] font-bold text-purple-200 leading-snug">
            {isNecroNightChat
              ? "🕯️ Bạn đang chat ẨN DANH dưới tên 'Kẻ Chiêu Hồn 🕯️' — người chết không thấy tên thật của bạn."
              : '🕯️ Có Chiêu Hồn Sư trong trận: khóa xem vai trò nhưng vẫn chat hồn ma bình thường!'}
          </div>
        )}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain custom-scrollbar p-2.5 space-y-2">
          {filteredMessages.length === 0 ? (
            <div className="flex h-40 items-center justify-center text-center text-xs font-semibold text-[var(--ink-muted)]">
              Chưa có tin nhắn.
            </div>
          ) : (
            filteredMessages.map((msg) => {
              if (msg.channel === 'SYSTEM') {
                return (
                  <div key={msg.id} className="log-row-virtual flex justify-center py-0.5">
                    <span className="rounded-lg border-[1.5px] border-[var(--border-gold)] bg-[var(--paper-gold-tint)] px-2.5 py-1 text-center text-[11px] font-bold leading-snug text-[var(--gold-text)]">
                      {msg.text}
                    </span>
                  </div>
                );
              }

              const isAnonNecroMe = Boolean(
                msg.senderId === 'necromancer_anon' && privateState?.role === 'NECROMANCER'
              );
              const isMe = Boolean((msg.senderId && msg.senderId === myPlayerId) || isAnonNecroMe);
              const timeLabel = formatTime(msg.timestamp);
              const bubbleClass =
                msg.channel === 'WEREWOLF'
                  ? 'border-[var(--vermilion-fill)] bg-[var(--vermilion-paper)] text-[var(--vermilion-ink)]'
                  : msg.channel === 'GHOST'
                    ? 'border-[var(--sky-fill)] bg-[var(--sky-paper)] text-[var(--sky-ink)]'
                    : isMe
                      ? 'border-[var(--border-gold)] bg-[var(--paper-gold-tint)] text-[var(--ink-primary)]'
                      : 'border-[var(--border-ink)] bg-[var(--paper-ivory)] text-[var(--ink-primary)]';

              return (
                <div
                  key={msg.id}
                  className={`log-row-virtual flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`mb-0.5 flex items-center gap-1.5 text-[10px] font-bold ${
                      isMe ? 'flex-row-reverse' : 'flex-row'
                    }`}
                  >
                    <span className="text-[var(--ink-secondary)]">
                      {isAnonNecroMe
                        ? 'Bạn (Kẻ Chiêu Hồn 🕯️)'
                        : isMe
                          ? 'Bạn'
                          : msg.senderName || 'Ẩn danh'}
                    </span>
                    {timeLabel && (
                      <span className="font-mono-code text-[10px] text-[var(--ink-muted)]">
                        {timeLabel}
                      </span>
                    )}
                  </div>
                  <div
                    className={`max-w-[88%] break-words rounded-xl border-2 px-2.5 py-1.5 text-xs font-semibold leading-snug shadow-paper-xs ${bubbleClass}`}
                  >
                    {msg.text}
                  </div>
                </div>
              );
            })
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input Footer */}
        <div
          className="border-t-2 border-[var(--border-ink)] bg-[var(--paper-ivory)] px-2 pt-2 shrink-0"
          style={{
            paddingBottom: 'calc(var(--keyboard-inset, 0px) + var(--safe-bottom, 0px) + 0.5rem)',
          }}
        >
          {canSend ? (
            <form onSubmit={handleSubmit} className="flex items-center gap-1.5 min-w-0">
              <GameInput
                aria-label="Nhập tin nhắn"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                maxLength={300}
                placeholder={
                  activeChannel === 'WEREWOLF'
                    ? 'Nhắn cho Bầy Sói...'
                    : activeChannel === 'GHOST'
                      ? isNecroNightChat
                        ? 'Hỏi thăm linh hồn (ẩn danh)...'
                        : 'Tán gẫu / cà khịa trong phòng Hồn Ma...'
                      : 'Nhắn tin cho Làng...'
                }
                containerClassName="min-w-0 flex-1"
              />
              <GameButton
                type="submit"
                variant="gold"
                size="icon"
                disabled={!inputText.trim()}
                aria-label="Gửi tin nhắn"
              >
                <Send className="h-4 w-4" />
              </GameButton>
            </form>
          ) : (
            <div className="flex items-center justify-center gap-1.5 rounded-lg border-2 border-[var(--ink-hairline)] bg-[var(--paper-parchment)] px-2.5 py-2 text-[11px] font-bold text-[var(--ink-secondary)]">
              <Lock className="h-3.5 w-3.5 shrink-0 text-[var(--gold-text)]" aria-hidden="true" />
              <span className="truncate">{lockHint}</span>
            </div>
          )}
        </div>
      </div>
    );

    const intelBody = (
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain custom-scrollbar p-3 pb-[calc(var(--safe-bottom,0px)+0.75rem)] space-y-3 text-xs">
        {privateState && myRoleInfo ? (
          <>
            <div className="rounded-xl border-2 border-[var(--border-ink)] bg-[var(--paper-gold-tint)] p-3 shadow-paper-xs space-y-2">
              <div className="flex items-center gap-2.5">
                <IconMedallion variant="gold" size="sm">
                  {renderRoleIconByKey(myRoleInfo.iconKey, 'h-4 w-4')}
                </IconMedallion>
                <div className="min-w-0">
                  <h3 className="font-display text-sm font-extrabold text-[var(--ink-primary)] truncate">
                    {myRoleInfo.name}
                  </h3>
                  <p className="text-[11px] font-bold text-[var(--gold-text)]">
                    {myRoleInfo.factionLabel}
                  </p>
                </div>
              </div>
              <p className="text-[11px] font-semibold leading-relaxed text-[var(--ink-secondary)]">
                {myRoleInfo.description}
              </p>
            </div>

            <div className="space-y-1.5">
              {werewolfTeammates.length > 0 && (
                <div className="rounded-lg border-2 border-[var(--vermilion-fill)] bg-[var(--vermilion-paper)] px-2.5 py-2 text-[var(--vermilion-ink)]">
                  <div className="flex items-center gap-1.5 font-extrabold">
                    <Skull className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Đồng đội Ma Sói:</span>
                  </div>
                  <p className="mt-0.5 font-bold">
                    {werewolfTeammates.map((w) => w.name).join(', ')}
                  </p>
                </div>
              )}

              {privateState.loverName && (
                <div className="flex items-center justify-between gap-2 rounded-lg border-2 border-[var(--vermilion-fill)] bg-[var(--vermilion-paper)] px-2.5 py-2 font-bold text-[var(--vermilion-ink)]">
                  <span className="inline-flex items-center gap-1.5 truncate">
                    <Heart className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">Cặp Đôi: {privateState.loverName}</span>
                  </span>
                  {privateState.loversMixedFaction && (
                    <GameBadge variant="vermilion" size="sm">
                      Phe Thứ 3
                    </GameBadge>
                  )}
                </div>
              )}

              {privateState.turnedWerewolf && (
                <div className="flex items-center gap-1.5 rounded-lg border-2 border-[var(--vermilion-fill)] bg-[var(--vermilion-paper)] px-2.5 py-2 font-bold text-[var(--vermilion-ink)]">
                  <Flame className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Đã hóa Ma Sói</span>
                </div>
              )}

              {privateState.role === 'ELDER' && (
                <div className="flex items-center gap-1.5 rounded-lg border-2 border-[var(--jade-fill)] bg-[var(--jade-paper)] px-2.5 py-2 font-bold text-[var(--jade-ink)]">
                  <Shield className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Mạng Già Làng: {privateState.elderLives ?? 2}/2</span>
                </div>
              )}

              {privateState.role === 'APPRENTICE_SEER' && !privateState.turnedWerewolf && (
                <div className="flex items-center gap-1.5 rounded-lg border-2 border-[var(--border-gold)] bg-[var(--paper-gold-tint)] px-2.5 py-2 font-bold text-[var(--gold-text)]">
                  <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {privateState.isApprenticePromoted
                      ? 'Đã kế thừa sức mạnh Tiên Tri (Soi mỗi đêm)'
                      : 'Đang tập sự — Sẽ kế thừa khi Tiên Tri ngã xuống'}
                  </span>
                </div>
              )}

              {privateState.role === 'EXECUTIONER' && !privateState.turnedWerewolf && (
                <div className="flex items-center gap-1.5 rounded-lg border-2 border-[var(--vermilion-fill)] bg-[var(--vermilion-paper)] px-2.5 py-2 font-bold text-[var(--vermilion-ink)]">
                  <Skull className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {privateState.executionerTargetName
                      ? `Mục tiêu treo cổ: ${privateState.executionerTargetName}`
                      : 'Mục tiêu đã chết — Hóa thành Thằng Ngố (bị treo để thắng)'}
                  </span>
                </div>
              )}

              {privateState.role === 'WITCH' && (
                <div className="flex flex-wrap items-center gap-1.5 rounded-lg border-2 border-[var(--border-ink)] bg-[var(--paper-ivory)] px-2.5 py-2">
                  <FlaskConical className="h-3.5 w-3.5 text-[var(--jade-ink)]" aria-hidden="true" />
                  <GameBadge
                    variant={privateState.witchPotions.hasHeal ? 'jade' : 'paper'}
                    size="sm"
                  >
                    Cứu: {privateState.witchPotions.hasHeal ? 'Còn' : 'Hết'}
                  </GameBadge>
                  <GameBadge
                    variant={privateState.witchPotions.hasPoison ? 'vermilion' : 'paper'}
                    size="sm"
                  >
                    Độc: {privateState.witchPotions.hasPoison ? 'Còn' : 'Hết'}
                  </GameBadge>
                </div>
              )}

              {privateState.villagerPowersDisabled && (
                <div className="flex items-center gap-1.5 rounded-lg border-2 border-[var(--border-gold)] bg-[var(--paper-gold-tint)] px-2.5 py-2 font-bold text-[var(--gold-text)]">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Chức năng phe Dân đã bị khóa</span>
                </div>
              )}

              {privateState.dousedPlayerIds.length > 0 && (
                <div className="rounded-lg border-2 border-[var(--border-gold)] bg-[var(--paper-gold-tint)] px-2.5 py-2 text-[var(--gold-text)]">
                  <div className="flex items-center gap-1 font-extrabold">
                    <Droplets className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Đã tẩm xăng:</span>
                  </div>
                  <p className="mt-0.5 font-bold">
                    {privateState.dousedPlayerIds.map((id) => getPlayerName(id)).join(', ')}
                  </p>
                </div>
              )}

              {(privateState.isCharmed || privateState.charmedPeerNames.length > 0) && (
                <div className="rounded-lg border-2 border-[var(--sky-fill)] bg-[var(--sky-paper)] px-2.5 py-2 text-[var(--sky-ink)]">
                  <div className="flex items-center gap-1 font-extrabold">
                    <Music className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {privateState.role === 'PIPER' ? 'Đã mê hoặc:' : 'Đồng minh thôi miên:'}
                    </span>
                  </div>
                  <p className="mt-0.5 font-bold">
                    {privateState.charmedPeerNames.length > 0
                      ? privateState.charmedPeerNames.join(', ')
                      : 'Chưa có'}
                  </p>
                </div>
              )}
            </div>

            {intelCount > 0 && (
              <div className="space-y-1.5 border-t-2 border-[var(--ink-hairline)] pt-2.5">
                <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-[var(--gold-text)]">
                  <ScrollText className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Nhật ký tình báo ({intelCount})</span>
                </div>

                {seerHistory.map((item, idx) => (
                  <div
                    key={`seer-${idx}`}
                    className="log-row-virtual rounded-lg border-2 border-[var(--border-ink)] bg-[var(--paper-ivory)] px-2.5 py-1.5 font-semibold text-[var(--ink-primary)]"
                  >
                    <span className="font-mono-code font-bold text-[var(--gold-text)]">
                      Đêm {item.dayNumber}:{' '}
                    </span>
                    <strong>{item.targetName}</strong> →{' '}
                    <strong
                      className={
                        item.isWerewolf ? 'text-[var(--vermilion-ink)]' : 'text-[var(--jade-ink)]'
                      }
                    >
                      {item.isWerewolf ? 'Ma Sói' : 'Phe Thiện'}
                    </strong>
                  </div>
                ))}

                {wolfSeerHistory.map((item, idx) => (
                  <div
                    key={`wseer-${idx}`}
                    className="log-row-virtual rounded-lg border-2 border-[var(--vermilion-fill)] bg-[var(--vermilion-paper)] px-2.5 py-1.5 font-semibold text-[var(--vermilion-ink)]"
                  >
                    <span className="font-mono-code font-bold">Đêm {item.dayNumber}: </span>
                    <strong>{item.targetName}</strong> là{' '}
                    <strong>{ROLE_INFO[item.role]?.name ?? item.roleName}</strong>
                  </div>
                ))}

                {mediumHistory.map((item, idx) => (
                  <div
                    key={`med-${idx}`}
                    className="log-row-virtual rounded-lg border-2 border-[var(--sky-fill)] bg-[var(--sky-paper)] px-2.5 py-1.5 font-semibold text-[var(--sky-ink)]"
                  >
                    <span className="font-mono-code font-bold">Đêm {item.dayNumber}: </span>
                    Hồn <strong>{item.targetName}</strong> là{' '}
                    <strong>{ROLE_INFO[item.role]?.name ?? item.roleName}</strong>
                  </div>
                ))}

                {detectiveHistory.map((item, idx) => (
                  <div
                    key={`det-${idx}`}
                    className="log-row-virtual rounded-lg border-2 border-[var(--sky-fill)] bg-[var(--sky-paper)] px-2.5 py-1.5 font-semibold text-[var(--sky-ink)]"
                  >
                    <span className="font-mono-code font-bold">Đêm {item.dayNumber}: </span>
                    <strong>{item.targetNames[0]}</strong> &amp;{' '}
                    <strong>{item.targetNames[1]}</strong> →{' '}
                    <strong
                      className={
                        item.sameFaction ? 'text-[var(--jade-ink)]' : 'text-[var(--vermilion-ink)]'
                      }
                    >
                      {item.sameFaction ? 'CÙNG PHE' : 'KHÁC PHE'}
                    </strong>
                  </div>
                ))}

                {privateState.privateNotices.map((notice, idx) => (
                  <div
                    key={`notice-${idx}`}
                    className="log-row-virtual rounded-lg border-2 border-[var(--border-gold)] bg-[var(--paper-gold-tint)] px-2.5 py-1.5 font-semibold text-[var(--ink-primary)]"
                  >
                    {notice}
                  </div>
                ))}
              </div>
            )}
          </>
        ) : (
          <p className="py-8 text-center font-semibold text-[var(--ink-muted)]">
            Chưa có thông tin vai trò.
          </p>
        )}
      </div>
    );

    const auraBody = (
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain custom-scrollbar p-3 pb-[calc(var(--safe-bottom,0px)+0.75rem)] space-y-3.5">
        {onFocusPlayer && me && (
          <GameButton
            variant={isFocusedOnMe ? 'gold' : 'lacquer'}
            size="sm"
            fullWidth
            data-testid="aura-focus-self-btn"
            aria-pressed={isFocusedOnMe}
            leftIcon={<ZoomIn className="h-4 w-4" />}
            onClick={() => {
              if (isFocusedOnMe) {
                onFocusPlayer(null);
              } else {
                onFocusPlayer(myPlayerId);
                if (!effectiveIsDesktop) onCloseMobile();
              }
            }}
          >
            {isFocusedOnMe ? 'Quay lại toàn cảnh' : 'Soi bản thân (3D)'}
          </GameButton>
        )}

        {((showMusicBanner && activeTrack) || currentAuraEmote !== 'none') && (
          <div className="flex items-center justify-between gap-2 rounded-xl border-2 border-[var(--border-gold)] bg-[var(--paper-gold-tint)] p-2.5">
            <div className="flex min-w-0 items-center gap-2">
              <Music className="h-4 w-4 shrink-0 text-[var(--gold-text)]" aria-hidden="true" />
              <div className="min-w-0">
                <p className="truncate text-xs font-extrabold text-[var(--ink-primary)]">
                  {showMusicBanner && activeTrack ? activeTrack.title : currentEmoteMeta.label}
                </p>
                <p className="truncate text-[10px] font-bold text-[var(--ink-secondary)]">
                  {showMusicBanner && activeTrack ? activeTrack.artist : 'Đang biểu diễn Emote'}
                </p>
              </div>
            </div>
            <GameButton
              size="sm"
              variant="vermilion"
              onClick={() => onSetAuraState({ auraEmote: 'none' })}
              leftIcon={<Square className="h-3 w-3 fill-current" />}
            >
              Dừng
            </GameButton>
          </div>
        )}

        {dualFormMeta && (
          <div className="space-y-1.5 rounded-xl border-2 border-[var(--vermilion-fill)] bg-[var(--vermilion-paper)] p-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[var(--vermilion-ink)]">
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Chuyển Dạng</span>
              </span>
              <GameBadge variant="vermilion" size="sm">
                Form {currentFormIndex}
              </GameBadge>
            </div>
            <GameButton
              size="sm"
              variant="vermilion"
              fullWidth
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
              onClick={() => onSetAuraState({ auraEmote: dualFormMeta.toggleEmote })}
            >
              Đổi sang {dualFormMeta.forms[currentFormIndex === 0 ? 1 : 0].label}
            </GameButton>
          </div>
        )}

        {/* Aura Poses */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-[var(--ink-secondary)]">
            <span>Tư thế Aura</span>
            <span className="text-[var(--gold-text)]">
              {AURA_POSE_OPTIONS.find((p) => p.value === currentAuraPose)?.label ?? 'Tự nhiên'}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {AURA_POSE_OPTIONS.map((pose) => {
              const active = currentAuraPose === pose.value;
              return (
                <button
                  key={pose.value}
                  type="button"
                  aria-pressed={active}
                  data-keep-ink={active ? 'true' : undefined}
                  onClick={() =>
                    onSetAuraState({
                      auraPose: active && pose.value !== 'none' ? 'none' : pose.value,
                    })
                  }
                  className={`flex min-h-[38px] items-center gap-1.5 rounded-lg border-2 px-2 py-1 text-left transition-colors ${
                    active
                      ? 'border-[var(--border-solid-btn)] bg-[var(--gold-main)] text-[#241C14] shadow-paper-xs'
                      : 'border-[var(--border-ink)] bg-[var(--paper-ivory)] text-[var(--ink-primary)] hover:bg-[var(--paper-gold-tint)]'
                  }`}
                >
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full border border-[var(--border-ink)]"
                    style={{ backgroundColor: pose.accentColor }}
                    aria-hidden="true"
                  />
                  <span className="truncate text-[11px] font-extrabold">{pose.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Exclusive Signature Emotes */}
        {exclusiveEmotes.length > 0 && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-[var(--gold-text)]">
              <span className="inline-flex items-center gap-1">
                <Zap className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Chiêu Cuối</span>
              </span>
              <span className="truncate text-[var(--ink-secondary)]">{currentSkinLabel}</span>
            </div>
            <div className="space-y-1.5">
              {exclusiveEmotes.map((emote) => {
                const active = currentAuraEmote === emote.value;
                const signatureSpec = CHARACTER_SIGNATURE_META[emote.value];
                if (signatureSpec) {
                  return (
                    <button
                      key={emote.value}
                      type="button"
                      data-testid={`hud-signature-emote-${emote.value}`}
                      aria-pressed={active}
                      data-keep-ink={active ? 'true' : undefined}
                      onClick={() =>
                        onSetAuraState({ auraEmote: active ? 'none' : emote.value })
                      }
                      className={`game-btn-sheen flex w-full flex-col gap-1 rounded-xl border-2 px-3 py-2 text-left shadow-paper-xs transition-colors ${
                        active
                          ? 'border-[var(--border-solid-btn)] bg-[var(--gold-main)] text-[#241C14]'
                          : 'border-[var(--border-gold)] bg-[var(--paper-gold-tint)] text-[var(--ink-primary)] hover:border-[var(--border-ink)]'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <span className="truncate text-xs font-extrabold">{emote.label}</span>
                        <span className="inline-flex shrink-0 items-center gap-1 text-[10px] font-extrabold">
                          <Volume2 className="h-3 w-3" aria-hidden="true" />
                          {active && <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />}
                        </span>
                      </div>
                      <p className="truncate text-[10px] font-bold opacity-85">
                        「{signatureSpec.japaneseLine}」
                      </p>
                    </button>
                  );
                }

                return (
                  <button
                    key={emote.value}
                    type="button"
                    aria-pressed={emote.isFormToggle ? undefined : active}
                    onClick={() =>
                      onSetAuraState({
                        auraEmote:
                          !emote.isFormToggle && active ? 'none' : emote.value,
                      })
                    }
                    className={`flex min-h-[38px] w-full items-center justify-between gap-2 rounded-lg border-2 px-2.5 py-1.5 text-left transition-colors ${
                      active
                        ? 'border-[var(--vermilion-fill)] bg-[var(--vermilion-paper)] text-[var(--vermilion-ink)]'
                        : 'border-[var(--border-ink)] bg-[var(--paper-ivory)] text-[var(--ink-primary)] hover:bg-[var(--paper-gold-tint)]'
                    }`}
                  >
                    <span className="truncate text-xs font-bold">{emote.label}</span>
                    {emote.isFormToggle ? (
                      <RefreshCw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    ) : active ? (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Universal Emotes */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-[var(--ink-secondary)]">
            <span>Emote &amp; Nhạc</span>
            <span className="text-[var(--gold-text)]">{currentEmoteMeta.label}</span>
          </div>
          <div className="space-y-1">
            {universalEmotes.map((emote) => {
              const active = currentAuraEmote === emote.value;
              return (
                <button
                  key={emote.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() =>
                    onSetAuraState({
                      auraEmote:
                        active && emote.value !== 'none' ? 'none' : emote.value,
                    })
                  }
                  className={`flex min-h-[36px] w-full items-center justify-between gap-2 rounded-lg border-2 px-2.5 py-1 text-left transition-colors ${
                    active
                      ? 'border-[var(--jade-fill)] bg-[var(--jade-paper)] text-[var(--jade-ink)]'
                      : 'border-[var(--border-ink)] bg-[var(--paper-ivory)] text-[var(--ink-primary)] hover:bg-[var(--paper-gold-tint)]'
                  }`}
                >
                  <span className="inline-flex items-center gap-2 min-w-0">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full border border-[var(--border-ink)]"
                      style={{ backgroundColor: emote.accentColor }}
                      aria-hidden="true"
                    />
                    <span className="truncate text-xs font-bold">{emote.label}</span>
                  </span>
                  {active && <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                </button>
              );
            })}
          </div>
        </div>

        {youtubeTracks.length > 0 && (
          <div className="border-t-2 border-[var(--ink-hairline)] pt-2.5 space-y-1">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--ink-muted)]">
              Nhạc tham chiếu
            </span>
            {youtubeTracks.map((track) => (
              <a
                key={track.id}
                href={track.youtubeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border-ink)] bg-[var(--paper-ivory)] px-2 py-1 text-[11px] font-bold text-[var(--ink-secondary)] hover:bg-[var(--paper-gold-tint)] hover:text-[var(--ink-primary)]"
              >
                <span className="truncate">{track.title}</span>
                <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
              </a>
            ))}
          </div>
        )}
      </div>
    );

    const panelContent = (
      <div className="flex h-full min-h-0 flex-col">
        <div className="border-b-2 border-[var(--border-ink)] bg-[var(--paper-ivory)] px-2 py-2 shrink-0">
          <GameTabs
            tabs={tabs}
            activeTab={activeTab}
            onChange={(id) => onTabChange(id as RightPanelTab)}
            fullWidth
          />
        </div>
        {activeTab === 'chat' && chatBody}
        {activeTab === 'intel' && intelBody}
        {activeTab === 'aura' && auraBody}
      </div>
    );

    // Mobile/Tablet & Mobile Landscape Overlay Drawer (< 1120px or isMobileLandscape)
    if (!effectiveIsDesktop) {
      return (
        <GameDrawer
          open={mobileOpen}
          onClose={onCloseMobile}
          side="right"
          title={
            activeTab === 'chat'
              ? 'Trò Chuyện'
              : activeTab === 'intel'
                ? 'Tình Báo'
                : 'Aura & Emote'
          }
          icon={
            activeTab === 'chat' ? (
              <MessageSquare className="h-4 w-4" />
            ) : activeTab === 'intel' ? (
              <ScrollText className="h-4 w-4" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )
          }
        >
          <div className="-m-3.5 flex h-[calc(100%+1.75rem)] flex-col">{panelContent}</div>
        </GameDrawer>
      );
    }

    // Desktop Collapsed Mini-Rail (48px)
    if (desktopCollapsed) {
      return (
        <aside
          aria-label="Thanh công cụ phải thu gọn"
          className="relative z-20 flex h-full w-[48px] shrink-0 flex-col items-center gap-2 border-l-2 border-[var(--border-ink)] bg-[var(--paper-cream)] py-2.5 shadow-paper-sm"
        >
          <GameButton
            size="icon"
            variant="gold"
            onClick={onToggleDesktopCollapse}
            aria-label="Mở rộng bảng phải"
            title="Mở rộng (])"
          >
            <ChevronLeft className="h-4 w-4" />
          </GameButton>

          <button
            type="button"
            onClick={() => {
              onTabChange('chat');
              onToggleDesktopCollapse();
            }}
            aria-label="Mở Chat"
            title="Chat [C]"
            className="relative flex h-9 w-9 items-center justify-center rounded-lg border-2 border-[var(--border-ink)] bg-[var(--paper-ivory)] text-[var(--ink-primary)] hover:bg-[var(--paper-gold-tint)]"
          >
            <MessageSquare className="h-4 w-4" />
            {totalUnread > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full border border-[var(--border-ink)] bg-[var(--vermilion-fill)] px-1 font-mono-code text-[9px] font-extrabold text-white">
                {totalUnread > 99 ? '99+' : totalUnread}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              onTabChange('intel');
              onToggleDesktopCollapse();
            }}
            aria-label="Mở Tình báo"
            title="Tình báo [R]"
            className="relative flex h-9 w-9 items-center justify-center rounded-lg border-2 border-[var(--border-ink)] bg-[var(--paper-ivory)] text-[var(--ink-primary)] hover:bg-[var(--paper-gold-tint)]"
          >
            <ScrollText className="h-4 w-4" />
            {intelCount > 0 && (
              <span
                data-keep-ink="true"
                className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full border border-[#241C14] bg-[#E5B33A] px-1 font-mono-code text-[9px] font-extrabold text-[#241C14]"
              >
                {intelCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              onTabChange('aura');
              onToggleDesktopCollapse();
            }}
            aria-label="Mở Aura"
            title="Aura [A]"
            className="relative flex h-9 w-9 items-center justify-center rounded-lg border-2 border-[var(--border-ink)] bg-[var(--paper-ivory)] text-[var(--ink-primary)] hover:bg-[var(--paper-gold-tint)]"
          >
            <Sparkles className="h-4 w-4 text-[var(--gold-text)]" />
          </button>
        </aside>
      );
    }

    // Desktop Docked Right Panel (304px)
    return (
      <aside
        aria-label="Bảng Chat, Tình báo và Aura"
        className="anime-paper-surface relative z-20 flex h-full w-[304px] shrink-0 flex-col border-l-2 border-[var(--border-ink)] bg-[var(--paper-cream)] shadow-paper-md"
      >
        <div className="flex items-center justify-between gap-2 border-b-2 border-[var(--border-ink)] bg-[var(--paper-ivory)] px-3 py-2 shrink-0">
          <span className="font-display text-xs font-extrabold uppercase tracking-wider text-[var(--ink-primary)]">
            Bảng Điều Khiển
          </span>
          <GameButton
            size="icon"
            variant="lacquer"
            onClick={onToggleDesktopCollapse}
            aria-label="Thu gọn bảng phải"
            title="Thu gọn (])"
          >
            <ChevronRight className="h-4 w-4" />
          </GameButton>
        </div>

        <div className="flex-1 min-h-0 flex flex-col">{panelContent}</div>
      </aside>
    );
  }
);

InGameRightPanel.displayName = 'InGameRightPanel';
export default InGameRightPanel;
