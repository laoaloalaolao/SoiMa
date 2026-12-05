import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Flame, Ghost, Heart, Lock, MessageSquare, Send } from 'lucide-react';
import type { ChatMessage, PrivatePlayerState, RoomState } from '../../types/game';
import { MysticBadge, MysticButton, MysticDrawer } from '../ui/MysticPrimitives';

export interface ChatPanelProps {
  room: RoomState;
  privateState: PrivatePlayerState | null;
  myPlayerId: string;
  messages: ChatMessage[];
  isOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  onUnreadCountChange?: (count: number) => void;
  onSendMessage: (channel: 'PUBLIC' | 'WEREWOLF' | 'GHOST', text: string) => void;
}

type ChannelType = 'PUBLIC' | 'WEREWOLF' | 'GHOST';

const formatTime = (timestamp?: number): string => {
  if (!timestamp) return '';
  const date = new Date(timestamp);
  return date.toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
  });
};

export const ChatPanel: React.FC<ChatPanelProps> = React.memo(function ChatPanel({
  room,
  privateState,
  myPlayerId,
  messages,
  isOpen: controlledOpen,
  onOpenChange,
  onUnreadCountChange,
  onSendMessage,
}) {
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = controlledOpen !== undefined ? controlledOpen : internalOpen;

  const setOpen = useCallback(
    (next: boolean) => {
      if (controlledOpen === undefined) {
        setInternalOpen(next);
      }
      onOpenChange?.(next);
    },
    [controlledOpen, onOpenChange]
  );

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

  const me = useMemo(
    () => room.players.find((p) => p.id === myPlayerId),
    [room.players, myPlayerId]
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

  const totalUnread = useMemo(
    () => unreadByChannel.PUBLIC + unreadByChannel.WEREWOLF + unreadByChannel.GHOST,
    [unreadByChannel]
  );

  useEffect(() => {
    onUnreadCountChange?.(totalUnread);
  }, [totalUnread, onUnreadCountChange]);

  // Auto-switch tabs on death or NIGHT_WEREWOLF start, and reset invalid tabs
  useEffect(() => {
    const prevAlive = prevIsAliveRef.current;
    const prevPhase = prevPhaseRef.current;

    if (prevAlive === true && isDead && allowGhostChat) {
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
    } else if (activeChannel === 'GHOST' && (!isDead || !allowGhostChat)) {
      setActiveChannel('PUBLIC');
    }

    prevIsAliveRef.current = me?.isAlive;
    prevPhaseRef.current = room.phase;
  }, [room.phase, isAlive, isDead, isWolfPack, allowGhostChat, activeChannel, me?.isAlive]);

  // Track per-channel unread counts by message ID (handles 200-message cap and resets)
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

      if (msg.senderId === myPlayerId) continue;
      let targetChannel: ChannelType | null = null;
      if (msg.channel === 'PUBLIC' || msg.channel === 'SYSTEM') {
        targetChannel = 'PUBLIC';
      } else if (msg.channel === 'WEREWOLF' && isWolfPack) {
        targetChannel = 'WEREWOLF';
      } else if (msg.channel === 'GHOST' && isDead && allowGhostChat) {
        targetChannel = 'GHOST';
      }
      if (targetChannel && (!isOpen || activeChannel !== targetChannel)) {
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
  }, [messages, isOpen, activeChannel, myPlayerId, isWolfPack, isDead, allowGhostChat]);

  // Clear active channel unread count when opened or switched
  useEffect(() => {
    if (isOpen) {
      setUnreadByChannel((prev) => {
        if (prev[activeChannel] === 0) return prev;
        return { ...prev, [activeChannel]: 0 };
      });
    }
  }, [isOpen, activeChannel]);

  const filteredMessages = useMemo(() => {
    return messages.filter((msg) => {
      if (activeChannel === 'PUBLIC') {
        return msg.channel === 'PUBLIC' || msg.channel === 'SYSTEM';
      }
      return msg.channel === activeChannel;
    });
  }, [messages, activeChannel]);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [filteredMessages.length, activeChannel, isOpen]);

  const { canSend, lockHint } = useMemo(() => {
    if (activeChannel === 'PUBLIC') {
      if (isLobby || isGameOver) {
        return { canSend: true, lockHint: '' };
      }
      if (!me?.isAlive) {
        return { canSend: false, lockHint: 'Hồn ma không thể chat với người sống' };
      }
      if (isSilenced) {
        return {
          canSend: false,
          lockHint: 'Bạn bị Pháp Sư Câm yểm bùa, không thể trò chuyện hôm nay',
        };
      }
      if (isRoleReveal) {
        return { canSend: false, lockHint: 'Đang phân vai, vui lòng chờ...' };
      }
      if (isNight) {
        return { canSend: false, lockHint: 'Ban đêm không thể nói chuyện công khai' };
      }
      return { canSend: true, lockHint: '' };
    }

    if (activeChannel === 'WEREWOLF') {
      if (isCursedSilence) {
        return {
          canSend: false,
          lockHint: 'Sự kiện Đêm Tĩnh Lặng: Kênh Bầy Sói bị khóa đêm nay!',
        };
      }
      if (!me?.isAlive) {
        return { canSend: false, lockHint: 'Hồn ma không thể chat trong kênh Bầy Sói' };
      }
      if (!isNight) {
        return { canSend: false, lockHint: 'Bầy Sói chỉ có thể bàn bạc vào ban đêm' };
      }
      return { canSend: true, lockHint: '' };
    }

    // GHOST channel
    if (!allowGhostChat) {
      return { canSend: false, lockHint: 'Chủ phòng đã tắt Kênh Hồn Ma' };
    }
    if (!isDead) {
      return { canSend: false, lockHint: 'Chỉ hồn ma mới có thể trò chuyện ở đây' };
    }
    if (isLobby || isGameOver) {
      return { canSend: false, lockHint: 'Kênh Hồn Ma chỉ mở trong trận đấu' };
    }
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
  ]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputText.trim();
    if (!trimmed || !canSend) return;
    onSendMessage(activeChannel, trimmed);
    setInputText('');
  };

  const drawerSubtitle = useMemo(() => {
    if (privateState?.loverName) {
      return `Cặp đôi: ${privateState.loverName}`;
    }
    if (activeChannel === 'WEREWOLF') {
      return 'Kênh bí mật của Bầy Sói';
    }
    if (activeChannel === 'GHOST') {
      return 'Cõi linh hồn sau cái chết';
    }
    return isNight ? 'Làng đang chìm vào giấc ngủ' : 'Thảo luận công khai';
  }, [privateState?.loverName, activeChannel, isNight]);

  return (
    <>
      {/* Collapsed state: desktop-only docked trigger (mobile trigger lives in GameHUD) */}
      {!isOpen && (
        <div className="hidden sm:block fixed bottom-4 right-4 z-40">
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label="Mở khung trò chuyện"
            className="relative min-h-[44px] flex items-center gap-2 rounded-full mystic-glass mystic-border-glow px-4 py-2.5 text-sm font-semibold text-[#f1f5f9] backdrop-blur-md transition-[transform,border-color,background-color] duration-150 hover:border-amber-400/65 hover:bg-[#13162b]/95 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <MessageSquare className="h-5 w-5 text-amber-300" aria-hidden="true" />
            <span>Trò chuyện</span>
            {totalUnread > 0 && (
              <span className="absolute -right-1 -top-1 flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-rose-600 px-1.5 font-mono-code text-[11px] font-bold text-white shadow-md ring-2 ring-[#060711]">
                {totalUnread > 99 ? '99+' : totalUnread}
              </span>
            )}
          </button>
        </div>
      )}

      {/* Slide-over Mystical Eclipse Chat Drawer (z-40) */}
      <MysticDrawer
        open={isOpen}
        onClose={() => setOpen(false)}
        side="right"
        title="Kênh Trò Chuyện"
        subtitle={drawerSubtitle}
        icon={<MessageSquare className="h-4 w-4" />}
        className="w-full max-w-[92vw] sm:w-[360px] sm:max-w-[360px]"
        footer={
          canSend ? (
            <form onSubmit={handleSubmit} className="flex items-center gap-2">
              <input
                type="text"
                aria-label="Nhập tin nhắn"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                maxLength={300}
                placeholder={
                  activeChannel === 'WEREWOLF'
                    ? 'Nhắn tin cho Bầy Sói...'
                    : activeChannel === 'GHOST'
                      ? 'Thì thầm cùng các Hồn Ma...'
                      : 'Nhập tin nhắn cho Làng...'
                }
                className="min-h-[40px] min-w-0 flex-1 rounded-xl border border-violet-500/30 bg-[#060711]/85 px-3 py-2 text-xs text-[#f1f5f9] placeholder-[#94a3b8] outline-none transition-colors focus:border-amber-400/70 focus-visible:ring-2 focus-visible:ring-amber-400"
              />
              <MysticButton
                type="submit"
                variant="primary"
                size="sm"
                disabled={!inputText.trim()}
                aria-label="Gửi tin nhắn"
                icon={<Send className="h-3.5 w-3.5" />}
                className="min-h-[40px] shrink-0 px-3"
              >
                Gửi
              </MysticButton>
            </form>
          ) : (
            <div className="flex min-h-[40px] items-center justify-center gap-2 rounded-xl border border-violet-500/20 bg-[#060711]/75 px-3 py-2 text-xs text-[#cbd5e1]">
              <Lock className="h-3.5 w-3.5 shrink-0 text-amber-300/80" aria-hidden="true" />
              <span className="truncate">{lockHint}</span>
            </div>
          )
        }
      >
        <div className="flex min-h-full flex-col">
          {/* Sticky Channel Tabs */}
          <div className="sticky -top-4 z-10 -mx-4 -mt-4 mb-3 flex items-center gap-1 border-b border-violet-500/20 bg-[#0c0e1d]/95 px-3 py-2 backdrop-blur-md">
            <button
              type="button"
              onClick={() => setActiveChannel('PUBLIC')}
              className={`min-h-[40px] flex flex-1 items-center justify-center gap-1.5 rounded-xl px-2 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                activeChannel === 'PUBLIC'
                  ? 'bg-gradient-to-r from-amber-500/25 to-violet-500/20 text-amber-200 border border-amber-400/50 shadow-sm'
                  : 'text-[#cbd5e1] border border-transparent hover:bg-violet-500/15 hover:text-white'
              }`}
            >
              <MessageSquare className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">Làng</span>
              {unreadByChannel.PUBLIC > 0 && (
                <span className="rounded-full bg-rose-600 px-1.5 py-0.5 font-mono-code text-[10px] font-bold text-white leading-none">
                  {unreadByChannel.PUBLIC}
                </span>
              )}
            </button>

            {isWolfPack && (
              <button
                type="button"
                onClick={() => setActiveChannel('WEREWOLF')}
                className={`min-h-[40px] flex flex-1 items-center justify-center gap-1.5 rounded-xl px-2 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                  activeChannel === 'WEREWOLF'
                    ? 'bg-rose-950/90 text-rose-200 border border-rose-500/60 shadow-sm'
                    : 'text-[#cbd5e1] border border-transparent hover:bg-rose-950/45 hover:text-rose-200'
                }`}
              >
                {isCursedSilence ? (
                  <Lock className="h-3.5 w-3.5 shrink-0 text-violet-300" aria-hidden="true" />
                ) : (
                  <Flame className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                )}
                <span className="truncate">Bầy Sói</span>
                {unreadByChannel.WEREWOLF > 0 && (
                  <span className="rounded-full bg-rose-600 px-1.5 py-0.5 font-mono-code text-[10px] font-bold text-white leading-none">
                    {unreadByChannel.WEREWOLF}
                  </span>
                )}
              </button>
            )}

            {isDead && allowGhostChat && (
              <button
                type="button"
                onClick={() => setActiveChannel('GHOST')}
                className={`min-h-[40px] flex flex-1 items-center justify-center gap-1.5 rounded-xl px-2 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                  activeChannel === 'GHOST'
                    ? 'bg-violet-900/75 text-violet-100 border border-violet-400/55 shadow-sm'
                    : 'text-[#cbd5e1] border border-transparent hover:bg-violet-900/35 hover:text-violet-100'
                }`}
              >
                <Ghost className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">Hồn Ma</span>
                {unreadByChannel.GHOST > 0 && (
                  <span className="rounded-full bg-violet-400 px-1.5 py-0.5 font-mono-code text-[10px] font-bold text-[#060711] leading-none">
                    {unreadByChannel.GHOST}
                  </span>
                )}
              </button>
            )}
          </div>

          {/* Lovers Context Pill (when applicable) */}
          {privateState?.loverName && (
            <div className="mb-3 flex items-center justify-between gap-2 rounded-xl border border-rose-400/30 bg-rose-950/35 px-3 py-1.5 text-[11px] text-rose-100">
              <span className="inline-flex items-center gap-1.5 truncate">
                <Heart className="h-3.5 w-3.5 shrink-0 text-rose-400" aria-hidden="true" />
                <span className="truncate">
                  Định mệnh gắn kết với <strong>{privateState.loverName}</strong>
                </span>
              </span>
              <MysticBadge variant="crimson" size="xs">
                Cặp Đôi
              </MysticBadge>
            </div>
          )}

          {/* Message Feed */}
          <div className="flex-1 space-y-2.5">
            {filteredMessages.length === 0 ? (
              <div className="flex min-h-[220px] items-center justify-center text-center text-xs italic text-[#94a3b8]">
                Chưa có tin nhắn nào trong kênh này.
              </div>
            ) : (
              filteredMessages.map((msg) => {
                if (msg.channel === 'SYSTEM') {
                  return (
                    <div key={msg.id} className="flex justify-center px-1 py-0.5">
                      <span className="rounded-xl border border-amber-400/30 bg-[#13162b]/90 px-3 py-1.5 text-center text-[11px] leading-snug text-amber-100 shadow-sm">
                        {msg.text}
                      </span>
                    </div>
                  );
                }

                const isMe = Boolean(msg.senderId && msg.senderId === myPlayerId);
                const timeLabel = formatTime(msg.timestamp);

                let bubbleClasses =
                  'border-violet-500/25 bg-[#13162b]/90 text-[#f1f5f9]';
                let badgeVariant: 'gold' | 'crimson' | 'amethyst' | 'slate' = isMe
                  ? 'gold'
                  : 'amethyst';

                if (msg.channel === 'WEREWOLF') {
                  bubbleClasses = isMe
                    ? 'border-rose-400/55 bg-rose-900/60 text-rose-50'
                    : 'border-rose-500/35 bg-rose-950/75 text-rose-100';
                  badgeVariant = 'crimson';
                } else if (msg.channel === 'GHOST') {
                  bubbleClasses = isMe
                    ? 'border-violet-400/50 bg-violet-900/55 text-violet-50'
                    : 'border-violet-400/30 bg-violet-950/60 text-violet-100';
                  badgeVariant = 'amethyst';
                } else if (isMe) {
                  bubbleClasses =
                    'border-amber-400/45 bg-amber-500/15 text-amber-50';
                }

                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`mb-1 flex items-center gap-1.5 px-0.5 text-[10px] ${
                        isMe ? 'flex-row-reverse' : 'flex-row'
                      }`}
                    >
                      <MysticBadge variant={badgeVariant} size="xs">
                        {isMe ? 'Bạn' : msg.senderName || 'Ẩn danh'}
                      </MysticBadge>
                      {timeLabel && (
                        <span className="font-mono-code text-[10px] text-[#94a3b8]">
                          {timeLabel}
                        </span>
                      )}
                    </div>
                    <div
                      className={`max-w-[86%] break-words rounded-2xl border px-3 py-2 text-xs leading-relaxed shadow-sm ${
                        isMe ? 'rounded-tr-sm' : 'rounded-tl-sm'
                      } ${bubbleClasses}`}
                    >
                      {msg.text}
                    </div>
                  </div>
                );
              })
            )}
            <div ref={messagesEndRef} />
          </div>
        </div>
      </MysticDrawer>
    </>
  );
});

export default ChatPanel;
