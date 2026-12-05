import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  CloudFog,
  Crosshair,
  Droplets,
  Eye,
  FastForward,
  Flame,
  FlaskConical,
  Ghost,
  Heart,
  Moon,
  Music,
  RefreshCw,
  Search,
  Shield,
  Skull,
  Sparkles,
  Sun,
  Users,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import type {
  AuraEmoteId,
  CharacterFormIndex,
  PrivatePlayerState,
  PublicPlayer,
  RoomState,
} from '../../types/game';
import {
  AURA_EMOTE_OPTIONS,
  CHARACTER_SIGNATURE_META,
  DUAL_FORM_SKINS,
  isDualFormSkin,
} from '../../config/constants';
import {
  MysticBadge,
  MysticButton,
  MysticCard,
  useMysticApp,
} from '../ui/MysticPrimitives';

export interface InGameActionDockProps {
  room: RoomState;
  privateState: PrivatePlayerState | null;
  myPlayerId: string;
  selectedTargetIds: string[];
  hasActiveAura?: boolean;
  showMusicBanner?: boolean;
  auraPopoverOpen?: boolean;
  onToggleAura: () => void;
  onOpenPlayerDrawer: () => void;
  onSetAuraState: (state: {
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
}

export const InGameActionDock: React.FC<InGameActionDockProps> = React.memo(
  function InGameActionDock({
    room,
    privateState,
    myPlayerId,
    selectedTargetIds,
    hasActiveAura = false,
    showMusicBanner = false,
    auraPopoverOpen = false,
    onToggleAura,
    onOpenPlayerDrawer,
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
  }) {
    const { isActionPending } = useMysticApp();

    const [nightSubmitted, setNightSubmitted] = useState(false);
    const [wolfSeerTargetId, setWolfSeerTargetId] = useState<string | null>(null);
    const [wolfSeerLocalSubmitted, setWolfSeerLocalSubmitted] = useState(false);
    const [witchSaveTargetId, setWitchSaveTargetId] = useState<string | null>(null);
    const [witchPoisonTargetId, setWitchPoisonTargetId] = useState<string | null>(null);
    const [hunterTargetId, setHunterTargetId] = useState<string | null>(null);
    const [hunterSubmitted, setHunterSubmitted] = useState(false);
    const [skipRequested, setSkipRequested] = useState(false);
    const [submittedDayVote, setSubmittedDayVote] = useState<string | 'SKIP' | null>(null);

    const isNight = room.phase.startsWith('NIGHT_');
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

    const currentCharacterSkin = me?.appearance?.characterSkin ?? 'none';
    const currentAuraEmote: AuraEmoteId = me?.appearance?.auraEmote ?? 'none';
    const dualFormMeta = isDualFormSkin(currentCharacterSkin)
      ? DUAL_FORM_SKINS[currentCharacterSkin]
      : null;
    const currentFormIndex: CharacterFormIndex = me?.appearance?.characterForm === 1 ? 1 : 0;
    const skinSignatureEmote = useMemo(() => {
      if (!currentCharacterSkin || currentCharacterSkin === 'none') return null;
      return (
        AURA_EMOTE_OPTIONS.find(
          (emote) =>
            emote.characterSkin === currentCharacterSkin &&
            !emote.isFormToggle &&
            Boolean(CHARACTER_SIGNATURE_META[emote.value])
        ) ?? null
      );
    }, [currentCharacterSkin]);

    const nightPending = isActionPending('nightAction');
    const wolfSeerPending = isActionPending('wolfSeerAction');
    const hunterPending = isActionPending('hunterShot');
    const mayorPending = isActionPending('mayorReveal');
    const skipPending = isActionPending('skipDiscussion');
    const votePending = isActionPending('vote');

    if (
      room.phase === 'LOBBY' ||
      room.phase === 'GAME_OVER' ||
      room.phase === 'MORNING_ANNOUNCEMENT' ||
      room.phase === 'VOTE_RESULT'
    ) {
      return null;
    }

    const renderTargetBanner = (
      pickedIds: string[],
      hintText: string,
      onClear?: () => void
    ) => (
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-violet-500/20 bg-[#060711]/55 px-3 py-1.5 text-xs">
        <div className="flex min-w-0 items-center gap-1.5">
          <Crosshair
            className={`h-3.5 w-3.5 shrink-0 ${
              pickedIds.length > 0 ? 'text-amber-400' : 'text-violet-300/70'
            }`}
            aria-hidden="true"
          />
          {pickedIds.length > 0 ? (
            <span className="truncate text-[#f1f5f9]">
              Mục tiêu:{' '}
              <strong className="text-amber-300">
                {pickedIds.map((id) => getPlayerName(id)).join(', ')}
              </strong>
            </span>
          ) : (
            <span className="truncate text-[#94a3b8]">{hintText}</span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {pickedIds.length > 0 && onClear && (
            <button
              type="button"
              onClick={onClear}
              aria-label="Bỏ chọn mục tiêu"
              className="inline-flex h-7 items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2 text-[11px] font-medium text-[#cbd5e1] transition hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <X className="h-3 w-3" aria-hidden="true" />
              <span>Xóa</span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenPlayerDrawer}
            className="inline-flex h-7 items-center gap-1 rounded-lg border border-violet-400/30 bg-violet-500/15 px-2 text-[11px] font-semibold text-violet-200 transition hover:border-amber-400/45 hover:bg-violet-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <Users className="h-3 w-3" aria-hidden="true" />
            <span>Danh sách</span>
          </button>
        </div>
      </div>
    );

    const renderPlayerChips = (
      players: PublicPlayer[],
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
        'border-amber-400/80 bg-amber-500/20 text-amber-100 shadow-[0_0_12px_-4px_rgba(245,158,11,0.55)]';

      return (
        <div className="flex max-h-24 flex-wrap items-center justify-center gap-1.5 overflow-y-auto px-0.5 py-0.5">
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
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full border transition-[background-color,border-color,transform] duration-150 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                  options?.compact ? 'px-2.5 py-1 text-xs' : 'px-3 py-1 text-xs sm:text-sm'
                } font-medium ${
                  isDisabled
                    ? 'cursor-not-allowed border-white/10 bg-[#060711]/55 text-slate-500 line-through'
                    : isSelected
                      ? accent
                      : 'border-violet-500/25 bg-[#13162b]/85 text-[#f1f5f9] hover:border-violet-400/55 hover:bg-violet-950/60'
                }`}
              >
                {isSelected && selectedIds.length > 1 && (
                  <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-amber-400 text-[10px] font-bold text-[#060711]">
                    {selectOrder}
                  </span>
                )}
                <span className="max-w-[120px] truncate">{player.name}</span>
                {player.id === myPlayerId && (
                  <span className="text-[10px] text-violet-300">(Bạn)</span>
                )}
              </button>
            );
          })}
        </div>
      );
    };

    const renderSubmittedBanner = (text: string) => (
      <div className="flex items-center justify-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-950/40 px-3 py-2.5 text-xs sm:text-sm font-semibold text-emerald-200">
        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
        <span>{text}</span>
      </div>
    );

    // 1. HUNTER_SHOT phase
    if (room.phase === 'HUNTER_SHOT') {
      if (privateState?.canHunterShoot) {
        return (
          <MysticCard
            variant="strong"
            glow="crimson"
            padding="sm"
            className="pointer-events-auto w-full max-w-xl max-h-[46dvh] overflow-y-auto overscroll-contain animate-mystic-fade-in"
          >
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-rose-200">
                <Crosshair
                  className="h-4 w-4 animate-mystic-pulse motion-reduce:animate-none text-rose-400"
                  aria-hidden="true"
                />
                <span className="font-mystic text-xs sm:text-sm font-bold uppercase tracking-wider text-amber-200">
                  Phát Súng Cuối Cùng — Thợ Săn
                </span>
              </div>
              <MysticBadge variant="crimson" size="xs">
                Kéo theo 1 người chơi
              </MysticBadge>
            </div>

            {hunterSubmitted ? (
              renderSubmittedBanner('Đã bóp cò! Đang xử lý phát súng cuối cùng...')
            ) : (
              <>
                {renderTargetBanner(
                  activeHunterTargetId ? [activeHunterTargetId] : [],
                  'Chạm nhân vật 3D hoặc chọn bên dưới để nhắm bắn',
                  () => {
                    setHunterTargetId(null);
                    onSelectTarget(null);
                  }
                )}

                {renderPlayerChips(
                  livingPlayers.filter((p) => p.id !== myPlayerId),
                  activeHunterTargetId ? [activeHunterTargetId] : [],
                  (id) => {
                    setHunterTargetId(id);
                    onSelectTarget(id);
                  },
                  {
                    accentClass:
                      'border-rose-400 bg-rose-600/35 text-rose-50 shadow-[0_0_12px_-3px_rgba(225,29,72,0.6)]',
                  }
                )}

                <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2">
                  <MysticButton
                    variant="danger"
                    size="sm"
                    disabled={!activeHunterTargetId}
                    loading={hunterPending}
                    icon={<Crosshair className="h-4 w-4" />}
                    onClick={() => {
                      if (!activeHunterTargetId || hunterPending) return;
                      onSubmitHunterShot(activeHunterTargetId);
                      setHunterSubmitted(true);
                    }}
                  >
                    {activeHunterTargetId
                      ? `Bắn hạ ${getPlayerName(activeHunterTargetId)}`
                      : 'Chọn mục tiêu để bắn'}
                  </MysticButton>

                  <MysticButton
                    variant="secondary"
                    size="sm"
                    disabled={hunterPending}
                    onClick={() => {
                      if (hunterPending) return;
                      onSubmitHunterShot(null);
                      setHunterSubmitted(true);
                    }}
                  >
                    Không bắn
                  </MysticButton>
                </div>
              </>
            )}
          </MysticCard>
        );
      }

      return (
        <MysticCard
          variant="strong"
          glow="crimson"
          padding="sm"
          className="pointer-events-auto inline-flex items-center gap-2.5 px-4 py-2.5 animate-mystic-fade-in"
        >
          <Crosshair
            className="h-4 w-4 shrink-0 animate-mystic-pulse motion-reduce:animate-none text-rose-400"
            aria-hidden="true"
          />
          <span className="text-xs sm:text-sm font-semibold text-rose-100">
            Thợ Săn đang nhắm phát súng cuối cùng...
          </span>
        </MysticCard>
      );
    }

    // 2. Dead / Spectator Ghost Banner
    if (me && !me.isAlive) {
      return (
        <MysticCard
          variant="default"
          glow="amethyst"
          padding="sm"
          className="pointer-events-auto flex flex-wrap items-center justify-center gap-3 px-4 py-2.5 animate-mystic-fade-in"
        >
          <div className="flex items-center gap-2.5">
            <Ghost className="h-4 w-4 shrink-0 text-violet-300" aria-hidden="true" />
            <div className="text-left">
              <p className="text-xs sm:text-sm font-semibold text-[#f1f5f9]">
                Bạn đã hy sinh — Chế độ Linh Hồn
              </p>
              <p className="text-[11px] text-[#94a3b8]">
                Quan sát bàn chơi và trò chuyện tại kênh Hồn Ma.
              </p>
            </div>
          </div>

          <MysticButton
            variant="secondary"
            size="sm"
            icon={<Sparkles className="h-3.5 w-3.5 text-violet-300" />}
            onClick={onToggleAura}
          >
            Aura
          </MysticButton>
        </MysticCard>
      );
    }

    // 3. Active Night Role Controls
    if (me?.isAlive && isNight && nightPrompt?.active) {
      // NIGHT_CUPID
      if (room.phase === 'NIGHT_CUPID') {
        const picked = validSelectedTargets.slice(0, 2);
        return (
          <MysticCard
            variant="strong"
            glow="amethyst"
            padding="sm"
            className="pointer-events-auto w-full max-w-xl animate-mystic-fade-in"
          >
            <div className="mb-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-pink-200">
                <Heart className="h-4 w-4 fill-pink-500/35 text-pink-400" aria-hidden="true" />
                <span className="text-xs sm:text-sm font-bold">
                  Cupid — Chọn 2 người se duyên
                </span>
              </div>
              <MysticBadge variant="crimson" size="xs">
                <span className="font-mono-code tabular-nums">{picked.length}/2</span>
              </MysticBadge>
            </div>

            {effectiveNightSubmitted ? (
              renderSubmittedBanner('Đã bắn mũi tên tình yêu!')
            ) : (
              <>
                {renderTargetBanner(
                  picked,
                  'Chạm 2 nhân vật 3D hoặc chọn bên dưới để ghép đôi',
                  () => onSelectTarget(null)
                )}
                {renderPlayerChips(livingPlayers, picked, (id) => onSelectTarget(id), {
                  disabledIds: disabledTargetSet,
                  accentClass: 'border-pink-400 bg-pink-500/30 text-pink-100',
                })}
                <div className="mt-2.5 flex justify-center">
                  <MysticButton
                    variant="primary"
                    size="sm"
                    disabled={picked.length !== 2}
                    loading={nightPending}
                    icon={<Heart className="h-4 w-4" />}
                    onClick={() => {
                      if (picked.length !== 2 || nightPending) return;
                      onSubmitCupidLink(picked);
                      setNightSubmitted(true);
                    }}
                  >
                    Se duyên Cặp Đôi
                  </MysticButton>
                </div>
              </>
            )}
          </MysticCard>
        );
      }

      // NIGHT_BODYGUARD
      if (room.phase === 'NIGHT_BODYGUARD') {
        const targetId = validSelectedTargets[0] ?? null;
        return (
          <MysticCard
            variant="strong"
            glow="emerald"
            padding="sm"
            className="pointer-events-auto w-full max-w-xl animate-mystic-fade-in"
          >
            <div className="mb-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-emerald-200">
                <Shield className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                <span className="text-xs sm:text-sm font-bold">
                  Bảo Vệ — Chọn 1 người để che chở
                </span>
              </div>
            </div>

            {effectiveNightSubmitted ? (
              renderSubmittedBanner('Đã xác nhận mục tiêu bảo vệ!')
            ) : (
              <>
                {renderTargetBanner(
                  targetId ? [targetId] : [],
                  'Chạm nhân vật 3D hoặc chọn người cần bảo vệ',
                  () => onSelectTarget(null)
                )}
                {renderPlayerChips(
                  livingPlayers,
                  targetId ? [targetId] : [],
                  (id) => onSelectTarget(id),
                  {
                    disabledIds: disabledTargetSet,
                    accentClass: 'border-emerald-400 bg-emerald-500/25 text-emerald-100',
                  }
                )}
                <div className="mt-2.5 flex justify-center">
                  <MysticButton
                    variant="emerald"
                    size="sm"
                    disabled={!targetId}
                    loading={nightPending}
                    icon={<Shield className="h-4 w-4" />}
                    onClick={() => {
                      if (!targetId || nightPending) return;
                      onSubmitBodyguard(targetId);
                      setNightSubmitted(true);
                    }}
                  >
                    {targetId ? `Bảo vệ ${getPlayerName(targetId)}` : 'Chọn mục tiêu bảo vệ'}
                  </MysticButton>
                </div>
              </>
            )}
          </MysticCard>
        );
      }

      // NIGHT_SILENCER
      if (room.phase === 'NIGHT_SILENCER') {
        const targetId = validSelectedTargets[0] ?? null;
        return (
          <MysticCard
            variant="strong"
            glow="amethyst"
            padding="sm"
            className="pointer-events-auto w-full max-w-xl animate-mystic-fade-in"
          >
            <div className="mb-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-violet-200">
                <VolumeX className="h-4 w-4 text-violet-400" aria-hidden="true" />
                <span className="text-xs sm:text-sm font-bold">
                  Pháp Sư Câm — Chọn 1 người bị khóa miệng sáng mai
                </span>
              </div>
            </div>

            {effectiveNightSubmitted ? (
              renderSubmittedBanner('Đã yểm bùa câm thành công!')
            ) : (
              <>
                {renderTargetBanner(
                  targetId ? [targetId] : [],
                  'Chạm nhân vật 3D hoặc chọn người bị yểm bùa câm',
                  () => onSelectTarget(null)
                )}
                {renderPlayerChips(
                  livingPlayers,
                  targetId ? [targetId] : [],
                  (id) => onSelectTarget(id),
                  {
                    disabledIds: disabledTargetSet,
                    accentClass: 'border-violet-400 bg-violet-500/30 text-violet-100',
                  }
                )}
                <div className="mt-2.5 flex justify-center">
                  <MysticButton
                    variant="primary"
                    size="sm"
                    disabled={!targetId}
                    loading={nightPending}
                    icon={<VolumeX className="h-4 w-4" />}
                    onClick={() => {
                      if (!targetId || nightPending) return;
                      onSubmitSilencer(targetId);
                      setNightSubmitted(true);
                    }}
                  >
                    {targetId ? `Yểm bùa ${getPlayerName(targetId)}` : 'Yểm bùa câm'}
                  </MysticButton>
                </div>
              </>
            )}
          </MysticCard>
        );
      }

      // NIGHT_WEREWOLF (supports 1 or 2 targets + inline Wolf Seer inspect respecting FOGGY_NIGHT)
      if (room.phase === 'NIGHT_WEREWOLF') {
        const maxTargets = nightPrompt.maxTargets ?? 1;
        const picked = validSelectedTargets.slice(0, maxTargets);
        const inspectCandidates = livingPlayers.filter((p) => p.id !== myPlayerId);
        const packVotesEntries = Object.entries(nightPrompt.wolfVotes ?? {}).filter(
          ([voterId, targets]) => voterId !== myPlayerId && Array.isArray(targets) && targets.length > 0
        );

        return (
          <MysticCard
            variant="strong"
            glow="crimson"
            padding="sm"
            className="pointer-events-auto w-full max-w-xl max-h-[46dvh] overflow-y-auto overscroll-contain space-y-2.5 animate-mystic-fade-in"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-rose-200">
                <Skull className="h-4 w-4 text-rose-400" aria-hidden="true" />
                <span className="text-xs sm:text-sm font-bold">
                  {maxTargets > 1
                    ? `Bầy Sói săn mồi — Chọn tối đa ${maxTargets} mục tiêu`
                    : 'Bầy Sói săn mồi — Chọn nạn nhân đêm nay'}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                {effectiveNightSubmitted && (
                  <MysticBadge
                    variant="emerald"
                    size="xs"
                    icon={<CheckCircle2 className="h-3 w-3" />}
                  >
                    Đã gửi phiếu
                  </MysticBadge>
                )}
                <MysticBadge variant="crimson" size="xs">
                  <span className="font-mono-code tabular-nums">
                    {picked.length}/{maxTargets}
                  </span>
                </MysticBadge>
              </div>
            </div>

            {packVotesEntries.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-rose-500/25 bg-rose-950/30 px-2.5 py-1.5 text-[11px] text-rose-100/90">
                <span className="font-bold text-rose-300">Đồng đội chọn:</span>
                {packVotesEntries.map(([voterId, targets]) => (
                  <span
                    key={voterId}
                    className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[11px]"
                  >
                    {getPlayerName(voterId)} → {targets.map((t) => getPlayerName(t)).join(', ')}
                  </span>
                ))}
              </div>
            )}

            {renderTargetBanner(
              picked,
              'Chạm nhân vật 3D hoặc chọn con mồi bên dưới',
              () => onSelectTarget(null)
            )}

            {renderPlayerChips(livingPlayers, picked, (id) => onSelectTarget(id), {
              disabledIds: disabledTargetSet,
              accentClass: 'border-rose-400 bg-rose-600/35 text-rose-50',
            })}

            <div className="flex flex-wrap items-center justify-center gap-2">
              <MysticButton
                variant="danger"
                size="sm"
                className="max-w-full"
                disabled={picked.length === 0 || picked.length > maxTargets}
                loading={nightPending}
                icon={<Skull className="h-4 w-4" />}
                onClick={() => {
                  if (picked.length === 0 || nightPending) return;
                  onSubmitWerewolfVote(picked);
                  setNightSubmitted(true);
                }}
              >
                {picked.length === 1
                  ? `Xác nhận cắn ${getPlayerName(picked[0])}`
                  : picked.length > 1
                    ? `Xác nhận cắn (${picked.length} mục tiêu)`
                    : 'Xác nhận cắn'}
              </MysticButton>
            </div>

            {privateState?.role === 'WOLF_SEER' && (
              <div className="border-t border-violet-500/20 pt-2.5">
                {isFoggyNight ? (
                  <div className="flex items-center justify-center gap-2 rounded-xl border border-slate-600/45 bg-[#060711]/70 px-3 py-2 text-xs font-medium text-[#cbd5e1]">
                    <CloudFog className="h-4 w-4 text-slate-300 shrink-0" aria-hidden="true" />
                    <span>Đêm Sương Mù — Sói Tiên Tri không thể soi đêm nay</span>
                  </div>
                ) : wolfSeerDone ? (
                  <div className="flex items-center justify-center gap-2 rounded-xl border border-violet-500/35 bg-violet-950/35 py-2 text-xs font-medium text-violet-200">
                    <CheckCircle2 className="h-4 w-4 text-violet-400 shrink-0" aria-hidden="true" />
                    <span>Sói Tiên Tri đã soi vai trò trong đêm nay</span>
                  </div>
                ) : (
                  <div className="space-y-2 rounded-xl border border-violet-500/35 bg-violet-950/25 p-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-violet-200">
                        <Sparkles className="h-3.5 w-3.5 text-violet-400" aria-hidden="true" />
                        <span className="text-xs font-bold uppercase tracking-wide">
                          Sói Tiên Tri — Soi Vai Trò
                        </span>
                      </div>
                      <MysticButton
                        variant="secondary"
                        size="sm"
                        disabled={!wolfSeerTargetId}
                        loading={wolfSeerPending}
                        icon={<Eye className="h-3.5 w-3.5 text-violet-300" />}
                        onClick={() => {
                          if (!wolfSeerTargetId || wolfSeerPending) return;
                          onSubmitWolfSeerInspect(wolfSeerTargetId);
                          setWolfSeerLocalSubmitted(true);
                        }}
                      >
                        {wolfSeerTargetId
                          ? `Soi ${getPlayerName(wolfSeerTargetId)}`
                          : 'Soi vai trò'}
                      </MysticButton>
                    </div>

                    {renderPlayerChips(
                      inspectCandidates,
                      wolfSeerTargetId ? [wolfSeerTargetId] : [],
                      (id) => setWolfSeerTargetId((prev) => (prev === id ? null : id)),
                      {
                        compact: true,
                        accentClass: 'border-violet-400 bg-violet-500/35 text-violet-100',
                      }
                    )}
                  </div>
                )}
              </div>
            )}
          </MysticCard>
        );
      }

      // NIGHT_ALPHA_WOLF
      if (room.phase === 'NIGHT_ALPHA_WOLF') {
        const alphaTargetId = nightPrompt.alphaTargetId ?? null;
        return (
          <MysticCard
            variant="strong"
            glow="crimson"
            padding="sm"
            className="pointer-events-auto w-full max-w-xl animate-mystic-fade-in"
          >
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-amber-200">
                <Flame className="h-4 w-4 text-amber-400" aria-hidden="true" />
                <span className="text-xs sm:text-sm font-bold">
                  Sói Nguyền — Quyền năng Nguyền Hóa Sói
                </span>
              </div>
              <MysticBadge variant="crimson" size="xs">
                Nạn nhân: {alphaTargetId ? getPlayerName(alphaTargetId) : 'Không có'}
              </MysticBadge>
            </div>

            {effectiveNightSubmitted ? (
              renderSubmittedBanner('Đã đưa ra quyết định của Sói Nguyền!')
            ) : (
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <MysticButton
                  variant="primary"
                  size="sm"
                  disabled={!alphaTargetId}
                  loading={nightPending}
                  icon={<Flame className="h-4 w-4" />}
                  onClick={() => {
                    if (!alphaTargetId || nightPending) return;
                    onSubmitAlphaCurse(true, alphaTargetId);
                    setNightSubmitted(true);
                  }}
                >
                  Nguyền hóa Sói (1 lần)
                </MysticButton>

                <MysticButton
                  variant="secondary"
                  size="sm"
                  disabled={nightPending}
                  icon={<Skull className="h-4 w-4 text-rose-400" />}
                  onClick={() => {
                    if (nightPending) return;
                    onSubmitAlphaCurse(false, null);
                    setNightSubmitted(true);
                  }}
                >
                  Để bầy Sói cắn chết
                </MysticButton>
              </div>
            )}
          </MysticCard>
        );
      }

      // NIGHT_WHITE_WOLF
      if (room.phase === 'NIGHT_WHITE_WOLF') {
        const candidates = livingPlayers.filter((p) => p.id !== myPlayerId);
        const targetId = validSelectedTargets.find((id) => id !== myPlayerId) ?? null;

        return (
          <MysticCard
            variant="strong"
            glow="amethyst"
            padding="sm"
            className="pointer-events-auto w-full max-w-xl animate-mystic-fade-in"
          >
            <div className="mb-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[#f1f5f9]">
                <Ghost className="h-4 w-4 text-slate-200" aria-hidden="true" />
                <span className="text-xs sm:text-sm font-bold">
                  Sói Trắng (Đêm Chẵn) — Hạ sát 1 người chơi bất kỳ
                </span>
              </div>
            </div>

            {effectiveNightSubmitted ? (
              renderSubmittedBanner('Đã hoàn tất lượt Sói Trắng!')
            ) : (
              <>
                {renderTargetBanner(
                  targetId ? [targetId] : [],
                  'Chạm nhân vật 3D hoặc chọn mục tiêu để cắn chết',
                  () => onSelectTarget(null)
                )}
                {renderPlayerChips(
                  candidates,
                  targetId ? [targetId] : [],
                  (id) => onSelectTarget(id),
                  {
                    disabledIds: disabledTargetSet,
                    accentClass: 'border-slate-200 bg-slate-200/25 text-white',
                  }
                )}
                <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2">
                  <MysticButton
                    variant="danger"
                    size="sm"
                    disabled={!targetId}
                    loading={nightPending}
                    icon={<Skull className="h-4 w-4" />}
                    onClick={() => {
                      if (!targetId || nightPending) return;
                      onSubmitWhiteWolfBite(targetId);
                      setNightSubmitted(true);
                    }}
                  >
                    {targetId ? `Cắn chết ${getPlayerName(targetId)}` : 'Chọn mục tiêu'}
                  </MysticButton>
                  <MysticButton
                    variant="secondary"
                    size="sm"
                    disabled={nightPending}
                    onClick={() => {
                      if (nightPending) return;
                      onSubmitWhiteWolfBite(null);
                      setNightSubmitted(true);
                    }}
                  >
                    Bỏ qua đêm nay
                  </MysticButton>
                </div>
              </>
            )}
          </MysticCard>
        );
      }

      // NIGHT_WITCH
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
          <MysticCard
            variant="strong"
            glow="emerald"
            padding="sm"
            className="pointer-events-auto w-full max-w-2xl max-h-[48dvh] overflow-y-auto overscroll-contain animate-mystic-fade-in"
          >
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-emerald-200">
                <FlaskConical className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                <span className="text-xs sm:text-sm font-bold">
                  Phù Thủy — Bình Cứu &amp; Bình Độc
                </span>
              </div>
              {witchNoFirstNightKill ? (
                <MysticBadge variant="amethyst" size="xs" icon={<Shield className="h-3 w-3" />}>
                  Miễn tử Đêm 1
                </MysticBadge>
              ) : (
                !witchCanUseBoth && (
                  <MysticBadge
                    variant="gold"
                    size="xs"
                    icon={<AlertTriangle className="h-3 w-3" />}
                  >
                    Tối đa 1 bình/đêm
                  </MysticBadge>
                )
              )}
            </div>

            {effectiveNightSubmitted ? (
              renderSubmittedBanner('Đã hoàn tất hành động của Phù Thủy!')
            ) : (
              <>
                <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                  {/* Heal Potion */}
                  <div className="rounded-xl border border-emerald-500/25 bg-emerald-950/25 p-2.5">
                    <div className="mb-1.5 flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wide text-emerald-300">
                        Bình Cứu Người
                      </span>
                      <MysticBadge
                        variant={privateState?.witchPotions?.hasHeal ? 'emerald' : 'slate'}
                        size="xs"
                      >
                        {privateState?.witchPotions?.hasHeal ? 'Còn bình' : 'Đã hết'}
                      </MysticBadge>
                    </div>

                    {!witchHasHealPotion ? (
                      <p className="text-xs text-[#94a3b8]">
                        {witchNoFirstNightKill
                          ? 'Miễn tử Đêm 1 đang bật.'
                          : 'Bạn đã sử dụng Bình Cứu trước đó.'}
                      </p>
                    ) : bittenIds.length === 0 ? (
                      <p className="text-xs text-[#94a3b8]">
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
                              className={`min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                                selfSaveBlocked
                                  ? 'cursor-not-allowed border-white/10 bg-[#060711]/55 text-slate-500'
                                  : isSaving
                                    ? 'border-emerald-400 bg-emerald-500/30 text-emerald-100'
                                    : 'border-emerald-500/35 bg-[#13162b]/85 text-emerald-200 hover:border-emerald-400/70'
                              }`}
                            >
                              <Heart className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              <span>
                                {isSaving ? 'Đang cứu: ' : 'Cứu '}
                                {getPlayerName(victimId)}
                                {selfSaveBlocked
                                  ? ' (Cấm tự cứu Đêm 1)'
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
                  <div className="rounded-xl border border-violet-500/25 bg-violet-950/25 p-2.5">
                    <div className="mb-1.5 flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wide text-violet-300">
                        Bình Độc (Tùy chọn)
                      </span>
                      <MysticBadge
                        variant={privateState?.witchPotions?.hasPoison ? 'amethyst' : 'slate'}
                        size="xs"
                      >
                        {privateState?.witchPotions?.hasPoison ? 'Còn bình' : 'Đã hết'}
                      </MysticBadge>
                    </div>

                    {!witchHasPoisonPotion ? (
                      <p className="text-xs text-[#94a3b8]">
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
                          accentClass: 'border-violet-400 bg-violet-500/35 text-violet-100',
                        }
                      )
                    )}
                  </div>
                </div>

                <div className="mt-2.5 flex justify-center">
                  <MysticButton
                    variant={witchPoisonTargetId && !witchSaveTargetId ? 'danger' : 'emerald'}
                    size="sm"
                    loading={nightPending}
                    icon={<FlaskConical className="h-4 w-4" />}
                    onClick={() => {
                      if (nightPending) return;
                      onSubmitWitchAction(
                        Boolean(witchSaveTargetId),
                        witchSaveTargetId,
                        witchPoisonTargetId
                      );
                      setNightSubmitted(true);
                    }}
                  >
                    {submitLabel}
                  </MysticButton>
                </div>
              </>
            )}
          </MysticCard>
        );
      }

      // NIGHT_SERIAL_KILLER
      if (room.phase === 'NIGHT_SERIAL_KILLER') {
        const candidates = livingPlayers.filter((p) => p.id !== myPlayerId);
        const targetId = validSelectedTargets.find((id) => id !== myPlayerId) ?? null;

        return (
          <MysticCard
            variant="strong"
            glow="crimson"
            padding="sm"
            className="pointer-events-auto w-full max-w-xl animate-mystic-fade-in"
          >
            <div className="mb-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-amber-200">
                <Skull className="h-4 w-4 text-rose-400" aria-hidden="true" />
                <span className="text-xs sm:text-sm font-bold">
                  Sát Nhân — Chọn 1 mục tiêu để hạ sát
                </span>
              </div>
            </div>

            {effectiveNightSubmitted ? (
              renderSubmittedBanner('Đã khóa mục tiêu hạ sát!')
            ) : (
              <>
                {renderTargetBanner(
                  targetId ? [targetId] : [],
                  'Chạm nhân vật 3D hoặc chọn nạn nhân bên dưới',
                  () => onSelectTarget(null)
                )}
                {renderPlayerChips(
                  candidates,
                  targetId ? [targetId] : [],
                  (id) => onSelectTarget(id),
                  {
                    disabledIds: disabledTargetSet,
                    accentClass: 'border-rose-400 bg-rose-600/35 text-rose-50',
                  }
                )}
                <div className="mt-2.5 flex justify-center">
                  <MysticButton
                    variant="danger"
                    size="sm"
                    disabled={!targetId}
                    loading={nightPending}
                    icon={<Skull className="h-4 w-4" />}
                    onClick={() => {
                      if (!targetId || nightPending) return;
                      onSubmitSerialKiller(targetId);
                      setNightSubmitted(true);
                    }}
                  >
                    {targetId ? `Hạ sát ${getPlayerName(targetId)}` : 'Chọn mục tiêu hạ sát'}
                  </MysticButton>
                </div>
              </>
            )}
          </MysticCard>
        );
      }

      // NIGHT_ARSONIST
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
          <MysticCard
            variant="strong"
            glow="gold"
            padding="sm"
            className="pointer-events-auto w-full max-w-xl animate-mystic-fade-in"
          >
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-amber-200">
                <Flame className="h-4 w-4 text-amber-400" aria-hidden="true" />
                <span className="text-xs sm:text-sm font-bold">
                  Kẻ Phóng Hỏa — Tẩm Xăng hoặc Châm Lửa
                </span>
              </div>
              <MysticBadge variant="gold" size="xs" icon={<Droplets className="h-3 w-3" />}>
                Đã tẩm: {livingDoused.length} người sống
              </MysticBadge>
            </div>

            {effectiveNightSubmitted ? (
              renderSubmittedBanner('Đã hoàn tất hành động của Kẻ Phóng Hỏa!')
            ) : (
              <>
                {douseCandidates.length === 0 ? (
                  <p className="py-2 text-center text-xs text-amber-200">
                    Tất cả người chơi còn sống khác đều đã bị tẩm xăng! Hãy Châm Lửa!
                  </p>
                ) : (
                  <>
                    {renderTargetBanner(
                      targetId ? [targetId] : [],
                      'Chọn 1 người chưa tẩm xăng hoặc nhấn Châm Lửa',
                      () => onSelectTarget(null)
                    )}
                    {renderPlayerChips(
                      douseCandidates,
                      targetId ? [targetId] : [],
                      (id) => onSelectTarget(id),
                      {
                        disabledIds: disabledTargetSet,
                        accentClass: 'border-amber-400 bg-amber-500/30 text-amber-100',
                      }
                    )}
                  </>
                )}

                <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2">
                  <MysticButton
                    variant="secondary"
                    size="sm"
                    disabled={!targetId}
                    loading={nightPending}
                    icon={<Droplets className="h-4 w-4 text-amber-400" />}
                    onClick={() => {
                      if (!targetId || nightPending) return;
                      onSubmitArsonistAction('DOUSE', targetId);
                      setNightSubmitted(true);
                    }}
                  >
                    {targetId ? `Tẩm xăng ${getPlayerName(targetId)}` : 'Tẩm xăng'}
                  </MysticButton>

                  <MysticButton
                    variant="danger"
                    size="sm"
                    disabled={livingDoused.length === 0}
                    loading={nightPending}
                    icon={<Flame className="h-4 w-4" />}
                    onClick={() => {
                      if (livingDoused.length === 0 || nightPending) return;
                      onSubmitArsonistAction('IGNITE', null);
                      setNightSubmitted(true);
                    }}
                  >
                    Châm lửa ({livingDoused.length})
                  </MysticButton>
                </div>
              </>
            )}
          </MysticCard>
        );
      }

      // NIGHT_PIPER
      if (room.phase === 'NIGHT_PIPER') {
        const charmedSet = new Set(
          nightPrompt.charmedPlayerIds ?? privateState?.charmedPeerIds ?? []
        );
        const candidates = livingPlayers.filter(
          (p) => p.id !== myPlayerId && !charmedSet.has(p.id)
        );
        const maxTargets = Math.min(nightPrompt.maxTargets ?? 2, candidates.length);
        const picked = validSelectedTargets
          .filter((id) => id !== myPlayerId && !charmedSet.has(id))
          .slice(0, maxTargets);

        return (
          <MysticCard
            variant="strong"
            glow="amethyst"
            padding="sm"
            className="pointer-events-auto w-full max-w-xl animate-mystic-fade-in"
          >
            <div className="mb-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-fuchsia-200">
                <Music className="h-4 w-4 text-fuchsia-400" aria-hidden="true" />
                <span className="text-xs sm:text-sm font-bold">
                  Người Thổi Sáo — Chọn {maxTargets === 1 ? '1' : '1–2'} người để mê hoặc
                </span>
              </div>
              <MysticBadge variant="amethyst" size="xs">
                <span className="font-mono-code tabular-nums">
                  {picked.length}/{maxTargets}
                </span>
              </MysticBadge>
            </div>

            {effectiveNightSubmitted ? (
              renderSubmittedBanner('Đã thổi sáo quyến rũ!')
            ) : (
              <>
                {renderTargetBanner(
                  picked,
                  'Chạm nhân vật 3D hoặc chọn người chưa bị mê hoặc',
                  () => onSelectTarget(null)
                )}
                {renderPlayerChips(candidates, picked, (id) => onSelectTarget(id), {
                  disabledIds: disabledTargetSet,
                  accentClass: 'border-fuchsia-400 bg-fuchsia-500/30 text-fuchsia-100',
                })}
                <div className="mt-2.5 flex justify-center">
                  <MysticButton
                    variant="primary"
                    size="sm"
                    disabled={picked.length < 1 || picked.length > maxTargets}
                    loading={nightPending}
                    icon={<Music className="h-4 w-4" />}
                    onClick={() => {
                      if (picked.length < 1 || nightPending) return;
                      onSubmitPiperCharm(picked);
                      setNightSubmitted(true);
                    }}
                  >
                    Thổi sáo ({picked.length} mục tiêu)
                  </MysticButton>
                </div>
              </>
            )}
          </MysticCard>
        );
      }

      // NIGHT_MEDIUM (targets DEAD players)
      if (room.phase === 'NIGHT_MEDIUM') {
        const targetId = validSelectedDeadTargets[0] ?? null;
        return (
          <MysticCard
            variant="strong"
            glow="amethyst"
            padding="sm"
            className="pointer-events-auto w-full max-w-xl animate-mystic-fade-in"
          >
            <div className="mb-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-violet-200">
                <Sparkles className="h-4 w-4 text-violet-400" aria-hidden="true" />
                <span className="text-xs sm:text-sm font-bold">
                  Cô Đồng — Chọn 1 linh hồn đã khuất để gọi hồn
                </span>
              </div>
            </div>

            {effectiveNightSubmitted ? (
              renderSubmittedBanner('Đã gửi thỉnh cầu gọi hồn!')
            ) : (
              <>
                {renderTargetBanner(
                  targetId ? [targetId] : [],
                  'Chọn 1 người chơi đã hy sinh để biết vai trò thật',
                  () => onSelectTarget(null)
                )}
                {renderPlayerChips(
                  deadPlayers,
                  targetId ? [targetId] : [],
                  (id) => onSelectTarget(id),
                  {
                    accentClass: 'border-violet-400 bg-violet-500/35 text-violet-100',
                  }
                )}
                <div className="mt-2.5 flex justify-center">
                  <MysticButton
                    variant="primary"
                    size="sm"
                    disabled={!targetId}
                    loading={nightPending}
                    icon={<Sparkles className="h-4 w-4" />}
                    onClick={() => {
                      if (!targetId || nightPending) return;
                      onSubmitMediumInspect(targetId);
                      setNightSubmitted(true);
                    }}
                  >
                    {targetId ? `Gọi hồn ${getPlayerName(targetId)}` : 'Gọi hồn'}
                  </MysticButton>
                </div>
              </>
            )}
          </MysticCard>
        );
      }

      // NIGHT_SEER
      if (room.phase === 'NIGHT_SEER') {
        const candidates = livingPlayers.filter((p) => p.id !== myPlayerId);
        const targetId = validSelectedTargets.find((id) => id !== myPlayerId) ?? null;

        return (
          <MysticCard
            variant="strong"
            glow="amethyst"
            padding="sm"
            className="pointer-events-auto w-full max-w-xl animate-mystic-fade-in"
          >
            <div className="mb-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-violet-200">
                <Eye className="h-4 w-4 text-violet-400" aria-hidden="true" />
                <span className="text-xs sm:text-sm font-bold">
                  Tiên Tri — Chọn 1 người chơi để soi danh tính
                </span>
              </div>
            </div>

            {effectiveNightSubmitted ? (
              renderSubmittedBanner('Đã gửi yêu cầu soi danh tính!')
            ) : (
              <>
                {renderTargetBanner(
                  targetId ? [targetId] : [],
                  'Chạm nhân vật 3D hoặc chọn người muốn soi',
                  () => onSelectTarget(null)
                )}
                {renderPlayerChips(
                  candidates,
                  targetId ? [targetId] : [],
                  (id) => onSelectTarget(id),
                  {
                    disabledIds: disabledTargetSet,
                    accentClass: 'border-violet-400 bg-violet-500/35 text-violet-100',
                  }
                )}
                <div className="mt-2.5 flex justify-center">
                  <MysticButton
                    variant="primary"
                    size="sm"
                    disabled={!targetId}
                    loading={nightPending}
                    icon={<Eye className="h-4 w-4" />}
                    onClick={() => {
                      if (!targetId || nightPending) return;
                      onSubmitSeerInspect(targetId);
                      setNightSubmitted(true);
                    }}
                  >
                    {targetId ? `Soi ${getPlayerName(targetId)}` : 'Soi danh tính'}
                  </MysticButton>
                </div>
              </>
            )}
          </MysticCard>
        );
      }

      // NIGHT_DETECTIVE (2 distinct living targets != self)
      if (room.phase === 'NIGHT_DETECTIVE') {
        const candidates = livingPlayers.filter((p) => p.id !== myPlayerId);
        const picked = validSelectedTargets.filter((id) => id !== myPlayerId).slice(0, 2);

        return (
          <MysticCard
            variant="strong"
            glow="amethyst"
            padding="sm"
            className="pointer-events-auto w-full max-w-xl animate-mystic-fade-in"
          >
            <div className="mb-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sky-200">
                <Search className="h-4 w-4 text-sky-400" aria-hidden="true" />
                <span className="text-xs sm:text-sm font-bold">
                  Thám Tử — Chọn 2 người để đối chiếu phe phái
                </span>
              </div>
              <MysticBadge variant="amethyst" size="xs">
                <span className="font-mono-code tabular-nums">{picked.length}/2</span>
              </MysticBadge>
            </div>

            {effectiveNightSubmitted ? (
              renderSubmittedBanner('Đã gửi yêu cầu điều tra!')
            ) : (
              <>
                {renderTargetBanner(
                  picked,
                  'Chạm 2 nhân vật 3D hoặc chọn 2 người để so sánh phe',
                  () => onSelectTarget(null)
                )}
                {renderPlayerChips(candidates, picked, (id) => onSelectTarget(id), {
                  disabledIds: disabledTargetSet,
                  accentClass: 'border-sky-400 bg-sky-500/35 text-sky-100',
                })}
                <div className="mt-2.5 flex justify-center">
                  <MysticButton
                    variant="primary"
                    size="sm"
                    disabled={picked.length !== 2}
                    loading={nightPending}
                    icon={<Search className="h-4 w-4" />}
                    onClick={() => {
                      if (picked.length !== 2 || nightPending) return;
                      onSubmitDetectiveInspect(picked);
                      setNightSubmitted(true);
                    }}
                  >
                    Đối chiếu phe
                  </MysticButton>
                </div>
              </>
            )}
          </MysticCard>
        );
      }
    }

    // 4. Living Sleeping Night Status
    if (me?.isAlive && isNight) {
      return (
        <MysticCard
          variant="default"
          glow="amethyst"
          padding="sm"
          className="pointer-events-auto flex flex-wrap items-center justify-center gap-3 px-4 py-2.5 animate-mystic-fade-in"
        >
          <div className="flex items-center gap-2.5">
            <Moon className="h-4 w-4 shrink-0 text-violet-300" aria-hidden="true" />
            <div className="text-left">
              <p className="text-xs sm:text-sm font-semibold text-[#f1f5f9]">
                Cả làng đang ngủ say...
              </p>
              <p className="text-[11px] text-[#94a3b8]">
                {isFoggyNight
                  ? 'Sương mù dày đặc đang bao phủ khu rừng.'
                  : 'Hãy chờ các vai trò ban đêm hoàn tất hành động.'}
              </p>
            </div>
          </div>

          <MysticButton
            variant="ghost"
            size="sm"
            icon={
              <Sparkles
                className={`h-3.5 w-3.5 ${
                  hasActiveAura || showMusicBanner ? 'text-amber-300' : 'text-violet-300'
                }`}
              />
            }
            onClick={onToggleAura}
          >
            Aura
          </MysticButton>
        </MysticCard>
      );
    }

    // 5. DAY_DISCUSSION Controls
    if (me?.isAlive && room.phase === 'DAY_DISCUSSION') {
      const skipCount = room.skipDiscussionVotes?.length ?? 0;
      const alreadySkipped =
        skipRequested || room.skipDiscussionVotes?.includes(myPlayerId);

      return (
        <MysticCard
          variant="strong"
          glow="gold"
          padding="sm"
          className="pointer-events-auto flex max-w-2xl flex-wrap items-center justify-center gap-2 px-3.5 py-2.5 animate-mystic-fade-in"
        >
          <div className="flex items-center gap-2 text-amber-100">
            <Sun className="h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
            <span className="text-xs sm:text-sm font-medium">
              {isPeaceDay
                ? 'Ngày Hòa Bình — Hôm nay bỏ qua bỏ phiếu'
                : isSilentDawn
                  ? 'Bình Minh Gấp Rút — Không thể bỏ qua sớm'
                  : 'Thảo luận tìm ra Ma Sói đang ẩn nấp'}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2">
            {canRevealMayor && (
              <MysticButton
                variant="primary"
                size="sm"
                loading={mayorPending}
                icon={<Award className="h-4 w-4" />}
                onClick={() => {
                  if (mayorPending) return;
                  onMayorReveal();
                }}
              >
                Công khai Thị Trưởng (x2)
              </MysticButton>
            )}

            <MysticButton
              variant="secondary"
              size="sm"
              disabled={alreadySkipped || isSilentDawn}
              loading={skipPending}
              title={isSilentDawn ? 'Sự kiện Bình Minh Gấp Rút cấm bỏ qua sớm' : undefined}
              icon={
                alreadySkipped ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                ) : (
                  <FastForward className="h-4 w-4 text-amber-300" />
                )
              }
              onClick={() => {
                if (isSilentDawn || alreadySkipped || skipPending) return;
                onSkipDiscussion();
                setSkipRequested(true);
              }}
            >
              {alreadySkipped
                ? `Đã đề nghị${skipCount > 0 ? ` (${skipCount})` : ''}`
                : isSilentDawn
                  ? 'Khóa bỏ qua'
                  : `Bỏ phiếu sớm${skipCount > 0 ? ` (${skipCount})` : ''}`}
            </MysticButton>

            <MysticButton
              variant={auraPopoverOpen || hasActiveAura ? 'secondary' : 'ghost'}
              size="sm"
              icon={
                <Sparkles
                  className={`h-4 w-4 ${
                    showMusicBanner
                      ? 'animate-mystic-pulse motion-reduce:animate-none text-amber-300'
                      : 'text-violet-300'
                  }`}
                />
              }
              onClick={onToggleAura}
            >
              Aura &amp; Emote
            </MysticButton>

            {skinSignatureEmote && (
              <MysticButton
                variant={
                  currentAuraEmote === skinSignatureEmote.value ? 'primary' : 'secondary'
                }
                size="sm"
                icon={<Zap className="h-3.5 w-3.5 text-amber-300" />}
                onClick={() => onSetAuraState({ auraEmote: skinSignatureEmote.value })}
                title={skinSignatureEmote.label}
                className="border-amber-400/50"
              >
                Chiêu Cuối
              </MysticButton>
            )}

            {dualFormMeta && (
              <MysticButton
                variant="secondary"
                size="sm"
                icon={<RefreshCw className="h-3.5 w-3.5 text-rose-300" />}
                onClick={() => onSetAuraState({ auraEmote: dualFormMeta.toggleEmote })}
                title={`Đổi dạng: ${dualFormMeta.forms[currentFormIndex].label}`}
              >
                Form {currentFormIndex}
              </MysticButton>
            )}
          </div>
        </MysticCard>
      );
    }

    // 6. DAY_VOTING Controls
    if (me?.isAlive && room.phase === 'DAY_VOTING') {
      const voteCandidates = livingPlayers.filter((p) => p.id !== myPlayerId);
      const targetId = validSelectedTargets.find((id) => id !== myPlayerId) ?? null;

      return (
        <MysticCard
          variant="strong"
          glow="crimson"
          padding="sm"
          className="pointer-events-auto w-full max-w-xl max-h-[46dvh] overflow-y-auto overscroll-contain animate-mystic-fade-in"
        >
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-rose-200">
              <Skull className="h-4 w-4 text-rose-400" aria-hidden="true" />
              <span className="text-xs sm:text-sm font-bold">
                Bỏ phiếu Ban Ngày — Chọn người bị treo cổ
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {room.settings?.rules?.anonymousVoting && (
                <MysticBadge variant="slate" size="xs">
                  Bỏ phiếu kín
                </MysticBadge>
              )}
              {submittedDayVote && (
                <MysticBadge
                  variant="emerald"
                  size="xs"
                  icon={<CheckCircle2 className="h-3 w-3" />}
                >
                  {submittedDayVote === 'SKIP'
                    ? 'Đã chọn: Bỏ qua'
                    : `Đã bầu: ${getPlayerName(submittedDayVote)}`}
                </MysticBadge>
              )}
            </div>
          </div>

          {renderTargetBanner(
            targetId ? [targetId] : [],
            'Chạm nhân vật 3D hoặc chọn người nghi vấn bên dưới',
            () => onSelectTarget(null)
          )}

          {renderPlayerChips(
            voteCandidates,
            targetId ? [targetId] : [],
            (id) => onSelectTarget(id),
            {
              accentClass: 'border-rose-400 bg-rose-600/35 text-rose-50',
            }
          )}

          <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2">
            {canRevealMayor && (
              <MysticButton
                variant="primary"
                size="sm"
                loading={mayorPending}
                icon={<Award className="h-4 w-4" />}
                onClick={() => {
                  if (mayorPending) return;
                  onMayorReveal();
                }}
              >
                Công khai Thị Trưởng (x2)
              </MysticButton>
            )}

            <MysticButton
              variant="danger"
              size="sm"
              disabled={!targetId}
              loading={votePending}
              icon={<Skull className="h-4 w-4" />}
              onClick={() => {
                if (!targetId || votePending) return;
                onSubmitDayVote(targetId);
                setSubmittedDayVote(targetId);
              }}
            >
              {targetId ? `Treo cổ ${getPlayerName(targetId)}` : 'Chọn người treo cổ'}
            </MysticButton>

            <MysticButton
              variant="secondary"
              size="sm"
              disabled={votePending}
              onClick={() => {
                if (votePending) return;
                onSubmitDayVote('SKIP');
                setSubmittedDayVote('SKIP');
              }}
            >
              Bỏ qua phiếu
            </MysticButton>
          </div>
        </MysticCard>
      );
    }

    return null;
  }
);

InGameActionDock.displayName = 'InGameActionDock';

export default InGameActionDock;
