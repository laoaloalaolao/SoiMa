import React from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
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
import {
  MysticBadge,
  MysticButton,
  MysticCard,
  MysticFoilCard,
  useMysticApp,
} from '../ui/MysticPrimitives';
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
  return player.appearance?.shirtColor || '#8b5cf6';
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
    const { isActionPending } = useMysticApp();
    const reducedMotion = useReducedMotion();

    const playerCount = room.players.length;
    const isAddingBot = isActionPending('addBot');
    const isRemovingBot = isActionPending('removeBot');

    const inviteOrigin =
      publicUrl || (typeof window !== 'undefined' ? window.location.origin : '');
    const inviteUrl = `${inviteOrigin}?room=${room.roomCode}`;

    return (
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Player Roster Card */}
        <div className="lg:col-span-8">
          <MysticCard
            as="section"
            variant="elevated"
            glow="amethyst"
            padding="lg"
            aria-labelledby="waiting-members-heading"
          >
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-violet-500/20 pb-3.5">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-violet-400/35 bg-violet-500/15 text-violet-300">
                  <Users className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2
                      id="waiting-members-heading"
                      className="font-mystic text-lg font-bold text-[#f1f5f9]"
                    >
                      Thành Viên Trong Phòng
                    </h2>
                    <MysticBadge
                      variant={playerCount >= MIN_PLAYERS ? 'emerald' : 'gold'}
                      size="sm"
                      className="font-mono-code tabular-nums"
                    >
                      {playerCount}/{MAX_PLAYERS}
                    </MysticBadge>
                  </div>
                  <p className="text-xs text-[#94a3b8]">
                    {playerCount < MIN_PLAYERS
                      ? `Cần thêm ${MIN_PLAYERS - playerCount} người chơi (hoặc Bot) để đạt tối thiểu ${MIN_PLAYERS} người.`
                      : 'Đã đủ số lượng người chơi tối thiểu để bắt đầu.'}
                  </p>
                </div>
              </div>

              {isHost && playerCount < MAX_PLAYERS && (
                <MysticButton
                  variant="secondary"
                  size="sm"
                  loading={isAddingBot}
                  disabled={!connected || isAddingBot}
                  onClick={onAddBot}
                  icon={<Bot className="h-4 w-4 text-cyan-300" />}
                  rightIcon={<Plus className="h-3.5 w-3.5" />}
                >
                  Thêm Bot
                </MysticButton>
              )}
            </div>

            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
              <AnimatePresence initial={false}>
                {room.players.map((player, index) => {
                  const isPlayerHost = player.id === room.hostId;
                  const isMe = player.id === myPlayerId;
                  const seatNumber =
                    typeof player.seatIndex === 'number'
                      ? player.seatIndex + 1
                      : index + 1;
                  const accentColor = resolvePlayerAccent(player);
                  const characterLabel = resolveSelectedCharacterLabel(player.appearance);
                  const isSpeaking = Boolean(voiceSnapshot.speakingPeers[player.id]);
                  const isDisconnectedHuman = !player.isBot && !player.isConnected;
                  const portraitUrl = getCharacterPortraitUrl(
                    player.appearance?.characterSkin,
                    player.appearance?.characterForm
                  );
                  const portraitBorderClass = isSpeaking
                    ? 'border-emerald-400 ring-2 ring-emerald-400/45 shadow-[0_0_14px_-2px_rgba(16,185,129,0.7)]'
                    : isPlayerHost
                      ? 'border-amber-400/90 ring-1 ring-amber-400/35 shadow-[0_0_12px_-2px_rgba(251,191,36,0.55)]'
                      : isMe
                        ? 'border-amber-300/80 shadow-[0_0_10px_-2px_rgba(245,158,11,0.4)]'
                        : isDisconnectedHuman
                          ? 'border-rose-500/60'
                          : 'border-violet-400/45';

                  return (
                    <motion.div
                      key={player.id}
                      initial={reducedMotion ? false : { opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
                      transition={{
                        duration: reducedMotion ? 0.01 : 0.18,
                        delay: reducedMotion ? 0 : Math.min(index, 8) * 0.025,
                      }}
                      className={`flex items-center justify-between gap-2.5 rounded-xl border px-3.5 py-2.5 transition ${
                        isSpeaking
                          ? 'border-emerald-400/75 bg-emerald-950/35 shadow-[0_0_18px_-6px_rgba(16,185,129,0.55)]'
                          : isMe
                            ? 'border-amber-400/45 bg-amber-500/10'
                            : 'border-violet-500/20 bg-[#060711]/70 hover:border-violet-400/40'
                      }`}
                    >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="relative h-11 w-11 shrink-0">
                        <div
                          className={`h-full w-full overflow-hidden rounded-xl border-2 bg-[#090b18] ${portraitBorderClass}`}
                          style={
                            !isSpeaking && !isPlayerHost && !isMe && !isDisconnectedHuman
                              ? {
                                  borderColor: `${accentColor}99`,
                                  boxShadow: `0 0 12px -4px ${accentColor}66`,
                                }
                              : undefined
                          }
                        >
                          <img
                            src={portraitUrl}
                            alt={player.name}
                            loading="lazy"
                            decoding="async"
                            className={`h-full w-full object-cover object-top ${
                              isDisconnectedHuman ? 'grayscale opacity-65' : ''
                            }`}
                          />
                        </div>
                        <span className="pointer-events-none absolute -left-1.5 -top-1.5 rounded-md border border-violet-400/45 bg-[#0c0e1d]/95 px-1 py-0.5 font-mono-code text-[9px] font-extrabold leading-none text-amber-200 shadow-sm">
                          #{seatNumber}
                        </span>
                        <span
                          aria-hidden="true"
                          className={`pointer-events-none absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-[#060711] ${
                            isSpeaking
                              ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]'
                              : isDisconnectedHuman
                                ? 'bg-rose-500'
                                : 'bg-emerald-400'
                          }`}
                        />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate text-sm font-semibold text-[#f1f5f9]">
                            {player.name}
                          </span>
                          {isPlayerHost && (
                            <MysticBadge
                              variant="gold"
                              size="xs"
                              icon={<Crown className="h-3 w-3" />}
                            >
                              Chủ phòng
                            </MysticBadge>
                          )}
                          {isMe && (
                            <MysticBadge variant="emerald" size="xs">
                              Bạn
                            </MysticBadge>
                          )}
                        </div>

                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <span className="truncate text-[11px] text-[#94a3b8]">
                            {characterLabel}
                          </span>
                          <span className="text-[#94a3b8]/40" aria-hidden="true">
                            ·
                          </span>
                          {player.isBot ? (
                            <MysticBadge
                              variant="amethyst"
                              size="xs"
                              icon={<Bot className="h-2.5 w-2.5" />}
                            >
                              BOT
                            </MysticBadge>
                          ) : player.isConnected ? (
                            <MysticBadge
                              variant="emerald"
                              size="xs"
                              icon={<UserCheck className="h-2.5 w-2.5" />}
                            >
                              Sẵn sàng
                            </MysticBadge>
                          ) : (
                            <MysticBadge
                              variant="crimson"
                              size="xs"
                              icon={<WifiOff className="h-2.5 w-2.5" />}
                            >
                              Mất kết nối
                            </MysticBadge>
                          )}

                          {isSpeaking && (
                            <MysticBadge
                              variant="emerald"
                              size="xs"
                              icon={<Volume2 className="h-2.5 w-2.5" />}
                            >
                              Đang nói
                            </MysticBadge>
                          )}
                        </div>
                      </div>
                    </div>

                    {isHost && player.isBot && (
                      <button
                        type="button"
                        disabled={!connected || isRemovingBot}
                        onClick={() => onRemoveBot(player.id)}
                        aria-label={`Xóa Bot ${player.name}`}
                        title="Xóa Bot này"
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-rose-500/35 bg-rose-500/15 text-rose-200 transition hover:border-rose-400/60 hover:bg-rose-500/25 disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    )}
                  </motion.div>
                );
              })}
              </AnimatePresence>
            </div>

            {playerCount < MIN_PLAYERS && (
              <div className="mt-4 flex items-center gap-2 rounded-xl border border-amber-400/35 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-100">
                <AlertCircle className="h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
                <span>
                  Khuyến nghị mời thêm bạn bè qua mã phòng hoặc dùng{' '}
                  <strong>Thêm Bot</strong> để trải nghiệm nhanh.
                </span>
              </div>
            )}
          </MysticCard>
        </div>

        {/* Invite & Room Code Share Card */}
        <div className="lg:col-span-4">
          <MysticFoilCard
            as="aside"
            variant="hero"
            glow="gold"
            foilTone="gold"
            padding="lg"
            maxTiltDeg={3.5}
            aria-labelledby="invite-share-heading"
            className="space-y-4"
          >
            <div className="relative z-10 flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-400/35 bg-amber-500/15 text-amber-300">
                <Share2 className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h2
                  id="invite-share-heading"
                  className="font-mystic text-lg font-bold text-[#f1f5f9]"
                >
                  Mã Phòng &amp; Mời Bạn
                </h2>
                <p className="text-xs text-[#94a3b8]">Chia sẻ mã hoặc link tham gia</p>
              </div>
            </div>

            <div className="relative z-10 rounded-2xl border border-amber-400/35 bg-[#060711]/85 p-4 text-center">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#94a3b8]">
                Mã phòng hiện tại
              </div>
              <div className="mt-1 font-mono-code text-3xl font-extrabold tracking-[0.28em] text-amber-300 drop-shadow-[0_0_12px_rgba(245,158,11,0.35)]">
                {room.roomCode}
              </div>
              <div className="mt-2 flex items-center justify-center gap-2">
                <MysticBadge
                  variant={room.isPublic ? 'emerald' : 'amethyst'}
                  size="xs"
                  icon={
                    room.isPublic ? (
                      <Globe className="h-3 w-3" />
                    ) : (
                      <Lock className="h-3 w-3" />
                    )
                  }
                >
                  {room.isPublic ? 'Phòng Công Khai' : 'Phòng Riêng Tư'}
                </MysticBadge>
              </div>
            </div>

            <div className="relative z-10 space-y-2.5">
              <MysticButton
                variant="primary"
                size="md"
                fullWidth
                onClick={onCopyCode}
                icon={
                  copiedCode ? (
                    <Check className="h-4 w-4" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )
                }
              >
                {copiedCode ? 'Đã sao chép mã phòng!' : 'Sao chép mã phòng'}
              </MysticButton>

              <MysticButton
                variant="secondary"
                size="md"
                fullWidth
                onClick={onCopyInviteLink}
                icon={
                  copiedLink ? (
                    <Check className="h-4 w-4 text-emerald-300" />
                  ) : (
                    <Link2 className="h-4 w-4 text-violet-300" />
                  )
                }
              >
                {copiedLink
                  ? 'Đã sao chép link mời!'
                  : publicUrl
                    ? 'Sao chép link mời Online'
                    : 'Sao chép link mời'}
              </MysticButton>
            </div>

            <div className="relative z-10 rounded-xl border border-violet-500/20 bg-[#060711]/65 p-3">
              <div className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-[#94a3b8]">
                Đường dẫn mời trực tiếp
              </div>
              <p className="break-all font-mono-code text-[11px] text-[#cbd5e1]">
                {inviteUrl}
              </p>
            </div>
          </MysticFoilCard>
        </div>
      </div>
    );
  }
);

export default WaitingRoomMembers;
