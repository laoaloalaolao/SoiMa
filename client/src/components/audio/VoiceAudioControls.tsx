import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Gamepad2,
  Headphones,
  Lock,
  Mic,
  MicOff,
  Music,
  Radio,
  SlidersHorizontal,
  Sparkles,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { MicPermissionStatus, VoiceAudioControlsProps } from '../../types/game';
import {
  MysticBadge,
  MysticButton,
  MysticCard,
  useMysticApp,
  type MysticBadgeVariant,
} from '../ui/MysticPrimitives';

function getMicStatusBadge(
  status: MicPermissionStatus,
  voiceActive: boolean,
  isSilenced: boolean
): { label: string; variant: MysticBadgeVariant } {
  if (isSilenced) {
    return {
      label: 'Đang bị câm — Micro bị khóa',
      variant: 'gold',
    };
  }
  switch (status) {
    case 'granted':
      return {
        label: voiceActive ? 'Micro sẵn sàng' : 'Đã cấp quyền micro',
        variant: 'emerald',
      };
    case 'denied':
      return {
        label: 'Chặn quyền micro — Chỉ nghe',
        variant: 'crimson',
      };
    case 'unavailable':
      return {
        label: 'Không có micro — Chỉ nghe',
        variant: 'gold',
      };
    case 'prompt':
      return {
        label: 'Đang xin quyền micro...',
        variant: 'amethyst',
      };
    default:
      return {
        label: voiceActive ? 'Đang nghe phòng' : 'Chưa bật voice',
        variant: 'slate',
      };
  }
}

