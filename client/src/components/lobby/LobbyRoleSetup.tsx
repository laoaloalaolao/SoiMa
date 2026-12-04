import React, { useMemo, useState } from 'react';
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
  Shield,
  Sliders,
  Sparkles,
  Sun,
  Upload,
  VolumeX,
  Zap,
} from 'lucide-react';
import type {
  AutoStyle,
  EventFrequency,
  Faction,
  PresetId,
  Role,
  RolePinState,
  RoomSettings,
  RuleModifiers,
  SetupEvaluation,
  SetupMode,
  TieVoteBehavior,
} from '../../types/game';
import {
  ALL_GAME_EVENTS,
  ALL_ROLES,
  DEFAULT_RULE_MODIFIERS,
  DEFAULT_SETTINGS,
  EVENT_FREQUENCY_OPTIONS,
  GAME_EVENTS,
  ROLE_INFO,
  RULE_OPTIONS,
  TIE_VOTE_BEHAVIOR_OPTIONS,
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

type SetupTab = 'ROLES' | 'RULES' | 'EVENTS' | 'CONFIG';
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

const PRESET_OPTIONS: Array<{ id: PresetId; label: string }> = [
  { id: 'BASIC_6', label: 'Cơ bản 6N' },
  { id: 'ADVANCED_9', label: 'Nâng cao 9N' },
  { id: 'CHAOS_12', label: 'Hỗn loạn 12+N' },
];

const FACTION_FILTER_OPTIONS: Array<{ id: FactionFilter; label: string }> = [
  { id: 'ALL', label: 'Tất cả (23)' },
  { id: 'VILLAGER', label: 'Dân' },
  { id: 'WEREWOLF', label: 'Sói' },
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
  if (weight > 0) return 'border-sky-500/35 bg-sky-500/15 text-sky-200';
  if (weight < 0) return 'border-rose-500/35 bg-rose-500/15 text-rose-200';
  return 'border-slate-700 bg-slate-800/80 text-slate-200';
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

export const LobbyRoleSetup: React.FC<LobbyRoleSetupProps> = ({
  settings,
  setupSummary,
  playerCount,
  isHost,
  onUpdateSettings,
  onApplyPreset,
  onRerollRoles,
  onAutoFillHybrid,
  onImportConfig,
}) => {
  const [activeTab, setActiveTab] = useState<SetupTab>('ROLES');
  const [factionFilter, setFactionFilter] = useState<FactionFilter>('ALL');
  const [expandedRoleInfo, setExpandedRoleInfo] = useState<Role | null>(null);
  const [importInput, setImportInput] = useState('');
  const [copiedTarget, setCopiedTarget] = useState<'CODE' | 'JSON' | null>(null);
  const [importFeedback, setImportFeedback] = useState<string | null>(null);
  const [selectedPreset, setSelectedPreset] = useState<PresetId | null>(null);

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
        discussionTimeSec: Math.max(30, Math.min(300, Math.round(settings.discussionTimeSec))),
        nightActionTimeSec: Math.max(10, Math.min(90, Math.round(settings.nightActionTimeSec))),
        votingTimeSec: Math.max(15, Math.min(120, Math.round(settings.votingTimeSec))),
        revealRoleOnDeath: Boolean(settings.revealRoleOnDeath),
        tieVoteBehavior: settings.tieVoteBehavior ?? DEFAULT_SETTINGS.tieVoteBehavior,
        eventFrequency: settings.eventFrequency ?? DEFAULT_SETTINGS.eventFrequency,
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
        badgeClass: 'border-rose-500/40 bg-rose-500/15 text-rose-200',
        barClass: 'from-rose-600 to-rose-400',
        markerClass: 'border-rose-300 bg-rose-500 shadow-rose-500/50',
        textClass: 'text-rose-300',
      };
    }
    if (setupSummary.totalWeight > 2) {
      return {
        label: 'Lợi thế phe Dân',
        badgeClass: 'border-sky-500/40 bg-sky-500/15 text-sky-200',
        barClass: 'from-sky-400 to-sky-600',
        markerClass: 'border-sky-200 bg-sky-500 shadow-sky-500/50',
        textClass: 'text-sky-300',
      };
    }
    return {
      label: 'Cân bằng',
      badgeClass: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200',
      barClass: 'from-emerald-500 to-emerald-400',
      markerClass: 'border-emerald-200 bg-emerald-500 shadow-emerald-500/50',
      textClass: 'text-emerald-300',
    };
  }, [setupSummary.totalWeight]);

  const slotsMatched = setupSummary.totalSlots === setupSummary.targetPlayers;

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
    if (!isHost) return;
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

  const handleToggleRule = (key: keyof RuleModifiers) => {
    if (!isHost) return;
    onUpdateSettings({
      rules: {
        ...settings.rules,
        [key]: !settings.rules?.[key],
      },
    });
  };

  const handleTieVoteChange = (tieVoteBehavior: TieVoteBehavior) => {
    if (!isHost) return;
    onUpdateSettings({ tieVoteBehavior });
  };

  const handleEventFrequencyChange = (eventFrequency: EventFrequency) => {
    if (!isHost) return;
    onUpdateSettings({ eventFrequency });
  };

  const handleImportSubmit = () => {
    if (!isHost) return;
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
  const currentTieBehavior = settings.tieVoteBehavior ?? 'NO_LYNCH';

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-slate-800/90 bg-slate-950/80 p-3.5 sm:p-4 text-slate-100 shadow-2xl shadow-black/40 backdrop-blur-xl">
      {/* 4-Tab Bar */}
      <div
        role="tablist"
        aria-label="Cấu hình vai trò, luật chơi, sự kiện và lưu nạp"
        className="grid w-full grid-cols-2 sm:grid-cols-4 gap-1 rounded-xl border border-slate-800/90 bg-slate-900/80 p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'ROLES'}
          onClick={() => setActiveTab('ROLES')}
          className={`min-h-[44px] flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
            activeTab === 'ROLES'
              ? 'bg-gradient-to-r from-indigo-600/90 to-indigo-500/80 text-white shadow-md shadow-indigo-950/60'
              : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
          }`}
        >
          <Sliders className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Vai trò</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'RULES'}
          onClick={() => setActiveTab('RULES')}
          className={`min-h-[44px] flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
            activeTab === 'RULES'
              ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 shadow-md shadow-amber-950/50'
              : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
          }`}
        >
          <Shield className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Luật chơi</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'EVENTS'}
          onClick={() => setActiveTab('EVENTS')}
          className={`min-h-[44px] flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
            activeTab === 'EVENTS'
              ? 'bg-gradient-to-r from-purple-600/90 to-fuchsia-600/85 text-white shadow-md shadow-purple-950/50'
              : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
          }`}
        >
          <Zap className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Sự kiện</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'CONFIG'}
          onClick={() => setActiveTab('CONFIG')}
          className={`min-h-[44px] flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
            activeTab === 'CONFIG'
              ? 'bg-gradient-to-r from-indigo-600/90 to-amber-500/85 text-white shadow-md shadow-indigo-950/60'
              : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
          }`}
        >
          <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Lưu / Nạp</span>
        </button>
      </div>

      {/* TAB 1: ROLES */}
      {activeTab === 'ROLES' && (
        <div className="flex flex-col gap-3">
          {/* Real-time Balance Meter */}
          <div className="rounded-xl border border-slate-800/90 bg-slate-900/70 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${balanceMeta.badgeClass}`}
                >
                  {balanceMeta.label}
                </span>
                <span className={`font-mono text-sm font-bold tabular-nums ${balanceMeta.textClass}`}>
                  {formatWeight(setupSummary.totalWeight)}
                </span>
              </div>

              <div className="flex items-center gap-2 text-xs">
                <span
                  className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 font-mono font-semibold tabular-nums ${
                    slotsMatched
                      ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200'
                      : 'border-amber-500/40 bg-amber-500/15 text-amber-200'
                  }`}
                >
                  {slotsMatched && <Check className="h-3 w-3" aria-hidden="true" />}
                  {setupSummary.totalSlots} / {setupSummary.targetPlayers} vai
                </span>
                <span className="hidden text-slate-400 sm:inline">({playerCount} trong phòng)</span>
              </div>
            </div>

            {/* Balance Bar (-10 to +10 centered at 0) */}
            <div className="mt-3">
              <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-slate-950 ring-1 ring-slate-800">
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

                <div className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-slate-500/70" />
                <div
                  className={`absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 shadow-md transition-all duration-300 ${balanceMeta.markerClass}`}
                  style={{ left: `${markerPercent}%` }}
                />
              </div>

              <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-300">
                <span className="font-mono text-rose-300">-10 Sói</span>
                <span className="font-mono text-emerald-300">0</span>
                <span className="font-mono text-sky-300">+10 Dân</span>
              </div>
            </div>

            {/* Faction Breakdown */}
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-2.5 text-xs">
              <div className="flex flex-wrap items-center gap-2 text-slate-200">
                <span>
                  Dân: <strong className="font-mono tabular-nums text-sky-300">{factionCounts.villager}</strong>
                </span>
                <span className="text-slate-600" aria-hidden="true">·</span>
                <span>
                  Sói: <strong className="font-mono tabular-nums text-rose-300">{factionCounts.wolf}</strong>
                </span>
                <span className="text-slate-600" aria-hidden="true">·</span>
                <span>
                  Thứ 3: <strong className="font-mono tabular-nums text-amber-300">{factionCounts.thirdParty}</strong>
                </span>
              </div>

              {!isHost && (
                <span className="inline-flex items-center gap-1 text-[11px] text-slate-300">
                  <Lock className="h-3 w-3 text-slate-400" aria-hidden="true" />
                  Chỉ chủ phòng chỉnh sửa
                </span>
              )}
            </div>

            {/* Warnings Box */}
            {setupSummary.warnings.length > 0 && (
              <div className="mt-2.5 rounded-lg border border-amber-500/35 bg-gradient-to-r from-amber-500/10 to-rose-500/10 p-2.5">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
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
            <div className="flex flex-col gap-3 rounded-xl border border-indigo-500/30 bg-indigo-950/25 p-5 text-center">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-indigo-400/30 bg-indigo-500/15 text-indigo-300">
                <Lock className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-100">
                  Chủ phòng đang bật chế độ Ẩn danh sách vai trò chi tiết
                </p>
                <p className="mt-1 text-xs text-slate-300">
                  Chỉ số cân bằng và tổng số vai trò theo từng phe vẫn được hiển thị để đảm bảo công bằng.
                </p>
              </div>
              <div className="mt-1 grid grid-cols-3 gap-2">
                <div className="rounded-lg border border-sky-500/25 bg-sky-500/10 px-2 py-2">
                  <div className="text-[11px] text-sky-200">Phe Dân</div>
                  <div className="font-mono text-lg font-bold tabular-nums text-sky-300">
                    {factionCounts.villager}
                  </div>
                </div>
                <div className="rounded-lg border border-rose-500/25 bg-rose-500/10 px-2 py-2">
                  <div className="text-[11px] text-rose-200">Phe Sói</div>
                  <div className="font-mono text-lg font-bold tabular-nums text-rose-300">
                    {factionCounts.wolf}
                  </div>
                </div>
                <div className="rounded-lg border border-amber-500/25 bg-amber-500/10 px-2 py-2">
                  <div className="text-[11px] text-amber-200">Phe Thứ 3</div>
                  <div className="font-mono text-lg font-bold tabular-nums text-amber-300">
                    {factionCounts.thirdParty}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <>
              {/* Mode Segmented Buttons */}
              <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-slate-800/80 bg-slate-900/60 p-1">
                {MODE_OPTIONS.map((mode) => {
                  const isActive = settings.setupMode === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      disabled={!isHost}
                      onClick={() => handleModeChange(mode.id)}
                      className={`min-h-[44px] flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                        isActive
                          ? 'border border-amber-400/50 bg-amber-500/20 text-amber-200 shadow-sm'
                          : 'border border-transparent text-slate-300 hover:bg-slate-800/70 hover:text-white'
                      } ${!isHost ? 'cursor-not-allowed opacity-75' : ''}`}
                    >
                      {mode.id === 'AUTO' && <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                      {mode.id === 'HYBRID' && <Pin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                      {mode.id === 'MANUAL' && <Sliders className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                      <span>{mode.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* AUTO MODE */}
              {settings.setupMode === 'AUTO' && (
                <div className="flex flex-col gap-3">
                  <div>
                    <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-300">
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
                            className={`min-h-[44px] flex flex-col items-start rounded-xl border p-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                              isActive
                                ? 'border-indigo-400/60 bg-indigo-500/20 text-indigo-100 shadow-sm'
                                : 'border-slate-800 bg-slate-900/60 text-slate-200 hover:border-slate-700 hover:bg-slate-800/70'
                            } ${!isHost ? 'cursor-not-allowed opacity-70' : ''}`}
                          >
                            <span className="text-xs font-semibold">{style.label}</span>
                            <span className="mt-0.5 text-[10px] text-slate-300">{style.hint}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                      Bộ mẫu nhanh
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {PRESET_OPTIONS.map((preset) => {
                        const isPicked = selectedPreset === preset.id;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            disabled={!isHost}
                            onClick={() => handlePresetClick(preset.id)}
                            className={`min-h-[44px] rounded-lg border px-2 py-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                              isPicked
                                ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                                : 'border-slate-800 bg-slate-900/60 text-slate-200 hover:border-amber-500/40 hover:bg-amber-500/10 hover:text-amber-100'
                            } ${!isHost ? 'cursor-not-allowed opacity-70' : ''}`}
                          >
                            {preset.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={!isHost}
                    onClick={onRerollRoles}
                    className={`min-h-[44px] flex w-full items-center justify-center gap-2 rounded-xl border border-indigo-400/40 bg-gradient-to-r from-indigo-600/85 to-indigo-500/75 px-4 py-2.5 text-xs font-semibold text-white shadow-lg shadow-indigo-950/50 transition sm:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                      isHost ? 'hover:from-indigo-500 hover:to-indigo-400' : 'cursor-not-allowed opacity-50'
                    }`}
                  >
                    <RefreshCw className="h-4 w-4" aria-hidden="true" />
                    <span>Đổi bộ bài khác (Reroll)</span>
                  </button>

                  <div className="rounded-xl border border-slate-800/80 bg-slate-900/50 p-3">
                    <div className="mb-2 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                      <span>Bộ bài hiện tại</span>
                      <span className="font-mono text-slate-200">{selectedRoles.length} loại vai</span>
                    </div>
                    {selectedRoles.length === 0 ? (
                      <p className="py-2 text-center text-xs text-slate-400">
                        Chưa có vai trò nào được chọn.
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {selectedRoles.map(({ role, count, info }) => (
                          <div
                            key={role}
                            title={info.description}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-950/85 px-2.5 py-1 text-xs"
                          >
                            <span style={{ color: info.color }}>
                              {renderRoleIconByKey(info.iconKey, 'h-3.5 w-3.5')}
                            </span>
                            <span className="font-medium text-slate-100">{info.name}</span>
                            <span className="font-mono text-[11px] font-bold text-amber-300">
                              ×{count}
                            </span>
                            <span
                              className={`rounded border px-1 font-mono text-[10px] ${getWeightBadgeClass(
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

              {/* Faction Filter Bar for HYBRID & MANUAL (23 roles) */}
              {(settings.setupMode === 'HYBRID' || settings.setupMode === 'MANUAL') && (
                <div className="flex flex-wrap gap-1.5" role="group" aria-label="Lọc vai trò theo phe">
                  {FACTION_FILTER_OPTIONS.map((opt) => {
                    const active = factionFilter === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setFactionFilter(opt.id)}
                        className={`min-h-[44px] rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                          active
                            ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                            : 'border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-700 hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* HYBRID MODE (PIN / BAN + AUTO-FILL) */}
              {settings.setupMode === 'HYBRID' && (
                <div className="flex flex-col gap-2.5">
                  <button
                    type="button"
                    disabled={!isHost}
                    onClick={onAutoFillHybrid}
                    className={`min-h-[44px] flex w-full items-center justify-center gap-2 rounded-xl border border-amber-400/50 bg-gradient-to-r from-amber-500/90 to-indigo-600/85 px-4 py-2.5 text-xs font-bold text-white shadow-lg shadow-amber-950/40 transition sm:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                      isHost ? 'hover:brightness-110' : 'cursor-not-allowed opacity-50'
                    }`}
                  >
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                    <span>Tự động điền &amp; Cân bằng</span>
                  </button>

                  <div className="flex items-center justify-between px-1 text-[11px] text-slate-300">
                    <span>Xoay vòng: Tự do → Ghim → Cấm</span>
                    <span className="shrink-0 font-mono text-slate-200">
                      Ghim: <strong className="text-emerald-300">{pinStats.pinned}</strong> · Cấm:{' '}
                      <strong className="text-rose-300">{pinStats.banned}</strong>
                    </span>
                  </div>

                  <div className="max-h-[340px] space-y-1.5 overflow-y-auto pr-1">
                    {filteredRoles.map((role) => {
                      const info = ROLE_INFO[role];
                      const count = settings.roleCounts?.[role] ?? 0;
                      const pinState: RolePinState = settings.rolePins?.[role] ?? 'POOL';
                      const showInfo = expandedRoleInfo === role;

                      const pinButtonStyle =
                        pinState === 'PIN'
                          ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30'
                          : pinState === 'BAN'
                            ? 'border-rose-500/50 bg-rose-500/20 text-rose-200 hover:bg-rose-500/30'
                            : 'border-slate-700 bg-slate-800/80 text-slate-200 hover:border-slate-600 hover:bg-slate-800';

                      return (
                        <div
                          key={role}
                          className={`rounded-xl border px-3 py-2 transition-colors ${
                            pinState === 'PIN'
                              ? 'border-emerald-500/35 bg-emerald-950/25'
                              : pinState === 'BAN'
                                ? 'border-rose-500/25 bg-rose-950/20 opacity-85'
                                : 'border-slate-800/80 bg-slate-900/65'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex min-w-0 items-center gap-2">
                              <span style={{ color: info.color }} className="shrink-0">
                                {renderRoleIconByKey(info.iconKey, 'h-4 w-4')}
                              </span>
                              <span className="truncate text-xs font-semibold text-slate-100 sm:text-sm">
                                {info.name}
                              </span>
                              <span
                                className={`shrink-0 rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${getWeightBadgeClass(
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
                                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-amber-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                              >
                                <Info className="h-4 w-4" aria-hidden="true" />
                              </button>
                            </div>

                            <div className="flex shrink-0 items-center gap-2">
                              <span
                                className={`min-w-[24px] text-center font-mono text-xs font-bold tabular-nums ${
                                  count > 0 ? 'text-amber-300' : 'text-slate-400'
                                }`}
                              >
                                ×{count}
                              </span>

                              <button
                                type="button"
                                disabled={!isHost}
                                onClick={() => handleCyclePin(role)}
                                className={`inline-flex min-h-[44px] min-w-[80px] items-center justify-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${pinButtonStyle} ${
                                  !isHost ? 'cursor-not-allowed opacity-70' : ''
                                }`}
                              >
                                {pinState === 'PIN' && <Pin className="h-3 w-3" aria-hidden="true" />}
                                {pinState === 'BAN' && <Ban className="h-3 w-3" aria-hidden="true" />}
                                <span>
                                  {pinState === 'PIN' ? 'Ghim' : pinState === 'BAN' ? 'Cấm' : 'Tự do'}
                                </span>
                              </button>
                            </div>
                          </div>

                          {showInfo && (
                            <p className="mt-2 border-t border-white/10 pt-2 text-[11px] leading-relaxed text-slate-300">
                              <span className="font-semibold text-amber-200">{info.factionLabel}: </span>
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
                <div className="max-h-[370px] space-y-1.5 overflow-y-auto pr-1">
                  {filteredRoles.map((role) => {
                    const info = ROLE_INFO[role];
                    const count = settings.roleCounts?.[role] ?? 0;
                    const maxCount = info.maxCount ?? 1;
                    const minRec = info.minRecommendedPlayers ?? 4;
                    const belowRecommended = effectivePlayers < minRec;
                    const showInfo = expandedRoleInfo === role;

                    return (
                      <div
                        key={role}
                        className={`rounded-xl border px-3 py-2 transition-colors ${
                          count > 0
                            ? 'border-indigo-500/40 bg-indigo-950/25'
                            : 'border-slate-800/80 bg-slate-900/65'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-2">
                            <span style={{ color: info.color }} className="shrink-0">
                              {renderRoleIconByKey(info.iconKey, 'h-4 w-4')}
                            </span>
                            <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                              <span className="truncate text-xs font-semibold text-slate-100 sm:text-sm">
                                {info.name}
                              </span>
                              <span
                                className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${getWeightBadgeClass(
                                  info.weight
                                )}`}
                              >
                                {formatWeight(info.weight)}
                              </span>
                              <span
                                className={`rounded border px-1.5 py-0.5 font-mono text-[10px] ${
                                  belowRecommended && count > 0
                                    ? 'border-amber-500/40 bg-amber-500/15 text-amber-200'
                                    : 'border-slate-800 bg-slate-950/70 text-slate-300'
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
                                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-amber-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                              >
                                <Info className="h-4 w-4" aria-hidden="true" />
                              </button>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-2">
                            <button
                              type="button"
                              disabled={!isHost || count <= 0}
                              onClick={() => handleAdjustManualCount(role, -1)}
                              aria-label={`Giảm ${info.name}`}
                              className="flex h-11 w-11 items-center justify-center rounded-lg border border-slate-700 bg-slate-800/90 text-slate-100 transition hover:border-slate-600 hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                            >
                              <Minus className="h-4 w-4" aria-hidden="true" />
                            </button>

                            <span
                              className={`w-6 text-center font-mono text-sm font-bold tabular-nums ${
                                count > 0 ? 'text-amber-300' : 'text-slate-400'
                              }`}
                            >
                              {count}
                            </span>

                            <button
                              type="button"
                              disabled={!isHost || count >= maxCount}
                              onClick={() => handleAdjustManualCount(role, 1)}
                              aria-label={`Tăng ${info.name}`}
                              className="flex h-11 w-11 items-center justify-center rounded-lg border border-indigo-500/40 bg-indigo-600/35 text-indigo-100 transition hover:bg-indigo-600/55 disabled:cursor-not-allowed disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                            >
                              <Plus className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </div>
                        </div>

                        {showInfo && (
                          <p className="mt-2 border-t border-white/10 pt-2 text-[11px] leading-relaxed text-slate-300">
                            <span className="font-semibold text-amber-200">{info.factionLabel}: </span>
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

      {/* TAB 2: RULES (9 rules + Tie Vote Behavior) */}
      {activeTab === 'RULES' && (
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-semibold text-slate-200">
              Luật chơi tùy chỉnh ({RULE_OPTIONS.length})
            </span>
            {!isHost && (
              <span className="inline-flex items-center gap-1 text-[11px] text-slate-300">
                <Lock className="h-3 w-3" aria-hidden="true" />
                Chỉ xem
              </span>
            )}
          </div>

          <div className="max-h-[320px] space-y-2 overflow-y-auto pr-1">
            {RULE_OPTIONS.map((rule) => {
              const enabled = Boolean(settings.rules?.[rule.key]);
              return (
                <div
                  key={rule.key}
                  className={`flex items-center justify-between gap-3 rounded-xl border p-3 transition-colors ${
                    enabled
                      ? 'border-amber-500/40 bg-amber-500/10'
                      : 'border-slate-800/90 bg-slate-900/65'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-100 sm:text-sm">
                      {rule.title}
                    </div>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-slate-300">
                      {rule.description}
                    </p>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={enabled}
                    aria-label={rule.title}
                    disabled={!isHost}
                    onClick={() => handleToggleRule(rule.key)}
                    className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                      enabled
                        ? 'border-amber-400/60 bg-amber-500'
                        : 'border-slate-700 bg-slate-800'
                    } ${!isHost ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'}`}
                  >
                    <span
                      className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                        enabled ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              );
            })}
          </div>

          {/* Tie Vote Behavior */}
          <div className="rounded-xl border border-slate-800/90 bg-slate-900/70 p-3 space-y-2">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              Xử lý khi hòa phiếu
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {TIE_VOTE_BEHAVIOR_OPTIONS.map((opt) => {
                const active = currentTieBehavior === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    disabled={!isHost}
                    onClick={() => handleTieVoteChange(opt.value)}
                    className={`min-h-[44px] flex flex-col items-start rounded-xl border p-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                      active
                        ? 'border-amber-400/60 bg-amber-500/20 text-amber-100'
                        : 'border-slate-800 bg-slate-950/60 text-slate-200 hover:border-slate-700'
                    } ${!isHost ? 'cursor-not-allowed opacity-70' : ''}`}
                  >
                    <span className="text-xs font-semibold">{opt.label}</span>
                    <span className="mt-0.5 text-[11px] leading-snug text-slate-300">
                      {opt.description}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: EVENTS (eventsEnabled, eventFrequency + 9 preview cards) */}
      {activeTab === 'EVENTS' && (
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-800/90 bg-slate-900/70 p-3">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-100 sm:text-sm">
                Bật Sự kiện Ngày / Đêm ngẫu nhiên
              </div>
              <p className="mt-0.5 text-[11px] text-slate-300">
                9 sự kiện bất ngờ làm thay đổi chiến thuật mỗi ngày và đêm.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={eventsEnabled}
              aria-label="Bật Sự kiện Ngày / Đêm ngẫu nhiên"
              disabled={!isHost}
              onClick={() => handleToggleRule('eventsEnabled')}
              className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                eventsEnabled
                  ? 'border-purple-400/60 bg-purple-500'
                  : 'border-slate-700 bg-slate-800'
              } ${!isHost ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'}`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                  eventsEnabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          <div className="rounded-xl border border-slate-800/90 bg-slate-900/70 p-3 space-y-2">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-300">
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
                    className={`min-h-[44px] rounded-xl border px-2 py-2 text-center text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                      active
                        ? 'border-purple-400/60 bg-purple-500/25 text-purple-100'
                        : 'border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-700 hover:text-white'
                    } ${!isHost || !eventsEnabled ? 'cursor-not-allowed opacity-60' : ''}`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="max-h-[260px] space-y-1.5 overflow-y-auto pr-1">
            {ALL_GAME_EVENTS.map((eventId) => {
              const ev = GAME_EVENTS[eventId];
              return (
                <div
                  key={eventId}
                  className="rounded-xl border border-slate-800/80 bg-slate-900/65 p-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {renderEventIcon(ev.iconKey, ev.color)}
                      <span className="truncate text-xs font-bold text-slate-100">
                        {ev.title}
                      </span>
                    </div>
                    <span
                      className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${
                        ev.phaseType === 'NIGHT'
                          ? 'border-indigo-400/40 bg-indigo-500/15 text-indigo-200'
                          : 'border-amber-400/40 bg-amber-500/15 text-amber-200'
                      }`}
                    >
                      {ev.phaseType === 'NIGHT' ? 'Ban Đêm' : 'Ban Ngày'}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-300">
                    {ev.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 4: CONFIG (EXPORT / IMPORT) */}
      {activeTab === 'CONFIG' && (
        <div className="flex flex-col gap-3.5">
          <div className="rounded-xl border border-slate-800/90 bg-slate-900/65 p-3.5">
            <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-amber-300">
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Xuất cấu hình phòng</span>
            </div>

            {isHiddenForGuest ? (
              <div className="flex items-center gap-2 rounded-lg border border-indigo-500/30 bg-indigo-950/30 p-3 text-xs text-slate-200">
                <Lock className="h-4 w-4 shrink-0 text-indigo-300" aria-hidden="true" />
                <span>Không thể xuất cấu hình khi chủ phòng đang ẩn danh sách vai trò.</span>
              </div>
            ) : (
              <div className="space-y-3">
                <div>
                  <div className="mb-1 flex items-center justify-between text-[11px] text-slate-300">
                    <span>Mã chia sẻ nhanh (MS3D)</span>
                    <button
                      type="button"
                      onClick={() => handleCopy(exportCode, 'CODE')}
                      className="min-h-[44px] inline-flex items-center gap-1 rounded-md border border-indigo-500/40 bg-indigo-500/15 px-3 py-1 text-[11px] font-semibold text-indigo-200 transition hover:bg-indigo-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                    >
                      {copiedTarget === 'CODE' ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-300" aria-hidden="true" />
                          <span className="text-emerald-300">Đã chép</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" aria-hidden="true" />
                          <span>Chép mã</span>
                        </>
                      )}
                    </button>
                  </div>
                  <input
                    type="text"
                    readOnly
                    aria-label="Mã chia sẻ MS3D"
                    value={exportCode}
                    className="w-full rounded-lg border border-slate-800 bg-slate-950/90 px-2.5 py-2 font-mono text-[11px] text-amber-200 focus:border-indigo-500/50 focus:outline-none"
                  />
                </div>

                <div>
                  <div className="mb-1 flex items-center justify-between text-[11px] text-slate-300">
                    <span>Định dạng JSON</span>
                    <button
                      type="button"
                      onClick={() => handleCopy(exportJson, 'JSON')}
                      className="min-h-[44px] inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800/80 px-3 py-1 text-[11px] font-semibold text-slate-200 transition hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                    >
                      {copiedTarget === 'JSON' ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-300" aria-hidden="true" />
                          <span className="text-emerald-300">Đã chép</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" aria-hidden="true" />
                          <span>Chép JSON</span>
                        </>
                      )}
                    </button>
                  </div>
                  <textarea
                    readOnly
                    aria-label="Cấu hình JSON"
                    rows={4}
                    value={exportJson}
                    className="w-full resize-none rounded-lg border border-slate-800 bg-slate-950/90 p-2.5 font-mono text-[11px] text-slate-200 focus:border-indigo-500/50 focus:outline-none"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-800/90 bg-slate-900/65 p-3.5">
            <div className="mb-2 flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-300">
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Nạp cấu hình</span>
              </div>
              {!isHost && (
                <span className="inline-flex items-center gap-1 text-[11px] text-slate-300">
                  <Lock className="h-3 w-3" aria-hidden="true" />
                  Chỉ chủ phòng
                </span>
              )}
            </div>

            <textarea
              rows={3}
              disabled={!isHost}
              aria-label="Nhập mã MS3D hoặc JSON cấu hình"
              value={importInput}
              onChange={(e) => setImportInput(e.target.value)}
              placeholder="Dán mã MS3D-... hoặc chuỗi JSON cấu hình phòng tại đây..."
              className="w-full resize-none rounded-lg border border-slate-800 bg-slate-950/90 p-2.5 font-mono text-xs text-slate-100 placeholder:text-slate-500 focus:border-indigo-500/60 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
            />

            {importFeedback && (
              <p className="mt-1.5 text-xs text-amber-300">{importFeedback}</p>
            )}

            <button
              type="button"
              disabled={!isHost || !importInput.trim()}
              onClick={handleImportSubmit}
              className="mt-2.5 min-h-[44px] flex w-full items-center justify-center gap-2 rounded-xl border border-amber-400/40 bg-gradient-to-r from-amber-500/95 to-amber-600/95 px-4 py-2 text-xs font-bold text-slate-950 shadow-md transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40 sm:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              <span>Nạp cấu hình</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default LobbyRoleSetup;
