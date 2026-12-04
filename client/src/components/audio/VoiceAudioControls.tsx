import React, { useEffect, useId, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Gamepad2,
  Headphones,
  Lock,
  Mic,
  MicOff,
  Radio,
  SlidersHorizontal,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { MicPermissionStatus, VoiceAudioControlsProps } from '../../types/game';

function getMicStatusBadge(
  status: MicPermissionStatus,
  voiceActive: boolean,
  isSilenced: boolean
): { label: string; className: string } {
  if (isSilenced) {
    return {
      label: 'Đang bị câm — Micro bị khóa',
      className: 'border-amber-500/40 bg-amber-500/15 text-amber-200',
    };
  }
  switch (status) {
    case 'granted':
      return {
        label: voiceActive ? 'Micro sẵn sàng' : 'Đã cấp quyền micro',
        className: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200',
      };
    case 'denied':
      return {
        label: 'Chặn quyền micro — Chỉ nghe',
        className: 'border-rose-500/40 bg-rose-500/15 text-rose-200',
      };
    case 'unavailable':
      return {
        label: 'Không có micro — Chỉ nghe',
        className: 'border-amber-500/40 bg-amber-500/15 text-amber-200',
      };
    case 'prompt':
      return {
        label: 'Đang xin quyền micro...',
        className: 'border-sky-500/40 bg-sky-500/15 text-sky-200',
      };
    default:
      return {
        label: voiceActive ? 'Đang nghe phòng' : 'Chưa bật voice',
        className: 'border-slate-600/60 bg-slate-800/80 text-slate-200',
      };
  }
}

export const VoiceAudioControls: React.FC<VoiceAudioControlsProps> = ({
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
}) => {
  const [open, setOpen] = useState(false);
  const titleId = useId();
  const deviceSelectId = useId();
  const micGainId = useId();
  const voiceVolId = useId();
  const gameVolId = useId();

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open]);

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

  const micActiveAndUnmuted = voiceSnapshot.voiceActive && !voiceSnapshot.muted && !isSilenced;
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
    <>
      {/* Quick Control Bar */}
      <div className="inline-flex items-center gap-2">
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
          className={`relative inline-flex items-center justify-center gap-2 min-h-[44px] min-w-[44px] px-3 rounded-xl border text-xs sm:text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 ${
            isSilenced
              ? 'cursor-not-allowed border-amber-500/40 bg-amber-950/60 text-amber-200/80 opacity-80'
              : micActiveAndUnmuted
                ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-100 hover:bg-emerald-500/30'
                : 'border-slate-700/80 bg-slate-900/85 text-slate-200 hover:bg-slate-800'
          }`}
        >
          {isMySpeaking && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -inset-0.5 rounded-xl border-2 border-emerald-400/60 animate-pulse motion-reduce:animate-none"
            />
          )}
          {isSilenced ? (
            <Lock className="w-4 h-4 shrink-0 text-amber-300" aria-hidden="true" />
          ) : micActiveAndUnmuted ? (
            <Mic className="w-4 h-4 shrink-0 text-emerald-300" aria-hidden="true" />
          ) : (
            <MicOff className="w-4 h-4 shrink-0 text-slate-300" aria-hidden="true" />
          )}
          <span className="hidden md:inline whitespace-nowrap">
            {isSilenced ? 'Bị câm' : micActiveAndUnmuted ? 'Mic Bật' : 'Mic Tắt'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-expanded={open}
          aria-haspopup="dialog"
          aria-label="Cài đặt âm thanh và micro"
          title="Cài đặt âm thanh, micro và danh sách người nói"
          className="inline-flex items-center justify-center gap-2 min-h-[44px] min-w-[44px] px-3 rounded-xl border border-slate-700/80 bg-slate-900/85 text-slate-200 hover:bg-slate-800 hover:text-white text-xs sm:text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
        >
          <SlidersHorizontal className="w-4 h-4 shrink-0 text-amber-300" aria-hidden="true" />
          <span className="hidden lg:inline whitespace-nowrap">Âm thanh</span>
        </button>
      </div>

      {/* Audio & Mic Settings Modal / Drawer */}
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/75 backdrop-blur-md p-0 sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setOpen(false);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            className="w-full sm:max-w-lg max-h-[88dvh] flex flex-col rounded-t-2xl sm:rounded-2xl border border-slate-700/80 bg-slate-900/95 text-slate-100 shadow-2xl overflow-hidden"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-800 bg-slate-950/60">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex items-center justify-center w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-300 shrink-0">
                  <Headphones className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h2 id={titleId} className="text-base font-bold text-slate-50 truncate">
                    Điều Khiển Voice &amp; Âm Thanh
                  </h2>
                  <p className="text-xs text-slate-400 truncate">
                    WebRTC thời gian thực &amp; hiệu ứng game
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Đóng bảng điều khiển âm thanh"
                className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-xl border border-slate-700/70 bg-slate-800/80 text-slate-300 hover:bg-slate-700 hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {/* Mic Status + Quick Toggle + Input Level Meter */}
              <section className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-medium ${statusBadge.className}`}
                  >
                    {voiceSnapshot.micStatus === 'granted' && !isSilenced ? (
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    ) : (
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    )}
                    <span>{statusBadge.label}</span>
                  </span>

                  <button
                    type="button"
                    onClick={onToggleMic}
                    disabled={isSilenced}
                    aria-pressed={micActiveAndUnmuted}
                    className={`inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl border text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                      isSilenced
                        ? 'cursor-not-allowed border-amber-500/40 bg-amber-950/50 text-amber-200/80'
                        : micActiveAndUnmuted
                          ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-100 hover:bg-emerald-500/30'
                          : 'border-slate-700 bg-slate-800 text-slate-100 hover:bg-slate-700'
                    }`}
                  >
                    {micActiveAndUnmuted ? (
                      <>
                        <Mic className="w-4 h-4 text-emerald-300" aria-hidden="true" />
                        <span>Đang bật mic</span>
                      </>
                    ) : (
                      <>
                        <MicOff className="w-4 h-4 text-slate-300" aria-hidden="true" />
                        <span>Bật micro</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Live Mic Level Meter */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-slate-300">
                    <span>Mức tín hiệu thu vào</span>
                    <span className="font-mono tabular-nums text-slate-200">
                      {voiceSnapshot.micLevel}%
                    </span>
                  </div>
                  <div
                    role="progressbar"
                    aria-label="Mức tín hiệu micro"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={voiceSnapshot.micLevel}
                    className="h-2.5 w-full rounded-full bg-slate-800 overflow-hidden border border-slate-700/60"
                  >
                    <div
                      className={`h-full transition-all duration-75 ${micMeterColor}`}
                      style={{ width: `${Math.min(100, Math.max(0, voiceSnapshot.micLevel))}%` }}
                    />
                  </div>
                </div>

                {(voiceSnapshot.micStatus === 'denied' ||
                  voiceSnapshot.micStatus === 'unavailable') && (
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Bạn vẫn có thể nghe giọng nói từ các người chơi khác bình thường. Hãy cấp
                    quyền micro trên trình duyệt nếu muốn phát biểu.
                  </p>
                )}
              </section>

              {/* Device Selector & Gain/Volume Sliders */}
              <section className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-4">
                {/* Input Device Select */}
                <div className="space-y-1.5">
                  <label
                    htmlFor={deviceSelectId}
                    className="block text-xs font-semibold uppercase tracking-wider text-slate-300"
                  >
                    Thiết bị đầu vào (Micro)
                  </label>
                  <select
                    id={deviceSelectId}
                    value={voiceSnapshot.selectedDeviceId}
                    onChange={(e) => onSelectDevice(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                  >
                    <option value="">Mặc định hệ thống</option>
                    {voiceSnapshot.devices.map((device) => (
                      <option key={device.deviceId} value={device.deviceId}>
                        {device.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Mic Sensitivity / Gain */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-sm">
                    <label
                      htmlFor={micGainId}
                      className="inline-flex items-center gap-2 font-medium text-slate-200"
                    >
                      <Radio className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                      <span>Độ nhạy thu mic (Gain)</span>
                    </label>
                    <span className="font-mono text-xs tabular-nums text-emerald-300">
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
                    className="w-full h-11 accent-emerald-400 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-lg"
                  />
                </div>

                {/* Voice Chat Volume */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-sm">
                    <label
                      htmlFor={voiceVolId}
                      className="inline-flex items-center gap-2 font-medium text-slate-200"
                    >
                      <Volume2 className="w-4 h-4 text-sky-400" aria-hidden="true" />
                      <span>Âm lượng Voice Chat</span>
                    </label>
                    <span className="font-mono text-xs tabular-nums text-sky-300">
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
                    className="w-full h-11 accent-sky-400 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-lg"
                  />
                </div>

                {/* Game Sound Volume */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-sm">
                    <label
                      htmlFor={gameVolId}
                      className="inline-flex items-center gap-2 font-medium text-slate-200"
                    >
                      <Gamepad2 className="w-4 h-4 text-amber-400" aria-hidden="true" />
                      <span>Âm lượng Âm Thanh Game</span>
                    </label>
                    <span className="font-mono text-xs tabular-nums text-amber-300">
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
                    className="w-full h-11 accent-amber-400 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-lg"
                  />
                </div>
              </section>

              {/* Per-Peer Speaking & Local Mute List */}
              <section className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
                    <Users className="w-4 h-4 text-slate-400" aria-hidden="true" />
                    <span>Người chơi trong kênh ({humanPeers.length})</span>
                  </h3>
                </div>

                {humanPeers.length === 0 ? (
                  <p className="text-xs text-slate-400 py-2">
                    Chưa có người chơi thật khác trong phòng (Bot không dùng voice chat).
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {humanPeers.map((peer) => {
                      const peerState = voiceSnapshot.peerStates[peer.id];
                      const isSpeaking = Boolean(
                        voiceSnapshot.speakingPeers[peer.id] || peerState?.speaking
                      );
                      const isLocallyMuted = Boolean(peerState?.locallyMuted);
                      const isGhostMuted = Boolean(isActiveMatch && me?.isAlive && !peer.isAlive);
                      const isPeerMicMuted = peerState ? peerState.muted : true;

                      return (
                        <li
                          key={peer.id}
                          className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/75 px-3 py-2"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              aria-hidden="true"
                              className={`w-3 h-3 rounded-full shrink-0 ${
                                isSpeaking
                                  ? 'bg-emerald-400 ring-4 ring-emerald-400/25'
                                  : peerState?.connected
                                    ? 'bg-sky-400'
                                    : 'bg-slate-600'
                              }`}
                            />
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-slate-100 truncate">
                                {peer.name}
                              </p>
                              <p className="text-xs text-slate-400 truncate">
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
                            className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] px-3 rounded-xl border text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                              isLocallyMuted
                                ? 'border-rose-500/40 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25'
                                : 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                            }`}
                          >
                            {isLocallyMuted ? (
                              <>
                                <VolumeX className="w-4 h-4 shrink-0" aria-hidden="true" />
                                <span className="hidden sm:inline">Đang chặn</span>
                              </>
                            ) : (
                              <>
                                <Volume2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                                <span className="hidden sm:inline">Nghe</span>
                              </>
                            )}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default VoiceAudioControls;
