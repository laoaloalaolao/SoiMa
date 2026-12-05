import React, { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  AlertCircle,
  Compass,
  Crown,
  Flame,
  Globe,
  KeyRound,
  Lock,
  Moon,
  Play,
  Plus,
  RefreshCw,
  Sparkles,
  Users,
} from 'lucide-react';
import {
  MysticBadge,
  MysticButton,
  MysticCard,
  MysticFoilCard,
  useMysticApp,
} from '../ui/MysticPrimitives';
import { resolveSelectedCharacterLabel } from './CharacterStudio';
import { ANIME_ART_URLS, getCharacterPortraitUrl } from '../../config/animeArt';
import { CHARACTER_SKIN_OPTIONS } from '../../config/constants';
import type { PlayerAppearance } from '../../types/game';

export interface PublicRoomsHubProps {
  playerName: string;
  onPlayerNameChange: (name: string) => void;
  appearance: PlayerAppearance;
  connected: boolean;
  roomCodeInput: string;
  onRoomCodeInputChange: (code: string) => void;
  onJoinRoom: (code: string, name: string, appearance: PlayerAppearance) => void;
  onOpenCharacterStudio: () => void;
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
  }) {
    const {
      publicRooms,
      isRefreshingPublicRooms,
      onRefreshPublicRooms,
      onCreateRoomWithOptions,
      isActionPending,
    } = useMysticApp();
    const reducedMotion = useReducedMotion();

    const [roomNameInput, setRoomNameInput] = useState('');
    const [isPublic, setIsPublic] = useState(true);
    const [formError, setFormError] = useState<string | null>(null);
    const [joiningTarget, setJoiningTarget] = useState<string | null>(null);

    const quickNameRef = useRef<HTMLInputElement | null>(null);
    const codeInputRef = useRef<HTMLInputElement | null>(null);

    const isCreating = isActionPending('createRoom');
    const isJoining = isActionPending('joinRoom');
    const trimmedName = playerName.trim();

    const selectedSkinId = appearance.characterSkin ?? 'none';
    const selectedSkinMeta = useMemo(
      () =>
        CHARACTER_SKIN_OPTIONS.find((item) => item.value === selectedSkinId) ??
        CHARACTER_SKIN_OPTIONS[0],
      [selectedSkinId]
    );
    const selectedCharacterLabel = useMemo(
      () => resolveSelectedCharacterLabel(appearance),
      [appearance]
    );
    const selectedPortraitUrl = useMemo(
      () =>
        getCharacterPortraitUrl(
          appearance.characterSkin,
          appearance.characterForm
        ),
      [appearance.characterForm, appearance.characterSkin]
    );
    const heroAccentColor =
      selectedSkinId !== 'none'
        ? selectedSkinMeta.accentColor
        : appearance.shirtColor || '#f59e0b';

    const ensureValidName = (): string | null => {
      const cleaned = playerName.trim();
      if (!cleaned) {
        setFormError('Vui lòng nhập tên hiển thị của bạn trước khi tạo hoặc vào phòng.');
        quickNameRef.current?.focus();
        return null;
      }
      return cleaned;
    };

    const handleCreateSubmit = (e: React.FormEvent) => {
      e.preventDefault();
      if (!connected || isCreating || isJoining) return;
      const cleanedName = ensureValidName();
      if (!cleanedName) return;
      setFormError(null);
      const trimmedRoomName = roomNameInput.trim();
      onCreateRoomWithOptions(cleanedName, appearance, {
        isPublic,
        ...(trimmedRoomName ? { roomName: trimmedRoomName } : {}),
      });
    };

    const handleJoinByCodeSubmit = (e: React.FormEvent) => {
      e.preventDefault();
      if (!connected || isJoining || isCreating) return;
      const cleanedName = ensureValidName();
      if (!cleanedName) return;
      const cleanedCode = roomCodeInput.trim().toUpperCase();
      if (!cleanedCode) {
        setFormError('Vui lòng nhập mã phòng gồm 5 ký tự để tham gia.');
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
      <div className="space-y-5">
        {/* Anime Key-Art Hero Banner */}
        <section
          aria-label="Huyết Nguyệt Sảnh Chính"
          data-testid="lobby-anime-hero-banner"
          className="group relative overflow-hidden rounded-2xl border border-amber-400/35 bg-[#080916] shadow-[0_18px_46px_-14px_rgba(6,7,17,0.92),0_0_34px_-10px_rgba(225,29,72,0.34)]"
        >
          {/* Widescreen Eclipse Village Key-Art */}
          <img
            src={ANIME_ART_URLS.heroEclipse}
            alt=""
            aria-hidden="true"
            className="pointer-events-none select-none absolute inset-0 h-full w-full object-cover object-[center_32%] transition-transform duration-700 ease-out group-hover:scale-[1.02]"
          />

          {/* Dark Crimson-Amethyst Gradient Scrim */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#060711]/95 via-[#180a2c]/78 to-[#2d091d]/42"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#060711]/90 via-[#0c0e1d]/20 to-[#060711]/40"
          />
          <div
            aria-hidden="true"
            style={{
              background: `radial-gradient(circle at 14% 50%, ${heroAccentColor}29 0%, transparent 55%)`,
            }}
            className="pointer-events-none absolute inset-0"
          />

          <div className="relative z-10 flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-5">
            {/* Selected Character Anime Portrait + Player Identity */}
            <div className="flex min-w-0 items-center gap-3.5 sm:gap-4">
              <button
                type="button"
                onClick={onOpenCharacterStudio}
                title="Nhấn để đổi nhân vật Anime 3D"
                className="group/avatar relative h-[72px] w-[72px] sm:h-20 sm:w-20 shrink-0 rounded-2xl p-[2px] transition-transform duration-200 hover:scale-[1.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                style={{
                  background: `linear-gradient(135deg, ${heroAccentColor}, ${selectedSkinMeta.secondaryColor || '#fbbf24'})`,
                  boxShadow: `0 0 24px -4px ${heroAccentColor}88`,
                }}
              >
                <span className="block h-full w-full overflow-hidden rounded-[14px] bg-[#080916]">
                  <img
                    src={selectedPortraitUrl}
                    alt={selectedCharacterLabel}
                    className="h-full w-full object-cover object-top transition-transform duration-300 group-hover/avatar:scale-105"
                  />
                </span>
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full border border-amber-300/70 bg-[#060711] text-amber-300 shadow-[0_0_10px_rgba(251,191,36,0.65)]"
                >
                  <Sparkles className="h-2.5 w-2.5" />
                </span>
              </button>

              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 rounded-full border border-rose-400/45 bg-rose-950/65 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-rose-200 backdrop-blur-sm">
                    <Moon className="h-3 w-3 shrink-0 text-amber-300" aria-hidden="true" />
                    <span>Đêm Huyết Nguyệt · 24 Nhân Vật Anime 3D</span>
                  </span>
                </div>

                <h2 className="font-mystic truncate text-base font-extrabold tracking-wide text-[#f1f5f9] sm:text-xl drop-shadow-[0_2px_10px_rgba(6,7,17,0.9)]">
                  {trimmedName
                    ? `Chào mừng trở lại, ${trimmedName}!`
                    : 'Thôn Làng Nguyệt Thực Đang Vẫy Gọi'}
                </h2>

                <div className="flex flex-wrap items-center gap-1.5">
                  <MysticBadge
                    variant={trimmedName ? 'gold' : 'slate'}
                    size="xs"
                    dot={Boolean(trimmedName)}
                  >
                    {trimmedName || 'Chưa đặt tên'}
                  </MysticBadge>
                  <MysticBadge
                    variant="amethyst"
                    size="xs"
                    icon={<Sparkles className="h-2.5 w-2.5 text-amber-300" />}
                  >
                    {selectedCharacterLabel}
                  </MysticBadge>
                  {selectedSkinId !== 'none' && (
                    <span
                      className="rounded-full border px-2 py-0.5 text-[10px] font-bold leading-none backdrop-blur-sm"
                      style={{
                        color: '#f8fafc',
                        borderColor: `${heroAccentColor}80`,
                        backgroundColor: `${heroAccentColor}26`,
                      }}
                    >
                      {selectedSkinMeta.tag}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Direct CTA to Character Studio */}
            <div className="flex shrink-0 items-center sm:pl-2">
              <MysticButton
                type="button"
                variant="primary"
                size="md"
                onClick={onOpenCharacterStudio}
                icon={<Sparkles className="h-4 w-4" />}
                className="w-full sm:w-auto"
              >
                Tủ Nhân Vật
              </MysticButton>
            </div>
          </div>
        </section>

        {/* Inline Quick Name Bar if user has not set a display name yet */}
        {!trimmedName && (
          <MysticCard
            variant="elevated"
            glow="gold"
            padding="md"
            className="animate-mystic-fade-in"
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div className="min-w-0 flex-1">
                <label
                  htmlFor="hub-quick-player-name"
                  className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-300"
                >
                  <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Tên hiển thị của bạn</span>
                </label>
                <input
                  ref={quickNameRef}
                  id="hub-quick-player-name"
                  type="text"
                  maxLength={18}
                  value={playerName}
                  onChange={(e) => {
                    onPlayerNameChange(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  placeholder="Nhập tên để tạo hoặc vào phòng (VD: Thợ Săn Đêm)..."
                  className="min-h-[44px] w-full rounded-xl border border-amber-400/40 bg-[#060711]/85 px-4 py-2.5 text-sm font-medium text-[#f1f5f9] placeholder:text-[#94a3b8]/70 outline-none transition focus:border-amber-400 focus:ring-2 focus:ring-amber-400/25"
                />
              </div>

              <MysticButton
                variant="secondary"
                size="md"
                onClick={onOpenCharacterStudio}
                icon={<Sparkles className="h-4 w-4 text-violet-300" />}
              >
                Tùy chỉnh nhân vật 3D
              </MysticButton>
            </div>
          </MysticCard>
        )}

        {formError && (
          <div
            role="alert"
            className="animate-mystic-fade-in flex items-start gap-2.5 rounded-xl border border-rose-500/45 bg-rose-950/50 px-4 py-3 text-xs font-medium text-rose-100 backdrop-blur-md"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" aria-hidden="true" />
            <span className="leading-relaxed">{formError}</span>
          </div>
        )}

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Left Column: Create Room + Join by Code */}
          <div className="flex flex-col gap-5 lg:col-span-5">
            {/* Create Room Card */}
            <MysticFoilCard
              as="section"
              variant="hero"
              glow="gold"
              foilTone="gold"
              padding="lg"
              maxTiltDeg={3.5}
              aria-labelledby="create-room-heading"
            >
              <form onSubmit={handleCreateSubmit} className="relative z-10 space-y-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-400/45 bg-amber-500/15 text-amber-300 shadow-[0_0_16px_-4px_rgba(245,158,11,0.45)]">
                    <Flame className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <h2
                      id="create-room-heading"
                      className="font-mystic text-lg font-bold text-[#f1f5f9]"
                    >
                      Tạo Phòng Mới
                    </h2>
                    <p className="text-xs text-[#cbd5e1]">
                      Mở bàn lửa trại cho 5–20 người chơi
                    </p>
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <label
                      htmlFor="create-room-name"
                      className="text-xs font-semibold uppercase tracking-wider text-[#cbd5e1]"
                    >
                      Tên phòng (tùy chọn)
                    </label>
                    <span className="font-mono-code text-[11px] text-[#94a3b8]">
                      {roomNameInput.length}/40
                    </span>
                  </div>
                  <input
                    id="create-room-name"
                    type="text"
                    maxLength={40}
                    value={roomNameInput}
                    onChange={(e) => setRoomNameInput(e.target.value)}
                    placeholder={`VD: Phòng của ${trimmedName || 'Bạn'}...`}
                    className="min-h-[44px] w-full rounded-xl border border-violet-500/30 bg-[#060711]/85 px-3.5 py-2 text-sm text-[#f1f5f9] placeholder:text-[#94a3b8]/65 outline-none transition focus:border-amber-400/75 focus:ring-2 focus:ring-amber-400/25"
                  />
                </div>

                <div>
                  <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#cbd5e1]">
                    Chế độ phòng
                  </span>
                  <div
                    role="group"
                    aria-label="Chế độ hiển thị phòng"
                    className="grid grid-cols-2 gap-1.5 rounded-xl border border-violet-500/25 bg-[#060711]/85 p-1"
                  >
                    <button
                      type="button"
                      aria-pressed={isPublic}
                      onClick={() => setIsPublic(true)}
                      className={`min-h-[44px] inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                        isPublic
                          ? 'border border-emerald-400/50 bg-emerald-500/20 text-emerald-100 shadow-sm'
                          : 'border border-transparent text-[#cbd5e1] hover:bg-violet-500/15 hover:text-white'
                      }`}
                    >
                      <Globe className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Công Khai</span>
                    </button>

                    <button
                      type="button"
                      aria-pressed={!isPublic}
                      onClick={() => setIsPublic(false)}
                      className={`min-h-[44px] inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                        !isPublic
                          ? 'border border-amber-400/55 bg-amber-500/20 text-amber-100 shadow-sm'
                          : 'border border-transparent text-[#cbd5e1] hover:bg-violet-500/15 hover:text-white'
                      }`}
                    >
                      <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Riêng Tư</span>
                    </button>
                  </div>
                  <p className="mt-1.5 text-[11px] text-[#94a3b8]">
                    {isPublic
                      ? 'Hiển thị trực tiếp trên danh sách Phòng Công Khai để mọi người cùng tham gia.'
                      : 'Ẩn khỏi danh sách chung — chỉ người có mã phòng hoặc link mời mới vào được.'}
                  </p>
                </div>

                <MysticButton
                  type="submit"
                  variant="primary"
                  size="lg"
                  fullWidth
                  loading={isCreating}
                  disabled={!connected || isCreating || isJoining}
                  icon={<Plus className="h-4 w-4 stroke-[2.5]" />}
                >
                  Tạo Phòng
                </MysticButton>
              </form>
            </MysticFoilCard>

            {/* Join by Code Card */}
            <MysticCard
              as="section"
              variant="default"
              glow="amethyst"
              padding="lg"
              aria-labelledby="join-code-heading"
            >
              <form onSubmit={handleJoinByCodeSubmit} className="space-y-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-violet-400/35 bg-violet-500/15 text-violet-300">
                    <KeyRound className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <h2
                      id="join-code-heading"
                      className="font-mystic text-lg font-bold text-[#f1f5f9]"
                    >
                      Vào Bằng Mã Phòng
                    </h2>
                    <p className="text-xs text-[#cbd5e1]">
                      Nhập mã 5 ký tự từ bạn bè để ngồi vào bàn
                    </p>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="join-room-code"
                    className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#cbd5e1]"
                  >
                    Mã phòng
                  </label>
                  <input
                    ref={codeInputRef}
                    id="join-room-code"
                    type="text"
                    maxLength={5}
                    value={roomCodeInput}
                    onChange={(e) => {
                      const next = e.target.value
                        .toUpperCase()
                        .replace(/[^A-Z0-9]/g, '')
                        .slice(0, 5);
                      onRoomCodeInputChange(next);
                      if (formError) setFormError(null);
                    }}
                    placeholder="VD: WOLF8"
                    className="min-h-[48px] w-full rounded-xl border border-violet-500/30 bg-[#060711]/85 px-4 py-3 text-center font-mono-code text-lg font-bold tracking-[0.28em] text-amber-200 uppercase placeholder:text-sm placeholder:font-normal placeholder:tracking-normal placeholder:text-[#94a3b8]/60 outline-none transition focus:border-violet-400 focus:ring-2 focus:ring-violet-400/25"
                  />
                </div>

                <MysticButton
                  type="submit"
                  variant="secondary"
                  size="lg"
                  fullWidth
                  loading={isJoining && joiningTarget === 'CODE'}
                  disabled={
                    !connected ||
                    isJoining ||
                    isCreating ||
                    roomCodeInput.trim().length === 0
                  }
                  icon={<Play className="h-4 w-4 fill-current" />}
                >
                  Vào Phòng
                </MysticButton>
              </form>
            </MysticCard>
          </div>

          {/* Right Column: Live Public Rooms List */}
          <div className="lg:col-span-7">
            <MysticCard
              as="section"
              variant="elevated"
              glow="amethyst"
              padding="lg"
              aria-labelledby="public-rooms-heading"
              className="flex h-full flex-col"
            >
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-violet-500/20 pb-3.5">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-400/35 bg-emerald-500/15 text-emerald-300">
                    <Compass className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2
                        id="public-rooms-heading"
                        className="font-mystic text-lg font-bold text-[#f1f5f9]"
                      >
                        Phòng Công Khai Đang Mở
                      </h2>
                      <MysticBadge
                        variant={publicRooms.length > 0 ? 'emerald' : 'slate'}
                        size="sm"
                        dot
                      >
                        {publicRooms.length} phòng
                      </MysticBadge>
                    </div>
                    <p className="text-xs text-[#94a3b8]">
                      Cập nhật trực tiếp theo thời gian thực khi có phòng mới
                    </p>
                  </div>
                </div>

                <MysticButton
                  variant="secondary"
                  size="sm"
                  loading={isRefreshingPublicRooms}
                  disabled={!connected || isRefreshingPublicRooms}
                  onClick={onRefreshPublicRooms}
                  icon={<RefreshCw className="h-3.5 w-3.5" />}
                >
                  Làm mới
                </MysticButton>
              </div>

              {publicRooms.length === 0 ? (
                <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-violet-500/25 bg-[#060711]/55 px-6 py-12 text-center">
                  <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border border-violet-400/30 bg-violet-500/15 text-violet-300">
                    <Moon className="h-7 w-7" aria-hidden="true" />
                  </div>
                  <h3 className="font-mystic text-base font-bold text-[#f1f5f9]">
                    Chưa có phòng công khai nào đang mở
                  </h3>
                  <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-[#94a3b8]">
                    Hãy tạo một phòng mới với chế độ <strong>Công Khai</strong> bên cạnh để
                    mời mọi người cùng quây quần quanh ánh lửa trại!
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                  <AnimatePresence initial={false}>
                    {publicRooms.map((item, idx) => {
                      const isFull = item.playerCount >= item.maxPlayers;
                      const isJoiningThis = isJoining && joiningTarget === item.code;
                      return (
                        <motion.div
                          key={item.code}
                          initial={reducedMotion ? false : { opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
                          transition={{
                            duration: reducedMotion ? 0.01 : 0.2,
                            delay: reducedMotion ? 0 : Math.min(idx, 6) * 0.035,
                          }}
                        >
                          <MysticFoilCard
                            variant="elevated"
                            glow={isFull ? 'crimson' : 'amethyst'}
                            foilTone={isFull ? 'crimson' : 'amethyst'}
                            padding="md"
                            maxTiltDeg={4.2}
                            className="flex h-full flex-col justify-between gap-3 bg-[#060711]/80"
                          >
                            <div className="relative z-10 min-w-0 space-y-2">
                              <div className="flex items-start justify-between gap-2">
                                <h3 className="min-w-0 truncate text-sm font-bold text-[#f1f5f9]">
                                  {item.roomName}
                                </h3>
                                <MysticBadge
                                  variant="gold"
                                  size="xs"
                                  className="shrink-0 font-mono-code"
                                >
                                  #{item.code}
                                </MysticBadge>
                              </div>

                              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#cbd5e1]">
                                <span className="inline-flex min-w-0 items-center gap-1.5 truncate">
                                  <Crown
                                    className="h-3.5 w-3.5 shrink-0 text-amber-400"
                                    aria-hidden="true"
                                  />
                                  <span className="truncate">{item.hostName}</span>
                                </span>

                                <MysticBadge
                                  variant={isFull ? 'crimson' : 'emerald'}
                                  size="xs"
                                  dot={!isFull}
                                  icon={<Users className="h-3 w-3" />}
                                  className="font-mono-code tabular-nums"
                                >
                                  {item.playerCount}/{item.maxPlayers}
                                </MysticBadge>
                              </div>
                            </div>

                            <div className="relative z-10">
                              <MysticButton
                                variant={isFull ? 'ghost' : 'emerald'}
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
                              >
                                {isFull ? 'Phòng đã đầy' : 'Tham Gia'}
                              </MysticButton>
                            </div>
                          </MysticFoilCard>
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
                </div>
              )}

              {/* Feature highlights strip */}
              <div className="mt-5 grid grid-cols-3 gap-2.5 rounded-xl border border-violet-500/20 bg-[#060711]/60 p-3 text-center">
                <div>
                  <div className="font-mono-code text-sm font-bold text-amber-300">
                    5 – 20
                  </div>
                  <div className="text-[11px] text-[#94a3b8]">Người chơi</div>
                </div>
                <div className="border-x border-violet-500/20">
                  <div className="font-mono-code text-sm font-bold text-violet-300">
                    23 Vai
                  </div>
                  <div className="text-[11px] text-[#94a3b8]">9 Sự kiện 3D</div>
                </div>
                <div>
                  <div className="font-mono-code text-sm font-bold text-emerald-300">
                    Voice
                  </div>
                  <div className="text-[11px] text-[#94a3b8]">WebRTC &amp; Bot</div>
                </div>
              </div>
            </MysticCard>
          </div>
        </div>
      </div>
    );
  }
);

export default PublicRoomsHub;
