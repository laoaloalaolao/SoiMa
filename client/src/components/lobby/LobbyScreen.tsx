import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Check,
  Compass,
  Copy,
  Film,
  Globe,
  KeyRound,
  Link2,
  Lock,
  LogOut,
  Maximize2,
  Minimize2,
  Moon,
  Play,
  Plus,
  Settings,
  Sliders,
  Sparkles,
  Sun,
  User,
  Users,
  Zap,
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
import { InteractiveRoleCardDeck } from './InteractiveRoleCardDeck';
import { VoiceAudioControls } from '../audio/VoiceAudioControls';
import {
  GameBadge,
  GameButton,
  GameDrawer,
  GameInput,
  GameModal,
  GamePanel,
  GameTabs,
  type GameTabItem,
} from '../ui';
import { useGameApp } from '../../stores/gameAppContext';
import { useUiPreferences } from '../../stores/uiPreferences';
import { getUiStrings } from '../../config/uiI18n';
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
  onCreateRoom?: (name: string, appearance: PlayerAppearance) => void;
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

type WaitingTabId = 'members' | 'roles' | 'settings';

const GOLD_DUST_MOTES = [
  { left: '14%', top: '74%', size: 4, delay: '0s', dur: '5.2s' },
  { left: '32%', top: '82%', size: 3, delay: '1.1s', dur: '6.1s' },
  { left: '54%', top: '70%', size: 5, delay: '0.5s', dur: '5.8s' },
  { left: '72%', top: '86%', size: 3, delay: '2.0s', dur: '5.4s' },
  { left: '84%', top: '76%', size: 4, delay: '1.6s', dur: '6.4s' },
] as const;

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

