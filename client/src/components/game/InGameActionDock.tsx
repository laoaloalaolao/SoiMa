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
import { useGameApp } from '../../stores/gameAppContext';
import { GameBadge, GameButton, GamePanel } from '../ui';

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
  onSubmitNecromancerAction: (targetId: string | null) => void;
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
    onSubmitNecromancerAction,
    onSubmitHunterShot,
    onMayorReveal,
    onSkipDiscussion,
    onSubmitDayVote,
  }) {
    const { isActionPending, isMobileLandscape = false } = useGameApp() as ReturnType<
      typeof useGameApp
    > & {
      isMobileLandscape?: boolean;
    };
    const dockScrollClass = isMobileLandscape
      ? 'max-h-[42dvh] overflow-y-auto overscroll-contain custom-scrollbar'
      : 'max-h-[46dvh] overflow-y-auto overscroll-contain custom-scrollbar';
    const dockBtnClass = isMobileLandscape ? 'min-h-[36px]' : 'min-h-[42px] sm:min-h-[36px]';

    const [wolfSeerTargetId, setWolfSeerTargetId] = useState<string | null>(null);
    const [alphaSelectedTargetId, setAlphaSelectedTargetId] = useState<string | null>(null);
    const [witchSaveTargetId, setWitchSaveTargetId] = useState<string | null>(null);
    const [witchPoisonTargetId, setWitchPoisonTargetId] = useState<string | null>(null);
    const [hunterTargetId, setHunterTargetId] = useState<string | null>(null);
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
      for (const p of room.players) map.set(p.id, p.name);
      return map;
    }, [room.players]);

    const disabledTargetSet = useMemo(
      () => new Set(nightPrompt?.disabledTargetIds ?? []),
      [nightPrompt?.disabledTargetIds]
    );

    useEffect(() => {
      setWolfSeerTargetId(null);
      setAlphaSelectedTargetId(null);
      setWitchSaveTargetId(null);
      setWitchPoisonTargetId(null);
      setHunterTargetId(null);
      setSubmittedDayVote(null);
    }, [room.phase, room.dayNumber]);

    useEffect(() => {
      if (room.phase === 'DAY_VOTING' && me?.votedForId) {
        setSubmittedDayVote(me.votedForId);
      }
    }, [room.phase, me?.votedForId]);

    useEffect(() => {
      if (room.phase === 'HUNTER_SHOT') {
        setHunterTargetId(selectedTargetIds[0] ?? null);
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
      if (!picked) {
        setWitchPoisonTargetId(null);
        return;
      }
      if (
        picked !== myPlayerId &&
        !disabledTargetSet.has(picked) &&
        livingPlayers.some((p) => p.id === picked)
      ) {
        setWitchPoisonTargetId(picked);
        if (!witchCanUseBoth) setWitchSaveTargetId(null);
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

    const effectiveNightSubmitted = Boolean(nightPrompt?.submitted);
    const wolfSeerDone = Boolean(nightPrompt?.wolfSeerSubmitted);

    const getPlayerName = (id: string | null | undefined): string =>
      id ? playerNameMap.get(id) ?? 'Không rõ' : 'Không rõ';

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
      if (!witchCanUseBoth) setWitchSaveTargetId(null);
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

    const wrapDock = (panel: React.ReactNode) => (
      <div className="pointer-events-none flex w-full max-w-[calc(100vw-0.75rem)] justify-center pb-safe px-safe">
        {panel}
      </div>
    );

    const renderTargetBanner = (
      pickedIds: string[],
      hintText: string,
      onClear?: () => void
    ) => (
      <div className="mb-2 flex flex-wrap items-center justify-between gap-1.5 rounded-lg border-2 border-[var(--border-ink)] bg-[var(--paper-ivory)] px-2.5 py-1.5 text-xs">
        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          <Crosshair
            className={`h-3.5 w-3.5 shrink-0 ${
              pickedIds.length > 0 ? 'text-[var(--gold-text)]' : 'text-[var(--ink-muted)]'
            }`}
            aria-hidden="true"
          />
          {pickedIds.length > 0 ? (
            <span className="truncate font-bold text-[var(--ink-primary)]">
              Mục tiêu:{' '}
              <strong className="text-[var(--gold-text)]">
                {pickedIds.map((id) => getPlayerName(id)).join(', ')}
              </strong>
            </span>
          ) : (
            <span className="truncate font-semibold text-[var(--ink-muted)]">{hintText}</span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {pickedIds.length > 0 && onClear && (
            <button
              type="button"
              onClick={onClear}
              aria-label="Bỏ chọn mục tiêu"
              className="inline-flex min-h-[30px] sm:min-h-[24px] items-center gap-1 rounded-md border border-[var(--border-ink)] bg-[var(--paper-cream)] px-2 text-[11px] sm:text-[10px] font-extrabold text-[var(--ink-secondary)] hover:bg-[var(--vermilion-paper)] hover:text-[var(--vermilion-ink)]"
            >
              <X className="h-3 w-3" aria-hidden="true" />
              <span>Xóa</span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenPlayerDrawer}
            className="inline-flex min-h-[30px] sm:min-h-[24px] items-center gap-1 rounded-md border border-[var(--border-ink)] bg-[var(--paper-gold-tint)] px-2 text-[11px] sm:text-[10px] font-extrabold text-[var(--gold-text)] hover:bg-[var(--gold-main)] hover:text-[#241C14]"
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
        tone?: 'gold' | 'vermilion' | 'jade' | 'sky';
        compact?: boolean;
      }
    ) => {
      const tone = options?.tone ?? 'gold';
      const selectedClass =
        tone === 'vermilion'
          ? 'border-[var(--border-solid-btn)] bg-[var(--vermilion-fill)] text-white shadow-paper-xs'
          : tone === 'jade'
            ? 'border-[var(--border-solid-btn)] bg-[var(--jade-fill)] text-white shadow-paper-xs'
            : tone === 'sky'
              ? 'border-[var(--border-solid-btn)] bg-[var(--sky-fill)] text-white shadow-paper-xs'
              : 'border-[var(--border-solid-btn)] bg-[var(--gold-main)] text-[#241C14] shadow-paper-xs';

      const chipListClass = isMobileLandscape
        ? 'flex flex-nowrap items-center justify-start gap-1.5 overflow-x-auto overscroll-x-contain custom-scrollbar px-0.5 py-0.5'
        : 'flex flex-nowrap sm:flex-wrap items-center justify-start sm:justify-center gap-1.5 overflow-x-auto sm:overflow-x-visible sm:max-h-24 sm:overflow-y-auto overscroll-contain custom-scrollbar px-0.5 py-0.5';
      const chipHeightClass = isMobileLandscape
        ? 'min-h-[36px]'
        : 'min-h-[42px] sm:min-h-[36px]';

      return (
        <div className={chipListClass}>
          {players.map((player) => {
            const isSelected = selectedIds.includes(player.id);
            const isDisabled = options?.disabledIds?.has(player.id) ?? false;
            const selectOrder = isSelected ? selectedIds.indexOf(player.id) + 1 : 0;

            return (
              <button
                key={player.id}
                type="button"
                disabled={isDisabled}
                data-keep-ink={isSelected && tone === 'gold' ? 'true' : undefined}
                onClick={() => onPick(player.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border-2 font-extrabold transition-transform active:translate-y-[1px] ${chipHeightClass} ${
                  options?.compact ? 'px-2.5 py-0.5 text-[11px]' : 'px-3 py-1 text-xs'
                } ${
                  isDisabled
                    ? 'cursor-not-allowed border-[var(--ink-hairline)] bg-[var(--paper-parchment)] text-[var(--ink-muted)] line-through opacity-60'
                    : isSelected
                      ? selectedClass
                      : 'border-[var(--border-ink)] bg-[var(--paper-ivory)] text-[var(--ink-primary)] hover:bg-[var(--paper-gold-tint)]'
                }`}
              >
                {isSelected && selectedIds.length > 1 && (
                  <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-[#241C14] bg-[#FFFCF5] text-[10px] font-black text-[#241C14]">
                    {selectOrder}
                  </span>
                )}
                <span className="max-w-[132px] truncate">{player.name}</span>
                {player.id === myPlayerId && (
                  <span className="shrink-0 text-[10px] opacity-80">(Bạn)</span>
                )}
              </button>
            );
          })}
        </div>
      );
    };

    const renderSubmittedBanner = (text: string) => (
      <div className="flex items-center justify-center gap-2 rounded-lg border-2 border-[var(--jade-fill)] bg-[var(--jade-paper)] px-3 py-2 text-xs font-extrabold text-[var(--jade-ink)]">
        <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{text}</span>
      </div>
    );

    // 1. HUNTER_SHOT
    if (room.phase === 'HUNTER_SHOT') {
      if (privateState?.canHunterShoot) {
        return wrapDock(
          <GamePanel
            variant="vermilion"
            padding="sm"
            ornate
            className={`pointer-events-auto w-full max-w-xl ${dockScrollClass} animate-panel-in`}
          >
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[var(--vermilion-ink)]">
                <Crosshair className="h-4 w-4" aria-hidden="true" />
                <span className="font-display text-xs sm:text-sm font-extrabold uppercase tracking-wide">
                  Phát Súng Cuối — Thợ Săn
                </span>
              </div>
              <GameBadge variant="vermilion" size="sm">
                Chọn 1 mục tiêu
              </GameBadge>
            </div>

            {renderTargetBanner(
              activeHunterTargetId ? [activeHunterTargetId] : [],
              'Chạm nhân vật 3D hoặc chọn bên dưới',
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
              { tone: 'vermilion' }
            )}
            <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2">
              <GameButton
                variant="vermilion"
                size="sm"
                className={dockBtnClass}
                disabled={!activeHunterTargetId || hunterPending}
                loading={hunterPending}
                leftIcon={<Crosshair className="h-4 w-4" />}
                onClick={() => {
                  if (!activeHunterTargetId || hunterPending) return;
                  onSubmitHunterShot(activeHunterTargetId);
                }}
              >
                {activeHunterTargetId
                  ? `Bắn ${getPlayerName(activeHunterTargetId)}`
                  : 'Chọn mục tiêu'}
              </GameButton>
              <GameButton
                variant="lacquer"
                size="sm"
                className={dockBtnClass}
                disabled={hunterPending}
                loading={hunterPending}
                onClick={() => {
                  if (hunterPending) return;
                  onSubmitHunterShot(null);
                }}
              >
                Không bắn
              </GameButton>
            </div>
          </GamePanel>
        );
      }

      return wrapDock(
        <GamePanel
          variant="vermilion"
          padding="sm"
          className="pointer-events-auto inline-flex items-center gap-2 px-4 py-2 animate-panel-in"
        >
          <Crosshair className="h-4 w-4 shrink-0 text-[var(--vermilion-ink)]" aria-hidden="true" />
          <span className="text-xs sm:text-sm font-extrabold text-[var(--vermilion-ink)]">
            Thợ Săn đang nhắm phát súng cuối...
          </span>
        </GamePanel>
      );
    }

    // 2. Dead / Ghost Banner
    if (me && !me.isAlive) {
      return wrapDock(
        <GamePanel
          variant="paper"
          padding="sm"
          className={`pointer-events-auto flex flex-wrap items-center justify-center gap-2 sm:gap-3 ${
            isMobileLandscape ? 'px-3 py-1.5' : 'px-4 py-2'
          } animate-panel-in`}
        >
          <div className="flex items-center gap-2">
            <Ghost className="h-4 w-4 shrink-0 text-[var(--sky-ink)]" aria-hidden="true" />
            <span className="text-xs sm:text-sm font-extrabold text-[var(--ink-primary)]">
              Chế độ Linh Hồn
            </span>
          </div>
          <GameButton
            variant="lacquer"
            size="sm"
            className={dockBtnClass}
            leftIcon={<Sparkles className="h-3.5 w-3.5 text-[var(--gold-text)]" />}
            onClick={onToggleAura}
          >
            Aura
          </GameButton>
        </GamePanel>
      );
    }

    // 3. Active Night Role Controls
    if (me?.isAlive && isNight && nightPrompt?.active) {
      if (room.phase === 'NIGHT_CUPID') {
        const picked = validSelectedTargets.slice(0, 2);
        return wrapDock(
          <GamePanel
            variant="gilded"
            padding="sm"
            ornate
            className={`pointer-events-auto w-full max-w-xl ${dockScrollClass} animate-panel-in`}
          >
            <div className="mb-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[var(--vermilion-ink)]">
                <Heart className="h-4 w-4" aria-hidden="true" />
                <span className="font-display text-xs sm:text-sm font-extrabold">
                  Cupid — Se Duyên 2 Người
                </span>
              </div>
              <GameBadge variant="vermilion" size="sm">
                <span className="font-mono-code tabular-nums">{picked.length}/2</span>
              </GameBadge>
            </div>
            {effectiveNightSubmitted ? (
              renderSubmittedBanner('Đã bắn mũi tên tình yêu!')
            ) : (
              <>
                {renderTargetBanner(picked, 'Chọn 2 nhân vật để ghép đôi', () =>
                  onSelectTarget(null)
                )}
                {renderPlayerChips(livingPlayers, picked, (id) => onSelectTarget(id), {
                  disabledIds: disabledTargetSet,
                  tone: 'vermilion',
                })}
                <div className="mt-2.5 flex justify-center">
                  <GameButton
                    variant="gold"
                    size="sm"
                    className={dockBtnClass}
                    disabled={picked.length !== 2}
                    loading={nightPending}
                    leftIcon={<Heart className="h-4 w-4" />}
                    onClick={() => {
                      if (picked.length !== 2 || nightPending) return;
                      onSubmitCupidLink(picked);
                    }}
                  >
                    Se duyên Cặp Đôi
                  </GameButton>
                </div>
              </>
            )}
          </GamePanel>
        );
      }

      if (room.phase === 'NIGHT_BODYGUARD') {
        const targetId = validSelectedTargets[0] ?? null;
        return wrapDock(
          <GamePanel
            variant="jade"
            padding="sm"
            ornate
            className={`pointer-events-auto w-full max-w-xl ${dockScrollClass} animate-panel-in`}
          >
            <div className="mb-2 flex items-center gap-2 text-[var(--jade-ink)]">
              <Shield className="h-4 w-4" aria-hidden="true" />
              <span className="font-display text-xs sm:text-sm font-extrabold">
                Bảo Vệ — Che Chở 1 Người
              </span>
            </div>
            {effectiveNightSubmitted ? (
              renderSubmittedBanner('Đã xác nhận mục tiêu bảo vệ!')
            ) : (
              <>
                {renderTargetBanner(
                  targetId ? [targetId] : [],
                  'Chọn người cần bảo vệ đêm nay',
                  () => onSelectTarget(null)
                )}
                {renderPlayerChips(
                  livingPlayers,
                  targetId ? [targetId] : [],
                  (id) => onSelectTarget(id),
                  { disabledIds: disabledTargetSet, tone: 'jade' }
                )}
                <div className="mt-2.5 flex justify-center">
                  <GameButton
                    variant="jade"
                    size="sm"
                    className={dockBtnClass}
                    disabled={!targetId}
                    loading={nightPending}
                    leftIcon={<Shield className="h-4 w-4" />}
                    onClick={() => {
                      if (!targetId || nightPending) return;
                      onSubmitBodyguard(targetId);
                    }}
                  >
                    {targetId ? `Bảo vệ ${getPlayerName(targetId)}` : 'Chọn mục tiêu'}
                  </GameButton>
                </div>
              </>
            )}
          </GamePanel>
        );
      }

      if (room.phase === 'NIGHT_SILENCER') {
        const targetId = validSelectedTargets[0] ?? null;
        return wrapDock(
          <GamePanel
            variant="paper"
            padding="sm"
            ornate
            className={`pointer-events-auto w-full max-w-xl ${dockScrollClass} animate-panel-in`}
          >
            <div className="mb-2 flex items-center gap-2 text-[var(--sky-ink)]">
              <VolumeX className="h-4 w-4" aria-hidden="true" />
              <span className="font-display text-xs sm:text-sm font-extrabold">
                Pháp Sư Câm — Khóa Miệng Sáng Mai
              </span>
            </div>
            {effectiveNightSubmitted ? (
              renderSubmittedBanner('Đã yểm bùa câm!')
            ) : (
              <>
                {renderTargetBanner(
                  targetId ? [targetId] : [],
                  'Chọn 1 người bị yểm bùa câm',
                  () => onSelectTarget(null)
                )}
                {renderPlayerChips(
                  livingPlayers,
                  targetId ? [targetId] : [],
                  (id) => onSelectTarget(id),
                  { disabledIds: disabledTargetSet, tone: 'sky' }
                )}
                <div className="mt-2.5 flex justify-center">
                  <GameButton
                    variant="gold"
                    size="sm"
                    className={dockBtnClass}
                    disabled={!targetId}
                    loading={nightPending}
                    leftIcon={<VolumeX className="h-4 w-4" />}
                    onClick={() => {
                      if (!targetId || nightPending) return;
                      onSubmitSilencer(targetId);
                    }}
                  >
                    {targetId ? `Yểm bùa ${getPlayerName(targetId)}` : 'Yểm bùa câm'}
                  </GameButton>
                </div>
              </>
            )}
          </GamePanel>
        );
      }

      if (room.phase === 'NIGHT_WEREWOLF') {
        const maxTargets = nightPrompt.maxTargets ?? 1;
        const picked = validSelectedTargets.slice(0, maxTargets);
        const inspectCandidates = livingPlayers.filter((p) => p.id !== myPlayerId);
        const packVotesEntries = Object.entries(nightPrompt.wolfVotes ?? {}).filter(
          ([voterId, targets]) =>
            voterId !== myPlayerId && Array.isArray(targets) && targets.length > 0
        );

        return wrapDock(
          <GamePanel
            variant="vermilion"
            padding="sm"
            ornate
            className={`pointer-events-auto w-full max-w-xl ${dockScrollClass} space-y-2 animate-panel-in`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[var(--vermilion-ink)]">
                <Skull className="h-4 w-4" aria-hidden="true" />
                <span className="font-display text-xs sm:text-sm font-extrabold">
                  {maxTargets > 1
                    ? `Bầy Sói Săn Mồi (${maxTargets} mục tiêu)`
                    : 'Bầy Sói Săn Mồi'}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                {effectiveNightSubmitted && (
                  <GameBadge variant="jade" size="sm" icon={<CheckCircle2 className="h-3 w-3" />}>
                    Đã gửi
                  </GameBadge>
                )}
                <GameBadge variant="vermilion" size="sm">
                  <span className="font-mono-code tabular-nums">
                    {picked.length}/{maxTargets}
                  </span>
                </GameBadge>
              </div>
            </div>

            {packVotesEntries.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 rounded-lg border-2 border-[var(--vermilion-fill)] bg-[var(--paper-cream)] px-2.5 py-1 text-[11px] font-bold text-[var(--vermilion-ink)]">
                <span>Đồng đội:</span>
                {packVotesEntries.map(([voterId, targets]) => (
                  <span
                    key={voterId}
                    className="rounded border border-[var(--vermilion-fill)] bg-[var(--vermilion-paper)] px-1.5 py-0.5"
                  >
                    {getPlayerName(voterId)} → {targets.map((t) => getPlayerName(t)).join(', ')}
                  </span>
                ))}
              </div>
            )}

            {renderTargetBanner(picked, 'Chọn nạn nhân đêm nay', () => onSelectTarget(null))}
            {renderPlayerChips(livingPlayers, picked, (id) => onSelectTarget(id), {
              disabledIds: disabledTargetSet,
              tone: 'vermilion',
            })}

            <div className="flex justify-center">
              <GameButton
                variant="vermilion"
                size="sm"
                className={dockBtnClass}
                disabled={picked.length === 0 || picked.length > maxTargets}
                loading={nightPending}
                leftIcon={<Skull className="h-4 w-4" />}
                onClick={() => {
                  if (picked.length === 0 || nightPending) return;
                  onSubmitWerewolfVote(picked);
                }}
              >
                {picked.length === 1
                  ? `Cắn ${getPlayerName(picked[0])}`
                  : picked.length > 1
                    ? `Cắn (${picked.length} mục tiêu)`
                    : 'Xác nhận cắn'}
              </GameButton>
            </div>

            {privateState?.role === 'WOLF_SEER' && (
              <div className="border-t-2 border-[var(--ink-hairline)] pt-2">
                {isFoggyNight ? (
                  <div className="flex items-center justify-center gap-2 rounded-lg border-2 border-[var(--border-ink)] bg-[var(--paper-ivory)] px-3 py-1.5 text-xs font-bold text-[var(--ink-secondary)]">
                    <CloudFog className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Đêm Sương Mù — Không thể soi</span>
                  </div>
                ) : wolfSeerDone ? (
                  renderSubmittedBanner('Sói Tiên Tri đã soi đêm nay')
                ) : (
                  <div className="space-y-2 rounded-lg border-2 border-[var(--border-ink)] bg-[var(--paper-cream)] p-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[var(--gold-text)]">
                        <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Sói Tiên Tri</span>
                      </span>
                      <GameButton
                        variant="gold"
                        size="sm"
                        className={dockBtnClass}
                        disabled={!wolfSeerTargetId}
                        loading={wolfSeerPending}
                        leftIcon={<Eye className="h-3.5 w-3.5" />}
                        onClick={() => {
                          if (!wolfSeerTargetId || wolfSeerPending) return;
                          onSubmitWolfSeerInspect(wolfSeerTargetId);
                        }}
                      >
                        {wolfSeerTargetId ? `Soi ${getPlayerName(wolfSeerTargetId)}` : 'Soi vai'}
                      </GameButton>
                    </div>
                    {renderPlayerChips(
                      inspectCandidates,
                      wolfSeerTargetId ? [wolfSeerTargetId] : [],
                      (id) => setWolfSeerTargetId((prev) => (prev === id ? null : id)),
                      { compact: true, tone: 'gold' }
                    )}
                  </div>
                )}
              </div>
            )}
          </GamePanel>
        );
      }

      if (room.phase === 'NIGHT_ALPHA_WOLF') {
        const alphaCandidateIds =
          nightPrompt.bittenPlayerIds && nightPrompt.bittenPlayerIds.length > 0
            ? nightPrompt.bittenPlayerIds
            : nightPrompt.alphaTargetId
              ? [nightPrompt.alphaTargetId]
              : [];
        const alphaCandidatePlayers = livingPlayers.filter((p) =>
          alphaCandidateIds.includes(p.id)
        );
        const alphaTargetId =
          alphaSelectedTargetId && alphaCandidateIds.includes(alphaSelectedTargetId)
            ? alphaSelectedTargetId
            : alphaCandidateIds[0] ?? null;
        return wrapDock(
          <GamePanel
            variant="vermilion"
            padding="sm"
            ornate
            className={`pointer-events-auto w-full max-w-xl ${dockScrollClass} animate-panel-in`}
          >
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[var(--vermilion-ink)]">
                <Flame className="h-4 w-4" aria-hidden="true" />
                <span className="font-display text-xs sm:text-sm font-extrabold">
                  Sói Nguyền — Nguyền Hóa Sói
                </span>
              </div>
              <GameBadge variant="vermilion" size="sm">
                Nạn nhân: {alphaTargetId ? getPlayerName(alphaTargetId) : 'Không có'}
              </GameBadge>
            </div>
            {effectiveNightSubmitted ? (
              renderSubmittedBanner('Đã xác nhận quyết định!')
            ) : (
              <>
                {alphaCandidatePlayers.length > 1 && (
                  <div className="mb-2.5">
                    {renderPlayerChips(
                      alphaCandidatePlayers,
                      alphaTargetId ? [alphaTargetId] : [],
                      (id) => setAlphaSelectedTargetId(id),
                      { compact: true, tone: 'vermilion' }
                    )}
                  </div>
                )}
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <GameButton
                    variant="gold"
                    size="sm"
                    className={dockBtnClass}
                    disabled={!alphaTargetId || nightPending}
                    loading={nightPending}
                    leftIcon={<Flame className="h-4 w-4" />}
                    onClick={() => {
                      if (!alphaTargetId || nightPending) return;
                      onSubmitAlphaCurse(true, alphaTargetId);
                    }}
                  >
                    {alphaCandidatePlayers.length > 1 && alphaTargetId
                      ? `Nguyền ${getPlayerName(alphaTargetId)}`
                      : 'Nguyền hóa Sói (1 lần)'}
                  </GameButton>
                  <GameButton
                    variant="lacquer"
                    size="sm"
                    className={dockBtnClass}
                    disabled={nightPending}
                    loading={nightPending}
                    leftIcon={<Skull className="h-4 w-4 text-[var(--vermilion-ink)]" />}
                    onClick={() => {
                      if (nightPending) return;
                      onSubmitAlphaCurse(false, null);
                    }}
                  >
                    Để Sói cắn chết
                  </GameButton>
                </div>
              </>
            )}
          </GamePanel>
        );
      }

      if (room.phase === 'NIGHT_WHITE_WOLF') {
        const candidates = livingPlayers.filter((p) => p.id !== myPlayerId);
        const targetId = validSelectedTargets.find((id) => id !== myPlayerId) ?? null;
        return wrapDock(
          <GamePanel
            variant="paper"
            padding="sm"
            ornate
            className={`pointer-events-auto w-full max-w-xl ${dockScrollClass} animate-panel-in`}
          >
            <div className="mb-2 flex items-center gap-2 text-[var(--ink-primary)]">
              <Ghost className="h-4 w-4" aria-hidden="true" />
              <span className="font-display text-xs sm:text-sm font-extrabold">
                Sói Trắng — Hạ Sát 1 Người
              </span>
            </div>
            {effectiveNightSubmitted ? (
              renderSubmittedBanner('Đã hoàn tất lượt Sói Trắng!')
            ) : (
              <>
                {renderTargetBanner(
                  targetId ? [targetId] : [],
                  'Chọn mục tiêu để cắn chết',
                  () => onSelectTarget(null)
                )}
                {renderPlayerChips(
                  candidates,
                  targetId ? [targetId] : [],
                  (id) => onSelectTarget(id),
                  { disabledIds: disabledTargetSet, tone: 'vermilion' }
                )}
                <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2">
                  <GameButton
                    variant="vermilion"
                    size="sm"
                    className={dockBtnClass}
                    disabled={!targetId}
                    loading={nightPending}
                    leftIcon={<Skull className="h-4 w-4" />}
                    onClick={() => {
                      if (!targetId || nightPending) return;
                      onSubmitWhiteWolfBite(targetId);
                    }}
                  >
                    {targetId ? `Cắn ${getPlayerName(targetId)}` : 'Chọn mục tiêu'}
                  </GameButton>
                  <GameButton
                    variant="lacquer"
                    size="sm"
                    className={dockBtnClass}
                    disabled={nightPending}
                    loading={nightPending}
                    onClick={() => {
                      if (nightPending) return;
                      onSubmitWhiteWolfBite(null);
                    }}
                  >
                    Bỏ qua
                  </GameButton>
                </div>
              </>
            )}
          </GamePanel>
        );
      }

      if (room.phase === 'NIGHT_WITCH') {
        const bittenIds = nightPrompt.bittenPlayerIds ?? [];
        const canSelfSave = nightPrompt.canSelfSave ?? true;
        const poisonCandidates = livingPlayers.filter((p) => p.id !== myPlayerId);

        const submitLabel =
          witchSaveTargetId && witchPoisonTargetId
            ? 'Cứu & Đầu độc'
            : witchSaveTargetId
              ? `Cứu ${getPlayerName(witchSaveTargetId)}`
              : witchPoisonTargetId
                ? `Đầu độc ${getPlayerName(witchPoisonTargetId)}`
                : 'Không dùng bình';

        return wrapDock(
          <GamePanel
            variant="jade"
            padding="sm"
            ornate
            className={`pointer-events-auto w-full max-w-2xl ${dockScrollClass} animate-panel-in`}
          >
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[var(--jade-ink)]">
                <FlaskConical className="h-4 w-4" aria-hidden="true" />
                <span className="font-display text-xs sm:text-sm font-extrabold">
                  Phù Thủy — Bình Cứu &amp; Độc
                </span>
              </div>
              {witchNoFirstNightKill ? (
                <GameBadge variant="sky" size="sm" icon={<Shield className="h-3 w-3" />}>
                  Miễn tử Đêm 1
                </GameBadge>
              ) : (
                !witchCanUseBoth && (
                  <GameBadge variant="gold" size="sm" icon={<AlertTriangle className="h-3 w-3" />}>
                    Tối đa 1 bình/đêm
                  </GameBadge>
                )
              )}
            </div>

            {effectiveNightSubmitted ? (
              renderSubmittedBanner('Đã hoàn tất lượt Phù Thủy!')
            ) : (
              <>
                <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                  <div className="rounded-lg border-2 border-[var(--jade-fill)] bg-[var(--paper-cream)] p-2">
                    <div className="mb-1.5 flex items-center justify-between">
                      <span className="text-[11px] font-extrabold text-[var(--jade-ink)]">
                        Bình Cứu
                      </span>
                      <GameBadge
                        variant={privateState?.witchPotions?.hasHeal ? 'jade' : 'paper'}
                        size="sm"
                      >
                        {privateState?.witchPotions?.hasHeal ? 'Còn' : 'Hết'}
                      </GameBadge>
                    </div>
                    {!witchHasHealPotion ? (
                      <p className="text-[11px] font-semibold text-[var(--ink-muted)]">
                        {witchNoFirstNightKill ? 'Miễn tử Đêm 1.' : 'Đã hết bình cứu.'}
                      </p>
                    ) : bittenIds.length === 0 ? (
                      <p className="text-[11px] font-semibold text-[var(--ink-muted)]">
                        Không có nạn nhân bị cắn.
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {bittenIds.map((victimId) => {
                          const isSelf = victimId === myPlayerId;
                          const selfSaveBlocked = isSelf && !canSelfSave;
                          const isSaving = witchSaveTargetId === victimId;
                          return (
                            <GameButton
                              key={victimId}
                              size="sm"
                              className={dockBtnClass}
                              variant={isSaving ? 'jade' : 'lacquer'}
                              disabled={selfSaveBlocked}
                              onClick={() => handleToggleWitchHeal(victimId)}
                              leftIcon={<Heart className="h-3.5 w-3.5" />}
                            >
                              {isSaving ? 'Đang cứu: ' : 'Cứu '}
                              {getPlayerName(victimId)}
                              {selfSaveBlocked ? ' (Cấm Đ1)' : isSelf ? ' (Bạn)' : ''}
                            </GameButton>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div className="rounded-lg border-2 border-[var(--vermilion-fill)] bg-[var(--paper-cream)] p-2">
                    <div className="mb-1.5 flex items-center justify-between">
                      <span className="text-[11px] font-extrabold text-[var(--vermilion-ink)]">
                        Bình Độc
                      </span>
                      <GameBadge
                        variant={privateState?.witchPotions?.hasPoison ? 'vermilion' : 'paper'}
                        size="sm"
                      >
                        {privateState?.witchPotions?.hasPoison ? 'Còn' : 'Hết'}
                      </GameBadge>
                    </div>
                    {!witchHasPoisonPotion ? (
                      <p className="text-[11px] font-semibold text-[var(--ink-muted)]">
                        {witchNoFirstNightKill ? 'Miễn tử Đêm 1.' : 'Đã hết bình độc.'}
                      </p>
                    ) : (
                      renderPlayerChips(
                        poisonCandidates,
                        witchPoisonTargetId ? [witchPoisonTargetId] : [],
                        handleToggleWitchPoison,
                        { disabledIds: disabledTargetSet, compact: true, tone: 'vermilion' }
                      )
                    )}
                  </div>
                </div>

                <div className="mt-2.5 flex justify-center">
                  <GameButton
                    variant={witchPoisonTargetId && !witchSaveTargetId ? 'vermilion' : 'jade'}
                    size="sm"
                    className={dockBtnClass}
                    loading={nightPending}
                    leftIcon={<FlaskConical className="h-4 w-4" />}
                    onClick={() => {
                      if (nightPending) return;
                      onSubmitWitchAction(
                        Boolean(witchSaveTargetId),
                        witchSaveTargetId,
                        witchPoisonTargetId
                      );
                    }}
                  >
                    {submitLabel}
                  </GameButton>
                </div>
              </>
            )}
          </GamePanel>
        );
      }

      if (room.phase === 'NIGHT_SERIAL_KILLER') {
        const candidates = livingPlayers.filter((p) => p.id !== myPlayerId);
        const targetId = validSelectedTargets.find((id) => id !== myPlayerId) ?? null;
        return wrapDock(
          <GamePanel
            variant="vermilion"
            padding="sm"
            ornate
            className={`pointer-events-auto w-full max-w-xl ${dockScrollClass} animate-panel-in`}
          >
            <div className="mb-2 flex items-center gap-2 text-[var(--vermilion-ink)]">
              <Skull className="h-4 w-4" aria-hidden="true" />
              <span className="font-display text-xs sm:text-sm font-extrabold">
                Sát Nhân — Hạ Sát 1 Mục Tiêu
              </span>
            </div>
            {effectiveNightSubmitted ? (
              renderSubmittedBanner('Đã khóa mục tiêu hạ sát!')
            ) : (
              <>
                {renderTargetBanner(targetId ? [targetId] : [], 'Chọn nạn nhân đêm nay', () =>
                  onSelectTarget(null)
                )}
                {renderPlayerChips(
                  candidates,
                  targetId ? [targetId] : [],
                  (id) => onSelectTarget(id),
                  { disabledIds: disabledTargetSet, tone: 'vermilion' }
                )}
                <div className="mt-2.5 flex justify-center">
                  <GameButton
                    variant="vermilion"
                    size="sm"
                    className={dockBtnClass}
                    disabled={!targetId}
                    loading={nightPending}
                    leftIcon={<Skull className="h-4 w-4" />}
                    onClick={() => {
                      if (!targetId || nightPending) return;
                      onSubmitSerialKiller(targetId);
                    }}
                  >
                    {targetId ? `Hạ sát ${getPlayerName(targetId)}` : 'Chọn mục tiêu'}
                  </GameButton>
                </div>
              </>
            )}
          </GamePanel>
        );
      }

      if (room.phase === 'NIGHT_ARSONIST') {
        const dousedIds = nightPrompt.dousedPlayerIds ?? privateState?.dousedPlayerIds ?? [];
        const dousedSet = new Set(dousedIds);
        const livingDoused = livingPlayers.filter((p) => dousedSet.has(p.id));
        const douseCandidates = livingPlayers.filter(
          (p) => p.id !== myPlayerId && !dousedSet.has(p.id)
        );
        const targetId =
          validSelectedTargets.find((id) => id !== myPlayerId && !dousedSet.has(id)) ?? null;

        return wrapDock(
          <GamePanel
            variant="gilded"
            padding="sm"
            ornate
            className={`pointer-events-auto w-full max-w-xl ${dockScrollClass} animate-panel-in`}
          >
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[var(--gold-text)]">
                <Flame className="h-4 w-4" aria-hidden="true" />
                <span className="font-display text-xs sm:text-sm font-extrabold">
                  Kẻ Phóng Hỏa
                </span>
              </div>
              <GameBadge variant="gold" size="sm" icon={<Droplets className="h-3 w-3" />}>
                Đã tẩm: {livingDoused.length}
              </GameBadge>
            </div>
            {effectiveNightSubmitted ? (
              renderSubmittedBanner('Đã hoàn tất lượt Phóng Hỏa!')
            ) : (
              <>
                {douseCandidates.length > 0 && (
                  <>
                    {renderTargetBanner(
                      targetId ? [targetId] : [],
                      'Chọn người tẩm xăng hoặc Châm lửa',
                      () => onSelectTarget(null)
                    )}
                    {renderPlayerChips(
                      douseCandidates,
                      targetId ? [targetId] : [],
                      (id) => onSelectTarget(id),
                      { disabledIds: disabledTargetSet, tone: 'gold' }
                    )}
                  </>
                )}
                <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2">
                  <GameButton
                    variant="gold"
                    size="sm"
                    className={dockBtnClass}
                    disabled={!targetId}
                    loading={nightPending}
                    leftIcon={<Droplets className="h-4 w-4" />}
                    onClick={() => {
                      if (!targetId || nightPending) return;
                      onSubmitArsonistAction('DOUSE', targetId);
                    }}
                  >
                    {targetId ? `Tẩm ${getPlayerName(targetId)}` : 'Tẩm xăng'}
                  </GameButton>
                  <GameButton
                    variant="vermilion"
                    size="sm"
                    className={dockBtnClass}
                    disabled={livingDoused.length === 0}
                    loading={nightPending}
                    leftIcon={<Flame className="h-4 w-4" />}
                    onClick={() => {
                      if (livingDoused.length === 0 || nightPending) return;
                      onSubmitArsonistAction('IGNITE', null);
                    }}
                  >
                    Châm lửa ({livingDoused.length})
                  </GameButton>
                </div>
              </>
            )}
          </GamePanel>
        );
      }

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

        return wrapDock(
          <GamePanel
            variant="gilded"
            padding="sm"
            ornate
            className={`pointer-events-auto w-full max-w-xl ${dockScrollClass} animate-panel-in`}
          >
            <div className="mb-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[var(--gold-text)]">
                <Music className="h-4 w-4" aria-hidden="true" />
                <span className="font-display text-xs sm:text-sm font-extrabold">
                  Người Thổi Sáo — Mê Hoặc
                </span>
              </div>
              <GameBadge variant="gold" size="sm">
                <span className="font-mono-code tabular-nums">
                  {picked.length}/{maxTargets}
                </span>
              </GameBadge>
            </div>
            {effectiveNightSubmitted ? (
              renderSubmittedBanner('Đã thổi sáo mê hoặc!')
            ) : (
              <>
                {renderTargetBanner(picked, 'Chọn người chưa bị mê hoặc', () =>
                  onSelectTarget(null)
                )}
                {renderPlayerChips(candidates, picked, (id) => onSelectTarget(id), {
                  disabledIds: disabledTargetSet,
                  tone: 'gold',
                })}
                <div className="mt-2.5 flex justify-center">
                  <GameButton
                    variant="gold"
                    size="sm"
                    className={dockBtnClass}
                    disabled={picked.length < 1 || picked.length > maxTargets}
                    loading={nightPending}
                    leftIcon={<Music className="h-4 w-4" />}
                    onClick={() => {
                      if (picked.length < 1 || nightPending) return;
                      onSubmitPiperCharm(picked);
                    }}
                  >
                    Thổi sáo ({picked.length})
                  </GameButton>
                </div>
              </>
            )}
          </GamePanel>
        );
      }

      if (room.phase === 'NIGHT_MEDIUM') {
        const targetId = validSelectedDeadTargets[0] ?? null;
        return wrapDock(
          <GamePanel
            variant="paper"
            padding="sm"
            ornate
            className={`pointer-events-auto w-full max-w-xl ${dockScrollClass} animate-panel-in`}
          >
            <div className="mb-2 flex items-center gap-2 text-[var(--sky-ink)]">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span className="font-display text-xs sm:text-sm font-extrabold">
                Cô Đồng — Gọi Hồn
              </span>
            </div>
            {effectiveNightSubmitted ? (
              renderSubmittedBanner('Đã gửi thỉnh cầu gọi hồn!')
            ) : (
              <>
                {renderTargetBanner(
                  targetId ? [targetId] : [],
                  'Chọn 1 linh hồn đã hy sinh',
                  () => onSelectTarget(null)
                )}
                {renderPlayerChips(
                  deadPlayers,
                  targetId ? [targetId] : [],
                  (id) => onSelectTarget(id),
                  { tone: 'sky' }
                )}
                <div className="mt-2.5 flex justify-center">
                  <GameButton
                    variant="gold"
                    size="sm"
                    className={dockBtnClass}
                    disabled={!targetId}
                    loading={nightPending}
                    leftIcon={<Sparkles className="h-4 w-4" />}
                    onClick={() => {
                      if (!targetId || nightPending) return;
                      onSubmitMediumInspect(targetId);
                    }}
                  >
                    {targetId ? `Gọi hồn ${getPlayerName(targetId)}` : 'Gọi hồn'}
                  </GameButton>
                </div>
              </>
            )}
          </GamePanel>
        );
      }

      if (room.phase === 'NIGHT_NECROMANCER') {
        const targetId = validSelectedDeadTargets[0] ?? null;
        return wrapDock(
          <GamePanel
            variant="paper"
            padding="sm"
            ornate
            className={`pointer-events-auto w-full max-w-xl ${dockScrollClass} animate-panel-in`}
          >
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-purple-300">
                <Ghost className="h-4 w-4" aria-hidden="true" />
                <span className="font-display text-xs sm:text-sm font-extrabold">
                  Chiêu Hồn Sư — Giao Cảm &amp; Hồi Sinh (45s)
                </span>
              </div>
              <GameBadge variant="gold" size="sm">
                1 lần / trận
              </GameBadge>
            </div>
            <p className="mb-2 text-[11px] font-semibold text-[var(--ink-secondary)]">
              Mở <strong>Chat → Kênh Hồn Ma</strong> để hỏi thăm người chết ẩn danh trước khi quyết định hồi sinh.
            </p>
            {effectiveNightSubmitted ? (
              renderSubmittedBanner('Đã chốt quyết định Chiêu Hồn!')
            ) : (
              <>
                {renderTargetBanner(
                  targetId ? [targetId] : [],
                  'Chọn 1 người đã chết để hồi sinh, hoặc Bỏ qua để giữ quyền',
                  () => onSelectTarget(null)
                )}
                {renderPlayerChips(
                  deadPlayers,
                  targetId ? [targetId] : [],
                  (id) => onSelectTarget(id),
                  { tone: 'gold' }
                )}
                <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2">
                  <GameButton
                    variant="gold"
                    size="sm"
                    className={dockBtnClass}
                    disabled={!targetId}
                    loading={nightPending}
                    leftIcon={<Sparkles className="h-4 w-4" />}
                    onClick={() => {
                      if (!targetId || nightPending) return;
                      onSubmitNecromancerAction(targetId);
                    }}
                  >
                    {targetId ? `Hồi sinh ${getPlayerName(targetId)}` : 'Hồi Sinh'}
                  </GameButton>
                  <GameButton
                    variant="lacquer"
                    size="sm"
                    className={dockBtnClass}
                    disabled={nightPending}
                    onClick={() => {
                      if (nightPending) return;
                      onSubmitNecromancerAction(null);
                    }}
                  >
                    Bỏ Qua (Giữ Quyền)
                  </GameButton>
                </div>
              </>
            )}
          </GamePanel>
        );
      }

      if (room.phase === 'NIGHT_SEER') {
        const candidates = livingPlayers.filter((p) => p.id !== myPlayerId);
        const targetId = validSelectedTargets.find((id) => id !== myPlayerId) ?? null;
        return wrapDock(
          <GamePanel
            variant="gilded"
            padding="sm"
            ornate
            className={`pointer-events-auto w-full max-w-xl ${dockScrollClass} animate-panel-in`}
          >
            <div className="mb-2 flex items-center gap-2 text-[var(--gold-text)]">
              <Eye className="h-4 w-4" aria-hidden="true" />
              <span className="font-display text-xs sm:text-sm font-extrabold">
                Tiên Tri — Soi Danh Tính
              </span>
            </div>
            {effectiveNightSubmitted ? (
              renderSubmittedBanner('Đã gửi yêu cầu soi!')
            ) : (
              <>
                {renderTargetBanner(
                  targetId ? [targetId] : [],
                  'Chọn 1 người để soi danh tính',
                  () => onSelectTarget(null)
                )}
                {renderPlayerChips(
                  candidates,
                  targetId ? [targetId] : [],
                  (id) => onSelectTarget(id),
                  { disabledIds: disabledTargetSet, tone: 'gold' }
                )}
                <div className="mt-2.5 flex justify-center">
                  <GameButton
                    variant="gold"
                    size="sm"
                    className={dockBtnClass}
                    disabled={!targetId}
                    loading={nightPending}
                    leftIcon={<Eye className="h-4 w-4" />}
                    onClick={() => {
                      if (!targetId || nightPending) return;
                      onSubmitSeerInspect(targetId);
                    }}
                  >
                    {targetId ? `Soi ${getPlayerName(targetId)}` : 'Soi danh tính'}
                  </GameButton>
                </div>
              </>
            )}
          </GamePanel>
        );
      }

      if (room.phase === 'NIGHT_DETECTIVE') {
        const candidates = livingPlayers.filter((p) => p.id !== myPlayerId);
        const picked = validSelectedTargets.filter((id) => id !== myPlayerId).slice(0, 2);
        return wrapDock(
          <GamePanel
            variant="paper"
            padding="sm"
            ornate
            className={`pointer-events-auto w-full max-w-xl ${dockScrollClass} animate-panel-in`}
          >
            <div className="mb-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[var(--sky-ink)]">
                <Search className="h-4 w-4" aria-hidden="true" />
                <span className="font-display text-xs sm:text-sm font-extrabold">
                  Thám Tử — Đối Chiếu 2 Người
                </span>
              </div>
              <GameBadge variant="sky" size="sm">
                <span className="font-mono-code tabular-nums">{picked.length}/2</span>
              </GameBadge>
            </div>
            {effectiveNightSubmitted ? (
              renderSubmittedBanner('Đã gửi yêu cầu điều tra!')
            ) : (
              <>
                {renderTargetBanner(picked, 'Chọn 2 người để đối chiếu phe', () =>
                  onSelectTarget(null)
                )}
                {renderPlayerChips(candidates, picked, (id) => onSelectTarget(id), {
                  disabledIds: disabledTargetSet,
                  tone: 'sky',
                })}
                <div className="mt-2.5 flex justify-center">
                  <GameButton
                    variant="gold"
                    size="sm"
                    className={dockBtnClass}
                    disabled={picked.length !== 2}
                    loading={nightPending}
                    leftIcon={<Search className="h-4 w-4" />}
                    onClick={() => {
                      if (picked.length !== 2 || nightPending) return;
                      onSubmitDetectiveInspect(picked);
                    }}
                  >
                    Đối chiếu phe
                  </GameButton>
                </div>
              </>
            )}
          </GamePanel>
        );
      }
    }

    // 4. Sleeping Night Status
    if (me?.isAlive && isNight) {
      return wrapDock(
        <GamePanel
          variant="paper"
          padding="sm"
          className={`pointer-events-auto flex flex-wrap items-center justify-center gap-2 sm:gap-3 ${
            isMobileLandscape ? 'px-3 py-1.5' : 'px-4 py-2'
          } animate-panel-in`}
        >
          <div className="flex items-center gap-2">
            <Moon className="h-4 w-4 shrink-0 text-[var(--sky-ink)]" aria-hidden="true" />
            <span className="text-xs sm:text-sm font-extrabold text-[var(--ink-primary)]">
              {isFoggyNight ? 'Đêm Sương Mù...' : 'Cả làng đang ngủ...'}
            </span>
          </div>
          <GameButton
            variant={hasActiveAura || showMusicBanner ? 'gold' : 'lacquer'}
            size="sm"
            className={dockBtnClass}
            leftIcon={<Sparkles className="h-3.5 w-3.5" />}
            onClick={onToggleAura}
          >
            Aura
          </GameButton>
        </GamePanel>
      );
    }

    // 5. DAY_DISCUSSION
    if (me?.isAlive && room.phase === 'DAY_DISCUSSION') {
      const livingHumanPlayers = room.players.filter(
        (p) => p.isAlive && !p.isBot && p.isConnected
      );
      const livingHumanIdSet = new Set(livingHumanPlayers.map((p) => p.id));
      const skipCount = (room.skipDiscussionVotes ?? []).filter((id) =>
        livingHumanIdSet.has(id)
      ).length;
      const requiredSkipCount =
        livingHumanPlayers.length > 0
          ? Math.ceil((livingHumanPlayers.length * 2) / 3)
          : 0;
      const alreadySkipped = Boolean(room.skipDiscussionVotes?.includes(myPlayerId));

      return wrapDock(
        <GamePanel
          variant="gilded"
          padding="sm"
          className={`pointer-events-auto flex max-w-2xl flex-wrap items-center justify-center gap-1.5 sm:gap-2 ${
            isMobileLandscape ? 'px-2.5 py-1.5' : 'px-3 sm:px-3.5 py-2'
          } animate-panel-in`}
        >
          <div className="flex items-center gap-1.5 text-[var(--ink-primary)]">
            <Sun className="h-4 w-4 shrink-0 text-[var(--gold-text)]" aria-hidden="true" />
            <span className="text-xs sm:text-sm font-extrabold">
              {isPeaceDay
                ? 'Ngày Hòa Bình'
                : isSilentDawn
                  ? 'Bình Minh Gấp Rút'
                  : 'Thảo Luận'}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-1.5">
            {canRevealMayor && (
              <GameButton
                variant="gold"
                size="sm"
                className={dockBtnClass}
                loading={mayorPending}
                leftIcon={<Award className="h-4 w-4" />}
                onClick={() => {
                  if (mayorPending) return;
                  onMayorReveal();
                }}
              >
                Thị Trưởng (x2)
              </GameButton>
            )}

            <GameButton
              variant={alreadySkipped ? 'jade' : 'lacquer'}
              size="sm"
              className={dockBtnClass}
              disabled={isSilentDawn || skipPending || requiredSkipCount === 0}
              loading={skipPending}
              title={
                isSilentDawn
                  ? 'Sự kiện Bình Minh Gấp Rút cấm bỏ qua sớm'
                  : alreadySkipped
                    ? 'Bấm lại để hủy phiếu bỏ qua thảo luận (cần đủ 2/3 người chơi thật còn sống, không tính Bot)'
                    : 'Đề nghị bỏ qua thảo luận — cần đủ 2/3 người chơi thật còn sống (không tính Bot)'
              }
              leftIcon={
                alreadySkipped ? (
                  <CheckCircle2 className="h-4 w-4" />
                ) : (
                  <FastForward className="h-4 w-4 text-[var(--gold-text)]" />
                )
              }
              onClick={() => {
                if (isSilentDawn || skipPending || requiredSkipCount === 0) return;
                onSkipDiscussion();
              }}
            >
              {isSilentDawn
                ? 'Khóa bỏ qua'
                : alreadySkipped
                  ? `Hủy bỏ qua (${skipCount}/${requiredSkipCount})`
                  : `Bỏ qua thảo luận (${skipCount}/${requiredSkipCount})`}
            </GameButton>

            <GameButton
              variant={auraPopoverOpen || hasActiveAura ? 'gold' : 'lacquer'}
              size="sm"
              className={dockBtnClass}
              leftIcon={<Sparkles className="h-4 w-4" />}
              onClick={onToggleAura}
            >
              Aura
            </GameButton>

            {skinSignatureEmote && (
              <GameButton
                variant={currentAuraEmote === skinSignatureEmote.value ? 'gold' : 'lacquer'}
                size="sm"
                className={dockBtnClass}
                leftIcon={<Zap className="h-3.5 w-3.5 text-[var(--gold-text)]" />}
                onClick={() => onSetAuraState({ auraEmote: skinSignatureEmote.value })}
                title={skinSignatureEmote.label}
              >
                Chiêu Cuối
              </GameButton>
            )}

            {dualFormMeta && (
              <GameButton
                variant="vermilion"
                size="sm"
                className={dockBtnClass}
                leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
                onClick={() => onSetAuraState({ auraEmote: dualFormMeta.toggleEmote })}
                title={`Đổi dạng: ${dualFormMeta.forms[currentFormIndex].label}`}
              >
                Form {currentFormIndex}
              </GameButton>
            )}
          </div>
        </GamePanel>
      );
    }

    // 6. DAY_VOTING
    if (me?.isAlive && room.phase === 'DAY_VOTING') {
      const voteCandidates = livingPlayers.filter((p) => p.id !== myPlayerId);
      const targetId = validSelectedTargets.find((id) => id !== myPlayerId) ?? null;
      const effectiveDayVote = me?.votedForId ?? submittedDayVote;

      return wrapDock(
        <GamePanel
          variant="vermilion"
          padding="sm"
          ornate
          className={`pointer-events-auto w-full max-w-xl ${dockScrollClass} animate-panel-in`}
        >
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[var(--vermilion-ink)]">
              <Skull className="h-4 w-4" aria-hidden="true" />
              <span className="font-display text-xs sm:text-sm font-extrabold">
                Bỏ Phiếu Treo Cổ
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {room.settings?.rules?.anonymousVoting && (
                <GameBadge variant="paper" size="sm">
                  Phiếu kín
                </GameBadge>
              )}
              {(effectiveDayVote || me?.hasVoted) && (
                <GameBadge variant="jade" size="sm" icon={<CheckCircle2 className="h-3 w-3" />}>
                  {effectiveDayVote === 'SKIP'
                    ? 'Bỏ qua'
                    : effectiveDayVote
                      ? `Bầu ${getPlayerName(effectiveDayVote)}`
                      : 'Đã bỏ phiếu'}
                </GameBadge>
              )}
            </div>
          </div>

          {renderTargetBanner(
            targetId ? [targetId] : [],
            'Chạm nhân vật 3D hoặc chọn bên dưới',
            () => onSelectTarget(null)
          )}

          {renderPlayerChips(
            voteCandidates,
            targetId ? [targetId] : [],
            (id) => onSelectTarget(id),
            { tone: 'vermilion' }
          )}

          <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2">
            {canRevealMayor && (
              <GameButton
                variant="gold"
                size="sm"
                className={dockBtnClass}
                loading={mayorPending}
                leftIcon={<Award className="h-4 w-4" />}
                onClick={() => {
                  if (mayorPending) return;
                  onMayorReveal();
                }}
              >
                Thị Trưởng (x2)
              </GameButton>
            )}

            <GameButton
              variant="vermilion"
              size="sm"
              className={dockBtnClass}
              disabled={!targetId}
              loading={votePending}
              leftIcon={<Skull className="h-4 w-4" />}
              onClick={() => {
                if (!targetId || votePending) return;
                onSubmitDayVote(targetId);
                setSubmittedDayVote(targetId);
              }}
            >
              {targetId ? `Treo cổ ${getPlayerName(targetId)}` : 'Chọn người'}
            </GameButton>

            <GameButton
              variant="lacquer"
              size="sm"
              className={dockBtnClass}
              disabled={votePending}
              onClick={() => {
                if (votePending) return;
                onSubmitDayVote('SKIP');
                setSubmittedDayVote('SKIP');
              }}
            >
              Bỏ qua
            </GameButton>
          </div>
        </GamePanel>
      );
    }

    return null;
  }
);

InGameActionDock.displayName = 'InGameActionDock';
export default InGameActionDock;
