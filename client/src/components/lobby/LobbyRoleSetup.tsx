import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  Check,
  Clock,
  CloudFog,
  Copy,
  Download,
  Flame,
  Ghost,
  Info,
  Lock,
  Minus,
  Moon,
  Pin,
  Plus,
  RefreshCw,
  Scale,
  Sliders,
  Sparkles,
  Sun,
  Upload,
  VolumeX,
  Zap,
} from 'lucide-react';
import {
  GameBadge,
  GameButton,
  GameInput,
  GamePanel,
  GameTabs,
  ToggleSwitch,
  type GameTabItem,
} from '../ui';
import { useGameApp } from '../../stores/gameAppContext';
import type {
  AutoStyle,
  EventFrequency,
  Faction,
  PresetId,
  Role,
  RolePinState,
  RoomSettings,
  SetupEvaluation,
  SetupMode,
} from '../../types/game';
import {
  ALL_GAME_EVENTS,
  ALL_ROLES,
  DEFAULT_RULE_MODIFIERS,
  DEFAULT_SETTINGS,
  EVENT_FREQUENCY_OPTIONS,
  GAME_EVENTS,
  ROLE_INFO,
  type GameEventMetadata,
} from '../../config/constants';
import { renderRoleIconByKey } from '../game/RoleCardReveal';

export interface LobbyRoleSetupProps {
  settings: RoomSettings;
  setupSummary: SetupEvaluation;
  playerCount: number;
  isHost: boolean;
  onUpdateSettings: (partial: Partial<RoomSettings>) => void;
  onApplyPreset: (presetId: PresetId) => void;
  onRerollRoles: () => void;
  onAutoFillHybrid: () => void;
  onImportConfig: (raw: string) => void;
}

type SetupTab = 'ROLES' | 'EVENTS' | 'CONFIG';
type FactionFilter = 'ALL' | 'VILLAGER' | 'WEREWOLF' | 'NEUTRAL';

const MODE_OPTIONS: Array<{ id: SetupMode; label: string }> = [
  { id: 'AUTO', label: 'Tự động' },
  { id: 'HYBRID', label: 'Ghim / Cấm' },
  { id: 'MANUAL', label: 'Thủ công' },
  { id: 'FATE_DRAFT', label: 'Khế Ước' },
];

const AUTO_STYLE_OPTIONS: Array<{ id: AutoStyle; label: string; hint: string }> = [
  { id: 'BASIC', label: 'Cơ bản', hint: 'Cân bằng · Dễ chơi' },
  { id: 'TACTICAL', label: 'Chiến thuật', hint: 'Nhiều thông tin' },
  { id: 'CHAOS', label: 'Hỗn loạn', hint: 'Đột biến · Phe thứ 3' },
];

const PRESET_OPTIONS: Array<{ id: PresetId; label: string; subtitle: string }> = [
  { id: 'BASIC_6', label: '6N Cơ bản', subtitle: 'Kinh điển' },
  { id: 'ADVANCED_9', label: '9N Nâng cao', subtitle: 'Chiến thuật' },
  { id: 'CHAOS_12', label: '12+N Hỗn loạn', subtitle: 'Đột biến' },
];

const FACTION_FILTER_OPTIONS: Array<{ id: FactionFilter; label: string }> = [
  { id: 'ALL', label: `Tất cả (${ALL_ROLES.length})` },
  { id: 'VILLAGER', label: 'Dân Làng' },
  { id: 'WEREWOLF', label: 'Ma Sói' },
  { id: 'NEUTRAL', label: 'Phe Thứ 3' },
];

