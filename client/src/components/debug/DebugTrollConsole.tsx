import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Crown,
  Eye,
  FastForward,
  Flame,
  Heart,
  KeyRound,
  Lock,
  MessageSquareWarning,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Skull,
  Sparkles,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import type {
  AuraEmoteId,
  GameEventId,
  ReviveEffectKind,
  Role,
  WinnerFaction,
} from '../../types/game';
import { ROLE_INFO } from '../../config/constants';

const STORAGE_KEY = 'masoi_debug_secret';

function resolveDebugApiBase(): string {
  const envUrl = (import.meta.env.VITE_SERVER_URL as string | undefined)?.trim();
  if (envUrl) return envUrl.replace(/\/$/, '');
  if (typeof window !== 'undefined') {
    if (window.location.port === '5173') {
      return `${window.location.protocol}//${window.location.hostname}:3001`;
    }
    return window.location.origin;
  }
  return 'http://localhost:3001';
}

const DEBUG_API_BASE = resolveDebugApiBase();

const ALL_ROLES: Role[] = [
  'VILLAGER',
  'BODYGUARD',
  'HUNTER',
  'WITCH',
  'ELDER',
  'SILENCER',
  'SEER',
  'APPRENTICE_SEER',
  'CUPID',
  'CURSED',
  'MAYOR',
  'DETECTIVE',
  'MEDIUM',
  'KNIGHT',
  'WEREWOLF',
  'WOLF_CUB',
  'WOLF_SEER',
  'ALPHA_WOLF',
  'SHADOW_WOLF',
  'WHITE_WOLF',
  'TANNER',
  'EXECUTIONER',
  'SERIAL_KILLER',
  'ARSONIST',
  'PIPER',
];

const ALL_EVENTS: { id: GameEventId; label: string }[] = [
  { id: 'BLOOD_MOON', label: '🩸 Trăng Máu (2 nạn nhân)' },
  { id: 'FOGGY_NIGHT', label: '🌫️ Đêm Sương Mù' },
  { id: 'FULL_MOON_HOWL', label: '🌕 Trăng Tròn Chiếu Rọi' },
  { id: 'CURSED_SILENCE', label: '🤐 Đêm Câm Lặng' },
  { id: 'PEACE_DAY', label: '🕊️ Ngày Hòa Bình' },
  { id: 'DOUBLE_VOTE_DAY', label: '⚖️ Ngày Phán Quyết (x2)' },
  { id: 'CAMPFIRE_BLESSING', label: '🔥 Lửa Trại Ban Phước' },
  { id: 'GHOST_WHISPER', label: '👻 Lời Thì Thầm Cõi Âm' },
  { id: 'SILENT_DAWN', label: '🌅 Bình Minh Câm Lặng' },
];

const QUICK_EMOTES: { id: AuraEmoteId; label: string }[] = [
  { id: 'none', label: 'Tắt Emote' },
  { id: 'piccolo_flex', label: 'Piccolo Flex' },
  { id: 'monarch_domain', label: 'Monarch Domain' },
  { id: 'swag_walk', label: 'Swag Walk' },
  { id: 'heartburn_float', label: 'Heartburn Float' },
  { id: 'tsundere_stomp', label: 'Tsundere Stomp' },
];

const TROLL_PRESETS = [
  '⚠️ [HỆ THỐNG] Phát hiện 1 Ma Sói đang cười tủm tỉm trước màn hình!',
  '👁️ [TIÊN TRI] Ánh trăng vừa chiếu thẳng vào kẻ tình nghi nhất phòng...',
  '🃏 [BẪY KÍCH HOẠT] Có ai đó vừa rút lá bài cấm từ cõi âm!',
  '🔥 [ADMIN] Tốc độ trò chơi sắp tăng gấp bội — chuẩn bị tinh thần đi!',
];

interface DebugRoomSummary {
  roomCode: string;
  roomName: string;
  phase: string;
  dayNumber: number;
  playerCount: number;
  livingCount: number;
  speedMultiplier: number;
}

