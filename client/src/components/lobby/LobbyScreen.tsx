import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Bot,
  Check,
  Clock,
  Copy,
  Crown,
  ExternalLink,
  Flame,
  Info,
  Link2,
  LogOut,
  Music,
  PawPrint,
  Play,
  Plus,
  RefreshCw,
  Settings,
  Sparkles,
  Square,
  Trash2,
  User,
  Users,
  Volume2,
} from 'lucide-react';
import { AvatarPreview3D } from './AvatarPreview3D';
import { LobbyRoleSetup } from './LobbyRoleSetup';
import { VoiceAudioControls } from '../audio/VoiceAudioControls';
import type {
  AccessoryStyle,
  AuraEmoteId,
  AuraPoseId,
  CharacterFormIndex,
  CharacterModelId,
  CharacterSkinId,
  HatStyle,
  PlayerAppearance,
  PresetId,
  RoomSettings,
  RoomState,
  VoiceAudioSnapshot,
  WolfStyleId,
} from '../../types/game';
import {
  ACCESSORY_OPTIONS,
  AURA_EMOTE_OPTIONS,
  AURA_POSE_OPTIONS,
  CHARACTER_MODEL_OPTIONS,
  CHARACTER_SKIN_OPTIONS,
  DUAL_FORM_SKINS,
  EMOTE_CHARACTER_BINDINGS,
  EMOTE_MUSIC_TRACKS,
  HAT_COLORS,
  HAT_STYLES,
  MAX_PLAYERS,
  MIN_PLAYERS,
  SHIRT_COLORS,
  SKIN_COLORS,
  WOLF_STYLE_OPTIONS,
  isDualFormSkin,
} from '../../config/constants';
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

const NAME_STORAGE_KEY = 'masoi3d_player_name';
const APPEARANCE_STORAGE_KEY = 'masoi3d_player_appearance';

const DISCUSSION_OPTIONS = [30, 60, 90, 120, 180] as const;
const NIGHT_OPTIONS = [10, 20, 25, 45] as const;
const VOTING_OPTIONS = [15, 30, 45, 60] as const;

const HAT_LABEL_MAP: Record<string, string> = {
  none: 'Không mũ',
  beanie: 'Mũ len',
  witch: 'Mũ phù thủy',
  straw: 'Nón rơm',
  crown: 'Vương miện',
  bandana: 'Khăn buộc',
  wolf_hood: 'Mũ Tai Sói',
  horns: 'Sừng Quỷ',
};

const ACCESSORY_ACCENT_MAP: Record<AccessoryStyle, string> = {
  none: '#64748b',
  lantern: '#f59e0b',
  cape: '#e11d48',
  aura_ember: '#f97316',
  aura_moon: '#38bdf8',
};

const VALID_CHARACTER_MODELS = new Set<CharacterModelId>(
  CHARACTER_MODEL_OPTIONS.map((item) => item.value)
);
const VALID_CHARACTER_SKINS = new Set<CharacterSkinId>(
  CHARACTER_SKIN_OPTIONS.map((item) => item.value)
);
const VALID_AURA_POSES = new Set<AuraPoseId>(
  AURA_POSE_OPTIONS.map((item) => item.value)
);
const VALID_WOLF_STYLES = new Set<WolfStyleId>(WOLF_STYLE_OPTIONS.map((item) => item.value));
const VALID_HAT_STYLES = new Set<HatStyle>(HAT_STYLES.map((item) => item.value));
const VALID_ACCESSORIES = new Set<AccessoryStyle>(ACCESSORY_OPTIONS.map((item) => item.value));

function isLightHex(hex: string): boolean {
  const cleaned = hex.replace('#', '');
  if (cleaned.length !== 6) return false;
  const r = parseInt(cleaned.slice(0, 2), 16);
  const g = parseInt(cleaned.slice(2, 4), 16);
  const b = parseInt(cleaned.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return false;
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.72;
}

function pickRandom<T>(items: readonly T[], exclude?: T): T {
  if (items.length === 1) return items[0];
  const pool =
    exclude !== undefined && items.length > 1
      ? items.filter((item) => item !== exclude)
      : items;
  const source = pool.length > 0 ? pool : items;
  return source[Math.floor(Math.random() * source.length)];
}

function getColorHex(item: (typeof SHIRT_COLORS)[number] | (typeof HAT_COLORS)[number]): string {
  const raw = item as unknown;
  if (typeof raw === 'string') return raw;
  if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    if (typeof obj.hex === 'string') return obj.hex;
    if (typeof obj.value === 'string') return obj.value;
    if (typeof obj.color === 'string') return obj.color;
  }
  return '#f59e0b';
}

function getHatStyleId(item: (typeof HAT_STYLES)[number]): PlayerAppearance['hatStyle'] {
  const raw = item as unknown;
  if (typeof raw === 'string') return raw as PlayerAppearance['hatStyle'];
  if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    if (typeof obj.id === 'string') return obj.id as PlayerAppearance['hatStyle'];
    if (typeof obj.value === 'string') return obj.value as PlayerAppearance['hatStyle'];
  }
  return 'none';
}

function getHatStyleLabel(item: (typeof HAT_STYLES)[number]): string {
  const raw = item as unknown;
  if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    if (typeof obj.label === 'string') return obj.label;
    if (typeof obj.name === 'string') return obj.name;
  }
  const id = String(getHatStyleId(item));
  return HAT_LABEL_MAP[id] ?? id;
}

function getDefaultAppearance(): PlayerAppearance {
  const fallback: PlayerAppearance = {
    shirtColor: SHIRT_COLORS.length > 0 ? getColorHex(SHIRT_COLORS[0]) : '#e11d48',
    hatStyle: HAT_STYLES.length > 0 ? getHatStyleId(HAT_STYLES[0]) : 'none',
    hatColor: HAT_COLORS.length > 0 ? getColorHex(HAT_COLORS[0]) : '#1e293b',
    characterModel: 'classic',
    wolfStyle: 'timber',
    skinColor: SKIN_COLORS[1] ?? '#f5cba7',
    accessory: 'none',
    characterSkin: 'none',
    auraPose: 'none',
    auraEmote: 'none',
  };

  try {
    const saved = localStorage.getItem(APPEARANCE_STORAGE_KEY);
    if (!saved) return fallback;
    const parsed = JSON.parse(saved) as Partial<PlayerAppearance>;
    const resolvedSkin =
      parsed.characterSkin && VALID_CHARACTER_SKINS.has(parsed.characterSkin)
        ? parsed.characterSkin
        : fallback.characterSkin;
    return {
      shirtColor:
        typeof parsed.shirtColor === 'string' && parsed.shirtColor.trim()
          ? parsed.shirtColor
          : fallback.shirtColor,
      hatStyle:
        parsed.hatStyle && VALID_HAT_STYLES.has(parsed.hatStyle)
          ? parsed.hatStyle
          : fallback.hatStyle,
      hatColor:
        typeof parsed.hatColor === 'string' && parsed.hatColor.trim()
          ? parsed.hatColor
          : fallback.hatColor,
      characterModel:
        parsed.characterModel && VALID_CHARACTER_MODELS.has(parsed.characterModel)
          ? parsed.characterModel
          : fallback.characterModel,
      wolfStyle:
        parsed.wolfStyle && VALID_WOLF_STYLES.has(parsed.wolfStyle)
          ? parsed.wolfStyle
          : fallback.wolfStyle,
      skinColor:
        typeof parsed.skinColor === 'string' && parsed.skinColor.trim()
          ? parsed.skinColor
          : fallback.skinColor,
      accessory:
        parsed.accessory && VALID_ACCESSORIES.has(parsed.accessory)
          ? parsed.accessory
          : fallback.accessory,
      characterSkin: resolvedSkin,
      ...(isDualFormSkin(resolvedSkin)
        ? { characterForm: parsed.characterForm === 1 ? 1 : 0 }
        : {}),
      auraPose:
        parsed.auraPose && VALID_AURA_POSES.has(parsed.auraPose)
          ? parsed.auraPose
          : fallback.auraPose,
      auraEmote: 'none',
    };
  } catch {
    return fallback;
  }
}

function getSavedName(): string {
  try {
    return (localStorage.getItem(NAME_STORAGE_KEY) || '').slice(0, 18);
  } catch {
    return '';
  }
}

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

type StudioTabId = 'character' | 'aura' | 'wolf' | 'accessories';
type SkinCategoryFilter = 'all' | 'anime_female' | 'aura_farming';

const SKIN_CATEGORY_TABS: ReadonlyArray<{ id: SkinCategoryFilter; label: string }> = [
  { id: 'all', label: 'Tất cả' },
  { id: 'anime_female', label: 'Anime Nữ' },
  { id: 'aura_farming', label: 'Aura-Farming' },
];

interface AppearancePickerProps {
  appearance: PlayerAppearance;
  onChange: (next: PlayerAppearance) => void;
  onChangePreviewMode: (mode: 'human' | 'wolf') => void;
  emoteMusicSnapshot?: EmoteMusicSnapshot;
  onSelectEmote?: (emoteId: AuraEmoteId) => void;
  compact?: boolean;
}

