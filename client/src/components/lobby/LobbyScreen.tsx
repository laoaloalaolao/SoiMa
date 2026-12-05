import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  AlertCircle,
  Check,
  Compass,
  Copy,
  Film,
  Globe,
  Link2,
  Lock,
  LogOut,
  Moon,
  Play,
  Settings,
  Sliders,
  Sparkles,
  User,
  Users,
} from 'lucide-react';
import {
  APPEARANCE_STORAGE_KEY,
  CharacterStudio,
  NAME_STORAGE_KEY,
  createRandomizedAppearance,
  getDefaultAppearance,
  getSavedName,
  resolveSelectedCharacterLabel,
} from './CharacterStudio';
import { PublicRoomsHub } from './PublicRoomsHub';
import { WaitingRoomMembers } from './WaitingRoomMembers';
import { LobbyRoleSetup } from './LobbyRoleSetup';
import { RoomSettingsPanel } from './RoomSettingsPanel';
import { VoiceAudioControls } from '../audio/VoiceAudioControls';
import { MysticAtmosphere } from '../ui/MysticAtmosphere';
import {
  MysticBadge,
  MysticButton,
  MysticConfirmModal,
  MysticDrawer,
  MysticTabBar,
  type MysticTabItem,
  useMysticApp,
} from '../ui/MysticPrimitives';
import type {
  AuraEmoteId,
  PlayerAppearance,
  PresetId,
  RoomSettings,
  RoomState,
  VoiceAudioSnapshot,
} from '../../types/game';
import {
  CHARACTER_SKIN_OPTIONS,
  MAX_PLAYERS,
  MIN_PLAYERS,
  SKIN_COLORS,
} from '../../config/constants';
import { getCharacterPortraitUrl } from '../../config/animeArt';
import type { EmoteMusicSnapshot } from '../../services/emoteMusicService';
import { SERVER_URL } from '../../services/socket';