interface DebugPlayerSnapshot {
  id: string;
  name: string;
  seatIndex: number;
  isHost: boolean;
  isBot: boolean;
  isConnected: boolean;
  isAlive: boolean;
  role: Role | null;
  pinnedRole: Role | null;
  turnedWerewolf: boolean;
  elderLives: number;
  hasAlphaCurse: boolean;
  isMayorRevealed: boolean;
  witchPotions: { hasHeal: boolean; hasPoison: boolean };
  characterSkin?: string;
  auraEmote?: AuraEmoteId;
}

interface DebugRoomSnapshot {
  roomCode: string;
  roomName: string;
  phase: string;
  dayNumber: number;
  phaseDurationSec: number;
  phaseEndsAt: number | null;
  speedMultiplier: number;
  activeEvent: { id: GameEventId; title: string } | null;
  forcedEvent: GameEventId | null;
  lovers: [string, string] | null;
  silencedPlayerId: string | null;
  revealedMayorId: string | null;
  players: DebugPlayerSnapshot[];
}

export interface DebugTrollConsoleProps {
  mode: 'standalone' | 'drawer';
  initialRoomCode?: string | null;
  onClose?: () => void;
}

export const DebugTrollConsole: React.FC<DebugTrollConsoleProps> = ({
  mode,
  initialRoomCode = null,
  onClose,
}) => {
  const [secret, setSecret] = useState<string>(() => {
    try {
      return sessionStorage.getItem(STORAGE_KEY) ?? '';
    } catch {
      return '';
    }
  });
  const [secretInput, setSecretInput] = useState<string>('');
  const [authStatus, setAuthStatus] = useState<'checking' | 'authed' | 'locked'>('checking');
  const [authError, setAuthError] = useState<string | null>(null);

  const [rooms, setRooms] = useState<DebugRoomSummary[]>([]);
  const [selectedRoomCode, setSelectedRoomCode] = useState<string>(initialRoomCode ?? '');
  const [snapshot, setSnapshot] = useState<DebugRoomSnapshot | null>(null);
  const [autoRefresh, setAutoRefresh] = useState<boolean>(true);
  const [reviveChoice, setReviveChoice] = useState<'random' | ReviveEffectKind>('random');
  const [killWithHooks, setKillWithHooks] = useState<boolean>(false);
  const [loverA, setLoverA] = useState<string>('');
  const [loverB, setLoverB] = useState<string>('');
  const [trollText, setTrollText] = useState<string>('');
  const [statusBanner, setStatusBanner] = useState<{
    tone: 'ok' | 'err';
    text: string;
  } | null>(null);
  const [busy, setBusy] = useState<boolean>(false);

  const bannerTimerRef = useRef<number | null>(null);

  const flashBanner = useCallback((tone: 'ok' | 'err', text: string) => {
    setStatusBanner({ tone, text });
    if (bannerTimerRef.current !== null) {
      window.clearTimeout(bannerTimerRef.current);
    }
    bannerTimerRef.current = window.setTimeout(() => {
      setStatusBanner(null);
      bannerTimerRef.current = null;
    }, 3400);
  }, []);

  useEffect(() => {
    return () => {
      if (bannerTimerRef.current !== null) {
        window.clearTimeout(bannerTimerRef.current);
      }
    };
  }, []);

  const apiFetch = useCallback(
    async <T,>(path: string, init?: RequestInit, overrideSecret?: string): Promise<T> => {
      const token = overrideSecret !== undefined ? overrideSecret : secret;
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        ...(init?.headers as Record<string, string> | undefined),
      };
      if (token) {
        headers['x-debug-secret'] = token;
      }
      const res = await fetch(`${DEBUG_API_BASE}${path}`, { ...init, headers });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 403) {
          setAuthStatus('locked');
        }
        throw new Error(data?.error || `HTTP ${res.status}`);
      }
      return data as T;
    },
    [secret]
  );

  const checkAuth = useCallback(
    async (candidateSecret?: string) => {
      setAuthStatus('checking');
      setAuthError(null);
      try {
        const res = await apiFetch<{ ok: true; authorized: boolean; isLocalhost: boolean }>(
          '/api/debug/auth-check',
          { method: 'GET' },
          candidateSecret
        );
        if (res.authorized === true) {
          if (candidateSecret !== undefined) {
            setSecret(candidateSecret);
            try {
              sessionStorage.setItem(STORAGE_KEY, candidateSecret);
            } catch {
              // ignore storage errors
            }
          }
          setAuthStatus('authed');
        } else {
          setAuthStatus('locked');
          if (candidateSecret !== undefined) {
            setAuthError('Mã PIN không đúng.');
          }
        }
      } catch (err) {
        setAuthStatus('locked');
        if (candidateSecret !== undefined) {
          setAuthError(err instanceof Error ? err.message : 'Mã PIN không đúng.');
        }
      }
    },
    [apiFetch]
  );

  useEffect(() => {
    void checkAuth();
  }, [checkAuth]);

  const fetchRoomsAndSnapshot = useCallback(async () => {
    if (authStatus !== 'authed') return;
    try {
      const listRes = await apiFetch<{ rooms: DebugRoomSummary[] }>('/api/debug/rooms');
      setRooms(listRes.rooms);
      const targetCode =
        selectedRoomCode && listRes.rooms.some((r) => r.roomCode === selectedRoomCode)
          ? selectedRoomCode
          : initialRoomCode && listRes.rooms.some((r) => r.roomCode === initialRoomCode)
            ? initialRoomCode
            : listRes.rooms[0]?.roomCode ?? '';

      if (targetCode !== selectedRoomCode) {
        setSelectedRoomCode(targetCode);
      }

      if (targetCode) {
        const snapRes = await apiFetch<{ room: DebugRoomSnapshot }>(
          `/api/debug/rooms/${encodeURIComponent(targetCode)}`
        );
        setSnapshot(snapRes.room);
      } else {
        setSnapshot(null);
      }
    } catch (err) {
      // silent during polling unless auth failed
      if (err instanceof Error && err.message.includes('403')) {
        setAuthStatus('locked');
      }
    }
  }, [apiFetch, authStatus, initialRoomCode, selectedRoomCode]);

  useEffect(() => {
    if (authStatus !== 'authed') return;
    void fetchRoomsAndSnapshot();
    if (!autoRefresh) return;
    const id = window.setInterval(() => {
      void fetchRoomsAndSnapshot();
    }, 1200);
    return () => window.clearInterval(id);
  }, [authStatus, autoRefresh, fetchRoomsAndSnapshot]);

  const runAction = useCallback(
    async (label: string, path: string, body: Record<string, unknown>) => {
      if (!selectedRoomCode) return;
      setBusy(true);
      try {
        await apiFetch(
          `/api/debug/rooms/${encodeURIComponent(selectedRoomCode)}/${path}`,
          {
            method: 'POST',
            body: JSON.stringify(body),
          }
        );
        flashBanner('ok', label);
        await fetchRoomsAndSnapshot();
      } catch (err) {
        flashBanner('err', err instanceof Error ? err.message : 'Thao tác thất bại.');
      } finally {
        setBusy(false);
      }
    },
    [apiFetch, fetchRoomsAndSnapshot, flashBanner, selectedRoomCode]
  );

  const playerCountStats = useMemo(() => {
    if (!snapshot) return { total: 0, alive: 0, dead: 0 };
    const alive = snapshot.players.filter((p) => p.isAlive).length;
    return { total: snapshot.players.length, alive, dead: snapshot.players.length - alive };
  }, [snapshot]);

  const containerClass =
    mode === 'standalone'
      ? 'min-h-screen w-full bg-[#090B10] text-[#E6EDF3] p-4 sm:p-6 font-mono'
      : 'fixed inset-y-0 right-0 z-[120] w-full max-w-[640px] bg-[#0B0E14]/96 text-[#E6EDF3] border-l-2 border-amber-500/60 shadow-2xl backdrop-blur-md flex flex-col font-mono';

  return (
    <div className={containerClass} data-testid="debug-troll-console">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3 px-4 pt-3 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/20 border border-amber-400/50 text-amber-300 shrink-0">
            <ShieldAlert className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h1 className="text-sm sm:text-base font-extrabold tracking-wide text-amber-300 truncate">
              MA SÓI — GOD MODE &amp; TROLL CONSOLE
            </h1>
            <p className="text-[11px] text-slate-400 truncate">
              {mode === 'standalone' ? 'Standalone Dashboard (/debug)' : 'In-Game Secret Drawer (Ctrl+Shift+D)'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {authStatus === 'authed' && (
            <>
              <button
                type="button"
                onClick={() => setAutoRefresh((v) => !v)}
                className={`rounded-md border px-2 py-1 text-[11px] font-bold transition ${
                  autoRefresh
                    ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                    : 'border-slate-600 bg-slate-800 text-slate-400'
                }`}
              >
                {autoRefresh ? '● LIVE' : '○ PAUSED'}
              </button>
              <button
                type="button"
                onClick={() => void fetchRoomsAndSnapshot()}
                className="rounded-md border border-slate-600 bg-slate-800/80 p-1.5 text-slate-200 hover:bg-slate-700"
                title="Làm mới ngay"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
            </>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-rose-500/50 bg-rose-500/15 p-1.5 text-rose-300 hover:bg-rose-500/30"
              title="Đóng (Ctrl+Shift+D)"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Status Banner */}
      {statusBanner && (
        <div
          className={`mx-4 mt-3 rounded-lg border px-3 py-2 text-xs font-bold shrink-0 ${
            statusBanner.tone === 'ok'
              ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-200'
              : 'border-rose-500/50 bg-rose-500/15 text-rose-200'
          }`}
        >
          {statusBanner.text}
        </div>
      )}

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {authStatus === 'checking' && (
          <div className="flex items-center justify-center py-16 text-sm text-slate-400">
            Đang kiểm tra quyền Admin...
          </div>
        )}

        {authStatus === 'locked' && (
          <div className="mx-auto max-w-md rounded-xl border border-amber-500/40 bg-[#121620] p-5 space-y-4">
            <div className="flex items-center gap-2 text-amber-300 font-bold text-sm">
              <Lock className="h-4 w-4" />
              Yêu cầu mã PIN Admin (DEBUG_ADMIN_SECRET)
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Truy cập từ mạng LAN / thiết bị khác cần nhập mã PIN bảo mật của máy chủ. Máy chủ localhost được tự động xác thực.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void checkAuth(secretInput.trim());
              }}
              className="space-y-3"
            >
              <div className="flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-slate-400 shrink-0" />
                <input
                  type="password"
                  value={secretInput}
                  onChange={(e) => setSecretInput(e.target.value)}
                  placeholder="Nhập mã PIN Admin..."
                  className="w-full rounded-lg border border-slate-600 bg-[#090B10] px-3 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
                />
              </div>
              {authError && <p className="text-xs text-rose-400">{authError}</p>}
              <button
                type="submit"
                className="w-full rounded-lg bg-amber-500 px-4 py-2 text-xs font-extrabold text-black hover:bg-amber-400 transition"
              >
                MỞ KHÓA CONSOLE
              </button>
            </form>
          </div>
        )}

        {authStatus === 'authed' && (
          <>
            {/* Room Picker */}
            <div className="rounded-xl border border-white/10 bg-[#121620] p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                  <Activity className="h-3.5 w-3.5 text-amber-400" />
                  Phòng đang hoạt động ({rooms.length})
                </label>
                <select
                  value={selectedRoomCode}
                  onChange={(e) => setSelectedRoomCode(e.target.value)}
                  className="rounded-lg border border-slate-600 bg-[#090B10] px-2.5 py-1.5 text-xs text-white focus:border-amber-400 focus:outline-none"
                >
                  {rooms.length === 0 && <option value="">— Chưa có phòng nào —</option>}
                  {rooms.map((r) => (
                    <option key={r.roomCode} value={r.roomCode}>
                      {r.roomCode} · {r.phase} (Ngày {r.dayNumber}) · {r.livingCount}/{r.playerCount} sống · {r.speedMultiplier}x
                    </option>
                  ))}
                </select>
              </div>

              {snapshot && (
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-300 pt-1 border-t border-white/5">
                  <span className="rounded bg-amber-500/20 px-2 py-0.5 text-amber-200 font-bold">
                    {snapshot.phase}
                  </span>
                  <span className="rounded bg-slate-800 px-2 py-0.5">
                    Ngày {snapshot.dayNumber}
                  </span>
                  <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-emerald-300">
                    Sống: {playerCountStats.alive}/{playerCountStats.total}
                  </span>
                  <span className="rounded bg-sky-500/15 px-2 py-0.5 text-sky-300">
                    Tốc độ: {snapshot.speedMultiplier}x
                  </span>
                  {snapshot.activeEvent && (
                    <span className="rounded bg-purple-500/20 px-2 py-0.5 text-purple-200">
                      Sự kiện: {snapshot.activeEvent.title}
                    </span>
                  )}
                </div>
              )}
            </div>

            {!snapshot ? (
              <div className="rounded-xl border border-dashed border-slate-700 p-8 text-center text-xs text-slate-400">
                Hãy tạo hoặc vào một phòng Ma Sói để bắt đầu điều khiển.
              </div>
            ) : (
              <>
                {/* Speed & Phase Controls */}
                <div className="rounded-xl border border-white/10 bg-[#121620] p-3 space-y-2.5">
                  <div className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                    <Zap className="h-3.5 w-3.5" />
                    Tốc độ &amp; Luồng Trò Chơi
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {[1, 2, 5, 10].map((mult) => (
                      <button
                        key={mult}
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void runAction(`Đã đặt tốc độ ${mult}x`, 'speed', { multiplier: mult })
                        }
                        className={`rounded-lg border px-3 py-1.5 text-xs font-extrabold transition ${
                          snapshot.speedMultiplier === mult
                            ? 'border-amber-400 bg-amber-500 text-black'
                            : 'border-slate-600 bg-slate-800 text-slate-200 hover:bg-slate-700'
                        }`}
                      >
                        {mult}x
                      </button>
                    ))}
                    <button
                      type="button"
                      disabled={busy || snapshot.phase === 'LOBBY' || snapshot.phase === 'GAME_OVER'}
                      onClick={() => void runAction('Đã bỏ qua pha hiện tại!', 'skip-phase', {})}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/50 bg-sky-500/20 px-3 py-1.5 text-xs font-extrabold text-sky-200 hover:bg-sky-500/30 disabled:opacity-40"
                    >
                      <FastForward className="h-3.5 w-3.5" />
                      Skip Phase
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void runAction('Đã đưa phòng về Lobby!', 'play-again', {})}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-500/50 bg-slate-700/60 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-slate-600/70"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Reset Lobby
                    </button>
                  </div>
                </div>

                {/* Revive Effect Selector + X-Ray Player Table */}
                <div className="rounded-xl border border-white/10 bg-[#121620] p-3 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
                      <Eye className="h-3.5 w-3.5" />
                      X-Ray Người Chơi &amp; Hồi Sinh Troll
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={reviveChoice}
                        onChange={(e) =>
                          setReviveChoice(e.target.value as 'random' | ReviveEffectKind)
                        }
                        className="rounded-md border border-emerald-500/40 bg-[#090B10] px-2 py-1 text-[11px] text-emerald-200 focus:outline-none"
                        title="Hiệu ứng hồi sinh"
                      >
                        <option value="random">🎲 Hồi sinh: Ngẫu nhiên (4 Item)</option>
                        <option value="monster_reborn">🃏 Monster Reborn (Kaiba)</option>
                        <option value="totem_of_undying">🗿 Totem of Undying (MC)</option>
                        <option value="subaru_rbd">👁️ Subaru Return by Death</option>
                        <option value="uno_reverse">🔄 UNO Reverse</option>
                      </select>
                      <label className="inline-flex items-center gap-1 text-[11px] text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={killWithHooks}
                          onChange={(e) => setKillWithHooks(e.target.checked)}
                          className="accent-rose-500"
                        />
                        Giết kích hoạt Hunter/Lovers
                      </label>
                    </div>
                  </div>

                  <div className="space-y-2">
                    {snapshot.players.map((p) => {
                      const activeRole = p.role ?? p.pinnedRole;
                      const roleMeta = activeRole ? ROLE_INFO[activeRole] : null;
                      const isSilenced = snapshot.silencedPlayerId === p.id;
                      const isLover = Boolean(snapshot.lovers?.includes(p.id));

                      return (
                        <div
                          key={p.id}
                          className={`rounded-lg border p-2.5 space-y-2 ${
                            p.isAlive
                              ? 'border-white/10 bg-[#0B0F18]'
                              : 'border-rose-500/35 bg-rose-950/20'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className={`h-2 w-2 rounded-full shrink-0 ${
                                  p.isAlive ? 'bg-emerald-400' : 'bg-rose-500'
                                }`}
                              />
                              <span className="text-xs font-extrabold text-white truncate">
                                #{p.seatIndex + 1} {p.name}
                              </span>
                              {p.isHost && (
                                <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] text-amber-300">
                                  HOST
                                </span>
                              )}
                              {p.isBot && (
                                <span className="rounded bg-slate-700 px-1.5 py-0.5 text-[10px] text-slate-300">
                                  BOT
                                </span>
                              )}
                              {isLover && (
                                <span className="rounded bg-pink-500/25 px-1.5 py-0.5 text-[10px] text-pink-300">
                                  💕 LOVER
                                </span>
                              )}
                              {isSilenced && (
                                <span className="rounded bg-indigo-500/25 px-1.5 py-0.5 text-[10px] text-indigo-300">
                                  🤐 CÂM
                                </span>
                              )}
                              {p.turnedWerewolf && (
                                <span className="rounded bg-red-500/25 px-1.5 py-0.5 text-[10px] text-red-300">
                                  🐺 HÓA SÓI
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-1.5">
                              {/* Revive button (works on dead AND alive for pure troll!) */}
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  void runAction(
                                    `Hồi sinh ${p.name} (${reviveChoice})!`,
                                    'revive',
                                    { targetPlayerId: p.id, effect: reviveChoice }
                                  )
                                }
                                className="inline-flex items-center gap-1 rounded-md border border-emerald-500/50 bg-emerald-500/20 px-2 py-1 text-[11px] font-extrabold text-emerald-200 hover:bg-emerald-500/35"
                                title="Hồi sinh kèm hiệu ứng 3D + âm thanh"
                              >
                                <Sparkles className="h-3 w-3" />
                                Hồi sinh
                              </button>

                              {/* Kill button */}
                              {p.isAlive && (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() =>
                                    void runAction(`Đã hạ gục ${p.name}`, 'kill', {
                                      targetPlayerId: p.id,
                                      triggerHooks: killWithHooks,
                                    })
                                  }
                                  className="inline-flex items-center gap-1 rounded-md border border-rose-500/50 bg-rose-500/20 px-2 py-1 text-[11px] font-bold text-rose-200 hover:bg-rose-500/35"
                                >
                                  <Skull className="h-3 w-3" />
                                  Giết
                                </button>
                              )}

                              {/* Silence toggle */}
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  void runAction(`Đã đổi trạng thái câm: ${p.name}`, 'toggle-silence', {
                                    targetPlayerId: p.id,
                                  })
                                }
                                className="inline-flex items-center gap-1 rounded-md border border-indigo-500/40 bg-indigo-500/15 px-2 py-1 text-[11px] text-indigo-200 hover:bg-indigo-500/30"
                                title="Bật/tắt bịt miệng"
                              >
                                <VolumeX className="h-3 w-3" />
                              </button>
                            </div>
                          </div>

                          {/* Role + Emote row */}
                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <select
                              value={activeRole ?? ''}
                              disabled={busy}
                              onChange={(e) => {
                                const nextRole = e.target.value as Role;
                                if (!nextRole) return;
                                void runAction(
                                  `Đổi vai ${p.name} → ${ROLE_INFO[nextRole]?.name ?? nextRole}`,
                                  'set-role',
                                  { targetPlayerId: p.id, role: nextRole }
                                );
                              }}
                              className="rounded border border-slate-600 bg-[#090B10] px-2 py-1 text-[11px] text-amber-200 focus:border-amber-400 focus:outline-none"
                            >
                              <option value="">
                                {snapshot.phase === 'LOBBY' ? 'Ghim vai (Lobby)...' : 'Chưa có vai'}
                              </option>
                              {ALL_ROLES.map((r) => (
                                <option key={r} value={r}>
                                  {ROLE_INFO[r]?.name ?? r} ({r})
                                </option>
                              ))}
                            </select>

                            {snapshot.phase !== 'LOBBY' && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  void runAction(
                                    `${p.turnedWerewolf ? 'Hủy hóa Sói' : 'Hóa Sói'}: ${p.name}`,
                                    'set-role',
                                    {
                                      targetPlayerId: p.id,
                                      role: p.role || 'CURSED',
                                      turnedWerewolf: !p.turnedWerewolf,
                                    }
                                  )
                                }
                                className="rounded border border-red-500/40 bg-red-500/15 px-1.5 py-0.5 text-[10px] text-red-200 hover:bg-red-500/30"
                                title="Bật/tắt trạng thái hóa Sói"
                              >
                                {p.turnedWerewolf ? 'Hủy Sói' : 'Hóa Sói'}
                              </button>
                            )}

                            {snapshot.phase !== 'LOBBY' && p.role === 'WITCH' && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  void runAction(`Đã nạp đầy bình thuốc cho ${p.name}`, 'set-role', {
                                    targetPlayerId: p.id,
                                    role: 'WITCH',
                                    refillWitchPotions: true,
                                  })
                                }
                                className="rounded border border-emerald-500/40 bg-emerald-500/15 px-1.5 py-0.5 text-[10px] text-emerald-200 hover:bg-emerald-500/30"
                                title="Nạp lại thuốc cứu & thuốc độc"
                              >
                                Nạp thuốc
                              </button>
                            )}

                            {roleMeta && (
                              <span className="text-[10px] text-slate-400">
                                {p.role ? 'Đang giữ' : 'Đã ghim'}: {roleMeta.name}
                              </span>
                            )}

                            <select
                              value={p.auraEmote ?? 'none'}
                              disabled={busy}
                              onChange={(e) =>
                                void runAction(
                                  `Ép emote ${p.name} → ${e.target.value}`,
                                  'force-emote',
                                  { targetPlayerId: p.id, auraEmote: e.target.value }
                                )
                              }
                              className="ml-auto rounded border border-slate-700 bg-[#090B10] px-2 py-1 text-[11px] text-sky-200 focus:outline-none"
                            >
                              {QUICK_EMOTES.map((em) => (
                                <option key={em.id} value={em.id}>
                                  Emote: {em.label}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* World & Troll Controls */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Force Event */}
                  <div className="rounded-xl border border-white/10 bg-[#121620] p-3 space-y-2">
                    <div className="text-xs font-bold text-purple-300 flex items-center gap-1.5">
                      <Flame className="h-3.5 w-3.5" />
                      Ép Sự Kiện Pha Kế Tiếp
                    </div>
                    <select
                      value={snapshot.forcedEvent ?? ''}
                      disabled={busy}
                      onChange={(e) =>
                        void runAction(
                          e.target.value ? `Đã ép sự kiện ${e.target.value}` : 'Đã hủy ép sự kiện',
                          'force-event',
                          { eventId: e.target.value || null }
                        )
                      }
                      className="w-full rounded-lg border border-slate-600 bg-[#090B10] px-2.5 py-1.5 text-xs text-white"
                    >
                      <option value="">— Ngẫu nhiên bình thường —</option>
                      {ALL_EVENTS.map((ev) => (
                        <option key={ev.id} value={ev.id}>
                          {ev.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Lovers Linker */}
                  <div className="rounded-xl border border-white/10 bg-[#121620] p-3 space-y-2">
                    <div className="text-xs font-bold text-pink-300 flex items-center gap-1.5">
                      <Heart className="h-3.5 w-3.5" />
                      Ghép Cặp Đôi (Lovers)
                    </div>
                    <div className="flex gap-1.5">
                      <select
                        value={loverA}
                        onChange={(e) => setLoverA(e.target.value)}
                        className="w-1/2 rounded border border-slate-600 bg-[#090B10] px-2 py-1 text-[11px]"
                      >
                        <option value="">Người A</option>
                        {snapshot.players.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                      <select
                        value={loverB}
                        onChange={(e) => setLoverB(e.target.value)}
                        className="w-1/2 rounded border border-slate-600 bg-[#090B10] px-2 py-1 text-[11px]"
                      >
                        <option value="">Người B</option>
                        {snapshot.players.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        disabled={busy || !loverA || !loverB || loverA === loverB}
                        onClick={() =>
                          void runAction('Đã ghép Cặp Đôi!', 'set-lovers', {
                            playerIdA: loverA,
                            playerIdB: loverB,
                          })
                        }
                        className="flex-1 rounded bg-pink-500/25 border border-pink-400/50 py-1 text-[11px] font-bold text-pink-200 hover:bg-pink-500/35 disabled:opacity-40"
                      >
                        Ghép Đôi
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void runAction('Đã xóa Cặp Đôi', 'set-lovers', {
                            playerIdA: null,
                            playerIdB: null,
                          })
                        }
                        className="rounded bg-slate-800 border border-slate-600 px-2.5 py-1 text-[11px] text-slate-300"
                      >
                        Xóa
                      </button>
                    </div>
                  </div>
                </div>

                {/* Troll Broadcast Message */}
                <div className="rounded-xl border border-white/10 bg-[#121620] p-3 space-y-2.5">
                  <div className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                    <MessageSquareWarning className="h-3.5 w-3.5" />
                    Gửi Thông Báo Hệ Thống Troll Cả Phòng
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={trollText}
                      onChange={(e) => setTrollText(e.target.value)}
                      placeholder="Nhập thông báo giả hệ thống..."
                      className="flex-1 rounded-lg border border-slate-600 bg-[#090B10] px-3 py-1.5 text-xs text-white focus:border-amber-400 focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={busy || !trollText.trim()}
                      onClick={() => {
                        const msg = trollText.trim();
                        setTrollText('');
                        void runAction('Đã gửi tin nhắn troll!', 'troll-message', { text: msg });
                      }}
                      className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-extrabold text-black hover:bg-amber-400 disabled:opacity-40"
                    >
                      Gửi
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {TROLL_PRESETS.map((preset, idx) => (
                      <button
                        key={idx}
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void runAction('Đã gửi tin nhắn troll!', 'troll-message', {
                            text: preset,
                          })
                        }
                        className="rounded border border-slate-700 bg-slate-800/70 px-2 py-1 text-[10px] text-slate-300 hover:border-amber-500/50 hover:text-amber-200 truncate max-w-full"
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Force Win */}
                <div className="rounded-xl border border-white/10 bg-[#121620] p-3 space-y-2">
                  <div className="text-xs font-bold text-rose-300 flex items-center gap-1.5">
                    <Crown className="h-3.5 w-3.5" />
                    Ép Kết Thúc Trận (Force Win)
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {(
                      [
                        { id: 'VILLAGER', label: 'Dân Làng Thắng' },
                        { id: 'WEREWOLF', label: 'Ma Sói Thắng' },
                        { id: 'LOVERS', label: 'Cặp Đôi Thắng' },
                        { id: 'NEUTRAL', label: 'Trung Lập Thắng' },
                        { id: 'DRAW', label: 'Hòa (Draw)' },
                      ] as { id: WinnerFaction; label: string }[]
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void runAction(`Đã ép ${f.label}!`, 'force-win', { faction: f.id })
                        }
                        className="rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 text-xs font-bold text-rose-200 hover:bg-rose-500/30"
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default DebugTrollConsole;
