import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  AlertCircle,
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
  MysticBadge,
  MysticButton,
  MysticCard,
  MysticFoilCard,
  MysticTabBar,
  type MysticTabItem,
  useMysticApp,
} from '../ui/MysticPrimitives';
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
import {
  emoteMusicService,
  type EmoteMusicSnapshot,
} from '../../services/emoteMusicService';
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
const VALID_WOLF_STYLES = new Set<WolfStyleId>(
  WOLF_STYLE_OPTIONS.map((item) => item.value)
);
const VALID_HAT_STYLES = new Set<HatStyle>(HAT_STYLES.map((item) => item.value));
const VALID_ACCESSORIES = new Set<AccessoryStyle>(
  ACCESSORY_OPTIONS.map((item) => item.value)
);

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

function getColorHex(
  item: (typeof SHIRT_COLORS)[number] | (typeof HAT_COLORS)[number]
): string {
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

function getHatStyleId(
  item: (typeof HAT_STYLES)[number]
): PlayerAppearance['hatStyle'] {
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
          previewMode === 'human'
            ? (appearance.characterModel ?? 'classic')
            : undefined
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
  return (
    CHARACTER_MODEL_OPTIONS.find((item) => item.value === modelId)?.label ?? 'Cổ điển'
  );
}

type StudioTabId = 'character' | 'aura' | 'wolf' | 'accessories';
type SkinCategoryFilter = 'all' | 'anime_female' | 'aura_farming' | 'classic';
type SignatureCategoryFilter = 'all' | 'aura_farming' | 'anime_female';

const SKIN_CATEGORY_TABS: ReadonlyArray<{ id: SkinCategoryFilter; label: string }> = [
  { id: 'all', label: 'Tất cả' },
  { id: 'anime_female', label: 'Anime Nữ' },
  { id: 'aura_farming', label: 'Aura-Farming' },
  { id: 'classic', label: 'Cơ bản' },
];

const SIGNATURE_CATEGORY_TABS: ReadonlyArray<{
  id: SignatureCategoryFilter;
  label: string;
}> = [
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
    } = useMysticApp();
    const reducedMotion = useReducedMotion();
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
          Math.round(Math.max(0, Math.min(1, Number.isFinite(raw) ? raw : 0.7)) * 20) /
          20;
        if (clamped > 0.01) {
          lastNonZeroEmoteVolRef.current = clamped;
        }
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

    // Keep audio voice-line service synced when MysticAppProvider updates preference
    useEffect(() => {
      if (emoteVoiceService.isVoiceEnabled() !== voiceLinesEnabled) {
        emoteVoiceService.setVoiceEnabled(voiceLinesEnabled);
      }
    }, [voiceLinesEnabled]);

    const displayName = (inRoom ? roomPlayerName : playerName)?.trim() || 'Người chơi';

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
      () =>
        AURA_POSE_OPTIONS.find((item) => item.value === currentAuraPose) ??
        AURA_POSE_OPTIONS[0],
      [currentAuraPose]
    );

    const activeEmoteMeta = useMemo(
      () =>
        AURA_EMOTE_OPTIONS.find((item) => item.value === currentAuraEmote) ??
        AURA_EMOTE_OPTIONS[0],
      [currentAuraEmote]
    );

    const activeMusicTrackId =
      emoteMusicSnapshot?.activeTrackId ?? activeEmoteMeta?.trackId ?? null;
    const activeMusicTrack = activeMusicTrackId
      ? EMOTE_MUSIC_TRACKS[activeMusicTrackId]
      : null;
    const isMusicPlaying = Boolean(
      emoteMusicSnapshot?.isPlaying && emoteMusicSnapshot.activeTrackId
    );
    const showMusicBanner = Boolean(
      isMusicPlaying && activeMusicTrack && activeMusicTrack.kind !== 'sfx'
    );

    const filteredSkins = useMemo(() => {
      const q = skinSearch.trim().toLowerCase();
      return CHARACTER_SKIN_OPTIONS.filter((skin) => {
        if (skinCategory !== 'all' && skin.category !== skinCategory) {
          return false;
        }
        if (!q) return true;
        return (
          skin.label.toLowerCase().includes(q) ||
          skin.tag.toLowerCase().includes(q) ||
          skin.description.toLowerCase().includes(q)
        );
      });
    }, [skinCategory, skinSearch]);

    const dualFormMeta = isDualFormSkin(currentSkinId)
      ? DUAL_FORM_SKINS[currentSkinId]
      : null;
    const currentFormIndex: CharacterFormIndex =
      appearance.characterForm === 1 ? 1 : 0;

    const exclusiveEmotes = useMemo(
      () => AURA_EMOTE_OPTIONS.filter((opt) => opt.characterSkin === currentSkinId),
      [currentSkinId]
    );
    const universalEmotes = useMemo(
      () => AURA_EMOTE_OPTIONS.filter((opt) => !opt.characterSkin),
      []
    );
    const quickEmotes = useMemo(() => {
      const nonNoneUniversal = universalEmotes.filter((opt) => opt.value !== 'none');
      return [...exclusiveEmotes, ...nonNoneUniversal];
    }, [exclusiveEmotes, universalEmotes]);

    const featuredSignatureSpec = useMemo<SignatureEmoteSpec | null>(() => {
      if (currentAuraEmote !== 'none' && CHARACTER_SIGNATURE_META[currentAuraEmote]) {
        return CHARACTER_SIGNATURE_META[currentAuraEmote] ?? null;
      }
      if (currentSkinId !== 'none') {
        const skinSpec = ALL_SIGNATURE_SPECS.find(
          (spec) => spec.skinId === currentSkinId
        );
        if (skinSpec) return skinSpec;
      }
      return ALL_SIGNATURE_SPECS[0] ?? null;
    }, [currentAuraEmote, currentSkinId]);

    const featuredSignatureSkinMeta = useMemo(
      () =>
        featuredSignatureSpec
          ? CHARACTER_SKIN_OPTIONS.find(
              (item) => item.value === featuredSignatureSpec.skinId
            ) ?? null
          : null,
      [featuredSignatureSpec]
    );

    const filteredSignatureSpecs = useMemo(() => {
      if (signatureFilter === 'all') return ALL_SIGNATURE_SPECS;
      return ALL_SIGNATURE_SPECS.filter((spec) => {
        const skinMeta = CHARACTER_SKIN_OPTIONS.find(
          (item) => item.value === spec.skinId
        );
        return skinMeta?.category === signatureFilter;
      });
    }, [signatureFilter]);

    const youtubeTracks = useMemo(
      () => Object.values(EMOTE_MUSIC_TRACKS).filter((track) => Boolean(track.youtubeUrl)),
      []
    );

    const studioTabs = useMemo<ReadonlyArray<MysticTabItem<StudioTabId>>>(
      () => [
        {
          id: 'character',
          label: 'Nhân vật',
          icon: <User className="h-3.5 w-3.5" />,
        },
        {
          id: 'aura',
          label: 'Pose & Emote',
          icon: <Sparkles className="h-3.5 w-3.5" />,
        },
        {
          id: 'wolf',
          label: 'Dạng Sói',
          icon: <PawPrint className="h-3.5 w-3.5" />,
        },
        {
          id: 'accessories',
          label: 'Mũ & Phụ kiện',
          icon: <Crown className="h-3.5 w-3.5" />,
        },
      ],
      []
    );

    const handleSelectTab = (tab: StudioTabId) => {
      setActiveTab(tab);
      onChangePreviewMode(tab === 'wolf' ? 'wolf' : 'human');
    };

    const handleActivateSignatureEmote = useCallback(
      (spec: SignatureEmoteSpec) => {
        const targetSkin = CHARACTER_SKIN_OPTIONS.find(
          (item) => item.value === spec.skinId
        );
        if (targetSkin && currentSkinId !== targetSkin.value) {
          const nextForm: CharacterFormIndex | undefined = isDualFormSkin(
            targetSkin.value
          )
            ? 0
            : undefined;
          onAppearanceChange({
            ...appearance,
            characterSkin: targetSkin.value,
            characterForm: nextForm,
            characterModel: 'classic',
            hatStyle: 'none',
            accessory: 'none',
            skinColor: targetSkin.skinColor ?? currentSkinColor,
            shirtColor: targetSkin.shirtColor ?? appearance.shirtColor,
            auraEmote: spec.emoteId,
          });
        } else {
          onAppearanceChange({
            ...appearance,
            auraEmote: spec.emoteId,
          });
        }
        onChangePreviewMode('human');
        if (onSelectEmote) {
          onSelectEmote(spec.emoteId);
        } else {
          triggerCutIn(spec.emoteId, displayName);
          void emoteVoiceService.playSignatureEmote(spec.emoteId);
        }
      },
      [
        appearance,
        currentSkinColor,
        currentSkinId,
        displayName,
        onAppearanceChange,
        onChangePreviewMode,
        onSelectEmote,
        triggerCutIn,
      ]
    );

    const handleTriggerEmote = (option: (typeof AURA_EMOTE_OPTIONS)[number]) => {
      if (option.isFormToggle) {
        const nextForm: CharacterFormIndex =
          (appearance.characterForm ?? 0) === 0 ? 1 : 0;
        onAppearanceChange({
          ...appearance,
          characterForm: nextForm,
          auraEmote: 'none',
        });
        onSelectEmote?.(option.value);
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

    const handleStopEmote = () => {
      emoteVoiceService.stop();
      onSelectEmote?.('none');
      onAppearanceChange({ ...appearance, auraEmote: 'none' });
    };

    const handlePickSkin = (skin: (typeof CHARACTER_SKIN_OPTIONS)[number]) => {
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

    const previewColumn = (
      <div className={compact ? 'space-y-3' : 'space-y-3.5 lg:sticky lg:top-4'}>
        <MysticCard variant="elevated" glow="amethyst" padding="sm">
          <div
            className={`relative w-full ${
              compact ? 'h-56 sm:h-64' : 'h-[280px] sm:h-[340px] lg:h-[370px]'
            }`}
          >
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
            />
          </div>

          {/* Quick Aura Pose & Signature Ultimate / Emote Preview Strip */}
          <div className="mt-3 space-y-2.5 border-t border-violet-500/20 pt-3">
            {showMusicBanner && activeMusicTrack && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-violet-400/40 bg-violet-950/55 px-3 py-2">
                <div className="flex min-w-0 items-center gap-2">
                  <Music
                    className="h-4 w-4 shrink-0 text-amber-300 animate-mystic-pulse"
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                      <span>Đang phát</span>
                      <span className="font-mono-code text-[#cbd5e1]">
                        {activeMusicTrack.bpm} BPM
                      </span>
                    </div>
                    <p className="truncate text-xs font-semibold text-[#f1f5f9]">
                      {activeMusicTrack.title}
                    </p>
                  </div>
                </div>
                <MysticButton
                  variant="danger"
                  size="sm"
                  icon={<Square className="h-3 w-3 fill-current" />}
                  onClick={handleStopEmote}
                >
                  Dừng
                </MysticButton>
              </div>
            )}

            {/* Radiant Signature Ultimate Highlight Card */}
            {featuredSignatureSpec && (
              <MysticFoilCard
                variant="hero"
                glow="gold"
                foilTone="gold"
                padding="sm"
                maxTiltDeg={3}
                interactive={!compact}
                className="bg-gradient-to-br from-[#161332]/95 via-[#0c0e1d]/95 to-[#1f0d1b]/95"
              >
                <div className="relative z-10 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5">
                      <Zap
                        className="h-3.5 w-3.5 shrink-0 text-amber-300"
                        aria-hidden="true"
                      />
                      <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-200">
                        Chiêu Cuối Độc Quyền · Voice &amp; SFX
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={onToggleVoiceLines}
                      aria-pressed={voiceLinesEnabled}
                      title={
                        voiceLinesEnabled
                          ? 'Đang bật giọng lồng tiếng Nhật'
                          : 'Đang tắt giọng lồng tiếng (chỉ phát SFX)'
                      }
                      className={`inline-flex min-h-[28px] items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                        voiceLinesEnabled
                          ? 'border-emerald-400/45 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                          : 'border-slate-500/40 bg-slate-800/60 text-slate-300 hover:text-white'
                      }`}
                    >
                      {voiceLinesEnabled ? (
                        <Volume2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                      ) : (
                        <VolumeX className="h-3 w-3 shrink-0" aria-hidden="true" />
                      )}
                      <span>{voiceLinesEnabled ? 'Voice Bật' : 'Voice Tắt'}</span>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className="h-7 w-7 shrink-0 overflow-hidden rounded-lg border bg-[#060711]"
                        style={{
                          borderColor: `${featuredSignatureSpec.accentColor}99`,
                          boxShadow: `0 0 10px -2px ${featuredSignatureSpec.accentColor}88`,
                        }}
                      >
                        <img
                          src={getCharacterPortraitUrl(
                            featuredSignatureSpec.skinId,
                            featuredSignatureSpec.skinId === currentSkinId
                              ? appearance.characterForm
                              : 0
                          )}
                          alt=""
                          aria-hidden="true"
                          className="h-full w-full object-cover object-top"
                        />
                      </span>
                      <span className="truncate text-xs font-bold text-white">
                        {featuredSignatureSpec.title}
                      </span>
                    </div>
                    {featuredSignatureSkinMeta && (
                      <MysticBadge variant="amethyst" size="xs">
                        {featuredSignatureSkinMeta.label}
                      </MysticBadge>
                    )}
                  </div>

                  <div className="rounded-xl border border-amber-400/25 bg-[#060711]/75 px-3 py-2 space-y-0.5">
                    <p
                      className="font-mystic text-sm font-bold leading-snug text-white"
                      style={{
                        textShadow: `0 1px 10px ${featuredSignatureSpec.accentColor}66`,
                      }}
                    >
                      「{featuredSignatureSpec.japaneseLine}」
                    </p>
                    <p className="text-[10px] italic text-[#94a3b8]">
                      {featuredSignatureSpec.romaji}
                    </p>
                    <p
                      className="text-xs font-semibold leading-snug"
                      style={{ color: featuredSignatureSpec.secondaryColor }}
                    >
                      {featuredSignatureSpec.vietnameseLine}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <MysticButton
                      variant="primary"
                      size="sm"
                      fullWidth
                      icon={<Volume2 className="h-3.5 w-3.5" />}
                      onClick={() =>
                        handleActivateSignatureEmote(featuredSignatureSpec)
                      }
                    >
                      Kích hoạt / Nghe thoại
                    </MysticButton>
                  </div>
                </div>
              </MysticFoilCard>
            )}

            {/* Compact Emote Music Volume Slider directly inside Emote & Chiêu Cuối panel */}
            <div
              data-testid="studio-emote-music-volume-panel"
              className="rounded-xl border border-violet-500/25 bg-[#060711]/80 px-3 py-2 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleToggleEmoteMusicMute}
                    title={
                      effectiveEmoteMusicVolume > 0
                        ? 'Tắt tiếng Nhạc Emote'
                        : 'Bật lại Nhạc Emote'
                    }
                    aria-label={
                      effectiveEmoteMusicVolume > 0
                        ? 'Tắt tiếng Nhạc Emote'
                        : 'Bật lại Nhạc Emote'
                    }
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                      effectiveEmoteMusicVolume > 0
                        ? 'border-amber-400/40 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25'
                        : 'border-slate-600/50 bg-slate-800/70 text-slate-400 hover:text-white'
                    }`}
                  >
                    {effectiveEmoteMusicVolume > 0 ? (
                      <Music className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>
                  <label
                    htmlFor={emoteVolumeSliderId}
                    className="truncate text-[11px] font-semibold text-[#cbd5e1]"
                  >
                    Âm lượng Nhạc Emote
                  </label>
                </div>
                <span className="font-mono-code tabular-nums text-[11px] font-bold text-amber-300">
                  {Math.round(effectiveEmoteMusicVolume * 100)}%
                </span>
              </div>
              <input
                id={emoteVolumeSliderId}
                data-testid="studio-emote-music-volume-slider"
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={effectiveEmoteMusicVolume}
                onChange={(e) =>
                  handleEmoteMusicVolumeChange(Number(e.target.value))
                }
                aria-label="Âm lượng Nhạc Emote"
                className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-violet-950/90 accent-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2 text-[11px]">
                <span className="font-semibold uppercase tracking-wider text-[#cbd5e1]">
                  Tư thế Aura nhanh
                </span>
                <span className="truncate font-medium text-amber-300">
                  {activePoseMeta.label}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {AURA_POSE_OPTIONS.map((option) => {
                  const active = currentAuraPose === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        onAppearanceChange({ ...appearance, auraPose: option.value });
                        onChangePreviewMode('human');
                      }}
                      className={`min-h-[34px] inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                        active
                          ? 'border-amber-400/75 bg-amber-500/20 text-amber-100 shadow-sm'
                          : 'border-violet-500/20 bg-[#060711]/70 text-[#cbd5e1] hover:border-violet-400/45 hover:text-white'
                      }`}
                    >
                      <span
                        className="h-2 w-2 rounded-full shrink-0"
                        style={{ backgroundColor: option.accentColor }}
                        aria-hidden="true"
                      />
                      <span className="truncate max-w-[130px]">{option.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2 text-[11px]">
                <span className="font-semibold uppercase tracking-wider text-[#cbd5e1]">
                  Xem trước Emote &amp; Tsundere
                </span>
                {currentAuraEmote !== 'none' && (
                  <button
                    type="button"
                    onClick={handleStopEmote}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-300 hover:text-rose-200"
                  >
                    <Square className="h-2.5 w-2.5 fill-current" aria-hidden="true" />
                    <span>Tắt Emote</span>
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {quickEmotes.map((option) => {
                  const active = currentAuraEmote === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={option.isFormToggle ? undefined : active}
                      onClick={() => handleTriggerEmote(option)}
                      className={`min-h-[34px] inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                        active
                          ? 'border-violet-400/80 bg-violet-500/25 text-white ring-1 ring-violet-400/40'
                          : option.characterSkin
                            ? 'border-rose-400/35 bg-rose-950/35 text-rose-100 hover:border-rose-400/60'
                            : 'border-violet-500/20 bg-[#060711]/70 text-[#cbd5e1] hover:border-violet-400/45 hover:text-white'
                      }`}
                    >
                      <span
                        className="h-2 w-2 rounded-full shrink-0"
                        style={{ backgroundColor: option.accentColor }}
                        aria-hidden="true"
                      />
                      <span className="truncate max-w-[140px]">{option.label}</span>
                      {option.isFormToggle && (
                        <RefreshCw className="h-2.5 w-2.5 text-amber-300 shrink-0" aria-hidden="true" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </MysticCard>
      </div>
    );

    const customizationColumn = (
      <div className="min-w-0 space-y-4">
        {/* Player Display Name Input */}
        <MysticCard variant="default" padding="md">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label
              htmlFor={compact ? 'drawer-player-name' : 'studio-player-name'}
              className="text-xs font-semibold uppercase tracking-wider text-[#cbd5e1]"
            >
              Tên hiển thị
            </label>
            <span className="font-mono-code text-[11px] text-[#94a3b8]">
              {playerName.length}/18
            </span>
          </div>
          <input
            ref={nameInputRef}
            id={compact ? 'drawer-player-name' : 'studio-player-name'}
            type="text"
            maxLength={18}
            value={playerName}
            onChange={(e) => onPlayerNameChange(e.target.value)}
            placeholder="Nhập tên của bạn (VD: Thợ Săn Đêm)..."
            className="min-h-[44px] w-full rounded-xl border border-violet-500/30 bg-[#060711]/85 px-4 py-2.5 text-sm font-medium text-[#f1f5f9] placeholder:text-[#94a3b8]/65 outline-none transition focus:border-amber-400/75 focus:ring-2 focus:ring-amber-400/25"
          />
          {inRoom && roomPlayerName && (
            <p className="mt-1.5 text-[11px] text-[#94a3b8]">
              Tên trong phòng hiện tại:{' '}
              <span className="font-semibold text-amber-300">{roomPlayerName}</span>. Thay
              đổi tên được lưu cho phòng hoặc ván tiếp theo.
            </p>
          )}
          {nameError && (
            <div
              role="alert"
              className="mt-2 flex items-center gap-2 rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs text-rose-100"
            >
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-300" aria-hidden="true" />
              <span>{nameError}</span>
            </div>
          )}
        </MysticCard>

        {/* Studio Section Tabs */}
        <MysticTabBar
          tabs={studioTabs}
          activeTab={activeTab}
          onChange={handleSelectTab}
          size="sm"
          fullWidth={!compact}
          ariaLabel="Tùy chỉnh ngoại hình 3D"
        />

        {/* TAB 1..4 with Framer Motion Transitions */}
        <AnimatePresence mode="wait">
          {activeTab === 'character' && (
            <motion.div
              key="studio-tab-character"
              initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
              transition={{ duration: reducedMotion ? 0.01 : 0.18, ease: [0.16, 1, 0.3, 1] }}
            >
              <MysticCard
                variant="default"
                padding="md"
                role="tabpanel"
                aria-label="Nhân vật & Skin"
                className="space-y-4"
              >
            <div>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#cbd5e1]">
                    Kho Nhân Vật &amp; Skin
                  </span>
                  <MysticBadge variant="amethyst" size="xs">
                    {filteredSkins.length}/{CHARACTER_SKIN_OPTIONS.length}
                  </MysticBadge>
                </div>
                <span className="text-xs font-semibold text-emerald-300">
                  {activeSkinMeta.label}
                </span>
              </div>

              <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div
                  role="group"
                  aria-label="Lọc danh mục skin"
                  className="flex flex-wrap gap-1.5"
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
                            : 'border-violet-500/20 bg-[#060711]/70 text-[#cbd5e1] hover:border-violet-400/45 hover:text-white'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                <div className="relative min-w-0 sm:w-48">
                  <Search
                    className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94a3b8]"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={skinSearch}
                    onChange={(e) => setSkinSearch(e.target.value)}
                    placeholder="Tìm Miku, Rimuru..."
                    aria-label="Tìm nhân vật"
                    className="min-h-[36px] w-full rounded-lg border border-violet-500/25 bg-[#060711]/80 pl-8 pr-2.5 text-xs text-[#f1f5f9] placeholder:text-[#94a3b8]/65 outline-none focus:border-amber-400/65"
                  />
                </div>
              </div>

              {filteredSkins.length === 0 ? (
                <div className="rounded-xl border border-violet-500/20 bg-[#060711]/60 p-4 text-center text-xs text-[#94a3b8]">
                  Không tìm thấy nhân vật phù hợp.
                </div>
              ) : (
                <div
                  className={
                    compact
                      ? 'grid grid-cols-2 gap-2.5 max-h-[380px] overflow-y-auto pr-1'
                      : 'grid grid-cols-2 gap-3 sm:grid-cols-3 max-h-[460px] overflow-y-auto p-0.5 pr-1.5'
                  }
                >
                  {filteredSkins.map((skin, idx) => {
                    const active = currentSkinId === skin.value;
                    const isMythicDualForm = Boolean(skin.forms);
                    const foilTone = isMythicDualForm
                      ? 'gold'
                      : skin.category === 'aura_farming'
                        ? 'amethyst'
                        : skin.category === 'anime_female'
                          ? 'crimson'
                          : 'gold';
                    const rarityBorderClass = active
                      ? isMythicDualForm
                        ? 'border-amber-300/90 bg-amber-500/12 ring-1 ring-amber-400/45'
                        : 'border-emerald-400/90 bg-emerald-500/12 ring-1 ring-emerald-400/40'
                      : isMythicDualForm
                        ? 'border-amber-400/45 bg-[#060711]/85 hover:border-amber-300/85'
                        : skin.category === 'aura_farming'
                          ? 'border-violet-400/35 bg-[#060711]/85 hover:border-violet-300/80'
                          : skin.category === 'anime_female'
                            ? 'border-rose-400/35 bg-[#060711]/85 hover:border-rose-300/80'
                            : 'border-sky-400/30 bg-[#060711]/85 hover:border-sky-300/75';
                    const portraitUrl = getCharacterPortraitUrl(
                      skin.value,
                      active ? appearance.characterForm : 0
                    );

                    return (
                      <motion.div
                        key={skin.value}
                        initial={reducedMotion ? false : { opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{
                          duration: reducedMotion ? 0.01 : 0.16,
                          delay: reducedMotion ? 0 : Math.min(idx, 8) * 0.018,
                        }}
                      >
                        <MysticFoilCard
                          variant={active ? 'hero' : 'default'}
                          glow={active ? 'gold' : false}
                          foilTone={foilTone}
                          filigree={active}
                          padding="none"
                          maxTiltDeg={3.8}
                          interactive={!compact}
                          style={{
                            boxShadow: active
                              ? `0 0 22px -4px ${skin.accentColor}90`
                              : `0 8px 20px -12px ${skin.accentColor}55`,
                          }}
                          className={`h-full overflow-hidden transition-colors ${rarityBorderClass}`}
                        >
                          <button
                            type="button"
                            aria-pressed={active}
                            onClick={() => handlePickSkin(skin)}
                            className="group relative z-10 flex h-full w-full flex-col overflow-hidden rounded-[inherit] text-left text-[#f1f5f9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                          >
                            {/* High-Res Anime Studio Portrait */}
                            <div
                              className={`relative w-full overflow-hidden bg-[#090b18] ${
                                compact ? 'h-24' : 'h-28 sm:h-32'
                              }`}
                            >
                              <img
                                src={portraitUrl}
                                alt={skin.label}
                                loading="lazy"
                                decoding="async"
                                className="h-full w-full object-cover object-top transition-transform duration-300 ease-out group-hover:scale-105"
                              />
                              <div
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-x-0 bottom-0 h-11 bg-gradient-to-t from-[#060711] via-[#060711]/55 to-transparent"
                              />
                              <span
                                className="pointer-events-none absolute left-1.5 top-1.5 inline-flex max-w-[78%] items-center gap-1 rounded-md border bg-[#060711]/80 px-1.5 py-0.5 text-[9px] font-bold leading-none text-[#f1f5f9] backdrop-blur-sm"
                                style={{
                                  borderColor: `${skin.accentColor}75`,
                                }}
                              >
                                <span
                                  className="h-1.5 w-1.5 shrink-0 rounded-full"
                                  style={{ backgroundColor: skin.accentColor }}
                                  aria-hidden="true"
                                />
                                <span className="truncate">{skin.tag}</span>
                              </span>
                              {active && (
                                <span className="pointer-events-none absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-emerald-400 text-[#060711] shadow-[0_0_10px_rgba(52,211,153,0.85)]">
                                  <Check className="h-3 w-3 stroke-[3]" aria-hidden="true" />
                                </span>
                              )}
                            </div>

                            {/* Character Name & Lore Strip */}
                            <div className="flex flex-1 flex-col justify-between gap-1 bg-[#060711]/92 px-2.5 py-2">
                              <span className="truncate text-xs font-bold leading-tight text-white group-hover:text-amber-100">
                                {skin.label}
                              </span>
                              <p className="line-clamp-2 text-[10px] leading-snug text-[#94a3b8]">
                                {skin.description}
                              </p>
                            </div>
                          </button>
                        </MysticFoilCard>
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </div>

            {dualFormMeta && (
              <div className="rounded-xl border border-rose-400/40 bg-gradient-to-r from-rose-950/45 via-[#13162b]/90 to-amber-950/35 p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-rose-100">
                    <RefreshCw className="h-3.5 w-3.5 text-rose-300" aria-hidden="true" />
                    <span>Chuyển Hình Dạng (2 Form)</span>
                  </div>
                  <span className="text-[11px] font-semibold text-amber-300">
                    {dualFormMeta.forms[currentFormIndex].label}
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {dualFormMeta.forms.map((formMeta, idx) => {
                    const formIdx = idx as CharacterFormIndex;
                    const active = currentFormIndex === formIdx;
                    const formPortraitUrl = getCharacterPortraitUrl(
                      currentSkinId,
                      formIdx
                    );
                    return (
                      <button
                        key={formMeta.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          onAppearanceChange({
                            ...appearance,
                            characterForm: formIdx,
                          });
                          onChangePreviewMode('human');
                        }}
                        className={`min-h-[54px] flex items-center gap-2.5 rounded-lg border px-2.5 py-2 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                          active
                            ? 'border-rose-400/80 bg-rose-500/20 text-rose-50 ring-1 ring-rose-400/35'
                            : 'border-violet-500/20 bg-[#060711]/75 text-[#cbd5e1] hover:border-rose-400/45'
                        }`}
                      >
                        <span className="h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-rose-300/45 bg-[#090b18]">
                          <img
                            src={formPortraitUrl}
                            alt={formMeta.label}
                            loading="lazy"
                            className="h-full w-full object-cover object-top"
                          />
                        </span>
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex w-full items-center justify-between gap-1.5">
                            <span className="truncate text-xs font-bold">
                              {formMeta.label}
                            </span>
                            {active && (
                              <Check
                                className="h-3.5 w-3.5 shrink-0 text-rose-300"
                                aria-hidden="true"
                              />
                            )}
                          </div>
                          <p className="line-clamp-2 text-[10px] leading-snug text-[#cbd5e1]">
                            {formMeta.description}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Classic & Village 3D Models */}
            <div>
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#cbd5e1]">
                  Mẫu nhân vật 3D (Cổ điển &amp; Làng)
                </span>
                <span className="text-[11px] font-medium text-amber-300">
                  {activeModel.label}
                </span>
              </div>

              <div
                className={
                  compact
                    ? 'grid grid-cols-2 gap-2'
                    : 'grid grid-cols-2 gap-2 sm:grid-cols-4'
                }
              >
                {CHARACTER_MODEL_OPTIONS.map((option) => {
                  const active = currentModelId === option.value && currentSkinId === 'none';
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
                        : 'border-violet-400/30 bg-violet-500/15 text-violet-200';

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
                        const shouldResetEmote = Boolean(boundSkin);
                        if (shouldResetEmote) {
                          onSelectEmote?.('none');
                        }
                        onAppearanceChange({
                          ...appearance,
                          characterModel: option.value,
                          characterSkin: 'none',
                          characterForm: undefined,
                          ...(shouldResetEmote || isNonClassic
                            ? shouldResetEmote
                              ? { auraEmote: 'none' }
                              : {}
                            : {}),
                        });
                        onChangePreviewMode('human');
                      }}
                      className={`relative min-h-[58px] flex flex-col items-start justify-between gap-1.5 rounded-xl border px-2.5 py-2 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                        active
                          ? 'border-amber-400/80 bg-amber-500/15 text-amber-100 ring-1 ring-amber-400/30 shadow-md'
                          : 'border-violet-500/20 bg-[#060711]/70 text-[#f1f5f9] hover:border-violet-400/45 hover:bg-[#13162b]'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-1">
                        <span className="truncate text-xs font-bold leading-tight">
                          {option.label}
                        </span>
                        {active && (
                          <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-amber-400 text-[#060711]">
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

            {!activeModel.tintable && currentSkinId === 'none' && (
              <div className="flex items-start gap-2 rounded-xl border border-violet-400/30 bg-violet-500/10 px-3 py-2 text-[11px] leading-relaxed text-violet-200">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-violet-300" aria-hidden="true" />
                <span>
                  Mẫu <strong>{activeModel.label}</strong> sử dụng chất liệu 3D nguyên bản.
                  Chọn <strong>Cổ điển</strong> hoặc mẫu gắn nhãn <strong>Đổi màu</strong> để
                  tùy chỉnh màu da &amp; màu trang phục.
                </span>
              </div>
            )}

            {/* Skin Color */}
            <div
              className={
                activeModel.tintable ? 'opacity-100 transition-opacity' : 'opacity-65 transition-opacity'
              }
            >
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#cbd5e1]">
                  Màu da
                </span>
                <span className="font-mono-code text-[11px] text-[#94a3b8]">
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
                      onClick={() => onAppearanceChange({ ...appearance, skinColor: hex })}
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

            {/* Shirt / Outfit Color */}
            <div
              className={
                activeModel.tintable ? 'opacity-100 transition-opacity' : 'opacity-65 transition-opacity'
              }
            >
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#cbd5e1]">
                  Màu trang phục
                </span>
                <span className="font-mono-code text-[11px] text-[#94a3b8]">
                  {appearance.shirtColor}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {shirtColorHexes.map((hex) => {
                  const active =
                    appearance.shirtColor.toLowerCase() === hex.toLowerCase();
                  return (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => onAppearanceChange({ ...appearance, shirtColor: hex })}
                      aria-label={`Chọn màu trang phục ${hex}`}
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
              </MysticCard>
            </motion.div>
          )}

          {/* TAB 2: FULL AURA POSES & ALL 23 SIGNATURE ULTIMATE EMOTES */}
          {activeTab === 'aura' && (
            <motion.div
              key="studio-tab-aura"
              initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
              transition={{ duration: reducedMotion ? 0.01 : 0.18, ease: [0.16, 1, 0.3, 1] }}
            >
              <MysticCard
                variant="default"
                padding="md"
                role="tabpanel"
                aria-label="Pose & Emote"
                className="space-y-4"
              >
            <div>
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#cbd5e1]">
                  Tư thế Aura-Farming
                </span>
                <span className="text-[11px] font-medium text-amber-300">
                  {activePoseMeta.label}
                </span>
              </div>

              <div
                className={
                  compact
                    ? 'grid grid-cols-1 gap-2'
                    : 'grid grid-cols-1 gap-2 sm:grid-cols-2'
                }
              >
                {AURA_POSE_OPTIONS.map((option) => {
                  const active = currentAuraPose === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        onAppearanceChange({ ...appearance, auraPose: option.value });
                        onChangePreviewMode('human');
                      }}
                      className={`min-h-[56px] flex items-start gap-2.5 rounded-xl border px-3 py-2 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                        active
                          ? 'border-amber-400/80 bg-amber-500/15 text-amber-50 ring-1 ring-amber-400/35 shadow-md'
                          : 'border-violet-500/20 bg-[#060711]/70 text-[#f1f5f9] hover:border-amber-400/40 hover:bg-[#13162b]'
                      }`}
                    >
                      <span
                        className="mt-1 h-3 w-3 shrink-0 rounded-full border border-white/40"
                        style={{
                          backgroundColor: option.accentColor,
                          boxShadow: active
                            ? `0 0 8px ${option.accentColor}`
                            : undefined,
                        }}
                        aria-hidden="true"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="truncate text-xs font-bold text-[#f1f5f9]">
                            {option.label}
                          </span>
                          <div className="flex shrink-0 items-center gap-1">
                            <span className="rounded border border-violet-400/25 bg-violet-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-[#cbd5e1]">
                              {option.tag}
                            </span>
                            {active && (
                              <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-amber-400 text-[#060711]">
                                <Check className="h-2.5 w-2.5 stroke-[3]" aria-hidden="true" />
                              </span>
                            )}
                          </div>
                        </div>
                        <p className="mt-0.5 text-[11px] leading-snug text-[#94a3b8]">
                          {option.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {exclusiveEmotes.length > 0 && (
              <div className="rounded-xl border border-rose-400/35 bg-gradient-to-br from-rose-950/35 via-[#0c0e1d] to-violet-950/35 p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-rose-200">
                    Emote Độc Quyền &amp; Chuyển Dạng
                  </span>
                  <span className="text-[11px] font-medium text-amber-300">
                    {activeSkinMeta.label}
                  </span>
                </div>

                <div
                  className={
                    compact
                      ? 'grid grid-cols-1 gap-2'
                      : 'grid grid-cols-1 gap-2 sm:grid-cols-2'
                  }
                >
                  {exclusiveEmotes.map((option) => {
                    const active = currentAuraEmote === option.value;
                    const track = option.trackId
                      ? EMOTE_MUSIC_TRACKS[option.trackId]
                      : null;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        aria-pressed={option.isFormToggle ? undefined : active}
                        onClick={() => handleTriggerEmote(option)}
                        className={`min-h-[56px] flex items-start gap-2.5 rounded-xl border px-3 py-2 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                          active
                            ? 'border-rose-400/85 bg-rose-500/20 text-rose-50 ring-1 ring-rose-400/35 shadow-md'
                            : 'border-violet-500/20 bg-[#060711]/75 text-[#f1f5f9] hover:border-rose-400/45 hover:bg-[#13162b]'
                        }`}
                      >
                        <span
                          className="mt-1 h-3 w-3 shrink-0 rounded-full border border-white/40"
                          style={{
                            backgroundColor: option.accentColor,
                            boxShadow: active
                              ? `0 0 10px ${option.accentColor}`
                              : undefined,
                          }}
                          aria-hidden="true"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="truncate text-xs font-bold text-[#f1f5f9]">
                              {option.label}
                            </span>
                            {option.isFormToggle ? (
                              <span className="inline-flex items-center gap-1 rounded border border-amber-400/40 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-200">
                                <RefreshCw className="h-2.5 w-2.5" aria-hidden="true" />
                                Form {currentFormIndex}
                              </span>
                            ) : active ? (
                              <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-rose-400 text-[#060711]">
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
                          <p className="mt-0.5 text-[11px] leading-snug text-[#cbd5e1]">
                            {option.description}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ALL 23 CHARACTER-EXCLUSIVE SIGNATURE EMOTES & VOICE/SFX GALLERY */}
            <div className="rounded-2xl border border-amber-400/35 bg-gradient-to-br from-[#14112e]/90 via-[#0c0e1d] to-[#1e0d1c]/80 p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Zap className="h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
                  <span className="text-xs font-extrabold uppercase tracking-wider text-amber-200">
                    Kho 23 Chiêu Cuối Độc Quyền · Voice &amp; SFX
                  </span>
                </div>
                <MysticBadge variant="gold" size="xs">
                  {filteredSignatureSpecs.length}/{ALL_SIGNATURE_SPECS.length} Chiêu Cuối
                </MysticBadge>
              </div>

              <div
                role="group"
                aria-label="Lọc chiêu cuối theo nhóm nhân vật"
                className="flex flex-wrap gap-1.5"
              >
                {SIGNATURE_CATEGORY_TABS.map((cat) => {
                  const activeCat = signatureFilter === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      aria-pressed={activeCat}
                      onClick={() => setSignatureFilter(cat.id)}
                      className={`min-h-[34px] rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                        activeCat
                          ? 'border-amber-400/75 bg-amber-500/20 text-amber-100'
                          : 'border-violet-500/25 bg-[#060711]/70 text-[#cbd5e1] hover:border-violet-400/45 hover:text-white'
                      }`}
                    >
                      {cat.label}
                    </button>
                  );
                })}
              </div>

              <div
                className={
                  compact
                    ? 'grid grid-cols-1 gap-2 max-h-[360px] overflow-y-auto pr-1'
                    : 'grid grid-cols-1 gap-2 sm:grid-cols-2 max-h-[380px] overflow-y-auto p-0.5 pr-1.5'
                }
              >
                {filteredSignatureSpecs.map((spec) => {
                  const isEmoteActive =
                    currentAuraEmote === spec.emoteId && currentSkinId === spec.skinId;
                  const skinMeta = CHARACTER_SKIN_OPTIONS.find(
                    (s) => s.value === spec.skinId
                  );
                  const emoteMeta = AURA_EMOTE_OPTIONS.find(
                    (e) => e.value === spec.emoteId
                  );
                  const track = emoteMeta?.trackId
                    ? EMOTE_MUSIC_TRACKS[emoteMeta.trackId]
                    : null;

                  return (
                    <MysticFoilCard
                      key={spec.emoteId}
                      variant={isEmoteActive ? 'hero' : 'default'}
                      glow={isEmoteActive ? 'gold' : false}
                      foilTone={
                        skinMeta?.category === 'aura_farming' ? 'amethyst' : 'crimson'
                      }
                      filigree={isEmoteActive}
                      padding="none"
                      maxTiltDeg={3.2}
                      interactive={!compact}
                      className={`transition-colors ${
                        isEmoteActive
                          ? 'border-amber-400/85 bg-amber-500/15 ring-1 ring-amber-400/35'
                          : 'border-violet-500/25 bg-[#060711]/80 hover:border-amber-400/50'
                      }`}
                    >
                      <button
                        type="button"
                        aria-pressed={isEmoteActive}
                        onClick={() => handleActivateSignatureEmote(spec)}
                        className="relative z-10 flex w-full flex-col items-start gap-1.5 rounded-[inherit] p-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                      >
                        <div className="flex w-full items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-2">
                            <span
                              className="h-7 w-7 shrink-0 overflow-hidden rounded-lg border bg-[#090b18]"
                              style={{
                                borderColor: `${spec.accentColor}99`,
                                boxShadow: `0 0 8px -2px ${spec.accentColor}88`,
                              }}
                            >
                              <img
                                src={getCharacterPortraitUrl(
                                  spec.skinId,
                                  spec.skinId === currentSkinId
                                    ? appearance.characterForm
                                    : 0
                                )}
                                alt=""
                                aria-hidden="true"
                                loading="lazy"
                                className="h-full w-full object-cover object-top"
                              />
                            </span>
                            <span className="truncate text-xs font-bold text-white">
                              {skinMeta?.label ?? spec.skinId}
                            </span>
                          </div>
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                            <Volume2 className="h-2.5 w-2.5" aria-hidden="true" />
                            <span>Kích hoạt</span>
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-amber-300">
                          <span className="truncate">{spec.title}</span>
                          {track && (
                            <span className="rounded border border-violet-400/30 bg-violet-500/15 px-1.5 py-0.5 font-mono-code text-[9px] text-violet-200">
                              {track.bpm} BPM
                            </span>
                          )}
                        </div>

                        <p className="line-clamp-1 text-[11px] font-semibold text-[#f1f5f9]">
                          「{spec.japaneseLine}」
                        </p>
                        <p className="line-clamp-2 text-[10px] leading-snug text-[#cbd5e1]">
                          {spec.vietnameseLine}
                        </p>
                      </button>
                    </MysticFoilCard>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#cbd5e1]">
                  Emote &amp; Nhạc Nền Chung
                </span>
                <span className="text-[11px] font-medium text-violet-300">
                  {activeEmoteMeta.label}
                </span>
              </div>

              <div
                className={
                  compact
                    ? 'grid grid-cols-1 gap-2'
                    : 'grid grid-cols-1 gap-2 sm:grid-cols-2'
                }
              >
                {universalEmotes.map((option) => {
                  const active = currentAuraEmote === option.value;
                  const track = option.trackId
                    ? EMOTE_MUSIC_TRACKS[option.trackId]
                    : null;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => handleTriggerEmote(option)}
                      className={`min-h-[56px] flex items-start gap-2.5 rounded-xl border px-3 py-2 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                        active
                          ? 'border-violet-400/85 bg-violet-500/20 text-violet-50 ring-1 ring-violet-400/35 shadow-md'
                          : 'border-violet-500/20 bg-[#060711]/70 text-[#f1f5f9] hover:border-violet-400/45 hover:bg-[#13162b]'
                      }`}
                    >
                      <span
                        className="mt-1 h-3 w-3 shrink-0 rounded-full border border-white/40"
                        style={{
                          backgroundColor: option.accentColor,
                          boxShadow: active
                            ? `0 0 10px ${option.accentColor}`
                            : undefined,
                        }}
                        aria-hidden="true"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="truncate text-xs font-bold text-[#f1f5f9]">
                            {option.label}
                          </span>
                          {active && (
                            <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-violet-400 text-[#060711]">
                              <Check className="h-2.5 w-2.5 stroke-[3]" aria-hidden="true" />
                            </span>
                          )}
                        </div>
                        {track && (
                          <div className="mt-0.5 inline-flex items-center gap-1 rounded border border-violet-400/30 bg-violet-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-violet-200">
                            <Music className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                            <span className="truncate">{track.title}</span>
                          </div>
                        )}
                        <p className="mt-0.5 text-[11px] leading-snug text-[#94a3b8]">
                          {option.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {youtubeTracks.length > 0 && (
              <div className="rounded-xl border border-violet-500/20 bg-[#060711]/70 p-2.5">
                <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#cbd5e1]">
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
                      className="min-h-[36px] inline-flex items-center gap-1.5 rounded-lg border border-violet-500/25 bg-[#0c0e1d] px-2.5 py-1 text-[11px] font-medium text-[#cbd5e1] transition hover:border-amber-400/50 hover:text-amber-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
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
              </MysticCard>
            </motion.div>
          )}

          {/* TAB 3: WOLF STYLES */}
          {activeTab === 'wolf' && (
            <motion.div
              key="studio-tab-wolf"
              initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
              transition={{ duration: reducedMotion ? 0.01 : 0.18, ease: [0.16, 1, 0.3, 1] }}
            >
              <MysticCard
                variant="default"
                padding="md"
                role="tabpanel"
                aria-label="Dạng Sói"
                className="space-y-3.5"
              >
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/35 bg-gradient-to-r from-rose-950/60 via-[#13162b] to-rose-950/40 px-3 py-2.5 text-xs leading-relaxed text-rose-100">
              <PawPrint className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
              <span>
                Khi vào vai Ma Sói, bạn sẽ hóa thành hình dạng Sói 3D này trong đêm săn mồi
                và màn lật bài cuối trận.
              </span>
            </div>

            <div
              className={
                compact
                  ? 'grid grid-cols-1 gap-2'
                  : 'grid grid-cols-1 gap-2 sm:grid-cols-2'
              }
            >
              {WOLF_STYLE_OPTIONS.map((option) => {
                const active = currentWolfStyle === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      onAppearanceChange({ ...appearance, wolfStyle: option.value });
                      onChangePreviewMode('wolf');
                    }}
                    className={`min-h-[56px] flex items-start gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                      active
                        ? 'border-rose-400/85 bg-rose-500/15 text-rose-50 ring-1 ring-rose-400/35 shadow-md'
                        : 'border-violet-500/20 bg-[#060711]/70 text-[#f1f5f9] hover:border-rose-400/40 hover:bg-[#13162b]'
                    }`}
                  >
                    <span
                      className="mt-1 h-3.5 w-3.5 shrink-0 rounded-full border border-white/40"
                      style={{
                        backgroundColor: option.accentColor,
                        boxShadow: active
                          ? `0 0 10px ${option.accentColor}`
                          : undefined,
                      }}
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-bold tracking-wide text-[#f1f5f9]">
                          {option.label}
                        </span>
                        {active && (
                          <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-rose-500 text-white">
                            <Check className="h-2.5 w-2.5 stroke-[3]" aria-hidden="true" />
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[11px] leading-snug text-[#94a3b8]">
                        {option.description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
              </MysticCard>
            </motion.div>
          )}

          {/* TAB 4: HATS, HAT COLORS & ACCESSORIES */}
          {activeTab === 'accessories' && (
            <motion.div
              key="studio-tab-accessories"
              initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
              transition={{ duration: reducedMotion ? 0.01 : 0.18, ease: [0.16, 1, 0.3, 1] }}
            >
              <MysticCard
                variant="default"
                padding="md"
                role="tabpanel"
                aria-label="Mũ & Phụ kiện"
                className="space-y-4"
              >
            <div>
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#cbd5e1]">
                  Kiểu mũ
                </span>
                <span className="text-[11px] font-medium text-amber-300">
                  {hatStyleOptions.find((h) => h.id === appearance.hatStyle)?.label ??
                    String(appearance.hatStyle)}
                </span>
              </div>
              <div
                className={
                  compact
                    ? 'grid grid-cols-2 gap-2'
                    : 'grid grid-cols-2 gap-2 sm:grid-cols-4'
                }
              >
                {hatStyleOptions.map((option) => {
                  const active = appearance.hatStyle === option.id;
                  return (
                    <button
                      key={String(option.id)}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        onAppearanceChange({ ...appearance, hatStyle: option.id });
                        onChangePreviewMode('human');
                      }}
                      className={`min-h-[44px] rounded-xl border px-2.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                        active
                          ? 'border-amber-400/80 bg-amber-500/20 text-amber-200 ring-1 ring-amber-400/30 shadow-inner'
                          : 'border-violet-500/20 bg-[#060711]/70 text-[#cbd5e1] hover:border-violet-400/45 hover:bg-[#13162b]'
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div
              className={
                hasHat ? 'opacity-100 transition-opacity' : 'opacity-60 transition-opacity'
              }
            >
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#cbd5e1]">
                  Màu mũ
                </span>
                {!hasHat && (
                  <span className="text-[11px] text-[#94a3b8]">
                    Chọn kiểu mũ để áp dụng
                  </span>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {hatColorHexes.map((hex) => {
                  const active =
                    appearance.hatColor.toLowerCase() === hex.toLowerCase();
                  const light = isLightHex(hex);
                  return (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => onAppearanceChange({ ...appearance, hatColor: hex })}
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
                <span className="text-xs font-semibold uppercase tracking-wider text-[#cbd5e1]">
                  Phụ kiện &amp; Hào quang
                </span>
                <span className="text-[11px] font-medium text-amber-300">
                  {ACCESSORY_OPTIONS.find((item) => item.value === currentAccessory)
                    ?.label ?? 'Không'}
                </span>
              </div>
              <div
                className={
                  compact
                    ? 'grid grid-cols-2 gap-2'
                    : 'grid grid-cols-2 gap-2 sm:grid-cols-3'
                }
              >
                {ACCESSORY_OPTIONS.map((option) => {
                  const active = currentAccessory === option.value;
                  const dotColor = ACCESSORY_ACCENT_MAP[option.value];
                  return (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        onAppearanceChange({ ...appearance, accessory: option.value });
                        onChangePreviewMode('human');
                      }}
                      className={`min-h-[44px] flex items-center justify-center gap-2 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                        active
                          ? 'border-amber-400/80 bg-amber-500/20 text-amber-200 ring-1 ring-amber-400/30 shadow-inner'
                          : 'border-violet-500/20 bg-[#060711]/70 text-[#cbd5e1] hover:border-violet-400/45 hover:bg-[#13162b]'
                      }`}
                    >
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full border border-white/35"
                        style={{
                          backgroundColor: dotColor,
                          boxShadow:
                            option.value !== 'none' && active
                              ? `0 0 8px ${dotColor}`
                              : undefined,
                        }}
                        aria-hidden="true"
                      />
                      <span className="truncate">{option.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
              </MysticCard>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );

    if (compact) {
      return (
        <div className="space-y-4">
          {previewColumn}
          {customizationColumn}
        </div>
      );
    }

    return (
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="lg:col-span-5">{previewColumn}</div>
        <div className="lg:col-span-7">{customizationColumn}</div>
      </div>
    );
  }
);

export default CharacterStudio;