function encodeBase64UrlUtf8(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function formatWeight(weight: number): string {
  return weight > 0 ? `+${weight}` : `${weight}`;
}

function getNextPinState(current: RolePinState): RolePinState {
  if (current === 'POOL') return 'PIN';
  if (current === 'PIN') return 'BAN';
  return 'POOL';
}

function renderEventIcon(iconKey: GameEventMetadata['iconKey'], color: string): React.ReactNode {
  const props = { className: 'h-4 w-4 shrink-0', style: { color }, 'aria-hidden': true as const };
  switch (iconKey) {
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

function extractFactionCounts(
  setupSummary: SetupEvaluation,
  roleCounts: Partial<Record<Role, number>> | undefined
): { villager: number; wolf: number; thirdParty: number } {
  const nested = setupSummary.factionCounts;
  if (nested && typeof nested.VILLAGER === 'number') {
    return {
      villager: nested.VILLAGER,
      wolf: nested.WEREWOLF,
      thirdParty: nested.NEUTRAL,
    };
  }
  let villager = 0;
  let wolf = 0;
  let thirdParty = 0;
  for (const role of ALL_ROLES) {
    const count = roleCounts?.[role] ?? 0;
    if (count <= 0) continue;
    const faction: Faction = ROLE_INFO[role].faction;
    if (faction === 'WEREWOLF') wolf += count;
    else if (faction === 'NEUTRAL') thirdParty += count;
    else villager += count;
  }
  return { villager, wolf, thirdParty };
}

export const LobbyRoleSetup: React.FC<LobbyRoleSetupProps> = React.memo(
  function LobbyRoleSetup({
    settings,
    setupSummary,
    playerCount,
    isHost,
    onUpdateSettings,
    onApplyPreset,
    onRerollRoles,
    onAutoFillHybrid,
    onImportConfig,
  }) {
    const { isActionPending } = useGameApp();

    const [activeTab, setActiveTab] = useState<SetupTab>('ROLES');
    const [factionFilter, setFactionFilter] = useState<FactionFilter>('ALL');
    const [expandedRoleInfo, setExpandedRoleInfo] = useState<Role | null>(null);
    const [importInput, setImportInput] = useState('');
    const [copiedTarget, setCopiedTarget] = useState<'CODE' | 'JSON' | null>(null);
    const [importFeedback, setImportFeedback] = useState<string | null>(null);
    const [selectedPreset, setSelectedPreset] = useState<PresetId | null>(null);

    const isApplyingPreset = isActionPending('applyPreset');
    const isRerolling = isActionPending('rerollRoles');
    const isAutoFilling = isActionPending('autoFillHybrid');
    const isImporting = isActionPending('importConfig');

    const isHiddenForGuest = Boolean(settings.rules?.hideExactRoleList) && !isHost;
    const effectivePlayers = Math.max(playerCount, setupSummary.targetPlayers);

    const factionCounts = useMemo(
      () => extractFactionCounts(setupSummary, settings.roleCounts),
      [setupSummary, settings.roleCounts]
    );

    const selectedRoles = useMemo(
      () =>
        ALL_ROLES.map((role) => ({
          role,
          count: settings.roleCounts?.[role] ?? 0,
          info: ROLE_INFO[role],
        })).filter((entry) => entry.count > 0),
      [settings.roleCounts]
    );

    const filteredRoles = useMemo(() => {
      if (factionFilter === 'ALL') return ALL_ROLES;
      return ALL_ROLES.filter((role) => ROLE_INFO[role].faction === factionFilter);
    }, [factionFilter]);

    const pinStats = useMemo(() => {
      let pinned = 0;
      let banned = 0;
      for (const role of ALL_ROLES) {
        const state: RolePinState = settings.rolePins?.[role] ?? 'POOL';
        if (state === 'PIN') pinned += 1;
        if (state === 'BAN') banned += 1;
      }
      return { pinned, banned };
    }, [settings.rolePins]);

    const { exportJson, exportCode } = useMemo(() => {
      try {
        const normalizedPayload: RoomSettings = {
          setupMode: settings.setupMode,
          autoStyle: settings.autoStyle,
          roleCounts: settings.roleCounts,
          rolePins: settings.rolePins,
          rules: { ...DEFAULT_RULE_MODIFIERS, ...settings.rules },
          discussionTimeSec: Math.max(30, Math.min(300, Math.round(settings.discussionTimeSec))),
          nightActionTimeSec: Math.max(10, Math.min(90, Math.round(settings.nightActionTimeSec))),
          votingTimeSec: Math.max(15, Math.min(120, Math.round(settings.votingTimeSec))),
          revealRoleOnDeath: Boolean(settings.revealRoleOnDeath),
          tieVoteBehavior: settings.tieVoteBehavior ?? DEFAULT_SETTINGS.tieVoteBehavior,
          eventFrequency: settings.eventFrequency ?? DEFAULT_SETTINGS.eventFrequency,
        };
        return {
          exportJson: JSON.stringify(normalizedPayload, null, 2),
          exportCode: `MS3D-${encodeBase64UrlUtf8(JSON.stringify(normalizedPayload))}`,
        };
      } catch {
        return { exportJson: '{}', exportCode: 'MS3D-' };
      }
    }, [settings]);

    const clampedWeight = Math.max(-10, Math.min(10, setupSummary.totalWeight));
    const markerPercent = ((clampedWeight + 10) / 20) * 100;
    const slotsMatched = setupSummary.totalSlots === setupSummary.targetPlayers;

    const balanceBadge =
      setupSummary.totalWeight < -2
        ? { label: 'Lợi thế Sói', variant: 'vermilion' as const }
        : setupSummary.totalWeight > 2
          ? { label: 'Lợi thế Dân', variant: 'jade' as const }
          : { label: 'Cân bằng', variant: 'gold' as const };

    const setupTabs = useMemo<ReadonlyArray<GameTabItem<SetupTab>>>(
      () => [
        {
          id: 'ROLES',
          label: 'Vai trò',
          icon: <Sliders className="hidden min-[390px]:block h-3.5 w-3.5" />,
          badge: `${setupSummary.totalSlots}/${setupSummary.targetPlayers}`,
        },
        {
          id: 'EVENTS',
          label: 'Sự kiện',
          icon: <Zap className="hidden min-[390px]:block h-3.5 w-3.5" />,
          badge: ALL_GAME_EVENTS.length,
        },
        {
          id: 'CONFIG',
          label: 'Lưu / Nạp',
          icon: <Download className="hidden min-[390px]:block h-3.5 w-3.5" />,
        },
      ],
      [setupSummary.targetPlayers, setupSummary.totalSlots]
    );

    const copyTimerRef = useRef<number | null>(null);
    const importFeedbackTimerRef = useRef<number | null>(null);

    useEffect(() => {
      return () => {
        if (copyTimerRef.current !== null) {
          window.clearTimeout(copyTimerRef.current);
        }
        if (importFeedbackTimerRef.current !== null) {
          window.clearTimeout(importFeedbackTimerRef.current);
        }
      };
    }, []);

    const handleCopy = async (text: string, target: 'CODE' | 'JSON') => {
      try {
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(text);
        } else {
          const textarea = document.createElement('textarea');
          textarea.value = text;
          textarea.style.position = 'fixed';
          textarea.style.opacity = '0';
          document.body.appendChild(textarea);
          textarea.select();
          document.execCommand('copy');
          document.body.removeChild(textarea);
        }
        setCopiedTarget(target);
        if (copyTimerRef.current !== null) {
          window.clearTimeout(copyTimerRef.current);
        }
        copyTimerRef.current = window.setTimeout(() => {
          copyTimerRef.current = null;
          setCopiedTarget((p) => (p === target ? null : p));
        }, 1800);
      } catch {
        setCopiedTarget(null);
      }
    };

    const handleCyclePin = (role: Role) => {
      if (!isHost) return;
      const current: RolePinState = settings.rolePins?.[role] ?? 'POOL';
      onUpdateSettings({
        rolePins: { ...settings.rolePins, [role]: getNextPinState(current) },
      });
    };

    const handleAdjustManualCount = (role: Role, delta: number) => {
      if (!isHost) return;
      const maxCount = ROLE_INFO[role]?.maxCount ?? 1;
      const current = settings.roleCounts?.[role] ?? 0;
      const next = Math.max(0, Math.min(maxCount, current + delta));
      if (next === current) return;
      setSelectedPreset(null);
      onUpdateSettings({ roleCounts: { ...settings.roleCounts, [role]: next } });
    };

    const handleImportSubmit = () => {
      if (!isHost || isImporting) return;
      const trimmed = importInput.trim();
      if (!trimmed) {
        setImportFeedback('Dán mã MS3D-... hoặc JSON.');
        return;
      }
      onImportConfig(trimmed);
      setImportFeedback('Đã gửi yêu cầu nạp.');
      if (importFeedbackTimerRef.current !== null) {
        window.clearTimeout(importFeedbackTimerRef.current);
      }
      importFeedbackTimerRef.current = window.setTimeout(() => {
        importFeedbackTimerRef.current = null;
        setImportFeedback(null);
      }, 2500);
    };

    const eventsEnabled = Boolean(settings.rules?.eventsEnabled ?? true);
    const currentEventFreq = settings.eventFrequency ?? 'NORMAL';

    return (
      <GamePanel
        variant="elevated"
        header="Vai trò & Cân bằng"
        headerRight={
          !isHost && (
            <GameBadge variant="neutral" size="xs" icon={<Lock className="h-3 w-3" />}>
              Chỉ xem
            </GameBadge>
          )
        }
      >
        <div className="space-y-3 min-w-0 overflow-x-hidden">
          <GameTabs
            tabs={setupTabs}
            activeTab={activeTab}
            onChange={setActiveTab}
            size="sm"
            fullWidth
            ariaLabel="Cấu hình vai trò"
            className="[&_[role=tab]]:min-h-[40px] [&_[role=tab]]:min-w-0 [&_[role=tab]]:px-2 sm:[&_[role=tab]]:px-3 [&_[role=tab]]:text-xs"
          />

          {activeTab === 'ROLES' && (
            <div className="space-y-3 animate-ui-pop-in min-w-0">
              {/* Balance Meter & 3-Faction Breakdown */}
              <div className="rounded-[9px] border-2 border-[#CFC0A6] dark:border-[#3F3528] bg-[#F7F0E0] dark:bg-[#15120E] p-2.5 sm:p-3 space-y-2.5 min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <GameBadge variant={balanceBadge.variant} size="sm">
                      {balanceBadge.label}
                    </GameBadge>
                    <span className="font-mono-code text-sm font-extrabold tabular-nums">
                      {formatWeight(setupSummary.totalWeight)}
                    </span>
                  </div>
                  <GameBadge
                    variant={slotsMatched ? 'jade' : 'gold'}
                    size="sm"
                    icon={slotsMatched ? <Check className="h-3 w-3" /> : undefined}
                    className="font-mono-code tabular-nums"
                  >
                    {setupSummary.totalSlots}/{setupSummary.targetPlayers} vai
                  </GameBadge>
                </div>

                {/* Stepped Balance Bar */}
                <div>
                  <div className="relative h-3 w-full overflow-hidden rounded-[5px] border-2 border-[#241C14] dark:border-[#5A4A35] bg-[#EDE1C9] dark:bg-[#13100D]">
                    <div
                      className="absolute inset-y-0 bg-[#1F8260]/20"
                      style={{ left: '40%', width: '20%' }}
                    />
                    {clampedWeight < 0 && (
                      <div
                        className="absolute inset-y-0 bg-[#C93B2B]"
                        style={{ left: `${markerPercent}%`, width: `${50 - markerPercent}%` }}
                      />
                    )}
                    {clampedWeight > 0 && (
                      <div
                        className="absolute inset-y-0 bg-[#1F8260]"
                        style={{ left: '50%', width: `${markerPercent - 50}%` }}
                      />
                    )}
                    <div className="absolute inset-y-0 left-1/2 w-[2px] -translate-x-1/2 bg-[#241C14] dark:bg-[#F4EDE0]" />
                    <span
                      style={{ left: `calc(${markerPercent}% - 6px)` }}
                      className="absolute top-1/2 h-3 w-3 -translate-y-1/2 rotate-45 border-2 border-[#241C14] bg-[#FCE8A6]"
                    />
                  </div>
                  <div className="mt-1 flex justify-between font-mono-code text-[10px] font-bold">
                    <span className="text-[#8F2318] dark:text-[#F87171]">-10 Sói</span>
                    <span className="text-[#8F5E08] dark:text-[#F3CA68]">0 Cân bằng</span>
                    <span className="text-[#145940] dark:text-[#4ED1A0]">+10 Dân</span>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
                  <div className="min-w-0 rounded-[8px] border-2 border-[#1F8260] bg-[#DDF5E9] dark:bg-[#13251F] px-1.5 sm:px-2.5 py-1.5 text-center">
                    <div className="truncate text-[11px] font-bold text-[#145940] dark:text-[#4ED1A0]">
                      Dân Làng
                    </div>
                    <div className="font-mono-code text-base font-extrabold tabular-nums text-[#145940] dark:text-[#6EE7B7]">
                      {factionCounts.villager}
                    </div>
                  </div>
                  <div className="min-w-0 rounded-[8px] border-2 border-[#C93B2B] bg-[#FDE4DE] dark:bg-[#2A1716] px-1.5 sm:px-2.5 py-1.5 text-center">
                    <div className="truncate text-[11px] font-bold text-[#8F2318] dark:text-[#F87171]">
                      Ma Sói
                    </div>
                    <div className="font-mono-code text-base font-extrabold tabular-nums text-[#8F2318] dark:text-[#FCA5A5]">
                      {factionCounts.wolf}
                    </div>
                  </div>
                  <div className="min-w-0 rounded-[8px] border-2 border-[#D4A548] bg-[#FFF5D6] dark:bg-[#282114] px-1.5 sm:px-2.5 py-1.5 text-center">
                    <div className="truncate text-[11px] font-bold text-[#8F5E08] dark:text-[#F3CA68]">
                      Phe Thứ 3
                    </div>
                    <div className="font-mono-code text-base font-extrabold tabular-nums text-[#8F5E08] dark:text-[#F7DA7E]">
                      {factionCounts.thirdParty}
                    </div>
                    {typeof setupSummary.neutralThreatTotal === 'number' &&
                      typeof setupSummary.neutralThreatBudget === 'number' && (
                        <div className="mt-0.5 text-[10px] font-mono-code font-bold text-[#8F5E08]/90 dark:text-[#F3CA68]/90">
                          Đe dọa: {setupSummary.neutralThreatTotal}/{setupSummary.neutralThreatBudget}
                        </div>
                      )}
                  </div>
                </div>

                {setupSummary.streakAdjustmentApplied && (
                  <div className="rounded-[8px] border-2 border-[#D4A548] bg-[#FFF5D6] dark:bg-[#282114] px-3 py-1.5 text-[11px] font-bold text-[#8F5E08] dark:text-[#F7DA7E]">
                    ⚖️ {setupSummary.streakAdjustmentApplied}
                  </div>
                )}

                {setupSummary.warnings.length > 0 && (
                  <div className="rounded-[8px] border-2 border-[#C93B2B] bg-[#FDE4DE] dark:bg-[#2A1716] px-3 py-2 text-xs font-bold text-[#8F2318] dark:text-[#FCA5A5]">
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                      <ul className="space-y-0.5">
                        {setupSummary.warnings.map((w, i) => (
                          <li key={`${i}-${w}`}>{w}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}
              </div>

              {isHiddenForGuest ? (
                <div className="flex items-center justify-center gap-2 rounded-[9px] border-2 border-[#CFC0A6] dark:border-[#3F3528] bg-[#F7F0E0] dark:bg-[#15120E] p-5 text-xs font-bold">
                  <Lock className="h-4 w-4" aria-hidden="true" />
                  <span>Chủ phòng đang ẩn danh sách vai trò chi tiết</span>
                </div>
              ) : (
                <>
                  {/* Mode Switcher */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 min-w-0">
                    {MODE_OPTIONS.map((mode) => (
                      <GameButton
                        key={mode.id}
                        variant={settings.setupMode === mode.id ? 'gold' : 'lacquer'}
                        size="sm"
                        disabled={!isHost}
                        onClick={() => isHost && onUpdateSettings({ setupMode: mode.id })}
                        icon={
                          mode.id === 'AUTO' ? (
                            <Sparkles className="hidden min-[380px]:block h-3.5 w-3.5" />
                          ) : mode.id === 'HYBRID' ? (
                            <Pin className="hidden min-[380px]:block h-3.5 w-3.5" />
                          ) : mode.id === 'FATE_DRAFT' ? (
                            <Flame className="hidden min-[380px]:block h-3.5 w-3.5" />
                          ) : (
                            <Sliders className="hidden min-[380px]:block h-3.5 w-3.5" />
                          )
                        }
                        className="min-h-[42px] min-w-0 px-1.5 sm:px-3 text-xs gap-1 sm:gap-1.5"
                      >
                        {mode.label}
                      </GameButton>
                    ))}
                  </div>

                  {/* FATE_DRAFT MODE */}
                  {settings.setupMode === 'FATE_DRAFT' && (
                    <div className="rounded-[9px] border-2 border-[#D4A548] bg-[#FFF5D6] dark:bg-[#282114] p-3.5 space-y-2 text-xs">
                      <div className="flex items-center gap-2 font-display font-extrabold text-[#8F5E08] dark:text-[#F7DA7E]">
                        <Flame className="h-4 w-4 shrink-0" />
                        <span>Khế Ước Định Mệnh (Chọn Bài Luân Phiên)</span>
                      </div>
                      <p className="text-[#584836] dark:text-[#D5C9B5] leading-relaxed">
                        Mỗi người nhận một <strong>số thứ tự bí mật (#1 → #{effectivePlayers})</strong>. Đến lượt mình, bạn được chọn <strong>1 trong 3 lá bài</strong> từ bộ bài cân bằng (công khai số thứ tự chọn vai gì), hoặc bấm <strong>Ngẫu Nhiên (Ẩn Vai)</strong> để nhận vai bí mật — ẩn hoàn toàn khỏi bảng Bộ Bài Trận Đấu (chỉ Tiên Tri soi ra được).
                      </p>
                    </div>
                  )}

                  {/* AUTO MODE */}
                  {settings.setupMode === 'AUTO' && (
                    <div className="grid grid-cols-1 gap-3 lg:grid-cols-12 min-w-0">
                      <div className="space-y-2.5 lg:col-span-6 min-w-0">
                        <div className="grid grid-cols-3 gap-1.5 min-w-0">
                          {AUTO_STYLE_OPTIONS.map((style) => (
                            <GameButton
                              key={style.id}
                              variant={settings.autoStyle === style.id ? 'gold' : 'lacquer'}
                              size="sm"
                              disabled={!isHost}
                              title={style.hint}
                              onClick={() => {
                                if (!isHost) return;
                                setSelectedPreset(null);
                                onUpdateSettings({ autoStyle: style.id });
                              }}
                              className="min-h-[42px] min-w-0 px-1.5 sm:px-2.5 text-xs"
                            >
                              {style.label}
                            </GameButton>
                          ))}
                        </div>

                        <div className="grid grid-cols-1 min-[420px]:grid-cols-3 gap-1.5 min-w-0">
                          {PRESET_OPTIONS.map((preset) => (
                            <GameButton
                              key={preset.id}
                              variant={selectedPreset === preset.id ? 'jade' : 'lacquer'}
                              size="sm"
                              fullWidth
                              disabled={!isHost || isApplyingPreset}
                              title={preset.subtitle}
                              onClick={() => {
                                if (!isHost || isApplyingPreset) return;
                                setSelectedPreset(preset.id);
                                onApplyPreset(preset.id);
                              }}
                              className="min-h-[42px] min-w-0 px-2.5 text-xs"
                            >
                              {preset.label}
                            </GameButton>
                          ))}
                        </div>

                        <GameButton
                          variant="lacquer"
                          size="sm"
                          fullWidth
                          loading={isRerolling}
                          disabled={!isHost || isRerolling}
                          onClick={onRerollRoles}
                          icon={<RefreshCw className="h-3.5 w-3.5" />}
                          className="min-h-[42px]"
                        >
                          Đổi bộ bài
                        </GameButton>
                      </div>

                      <div className="rounded-[9px] border-2 border-[#CFC0A6] dark:border-[#3F3528] bg-[#F7F0E0] dark:bg-[#15120E] p-3 lg:col-span-6 min-w-0">
                        <div className="mb-2 flex items-center justify-between gap-2">
                          <span className="font-display text-xs font-extrabold uppercase tracking-wider text-[#584836] dark:text-[#C6B9A4]">
                            Bộ bài hiện tại
                          </span>
                          <GameBadge variant="neutral" size="xs" className="font-mono-code">
                            {selectedRoles.length} loại
                          </GameBadge>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {selectedRoles.map(({ role, count, info }) => (
                            <div
                              key={role}
                              title={info.description}
                              className="inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-[7px] border-2 border-[#241C14] dark:border-[#5A4A35] bg-[#FFFCF5] dark:bg-[#1E1914] px-2.5 py-1.5 text-xs font-bold shadow-paper-badge"
                            >
                              <span style={{ color: info.color }} className="shrink-0">
                                {renderRoleIconByKey(info.iconKey, 'h-3.5 w-3.5')}
                              </span>
                              <span className="truncate">{info.name}</span>
                              <span className="font-mono-code font-extrabold text-[#8F5E08] dark:text-[#F3CA68] shrink-0">
                                ×{count}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Faction Filter for HYBRID & MANUAL */}
                  {(settings.setupMode === 'HYBRID' || settings.setupMode === 'MANUAL') && (
                    <div className="flex flex-wrap gap-1.5">
                      {FACTION_FILTER_OPTIONS.map((opt) => (
                        <GameButton
                          key={opt.id}
                          variant={factionFilter === opt.id ? 'gold' : 'lacquer'}
                          size="xs"
                          onClick={() => setFactionFilter(opt.id)}
                          className="min-h-[40px] sm:min-h-[34px] px-3"
                        >
                          {opt.label}
                        </GameButton>
                      ))}
                    </div>
                  )}

                  {/* HYBRID MODE */}
                  {settings.setupMode === 'HYBRID' && (
                    <div className="space-y-2.5 min-w-0">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <GameButton
                          variant="gold"
                          size="sm"
                          loading={isAutoFilling}
                          disabled={!isHost || isAutoFilling}
                          onClick={onAutoFillHybrid}
                          icon={<Sparkles className="h-3.5 w-3.5" />}
                          className="min-h-[42px]"
                        >
                          Tự điền & Cân bằng
                        </GameButton>
                        <div className="flex items-center gap-1.5">
                          <GameBadge variant="jade" size="xs" className="font-mono-code">
                            Ghim: {pinStats.pinned}
                          </GameBadge>
                          <GameBadge variant="vermilion" size="xs" className="font-mono-code">
                            Cấm: {pinStats.banned}
                          </GameBadge>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-2 pr-0.5 md:max-h-[380px] md:overflow-y-auto md:overscroll-contain custom-scrollbar md:grid-cols-2">
                        {filteredRoles.map((role) => {
                          const info = ROLE_INFO[role];
                          const count = settings.roleCounts?.[role] ?? 0;
                          const pinState: RolePinState = settings.rolePins?.[role] ?? 'POOL';
                          const showInfo = expandedRoleInfo === role;
                          return (
                            <div
                              key={role}
                              className={`min-w-0 rounded-[9px] border-2 px-3 py-2.5 shadow-paper-xs ${
                                pinState === 'PIN'
                                  ? 'border-[#1F8260] bg-[#DDF5E9] dark:bg-[#13251F]'
                                  : pinState === 'BAN'
                                    ? 'border-[#C93B2B] bg-[#FDE4DE] dark:bg-[#2A1716] opacity-85'
                                    : 'border-[#241C14] dark:border-[#5A4A35] bg-[#FFFCF5] dark:bg-[#1E1914]'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2 min-w-0">
                                <div className="min-w-0 flex-1 space-y-1">
                                  <div className="flex min-w-0 items-center gap-1.5">
                                    <span style={{ color: info.color }} className="shrink-0">
                                      {renderRoleIconByKey(info.iconKey, 'h-4 w-4')}
                                    </span>
                                    <span className="font-display text-xs font-extrabold leading-snug sm:text-sm break-words">
                                      {info.name}
                                    </span>
                                  </div>
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <GameBadge
                                      variant={info.weight > 0 ? 'jade' : info.weight < 0 ? 'vermilion' : 'neutral'}
                                      size="xs"
                                      className="font-mono-code"
                                    >
                                      {formatWeight(info.weight)}
                                    </GameBadge>
                                    <GameButton
                                      variant="ghost"
                                      size="xs"
                                      onClick={() => setExpandedRoleInfo(showInfo ? null : role)}
                                      aria-label={`Thông tin ${info.name}`}
                                      aria-expanded={showInfo}
                                      className="min-h-[32px] px-2 text-[11px]"
                                    >
                                      <Info className="h-3.5 w-3.5" />
                                    </GameButton>
                                  </div>
                                </div>
                                <div className="flex shrink-0 items-center gap-2">
                                  <span className="font-mono-code text-xs font-extrabold tabular-nums">
                                    ×{count}
                                  </span>
                                  <GameButton
                                    variant={
                                      pinState === 'PIN'
                                        ? 'jade'
                                        : pinState === 'BAN'
                                          ? 'vermilion'
                                          : 'lacquer'
                                    }
                                    size="xs"
                                    disabled={!isHost}
                                    onClick={() => handleCyclePin(role)}
                                    icon={
                                      pinState === 'PIN' ? (
                                        <Pin className="h-3.5 w-3.5" />
                                      ) : pinState === 'BAN' ? (
                                        <Ban className="h-3.5 w-3.5" />
                                      ) : undefined
                                    }
                                    className="min-h-[40px] px-3"
                                  >
                                    {pinState === 'PIN'
                                      ? 'Ghim'
                                      : pinState === 'BAN'
                                        ? 'Cấm'
                                        : 'Tự do'}
                                  </GameButton>
                                </div>
                              </div>
                              {showInfo && (
                                <p className="mt-2 border-t border-[#CFC0A6] dark:border-[#3F3528] pt-1.5 text-xs text-[#584836] dark:text-[#C6B9A4] leading-relaxed">
                                  {info.description}
                                </p>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* MANUAL MODE */}
                  {settings.setupMode === 'MANUAL' && (
                    <div className="grid grid-cols-1 gap-2 pr-0.5 md:max-h-[380px] md:overflow-y-auto md:overscroll-contain custom-scrollbar md:grid-cols-2">
                      {filteredRoles.map((role) => {
                        const info = ROLE_INFO[role];
                        const count = settings.roleCounts?.[role] ?? 0;
                        const maxCount = info.maxCount ?? 1;
                        const minRec = info.minRecommendedPlayers ?? 4;
                        const belowRec = effectivePlayers < minRec;
                        const showInfo = expandedRoleInfo === role;

                        return (
                          <div
                            key={role}
                            className={`min-w-0 rounded-[9px] border-2 px-3 py-2.5 shadow-paper-xs ${
                              count > 0
                                ? 'border-[#D4A548] bg-[#FFF5D6] dark:bg-[#282114]'
                                : 'border-[#241C14] dark:border-[#5A4A35] bg-[#FFFCF5] dark:bg-[#1E1914]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 min-w-0">
                              <div className="min-w-0 flex-1 space-y-1">
                                <div className="flex min-w-0 items-center gap-1.5">
                                  <span style={{ color: info.color }} className="shrink-0">
                                    {renderRoleIconByKey(info.iconKey, 'h-4 w-4')}
                                  </span>
                                  <span className="font-display text-xs font-extrabold leading-snug sm:text-sm break-words">
                                    {info.name}
                                  </span>
                                </div>
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <GameBadge
                                    variant={belowRec && count > 0 ? 'gold' : 'neutral'}
                                    size="xs"
                                    className="font-mono-code"
                                  >
                                    {minRec}+N
                                  </GameBadge>
                                  <GameButton
                                    variant="ghost"
                                    size="xs"
                                    onClick={() => setExpandedRoleInfo(showInfo ? null : role)}
                                    aria-label={`Thông tin ${info.name}`}
                                    aria-expanded={showInfo}
                                    className="min-h-[32px] px-2 text-[11px]"
                                  >
                                    <Info className="h-3.5 w-3.5" />
                                  </GameButton>
                                </div>
                              </div>

                              <div className="flex shrink-0 items-center gap-1.5">
                                <GameButton
                                  variant="lacquer"
                                  size="xs"
                                  disabled={!isHost || count <= 0}
                                  onClick={() => handleAdjustManualCount(role, -1)}
                                  aria-label={`Giảm ${info.name}`}
                                  className="h-10 w-10 px-0 shrink-0"
                                >
                                  <Minus className="h-4 w-4" />
                                </GameButton>
                                <span className="min-w-[24px] text-center font-mono-code text-sm font-extrabold tabular-nums">
                                  {count}
                                </span>
                                <GameButton
                                  variant="jade"
                                  size="xs"
                                  disabled={!isHost || count >= maxCount}
                                  onClick={() => handleAdjustManualCount(role, 1)}
                                  aria-label={`Tăng ${info.name}`}
                                  className="h-10 w-10 px-0 shrink-0"
                                >
                                  <Plus className="h-4 w-4" />
                                </GameButton>
                              </div>
                            </div>
                            {showInfo && (
                              <p className="mt-2 border-t border-[#CFC0A6] dark:border-[#3F3528] pt-1.5 text-xs text-[#584836] dark:text-[#C6B9A4] leading-relaxed">
                                {info.description}
                              </p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {activeTab === 'EVENTS' && (
            <div className="space-y-3 animate-ui-pop-in min-w-0">
              <div className="space-y-2 rounded-[9px] border-2 border-[#CFC0A6] dark:border-[#3F3528] bg-[#F7F0E0] dark:bg-[#15120E] p-2.5 sm:px-3 sm:py-2.5 min-w-0">
                <div className="flex items-center justify-between gap-2 min-w-0">
                  <span className="text-xs font-extrabold sm:text-sm">
                    Sự kiện ngẫu nhiên
                  </span>
                  <ToggleSwitch
                    checked={eventsEnabled}
                    disabled={!isHost}
                    ariaLabel="Sự kiện ngẫu nhiên"
                    onChange={() =>
                      isHost &&
                      onUpdateSettings({
                        rules: { ...settings.rules, eventsEnabled: !eventsEnabled },
                      })
                    }
                  />
                </div>
                <div className="grid grid-cols-1 min-[420px]:grid-cols-3 gap-1.5 min-w-0">
                  {EVENT_FREQUENCY_OPTIONS.map((opt) => (
                    <GameButton
                      key={opt.value}
                      variant={currentEventFreq === opt.value ? 'gold' : 'lacquer'}
                      size="xs"
                      fullWidth
                      disabled={!isHost || !eventsEnabled}
                      title={opt.description}
                      onClick={() =>
                        isHost && onUpdateSettings({ eventFrequency: opt.value as EventFrequency })
                      }
                      className="min-h-[40px] sm:min-h-[34px] min-w-0 px-2"
                    >
                      {opt.label}
                    </GameButton>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2 pr-0.5 md:max-h-[360px] md:overflow-y-auto md:overscroll-contain custom-scrollbar md:grid-cols-2">
                {ALL_GAME_EVENTS.map((eventId) => {
                  const ev = GAME_EVENTS[eventId];
                  return (
                    <div
                      key={eventId}
                      className="min-w-0 rounded-[9px] border-2 border-[#241C14] dark:border-[#5A4A35] bg-[#FFFCF5] dark:bg-[#1E1914] p-2.5 shadow-paper-xs"
                    >
                      <div className="flex items-center justify-between gap-2 min-w-0">
                        <div className="flex items-center gap-1.5 min-w-0">
                          {renderEventIcon(ev.iconKey, ev.color)}
                          <span className="truncate font-display text-xs font-extrabold">
                            {ev.title}
                          </span>
                        </div>
                        <GameBadge
                          variant={ev.phaseType === 'NIGHT' ? 'vermilion' : 'gold'}
                          size="xs"
                          className="shrink-0"
                        >
                          {ev.phaseType === 'NIGHT' ? 'Đêm' : 'Ngày'}
                        </GameBadge>
                      </div>
                      <p className="mt-1 text-[11px] text-[#584836] dark:text-[#C6B9A4] leading-snug">
                        {ev.description}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'CONFIG' && (
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 animate-ui-pop-in min-w-0">
              <div className="min-w-0 rounded-[9px] border-2 border-[#CFC0A6] dark:border-[#3F3528] bg-[#F7F0E0] dark:bg-[#15120E] p-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-display text-xs font-extrabold uppercase tracking-wider">
                    Xuất cấu hình
                  </span>
                  {!isHiddenForGuest && (
                    <div className="flex gap-1.5">
                      <GameButton
                        variant="lacquer"
                        size="xs"
                        onClick={() => void handleCopy(exportCode, 'CODE')}
                        icon={copiedTarget === 'CODE' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                        className="min-h-[38px] px-2.5"
                      >
                        {copiedTarget === 'CODE' ? 'Đã chép' : 'MS3D'}
                      </GameButton>
                      <GameButton
                        variant="lacquer"
                        size="xs"
                        onClick={() => void handleCopy(exportJson, 'JSON')}
                        icon={copiedTarget === 'JSON' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                        className="min-h-[38px] px-2.5"
                      >
                        {copiedTarget === 'JSON' ? 'Đã chép' : 'JSON'}
                      </GameButton>
                    </div>
                  )}
                </div>

                {isHiddenForGuest ? (
                  <div className="flex items-center gap-2 text-xs font-bold text-[#584836] dark:text-[#C6B9A4]">
                    <Lock className="h-4 w-4 shrink-0" />
                    <span>Đã ẩn bởi chủ phòng</span>
                  </div>
                ) : (
                  <>
                    <GameInput
                      readOnly
                      aria-label="Mã chia sẻ MS3D"
                      value={exportCode}
                      className="font-mono-code text-xs"
                    />
                    <textarea
                      readOnly
                      aria-label="Cấu hình JSON"
                      rows={4}
                      value={exportJson}
                      className="w-full resize-none rounded-[8px] border-2 border-[#241C14] dark:border-[#5A4A35] bg-[#FFFCF5] dark:bg-[#15120E] p-2 font-mono-code text-xs custom-scrollbar"
                    />
                  </>
                )}
              </div>

              <div className="min-w-0 rounded-[9px] border-2 border-[#CFC0A6] dark:border-[#3F3528] bg-[#F7F0E0] dark:bg-[#15120E] p-3 flex flex-col justify-between gap-2.5">
                <div className="space-y-2 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-xs font-extrabold uppercase tracking-wider">
                      Nạp cấu hình
                    </span>
                    {!isHost && (
                      <GameBadge variant="neutral" size="xs" icon={<Lock className="h-3 w-3" />}>
                        Chủ phòng
                      </GameBadge>
                    )}
                  </div>
                  <textarea
                    rows={5}
                    disabled={!isHost}
                    aria-label="Nhập mã MS3D hoặc JSON"
                    value={importInput}
                    onChange={(e) => setImportInput(e.target.value)}
                    placeholder="Dán mã MS3D-... hoặc JSON..."
                    className="w-full resize-none rounded-[8px] border-2 border-[#241C14] dark:border-[#5A4A35] bg-[#FFFCF5] dark:bg-[#15120E] p-2 font-mono-code text-xs custom-scrollbar disabled:opacity-50"
                  />
                  {importFeedback && (
                    <p className="text-xs font-bold text-[#8F5E08] dark:text-[#F3CA68]">
                      {importFeedback}
                    </p>
                  )}
                </div>

                <GameButton
                  variant="gold"
                  size="sm"
                  fullWidth
                  loading={isImporting}
                  disabled={!isHost || !importInput.trim() || isImporting}
                  onClick={handleImportSubmit}
                  icon={<Upload className="h-4 w-4" />}
                  className="min-h-[42px]"
                >
                  Nạp cấu hình
                </GameButton>
              </div>
            </div>
          )}
        </div>
      </GamePanel>
    );
  }
);

export default LobbyRoleSetup;
