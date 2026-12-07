import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  Check,
  Crown,
  ExternalLink,
  Info,
  Music,
  PawPrint,
  RefreshCw,
  Search,
  Sparkles,
  Square,
  User,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { AvatarPreview3D } from './AvatarPreview3D';
import {
  GameBadge,
  GameButton,
  GameInput,
  GamePanel,
  GameSlider,
  GameTabs,
  type GameTabItem,
} from '../ui';
import { useGameApp } from '../../stores/gameAppContext';
import type {
  AccessoryStyle,
  AuraEmoteId,
  AuraPoseId,
  CharacterFormIndex,
  CharacterModelId,
  CharacterSkinId,
  HatStyle,
  PlayerAppearance,
  WolfStyleId,
} from '../../types/game';
import {
  ACCESSORY_OPTIONS,
  AURA_EMOTE_OPTIONS,
  AURA_POSE_OPTIONS,
  CHARACTER_MODEL_OPTIONS,
  CHARACTER_SIGNATURE_META,
  CHARACTER_SKIN_OPTIONS,
  DUAL_FORM_SKINS,
  EMOTE_CHARACTER_BINDINGS,
  EMOTE_MUSIC_TRACKS,
  HAT_COLORS,
  HAT_STYLES,
  SHIRT_COLORS,
  SKIN_COLORS,
  WOLF_STYLE_OPTIONS,
  isDualFormSkin,
  type SignatureEmoteSpec,
} from '../../config/constants';
import { emoteMusicService, type EmoteMusicSnapshot } from '../../services/emoteMusicService';
import { getCharacterPortraitUrl } from '../../config/animeArt';
import { emoteVoiceService } from '../../services/emoteVoiceService';

export const NAME_STORAGE_KEY = 'masoi3d_player_name';
export const APPEARANCE_STORAGE_KEY = 'masoi3d_player_appearance';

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
  none: '#786753',
  lantern: '#E5B33A',
  cape: '#C93B2B',
  aura_ember: '#D98A00',
  aura_moon: '#256FA8',
};

const VALID_CHARACTER_MODELS = new Set<CharacterModelId>(CHARACTER_MODEL_OPTIONS.map((i) => i.value));
const VALID_CHARACTER_SKINS = new Set<CharacterSkinId>(CHARACTER_SKIN_OPTIONS.map((i) => i.value));
const VALID_AURA_POSES = new Set<AuraPoseId>(AURA_POSE_OPTIONS.map((i) => i.value));
const VALID_WOLF_STYLES = new Set<WolfStyleId>(WOLF_STYLE_OPTIONS.map((i) => i.value));
const VALID_HAT_STYLES = new Set<HatStyle>(HAT_STYLES.map((i) => i.value));
const VALID_ACCESSORIES = new Set<AccessoryStyle>(ACCESSORY_OPTIONS.map((i) => i.value));

