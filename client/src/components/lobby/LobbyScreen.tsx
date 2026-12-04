import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Bot,
  Check,
  Clock,
  Copy,
  Crown,
  Flame,
  Link2,
  LogOut,
  Minus,
  Play,
  Plus,
  Settings,
  Sparkles,
  Trash2,
  Users,
  Volume2,
} from 'lucide-react';
import { AvatarPreview3D } from './AvatarPreview3D';
import { LobbyRoleSetup } from './LobbyRoleSetup';
import { VoiceAudioControls } from '../audio/VoiceAudioControls';
import type {
  PlayerAppearance,
  PresetId,
  RoomSettings,
  RoomState,
  VoiceAudioSnapshot,
} from '../../types/game';
import {
  HAT_COLORS,
  HAT_STYLES,
  MAX_PLAYERS,
  MIN_PLAYERS,
  SHIRT_COLORS,
} from '../../config/constants';
import { SERVER_URL } from '../../services/socket';

export interface LobbyScreenProps {
  room: RoomState | null;
  myPlayerId: string | null;
  connected: boolean;
  initialRoomCode?: string;
  voiceSnapshot: VoiceAudioSnapshot;
  gameVolume: number;
  onCreateRoom: (name: string, appearance: PlayerAppearance) => void;
  onJoinRoom: (code: string, name: string, appearance: PlayerAppearance) => void;
  onLeaveRoom: () => void;
  onUpdateAppearance: (appearance: PlayerAppearance) => void;
  onUpdateSettings: (settings: Partial<RoomSettings>) => void;
  onApplyPreset: (presetId: PresetId) => void;
  onRerollRoles: () => void;
  onAutoFillHybrid: () => void;
  onImportConfig: (raw: string) => void;
  onAddBot: () => void;
  onRemoveBot: (botId: string) => void;
  onStartGame: () => void;
  onToggleMic: () => void;
  onSelectDevice: (deviceId: string) => void;
  onChangeMicGain: (gain: number) => void;
  onChangeVoiceVolume: (volume: number) => void;
  onChangeGameVolume: (volume: number) => void;
  onTogglePeerLocalMute: (playerId: string) => void;
}

const NAME_STORAGE_KEY = 'masoi3d_player_name';
const APPEARANCE_STORAGE_KEY = 'masoi3d_player_appearance';

const DISCUSSION_OPTIONS = [30, 60, 90, 120, 180] as const;
const NIGHT_OPTIONS = [10, 20, 25, 45] as const;
const VOTING_OPTIONS = [15, 30, 45, 60] as const;

const HAT_LABEL_MAP: Record<string, string> = {
  none: 'Không mũ',
  beanie: 'Mũ len',
  witch: 'Mũ phù thủy',
  straw: 'Nón rơm',
  crown: 'Vương miện',
  bandana: 'Khăn buộc',
};

function getColorHex(item: (typeof SHIRT_COLORS)[number] | (typeof HAT_COLORS)[number]): string {
  const raw = item as unknown;
  if (typeof raw === 'string') return raw;
  if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    if (typeof obj.hex === 'string') return obj.hex;
    if (typeof obj.value === 'string') return obj.value;
    if (typeof obj.color === 'string') return obj.color;
  }
  return '#f59e0b';
}

function getHatStyleId(item: (typeof HAT_STYLES)[number]): PlayerAppearance['hatStyle'] {
  const raw = item as unknown;
  if (typeof raw === 'string') return raw as PlayerAppearance['hatStyle'];
  if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    if (typeof obj.id === 'string') return obj.id as PlayerAppearance['hatStyle'];
    if (typeof obj.value === 'string') return obj.value as PlayerAppearance['hatStyle'];
  }
  return 'none';
}

function getHatStyleLabel(item: (typeof HAT_STYLES)[number]): string {
  const raw = item as unknown;
  if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    if (typeof obj.label === 'string') return obj.label;
    if (typeof obj.name === 'string') return obj.name;
  }
  const id = String(getHatStyleId(item));
  return HAT_LABEL_MAP[id] ?? id;
}

function getDefaultAppearance(): PlayerAppearance {
  const fallback: PlayerAppearance = {
    shirtColor: SHIRT_COLORS.length > 0 ? getColorHex(SHIRT_COLORS[0]) : '#3b82f6',
    hatStyle: HAT_STYLES.length > 0 ? getHatStyleId(HAT_STYLES[0]) : 'none',
    hatColor: HAT_COLORS.length > 0 ? getColorHex(HAT_COLORS[0]) : '#f59e0b',
  };

  try {
    const saved = localStorage.getItem(APPEARANCE_STORAGE_KEY);
    if (!saved) return fallback;
    const parsed = JSON.parse(saved) as Partial<PlayerAppearance>;
    return {
      shirtColor: typeof parsed.shirtColor === 'string' ? parsed.shirtColor : fallback.shirtColor,
      hatStyle: parsed.hatStyle ?? fallback.hatStyle,
      hatColor: typeof parsed.hatColor === 'string' ? parsed.hatColor : fallback.hatColor,
    };
  } catch {
    return fallback;
  }
}

