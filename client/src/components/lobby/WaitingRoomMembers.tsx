import React from 'react';
import {
  AlertCircle,
  Bot,
  Check,
  Copy,
  Crown,
  Globe,
  Link2,
  Lock,
  Plus,
  Share2,
  Trash2,
  UserCheck,
  Users,
  Volume2,
  WifiOff,
} from 'lucide-react';
import { GameBadge, GameButton, GamePanel } from '../ui';
import { InteractiveRoleCardDeck } from './InteractiveRoleCardDeck';
import { useGameApp } from '../../stores/gameAppContext';
import { resolveSelectedCharacterLabel } from './CharacterStudio';
import { getCharacterPortraitUrl } from '../../config/animeArt';
import { CHARACTER_SKIN_OPTIONS, MAX_PLAYERS, MIN_PLAYERS } from '../../config/constants';
import type { PublicPlayer, RoomState, VoiceAudioSnapshot } from '../../types/game';

export interface WaitingRoomMembersProps {
  room: RoomState;
  myPlayerId: string | null;
  isHost: boolean;
  connected: boolean;
  voiceSnapshot: VoiceAudioSnapshot;
  publicUrl: string | null;
  copiedCode: boolean;
  copiedLink: boolean;
  onCopyCode: () => void;
  onCopyInviteLink: () => void;
  onAddBot: () => void;
  onRemoveBot: (botId: string) => void;
}

function resolvePlayerAccent(player: PublicPlayer): string {
  const skinId = player.appearance?.characterSkin;
  if (skinId && skinId !== 'none') {
    const meta = CHARACTER_SKIN_OPTIONS.find((item) => item.value === skinId);
    if (meta) return meta.accentColor;
  }
  return player.appearance?.shirtColor || '#E5B33A';
}