export const VoiceAudioControls: React.FC<VoiceAudioControlsProps> = React.memo(
  function VoiceAudioControls({
    room,
    myPlayerId,
    isSilenced = false,
    voiceSnapshot,
    gameVolume,
    onToggleMic,
    onSelectDevice,
    onChangeMicGain,
    onChangeVoiceVolume,
    onChangeGameVolume,
    onTogglePeerLocalMute,
  }) {
    const {
      voiceLinesEnabled,
      onToggleVoiceLines,
      emoteMusicVolume,
      onChangeEmoteMusicVolume,
    } = useMysticApp();
    const [open, setOpen] = useState(false);
    const [mobileTop, setMobileTop] = useState<number>(104);
    const prevVoiceVolumeRef = useRef<number>(
      voiceSnapshot.voiceVolume > 0 ? voiceSnapshot.voiceVolume : 1
    );
    const prevEmoteMusicVolumeRef = useRef<number>(
      emoteMusicVolume > 0 ? emoteMusicVolume : 0.7
    );
    const containerRef = useRef<HTMLDivElement | null>(null);
    const triggerBarRef = useRef<HTMLDivElement | null>(null);

    const titleId = useId();
    const deviceSelectId = useId();
    const micGainId = useId();
    const voiceVolId = useId();
    const gameVolId = useId();
    const emoteMusicVolId = useId();
    const animeVoiceLabelId = useId();

    useEffect(() => {
      if (voiceSnapshot.voiceVolume > 0) {
        prevVoiceVolumeRef.current = voiceSnapshot.voiceVolume;
      }
    }, [voiceSnapshot.voiceVolume]);

    useEffect(() => {
      if (emoteMusicVolume > 0.001) {
        prevEmoteMusicVolumeRef.current = emoteMusicVolume;
      }
    }, [emoteMusicVolume]);

    useEffect(() => {
      if (!open) return;
      const handleKeyDown = (event: KeyboardEvent) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          setOpen(false);
        }
      };
      const handlePointerDown = (event: PointerEvent) => {
        const target = event.target as Node | null;
        if (containerRef.current && target && !containerRef.current.contains(target)) {
          setOpen(false);
        }
      };
      window.addEventListener('keydown', handleKeyDown);
      document.addEventListener('pointerdown', handlePointerDown);
      return () => {
        window.removeEventListener('keydown', handleKeyDown);
        document.removeEventListener('pointerdown', handlePointerDown);
      };
    }, [open]);

    const handleTogglePopover = useCallback(() => {
      setOpen((prev) => {
        const next = !prev;
        if (next && triggerBarRef.current && typeof window !== 'undefined') {
          const rect = triggerBarRef.current.getBoundingClientRect();
          const clampedTop = Math.max(64, Math.min(rect.bottom + 8, window.innerHeight - 260));
          setMobileTop(Math.round(clampedTop));
        }
        return next;
      });
    }, []);

    const handleToggleSpeakerMute = useCallback(() => {
      if (voiceSnapshot.voiceVolume > 0) {
        prevVoiceVolumeRef.current = voiceSnapshot.voiceVolume;
        onChangeVoiceVolume(0);
      } else {
        onChangeVoiceVolume(prevVoiceVolumeRef.current || 1);
      }
    }, [voiceSnapshot.voiceVolume, onChangeVoiceVolume]);

    const handleToggleEmoteMusicMute = useCallback(() => {
      if (emoteMusicVolume > 0.001) {
        prevEmoteMusicVolumeRef.current = emoteMusicVolume;
        onChangeEmoteMusicVolume(0);
      } else {
        onChangeEmoteMusicVolume(prevEmoteMusicVolumeRef.current || 0.7);
      }
    }, [emoteMusicVolume, onChangeEmoteMusicVolume]);

    const me = useMemo(
      () => room.players.find((p) => p.id === myPlayerId) ?? null,
      [room.players, myPlayerId]
    );

    const humanPeers = useMemo(
      () => room.players.filter((p) => !p.isBot && p.id !== myPlayerId),
      [room.players, myPlayerId]
    );

    const isMySpeaking = Boolean(
      voiceSnapshot.voiceActive &&
        !voiceSnapshot.muted &&
        !isSilenced &&
        (voiceSnapshot.speakingPeers[myPlayerId] || voiceSnapshot.micLevel > 7)
    );

    const micActiveAndUnmuted =
      voiceSnapshot.voiceActive && !voiceSnapshot.muted && !isSilenced;
    const isSpeakerMuted = voiceSnapshot.voiceVolume <= 0.001;
    const statusBadge = getMicStatusBadge(
      voiceSnapshot.micStatus,
      voiceSnapshot.voiceActive,
      isSilenced
    );

    const isActiveMatch = room.phase !== 'LOBBY' && room.phase !== 'GAME_OVER';
    const micMeterColor =
      voiceSnapshot.micLevel > 75
        ? 'bg-rose-400'
        : voiceSnapshot.micLevel > 40
          ? 'bg-amber-400'
          : 'bg-emerald-400';

    return (
      <div ref={containerRef} className="relative inline-flex items-center">
        {/* Quick Control Bar */}
        <div ref={triggerBarRef} className="inline-flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={onToggleMic}
            disabled={isSilenced}
            aria-pressed={micActiveAndUnmuted}
            aria-label={
              isSilenced
                ? 'Micro đang bị khóa do bùa câm'
                : micActiveAndUnmuted
                  ? 'Tắt micro voice chat'
                  : 'Bật micro voice chat'
            }
            title={
              isSilenced
                ? 'Bạn đang bị Pháp Sư Câm yểm bùa'
                : micActiveAndUnmuted
                  ? 'Nhấn để tắt micro'
                  : 'Nhấn để bật micro'
            }
            className={`relative inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] px-2.5 sm:px-3 rounded-2xl border text-xs sm:text-sm font-semibold backdrop-blur-md transition-[transform,border-color,background-color] duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
              isSilenced
                ? 'cursor-not-allowed border-amber-400/50 bg-amber-950/60 text-amber-200/90 opacity-85'
                : micActiveAndUnmuted
                  ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-100 shadow-[0_0_16px_-4px_rgba(16,185,129,0.5)] hover:bg-emerald-500/30'
                  : 'border-violet-500/30 bg-[#0c0e1d]/85 text-[#f1f5f9] hover:border-violet-400/55 hover:bg-[#13162b]'
            }`}
          >
            {isMySpeaking && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -inset-0.5 rounded-2xl border-2 border-emerald-400/65 animate-mystic-pulse"
              />
            )}
            {isSilenced ? (
              <Lock className="w-4 h-4 shrink-0 text-amber-300" aria-hidden="true" />
            ) : micActiveAndUnmuted ? (
              <Mic className="w-4 h-4 shrink-0 text-emerald-300" aria-hidden="true" />
            ) : (
              <MicOff className="w-4 h-4 shrink-0 text-rose-300" aria-hidden="true" />
            )}
            <span className="hidden md:inline whitespace-nowrap">
              {isSilenced ? 'Bị câm' : micActiveAndUnmuted ? 'Mic Bật' : 'Mic Tắt'}
            </span>
          </button>

          <button
            type="button"
            onClick={handleTogglePopover}
            aria-expanded={open}
            aria-haspopup="dialog"
            aria-label="Cài đặt âm thanh và micro"
            title="Cài đặt âm thanh, micro và loa"
            className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] px-2.5 sm:px-3 rounded-2xl border text-xs sm:text-sm font-semibold backdrop-blur-md transition-[transform,border-color,background-color] duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
              open
                ? 'border-amber-400/65 bg-violet-950/85 text-amber-200 shadow-[0_0_18px_-6px_rgba(245,158,11,0.45)]'
                : 'border-violet-500/30 bg-[#0c0e1d]/85 text-[#f1f5f9] hover:border-amber-400/50 hover:bg-[#13162b]'
            }`}
          >
            {isSpeakerMuted ? (
              <VolumeX className="w-4 h-4 shrink-0 text-rose-300" aria-hidden="true" />
            ) : (
              <SlidersHorizontal className="w-4 h-4 shrink-0 text-amber-300" aria-hidden="true" />
            )}
            <span className="hidden lg:inline whitespace-nowrap">Âm thanh</span>
          </button>
        </div>

        {/* Compact Mic / Speaker / Volume Popover (z-30, never overflows 390px right edge) */}
        {open && (
          <div
            role="dialog"
            aria-modal="false"
            aria-labelledby={titleId}
            style={{ '--popover-mobile-top': `${mobileTop}px` } as React.CSSProperties}
            className="fixed left-3 right-3 top-[var(--popover-mobile-top,6.5rem)] ml-auto w-auto max-w-[360px] max-h-[calc(100dvh-var(--popover-mobile-top,6.5rem)-0.75rem)] z-30 sm:absolute sm:left-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[356px] sm:max-h-[76vh] flex flex-col animate-mystic-scale-in"
          >
            <MysticCard
              variant="strong"
              glow="amethyst"
              padding="none"
              className="flex min-h-0 max-h-full flex-col overflow-hidden"
            >
              {/* Popover Header */}
              <div className="flex items-center justify-between gap-2 border-b border-violet-500/20 bg-[#060711]/55 px-3.5 py-2.5 shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-amber-400/35 bg-violet-500/15 text-amber-300">
                    <Headphones className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <h2
                      id={titleId}
                      className="font-mystic text-sm font-bold text-[#f1f5f9] truncate"
                    >
                      Âm Thanh &amp; Thoại
                    </h2>
                    <p className="text-[11px] text-[#94a3b8] truncate">
                      Micro, loa phòng &amp; hiệu ứng
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Đóng bảng âm thanh"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-violet-500/25 bg-[#13162b]/80 text-[#cbd5e1] transition hover:border-violet-400/50 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              {/* Scrollable Popover Body */}
              <div className="flex-1 overflow-y-auto overscroll-contain p-3.5 space-y-3">
                {/* Status + Quick Mic & Speaker Toggles */}
                <div className="rounded-xl border border-violet-500/20 bg-[#060711]/60 p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <MysticBadge
                      variant={statusBadge.variant}
                      size="xs"
                      icon={
                        voiceSnapshot.micStatus === 'granted' && !isSilenced ? (
                          <CheckCircle2 className="h-3 w-3" />
                        ) : (
                          <AlertCircle className="h-3 w-3" />
                        )
                      }
                      className="max-w-full truncate"
                    >
                      {statusBadge.label}
                    </MysticBadge>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <MysticButton
                      variant={
                        isSilenced
                          ? 'secondary'
                          : micActiveAndUnmuted
                            ? 'emerald'
                            : 'danger'
                      }
                      size="sm"
                      disabled={isSilenced}
                      aria-pressed={micActiveAndUnmuted}
                      onClick={onToggleMic}
                      icon={
                        isSilenced ? (
                          <Lock className="h-3.5 w-3.5" />
                        ) : micActiveAndUnmuted ? (
                          <Mic className="h-3.5 w-3.5" />
                        ) : (
                          <MicOff className="h-3.5 w-3.5" />
                        )
                      }
                      className="min-h-[42px]"
                    >
                      {isSilenced
                        ? 'Bị câm'
                        : micActiveAndUnmuted
                          ? 'Mic: Bật'
                          : 'Mic: Tắt'}
                    </MysticButton>

                    <MysticButton
                      variant={isSpeakerMuted ? 'danger' : 'secondary'}
                      size="sm"
                      aria-pressed={!isSpeakerMuted}
                      onClick={handleToggleSpeakerMute}
                      icon={
                        isSpeakerMuted ? (
                          <VolumeX className="h-3.5 w-3.5" />
                        ) : (
                          <Volume2 className="h-3.5 w-3.5 text-violet-300" />
                        )
                      }
                      className="min-h-[42px]"
                    >
                      {isSpeakerMuted ? 'Loa: Tắt' : 'Loa: Bật'}
                    </MysticButton>
                  </div>

                  {/* Live Mic Meter */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] text-[#cbd5e1]">
                      <span>Tín hiệu micro</span>
                      <span className="font-mono-code tabular-nums text-[#f1f5f9]">
                        {voiceSnapshot.micLevel}%
                      </span>
                    </div>
                    <div
                      role="progressbar"
                      aria-label="Mức tín hiệu micro"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={voiceSnapshot.micLevel}
                      className="h-2 w-full rounded-full bg-[#13162b] overflow-hidden border border-violet-500/20"
                    >
                      <div
                        className={`h-full transition-all duration-75 ${micMeterColor}`}
                        style={{
                          width: `${Math.min(100, Math.max(0, voiceSnapshot.micLevel))}%`,
                        }}
                      />
                    </div>
                  </div>

                  {(voiceSnapshot.micStatus === 'denied' ||
                    voiceSnapshot.micStatus === 'unavailable') && (
                    <p className="text-[11px] text-[#cbd5e1] leading-relaxed">
                      Bạn vẫn nghe được phòng bình thường. Cấp quyền micro trên trình duyệt
                      nếu muốn nói chuyện.
                    </p>
                  )}
                </div>

                {/* Device Selector & Sliders */}
                <div className="rounded-xl border border-violet-500/20 bg-[#060711]/60 p-3 space-y-3">
                  <div className="space-y-1">
                    <label
                      htmlFor={deviceSelectId}
                      className="block text-[11px] font-semibold uppercase tracking-wider text-[#cbd5e1]"
                    >
                      Thiết bị Micro
                    </label>
                    <select
                      id={deviceSelectId}
                      value={voiceSnapshot.selectedDeviceId}
                      onChange={(e) => onSelectDevice(e.target.value)}
                      className="w-full min-h-[40px] rounded-xl border border-violet-500/30 bg-[#0c0e1d] px-2.5 py-1.5 text-xs text-[#f1f5f9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                    >
                      <option value="">Mặc định hệ thống</option>
                      {voiceSnapshot.devices.map((device) => (
                        <option key={device.deviceId} value={device.deviceId}>
                          {device.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Mic Gain */}
                  <div className="space-y-0.5">
                    <div className="flex items-center justify-between text-xs">
                      <label
                        htmlFor={micGainId}
                        className="inline-flex items-center gap-1.5 font-medium text-[#cbd5e1]"
                      >
                        <Radio className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                        <span>Độ nhạy Mic (Gain)</span>
                      </label>
                      <span className="font-mono-code text-[11px] tabular-nums text-emerald-300">
                        {Math.round(voiceSnapshot.micGain * 100)}%
                      </span>
                    </div>
                    <input
                      id={micGainId}
                      type="range"
                      min={0}
                      max={2}
                      step={0.05}
                      value={voiceSnapshot.micGain}
                      onChange={(e) => onChangeMicGain(Number.parseFloat(e.target.value))}
                      className="w-full h-9 accent-emerald-400 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-lg"
                    />
                  </div>

                  {/* Voice Volume */}
                  <div className="space-y-0.5">
                    <div className="flex items-center justify-between text-xs">
                      <label
                        htmlFor={voiceVolId}
                        className="inline-flex items-center gap-1.5 font-medium text-[#cbd5e1]"
                      >
                        <Volume2 className="h-3.5 w-3.5 text-violet-400" aria-hidden="true" />
                        <span>Âm lượng Voice</span>
                      </label>
                      <span className="font-mono-code text-[11px] tabular-nums text-violet-300">
                        {Math.round(voiceSnapshot.voiceVolume * 100)}%
                      </span>
                    </div>
                    <input
                      id={voiceVolId}
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={voiceSnapshot.voiceVolume}
                      onChange={(e) => onChangeVoiceVolume(Number.parseFloat(e.target.value))}
                      className="w-full h-9 accent-violet-400 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-lg"
                    />
                  </div>

                  {/* Game Sound Volume */}
                  <div className="space-y-0.5">
                    <div className="flex items-center justify-between text-xs">
                      <label
                        htmlFor={gameVolId}
                        className="inline-flex items-center gap-1.5 font-medium text-[#cbd5e1]"
                      >
                        <Gamepad2 className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                        <span>Hiệu ứng Game</span>
                      </label>
                      <span className="font-mono-code text-[11px] tabular-nums text-amber-300">
                        {Math.round(gameVolume * 100)}%
                      </span>
                    </div>
                    <input
                      id={gameVolId}
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={gameVolume}
                      onChange={(e) => onChangeGameVolume(Number.parseFloat(e.target.value))}
                      className="w-full h-9 accent-amber-400 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-lg"
                    />
                  </div>

                  {/* Emote Music Volume */}
                  <div className="space-y-0.5">
                    <div className="flex items-center justify-between text-xs">
                      <div className="inline-flex items-center gap-1.5 font-medium text-[#cbd5e1]">
                        <button
                          type="button"
                          onClick={handleToggleEmoteMusicMute}
                          aria-pressed={emoteMusicVolume <= 0.001}
                          aria-label={
                            emoteMusicVolume <= 0.001
                              ? 'Bật lại âm lượng Nhạc Emote'
                              : 'Tắt tiếng Nhạc Emote'
                          }
                          title={
                            emoteMusicVolume <= 0.001
                              ? 'Nhấn để bật lại Nhạc Emote'
                              : 'Nhấn để tắt tiếng Nhạc Emote'
                          }
                          className={`inline-flex h-6 w-6 items-center justify-center rounded-md border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                            emoteMusicVolume <= 0.001
                              ? 'border-rose-500/45 bg-rose-500/15 text-rose-300 hover:bg-rose-500/25'
                              : 'border-fuchsia-400/35 bg-fuchsia-500/15 text-fuchsia-300 hover:bg-fuchsia-500/25'
                          }`}
                        >
                          <Music className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <label htmlFor={emoteMusicVolId} className="cursor-pointer">
                          Nhạc Emote
                        </label>
                      </div>
                      <span className="font-mono-code text-[11px] tabular-nums text-fuchsia-300">
                        {Math.round(emoteMusicVolume * 100)}%
                      </span>
                    </div>
                    <input
                      id={emoteMusicVolId}
                      type="range"
                      data-testid="emote-music-volume-slider"
                      min={0}
                      max={1}
                      step={0.05}
                      value={emoteMusicVolume}
                      onChange={(e) =>
                        onChangeEmoteMusicVolume(Number.parseFloat(e.target.value))
                      }
                      className="w-full h-9 accent-fuchsia-400 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-lg"
                    />
                  </div>

                  {/* Anime Voice Lines Toggle Switch */}
                  <div className="flex items-center justify-between gap-3 border-t border-violet-500/20 pt-2.5">
                    <div className="min-w-0">
                      <div
                        id={animeVoiceLabelId}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#f1f5f9]"
                      >
                        <Sparkles
                          className="h-3.5 w-3.5 shrink-0 text-amber-300"
                          aria-hidden="true"
                        />
                        <span className="truncate">Lời thoại Anime (Voice Line)</span>
                      </div>
                      <p className="text-[11px] text-[#94a3b8] leading-snug">
                        Phát thoại Nhật &amp; SFX khi dùng Chiêu Cuối
                      </p>
                    </div>

                    <button
                      type="button"
                      role="switch"
                      data-testid="voice-lines-toggle"
                      aria-checked={voiceLinesEnabled}
                      aria-labelledby={animeVoiceLabelId}
                      onClick={onToggleVoiceLines}
                      className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                        voiceLinesEnabled
                          ? 'border-amber-300/70 bg-gradient-to-r from-violet-600 to-amber-500 shadow-[0_0_14px_-3px_rgba(245,158,11,0.65)]'
                          : 'border-violet-500/30 bg-[#13162b]'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-150 ${
                          voiceLinesEnabled ? 'translate-x-6' : 'translate-x-0.5'
                        }`}
                      />
                    </button>
                  </div>
                </div>

                {/* Per-Peer Speaking & Local Mute List */}
                <div className="rounded-xl border border-violet-500/20 bg-[#060711]/60 p-3 space-y-2">
                  <h3 className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#cbd5e1]">
                    <Users className="h-3.5 w-3.5 text-violet-300" aria-hidden="true" />
                    <span>Trong kênh ({humanPeers.length})</span>
                  </h3>

                  {humanPeers.length === 0 ? (
                    <p className="text-[11px] text-[#94a3b8] py-1">
                      Chưa có người chơi thật khác trong phòng.
                    </p>
                  ) : (
                    <ul className="space-y-1.5">
                      {humanPeers.map((peer) => {
                        const peerState = voiceSnapshot.peerStates[peer.id];
                        const isSpeaking = Boolean(
                          voiceSnapshot.speakingPeers[peer.id] || peerState?.speaking
                        );
                        const isLocallyMuted = Boolean(peerState?.locallyMuted);
                        const isGhostMuted = Boolean(
                          isActiveMatch && me?.isAlive && !peer.isAlive
                        );
                        const isPeerMicMuted = peerState ? peerState.muted : true;

                        return (
                          <li
                            key={peer.id}
                            className="flex items-center justify-between gap-2 rounded-xl border border-violet-500/20 bg-[#13162b]/75 px-2.5 py-1.5"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                aria-hidden="true"
                                className={`h-2.5 w-2.5 rounded-full shrink-0 ${
                                  isSpeaking
                                    ? 'bg-emerald-400 ring-4 ring-emerald-400/25'
                                    : peerState?.connected
                                      ? 'bg-violet-400'
                                      : 'bg-slate-600'
                                }`}
                              />
                              <div className="min-w-0">
                                <p className="text-xs font-semibold text-[#f1f5f9] truncate">
                                  {peer.name}
                                </p>
                                <p className="text-[11px] text-[#94a3b8] truncate">
                                  {isGhostMuted
                                    ? 'Hồn ma — Đã tách tiếng'
                                    : isLocallyMuted
                                      ? 'Đã tắt tiếng riêng'
                                      : isSpeaking
                                        ? 'Đang nói...'
                                        : isPeerMicMuted
                                          ? 'Đang tắt mic'
                                          : peerState?.connected
                                            ? 'Đang mở mic'
                                            : 'Đang chờ kết nối'}
                                </p>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => onTogglePeerLocalMute(peer.id)}
                              aria-pressed={isLocallyMuted}
                              aria-label={
                                isLocallyMuted
                                  ? `Bỏ tắt tiếng ${peer.name}`
                                  : `Tắt tiếng riêng ${peer.name}`
                              }
                              className={`inline-flex items-center justify-center gap-1 min-h-[40px] min-w-[40px] px-2.5 rounded-xl border text-[11px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 shrink-0 ${
                                isLocallyMuted
                                  ? 'border-rose-500/45 bg-rose-500/20 text-rose-200 hover:bg-rose-500/30'
                                  : 'border-violet-500/30 bg-[#0c0e1d] text-[#cbd5e1] hover:border-violet-400/50 hover:text-white'
                              }`}
                            >
                              {isLocallyMuted ? (
                                <>
                                  <VolumeX className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                  <span className="hidden sm:inline">Chặn</span>
                                </>
                              ) : (
                                <>
                                  <Volume2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                  <span className="hidden sm:inline">Nghe</span>
                                </>
                              )}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </div>
            </MysticCard>
          </div>
        )}
      </div>
    );
  }
);

export default VoiceAudioControls;
