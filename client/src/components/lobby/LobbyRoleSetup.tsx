import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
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
  MysticBadge,
  MysticButton,
  MysticCard,
  MysticFoilCard,
  MysticTabBar,
  type MysticTabItem,
  useMysticApp,
} from '../ui/MysticPrimitives';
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
];

const AUTO_STYLE_OPTIONS: Array<{ id: AutoStyle; label: string; hint: string }> = [
  { id: 'BASIC', label: 'Cơ bản', hint: 'Cân bằng, dễ chơi' },
  { id: 'TACTICAL', label: 'Chiến thuật', hint: 'Nhiều thông tin' },
  { id: 'CHAOS', label: 'Hỗn loạn', hint: 'Đột biến, phe thứ 3' },
];

const PRESET_OPTIONS: Array<{ id: PresetId; label: string; subtitle: string }> = [
  { id: 'BASIC_6', label: 'Cơ bản 6N', subtitle: 'Kinh điển' },
  { id: 'ADVANCED_9', label: 'Nâng cao 9N', subtitle: 'Chiến thuật' },
  { id: 'CHAOS_12', label: 'Hỗn loạn 12+N', subtitle: 'Đột biến' },
];

const FACTION_FILTER_OPTIONS: Array<{ id: FactionFilter; label: string }> = [
  { id: 'ALL', label: 'Tất cả (23)' },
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
  if (weight > 0) return `+${weight}`;
  return `${weight}`;
}

function getWeightBadgeClass(weight: number): string {
  if (weight > 0) return 'border-emerald-500/35 bg-emerald-500/15 text-emerald-200';
  if (weight < 0) return 'border-rose-500/35 bg-rose-500/15 text-rose-200';
  return 'border-violet-500/30 bg-violet-950/60 text-[#cbd5e1]';
}

function getNextPinState(current: RolePinState): RolePinState {
  if (current === 'POOL') return 'PIN';
  if (current === 'PIN') return 'BAN';
  return 'POOL';
}