function getSavedName(): string {
  try {
    return (localStorage.getItem(NAME_STORAGE_KEY) || '').slice(0, 18);
  } catch {
    return '';
  }
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

interface AppearancePickerProps {
  appearance: PlayerAppearance;
  onChange: (next: PlayerAppearance) => void;
  compact?: boolean;
}

const AppearancePicker: React.FC<AppearancePickerProps> = ({
  appearance,
  onChange,
  compact = false,
}) => {
  const hatStyleOptions = useMemo(
    () =>
      HAT_STYLES.map((item) => ({
        id: getHatStyleId(item),
        label: getHatStyleLabel(item),
      })),
    []
  );

  const shirtColorHexes = useMemo(() => SHIRT_COLORS.map(getColorHex), []);
  const hatColorHexes = useMemo(() => HAT_COLORS.map(getColorHex), []);
  const hasHat = String(appearance.hatStyle) !== 'none';

  return (
    <div className={compact ? 'space-y-3.5' : 'space-y-4'}>
      <div>
        <div className="mb-2 flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            Màu áo
          </span>
          <span className="font-mono text-[11px] text-slate-400">{appearance.shirtColor}</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {shirtColorHexes.map((hex) => {
            const active = appearance.shirtColor.toLowerCase() === hex.toLowerCase();
            return (
              <button
                key={hex}
                type="button"
                onClick={() => onChange({ ...appearance, shirtColor: hex })}
                aria-label={`Chọn màu áo ${hex}`}
                aria-pressed={active}
                className={`relative flex h-11 w-11 items-center justify-center rounded-full border-2 transition-transform duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                  active
                    ? 'scale-110 border-amber-300 ring-2 ring-amber-400/50 shadow-lg shadow-amber-500/20'
                    : 'border-white/20 hover:scale-105 hover:border-white/50'
                }`}
                style={{ backgroundColor: hex }}
              >
                {active && (
                  <Check
                    className="h-4 w-4 text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            Kiểu mũ
          </span>
          <span className="text-[11px] text-amber-300">
            {hatStyleOptions.find((h) => h.id === appearance.hatStyle)?.label ??
              String(appearance.hatStyle)}
          </span>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {hatStyleOptions.map((option) => {
            const active = appearance.hatStyle === option.id;
            return (
              <button
                key={String(option.id)}
                type="button"
                aria-pressed={active}
                onClick={() => onChange({ ...appearance, hatStyle: option.id })}
                className={`min-h-[44px] rounded-xl border px-2 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                  active
                    ? 'border-amber-400/80 bg-amber-500/20 text-amber-200 shadow-inner'
                    : 'border-white/10 bg-slate-900/65 text-slate-200 hover:border-white/25 hover:bg-slate-800/80'
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className={hasHat ? 'opacity-100 transition-opacity' : 'opacity-60 transition-opacity'}>
        <div className="mb-2 flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            Màu mũ
          </span>
          {!hasHat && <span className="text-[11px] text-slate-400">Chọn kiểu mũ để áp dụng</span>}
        </div>
        <div className="flex flex-wrap gap-2">
          {hatColorHexes.map((hex) => {
            const active = appearance.hatColor.toLowerCase() === hex.toLowerCase();
            return (
              <button
                key={hex}
                type="button"
                onClick={() => onChange({ ...appearance, hatColor: hex })}
                aria-label={`Chọn màu mũ ${hex}`}
                aria-pressed={active}
                className={`relative flex h-11 w-11 items-center justify-center rounded-full border-2 transition-transform duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                  active
                    ? 'scale-110 border-amber-300 ring-2 ring-amber-400/50'
                    : 'border-white/20 hover:scale-105 hover:border-white/50'
                }`}
                style={{ backgroundColor: hex }}
              >
                {active && (
                  <Check
                    className="h-3.5 w-3.5 text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export const LobbyScreen: React.FC<LobbyScreenProps> = ({
  room,
  myPlayerId,
  connected,
  initialRoomCode,
  voiceSnapshot,
  gameVolume,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  onUpdateAppearance,
  onUpdateSettings,
  onApplyPreset,
  onRerollRoles,
  onAutoFillHybrid,
  onImportConfig,
  onAddBot,
  onRemoveBot,
  onStartGame,
  onToggleMic,
  onSelectDevice,
  onChangeMicGain,
  onChangeVoiceVolume,
  onChangeGameVolume,
  onTogglePeerLocalMute,
}) => {
  const [playerName, setPlayerName] = useState<string>(getSavedName);
  const [appearance, setAppearance] = useState<PlayerAppearance>(getDefaultAppearance);
  const [roomCodeInput, setRoomCodeInput] = useState<string>((initialRoomCode || '').toUpperCase());
  const [formError, setFormError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [publicUrl, setPublicUrl] = useState<string | null>(null);
  const [copiedPublicUrl, setCopiedPublicUrl] = useState(false);

  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const codeTimerRef = useRef<number | null>(null);
  const linkTimerRef = useRef<number | null>(null);
  const publicUrlTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (initialRoomCode) {
      setRoomCodeInput(initialRoomCode.toUpperCase());
    }
  }, [initialRoomCode]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const isLocalHost =
      window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    if (!isLocalHost) return;

    let cancelled = false;
    let attempts = 0;
    const maxAttempts = 20;

    const pollPublicUrl = async () => {
      if (cancelled) return;
      attempts += 1;
      try {
        const res = await fetch(`${SERVER_URL}/api/public-url`, { cache: 'no-store' });
        if (res.ok) {
          const data = (await res.json()) as { publicUrl?: string | null };
          if (!cancelled && typeof data.publicUrl === 'string' && data.publicUrl.startsWith('https://')) {
            setPublicUrl(data.publicUrl);
            return;
          }
        }
      } catch {
        // Ignore transient fetch errors while tunnel starts
      }
      if (!cancelled && attempts < maxAttempts) {
        window.setTimeout(pollPublicUrl, 2000);
      }
    };

    pollPublicUrl();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (codeTimerRef.current) window.clearTimeout(codeTimerRef.current);
      if (linkTimerRef.current) window.clearTimeout(linkTimerRef.current);
      if (publicUrlTimerRef.current) window.clearTimeout(publicUrlTimerRef.current);
    };
  }, []);

  const myPlayer = useMemo(
    () => (room && myPlayerId ? room.players.find((p) => p.id === myPlayerId) ?? null : null),
    [room, myPlayerId]
  );

  useEffect(() => {
    if (myPlayer?.appearance) {
      setAppearance(myPlayer.appearance);
    }
  }, [
    myPlayer?.appearance?.shirtColor,
    myPlayer?.appearance?.hatStyle,
    myPlayer?.appearance?.hatColor,
  ]);

  const handleNameChange = (value: string) => {
    const trimmedLength = value.slice(0, 18);
    setPlayerName(trimmedLength);
    if (formError) setFormError(null);
    try {
      localStorage.setItem(NAME_STORAGE_KEY, trimmedLength);
    } catch {
      // Ignore storage errors
    }
  };

  const handleAppearanceChange = (next: PlayerAppearance) => {
    setAppearance(next);
    try {
      localStorage.setItem(APPEARANCE_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
    if (room) {
      onUpdateAppearance(next);
    }
  };

  const validateName = (): string | null => {
    const cleaned = playerName.trim();
    if (!cleaned) {
      setFormError('Vui lòng nhập tên hiển thị trước khi tiếp tục.');
      nameInputRef.current?.focus();
      return null;
    }
    return cleaned;
  };

  const handleCreateClick = () => {
    if (!connected) return;
    const cleaned = validateName();
    if (!cleaned) return;
    setFormError(null);
    onCreateRoom(cleaned, appearance);
  };

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!connected) return;
    const cleanedName = validateName();
    if (!cleanedName) return;

    const cleanedCode = roomCodeInput.trim().toUpperCase();
    if (!cleanedCode) {
      setFormError('Vui lòng nhập mã phòng bạn bè để tham gia.');
      return;
    }
    setFormError(null);
    onJoinRoom(cleanedCode, cleanedName, appearance);
  };

  const handleCopyCode = async () => {
    if (!room) return;
    const ok = await copyTextToClipboard(room.roomCode);
    if (ok) {
      setCopiedCode(true);
      if (codeTimerRef.current) window.clearTimeout(codeTimerRef.current);
      codeTimerRef.current = window.setTimeout(() => setCopiedCode(false), 2000);
    }
  };

  const handleCopyInviteLink = async () => {
    if (!room) return;
    const shareOrigin = publicUrl || window.location.origin;
    const inviteUrl = `${shareOrigin}?room=${room.roomCode}`;
    const ok = await copyTextToClipboard(inviteUrl);
    if (ok) {
      setCopiedLink(true);
      if (linkTimerRef.current) window.clearTimeout(linkTimerRef.current);
      linkTimerRef.current = window.setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  const handleCopyPublicUrl = async () => {
    if (!publicUrl) return;
    const ok = await copyTextToClipboard(publicUrl);
    if (ok) {
      setCopiedPublicUrl(true);
      if (publicUrlTimerRef.current) window.clearTimeout(publicUrlTimerRef.current);
      publicUrlTimerRef.current = window.setTimeout(() => setCopiedPublicUrl(false), 2000);
    }
  };

  const renderAtmosphericBackground = () => (
    <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
      <div className="absolute -top-40 left-1/2 h-[32rem] w-[48rem] -translate-x-1/2 rounded-full bg-indigo-600/20 blur-[130px]" />
      <div className="absolute -bottom-36 left-1/4 h-[28rem] w-[36rem] rounded-full bg-amber-600/15 blur-[130px]" />
      <div className="absolute right-0 top-1/3 h-[24rem] w-[28rem] rounded-full bg-orange-500/10 blur-[120px]" />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(99,102,241,0.08),transparent_55%),radial-gradient(circle_at_bottom,rgba(245,158,11,0.08),transparent_55%)]" />
    </div>
  );

  // ============================================================================
  // STATE A: LANDING (room === null)
  // ============================================================================
  if (!room) {
    return (
      <div className="relative h-full w-full overflow-y-auto bg-[#070A14] text-slate-100">
        {renderAtmosphericBackground()}

        <div className="relative z-10 mx-auto flex min-h-full w-full max-w-6xl flex-col justify-center px-4 py-6 sm:px-6 lg:px-8">
          <header className="mb-6 flex flex-col items-center justify-between gap-4 text-center sm:mb-8 md:flex-row md:text-left">
            <div className="flex items-center gap-3.5">
              <div className="relative flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-400/35 bg-gradient-to-br from-amber-500/25 via-orange-600/20 to-slate-900 shadow-lg shadow-amber-500/20">
                <Flame
                  className="h-7 w-7 text-amber-400 drop-shadow-[0_0_12px_rgba(251,191,36,0.65)]"
                  aria-hidden="true"
                />
              </div>
              <div>
                <h1 className="bg-gradient-to-r from-amber-200 via-orange-300 to-amber-500 bg-clip-text text-2xl font-black tracking-tight text-transparent sm:text-3xl">
                  MA SÓI 3D ONLINE
                </h1>
                <p className="text-xs text-slate-300 sm:text-sm">
                  Quây quần quanh ánh lửa trại — 23 vai trò, sự kiện &amp; voice chat trực tiếp
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2">
              {publicUrl && (
                <button
                  type="button"
                  onClick={handleCopyPublicUrl}
                  title={publicUrl}
                  className="min-h-[44px] inline-flex items-center gap-1.5 rounded-full border border-sky-400/35 bg-sky-500/15 px-3.5 py-2 text-xs font-semibold text-sky-200 backdrop-blur-md transition hover:border-sky-300/60 hover:bg-sky-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                >
                  {copiedPublicUrl ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                      <span className="text-emerald-200">Đã chép link Online!</span>
                    </>
                  ) : (
                    <>
                      <Link2 className="h-3.5 w-3.5 text-sky-300" aria-hidden="true" />
                      <span>Chép link Online gửi bạn bè</span>
                    </>
                  )}
                </button>
              )}

              <div
                className={`min-h-[40px] inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium backdrop-blur-md ${
                  connected
                    ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200'
                    : 'border-amber-500/35 bg-amber-500/10 text-amber-200'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`h-2 w-2 rounded-full ${
                    connected
                      ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]'
                      : 'animate-pulse motion-reduce:animate-none bg-amber-400'
                  }`}
                />
                {connected ? 'Đã kết nối máy chủ' : 'Đang kết nối...'}
              </div>
            </div>
          </header>

          <main className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <section className="rounded-2xl border border-white/10 bg-slate-900/75 p-5 shadow-2xl backdrop-blur-xl lg:col-span-7">
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-amber-400" aria-hidden="true" />
                  <h2 className="text-sm font-bold uppercase tracking-wider text-slate-100">
                    Tạo hình nhân vật 3D
                  </h2>
                </div>
                <span className="rounded-full border border-white/10 bg-slate-800/75 px-2.5 py-0.5 text-[11px] text-slate-300">
                  Xem trước trực tiếp
                </span>
              </div>

              <div className="relative mb-5 h-60 w-full overflow-hidden rounded-xl border border-white/10 bg-gradient-to-b from-indigo-950/60 via-slate-900/80 to-amber-950/30 sm:h-72">
                <AvatarPreview3D appearance={appearance} name={playerName.trim() || 'Người chơi'} />
              </div>

              <div className="mb-5">
                <div className="mb-1.5 flex items-center justify-between">
                  <label
                    htmlFor="landing-player-name"
                    className="text-xs font-semibold uppercase tracking-wider text-slate-300"
                  >
                    Tên hiển thị
                  </label>
                  <span className="font-mono text-[11px] text-slate-400">{playerName.length}/18</span>
                </div>
                <input
                  ref={nameInputRef}
                  id="landing-player-name"
                  type="text"
                  maxLength={18}
                  value={playerName}
                  onChange={(e) => handleNameChange(e.target.value)}
                  placeholder="Nhập tên của bạn (VD: Thợ Săn Đêm)..."
                  className="min-h-[44px] w-full rounded-xl border border-white/15 bg-slate-950/80 px-4 py-2.5 text-sm font-medium text-white placeholder-slate-500 outline-none transition focus:border-amber-400/70 focus:ring-2 focus:ring-amber-500/25"
                />
              </div>

              <AppearancePicker appearance={appearance} onChange={handleAppearanceChange} />
            </section>

            <aside className="flex flex-col gap-5 lg:col-span-5">
              {formError && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-3 text-xs font-medium text-rose-100 backdrop-blur-md"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" aria-hidden="true" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="relative overflow-hidden rounded-2xl border border-amber-500/25 bg-gradient-to-br from-slate-900/85 via-slate-900/75 to-amber-950/35 p-6 shadow-2xl backdrop-blur-xl">
                <div className="mb-4 flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/20 text-amber-300 ring-1 ring-amber-400/30">
                    <Flame className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-white">Tạo Phòng Mới</h2>
                    <p className="text-xs text-slate-300">Làm chủ phòng &amp; tùy chỉnh luật chơi</p>
                  </div>
                </div>

                <p className="mb-5 text-xs leading-relaxed text-slate-200">
                  Mở một bàn lửa trại mới cho 5 đến 20 người chơi. Tùy chỉnh 23 vai trò, 9 sự kiện ngày/đêm,
                  voice chat WebRTC trực tiếp hoặc thêm Bot để thử nghiệm ngay.
                </p>

                <button
                  type="button"
                  onClick={handleCreateClick}
                  disabled={!connected}
                  className="min-h-[48px] flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 px-5 py-3.5 text-sm font-bold text-slate-950 shadow-lg shadow-amber-500/25 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
                >
                  <Plus className="h-4 w-4 stroke-[2.5]" aria-hidden="true" />
                  <span>Tạo Phòng Mới</span>
                </button>
              </div>

              <form
                onSubmit={handleJoinSubmit}
                className="rounded-2xl border border-white/10 bg-slate-900/75 p-6 shadow-2xl backdrop-blur-xl"
              >
                <div className="mb-4 flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/20 text-indigo-300 ring-1 ring-indigo-400/30">
                    <Users className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-white">Vào Phòng Bạn Bè</h2>
                    <p className="text-xs text-slate-300">Nhập mã phòng để ngồi vào bàn</p>
                  </div>
                </div>

                <div className="mb-4">
                  <label
                    htmlFor="join-room-code"
                    className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300"
                  >
                    Mã phòng
                  </label>
                  <input
                    id="join-room-code"
                    type="text"
                    value={roomCodeInput}
                    onChange={(e) => {
                      const next = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
                      setRoomCodeInput(next);
                      if (formError) setFormError(null);
                    }}
                    placeholder="VD: WOLF88"
                    className="min-h-[48px] w-full rounded-xl border border-white/15 bg-slate-950/85 px-4 py-3 text-center font-mono text-lg font-bold tracking-[0.25em] text-amber-200 uppercase placeholder:text-sm placeholder:font-normal placeholder:tracking-normal placeholder:text-slate-500 outline-none transition focus:border-indigo-400/70 focus:ring-2 focus:ring-indigo-500/25"
                  />
                </div>

                <button
                  type="submit"
                  disabled={!connected}
                  className="min-h-[48px] flex w-full items-center justify-center gap-2 rounded-xl border border-indigo-400/40 bg-indigo-500/25 px-5 py-3 text-sm font-bold text-indigo-100 transition hover:border-indigo-400/70 hover:bg-indigo-500/35 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                >
                  <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                  <span>Tham Gia</span>
                </button>
              </form>

              <div className="grid grid-cols-3 gap-2.5 rounded-2xl border border-white/10 bg-slate-900/55 p-3.5 text-center backdrop-blur-md">
                <div>
                  <div className="text-sm font-bold text-amber-300">5 - 20</div>
                  <div className="text-[11px] text-slate-300">Người chơi</div>
                </div>
                <div className="border-x border-white/10">
                  <div className="text-sm font-bold text-indigo-300">23 Vai</div>
                  <div className="text-[11px] text-slate-300">9 Sự kiện 3D</div>
                </div>
                <div>
                  <div className="text-sm font-bold text-emerald-300">Voice</div>
                  <div className="text-[11px] text-slate-300">WebRTC &amp; Bot</div>
                </div>
              </div>
            </aside>
          </main>
        </div>
      </div>
    );
  }

  // ============================================================================
  // STATE B: WAITING ROOM (room !== null)
  // ============================================================================
  const isHost = Boolean(myPlayerId && room.hostId === myPlayerId);
  const playerCount = room.players.length;
  const canStart =
    playerCount >= MIN_PLAYERS &&
    connected &&
    (room.settings.setupMode === 'AUTO' || room.setupSummary.isValidToStart);
  const settings = room.settings;

  return (
    <div className="relative h-full w-full overflow-y-auto bg-[#070A14] text-slate-100">
      {renderAtmosphericBackground()}

      <div className="relative z-10 mx-auto flex min-h-full w-full max-w-7xl flex-col px-3.5 py-4 pb-24 sm:px-6 sm:py-5 lg:pb-6 lg:px-8">
        {/* Waiting Room Header Bar */}
        <header className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-slate-900/80 px-4 py-3 shadow-xl backdrop-blur-xl sm:px-5">
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
            <div className="flex items-center gap-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-400/35 bg-amber-500/15">
                <Flame className="h-5 w-5 text-amber-400" aria-hidden="true" />
              </div>
              <span className="hidden text-sm font-black tracking-wide text-amber-200 sm:inline">
                MA SÓI 3D
              </span>
            </div>

            <div className="h-6 w-px bg-white/10 hidden sm:block" aria-hidden="true" />

            <div className="flex items-center gap-2 rounded-xl border border-amber-400/35 bg-slate-950/85 px-3 py-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                Mã phòng
              </span>
              <span className="font-mono text-base font-black tracking-[0.2em] text-amber-300">
                {room.roomCode}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopyCode}
                className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-slate-800/85 px-3 py-2 text-xs font-semibold text-slate-100 transition hover:border-amber-400/40 hover:text-amber-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              >
                {copiedCode ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                    <span className="text-emerald-200">Đã chép mã</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Chép mã</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleCopyInviteLink}
                title={
                  publicUrl
                    ? `${publicUrl}?room=${room.roomCode}`
                    : `${window.location.origin}?room=${room.roomCode}`
                }
                className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-indigo-400/30 bg-indigo-500/15 px-3 py-2 text-xs font-semibold text-indigo-100 transition hover:border-indigo-400/60 hover:bg-indigo-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              >
                {copiedLink ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                    <span className="text-emerald-200">Đã chép link</span>
                  </>
                ) : (
                  <>
                    <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{publicUrl ? 'Link mời Online' : 'Link mời'}</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!connected && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/35 bg-amber-500/15 px-3 py-1.5 text-xs font-medium text-amber-200">
                <span
                  aria-hidden="true"
                  className="h-2 w-2 animate-pulse motion-reduce:animate-none rounded-full bg-amber-400"
                />
                Đang kết nối lại...
              </span>
            )}

            <VoiceAudioControls
              room={room}
              myPlayerId={myPlayerId ?? ''}
              voiceSnapshot={voiceSnapshot}
              gameVolume={gameVolume}
              onToggleMic={onToggleMic}
              onSelectDevice={onSelectDevice}
              onChangeMicGain={onChangeMicGain}
              onChangeVoiceVolume={onChangeVoiceVolume}
              onChangeGameVolume={onChangeGameVolume}
              onTogglePeerLocalMute={onTogglePeerLocalMute}
            />

            <button
              type="button"
              onClick={onLeaveRoom}
              className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-500/15 px-3.5 py-2 text-xs font-semibold text-rose-100 transition hover:border-rose-400/60 hover:bg-rose-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>Rời phòng</span>
            </button>
          </div>
        </header>

        {/* Main 3-Column Waiting Room Layout */}
        <div className="grid flex-1 grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Left Column: Avatar Preview & Appearance */}
          <section className="flex flex-col rounded-2xl border border-white/10 bg-slate-900/75 p-4 shadow-2xl backdrop-blur-xl sm:p-5 lg:col-span-4">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-amber-400" aria-hidden="true" />
                <h2 className="text-sm font-bold uppercase tracking-wider text-slate-100">
                  Nhân vật của bạn
                </h2>
              </div>
              <span className="truncate max-w-[140px] text-xs font-semibold text-amber-300">
                {myPlayer?.name || playerName}
              </span>
            </div>

            <div className="relative mb-4 h-56 w-full overflow-hidden rounded-xl border border-white/10 bg-gradient-to-b from-indigo-950/60 via-slate-900/80 to-amber-950/30 sm:h-60">
              <AvatarPreview3D
                appearance={appearance}
                name={myPlayer?.name || playerName || 'Người chơi'}
              />
            </div>

            <AppearancePicker appearance={appearance} onChange={handleAppearanceChange} compact />
          </section>

          {/* Middle Column: Player List & Test Bot Controls */}
          <section className="flex flex-col rounded-2xl border border-white/10 bg-slate-900/75 p-4 shadow-2xl backdrop-blur-xl sm:p-5 lg:col-span-4">
            <div className="mb-3.5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-indigo-400" aria-hidden="true" />
                <h2 className="text-sm font-bold uppercase tracking-wider text-slate-100">
                  Danh sách người chơi
                </h2>
              </div>
              <span className="rounded-full border border-indigo-400/35 bg-indigo-500/15 px-2.5 py-0.5 font-mono text-xs font-bold tabular-nums text-indigo-200">
                {playerCount} / {MAX_PLAYERS}
              </span>
            </div>

            <div className="flex-1 space-y-2 overflow-y-auto pr-1 max-h-[420px] lg:max-h-[480px]">
              {room.players.map((player, index) => {
                const isPlayerHost = player.id === room.hostId;
                const isMe = player.id === myPlayerId;
                const seatNumber =
                  typeof player.seatIndex === 'number' ? player.seatIndex + 1 : index + 1;
                const shirtColor = player.appearance?.shirtColor || '#64748b';
                const isSpeaking = Boolean(voiceSnapshot.speakingPeers[player.id]);

                return (
                  <div
                    key={player.id}
                    className={`flex items-center justify-between gap-2.5 rounded-xl border px-3 py-2.5 transition ${
                      isSpeaking
                        ? 'border-emerald-400/70 bg-emerald-950/30'
                        : isMe
                          ? 'border-amber-400/45 bg-amber-500/10'
                          : 'border-white/10 bg-slate-950/60 hover:border-white/20'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-slate-800 font-mono text-[11px] font-bold text-slate-300">
                        #{seatNumber}
                      </span>

                      <span
                        className="h-3.5 w-3.5 shrink-0 rounded-full border border-white/30 shadow-sm"
                        style={{ backgroundColor: shirtColor }}
                        aria-hidden="true"
                      />

                      <span className="truncate text-sm font-semibold text-slate-100">
                        {player.name}
                      </span>

                      <div className="flex shrink-0 items-center gap-1">
                        {isSpeaking && (
                          <span
                            title="Đang nói"
                            className="inline-flex items-center gap-0.5 rounded-md border border-emerald-400/50 bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-200"
                          >
                            <Volume2 className="h-3 w-3" aria-hidden="true" />
                          </span>
                        )}
                        {isPlayerHost && (
                          <span
                            title="Chủ phòng"
                            className="inline-flex items-center gap-0.5 rounded-md border border-amber-400/40 bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300"
                          >
                            <Crown className="h-3 w-3" aria-hidden="true" />
                          </span>
                        )}
                        {isMe && (
                          <span className="rounded-md border border-emerald-400/35 bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-200">
                            Bạn
                          </span>
                        )}
                        {player.isBot && (
                          <span className="inline-flex items-center gap-0.5 rounded-md border border-cyan-400/35 bg-cyan-500/15 px-1.5 py-0.5 text-[10px] font-bold text-cyan-200">
                            <Bot className="h-3 w-3" aria-hidden="true" />
                            BOT
                          </span>
                        )}
                      </div>
                    </div>

                    {isHost && player.isBot && (
                      <button
                        type="button"
                        onClick={() => onRemoveBot(player.id)}
                        aria-label={`Xóa Bot ${player.name}`}
                        title="Xóa Bot này"
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-rose-500/30 bg-rose-500/15 text-rose-200 transition hover:border-rose-400/60 hover:bg-rose-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {isHost && playerCount < MAX_PLAYERS && (
              <div className="mt-4 pt-3 border-t border-white/10">
                <button
                  type="button"
                  onClick={onAddBot}
                  disabled={!connected}
                  className="min-h-[44px] flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-cyan-400/45 bg-cyan-500/15 px-4 py-2.5 text-xs font-bold text-cyan-100 transition hover:border-cyan-400/75 hover:bg-cyan-500/25 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                >
                  <Bot className="h-4 w-4" aria-hidden="true" />
                  <Plus className="h-3.5 w-3.5 -ml-1" aria-hidden="true" />
                  <span>Thêm Bot (Thử nghiệm)</span>
                </button>
              </div>
            )}
          </section>

          {/* Right Column: Host Settings & Start Game */}
          <section className="flex flex-col justify-between rounded-2xl border border-white/10 bg-slate-900/75 p-4 shadow-2xl backdrop-blur-xl sm:p-5 lg:col-span-4">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Settings className="h-4 w-4 text-amber-400" aria-hidden="true" />
                  <h2 className="text-sm font-bold uppercase tracking-wider text-slate-100">
                    Cài đặt ván đấu
                  </h2>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    isHost
                      ? 'border border-amber-400/40 bg-amber-500/15 text-amber-200'
                      : 'border border-white/15 bg-slate-800/80 text-slate-300'
                  }`}
                >
                  {isHost ? 'Quyền chủ phòng' : 'Chỉ xem'}
                </span>
              </div>

              <LobbyRoleSetup
                settings={settings}
                setupSummary={room.setupSummary}
                playerCount={playerCount}
                isHost={isHost}
                onUpdateSettings={onUpdateSettings}
                onApplyPreset={onApplyPreset}
                onRerollRoles={onRerollRoles}
                onAutoFillHybrid={onAutoFillHybrid}
                onImportConfig={onImportConfig}
              />

              {/* Timers */}
              <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3.5 space-y-3">
                <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-300">
                  <Clock className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                  <span>Thời gian các pha</span>
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="text-slate-200">Thảo luận</span>
                    <span className="font-mono font-bold tabular-nums text-amber-300">
                      {settings.discussionTimeSec}s
                    </span>
                  </div>
                  <div className="grid grid-cols-5 gap-2">
                    {DISCUSSION_OPTIONS.map((sec) => {
                      const active = settings.discussionTimeSec === sec;
                      return (
                        <button
                          key={sec}
                          type="button"
                          disabled={!isHost}
                          onClick={() => isHost && onUpdateSettings({ discussionTimeSec: sec })}
                          className={`min-h-[44px] rounded-lg py-1 font-mono text-[11px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                            active
                              ? 'border border-amber-400/75 bg-amber-500/20 text-amber-200'
                              : 'border border-white/10 bg-slate-900/75 text-slate-300 hover:border-white/25 hover:text-white'
                          } ${!isHost ? 'cursor-default opacity-75' : ''}`}
                        >
                          {sec}s
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="text-slate-200">Hành động đêm</span>
                    <span className="font-mono font-bold tabular-nums text-indigo-300">
                      {settings.nightActionTimeSec}s
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    {NIGHT_OPTIONS.map((sec) => {
                      const active = settings.nightActionTimeSec === sec;
                      return (
                        <button
                          key={sec}
                          type="button"
                          disabled={!isHost}
                          onClick={() => isHost && onUpdateSettings({ nightActionTimeSec: sec })}
                          className={`min-h-[44px] rounded-lg py-1 font-mono text-[11px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                            active
                              ? 'border border-indigo-400/75 bg-indigo-500/25 text-indigo-200'
                              : 'border border-white/10 bg-slate-900/75 text-slate-300 hover:border-white/25 hover:text-white'
                          } ${!isHost ? 'cursor-default opacity-75' : ''}`}
                        >
                          {sec}s
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="text-slate-200">Bỏ phiếu</span>
                    <span className="font-mono font-bold tabular-nums text-orange-300">
                      {settings.votingTimeSec}s
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    {VOTING_OPTIONS.map((sec) => {
                      const active = settings.votingTimeSec === sec;
                      return (
                        <button
                          key={sec}
                          type="button"
                          disabled={!isHost}
                          onClick={() => isHost && onUpdateSettings({ votingTimeSec: sec })}
                          className={`min-h-[44px] rounded-lg py-1 font-mono text-[11px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                            active
                              ? 'border border-orange-400/75 bg-orange-500/20 text-orange-200'
                              : 'border border-white/10 bg-slate-900/75 text-slate-300 hover:border-white/25 hover:text-white'
                          } ${!isHost ? 'cursor-default opacity-75' : ''}`}
                        >
                          {sec}s
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Reveal Role on Death Toggle */}
              <div className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-slate-950/60 px-3.5 py-3">
                <div>
                  <div className="text-xs font-semibold text-slate-100">
                    Tiết lộ vai trò khi bị loại
                  </div>
                  <div className="text-[11px] text-slate-300">
                    {settings.revealRoleOnDeath
                      ? 'Hiển thị vai trò thật của người chết'
                      : 'Ẩn bí mật vai trò cho đến hết ván'}
                  </div>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.revealRoleOnDeath}
                  aria-label="Tiết lộ vai trò khi bị loại"
                  disabled={!isHost}
                  onClick={() =>
                    isHost && onUpdateSettings({ revealRoleOnDeath: !settings.revealRoleOnDeath })
                  }
                  className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                    settings.revealRoleOnDeath
                      ? 'border-amber-400/70 bg-amber-500'
                      : 'border-white/15 bg-slate-800'
                  } ${!isHost ? 'cursor-default opacity-75' : 'cursor-pointer'}`}
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                      settings.revealRoleOnDeath ? 'translate-x-5' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            </div>

            {/* Desktop Start Game / Waiting Footer */}
            <div className="hidden lg:block mt-5 pt-4 border-t border-white/10">
              {isHost ? (
                <div className="space-y-2">
                  <button
                    type="button"
                    disabled={!canStart}
                    onClick={onStartGame}
                    className="min-h-[48px] flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 px-5 py-3.5 text-sm font-black uppercase tracking-wide text-slate-950 shadow-lg shadow-amber-500/25 transition hover:brightness-110 disabled:cursor-not-allowed disabled:from-slate-700 disabled:via-slate-700 disabled:to-slate-700 disabled:text-slate-400 disabled:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
                  >
                    <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                    <span>Bắt đầu game</span>
                  </button>

                  {playerCount < MIN_PLAYERS && (
                    <div className="flex items-center justify-center gap-1.5 text-center text-xs font-medium text-amber-200">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Cần tối thiểu {MIN_PLAYERS} người chơi để bắt đầu</span>
                    </div>
                  )}
                </div>
              ) : (
                <div className="rounded-xl border border-indigo-400/30 bg-indigo-500/10 px-4 py-3 text-center">
                  <div className="text-xs font-semibold text-indigo-100">
                    Đang chờ chủ phòng bắt đầu ván đấu...
                  </div>
                  {playerCount < MIN_PLAYERS && (
                    <div className="mt-1 text-[11px] text-amber-200">
                      Cần tối thiểu {MIN_PLAYERS} người chơi ({playerCount}/{MIN_PLAYERS})
                    </div>
                  )}
                </div>
              )}
            </div>
          </section>
        </div>
      </div>

      {/* Sticky Mobile Start CTA Bar */}
      <div className="lg:hidden fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-[#070A14]/[0.92] px-4 py-3 pb-safe backdrop-blur-xl">
        {isHost ? (
          <div className="flex items-center gap-3 max-w-xl mx-auto">
            <div className="min-w-0 flex-1 text-xs">
              <div className="font-semibold text-slate-100 tabular-nums">
                {playerCount}/{MAX_PLAYERS} người chơi
              </div>
              {playerCount < MIN_PLAYERS ? (
                <div className="truncate text-[11px] text-amber-300">
                  Cần tối thiểu {MIN_PLAYERS} người
                </div>
              ) : !canStart ? (
                <div className="truncate text-[11px] text-rose-300">
                  Kiểm tra lại cấu hình vai trò
                </div>
              ) : (
                <div className="truncate text-[11px] text-emerald-300">Sẵn sàng khai cuộc</div>
              )}
            </div>
            <button
              type="button"
              disabled={!canStart}
              onClick={onStartGame}
              className="min-h-[44px] shrink-0 inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 px-5 py-2.5 text-sm font-black uppercase tracking-wide text-slate-950 shadow-lg shadow-amber-500/25 transition hover:brightness-110 disabled:cursor-not-allowed disabled:from-slate-700 disabled:via-slate-700 disabled:to-slate-700 disabled:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
            >
              <Play className="h-4 w-4 fill-current" aria-hidden="true" />
              <span>Bắt đầu</span>
            </button>
          </div>
        ) : (
          <div className="mx-auto max-w-xl text-center text-xs font-semibold text-indigo-200">
            Đang chờ chủ phòng bắt đầu ván đấu ({playerCount}/{MIN_PLAYERS}+ người chơi)...
          </div>
        )}
      </div>
    </div>
  );
};

export default LobbyScreen;
