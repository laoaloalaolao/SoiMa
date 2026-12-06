import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Flame, Ghost, Lock, MessageSquare, Send } from 'lucide-react';
import type { ChatMessage, PrivatePlayerState, RoomState } from '../../types/game';
import { GameButton, GameDrawer, GameInput } from '../ui';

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
  return new Date(timestamp).toLocaleTimeString('vi-VN', {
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

  const me = useMemo(
    () => room.players.find((p) => p.id === myPlayerId),
    [room.players, myPlayerId]
  );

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

    if (deltas.PUBLIC > 0 || deltas.WEREWOLF > 0 || deltas.GHOST > 0) {
      setUnreadByChannel((prev) => ({
        PUBLIC: prev.PUBLIC + deltas.PUBLIC,
        WEREWOLF: prev.WEREWOLF + deltas.WEREWOLF,
        GHOST: prev.GHOST + deltas.GHOST,
      }));
    }
  }, [messages, isOpen, activeChannel, myPlayerId, isWolfPack, isDead, allowGhostChat]);

  useEffect(() => {
    if (isOpen) {
      setUnreadByChannel((prev) =>
        prev[activeChannel] === 0 ? prev : { ...prev, [activeChannel]: 0 }
      );
    }
  }, [isOpen, activeChannel]);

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
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [filteredMessages.length, activeChannel, isOpen]);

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
    if (!isDead) return { canSend: false, lockHint: 'Chỉ dành cho Hồn Ma' };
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

  return (
    <>
      {!isOpen && (
        <div className="fixed bottom-4 right-4 z-30">
          <GameButton
            variant="gold"
            size="md"
            onClick={() => setOpen(true)}
            aria-label="Mở khung trò chuyện"
            leftIcon={<MessageSquare className="h-4 w-4" />}
          >
            <span>Trò chuyện</span>
            {totalUnread > 0 && (
              <span className="ml-1 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full border border-[#241C14] bg-[var(--vermilion-fill)] px-1 font-mono-code text-[10px] font-extrabold text-white">
                {totalUnread > 99 ? '99+' : totalUnread}
              </span>
            )}
          </GameButton>
        </div>
      )}

      <GameDrawer
        open={isOpen}
        onClose={() => setOpen(false)}
        side="right"
        title="Trò Chuyện"
        icon={<MessageSquare className="h-4 w-4" />}
        footer={
          canSend ? (
            <form onSubmit={handleSubmit} className="flex items-center gap-2">
              <GameInput
                aria-label="Nhập tin nhắn"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                maxLength={300}
                placeholder="Nhập tin nhắn..."
                className="flex-1"
              />
              <GameButton
                type="submit"
                variant="gold"
                size="sm"
                disabled={!inputText.trim()}
                leftIcon={<Send className="h-3.5 w-3.5" />}
              >
                Gửi
              </GameButton>
            </form>
          ) : (
            <div className="flex items-center justify-center gap-2 rounded-lg border-2 border-[var(--ink-hairline)] bg-[var(--paper-parchment)] px-3 py-2 text-xs font-bold text-[var(--ink-secondary)]">
              <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{lockHint}</span>
            </div>
          )
        }
      >
        <div className="space-y-3">
          {(isWolfPack || (isDead && allowGhostChat)) && (
            <div className="flex items-center gap-1.5">
              <GameButton
                size="sm"
                variant={activeChannel === 'PUBLIC' ? 'gold' : 'lacquer'}
                onClick={() => setActiveChannel('PUBLIC')}
                leftIcon={<MessageSquare className="h-3.5 w-3.5" />}
              >
                Làng
              </GameButton>
              {isWolfPack && (
                <GameButton
                  size="sm"
                  variant={activeChannel === 'WEREWOLF' ? 'vermilion' : 'lacquer'}
                  onClick={() => setActiveChannel('WEREWOLF')}
                  leftIcon={<Flame className="h-3.5 w-3.5" />}
                >
                  Bầy Sói
                </GameButton>
              )}
              {isDead && allowGhostChat && (
                <GameButton
                  size="sm"
                  variant={activeChannel === 'GHOST' ? 'jade' : 'lacquer'}
                  onClick={() => setActiveChannel('GHOST')}
                  leftIcon={<Ghost className="h-3.5 w-3.5" />}
                >
                  Hồn Ma
                </GameButton>
              )}
            </div>
          )}

          <div className="space-y-2">
            {filteredMessages.length === 0 ? (
              <div className="py-12 text-center text-xs font-semibold text-[var(--ink-muted)]">
                Chưa có tin nhắn nào.
              </div>
            ) : (
              filteredMessages.map((msg) => {
                if (msg.channel === 'SYSTEM') {
                  return (
                    <div key={msg.id} className="log-row-virtual flex justify-center">
                      <span className="rounded-lg border-[1.5px] border-[var(--border-gold)] bg-[var(--paper-gold-tint)] px-2.5 py-1 text-center text-[11px] font-bold text-[var(--gold-text)]">
                        {msg.text}
                      </span>
                    </div>
                  );
                }

                const isMe = Boolean(msg.senderId && msg.senderId === myPlayerId);
                return (
                  <div
                    key={msg.id}
                    className={`log-row-virtual flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                  >
                    <div className="mb-0.5 flex items-center gap-1.5 text-[10px] font-bold text-[var(--ink-secondary)]">
                      <span>{isMe ? 'Bạn' : msg.senderName || 'Ẩn danh'}</span>
                      <span className="font-mono-code text-[var(--ink-muted)]">
                        {formatTime(msg.timestamp)}
                      </span>
                    </div>
                    <div
                      className={`max-w-[86%] break-words rounded-xl border-2 px-3 py-1.5 text-xs font-semibold shadow-paper-xs ${
                        isMe
                          ? 'border-[var(--border-gold)] bg-[var(--paper-gold-tint)] text-[var(--ink-primary)]'
                          : 'border-[var(--border-ink)] bg-[var(--paper-ivory)] text-[var(--ink-primary)]'
                      }`}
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
      </GameDrawer>
    </>
  );
});

export default ChatPanel;