function renderEventIcon(
  iconKey: GameEventMetadata['iconKey'],
  color: string
): React.ReactNode {
  const props = {
    className: 'h-4 w-4 shrink-0',
    style: { color },
    'aria-hidden': true as const,
  };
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
    const { isActionPending } = useMysticApp();
    const reducedMotion = useReducedMotion();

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

    const selectedRoles = useMemo(() => {
      return ALL_ROLES.map((role) => ({
        role,
        count: settings.roleCounts?.[role] ?? 0,
        info: ROLE_INFO[role],
      })).filter((entry) => entry.count > 0);
    }, [settings.roleCounts]);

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
          rules: {
            ...DEFAULT_RULE_MODIFIERS,
            ...settings.rules,
          },
          discussionTimeSec: Math.max(
            30,
            Math.min(300, Math.round(settings.discussionTimeSec))
          ),
          nightActionTimeSec: Math.max(
            10,
            Math.min(90, Math.round(settings.nightActionTimeSec))
          ),
          votingTimeSec: Math.max(
            15,
            Math.min(120, Math.round(settings.votingTimeSec))
          ),
          revealRoleOnDeath: Boolean(settings.revealRoleOnDeath),
          tieVoteBehavior:
            settings.tieVoteBehavior ?? DEFAULT_SETTINGS.tieVoteBehavior,
          eventFrequency:
            settings.eventFrequency ?? DEFAULT_SETTINGS.eventFrequency,
        };
        const json = JSON.stringify(normalizedPayload, null, 2);
        const compactJson = JSON.stringify(normalizedPayload);
        return {
          exportJson: json,
          exportCode: `MS3D-${encodeBase64UrlUtf8(compactJson)}`,
        };
      } catch {
        return {
          exportJson: '{}',
          exportCode: 'MS3D-',
        };
      }
    }, [settings]);

    const clampedWeight = Math.max(-10, Math.min(10, setupSummary.totalWeight));
    const markerPercent = ((clampedWeight + 10) / 20) * 100;

    const balanceMeta = useMemo(() => {
      if (setupSummary.totalWeight < -2) {
        return {
          label: 'Lợi thế phe Sói',
          badgeVariant: 'crimson' as const,
          barClass: 'from-rose-600 to-rose-400',
          markerClass: 'border-rose-300 bg-rose-500 shadow-rose-500/50',
          textClass: 'text-rose-300',
        };
      }
      if (setupSummary.totalWeight > 2) {
        return {
          label: 'Lợi thế phe Dân',
          badgeVariant: 'emerald' as const,
          barClass: 'from-emerald-400 to-emerald-600',
          markerClass: 'border-emerald-200 bg-emerald-500 shadow-emerald-500/50',
          textClass: 'text-emerald-300',
        };
      }
      return {
        label: 'Cân bằng',
        badgeVariant: 'gold' as const,
        barClass: 'from-amber-500 to-amber-400',
        markerClass: 'border-amber-200 bg-amber-500 shadow-amber-500/50',
        textClass: 'text-amber-300',
      };
    }, [setupSummary.totalWeight]);

    const slotsMatched = setupSummary.totalSlots === setupSummary.targetPlayers;

    const setupTabs = useMemo<ReadonlyArray<MysticTabItem<SetupTab>>>(
      () => [
        {
          id: 'ROLES',
          label: 'Bộ Vai Trò',
          icon: <Sliders className="h-3.5 w-3.5" />,
          badge: `${setupSummary.totalSlots}/${setupSummary.targetPlayers}`,
        },
        {
          id: 'EVENTS',
          label: 'Sự Kiện',
          icon: <Zap className="h-3.5 w-3.5" />,
          badge: ALL_GAME_EVENTS.length,
        },
        {
          id: 'CONFIG',
          label: 'Lưu / Nạp',
          icon: <Download className="h-3.5 w-3.5" />,
        },
      ],
      [setupSummary.targetPlayers, setupSummary.totalSlots]
    );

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
        window.setTimeout(() => {
          setCopiedTarget((prev) => (prev === target ? null : prev));
        }, 1800);
      } catch {
        setCopiedTarget(null);
      }
    };

    const handleModeChange = (mode: SetupMode) => {
      if (!isHost || settings.setupMode === mode) return;
      onUpdateSettings({ setupMode: mode });
    };

    const handleStyleChange = (style: AutoStyle) => {
      if (!isHost) return;
      setSelectedPreset(null);
      onUpdateSettings({ autoStyle: style });
    };

    const handlePresetClick = (presetId: PresetId) => {
      if (!isHost || isApplyingPreset) return;
      setSelectedPreset(presetId);
      onApplyPreset(presetId);
    };

    const handleCyclePin = (role: Role) => {
      if (!isHost) return;
      const current: RolePinState = settings.rolePins?.[role] ?? 'POOL';
      const next = getNextPinState(current);
      onUpdateSettings({
        rolePins: {
          ...settings.rolePins,
          [role]: next,
        },
      });
    };

    const handleAdjustManualCount = (role: Role, delta: number) => {
      if (!isHost) return;
      const maxCount = ROLE_INFO[role]?.maxCount ?? 1;
      const current = settings.roleCounts?.[role] ?? 0;
      const next = Math.max(0, Math.min(maxCount, current + delta));
      if (next === current) return;
      setSelectedPreset(null);
      onUpdateSettings({
        roleCounts: {
          ...settings.roleCounts,
          [role]: next,
        },
      });
    };

    const handleToggleEvents = () => {
      if (!isHost) return;
      onUpdateSettings({
        rules: {
          ...settings.rules,
          eventsEnabled: !settings.rules?.eventsEnabled,
        },
      });
    };

    const handleEventFrequencyChange = (eventFrequency: EventFrequency) => {
      if (!isHost) return;
      onUpdateSettings({ eventFrequency });
    };

    const handleImportSubmit = () => {
      if (!isHost || isImporting) return;
      const trimmed = importInput.trim();
      if (!trimmed) {
        setImportFeedback('Vui lòng dán mã MS3D-... hoặc JSON trước khi nạp.');
        return;
      }
      onImportConfig(trimmed);
      setImportFeedback('Đã gửi yêu cầu nạp cấu hình.');
      window.setTimeout(() => setImportFeedback(null), 2500);
    };

    const eventsEnabled = Boolean(settings.rules?.eventsEnabled ?? true);
    const currentEventFreq = settings.eventFrequency ?? 'NORMAL';

    return (
      <MysticCard
        variant="elevated"
        glow="amethyst"
        padding="md"
        className="flex flex-col gap-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-violet-500/20 pb-3">
          <div className="min-w-0">
            <h2 className="font-mystic text-lg font-bold text-[#f1f5f9]">
              Tùy Chỉnh Vai Trò &amp; Cân Bằng
            </h2>
            <p className="text-xs text-[#94a3b8]">
              23 vai trò đặc biệt, chế độ Tự động / Ghim-Cấm / Thủ công &amp; 9 Sự kiện
            </p>
          </div>
          {!isHost && (
            <MysticBadge variant="slate" size="sm" icon={<Lock className="h-3 w-3" />}>
              Chỉ chủ phòng chỉnh sửa
            </MysticBadge>
          )}
        </div>

        <MysticTabBar
          tabs={setupTabs}
          activeTab={activeTab}
          onChange={setActiveTab}
          size="sm"
          fullWidth
          layoutId="lobby-role-setup-tabs"
          ariaLabel="Cấu hình vai trò, sự kiện và lưu nạp"
        />

        <AnimatePresence mode="wait">
          {/* TAB 1: ROLES */}
          {activeTab === 'ROLES' && (
            <motion.div
              key="role-setup-tab-roles"
              initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
              transition={{ duration: reducedMotion ? 0.01 : 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="flex flex-col gap-4"
            >
            {/* Real-time Team Balance Summary Card */}
            <div className="rounded-2xl border border-violet-500/25 bg-[#060711]/75 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <MysticBadge variant={balanceMeta.badgeVariant} size="sm" dot>
                    {balanceMeta.label}
                  </MysticBadge>
                  <span
                    className={`font-mono-code text-sm font-bold tabular-nums ${balanceMeta.textClass}`}
                  >
                    {formatWeight(setupSummary.totalWeight)}
                  </span>
                </div>

                <div className="flex items-center gap-2 text-xs">
                  <MysticBadge
                    variant={slotsMatched ? 'emerald' : 'gold'}
                    size="sm"
                    icon={slotsMatched ? <Check className="h-3 w-3" /> : undefined}
                    className="font-mono-code tabular-nums"
                  >
                    {setupSummary.totalSlots} / {setupSummary.targetPlayers} vai
                  </MysticBadge>
                  <span className="hidden text-[#94a3b8] sm:inline">
                    ({playerCount} trong phòng)
                  </span>
                </div>
              </div>

              {/* Balance Meter (-10 Wolf to +10 Villager) */}
              <div>
                <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-[#0c0e1d] ring-1 ring-violet-500/25">
                  <div
                    className="absolute inset-y-0 bg-emerald-500/15"
                    style={{ left: '40%', width: '20%' }}
                  />
                  {clampedWeight < 0 && (
                    <div
                      className={`absolute inset-y-0 bg-gradient-to-l ${balanceMeta.barClass} transition-all duration-300`}
                      style={{
                        left: `${markerPercent}%`,
                        width: `${50 - markerPercent}%`,
                      }}
                    />
                  )}
                  {clampedWeight > 0 && (
                    <div
                      className={`absolute inset-y-0 bg-gradient-to-r ${balanceMeta.barClass} transition-all duration-300`}
                      style={{
                        left: '50%',
                        width: `${markerPercent - 50}%`,
                      }}
                    />
                  )}
                  <div className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-violet-300/60" />
                  <div
                    className={`absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 shadow-md transition-all duration-300 ${balanceMeta.markerClass}`}
                    style={{ left: `${markerPercent}%` }}
                  />
                </div>
                <div className="mt-1.5 flex items-center justify-between text-[11px]">
                  <span className="font-mono-code text-rose-300">-10 Ma Sói</span>
                  <span className="font-mono-code text-amber-300">0 Cân bằng</span>
                  <span className="font-mono-code text-emerald-300">+10 Dân Làng</span>
                </div>
              </div>

              {/* Clear 3-Faction Breakdown */}
              <div className="grid grid-cols-3 gap-2 border-t border-violet-500/20 pt-3">
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-center">
                  <div className="text-[11px] font-semibold text-emerald-200">
                    Dân Làng
                  </div>
                  <div className="font-mono-code text-lg font-bold tabular-nums text-emerald-300">
                    {factionCounts.villager}
                  </div>
                </div>
                <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-center">
                  <div className="text-[11px] font-semibold text-rose-200">
                    Ma Sói
                  </div>
                  <div className="font-mono-code text-lg font-bold tabular-nums text-rose-300">
                    {factionCounts.wolf}
                  </div>
                </div>
                <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-center">
                  <div className="text-[11px] font-semibold text-amber-200">
                    Phe Thứ 3
                  </div>
                  <div className="font-mono-code text-lg font-bold tabular-nums text-amber-300">
                    {factionCounts.thirdParty}
                  </div>
                </div>
              </div>

              {/* Warnings */}
              {setupSummary.warnings.length > 0 && (
                <div className="rounded-xl border border-amber-500/35 bg-gradient-to-r from-amber-500/10 to-rose-500/10 p-3">
                  <div className="flex items-start gap-2">
                    <AlertTriangle
                      className="mt-0.5 h-4 w-4 shrink-0 text-amber-400"
                      aria-hidden="true"
                    />
                    <ul className="space-y-1 text-xs text-amber-100">
                      {setupSummary.warnings.map((warning, idx) => (
                        <li key={`${idx}-${warning}`} className="leading-snug">
                          {warning}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
            </div>

            {isHiddenForGuest ? (
              <div className="flex flex-col items-center gap-3 rounded-2xl border border-violet-400/30 bg-violet-950/30 p-6 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-full border border-violet-400/35 bg-violet-500/15 text-violet-300">
                  <Lock className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-[#f1f5f9]">
                    Chủ phòng đang bật chế độ Ẩn danh sách vai trò chi tiết
                  </p>
                  <p className="mt-1 text-xs text-[#cbd5e1]">
                    Tổng số lượng từng phe (Dân Làng / Ma Sói / Phe Thứ 3) và chỉ số cân
                    bằng ở trên vẫn hiển thị công khai.
                  </p>
                </div>
              </div>
            ) : (
              <>
                {/* Mode Segmented Buttons */}
                <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-violet-500/25 bg-[#060711]/85 p-1">
                  {MODE_OPTIONS.map((mode) => {
                    const isActive = settings.setupMode === mode.id;
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        disabled={!isHost}
                        onClick={() => handleModeChange(mode.id)}
                        className={`min-h-[42px] flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                          isActive
                            ? 'border border-amber-400/55 bg-amber-500/20 text-amber-100 shadow-sm'
                            : 'border border-transparent text-[#cbd5e1] hover:bg-violet-500/15 hover:text-white'
                        } ${!isHost ? 'cursor-not-allowed opacity-70' : ''}`}
                      >
                        {mode.id === 'AUTO' && (
                          <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        )}
                        {mode.id === 'HYBRID' && (
                          <Pin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        )}
                        {mode.id === 'MANUAL' && (
                          <Sliders className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        )}
                        <span>{mode.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* AUTO MODE */}
                {settings.setupMode === 'AUTO' && (
                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                    <div className="space-y-4 lg:col-span-6">
                      <div>
                        <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#cbd5e1]">
                          Phong cách chia bài
                        </div>
                        <div className="grid grid-cols-3 gap-2">
                          {AUTO_STYLE_OPTIONS.map((style) => {
                            const isActive = settings.autoStyle === style.id;
                            return (
                              <button
                                key={style.id}
                                type="button"
                                disabled={!isHost}
                                onClick={() => handleStyleChange(style.id)}
                                className={`min-h-[56px] flex flex-col items-start rounded-xl border p-2.5 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                                  isActive
                                    ? 'border-violet-400/65 bg-violet-500/20 text-white shadow-sm'
                                    : 'border-violet-500/20 bg-[#060711]/70 text-[#cbd5e1] hover:border-violet-400/45'
                                } ${!isHost ? 'cursor-not-allowed opacity-65' : ''}`}
                              >
                                <span className="text-xs font-semibold">{style.label}</span>
                                <span className="mt-0.5 text-[10px] text-[#94a3b8]">
                                  {style.hint}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div>
                        <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#cbd5e1]">
                          Bộ mẫu nhanh (Presets)
                        </div>
                        <div className="grid grid-cols-3 gap-2">
                          {PRESET_OPTIONS.map((preset) => {
                            const isPicked = selectedPreset === preset.id;
                            return (
                              <button
                                key={preset.id}
                                type="button"
                                disabled={!isHost || isApplyingPreset}
                                onClick={() => handlePresetClick(preset.id)}
                                className={`min-h-[52px] flex flex-col items-center justify-center rounded-xl border px-2 py-2 text-center transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                                  isPicked
                                    ? 'border-amber-400/65 bg-amber-500/20 text-amber-100'
                                    : 'border-violet-500/20 bg-[#060711]/70 text-[#cbd5e1] hover:border-amber-400/45 hover:bg-amber-500/10'
                                } ${!isHost ? 'cursor-not-allowed opacity-65' : ''}`}
                              >
                                <span className="text-xs font-bold">{preset.label}</span>
                                <span className="text-[10px] text-[#94a3b8]">
                                  {preset.subtitle}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <MysticButton
                        variant="secondary"
                        size="md"
                        fullWidth
                        loading={isRerolling}
                        disabled={!isHost || isRerolling}
                        onClick={onRerollRoles}
                        icon={<RefreshCw className="h-4 w-4 text-amber-300" />}
                      >
                        Đổi bộ bài khác (Reroll)
                      </MysticButton>
                    </div>

                    <div className="rounded-2xl border border-violet-500/20 bg-[#060711]/70 p-3.5 lg:col-span-6">
                      <div className="mb-2.5 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[#cbd5e1]">
                        <span>Bộ bài hiện tại</span>
                        <MysticBadge variant="amethyst" size="xs" className="font-mono-code">
                          {selectedRoles.length} loại vai
                        </MysticBadge>
                      </div>
                      {selectedRoles.length === 0 ? (
                        <p className="py-4 text-center text-xs text-[#94a3b8]">
                          Chưa có vai trò nào được chọn.
                        </p>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          {selectedRoles.map(({ role, count, info }) => (
                            <div
                              key={role}
                              title={info.description}
                              className="inline-flex items-center gap-1.5 rounded-xl border border-violet-500/25 bg-[#0c0e1d] px-2.5 py-1.5 text-xs"
                            >
                              <span style={{ color: info.color }}>
                                {renderRoleIconByKey(info.iconKey, 'h-3.5 w-3.5')}
                              </span>
                              <span className="font-medium text-[#f1f5f9]">
                                {info.name}
                              </span>
                              <span className="font-mono-code text-[11px] font-bold text-amber-300">
                                ×{count}
                              </span>
                              <span
                                className={`rounded border px-1 font-mono-code text-[10px] ${getWeightBadgeClass(
                                  info.weight
                                )}`}
                              >
                                {formatWeight(info.weight)}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Faction Filter Bar for HYBRID & MANUAL */}
                {(settings.setupMode === 'HYBRID' || settings.setupMode === 'MANUAL') && (
                  <div
                    className="flex flex-wrap gap-1.5"
                    role="group"
                    aria-label="Lọc vai trò theo phe"
                  >
                    {FACTION_FILTER_OPTIONS.map((opt) => {
                      const active = factionFilter === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setFactionFilter(opt.id)}
                          className={`min-h-[38px] rounded-xl border px-3 py-1 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                            active
                              ? 'border-amber-400/65 bg-amber-500/20 text-amber-100'
                              : 'border-violet-500/20 bg-[#060711]/70 text-[#cbd5e1] hover:border-violet-400/45 hover:text-white'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* HYBRID MODE */}
                {settings.setupMode === 'HYBRID' && (
                  <div className="flex flex-col gap-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <MysticButton
                        variant="primary"
                        size="md"
                        loading={isAutoFilling}
                        disabled={!isHost || isAutoFilling}
                        onClick={onAutoFillHybrid}
                        icon={<Sparkles className="h-4 w-4" />}
                      >
                        Tự động điền &amp; Cân bằng
                      </MysticButton>

                      <div className="flex items-center gap-2 text-xs text-[#cbd5e1]">
                        <span>Xoay vòng: Tự do → Ghim → Cấm</span>
                        <span className="font-mono-code">
                          Ghim: <strong className="text-emerald-300">{pinStats.pinned}</strong> ·
                          Cấm: <strong className="text-rose-300">{pinStats.banned}</strong>
                        </span>
                      </div>
                    </div>

                    <div className="grid max-h-[380px] grid-cols-1 gap-2 overflow-y-auto p-0.5 pr-1.5 md:grid-cols-2">
                      {filteredRoles.map((role) => {
                        const info = ROLE_INFO[role];
                        const count = settings.roleCounts?.[role] ?? 0;
                        const pinState: RolePinState = settings.rolePins?.[role] ?? 'POOL';
                        const showInfo = expandedRoleInfo === role;
                        const foilTone =
                          info.faction === 'WEREWOLF'
                            ? 'crimson'
                            : info.faction === 'NEUTRAL'
                              ? 'gold'
                              : 'cyan';

                        const pinButtonStyle =
                          pinState === 'PIN'
                            ? 'border-emerald-400/55 bg-emerald-500/20 text-emerald-100 hover:bg-emerald-500/30'
                            : pinState === 'BAN'
                              ? 'border-rose-500/55 bg-rose-500/20 text-rose-100 hover:bg-rose-500/30'
                              : 'border-violet-500/25 bg-[#13162b] text-[#cbd5e1] hover:border-violet-400/50';

                        return (
                          <MysticFoilCard
                            key={role}
                            variant={pinState === 'PIN' ? 'hero' : 'default'}
                            glow={pinState === 'PIN' ? 'emerald' : false}
                            foilTone={foilTone}
                            filigree={pinState === 'PIN'}
                            padding="none"
                            maxTiltDeg={3.5}
                            className={`px-3 py-2 transition-colors ${
                              pinState === 'PIN'
                                ? 'border-emerald-500/45 bg-emerald-950/30'
                                : pinState === 'BAN'
                                  ? 'border-rose-500/30 bg-rose-950/20 opacity-85'
                                  : 'border-violet-500/20 bg-[#060711]/75'
                            }`}
                          >
                            <div className="relative z-10 flex items-center justify-between gap-2">
                              <div className="flex min-w-0 items-center gap-2">
                                <span style={{ color: info.color }} className="shrink-0">
                                  {renderRoleIconByKey(info.iconKey, 'h-4 w-4')}
                                </span>
                                <span className="truncate text-xs font-semibold text-[#f1f5f9] sm:text-sm">
                                  {info.name}
                                </span>
                                <span
                                  className={`shrink-0 rounded border px-1.5 py-0.5 font-mono-code text-[10px] font-semibold ${getWeightBadgeClass(
                                    info.weight
                                  )}`}
                                >
                                  {formatWeight(info.weight)}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setExpandedRoleInfo(showInfo ? null : role)}
                                  aria-expanded={showInfo}
                                  aria-label={`Thông tin vai trò ${info.name}`}
                                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#94a3b8] hover:bg-violet-500/15 hover:text-amber-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                                >
                                  <Info className="h-4 w-4" aria-hidden="true" />
                                </button>
                              </div>

                              <div className="flex shrink-0 items-center gap-2">
                                <span
                                  className={`min-w-[24px] text-center font-mono-code text-xs font-bold tabular-nums ${
                                    count > 0 ? 'text-amber-300' : 'text-[#94a3b8]'
                                  }`}
                                >
                                  ×{count}
                                </span>

                                <button
                                  type="button"
                                  disabled={!isHost}
                                  onClick={() => handleCyclePin(role)}
                                  className={`inline-flex min-h-[38px] min-w-[76px] items-center justify-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${pinButtonStyle} ${
                                    !isHost ? 'cursor-not-allowed opacity-65' : ''
                                  }`}
                                >
                                  {pinState === 'PIN' && (
                                    <Pin className="h-3 w-3" aria-hidden="true" />
                                  )}
                                  {pinState === 'BAN' && (
                                    <Ban className="h-3 w-3" aria-hidden="true" />
                                  )}
                                  <span>
                                    {pinState === 'PIN'
                                      ? 'Ghim'
                                      : pinState === 'BAN'
                                        ? 'Cấm'
                                        : 'Tự do'}
                                  </span>
                                </button>
                              </div>
                            </div>

                            <AnimatePresence initial={false}>
                              {showInfo && (
                                <motion.p
                                  initial={reducedMotion ? false : { opacity: 0, height: 0 }}
                                  animate={{ opacity: 1, height: 'auto' }}
                                  exit={{ opacity: 0, height: 0 }}
                                  transition={{ duration: reducedMotion ? 0.01 : 0.16 }}
                                  className="relative z-10 mt-2 overflow-hidden border-t border-violet-500/20 pt-2 text-[11px] leading-relaxed text-[#cbd5e1]"
                                >
                                  <span className="font-semibold text-amber-300">
                                    {info.factionLabel}:{' '}
                                  </span>
                                  {info.description}
                                </motion.p>
                              )}
                            </AnimatePresence>
                          </MysticFoilCard>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* MANUAL MODE */}
                {settings.setupMode === 'MANUAL' && (
                  <div className="grid max-h-[400px] grid-cols-1 gap-2 overflow-y-auto p-0.5 pr-1.5 md:grid-cols-2">
                    {filteredRoles.map((role) => {
                      const info = ROLE_INFO[role];
                      const count = settings.roleCounts?.[role] ?? 0;
                      const maxCount = info.maxCount ?? 1;
                      const minRec = info.minRecommendedPlayers ?? 4;
                      const belowRecommended = effectivePlayers < minRec;
                      const showInfo = expandedRoleInfo === role;
                      const foilTone =
                        info.faction === 'WEREWOLF'
                          ? 'crimson'
                          : info.faction === 'NEUTRAL'
                            ? 'gold'
                            : 'cyan';

                      return (
                        <MysticFoilCard
                          key={role}
                          variant={count > 0 ? 'hero' : 'default'}
                          glow={count > 0 ? 'amethyst' : false}
                          foilTone={foilTone}
                          filigree={count > 0}
                          padding="none"
                          maxTiltDeg={3.5}
                          className={`px-3 py-2 transition-colors ${
                            count > 0
                              ? 'border-violet-400/55 bg-violet-950/35'
                              : 'border-violet-500/20 bg-[#060711]/75'
                          }`}
                        >
                          <div className="relative z-10 flex items-center justify-between gap-2">
                            <div className="flex min-w-0 items-center gap-2">
                              <span style={{ color: info.color }} className="shrink-0">
                                {renderRoleIconByKey(info.iconKey, 'h-4 w-4')}
                              </span>
                              <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                                <span className="truncate text-xs font-semibold text-[#f1f5f9] sm:text-sm">
                                  {info.name}
                                </span>
                                <span
                                  className={`rounded border px-1.5 py-0.5 font-mono-code text-[10px] font-semibold ${getWeightBadgeClass(
                                    info.weight
                                  )}`}
                                >
                                  {formatWeight(info.weight)}
                                </span>
                                <span
                                  className={`rounded border px-1.5 py-0.5 font-mono-code text-[10px] ${
                                    belowRecommended && count > 0
                                      ? 'border-amber-500/45 bg-amber-500/15 text-amber-200'
                                      : 'border-violet-500/20 bg-[#0c0e1d] text-[#94a3b8]'
                                  }`}
                                  title={`Khuyến nghị từ ${minRec} người chơi`}
                                >
                                  {minRec}+N
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setExpandedRoleInfo(showInfo ? null : role)}
                                  aria-expanded={showInfo}
                                  aria-label={`Thông tin vai trò ${info.name}`}
                                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#94a3b8] hover:bg-violet-500/15 hover:text-amber-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                                >
                                  <Info className="h-4 w-4" aria-hidden="true" />
                                </button>
                              </div>
                            </div>

                            <div className="flex shrink-0 items-center gap-1.5">
                              <button
                                type="button"
                                disabled={!isHost || count <= 0}
                                onClick={() => handleAdjustManualCount(role, -1)}
                                aria-label={`Giảm ${info.name}`}
                                className="flex h-10 w-10 items-center justify-center rounded-lg border border-violet-500/25 bg-[#13162b] text-[#f1f5f9] transition hover:border-violet-400/50 disabled:cursor-not-allowed disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                              >
                                <Minus className="h-4 w-4" aria-hidden="true" />
                              </button>

                              <span
                                className={`w-6 text-center font-mono-code text-sm font-bold tabular-nums ${
                                  count > 0 ? 'text-amber-300' : 'text-[#94a3b8]'
                                }`}
                              >
                                {count}
                              </span>

                              <button
                                type="button"
                                disabled={!isHost || count >= maxCount}
                                onClick={() => handleAdjustManualCount(role, 1)}
                                aria-label={`Tăng ${info.name}`}
                                className="flex h-10 w-10 items-center justify-center rounded-lg border border-violet-400/45 bg-violet-600/35 text-violet-100 transition hover:bg-violet-600/55 disabled:cursor-not-allowed disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                              >
                                <Plus className="h-4 w-4" aria-hidden="true" />
                              </button>
                            </div>
                          </div>

                          <AnimatePresence initial={false}>
                            {showInfo && (
                              <motion.p
                                initial={reducedMotion ? false : { opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: 'auto' }}
                                exit={{ opacity: 0, height: 0 }}
                                transition={{ duration: reducedMotion ? 0.01 : 0.16 }}
                                className="relative z-10 mt-2 overflow-hidden border-t border-violet-500/20 pt-2 text-[11px] leading-relaxed text-[#cbd5e1]"
                              >
                                <span className="font-semibold text-amber-300">
                                  {info.factionLabel}:{' '}
                                </span>
                                {info.description}
                              </motion.p>
                            )}
                          </AnimatePresence>
                        </MysticFoilCard>
                      );
                    })}
                  </div>
                )}
              </>
            )}
            </motion.div>
          )}

          {/* TAB 2: EVENTS PREVIEW & FREQUENCY */}
          {activeTab === 'EVENTS' && (
            <motion.div
              key="role-setup-tab-events"
              initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
              transition={{ duration: reducedMotion ? 0.01 : 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="flex flex-col gap-3.5"
            >
            <div className="flex items-center justify-between gap-3 rounded-xl border border-violet-500/25 bg-[#060711]/70 p-3.5">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#f1f5f9] sm:text-sm">
                  Bật Sự kiện Ngày / Đêm ngẫu nhiên
                </div>
                <p className="mt-0.5 text-[11px] text-[#94a3b8]">
                  9 sự kiện bất ngờ làm thay đổi chiến thuật mỗi ngày và đêm.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={eventsEnabled}
                aria-label="Bật Sự kiện Ngày / Đêm ngẫu nhiên"
                disabled={!isHost}
                onClick={handleToggleEvents}
                className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                  eventsEnabled
                    ? 'border-violet-400/65 bg-violet-500'
                    : 'border-violet-500/30 bg-[#13162b]'
                } ${!isHost ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'}`}
              >
                <motion.span
                  animate={{ x: eventsEnabled ? 24 : 4 }}
                  transition={
                    reducedMotion
                      ? { duration: 0.01 }
                      : { type: 'spring', stiffness: 520, damping: 32 }
                  }
                  className="inline-block h-5 w-5 rounded-full bg-white shadow"
                />
              </button>
            </div>

            <div className="rounded-xl border border-violet-500/20 bg-[#060711]/70 p-3.5 space-y-2">
              <div className="text-xs font-semibold uppercase tracking-wider text-[#cbd5e1]">
                Tần suất xuất hiện sự kiện
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {EVENT_FREQUENCY_OPTIONS.map((opt) => {
                  const active = currentEventFreq === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      disabled={!isHost || !eventsEnabled}
                      onClick={() => handleEventFrequencyChange(opt.value)}
                      title={opt.description}
                      className={`min-h-[42px] rounded-xl border px-2 py-2 text-center text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                        active
                          ? 'border-violet-400/65 bg-violet-500/25 text-violet-100'
                          : 'border-violet-500/20 bg-[#0c0e1d] text-[#cbd5e1] hover:border-violet-400/45'
                      } ${!isHost || !eventsEnabled ? 'cursor-not-allowed opacity-55' : ''}`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid max-h-[320px] grid-cols-1 gap-2 overflow-y-auto p-0.5 pr-1.5 md:grid-cols-2">
              {ALL_GAME_EVENTS.map((eventId) => {
                const ev = GAME_EVENTS[eventId];
                return (
                  <MysticFoilCard
                    key={eventId}
                    variant="default"
                    foilTone={ev.phaseType === 'NIGHT' ? 'amethyst' : 'gold'}
                    filigree={false}
                    padding="none"
                    maxTiltDeg={3.5}
                    className="border-violet-500/20 bg-[#060711]/75 p-3"
                  >
                    <div className="relative z-10 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        {renderEventIcon(ev.iconKey, ev.color)}
                        <span className="truncate text-xs font-bold text-[#f1f5f9]">
                          {ev.title}
                        </span>
                      </div>
                      <MysticBadge
                        variant={ev.phaseType === 'NIGHT' ? 'amethyst' : 'gold'}
                        size="xs"
                      >
                        {ev.phaseType === 'NIGHT' ? 'Ban Đêm' : 'Ban Ngày'}
                      </MysticBadge>
                    </div>
                    <p className="relative z-10 mt-1.5 text-[11px] leading-relaxed text-[#94a3b8]">
                      {ev.description}
                    </p>
                  </MysticFoilCard>
                );
              })}
            </div>
            </motion.div>
          )}

          {/* TAB 3: EXPORT / IMPORT CONFIG */}
          {activeTab === 'CONFIG' && (
            <motion.div
              key="role-setup-tab-config"
              initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
              transition={{ duration: reducedMotion ? 0.01 : 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="grid grid-cols-1 gap-4 lg:grid-cols-2"
            >
            <div className="rounded-xl border border-violet-500/25 bg-[#060711]/70 p-4 space-y-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-300">
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Xuất cấu hình phòng</span>
              </div>

              {isHiddenForGuest ? (
                <div className="flex items-center gap-2 rounded-lg border border-violet-400/30 bg-violet-950/30 p-3 text-xs text-[#cbd5e1]">
                  <Lock className="h-4 w-4 shrink-0 text-violet-300" aria-hidden="true" />
                  <span>
                    Không thể xuất cấu hình khi chủ phòng đang ẩn danh sách vai trò.
                  </span>
                </div>
              ) : (
                <div className="space-y-3">
                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-[11px] text-[#cbd5e1]">
                      <span>Mã chia sẻ nhanh (MS3D)</span>
                      <MysticButton
                        variant="secondary"
                        size="sm"
                        onClick={() => void handleCopy(exportCode, 'CODE')}
                        icon={
                          copiedTarget === 'CODE' ? (
                            <Check className="h-3 w-3 text-emerald-300" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )
                        }
                      >
                        {copiedTarget === 'CODE' ? 'Đã chép' : 'Chép mã'}
                      </MysticButton>
                    </div>
                    <input
                      type="text"
                      readOnly
                      aria-label="Mã chia sẻ MS3D"
                      value={exportCode}
                      className="w-full rounded-xl border border-violet-500/25 bg-[#0c0e1d] px-3 py-2 font-mono-code text-[11px] text-amber-200 focus:border-violet-400 focus:outline-none"
                    />
                  </div>

                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-[11px] text-[#cbd5e1]">
                      <span>Định dạng JSON</span>
                      <MysticButton
                        variant="secondary"
                        size="sm"
                        onClick={() => void handleCopy(exportJson, 'JSON')}
                        icon={
                          copiedTarget === 'JSON' ? (
                            <Check className="h-3 w-3 text-emerald-300" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )
                        }
                      >
                        {copiedTarget === 'JSON' ? 'Đã chép' : 'Chép JSON'}
                      </MysticButton>
                    </div>
                    <textarea
                      readOnly
                      aria-label="Cấu hình JSON"
                      rows={4}
                      value={exportJson}
                      className="w-full resize-none rounded-xl border border-violet-500/25 bg-[#0c0e1d] p-2.5 font-mono-code text-[11px] text-[#cbd5e1] focus:border-violet-400 focus:outline-none"
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-col justify-between rounded-xl border border-violet-500/25 bg-[#060711]/70 p-4 space-y-3">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-violet-300">
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Nạp cấu hình</span>
                  </div>
                  {!isHost && (
                    <span className="inline-flex items-center gap-1 text-[11px] text-[#94a3b8]">
                      <Lock className="h-3 w-3" aria-hidden="true" />
                      Chỉ chủ phòng
                    </span>
                  )}
                </div>

                <textarea
                  rows={5}
                  disabled={!isHost}
                  aria-label="Nhập mã MS3D hoặc JSON cấu hình"
                  value={importInput}
                  onChange={(e) => setImportInput(e.target.value)}
                  placeholder="Dán mã MS3D-... hoặc chuỗi JSON cấu hình phòng tại đây..."
                  className="w-full resize-none rounded-xl border border-violet-500/25 bg-[#0c0e1d] p-3 font-mono-code text-xs text-[#f1f5f9] placeholder:text-[#94a3b8]/65 focus:border-violet-400 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
                />

                {importFeedback && (
                  <p className="text-xs text-amber-300">{importFeedback}</p>
                )}
              </div>

              <MysticButton
                variant="primary"
                size="md"
                fullWidth
                loading={isImporting}
                disabled={!isHost || !importInput.trim() || isImporting}
                onClick={handleImportSubmit}
                icon={<Upload className="h-4 w-4" />}
              >
                Nạp cấu hình
              </MysticButton>
            </div>
            </motion.div>
          )}
        </AnimatePresence>
      </MysticCard>
    );
  }
);

export default LobbyRoleSetup;
