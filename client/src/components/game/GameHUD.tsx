import React, { useCallback, useEffect, useId, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  CloudFog,
  Crosshair,
  Droplets,
  ExternalLink,
  Eye,
  Flame,
  FlaskConical,
  Ghost,
  Heart,
  LogOut,
  MessageSquare,
  Moon,
  Music,
  RefreshCw,
  Scale,
  ScrollText,
  Search,
  Shield,
  Skull,
  Sparkles,
  Square,
  Sun,
  Users,
  Volume2,
  VolumeX,
  X,
  Zap,
  ZoomIn,
} from 'lucide-react';
import type {
  ActiveGameEvent,
  AuraEmoteId,
  AuraPoseId,
  CharacterFormIndex,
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
  AURA_POSE_OPTIONS,
  CHARACTER_SIGNATURE_META,
  CHARACTER_SKIN_OPTIONS,
  DUAL_FORM_SKINS,
  EMOTE_MUSIC_TRACKS,
  GAME_EVENTS,
  PHASE_INFO,
  ROLE_INFO,
  isDualFormSkin,
} from '../../config/constants';
import type { EmoteMusicSnapshot } from '../../services/emoteMusicService';
import {
  MysticBadge,
  MysticCard,
  MysticConfirmModal,
  useMysticApp,
  type MysticBadgeVariant,
} from '../ui/MysticPrimitives';
import { PhaseTimer } from './PhaseTimer';
import { InGameActionDock } from './InGameActionDock';
import { InGamePlayerDrawer } from './InGamePlayerDrawer';
import { renderRoleIconByKey } from './RoleCardReveal';
import { VoiceAudioControls } from '../audio/VoiceAudioControls';
import { PhaseTransitionBanner } from '../ui/PhaseTransitionBanner';

export interface GameHUDProps {
  room: RoomState;
  privateState: PrivatePlayerState | null;
  myPlayerId: string;
  selectedTargetIds: string[];
  seerFlashResult: SeerResult | null;
  wolfSeerFlashResult: WolfSeerResult | null;
  mediumFlashResult: MediumResult | null;
  detectiveFlashResult: DetectiveResult | null;
  voiceSnapshot: VoiceAudioSnapshot;
  gameVolume: number;
  emoteMusicSnapshot?: EmoteMusicSnapshot;
  chatOpen: boolean;
  chatUnreadCount: number;
  onToggleChat: () => void;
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
  onLeaveRoom: () => void;
  focusedPlayerId?: string | null;
  onFocusPlayer?: (playerId: string | null) => void;
}

function renderActiveEventIcon(event: ActiveGameEvent): React.ReactNode {
  const meta = GAME_EVENTS[event.id];
  const color = meta?.color ?? '#fbbf24';
  const props = {
    className: 'h-3.5 w-3.5 shrink-0',
    style: { color },
    'aria-hidden': true as const,
  };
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
): { variant: MysticBadgeVariant; icon: React.ReactNode } {
  if (phase === 'HUNTER_SHOT') {
    return { variant: 'crimson', icon: <Crosshair className="h-3.5 w-3.5" /> };
  }
  if (phase === 'DAY_VOTING' || phase === 'VOTE_RESULT') {
    return { variant: 'crimson', icon: <Skull className="h-3.5 w-3.5" /> };
  }
  if (isNight) {
    return { variant: 'amethyst', icon: <Moon className="h-3.5 w-3.5" /> };
  }
  return { variant: 'gold', icon: <Sun className="h-3.5 w-3.5" /> };
}

