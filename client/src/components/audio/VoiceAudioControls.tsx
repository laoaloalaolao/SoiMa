import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Headphones,
  Lock,
  Mic,
  MicOff,
  Music,
  SlidersHorizontal,
  Sparkles,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { MicPermissionStatus, VoiceAudioControlsProps } from '../../types/game';
import { useGameApp } from '../../stores/gameAppContext';
import { ESC_PRIORITY, useEscapeHandler } from '../../hooks/useEscapeManager';
import {
  GameBadge,
  GameButton,
  GamePanel,
  GameSlider,
  IconMedallion,
  ToggleSwitch,
  type GameBadgeVariant,
} from '../ui';

function getMicStatusBadge(
  status: MicPermissionStatus,
  voiceActive: boolean,
  isSilenced: boolean
): { label: string; variant: GameBadgeVariant } {
  if (isSilenced) {
    return { label: 'Bị câm — Khóa mic', variant: 'gold' };
  }
  switch (status) {
    case 'granted':
      return {
        label: voiceActive ? 'Micro sẵn sàng' : 'Đã cấp quyền micro',
        variant: 'jade',
      };
    case 'denied':
      return { label: 'Chặn micro — Chỉ nghe', variant: 'vermilion' };
    case 'unavailable':
      return { label: 'Không có micro', variant: 'gold' };
    case 'prompt':
      return { label: 'Đang xin quyền...', variant: 'sky' };
    default:
      return {
        label: voiceActive ? 'Đang nghe phòng' : 'Chưa bật voice',
        variant: 'paper',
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
      isMobileLandscape = false,
    } = useGameApp() as ReturnType<typeof useGameApp> & {
      isMobileLandscape?: boolean;
    };

    const [open, setOpen] = useState(false);
    const [mobileTop, setMobileTop] = useState<number>(84);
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
    const animeVoiceLabelId = useId();

    useEscapeHandler(open, ESC_PRIORITY.POPOVER, () => setOpen(false));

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
      const handlePointerDown = (event: PointerEvent) => {
        const target = event.target as Node | null;
        if (containerRef.current && target && !containerRef.current.contains(target)) {
          setOpen(false);
        }
      };
      document.addEventListener('pointerdown', handlePointerDown);
      return () => {
        document.removeEventListener('pointerdown', handlePointerDown);
      };
    }, [open]);

    const handleTogglePopover = useCallback(() => {
      setOpen((prev) => {
        const next = !prev;
        if (next && triggerBarRef.current && typeof window !== 'undefined') {
          const rect = triggerBarRef.current.getBoundingClientRect();
          const clampedTop = Math.max(
            44,
            Math.min(rect.bottom + 6, Math.max(44, window.innerHeight - 190))
          );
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
        ? 'bg-[var(--vermilion-fill)]'
        : voiceSnapshot.micLevel > 40
          ? 'bg-[var(--gold-main)]'
          : 'bg-[var(--jade-fill)]';

    const barBtnClass = isMobileLandscape ? 'min-h-[30px] px-2 py-0.5' : '';

    return (
      <div ref={containerRef} className="relative inline-flex items-center">
        {/* Quick Control Bar */}
        <div
          ref={triggerBarRef}
          className={`inline-flex items-center ${isMobileLandscape ? 'gap-1' : 'gap-1.5'}`}
        >
          <GameButton
            size="sm"
            variant={isSilenced ? 'lacquer' : micActiveAndUnmuted ? 'jade' : 'lacquer'}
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
                  ? 'Tắt micro [M]'
                  : 'Bật micro [M]'
            }
            className={`${isMySpeaking ? 'ring-2 ring-[var(--jade-fill)]' : ''} ${barBtnClass}`}
            leftIcon={
              isSilenced ? (
                <Lock className="h-3.5 w-3.5" />
              ) : micActiveAndUnmuted ? (
                <Mic className="h-3.5 w-3.5" />
              ) : (
                <MicOff className="h-3.5 w-3.5 text-[var(--vermilion-ink)]" />
              )
            }
          >
            <span className="hidden xl:inline whitespace-nowrap">
              {isSilenced ? 'Bị câm' : micActiveAndUnmuted ? 'Mic Bật' : 'Mic Tắt'}
            </span>
          </GameButton>

          <GameButton
            size="sm"
            variant={open ? 'gold' : 'lacquer'}
            onClick={handleTogglePopover}
            aria-expanded={open}
            aria-haspopup="dialog"
            aria-label="Cài đặt âm thanh và micro"
            title="Âm thanh & Micro"
            className={barBtnClass}
            leftIcon={
              isSpeakerMuted ? (
                <VolumeX className="h-3.5 w-3.5 text-[var(--vermilion-ink)]" />
              ) : (
                <SlidersHorizontal className="h-3.5 w-3.5" />
              )
            }
          >
            <span className="hidden xl:inline whitespace-nowrap">Âm thanh</span>
          </GameButton>
        </div>

        {/* Compact Mic / Speaker / Volume Popover */}
        {open && (
          <div
            role="dialog"
            aria-modal="false"
            aria-labelledby={titleId}
            style={{ '--popover-mobile-top': `${mobileTop}px` } as React.CSSProperties}
            className={`fixed left-3 right-3 top-[var(--popover-mobile-top,4rem)] ml-auto w-auto max-w-[356px] max-h-[calc(var(--app-height,100dvh)-var(--popover-mobile-top,4rem)-var(--safe-bottom,0px)-0.75rem)] z-40 px-safe flex flex-col animate-modal-panel-in ${
              isMobileLandscape
                ? ''
                : 'sm:absolute sm:left-auto sm:right-0 sm:top-full sm:mt-2 sm:px-0 sm:w-[348px] sm:max-h-[min(76vh,calc(var(--app-height,100dvh)-4.5rem))]'
            }`}
          >
            <GamePanel
              variant="paper"
              padding="none"
              className="flex min-h-0 max-h-full flex-col overflow-hidden"
            >
              {/* Popover Header */}
              <div className="flex items-center justify-between gap-2 border-b-2 border-[var(--border-ink)] bg-[var(--paper-ivory)] px-3.5 py-2.5 shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                  <IconMedallion variant="gold" size="sm">
                    <Headphones className="h-4 w-4" aria-hidden="true" />
                  </IconMedallion>
                  <h2
                    id={titleId}
                    className="font-display text-sm font-extrabold text-[var(--ink-primary)] truncate"
                  >
                    Âm Thanh &amp; Thoại
                  </h2>
                </div>

                <GameButton
                  size="icon"
                  variant="lacquer"
                  onClick={() => setOpen(false)}
                  aria-label="Đóng bảng âm thanh"
                >
                  <X className="h-4 w-4" />
                </GameButton>
              </div>

              {/* Scrollable Popover Body */}
              <div className="flex-1 overflow-y-auto overscroll-contain custom-scrollbar p-3.5 space-y-3">
                {/* Status + Quick Mic & Speaker Toggles */}
                <div className="rounded-lg border-2 border-[var(--border-ink)] bg-[var(--paper-ivory)] p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <GameBadge
                      variant={statusBadge.variant}
                      size="sm"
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
                    </GameBadge>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <GameButton
                      variant={
                        isSilenced
                          ? 'lacquer'
                          : micActiveAndUnmuted
                            ? 'jade'
                            : 'vermilion'
                      }
                      size="sm"
                      disabled={isSilenced}
                      aria-pressed={micActiveAndUnmuted}
                      onClick={onToggleMic}
                      leftIcon={
                        isSilenced ? (
                          <Lock className="h-3.5 w-3.5" />
                        ) : micActiveAndUnmuted ? (
                          <Mic className="h-3.5 w-3.5" />
                        ) : (
                          <MicOff className="h-3.5 w-3.5" />
                        )
                      }
                    >
                      {isSilenced
                        ? 'Bị câm'
                        : micActiveAndUnmuted
                          ? 'Mic: Bật'
                          : 'Mic: Tắt'}
                    </GameButton>

                    <GameButton
                      variant={isSpeakerMuted ? 'vermilion' : 'lacquer'}
                      size="sm"
                      aria-pressed={!isSpeakerMuted}
                      onClick={handleToggleSpeakerMute}
                      leftIcon={
                        isSpeakerMuted ? (
                          <VolumeX className="h-3.5 w-3.5" />
                        ) : (
                          <Volume2 className="h-3.5 w-3.5 text-[var(--gold-text)]" />
                        )
                      }
                    >
                      {isSpeakerMuted ? 'Loa: Tắt' : 'Loa: Bật'}
                    </GameButton>
                  </div>

                  {/* Live Mic Meter */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] font-bold text-[var(--ink-secondary)]">
                      <span>Tín hiệu micro</span>
                      <span className="font-mono-code tabular-nums text-[var(--ink-primary)]">
                        {voiceSnapshot.micLevel}%
                      </span>
                    </div>
                    <div
                      role="progressbar"
                      aria-label="Mức tín hiệu micro"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={voiceSnapshot.micLevel}
                      className="h-2 w-full rounded-[4px] bg-[var(--paper-parchment)] overflow-hidden border-[1.5px] border-[var(--border-ink)]"
                    >
                      <div
                        className={`h-full transition-all duration-75 ${micMeterColor}`}
                        style={{
                          width: `${Math.min(100, Math.max(0, voiceSnapshot.micLevel))}%`,
                        }}
                      />
                    </div>
                  </div>
                </div>

                {/* Device Selector & Sliders */}
                <div className="rounded-lg border-2 border-[var(--border-ink)] bg-[var(--paper-ivory)] p-3 space-y-3">
                  <div className="space-y-1">
                    <label
                      htmlFor={deviceSelectId}
                      className="block text-[11px] font-extrabold uppercase tracking-wider text-[var(--ink-secondary)]"
                    >
                      Thiết bị Micro
                    </label>
                    <select
                      id={deviceSelectId}
                      value={voiceSnapshot.selectedDeviceId}
                      onChange={(e) => onSelectDevice(e.target.value)}
                      className="w-full min-h-[38px] rounded-lg border-2 border-[var(--border-ink)] bg-[var(--paper-cream)] px-2.5 py-1.5 text-xs font-bold text-[var(--ink-primary)] shadow-paper-xs"
                    >
                      <option value="">Mặc định hệ thống</option>
                      {voiceSnapshot.devices.map((device) => (
                        <option key={device.deviceId} value={device.deviceId}>
                          {device.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <GameSlider
                    label="Độ nhạy Mic"
                    value={voiceSnapshot.micGain}
                    min={0}
                    max={2}
                    step={0.05}
                    valueDisplay={`${Math.round(voiceSnapshot.micGain * 100)}%`}
                    onChange={onChangeMicGain}
                  />

                  <GameSlider
                    label="Âm lượng Voice"
                    value={voiceSnapshot.voiceVolume}
                    min={0}
                    max={1}
                    step={0.05}
                    valueDisplay={`${Math.round(voiceSnapshot.voiceVolume * 100)}%`}
                    onChange={onChangeVoiceVolume}
                  />

                  <GameSlider
                    label="Hiệu ứng Game"
                    value={gameVolume}
                    min={0}
                    max={1}
                    step={0.05}
                    valueDisplay={`${Math.round(gameVolume * 100)}%`}
                    onChange={onChangeGameVolume}
                  />

                  {/* Emote Music Volume */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={handleToggleEmoteMusicMute}
                        aria-pressed={emoteMusicVolume <= 0.001}
                        aria-label={
                          emoteMusicVolume <= 0.001
                            ? 'Bật lại âm lượng Nhạc Emote'
                            : 'Tắt tiếng Nhạc Emote'
                        }
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--ink-primary)] hover:text-[var(--gold-text)]"
                      >
                        <Music className="h-3.5 w-3.5 text-[var(--gold-text)]" aria-hidden="true" />
                        <span>Nhạc Emote</span>
                      </button>
                      <span
                        data-keep-ink="true"
                        className="inline-flex shrink-0 items-center rounded-[5px] border-[1.5px] border-[#241C14] bg-[#FCE8A6] px-1.5 py-0.5 font-mono-code text-[11px] font-extrabold tabular-nums leading-none shadow-paper-badge"
                      >
                        {Math.round(emoteMusicVolume * 100)}%
                      </span>
                    </div>
                    <GameSlider
                      data-testid="emote-music-volume-slider"
                      ariaLabel="Âm lượng Nhạc Emote"
                      value={emoteMusicVolume}
                      min={0}
                      max={1}
                      step={0.05}
                      onChange={onChangeEmoteMusicVolume}
                    />
                  </div>

                  {/* Anime Voice Lines Toggle Switch */}
                  <div className="flex items-center justify-between gap-3 border-t-2 border-[var(--ink-hairline)] pt-2.5">
                    <div
                      id={animeVoiceLabelId}
                      className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[var(--ink-primary)] min-w-0"
                    >
                      <Sparkles
                        className="h-3.5 w-3.5 shrink-0 text-[var(--gold-text)]"
                        aria-hidden="true"
                      />
                      <span className="truncate">Lời thoại Anime</span>
                    </div>

                    <ToggleSwitch
                      data-testid="voice-lines-toggle"
                      checked={voiceLinesEnabled}
                      onChange={onToggleVoiceLines}
                      ariaLabelledBy={animeVoiceLabelId}
                    />
                  </div>
                </div>

                {/* Per-Peer Speaking & Local Mute List */}
                <div className="rounded-lg border-2 border-[var(--border-ink)] bg-[var(--paper-ivory)] p-3 space-y-2">
                  <h3 className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[var(--ink-secondary)]">
                    <Users className="h-3.5 w-3.5 text-[var(--gold-text)]" aria-hidden="true" />
                    <span>Trong kênh ({humanPeers.length})</span>
                  </h3>

                  {humanPeers.length === 0 ? (
                    <p className="text-[11px] font-semibold text-[var(--ink-muted)] py-1">
                      Chưa có người chơi thật khác.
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
                            className="flex items-center justify-between gap-2 rounded-lg border-2 border-[var(--border-ink)] bg-[var(--paper-cream)] px-2.5 py-1.5"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                aria-hidden="true"
                                className={`h-2.5 w-2.5 rounded-full border border-[var(--border-ink)] shrink-0 ${
                                  isSpeaking
                                    ? 'bg-[var(--jade-fill)]'
                                    : peerState?.connected
                                      ? 'bg-[var(--gold-main)]'
                                      : 'bg-[var(--ink-muted)]'
                                }`}
                              />
                              <div className="min-w-0">
                                <p className="text-xs font-extrabold text-[var(--ink-primary)] truncate">
                                  {peer.name}
                                </p>
                                <p className="text-[11px] font-semibold text-[var(--ink-muted)] truncate">
                                  {isGhostMuted
                                    ? 'Hồn ma'
                                    : isLocallyMuted
                                      ? 'Đã chặn tiếng'
                                      : isSpeaking
                                        ? 'Đang nói...'
                                        : isPeerMicMuted
                                          ? 'Mic tắt'
                                          : peerState?.connected
                                            ? 'Mic mở'
                                            : 'Đang kết nối'}
                                </p>
                              </div>
                            </div>

                            <GameButton
                              size="sm"
                              variant={isLocallyMuted ? 'vermilion' : 'lacquer'}
                              onClick={() => onTogglePeerLocalMute(peer.id)}
                              aria-pressed={isLocallyMuted}
                              aria-label={
                                isLocallyMuted
                                  ? `Bỏ tắt tiếng ${peer.name}`
                                  : `Tắt tiếng riêng ${peer.name}`
                              }
                              leftIcon={
                                isLocallyMuted ? (
                                  <VolumeX className="h-3.5 w-3.5" />
                                ) : (
                                  <Volume2 className="h-3.5 w-3.5" />
                                )
                              }
                            >
                              {isLocallyMuted ? 'Chặn' : 'Nghe'}
                            </GameButton>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </div>
            </GamePanel>
          </div>
        )}
      </div>
    );
  }
);

export default VoiceAudioControls;
