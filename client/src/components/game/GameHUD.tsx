import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Clock,
  CloudFog,
  Copy,
  Crosshair,
  Eye,
  Flame,
  Ghost,
  Layers,
  Maximize2,
  Menu,
  MessageSquare,
  Minimize2,
  Moon,
  RefreshCw,
  Scale,
  Search,
  Skull,
  Sparkles,
  Sun,
  Users,
  VolumeX,
} from 'lucide-react';
import type {
  ActiveGameEvent,
  AuraEmoteId,
  AuraPoseId,
  CharacterFormIndex,
  ChatMessage,
  DetectiveResult,
  MediumResult,
  PrivatePlayerState,
  RoomState,
  SeerResult,
  VoiceAudioSnapshot,
  WolfSeerResult,
} from '../../types/game';
import {
  AURA_EMOTE_OPTIONS,
  DUAL_FORM_SKINS,
  EMOTE_MUSIC_TRACKS,
  GAME_EVENTS,
  PHASE_INFO,
  ROLE_INFO,
  isDualFormSkin,
} from '../../config/constants';
import type { EmoteMusicSnapshot } from '../../services/emoteMusicService';
import { GameBadge, GameButton, GamePanel, type GameBadgeVariant } from '../ui';
import { PhaseTimer } from './PhaseTimer';
import { InGameActionDock } from './InGameActionDock';
import { InGamePlayerSidebar } from './InGamePlayerSidebar';
import { InGameRightPanel, type RightPanelTab } from './InGameRightPanel';
import { MatchRoleDeckModal } from './MatchRoleDeckModal';
import { renderRoleIconByKey } from './RoleCardReveal';
import { VoiceAudioControls } from '../audio/VoiceAudioControls';
import { PhaseTransitionBanner } from '../ui/PhaseTransitionBanner';
import { useGameApp } from '../../stores/gameAppContext';

export interface GameHUDProps {
  room: RoomState;
  privateState: PrivatePlayerState | null;
  myPlayerId: string;
  messages: ChatMessage[];
  onSendMessage: (channel: 'PUBLIC' | 'WEREWOLF' | 'GHOST', text: string) => void;
  selectedTargetIds: string[];
  seerFlashResult: SeerResult | null;
  wolfSeerFlashResult: WolfSeerResult | null;
  mediumFlashResult: MediumResult | null;
  detectiveFlashResult: DetectiveResult | null;
  voiceSnapshot: VoiceAudioSnapshot;
  gameVolume: number;
  emoteMusicSnapshot?: EmoteMusicSnapshot;
  onUnreadCountChange?: (count: number) => void;
  onOpenPauseMenu: () => void;
  onSetAuraState: (state: {
    auraPose?: AuraPoseId;
    auraEmote?: AuraEmoteId;
    characterForm?: CharacterFormIndex;
  }) => void;
  onSelectTarget: (targetId: string | null) => void;
  onSubmitCupidLink: (targetIds: string[]) => void;
  onSubmitBodyguard: (targetId: string) => void;
  onSubmitSilencer: (targetId: string) => void;
  onSubmitWerewolfVote: (targetIds: string[]) => void;
  onSubmitWolfSeerInspect: (targetId: string) => void;
  onSubmitAlphaCurse: (curse: boolean, targetId: string | null) => void;
  onSubmitWhiteWolfBite: (targetId: string | null) => void;
  onSubmitWitchAction: (
    save: boolean,
    saveTargetId: string | null,
    poisonTargetId: string | null
  ) => void;
  onSubmitSerialKiller: (targetId: string) => void;
  onSubmitArsonistAction: (action: 'DOUSE' | 'IGNITE', targetId: string | null) => void;
  onSubmitPiperCharm: (targetIds: string[]) => void;
  onSubmitMediumInspect: (targetId: string) => void;
  onSubmitSeerInspect: (targetId: string) => void;
  onSubmitDetectiveInspect: (targetIds: string[]) => void;
  onSubmitNecromancerAction: (targetId: string | null) => void;
  onSubmitHunterShot: (targetId: string | null) => void;
  onMayorReveal: () => void;
  onSkipDiscussion: () => void;
  onSubmitDayVote: (targetId: string | 'SKIP') => void;
  onToggleMic: () => void;
  onSelectDevice: (deviceId: string) => void;
  onChangeMicGain: (gain: number) => void;
  onChangeVoiceVolume: (volume: number) => void;
  onChangeGameVolume: (volume: number) => void;
  onTogglePeerLocalMute: (playerId: string) => void;
  focusedPlayerId?: string | null;
  onFocusPlayer?: (playerId: string | null) => void;
  children?: React.ReactNode;
}

