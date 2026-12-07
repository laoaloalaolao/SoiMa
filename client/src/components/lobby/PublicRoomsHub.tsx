import React, { useEffect, useRef, useState } from 'react';
import {
  Compass,
  Crown,
  KeyRound,
  Lock,
  Moon,
  Play,
  RefreshCw,
  Sparkles,
  Users,
} from 'lucide-react';
import { GameBadge, GameButton, GameInput, GamePanel, IconMedallion } from '../ui';
import { useGameApp } from '../../stores/gameAppContext';
import type { PlayerAppearance } from '../../types/game';

export interface PublicRoomsHubProps {
  playerName: string;
  onPlayerNameChange: (name: string) => void;
  appearance: PlayerAppearance;
  connected: boolean;
  roomCodeInput: string;
  onRoomCodeInputChange: (code: string) => void;
  onJoinRoom: (code: string, name: string, appearance: PlayerAppearance) => void;
  onOpenCharacterStudio?: () => void;
  autoFocusCode?: boolean;
}

export const PublicRoomsHub: React.FC<PublicRoomsHubProps> = React.memo(
  function PublicRoomsHub({
    playerName,
    onPlayerNameChange,
    appearance,
    connected,
    roomCodeInput,
    onRoomCodeInputChange,
    onJoinRoom,
    onOpenCharacterStudio,
    autoFocusCode = false,
  }) {
    const {
      publicRooms,
      isRefreshingPublicRooms,
      onRefreshPublicRooms,
      isActionPending,
    } = useGameApp();

    const [formError, setFormError] = useState<string | null>(null);
    const [joiningTarget, setJoiningTarget] = useState<string | null>(null);

    const quickNameRef = useRef<HTMLInputElement | null>(null);
    const codeInputRef = useRef<HTMLInputElement | null>(null);

    const isCreating = isActionPending('createRoom');
    const isJoining = isActionPending('joinRoom');
    const trimmedName = playerName.trim();

    useEffect(() => {
      if (autoFocusCode) {
        codeInputRef.current?.focus();
      }
    }, [autoFocusCode]);

    const ensureValidName = (): string | null => {
      const cleaned = playerName.trim();
      if (!cleaned) {
        setFormError('Nhập tên hiển thị trước khi vào phòng.');
        quickNameRef.current?.focus();
        return null;
      }
      return cleaned;
    };

    const handleJoinByCodeSubmit = (e: React.FormEvent) => {
      e.preventDefault();
      if (!connected || isJoining || isCreating) return;
      const cleanedName = ensureValidName();
      if (!cleanedName) return;
      const cleanedCode = roomCodeInput.trim().toUpperCase();
      if (!cleanedCode) {
        setFormError('Nhập mã phòng 5 ký tự.');
        codeInputRef.current?.focus();
        return;
      }
      setFormError(null);
      setJoiningTarget('CODE');
      onJoinRoom(cleanedCode, cleanedName, appearance);
    };

    const handleJoinPublicRoom = (code: string) => {
      if (!connected || isJoining || isCreating) return;
      const cleanedName = ensureValidName();
      if (!cleanedName) return;
      setFormError(null);
      setJoiningTarget(code);
      onJoinRoom(code, cleanedName, appearance);
    };

    return (
      <div className="space-y-3 min-w-0 overflow-x-hidden">
        {/* Quick Display Name Input when empty */}
        {!trimmedName && (
          <GamePanel variant="gilded" noPadding className="p-3 min-w-0">
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-end min-w-0">
              <div className="flex-1 min-w-0">
                <GameInput
                  ref={quickNameRef}
                  label="Tên hiển thị"
                  maxLength={18}
                  value={playerName}
                  onChange={(e) => {
                    onPlayerNameChange(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  placeholder="VD: Thợ Săn Đêm"
                  icon={<Sparkles className="h-4 w-4" />}
                  error={formError && !trimmedName ? formError : null}
                />
              </div>
              {onOpenCharacterStudio && (
                <GameButton
                  variant="lacquer"
                  size="md"
                  onClick={onOpenCharacterStudio}
                  icon={<Sparkles className="h-4 w-4" />}
                  className="w-full sm:w-auto min-h-[44px] shrink-0"
                >
                  Tủ nhân vật
                </GameButton>
              )}
            </div>
          </GamePanel>
        )}

        {/* Join By Code Bar */}
        <GamePanel variant="default" noPadding className="p-3 min-w-0 space-y-1.5">
          <form
            onSubmit={handleJoinByCodeSubmit}
            className="flex flex-col gap-2.5 sm:flex-row sm:items-end min-w-0"
          >
            <div className="flex-1 min-w-0">
              <GameInput
                ref={codeInputRef}
                label="Vào bằng mã"
                maxLength={5}
                autoCapitalize="characters"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="go"
                value={roomCodeInput}
                onChange={(e) => {
                  const next = e.target.value
                    .toUpperCase()
                    .replace(/[^A-Z0-9]/g, '')
                    .slice(0, 5);
                  onRoomCodeInputChange(next);
                  if (formError) setFormError(null);
                }}
                placeholder="WOLF8"
                icon={<KeyRound className="h-4 w-4" />}
                className="font-mono-code font-extrabold tracking-[0.22em] uppercase"
              />
            </div>

            <GameButton
              type="submit"
              variant="gold"
              size="md"
              loading={isJoining && joiningTarget === 'CODE'}
              disabled={!connected || isJoining || isCreating || roomCodeInput.trim().length === 0}
              icon={<Play className="h-4 w-4 fill-current" />}
              className="w-full sm:w-auto min-h-[44px] px-5 shrink-0"
            >
              Vào phòng
            </GameButton>
          </form>
          {formError && trimmedName && (
            <p role="alert" className="text-xs font-bold text-[#8F2318] dark:text-[#F87171]">
              {formError}
            </p>
          )}
        </GamePanel>

        {/* Public Rooms Grid */}
        <GamePanel
          variant="elevated"
          header={
            <div className="flex items-center gap-2 min-w-0">
              <Compass className="h-4 w-4 shrink-0 text-[#1F8260] dark:text-[#4ED1A0]" aria-hidden="true" />
              <span className="truncate">Phòng công khai</span>
              <GameBadge
                variant={publicRooms.length > 0 ? 'jade' : 'neutral'}
                size="xs"
                pulse={publicRooms.length > 0}
                className="font-mono-code tabular-nums shrink-0"
              >
                {publicRooms.length}
              </GameBadge>
            </div>
          }
          headerRight={
            <GameButton
              variant="lacquer"
              size="sm"
              loading={isRefreshingPublicRooms}
              disabled={!connected || isRefreshingPublicRooms}
              onClick={onRefreshPublicRooms}
              icon={<RefreshCw className="h-3.5 w-3.5" />}
              className="min-h-[38px] px-3 shrink-0"
            >
              Làm mới
            </GameButton>
          }
        >
          {publicRooms.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-[9px] border-2 border-dashed border-[#CFC0A6] dark:border-[#3F3528] bg-[#F7F0E0] dark:bg-[#15120E] py-8 px-4 text-center">
              <IconMedallion tone="gold" size="lg" className="mb-2">
                <Moon className="h-5 w-5" />
              </IconMedallion>
              <span className="font-display text-sm font-extrabold">
                Chưa có phòng mở
              </span>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 min-w-0">
              {publicRooms.map((item) => {
                const isFull = item.playerCount >= item.maxPlayers;
                const isJoiningThis = isJoining && joiningTarget === item.code;
                return (
                  <GamePanel
                    key={item.code}
                    variant={isFull ? 'crimson' : 'default'}
                    noPadding
                    className="p-3 min-w-0 overflow-hidden flex flex-col justify-between gap-2.5 animate-ui-pop-in"
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex items-center justify-between gap-2 min-w-0">
                        <span className="font-display text-sm font-extrabold truncate min-w-0">
                          {item.roomName}
                        </span>
                        <GameBadge variant="gold" size="xs" className="font-mono-code shrink-0">
                          #{item.code}
                        </GameBadge>
                      </div>

                      <div className="flex items-center justify-between gap-2 text-xs text-[#584836] dark:text-[#C6B9A4] min-w-0">
                        <span className="inline-flex items-center gap-1 min-w-0 truncate font-semibold">
                          <Crown className="h-3.5 w-3.5 shrink-0 text-[#8F5E08] dark:text-[#F3CA68]" aria-hidden="true" />
                          <span className="truncate">{item.hostName}</span>
                        </span>
                        <GameBadge
                          variant={isFull ? 'vermilion' : 'jade'}
                          size="xs"
                          icon={<Users className="h-3 w-3" />}
                          className="font-mono-code tabular-nums shrink-0"
                        >
                          {item.playerCount}/{item.maxPlayers}
                        </GameBadge>
                      </div>
                    </div>

                    <GameButton
                      variant={isFull ? 'lacquer' : 'jade'}
                      size="sm"
                      fullWidth
                      loading={isJoiningThis}
                      disabled={!connected || isFull || isJoining || isCreating}
                      onClick={() => handleJoinPublicRoom(item.code)}
                      icon={
                        isFull ? (
                          <Lock className="h-3.5 w-3.5" />
                        ) : (
                          <Play className="h-3.5 w-3.5 fill-current" />
                        )
                      }
                      className="min-h-[42px]"
                    >
                      {isFull ? 'Đã đầy' : 'Tham gia'}
                    </GameButton>
                  </GamePanel>
                );
              })}
            </div>
          )}
        </GamePanel>
      </div>
    );
  }
);

export default PublicRoomsHub;