export const GameHUD: React.FC<GameHUDProps> = ({
  room,
  privateState,
  myPlayerId,
  selectedTargetIds,
  seerFlashResult,
  wolfSeerFlashResult,
  mediumFlashResult,
  detectiveFlashResult,
  voiceSnapshot,
  gameVolume,
  emoteMusicSnapshot,
  chatOpen,
  chatUnreadCount,
  onToggleChat,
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
  onLeaveRoom,
  focusedPlayerId = null,
  onFocusPlayer,
}) => {
  const { isActionPending } = useMysticApp();

  const [rolePopoverOpen, setRolePopoverOpen] = useState(false);
  const [playerDrawerOpen, setPlayerDrawerOpen] = useState(false);
  const [auraPopoverOpen, setAuraPopoverOpen] = useState(false);
  const [eventExpanded, setEventExpanded] = useState(false);
  const [leaveConfirmOpen, setLeaveConfirmOpen] = useState(false);

  const rolePopoverTitleId = useId();
  const auraPopoverTitleId = useId();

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

  const livingPlayers = useMemo(
    () => room.players.filter((p) => p.isAlive),
    [room.players]
  );

  const playerNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of room.players) {
      map.set(p.id, p.name);
    }
    return map;
  }, [room.players]);

  const getPlayerName = useCallback(
    (id: string | null | undefined): string => {
      if (!id) return 'Không rõ';
      return playerNameMap.get(id) ?? 'Không rõ';
    },
    [playerNameMap]
  );

  const werewolfTeammates = useMemo(() => {
    const ids = privateState?.werewolfTeammateIds ?? [];
    if (ids.length === 0) return [];
    const set = new Set(ids);
    return room.players.filter((p) => p.id !== myPlayerId && set.has(p.id));
  }, [room.players, privateState?.werewolfTeammateIds, myPlayerId]);

  useEffect(() => {
    if (!rolePopoverOpen && !auraPopoverOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setRolePopoverOpen(false);
        setAuraPopoverOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [rolePopoverOpen, auraPopoverOpen]);

  const canPickTargetInDrawer = Boolean(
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

  const handleOpenPlayerDrawer = useCallback(() => {
    setPlayerDrawerOpen(true);
    setRolePopoverOpen(false);
    setAuraPopoverOpen(false);
  }, []);

  const handleClosePlayerDrawer = useCallback(() => {
    setPlayerDrawerOpen(false);
  }, []);

  const handleToggleAuraPopover = useCallback(() => {
    setAuraPopoverOpen((prev) => !prev);
    setRolePopoverOpen(false);
    setPlayerDrawerOpen(false);
  }, []);

  const handleToggleRolePopover = useCallback(() => {
    setRolePopoverOpen((prev) => !prev);
    setAuraPopoverOpen(false);
    setPlayerDrawerOpen(false);
  }, []);

  const handleSelectTargetFromDrawer = useCallback(
    (targetId: string) => {
      onSelectTarget(targetId);
    },
    [onSelectTarget]
  );

  const handleConfirmLeaveRoom = useCallback(() => {
    if (isActionPending('leaveRoom')) return;
    onLeaveRoom();
  }, [isActionPending, onLeaveRoom]);

  const seerHistory = privateState?.seerHistory ?? [];
  const wolfSeerHistory = privateState?.wolfSeerHistory ?? [];
  const mediumHistory = privateState?.mediumHistory ?? [];
  const detectiveHistory = privateState?.detectiveHistory ?? [];
  const intelCount =
    seerHistory.length +
    wolfSeerHistory.length +
    mediumHistory.length +
    detectiveHistory.length +
    (privateState?.privateNotices?.length ?? 0);

  const currentAuraPose: AuraPoseId = me?.appearance?.auraPose ?? 'none';
  const currentAuraEmote: AuraEmoteId = me?.appearance?.auraEmote ?? 'none';
  const currentCharacterSkin = me?.appearance?.characterSkin ?? 'none';
  const currentSkinLabel = useMemo(() => {
    const found = CHARACTER_SKIN_OPTIONS.find(
      (skin) => skin.value === currentCharacterSkin
    );
    return found?.label ?? currentCharacterSkin;
  }, [currentCharacterSkin]);
  const isFocusedOnMe = Boolean(myPlayerId && focusedPlayerId === myPlayerId);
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
  const showMusicBanner = Boolean(
    isMusicPlaying && activeTrack && activeTrack.kind !== 'sfx'
  );
  const hasActiveAura = currentAuraPose !== 'none' || currentAuraEmote !== 'none';

  const exclusiveEmotes = useMemo(
    () => AURA_EMOTE_OPTIONS.filter((emote) => emote.characterSkin === currentCharacterSkin),
    [currentCharacterSkin]
  );
  const universalEmotes = useMemo(
    () => AURA_EMOTE_OPTIONS.filter((emote) => !emote.characterSkin),
    []
  );
  const youtubeTracks = useMemo(
    () => Object.values(EMOTE_MUSIC_TRACKS).filter((track) => Boolean(track.youtubeUrl)),
    []
  );

  const phaseTitle = phaseInfo?.title ?? room.phase;

  return (
    <>
      {/* CINEMATIC RPG PHASE TRANSITION BANNER (pointer-events-none z-[45]) */}
      <PhaseTransitionBanner
        phase={room.phase}
        dayNumber={room.dayNumber}
        activeEvent={room.activeEvent}
      />

      {/* OUTER HUD SHELL — strictly pointer-events-none z-20 so 3D CampfireScene stays clickable */}
      <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-2 sm:p-3.5 pt-safe pb-safe select-none">
        {/* SLEEK TOP HUD BAR */}
        <header className="flex w-full max-w-full flex-col gap-1.5 lg:flex-row lg:items-center lg:justify-between lg:gap-3">
          {/* LEFT: Phase Badge + Day Count + PhaseTimer + Compact Room #CODE */}
          <div className="pointer-events-auto mystic-glass flex w-full max-w-full items-center justify-between gap-2 rounded-2xl px-2.5 py-1.5 sm:px-3.5 sm:py-2 lg:w-auto">
            <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
              <MysticBadge
                variant={phaseBadgeMeta.variant}
                size="sm"
                icon={phaseBadgeMeta.icon}
                className="min-w-0 max-w-[132px] sm:max-w-[220px] overflow-hidden"
              >
                <span className="block truncate">{phaseTitle}</span>
              </MysticBadge>

              <span className="shrink-0 rounded-full border border-violet-400/25 bg-[#13162b]/85 px-2 py-0.5 text-[11px] font-bold text-[#cbd5e1] whitespace-nowrap">
                {isNight ? 'Đêm' : 'Ngày'} {room.dayNumber}
              </span>

              <span
                className="hidden sm:inline-flex shrink-0 items-center rounded-lg border border-violet-400/25 bg-[#060711]/70 px-2 py-0.5 font-mono-code text-[11px] font-bold tracking-wider text-violet-200"
                title={`Mã phòng ${room.roomCode}`}
              >
                #{room.roomCode}
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <span className="sm:hidden rounded-md border border-violet-400/25 bg-[#060711]/70 px-1.5 py-0.5 font-mono-code text-[10px] font-bold tracking-wider text-violet-200">
                #{room.roomCode}
              </span>
              <div className="sm:hidden">
                <PhaseTimer
                  phaseEndsAt={room.phaseEndsAt}
                  phaseDurationSec={room.phaseDurationSec}
                  isNight={isNight}
                  variant="compact"
                />
              </div>
              <div className="hidden sm:block">
                <PhaseTimer
                  phaseEndsAt={room.phaseEndsAt}
                  phaseDurationSec={room.phaseDurationSec}
                  isNight={isNight}
                  variant="hud"
                />
              </div>
            </div>
          </div>

          {/* RIGHT: My Role Pill + Players Drawer + Chat Drawer + Aura + Voice + Leave (no outer backdrop-filter so VoiceAudioControls fixed mobile popover stays viewport-anchored) */}
          <div className="pointer-events-auto flex w-full max-w-full flex-wrap items-center justify-between gap-1.5 sm:justify-end lg:w-auto">
            {/* My Role Pill */}
            {privateState && myRoleInfo && (
              <button
                type="button"
                onClick={handleToggleRolePopover}
                aria-expanded={rolePopoverOpen}
                aria-label="Xem chi tiết vai trò và nhật ký tình báo"
                title={`Vai trò: ${myRoleInfo.name} — Nhấn để xem chi tiết`}
                className={`relative inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-1.5 rounded-2xl border px-2.5 sm:px-3 text-xs font-bold backdrop-blur-md transition-[background-color,border-color,transform] duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                  rolePopoverOpen
                    ? 'border-amber-400/75 bg-amber-500/20 text-amber-100 shadow-[0_0_16px_-6px_rgba(245,158,11,0.5)]'
                    : 'border-violet-400/35 bg-[#0c0e1d]/85 text-[#f1f5f9] hover:border-amber-400/50 hover:bg-[#13162b]'
                }`}
              >
                <span style={{ color: myRoleInfo.color }} className="shrink-0">
                  {renderRoleIconByKey(myRoleInfo.iconKey, 'h-4 w-4')}
                </span>
                <span className="max-w-[84px] truncate sm:max-w-[130px]">
                  {myRoleInfo.name}
                </span>
                {intelCount > 0 && (
                  <span
                    className="flex h-4 min-w-[16px] items-center justify-center rounded-full bg-amber-400 px-1 font-mono-code text-[10px] font-bold text-[#060711]"
                    aria-label={`${intelCount} mục nhật ký`}
                  >
                    {intelCount}
                  </span>
                )}
              </button>
            )}

            <div className="ml-auto flex flex-wrap items-center justify-end gap-1.5">
              {/* Players Drawer Toggle Button */}
              <button
                type="button"
                onClick={() => {
                  setPlayerDrawerOpen((prev) => !prev);
                  setRolePopoverOpen(false);
                  setAuraPopoverOpen(false);
                }}
                aria-expanded={playerDrawerOpen}
                aria-label="Mở danh sách người chơi và bảng bỏ phiếu"
                title="Danh sách người chơi"
                className={`inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-1.5 rounded-2xl border px-2.5 text-xs font-bold backdrop-blur-md transition-[background-color,border-color,transform] duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                  playerDrawerOpen
                    ? 'border-violet-300/70 bg-violet-600/35 text-white'
                    : 'border-violet-500/30 bg-[#0c0e1d]/85 text-[#f1f5f9] hover:border-violet-400/60 hover:bg-[#13162b]'
                }`}
              >
                <Users className="h-4 w-4 shrink-0 text-violet-300" aria-hidden="true" />
                <span className="font-mono-code text-[11px] tabular-nums text-emerald-300">
                  {livingPlayers.length}/{room.players.length}
                </span>
              </button>

              {/* Chat Drawer Toggle Button (Desktop & Mobile) */}
              <button
                type="button"
                onClick={onToggleChat}
                aria-expanded={chatOpen}
                aria-label="Mở khung trò chuyện"
                title="Kênh trò chuyện"
                className={`relative inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-1.5 rounded-2xl border px-2.5 text-xs font-bold backdrop-blur-md transition-[background-color,border-color,transform] duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                  chatOpen
                    ? 'border-amber-400/70 bg-amber-500/20 text-amber-100'
                    : 'border-violet-500/30 bg-[#0c0e1d]/85 text-[#f1f5f9] hover:border-amber-400/50 hover:bg-[#13162b]'
                }`}
              >
                <MessageSquare className="h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
                <span className="hidden xl:inline whitespace-nowrap">Chat</span>
                {chatUnreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-rose-500 px-1 font-mono-code text-[10px] font-bold text-white ring-2 ring-[#060711]">
                    {chatUnreadCount > 99 ? '99+' : chatUnreadCount}
                  </span>
                )}
              </button>

              {/* Aura & Emote Quick Trigger */}
              <button
                type="button"
                data-testid="hud-aura-btn"
                onClick={handleToggleAuraPopover}
                aria-expanded={auraPopoverOpen}
                aria-label="Tư thế Aura và Emote"
                title="Tư thế Aura & Emote"
                className={`inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-1 rounded-2xl border px-2.5 text-xs font-bold backdrop-blur-md transition-[background-color,border-color,transform] duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                  auraPopoverOpen || hasActiveAura || showMusicBanner
                    ? 'border-violet-300/75 bg-violet-500/25 text-violet-100'
                    : 'border-violet-500/30 bg-[#0c0e1d]/85 text-[#cbd5e1] hover:border-violet-400/60 hover:bg-[#13162b] hover:text-white'
                }`}
              >
                <Sparkles
                  className={`h-4 w-4 shrink-0 ${
                    showMusicBanner
                      ? 'animate-mystic-pulse motion-reduce:animate-none text-amber-300'
                      : 'text-violet-300'
                  }`}
                  aria-hidden="true"
                />
                <span className="hidden xl:inline whitespace-nowrap">Aura</span>
              </button>

              {/* Quick Dual-Form Switch Button */}
              {dualFormMeta && (
                <button
                  type="button"
                  data-testid="hud-form-toggle-btn"
                  onClick={() => onSetAuraState({ auraEmote: dualFormMeta.toggleEmote })}
                  aria-label={`Đổi dạng (${dualFormMeta.forms[currentFormIndex].label})`}
                  title={`Đổi dạng: ${dualFormMeta.forms[currentFormIndex].label}`}
                  className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-1 rounded-2xl border border-rose-400/45 bg-rose-950/75 px-2.5 text-xs font-bold text-rose-100 backdrop-blur-md transition hover:border-rose-300/75 hover:bg-rose-900/75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                >
                  <RefreshCw className="h-3.5 w-3.5 shrink-0 text-rose-300" aria-hidden="true" />
                  <span className="hidden xl:inline whitespace-nowrap">
                    Form {currentFormIndex}
                  </span>
                </button>
              )}

              {/* Voice & Audio Controls */}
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

              {/* Leave Room Button (opens MysticConfirmModal) */}
              <button
                type="button"
                onClick={() => {
                  setRolePopoverOpen(false);
                  setAuraPopoverOpen(false);
                  setPlayerDrawerOpen(false);
                  setLeaveConfirmOpen(true);
                }}
                aria-label="Rời phòng"
                title="Rời phòng"
                className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-1.5 rounded-2xl border border-rose-500/35 bg-[#1b0b14]/85 px-2.5 text-xs font-semibold text-rose-200 backdrop-blur-md transition hover:border-rose-400/65 hover:bg-rose-900/70 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              >
                <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="hidden xl:inline whitespace-nowrap">Rời phòng</span>
              </button>
            </div>
          </div>
        </header>

        {/* CENTER DRAMATIC BANNERS & ACTIVE EVENT PILL */}
        <div className="pointer-events-none flex max-w-full flex-col items-center gap-2 px-1">
          {/* Active Event Pill */}
          {room.activeEvent && (
            <div className="pointer-events-auto flex max-w-full flex-col items-center">
              <button
                type="button"
                onClick={() => setEventExpanded((prev) => !prev)}
                aria-expanded={eventExpanded}
                className={`inline-flex min-h-[36px] max-w-[92vw] items-center gap-2 rounded-full border px-3.5 py-1 text-xs font-bold shadow-lg backdrop-blur-md transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                  GAME_EVENTS[room.activeEvent.id]?.badgeClass ??
                  'border-amber-400/40 bg-[#0c0e1d]/90 text-amber-100'
                }`}
              >
                {renderActiveEventIcon(room.activeEvent)}
                <span className="truncate">Sự kiện: {room.activeEvent.title}</span>
              </button>
              {eventExpanded && (
                <MysticCard
                  variant="strong"
                  glow="gold"
                  padding="sm"
                  className="mt-1.5 max-w-[92vw] sm:max-w-md text-center text-xs text-[#cbd5e1] animate-mystic-fade-in"
                >
                  {room.activeEvent.description}
                </MysticCard>
              )}
            </div>
          )}

          {/* MORNING_ANNOUNCEMENT Banner */}
          {room.phase === 'MORNING_ANNOUNCEMENT' && room.morningAnnouncement?.message && (
            <MysticCard
              variant="strong"
              glow="gold"
              padding="md"
              className="pointer-events-auto max-w-[92vw] sm:max-w-xl text-center animate-mystic-scale-in"
            >
              <div className="mb-1.5 flex items-center justify-center gap-2 text-amber-300">
                <Sun className="h-4 w-4 text-amber-400" aria-hidden="true" />
                <span className="font-mystic text-xs font-bold uppercase tracking-widest">
                  Thông Báo Bình Minh
                </span>
                <Flame className="h-4 w-4 text-amber-400" aria-hidden="true" />
              </div>
              <p className="text-sm sm:text-base font-semibold leading-relaxed text-[#f1f5f9]">
                {room.morningAnnouncement.message}
              </p>
            </MysticCard>
          )}

          {/* VOTE_RESULT Banner */}
          {room.phase === 'VOTE_RESULT' && room.voteResult?.message && (
            <MysticCard
              variant="strong"
              glow="crimson"
              padding="md"
              className="pointer-events-auto max-w-[92vw] sm:max-w-xl text-center animate-mystic-scale-in"
            >
              <div className="mb-1.5 flex items-center justify-center gap-2 text-rose-300">
                <Skull className="h-4 w-4 text-rose-400" aria-hidden="true" />
                <span className="font-mystic text-xs font-bold uppercase tracking-widest">
                  Kết Quả Bỏ Phiếu
                </span>
              </div>
              <p className="text-sm sm:text-base font-semibold leading-relaxed text-[#f1f5f9]">
                {room.voteResult.message}
              </p>
            </MysticCard>
          )}

          {/* Seer Flash Result */}
          {seerFlashResult && (
            <MysticCard
              variant="strong"
              glow={seerFlashResult.isWerewolf ? 'crimson' : 'emerald'}
              padding="sm"
              className="pointer-events-auto max-w-[92vw] sm:max-w-lg px-5 py-3 text-center animate-mystic-scale-in"
            >
              <div className="mb-1 flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-widest text-violet-200">
                <Eye className="h-4 w-4 text-violet-300" aria-hidden="true" />
                <span className="font-mystic">Thị Kiến Tiên Tri</span>
              </div>
              <p className="text-sm sm:text-base font-bold text-[#f1f5f9]">
                {seerFlashResult.targetName} thuộc{' '}
                <span
                  className={
                    seerFlashResult.isWerewolf ? 'text-rose-400' : 'text-emerald-400'
                  }
                >
                  {seerFlashResult.isWerewolf ? 'PHE ÁC (Ma Sói)' : 'PHE THIỆN'}
                </span>
              </p>
            </MysticCard>
          )}

          {/* Wolf Seer Flash Result */}
          {wolfSeerFlashResult && (
            <MysticCard
              variant="strong"
              glow="amethyst"
              padding="sm"
              className="pointer-events-auto max-w-[92vw] sm:max-w-lg px-5 py-3 text-center animate-mystic-scale-in"
            >
              <div className="mb-1 flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-widest text-violet-200">
                <Sparkles className="h-4 w-4 text-fuchsia-400" aria-hidden="true" />
                <span className="font-mystic">Sói Tiên Tri — Kết Quả Soi</span>
              </div>
              <p className="text-sm sm:text-base font-bold text-[#f1f5f9]">
                {wolfSeerFlashResult.targetName} là{' '}
                <span className="text-amber-300 underline decoration-violet-400/70 underline-offset-4">
                  {ROLE_INFO[wolfSeerFlashResult.role]?.name ?? wolfSeerFlashResult.roleName}
                </span>
              </p>
            </MysticCard>
          )}

          {/* Medium Flash Result */}
          {mediumFlashResult && (
            <MysticCard
              variant="strong"
              glow="amethyst"
              padding="sm"
              className="pointer-events-auto max-w-[92vw] sm:max-w-lg px-5 py-3 text-center animate-mystic-scale-in"
            >
              <div className="mb-1 flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-widest text-violet-200">
                <Sparkles className="h-4 w-4 text-violet-300" aria-hidden="true" />
                <span className="font-mystic">Cô Đồng — Linh Hồn Trả Lời</span>
              </div>
              <p className="text-sm sm:text-base font-bold text-[#f1f5f9]">
                {mediumFlashResult.targetName} là{' '}
                <span className="text-amber-300">
                  {ROLE_INFO[mediumFlashResult.role]?.name ?? mediumFlashResult.roleName}
                </span>
              </p>
            </MysticCard>
          )}

          {/* Detective Flash Result */}
          {detectiveFlashResult && (
            <MysticCard
              variant="strong"
              glow={detectiveFlashResult.sameFaction ? 'emerald' : 'crimson'}
              padding="sm"
              className="pointer-events-auto max-w-[92vw] sm:max-w-lg px-5 py-3 text-center animate-mystic-scale-in"
            >
              <div className="mb-1 flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-widest text-sky-200">
                <Search className="h-4 w-4 text-sky-300" aria-hidden="true" />
                <span className="font-mystic">Thám Tử — Kết Quả Đối Chiếu</span>
              </div>
              <p className="text-sm sm:text-base font-bold text-[#f1f5f9]">
                {detectiveFlashResult.targetNames[0]} &amp; {detectiveFlashResult.targetNames[1]}:{' '}
                <span
                  className={
                    detectiveFlashResult.sameFaction ? 'text-emerald-400' : 'text-rose-400'
                  }
                >
                  {detectiveFlashResult.sameFaction ? 'CÙNG PHE' : 'KHÁC PHE'}
                </span>
              </p>
            </MysticCard>
          )}

          {/* Silenced Notice Pill */}
          {isDay && isSilenced && (
            <div className="pointer-events-auto inline-flex max-w-[92vw] items-center gap-2 rounded-full border border-violet-400/50 bg-[#0c0e1d]/90 px-3.5 py-1.5 text-xs font-semibold text-violet-100 shadow-lg backdrop-blur-md">
              <VolumeX className="h-4 w-4 shrink-0 text-violet-300" aria-hidden="true" />
              <span>
                Bạn bị Pháp Sư Câm yểm bùa hôm nay (khóa chat &amp; mic, vẫn bỏ phiếu được)
              </span>
            </div>
          )}
        </div>

        {/* SMART BOTTOM ACTION DOCK */}
        <footer className="pointer-events-none flex w-full max-w-full justify-center">
          <InGameActionDock
            room={room}
            privateState={privateState}
            myPlayerId={myPlayerId}
            selectedTargetIds={selectedTargetIds}
            hasActiveAura={hasActiveAura}
            showMusicBanner={showMusicBanner}
            auraPopoverOpen={auraPopoverOpen}
            onToggleAura={handleToggleAuraPopover}
            onOpenPlayerDrawer={handleOpenPlayerDrawer}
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
            onSubmitHunterShot={onSubmitHunterShot}
            onMayorReveal={onMayorReveal}
            onSkipDiscussion={onSkipDiscussion}
            onSubmitDayVote={onSubmitDayVote}
          />
        </footer>
      </div>

      {/* ROLE DETAIL & PRIVATE INTELLIGENCE POPOVER (z-30) */}
      {rolePopoverOpen && privateState && myRoleInfo && (
        <div
          className="fixed inset-0 z-30 flex items-start justify-end p-2 sm:p-4 pt-[6.75rem] lg:pt-[4.75rem] bg-[#060711]/40 backdrop-blur-[4px]"
          onClick={(event) => {
            if (event.target === event.currentTarget) setRolePopoverOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={rolePopoverTitleId}
            className="w-full max-w-sm max-h-[74dvh] flex flex-col overflow-hidden rounded-2xl mystic-glass-strong mystic-border-glow animate-mystic-scale-in"
          >
            <div className="flex items-center justify-between gap-3 border-b border-violet-500/20 px-4 py-3 shrink-0">
              <div className="flex min-w-0 items-center gap-2.5">
                <div
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-violet-400/30 bg-violet-500/15"
                  style={{ color: myRoleInfo.color }}
                >
                  {renderRoleIconByKey(myRoleInfo.iconKey, 'h-5 w-5')}
                </div>
                <div className="min-w-0">
                  <h3
                    id={rolePopoverTitleId}
                    className="font-mystic truncate text-base font-bold"
                    style={{ color: myRoleInfo.color }}
                  >
                    {myRoleInfo.name}
                  </h3>
                  <p className="text-[11px] font-medium text-[#94a3b8]">
                    {myRoleInfo.factionLabel}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setRolePopoverOpen(false)}
                aria-label="Đóng chi tiết vai trò"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-[#cbd5e1] transition hover:bg-violet-500/20 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto overscroll-contain p-4 space-y-3 text-xs">
              <p className="leading-relaxed text-[#cbd5e1]">{myRoleInfo.description}</p>

              {/* Status & Private State Badges */}
              <div className="space-y-1.5">
                {werewolfTeammates.length > 0 && (
                  <div className="rounded-xl border border-rose-500/35 bg-rose-950/35 px-3 py-2 text-rose-100">
                    <div className="mb-0.5 flex items-center gap-1.5 font-bold text-rose-300">
                      <Skull className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Đồng đội Ma Sói:</span>
                    </div>
                    <p>{werewolfTeammates.map((w) => w.name).join(', ')}</p>
                  </div>
                )}

                {privateState.loverName && (
                  <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-pink-500/35 bg-pink-950/35 px-3 py-2 font-semibold text-pink-100">
                    <Heart
                      className="h-3.5 w-3.5 fill-pink-400 text-pink-400 shrink-0"
                      aria-hidden="true"
                    />
                    <span>Cặp Đôi với {privateState.loverName}</span>
                    {privateState.loversMixedFaction && (
                      <MysticBadge variant="crimson" size="xs" className="ml-auto">
                        Phe Thứ 3
                      </MysticBadge>
                    )}
                  </div>
                )}

                {privateState.turnedWerewolf && (
                  <div className="flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-950/45 px-3 py-2 font-semibold text-rose-100">
                    <Flame className="h-3.5 w-3.5 text-amber-400 shrink-0" aria-hidden="true" />
                    <span>Đã hóa Ma Sói — Hành động cùng bầy Sói</span>
                  </div>
                )}

                {privateState.role === 'ELDER' && (
                  <div className="flex items-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-950/35 px-3 py-2 font-semibold text-emerald-100">
                    <Shield className="h-3.5 w-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
                    <span>Mạng Già Làng: {privateState.elderLives ?? 2}/2</span>
                  </div>
                )}

                {privateState.role === 'WITCH' && (
                  <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-950/25 px-3 py-2">
                    <FlaskConical
                      className="h-3.5 w-3.5 text-emerald-400 shrink-0"
                      aria-hidden="true"
                    />
                    <span className="font-semibold text-emerald-100">Bình thuốc:</span>
                    <MysticBadge
                      variant={privateState.witchPotions.hasHeal ? 'emerald' : 'slate'}
                      size="xs"
                    >
                      Cứu: {privateState.witchPotions.hasHeal ? 'Còn' : 'Hết'}
                    </MysticBadge>
                    <MysticBadge
                      variant={privateState.witchPotions.hasPoison ? 'amethyst' : 'slate'}
                      size="xs"
                    >
                      Độc: {privateState.witchPotions.hasPoison ? 'Còn' : 'Hết'}
                    </MysticBadge>
                  </div>
                )}

                {privateState.villagerPowersDisabled && (
                  <div className="flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-950/45 px-3 py-2 font-semibold text-amber-100">
                    <AlertTriangle
                      className="h-3.5 w-3.5 text-amber-400 shrink-0"
                      aria-hidden="true"
                    />
                    <span>Chức năng phe Dân đã bị vô hiệu hóa</span>
                  </div>
                )}

                {privateState.dousedPlayerIds.length > 0 && (
                  <div className="rounded-xl border border-amber-500/35 bg-amber-950/30 px-3 py-2 text-amber-100">
                    <div className="mb-0.5 flex items-center gap-1.5 font-semibold">
                      <Droplets className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                      <span>Mục tiêu đã tẩm xăng:</span>
                    </div>
                    <p className="text-amber-200/90">
                      {privateState.dousedPlayerIds.map((id) => getPlayerName(id)).join(', ')}
                    </p>
                  </div>
                )}

                {(privateState.isCharmed || privateState.charmedPeerNames.length > 0) && (
                  <div className="rounded-xl border border-fuchsia-500/35 bg-fuchsia-950/30 px-3 py-2 text-fuchsia-100">
                    <div className="mb-0.5 flex items-center gap-1.5 font-semibold">
                      <Music className="h-3.5 w-3.5 text-fuchsia-400" aria-hidden="true" />
                      <span>
                        {privateState.role === 'PIPER'
                          ? 'Người đã bị mê hoặc:'
                          : 'Bạn đang bị thôi miên — Đồng minh:'}
                      </span>
                    </div>
                    <p className="text-fuchsia-200/90">
                      {privateState.charmedPeerNames.length > 0
                        ? privateState.charmedPeerNames.join(', ')
                        : 'Chưa có người nào khác'}
                    </p>
                  </div>
                )}
              </div>

              {/* Private Intelligence Log */}
              {intelCount > 0 && (
                <div className="space-y-2 border-t border-violet-500/20 pt-3">
                  <div className="flex items-center gap-1.5 font-bold uppercase tracking-wider text-amber-300">
                    <ScrollText className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Nhật ký tình báo riêng</span>
                  </div>

                  {seerHistory.map((item, idx) => (
                    <div
                      key={`seer-${idx}`}
                      className="rounded-xl border border-violet-500/20 bg-[#13162b]/85 px-3 py-2 text-[#cbd5e1]"
                    >
                      <span className="font-mono-code text-amber-300">Đêm {item.dayNumber}: </span>
                      Soi <strong className="text-white">{item.targetName}</strong> →{' '}
                      <strong
                        className={item.isWerewolf ? 'text-rose-400' : 'text-emerald-400'}
                      >
                        {item.isWerewolf ? 'Ma Sói' : 'Không phải Sói'}
                      </strong>
                    </div>
                  ))}

                  {wolfSeerHistory.map((item, idx) => (
                    <div
                      key={`wseer-${idx}`}
                      className="rounded-xl border border-violet-500/30 bg-violet-950/30 px-3 py-2 text-violet-100"
                    >
                      <span className="font-mono-code text-violet-300">
                        Đêm {item.dayNumber}:{' '}
                      </span>
                      <strong>{item.targetName}</strong> là{' '}
                      <strong className="text-amber-300">
                        {ROLE_INFO[item.role]?.name ?? item.roleName}
                      </strong>
                    </div>
                  ))}

                  {mediumHistory.map((item, idx) => (
                    <div
                      key={`med-${idx}`}
                      className="rounded-xl border border-violet-500/30 bg-violet-950/30 px-3 py-2 text-violet-100"
                    >
                      <span className="font-mono-code text-violet-300">
                        Đêm {item.dayNumber}:{' '}
                      </span>
                      Hồn của <strong>{item.targetName}</strong> là{' '}
                      <strong className="text-amber-300">
                        {ROLE_INFO[item.role]?.name ?? item.roleName}
                      </strong>
                    </div>
                  ))}

                  {detectiveHistory.map((item, idx) => (
                    <div
                      key={`det-${idx}`}
                      className="rounded-xl border border-sky-500/30 bg-sky-950/25 px-3 py-2 text-sky-100"
                    >
                      <span className="font-mono-code text-sky-300">Đêm {item.dayNumber}: </span>
                      <strong>{item.targetNames[0]}</strong> &amp;{' '}
                      <strong>{item.targetNames[1]}</strong> →{' '}
                      <strong
                        className={item.sameFaction ? 'text-emerald-400' : 'text-rose-400'}
                      >
                        {item.sameFaction ? 'CÙNG PHE' : 'KHÁC PHE'}
                      </strong>
                    </div>
                  ))}

                  {privateState.privateNotices.map((notice, idx) => (
                    <div
                      key={`notice-${idx}`}
                      className="rounded-xl border border-amber-500/30 bg-amber-950/25 px-3 py-2 text-amber-100"
                    >
                      {notice}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* AURA-FARMING POSE & EMOTE QUICK POPOVER (z-30) */}
      {auraPopoverOpen && (
        <div
          className="fixed inset-0 z-30 flex items-start justify-end p-2 sm:p-4 pt-[6.75rem] lg:pt-[4.75rem] bg-[#060711]/40 backdrop-blur-[4px]"
          onClick={(event) => {
            if (event.target === event.currentTarget) setAuraPopoverOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={auraPopoverTitleId}
            className="w-full max-w-sm max-h-[74dvh] flex flex-col overflow-hidden rounded-2xl mystic-glass-strong mystic-border-glow animate-mystic-scale-in"
          >
            <div className="flex items-center justify-between gap-3 border-b border-violet-500/20 px-4 py-3 shrink-0">
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-violet-400/30 bg-violet-500/15 text-violet-300">
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h3
                    id={auraPopoverTitleId}
                    className="font-mystic truncate text-sm font-bold text-[#f1f5f9]"
                  >
                    Tư Thế Aura &amp; Emote
                  </h3>
                  <p className="text-[11px] text-[#94a3b8]">
                    Hiển thị trực tiếp cho cả bàn chơi
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAuraPopoverOpen(false)}
                aria-label="Đóng bảng Aura và Emote"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-[#cbd5e1] transition hover:bg-violet-500/20 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto overscroll-contain p-4 space-y-4">
              {onFocusPlayer && me && (
                <button
                  type="button"
                  data-testid="aura-focus-self-btn"
                  onClick={() => {
                    if (isFocusedOnMe) {
                      onFocusPlayer(null);
                    } else {
                      onFocusPlayer(myPlayerId);
                      setAuraPopoverOpen(false);
                    }
                  }}
                  aria-pressed={isFocusedOnMe}
                  className={`flex min-h-[42px] w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs font-bold transition-[background-color,border-color,transform] duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                    isFocusedOnMe
                      ? 'border-amber-400/80 bg-amber-500/20 text-amber-100 shadow-[0_0_16px_-6px_rgba(245,158,11,0.5)]'
                      : 'border-violet-400/35 bg-gradient-to-r from-violet-950/75 via-[#13162b]/90 to-amber-950/35 text-violet-100 hover:border-amber-400/60 hover:text-amber-100'
                  }`}
                >
                  <span className="inline-flex items-center gap-2 min-w-0">
                    <ZoomIn className="h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
                    <span className="truncate">
                      {isFocusedOnMe
                        ? 'Đang soi bản thân · Quay lại toàn cảnh'
                        : 'Soi bản thân (Cận cảnh 3D)'}
                    </span>
                  </span>
                  <MysticBadge variant={isFocusedOnMe ? 'gold' : 'amethyst'} size="xs">
                    {isFocusedOnMe ? 'Đang soi' : 'Zoom'}
                  </MysticBadge>
                </button>
              )}

              {showMusicBanner && activeTrack && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-violet-400/40 bg-violet-950/45 px-3 py-2.5">
                  <div className="flex min-w-0 items-center gap-2">
                    <Music
                      className="h-4 w-4 shrink-0 animate-mystic-pulse motion-reduce:animate-none text-violet-300"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <MysticBadge variant="emerald" size="xs">
                          Đang phát
                        </MysticBadge>
                        {emoteMusicSnapshot?.ducked && (
                          <MysticBadge variant="gold" size="xs">
                            Giảm âm
                          </MysticBadge>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-xs font-bold text-white">
                        {activeTrack.title}
                      </p>
                      <p className="truncate text-[11px] text-[#cbd5e1]">{activeTrack.artist}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSetAuraState({ auraEmote: 'none' })}
                    className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl border border-rose-400/50 bg-rose-500/20 px-3 py-1.5 text-xs font-bold text-rose-100 transition hover:bg-rose-500/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                  >
                    <Square className="h-3 w-3 fill-current" aria-hidden="true" />
                    <span>Dừng</span>
                  </button>
                </div>
              )}

              {dualFormMeta && (
                <div className="space-y-2 rounded-xl border border-rose-400/35 bg-rose-950/30 px-3 py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-rose-100">
                      <RefreshCw className="h-3.5 w-3.5 text-rose-300 shrink-0" aria-hidden="true" />
                      <span>Chuyển Đổi Hình Dạng</span>
                    </div>
                    <MysticBadge variant="crimson" size="xs">
                      Form {currentFormIndex}
                    </MysticBadge>
                  </div>
                  <p className="text-[11px] text-[#cbd5e1]">
                    Đang dùng:{' '}
                    <strong className="text-amber-300">
                      {dualFormMeta.forms[currentFormIndex].label}
                    </strong>
                  </p>
                  <button
                    type="button"
                    onClick={() => onSetAuraState({ auraEmote: dualFormMeta.toggleEmote })}
                    className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl border border-rose-400/45 bg-rose-500/25 px-3 py-2 text-xs font-bold text-rose-50 transition hover:bg-rose-500/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      Đổi sang {dualFormMeta.forms[currentFormIndex === 0 ? 1 : 0].label}
                    </span>
                  </button>
                </div>
              )}

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#94a3b8]">
                    Tư thế Aura-Farming
                  </span>
                  <span className="text-[11px] font-semibold text-amber-300">
                    {AURA_POSE_OPTIONS.find((p) => p.value === currentAuraPose)?.label ??
                      'Tự nhiên'}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {AURA_POSE_OPTIONS.map((pose) => {
                    const active = currentAuraPose === pose.value;
                    return (
                      <button
                        key={pose.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onSetAuraState({ auraPose: pose.value })}
                        className={`flex min-h-[44px] items-center gap-2 rounded-xl border px-2.5 py-1.5 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                          active
                            ? 'border-amber-400/80 bg-amber-500/20 text-amber-100'
                            : 'border-violet-500/20 bg-[#13162b]/80 text-[#cbd5e1] hover:border-violet-400/50'
                        }`}
                      >
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full border border-white/40"
                          style={{
                            backgroundColor: pose.accentColor,
                            boxShadow: active ? `0 0 8px ${pose.accentColor}` : undefined,
                          }}
                          aria-hidden="true"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-xs font-bold">{pose.label}</div>
                          <div className="truncate text-[10px] text-[#94a3b8]">{pose.tag}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {exclusiveEmotes.length > 0 && (
                <div>
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-200">
                      <Zap className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                      <span>Chiêu Cuối Độc Quyền</span>
                    </span>
                    <span className="truncate text-[11px] font-semibold text-violet-200">
                      {currentSkinLabel}
                    </span>
                  </div>
                  <div className="space-y-2">
                    {exclusiveEmotes.map((emote) => {
                      const active = currentAuraEmote === emote.value;
                      const track = emote.trackId ? EMOTE_MUSIC_TRACKS[emote.trackId] : null;
                      const signatureSpec = CHARACTER_SIGNATURE_META[emote.value];

                      if (signatureSpec) {
                        return (
                          <button
                            key={emote.value}
                            type="button"
                            data-testid={`hud-signature-emote-${emote.value}`}
                            aria-pressed={active}
                            onClick={() => onSetAuraState({ auraEmote: emote.value })}
                            style={{
                              borderColor: active
                                ? signatureSpec.secondaryColor
                                : `${signatureSpec.accentColor}88`,
                              boxShadow: active
                                ? `0 0 24px -6px ${signatureSpec.accentColor}, 0 0 14px -4px rgba(251,191,36,0.55)`
                                : `0 8px 22px -10px ${signatureSpec.accentColor}88`,
                            }}
                            className={`mystic-card-foil mystic-btn-sheen group relative flex w-full flex-col gap-1.5 overflow-hidden rounded-xl border px-3.5 py-2.5 text-left transition-[transform,background-color,border-color] duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                              active
                                ? 'bg-gradient-to-br from-amber-500/25 via-violet-700/35 to-[#13162b]/95 text-amber-50'
                                : 'bg-gradient-to-br from-amber-500/12 via-violet-950/75 to-[#0c0e1d]/95 text-[#f1f5f9] hover:from-amber-500/20 hover:via-violet-900/65'
                            }`}
                          >
                            <div className="relative z-10 flex w-full items-center justify-between gap-2">
                              <div className="flex min-w-0 items-center gap-2">
                                <span
                                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-amber-300/60 bg-amber-500/20 text-amber-300 shadow-sm"
                                  style={{
                                    boxShadow: `0 0 12px -2px ${signatureSpec.accentColor}`,
                                  }}
                                  aria-hidden="true"
                                >
                                  <Sparkles className="h-3.5 w-3.5" />
                                </span>
                                <div className="min-w-0">
                                  <div className="truncate text-xs font-extrabold tracking-wide text-amber-100">
                                    {emote.label}
                                  </div>
                                  {track && (
                                    <div className="truncate text-[10px] font-medium text-violet-200/90">
                                      {track.title}
                                    </div>
                                  )}
                                </div>
                              </div>
                              <div className="flex shrink-0 items-center gap-1">
                                <span
                                  className="inline-flex items-center gap-1 rounded-full border border-amber-300/45 bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-amber-200"
                                  title="Kèm thoại Nhật & SFX"
                                >
                                  <Volume2 className="h-2.5 w-2.5" aria-hidden="true" />
                                  <span>Voice</span>
                                </span>
                                {active && (
                                  <CheckCircle2
                                    className="h-4 w-4 shrink-0 text-amber-300"
                                    aria-hidden="true"
                                  />
                                )}
                              </div>
                            </div>

                            {/* Japanese & Vietnamese Signature Subtitle Preview */}
                            <div className="relative z-10 rounded-lg border border-violet-400/25 bg-[#060711]/70 px-2.5 py-1.5 space-y-0.5">
                              <p
                                className="text-[11px] font-bold leading-snug text-white line-clamp-2"
                                style={{
                                  textShadow: `0 0 10px ${signatureSpec.accentColor}80`,
                                }}
                              >
                                「{signatureSpec.japaneseLine}」
                              </p>
                              <p className="text-[10px] font-medium leading-snug text-amber-200/90 line-clamp-2">
                                {signatureSpec.vietnameseLine}
                              </p>
                            </div>
                          </button>
                        );
                      }

                      return (
                        <button
                          key={emote.value}
                          type="button"
                          aria-pressed={emote.isFormToggle ? undefined : active}
                          onClick={() => onSetAuraState({ auraEmote: emote.value })}
                          className={`flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border px-3 py-1.5 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                            active
                              ? 'border-rose-400/80 bg-rose-500/20 text-rose-100'
                              : 'border-violet-500/20 bg-[#13162b]/80 text-[#cbd5e1] hover:border-rose-400/45'
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full border border-white/40"
                              style={{
                                backgroundColor: emote.accentColor,
                                boxShadow: active ? `0 0 8px ${emote.accentColor}` : undefined,
                              }}
                              aria-hidden="true"
                            />
                            <div className="min-w-0">
                              <div className="truncate text-xs font-bold">{emote.label}</div>
                              {track && (
                                <div className="truncate text-[10px] text-rose-200/90">
                                  {track.title}
                                </div>
                              )}
                            </div>
                          </div>
                          {emote.isFormToggle ? (
                            <RefreshCw
                              className="h-4 w-4 shrink-0 text-rose-300"
                              aria-hidden="true"
                            />
                          ) : active ? (
                            <CheckCircle2
                              className="h-4 w-4 shrink-0 text-rose-300"
                              aria-hidden="true"
                            />
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#94a3b8]">
                    Emote &amp; Nhạc Nền
                  </span>
                  <span className="text-[11px] font-semibold text-violet-300">
                    {currentEmoteMeta.label}
                  </span>
                </div>
                <div className="space-y-1.5">
                  {universalEmotes.map((emote) => {
                    const active = currentAuraEmote === emote.value;
                    const track = emote.trackId ? EMOTE_MUSIC_TRACKS[emote.trackId] : null;
                    return (
                      <button
                        key={emote.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onSetAuraState({ auraEmote: emote.value })}
                        className={`flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border px-3 py-1.5 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                          active
                            ? 'border-violet-400/80 bg-violet-500/25 text-violet-100'
                            : 'border-violet-500/20 bg-[#13162b]/80 text-[#cbd5e1] hover:border-violet-400/45'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full border border-white/40"
                            style={{
                              backgroundColor: emote.accentColor,
                              boxShadow: active ? `0 0 8px ${emote.accentColor}` : undefined,
                            }}
                            aria-hidden="true"
                          />
                          <div className="min-w-0">
                            <div className="truncate text-xs font-bold">{emote.label}</div>
                            {track && (
                              <div className="truncate text-[10px] text-violet-200/90">
                                {track.title}
                              </div>
                            )}
                          </div>
                        </div>
                        {active && (
                          <CheckCircle2
                            className="h-4 w-4 shrink-0 text-violet-300"
                            aria-hidden="true"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {youtubeTracks.length > 0 && (
                <div className="border-t border-violet-500/20 pt-3">
                  <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#94a3b8]">
                    <Music className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                    <span>Nhạc gốc tham chiếu</span>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    {youtubeTracks.map((track) => (
                      <a
                        key={track.id}
                        href={track.youtubeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[36px] items-center justify-between gap-2 rounded-xl border border-violet-500/20 bg-[#13162b]/80 px-2.5 py-1.5 text-[11px] font-medium text-[#cbd5e1] transition hover:border-amber-400/50 hover:text-amber-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                      >
                        <span className="truncate">
                          {track.title} — {track.artist}
                        </span>
                        <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-75" aria-hidden="true" />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SLIDE-OVER PLAYER DRAWER (MysticDrawer, side="left", z-40) */}
      <InGamePlayerDrawer
        open={playerDrawerOpen}
        onClose={handleClosePlayerDrawer}
        room={room}
        privateState={privateState}
        myPlayerId={myPlayerId}
        selectedTargetIds={selectedTargetIds}
        canPickTarget={canPickTargetInDrawer}
        disabledTargetIds={nightPrompt?.disabledTargetIds}
        maxTargetCount={maxTargetCount}
        onSelectTarget={handleSelectTargetFromDrawer}
        focusedPlayerId={focusedPlayerId}
        onFocusPlayer={onFocusPlayer}
      />

      {/* LEAVE ROOM CONFIRM MODAL (MysticConfirmModal, z-50) */}
      <MysticConfirmModal
        open={leaveConfirmOpen}
        onClose={() => setLeaveConfirmOpen(false)}
        onConfirm={handleConfirmLeaveRoom}
        title="Rời khỏi trận đấu?"
        description={
          <span>
            Bạn có chắc chắn muốn rời phòng{' '}
            <strong className="font-mono-code text-amber-300">#{room.roomCode}</strong>? Trận
            đấu đang diễn ra và việc rời đi có thể ảnh hưởng đến trải nghiệm của mọi người.
          </span>
        }
        confirmLabel="Rời phòng"
        cancelLabel="Ở lại"
        variant="danger"
        loading={isActionPending('leaveRoom')}
        icon={<LogOut className="h-5 w-5 text-rose-400" />}
      />
    </>
  );
};

export default GameHUD;