function isLightHex(hex: string): boolean {
  const cleaned = hex.replace('#', '');
  if (cleaned.length !== 6) return false;
  const r = parseInt(cleaned.slice(0, 2), 16);
  const g = parseInt(cleaned.slice(2, 4), 16);
  const b = parseInt(cleaned.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return false;
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.72;
}

function pickRandom<T>(items: readonly T[], exclude?: T): T {
  if (items.length === 1) return items[0];
  const pool = exclude !== undefined && items.length > 1 ? items.filter((i) => i !== exclude) : items;
  const src = pool.length > 0 ? pool : items;
  return src[Math.floor(Math.random() * src.length)];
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
  return '#E5B33A';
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

export function getDefaultAppearance(): PlayerAppearance {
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

export function getSavedName(): string {
  try {
    return (localStorage.getItem(NAME_STORAGE_KEY) || '').slice(0, 18);
  } catch {
    return '';
  }
}

export function createRandomizedAppearance(
  appearance: PlayerAppearance,
  previewMode: 'human' | 'wolf'
): PlayerAppearance {
  const modelIds = CHARACTER_MODEL_OPTIONS.map((i) => i.value);
  const skinIds = CHARACTER_SKIN_OPTIONS.map((i) => i.value);
  const poseIds = AURA_POSE_OPTIONS.map((i) => i.value);
  const wolfIds = WOLF_STYLE_OPTIONS.map((i) => i.value);
  const hatIds = HAT_STYLES.map((i) => i.value);
  const accessoryIds = ACCESSORY_OPTIONS.map((i) => i.value);

  const nextCharacterSkin = pickRandom(skinIds, appearance.characterSkin ?? 'none');
  const selectedSkinMeta = CHARACTER_SKIN_OPTIONS.find((i) => i.value === nextCharacterSkin);
  const nextAuraPose = pickRandom(poseIds, appearance.auraPose ?? 'none');
  const nextModel =
    nextCharacterSkin !== 'none'
      ? 'classic'
      : pickRandom(modelIds, previewMode === 'human' ? (appearance.characterModel ?? 'classic') : undefined);
  const nextWolf = pickRandom(wolfIds, previewMode === 'wolf' ? (appearance.wolfStyle ?? 'timber') : undefined);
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
    nextCharacterSkin !== 'none' ? 'none' : pickRandom(accessoryIds, appearance.accessory);

  return {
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
  };
}

export function resolveSelectedCharacterLabel(appearance: PlayerAppearance): string {
  const skinId = appearance.characterSkin ?? 'none';
  if (skinId !== 'none') {
    const skinMeta = CHARACTER_SKIN_OPTIONS.find((item) => item.value === skinId);
    if (skinMeta) {
      if (skinMeta.forms) {
        const idx = appearance.characterForm === 1 ? 1 : 0;
        return `${skinMeta.label} (${skinMeta.forms[idx].label})`;
      }
      return skinMeta.label;
    }
  }
  const modelId = appearance.characterModel ?? 'classic';
  return CHARACTER_MODEL_OPTIONS.find((item) => item.value === modelId)?.label ?? 'Cổ điển';
}

type StudioTabId = 'character' | 'aura' | 'wolf' | 'accessories';
type SkinCategoryFilter = 'all' | 'anime_female' | 'aura_farming' | 'classic';
type SignatureCategoryFilter = 'all' | 'aura_farming' | 'anime_female';

const SKIN_CATEGORY_TABS: ReadonlyArray<{ id: SkinCategoryFilter; label: string }> = [
  { id: 'all', label: 'Tất cả' },
  { id: 'anime_female', label: 'Anime Nữ' },
  { id: 'aura_farming', label: 'Aura Nam' },
  { id: 'classic', label: 'Cơ bản' },
];

const SIGNATURE_CATEGORY_TABS: ReadonlyArray<{ id: SignatureCategoryFilter; label: string }> = [
  { id: 'all', label: 'Tất cả (23)' },
  { id: 'aura_farming', label: 'Aura Nam (8)' },
  { id: 'anime_female', label: 'Anime Nữ (15)' },
];

const ALL_SIGNATURE_SPECS: ReadonlyArray<SignatureEmoteSpec> = Object.values(
  CHARACTER_SIGNATURE_META
).filter((item): item is SignatureEmoteSpec => Boolean(item));

export interface CharacterStudioProps {
  playerName: string;
  onPlayerNameChange: (name: string) => void;
  nameError?: string | null;
  nameInputRef?: React.RefObject<HTMLInputElement>;
  inRoom?: boolean;
  roomPlayerName?: string;
  appearance: PlayerAppearance;
  onAppearanceChange: (next: PlayerAppearance) => void;
  previewMode: 'human' | 'wolf';
  onChangePreviewMode: (mode: 'human' | 'wolf') => void;
  onRandomize: () => void;
  emoteMusicSnapshot?: EmoteMusicSnapshot;
  onSelectEmote?: (emoteId: AuraEmoteId) => void;
  compact?: boolean;
}

export const CharacterStudio: React.FC<CharacterStudioProps> = React.memo(
  function CharacterStudio({
    playerName,
    onPlayerNameChange,
    nameError,
    nameInputRef,
    inRoom = false,
    roomPlayerName,
    appearance,
    onAppearanceChange,
    previewMode,
    onChangePreviewMode,
    onRandomize,
    emoteMusicSnapshot,
    onSelectEmote,
    compact = false,
  }) {
    const {
      triggerCutIn,
      voiceLinesEnabled,
      onToggleVoiceLines,
      emoteMusicVolume,
      onChangeEmoteMusicVolume,
      isMobileLandscape,
    } = useGameApp() as ReturnType<typeof useGameApp> & {
      isMobileTouch?: boolean;
      isMobileLandscape?: boolean;
    };
    const emoteVolumeSliderId = useId();
    const [fallbackEmoteVolume, setFallbackEmoteVolume] = useState<number>(0.7);
    const lastNonZeroEmoteVolRef = useRef<number>(0.7);

    const effectiveEmoteMusicVolume =
      typeof emoteMusicVolume === 'number'
        ? Math.max(0, Math.min(1, emoteMusicVolume))
        : fallbackEmoteVolume;

    useEffect(() => {
      if (effectiveEmoteMusicVolume > 0.01) {
        lastNonZeroEmoteVolRef.current = effectiveEmoteMusicVolume;
      }
    }, [effectiveEmoteMusicVolume]);

    const handleEmoteMusicVolumeChange = useCallback(
      (raw: number) => {
        const clamped =
          Math.round(Math.max(0, Math.min(1, Number.isFinite(raw) ? raw : 0.7)) * 20) / 20;
        if (clamped > 0.01) lastNonZeroEmoteVolRef.current = clamped;
        if (onChangeEmoteMusicVolume) {
          onChangeEmoteMusicVolume(clamped);
        } else {
          setFallbackEmoteVolume(clamped);
          emoteMusicService.setVolume(clamped);
        }
      },
      [onChangeEmoteMusicVolume]
    );

    const handleToggleEmoteMusicMute = useCallback(() => {
      if (effectiveEmoteMusicVolume > 0.005) {
        handleEmoteMusicVolumeChange(0);
      } else {
        handleEmoteMusicVolumeChange(lastNonZeroEmoteVolRef.current || 0.7);
      }
    }, [effectiveEmoteMusicVolume, handleEmoteMusicVolumeChange]);

    const [activeTab, setActiveTab] = useState<StudioTabId>('character');
    const [skinCategory, setSkinCategory] = useState<SkinCategoryFilter>('all');
    const [signatureFilter, setSignatureFilter] = useState<SignatureCategoryFilter>('all');
    const [skinSearch, setSkinSearch] = useState('');

    useEffect(() => {
      if (emoteVoiceService.isVoiceEnabled() !== voiceLinesEnabled) {
        emoteVoiceService.setVoiceEnabled(voiceLinesEnabled);
      }
    }, [voiceLinesEnabled]);

    const displayName = (inRoom ? roomPlayerName : playerName)?.trim() || 'Người chơi';

    const hatStyleOptions = useMemo(
      () => HAT_STYLES.map((item) => ({ id: getHatStyleId(item), label: getHatStyleLabel(item) })),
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
      () => CHARACTER_MODEL_OPTIONS.find((i) => i.value === currentModelId) ?? CHARACTER_MODEL_OPTIONS[0],
      [currentModelId]
    );
    const activeEmoteMeta = useMemo(
      () => AURA_EMOTE_OPTIONS.find((i) => i.value === currentAuraEmote) ?? AURA_EMOTE_OPTIONS[0],
      [currentAuraEmote]
    );

    const activeMusicTrackId = emoteMusicSnapshot?.activeTrackId ?? activeEmoteMeta?.trackId ?? null;
    const activeMusicTrack = activeMusicTrackId ? EMOTE_MUSIC_TRACKS[activeMusicTrackId] : null;
    const showMusicBanner = Boolean(
      emoteMusicSnapshot?.isPlaying &&
        emoteMusicSnapshot.activeTrackId &&
        activeMusicTrack &&
        activeMusicTrack.kind !== 'sfx'
    );

    const filteredSkins = useMemo(() => {
      const q = skinSearch.trim().toLowerCase();
      return CHARACTER_SKIN_OPTIONS.filter((skin) => {
        if (skinCategory !== 'all' && skin.category !== skinCategory) return false;
        if (!q) return true;
        return (
          skin.label.toLowerCase().includes(q) ||
          skin.tag.toLowerCase().includes(q) ||
          skin.description.toLowerCase().includes(q)
        );
      });
    }, [skinCategory, skinSearch]);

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
    const quickEmotes = useMemo(
      () => [...exclusiveEmotes, ...universalEmotes.filter((opt) => opt.value !== 'none')],
      [exclusiveEmotes, universalEmotes]
    );

    const featuredSignatureSpec = useMemo<SignatureEmoteSpec | null>(() => {
      if (currentAuraEmote !== 'none' && CHARACTER_SIGNATURE_META[currentAuraEmote]) {
        return CHARACTER_SIGNATURE_META[currentAuraEmote] ?? null;
      }
      if (currentSkinId !== 'none') {
        const found = ALL_SIGNATURE_SPECS.find((s) => s.skinId === currentSkinId);
        if (found) return found;
      }
      return ALL_SIGNATURE_SPECS[0] ?? null;
    }, [currentAuraEmote, currentSkinId]);

    const filteredSignatureSpecs = useMemo(() => {
      if (signatureFilter === 'all') return ALL_SIGNATURE_SPECS;
      return ALL_SIGNATURE_SPECS.filter((spec) => {
        const meta = CHARACTER_SKIN_OPTIONS.find((item) => item.value === spec.skinId);
        return meta?.category === signatureFilter;
      });
    }, [signatureFilter]);

    const youtubeTracks = useMemo(
      () => Object.values(EMOTE_MUSIC_TRACKS).filter((track) => Boolean(track.youtubeUrl)),
      []
    );

    const studioTabs = useMemo<ReadonlyArray<GameTabItem<StudioTabId>>>(
      () => [
        { id: 'character', label: 'Nhân vật', icon: <User className="hidden min-[420px]:block h-3.5 w-3.5" /> },
        { id: 'aura', label: 'Pose & Emote', icon: <Sparkles className="hidden min-[420px]:block h-3.5 w-3.5" /> },
        { id: 'wolf', label: 'Dạng Sói', icon: <PawPrint className="hidden min-[420px]:block h-3.5 w-3.5" /> },
        { id: 'accessories', label: 'Phụ kiện', icon: <Crown className="hidden min-[420px]:block h-3.5 w-3.5" /> },
      ],
      []
    );

    const handleSelectTab = (tab: StudioTabId) => {
      setActiveTab(tab);
      onChangePreviewMode(tab === 'wolf' ? 'wolf' : 'human');
    };

    const handleStopEmote = useCallback(() => {
      emoteVoiceService.stop();
      onSelectEmote?.('none');
      onAppearanceChange({ ...appearance, auraEmote: 'none' });
    }, [appearance, onAppearanceChange, onSelectEmote]);

    const handleActivateSignatureEmote = useCallback(
      (spec: SignatureEmoteSpec) => {
        if (currentSkinId === spec.skinId && currentAuraEmote === spec.emoteId) {
          handleStopEmote();
          return;
        }
        const targetSkin = CHARACTER_SKIN_OPTIONS.find((i) => i.value === spec.skinId);
        if (targetSkin && currentSkinId !== targetSkin.value) {
          onAppearanceChange({
            ...appearance,
            characterSkin: targetSkin.value,
            characterForm: isDualFormSkin(targetSkin.value) ? 0 : undefined,
            characterModel: 'classic',
            hatStyle: 'none',
            accessory: 'none',
            skinColor: targetSkin.skinColor ?? currentSkinColor,
            shirtColor: targetSkin.shirtColor ?? appearance.shirtColor,
            auraEmote: spec.emoteId,
          });
        } else {
          onAppearanceChange({ ...appearance, auraEmote: spec.emoteId });
        }
        onChangePreviewMode('human');
        if (onSelectEmote) {
          onSelectEmote(spec.emoteId);
        } else {
          triggerCutIn(spec.emoteId, displayName);
          void emoteVoiceService.playSignatureEmote(spec.emoteId);
        }
      },
      [appearance, currentAuraEmote, currentSkinColor, currentSkinId, displayName, handleStopEmote, onAppearanceChange, onChangePreviewMode, onSelectEmote, triggerCutIn]
    );

    const handleTriggerEmote = (option: (typeof AURA_EMOTE_OPTIONS)[number]) => {
      if (option.isFormToggle) {
        const nextForm: CharacterFormIndex = (appearance.characterForm ?? 0) === 0 ? 1 : 0;
        onAppearanceChange({ ...appearance, characterForm: nextForm, auraEmote: 'none' });
        onSelectEmote?.(option.value);
      } else if (option.value !== 'none' && currentAuraEmote === option.value) {
        handleStopEmote();
        return;
      } else {
        onAppearanceChange({ ...appearance, auraEmote: option.value });
        if (onSelectEmote) {
          onSelectEmote(option.value);
        } else if (option.value !== 'none' && CHARACTER_SIGNATURE_META[option.value]) {
          triggerCutIn(option.value, displayName);
          void emoteVoiceService.playSignatureEmote(option.value);
        }
      }
      onChangePreviewMode('human');
    };

    const handlePickSkin = (skin: (typeof CHARACTER_SKIN_OPTIONS)[number]) => {
      const boundSkin =
        currentAuraEmote !== 'none' ? EMOTE_CHARACTER_BINDINGS[currentAuraEmote] : undefined;
      const shouldResetEmote = Boolean(boundSkin && boundSkin !== skin.value);
      if (shouldResetEmote) onSelectEmote?.('none');
      const nextForm: CharacterFormIndex | undefined = isDualFormSkin(skin.value) ? 0 : undefined;

      if (skin.value !== 'none') {
        onAppearanceChange({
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
        onAppearanceChange({
          ...appearance,
          characterSkin: 'none',
          characterForm: undefined,
          ...(shouldResetEmote ? { auraEmote: 'none' } : {}),
        });
      }
      onChangePreviewMode('human');
    };

    const stageHeightClass = isMobileLandscape
      ? 'h-[220px]'
      : compact
        ? 'h-[240px] sm:h-[260px]'
        : 'h-[240px] sm:h-[320px]';

    const previewColumn = (
      <div className="min-w-0 space-y-2.5">
        <GamePanel variant="elevated" noPadding className="p-2.5 space-y-2.5 overflow-hidden">
          <div className="relative w-full min-w-0">
            <AvatarPreview3D
              appearance={appearance}
              name={displayName}
              previewMode={previewMode}
              onChangePreviewMode={onChangePreviewMode}
              onRandomize={onRandomize}
              onAppearanceChange={onAppearanceChange}
              onSelectEmote={onSelectEmote}
              emoteMusicSnapshot={emoteMusicSnapshot}
              compactLayout={compact}
              stageHeightClass={stageHeightClass}
            />
          </div>

          {((showMusicBanner && activeMusicTrack) || currentAuraEmote !== 'none') && (
            <div className="flex items-center justify-between gap-2 rounded-[8px] border-2 border-[#1F8260] bg-[#DDF5E9] dark:bg-[#13251F] px-2.5 py-1.5 min-w-0">
              <div className="flex min-w-0 items-center gap-2">
                <Music className="h-4 w-4 shrink-0 text-[#1F8260] dark:text-[#4ED1A0]" />
                <span className="truncate text-xs font-extrabold">
                  {showMusicBanner && activeMusicTrack
                    ? activeMusicTrack.title
                    : activeEmoteMeta.label}
                </span>
              </div>
              <GameButton
                variant="vermilion"
                size="xs"
                onClick={handleStopEmote}
                icon={<Square className="h-2.5 w-2.5 fill-current" />}
                className="min-h-[38px] px-3 shrink-0"
              >
                Dừng
              </GameButton>
            </div>
          )}

          {/* Featured Signature Ultimate */}
          {featuredSignatureSpec && (
            <GamePanel variant="gilded" noPadding className="p-2.5 space-y-2 min-w-0">
              <div className="flex items-center justify-between gap-2 min-w-0">
                <span className="inline-flex min-w-0 items-center gap-1 font-display text-xs font-extrabold text-[#8F5E08] dark:text-[#F3CA68] truncate">
                  <Zap className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{featuredSignatureSpec.title}</span>
                </span>
                <GameButton
                  variant={voiceLinesEnabled ? 'jade' : 'lacquer'}
                  size="xs"
                  onClick={onToggleVoiceLines}
                  icon={voiceLinesEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
                  className="min-h-[38px] px-2.5 shrink-0"
                >
                  {voiceLinesEnabled ? 'Voice' : 'Tắt'}
                </GameButton>
              </div>
              <div className="rounded-[7px] border border-[#CFC0A6] dark:border-[#3F3528] bg-[#FFFCF5] dark:bg-[#15120E] px-2.5 py-1.5 text-xs min-w-0">
                <p className="font-bold truncate">「{featuredSignatureSpec.japaneseLine}」</p>
                <p className="text-[11px] font-semibold text-[#584836] dark:text-[#C6B9A4] truncate">
                  {featuredSignatureSpec.vietnameseLine}
                </p>
              </div>
              <GameButton
                variant="gold"
                size="sm"
                fullWidth
                icon={<Volume2 className="h-4 w-4" />}
                onClick={() => handleActivateSignatureEmote(featuredSignatureSpec)}
                className="min-h-[42px]"
              >
                Kích hoạt
              </GameButton>
            </GamePanel>
          )}

          {/* Emote Music Volume Slider */}
          <div
            data-testid="studio-emote-music-volume-panel"
            className="flex items-center gap-2.5 rounded-[8px] border-2 border-[#CFC0A6] dark:border-[#3F3528] bg-[#F7F0E0] dark:bg-[#15120E] px-2.5 py-2 min-w-0"
          >
            <GameButton
              variant={effectiveEmoteMusicVolume > 0 ? 'gold' : 'lacquer'}
              size="xs"
              onClick={handleToggleEmoteMusicMute}
              aria-label="Âm lượng Nhạc Emote"
              className="h-10 w-10 sm:h-8 sm:w-8 px-0 shrink-0"
            >
              {effectiveEmoteMusicVolume > 0 ? (
                <Music className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
              ) : (
                <VolumeX className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
              )}
            </GameButton>
            <div className="flex-1 min-w-0">
              <GameSlider
                id={emoteVolumeSliderId}
                data-testid="studio-emote-music-volume-slider"
                label="Nhạc Emote"
                min={0}
                max={1}
                step={0.05}
                value={effectiveEmoteMusicVolume}
                valueDisplay={`${Math.round(effectiveEmoteMusicVolume * 100)}%`}
                onChange={handleEmoteMusicVolumeChange}
              />
            </div>
          </div>

          {/* Quick Emotes Strip */}
          <div className="flex flex-wrap items-center gap-2">
            {quickEmotes.slice(0, 6).map((opt) => (
              <GameButton
                key={opt.value}
                variant={currentAuraEmote === opt.value ? 'gold' : 'lacquer'}
                size="xs"
                onClick={() => handleTriggerEmote(opt)}
                className="min-h-[40px] sm:min-h-[34px] px-2.5 min-w-0"
              >
                {opt.label}
              </GameButton>
            ))}
            {currentAuraEmote !== 'none' && (
              <GameButton
                variant="vermilion"
                size="xs"
                onClick={handleStopEmote}
                className="min-h-[40px] sm:min-h-[34px] px-3"
              >
                Tắt
              </GameButton>
            )}
          </div>
        </GamePanel>
      </div>
    );

    const customizationColumn = (
      <div className="min-w-0 space-y-3">
        <GamePanel variant="default" noPadding className="p-3 space-y-1.5 min-w-0">
          <GameInput
            ref={nameInputRef}
            label="Tên hiển thị"
            maxLength={18}
            disabled={inRoom}
            value={inRoom && roomPlayerName ? roomPlayerName : playerName}
            onChange={(e) => {
              if (inRoom) return;
              onPlayerNameChange(e.target.value);
            }}
            placeholder="VD: Thợ Săn Đêm"
            error={inRoom ? null : nameError}
            rightSlot={
              <span className="font-mono-code text-[11px] tabular-nums text-[#786753] dark:text-[#988B77]">
                {(inRoom && roomPlayerName ? roomPlayerName : playerName).length}/18
              </span>
            }
          />
          {inRoom && (
            <p className="text-[11px] font-semibold text-[#786753] dark:text-[#988B77]">
              Tên trong phòng hiện tại đã khóa (rời phòng để đổi tên cho ván mới).
            </p>
          )}
        </GamePanel>

        <GameTabs
          tabs={studioTabs}
          activeTab={activeTab}
          onChange={handleSelectTab}
          size="sm"
          fullWidth
          ariaLabel="Tủ nhân vật"
          className="[&_[role=tab]]:min-h-[40px] [&_[role=tab]]:min-w-0 [&_[role=tab]]:px-2 sm:[&_[role=tab]]:px-3 [&_[role=tab]]:text-[11px] min-[390px]:[&_[role=tab]]:text-xs"
        />

        {activeTab === 'character' && (
          <GamePanel variant="default" className="space-y-3 animate-ui-pop-in min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
              <div className="flex flex-wrap gap-1.5 min-w-0">
                {SKIN_CATEGORY_TABS.map((cat) => (
                  <GameButton
                    key={cat.id}
                    variant={skinCategory === cat.id ? 'gold' : 'lacquer'}
                    size="xs"
                    onClick={() => setSkinCategory(cat.id)}
                    className="min-h-[40px] sm:min-h-[34px] px-2.5"
                  >
                    {cat.label}
                  </GameButton>
                ))}
              </div>
              <div className="w-full sm:w-44 min-w-0">
                <GameInput
                  type="search"
                  value={skinSearch}
                  onChange={(e) => setSkinSearch(e.target.value)}
                  placeholder="Tìm nhân vật..."
                  aria-label="Tìm nhân vật"
                  icon={<Search className="h-3.5 w-3.5" />}
                />
              </div>
            </div>

            <div
              className={`grid gap-2.5 overscroll-contain custom-scrollbar pr-0.5 ${
                compact
                  ? 'grid-cols-3 max-h-none sm:max-h-[380px] sm:overflow-y-auto'
                  : isMobileLandscape
                    ? 'grid-cols-3 max-h-[260px] overflow-y-auto'
                    : 'grid-cols-3 sm:grid-cols-4 max-h-[360px] overflow-y-auto'
              }`}
            >
              {filteredSkins.map((skin) => {
                const active = currentSkinId === skin.value;
                const portraitUrl = getCharacterPortraitUrl(
                  skin.value,
                  active ? appearance.characterForm : 0
                );
                return (
                  <button
                    key={skin.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handlePickSkin(skin)}
                    className={`group flex min-w-0 flex-col overflow-hidden rounded-[9px] border-2 text-left shadow-paper-xs paper-press-mini touch-manipulation ${
                      active
                        ? 'border-[#D4A548] bg-[#FFF5D6] dark:bg-[#282114] ring-2 ring-[#E5B33A]'
                        : 'border-[#241C14] dark:border-[#5A4A35] bg-[#FFFCF5] dark:bg-[#1E1914]'
                    }`}
                  >
                    <div className="relative aspect-square w-full overflow-hidden bg-[#251F18]">
                      <img
                        src={portraitUrl}
                        alt={skin.label}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover object-[50%_20%]"
                      />
                      <span className="absolute left-1 top-1 max-w-[calc(100%-28px)] truncate rounded-[4px] border border-[#241C14] bg-[#FFFCF5] px-1 py-0.5 text-[8.5px] font-extrabold text-[#241C14] leading-none">
                        {skin.tag}
                      </span>
                      {active && (
                        <span className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-[5px] border border-[#241C14] bg-[#1F8260] text-[#FFFCF5]">
                          <Check className="h-3 w-3 stroke-[3]" />
                        </span>
                      )}
                    </div>
                    <div className="px-1.5 py-1.5 min-w-0">
                      <div className="truncate font-display text-[11px] font-extrabold leading-tight">
                        {skin.label}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {dualFormMeta && (
              <div className="rounded-[9px] border-2 border-[#C93B2B] bg-[#FDE4DE] dark:bg-[#2A1716] p-2.5 space-y-2 min-w-0">
                <div className="flex items-center justify-between gap-2 text-xs font-extrabold min-w-0">
                  <span className="inline-flex items-center gap-1 shrink-0">
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>2 Hình dạng</span>
                  </span>
                  <GameBadge variant="gold" size="xs" className="truncate max-w-[160px]">
                    {dualFormMeta.forms[currentFormIndex].label}
                  </GameBadge>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {dualFormMeta.forms.map((formMeta, idx) => {
                    const formIdx = idx as CharacterFormIndex;
                    const active = currentFormIndex === formIdx;
                    return (
                      <GameButton
                        key={formMeta.id}
                        variant={active ? 'gold' : 'lacquer'}
                        size="sm"
                        onClick={() => {
                          onAppearanceChange({ ...appearance, characterForm: formIdx });
                          onChangePreviewMode('human');
                        }}
                        className="min-h-[42px] min-w-0 px-2"
                      >
                        {formMeta.label}
                      </GameButton>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Classic Models & Colors */}
            <div className="space-y-2.5 border-t-2 border-[#CFC0A6] dark:border-[#3F3528] pt-2.5 min-w-0">
              <div className="flex items-center justify-between gap-2 text-xs font-extrabold min-w-0">
                <span>Mẫu Cổ điển</span>
                <GameBadge variant="neutral" size="xs">
                  {activeModel.label}
                </GameBadge>
              </div>
              <div className={`grid gap-2 ${compact ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-4'}`}>
                {CHARACTER_MODEL_OPTIONS.map((opt) => {
                  const active = currentModelId === opt.value && currentSkinId === 'none';
                  return (
                    <GameButton
                      key={opt.value}
                      variant={active ? 'gold' : 'lacquer'}
                      size="xs"
                      onClick={() => {
                        const boundSkin =
                          currentAuraEmote !== 'none'
                            ? EMOTE_CHARACTER_BINDINGS[currentAuraEmote]
                            : undefined;
                        if (boundSkin) onSelectEmote?.('none');
                        onAppearanceChange({
                          ...appearance,
                          characterModel: opt.value,
                          characterSkin: 'none',
                          characterForm: undefined,
                          ...(boundSkin ? { auraEmote: 'none' } : {}),
                        });
                        onChangePreviewMode('human');
                      }}
                      className="min-h-[40px] sm:min-h-[34px] min-w-0 px-2"
                    >
                      {opt.label}
                    </GameButton>
                  );
                })}
              </div>

              {!activeModel.tintable && currentSkinId === 'none' && (
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#786753] dark:text-[#988B77]">
                  <Info className="h-3.5 w-3.5 shrink-0" />
                  <span>Chất liệu 3D cố định · Chọn Cổ điển để đổi màu</span>
                </div>
              )}

              <div className="flex flex-wrap items-start gap-3.5">
                <div className="space-y-1.5">
                  <span className="block text-[11px] font-extrabold uppercase">Màu da</span>
                  <div className="flex flex-wrap gap-2">
                    {SKIN_COLORS.map((hex) => {
                      const active = currentSkinColor.toLowerCase() === hex.toLowerCase();
                      return (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => onAppearanceChange({ ...appearance, skinColor: hex })}
                          aria-label={`Màu da ${hex}`}
                          className={`flex h-10 w-10 sm:h-8 sm:w-8 items-center justify-center rounded-[7px] border-2 touch-manipulation ${
                            active
                              ? 'border-[#241C14] ring-2 ring-[#E5B33A] scale-105'
                              : 'border-[#241C14]/70 dark:border-[#5A4A35]'
                          }`}
                          style={{ backgroundColor: hex }}
                        >
                          {active && (
                            <Check className={`h-4 w-4 ${isLightHex(hex) ? 'text-[#241C14]' : 'text-white'}`} />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="block text-[11px] font-extrabold uppercase">Màu áo</span>
                  <div className="flex flex-wrap gap-2">
                    {shirtColorHexes.map((hex) => {
                      const active = appearance.shirtColor.toLowerCase() === hex.toLowerCase();
                      return (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => onAppearanceChange({ ...appearance, shirtColor: hex })}
                          aria-label={`Màu áo ${hex}`}
                          className={`flex h-10 w-10 sm:h-8 sm:w-8 items-center justify-center rounded-[7px] border-2 touch-manipulation ${
                            active
                              ? 'border-[#241C14] ring-2 ring-[#E5B33A] scale-105'
                              : 'border-[#241C14]/70 dark:border-[#5A4A35]'
                          }`}
                          style={{ backgroundColor: hex }}
                        >
                          {active && <Check className="h-4 w-4 text-white" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </GamePanel>
        )}

        {activeTab === 'aura' && (
          <GamePanel variant="default" className="space-y-3 animate-ui-pop-in min-w-0">
            <div className="space-y-1.5">
              <span className="block font-display text-xs font-extrabold uppercase">Tư thế Aura</span>
              <div className="flex flex-wrap gap-2">
                {AURA_POSE_OPTIONS.map((opt) => (
                  <GameButton
                    key={opt.value}
                    variant={currentAuraPose === opt.value ? 'gold' : 'lacquer'}
                    size="xs"
                    title={opt.description}
                    onClick={() => {
                      onAppearanceChange({ ...appearance, auraPose: opt.value });
                      onChangePreviewMode('human');
                    }}
                    className="min-h-[40px] sm:min-h-[34px] px-3"
                  >
                    {opt.label}
                  </GameButton>
                ))}
              </div>
            </div>

            <div className="space-y-2 border-t-2 border-[#CFC0A6] dark:border-[#3F3528] pt-2.5 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                <span className="font-display text-xs font-extrabold uppercase">
                  23 Chiêu Cuối
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {SIGNATURE_CATEGORY_TABS.map((cat) => (
                    <GameButton
                      key={cat.id}
                      variant={signatureFilter === cat.id ? 'gold' : 'lacquer'}
                      size="xs"
                      onClick={() => setSignatureFilter(cat.id)}
                      className="min-h-[40px] sm:min-h-[34px] px-2.5"
                    >
                      {cat.label}
                    </GameButton>
                  ))}
                </div>
              </div>

              <div className="grid max-h-[280px] grid-cols-1 gap-2 overflow-y-auto overscroll-contain custom-scrollbar pr-0.5 sm:grid-cols-2">
                {filteredSignatureSpecs.map((spec) => {
                  const isActive = currentAuraEmote === spec.emoteId && currentSkinId === spec.skinId;
                  const skinMeta = CHARACTER_SKIN_OPTIONS.find((s) => s.value === spec.skinId);
                  return (
                    <button
                      key={spec.emoteId}
                      type="button"
                      onClick={() => handleActivateSignatureEmote(spec)}
                      className={`flex min-h-[54px] min-w-0 items-center gap-2.5 rounded-[8px] border-2 p-2.5 text-left shadow-paper-xs paper-press-mini touch-manipulation ${
                        isActive
                          ? 'border-[#D4A548] bg-[#FFF5D6] dark:bg-[#282114]'
                          : 'border-[#241C14] dark:border-[#5A4A35] bg-[#FFFCF5] dark:bg-[#1E1914]'
                      }`}
                    >
                      <span className="h-9 w-9 shrink-0 overflow-hidden rounded-[6px] border-2 border-[#241C14] bg-[#1C1712]">
                        <img
                          src={getCharacterPortraitUrl(spec.skinId, 0)}
                          alt=""
                          loading="lazy"
                          className="h-full w-full object-cover object-[50%_20%]"
                        />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-display text-xs font-extrabold">
                          {skinMeta?.label ?? spec.skinId}
                        </div>
                        <div className="truncate text-[11px] font-bold text-[#8F5E08] dark:text-[#F3CA68]">
                          {spec.title}
                        </div>
                      </div>
                      <Volume2 className="h-4 w-4 shrink-0 text-[#8F5E08] dark:text-[#F3CA68]" />
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5 border-t-2 border-[#CFC0A6] dark:border-[#3F3528] pt-2.5">
              <span className="block font-display text-xs font-extrabold uppercase">Emote chung</span>
              <div className="flex flex-wrap gap-2">
                {universalEmotes.map((opt) => (
                  <GameButton
                    key={opt.value}
                    variant={currentAuraEmote === opt.value ? 'gold' : 'lacquer'}
                    size="xs"
                    title={opt.description}
                    onClick={() => handleTriggerEmote(opt)}
                    className="min-h-[40px] sm:min-h-[34px] px-3"
                  >
                    {opt.label}
                  </GameButton>
                ))}
              </div>
            </div>

            {youtubeTracks.length > 0 && (
              <div className="flex flex-wrap gap-2 border-t border-[#CFC0A6] dark:border-[#3F3528] pt-2">
                {youtubeTracks.map((track) => (
                  <a
                    key={track.id}
                    href={track.youtubeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[38px] max-w-full items-center gap-1.5 rounded-[7px] border border-[#241C14] dark:border-[#5A4A35] bg-[#F7F0E0] dark:bg-[#231E18] px-2.5 py-1.5 text-[11px] font-bold hover:border-[#D4A548]"
                  >
                    <span className="truncate">{track.title}</span>
                    <ExternalLink className="h-3 w-3 shrink-0" />
                  </a>
                ))}
              </div>
            )}
          </GamePanel>
        )}

        {activeTab === 'wolf' && (
          <GamePanel variant="default" className="grid grid-cols-1 gap-2 sm:grid-cols-2 animate-ui-pop-in min-w-0">
            {WOLF_STYLE_OPTIONS.map((opt) => {
              const active = currentWolfStyle === opt.value;
              return (
                <GameButton
                  key={opt.value}
                  variant={active ? 'vermilion' : 'lacquer'}
                  size="md"
                  fullWidth
                  title={opt.description}
                  onClick={() => {
                    onAppearanceChange({ ...appearance, wolfStyle: opt.value });
                    onChangePreviewMode('wolf');
                  }}
                  icon={<PawPrint className="h-4 w-4" />}
                  className="min-h-[44px] min-w-0"
                >
                  {opt.label}
                </GameButton>
              );
            })}
          </GamePanel>
        )}

        {activeTab === 'accessories' && (
          <GamePanel variant="default" className="space-y-3 animate-ui-pop-in min-w-0">
            <div className="space-y-1.5">
              <span className="block font-display text-xs font-extrabold uppercase">Kiểu mũ</span>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {hatStyleOptions.map((opt) => (
                  <GameButton
                    key={String(opt.id)}
                    variant={appearance.hatStyle === opt.id ? 'gold' : 'lacquer'}
                    size="xs"
                    onClick={() => {
                      onAppearanceChange({ ...appearance, hatStyle: opt.id });
                      onChangePreviewMode('human');
                    }}
                    className="min-h-[40px] sm:min-h-[34px] min-w-0 px-2"
                  >
                    {opt.label}
                  </GameButton>
                ))}
              </div>
            </div>

            <div className={hasHat ? 'space-y-1.5' : 'space-y-1.5 opacity-55'}>
              <span className="block font-display text-xs font-extrabold uppercase">Màu mũ</span>
              <div className="flex flex-wrap gap-2">
                {hatColorHexes.map((hex) => {
                  const active = appearance.hatColor.toLowerCase() === hex.toLowerCase();
                  return (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => onAppearanceChange({ ...appearance, hatColor: hex })}
                      aria-label={`Màu mũ ${hex}`}
                      className={`flex h-10 w-10 sm:h-8 sm:w-8 items-center justify-center rounded-[7px] border-2 touch-manipulation ${
                        active
                          ? 'border-[#241C14] ring-2 ring-[#E5B33A] scale-105'
                          : 'border-[#241C14]/70 dark:border-[#5A4A35]'
                      }`}
                      style={{ backgroundColor: hex }}
                    >
                      {active && (
                        <Check className={`h-4 w-4 ${isLightHex(hex) ? 'text-[#241C14]' : 'text-white'}`} />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="block font-display text-xs font-extrabold uppercase">Phụ kiện</span>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {ACCESSORY_OPTIONS.map((opt) => (
                  <GameButton
                    key={opt.value}
                    variant={currentAccessory === opt.value ? 'gold' : 'lacquer'}
                    size="xs"
                    onClick={() => {
                      onAppearanceChange({ ...appearance, accessory: opt.value });
                      onChangePreviewMode('human');
                    }}
                    icon={
                      <span
                        className="h-2.5 w-2.5 rotate-45 border border-[#241C14]"
                        style={{ backgroundColor: ACCESSORY_ACCENT_MAP[opt.value] }}
                      />
                    }
                    className="min-h-[40px] sm:min-h-[34px] min-w-0 px-2"
                  >
                    {opt.label}
                  </GameButton>
                ))}
              </div>
            </div>
          </GamePanel>
        )}
      </div>
    );

    if (compact) {
      return (
        <div className="space-y-3 min-w-0 overflow-x-hidden">
          {previewColumn}
          {customizationColumn}
        </div>
      );
    }

    return (
      <div
        className={`grid grid-cols-1 min-w-0 overflow-x-hidden ${
          isMobileLandscape ? 'gap-3 md:grid-cols-12' : 'gap-4 lg:grid-cols-12'
        }`}
      >
        <div className={isMobileLandscape ? 'md:col-span-5 min-w-0' : 'lg:col-span-5 min-w-0'}>
          {previewColumn}
        </div>
        <div className={isMobileLandscape ? 'md:col-span-7 min-w-0' : 'lg:col-span-7 min-w-0'}>
          {customizationColumn}
        </div>
      </div>
    );
  }
);

export default CharacterStudio;