const GoldWolfCrest: React.FC<{ size?: number }> = React.memo(function GoldWolfCrest({
  size = 36,
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect
        x="2"
        y="2"
        width="36"
        height="36"
        rx="8"
        fill="#FCE8A6"
        stroke="#241C14"
        strokeWidth="2.5"
      />
      <rect
        x="5"
        y="5"
        width="30"
        height="30"
        rx="5"
        fill="#E5B33A"
        stroke="#8F5E08"
        strokeWidth="1"
      />
      <path
        d="M25.5 11.5A10.5 10.5 0 1 0 30.5 27a8.5 8.5 0 1 1-5-15.5Z"
        fill="#241C14"
      />
      <polygon points="27,13 29,16 27,19 25,16" fill="#C93B2B" />
    </svg>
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
    onCreateRoomWithOptions,
    onUpdateVisibility,
    isActionPending,
    onReplayIntroCutscene,
    openSettings,
    openCodex,
    isMobileTouch,
    isMobileLandscape,
    isFullscreen,
    onToggleFullscreen,
  } = useGameApp() as ReturnType<typeof useGameApp> & {
    isMobileTouch?: boolean;
    isMobileLandscape?: boolean;
    isFullscreen?: boolean;
    canFullscreen?: boolean;
    onToggleFullscreen?: () => void;
  };
  const {
    resolvedTheme,
    reducedEffects,
    language,
    toggleLightDark,
    toggleReducedEffects,
    toggleLanguage,
  } = useUiPreferences();
  const t = getUiStrings(language);

  const [playerName, setPlayerName] = useState<string>(getSavedName);
  const [appearance, setAppearance] = useState<PlayerAppearance>(getDefaultAppearance);
  const [previewMode, setPreviewMode] = useState<'human' | 'wolf'>('human');
  const [roomCodeInput, setRoomCodeInput] = useState<string>(() =>
    (initialRoomCode || '').toUpperCase().slice(0, 5)
  );
  const [waitingTab, setWaitingTab] = useState<WaitingTabId>('members');

  // Main Menu Modals
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [roomsModalOpen, setRoomsModalOpen] = useState(() => Boolean(initialRoomCode));
  const [roomsModalFocusCode, setRoomsModalFocusCode] = useState(() => Boolean(initialRoomCode));
  const [studioModalOpen, setStudioModalOpen] = useState(false);

  // Create Room Form State
  const [createRoomName, setCreateRoomName] = useState('');
  const [createIsPublic, setCreateIsPublic] = useState(true);
  const [createNameError, setCreateNameError] = useState<string | null>(null);

  // Waiting Room Drawer & Leave Confirm
  const [studioDrawerOpen, setStudioDrawerOpen] = useState(false);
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
      setRoomsModalFocusCode(true);
      setRoomsModalOpen(true);
    }
  }, [initialRoomCode]);

  // Close Main Menu modals upon entering a room
  useEffect(() => {
    if (room) {
      setCreateModalOpen(false);
      setRoomsModalOpen(false);
      setStudioModalOpen(false);
    }
  }, [room]);

  // Poll public tunnel URL when running locally
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const isLocalHost =
      window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1';
    if (!isLocalHost) return;

    let cancelled = false;
    let attempts = 0;
    let pollTimerId: number | null = null;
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
        // Ignore transient fetch errors
      }
      if (!cancelled && attempts < 20) {
        pollTimerId = window.setTimeout(() => {
          void pollPublicUrl();
        }, 2000);
      }
    };
    void pollPublicUrl();
    return () => {
      cancelled = true;
      if (pollTimerId !== null) {
        window.clearTimeout(pollTimerId);
      }
    };
  }, []);

  useEffect(() => {
    return () => {
      if (codeTimerRef.current) window.clearTimeout(codeTimerRef.current);
      if (linkTimerRef.current) window.clearTimeout(linkTimerRef.current);
      if (publicUrlTimerRef.current) window.clearTimeout(publicUrlTimerRef.current);
      if (appearanceEmitTimerRef.current) window.clearTimeout(appearanceEmitTimerRef.current);
    };
  }, []);

  const myPlayer = useMemo(
    () => (room && myPlayerId ? room.players.find((p) => p.id === myPlayerId) ?? null : null),
    [room, myPlayerId]
  );

  useEffect(() => {
    if (hadRoomRef.current && !room) {
      setStudioDrawerOpen(false);
      setLeaveConfirmOpen(false);
      setWaitingTab('members');
      setAppearance((prev) =>
        prev.auraEmote && prev.auraEmote !== 'none' ? { ...prev, auraEmote: 'none' } : prev
      );
    }
    hadRoomRef.current = Boolean(room);
  }, [room]);

  useEffect(() => {
    if (!myPlayer?.appearance) return;
    const hasPendingLocalEmit = pendingAppearanceEmitRef.current !== null;
    const recentlyEditedLocally = Date.now() - lastLocalAppearanceEditRef.current < 1200;

    setAppearance((prev) => {
      const serverSkin = myPlayer.appearance.characterSkin ?? prev.characterSkin ?? 'none';
      const serverModel = myPlayer.appearance.characterModel ?? prev.characterModel ?? 'classic';
      const serverForm = myPlayer.appearance.characterForm;
      const serverAccessory = myPlayer.appearance.accessory ?? prev.accessory ?? 'none';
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
        (myPlayer.appearance.shirtColor && myPlayer.appearance.shirtColor !== prev.shirtColor) ||
        (myPlayer.appearance.skinColor && myPlayer.appearance.skinColor !== prev.skinColor) ||
        (myPlayer.appearance.hatColor && myPlayer.appearance.hatColor !== prev.hatColor);

      if ((hasPendingLocalEmit || recentlyEditedLocally) && differsFromLocal) {
        return prev;
      }

      return {
        shirtColor: myPlayer.appearance.shirtColor || prev.shirtColor,
        hatStyle: serverHat,
        hatColor: myPlayer.appearance.hatColor || prev.hatColor,
        characterModel: serverModel,
        wolfStyle: serverWolf,
        skinColor: myPlayer.appearance.skinColor ?? prev.skinColor ?? (SKIN_COLORS[1] ?? '#f5cba7'),
        accessory: serverAccessory,
        characterSkin: serverSkin,
        characterForm: serverForm,
        auraPose: serverPose,
        auraEmote: myPlayer.appearance.auraEmote ?? 'none',
      };
    });
  }, [myPlayer?.appearance]);

  const handleNameChange = useCallback((value: string) => {
    const trimmedLength = value.slice(0, 18);
    setPlayerName(trimmedLength);
    setCreateNameError(null);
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
        if (appearanceEmitTimerRef.current) window.clearTimeout(appearanceEmitTimerRef.current);
        appearanceEmitTimerRef.current = window.setTimeout(() => {
          appearanceEmitTimerRef.current = null;
          const latest = pendingAppearanceEmitRef.current;
          pendingAppearanceEmitRef.current = null;
          if (latest) onUpdateAppearance(latest);
        }, 120);
      }
    },
    [onUpdateAppearance, room]
  );

  const handleRandomizeAppearance = useCallback(() => {
    if (appearance.auraEmote && appearance.auraEmote !== 'none') {
      onSelectEmote?.('none');
    }
    handleAppearanceChange(createRandomizedAppearance(appearance, previewMode));
  }, [appearance, handleAppearanceChange, onSelectEmote, previewMode]);

  const handleCopyCode = useCallback(async () => {
    if (!room) return;
    if (await copyTextToClipboard(room.roomCode)) {
      setCopiedCode(true);
      if (codeTimerRef.current) window.clearTimeout(codeTimerRef.current);
      codeTimerRef.current = window.setTimeout(() => setCopiedCode(false), 2000);
    }
  }, [room]);

  const handleCopyInviteLink = useCallback(async () => {
    if (!room) return;
    const shareOrigin = publicUrl || window.location.origin;
    if (await copyTextToClipboard(`${shareOrigin}?room=${room.roomCode}`)) {
      setCopiedLink(true);
      if (linkTimerRef.current) window.clearTimeout(linkTimerRef.current);
      linkTimerRef.current = window.setTimeout(() => setCopiedLink(false), 2000);
    }
  }, [publicUrl, room]);

  const handleCopyPublicUrl = useCallback(async () => {
    if (!publicUrl) return;
    if (await copyTextToClipboard(publicUrl)) {
      setCopiedPublicUrl(true);
      if (publicUrlTimerRef.current) window.clearTimeout(publicUrlTimerRef.current);
      publicUrlTimerRef.current = window.setTimeout(() => setCopiedPublicUrl(false), 2000);
    }
  }, [publicUrl]);

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!connected || isActionPending('createRoom')) return;
    const cleaned = playerName.trim();
    if (!cleaned) {
      setCreateNameError('Nhập tên hiển thị.');
      return;
    }
    const trimmedRoom = createRoomName.trim();
    onCreateRoomWithOptions(cleaned, appearance, {
      isPublic: createIsPublic,
      ...(trimmedRoom ? { roomName: trimmedRoom } : {}),
    });
  };

  const selectedCharacterLabel = useMemo(
    () => resolveSelectedCharacterLabel(appearance),
    [appearance]
  );
  const selectedCharacterAccent = useMemo(() => {
    const skinId = appearance.characterSkin ?? 'none';
    if (skinId !== 'none') {
      return CHARACTER_SKIN_OPTIONS.find((item) => item.value === skinId)?.accentColor ?? '#E5B33A';
    }
    return appearance.shirtColor || '#E5B33A';
  }, [appearance.characterSkin, appearance.shirtColor]);

  const selectedCharacterPortraitUrl = useMemo(
    () => getCharacterPortraitUrl(appearance.characterSkin, appearance.characterForm),
    [appearance.characterForm, appearance.characterSkin]
  );

  const waitingTabs = useMemo<ReadonlyArray<GameTabItem<WaitingTabId>>>(() => {
    const count = room?.players.length ?? 0;
    return [
      { id: 'members', label: t.members, icon: <Users className="h-3.5 w-3.5" />, badge: `${count}/${MAX_PLAYERS}` },
      { id: 'roles', label: t.roles, icon: <Sliders className="h-3.5 w-3.5" /> },
      { id: 'settings', label: t.roomRules, icon: <Settings className="h-3.5 w-3.5" /> },
    ];
  }, [room?.players.length, t.members, t.roles, t.roomRules]);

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
  const isCreating = isActionPending('createRoom');

  const fullscreenLabel = isFullscreen
    ? language === 'en'
      ? 'Exit Fullscreen'
      : 'Thoát toàn màn hình'
    : language === 'en'
      ? 'Fullscreen'
      : 'Toàn màn hình';

  const fullscreenToggleBtn = isMobileTouch ? (
    <GameButton
      variant={isFullscreen ? 'gold' : 'lacquer'}
      size="xs"
      data-testid="lobby-fullscreen-toggle-btn"
      aria-pressed={Boolean(isFullscreen)}
      aria-label={fullscreenLabel}
      title={fullscreenLabel}
      onClick={() => onToggleFullscreen?.()}
      className={
        isMobileLandscape
          ? 'h-8 w-8 px-0 shrink-0'
          : 'h-9 w-9 sm:h-8 sm:w-8 px-0 shrink-0'
      }
    >
      {isFullscreen ? (
        <Minimize2 className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
      ) : (
        <Maximize2 className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
      )}
    </GameButton>
  ) : null;

  // ============================================================================
  // STATE A: FULL-SCREEN MAIN MENU (Warm Lacquer Stage + Diorama + Left Rail)
  // ============================================================================
  if (!room) {
    const headerIconBtnClass = isMobileLandscape
      ? 'h-8 w-8 px-0 shrink-0'
      : 'h-9 w-9 sm:h-8 sm:w-8 px-0 shrink-0';

    return (
      <div
        style={{ height: 'var(--app-height, 100dvh)' }}
        className="relative h-dvh w-full max-w-[100vw] overflow-hidden overflow-x-hidden bg-[var(--bg-lacquer-deep)] text-[var(--text-on-stage)] flex flex-col px-safe pt-safe pb-safe"
      >
        {/* Subtle Warm Lacquer Vignette */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 75% 65% at 72% 45%, rgba(229, 179, 58, 0.14), transparent 64%), radial-gradient(ellipse 50% 45% at 15% 85%, rgba(201, 59, 43, 0.1), transparent 60%)',
          }}
        />

        {/* Ambient Diagonal Sunlight Rays & Gold Dust Motes (auto-disabled in Lite Mode) */}
        {!reducedEffects && (
          <div aria-hidden="true" className="menu-ambient-fx pointer-events-none absolute inset-0 overflow-hidden">
            <div
              className="absolute -top-24 right-[18%] h-[135%] w-40 rotate-[18deg] opacity-[0.07]"
              style={{
                background: 'linear-gradient(180deg, #FCE8A6 0%, transparent 78%)',
              }}
            />
            {GOLD_DUST_MOTES.map((mote, i) => (
              <span
                key={i}
                style={{
                  left: mote.left,
                  top: mote.top,
                  width: `${mote.size}px`,
                  height: `${mote.size}px`,
                  animationDelay: mote.delay,
                  animationDuration: mote.dur,
                }}
                className="absolute rotate-45 bg-[#FCE8A6] animate-dust-float"
              />
            ))}
          </div>
        )}

        {/* Top-Right Command Dock */}
        <div
          className={`relative z-20 flex items-center justify-end min-w-0 shrink-0 ${
            isMobileLandscape ? 'px-0.5 pt-0.5' : 'px-0.5 pt-1 sm:px-4 sm:pt-2'
          }`}
        >
          <GamePanel
            variant="elevated"
            noPadding
            className={`max-w-full min-w-0 flex flex-wrap items-center justify-end ${
              isMobileLandscape ? 'px-2 py-1 gap-1' : 'px-2 py-1.5 gap-1.5'
            }`}
          >
            <GameButton
              variant="lacquer"
              size="xs"
              onClick={toggleLightDark}
              title={resolvedTheme === 'dark' ? t.themeLight : t.themeDark}
              aria-label={t.themeLabel}
              className={headerIconBtnClass}
            >
              {resolvedTheme === 'dark' ? (
                <Sun className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
              ) : (
                <Moon className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
              )}
            </GameButton>

            <GameButton
              variant={reducedEffects ? 'jade' : 'lacquer'}
              size="xs"
              onClick={toggleReducedEffects}
              title={t.liteMode}
              aria-label={t.liteMode}
              className={headerIconBtnClass}
            >
              <Zap className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
            </GameButton>

            <GameButton
              variant="lacquer"
              size="xs"
              onClick={toggleLanguage}
              title={t.languageLabel}
              className={`font-mono-code font-extrabold shrink-0 ${
                isMobileLandscape ? 'min-h-[32px] px-2' : 'min-h-[36px] sm:min-h-[32px] px-2.5'
              }`}
            >
              {language.toUpperCase()}
            </GameButton>

            <GameButton
              variant="lacquer"
              size="xs"
              data-testid="lobby-replay-intro-btn"
              onClick={() => onReplayIntroCutscene?.()}
              title={t.replayIntro}
              aria-label={t.replayIntro}
              className={headerIconBtnClass}
            >
              <Film className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
            </GameButton>

            {fullscreenToggleBtn}

            {publicUrl && (
              <GameButton
                variant="lacquer"
                size="xs"
                onClick={() => void handleCopyPublicUrl()}
                title={publicUrl}
                className={isMobileLandscape ? 'min-h-[32px]' : 'min-h-[36px] sm:min-h-[32px]'}
                icon={copiedPublicUrl ? <Check className="h-3.5 w-3.5" /> : <Link2 className="h-3.5 w-3.5" />}
              >
                {copiedPublicUrl ? t.copied : t.onlineLink}
              </GameButton>
            )}

            <GameBadge variant={connected ? 'jade' : 'gold'} size="xs" pulse className="shrink-0">
              {connected ? t.connected : t.connecting}
            </GameBadge>

            {/* Vertical Ink Divider */}
            <span
              aria-hidden="true"
              className="hidden sm:inline-block mx-0.5 h-5 w-[2px] bg-[#241C14]/30 dark:bg-[#5A4A35]"
            />

            {/* Player Profile Button */}
            <button
              type="button"
              onClick={() => setStudioModalOpen(true)}
              title={t.characterStudio}
              className={`inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-[7px] border-2 border-[#241C14] dark:border-[#5A4A35] bg-[#FFF5D6] dark:bg-[#282114] pl-1 pr-2.5 text-xs font-extrabold text-[#241C14] dark:text-[#F4EDE0] shadow-paper-badge paper-press-mini ${
                isMobileLandscape ? 'min-h-[32px]' : 'min-h-[36px] sm:min-h-[32px]'
              }`}
            >
              <span className="h-6 w-6 shrink-0 overflow-hidden rounded-[5px] border border-[#241C14] bg-[#1C1712]">
                <img
                  src={selectedCharacterPortraitUrl}
                  alt=""
                  aria-hidden="true"
                  className="h-full w-full object-cover object-[50%_20%]"
                />
              </span>
              <span className="max-w-[84px] sm:max-w-[110px] truncate">
                {playerName.trim() || t.unnamed}
              </span>
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 shrink-0 rotate-45 border border-[#241C14]"
                style={{ backgroundColor: selectedCharacterAccent }}
              />
            </button>
          </GamePanel>
        </div>

        {/* Main 2-Zone Stage: Left Command Rail + Right/Center Interactive Role Card Cover */}
        <div className="relative z-10 flex-1 min-h-0 min-w-0 overflow-y-auto overflow-x-hidden overscroll-contain custom-scrollbar">
          <div
            className={`mx-auto flex min-h-full w-full max-w-7xl min-w-0 ${
              isMobileLandscape
                ? 'flex-row items-start justify-center gap-3 px-0.5 pb-2 pt-1'
                : 'flex-col lg:flex-row items-center justify-start lg:justify-center gap-4 sm:gap-6 px-0.5 pb-4 pt-1.5 sm:px-6'
            }`}
          >
            {/* Left Command Rail */}
            <section
              className={
                isMobileLandscape
                  ? 'w-[45%] max-w-[340px] min-w-[244px] flex flex-col gap-2 shrink-0'
                  : 'w-full max-w-[440px] min-w-0 flex flex-col gap-3.5 sm:gap-4 shrink-0'
              }
            >
              {/* Title Lockup */}
              <div className={`${isMobileLandscape ? 'space-y-1' : 'space-y-2'} min-w-0 animate-ui-pop-in`}>
                <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                  <GoldWolfCrest size={isMobileLandscape ? 30 : 40} />
                  <div className="min-w-0 flex-1">
                    <h1
                      className={`gold-foil-emboss leading-none tracking-tight truncate ${
                        isMobileLandscape
                          ? 'text-2xl sm:text-3xl'
                          : 'text-3xl min-[390px]:text-4xl sm:text-5xl'
                      }`}
                    >
                      {t.gameTitle}
                    </h1>
                  </div>
                </div>

                {/* 2-Stroke SVG Ornate Rule */}
                <svg
                  viewBox="0 0 360 12"
                  fill="none"
                  aria-hidden="true"
                  className={`w-full max-w-[320px] ${isMobileLandscape ? 'h-2' : 'h-3'}`}
                >
                  <line x1="0" y1="4" x2="360" y2="4" stroke="#E5B33A" strokeWidth="2.5" />
                  <line x1="0" y1="9" x2="240" y2="9" stroke="#D4A548" strokeOpacity="0.6" strokeWidth="1.2" />
                  <polygon points="10,0 14,4 10,8 6,4" fill="#FCE8A6" stroke="#241C14" strokeWidth="1" />
                </svg>

                <p className="font-mono-code text-[11px] sm:text-xs font-bold text-[#F7DA7E]/90 leading-snug">
                  {t.gameTagline}
                </p>
              </div>

              {/* Staggered Action Stack (60ms stagger) */}
              <div className={`flex flex-col min-w-0 ${isMobileLandscape ? 'gap-1.5' : 'gap-2.5'}`}>
                <div className="animate-ui-pop-in" style={{ animationDelay: '60ms' }}>
                  <GameButton
                    variant="gold"
                    size={isMobileLandscape ? 'md' : 'xl'}
                    fullWidth
                    disabled={!connected}
                    onClick={() => setCreateModalOpen(true)}
                    icon={<Plus className="h-4 w-4 stroke-[2.6]" />}
                    className="min-w-0"
                  >
                    {t.createRoom}
                  </GameButton>
                </div>

                <div className="animate-ui-pop-in" style={{ animationDelay: '120ms' }}>
                  <GameButton
                    variant="jade"
                    size={isMobileLandscape ? 'md' : 'lg'}
                    fullWidth
                    disabled={!connected}
                    onClick={() => {
                      setRoomsModalFocusCode(false);
                      setRoomsModalOpen(true);
                    }}
                    icon={<Compass className="h-4 w-4" />}
                    badge={publicRooms.length}
                    className="min-w-0"
                  >
                    {t.publicRooms}
                  </GameButton>
                </div>

                <div
                  className={`grid grid-cols-2 animate-ui-pop-in min-w-0 ${
                    isMobileLandscape ? 'gap-1.5' : 'gap-2 sm:gap-2.5'
                  }`}
                  style={{ animationDelay: '180ms' }}
                >
                  <GameButton
                    variant="lacquer"
                    size={isMobileLandscape ? 'sm' : 'md'}
                    fullWidth
                    onClick={() => setStudioModalOpen(true)}
                    icon={<Sparkles className="h-4 w-4" />}
                    className={
                      isMobileLandscape
                        ? 'min-w-0 min-h-[38px] px-2 text-xs gap-1.5'
                        : 'min-w-0 min-h-[46px] px-2.5 sm:px-4 text-xs sm:text-sm gap-1.5 sm:gap-2'
                    }
                  >
                    {t.characterStudio}
                  </GameButton>

                  <GameButton
                    variant="lacquer"
                    size={isMobileLandscape ? 'sm' : 'md'}
                    fullWidth
                    disabled={!connected}
                    onClick={() => {
                      setRoomsModalFocusCode(true);
                      setRoomsModalOpen(true);
                    }}
                    icon={<KeyRound className="h-4 w-4" />}
                    className={
                      isMobileLandscape
                        ? 'min-w-0 min-h-[38px] px-2 text-xs gap-1.5'
                        : 'min-w-0 min-h-[46px] px-2.5 sm:px-4 text-xs sm:text-sm gap-1.5 sm:gap-2'
                    }
                  >
                    {t.joinByCode}
                  </GameButton>
                </div>

                <div
                  className={`grid grid-cols-2 animate-ui-pop-in min-w-0 ${
                    isMobileLandscape ? 'gap-1.5' : 'gap-2 sm:gap-2.5'
                  }`}
                  style={{ animationDelay: '240ms' }}
                >
                  <GameButton
                    variant="lacquer"
                    size={isMobileLandscape ? 'sm' : 'md'}
                    fullWidth
                    onClick={() => openCodex()}
                    icon={<BookOpen className="h-4 w-4" />}
                    className={
                      isMobileLandscape
                        ? 'min-w-0 min-h-[36px] px-2 text-xs gap-1.5'
                        : 'min-w-0 min-h-[42px] px-2.5 sm:px-3.5 text-xs sm:text-sm gap-1.5 sm:gap-2'
                    }
                  >
                    {t.codex}
                  </GameButton>

                  <GameButton
                    variant="lacquer"
                    size={isMobileLandscape ? 'sm' : 'md'}
                    fullWidth
                    onClick={() => openSettings()}
                    icon={<Settings className="h-4 w-4" />}
                    className={
                      isMobileLandscape
                        ? 'min-w-0 min-h-[36px] px-2 text-xs gap-1.5'
                        : 'min-w-0 min-h-[42px] px-2.5 sm:px-3.5 text-xs sm:text-sm gap-1.5 sm:gap-2'
                    }
                  >
                    {t.settings}
                  </GameButton>
                </div>
              </div>
            </section>

            {/* Center-Right Interactive Paper-Craft Role Card Deck (Zero AI Cover) */}
            <div className="w-full flex-1 min-w-0 flex items-center justify-center">
              <InteractiveRoleCardDeck
                variant="hero"
                playerName={playerName.trim() || t.unnamed}
                characterLabel={selectedCharacterLabel}
                characterPortraitUrl={selectedCharacterPortraitUrl}
                onOpenStudio={() => setStudioModalOpen(true)}
                onOpenCodex={openCodex}
              />
            </div>
          </div>
        </div>

        {/* Create Room Modal */}
        <GameModal
          open={createModalOpen}
          onClose={() => setCreateModalOpen(false)}
          title={t.createRoom}
          icon={<Plus className="h-4 w-4" />}
          tone="gold"
          size="md"
        >
          <form onSubmit={handleCreateSubmit} className="space-y-3">
            <GameInput
              label="Tên hiển thị"
              maxLength={18}
              value={playerName}
              onChange={(e) => handleNameChange(e.target.value)}
              placeholder="VD: Thợ Săn Đêm"
              icon={<User className="h-4 w-4" />}
              error={createNameError}
            />

            <GameInput
              label="Tên phòng"
              maxLength={40}
              value={createRoomName}
              onChange={(e) => setCreateRoomName(e.target.value)}
              placeholder={`Phòng của ${playerName.trim() || 'Bạn'}`}
              rightSlot={
                <span className="font-mono-code text-[11px] tabular-nums text-[#786753] dark:text-[#988B77]">
                  {createRoomName.length}/40
                </span>
              }
            />

            <div className="grid grid-cols-2 gap-2">
              <GameButton
                variant={createIsPublic ? 'jade' : 'lacquer'}
                size="sm"
                onClick={() => setCreateIsPublic(true)}
                icon={<Globe className="h-3.5 w-3.5" />}
                className="min-h-[42px] min-w-0 px-2"
              >
                {t.publicMode}
              </GameButton>
              <GameButton
                variant={!createIsPublic ? 'gold' : 'lacquer'}
                size="sm"
                onClick={() => setCreateIsPublic(false)}
                icon={<Lock className="h-3.5 w-3.5" />}
                className="min-h-[42px] min-w-0 px-2"
              >
                {t.privateMode}
              </GameButton>
            </div>

            <GameButton
              type="submit"
              variant="gold"
              size="lg"
              fullWidth
              loading={isCreating}
              disabled={!connected || isCreating}
              icon={<Play className="h-4 w-4 fill-current" />}
            >
              {t.createRoom}
            </GameButton>
          </form>
        </GameModal>

        {/* Public Rooms & Join By Code Modal */}
        <GameModal
          open={roomsModalOpen}
          onClose={() => setRoomsModalOpen(false)}
          title={roomsModalFocusCode ? t.joinByCode : t.publicRooms}
          icon={<Compass className="h-4 w-4" />}
          tone="jade"
          size="xl"
        >
          <PublicRoomsHub
            playerName={playerName}
            onPlayerNameChange={handleNameChange}
            appearance={appearance}
            connected={connected}
            roomCodeInput={roomCodeInput}
            onRoomCodeInputChange={setRoomCodeInput}
            onJoinRoom={onJoinRoom}
            autoFocusCode={roomsModalFocusCode}
            onOpenCharacterStudio={() => {
              setRoomsModalOpen(false);
              setStudioModalOpen(true);
            }}
          />
        </GameModal>

        {/* Full Character Studio Modal */}
        <GameModal
          open={studioModalOpen}
          onClose={() => setStudioModalOpen(false)}
          title={t.characterStudio}
          icon={<Sparkles className="h-4 w-4" />}
          tone="gold"
          size="full"
          footer={
            <GameButton
              variant="gold"
              size="sm"
              onClick={() => setStudioModalOpen(false)}
              className="min-h-[40px] px-5"
            >
              {t.done}
            </GameButton>
          }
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
        </GameModal>
      </div>
    );
  }

  // ============================================================================
  // STATE B: FULL-SCREEN WAITING ROOM (100vw x 100dvh, Panel-Only Scroll)
  // ============================================================================
  return (
    <div
      style={{ height: 'var(--app-height, 100dvh)' }}
      className="relative h-dvh w-full max-w-[100vw] overflow-hidden overflow-x-hidden bg-[var(--bg-lacquer-deep)] text-[var(--ui-text)] flex flex-col px-safe pt-safe pb-safe"
    >
      <div
        className={`flex flex-1 min-h-0 min-w-0 flex-col ${
          isMobileLandscape ? 'px-0.5 py-1 gap-1.5' : 'px-0.5 py-1 sm:p-2.5 gap-2 sm:gap-3'
        }`}
      >
        {/* Top Room Header Bar */}
        <GamePanel
          as="header"
          variant="elevated"
          noPadding
          className={`shrink-0 min-w-0 overflow-hidden ${
            isMobileLandscape ? 'px-2.5 py-1.5' : 'px-2.5 py-2 sm:px-3.5 sm:py-2.5'
          }`}
        >
          <div
            className={`flex min-w-0 ${
              isMobileLandscape
                ? 'flex-row flex-wrap items-center justify-between gap-1.5'
                : 'flex-col gap-2 lg:flex-row lg:items-center lg:justify-between'
            }`}
          >
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 min-w-0">
              <GoldWolfCrest size={isMobileLandscape ? 26 : 32} />
              <h1
                className={`font-display font-extrabold truncate min-w-0 ${
                  isMobileLandscape
                    ? 'text-sm max-w-[140px] sm:max-w-[200px]'
                    : 'text-sm sm:text-lg max-w-[155px] min-[400px]:max-w-[210px] sm:max-w-[280px]'
                }`}
              >
                {room.roomName}
              </h1>

              <GameBadge
                variant="gold"
                size={isMobileLandscape ? 'xs' : 'sm'}
                className="font-mono-code tracking-wider shrink-0"
              >
                #{room.roomCode}
              </GameBadge>

              {isHost ? (
                <GameButton
                  variant={room.isPublic ? 'jade' : 'lacquer'}
                  size="xs"
                  disabled={!connected || isUpdatingVisibility}
                  onClick={() => onUpdateVisibility(!room.isPublic, room.roomName)}
                  icon={room.isPublic ? <Globe className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
                  className={isMobileLandscape ? 'min-h-[32px]' : 'min-h-[36px] sm:min-h-[30px]'}
                >
                  {room.isPublic ? t.publicMode : t.privateMode}
                </GameButton>
              ) : (
                <GameBadge
                  variant={room.isPublic ? 'jade' : 'neutral'}
                  size="xs"
                  icon={room.isPublic ? <Globe className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
                >
                  {room.isPublic ? t.publicMode : t.privateMode}
                </GameBadge>
              )}

              <GameButton
                variant="lacquer"
                size="xs"
                onClick={() => void handleCopyCode()}
                icon={copiedCode ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                className={isMobileLandscape ? 'min-h-[32px]' : 'min-h-[36px] sm:min-h-[30px]'}
              >
                {copiedCode ? t.copied : t.copyCode}
              </GameButton>

              <GameButton
                variant="lacquer"
                size="xs"
                onClick={() => void handleCopyInviteLink()}
                icon={copiedLink ? <Check className="h-3 w-3" /> : <Link2 className="h-3 w-3" />}
                className={isMobileLandscape ? 'min-h-[32px]' : 'min-h-[36px] sm:min-h-[30px]'}
              >
                {copiedLink ? t.copied : t.copyInvite}
              </GameButton>

              {fullscreenToggleBtn}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-1.5 min-w-0 lg:justify-end">
              <div className="flex flex-wrap items-center gap-1.5 min-w-0">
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

                <GameButton
                  variant="lacquer"
                  size="sm"
                  onClick={() => setStudioDrawerOpen(true)}
                  icon={<Sparkles className="h-3.5 w-3.5" />}
                  className={isMobileLandscape ? 'min-h-[34px] px-2' : 'min-h-[38px] sm:min-h-[34px]'}
                >
                  {t.characterStudio}
                </GameButton>

                <GameButton
                  variant="lacquer"
                  size="sm"
                  onClick={() => openSettings()}
                  aria-label={t.settings}
                  title={t.settings}
                  className={
                    isMobileLandscape
                      ? 'h-[34px] w-[34px] px-0 shrink-0'
                      : 'h-[38px] w-[38px] sm:h-[34px] sm:w-[34px] px-0 shrink-0'
                  }
                >
                  <Settings className="h-4 w-4" />
                </GameButton>

                <GameButton
                  variant="vermilion"
                  size="sm"
                  loading={isLeavingRoom}
                  onClick={() => setLeaveConfirmOpen(true)}
                  icon={<LogOut className="h-3.5 w-3.5" />}
                  className={isMobileLandscape ? 'min-h-[34px] px-2' : 'min-h-[38px] sm:min-h-[34px]'}
                >
                  {t.leaveRoom}
                </GameButton>
              </div>

              {isHost ? (
                <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                  {playerCount < MIN_PLAYERS && (
                    <GameBadge variant="gold" size="xs" icon={<AlertCircle className="h-3 w-3" />}>
                      {playerCount}/{MIN_PLAYERS}
                    </GameBadge>
                  )}
                  <GameButton
                    variant="gold"
                    size="sm"
                    loading={isStartingGame}
                    disabled={!canStart || isStartingGame}
                    onClick={handleStartGameSafe}
                    icon={<Play className="h-3.5 w-3.5 fill-current" />}
                    className={
                      isMobileLandscape
                        ? 'min-h-[34px] px-3'
                        : 'min-h-[40px] sm:min-h-[36px] px-3.5'
                    }
                  >
                    {t.startMatch}
                  </GameButton>
                </div>
              ) : (
                <GameBadge variant="gold" size={isMobileLandscape ? 'sm' : 'md'} pulse className="shrink-0">
                  {playerCount < MIN_PLAYERS
                    ? `${playerCount}/${MIN_PLAYERS}+`
                    : 'Chờ chủ phòng'}
                </GameBadge>
              )}
            </div>
          </div>
        </GamePanel>

        {/* Waiting Room Tabs */}
        <div className="shrink-0 min-w-0 w-full sm:w-auto flex justify-center sm:justify-start">
          <GameTabs
            tabs={waitingTabs}
            activeTab={waitingTab}
            onChange={setWaitingTab}
            size={isMobileLandscape ? 'sm' : 'md'}
            ariaLabel="Phòng chờ"
            className="w-full sm:w-auto [&_[role=tab]]:flex-1 sm:[&_[role=tab]]:flex-initial [&_[role=tab]]:min-w-0 [&_[role=tab]]:px-2 sm:[&_[role=tab]]:px-3.5 [&_[role=tab]]:text-xs sm:[&_[role=tab]]:text-sm"
          />
        </div>

        {/* Scrollable Active Tab Body */}
        <main className="flex-1 min-h-0 min-w-0 overflow-y-auto overflow-x-hidden overscroll-contain custom-scrollbar pr-0.5">
          {waitingTab === 'members' && (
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
          )}

          {waitingTab === 'roles' && (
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
          )}

          {waitingTab === 'settings' && (
            <RoomSettingsPanel
              room={room}
              isHost={isHost}
              onUpdateSettings={onUpdateSettings}
            />
          )}
        </main>
      </div>

      {/* In-Room Character Studio Drawer */}
      <GameDrawer
        open={studioDrawerOpen}
        onClose={() => setStudioDrawerOpen(false)}
        side="right"
        title={t.characterStudio}
        icon={<Sparkles className="h-4 w-4" />}
        className="w-full max-w-[100vw] sm:max-w-[520px]"
        footer={
          <div className="flex justify-end">
            <GameButton
              variant="gold"
              size="sm"
              onClick={() => setStudioDrawerOpen(false)}
              className="min-h-[40px] px-5"
            >
              {t.done}
            </GameButton>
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
      </GameDrawer>

      {/* Leave Room Confirmation Modal */}
      <GameModal
        open={leaveConfirmOpen}
        onClose={() => {
          if (!isLeavingRoom) setLeaveConfirmOpen(false);
        }}
        title={t.leaveRoom}
        icon={<LogOut className="h-4 w-4" />}
        tone="vermilion"
        size="sm"
        footer={
          <>
            <GameButton
              variant="lacquer"
              size="sm"
              disabled={isLeavingRoom}
              onClick={() => setLeaveConfirmOpen(false)}
              className="min-h-[40px] px-4"
            >
              {t.stay}
            </GameButton>
            <GameButton
              variant="vermilion"
              size="sm"
              loading={isLeavingRoom}
              disabled={isLeavingRoom}
              onClick={() => {
                if (isLeavingRoom) return;
                onLeaveRoom();
              }}
              className="min-h-[40px] px-4"
            >
              {t.leaveRoom}
            </GameButton>
          </>
        }
      >
        <div className="flex items-center justify-between gap-2 text-sm font-bold min-w-0">
          <span className="truncate min-w-0">{room.roomName}</span>
          <GameBadge variant="gold" size="sm" className="font-mono-code shrink-0">
            #{room.roomCode}
          </GameBadge>
        </div>
      </GameModal>
    </div>
  );
};

export default LobbyScreen;