const AppearancePicker: React.FC<AppearancePickerProps> = ({
  appearance,
  onChange,
  onChangePreviewMode,
  emoteMusicSnapshot,
  onSelectEmote,
  compact = false,
}) => {
  const [activeTab, setActiveTab] = useState<StudioTabId>('character');
  const [skinCategory, setSkinCategory] = useState<SkinCategoryFilter>('all');

  const hatStyleOptions = useMemo(
    () =>
      HAT_STYLES.map((item) => ({
        id: getHatStyleId(item),
        label: getHatStyleLabel(item),
      })),
    []
  );

  const shirtColorHexes = useMemo(() => SHIRT_COLORS.map(getColorHex), []);
  const hatColorHexes = useMemo(() => HAT_COLORS.map(getColorHex), []);

  const currentModelId: CharacterModelId = appearance.characterModel ?? 'classic';
  const currentSkinId: CharacterSkinId = appearance.characterSkin ?? 'none';
  const currentAuraPose: AuraPoseId = appearance.auraPose ?? 'none';
  const currentAuraEmote: AuraEmoteId = appearance.auraEmote ?? 'none';
  const currentWolfStyle: WolfStyleId = appearance.wolfStyle ?? 'timber';
  const currentSkinColor = appearance.skinColor ?? (SKIN_COLORS[1] ?? '#f5cba7');
  const currentAccessory: AccessoryStyle = appearance.accessory ?? 'none';
  const hasHat = String(appearance.hatStyle) !== 'none';

  const activeModel = useMemo(
    () =>
      CHARACTER_MODEL_OPTIONS.find((item) => item.value === currentModelId) ??
      CHARACTER_MODEL_OPTIONS[0],
    [currentModelId]
  );

  const activeSkinMeta = useMemo(
    () =>
      CHARACTER_SKIN_OPTIONS.find((item) => item.value === currentSkinId) ??
      CHARACTER_SKIN_OPTIONS[0],
    [currentSkinId]
  );

  const activePoseMeta = useMemo(
    () => AURA_POSE_OPTIONS.find((item) => item.value === currentAuraPose) ?? AURA_POSE_OPTIONS[0],
    [currentAuraPose]
  );

  const activeEmoteMeta = useMemo(
    () =>
      AURA_EMOTE_OPTIONS.find((item) => item.value === currentAuraEmote) ?? AURA_EMOTE_OPTIONS[0],
    [currentAuraEmote]
  );

  const activeMusicTrackId =
    emoteMusicSnapshot?.activeTrackId ?? activeEmoteMeta?.trackId ?? null;
  const activeMusicTrack = activeMusicTrackId ? EMOTE_MUSIC_TRACKS[activeMusicTrackId] : null;
  const isMusicPlaying = Boolean(
    emoteMusicSnapshot?.isPlaying && emoteMusicSnapshot.activeTrackId
  );
  const showMusicBanner = Boolean(
    isMusicPlaying && activeMusicTrack && activeMusicTrack.kind !== 'sfx'
  );

  const filteredSkins = useMemo(() => {
    if (skinCategory === 'all') return CHARACTER_SKIN_OPTIONS;
    return CHARACTER_SKIN_OPTIONS.filter((skin) => skin.category === skinCategory);
  }, [skinCategory]);

  const dualFormMeta = isDualFormSkin(currentSkinId) ? DUAL_FORM_SKINS[currentSkinId] : null;
  const currentFormIndex: CharacterFormIndex = appearance.characterForm === 1 ? 1 : 0;

  const exclusiveEmotes = useMemo(
    () => AURA_EMOTE_OPTIONS.filter((opt) => opt.characterSkin === currentSkinId),
    [currentSkinId]
  );
  const universalEmotes = useMemo(
    () => AURA_EMOTE_OPTIONS.filter((opt) => !opt.characterSkin),
    []
  );
  const youtubeTracks = useMemo(
    () => Object.values(EMOTE_MUSIC_TRACKS).filter((track) => Boolean(track.youtubeUrl)),
    []
  );

  const handleSelectTab = (tab: StudioTabId) => {
    setActiveTab(tab);
    if (tab === 'wolf') {
      onChangePreviewMode('wolf');
    } else {
      onChangePreviewMode('human');
    }
  };

  return (
    <div className={compact ? 'space-y-3.5' : 'space-y-4'}>
      {/* 4-Tab Customization Studio Header */}
      <div
        role="tablist"
        aria-label="Tùy chỉnh ngoại hình 3D"
        className={`grid gap-1.5 rounded-xl border border-white/10 bg-slate-950/75 p-1 ${
          compact ? 'grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4' : 'grid-cols-2 sm:grid-cols-4'
        }`}
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'character'}
          onClick={() => handleSelectTab('character')}
          className={`min-h-[44px] flex ${
            compact ? 'flex-col xl:flex-row' : 'flex-col sm:flex-row'
          } items-center justify-center gap-1 sm:gap-1.5 rounded-lg px-2 py-1.5 text-[11px] sm:text-xs font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
            activeTab === 'character'
              ? 'bg-amber-500/20 text-amber-200 ring-1 ring-amber-400/50 shadow-sm shadow-amber-500/15'
              : 'text-slate-300 hover:bg-white/5 hover:text-white'
          }`}
        >
          <User className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="leading-tight text-center">Skin &amp; Nhân vật</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'aura'}
          onClick={() => handleSelectTab('aura')}
          className={`min-h-[44px] flex ${
            compact ? 'flex-col xl:flex-row' : 'flex-col sm:flex-row'
          } items-center justify-center gap-1 sm:gap-1.5 rounded-lg px-2 py-1.5 text-[11px] sm:text-xs font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
            activeTab === 'aura'
              ? 'bg-purple-500/25 text-purple-100 ring-1 ring-purple-400/55 shadow-sm shadow-purple-500/20'
              : 'text-slate-300 hover:bg-purple-500/10 hover:text-purple-200'
          }`}
        >
          <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="leading-tight text-center">Pose &amp; Emote</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'wolf'}
          onClick={() => handleSelectTab('wolf')}
          className={`min-h-[44px] flex ${
            compact ? 'flex-col xl:flex-row' : 'flex-col sm:flex-row'
          } items-center justify-center gap-1 sm:gap-1.5 rounded-lg px-2 py-1.5 text-[11px] sm:text-xs font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
            activeTab === 'wolf'
              ? 'bg-rose-500/25 text-rose-100 ring-1 ring-rose-400/55 shadow-sm shadow-rose-600/20'
              : 'text-slate-300 hover:bg-rose-500/10 hover:text-rose-200'
          }`}
        >
          <PawPrint className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="leading-tight text-center">Dạng Sói</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'accessories'}
          onClick={() => handleSelectTab('accessories')}
          className={`min-h-[44px] flex ${
            compact ? 'flex-col xl:flex-row' : 'flex-col sm:flex-row'
          } items-center justify-center gap-1 sm:gap-1.5 rounded-lg px-2 py-1.5 text-[11px] sm:text-xs font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
            activeTab === 'accessories'
              ? 'bg-amber-500/20 text-amber-200 ring-1 ring-amber-400/50 shadow-sm shadow-amber-500/15'
              : 'text-slate-300 hover:bg-white/5 hover:text-white'
          }`}
        >
          <Crown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="leading-tight text-center">Mũ &amp; Phụ kiện</span>
        </button>
      </div>

      {/* TAB 1: STYLIZED AURA-FARMING SKINS, CHARACTER MODEL, SKIN COLOR & SHIRT COLOR */}
      {activeTab === 'character' && (
        <div
          role="tabpanel"
          aria-label="Skin & Nhân vật"
          className={compact ? 'space-y-3.5' : 'space-y-4'}
        >
          <div>
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                Skin Nhân Vật
              </span>
              <span className="text-[11px] font-medium text-emerald-300">
                {activeSkinMeta.label}
              </span>
            </div>

            <div
              role="group"
              aria-label="Lọc danh mục skin"
              className="mb-2.5 flex flex-wrap gap-1.5"
            >
              {SKIN_CATEGORY_TABS.map((tab) => {
                const isCatActive = skinCategory === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    aria-pressed={isCatActive}
                    onClick={() => setSkinCategory(tab.id)}
                    className={`min-h-[36px] rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                      isCatActive
                        ? 'border-emerald-400/75 bg-emerald-500/20 text-emerald-100'
                        : 'border-white/10 bg-slate-950/60 text-slate-300 hover:border-white/25 hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className={compact ? 'grid grid-cols-2 gap-2' : 'grid grid-cols-2 gap-2 sm:grid-cols-3'}>
              {filteredSkins.map((skin) => {
                const active = currentSkinId === skin.value;
                return (
                  <button
                    key={skin.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      const boundSkin =
                        currentAuraEmote !== 'none'
                          ? EMOTE_CHARACTER_BINDINGS[currentAuraEmote]
                          : undefined;
                      const shouldResetEmote = Boolean(boundSkin && boundSkin !== skin.value);
                      if (shouldResetEmote) {
                        onSelectEmote?.('none');
                      }
                      const nextForm: CharacterFormIndex | undefined = isDualFormSkin(skin.value)
                        ? 0
                        : undefined;
                      if (skin.value !== 'none') {
                        onChange({
                          ...appearance,
                          characterSkin: skin.value,
                          characterForm: nextForm,
                          characterModel: 'classic',
                          hatStyle: 'none',
                          accessory: 'none',
                          skinColor: skin.skinColor ?? currentSkinColor,
                          shirtColor: skin.shirtColor ?? appearance.shirtColor,
                          ...(shouldResetEmote ? { auraEmote: 'none' } : {}),
                        });
                      } else {
                        onChange({
                          ...appearance,
                          characterSkin: 'none',
                          characterForm: undefined,
                          ...(shouldResetEmote ? { auraEmote: 'none' } : {}),
                        });
                      }
                      onChangePreviewMode('human');
                    }}
                    className={`relative min-h-[72px] flex flex-col items-start justify-between gap-1 rounded-xl border px-2.5 py-2 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                      active
                        ? 'border-emerald-400/85 bg-emerald-500/15 text-emerald-50 ring-1 ring-emerald-400/35 shadow-md shadow-emerald-950/35'
                        : 'border-white/10 bg-slate-950/60 text-slate-200 hover:border-white/25 hover:bg-slate-800/75'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-1.5">
                      <div className="flex min-w-0 items-center gap-1.5">
                        <span
                          className="h-3 w-3 shrink-0 rounded-full border border-white/40"
                          style={{
                            background: `linear-gradient(135deg, ${skin.accentColor}, ${skin.secondaryColor})`,
                            boxShadow: active ? `0 0 8px ${skin.accentColor}` : undefined,
                          }}
                          aria-hidden="true"
                        />
                        <span className="truncate text-xs font-bold leading-tight">
                          {skin.label}
                        </span>
                      </div>
                      {active && (
                        <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-emerald-400 text-slate-950">
                          <Check className="h-2.5 w-2.5 stroke-[3]" aria-hidden="true" />
                        </span>
                      )}
                    </div>
                    <span className="inline-flex items-center rounded-md border border-white/15 bg-white/5 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-slate-200">
                      {skin.tag}
                    </span>
                    <p className="line-clamp-2 text-[10px] leading-snug text-slate-300">
                      {skin.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {dualFormMeta && (
            <div className="rounded-xl border border-rose-400/35 bg-gradient-to-r from-rose-950/45 via-slate-900/80 to-amber-950/35 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-rose-100">
                  <RefreshCw className="h-3.5 w-3.5 text-rose-300" aria-hidden="true" />
                  <span>Xem trước Hình Dạng (2 Form)</span>
                </div>
                <span className="text-[11px] font-semibold text-amber-300">
                  {dualFormMeta.forms[currentFormIndex].label}
                </span>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {dualFormMeta.forms.map((formMeta, idx) => {
                  const formIdx = idx as CharacterFormIndex;
                  const active = currentFormIndex === formIdx;
                  return (
                    <button
                      key={formMeta.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        onChange({
                          ...appearance,
                          characterForm: formIdx,
                        });
                        onChangePreviewMode('human');
                      }}
                      className={`min-h-[48px] flex flex-col items-start justify-center gap-0.5 rounded-lg border px-2.5 py-2 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                        active
                          ? 'border-rose-400/80 bg-rose-500/20 text-rose-50 ring-1 ring-rose-400/35'
                          : 'border-white/10 bg-slate-950/65 text-slate-200 hover:border-rose-400/40'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-1.5">
                        <span className="text-xs font-bold">{formMeta.label}</span>
                        {active && <Check className="h-3.5 w-3.5 shrink-0 text-rose-300" aria-hidden="true" />}
                      </div>
                      <p className="text-[10px] leading-snug text-slate-300">{formMeta.description}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div>
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                Mẫu nhân vật 3D
              </span>
              <span className="text-[11px] font-medium text-amber-300">{activeModel.label}</span>
            </div>

            <div className={compact ? 'grid grid-cols-2 gap-2' : 'grid grid-cols-2 gap-2 sm:grid-cols-4'}>
              {CHARACTER_MODEL_OPTIONS.map((option) => {
                const active = currentModelId === option.value;
                const badgeText =
                  option.value === 'classic'
                    ? 'Cổ điển'
                    : option.tintable
                      ? 'Đổi màu'
                      : '3D Động';
                const badgeClass =
                  option.value === 'classic'
                    ? 'border-amber-400/30 bg-amber-500/15 text-amber-200'
                    : option.tintable
                      ? 'border-emerald-400/30 bg-emerald-500/15 text-emerald-200'
                      : 'border-indigo-400/30 bg-indigo-500/15 text-indigo-200';

                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      const isNonClassic = option.value !== 'classic';
                      const boundSkin =
                        currentAuraEmote !== 'none'
                          ? EMOTE_CHARACTER_BINDINGS[currentAuraEmote]
                          : undefined;
                      const shouldResetEmote = isNonClassic && Boolean(boundSkin);
                      if (shouldResetEmote) {
                        onSelectEmote?.('none');
                      }
                      onChange({
                        ...appearance,
                        characterModel: option.value,
                        ...(isNonClassic
                          ? {
                              characterSkin: 'none',
                              characterForm: undefined,
                              ...(shouldResetEmote ? { auraEmote: 'none' } : {}),
                            }
                          : {}),
                      });
                      onChangePreviewMode('human');
                    }}
                    className={`relative min-h-[58px] flex flex-col items-start justify-between gap-1.5 rounded-xl border px-2.5 py-2 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                      active
                        ? 'border-amber-400/80 bg-amber-500/15 text-amber-100 ring-1 ring-amber-400/30 shadow-md shadow-amber-950/30'
                        : 'border-white/10 bg-slate-950/60 text-slate-200 hover:border-white/25 hover:bg-slate-800/75'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-1">
                      <span className="truncate text-xs font-bold leading-tight">
                        {option.label}
                      </span>
                      {active && (
                        <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-amber-400 text-slate-950">
                          <Check className="h-2.5 w-2.5 stroke-[3]" aria-hidden="true" />
                        </span>
                      )}
                    </div>
                    <span
                      className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-semibold leading-none ${badgeClass}`}
                    >
                      {badgeText}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {!activeModel.tintable && (
            <div className="flex items-start gap-2 rounded-xl border border-indigo-400/25 bg-indigo-500/10 px-3 py-2 text-[11px] leading-relaxed text-indigo-200">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-300" aria-hidden="true" />
              <span>
                Mẫu <strong>{activeModel.label}</strong> sử dụng chất liệu 3D nguyên bản. Chọn{' '}
                <strong>Cổ điển</strong> hoặc mẫu gắn nhãn <strong>Đổi màu</strong> để tùy chỉnh màu
                da &amp; màu áo trực tiếp.
              </span>
            </div>
          )}

          <div
            className={
              activeModel.tintable ? 'opacity-100 transition-opacity' : 'opacity-65 transition-opacity'
            }
          >
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                Màu da
              </span>
              <span className="font-mono text-[11px] text-slate-400">
                {activeModel.tintable ? currentSkinColor : 'Chất liệu cố định'}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {SKIN_COLORS.map((hex) => {
                const active = currentSkinColor.toLowerCase() === hex.toLowerCase();
                const light = isLightHex(hex);
                return (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => onChange({ ...appearance, skinColor: hex })}
                    aria-label={`Chọn màu da ${hex}`}
                    aria-pressed={active}
                    className="group flex h-11 w-11 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                  >
                    <span
                      className={`flex h-9 w-9 items-center justify-center rounded-full border-2 transition-transform duration-150 ${
                        active
                          ? 'scale-110 border-amber-300 ring-2 ring-amber-400/50 shadow-lg shadow-amber-500/20'
                          : 'border-white/25 group-hover:scale-105 group-hover:border-white/60'
                      }`}
                      style={{ backgroundColor: hex }}
                    >
                      {active && (
                        <Check
                          className={`h-4 w-4 ${
                            light
                              ? 'text-slate-900'
                              : 'text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]'
                          }`}
                          aria-hidden="true"
                        />
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div
            className={
              activeModel.tintable ? 'opacity-100 transition-opacity' : 'opacity-65 transition-opacity'
            }
          >
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                Màu áo
              </span>
              <span className="font-mono text-[11px] text-slate-400">{appearance.shirtColor}</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {shirtColorHexes.map((hex) => {
                const active = appearance.shirtColor.toLowerCase() === hex.toLowerCase();
                return (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => onChange({ ...appearance, shirtColor: hex })}
                    aria-label={`Chọn màu áo ${hex}`}
                    aria-pressed={active}
                    className="group flex h-11 w-11 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                  >
                    <span
                      className={`flex h-9 w-9 items-center justify-center rounded-full border-2 transition-transform duration-150 ${
                        active
                          ? 'scale-110 border-amber-300 ring-2 ring-amber-400/50 shadow-lg shadow-amber-500/20'
                          : 'border-white/20 group-hover:scale-105 group-hover:border-white/55'
                      }`}
                      style={{ backgroundColor: hex }}
                    >
                      {active && (
                        <Check
                          className="h-4 w-4 text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]"
                          aria-hidden="true"
                        />
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: AURA-FARMING POSES & EMOTES + MUSIC */}
      {activeTab === 'aura' && (
        <div
          role="tabpanel"
          aria-label="Pose & Emote"
          className={compact ? 'space-y-3.5' : 'space-y-4'}
        >
          {showMusicBanner && activeMusicTrack && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-purple-400/45 bg-gradient-to-r from-purple-950/70 via-slate-900/85 to-amber-950/50 px-3 py-2.5 shadow-lg">
              <div className="flex min-w-0 items-center gap-2">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-purple-500/25 text-purple-200">
                  <Music className="h-4 w-4 animate-pulse motion-reduce:animate-none" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="rounded-full bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                      Đang phát nhạc
                    </span>
                    <span className="font-mono text-[10px] text-slate-300">
                      {activeMusicTrack.bpm} BPM
                    </span>
                  </div>
                  <p className="truncate text-xs font-bold text-white">
                    {activeMusicTrack.title}{' '}
                    <span className="font-normal text-slate-300">· {activeMusicTrack.artist}</span>
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  onSelectEmote?.('none');
                  onChange({ ...appearance, auraEmote: 'none' });
                }}
                className="min-h-[44px] inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-rose-400/50 bg-rose-500/20 px-3 py-1.5 text-xs font-bold text-rose-100 transition hover:bg-rose-500/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              >
                <Square className="h-3 w-3 fill-current" aria-hidden="true" />
                <span>Dừng nhạc</span>
              </button>
            </div>
          )}

          {/* 6 Aura-Farming Poses */}
          <div>
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                Tư thế Aura-Farming
              </span>
              <span className="text-[11px] font-medium text-amber-300">
                {activePoseMeta.label}
              </span>
            </div>

            <div className={compact ? 'grid grid-cols-1 gap-2' : 'grid grid-cols-1 gap-2 sm:grid-cols-2'}>
              {AURA_POSE_OPTIONS.map((option) => {
                const active = currentAuraPose === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      onChange({ ...appearance, auraPose: option.value });
                      onChangePreviewMode('human');
                    }}
                    className={`min-h-[56px] flex items-start gap-2.5 rounded-xl border px-3 py-2 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                      active
                        ? 'border-amber-400/80 bg-amber-500/15 text-amber-50 ring-1 ring-amber-400/35 shadow-md shadow-amber-950/30'
                        : 'border-white/10 bg-slate-950/65 text-slate-200 hover:border-amber-400/35 hover:bg-slate-900/85'
                    }`}
                  >
                    <span
                      className="mt-1 h-3 w-3 shrink-0 rounded-full border border-white/40"
                      style={{
                        backgroundColor: option.accentColor,
                        boxShadow: active ? `0 0 8px ${option.accentColor}` : undefined,
                      }}
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="truncate text-xs font-bold text-slate-100">
                          {option.label}
                        </span>
                        <div className="flex shrink-0 items-center gap-1">
                          <span className="rounded border border-white/10 bg-white/5 px-1.5 py-0.5 text-[10px] font-semibold text-slate-300">
                            {option.tag}
                          </span>
                          {active && (
                            <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-amber-400 text-slate-950">
                              <Check className="h-2.5 w-2.5 stroke-[3]" aria-hidden="true" />
                            </span>
                          )}
                        </div>
                      </div>
                      <p className="mt-0.5 text-[11px] leading-snug text-slate-300">
                        {option.description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Exclusive & Form-Shift Emotes for active skin */}
          {exclusiveEmotes.length > 0 && (
            <div className="rounded-xl border border-rose-400/35 bg-gradient-to-br from-rose-950/35 via-slate-950/80 to-purple-950/35 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-rose-200">
                  Emote Độc Quyền &amp; Chuyển Dạng
                </span>
                <span className="text-[11px] font-medium text-amber-300">
                  {activeSkinMeta.label}
                </span>
              </div>

              <div className={compact ? 'grid grid-cols-1 gap-2' : 'grid grid-cols-1 gap-2 sm:grid-cols-2'}>
                {exclusiveEmotes.map((option) => {
                  const active = currentAuraEmote === option.value;
                  const track = option.trackId ? EMOTE_MUSIC_TRACKS[option.trackId] : null;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={option.isFormToggle ? undefined : active}
                      onClick={() => {
                        onSelectEmote?.(option.value);
                        if (option.isFormToggle) {
                          const nextForm: CharacterFormIndex =
                            (appearance.characterForm ?? 0) === 0 ? 1 : 0;
                          onChange({
                            ...appearance,
                            characterForm: nextForm,
                            auraEmote: 'none',
                          });
                        } else {
                          onChange({ ...appearance, auraEmote: option.value });
                        }
                        onChangePreviewMode('human');
                      }}
                      className={`min-h-[56px] flex items-start gap-2.5 rounded-xl border px-3 py-2 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                        active
                          ? 'border-rose-400/85 bg-rose-500/20 text-rose-50 ring-1 ring-rose-400/35 shadow-md shadow-rose-950/40'
                          : 'border-white/10 bg-slate-950/75 text-slate-200 hover:border-rose-400/45 hover:bg-slate-900/90'
                      }`}
                    >
                      <span
                        className="mt-1 h-3 w-3 shrink-0 rounded-full border border-white/40"
                        style={{
                          backgroundColor: option.accentColor,
                          boxShadow: active ? `0 0 10px ${option.accentColor}` : undefined,
                        }}
                        aria-hidden="true"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="truncate text-xs font-bold text-slate-100">
                            {option.label}
                          </span>
                          {option.isFormToggle ? (
                            <span className="inline-flex items-center gap-1 rounded border border-amber-400/40 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-200">
                              <RefreshCw className="h-2.5 w-2.5" aria-hidden="true" />
                              Form {currentFormIndex}
                            </span>
                          ) : active ? (
                            <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-rose-400 text-slate-950">
                              <Check className="h-2.5 w-2.5 stroke-[3]" aria-hidden="true" />
                            </span>
                          ) : null}
                        </div>
                        {track && (
                          <div className="mt-0.5 inline-flex items-center gap-1 rounded border border-rose-400/30 bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-rose-200">
                            <Music className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                            <span className="truncate">{track.title}</span>
                          </div>
                        )}
                        <p className="mt-0.5 text-[11px] leading-snug text-slate-300">
                          {option.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Universal Aura Emotes with Music */}
          <div>
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                Emote &amp; Nhạc Nền
              </span>
              <span className="text-[11px] font-medium text-purple-300">
                {activeEmoteMeta.label}
              </span>
            </div>

            <div className={compact ? 'grid grid-cols-1 gap-2' : 'grid grid-cols-1 gap-2 sm:grid-cols-2'}>
              {universalEmotes.map((option) => {
                const active = currentAuraEmote === option.value;
                const track = option.trackId ? EMOTE_MUSIC_TRACKS[option.trackId] : null;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      onSelectEmote?.(option.value);
                      onChange({ ...appearance, auraEmote: option.value });
                      onChangePreviewMode('human');
                    }}
                    className={`min-h-[56px] flex items-start gap-2.5 rounded-xl border px-3 py-2 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                      active
                        ? 'border-purple-400/85 bg-purple-500/20 text-purple-50 ring-1 ring-purple-400/35 shadow-md shadow-purple-950/40'
                        : 'border-white/10 bg-slate-950/65 text-slate-200 hover:border-purple-400/40 hover:bg-slate-900/85'
                    }`}
                  >
                    <span
                      className="mt-1 h-3 w-3 shrink-0 rounded-full border border-white/40"
                      style={{
                        backgroundColor: option.accentColor,
                        boxShadow: active ? `0 0 10px ${option.accentColor}` : undefined,
                      }}
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="truncate text-xs font-bold text-slate-100">
                          {option.label}
                        </span>
                        {active && (
                          <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-purple-400 text-slate-950">
                            <Check className="h-2.5 w-2.5 stroke-[3]" aria-hidden="true" />
                          </span>
                        )}
                      </div>
                      {track && (
                        <div className="mt-0.5 inline-flex items-center gap-1 rounded border border-purple-400/30 bg-purple-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-purple-200">
                          <Music className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                          <span className="truncate">{track.title}</span>
                        </div>
                      )}
                      <p className="mt-0.5 text-[11px] leading-snug text-slate-300">
                        {option.description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* YouTube Track Reference Links */}
          {youtubeTracks.length > 0 && (
            <div className="rounded-xl border border-white/10 bg-slate-950/65 p-2.5">
              <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                <Music className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                <span>Nhạc gốc tham chiếu (YouTube)</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {youtubeTracks.map((track) => (
                  <a
                    key={track.id}
                    href={track.youtubeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[36px] inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-slate-900/80 px-2.5 py-1 text-[11px] font-medium text-slate-200 transition hover:border-amber-400/50 hover:text-amber-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                  >
                    <span
                      className="h-2 w-2 rounded-full shrink-0"
                      style={{ backgroundColor: track.accentColor }}
                      aria-hidden="true"
                    />
                    <span>
                      {track.title} — {track.artist}
                    </span>
                    <ExternalLink className="h-3 w-3 shrink-0 opacity-75" aria-hidden="true" />
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: WOLF FORM (5 3D WOLF STYLES) */}
      {activeTab === 'wolf' && (
        <div role="tabpanel" aria-label="Dạng Sói" className={compact ? 'space-y-3' : 'space-y-3.5'}>
          <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-gradient-to-r from-rose-950/60 via-slate-900/75 to-rose-950/40 px-3 py-2.5 text-xs leading-relaxed text-rose-100/95">
            <PawPrint className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
            <span>
              Khi vào vai Ma Sói, bạn sẽ hóa thành hình dạng Sói 3D này trong đêm săn mồi và màn lật
              bài cuối trận.
            </span>
          </div>

          <div className={compact ? 'grid grid-cols-1 gap-2' : 'grid grid-cols-1 gap-2 sm:grid-cols-2'}>
            {WOLF_STYLE_OPTIONS.map((option) => {
              const active = currentWolfStyle === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    onChange({ ...appearance, wolfStyle: option.value });
                    onChangePreviewMode('wolf');
                  }}
                  className={`min-h-[56px] flex items-start gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                    active
                      ? 'border-rose-400/85 bg-rose-500/15 text-rose-50 ring-1 ring-rose-400/35 shadow-md shadow-rose-950/40'
                      : 'border-white/10 bg-slate-950/65 text-slate-200 hover:border-rose-400/35 hover:bg-slate-900/85'
                  }`}
                >
                  <span
                    className="mt-1 h-3.5 w-3.5 shrink-0 rounded-full border border-white/40"
                    style={{
                      backgroundColor: option.accentColor,
                      boxShadow: active ? `0 0 10px ${option.accentColor}` : undefined,
                    }}
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-bold tracking-wide text-slate-100">
                        {option.label}
                      </span>
                      {active && (
                        <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-rose-500 text-white">
                          <Check className="h-2.5 w-2.5 stroke-[3]" aria-hidden="true" />
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[11px] leading-snug text-slate-300">
                      {option.description}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: HATS, HAT COLORS & ACCESSORIES */}
      {activeTab === 'accessories' && (
        <div
          role="tabpanel"
          aria-label="Mũ và Phụ kiện"
          className={compact ? 'space-y-3.5' : 'space-y-4'}
        >
          <div>
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                Kiểu mũ
              </span>
              <span className="text-[11px] font-medium text-amber-300">
                {hatStyleOptions.find((h) => h.id === appearance.hatStyle)?.label ??
                  String(appearance.hatStyle)}
              </span>
            </div>
            <div className={compact ? 'grid grid-cols-2 gap-2' : 'grid grid-cols-2 gap-2 sm:grid-cols-4'}>
              {hatStyleOptions.map((option) => {
                const active = appearance.hatStyle === option.id;
                return (
                  <button
                    key={String(option.id)}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      onChange({ ...appearance, hatStyle: option.id });
                      onChangePreviewMode('human');
                    }}
                    className={`min-h-[44px] rounded-xl border px-2.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                      active
                        ? 'border-amber-400/80 bg-amber-500/20 text-amber-200 ring-1 ring-amber-400/30 shadow-inner'
                        : 'border-white/10 bg-slate-950/65 text-slate-200 hover:border-white/25 hover:bg-slate-800/80'
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className={hasHat ? 'opacity-100 transition-opacity' : 'opacity-60 transition-opacity'}>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                Màu mũ
              </span>
              {!hasHat && <span className="text-[11px] text-slate-400">Chọn kiểu mũ để áp dụng</span>}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {hatColorHexes.map((hex) => {
                const active = appearance.hatColor.toLowerCase() === hex.toLowerCase();
                const light = isLightHex(hex);
                return (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => onChange({ ...appearance, hatColor: hex })}
                    aria-label={`Chọn màu mũ ${hex}`}
                    aria-pressed={active}
                    className="group flex h-11 w-11 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                  >
                    <span
                      className={`flex h-9 w-9 items-center justify-center rounded-full border-2 transition-transform duration-150 ${
                        active
                          ? 'scale-110 border-amber-300 ring-2 ring-amber-400/50'
                          : 'border-white/20 group-hover:scale-105 group-hover:border-white/55'
                      }`}
                      style={{ backgroundColor: hex }}
                    >
                      {active && (
                        <Check
                          className={`h-3.5 w-3.5 ${
                            light
                              ? 'text-slate-900'
                              : 'text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]'
                          }`}
                          aria-hidden="true"
                        />
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                Phụ kiện &amp; Hào quang
              </span>
              <span className="text-[11px] font-medium text-amber-300">
                {ACCESSORY_OPTIONS.find((item) => item.value === currentAccessory)?.label ?? 'Không'}
              </span>
            </div>
            <div className={compact ? 'grid grid-cols-2 gap-2' : 'grid grid-cols-2 gap-2 sm:grid-cols-3'}>
              {ACCESSORY_OPTIONS.map((option) => {
                const active = currentAccessory === option.value;
                const dotColor = ACCESSORY_ACCENT_MAP[option.value];
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      onChange({ ...appearance, accessory: option.value });
                      onChangePreviewMode('human');
                    }}
                    className={`min-h-[44px] flex items-center justify-center gap-2 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                      active
                        ? 'border-amber-400/80 bg-amber-500/20 text-amber-200 ring-1 ring-amber-400/30 shadow-inner'
                        : 'border-white/10 bg-slate-950/65 text-slate-200 hover:border-white/25 hover:bg-slate-800/80'
                    }`}
                  >
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full border border-white/35"
                      style={{
                        backgroundColor: dotColor,
                        boxShadow:
                          option.value !== 'none' && active ? `0 0 8px ${dotColor}` : undefined,
                      }}
                      aria-hidden="true"
                    />
                    <span className="truncate">{option.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const LobbyScreen: React.FC<LobbyScreenProps> = ({
  room,
  myPlayerId,
  connected,
  initialRoomCode,
  voiceSnapshot,
  gameVolume,
  emoteMusicSnapshot,
  onSelectEmote,
  onCreateRoom,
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
  const [playerName, setPlayerName] = useState<string>(getSavedName);
  const [appearance, setAppearance] = useState<PlayerAppearance>(getDefaultAppearance);
  const [previewMode, setPreviewMode] = useState<'human' | 'wolf'>('human');
  const [roomCodeInput, setRoomCodeInput] = useState<string>((initialRoomCode || '').toUpperCase());
  const [formError, setFormError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [publicUrl, setPublicUrl] = useState<string | null>(null);
  const [copiedPublicUrl, setCopiedPublicUrl] = useState(false);

  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const codeTimerRef = useRef<number | null>(null);
  const linkTimerRef = useRef<number | null>(null);
  const publicUrlTimerRef = useRef<number | null>(null);
  const hadRoomRef = useRef<boolean>(Boolean(room));

  useEffect(() => {
    if (initialRoomCode) {
      setRoomCodeInput(initialRoomCode.toUpperCase());
    }
  }, [initialRoomCode]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const isLocalHost =
      window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    if (!isLocalHost) return;

    let cancelled = false;
    let attempts = 0;
    const maxAttempts = 20;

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
        // Ignore transient fetch errors while tunnel starts
      }
      if (!cancelled && attempts < maxAttempts) {
        window.setTimeout(pollPublicUrl, 2000);
      }
    };

    pollPublicUrl();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (codeTimerRef.current) window.clearTimeout(codeTimerRef.current);
      if (linkTimerRef.current) window.clearTimeout(linkTimerRef.current);
      if (publicUrlTimerRef.current) window.clearTimeout(publicUrlTimerRef.current);
    };
  }, []);

  const myPlayer = useMemo(
    () => (room && myPlayerId ? room.players.find((p) => p.id === myPlayerId) ?? null : null),
    [room, myPlayerId]
  );

  useEffect(() => {
    if (hadRoomRef.current && !room) {
      setAppearance((prev) =>
        prev.auraEmote && prev.auraEmote !== 'none'
          ? { ...prev, auraEmote: 'none' }
          : prev
      );
    }
    hadRoomRef.current = Boolean(room);
  }, [room]);

  useEffect(() => {
    if (myPlayer?.appearance) {
      setAppearance((prev) => ({
        shirtColor: myPlayer.appearance.shirtColor || prev.shirtColor,
        hatStyle: myPlayer.appearance.hatStyle ?? prev.hatStyle,
        hatColor: myPlayer.appearance.hatColor || prev.hatColor,
        characterModel: myPlayer.appearance.characterModel ?? prev.characterModel ?? 'classic',
        wolfStyle: myPlayer.appearance.wolfStyle ?? prev.wolfStyle ?? 'timber',
        skinColor: myPlayer.appearance.skinColor ?? prev.skinColor ?? (SKIN_COLORS[1] ?? '#f5cba7'),
        accessory: myPlayer.appearance.accessory ?? prev.accessory ?? 'none',
        characterSkin: myPlayer.appearance.characterSkin ?? prev.characterSkin ?? 'none',
        characterForm: myPlayer.appearance.characterForm,
        auraPose: myPlayer.appearance.auraPose ?? prev.auraPose ?? 'none',
        auraEmote: myPlayer.appearance.auraEmote ?? 'none',
      }));
    }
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

  const handleNameChange = (value: string) => {
    const trimmedLength = value.slice(0, 18);
    setPlayerName(trimmedLength);
    if (formError) setFormError(null);
    try {
      localStorage.setItem(NAME_STORAGE_KEY, trimmedLength);
    } catch {
      // Ignore storage errors
    }
  };

  const handleAppearanceChange = (next: PlayerAppearance) => {
    setAppearance(next);
    try {
      const { auraEmote: _omitAuraEmote, ...persistable } = next;
      localStorage.setItem(APPEARANCE_STORAGE_KEY, JSON.stringify(persistable));
    } catch {
      // Ignore storage errors
    }
    if (room) {
      onUpdateAppearance(next);
    }
  };

  const handleRandomizeAppearance = () => {
    const modelIds = CHARACTER_MODEL_OPTIONS.map((item) => item.value);
    const skinIds = CHARACTER_SKIN_OPTIONS.map((item) => item.value);
    const poseIds = AURA_POSE_OPTIONS.map((item) => item.value);
    const wolfIds = WOLF_STYLE_OPTIONS.map((item) => item.value);
    const hatIds = HAT_STYLES.map((item) => item.value);
    const accessoryIds = ACCESSORY_OPTIONS.map((item) => item.value);

    const nextCharacterSkin = pickRandom(skinIds, appearance.characterSkin ?? 'none');
    const selectedSkinMeta = CHARACTER_SKIN_OPTIONS.find(
      (item) => item.value === nextCharacterSkin
    );
    const nextAuraPose = pickRandom(poseIds, appearance.auraPose ?? 'none');
    const nextModel =
      nextCharacterSkin !== 'none'
        ? 'classic'
        : pickRandom(
            modelIds,
            previewMode === 'human' ? (appearance.characterModel ?? 'classic') : undefined
          );
    const nextWolf = pickRandom(
      wolfIds,
      previewMode === 'wolf' ? (appearance.wolfStyle ?? 'timber') : undefined
    );
    const nextShirt =
      nextCharacterSkin !== 'none' && selectedSkinMeta?.shirtColor
        ? selectedSkinMeta.shirtColor
        : pickRandom(SHIRT_COLORS, appearance.shirtColor);
    const nextSkin =
      nextCharacterSkin !== 'none' && selectedSkinMeta?.skinColor
        ? selectedSkinMeta.skinColor
        : pickRandom(SKIN_COLORS, appearance.skinColor);
    const nonEmptyHats = hatIds.filter((h) => h !== 'none');
    const nextHat =
      nextCharacterSkin !== 'none' || Math.random() < 0.15 || nonEmptyHats.length === 0
        ? 'none'
        : pickRandom(nonEmptyHats, appearance.hatStyle);
    const nextHatColor = pickRandom(HAT_COLORS, appearance.hatColor);
    const nextAccessory =
      nextCharacterSkin !== 'none'
        ? 'none'
        : pickRandom(accessoryIds, appearance.accessory);

    if (appearance.auraEmote && appearance.auraEmote !== 'none') {
      onSelectEmote?.('none');
    }

    handleAppearanceChange({
      shirtColor: nextShirt,
      hatStyle: nextHat,
      hatColor: nextHatColor,
      characterModel: nextModel,
      wolfStyle: nextWolf,
      skinColor: nextSkin,
      accessory: nextAccessory,
      characterSkin: nextCharacterSkin,
      characterForm: isDualFormSkin(nextCharacterSkin) ? 0 : undefined,
      auraPose: nextAuraPose,
      auraEmote: 'none',
    });
  };

  const validateName = (): string | null => {
    const cleaned = playerName.trim();
    if (!cleaned) {
      setFormError('Vui lòng nhập tên hiển thị trước khi tiếp tục.');
      nameInputRef.current?.focus();
      return null;
    }
    return cleaned;
  };

  const handleCreateClick = () => {
    if (!connected) return;
    const cleaned = validateName();
    if (!cleaned) return;
    setFormError(null);
    onCreateRoom(cleaned, appearance);
  };

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!connected) return;
    const cleanedName = validateName();
    if (!cleanedName) return;

    const cleanedCode = roomCodeInput.trim().toUpperCase();
    if (!cleanedCode) {
      setFormError('Vui lòng nhập mã phòng bạn bè để tham gia.');
      return;
    }
    setFormError(null);
    onJoinRoom(cleanedCode, cleanedName, appearance);
  };

  const handleCopyCode = async () => {
    if (!room) return;
    const ok = await copyTextToClipboard(room.roomCode);
    if (ok) {
      setCopiedCode(true);
      if (codeTimerRef.current) window.clearTimeout(codeTimerRef.current);
      codeTimerRef.current = window.setTimeout(() => setCopiedCode(false), 2000);
    }
  };

  const handleCopyInviteLink = async () => {
    if (!room) return;
    const shareOrigin = publicUrl || window.location.origin;
    const inviteUrl = `${shareOrigin}?room=${room.roomCode}`;
    const ok = await copyTextToClipboard(inviteUrl);
    if (ok) {
      setCopiedLink(true);
      if (linkTimerRef.current) window.clearTimeout(linkTimerRef.current);
      linkTimerRef.current = window.setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  const handleCopyPublicUrl = async () => {
    if (!publicUrl) return;
    const ok = await copyTextToClipboard(publicUrl);
    if (ok) {
      setCopiedPublicUrl(true);
      if (publicUrlTimerRef.current) window.clearTimeout(publicUrlTimerRef.current);
      publicUrlTimerRef.current = window.setTimeout(() => setCopiedPublicUrl(false), 2000);
    }
  };

  const renderAtmosphericBackground = () => (
    <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
      <div className="absolute -top-40 left-1/2 h-[32rem] w-[48rem] -translate-x-1/2 rounded-full bg-indigo-600/20 blur-[130px]" />
      <div className="absolute -bottom-36 left-1/4 h-[28rem] w-[36rem] rounded-full bg-amber-600/15 blur-[130px]" />
      <div className="absolute right-0 top-1/3 h-[24rem] w-[28rem] rounded-full bg-orange-500/10 blur-[120px]" />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(99,102,241,0.08),transparent_55%),radial-gradient(circle_at_bottom,rgba(245,158,11,0.08),transparent_55%)]" />
    </div>
  );

  // ============================================================================
  // STATE A: LANDING (room === null)
  // ============================================================================
  if (!room) {
    return (
      <div className="relative h-full w-full overflow-y-auto bg-[#070A14] text-slate-100">
        {renderAtmosphericBackground()}

        <div className="relative z-10 mx-auto flex min-h-full w-full max-w-6xl flex-col justify-center px-4 py-6 sm:px-6 lg:px-8">
          <header className="mb-6 flex flex-col items-center justify-between gap-4 text-center sm:mb-8 md:flex-row md:text-left">
            <div className="flex items-center gap-3.5">
              <div className="relative flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-400/35 bg-gradient-to-br from-amber-500/25 via-orange-600/20 to-slate-900 shadow-lg shadow-amber-500/20">
                <Flame
                  className="h-7 w-7 text-amber-400 drop-shadow-[0_0_12px_rgba(251,191,36,0.65)]"
                  aria-hidden="true"
                />
              </div>
              <div>
                <h1 className="bg-gradient-to-r from-amber-200 via-orange-300 to-amber-500 bg-clip-text text-2xl font-black tracking-tight text-transparent sm:text-3xl">
                  MA SÓI 3D ONLINE
                </h1>
                <p className="text-xs text-slate-300 sm:text-sm">
                  Quây quần quanh ánh lửa trại — 23 vai trò, sự kiện &amp; voice chat trực tiếp
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2">
              {publicUrl && (
                <button
                  type="button"
                  onClick={handleCopyPublicUrl}
                  title={publicUrl}
                  className="min-h-[44px] inline-flex items-center gap-1.5 rounded-full border border-sky-400/35 bg-sky-500/15 px-3.5 py-2 text-xs font-semibold text-sky-200 backdrop-blur-md transition hover:border-sky-300/60 hover:bg-sky-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                >
                  {copiedPublicUrl ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                      <span className="text-emerald-200">Đã chép link Online!</span>
                    </>
                  ) : (
                    <>
                      <Link2 className="h-3.5 w-3.5 text-sky-300" aria-hidden="true" />
                      <span>Chép link Online gửi bạn bè</span>
                    </>
                  )}
                </button>
              )}

              <div
                className={`min-h-[40px] inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium backdrop-blur-md ${
                  connected
                    ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200'
                    : 'border-amber-500/35 bg-amber-500/10 text-amber-200'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`h-2 w-2 rounded-full ${
                    connected
                      ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]'
                      : 'animate-pulse motion-reduce:animate-none bg-amber-400'
                  }`}
                />
                {connected ? 'Đã kết nối máy chủ' : 'Đang kết nối...'}
              </div>
            </div>
          </header>

          <main className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <section className="rounded-2xl border border-white/10 bg-slate-900/75 p-5 shadow-2xl backdrop-blur-xl lg:col-span-7">
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-amber-400" aria-hidden="true" />
                  <h2 className="text-sm font-bold uppercase tracking-wider text-slate-100">
                    Tạo hình nhân vật 3D
                  </h2>
                </div>
                <span className="rounded-full border border-white/10 bg-slate-800/75 px-2.5 py-0.5 text-[11px] text-slate-300">
                  Xem trước trực tiếp
                </span>
              </div>

              <div className="relative mb-5 h-64 w-full sm:h-72">
                <AvatarPreview3D
                  appearance={appearance}
                  name={playerName.trim() || 'Người chơi'}
                  previewMode={previewMode}
                  onChangePreviewMode={setPreviewMode}
                  onRandomize={handleRandomizeAppearance}
                />
              </div>

              <div className="mb-5">
                <div className="mb-1.5 flex items-center justify-between">
                  <label
                    htmlFor="landing-player-name"
                    className="text-xs font-semibold uppercase tracking-wider text-slate-300"
                  >
                    Tên hiển thị
                  </label>
                  <span className="font-mono text-[11px] text-slate-400">{playerName.length}/18</span>
                </div>
                <input
                  ref={nameInputRef}
                  id="landing-player-name"
                  type="text"
                  maxLength={18}
                  value={playerName}
                  onChange={(e) => handleNameChange(e.target.value)}
                  placeholder="Nhập tên của bạn (VD: Thợ Săn Đêm)..."
                  className="min-h-[44px] w-full rounded-xl border border-white/15 bg-slate-950/80 px-4 py-2.5 text-sm font-medium text-white placeholder-slate-500 outline-none transition focus:border-amber-400/70 focus:ring-2 focus:ring-amber-500/25"
                />
              </div>

              <AppearancePicker
                appearance={appearance}
                onChange={handleAppearanceChange}
                onChangePreviewMode={setPreviewMode}
                emoteMusicSnapshot={emoteMusicSnapshot}
                onSelectEmote={onSelectEmote}
              />
            </section>

            <aside className="flex flex-col gap-5 lg:col-span-5">
              {formError && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-3 text-xs font-medium text-rose-100 backdrop-blur-md"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" aria-hidden="true" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="relative overflow-hidden rounded-2xl border border-amber-500/25 bg-gradient-to-br from-slate-900/85 via-slate-900/75 to-amber-950/35 p-6 shadow-2xl backdrop-blur-xl">
                <div className="mb-4 flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/20 text-amber-300 ring-1 ring-amber-400/30">
                    <Flame className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-white">Tạo Phòng Mới</h2>
                    <p className="text-xs text-slate-300">Làm chủ phòng &amp; tùy chỉnh luật chơi</p>
                  </div>
                </div>

                <p className="mb-5 text-xs leading-relaxed text-slate-200">
                  Mở một bàn lửa trại mới cho 5 đến 20 người chơi. Tùy chỉnh 23 vai trò, 9 sự kiện ngày/đêm,
                  voice chat WebRTC trực tiếp hoặc thêm Bot để thử nghiệm ngay.
                </p>

                <button
                  type="button"
                  onClick={handleCreateClick}
                  disabled={!connected}
                  className="min-h-[48px] flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 px-5 py-3.5 text-sm font-bold text-slate-950 shadow-lg shadow-amber-500/25 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
                >
                  <Plus className="h-4 w-4 stroke-[2.5]" aria-hidden="true" />
                  <span>Tạo Phòng Mới</span>
                </button>
              </div>

              <form
                onSubmit={handleJoinSubmit}
                className="rounded-2xl border border-white/10 bg-slate-900/75 p-6 shadow-2xl backdrop-blur-xl"
              >
                <div className="mb-4 flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/20 text-indigo-300 ring-1 ring-indigo-400/30">
                    <Users className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-white">Vào Phòng Bạn Bè</h2>
                    <p className="text-xs text-slate-300">Nhập mã phòng để ngồi vào bàn</p>
                  </div>
                </div>

                <div className="mb-4">
                  <label
                    htmlFor="join-room-code"
                    className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300"
                  >
                    Mã phòng
                  </label>
                  <input
                    id="join-room-code"
                    type="text"
                    value={roomCodeInput}
                    onChange={(e) => {
                      const next = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
                      setRoomCodeInput(next);
                      if (formError) setFormError(null);
                    }}
                    placeholder="VD: WOLF88"
                    className="min-h-[48px] w-full rounded-xl border border-white/15 bg-slate-950/85 px-4 py-3 text-center font-mono text-lg font-bold tracking-[0.25em] text-amber-200 uppercase placeholder:text-sm placeholder:font-normal placeholder:tracking-normal placeholder:text-slate-500 outline-none transition focus:border-indigo-400/70 focus:ring-2 focus:ring-indigo-500/25"
                  />
                </div>

                <button
                  type="submit"
                  disabled={!connected}
                  className="min-h-[48px] flex w-full items-center justify-center gap-2 rounded-xl border border-indigo-400/40 bg-indigo-500/25 px-5 py-3 text-sm font-bold text-indigo-100 transition hover:border-indigo-400/70 hover:bg-indigo-500/35 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                >
                  <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                  <span>Tham Gia</span>
                </button>
              </form>

              <div className="grid grid-cols-3 gap-2.5 rounded-2xl border border-white/10 bg-slate-900/55 p-3.5 text-center backdrop-blur-md">
                <div>
                  <div className="text-sm font-bold text-amber-300">5 - 20</div>
                  <div className="text-[11px] text-slate-300">Người chơi</div>
                </div>
                <div className="border-x border-white/10">
                  <div className="text-sm font-bold text-indigo-300">23 Vai</div>
                  <div className="text-[11px] text-slate-300">9 Sự kiện 3D</div>
                </div>
                <div>
                  <div className="text-sm font-bold text-emerald-300">Voice</div>
                  <div className="text-[11px] text-slate-300">WebRTC &amp; Bot</div>
                </div>
              </div>
            </aside>
          </main>
        </div>
      </div>
    );
  }

  // ============================================================================
  // STATE B: WAITING ROOM (room !== null)
  // ============================================================================
  const isHost = Boolean(myPlayerId && room.hostId === myPlayerId);
  const playerCount = room.players.length;
  const canStart =
    playerCount >= MIN_PLAYERS &&
    connected &&
    (room.settings.setupMode === 'AUTO' || room.setupSummary.isValidToStart);
  const settings = room.settings;

  return (
    <div className="relative h-full w-full overflow-y-auto bg-[#070A14] text-slate-100">
      {renderAtmosphericBackground()}

      <div className="relative z-10 mx-auto flex min-h-full w-full max-w-7xl flex-col px-3.5 py-4 pb-24 sm:px-6 sm:py-5 lg:pb-6 lg:px-8">
        {/* Waiting Room Header Bar */}
        <header className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-slate-900/80 px-4 py-3 shadow-xl backdrop-blur-xl sm:px-5">
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
            <div className="flex items-center gap-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-400/35 bg-amber-500/15">
                <Flame className="h-5 w-5 text-amber-400" aria-hidden="true" />
              </div>
              <span className="hidden text-sm font-black tracking-wide text-amber-200 sm:inline">
                MA SÓI 3D
              </span>
            </div>

            <div className="h-6 w-px bg-white/10 hidden sm:block" aria-hidden="true" />

            <div className="flex items-center gap-2 rounded-xl border border-amber-400/35 bg-slate-950/85 px-3 py-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                Mã phòng
              </span>
              <span className="font-mono text-base font-black tracking-[0.2em] text-amber-300">
                {room.roomCode}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopyCode}
                className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-slate-800/85 px-3 py-2 text-xs font-semibold text-slate-100 transition hover:border-amber-400/40 hover:text-amber-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              >
                {copiedCode ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                    <span className="text-emerald-200">Đã chép mã</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Chép mã</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleCopyInviteLink}
                title={
                  publicUrl
                    ? `${publicUrl}?room=${room.roomCode}`
                    : `${window.location.origin}?room=${room.roomCode}`
                }
                className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-indigo-400/30 bg-indigo-500/15 px-3 py-2 text-xs font-semibold text-indigo-100 transition hover:border-indigo-400/60 hover:bg-indigo-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              >
                {copiedLink ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                    <span className="text-emerald-200">Đã chép link</span>
                  </>
                ) : (
                  <>
                    <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{publicUrl ? 'Link mời Online' : 'Link mời'}</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!connected && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/35 bg-amber-500/15 px-3 py-1.5 text-xs font-medium text-amber-200">
                <span
                  aria-hidden="true"
                  className="h-2 w-2 animate-pulse motion-reduce:animate-none rounded-full bg-amber-400"
                />
                Đang kết nối lại...
              </span>
            )}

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

            <button
              type="button"
              onClick={onLeaveRoom}
              className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-500/15 px-3.5 py-2 text-xs font-semibold text-rose-100 transition hover:border-rose-400/60 hover:bg-rose-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>Rời phòng</span>
            </button>
          </div>
        </header>

        {/* Main 3-Column Waiting Room Layout */}
        <div className="grid flex-1 grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Left Column: Avatar Preview & Appearance */}
          <section className="flex flex-col rounded-2xl border border-white/10 bg-slate-900/75 p-4 shadow-2xl backdrop-blur-xl sm:p-5 lg:col-span-4">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-amber-400" aria-hidden="true" />
                <h2 className="text-sm font-bold uppercase tracking-wider text-slate-100">
                  Nhân vật của bạn
                </h2>
              </div>
              <span className="truncate max-w-[140px] text-xs font-semibold text-amber-300">
                {myPlayer?.name || playerName}
              </span>
            </div>

            <div className="relative mb-4 h-60 w-full sm:h-64">
              <AvatarPreview3D
                appearance={appearance}
                name={myPlayer?.name || playerName || 'Người chơi'}
                previewMode={previewMode}
                onChangePreviewMode={setPreviewMode}
                onRandomize={handleRandomizeAppearance}
              />
            </div>

            <AppearancePicker
              appearance={appearance}
              onChange={handleAppearanceChange}
              onChangePreviewMode={setPreviewMode}
              emoteMusicSnapshot={emoteMusicSnapshot}
              onSelectEmote={onSelectEmote}
              compact
            />
          </section>

          {/* Middle Column: Player List & Test Bot Controls */}
          <section className="flex flex-col rounded-2xl border border-white/10 bg-slate-900/75 p-4 shadow-2xl backdrop-blur-xl sm:p-5 lg:col-span-4">
            <div className="mb-3.5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-indigo-400" aria-hidden="true" />
                <h2 className="text-sm font-bold uppercase tracking-wider text-slate-100">
                  Danh sách người chơi
                </h2>
              </div>
              <span className="rounded-full border border-indigo-400/35 bg-indigo-500/15 px-2.5 py-0.5 font-mono text-xs font-bold tabular-nums text-indigo-200">
                {playerCount} / {MAX_PLAYERS}
              </span>
            </div>

            <div className="flex-1 space-y-2 overflow-y-auto pr-1 max-h-[420px] lg:max-h-[480px]">
              {room.players.map((player, index) => {
                const isPlayerHost = player.id === room.hostId;
                const isMe = player.id === myPlayerId;
                const seatNumber =
                  typeof player.seatIndex === 'number' ? player.seatIndex + 1 : index + 1;
                const shirtColor = player.appearance?.shirtColor || '#64748b';
                const isSpeaking = Boolean(voiceSnapshot.speakingPeers[player.id]);

                return (
                  <div
                    key={player.id}
                    className={`flex items-center justify-between gap-2.5 rounded-xl border px-3 py-2.5 transition ${
                      isSpeaking
                        ? 'border-emerald-400/70 bg-emerald-950/30'
                        : isMe
                          ? 'border-amber-400/45 bg-amber-500/10'
                          : 'border-white/10 bg-slate-950/60 hover:border-white/20'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-slate-800 font-mono text-[11px] font-bold text-slate-300">
                        #{seatNumber}
                      </span>

                      <span
                        className="h-3.5 w-3.5 shrink-0 rounded-full border border-white/30 shadow-sm"
                        style={{ backgroundColor: shirtColor }}
                        aria-hidden="true"
                      />

                      <span className="truncate text-sm font-semibold text-slate-100">
                        {player.name}
                      </span>

                      <div className="flex shrink-0 items-center gap-1">
                        {isSpeaking && (
                          <span
                            title="Đang nói"
                            className="inline-flex items-center gap-0.5 rounded-md border border-emerald-400/50 bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-200"
                          >
                            <Volume2 className="h-3 w-3" aria-hidden="true" />
                          </span>
                        )}
                        {isPlayerHost && (
                          <span
                            title="Chủ phòng"
                            className="inline-flex items-center gap-0.5 rounded-md border border-amber-400/40 bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300"
                          >
                            <Crown className="h-3 w-3" aria-hidden="true" />
                          </span>
                        )}
                        {isMe && (
                          <span className="rounded-md border border-emerald-400/35 bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-200">
                            Bạn
                          </span>
                        )}
                        {player.isBot && (
                          <span className="inline-flex items-center gap-0.5 rounded-md border border-cyan-400/35 bg-cyan-500/15 px-1.5 py-0.5 text-[10px] font-bold text-cyan-200">
                            <Bot className="h-3 w-3" aria-hidden="true" />
                            BOT
                          </span>
                        )}
                      </div>
                    </div>

                    {isHost && player.isBot && (
                      <button
                        type="button"
                        onClick={() => onRemoveBot(player.id)}
                        aria-label={`Xóa Bot ${player.name}`}
                        title="Xóa Bot này"
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-rose-500/30 bg-rose-500/15 text-rose-200 transition hover:border-rose-400/60 hover:bg-rose-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {isHost && playerCount < MAX_PLAYERS && (
              <div className="mt-4 pt-3 border-t border-white/10">
                <button
                  type="button"
                  onClick={onAddBot}
                  disabled={!connected}
                  className="min-h-[44px] flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-cyan-400/45 bg-cyan-500/15 px-4 py-2.5 text-xs font-bold text-cyan-100 transition hover:border-cyan-400/75 hover:bg-cyan-500/25 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                >
                  <Bot className="h-4 w-4" aria-hidden="true" />
                  <Plus className="h-3.5 w-3.5 -ml-1" aria-hidden="true" />
                  <span>Thêm Bot (Thử nghiệm)</span>
                </button>
              </div>
            )}
          </section>

          {/* Right Column: Host Settings & Start Game */}
          <section className="flex flex-col justify-between rounded-2xl border border-white/10 bg-slate-900/75 p-4 shadow-2xl backdrop-blur-xl sm:p-5 lg:col-span-4">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Settings className="h-4 w-4 text-amber-400" aria-hidden="true" />
                  <h2 className="text-sm font-bold uppercase tracking-wider text-slate-100">
                    Cài đặt ván đấu
                  </h2>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    isHost
                      ? 'border border-amber-400/40 bg-amber-500/15 text-amber-200'
                      : 'border border-white/15 bg-slate-800/80 text-slate-300'
                  }`}
                >
                  {isHost ? 'Quyền chủ phòng' : 'Chỉ xem'}
                </span>
              </div>

              <LobbyRoleSetup
                settings={settings}
                setupSummary={room.setupSummary}
                playerCount={playerCount}
                isHost={isHost}
                onUpdateSettings={onUpdateSettings}
                onApplyPreset={onApplyPreset}
                onRerollRoles={onRerollRoles}
                onAutoFillHybrid={onAutoFillHybrid}
                onImportConfig={onImportConfig}
              />

              {/* Timers */}
              <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3.5 space-y-3">
                <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-300">
                  <Clock className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                  <span>Thời gian các pha</span>
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="text-slate-200">Thảo luận</span>
                    <span className="font-mono font-bold tabular-nums text-amber-300">
                      {settings.discussionTimeSec}s
                    </span>
                  </div>
                  <div className="grid grid-cols-5 gap-2">
                    {DISCUSSION_OPTIONS.map((sec) => {
                      const active = settings.discussionTimeSec === sec;
                      return (
                        <button
                          key={sec}
                          type="button"
                          disabled={!isHost}
                          onClick={() => isHost && onUpdateSettings({ discussionTimeSec: sec })}
                          className={`min-h-[44px] rounded-lg py-1 font-mono text-[11px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                            active
                              ? 'border border-amber-400/75 bg-amber-500/20 text-amber-200'
                              : 'border border-white/10 bg-slate-900/75 text-slate-300 hover:border-white/25 hover:text-white'
                          } ${!isHost ? 'cursor-default opacity-75' : ''}`}
                        >
                          {sec}s
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="text-slate-200">Hành động đêm</span>
                    <span className="font-mono font-bold tabular-nums text-indigo-300">
                      {settings.nightActionTimeSec}s
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    {NIGHT_OPTIONS.map((sec) => {
                      const active = settings.nightActionTimeSec === sec;
                      return (
                        <button
                          key={sec}
                          type="button"
                          disabled={!isHost}
                          onClick={() => isHost && onUpdateSettings({ nightActionTimeSec: sec })}
                          className={`min-h-[44px] rounded-lg py-1 font-mono text-[11px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                            active
                              ? 'border border-indigo-400/75 bg-indigo-500/25 text-indigo-200'
                              : 'border border-white/10 bg-slate-900/75 text-slate-300 hover:border-white/25 hover:text-white'
                          } ${!isHost ? 'cursor-default opacity-75' : ''}`}
                        >
                          {sec}s
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="text-slate-200">Bỏ phiếu</span>
                    <span className="font-mono font-bold tabular-nums text-orange-300">
                      {settings.votingTimeSec}s
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    {VOTING_OPTIONS.map((sec) => {
                      const active = settings.votingTimeSec === sec;
                      return (
                        <button
                          key={sec}
                          type="button"
                          disabled={!isHost}
                          onClick={() => isHost && onUpdateSettings({ votingTimeSec: sec })}
                          className={`min-h-[44px] rounded-lg py-1 font-mono text-[11px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                            active
                              ? 'border border-orange-400/75 bg-orange-500/20 text-orange-200'
                              : 'border border-white/10 bg-slate-900/75 text-slate-300 hover:border-white/25 hover:text-white'
                          } ${!isHost ? 'cursor-default opacity-75' : ''}`}
                        >
                          {sec}s
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Reveal Role on Death Toggle */}
              <div className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-slate-950/60 px-3.5 py-3">
                <div>
                  <div className="text-xs font-semibold text-slate-100">
                    Tiết lộ vai trò khi bị loại
                  </div>
                  <div className="text-[11px] text-slate-300">
                    {settings.revealRoleOnDeath
                      ? 'Hiển thị vai trò thật của người chết'
                      : 'Ẩn bí mật vai trò cho đến hết ván'}
                  </div>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.revealRoleOnDeath}
                  aria-label="Tiết lộ vai trò khi bị loại"
                  disabled={!isHost}
                  onClick={() =>
                    isHost && onUpdateSettings({ revealRoleOnDeath: !settings.revealRoleOnDeath })
                  }
                  className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                    settings.revealRoleOnDeath
                      ? 'border-amber-400/70 bg-amber-500'
                      : 'border-white/15 bg-slate-800'
                  } ${!isHost ? 'cursor-default opacity-75' : 'cursor-pointer'}`}
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                      settings.revealRoleOnDeath ? 'translate-x-5' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            </div>

            {/* Desktop Start Game / Waiting Footer */}
            <div className="hidden lg:block mt-5 pt-4 border-t border-white/10">
              {isHost ? (
                <div className="space-y-2">
                  <button
                    type="button"
                    disabled={!canStart}
                    onClick={onStartGame}
                    className="min-h-[48px] flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 px-5 py-3.5 text-sm font-black uppercase tracking-wide text-slate-950 shadow-lg shadow-amber-500/25 transition hover:brightness-110 disabled:cursor-not-allowed disabled:from-slate-700 disabled:via-slate-700 disabled:to-slate-700 disabled:text-slate-400 disabled:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
                  >
                    <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                    <span>Bắt đầu game</span>
                  </button>

                  {playerCount < MIN_PLAYERS && (
                    <div className="flex items-center justify-center gap-1.5 text-center text-xs font-medium text-amber-200">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Cần tối thiểu {MIN_PLAYERS} người chơi để bắt đầu</span>
                    </div>
                  )}
                </div>
              ) : (
                <div className="rounded-xl border border-indigo-400/30 bg-indigo-500/10 px-4 py-3 text-center">
                  <div className="text-xs font-semibold text-indigo-100">
                    Đang chờ chủ phòng bắt đầu ván đấu...
                  </div>
                  {playerCount < MIN_PLAYERS && (
                    <div className="mt-1 text-[11px] text-amber-200">
                      Cần tối thiểu {MIN_PLAYERS} người chơi ({playerCount}/{MIN_PLAYERS})
                    </div>
                  )}
                </div>
              )}
            </div>
          </section>
        </div>
      </div>

      {/* Sticky Mobile Start CTA Bar */}
      <div className="lg:hidden fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-[#070A14]/[0.92] px-4 py-3 pb-safe backdrop-blur-xl">
        {isHost ? (
          <div className="flex items-center gap-3 max-w-xl mx-auto">
            <div className="min-w-0 flex-1 text-xs">
              <div className="font-semibold text-slate-100 tabular-nums">
                {playerCount}/{MAX_PLAYERS} người chơi
              </div>
              {playerCount < MIN_PLAYERS ? (
                <div className="truncate text-[11px] text-amber-300">
                  Cần tối thiểu {MIN_PLAYERS} người
                </div>
              ) : !canStart ? (
                <div className="truncate text-[11px] text-rose-300">
                  Kiểm tra lại cấu hình vai trò
                </div>
              ) : (
                <div className="truncate text-[11px] text-emerald-300">Sẵn sàng khai cuộc</div>
              )}
            </div>
            <button
              type="button"
              disabled={!canStart}
              onClick={onStartGame}
              className="min-h-[44px] shrink-0 inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 px-5 py-2.5 text-sm font-black uppercase tracking-wide text-slate-950 shadow-lg shadow-amber-500/25 transition hover:brightness-110 disabled:cursor-not-allowed disabled:from-slate-700 disabled:via-slate-700 disabled:to-slate-700 disabled:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
            >
              <Play className="h-4 w-4 fill-current" aria-hidden="true" />
              <span>Bắt đầu</span>
            </button>
          </div>
        ) : (
          <div className="mx-auto max-w-xl text-center text-xs font-semibold text-indigo-200">
            Đang chờ chủ phòng bắt đầu ván đấu ({playerCount}/{MIN_PLAYERS}+ người chơi)...
          </div>
        )}
      </div>
    </div>
  );
};

export default LobbyScreen;
