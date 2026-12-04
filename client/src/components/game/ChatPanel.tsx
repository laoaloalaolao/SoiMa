import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Flame, Ghost, Lock, MessageSquare, Send, X } from 'lucide-react';
import type { ChatMessage, PrivatePlayerState, RoomState } from '../../types/game';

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

export const ChatPanel: React.FC<ChatPanelProps> = ({
  room,
  privateState,
  myPlayerId,
  messages,
  isOpen: controlledOpen,
  onOpenChange,
  onUnreadCountChange,
  onSendMessage,
}) => {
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

  // Close with Escape
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, setOpen]);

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

  // Collapsed state: desktop-only docked trigger (mobile trigger lives inside GameHUD top-right cluster)
  if (!isOpen) {
    return (
      <div className="hidden sm:block fixed bottom-4 right-4 z-30">
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Mở khung trò chuyện"
          className="relative min-h-[44px] flex items-center gap-2 rounded-full border border-slate-700/80 bg-slate-950/90 px-4 py-2.5 text-sm font-semibold text-slate-100 shadow-2xl backdrop-blur-xl transition hover:border-amber-400/60 hover:bg-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
        >
          <MessageSquare className="h-5 w-5 text-amber-400" aria-hidden="true" />
          <span>Trò chuyện</span>
          {totalUnread > 0 && (
            <span className="absolute -right-1 -top-1 flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-rose-500 px-1.5 font-mono text-[11px] font-bold text-white shadow-md ring-2 ring-slate-950">
              {totalUnread > 99 ? '99+' : totalUnread}
            </span>
          )}
        </button>
      </div>
    );
  }

  return (
    <div
      role="dialog"
      aria-label="Kênh trò chuyện"
      className="fixed inset-x-2 bottom-2 z-40 sm:inset-x-auto sm:bottom-4 sm:right-4 sm:z-30"
    >
      <div className="flex h-[62dvh] w-full flex-col overflow-hidden rounded-2xl border border-slate-700/70 bg-slate-950/[0.92] shadow-2xl backdrop-blur-xl sm:h-96 sm:w-96">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800/80 bg-slate-900/75 px-3.5 py-2.5">
          <div className="flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-amber-400" aria-hidden="true" />
            <h3 className="text-sm font-semibold tracking-wide text-slate-100">
              Kênh Trò Chuyện
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Thu gọn khung chat"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-slate-300 transition-colors hover:bg-slate-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Channel Tabs with per-channel unread counts */}
        <div className="flex items-center gap-1 border-b border-slate-800/80 bg-slate-950/60 px-2 py-1.5">
          <button
            type="button"
            onClick={() => setActiveChannel('PUBLIC')}
            className={`min-h-[44px] flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
              activeChannel === 'PUBLIC'
                ? 'bg-amber-500/20 text-amber-200 ring-1 ring-amber-400/50'
                : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
            }`}
          >
            <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Làng</span>
            {unreadByChannel.PUBLIC > 0 && (
              <span className="rounded-full bg-rose-500 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                {unreadByChannel.PUBLIC}
              </span>
            )}
          </button>

          {isWolfPack && (
            <button
              type="button"
              onClick={() => setActiveChannel('WEREWOLF')}
              className={`min-h-[44px] flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                activeChannel === 'WEREWOLF'
                  ? 'bg-red-950/90 text-red-200 ring-1 ring-red-500/60'
                  : 'text-slate-300 hover:bg-red-950/45 hover:text-red-200'
              }`}
            >
              {isCursedSilence ? (
                <Lock className="h-3.5 w-3.5 text-indigo-300" aria-hidden="true" />
              ) : (
                <Flame className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>Bầy Sói</span>
              {unreadByChannel.WEREWOLF > 0 && (
                <span className="rounded-full bg-rose-500 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                  {unreadByChannel.WEREWOLF}
                </span>
              )}
            </button>
          )}

          {isDead && allowGhostChat && (
            <button
              type="button"
              onClick={() => setActiveChannel('GHOST')}
              className={`min-h-[44px] flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                activeChannel === 'GHOST'
                  ? 'bg-cyan-950/75 text-cyan-100 ring-1 ring-cyan-400/50'
                  : 'text-slate-300 hover:bg-cyan-950/40 hover:text-cyan-100'
              }`}
            >
              <Ghost className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Hồn Ma</span>
              {unreadByChannel.GHOST > 0 && (
                <span className="rounded-full bg-cyan-500 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-950">
                  {unreadByChannel.GHOST}
                </span>
              )}
            </button>
          )}
        </div>

        {/* Message List */}
        <div className="flex-1 space-y-2.5 overflow-y-auto px-3 py-3">
          {filteredMessages.length === 0 ? (
            <div className="flex h-full items-center justify-center text-center text-xs italic text-slate-400">
              Chưa có tin nhắn nào trong kênh này.
            </div>
          ) : (
            filteredMessages.map((msg) => {
              if (msg.channel === 'SYSTEM') {
                return (
                  <div key={msg.id} className="flex justify-center px-1 py-0.5">
                    <span className="rounded-xl border border-amber-500/25 bg-slate-900/85 px-3 py-1.5 text-center text-[11px] leading-snug text-amber-100 shadow-sm">
                      {msg.text}
                    </span>
                  </div>
                );
              }

              const isMe = Boolean(msg.senderId && msg.senderId === myPlayerId);
              const timeLabel = formatTime(msg.timestamp);

              let bubbleClasses = 'border-slate-700/70 bg-slate-800/85 text-slate-100';
              let senderClasses = 'text-amber-300';

              if (msg.channel === 'WEREWOLF') {
                bubbleClasses = isMe
                  ? 'border-red-500/50 bg-red-900/65 text-red-50'
                  : 'border-red-500/35 bg-red-950/75 text-red-100';
                senderClasses = 'text-red-300';
              } else if (msg.channel === 'GHOST') {
                bubbleClasses = isMe
                  ? 'border-cyan-400/45 bg-cyan-900/50 text-cyan-50'
                  : 'border-cyan-400/30 bg-cyan-950/50 text-cyan-100';
                senderClasses = 'text-cyan-300';
              } else if (isMe) {
                bubbleClasses = 'border-amber-400/40 bg-amber-500/20 text-amber-50';
                senderClasses = 'text-amber-200';
              }

              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`mb-0.5 flex items-center gap-1.5 px-1 text-[10px] ${
                      isMe ? 'flex-row-reverse' : 'flex-row'
                    }`}
                  >
                    <span className={`font-semibold ${senderClasses}`}>
                      {isMe ? 'Bạn' : msg.senderName || 'Ẩn danh'}
                    </span>
                    {timeLabel && <span className="text-slate-400">{timeLabel}</span>}
                  </div>
                  <div
                    className={`max-w-[85%] break-words rounded-2xl border px-3 py-1.5 text-xs leading-relaxed shadow-sm ${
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

        {/* Input Form / Lock Hint */}
        <div className="border-t border-slate-800/80 bg-slate-900/75 p-2.5 pb-safe sm:pb-2.5">
          {canSend ? (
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
                className="min-h-[44px] flex-1 rounded-xl border border-slate-700/80 bg-slate-950/85 px-3 py-2 text-xs text-slate-100 placeholder-slate-400 outline-none transition-colors focus:border-amber-400/60"
              />
              <button
                type="submit"
                disabled={!inputText.trim()}
                aria-label="Gửi tin nhắn"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-slate-950 transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
              </button>
            </form>
          ) : (
            <div className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-800 bg-slate-950/75 px-3 py-2 text-xs text-slate-300">
              <Lock className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
              <span className="truncate">{lockHint}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ChatPanel;