export interface LobbyScreenProps {
  room: RoomState | null;
  myPlayerId: string | null;
  connected: boolean;
  initialRoomCode?: string;
  voiceSnapshot: VoiceAudioSnapshot;
  gameVolume: number;
  emoteMusicSnapshot?: EmoteMusicSnapshot;
  onSelectEmote?: (emoteId: AuraEmoteId) => void;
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

type HomeTabId = 'rooms' | 'studio';
type WaitingTabId = 'members' | 'roles' | 'settings';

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

const EclipseCrestIcon: React.FC = React.memo(function EclipseCrestIcon() {
  const reducedMotion = useReducedMotion();

  return (
    <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-amber-400/45 bg-gradient-to-br from-violet-950/95 via-[#13162b] to-amber-950/60 shadow-[0_0_24px_-6px_rgba(139,92,246,0.65)]">
      {/* Outer rotating lunar gold ring */}
      <motion.svg
        viewBox="0 0 44 44"
        aria-hidden="true"
        animate={reducedMotion ? undefined : { rotate: 360 }}
        transition={
          reducedMotion
            ? undefined
            : { duration: 24, ease: 'linear', repeat: Infinity }
        }
        className="pointer-events-none absolute inset-0 h-full w-full"
      >
        <circle
          cx="22"
          cy="22"
          r="19"
          fill="none"
          stroke="#fbbf24"
          strokeOpacity="0.35"
          strokeWidth="1"
          strokeDasharray="5 4"
        />
      </motion.svg>

      {/* Counter-rotating inner amethyst sigil ring */}
      <motion.svg
        viewBox="0 0 44 44"
        aria-hidden="true"
        animate={reducedMotion ? undefined : { rotate: -360 }}
        transition={
          reducedMotion
            ? undefined
            : { duration: 16, ease: 'linear', repeat: Infinity }
        }
        className="pointer-events-none absolute inset-0 h-full w-full"
      >
        <circle
          cx="22"
          cy="22"
          r="14.5"
          fill="none"
          stroke="#a78bfa"
          strokeOpacity="0.4"
          strokeWidth="0.9"
          strokeDasharray="2 5"
        />
      </motion.svg>

      <Moon className="relative z-10 h-5 w-5 text-amber-300 drop-shadow-[0_0_8px_rgba(251,191,36,0.55)]" aria-hidden="true" />
      <motion.span
        aria-hidden="true"
        animate={
          reducedMotion
            ? undefined
            : { opacity: [0.65, 1, 0.65], scale: [0.9, 1.15, 0.9] }
        }
        transition={
          reducedMotion
            ? undefined
            : { duration: 2.4, ease: 'easeInOut', repeat: Infinity }
        }
        className="absolute right-1.5 top-1.5 z-10 h-2 w-2 rounded-full bg-rose-500 shadow-[0_0_8px_rgba(225,29,72,0.9)]"
      />
    </div>
  );
});

export const LobbyScreen: React.FC<LobbyScreenProps> = ({
  room,
  myPlayerId,
  connected,
  initialRoomCode,
  voiceSnapshot,
  gameVolume,
  emoteMusicSnapshot,
  onSelectEmote,
  onCreateRoom: _onCreateRoom,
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
  const {
    publicRooms,
    onUpdateVisibility,
    isActionPending,
    onReplayIntroCutscene,
  } = useMysticApp();
  const reducedMotion = useReducedMotion();

  const [playerName, setPlayerName] = useState<string>(getSavedName);
  const [appearance, setAppearance] =
    useState<PlayerAppearance>(getDefaultAppearance);
  const [previewMode, setPreviewMode] = useState<'human' | 'wolf'>('human');
  const [roomCodeInput, setRoomCodeInput] = useState<string>(() =>
    (initialRoomCode || '').toUpperCase().slice(0, 5)
  );
  const [homeTab, setHomeTab] = useState<HomeTabId>('rooms');
  const [waitingTab, setWaitingTab] = useState<WaitingTabId>('members');
  const [studioOpen, setStudioOpen] = useState(false);
  const [leaveConfirmOpen, setLeaveConfirmOpen] = useState(false);

  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [publicUrl, setPublicUrl] = useState<string | null>(null);
  const [copiedPublicUrl, setCopiedPublicUrl] = useState(false);

  const codeTimerRef = useRef<number | null>(null);
  const linkTimerRef = useRef<number | null>(null);
  const publicUrlTimerRef = useRef<number | null>(null);
  const appearanceEmitTimerRef = useRef<number | null>(null);
  const pendingAppearanceEmitRef = useRef<PlayerAppearance | null>(null);
  const lastLocalAppearanceEditRef = useRef<number>(0);
  const hadRoomRef = useRef<boolean>(Boolean(room));

  useEffect(() => {
    if (initialRoomCode) {
      setRoomCodeInput(initialRoomCode.toUpperCase().slice(0, 5));
      setHomeTab('rooms');
    }
  }, [initialRoomCode]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const isLocalHost =
      window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1';
    if (!isLocalHost) return;

    let cancelled = false;
    let attempts = 0;
    const maxAttempts = 20;

    const pollPublicUrl = async () => {
      if (cancelled) return;
      attempts += 1;
      try {
        const res = await fetch(`${SERVER_URL}/api/public-url`, {
          cache: 'no-store',
        });
        if (res.ok) {
          const data = (await res.json()) as { publicUrl?: string | null };
          if (
            !cancelled &&
            typeof data.publicUrl === 'string' &&
            data.publicUrl.startsWith('https://')
          ) {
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

    void pollPublicUrl();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (codeTimerRef.current) window.clearTimeout(codeTimerRef.current);
      if (linkTimerRef.current) window.clearTimeout(linkTimerRef.current);
      if (publicUrlTimerRef.current) window.clearTimeout(publicUrlTimerRef.current);
      if (appearanceEmitTimerRef.current)
        window.clearTimeout(appearanceEmitTimerRef.current);
    };
  }, []);

  const myPlayer = useMemo(
    () =>
      room && myPlayerId
        ? room.players.find((p) => p.id === myPlayerId) ?? null
        : null,
    [room, myPlayerId]
  );

  useEffect(() => {
    if (hadRoomRef.current && !room) {
      setStudioOpen(false);
      setLeaveConfirmOpen(false);
      setWaitingTab('members');
      setAppearance((prev) =>
        prev.auraEmote && prev.auraEmote !== 'none'
          ? { ...prev, auraEmote: 'none' }
          : prev
      );
    }
    hadRoomRef.current = Boolean(room);
  }, [room]);

  useEffect(() => {
    if (!myPlayer?.appearance) return;
    // Avoid stale intermediate server room:state echoes snapping back while editing inside Lobby
    const hasPendingLocalEmit = pendingAppearanceEmitRef.current !== null;
    const recentlyEditedLocally =
      Date.now() - lastLocalAppearanceEditRef.current < 1200;

    setAppearance((prev) => {
      const serverSkin =
        myPlayer.appearance.characterSkin ?? prev.characterSkin ?? 'none';
      const serverModel =
        myPlayer.appearance.characterModel ?? prev.characterModel ?? 'classic';
      const serverForm = myPlayer.appearance.characterForm;
      const serverAccessory =
        myPlayer.appearance.accessory ?? prev.accessory ?? 'none';
      const serverHat = myPlayer.appearance.hatStyle ?? prev.hatStyle;
      const serverPose = myPlayer.appearance.auraPose ?? prev.auraPose ?? 'none';
      const serverWolf = myPlayer.appearance.wolfStyle ?? prev.wolfStyle ?? 'timber';

      const differsFromLocal =
        serverSkin !== (prev.characterSkin ?? 'none') ||
        serverModel !== (prev.characterModel ?? 'classic') ||
        serverForm !== prev.characterForm ||
        serverAccessory !== (prev.accessory ?? 'none') ||
        serverHat !== prev.hatStyle ||
        serverPose !== (prev.auraPose ?? 'none') ||
        serverWolf !== (prev.wolfStyle ?? 'timber') ||
        (myPlayer.appearance.shirtColor &&
          myPlayer.appearance.shirtColor !== prev.shirtColor) ||
        (myPlayer.appearance.skinColor &&
          myPlayer.appearance.skinColor !== prev.skinColor) ||
        (myPlayer.appearance.hatColor &&
          myPlayer.appearance.hatColor !== prev.hatColor);

      if ((hasPendingLocalEmit || recentlyEditedLocally) && differsFromLocal) {
        return prev;
      }

      return {
        shirtColor: myPlayer.appearance.shirtColor || prev.shirtColor,
        hatStyle: serverHat,
        hatColor: myPlayer.appearance.hatColor || prev.hatColor,
        characterModel: serverModel,
        wolfStyle: serverWolf,
        skinColor:
          myPlayer.appearance.skinColor ??
          prev.skinColor ??
          (SKIN_COLORS[1] ?? '#f5cba7'),
        accessory: serverAccessory,
        characterSkin: serverSkin,
        characterForm: serverForm,
        auraPose: serverPose,
        auraEmote: myPlayer.appearance.auraEmote ?? 'none',
      };
    });
  }, [
    myPlayer?.appearance?.shirtColor,
    myPlayer?.appearance?.hatStyle,
    myPlayer?.appearance?.hatColor,
    myPlayer?.appearance?.characterModel,
    myPlayer?.appearance?.wolfStyle,
    myPlayer?.appearance?.skinColor,
    myPlayer?.appearance?.accessory,
    myPlayer?.appearance?.characterSkin,
    myPlayer?.appearance?.characterForm,
    myPlayer?.appearance?.auraPose,
    myPlayer?.appearance?.auraEmote,
  ]);

  const handleNameChange = useCallback((value: string) => {
    const trimmedLength = value.slice(0, 18);
    setPlayerName(trimmedLength);
    try {
      localStorage.setItem(NAME_STORAGE_KEY, trimmedLength);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const flushPendingAppearance = useCallback(() => {
    if (appearanceEmitTimerRef.current) {
      window.clearTimeout(appearanceEmitTimerRef.current);
      appearanceEmitTimerRef.current = null;
    }
    if (pendingAppearanceEmitRef.current && room) {
      const pending = pendingAppearanceEmitRef.current;
      pendingAppearanceEmitRef.current = null;
      onUpdateAppearance(pending);
    }
  }, [onUpdateAppearance, room]);

  const handleSelectEmoteSafe = useCallback(
    (emoteId: AuraEmoteId) => {
      flushPendingAppearance();
      onSelectEmote?.(emoteId);
    },
    [flushPendingAppearance, onSelectEmote]
  );

  const handleStartGameSafe = useCallback(() => {
    flushPendingAppearance();
    onStartGame();
  }, [flushPendingAppearance, onStartGame]);

  const handleAppearanceChange = useCallback(
    (next: PlayerAppearance) => {
      lastLocalAppearanceEditRef.current = Date.now();
      setAppearance(next);
      try {
        const { auraEmote: _omitAuraEmote, ...persistable } = next;
        localStorage.setItem(APPEARANCE_STORAGE_KEY, JSON.stringify(persistable));
      } catch {
        // Ignore storage errors
      }
      if (room) {
        pendingAppearanceEmitRef.current = next;
        if (appearanceEmitTimerRef.current) {
          window.clearTimeout(appearanceEmitTimerRef.current);
        }
        appearanceEmitTimerRef.current = window.setTimeout(() => {
          appearanceEmitTimerRef.current = null;
          const latest = pendingAppearanceEmitRef.current;
          pendingAppearanceEmitRef.current = null;
          if (latest) {
            onUpdateAppearance(latest);
          }
        }, 120);
      }
    },
    [onUpdateAppearance, room]
  );

  const handleRandomizeAppearance = useCallback(() => {
    if (appearance.auraEmote && appearance.auraEmote !== 'none') {
      onSelectEmote?.('none');
    }
    const next = createRandomizedAppearance(appearance, previewMode);
    handleAppearanceChange(next);
  }, [appearance, handleAppearanceChange, onSelectEmote, previewMode]);

  const handleCopyCode = useCallback(async () => {
    if (!room) return;
    const ok = await copyTextToClipboard(room.roomCode);
    if (ok) {
      setCopiedCode(true);
      if (codeTimerRef.current) window.clearTimeout(codeTimerRef.current);
      codeTimerRef.current = window.setTimeout(() => setCopiedCode(false), 2000);
    }
  }, [room]);

  const handleCopyInviteLink = useCallback(async () => {
    if (!room) return;
    const shareOrigin = publicUrl || window.location.origin;
    const inviteUrl = `${shareOrigin}?room=${room.roomCode}`;
    const ok = await copyTextToClipboard(inviteUrl);
    if (ok) {
      setCopiedLink(true);
      if (linkTimerRef.current) window.clearTimeout(linkTimerRef.current);
      linkTimerRef.current = window.setTimeout(() => setCopiedLink(false), 2000);
    }
  }, [publicUrl, room]);

  const handleCopyPublicUrl = useCallback(async () => {
    if (!publicUrl) return;
    const ok = await copyTextToClipboard(publicUrl);
    if (ok) {
      setCopiedPublicUrl(true);
      if (publicUrlTimerRef.current) window.clearTimeout(publicUrlTimerRef.current);
      publicUrlTimerRef.current = window.setTimeout(
        () => setCopiedPublicUrl(false),
        2000
      );
    }
  }, [publicUrl]);

  const selectedCharacterLabel = useMemo(
    () => resolveSelectedCharacterLabel(appearance),
    [appearance]
  );

  const selectedCharacterAccent = useMemo(() => {
    const skinId = appearance.characterSkin ?? 'none';
    if (skinId !== 'none') {
      return (
        CHARACTER_SKIN_OPTIONS.find((item) => item.value === skinId)?.accentColor ??
        '#8b5cf6'
      );
    }
    return appearance.shirtColor || '#f59e0b';
  }, [appearance.characterSkin, appearance.shirtColor]);

  const selectedCharacterPortraitUrl = useMemo(
    () =>
      getCharacterPortraitUrl(
        appearance.characterSkin,
        appearance.characterForm
      ),
    [appearance.characterForm, appearance.characterSkin]
  );

  const homeTabs = useMemo<ReadonlyArray<MysticTabItem<HomeTabId>>>(
    () => [
      {
        id: 'rooms',
        label: 'Sảnh Phòng',
        icon: <Compass className="h-4 w-4" />,
        badge: publicRooms.length > 0 ? publicRooms.length : undefined,
      },
      {
        id: 'studio',
        label: 'Tủ Nhân Vật & Đặt Tên',
        icon: <Sparkles className="h-4 w-4" />,
      },
    ],
    [publicRooms.length]
  );

  const waitingTabs = useMemo<ReadonlyArray<MysticTabItem<WaitingTabId>>>(() => {
    const count = room?.players.length ?? 0;
    return [
      {
        id: 'members',
        label: 'Thành Viên & Mã Phòng',
        icon: <Users className="h-4 w-4" />,
        badge: `${count}/${MAX_PLAYERS}`,
      },
      {
        id: 'roles',
        label: 'Tùy Chỉnh Vai Trò',
        icon: <Sliders className="h-4 w-4" />,
      },
      {
        id: 'settings',
        label: 'Thời Gian & Luật Chơi',
        icon: <Settings className="h-4 w-4" />,
      },
    ];
  }, [room?.players.length]);

  const isHost = Boolean(room && myPlayerId && room.hostId === myPlayerId);
  const playerCount = room?.players.length ?? 0;
  const canStart = Boolean(
    room &&
      playerCount >= MIN_PLAYERS &&
      connected &&
      (room.settings.setupMode === 'AUTO' || room.setupSummary.isValidToStart)
  );
  const isStartingGame = isActionPending('startGame');
  const isUpdatingVisibility = isActionPending('updateVisibility');
  const isLeavingRoom = isActionPending('leaveRoom');

  return (
    <div className="relative h-full w-full overflow-x-hidden overflow-y-auto mystic-bg-eclipse text-[#f1f5f9]">
      <MysticAtmosphere variant={room ? 'waiting_room' : 'eclipse'} />

      <div className="relative z-10 mx-auto flex min-h-full w-full max-w-7xl flex-col px-3.5 py-4 sm:px-6 lg:px-8">
        <AnimatePresence mode="wait">
          {!room ? (
            <motion.div
              key="lobby-home-hub"
              initial={reducedMotion ? { opacity: 1 } : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reducedMotion ? 0.01 : 0.2 }}
              className="flex min-h-full flex-1 flex-col gap-5"
            >
              {/* Top Hero Header */}
              <header className="relative flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3 sm:px-5">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 -z-10 rounded-2xl mystic-glass-strong mystic-border-glow"
                />
                <div className="flex min-w-0 items-center gap-3">
                  <EclipseCrestIcon />
                  <div className="min-w-0">
                    <div className="relative inline-block max-w-full overflow-hidden">
                      <h1 className="font-mystic truncate bg-gradient-to-r from-amber-100 via-amber-300 to-violet-300 bg-clip-text text-xl font-extrabold tracking-wide text-transparent sm:text-2xl drop-shadow-[0_2px_10px_rgba(245,158,11,0.22)]">
                        MA SÓI 3D
                      </h1>
                      {!reducedMotion && (
                        <motion.span
                          aria-hidden="true"
                          initial={{ x: '-120%', opacity: 0 }}
                          animate={{ x: '220%', opacity: [0, 0.75, 0] }}
                          transition={{
                            duration: 2.8,
                            repeat: Infinity,
                            repeatDelay: 4.5,
                            ease: 'easeInOut',
                          }}
                          className="pointer-events-none absolute inset-y-0 left-0 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-amber-100/35 to-transparent"
                        />
                      )}
                    </div>
                    <p className="truncate text-xs text-[#cbd5e1]">
                      Nguyệt Thực Huyền Bí · 23 Vai Trò &amp; Voice Trực Tiếp
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {/* Compact Player Portrait Badge */}
                  <button
                    type="button"
                    onClick={() => setHomeTab('studio')}
                    title="Mở Tủ Nhân Vật & Đặt Tên"
                    className="min-h-[40px] max-w-full inline-flex items-center gap-2 rounded-full border border-violet-500/35 bg-[#0c0e1d]/90 pl-1.5 pr-3 py-1 text-xs transition hover:border-amber-400/55 hover:bg-[#13162b] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                  >
                    <span
                      className="relative h-7 w-7 shrink-0 overflow-hidden rounded-full border bg-[#060711]"
                      style={{
                        borderColor: `${selectedCharacterAccent}aa`,
                        boxShadow: `0 0 10px -2px ${selectedCharacterAccent}88`,
                      }}
                    >
                      <img
                        src={selectedCharacterPortraitUrl}
                        alt=""
                        aria-hidden="true"
                        className="h-full w-full object-cover object-top"
                      />
                    </span>
                    <span className="max-w-[105px] truncate font-semibold text-[#f1f5f9]">
                      {playerName.trim() || 'Chưa đặt tên'}
                    </span>
                    <span className="text-[#94a3b8]/50" aria-hidden="true">
                      ·
                    </span>
                    <span className="max-w-[115px] truncate text-[11px] font-medium text-amber-300">
                      {selectedCharacterLabel}
                    </span>
                  </button>

                  {/* Replay Anime Intro Cutscene CTA */}
                  <button
                    type="button"
                    data-testid="lobby-replay-intro-btn"
                    onClick={() => onReplayIntroCutscene?.()}
                    title="Xem lại đoạn phim mở đầu Huyết Nguyệt"
                    className="min-h-[40px] inline-flex items-center gap-1.5 rounded-full border border-amber-400/35 bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-200 transition hover:border-amber-300/65 hover:bg-amber-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                  >
                    <Film className="h-3.5 w-3.5 shrink-0 text-amber-300" aria-hidden="true" />
                    <span>Xem Intro</span>
                  </button>

                  {publicUrl && (
                    <button
                      type="button"
                      onClick={() => void handleCopyPublicUrl()}
                      title={publicUrl}
                      className="min-h-[40px] inline-flex items-center gap-1.5 rounded-full border border-violet-400/35 bg-violet-500/15 px-3 py-1.5 text-xs font-semibold text-violet-200 transition hover:border-violet-300/60 hover:bg-violet-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                    >
                      {copiedPublicUrl ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                          <span className="text-emerald-200">Đã chép link Online</span>
                        </>
                      ) : (
                        <>
                          <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span className="hidden sm:inline">Link Online</span>
                        </>
                      )}
                    </button>
                  )}

                  <MysticBadge
                    variant={connected ? 'emerald' : 'gold'}
                    size="md"
                    dot
                  >
                    {connected ? 'Đã kết nối' : 'Đang kết nối...'}
                  </MysticBadge>
                </div>
              </header>

              {/* Top-Level Navigation Tabs */}
              <div className="flex justify-center sm:justify-start">
                <MysticTabBar
                  tabs={homeTabs}
                  activeTab={homeTab}
                  onChange={setHomeTab}
                  ariaLabel="Điều hướng sảnh chính"
                  layoutId="lobby-home-tab-pill"
                  className="w-full sm:w-auto"
                />
              </div>

              {/* Active Tab Content */}
              <main className="min-w-0 flex-1 pb-4">
                <AnimatePresence mode="wait">
                  {homeTab === 'rooms' ? (
                    <motion.div
                      key="home-tab-rooms"
                      initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
                      transition={{
                        duration: reducedMotion ? 0.01 : 0.2,
                        ease: [0.16, 1, 0.3, 1],
                      }}
                    >
                      <PublicRoomsHub
                        playerName={playerName}
                        onPlayerNameChange={handleNameChange}
                        appearance={appearance}
                        connected={connected}
                        roomCodeInput={roomCodeInput}
                        onRoomCodeInputChange={setRoomCodeInput}
                        onJoinRoom={onJoinRoom}
                        onOpenCharacterStudio={() => setHomeTab('studio')}
                      />
                    </motion.div>
                  ) : (
                    <motion.div
                      key="home-tab-studio"
                      initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
                      transition={{
                        duration: reducedMotion ? 0.01 : 0.2,
                        ease: [0.16, 1, 0.3, 1],
                      }}
                    >
                      <CharacterStudio
                        playerName={playerName}
                        onPlayerNameChange={handleNameChange}
                        appearance={appearance}
                        onAppearanceChange={handleAppearanceChange}
                        previewMode={previewMode}
                        onChangePreviewMode={setPreviewMode}
                        onRandomize={handleRandomizeAppearance}
                        emoteMusicSnapshot={emoteMusicSnapshot}
                        onSelectEmote={handleSelectEmoteSafe}
                      />
                    </motion.div>
                  )}
                </AnimatePresence>
              </main>
            </motion.div>
          ) : (
            <motion.div
              key="lobby-waiting-room"
              initial={reducedMotion ? { opacity: 1 } : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reducedMotion ? 0.01 : 0.2 }}
              className="flex min-h-full flex-1 flex-col gap-5 pb-6"
            >
              {/* Pinned Top Header (glass backdrop isolated on child to preserve sticky + fixed popovers) */}
              <header className="sticky top-2 z-30 rounded-2xl px-3.5 py-3 sm:px-5">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 -z-10 rounded-2xl mystic-glass-strong mystic-border-glow"
                />
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                  {/* Room Identity & Code Cluster */}
                  <div className="flex min-w-0 flex-wrap items-center gap-2 sm:gap-3">
                    <EclipseCrestIcon />

                    <div className="min-w-0 flex-1 sm:flex-initial">
                      <div className="flex flex-wrap items-center gap-2">
                        <h1 className="font-mystic max-w-[200px] truncate text-base font-bold text-[#f1f5f9] sm:max-w-[260px] sm:text-lg">
                          {room.roomName}
                        </h1>

                        {isHost ? (
                          <button
                            type="button"
                            disabled={!connected || isUpdatingVisibility}
                            onClick={() =>
                              onUpdateVisibility(!room.isPublic, room.roomName)
                            }
                            title="Nhấn để chuyển đổi giữa Phòng Công Khai và Phòng Riêng Tư"
                            className={`inline-flex min-h-[30px] items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 disabled:opacity-55 ${
                              room.isPublic
                                ? 'border-emerald-400/45 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30'
                                : 'border-violet-400/45 bg-violet-500/20 text-violet-200 hover:bg-violet-500/30'
                            }`}
                          >
                            {room.isPublic ? (
                              <Globe className="h-3 w-3 shrink-0" aria-hidden="true" />
                            ) : (
                              <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
                            )}
                            <span>{room.isPublic ? 'Công Khai' : 'Riêng Tư'}</span>
                          </button>
                        ) : (
                          <MysticBadge
                            variant={room.isPublic ? 'emerald' : 'amethyst'}
                            size="sm"
                            icon={
                              room.isPublic ? (
                                <Globe className="h-3 w-3" />
                              ) : (
                                <Lock className="h-3 w-3" />
                              )
                            }
                          >
                            {room.isPublic ? 'Công Khai' : 'Riêng Tư'}
                          </MysticBadge>
                        )}
                      </div>
                    </div>

                    {/* #CODE Chip + Copy Actions */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      <div className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/40 bg-[#060711]/90 px-2.5 py-1">
                        <span className="font-mono-code text-sm font-extrabold tracking-[0.18em] text-amber-300">
                          #{room.roomCode}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => void handleCopyCode()}
                        title="Sao chép mã phòng"
                        className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border border-violet-500/30 bg-[#13162b] px-2.5 py-1.5 text-xs font-semibold text-[#f1f5f9] transition hover:border-amber-400/50 hover:text-amber-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                      >
                        {copiedCode ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                            <span className="text-emerald-200">Đã chép</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                            <span className="hidden sm:inline">Sao chép mã</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleCopyInviteLink()}
                        title={
                          publicUrl
                            ? `${publicUrl}?room=${room.roomCode}`
                            : `${window.location.origin}?room=${room.roomCode}`
                        }
                        className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border border-violet-400/35 bg-violet-500/15 px-2.5 py-1.5 text-xs font-semibold text-violet-100 transition hover:border-violet-300/60 hover:bg-violet-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                      >
                        {copiedLink ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                            <span className="text-emerald-200">Đã chép link</span>
                          </>
                        ) : (
                          <>
                            <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span className="hidden sm:inline">Sao chép link mời</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Right Controls Cluster */}
                  <div className="flex flex-wrap items-center justify-between gap-2 lg:justify-end">
                    {!connected && (
                      <MysticBadge variant="gold" size="sm" dot>
                        Đang kết nối lại...
                      </MysticBadge>
                    )}

                    <div className="flex flex-wrap items-center gap-2">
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

                      <MysticButton
                        variant="secondary"
                        size="sm"
                        onClick={() => setStudioOpen(true)}
                        icon={<User className="h-3.5 w-3.5 text-violet-300" />}
                      >
                        Tủ Nhân Vật
                      </MysticButton>

                      <MysticButton
                        variant="danger"
                        size="sm"
                        loading={isLeavingRoom}
                        onClick={() => setLeaveConfirmOpen(true)}
                        icon={<LogOut className="h-3.5 w-3.5" />}
                      >
                        Rời Phòng
                      </MysticButton>
                    </div>

                    {isHost ? (
                      <div className="flex flex-col items-stretch sm:items-end gap-1">
                        <MysticButton
                          variant="primary"
                          size="sm"
                          loading={isStartingGame}
                          disabled={!canStart || isStartingGame}
                          onClick={handleStartGameSafe}
                          icon={<Play className="h-3.5 w-3.5 fill-current" />}
                        >
                          Bắt Đầu Trận
                        </MysticButton>
                        {playerCount < MIN_PLAYERS ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-300">
                            <AlertCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
                            Cần tối thiểu {MIN_PLAYERS} người ({playerCount}/{MIN_PLAYERS})
                          </span>
                        ) : !canStart ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-rose-300">
                            <AlertCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
                            Kiểm tra lại vai trò
                          </span>
                        ) : null}
                      </div>
                    ) : (
                      <MysticBadge variant="amethyst" size="md" dot>
                        {playerCount < MIN_PLAYERS
                          ? `Chờ thêm người (${playerCount}/${MIN_PLAYERS}+)`
                          : 'Chờ chủ phòng bắt đầu'}
                      </MysticBadge>
                    )}
                  </div>
                </div>
              </header>

              {/* 3 Clean Waiting Room Tabs */}
              <div className="flex justify-center sm:justify-start">
                <MysticTabBar
                  tabs={waitingTabs}
                  activeTab={waitingTab}
                  onChange={setWaitingTab}
                  ariaLabel="Khu vực phòng chờ"
                  layoutId="lobby-waiting-tab-pill"
                  className="w-full sm:w-auto"
                />
              </div>

              {/* Active Tab Content */}
              <main className="min-w-0 flex-1">
                <AnimatePresence mode="wait">
                  {waitingTab === 'members' && (
                    <motion.div
                      key="waiting-tab-members"
                      initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
                      transition={{
                        duration: reducedMotion ? 0.01 : 0.2,
                        ease: [0.16, 1, 0.3, 1],
                      }}
                    >
                      <WaitingRoomMembers
                        room={room}
                        myPlayerId={myPlayerId}
                        isHost={isHost}
                        connected={connected}
                        voiceSnapshot={voiceSnapshot}
                        publicUrl={publicUrl}
                        copiedCode={copiedCode}
                        copiedLink={copiedLink}
                        onCopyCode={() => void handleCopyCode()}
                        onCopyInviteLink={() => void handleCopyInviteLink()}
                        onAddBot={onAddBot}
                        onRemoveBot={onRemoveBot}
                      />
                    </motion.div>
                  )}

                  {waitingTab === 'roles' && (
                    <motion.div
                      key="waiting-tab-roles"
                      initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
                      transition={{
                        duration: reducedMotion ? 0.01 : 0.2,
                        ease: [0.16, 1, 0.3, 1],
                      }}
                    >
                      <LobbyRoleSetup
                        settings={room.settings}
                        setupSummary={room.setupSummary}
                        playerCount={playerCount}
                        isHost={isHost}
                        onUpdateSettings={onUpdateSettings}
                        onApplyPreset={onApplyPreset}
                        onRerollRoles={onRerollRoles}
                        onAutoFillHybrid={onAutoFillHybrid}
                        onImportConfig={onImportConfig}
                      />
                    </motion.div>
                  )}

                  {waitingTab === 'settings' && (
                    <motion.div
                      key="waiting-tab-settings"
                      initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
                      transition={{
                        duration: reducedMotion ? 0.01 : 0.2,
                        ease: [0.16, 1, 0.3, 1],
                      }}
                    >
                      <RoomSettingsPanel
                        room={room}
                        isHost={isHost}
                        onUpdateSettings={onUpdateSettings}
                      />
                    </motion.div>
                  )}
                </AnimatePresence>
              </main>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Character Studio Slide-Over Drawer (change character/pose/emote without leaving room) */}
      {room && (
        <>
          <MysticDrawer
            open={studioOpen}
            onClose={() => setStudioOpen(false)}
            side="right"
            title="Tủ Nhân Vật"
            subtitle="Cập nhật nhân vật 3D, Aura Pose & Emote trực tiếp trong phòng"
            icon={<Sparkles className="h-4 w-4" />}
            className="sm:max-w-[520px]"
            footer={
              <div className="flex items-center justify-between gap-3">
                <span className="truncate text-xs text-[#94a3b8]">
                  Thay đổi ngoại hình được đồng bộ ngay cho cả phòng.
                </span>
                <MysticButton
                  variant="primary"
                  size="sm"
                  onClick={() => setStudioOpen(false)}
                >
                  Xong
                </MysticButton>
              </div>
            }
          >
            <CharacterStudio
              compact
              inRoom
              roomPlayerName={myPlayer?.name}
              playerName={playerName}
              onPlayerNameChange={handleNameChange}
              appearance={appearance}
              onAppearanceChange={handleAppearanceChange}
              previewMode={previewMode}
              onChangePreviewMode={setPreviewMode}
              onRandomize={handleRandomizeAppearance}
              emoteMusicSnapshot={emoteMusicSnapshot}
              onSelectEmote={handleSelectEmoteSafe}
            />
          </MysticDrawer>

          {/* Confirm Leave Room Modal */}
          <MysticConfirmModal
            open={leaveConfirmOpen}
            onClose={() => setLeaveConfirmOpen(false)}
            onConfirm={() => {
              setLeaveConfirmOpen(false);
              onLeaveRoom();
            }}
            variant="danger"
            title="Rời khỏi phòng chờ?"
            description={
              <span>
                Bạn sắp rời khỏi phòng{' '}
                <strong className="text-amber-300">{room.roomName}</strong> (
                <span className="font-mono-code">#{room.roomCode}</span>). Nếu bạn là chủ
                phòng, quyền chủ phòng sẽ được chuyển cho người chơi khác.
              </span>
            }
            confirmLabel="Rời Phòng"
            cancelLabel="Ở lại"
            loading={isLeavingRoom}
          />
        </>
      )}
    </div>
  );
};

export default LobbyScreen;