function renderActiveEventIcon(event: ActiveGameEvent): React.ReactNode {
  const meta = GAME_EVENTS[event.id];
  const props = { className: 'h-3.5 w-3.5 shrink-0', 'aria-hidden': true as const };
  switch (meta?.iconKey) {
    case 'moon':
      return <Moon {...props} />;
    case 'cloud-fog':
      return <CloudFog {...props} />;
    case 'sparkles':
      return <Sparkles {...props} />;
    case 'volume-x':
      return <VolumeX {...props} />;
    case 'sun':
      return <Sun {...props} />;
    case 'scale':
      return <Scale {...props} />;
    case 'flame':
      return <Flame {...props} />;
    case 'ghost':
      return <Ghost {...props} />;
    case 'clock':
    default:
      return <Clock {...props} />;
  }
}

function resolvePhaseBadgeMeta(
  phase: RoomState['phase'],
  isNight: boolean
): { variant: GameBadgeVariant; icon: React.ReactNode } {
  if (phase === 'HUNTER_SHOT') {
    return { variant: 'vermilion', icon: <Crosshair className="h-3.5 w-3.5" /> };
  }
  if (phase === 'DAY_VOTING' || phase === 'VOTE_RESULT') {
    return { variant: 'vermilion', icon: <Skull className="h-3.5 w-3.5" /> };
  }
  if (isNight) {
    return { variant: 'sky', icon: <Moon className="h-3.5 w-3.5" /> };
  }
  return { variant: 'gold', icon: <Sun className="h-3.5 w-3.5" /> };
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (target.isContentEditable) return true;
  return false;
}