export const WaitingRoomMembers: React.FC<WaitingRoomMembersProps> = React.memo(
  function WaitingRoomMembers({
    room,
    myPlayerId,
    isHost,
    connected,
    voiceSnapshot,
    publicUrl,
    copiedCode,
    copiedLink,
    onCopyCode,
    onCopyInviteLink,
    onAddBot,
    onRemoveBot,
  }) {
    const { isActionPending } = useGameApp();

    const playerCount = room.players.length;
    const isAddingBot = isActionPending('addBot');
    const isRemovingBot = isActionPending('removeBot');

    const inviteOrigin =
      publicUrl || (typeof window !== 'undefined' ? window.location.origin : '');
    const inviteUrl = `${inviteOrigin}?room=${room.roomCode}`;

    return (
      <div className="grid grid-cols-1 gap-3 md:grid-cols-12 min-w-0 overflow-x-hidden">
        {/* Interactive Swipeable Role Card Deck Showcase */}
        <div className="md:col-span-12 min-w-0">
          <InteractiveRoleCardDeck variant="waiting" room={room} />
        </div>

        {/* Player Roster */}
        <div className="md:col-span-7 lg:col-span-8 min-w-0">
          <GamePanel
            variant="elevated"
            ornateCorners
            header={
              <div className="flex items-center gap-2 min-w-0">
                <Users className="h-4 w-4 shrink-0 text-[#8F5E08] dark:text-[#F3CA68]" aria-hidden="true" />
                <span className="truncate">Thành viên</span>
                <GameBadge
                  variant={playerCount >= MIN_PLAYERS ? 'jade' : 'gold'}
                  size="xs"
                  className="font-mono-code tabular-nums shrink-0"
                >
                  {playerCount}/{MAX_PLAYERS}
                </GameBadge>
              </div>
            }
            headerRight={
              isHost &&
              playerCount < MAX_PLAYERS && (
                <GameButton
                  variant="jade"
                  size="sm"
                  loading={isAddingBot}
                  disabled={!connected || isAddingBot}
                  onClick={onAddBot}
                  icon={<Bot className="h-3.5 w-3.5" />}
                  rightIcon={<Plus className="h-3 w-3" />}
                  className="min-h-[38px] px-3 shrink-0"
                >
                  Thêm Bot
                </GameButton>
              )
            }
          >
            <div className="grid grid-cols-1 gap-2 xl:grid-cols-2 min-w-0">
              {room.players.map((player, index) => {
                const isPlayerHost = player.id === room.hostId;
                const isMe = player.id === myPlayerId;
                const seatNumber =
                  typeof player.seatIndex === 'number' ? player.seatIndex + 1 : index + 1;
                const accentColor = resolvePlayerAccent(player);
                const characterLabel = resolveSelectedCharacterLabel(player.appearance);
                const isSpeaking = Boolean(voiceSnapshot.speakingPeers[player.id]);
                const isDisconnectedHuman = !player.isBot && !player.isConnected;
                const portraitUrl = getCharacterPortraitUrl(
                  player.appearance?.characterSkin,
                  player.appearance?.characterForm
                );

                return (
                  <div
                    key={player.id}
                    className={`relative flex min-w-0 items-center justify-between gap-2.5 overflow-hidden rounded-[9px] border-2 pl-3 pr-2.5 py-2 shadow-paper-xs transition-colors ${
                      isSpeaking
                        ? 'border-[#1F8260] bg-[#DDF5E9] dark:bg-[#13251F] ring-2 ring-[#1F8260]/50'
                        : isMe
                          ? 'border-[#D4A548] bg-[#FFF5D6] dark:bg-[#282114]'
                          : 'border-[#241C14] dark:border-[#5A4A35] bg-[#FFFCF5] dark:bg-[#1E1914]'
                    }`}
                  >
                    {/* 4px left identity stripe */}
                    <span
                      aria-hidden="true"
                      className="absolute inset-y-0 left-0 w-1"
                      style={{ backgroundColor: accentColor }}
                    />

                    <div className="flex min-w-0 flex-1 items-center gap-2.5">
                      <div className="relative h-10 w-10 shrink-0">
                        <div className="h-full w-full overflow-hidden rounded-[7px] border-2 border-[#241C14] dark:border-[#5A4A35] bg-[#251F18]">
                          <img
                            src={portraitUrl}
                            alt={player.name}
                            loading="lazy"
                            decoding="async"
                            className={`h-full w-full object-cover object-[50%_20%] ${
                              isDisconnectedHuman ? 'grayscale opacity-60' : ''
                            }`}
                          />
                        </div>
                        <span
                          data-keep-ink="true"
                          className="pointer-events-none absolute -left-1.5 -top-1.5 rounded-[4px] border border-[#241C14] bg-[#FCE8A6] px-1 py-0.5 font-mono-code text-[9px] font-extrabold leading-none"
                        >
                          #{seatNumber}
                        </span>
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1 min-w-0">
                          <span className="truncate font-display text-sm font-extrabold max-w-full">
                            {player.name}
                          </span>
                          {isPlayerHost && (
                            <GameBadge variant="gold" size="xs" icon={<Crown className="h-2.5 w-2.5" />}>
                              Chủ
                            </GameBadge>
                          )}
                          {isMe && (
                            <GameBadge variant="jade" size="xs">
                              Bạn
                            </GameBadge>
                          )}
                        </div>

                        <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[11px] text-[#584836] dark:text-[#C6B9A4] min-w-0">
                          <span className="truncate font-semibold max-w-[140px] sm:max-w-[190px]">
                            {characterLabel}
                          </span>
                          {player.isBot ? (
                            <GameBadge variant="sky" size="xs" icon={<Bot className="h-2.5 w-2.5" />}>
                              BOT
                            </GameBadge>
                          ) : player.isConnected ? (
                            <GameBadge variant="jade" size="xs" icon={<UserCheck className="h-2.5 w-2.5" />}>
                              Sẵn sàng
                            </GameBadge>
                          ) : (
                            <GameBadge variant="vermilion" size="xs" icon={<WifiOff className="h-2.5 w-2.5" />}>
                              Mất nối
                            </GameBadge>
                          )}
                          {isSpeaking && (
                            <GameBadge variant="jade" size="xs" icon={<Volume2 className="h-2.5 w-2.5" />}>
                              Nói
                            </GameBadge>
                          )}
                        </div>
                      </div>
                    </div>

                    {isHost && player.isBot && (
                      <GameButton
                        variant="vermilion"
                        size="xs"
                        disabled={!connected || isRemovingBot}
                        onClick={() => onRemoveBot(player.id)}
                        aria-label={`Xóa Bot ${player.name}`}
                        title="Xóa Bot"
                        className="h-10 w-10 px-0 shrink-0"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </GameButton>
                    )}
                  </div>
                );
              })}
            </div>

            {playerCount < MIN_PLAYERS && (
              <div className="mt-3 flex items-center gap-2 rounded-[8px] border-2 border-[#D4A548] bg-[#FFF5D6] dark:bg-[#282114] px-3 py-2 text-xs font-bold text-[#8F5E08] dark:text-[#F3CA68]">
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  Cần thêm {MIN_PLAYERS - playerCount} người chơi · Tối thiểu {MIN_PLAYERS} người
                </span>
              </div>
            )}
          </GamePanel>
        </div>

        {/* Invite & Room Code Share */}
        <div className="md:col-span-5 lg:col-span-4 min-w-0">
          <GamePanel
            variant="gilded"
            ornateCorners
            header={
              <div className="flex items-center gap-2 min-w-0">
                <Share2 className="h-4 w-4 shrink-0 text-[#8F5E08] dark:text-[#F3CA68]" aria-hidden="true" />
                <span className="truncate">Mã phòng</span>
              </div>
            }
          >
            <div className="space-y-3 min-w-0">
              <div className="rounded-[9px] border-2 border-[#241C14] dark:border-[#5A4A35] bg-[#FFFCF5] dark:bg-[#15120E] p-3 sm:p-3.5 text-center shadow-paper-xs min-w-0 overflow-hidden">
                <div className="font-mono-code text-2xl sm:text-3xl font-extrabold tracking-[0.2em] pl-[0.2em] text-[#8F5E08] dark:text-[#F3CA68] tabular-nums break-all">
                  {room.roomCode}
                </div>
                <div className="mt-2 flex justify-center">
                  <GameBadge
                    variant={room.isPublic ? 'jade' : 'neutral'}
                    size="xs"
                    icon={room.isPublic ? <Globe className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
                  >
                    {room.isPublic ? 'Công khai' : 'Riêng tư'}
                  </GameBadge>
                </div>
              </div>

              <div className="space-y-2 min-w-0">
                <GameButton
                  variant="gold"
                  size="md"
                  fullWidth
                  onClick={onCopyCode}
                  icon={copiedCode ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  className="min-h-[44px] min-w-0"
                >
                  {copiedCode ? 'Đã chép mã' : 'Sao chép mã'}
                </GameButton>

                <GameButton
                  variant="lacquer"
                  size="md"
                  fullWidth
                  onClick={onCopyInviteLink}
                  icon={copiedLink ? <Check className="h-4 w-4" /> : <Link2 className="h-4 w-4" />}
                  className="min-h-[44px] min-w-0"
                >
                  {copiedLink ? 'Đã chép link' : 'Sao chép link mời'}
                </GameButton>
              </div>

              <div className="rounded-[8px] border border-[#CFC0A6] dark:border-[#3F3528] bg-[#F7F0E0] dark:bg-[#15120E] px-2.5 py-2 min-w-0">
                <p className="break-all font-mono-code text-[11px] font-semibold text-[#584836] dark:text-[#C6B9A4]">
                  {inviteUrl}
                </p>
              </div>
            </div>
          </GamePanel>
        </div>
      </div>
    );
  }
);

export default WaitingRoomMembers;
