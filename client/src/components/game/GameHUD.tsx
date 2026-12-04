import React, { useEffect, useId, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Bot,
  CheckCircle2,
  Clock,
  CloudFog,
  Crosshair,
  Crown,
  Droplets,
  ExternalLink,
  Eye,
  EyeOff,
  FastForward,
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
  VolumeX,
  X,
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
  DUAL_FORM_SKINS,
  EMOTE_MUSIC_TRACKS,
  GAME_EVENTS,
  PHASE_INFO,
  ROLE_INFO,
  isDualFormSkin,
} from '../../config/constants';
import type { EmoteMusicSnapshot } from '../../services/emoteMusicService';
import { PhaseTimer } from './PhaseTimer';
import { renderRoleIconByKey } from './RoleCardReveal';
import { VoiceAudioControls } from '../audio/VoiceAudioControls';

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
}

function renderActiveEventIcon(event: ActiveGameEvent): React.ReactNode {
  const meta = GAME_EVENTS[event.id];
  const color = meta?.color ?? '#fbbf24';
  const props = { className: 'h-4 w-4 shrink-0', style: { color }, 'aria-hidden': true as const };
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
}) => {
  const [roleDrawerOpen, setRoleDrawerOpen] = useState(false);
  const [rosterDrawerOpen, setRosterDrawerOpen] = useState(false);
  const [auraPopoverOpen, setAuraPopoverOpen] = useState(false);
  const [eventExpanded, setEventExpanded] = useState(false);

  const [nightSubmitted, setNightSubmitted] = useState(false);
  const [wolfSeerTargetId, setWolfSeerTargetId] = useState<string | null>(null);
  const [wolfSeerLocalSubmitted, setWolfSeerLocalSubmitted] = useState(false);
  const [witchSaveTargetId, setWitchSaveTargetId] = useState<string | null>(null);
  const [witchPoisonTargetId, setWitchPoisonTargetId] = useState<string | null>(null);
  const [hunterTargetId, setHunterTargetId] = useState<string | null>(null);
  const [hunterSubmitted, setHunterSubmitted] = useState(false);
  const [skipRequested, setSkipRequested] = useState(false);
  const [submittedDayVote, setSubmittedDayVote] = useState<string | 'SKIP' | null>(null);

  const roleDialogTitleId = useId();
  const rosterDialogTitleId = useId();
  const auraDialogTitleId = useId();

  const isNight = room.phase.startsWith('NIGHT_');
  const isDay = !isNight && room.phase !== 'LOBBY' && room.phase !== 'GAME_OVER';
  const phaseInfo = PHASE_INFO[room.phase];
  const myRoleInfo = privateState?.role ? ROLE_INFO[privateState.role] : null;
  const nightPrompt = privateState?.nightPrompt ?? null;
  const isFoggyNight = room.activeEvent?.id === 'FOGGY_NIGHT';
  const isPeaceDay = room.activeEvent?.id === 'PEACE_DAY';
  const isSilentDawn = room.activeEvent?.id === 'SILENT_DAWN';

  const me = useMemo(
    () => room.players.find((p) => p.id === myPlayerId) ?? null,
    [room.players, myPlayerId]
  );

  const livingPlayers = useMemo(
    () => room.players.filter((p) => p.isAlive),
    [room.players]
  );

  const deadPlayers = useMemo(
    () => room.players.filter((p) => !p.isAlive),
    [room.players]
  );

  const playerNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of room.players) {
      map.set(p.id, p.name);
    }
    return map;
  }, [room.players]);

  const disabledTargetSet = useMemo(
    () => new Set(nightPrompt?.disabledTargetIds ?? []),
    [nightPrompt?.disabledTargetIds]
  );

  useEffect(() => {
    setNightSubmitted(false);
    setWolfSeerTargetId(null);
    setWolfSeerLocalSubmitted(false);
    setWitchSaveTargetId(null);
    setWitchPoisonTargetId(null);
    setHunterTargetId(null);
    setHunterSubmitted(false);
    setSkipRequested(false);
    setSubmittedDayVote(null);
  }, [room.phase, room.dayNumber]);

  useEffect(() => {
    if (!roleDrawerOpen && !rosterDrawerOpen && !auraPopoverOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setRoleDrawerOpen(false);
        setRosterDrawerOpen(false);
        setAuraPopoverOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [roleDrawerOpen, rosterDrawerOpen, auraPopoverOpen]);

  useEffect(() => {
    if (room.phase === 'HUNTER_SHOT' && selectedTargetIds[0]) {
      setHunterTargetId(selectedTargetIds[0]);
    }
  }, [room.phase, selectedTargetIds]);

  const witchCanUseBoth = nightPrompt?.canUseBothPotions ?? false;
  const witchNoFirstNightKill = Boolean(nightPrompt?.noFirstNightKillActive);
  const witchHasHealPotion = Boolean(
    privateState?.witchPotions?.hasHeal && !witchNoFirstNightKill
  );
  const witchHasPoisonPotion = Boolean(
    privateState?.witchPotions?.hasPoison && !witchNoFirstNightKill
  );

  useEffect(() => {
    if (room.phase !== 'NIGHT_WITCH' || !nightPrompt?.active || !witchHasPoisonPotion) {
      return;
    }
    const picked = selectedTargetIds[0];
    if (
      picked &&
      picked !== myPlayerId &&
      !disabledTargetSet.has(picked) &&
      livingPlayers.some((p) => p.id === picked)
    ) {
      setWitchPoisonTargetId(picked);
      if (!witchCanUseBoth) {
        setWitchSaveTargetId(null);
      }
    }
  }, [
    room.phase,
    nightPrompt?.active,
    witchHasPoisonPotion,
    witchCanUseBoth,
    selectedTargetIds,
    myPlayerId,
    disabledTargetSet,
    livingPlayers,
  ]);

  const isSilenced = Boolean(privateState?.isSilenced);
  const effectiveNightSubmitted = nightSubmitted || Boolean(nightPrompt?.submitted);
  const wolfSeerDone = Boolean(nightPrompt?.wolfSeerSubmitted) || wolfSeerLocalSubmitted;

  const getPlayerName = (id: string | null | undefined): string => {
    if (!id) return 'Không rõ';
    return playerNameMap.get(id) ?? 'Không rõ';
  };

  const validSelectedTargets = useMemo(
    () =>
      selectedTargetIds.filter(
        (id) => !disabledTargetSet.has(id) && livingPlayers.some((p) => p.id === id)
      ),
    [selectedTargetIds, disabledTargetSet, livingPlayers]
  );

  const validSelectedDeadTargets = useMemo(
    () =>
      selectedTargetIds.filter(
        (id) => !disabledTargetSet.has(id) && deadPlayers.some((p) => p.id === id)
      ),
    [selectedTargetIds, disabledTargetSet, deadPlayers]
  );

  const handleToggleWitchHeal = (victimId: string) => {
    if (witchSaveTargetId === victimId) {
      setWitchSaveTargetId(null);
      return;
    }
    setWitchSaveTargetId(victimId);
    if (!witchCanUseBoth) {
      setWitchPoisonTargetId(null);
      onSelectTarget(null);
    }
  };

  const handleToggleWitchPoison = (targetId: string) => {
    if (witchPoisonTargetId === targetId) {
      setWitchPoisonTargetId(null);
      onSelectTarget(null);
      return;
    }
    setWitchPoisonTargetId(targetId);
    onSelectTarget(targetId);
    if (!witchCanUseBoth) {
      setWitchSaveTargetId(null);
    }
  };

  const activeHunterTargetId =
    hunterTargetId && livingPlayers.some((p) => p.id === hunterTargetId)
      ? hunterTargetId
      : selectedTargetIds[0] && livingPlayers.some((p) => p.id === selectedTargetIds[0])
        ? selectedTargetIds[0]
        : null;

  const canRevealMayor = Boolean(
    me?.isAlive &&
      privateState?.role === 'MAYOR' &&
      room.revealedMayorId !== myPlayerId &&
      !privateState?.villagerPowersDisabled &&
      (room.phase === 'DAY_DISCUSSION' || room.phase === 'DAY_VOTING')
  );

  const canPickTargetInRoster = Boolean(
    (room.phase === 'DAY_VOTING' && me?.isAlive) ||
      (room.phase === 'HUNTER_SHOT' && privateState?.canHunterShoot) ||
      (isNight && me?.isAlive && nightPrompt?.active && !effectiveNightSubmitted)
  );

  const renderPlayerChips = (
    players: typeof livingPlayers,
    selectedIds: string[],
    onPick: (id: string) => void,
    options?: {
      disabledIds?: Set<string>;
      accentClass?: string;
      compact?: boolean;
    }
  ) => {
    const accent =
      options?.accentClass ??
      'border-amber-400/80 bg-amber-500/25 text-amber-100 shadow-sm shadow-amber-500/20';

    return (
      <div className="flex max-h-28 flex-wrap items-center justify-center gap-1.5 overflow-y-auto px-1 py-0.5">
        {players.map((player) => {
          const isSelected = selectedIds.includes(player.id);
          const isDisabled = options?.disabledIds?.has(player.id) ?? false;
          const selectOrder = isSelected ? selectedIds.indexOf(player.id) + 1 : 0;

          return (
            <button
              key={player.id}
              type="button"
              disabled={isDisabled}
              onClick={() => onPick(player.id)}
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                options?.compact ? 'px-2.5 py-1 text-xs' : 'px-3 py-1.5 text-xs sm:text-sm'
              } font-medium ${
                isDisabled
                  ? 'cursor-not-allowed border-white/10 bg-slate-900/45 text-slate-500 line-through'
                  : isSelected
                    ? accent
                    : 'border-white/15 bg-slate-900/75 text-slate-100 hover:border-white/35 hover:bg-slate-800/90'
              }`}
            >
              {isSelected && selectedIds.length > 1 && (
                <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-white/25 text-[10px] font-bold">
                  {selectOrder}
                </span>
              )}
              <span>{player.name}</span>
              {player.id === myPlayerId && (
                <span className="text-[10px] text-slate-300">(Bạn)</span>
              )}
            </button>
          );
        })}
      </div>
    );
  };

  const renderBottomDock = () => {
    if (
      room.phase === 'LOBBY' ||
      room.phase === 'GAME_OVER' ||
      room.phase === 'MORNING_ANNOUNCEMENT' ||
      room.phase === 'VOTE_RESULT'
    ) {
      return null;
    }

    // 1. HUNTER_SHOT phase
    if (room.phase === 'HUNTER_SHOT') {
      if (privateState?.canHunterShoot) {
        return (
          <div className="pointer-events-auto w-full max-w-xl rounded-2xl border border-orange-500/60 bg-gradient-to-b from-red-950/90 to-slate-950/95 p-4 shadow-2xl shadow-red-950/60 backdrop-blur-xl">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-orange-200">
                <Crosshair className="h-5 w-5 animate-pulse motion-reduce:animate-none text-red-400" aria-hidden="true" />
                <span className="text-sm font-bold uppercase tracking-wider sm:text-base">
                  Phát Súng Cuối Cùng — Thợ Săn
                </span>
              </div>
              <span className="rounded-full border border-red-500/40 bg-red-500/20 px-2.5 py-0.5 text-xs font-semibold text-red-100">
                Kéo theo 1 người chơi
              </span>
            </div>

            {hunterSubmitted ? (
              <div className="flex items-center justify-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-950/45 py-3 text-sm font-medium text-emerald-200">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                <span>Đã bóp cò! Đang xử lý phát súng cuối cùng...</span>
              </div>
            ) : (
              <>
                {renderPlayerChips(
                  livingPlayers.filter((p) => p.id !== myPlayerId),
                  activeHunterTargetId ? [activeHunterTargetId] : [],
                  (id) => {
                    setHunterTargetId(id);
                    onSelectTarget(id);
                  },
                  {
                    accentClass:
                      'border-orange-400 bg-gradient-to-r from-red-600/50 to-orange-500/50 text-white shadow-md',
                  }
                )}

                <div className="mt-3 flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    disabled={!activeHunterTargetId}
                    onClick={() => {
                      if (!activeHunterTargetId) return;
                      onSubmitHunterShot(activeHunterTargetId);
                      setHunterSubmitted(true);
                    }}
                    className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-red-600 to-orange-600 px-5 py-2.5 text-sm font-bold text-white shadow-lg transition hover:from-red-500 hover:to-orange-500 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                  >
                    <Crosshair className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {activeHunterTargetId
                        ? `Bắn hạ ${getPlayerName(activeHunterTargetId)}`
                        : 'Chọn mục tiêu để bắn'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onSubmitHunterShot(null);
                      setHunterSubmitted(true);
                    }}
                    className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-white/15 bg-slate-900/85 px-4 py-2.5 text-sm font-semibold text-slate-100 transition hover:border-white/30 hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                  >
                    <span>Không bắn</span>
                  </button>
                </div>
              </>
            )}
          </div>
        );
      }

      return (
        <div className="pointer-events-auto flex items-center gap-3 rounded-2xl border border-orange-500/40 bg-slate-950/85 px-5 py-3 text-orange-100 shadow-xl backdrop-blur-xl">
          <Crosshair className="h-5 w-5 animate-pulse motion-reduce:animate-none text-orange-400" aria-hidden="true" />
          <span className="text-sm font-semibold">Thợ Săn đang nhắm phát súng cuối cùng...</span>
        </div>
      );
    }

    // 2. Dead Ghost Banner
    if (me && !me.isAlive) {
      return (
        <div className="pointer-events-auto flex items-center gap-3 rounded-2xl border border-indigo-400/30 bg-slate-950/85 px-4 py-3 text-slate-200 shadow-xl backdrop-blur-xl">
          <Ghost className="h-5 w-5 shrink-0 text-indigo-300" aria-hidden="true" />
          <div className="text-left">
            <p className="text-xs sm:text-sm font-semibold text-indigo-100">
              Bạn đã hy sinh — Chế độ Linh Hồn
            </p>
            <p className="text-[11px] sm:text-xs text-slate-300">
              Quan sát trận đấu và trò chuyện cùng các linh hồn khác.
            </p>
          </div>
        </div>
      );
    }

    // 3. Active Night Role Controls
    if (me?.isAlive && isNight && nightPrompt?.active) {
      // NIGHT_CUPID
      if (room.phase === 'NIGHT_CUPID') {
        const picked = validSelectedTargets.slice(0, 2);
        return (
          <div className="pointer-events-auto w-full max-w-xl rounded-2xl border border-pink-500/45 bg-slate-950/90 p-4 shadow-2xl backdrop-blur-xl">
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-pink-200">
                <Heart className="h-5 w-5 fill-pink-500/30 text-pink-400" aria-hidden="true" />
                <span className="text-sm font-bold">Cupid — Chọn 2 người se duyên</span>
              </div>
              <span className="rounded-full bg-pink-500/20 px-2.5 py-0.5 font-mono text-xs font-semibold text-pink-200">
                {picked.length}/2
              </span>
            </div>

            {effectiveNightSubmitted ? (
              <div className="flex items-center justify-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-950/45 py-2.5 text-sm text-emerald-200">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                <span>Đã bắn mũi tên tình yêu!</span>
              </div>
            ) : (
              <>
                {renderPlayerChips(livingPlayers, picked, (id) => onSelectTarget(id), {
                  disabledIds: disabledTargetSet,
                  accentClass: 'border-pink-400 bg-pink-500/30 text-pink-100 shadow-sm',
                })}
                <div className="mt-3 flex justify-center">
                  <button
                    type="button"
                    disabled={picked.length !== 2}
                    onClick={() => {
                      if (picked.length !== 2) return;
                      onSubmitCupidLink(picked);
                      setNightSubmitted(true);
                    }}
                    className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-pink-600 to-rose-600 px-5 py-2 text-sm font-bold text-white shadow-lg transition hover:from-pink-500 hover:to-rose-500 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                  >
                    <Heart className="h-4 w-4" aria-hidden="true" />
                    <span>Se duyên Cặp Đôi</span>
                  </button>
                </div>
              </>
            )}
          </div>
        );
      }

      // NIGHT_BODYGUARD
      if (room.phase === 'NIGHT_BODYGUARD') {
        const targetId = validSelectedTargets[0] ?? null;
        return (
          <div className="pointer-events-auto w-full max-w-xl rounded-2xl border border-sky-500/45 bg-slate-950/90 p-4 shadow-2xl backdrop-blur-xl">
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sky-200">
                <Shield className="h-5 w-5 text-sky-400" aria-hidden="true" />
                <span className="text-sm font-bold">Bảo Vệ — Chọn 1 người để che chở</span>
              </div>
            </div>

            {effectiveNightSubmitted ? (
              <div className="flex items-center justify-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-950/45 py-2.5 text-sm text-emerald-200">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                <span>Đã xác nhận mục tiêu bảo vệ!</span>
              </div>
            ) : (
              <>
                {renderPlayerChips(
                  livingPlayers,
                  targetId ? [targetId] : [],
                  (id) => onSelectTarget(id),
                  {
                    disabledIds: disabledTargetSet,
                    accentClass: 'border-sky-400 bg-sky-500/30 text-sky-100 shadow-sm',
                  }
                )}
                <div className="mt-3 flex justify-center">
                  <button
                    type="button"
                    disabled={!targetId}
                    onClick={() => {
                      if (!targetId) return;
                      onSubmitBodyguard(targetId);
                      setNightSubmitted(true);
                    }}
                    className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-sky-600 to-cyan-600 px-5 py-2 text-sm font-bold text-white shadow-lg transition hover:from-sky-500 hover:to-cyan-500 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                  >
                    <Shield className="h-4 w-4" aria-hidden="true" />
                    <span>{targetId ? `Bảo vệ ${getPlayerName(targetId)}` : 'Bảo vệ'}</span>
                  </button>
                </div>
              </>
            )}
          </div>
        );
      }

      // NIGHT_SILENCER
      if (room.phase === 'NIGHT_SILENCER') {
        const targetId = validSelectedTargets[0] ?? null;
        return (
          <div className="pointer-events-auto w-full max-w-xl rounded-2xl border border-violet-500/45 bg-slate-950/90 p-4 shadow-2xl backdrop-blur-xl">
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-violet-200">
                <VolumeX className="h-5 w-5 text-violet-400" aria-hidden="true" />
                <span className="text-sm font-bold">
                  Pháp Sư Câm — Chọn 1 người bị khóa miệng sáng mai
                </span>
              </div>
            </div>

            {effectiveNightSubmitted ? (
              <div className="flex items-center justify-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-950/45 py-2.5 text-sm text-emerald-200">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                <span>Đã yểm bùa câm thành công!</span>
              </div>
            ) : (
              <>
                {renderPlayerChips(
                  livingPlayers,
                  targetId ? [targetId] : [],
                  (id) => onSelectTarget(id),
                  {
                    disabledIds: disabledTargetSet,
                    accentClass: 'border-violet-400 bg-violet-500/30 text-violet-100 shadow-sm',
                  }
                )}
                <div className="mt-3 flex justify-center">
                  <button
                    type="button"
                    disabled={!targetId}
                    onClick={() => {
                      if (!targetId) return;
                      onSubmitSilencer(targetId);
                      setNightSubmitted(true);
                    }}
                    className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 px-5 py-2 text-sm font-bold text-white shadow-lg transition hover:from-violet-500 hover:to-purple-500 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                  >
                    <VolumeX className="h-4 w-4" aria-hidden="true" />
                    <span>{targetId ? `Yểm bùa ${getPlayerName(targetId)}` : 'Yểm bùa câm'}</span>
                  </button>
                </div>
              </>
            )}
          </div>
        );
      }

      // NIGHT_WEREWOLF (supports 1 or 2 targets + inline Wolf Seer inspect respecting FOGGY_NIGHT)
      if (room.phase === 'NIGHT_WEREWOLF') {
        const maxTargets = nightPrompt.maxTargets ?? 1;
        const picked = validSelectedTargets.slice(0, maxTargets);
        const inspectCandidates = livingPlayers.filter((p) => p.id !== myPlayerId);

        return (
          <div className="pointer-events-auto w-full max-w-xl space-y-3 rounded-2xl border border-red-500/50 bg-slate-950/[0.92] p-4 shadow-2xl shadow-red-950/40 backdrop-blur-xl">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-red-200">
                <Skull className="h-5 w-5 text-red-400" aria-hidden="true" />
                <span className="text-sm font-bold">
                  {maxTargets > 1
                    ? `Bầy Sói săn mồi — Chọn tối đa ${maxTargets} mục tiêu`
                    : 'Bầy Sói săn mồi — Chọn nạn nhân đêm nay'}
                </span>
              </div>
              <span className="rounded-full bg-red-500/20 px-2.5 py-0.5 font-mono text-xs font-semibold text-red-200">
                {picked.length}/{maxTargets}
              </span>
            </div>

            {renderPlayerChips(livingPlayers, picked, (id) => onSelectTarget(id), {
              disabledIds: disabledTargetSet,
              accentClass: 'border-red-400 bg-red-600/35 text-red-100 shadow-sm',
            })}

            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                disabled={picked.length === 0 || picked.length > maxTargets}
                onClick={() => {
                  if (picked.length === 0) return;
                  onSubmitWerewolfVote(picked);
                  setNightSubmitted(true);
                }}
                className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-red-700 to-rose-600 px-5 py-2 text-sm font-bold text-white shadow-lg transition hover:from-red-600 hover:to-rose-500 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              >
                <Skull className="h-4 w-4" aria-hidden="true" />
                <span>Xác nhận cắn</span>
              </button>

              {effectiveNightSubmitted && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-950/50 px-3 py-1 text-xs font-medium text-emerald-200">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Đã gửi phiếu cắn
                </span>
              )}
            </div>

            {privateState?.role === 'WOLF_SEER' && (
              <div className="border-t border-white/10 pt-3">
                {isFoggyNight ? (
                  <div className="flex items-center justify-center gap-2 rounded-xl border border-slate-600/50 bg-slate-900/70 py-2 px-3 text-xs font-medium text-slate-200">
                    <CloudFog className="h-4 w-4 text-slate-300" aria-hidden="true" />
                    <span>Đêm Sương Mù — Sói Tiên Tri không thể soi đêm nay</span>
                  </div>
                ) : wolfSeerDone ? (
                  <div className="flex items-center justify-center gap-2 rounded-xl border border-purple-500/35 bg-purple-950/40 py-2 text-xs font-medium text-purple-200">
                    <CheckCircle2 className="h-4 w-4 text-purple-400" aria-hidden="true" />
                    <span>Sói Tiên Tri đã soi vai trò trong đêm nay</span>
                  </div>
                ) : (
                  <div className="space-y-2 rounded-xl border border-purple-500/35 bg-purple-950/25 p-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-purple-200">
                        <Sparkles className="h-4 w-4 text-purple-400" aria-hidden="true" />
                        <span className="text-xs font-bold uppercase tracking-wide">
                          Sói Tiên Tri — Soi Vai Trò
                        </span>
                      </div>
                      <button
                        type="button"
                        disabled={!wolfSeerTargetId}
                        onClick={() => {
                          if (!wolfSeerTargetId) return;
                          onSubmitWolfSeerInspect(wolfSeerTargetId);
                          setWolfSeerLocalSubmitted(true);
                        }}
                        className="min-h-[44px] inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-purple-600 to-fuchsia-600 px-3.5 py-2 text-xs font-bold text-white shadow transition hover:from-purple-500 hover:to-fuchsia-500 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                      >
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Soi vai trò</span>
                      </button>
                    </div>

                    {renderPlayerChips(
                      inspectCandidates,
                      wolfSeerTargetId ? [wolfSeerTargetId] : [],
                      (id) => setWolfSeerTargetId((prev) => (prev === id ? null : id)),
                      {
                        compact: true,
                        accentClass: 'border-purple-400 bg-purple-500/35 text-purple-100',
                      }
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        );
      }

      // NIGHT_ALPHA_WOLF (fixed invalid border-crimson-500/50!)
      if (room.phase === 'NIGHT_ALPHA_WOLF') {
        const alphaTargetId = nightPrompt.alphaTargetId ?? null;
        return (
          <div className="pointer-events-auto w-full max-w-xl rounded-2xl border border-red-500/50 bg-gradient-to-b from-red-950/90 to-slate-950/95 p-4 shadow-2xl shadow-red-950/50 backdrop-blur-xl">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-amber-200">
                <Flame className="h-5 w-5 text-orange-400" aria-hidden="true" />
                <span className="text-sm font-bold">Sói Nguyền — Quyền năng Nguyền Hóa Sói</span>
              </div>
              <span className="rounded-full border border-red-400/35 bg-red-500/20 px-3 py-0.5 text-xs font-semibold text-red-100">
                Nạn nhân:{' '}
                <strong className="text-amber-300">
                  {alphaTargetId ? getPlayerName(alphaTargetId) : 'Không có'}
                </strong>
              </span>
            </div>

            {effectiveNightSubmitted ? (
              <div className="flex items-center justify-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-950/45 py-2.5 text-sm text-emerald-200">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                <span>Đã đưa ra quyết định của Sói Nguyền!</span>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  disabled={!alphaTargetId}
                  onClick={() => {
                    if (!alphaTargetId) return;
                    onSubmitAlphaCurse(true, alphaTargetId);
                    setNightSubmitted(true);
                  }}
                  className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-red-600 via-orange-600 to-amber-600 px-4 py-2.5 text-sm font-bold text-white shadow-lg transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                >
                  <Flame className="h-4 w-4" aria-hidden="true" />
                  <span>Nguyền biến thành Ma Sói (1 lần)</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onSubmitAlphaCurse(false, null);
                    setNightSubmitted(true);
                  }}
                  className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-white/15 bg-slate-900/85 px-4 py-2.5 text-sm font-semibold text-slate-100 transition hover:border-white/30 hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                >
                  <Skull className="h-4 w-4 text-red-400" aria-hidden="true" />
                  <span>Để bầy Sói cắn chết</span>
                </button>
              </div>
            )}
          </div>
        );
      }

      // NIGHT_WHITE_WOLF
      if (room.phase === 'NIGHT_WHITE_WOLF') {
        const candidates = livingPlayers.filter((p) => p.id !== myPlayerId);
        const targetId = validSelectedTargets.find((id) => id !== myPlayerId) ?? null;

        return (
          <div className="pointer-events-auto w-full max-w-xl rounded-2xl border border-slate-300/45 bg-slate-950/[0.92] p-4 shadow-2xl backdrop-blur-xl">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-slate-100">
                <Ghost className="h-5 w-5 text-slate-200" aria-hidden="true" />
                <span className="text-sm font-bold">
                  Sói Trắng (Đêm Chẵn) — Hạ sát 1 người chơi bất kỳ
                </span>
              </div>
            </div>

            {effectiveNightSubmitted ? (
              <div className="flex items-center justify-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-950/45 py-2.5 text-sm text-emerald-200">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                <span>Đã hoàn tất lượt Sói Trắng!</span>
              </div>
            ) : (
              <>
                {renderPlayerChips(
                  candidates,
                  targetId ? [targetId] : [],
                  (id) => onSelectTarget(id),
                  {
                    disabledIds: disabledTargetSet,
                    accentClass: 'border-slate-200 bg-slate-200/25 text-white shadow-sm',
                  }
                )}
                <div className="mt-3 flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    disabled={!targetId}
                    onClick={() => {
                      if (!targetId) return;
                      onSubmitWhiteWolfBite(targetId);
                      setNightSubmitted(true);
                    }}
                    className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-slate-200 to-slate-400 px-5 py-2 text-sm font-bold text-slate-950 shadow-lg transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                  >
                    <Skull className="h-4 w-4" aria-hidden="true" />
                    <span>{targetId ? `Cắn chết ${getPlayerName(targetId)}` : 'Chọn mục tiêu'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSubmitWhiteWolfBite(null);
                      setNightSubmitted(true);
                    }}
                    className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-white/15 bg-slate-900/85 px-4 py-2 text-sm font-semibold text-slate-100 transition hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                  >
                    <span>Bỏ qua đêm nay</span>
                  </button>
                </div>
              </>
            )}
          </div>
        );
      }

      // NIGHT_WITCH (Fixed potions.hasHeal / potions.hasPoison + noFirstNightKillActive)
      if (room.phase === 'NIGHT_WITCH') {
        const bittenIds = nightPrompt.bittenPlayerIds ?? [];
        const canSelfSave = nightPrompt.canSelfSave ?? true;
        const poisonCandidates = livingPlayers.filter((p) => p.id !== myPlayerId);

        const submitLabel =
          witchSaveTargetId && witchPoisonTargetId
            ? 'Xác nhận Cứu & Đầu độc'
            : witchSaveTargetId
              ? `Cứu ${getPlayerName(witchSaveTargetId)}`
              : witchPoisonTargetId
                ? `Đầu độc ${getPlayerName(witchPoisonTargetId)}`
                : 'Không dùng bình (Bỏ qua)';

        return (
          <div className="pointer-events-auto w-full max-w-2xl rounded-2xl border border-emerald-500/45 bg-slate-950/[0.92] p-4 shadow-2xl backdrop-blur-xl">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-emerald-200">
                <FlaskConical className="h-5 w-5 text-emerald-400" aria-hidden="true" />
                <span className="text-sm font-bold">Phù Thủy — Chọn Bình Cứu &amp; Bình Độc</span>
              </div>
              {witchNoFirstNightKill ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-sky-400/35 bg-sky-500/15 px-2.5 py-0.5 text-[11px] font-medium text-sky-200">
                  <Shield className="h-3.5 w-3.5 text-sky-300" aria-hidden="true" />
                  Miễn tử Đêm 1 — Không thể dùng bình đêm nay
                </span>
              ) : (
                !witchCanUseBoth && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/35 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-medium text-amber-200">
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                    Tối đa 1 bình mỗi đêm
                  </span>
                )
              )}
            </div>

            {effectiveNightSubmitted ? (
              <div className="flex items-center justify-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-950/45 py-2.5 text-sm text-emerald-200">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                <span>Đã hoàn tất hành động của Phù Thủy!</span>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {/* Heal Potion */}
                  <div className="rounded-xl border border-emerald-500/25 bg-emerald-950/20 p-3">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wide text-emerald-300">
                        Bình Cứu Người
                      </span>
                      <span className="text-[11px] text-slate-300">
                        {privateState?.witchPotions?.hasHeal ? 'Còn bình' : 'Đã dùng hết'}
                      </span>
                    </div>

                    {!witchHasHealPotion ? (
                      <p className="text-xs text-slate-300">
                        {witchNoFirstNightKill
                          ? 'Miễn tử Đêm 1 đang bật.'
                          : 'Bạn đã sử dụng Bình Cứu trước đó.'}
                      </p>
                    ) : bittenIds.length === 0 ? (
                      <p className="text-xs text-slate-300">
                        Đêm nay không có nạn nhân nào bị Sói cắn.
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {bittenIds.map((victimId) => {
                          const isSelf = victimId === myPlayerId;
                          const selfSaveBlocked = isSelf && !canSelfSave;
                          const isSaving = witchSaveTargetId === victimId;

                          return (
                            <button
                              key={victimId}
                              type="button"
                              disabled={selfSaveBlocked}
                              onClick={() => handleToggleWitchHeal(victimId)}
                              className={`min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                                selfSaveBlocked
                                  ? 'cursor-not-allowed border-white/10 bg-slate-900/50 text-slate-500'
                                  : isSaving
                                    ? 'border-emerald-400 bg-emerald-500/35 text-emerald-100 shadow-sm'
                                    : 'border-emerald-500/35 bg-slate-900/75 text-emerald-200 hover:border-emerald-400/70'
                              }`}
                            >
                              <Heart className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>
                                {isSaving ? 'Đang cứu: ' : 'Cứu '}
                                {getPlayerName(victimId)}
                                {selfSaveBlocked
                                  ? ' (Không thể tự cứu Đêm 1)'
                                  : isSelf
                                    ? ' (Bạn)'
                                    : ''}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Poison Potion */}
                  <div className="rounded-xl border border-purple-500/25 bg-purple-950/20 p-3">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wide text-purple-300">
                        Bình Độc (Tùy chọn)
                      </span>
                      <span className="text-[11px] text-slate-300">
                        {privateState?.witchPotions?.hasPoison ? 'Còn bình' : 'Đã dùng hết'}
                      </span>
                    </div>

                    {!witchHasPoisonPotion ? (
                      <p className="text-xs text-slate-300">
                        {witchNoFirstNightKill
                          ? 'Miễn tử Đêm 1 đang bật.'
                          : 'Bạn đã sử dụng Bình Độc trước đó.'}
                      </p>
                    ) : (
                      renderPlayerChips(
                        poisonCandidates,
                        witchPoisonTargetId ? [witchPoisonTargetId] : [],
                        handleToggleWitchPoison,
                        {
                          disabledIds: disabledTargetSet,
                          compact: true,
                          accentClass: 'border-purple-400 bg-purple-500/35 text-purple-100',
                        }
                      )
                    )}
                  </div>
                </div>

                <div className="mt-3 flex justify-center">
                  <button
                    type="button"
                    onClick={() => {
                      onSubmitWitchAction(
                        Boolean(witchSaveTargetId),
                        witchSaveTargetId,
                        witchPoisonTargetId
                      );
                      setNightSubmitted(true);
                    }}
                    className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-5 py-2 text-sm font-bold text-white shadow-lg transition hover:from-emerald-500 hover:to-teal-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                  >
                    <FlaskConical className="h-4 w-4" aria-hidden="true" />
                    <span>{submitLabel}</span>
                  </button>
                </div>
              </>
            )}
          </div>
        );
      }

      // NIGHT_SERIAL_KILLER
      if (room.phase === 'NIGHT_SERIAL_KILLER') {
        const candidates = livingPlayers.filter((p) => p.id !== myPlayerId);
        const targetId = validSelectedTargets.find((id) => id !== myPlayerId) ?? null;

        return (
          <div className="pointer-events-auto w-full max-w-xl rounded-2xl border border-amber-500/45 bg-slate-950/[0.92] p-4 shadow-2xl backdrop-blur-xl">
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-amber-200">
                <Skull className="h-5 w-5 text-amber-400" aria-hidden="true" />
                <span className="text-sm font-bold">Sát Nhân — Chọn 1 mục tiêu để hạ sát</span>
              </div>
            </div>

            {effectiveNightSubmitted ? (
              <div className="flex items-center justify-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-950/45 py-2.5 text-sm text-emerald-200">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                <span>Đã khóa mục tiêu hạ sát!</span>
              </div>
            ) : (
              <>
                {renderPlayerChips(
                  candidates,
                  targetId ? [targetId] : [],
                  (id) => onSelectTarget(id),
                  {
                    disabledIds: disabledTargetSet,
                    accentClass: 'border-amber-400 bg-amber-600/35 text-amber-100 shadow-sm',
                  }
                )}
                <div className="mt-3 flex justify-center">
                  <button
                    type="button"
                    disabled={!targetId}
                    onClick={() => {
                      if (!targetId) return;
                      onSubmitSerialKiller(targetId);
                      setNightSubmitted(true);
                    }}
                    className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-600 to-red-600 px-5 py-2 text-sm font-bold text-white shadow-lg transition hover:from-amber-500 hover:to-red-500 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                  >
                    <Skull className="h-4 w-4" aria-hidden="true" />
                    <span>{targetId ? `Hạ sát ${getPlayerName(targetId)}` : 'Hạ sát'}</span>
                  </button>
                </div>
              </>
            )}
          </div>
        );
      }

      // NIGHT_ARSONIST (DOUSE excluding self & already-doused, OR IGNITE when >=1 living doused)
      if (room.phase === 'NIGHT_ARSONIST') {
        const dousedIds = nightPrompt.dousedPlayerIds ?? privateState?.dousedPlayerIds ?? [];
        const dousedSet = new Set(dousedIds);
        const livingDoused = livingPlayers.filter((p) => dousedSet.has(p.id));
        const douseCandidates = livingPlayers.filter(
          (p) => p.id !== myPlayerId && !dousedSet.has(p.id)
        );
        const targetId =
          validSelectedTargets.find((id) => id !== myPlayerId && !dousedSet.has(id)) ?? null;

        return (
          <div className="pointer-events-auto w-full max-w-xl rounded-2xl border border-orange-500/50 bg-slate-950/[0.92] p-4 shadow-2xl backdrop-blur-xl">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-orange-200">
                <Flame className="h-5 w-5 text-orange-400" aria-hidden="true" />
                <span className="text-sm font-bold">
                  Kẻ Phóng Hỏa — Tẩm Xăng hoặc Châm Lửa
                </span>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full border border-orange-400/40 bg-orange-500/15 px-2.5 py-0.5 font-mono text-xs font-semibold text-orange-200">
                <Droplets className="h-3.5 w-3.5" aria-hidden="true" />
                Đã tẩm: {livingDoused.length} người sống
              </span>
            </div>

            {effectiveNightSubmitted ? (
              <div className="flex items-center justify-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-950/45 py-2.5 text-sm text-emerald-200">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                <span>Đã hoàn tất hành động của Kẻ Phóng Hỏa!</span>
              </div>
            ) : (
              <>
                {douseCandidates.length === 0 ? (
                  <p className="py-2 text-center text-xs text-slate-300">
                    Tất cả người chơi còn sống khác đều đã bị tẩm xăng! Hãy Châm Lửa!
                  </p>
                ) : (
                  renderPlayerChips(
                    douseCandidates,
                    targetId ? [targetId] : [],
                    (id) => onSelectTarget(id),
                    {
                      disabledIds: disabledTargetSet,
                      accentClass: 'border-orange-400 bg-orange-500/30 text-orange-100 shadow-sm',
                    }
                  )
                )}

                <div className="mt-3 flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    disabled={!targetId}
                    onClick={() => {
                      if (!targetId) return;
                      onSubmitArsonistAction('DOUSE', targetId);
                      setNightSubmitted(true);
                    }}
                    className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-orange-400/60 bg-orange-500/25 px-4 py-2 text-sm font-bold text-orange-100 transition hover:bg-orange-500/35 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                  >
                    <Droplets className="h-4 w-4" aria-hidden="true" />
                    <span>{targetId ? `Tẩm xăng ${getPlayerName(targetId)}` : 'Tẩm xăng'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={livingDoused.length === 0}
                    onClick={() => {
                      if (livingDoused.length === 0) return;
                      onSubmitArsonistAction('IGNITE', null);
                      setNightSubmitted(true);
                    }}
                    className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-orange-600 to-red-600 px-5 py-2 text-sm font-bold text-white shadow-lg transition hover:from-orange-500 hover:to-red-500 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                  >
                    <Flame className="h-4 w-4" aria-hidden="true" />
                    <span>Châm lửa ({livingDoused.length})</span>
                  </button>
                </div>
              </>
            )}
          </div>
        );
      }

      // NIGHT_PIPER (1 or 2 uncharmed living targets != self)
      if (room.phase === 'NIGHT_PIPER') {
        const charmedSet = new Set(nightPrompt.charmedPlayerIds ?? privateState?.charmedPeerIds ?? []);
        const candidates = livingPlayers.filter(
          (p) => p.id !== myPlayerId && !charmedSet.has(p.id)
        );
        const maxTargets = Math.min(nightPrompt.maxTargets ?? 2, candidates.length);
        const picked = validSelectedTargets.slice(0, maxTargets);

        return (
          <div className="pointer-events-auto w-full max-w-xl rounded-2xl border border-fuchsia-500/45 bg-slate-950/[0.92] p-4 shadow-2xl backdrop-blur-xl">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-fuchsia-200">
                <Music className="h-5 w-5 text-fuchsia-400" aria-hidden="true" />
                <span className="text-sm font-bold">
                  Người Thổi Sáo — Chọn {maxTargets === 1 ? '1' : '1–2'} người để mê hoặc
                </span>
              </div>
              <span className="rounded-full bg-fuchsia-500/20 px-2.5 py-0.5 font-mono text-xs font-semibold text-fuchsia-200">
                {picked.length}/{maxTargets}
              </span>
            </div>

            {effectiveNightSubmitted ? (
              <div className="flex items-center justify-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-950/45 py-2.5 text-sm text-emerald-200">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                <span>Đã thổi sáo quyến rũ!</span>
              </div>
            ) : (
              <>
                {renderPlayerChips(candidates, picked, (id) => onSelectTarget(id), {
                  disabledIds: disabledTargetSet,
                  accentClass: 'border-fuchsia-400 bg-fuchsia-500/30 text-fuchsia-100 shadow-sm',
                })}
                <div className="mt-3 flex justify-center">
                  <button
                    type="button"
                    disabled={picked.length < 1 || picked.length > maxTargets}
                    onClick={() => {
                      if (picked.length < 1) return;
                      onSubmitPiperCharm(picked);
                      setNightSubmitted(true);
                    }}
                    className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-fuchsia-600 to-purple-600 px-5 py-2 text-sm font-bold text-white shadow-lg transition hover:from-fuchsia-500 hover:to-purple-500 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                  >
                    <Music className="h-4 w-4" aria-hidden="true" />
                    <span>Thổi sáo ({picked.length} mục tiêu)</span>
                  </button>
                </div>
              </>
            )}
          </div>
        );
      }

      // NIGHT_MEDIUM (select 1 DEAD player!)
      if (room.phase === 'NIGHT_MEDIUM') {
        const targetId = validSelectedDeadTargets[0] ?? null;

        return (
          <div className="pointer-events-auto w-full max-w-xl rounded-2xl border border-violet-400/45 bg-slate-950/[0.92] p-4 shadow-2xl backdrop-blur-xl">
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-violet-200">
                <Sparkles className="h-5 w-5 text-violet-400" aria-hidden="true" />
                <span className="text-sm font-bold">
                  Cô Đồng — Chọn 1 linh hồn đã khuất để gọi hồn
                </span>
              </div>
            </div>

            {effectiveNightSubmitted ? (
              <div className="flex items-center justify-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-950/45 py-2.5 text-sm text-emerald-200">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                <span>Đã gửi thỉnh cầu gọi hồn!</span>
              </div>
            ) : (
              <>
                {renderPlayerChips(
                  deadPlayers,
                  targetId ? [targetId] : [],
                  (id) => onSelectTarget(id),
                  {
                    accentClass: 'border-violet-400 bg-violet-500/35 text-violet-100 shadow-sm',
                  }
                )}
                <div className="mt-3 flex justify-center">
                  <button
                    type="button"
                    disabled={!targetId}
                    onClick={() => {
                      if (!targetId) return;
                      onSubmitMediumInspect(targetId);
                      setNightSubmitted(true);
                    }}
                    className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-5 py-2 text-sm font-bold text-white shadow-lg transition hover:from-violet-500 hover:to-indigo-500 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                  >
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                    <span>{targetId ? `Gọi hồn ${getPlayerName(targetId)}` : 'Gọi hồn'}</span>
                  </button>
                </div>
              </>
            )}
          </div>
        );
      }

      // NIGHT_SEER
      if (room.phase === 'NIGHT_SEER') {
        const candidates = livingPlayers.filter((p) => p.id !== myPlayerId);
        const targetId = validSelectedTargets.find((id) => id !== myPlayerId) ?? null;

        return (
          <div className="pointer-events-auto w-full max-w-xl rounded-2xl border border-indigo-400/45 bg-slate-950/[0.92] p-4 shadow-2xl backdrop-blur-xl">
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-indigo-200">
                <Eye className="h-5 w-5 text-indigo-400" aria-hidden="true" />
                <span className="text-sm font-bold">
                  Tiên Tri — Chọn 1 người chơi để soi danh tính
                </span>
              </div>
            </div>

            {effectiveNightSubmitted ? (
              <div className="flex items-center justify-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-950/45 py-2.5 text-sm text-emerald-200">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                <span>Đã gửi yêu cầu soi danh tính!</span>
              </div>
            ) : (
              <>
                {renderPlayerChips(
                  candidates,
                  targetId ? [targetId] : [],
                  (id) => onSelectTarget(id),
                  {
                    disabledIds: disabledTargetSet,
                    accentClass: 'border-indigo-400 bg-indigo-500/35 text-indigo-100 shadow-sm',
                  }
                )}
                <div className="mt-3 flex justify-center">
                  <button
                    type="button"
                    disabled={!targetId}
                    onClick={() => {
                      if (!targetId) return;
                      onSubmitSeerInspect(targetId);
                      setNightSubmitted(true);
                    }}
                    className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-sky-600 px-5 py-2 text-sm font-bold text-white shadow-lg transition hover:from-indigo-500 hover:to-sky-500 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                  >
                    <Eye className="h-4 w-4" aria-hidden="true" />
                    <span>{targetId ? `Soi ${getPlayerName(targetId)}` : 'Soi danh tính'}</span>
                  </button>
                </div>
              </>
            )}
          </div>
        );
      }

      // NIGHT_DETECTIVE (2 distinct living targets != self)
      if (room.phase === 'NIGHT_DETECTIVE') {
        const candidates = livingPlayers.filter((p) => p.id !== myPlayerId);
        const picked = validSelectedTargets.filter((id) => id !== myPlayerId).slice(0, 2);

        return (
          <div className="pointer-events-auto w-full max-w-xl rounded-2xl border border-sky-400/45 bg-slate-950/[0.92] p-4 shadow-2xl backdrop-blur-xl">
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sky-200">
                <Search className="h-5 w-5 text-sky-400" aria-hidden="true" />
                <span className="text-sm font-bold">
                  Thám Tử — Chọn 2 người để đối chiếu phe phái
                </span>
              </div>
              <span className="rounded-full bg-sky-500/20 px-2.5 py-0.5 font-mono text-xs font-semibold text-sky-200">
                {picked.length}/2
              </span>
            </div>

            {effectiveNightSubmitted ? (
              <div className="flex items-center justify-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-950/45 py-2.5 text-sm text-emerald-200">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                <span>Đã gửi yêu cầu điều tra!</span>
              </div>
            ) : (
              <>
                {renderPlayerChips(candidates, picked, (id) => onSelectTarget(id), {
                  disabledIds: disabledTargetSet,
                  accentClass: 'border-sky-400 bg-sky-500/35 text-sky-100 shadow-sm',
                })}
                <div className="mt-3 flex justify-center">
                  <button
                    type="button"
                    disabled={picked.length !== 2}
                    onClick={() => {
                      if (picked.length !== 2) return;
                      onSubmitDetectiveInspect(picked);
                      setNightSubmitted(true);
                    }}
                    className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-sky-600 to-cyan-600 px-5 py-2 text-sm font-bold text-white shadow-lg transition hover:from-sky-500 hover:to-cyan-500 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                  >
                    <Search className="h-4 w-4" aria-hidden="true" />
                    <span>Đối chiếu phe</span>
                  </button>
                </div>
              </>
            )}
          </div>
        );
      }
    }

    // 4. Sleeping Night Status for living non-active players
    if (me?.isAlive && isNight) {
      return (
        <div className="pointer-events-auto flex items-center gap-3 rounded-2xl border border-indigo-500/30 bg-slate-950/85 px-5 py-3 text-indigo-100 shadow-xl backdrop-blur-xl">
          <Moon className="h-5 w-5 shrink-0 text-indigo-300" aria-hidden="true" />
          <div>
            <p className="text-xs sm:text-sm font-semibold text-indigo-100">
              Cả làng đang ngủ say...
            </p>
            <p className="text-[11px] sm:text-xs text-slate-300">
              {isFoggyNight
                ? 'Sương mù dày đặc đang bao phủ khu rừng.'
                : 'Hãy chờ các vai trò ban đêm hoàn tất hành động.'}
            </p>
          </div>
        </div>
      );
    }

    // 5. Day Discussion Controls
    if (me?.isAlive && room.phase === 'DAY_DISCUSSION') {
      return (
        <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2.5 rounded-2xl border border-amber-400/30 bg-slate-950/85 px-4 py-3 shadow-xl backdrop-blur-xl">
          <div className="flex items-center gap-2 text-amber-100">
            <Sun className="h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
            <span className="text-xs sm:text-sm font-medium">
              {isPeaceDay
                ? 'Ngày Hòa Bình — Hôm nay bỏ qua bỏ phiếu treo cổ'
                : isSilentDawn
                  ? 'Bình Minh Gấp Rút — Thảo luận rút ngắn, không thể bỏ qua sớm'
                  : 'Thảo luận tìm ra Ma Sói đang ẩn nấp'}
            </span>
          </div>

          {canRevealMayor && (
            <button
              type="button"
              onClick={onMayorReveal}
              className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-amber-300/60 bg-gradient-to-r from-amber-500 to-yellow-500 px-3.5 py-2 text-xs font-extrabold text-slate-950 shadow-md transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 sm:text-sm"
            >
              <Award className="h-4 w-4" aria-hidden="true" />
              <span>Công khai Thị Trưởng (Phiếu x2)</span>
            </button>
          )}

          <button
            type="button"
            disabled={skipRequested || isSilentDawn}
            title={isSilentDawn ? 'Sự kiện Bình Minh Gấp Rút cấm bỏ qua sớm' : undefined}
            onClick={() => {
              if (isSilentDawn) return;
              onSkipDiscussion();
              setSkipRequested(true);
            }}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-amber-400/40 bg-amber-500/20 px-4 py-2 text-xs font-bold text-amber-100 transition hover:bg-amber-500/30 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 sm:text-sm"
          >
            {skipRequested ? (
              <>
                <CheckCircle2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                <span>Đã đề nghị bỏ phiếu sớm</span>
              </>
            ) : (
              <>
                <FastForward className="h-4 w-4" aria-hidden="true" />
                <span>{isSilentDawn ? 'Khóa bỏ qua' : 'Bỏ phiếu sớm'}</span>
              </>
            )}
          </button>
        </div>
      );
    }

    // 6. Day Voting Controls
    if (me?.isAlive && room.phase === 'DAY_VOTING') {
      const voteCandidates = livingPlayers.filter((p) => p.id !== myPlayerId);
      const targetId = validSelectedTargets.find((id) => id !== myPlayerId) ?? null;

      return (
        <div className="pointer-events-auto w-full max-w-xl rounded-2xl border border-red-500/40 bg-slate-950/[0.92] p-4 shadow-2xl backdrop-blur-xl">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-red-200">
              <Skull className="h-5 w-5 text-red-400" aria-hidden="true" />
              <span className="text-sm font-bold">
                Bỏ phiếu Ban Ngày — Chọn người bị treo cổ
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {room.settings?.rules?.anonymousVoting && (
                <span className="rounded-full border border-slate-600/70 bg-slate-800/80 px-2.5 py-0.5 text-[11px] font-semibold text-slate-200">
                  Bỏ phiếu kín
                </span>
              )}
              {submittedDayVote && (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-950/50 px-2.5 py-0.5 text-xs font-medium text-emerald-200">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  {submittedDayVote === 'SKIP'
                    ? 'Đã chọn: Bỏ qua'
                    : `Đã bầu: ${getPlayerName(submittedDayVote)}`}
                </span>
              )}
            </div>
          </div>

          {renderPlayerChips(
            voteCandidates,
            targetId ? [targetId] : [],
            (id) => onSelectTarget(id),
            {
              accentClass: 'border-red-400 bg-red-600/35 text-red-100 shadow-sm',
            }
          )}

          <div className="mt-3 flex flex-wrap items-center justify-center gap-2.5">
            {canRevealMayor && (
              <button
                type="button"
                onClick={onMayorReveal}
                className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-amber-300/60 bg-gradient-to-r from-amber-500 to-yellow-500 px-3.5 py-2 text-xs font-extrabold text-slate-950 shadow-md transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
              >
                <Award className="h-4 w-4" aria-hidden="true" />
                <span>Công khai Thị Trưởng (x2)</span>
              </button>
            )}

            <button
              type="button"
              disabled={!targetId}
              onClick={() => {
                if (!targetId) return;
                onSubmitDayVote(targetId);
                setSubmittedDayVote(targetId);
              }}
              className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 px-5 py-2 text-sm font-bold text-white shadow-lg transition hover:from-red-500 hover:to-rose-500 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <Skull className="h-4 w-4" aria-hidden="true" />
              <span>{targetId ? `Treo cổ ${getPlayerName(targetId)}` : 'Treo cổ'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onSubmitDayVote('SKIP');
                setSubmittedDayVote('SKIP');
              }}
              className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-white/15 bg-slate-900/85 px-4 py-2 text-sm font-semibold text-slate-100 transition hover:border-white/30 hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <span>Bỏ qua</span>
            </button>
          </div>
        </div>
      );
    }

    return null;
  };

  const seerHistory = privateState?.seerHistory ?? [];
  const wolfSeerHistory = privateState?.wolfSeerHistory ?? [];
  const mediumHistory = privateState?.mediumHistory ?? [];
  const detectiveHistory = privateState?.detectiveHistory ?? [];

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

  return (
    <div className="pointer-events-none fixed inset-0 z-30 flex flex-col justify-between p-2.5 pt-safe pb-safe sm:p-4 select-none">
      {/* TOP BAR */}
      <header className="flex flex-col gap-2 lg:flex-row lg:items-start lg:justify-between lg:gap-3">
        {/* Top Left (Desktop) + Row 1 (Mobile) */}
        <div className="pointer-events-auto flex items-center justify-between gap-2 rounded-2xl border border-white/10 bg-slate-950/80 px-3 py-2 shadow-xl backdrop-blur-xl sm:px-4 sm:py-2.5 lg:min-w-0 lg:flex-col lg:items-start">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-xs">
            <span className="rounded-md border border-white/15 bg-white/5 px-2 py-0.5 font-mono font-bold tracking-wider text-slate-100">
              #{room.roomCode}
            </span>

            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-semibold ${
                isNight
                  ? 'border border-indigo-400/35 bg-indigo-500/20 text-indigo-100'
                  : 'border border-amber-400/35 bg-amber-500/20 text-amber-100'
              }`}
            >
              {isNight ? (
                <Moon className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Sun className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>
                {isNight ? 'Đêm' : 'Ngày'} {room.dayNumber}
              </span>
            </span>

            <span className="rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-emerald-200">
              {livingPlayers.length}/{room.players.length}
            </span>
          </div>

          <div className="sm:hidden shrink-0">
            <PhaseTimer
              phaseEndsAt={room.phaseEndsAt}
              phaseDurationSec={room.phaseDurationSec}
              isNight={isNight}
              variant="compact"
            />
          </div>

          <div className="hidden lg:block leading-tight">
            <h2 className="text-sm font-bold text-white sm:text-base">
              {phaseInfo?.title ?? room.phase}
            </h2>
            {phaseInfo?.subtitle && (
              <p className="text-xs text-slate-300">{phaseInfo.subtitle}</p>
            )}
          </div>
        </div>

        {/* Top Center (Desktop Timer) */}
        <div className="hidden sm:flex justify-center lg:shrink-0">
          <PhaseTimer
            phaseEndsAt={room.phaseEndsAt}
            phaseDurationSec={room.phaseDurationSec}
            isNight={isNight}
            variant="hud"
          />
        </div>

        {/* Top Right: Mobile Row 2 (Phase title + Control Cluster) / Desktop Top Right Cluster */}
        <div className="pointer-events-auto flex flex-wrap items-center justify-between gap-2 lg:min-w-0 lg:justify-end">
          <span className="lg:hidden truncate rounded-xl border border-white/10 bg-slate-950/75 px-2.5 py-1.5 text-xs font-bold text-slate-100 backdrop-blur-xl max-w-[140px]">
            {phaseInfo?.title ?? room.phase}
          </span>

          <div className="ml-auto flex max-w-full flex-wrap items-center justify-end gap-1.5 sm:gap-2">
            {/* Roster & Voting Board Button */}
            <button
              type="button"
              onClick={() => {
                setRosterDrawerOpen((prev) => !prev);
                setRoleDrawerOpen(false);
                setAuraPopoverOpen(false);
              }}
              aria-expanded={rosterDrawerOpen}
              aria-label="Bảng bỏ phiếu và danh sách người chơi"
              title="Bảng người chơi & Bỏ phiếu"
              className="min-h-[44px] min-w-[44px] shrink-0 whitespace-nowrap inline-flex items-center justify-center gap-1.5 rounded-2xl border border-white/15 bg-slate-950/85 px-2.5 sm:px-3 text-xs font-bold text-slate-100 shadow-xl backdrop-blur-xl transition hover:border-amber-400/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <Users className="h-4 w-4 text-sky-300 shrink-0" aria-hidden="true" />
              <span className="hidden md:inline whitespace-nowrap">Danh sách</span>
            </button>

            {/* Secret Role + Intelligence Log Button */}
            {privateState && myRoleInfo && (
              <button
                type="button"
                onClick={() => {
                  setRoleDrawerOpen((prev) => !prev);
                  setRosterDrawerOpen(false);
                  setAuraPopoverOpen(false);
                }}
                aria-expanded={roleDrawerOpen}
                aria-label="Xem vai trò bí mật và nhật ký tình báo"
                className="min-h-[44px] min-w-[44px] shrink-0 whitespace-nowrap inline-flex items-center justify-center gap-1.5 rounded-2xl border border-white/15 bg-slate-950/85 px-2.5 sm:px-3.5 text-xs font-bold text-slate-100 shadow-xl backdrop-blur-xl transition hover:border-white/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              >
                {roleDrawerOpen ? (
                  <EyeOff className="h-4 w-4 text-slate-300 shrink-0" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4 text-amber-400 shrink-0" aria-hidden="true" />
                )}
                <span className="hidden md:inline whitespace-nowrap">
                  {roleDrawerOpen ? myRoleInfo.name : 'Vai trò & Nhật ký'}
                </span>
              </button>
            )}

            {/* Aura & Emote Controls Button (Living & Dead) */}
            <button
              type="button"
              data-testid="hud-aura-btn"
              onClick={() => {
                setAuraPopoverOpen((prev) => !prev);
                setRoleDrawerOpen(false);
                setRosterDrawerOpen(false);
              }}
              aria-expanded={auraPopoverOpen}
              aria-label="Tư thế Aura và Emote"
              title="Tư thế Aura & Emote"
              className={`min-h-[44px] min-w-[44px] shrink-0 whitespace-nowrap inline-flex items-center justify-center gap-1.5 rounded-2xl border px-2.5 sm:px-3 text-xs font-bold shadow-xl backdrop-blur-xl transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                auraPopoverOpen || hasActiveAura || showMusicBanner
                  ? 'border-purple-400/65 bg-purple-500/20 text-purple-100'
                  : 'border-white/15 bg-slate-950/85 text-slate-100 hover:border-purple-400/50'
              }`}
            >
              <Sparkles
                className={`h-4 w-4 shrink-0 ${
                  showMusicBanner ? 'animate-pulse motion-reduce:animate-none text-purple-300' : 'text-purple-300'
                }`}
                aria-hidden="true"
              />
              <span className="hidden md:inline whitespace-nowrap">Aura</span>
            </button>

            {/* Quick Dual-Form Switch Button */}
            {dualFormMeta && (
              <button
                type="button"
                data-testid="hud-form-toggle-btn"
                onClick={() => onSetAuraState({ auraEmote: dualFormMeta.toggleEmote })}
                aria-label={`Đổi dạng (${dualFormMeta.forms[currentFormIndex].label})`}
                title={`Đổi dạng: ${dualFormMeta.forms[currentFormIndex].label}`}
                className="min-h-[44px] min-w-[44px] shrink-0 whitespace-nowrap inline-flex items-center justify-center gap-1.5 rounded-2xl border border-rose-400/50 bg-rose-500/20 px-2.5 sm:px-3 text-xs font-bold text-rose-100 shadow-xl backdrop-blur-xl transition hover:border-rose-300/80 hover:bg-rose-500/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              >
                <RefreshCw className="h-4 w-4 text-rose-300 shrink-0" aria-hidden="true" />
                <span className="hidden md:inline whitespace-nowrap">Form {currentFormIndex}</span>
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

            {/* Mobile-Integrated Chat Trigger (zero overlap on < sm) */}
            <button
              type="button"
              onClick={onToggleChat}
              aria-expanded={chatOpen}
              aria-label="Mở khung trò chuyện"
              className="sm:hidden relative min-h-[44px] min-w-[44px] shrink-0 inline-flex items-center justify-center rounded-2xl border border-white/15 bg-slate-950/85 px-2.5 text-slate-100 shadow-xl backdrop-blur-xl transition hover:border-amber-400/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <MessageSquare className="h-4 w-4 text-amber-400" aria-hidden="true" />
              {chatUnreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-rose-500 px-1 font-mono text-[10px] font-bold text-white ring-2 ring-slate-950">
                  {chatUnreadCount > 99 ? '99+' : chatUnreadCount}
                </span>
              )}
            </button>

            {/* Leave Room Button */}
            <button
              type="button"
              onClick={onLeaveRoom}
              aria-label="Rời phòng"
              title="Rời phòng"
              className="min-h-[44px] min-w-[44px] shrink-0 whitespace-nowrap inline-flex items-center justify-center gap-1.5 rounded-2xl border border-white/15 bg-slate-950/85 px-2.5 sm:px-3 text-xs font-semibold text-slate-200 shadow-xl backdrop-blur-xl transition hover:border-red-500/50 hover:bg-red-950/75 hover:text-red-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="hidden lg:inline whitespace-nowrap">Rời phòng</span>
            </button>
          </div>
        </div>
      </header>

      {/* CENTER DRAMATIC BANNERS & ACTIVE EVENT PILL */}
      <div className="flex flex-col items-center gap-2 px-2">
        {/* Active Event Pill */}
        {room.activeEvent && (
          <div className="pointer-events-auto flex flex-col items-center">
            <button
              type="button"
              onClick={() => setEventExpanded((prev) => !prev)}
              aria-expanded={eventExpanded}
              className={`min-h-[44px] inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-bold shadow-lg backdrop-blur-xl transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                GAME_EVENTS[room.activeEvent.id]?.badgeClass ??
                'border-amber-400/40 bg-amber-500/20 text-amber-100'
              }`}
            >
              {renderActiveEventIcon(room.activeEvent)}
              <span>Sự kiện: {room.activeEvent.title}</span>
            </button>
            {eventExpanded && (
              <div className="mt-1.5 max-w-md rounded-xl border border-white/15 bg-slate-950/[0.92] px-3.5 py-2 text-center text-xs text-slate-200 shadow-xl backdrop-blur-xl">
                {room.activeEvent.description}
              </div>
            )}
          </div>
        )}

        {/* MORNING_ANNOUNCEMENT Banner */}
        {room.phase === 'MORNING_ANNOUNCEMENT' && room.morningAnnouncement?.message && (
          <div className="pointer-events-auto max-w-xl rounded-2xl border border-amber-400/45 bg-gradient-to-b from-amber-950/90 to-slate-950/[0.92] px-5 py-3.5 text-center shadow-2xl backdrop-blur-xl">
            <div className="mb-1.5 flex items-center justify-center gap-2 text-amber-300">
              <Sun className="h-5 w-5 text-amber-400" aria-hidden="true" />
              <span className="text-xs font-extrabold uppercase tracking-widest">
                Thông Báo Bình Minh
              </span>
              <Flame className="h-4 w-4 text-orange-400" aria-hidden="true" />
            </div>
            <p className="text-sm font-semibold leading-relaxed text-amber-50 sm:text-base">
              {room.morningAnnouncement.message}
            </p>
          </div>
        )}

        {/* VOTE_RESULT Banner */}
        {room.phase === 'VOTE_RESULT' && room.voteResult?.message && (
          <div className="pointer-events-auto max-w-xl rounded-2xl border border-red-500/50 bg-gradient-to-b from-red-950/90 to-slate-950/[0.92] px-5 py-3.5 text-center shadow-2xl backdrop-blur-xl">
            <div className="mb-1.5 flex items-center justify-center gap-2 text-red-300">
              <Skull className="h-5 w-5 text-red-400" aria-hidden="true" />
              <span className="text-xs font-extrabold uppercase tracking-widest">
                Kết Quả Bỏ Phiếu
              </span>
            </div>
            <p className="text-sm font-semibold leading-relaxed text-red-50 sm:text-base">
              {room.voteResult.message}
            </p>
          </div>
        )}

        {/* Seer Flash Result */}
        {seerFlashResult && (
          <div
            className={`pointer-events-auto max-w-lg rounded-2xl border px-5 py-3 text-center shadow-2xl backdrop-blur-xl ${
              seerFlashResult.isWerewolf
                ? 'border-red-500/60 bg-gradient-to-r from-red-950/[0.92] to-rose-950/[0.92] text-red-100'
                : 'border-emerald-400/60 bg-gradient-to-r from-emerald-950/[0.92] to-sky-950/[0.92] text-emerald-100'
            }`}
          >
            <div className="mb-1 flex items-center justify-center gap-2 text-xs font-extrabold uppercase tracking-widest">
              <Eye className="h-4 w-4" aria-hidden="true" />
              <span>Thị Kiến Tiên Tri</span>
            </div>
            <p className="text-sm font-bold sm:text-base">
              {seerFlashResult.targetName} thuộc{' '}
              <span className={seerFlashResult.isWerewolf ? 'text-red-300' : 'text-emerald-300'}>
                {seerFlashResult.isWerewolf ? 'PHE ÁC (Ma Sói)' : 'PHE THIỆN'}
              </span>
            </p>
          </div>
        )}

        {/* Wolf Seer Flash Result */}
        {wolfSeerFlashResult && (
          <div className="pointer-events-auto max-w-lg rounded-2xl border border-purple-400/60 bg-gradient-to-r from-purple-950/95 via-fuchsia-950/90 to-red-950/95 px-5 py-3 text-center text-purple-100 shadow-2xl backdrop-blur-xl">
            <div className="mb-1 flex items-center justify-center gap-2 text-xs font-extrabold uppercase tracking-widest text-purple-200">
              <Sparkles className="h-4 w-4 text-fuchsia-400" aria-hidden="true" />
              <span>Sói Tiên Tri — Kết Quả Soi</span>
            </div>
            <p className="text-sm font-bold sm:text-base">
              {wolfSeerFlashResult.targetName} là{' '}
              <span className="text-fuchsia-300 underline decoration-rose-400/70 underline-offset-4">
                {ROLE_INFO[wolfSeerFlashResult.role]?.name ?? wolfSeerFlashResult.roleName}
              </span>
            </p>
          </div>
        )}

        {/* Medium Flash Result */}
        {mediumFlashResult && (
          <div className="pointer-events-auto max-w-lg rounded-2xl border border-violet-400/60 bg-gradient-to-r from-violet-950/95 to-indigo-950/95 px-5 py-3 text-center text-violet-100 shadow-2xl backdrop-blur-xl">
            <div className="mb-1 flex items-center justify-center gap-2 text-xs font-extrabold uppercase tracking-widest text-violet-200">
              <Sparkles className="h-4 w-4 text-violet-300" aria-hidden="true" />
              <span>Cô Đồng — Linh Hồn Trả Lời</span>
            </div>
            <p className="text-sm font-bold sm:text-base">
              {mediumFlashResult.targetName} là{' '}
              <span className="text-amber-300">
                {ROLE_INFO[mediumFlashResult.role]?.name ?? mediumFlashResult.roleName}
              </span>
            </p>
          </div>
        )}

        {/* Detective Flash Result */}
        {detectiveFlashResult && (
          <div className="pointer-events-auto max-w-lg rounded-2xl border border-sky-400/60 bg-gradient-to-r from-sky-950/95 to-slate-900/95 px-5 py-3 text-center text-sky-100 shadow-2xl backdrop-blur-xl">
            <div className="mb-1 flex items-center justify-center gap-2 text-xs font-extrabold uppercase tracking-widest text-sky-200">
              <Search className="h-4 w-4 text-sky-300" aria-hidden="true" />
              <span>Thám Tử — Kết Quả Đối Chiếu</span>
            </div>
            <p className="text-sm font-bold sm:text-base">
              {detectiveFlashResult.targetNames[0]} &amp; {detectiveFlashResult.targetNames[1]}:{' '}
              <span className={detectiveFlashResult.sameFaction ? 'text-emerald-300' : 'text-rose-300'}>
                {detectiveFlashResult.sameFaction ? 'CÙNG PHE' : 'KHÁC PHE'}
              </span>
            </p>
          </div>
        )}

        {/* Silenced Notice Pill */}
        {isDay && isSilenced && (
          <div className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-violet-400/50 bg-violet-950/[0.88] px-4 py-1.5 text-xs font-semibold text-violet-100 shadow-lg backdrop-blur-xl sm:text-sm">
            <VolumeX className="h-4 w-4 shrink-0 text-violet-300" aria-hidden="true" />
            <span>
              Bạn bị Pháp Sư Câm yểm bùa hôm nay (khóa chat &amp; mic, vẫn bỏ phiếu được)
            </span>
          </div>
        )}
      </div>

      {/* BOTTOM ACTION DOCK (Safe desktop clearance for ChatPanel) */}
      <footer
        className={`flex w-full justify-center transition-all ${
          chatOpen ? 'sm:pr-[25rem]' : 'sm:pr-32'
        }`}
      >
        {renderBottomDock()}
      </footer>

      {/* AURA-FARMING POSE & EMOTE POPOVER DRAWER */}
      {auraPopoverOpen && (
        <div
          className="pointer-events-auto fixed inset-0 z-40 flex items-start justify-end bg-slate-950/50 backdrop-blur-sm p-3 sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setAuraPopoverOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={auraDialogTitleId}
            className="mt-14 w-full max-w-md max-h-[82dvh] flex flex-col overflow-hidden rounded-2xl border border-purple-400/30 bg-slate-950/95 shadow-2xl backdrop-blur-xl"
          >
            <div className="flex items-center justify-between gap-3 border-b border-slate-800 px-4 py-3">
              <div className="flex items-center gap-2 min-w-0">
                <Sparkles className="h-5 w-5 text-purple-300 shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <h3 id={auraDialogTitleId} className="truncate text-sm font-extrabold text-white">
                    Tư Thế Aura &amp; Emote
                  </h3>
                  <p className="text-[11px] text-slate-300">
                    Hiển thị trực tiếp cho cả bàn chơi
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAuraPopoverOpen(false)}
                aria-label="Đóng bảng Aura và Emote"
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {showMusicBanner && activeTrack && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-purple-400/45 bg-gradient-to-r from-purple-950/75 via-slate-900/90 to-amber-950/50 px-3 py-2.5">
                  <div className="flex min-w-0 items-center gap-2">
                    <Music
                      className="h-4 w-4 shrink-0 animate-pulse motion-reduce:animate-none text-purple-300"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="rounded-full bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold uppercase text-emerald-300">
                          Đang phát nhạc
                        </span>
                        {emoteMusicSnapshot?.ducked && (
                          <span className="rounded-full bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-200">
                            Giảm âm
                          </span>
                        )}
                      </div>
                      <p className="truncate text-xs font-bold text-white">{activeTrack.title}</p>
                      <p className="truncate text-[11px] text-slate-300">{activeTrack.artist}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSetAuraState({ auraEmote: 'none' })}
                    className="min-h-[44px] inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-rose-400/50 bg-rose-500/20 px-3 py-1.5 text-xs font-bold text-rose-100 transition hover:bg-rose-500/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                  >
                    <Square className="h-3 w-3 fill-current" aria-hidden="true" />
                    <span>Dừng nhạc</span>
                  </button>
                </div>
              )}

              {dualFormMeta && (
                <div className="rounded-xl border border-rose-400/40 bg-gradient-to-r from-rose-950/60 via-slate-900/90 to-amber-950/40 px-3 py-2.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-rose-100">
                      <RefreshCw className="h-4 w-4 text-rose-300 shrink-0" aria-hidden="true" />
                      <span>Chuyển Đổi Hình Dạng</span>
                    </div>
                    <span className="rounded-full border border-rose-400/40 bg-rose-500/20 px-2 py-0.5 text-[10px] font-bold text-rose-200">
                      Form {currentFormIndex}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-200">
                    Đang dùng:{' '}
                    <strong className="text-amber-300">
                      {dualFormMeta.forms[currentFormIndex].label}
                    </strong>
                  </p>
                  <button
                    type="button"
                    onClick={() => onSetAuraState({ auraEmote: dualFormMeta.toggleEmote })}
                    className="min-h-[44px] flex w-full items-center justify-center gap-2 rounded-lg border border-rose-400/50 bg-rose-500/25 px-3 py-2 text-xs font-bold text-rose-50 transition hover:bg-rose-500/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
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
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                    Tư thế Aura-Farming
                  </span>
                  <span className="text-[11px] font-medium text-amber-300">
                    {AURA_POSE_OPTIONS.find((p) => p.value === currentAuraPose)?.label ?? 'Tự nhiên'}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {AURA_POSE_OPTIONS.map((pose) => {
                    const active = currentAuraPose === pose.value;
                    return (
                      <button
                        key={pose.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onSetAuraState({ auraPose: pose.value })}
                        className={`min-h-[48px] flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                          active
                            ? 'border-amber-400/80 bg-amber-500/20 text-amber-100 ring-1 ring-amber-400/30'
                            : 'border-white/10 bg-slate-900/75 text-slate-200 hover:border-amber-400/40'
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
                          <div className="truncate text-[10px] text-slate-400">{pose.tag}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {exclusiveEmotes.length > 0 && (
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-rose-200">
                      Emote Độc Quyền
                    </span>
                    <span className="text-[11px] font-medium text-amber-300">
                      {currentCharacterSkin}
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {exclusiveEmotes.map((emote) => {
                      const active = currentAuraEmote === emote.value;
                      const track = emote.trackId ? EMOTE_MUSIC_TRACKS[emote.trackId] : null;
                      return (
                        <button
                          key={emote.value}
                          type="button"
                          aria-pressed={emote.isFormToggle ? undefined : active}
                          onClick={() => onSetAuraState({ auraEmote: emote.value })}
                          className={`min-h-[48px] flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                            active
                              ? 'border-rose-400/85 bg-rose-500/20 text-rose-100 ring-1 ring-rose-400/35'
                              : 'border-white/10 bg-slate-900/75 text-slate-200 hover:border-rose-400/45'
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
                                <div className="truncate text-[10px] text-rose-200">
                                  {track.title}
                                </div>
                              )}
                            </div>
                          </div>
                          {emote.isFormToggle ? (
                            <RefreshCw className="h-4 w-4 shrink-0 text-rose-300" aria-hidden="true" />
                          ) : active ? (
                            <CheckCircle2 className="h-4 w-4 shrink-0 text-rose-300" aria-hidden="true" />
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                    Emote &amp; Nhạc Nền
                  </span>
                  <span className="text-[11px] font-medium text-purple-300">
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
                        className={`min-h-[48px] flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                          active
                            ? 'border-purple-400/85 bg-purple-500/20 text-purple-100 ring-1 ring-purple-400/35'
                            : 'border-white/10 bg-slate-900/75 text-slate-200 hover:border-purple-400/40'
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
                              <div className="truncate text-[10px] text-purple-200">
                                {track.title}
                              </div>
                            )}
                          </div>
                        </div>
                        {active && (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-purple-300" aria-hidden="true" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {youtubeTracks.length > 0 && (
                <div className="border-t border-slate-800 pt-3">
                  <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-300">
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
                        className="min-h-[36px] inline-flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-slate-900/80 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 transition hover:border-amber-400/50 hover:text-amber-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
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

      {/* SECRET ROLE & PRIVATE INTELLIGENCE DRAWER */}
      {roleDrawerOpen && privateState && myRoleInfo && (
        <div
          className="pointer-events-auto fixed inset-0 z-40 flex items-start justify-end bg-slate-950/50 backdrop-blur-sm p-3 sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setRoleDrawerOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={roleDialogTitleId}
            className="mt-14 w-full max-w-md max-h-[82dvh] flex flex-col overflow-hidden rounded-2xl border border-white/15 bg-slate-950/95 shadow-2xl backdrop-blur-xl"
          >
            <div className="flex items-center justify-between gap-3 border-b border-slate-800 px-4 py-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <span style={{ color: myRoleInfo.color }} className="shrink-0">
                  {renderRoleIconByKey(myRoleInfo.iconKey, 'h-5 w-5')}
                </span>
                <div className="min-w-0">
                  <h3
                    id={roleDialogTitleId}
                    className="truncate text-base font-extrabold"
                    style={{ color: myRoleInfo.color }}
                  >
                    {myRoleInfo.name}
                  </h3>
                  <p className="text-[11px] text-slate-300">{myRoleInfo.factionLabel}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setRoleDrawerOpen(false)}
                aria-label="Đóng bảng vai trò"
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3.5 text-xs">
              <p className="leading-relaxed text-slate-200">{myRoleInfo.description}</p>

              {/* Status Badges */}
              <div className="space-y-1.5">
                {privateState.loverName && (
                  <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-pink-500/35 bg-pink-950/40 px-3 py-2 font-semibold text-pink-100">
                    <Heart className="h-4 w-4 fill-pink-400 text-pink-400 shrink-0" aria-hidden="true" />
                    <span>Cặp Đôi với {privateState.loverName}</span>
                    {privateState.loversMixedFaction && (
                      <span className="ml-auto rounded-full bg-pink-500/30 px-2 py-0.5 text-[10px] font-bold">
                        Phe Thứ 3
                      </span>
                    )}
                  </div>
                )}

                {privateState.turnedWerewolf && (
                  <div className="flex items-center gap-2 rounded-xl border border-red-500/40 bg-red-950/50 px-3 py-2 font-semibold text-red-100">
                    <Flame className="h-4 w-4 text-orange-400 shrink-0" aria-hidden="true" />
                    <span>Đã hóa Ma Sói — Hành động cùng bầy Sói</span>
                  </div>
                )}

                {privateState.role === 'ELDER' && (
                  <div className="flex items-center gap-2 rounded-xl border border-sky-500/35 bg-sky-950/40 px-3 py-2 font-semibold text-sky-100">
                    <Shield className="h-4 w-4 text-sky-400 shrink-0" aria-hidden="true" />
                    <span>Mạng Già Làng: {privateState.elderLives ?? 2}/2</span>
                  </div>
                )}

                {privateState.villagerPowersDisabled && (
                  <div className="flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-950/50 px-3 py-2 font-semibold text-amber-100">
                    <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0" aria-hidden="true" />
                    <span>Chức năng phe Dân đã bị vô hiệu hóa</span>
                  </div>
                )}

                {privateState.dousedPlayerIds.length > 0 && (
                  <div className="rounded-xl border border-orange-500/40 bg-orange-950/40 px-3 py-2 text-orange-100">
                    <div className="flex items-center gap-1.5 font-semibold mb-1">
                      <Droplets className="h-4 w-4 text-orange-400" aria-hidden="true" />
                      <span>Mục tiêu đã tẩm xăng:</span>
                    </div>
                    <p className="text-orange-200">
                      {privateState.dousedPlayerIds.map((id) => getPlayerName(id)).join(', ')}
                    </p>
                  </div>
                )}

                {(privateState.isCharmed || privateState.charmedPeerNames.length > 0) && (
                  <div className="rounded-xl border border-fuchsia-500/40 bg-fuchsia-950/40 px-3 py-2 text-fuchsia-100">
                    <div className="flex items-center gap-1.5 font-semibold mb-1">
                      <Music className="h-4 w-4 text-fuchsia-400" aria-hidden="true" />
                      <span>
                        {privateState.role === 'PIPER'
                          ? 'Người đã bị mê hoặc:'
                          : 'Bạn đang bị thôi miên — Đồng minh mê hoặc:'}
                      </span>
                    </div>
                    <p className="text-fuchsia-200">
                      {privateState.charmedPeerNames.length > 0
                        ? privateState.charmedPeerNames.join(', ')
                        : 'Chưa có người nào khác'}
                    </p>
                  </div>
                )}
              </div>

              {/* Private Intelligence Log */}
              {(seerHistory.length > 0 ||
                wolfSeerHistory.length > 0 ||
                mediumHistory.length > 0 ||
                detectiveHistory.length > 0 ||
                privateState.privateNotices.length > 0) && (
                <div className="border-t border-slate-800 pt-3 space-y-2">
                  <div className="flex items-center gap-1.5 font-bold uppercase tracking-wider text-amber-300">
                    <ScrollText className="h-4 w-4" aria-hidden="true" />
                    <span>Nhật ký tình báo riêng</span>
                  </div>

                  {seerHistory.map((item, idx) => (
                    <div
                      key={`seer-${idx}`}
                      className="rounded-lg border border-slate-800 bg-slate-900/80 px-3 py-2 text-slate-200"
                    >
                      <span className="font-mono text-amber-300">Đêm {item.dayNumber}: </span>
                      Soi <strong>{item.targetName}</strong> →{' '}
                      <strong className={item.isWerewolf ? 'text-red-300' : 'text-emerald-300'}>
                        {item.isWerewolf ? 'Ma Sói' : 'Không phải Sói'}
                      </strong>
                    </div>
                  ))}

                  {wolfSeerHistory.map((item, idx) => (
                    <div
                      key={`wseer-${idx}`}
                      className="rounded-lg border border-purple-500/30 bg-purple-950/30 px-3 py-2 text-purple-100"
                    >
                      <span className="font-mono text-purple-300">Đêm {item.dayNumber}: </span>
                      <strong>{item.targetName}</strong> là{' '}
                      <strong>{ROLE_INFO[item.role]?.name ?? item.roleName}</strong>
                    </div>
                  ))}

                  {mediumHistory.map((item, idx) => (
                    <div
                      key={`med-${idx}`}
                      className="rounded-lg border border-violet-500/30 bg-violet-950/30 px-3 py-2 text-violet-100"
                    >
                      <span className="font-mono text-violet-300">Đêm {item.dayNumber}: </span>
                      Hồn của <strong>{item.targetName}</strong> là{' '}
                      <strong>{ROLE_INFO[item.role]?.name ?? item.roleName}</strong>
                    </div>
                  ))}

                  {detectiveHistory.map((item, idx) => (
                    <div
                      key={`det-${idx}`}
                      className="rounded-lg border border-sky-500/30 bg-sky-950/30 px-3 py-2 text-sky-100"
                    >
                      <span className="font-mono text-sky-300">Đêm {item.dayNumber}: </span>
                      <strong>{item.targetNames[0]}</strong> &amp;{' '}
                      <strong>{item.targetNames[1]}</strong> →{' '}
                      <strong className={item.sameFaction ? 'text-emerald-300' : 'text-rose-300'}>
                        {item.sameFaction ? 'CÙNG PHE' : 'KHÁC PHE'}
                      </strong>
                    </div>
                  ))}

                  {privateState.privateNotices.map((notice, idx) => (
                    <div
                      key={`notice-${idx}`}
                      className="rounded-lg border border-amber-500/30 bg-amber-950/25 px-3 py-2 text-amber-100"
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

      {/* PLAYER ROSTER & LIVE VOTING BOARD DRAWER */}
      {rosterDrawerOpen && (
        <div
          className="pointer-events-auto fixed inset-0 z-40 flex items-start justify-end bg-slate-950/50 backdrop-blur-sm p-3 sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setRosterDrawerOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={rosterDialogTitleId}
            className="mt-14 w-full max-w-md max-h-[82dvh] flex flex-col overflow-hidden rounded-2xl border border-white/15 bg-slate-950/95 shadow-2xl backdrop-blur-xl"
          >
            <div className="flex items-center justify-between gap-3 border-b border-slate-800 px-4 py-3">
              <div className="flex items-center gap-2">
                <Users className="h-5 w-5 text-sky-300" aria-hidden="true" />
                <div>
                  <h3 id={rosterDialogTitleId} className="text-sm font-bold text-slate-100">
                    Danh sách &amp; Bỏ phiếu ({livingPlayers.length}/{room.players.length} sống)
                  </h3>
                  <p className="text-[11px] text-slate-300">
                    {room.settings?.rules?.anonymousVoting && room.phase === 'DAY_VOTING'
                      ? 'Bỏ phiếu kín đang bật'
                      : canPickTargetInRoster
                        ? 'Chạm vào người chơi để chọn mục tiêu'
                        : 'Trạng thái bàn chơi trực tiếp'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setRosterDrawerOpen(false)}
                aria-label="Đóng bảng người chơi"
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {room.players.map((p) => {
                const isSelected = selectedTargetIds.includes(p.id);
                const isDisabled =
                  !canPickTargetInRoster ||
                  disabledTargetSet.has(p.id) ||
                  (room.phase === 'NIGHT_MEDIUM' ? p.isAlive : !p.isAlive) ||
                  ((room.phase === 'DAY_VOTING' || room.phase === 'HUNTER_SHOT') &&
                    p.id === myPlayerId);
                const isAnonLive =
                  Boolean(room.settings?.rules?.anonymousVoting) &&
                  room.phase === 'DAY_VOTING';
                const votesCount = p.votesReceived ?? 0;

                return (
                  <div
                    key={p.id}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 transition ${
                      isSelected
                        ? 'border-amber-400/80 bg-amber-500/15'
                        : !p.isAlive
                          ? 'border-slate-800/70 bg-slate-900/45 opacity-75'
                          : 'border-white/10 bg-slate-900/75'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className="h-4 w-4 shrink-0 rounded-full border border-white/25"
                        style={{ backgroundColor: p.appearance?.shirtColor ?? '#64748b' }}
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`truncate text-xs sm:text-sm font-semibold ${
                              p.isAlive ? 'text-slate-100' : 'text-slate-400 line-through'
                            }`}
                          >
                            {p.name}
                          </span>
                          {p.isHost && <Crown className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />}
                          {p.isBot && (
                            <span className="inline-flex items-center gap-0.5 rounded bg-cyan-500/20 px-1 py-0.5 text-[10px] font-bold text-cyan-200">
                              <Bot className="h-2.5 w-2.5" aria-hidden="true" />
                              BOT
                            </span>
                          )}
                          {p.isMayorRevealed && (
                            <span className="inline-flex items-center gap-0.5 rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-200">
                              <Award className="h-3 w-3" aria-hidden="true" />
                              Thị Trưởng
                            </span>
                          )}
                          {p.isSilenced && p.isAlive && (
                            <span className="inline-flex items-center gap-0.5 rounded bg-violet-500/20 px-1.5 py-0.5 text-[10px] font-bold text-violet-200">
                              <VolumeX className="h-3 w-3" aria-hidden="true" />
                              Câm
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {p.revealedRole ? ROLE_INFO[p.revealedRole]?.name : p.isAlive ? 'Còn sống' : 'Đã loại'}
                          {room.phase === 'DAY_VOTING' && p.hasVoted && (
                            <span className="ml-2 text-emerald-300">
                              {isAnonLive
                                ? '· Đã bỏ phiếu'
                                : p.votedForId === 'SKIP'
                                  ? '· Bỏ qua'
                                  : p.votedForId
                                    ? `· Bầu ${getPlayerName(p.votedForId)}`
                                    : '· Đã bầu'}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      {!isAnonLive && votesCount > 0 && (
                        <span className="rounded-full border border-red-400/50 bg-red-500/20 px-2 py-0.5 font-mono text-xs font-bold text-red-200">
                          {votesCount} phiếu
                        </span>
                      )}

                      {canPickTargetInRoster && !isDisabled && (
                        <button
                          type="button"
                          onClick={() => {
                            onSelectTarget(p.id);
                            setRosterDrawerOpen(false);
                          }}
                          className={`min-h-[44px] rounded-lg border px-3 py-1.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                            isSelected
                              ? 'border-amber-400 bg-amber-500/30 text-amber-100'
                              : 'border-white/15 bg-slate-800 text-slate-100 hover:border-amber-400/50'
                          }`}
                        >
                          {isSelected ? 'Đã chọn' : 'Chọn'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default GameHUD;