const GameHUDInner: React.FC<GameHUDProps> = ({
  room,
  privateState,
  myPlayerId,
  messages,
  onSendMessage,
  selectedTargetIds,
  seerFlashResult,
  wolfSeerFlashResult,
  mediumFlashResult,
  detectiveFlashResult,
  voiceSnapshot,
  gameVolume,
  emoteMusicSnapshot,
  onUnreadCountChange,
  onOpenPauseMenu,
  onSetAuraState,
  onSelectTarget,
  onSubmitCupidLink,
  onSubmitBodyguard,
  onSubmitSilencer,
  onSubmitWerewolfVote,
  onSubmitWolfSeerInspect,
  onSubmitAlphaCurse,
  onSubmitWhiteWolfBite,
  onSubmitWitchAction,
  onSubmitSerialKiller,
  onSubmitArsonistAction,
  onSubmitPiperCharm,
  onSubmitMediumInspect,
  onSubmitSeerInspect,
  onSubmitDetectiveInspect,
  onSubmitNecromancerAction,
  onSubmitHunterShot,
  onMayorReveal,
  onSkipDiscussion,
  onSubmitDayVote,
  onToggleMic,
  onSelectDevice,
  onChangeMicGain,
  onChangeVoiceVolume,
  onChangeGameVolume,
  onTogglePeerLocalMute,
  focusedPlayerId = null,
  onFocusPlayer,
  children,
}) => {
  const {
    isMobileTouch = false,
    isMobileLandscape = false,
    isFullscreen = false,
    onToggleFullscreen,
  } = useGameApp() as ReturnType<typeof useGameApp> & {
    isMobileTouch?: boolean;
    isMobileLandscape?: boolean;
    isFullscreen?: boolean;
    onToggleFullscreen?: () => void;
  };

  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 1120px)').matches : true
  );
  const effectiveIsDesktop = isDesktop && !isMobileLandscape;
  const [leftCollapsed, setLeftCollapsed] = useState(false);
  const [rightCollapsed, setRightCollapsed] = useState(false);
  const [mobileLeftOpen, setMobileLeftOpen] = useState(false);
  const [mobileRightOpen, setMobileRightOpen] = useState(false);
  const [rightTab, setRightTab] = useState<RightPanelTab>('chat');
  const [unreadCount, setUnreadCount] = useState(0);
  const [eventExpanded, setEventExpanded] = useState(false);
  const [roleDeckOpen, setRoleDeckOpen] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(min-width: 1120px)');
    const update = () => setIsDesktop(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  const handleUnreadChange = useCallback(
    (count: number) => {
      setUnreadCount(count);
      onUnreadCountChange?.(count);
    },
    [onUnreadCountChange]
  );

  const openRightPanelTab = useCallback(
    (tab: RightPanelTab) => {
      if (effectiveIsDesktop) {
        if (!rightCollapsed && rightTab === tab) {
          setRightCollapsed(true);
        } else {
          setRightTab(tab);
          setRightCollapsed(false);
        }
      } else {
        if (mobileRightOpen && rightTab === tab) {
          setMobileRightOpen(false);
        } else {
          setRightTab(tab);
          setMobileRightOpen(true);
          setMobileLeftOpen(false);
        }
      }
    },
    [effectiveIsDesktop, rightCollapsed, rightTab, mobileRightOpen]
  );

  const handleTogglePlayers = useCallback(() => {
    if (effectiveIsDesktop) {
      setLeftCollapsed((prev) => !prev);
    } else {
      setMobileLeftOpen((prev) => !prev);
      setMobileRightOpen(false);
    }
  }, [effectiveIsDesktop]);

  // Global keyboard shortcuts (guarded against inputs and active modals)
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (isEditableTarget(event.target)) return;
      if (typeof document !== 'undefined' && document.querySelector('[aria-modal="true"]')) {
        return;
      }

      const key = event.key.toLowerCase();
      if (key === 'c') {
        event.preventDefault();
        openRightPanelTab('chat');
      } else if (key === 'r') {
        event.preventDefault();
        openRightPanelTab('intel');
      } else if (key === 'a') {
        event.preventDefault();
        openRightPanelTab('aura');
      } else if (key === 'p') {
        event.preventDefault();
        handleTogglePlayers();
      } else if (key === 'm') {
        event.preventDefault();
        onToggleMic();
      } else if (event.key === '[') {
        event.preventDefault();
        setLeftCollapsed((prev) => !prev);
      } else if (event.key === ']') {
        event.preventDefault();
        setRightCollapsed((prev) => !prev);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [openRightPanelTab, handleTogglePlayers, onToggleMic]);

  const markCopied = useCallback(() => {
    setCopiedCode(true);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      copyTimerRef.current = null;
      setCopiedCode(false);
    }, 1600);
  }, []);

  const handleCopyCode = useCallback(async () => {
    const text = room.roomCode;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        markCopied();
        return;
      }
    } catch {
      // Fall back to hidden textarea copy (e.g. non-HTTPS LAN hosts)
    }

    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', 'true');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      textarea.style.pointerEvents = 'none';
      document.body.appendChild(textarea);
      textarea.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(textarea);
      if (ok) {
        markCopied();
      }
    } catch {
      // Ignore clipboard restriction silently
    }
  }, [room.roomCode, markCopied]);

  const isNight = room.phase.startsWith('NIGHT_');
  const isDay = !isNight && room.phase !== 'LOBBY' && room.phase !== 'GAME_OVER';
  const phaseInfo = PHASE_INFO[room.phase];
  const phaseBadgeMeta = resolvePhaseBadgeMeta(room.phase, isNight);
  const myRoleInfo = privateState?.role ? ROLE_INFO[privateState.role] : null;
  const nightPrompt = privateState?.nightPrompt ?? null;
  const isSilenced = Boolean(privateState?.isSilenced);

  const me = useMemo(
    () => room.players.find((p) => p.id === myPlayerId) ?? null,
    [room.players, myPlayerId]
  );

  const livingCount = useMemo(
    () => room.players.filter((p) => p.isAlive).length,
    [room.players]
  );

  const canPickTargetInSidebar = Boolean(
    (room.phase === 'DAY_VOTING' && me?.isAlive) ||
      (room.phase === 'HUNTER_SHOT' && privateState?.canHunterShoot) ||
      (isNight &&
        me?.isAlive &&
        nightPrompt?.active &&
        room.phase !== 'NIGHT_ALPHA_WOLF' &&
        (room.phase === 'NIGHT_WEREWOLF' || !nightPrompt.submitted))
  );

  const maxTargetCount = useMemo(() => {
    if (room.phase === 'NIGHT_CUPID' || room.phase === 'NIGHT_DETECTIVE') return 2;
    if (room.phase === 'NIGHT_PIPER') return nightPrompt?.maxTargets ?? 2;
    if (room.phase === 'NIGHT_WEREWOLF') return nightPrompt?.maxTargets ?? 1;
    return 1;
  }, [room.phase, nightPrompt?.maxTargets]);

  const intelCount =
    (privateState?.seerHistory?.length ?? 0) +
    (privateState?.wolfSeerHistory?.length ?? 0) +
    (privateState?.mediumHistory?.length ?? 0) +
    (privateState?.detectiveHistory?.length ?? 0) +
    (privateState?.privateNotices?.length ?? 0);

  const currentAuraPose: AuraPoseId = me?.appearance?.auraPose ?? 'none';
  const currentAuraEmote: AuraEmoteId = me?.appearance?.auraEmote ?? 'none';
  const currentCharacterSkin = me?.appearance?.characterSkin ?? 'none';
  const dualFormMeta = isDualFormSkin(currentCharacterSkin)
    ? DUAL_FORM_SKINS[currentCharacterSkin]
    : null;
  const currentFormIndex: CharacterFormIndex = me?.appearance?.characterForm === 1 ? 1 : 0;
  const currentEmoteMeta =
    AURA_EMOTE_OPTIONS.find((item) => item.value === currentAuraEmote) ?? AURA_EMOTE_OPTIONS[0];
  const activeTrackId = emoteMusicSnapshot?.activeTrackId ?? currentEmoteMeta?.trackId ?? null;
  const activeTrack = activeTrackId ? EMOTE_MUSIC_TRACKS[activeTrackId] : null;
  const isMusicPlaying = Boolean(
    emoteMusicSnapshot?.isPlaying && emoteMusicSnapshot.activeTrackId
  );
  const showMusicBanner = Boolean(isMusicPlaying && activeTrack && activeTrack.kind !== 'sfx');
  const hasActiveAura = currentAuraPose !== 'none' || currentAuraEmote !== 'none';

  const isAuraOpen = (effectiveIsDesktop ? !rightCollapsed : mobileRightOpen) && rightTab === 'aura';
  const phaseTitle = phaseInfo?.title ?? room.phase;
  const compactBarBtnClass = isMobileLandscape ? 'min-h-[30px] px-2 py-0.5' : '';

  return (
    <div className="h-[var(--app-height,100dvh)] w-screen flex flex-col overflow-hidden bg-[var(--bg-lacquer-deep)] select-none">
      {/* TOP TACTICAL BAR */}
      <header
        style={
          isMobileLandscape
            ? { paddingTop: 'max(0.25rem, var(--safe-top, 0px))' }
            : undefined
        }
        className={`relative z-30 flex shrink-0 items-center justify-between border-b-2 border-[var(--border-ink)] bg-[var(--bg-lacquer-surface)] px-safe pt-safe ${
          isMobileLandscape
            ? 'flex-nowrap gap-1 pb-1'
            : 'flex-wrap gap-1.5 sm:gap-2 pb-1.5'
        }`}
      >
        {/* Left Status Cluster */}
        <GamePanel
          variant="paper"
          padding="none"
          className={`flex min-w-0 items-center ${
            isMobileLandscape
              ? 'gap-1 px-1.5 py-0.5 shrink'
              : 'gap-1.5 px-2 py-1 sm:gap-2 sm:px-2.5'
          }`}
        >
          <span
            className={
              isMobileLandscape
                ? 'hidden'
                : 'hidden md:inline font-display text-xs font-extrabold text-[var(--gold-text)] tracking-wide'
            }
          >
            Ma Sói 3D
          </span>

          <GameBadge
            variant={phaseBadgeMeta.variant}
            size="sm"
            icon={phaseBadgeMeta.icon}
            className={
              isMobileLandscape
                ? 'max-w-[108px] truncate'
                : 'max-w-[125px] sm:max-w-[200px] truncate'
            }
          >
            {phaseTitle}
          </GameBadge>

          <GameBadge variant="paper" size="sm" className="shrink-0">
            {isNight ? 'Đêm' : 'Ngày'} {room.dayNumber}
          </GameBadge>

          <PhaseTimer
            phaseEndsAt={room.phaseEndsAt}
            phaseDurationSec={room.phaseDurationSec}
            isNight={isNight}
            variant="compact"
          />

          <button
            type="button"
            onClick={handleCopyCode}
            title="Sao chép mã phòng"
            className={
              isMobileLandscape
                ? 'hidden'
                : 'hidden sm:inline-flex items-center gap-1 rounded-md border-[1.5px] border-[var(--border-ink)] bg-[var(--paper-ivory)] px-1.5 py-0.5 font-mono-code text-[10px] font-extrabold text-[var(--ink-primary)] hover:bg-[var(--paper-gold-tint)]'
            }
          >
            <span>#{room.roomCode}</span>
            {copiedCode ? (
              <Check className="h-3 w-3 text-[var(--jade-ink)]" aria-hidden="true" />
            ) : (
              <Copy className="h-3 w-3 text-[var(--ink-muted)]" aria-hidden="true" />
            )}
          </button>
        </GamePanel>

        {/* Right Command Cluster */}
        <GamePanel
          variant="paper"
          padding="none"
          className={`flex items-center ${
            isMobileLandscape
              ? 'flex-nowrap gap-1 px-1.5 py-0.5 shrink-0'
              : 'flex-wrap gap-1 sm:gap-1.5 px-1.5 sm:px-2 py-1'
          }`}
        >
          {/* Players Toggle */}
          <GameButton
            size="sm"
            variant={
              effectiveIsDesktop
                ? !leftCollapsed
                  ? 'jade'
                  : 'lacquer'
                : mobileLeftOpen
                  ? 'jade'
                  : 'lacquer'
            }
            onClick={handleTogglePlayers}
            title="Danh sách người chơi [P]"
            className={compactBarBtnClass}
            leftIcon={<Users className="h-3.5 w-3.5" />}
          >
            <span className="font-mono-code tabular-nums">
              {livingCount}/{room.players.length}
            </span>
          </GameButton>

          {/* Match Role Deck Button */}
          <GameButton
            size="sm"
            variant={roleDeckOpen ? 'gold' : 'lacquer'}
            onClick={() => setRoleDeckOpen(true)}
            title="Xem tất cả vai trò có trong trận"
            data-testid="hud-role-deck-btn"
            className={compactBarBtnClass}
            leftIcon={<Layers className="h-3.5 w-3.5" />}
          >
            <span className="hidden md:inline">Bộ Bài</span>
          </GameButton>

          {/* My Role / Intel Trigger */}
          {privateState && myRoleInfo && (
            <GameButton
              size="sm"
              variant={
                (effectiveIsDesktop ? !rightCollapsed : mobileRightOpen) && rightTab === 'intel'
                  ? 'gold'
                  : 'lacquer'
              }
              onClick={() => openRightPanelTab('intel')}
              title={`Vai trò: ${myRoleInfo.name} [R]`}
              className={compactBarBtnClass}
              leftIcon={renderRoleIconByKey(myRoleInfo.iconKey, 'h-3.5 w-3.5')}
            >
              <span
                className={
                  isMobileLandscape
                    ? 'hidden'
                    : 'hidden sm:inline max-w-[110px] truncate'
                }
              >
                {myRoleInfo.name}
              </span>
              {intelCount > 0 && (
                <span className="ml-0.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full border border-[#241C14] bg-[var(--vermilion-fill)] px-1 font-mono-code text-[9px] font-extrabold text-white">
                  {intelCount}
                </span>
              )}
            </GameButton>
          )}

          {/* Chat Trigger */}
          <GameButton
            size="sm"
            variant={
              (effectiveIsDesktop ? !rightCollapsed : mobileRightOpen) && rightTab === 'chat'
                ? 'gold'
                : 'lacquer'
            }
            onClick={() => openRightPanelTab('chat')}
            title="Trò chuyện [C]"
            className={compactBarBtnClass}
            leftIcon={<MessageSquare className="h-3.5 w-3.5" />}
          >
            <span className="hidden lg:inline">Chat</span>
            {unreadCount > 0 && (
              <span className="ml-0.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full border border-[#241C14] bg-[var(--vermilion-fill)] px-1 font-mono-code text-[9px] font-extrabold text-white">
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </GameButton>

          {/* Aura Trigger */}
          <GameButton
            size="sm"
            data-testid="hud-aura-btn"
            variant={isAuraOpen || hasActiveAura || showMusicBanner ? 'gold' : 'lacquer'}
            onClick={() => openRightPanelTab('aura')}
            title="Aura & Emote [A]"
            className={compactBarBtnClass}
            leftIcon={<Sparkles className="h-3.5 w-3.5" />}
          >
            <span className="hidden xl:inline">Aura</span>
          </GameButton>

          {/* Dual-Form Switch */}
          {dualFormMeta && (
            <GameButton
              size="sm"
              variant="vermilion"
              data-testid="hud-form-toggle-btn"
              onClick={() => onSetAuraState({ auraEmote: dualFormMeta.toggleEmote })}
              title={`Đổi dạng: ${dualFormMeta.forms[currentFormIndex].label}`}
              className={compactBarBtnClass}
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            >
              <span className="hidden xl:inline">Form {currentFormIndex}</span>
            </GameButton>
          )}

          {/* Voice & Audio */}
          <VoiceAudioControls
            room={room}
            myPlayerId={myPlayerId}
            isSilenced={isSilenced}
            voiceSnapshot={voiceSnapshot}
            gameVolume={gameVolume}
            onToggleMic={onToggleMic}
            onSelectDevice={onSelectDevice}
            onChangeMicGain={onChangeMicGain}
            onChangeVoiceVolume={onChangeVoiceVolume}
            onChangeGameVolume={onChangeGameVolume}
            onTogglePeerLocalMute={onTogglePeerLocalMute}
          />

          {/* Mobile 1-Tap Fullscreen Toggle */}
          {isMobileTouch && (
            <GameButton
              size="sm"
              variant={isFullscreen ? 'gold' : 'lacquer'}
              onClick={() => onToggleFullscreen?.()}
              aria-label={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
              title={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
              data-testid="hud-fullscreen-btn"
              className={compactBarBtnClass}
              leftIcon={
                isFullscreen ? (
                  <Minimize2 className="h-3.5 w-3.5" />
                ) : (
                  <Maximize2 className="h-3.5 w-3.5" />
                )
              }
            />
          )}

          {/* Pause Menu Button */}
          <GameButton
            size="sm"
            variant="gold"
            onClick={onOpenPauseMenu}
            aria-label="Mở Menu Tạm Dừng (Esc)"
            title="Tạm dừng [Esc]"
            className={compactBarBtnClass}
            leftIcon={<Menu className="h-3.5 w-3.5" />}
          >
            <span className={isMobileLandscape ? 'hidden' : 'hidden sm:inline'}>Menu</span>
          </GameButton>
        </GamePanel>
      </header>

      {/* MIDDLE 3-COLUMN WORKSPACE */}
      <div className="relative flex flex-1 min-h-0 overflow-hidden">
        {/* LEFT COLUMN: Players Sidebar / Mini-Rail / Mobile Drawer */}
        <InGamePlayerSidebar
          isDesktop={effectiveIsDesktop}
          desktopCollapsed={leftCollapsed}
          onToggleDesktopCollapse={() => setLeftCollapsed((prev) => !prev)}
          mobileOpen={mobileLeftOpen}
          onCloseMobile={() => setMobileLeftOpen(false)}
          room={room}
          privateState={privateState}
          myPlayerId={myPlayerId}
          selectedTargetIds={selectedTargetIds}
          canPickTarget={canPickTargetInSidebar}
          disabledTargetIds={nightPrompt?.disabledTargetIds}
          maxTargetCount={maxTargetCount}
          onSelectTarget={(id) => onSelectTarget(id)}
          focusedPlayerId={focusedPlayerId}
          onFocusPlayer={onFocusPlayer}
        />

        {/* CENTER STAGE: 3D CampfireScene + Pointer-Events-None HUD Overlays */}
        <main className="relative flex-1 min-w-0 min-h-0 overflow-hidden">
          {children}

          {/* Top Center Overlays (Active Event + Phase Banner + Dramatic Banners) */}
          <div
            className={`pointer-events-none absolute inset-x-2 z-20 flex flex-col items-center px-safe ${
              isMobileLandscape ? 'top-1 gap-1' : 'top-2.5 gap-2'
            }`}
          >
            <PhaseTransitionBanner
              inline
              phase={room.phase}
              dayNumber={room.dayNumber}
              activeEvent={room.activeEvent}
              className="max-h-[42dvh] overflow-y-auto overscroll-contain custom-scrollbar"
            />
            {room.activeEvent && (
              <div className="pointer-events-auto flex max-w-full flex-col items-center">
                <button
                  type="button"
                  onClick={() => setEventExpanded((prev) => !prev)}
                  aria-expanded={eventExpanded}
                  data-keep-ink="true"
                  className={`inline-flex max-w-[90vw] items-center gap-1.5 rounded-full border-2 border-[#241C14] bg-[#FCE8A6] px-3 text-xs font-extrabold text-[#241C14] shadow-paper-sm ${
                    isMobileLandscape ? 'min-h-[28px] py-0.5 text-[11px]' : 'min-h-[32px] py-1'
                  }`}
                >
                  {renderActiveEventIcon(room.activeEvent)}
                  <span className="truncate">Sự kiện: {room.activeEvent.title}</span>
                </button>
                {eventExpanded && (
                  <GamePanel
                    variant="gilded"
                    padding="sm"
                    className="mt-1.5 max-w-md max-h-[32dvh] overflow-y-auto overscroll-contain custom-scrollbar text-center text-xs font-bold text-[var(--ink-primary)] animate-panel-in"
                  >
                    {room.activeEvent.description}
                  </GamePanel>
                )}
              </div>
            )}

            {room.phase === 'MORNING_ANNOUNCEMENT' && room.morningAnnouncement?.message && (
              <GamePanel
                variant="gilded"
                padding={isMobileLandscape ? 'sm' : 'md'}
                ornate
                className="pointer-events-auto max-w-lg max-h-[42dvh] overflow-y-auto overscroll-contain custom-scrollbar text-center animate-panel-in"
              >
                <div className="mb-1 flex items-center justify-center gap-1.5 text-[var(--gold-text)]">
                  <Sun className="h-4 w-4" aria-hidden="true" />
                  <span className="font-display text-xs font-extrabold uppercase tracking-widest">
                    Thông Báo Bình Minh
                  </span>
                </div>
                <p className="text-xs sm:text-sm font-bold text-[var(--ink-primary)]">
                  {room.morningAnnouncement.message}
                </p>
              </GamePanel>
            )}

            {room.phase === 'VOTE_RESULT' && room.voteResult?.message && (
              <GamePanel
                variant="vermilion"
                padding={isMobileLandscape ? 'sm' : 'md'}
                ornate
                className="pointer-events-auto max-w-lg max-h-[42dvh] overflow-y-auto overscroll-contain custom-scrollbar text-center animate-panel-in"
              >
                <div className="mb-1 flex items-center justify-center gap-1.5 text-[var(--vermilion-ink)]">
                  <Skull className="h-4 w-4" aria-hidden="true" />
                  <span className="font-display text-xs font-extrabold uppercase tracking-widest">
                    Kết Quả Bỏ Phiếu
                  </span>
                </div>
                <p className="text-xs sm:text-sm font-bold text-[var(--ink-primary)]">
                  {room.voteResult.message}
                </p>
              </GamePanel>
            )}

            {seerFlashResult && (
              <GamePanel
                variant={seerFlashResult.isWerewolf ? 'vermilion' : 'jade'}
                padding="sm"
                ornate
                className="pointer-events-auto max-w-md max-h-[42dvh] overflow-y-auto overscroll-contain custom-scrollbar px-4 py-2 text-center animate-panel-in"
              >
                <div className="mb-0.5 flex items-center justify-center gap-1.5 text-xs font-extrabold uppercase">
                  <Eye className="h-4 w-4" aria-hidden="true" />
                  <span>Thị Kiến Tiên Tri</span>
                </div>
                <p className="text-xs sm:text-sm font-extrabold">
                  {seerFlashResult.targetName}:{' '}
                  {seerFlashResult.isWerewolf ? 'PHE ÁC (Ma Sói)' : 'PHE THIỆN'}
                </p>
              </GamePanel>
            )}

            {wolfSeerFlashResult && (
              <GamePanel
                variant="vermilion"
                padding="sm"
                ornate
                className="pointer-events-auto max-w-md max-h-[42dvh] overflow-y-auto overscroll-contain custom-scrollbar px-4 py-2 text-center animate-panel-in"
              >
                <div className="mb-0.5 flex items-center justify-center gap-1.5 text-xs font-extrabold uppercase">
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  <span>Sói Tiên Tri</span>
                </div>
                <p className="text-xs sm:text-sm font-extrabold">
                  {wolfSeerFlashResult.targetName} là{' '}
                  {ROLE_INFO[wolfSeerFlashResult.role]?.name ?? wolfSeerFlashResult.roleName}
                </p>
              </GamePanel>
            )}

            {mediumFlashResult && (
              <GamePanel
                variant="gilded"
                padding="sm"
                ornate
                className="pointer-events-auto max-w-md max-h-[42dvh] overflow-y-auto overscroll-contain custom-scrollbar px-4 py-2 text-center animate-panel-in"
              >
                <div className="mb-0.5 flex items-center justify-center gap-1.5 text-xs font-extrabold uppercase text-[var(--gold-text)]">
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  <span>Cô Đồng</span>
                </div>
                <p className="text-xs sm:text-sm font-extrabold text-[var(--ink-primary)]">
                  {mediumFlashResult.targetName} là{' '}
                  {ROLE_INFO[mediumFlashResult.role]?.name ?? mediumFlashResult.roleName}
                </p>
              </GamePanel>
            )}

            {detectiveFlashResult && (
              <GamePanel
                variant={detectiveFlashResult.sameFaction ? 'jade' : 'vermilion'}
                padding="sm"
                ornate
                className="pointer-events-auto max-w-md max-h-[42dvh] overflow-y-auto overscroll-contain custom-scrollbar px-4 py-2 text-center animate-panel-in"
              >
                <div className="mb-0.5 flex items-center justify-center gap-1.5 text-xs font-extrabold uppercase">
                  <Search className="h-4 w-4" aria-hidden="true" />
                  <span>Thám Tử</span>
                </div>
                <p className="text-xs sm:text-sm font-extrabold">
                  {detectiveFlashResult.targetNames[0]} &amp; {detectiveFlashResult.targetNames[1]}:{' '}
                  {detectiveFlashResult.sameFaction ? 'CÙNG PHE' : 'KHÁC PHE'}
                </p>
              </GamePanel>
            )}

            {isDay && isSilenced && (
              <GameBadge
                variant="sky"
                size="md"
                icon={<VolumeX className="h-3.5 w-3.5" />}
                className="pointer-events-auto shadow-paper-sm"
              >
                Bạn đang bị khóa chat &amp; mic hôm nay
              </GameBadge>
            )}
          </div>

          {/* Bottom Center Action Dock */}
          <div
            className={`pointer-events-none absolute inset-x-1.5 z-20 flex justify-center ${
              isMobileLandscape ? 'bottom-1' : 'bottom-1.5 sm:bottom-2.5'
            }`}
          >
            <InGameActionDock
              room={room}
              privateState={privateState}
              myPlayerId={myPlayerId}
              selectedTargetIds={selectedTargetIds}
              hasActiveAura={hasActiveAura}
              showMusicBanner={showMusicBanner}
              auraPopoverOpen={isAuraOpen}
              onToggleAura={() => openRightPanelTab('aura')}
              onOpenPlayerDrawer={handleTogglePlayers}
              onSetAuraState={onSetAuraState}
              onSelectTarget={onSelectTarget}
              onSubmitCupidLink={onSubmitCupidLink}
              onSubmitBodyguard={onSubmitBodyguard}
              onSubmitSilencer={onSubmitSilencer}
              onSubmitWerewolfVote={onSubmitWerewolfVote}
              onSubmitWolfSeerInspect={onSubmitWolfSeerInspect}
              onSubmitAlphaCurse={onSubmitAlphaCurse}
              onSubmitWhiteWolfBite={onSubmitWhiteWolfBite}
              onSubmitWitchAction={onSubmitWitchAction}
              onSubmitSerialKiller={onSubmitSerialKiller}
              onSubmitArsonistAction={onSubmitArsonistAction}
              onSubmitPiperCharm={onSubmitPiperCharm}
              onSubmitMediumInspect={onSubmitMediumInspect}
              onSubmitSeerInspect={onSubmitSeerInspect}
              onSubmitDetectiveInspect={onSubmitDetectiveInspect}
              onSubmitNecromancerAction={onSubmitNecromancerAction}
              onSubmitHunterShot={onSubmitHunterShot}
              onMayorReveal={onMayorReveal}
              onSkipDiscussion={onSkipDiscussion}
              onSubmitDayVote={onSubmitDayVote}
            />
          </div>
        </main>

        {/* RIGHT COLUMN: Chat / Intel / Aura Panel / Mini-Rail / Mobile Drawer */}
        <InGameRightPanel
          isDesktop={effectiveIsDesktop}
          desktopCollapsed={rightCollapsed}
          onToggleDesktopCollapse={() => setRightCollapsed((prev) => !prev)}
          mobileOpen={mobileRightOpen}
          onCloseMobile={() => setMobileRightOpen(false)}
          activeTab={rightTab}
          onTabChange={setRightTab}
          room={room}
          privateState={privateState}
          myPlayerId={myPlayerId}
          messages={messages}
          onSendMessage={onSendMessage}
          onUnreadCountChange={handleUnreadChange}
          emoteMusicSnapshot={emoteMusicSnapshot}
          onSetAuraState={onSetAuraState}
          focusedPlayerId={focusedPlayerId}
          onFocusPlayer={onFocusPlayer}
        />
      </div>

      <MatchRoleDeckModal
        open={roleDeckOpen}
        onClose={() => setRoleDeckOpen(false)}
        room={room}
      />
    </div>
  );
};

export const GameHUD = React.memo(GameHUDInner);
GameHUD.displayName = 'GameHUD';

export default GameHUD;
