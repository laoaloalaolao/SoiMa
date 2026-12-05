import React, {
  createContext,
  forwardRef,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import {
  AnimatePresence,
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from 'framer-motion';
import { AlertTriangle, Loader2, X } from 'lucide-react';
import type {
  AuraEmoteId,
  CreateRoomOptions,
  PlayerAppearance,
  PublicRoomSummary,
} from '../../types/game';
import {
  DEFAULT_EMOTE_MUSIC_VOLUME,
  emoteMusicService,
} from '../../services/emoteMusicService';

function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ');
}

function hasExplicitPositionClass(className?: string): boolean {
  if (!className) return false;
  return /\b(fixed|absolute|sticky|relative)\b/.test(className);
}

const VOICE_LINES_STORAGE_KEY = 'ms3d_emote_voice_enabled_v1';

function loadStoredVoiceLinesPref(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const raw = window.localStorage.getItem(VOICE_LINES_STORAGE_KEY);
    if (raw === '0' || raw === 'false') return false;
    return true;
  } catch {
    return true;
  }
}

// ============================================================================
// Ornate Gold / Amethyst SVG Corner Filigree ("Huyết Nguyệt Ma Pháp")
// ============================================================================

interface MysticCornerFiligreeProps {
  tone?: 'gold' | 'amethyst' | 'crimson' | 'cyan';
  prominent?: boolean;
}

const FILIGREE_COLORS: Record<
  NonNullable<MysticCornerFiligreeProps['tone']>,
  { primary: string; secondary: string }
> = {
  gold: { primary: '#fbbf24', secondary: '#a78bfa' },
  amethyst: { primary: '#c4b5fd', secondary: '#fbbf24' },
  crimson: { primary: '#fb7185', secondary: '#fbbf24' },
  cyan: { primary: '#67e8f9', secondary: '#c4b5fd' },
};

const CornerFiligreeGlyph: React.FC<{
  primary: string;
  secondary: string;
  className: string;
}> = ({ primary, secondary, className }) => (
  <svg
    viewBox="0 0 28 28"
    fill="none"
    aria-hidden="true"
    className={className}
  >
    <path
      d="M2 20V6.5C2 4.015 4.015 2 6.5 2H20"
      stroke={primary}
      strokeWidth="1.2"
      strokeLinecap="round"
      strokeOpacity="0.85"
    />
    <path
      d="M5.5 15.5V7.5C5.5 6.395 6.395 5.5 7.5 5.5H15.5"
      stroke={secondary}
      strokeWidth="0.9"
      strokeLinecap="round"
      strokeOpacity="0.65"
    />
    <path
      d="M6.5 2.8L9.2 5.5L6.5 8.2L3.8 5.5Z"
      fill={primary}
      fillOpacity="0.82"
    />
    <circle cx="12.5" cy="5.5" r="1" fill={secondary} fillOpacity="0.75" />
    <circle cx="5.5" cy="12.5" r="1" fill={secondary} fillOpacity="0.75" />
  </svg>
);

const MysticCornerFiligree = React.memo<MysticCornerFiligreeProps>(
  function MysticCornerFiligree({ tone = 'gold', prominent = false }) {
    const palette = FILIGREE_COLORS[tone];
    const sizeClass = prominent
      ? 'w-6 h-6 opacity-80'
      : 'w-5 h-5 opacity-60';

    return (
      <div
        aria-hidden="true"
        className="pointer-events-none select-none absolute inset-0 overflow-hidden rounded-[inherit]"
      >
        <CornerFiligreeGlyph
          primary={palette.primary}
          secondary={palette.secondary}
          className={cx('absolute top-1.5 left-1.5', sizeClass)}
        />
        <CornerFiligreeGlyph
          primary={palette.primary}
          secondary={palette.secondary}
          className={cx('absolute top-1.5 right-1.5 -scale-x-100', sizeClass)}
        />
        <CornerFiligreeGlyph
          primary={palette.primary}
          secondary={palette.secondary}
          className={cx('absolute bottom-1.5 left-1.5 -scale-y-100', sizeClass)}
        />
        <CornerFiligreeGlyph
          primary={palette.primary}
          secondary={palette.secondary}
          className={cx('absolute bottom-1.5 right-1.5 -scale-x-100 -scale-y-100', sizeClass)}
        />
      </div>
    );
  }
);

// ============================================================================
// useActionLock — Ref-guarded anti-spam lock for async / socket actions
// ============================================================================

export interface ActionLockApi {
  pendingActions: Readonly<Record<string, boolean>>;
  isLocked: (key: string) => boolean;
  lock: (key: string, customTimeoutMs?: number) => boolean;
  unlock: (key: string) => void;
  unlockAll: () => void;
  runLocked: <T>(
    key: string,
    fn: () => T | Promise<T>,
    customTimeoutMs?: number
  ) => Promise<T | undefined>;
}

export function useActionLock(timeoutMs = 8000): ActionLockApi {
  const lockedRef = useRef<Set<string>>(new Set());
  const timersRef = useRef<Map<string, number>>(new Map());
  const [pendingActions, setPendingActions] = useState<Record<string, boolean>>({});

  const clearTimer = useCallback((key: string) => {
    const existing = timersRef.current.get(key);
    if (existing !== undefined) {
      window.clearTimeout(existing);
      timersRef.current.delete(key);
    }
  }, []);

  const unlock = useCallback(
    (key: string) => {
      clearTimer(key);
      if (!lockedRef.current.has(key)) return;
      lockedRef.current.delete(key);
      setPendingActions((prev) => {
        if (!prev[key]) return prev;
        const next = { ...prev };
        delete next[key];
        return next;
      });
    },
    [clearTimer]
  );

  const unlockAll = useCallback(() => {
    timersRef.current.forEach((timerId) => window.clearTimeout(timerId));
    timersRef.current.clear();
    if (lockedRef.current.size === 0) return;
    lockedRef.current.clear();
    setPendingActions({});
  }, []);

  const lock = useCallback(
    (key: string, customTimeoutMs?: number): boolean => {
      if (lockedRef.current.has(key)) {
        return false;
      }
      lockedRef.current.add(key);
      setPendingActions((prev) => (prev[key] ? prev : { ...prev, [key]: true }));

      const effectiveTimeout = customTimeoutMs ?? timeoutMs;
      if (effectiveTimeout > 0 && typeof window !== 'undefined') {
        clearTimer(key);
        const timerId = window.setTimeout(() => {
          timersRef.current.delete(key);
          if (lockedRef.current.has(key)) {
            lockedRef.current.delete(key);
            setPendingActions((prev) => {
              if (!prev[key]) return prev;
              const next = { ...prev };
              delete next[key];
              return next;
            });
          }
        }, effectiveTimeout);
        timersRef.current.set(key, timerId);
      }
      return true;
    },
    [clearTimer, timeoutMs]
  );

  const runLocked = useCallback(
    async <T,>(
      key: string,
      fn: () => T | Promise<T>,
      customTimeoutMs?: number
    ): Promise<T | undefined> => {
      if (!lock(key, customTimeoutMs)) {
        return undefined;
      }
      try {
        return await fn();
      } finally {
        unlock(key);
      }
    },
    [lock, unlock]
  );

  const isLocked = useCallback(
    (key: string): boolean => Boolean(pendingActions[key]) || lockedRef.current.has(key),
    [pendingActions]
  );

  useEffect(() => {
    return () => {
      timersRef.current.forEach((timerId) => window.clearTimeout(timerId));
      timersRef.current.clear();
      lockedRef.current.clear();
    };
  }, []);

  return {
    pendingActions,
    isLocked,
    lock,
    unlock,
    unlockAll,
    runLocked,
  };
}

// ============================================================================
// MysticAppContext — Shared public rooms, visibility, action-lock & Cut-In bridge
// ============================================================================

export interface MysticCutInState {
  emoteId: AuraEmoteId;
  playerName: string;
  triggerId: number;
}

export interface MysticAppContextValue {
  publicRooms: PublicRoomSummary[];
  isRefreshingPublicRooms: boolean;
  onRefreshPublicRooms: () => void;
  onCreateRoomWithOptions: (
    name: string,
    appearance: PlayerAppearance,
    options?: CreateRoomOptions
  ) => void;
  onUpdateVisibility: (isPublic: boolean, roomName?: string) => void;
  pendingActions: Readonly<Record<string, boolean>>;
  isActionPending: (key: string) => boolean;
  runLocked: <T>(
    key: string,
    fn: () => T | Promise<T>,
    customTimeoutMs?: number
  ) => Promise<T | undefined>;
  activeCutIn?: MysticCutInState | null;
  triggerCutIn?: (emoteId: AuraEmoteId, playerName: string) => void;
  voiceLinesEnabled?: boolean;
  onToggleVoiceLines?: () => void;
  emoteMusicVolume?: number;
  onChangeEmoteMusicVolume?: (volume: number) => void;
  onReplayIntroCutscene?: () => void;
}

export interface MysticAppResolvedContextValue
  extends Required<
    Pick<
      MysticAppContextValue,
      | 'activeCutIn'
      | 'triggerCutIn'
      | 'voiceLinesEnabled'
      | 'onToggleVoiceLines'
      | 'emoteMusicVolume'
      | 'onChangeEmoteMusicVolume'
      | 'onReplayIntroCutscene'
    >
  >,
    Omit<
      MysticAppContextValue,
      | 'activeCutIn'
      | 'triggerCutIn'
      | 'voiceLinesEnabled'
      | 'onToggleVoiceLines'
      | 'emoteMusicVolume'
      | 'onChangeEmoteMusicVolume'
      | 'onReplayIntroCutscene'
    > {}

const DEFAULT_MYSTIC_APP_CONTEXT: MysticAppResolvedContextValue = {
  publicRooms: [],
  isRefreshingPublicRooms: false,
  onRefreshPublicRooms: () => {},
  onCreateRoomWithOptions: () => {},
  onUpdateVisibility: () => {},
  pendingActions: {},
  isActionPending: () => false,
  runLocked: async (_key, fn) => await fn(),
  activeCutIn: null,
  triggerCutIn: () => {},
  voiceLinesEnabled: true,
  onToggleVoiceLines: () => {},
  emoteMusicVolume: DEFAULT_EMOTE_MUSIC_VOLUME,
  onChangeEmoteMusicVolume: () => {},
  onReplayIntroCutscene: () => {},
};

export const MysticAppContext = createContext<MysticAppResolvedContextValue>(
  DEFAULT_MYSTIC_APP_CONTEXT
);

export const RoomExtrasContext = MysticAppContext;

export interface MysticAppProviderProps {
  value: MysticAppContextValue;
  children: React.ReactNode;
}

const FALLBACK_CUT_IN_TTL_MS = 2900;

export const MysticAppProvider: React.FC<MysticAppProviderProps> = ({
  value,
  children,
}) => {
  const [fallbackCutIn, setFallbackCutIn] = useState<MysticCutInState | null>(null);
  const [fallbackVoiceEnabled, setFallbackVoiceEnabled] = useState<boolean>(
    loadStoredVoiceLinesPref
  );
  const [fallbackEmoteMusicVolume, setFallbackEmoteMusicVolume] = useState<number>(() =>
    emoteMusicService.getVolume()
  );
  const cutInCounterRef = useRef<number>(0);
  const cutInTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (cutInTimerRef.current !== null) {
        window.clearTimeout(cutInTimerRef.current);
      }
    };
  }, []);

  const fallbackTriggerCutIn = useCallback(
    (emoteId: AuraEmoteId, playerName: string) => {
      if (!emoteId || emoteId === 'none') return;
      cutInCounterRef.current += 1;
      const triggerId = Date.now() * 100 + (cutInCounterRef.current % 100);
      setFallbackCutIn({
        emoteId,
        playerName: playerName || 'Người chơi',
        triggerId,
      });
      if (cutInTimerRef.current !== null) {
        window.clearTimeout(cutInTimerRef.current);
      }
      if (typeof window !== 'undefined') {
        cutInTimerRef.current = window.setTimeout(() => {
          setFallbackCutIn((prev) => (prev?.triggerId === triggerId ? null : prev));
          cutInTimerRef.current = null;
        }, FALLBACK_CUT_IN_TTL_MS);
      }
    },
    []
  );

  const fallbackToggleVoiceLines = useCallback(() => {
    setFallbackVoiceEnabled((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(VOICE_LINES_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // Ignore storage restrictions
      }
      return next;
    });
  }, []);

  const fallbackChangeEmoteMusicVolume = useCallback((volume: number) => {
    emoteMusicService.setVolume(volume);
    setFallbackEmoteMusicVolume(emoteMusicService.getVolume());
  }, []);

  const fallbackReplayIntroCutscene = useCallback(() => {}, []);

  const resolvedValue = useMemo<MysticAppResolvedContextValue>(
    () => ({
      ...value,
      activeCutIn:
        value.activeCutIn !== undefined ? value.activeCutIn : fallbackCutIn,
      triggerCutIn: value.triggerCutIn ?? fallbackTriggerCutIn,
      voiceLinesEnabled:
        value.voiceLinesEnabled !== undefined
          ? value.voiceLinesEnabled
          : fallbackVoiceEnabled,
      onToggleVoiceLines: value.onToggleVoiceLines ?? fallbackToggleVoiceLines,
      emoteMusicVolume:
        value.emoteMusicVolume !== undefined
          ? value.emoteMusicVolume
          : fallbackEmoteMusicVolume,
      onChangeEmoteMusicVolume:
        value.onChangeEmoteMusicVolume ?? fallbackChangeEmoteMusicVolume,
      onReplayIntroCutscene:
        value.onReplayIntroCutscene ?? fallbackReplayIntroCutscene,
    }),
    [
      value,
      fallbackCutIn,
      fallbackTriggerCutIn,
      fallbackVoiceEnabled,
      fallbackToggleVoiceLines,
      fallbackEmoteMusicVolume,
      fallbackChangeEmoteMusicVolume,
      fallbackReplayIntroCutscene,
    ]
  );

  return (
    <MysticAppContext.Provider value={resolvedValue}>
      {children}
    </MysticAppContext.Provider>
  );
};

export function useMysticApp(): MysticAppResolvedContextValue {
  return useContext(MysticAppContext);
}

// ============================================================================
// MysticCard
// ============================================================================

export type MysticCardVariant =
  | 'default'
  | 'elevated'
  | 'strong'
  | 'ghost'
  | 'hero';
export type MysticCardGlow = boolean | 'amethyst' | 'gold' | 'crimson' | 'emerald';
export type MysticCardPadding = 'none' | 'sm' | 'md' | 'lg';

export interface MysticCardProps extends React.HTMLAttributes<HTMLElement> {
  as?: 'div' | 'section' | 'article' | 'aside';
  variant?: MysticCardVariant;
  glow?: MysticCardGlow;
  padding?: MysticCardPadding;
  filigree?: boolean;
}

const CARD_VARIANT_CLASSES: Record<MysticCardVariant, string> = {
  default: 'mystic-glass',
  elevated: 'bg-[#13162b]/90 backdrop-blur-md border border-violet-500/30',
  strong: 'mystic-glass-strong',
  ghost: 'bg-[#0c0e1d]/55 border border-violet-500/15',
  hero: 'mystic-glass-strong mystic-card-foil border border-amber-400/35',
};

const CARD_PADDING_CLASSES: Record<MysticCardPadding, string> = {
  none: '',
  sm: 'p-3',
  md: 'p-4 sm:p-5',
  lg: 'p-5 sm:p-6',
};

function resolveGlowClass(glow?: MysticCardGlow): string {
  if (!glow) return '';
  if (glow === true || glow === 'amethyst') return 'mystic-border-glow';
  if (glow === 'gold') return 'mystic-border-gold-glow';
  if (glow === 'crimson') {
    return 'border-rose-500/45 shadow-[0_12px_30px_-12px_rgba(6,7,17,0.9),0_0_24px_-8px_rgba(225,29,72,0.35)]';
  }
  return 'border-emerald-500/45 shadow-[0_12px_30px_-12px_rgba(6,7,17,0.9),0_0_24px_-8px_rgba(16,185,129,0.3)]';
}

function resolveFiligreeTone(
  glow?: MysticCardGlow,
  variant?: MysticCardVariant
): 'gold' | 'amethyst' | 'crimson' | 'cyan' {
  if (glow === 'crimson') return 'crimson';
  if (glow === 'emerald') return 'cyan';
  if (glow === 'gold' || variant === 'hero') return 'gold';
  return 'amethyst';
}

export const MysticCard = React.memo<MysticCardProps>(function MysticCard({
  as = 'div',
  variant = 'default',
  glow = false,
  padding = 'md',
  filigree,
  className,
  children,
  ...rest
}) {
  const Tag = as;
  const showFiligree =
    filigree !== undefined
      ? filigree
      : variant === 'elevated' || variant === 'hero';
  const needsRelative =
    (showFiligree || variant === 'hero') && !hasExplicitPositionClass(className);

  return (
    <Tag
      className={cx(
        'rounded-2xl text-[#f1f5f9] shadow-[0_10px_28px_-14px_rgba(6,7,17,0.88)]',
        needsRelative && 'relative',
        CARD_VARIANT_CLASSES[variant],
        CARD_PADDING_CLASSES[padding],
        resolveGlowClass(glow),
        className
      )}
      {...rest}
    >
      {showFiligree && (
        <MysticCornerFiligree
          tone={resolveFiligreeTone(glow, variant)}
          prominent={variant === 'hero'}
        />
      )}
      {children}
    </Tag>
  );
});

// ============================================================================
// MysticFoilCard — Mouse-tracked 3D perspective tilt + holographic foil sheen
// ============================================================================

export interface MysticFoilCardProps
  extends Omit<MysticCardProps, 'as'> {
  as?: 'div' | 'section' | 'article' | 'aside';
  maxTiltDeg?: number;
  foilTone?: 'gold' | 'amethyst' | 'crimson' | 'cyan';
  interactive?: boolean;
}

const FOIL_SHEEN_COLORS: Record<
  NonNullable<MysticFoilCardProps['foilTone']>,
  { spot: string; secondary: string }
> = {
  gold: {
    spot: 'rgba(251, 191, 36, 0.22)',
    secondary: 'rgba(167, 139, 250, 0.16)',
  },
  amethyst: {
    spot: 'rgba(167, 139, 250, 0.24)',
    secondary: 'rgba(251, 191, 36, 0.14)',
  },
  crimson: {
    spot: 'rgba(244, 63, 94, 0.24)',
    secondary: 'rgba(251, 191, 36, 0.15)',
  },
  cyan: {
    spot: 'rgba(56, 189, 248, 0.22)',
    secondary: 'rgba(167, 139, 250, 0.16)',
  },
};

const MysticFoilCardBase = forwardRef<HTMLDivElement, MysticFoilCardProps>(
  function MysticFoilCard(
    {
      as = 'div',
      variant = 'hero',
      glow = 'gold',
      padding = 'md',
      filigree = true,
      maxTiltDeg = 5.5,
      foilTone = 'gold',
      interactive = true,
      className,
      style,
      onPointerMove,
      onPointerLeave,
      children,
      ...rest
    },
    forwardedRef
  ) {
    const reducedMotion = useReducedMotion();
    const localRef = useRef<HTMLDivElement | null>(null);

    const setMergedRef = useCallback(
      (node: HTMLDivElement | null) => {
        localRef.current = node;
        if (typeof forwardedRef === 'function') {
          forwardedRef(node);
        } else if (forwardedRef) {
          (forwardedRef as React.MutableRefObject<HTMLDivElement | null>).current =
            node;
        }
      },
      [forwardedRef]
    );

    const rawRotateX = useMotionValue(0);
    const rawRotateY = useMotionValue(0);
    const sheenX = useMotionValue(50);
    const sheenY = useMotionValue(50);
    const rawSheenOpacity = useMotionValue(0);

    const rotateX = useSpring(rawRotateX, {
      stiffness: 280,
      damping: 24,
      mass: 0.6,
    });
    const rotateY = useSpring(rawRotateY, {
      stiffness: 280,
      damping: 24,
      mass: 0.6,
    });
    const sheenOpacity = useSpring(rawSheenOpacity, {
      stiffness: 260,
      damping: 28,
    });

    const palette = FOIL_SHEEN_COLORS[foilTone];
    const sheenBackground = useMotionTemplate`radial-gradient(280px circle at ${sheenX}% ${sheenY}%, ${palette.spot} 0%, ${palette.secondary} 38%, rgba(6, 7, 17, 0) 74%)`;

    const handlePointerMove = useCallback(
      (event: React.PointerEvent<HTMLDivElement>) => {
        onPointerMove?.(event);
        if (!interactive || reducedMotion || event.pointerType !== 'mouse') {
          return;
        }
        const el = localRef.current;
        if (!el) return;
        const rect = el.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;

        const nx = (event.clientX - rect.left) / rect.width;
        const ny = (event.clientY - rect.top) / rect.height;
        const clampedX = Math.max(0, Math.min(1, nx));
        const clampedY = Math.max(0, Math.min(1, ny));

        rawRotateY.set((clampedX - 0.5) * 2 * maxTiltDeg);
        rawRotateX.set((0.5 - clampedY) * 2 * maxTiltDeg);
        sheenX.set(Math.round(clampedX * 100));
        sheenY.set(Math.round(clampedY * 100));
        rawSheenOpacity.set(1);
      },
      [
        interactive,
        maxTiltDeg,
        onPointerMove,
        rawRotateX,
        rawRotateY,
        rawSheenOpacity,
        reducedMotion,
        sheenX,
        sheenY,
      ]
    );

    const handlePointerLeave = useCallback(
      (event: React.PointerEvent<HTMLDivElement>) => {
        onPointerLeave?.(event);
        rawRotateX.set(0);
        rawRotateY.set(0);
        rawSheenOpacity.set(0);
      },
      [onPointerLeave, rawRotateX, rawRotateY, rawSheenOpacity]
    );

    const MotionTag =
      as === 'section'
        ? motion.section
        : as === 'article'
          ? motion.article
          : as === 'aside'
            ? motion.aside
            : motion.div;

    const needsRelative = !hasExplicitPositionClass(className);

    return (
      <MotionTag
        ref={setMergedRef as React.Ref<never>}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        style={
          reducedMotion || !interactive
            ? style
            : {
                ...style,
                transformPerspective: 950,
                rotateX,
                rotateY,
              }
        }
        className={cx(
          'rounded-2xl text-[#f1f5f9] mystic-card-foil will-change-transform',
          needsRelative && 'relative',
          CARD_VARIANT_CLASSES[variant],
          CARD_PADDING_CLASSES[padding],
          resolveGlowClass(glow),
          className
        )}
        {...(rest as Record<string, unknown>)}
      >
        {filigree && (
          <MysticCornerFiligree tone={foilTone} prominent={variant === 'hero'} />
        )}
        {!reducedMotion && interactive && (
          <motion.div
            aria-hidden="true"
            style={{
              opacity: sheenOpacity,
              backgroundImage: sheenBackground,
            }}
            className="pointer-events-none absolute inset-0 rounded-[inherit] overflow-hidden"
          />
        )}
        {children}
      </MotionTag>
    );
  }
);

export const MysticFoilCard = React.memo(MysticFoilCardBase);

// ============================================================================
// MysticButton
// ============================================================================

export type MysticButtonVariant =
  | 'primary'
  | 'secondary'
  | 'danger'
  | 'ghost'
  | 'emerald';
export type MysticButtonSize = 'sm' | 'md' | 'lg';

export interface MysticButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: MysticButtonVariant;
  size?: MysticButtonSize;
  loading?: boolean;
  icon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  fullWidth?: boolean;
}

const BUTTON_VARIANT_CLASSES: Record<MysticButtonVariant, string> = {
  primary:
    'bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-400 text-[#060711] font-bold border border-amber-300/65 shadow-[0_6px_22px_-6px_rgba(245,158,11,0.58)] hover:brightness-105',
  secondary:
    'bg-[#13162b]/95 text-[#f1f5f9] font-semibold border border-violet-500/35 hover:bg-violet-950/75 hover:border-violet-400/65 shadow-[0_6px_18px_-8px_rgba(139,92,246,0.35)]',
  danger:
    'bg-gradient-to-r from-rose-600 via-rose-500 to-pink-600 text-white font-semibold border border-rose-400/50 shadow-[0_6px_18px_-6px_rgba(225,29,72,0.52)] hover:brightness-105',
  emerald:
    'bg-gradient-to-r from-emerald-600 via-emerald-500 to-teal-500 text-white font-semibold border border-emerald-400/50 shadow-[0_6px_18px_-6px_rgba(16,185,129,0.48)] hover:brightness-105',
  ghost:
    'bg-transparent text-[#cbd5e1] font-medium border border-transparent hover:bg-violet-500/15 hover:border-violet-400/25 hover:text-[#f1f5f9]',
};

const BUTTON_SIZE_CLASSES: Record<MysticButtonSize, string> = {
  sm: 'min-h-[40px] px-3 py-1.5 text-xs gap-1.5 rounded-xl',
  md: 'min-h-[44px] px-4 py-2 text-sm gap-2 rounded-xl',
  lg: 'min-h-[48px] px-5 py-2.5 text-base gap-2.5 rounded-xl',
};

const BUTTON_SPRING = {
  type: 'spring' as const,
  stiffness: 520,
  damping: 28,
  mass: 0.6,
};

const MysticButtonBase = forwardRef<HTMLButtonElement, MysticButtonProps>(
  function MysticButton(
    {
      variant = 'primary',
      size = 'md',
      loading = false,
      disabled = false,
      icon,
      rightIcon,
      fullWidth = false,
      type = 'button',
      className,
      children,
      ...rest
    },
    ref
  ) {
    const isDisabled = disabled || loading;
    const reducedMotion = useReducedMotion();

    return (
      <motion.button
        ref={ref}
        type={type}
        disabled={isDisabled}
        aria-busy={loading || undefined}
        whileHover={
          isDisabled || reducedMotion ? undefined : { scale: 1.015, y: -1 }
        }
        whileTap={
          isDisabled || reducedMotion ? undefined : { scale: 0.965, y: 0.5 }
        }
        transition={BUTTON_SPRING}
        className={cx(
          'mystic-btn-sheen inline-flex items-center justify-center select-none whitespace-nowrap',
          'transition-[opacity,background-color,border-color,filter] duration-150 ease-out',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#060711]',
          'disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none',
          BUTTON_VARIANT_CLASSES[variant],
          BUTTON_SIZE_CLASSES[size],
          fullWidth && 'w-full',
          className
        )}
        {...(rest as Record<string, unknown>)}
      >
        {loading ? (
          <Loader2
            className="relative z-10 h-4 w-4 shrink-0 animate-spin"
            aria-hidden="true"
          />
        ) : icon ? (
          <span
            className="relative z-10 inline-flex shrink-0 items-center"
            aria-hidden="true"
          >
            {icon}
          </span>
        ) : null}
        {children !== undefined && children !== null && (
          <span className="relative z-10 truncate">{children}</span>
        )}
        {!loading && rightIcon ? (
          <span
            className="relative z-10 inline-flex shrink-0 items-center"
            aria-hidden="true"
          >
            {rightIcon}
          </span>
        ) : null}
      </motion.button>
    );
  }
);

export const MysticButton = React.memo(MysticButtonBase);

// ============================================================================
// MysticBadge
// ============================================================================

export type MysticBadgeVariant =
  | 'amethyst'
  | 'gold'
  | 'crimson'
  | 'emerald'
  | 'slate';
export type MysticBadgeSize = 'xs' | 'sm' | 'md';

export interface MysticBadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: MysticBadgeVariant;
  size?: MysticBadgeSize;
  dot?: boolean;
  icon?: React.ReactNode;
}

const BADGE_VARIANT_CLASSES: Record<MysticBadgeVariant, string> = {
  amethyst: 'bg-violet-500/20 text-violet-200 border-violet-400/35',
  gold: 'bg-amber-500/20 text-amber-200 border-amber-400/40',
  crimson: 'bg-rose-500/20 text-rose-200 border-rose-400/40',
  emerald: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40',
  slate: 'bg-slate-700/45 text-slate-200 border-slate-500/35',
};

const BADGE_DOT_CLASSES: Record<MysticBadgeVariant, string> = {
  amethyst: 'bg-violet-400',
  gold: 'bg-amber-400',
  crimson: 'bg-rose-400',
  emerald: 'bg-emerald-400',
  slate: 'bg-slate-400',
};

const BADGE_SIZE_CLASSES: Record<MysticBadgeSize, string> = {
  xs: 'px-2 py-0.5 text-[11px] gap-1',
  sm: 'px-2.5 py-0.5 text-xs gap-1.5',
  md: 'px-3 py-1 text-xs gap-1.5',
};

export const MysticBadge = React.memo<MysticBadgeProps>(function MysticBadge({
  variant = 'amethyst',
  size = 'sm',
  dot = false,
  icon,
  className,
  children,
  ...rest
}) {
  return (
    <span
      className={cx(
        'inline-flex items-center min-w-0 font-semibold rounded-full border leading-none whitespace-nowrap',
        BADGE_VARIANT_CLASSES[variant],
        BADGE_SIZE_CLASSES[size],
        className
      )}
      {...rest}
    >
      {dot && (
        <span
          className={cx('h-1.5 w-1.5 rounded-full shrink-0', BADGE_DOT_CLASSES[variant])}
          aria-hidden="true"
        />
      )}
      {icon && (
        <span className="inline-flex shrink-0 items-center" aria-hidden="true">
          {icon}
        </span>
      )}
      <span className="min-w-0 truncate">{children}</span>
    </span>
  );
});

// ============================================================================
// MysticTabBar — Framer Motion layoutId glowing sliding pill + spring tap
// ============================================================================

export interface MysticTabItem<T extends string = string> {
  id: T;
  label: string;
  icon?: React.ReactNode;
  badge?: number | string;
  disabled?: boolean;
}

export interface MysticTabBarProps<T extends string = string> {
  tabs: ReadonlyArray<MysticTabItem<T>>;
  activeTab: T;
  onChange: (tabId: T) => void;
  size?: 'sm' | 'md';
  fullWidth?: boolean;
  ariaLabel?: string;
  layoutId?: string;
  className?: string;
}

const TAB_PILL_SPRING = {
  type: 'spring' as const,
  stiffness: 430,
  damping: 32,
  mass: 0.72,
};

function MysticTabBarInner<T extends string = string>({
  tabs,
  activeTab,
  onChange,
  size = 'md',
  fullWidth = false,
  ariaLabel = 'Điều hướng mục',
  layoutId,
  className,
}: MysticTabBarProps<T>): React.ReactElement {
  const instanceId = useId();
  const reducedMotion = useReducedMotion();
  const pillLayoutId = layoutId ?? `mystic-tab-pill-${instanceId}`;

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cx(
        'flex items-center gap-1 overflow-x-auto rounded-xl p-1',
        'bg-[#0c0e1d]/90 border border-violet-500/25 backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]',
        fullWidth ? 'w-full' : 'max-w-full',
        className
      )}
    >
      {tabs.map((tab) => {
        const isActive = tab.id === activeTab;
        const showBadge =
          tab.badge !== undefined && tab.badge !== null && tab.badge !== '';
        return (
          <motion.button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            disabled={tab.disabled}
            whileTap={
              tab.disabled || reducedMotion ? undefined : { scale: 0.96 }
            }
            transition={BUTTON_SPRING}
            onClick={() => {
              if (!tab.disabled && tab.id !== activeTab) {
                onChange(tab.id);
              }
            }}
            className={cx(
              'relative inline-flex items-center justify-center gap-2 shrink-0 rounded-lg font-semibold whitespace-nowrap select-none',
              'transition-colors duration-150',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400',
              'disabled:opacity-45 disabled:cursor-not-allowed',
              size === 'sm'
                ? 'min-h-[38px] px-3 py-1.5 text-xs'
                : 'min-h-[42px] px-3.5 py-2 text-sm',
              fullWidth && 'flex-1',
              isActive
                ? 'text-white'
                : 'text-[#cbd5e1] hover:text-white hover:bg-violet-500/12'
            )}
          >
            {isActive && (
              <motion.span
                layoutId={reducedMotion ? undefined : pillLayoutId}
                transition={TAB_PILL_SPRING}
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-0 rounded-lg bg-gradient-to-r from-violet-600/95 via-purple-600/90 to-indigo-600/90 border border-amber-300/40 shadow-[0_4px_16px_-3px_rgba(139,92,246,0.72),inset_0_1px_0_rgba(251,191,36,0.32)]"
              />
            )}
            {tab.icon && (
              <span
                className="relative z-10 inline-flex shrink-0 items-center"
                aria-hidden="true"
              >
                {tab.icon}
              </span>
            )}
            <span className="relative z-10">{tab.label}</span>
            {showBadge && (
              <span
                className={cx(
                  'relative z-10 inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-bold leading-none',
                  isActive
                    ? 'bg-amber-400 text-[#060711] shadow-[0_0_10px_rgba(251,191,36,0.5)]'
                    : 'bg-violet-500/25 text-violet-200 border border-violet-400/25'
                )}
              >
                {tab.badge}
              </span>
            )}
          </motion.button>
        );
      })}
    </div>
  );
}

export const MysticTabBar = React.memo(MysticTabBarInner) as <
  T extends string = string,
>(
  props: MysticTabBarProps<T>
) => React.ReactElement;

// ============================================================================
// MysticModal — Crisp Framer Motion spring entrance/exit + ornate filigree
// ============================================================================

export type MysticModalSize = 'sm' | 'md' | 'lg' | 'xl';

export interface MysticModalProps {
  open: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  icon?: React.ReactNode;
  footer?: React.ReactNode;
  children: React.ReactNode;
  size?: MysticModalSize;
  closeOnBackdrop?: boolean;
  closeOnEscape?: boolean;
  showCloseButton?: boolean;
  className?: string;
}

const MODAL_SIZE_CLASSES: Record<MysticModalSize, string> = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-2xl',
};

const MODAL_SPRING = {
  type: 'spring' as const,
  stiffness: 440,
  damping: 30,
  mass: 0.72,
};

export const MysticModal = React.memo<MysticModalProps>(function MysticModal({
  open,
  onClose,
  title,
  subtitle,
  icon,
  footer,
  children,
  size = 'md',
  closeOnBackdrop = true,
  closeOnEscape = true,
  showCloseButton = true,
  className,
}) {
  const titleId = useId();
  const reducedMotion = useReducedMotion();
  const backdropPointerDownRef = useRef<boolean>(false);

  useEffect(() => {
    if (!open || !closeOnEscape) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, closeOnEscape, onClose]);

  const content = (
    <AnimatePresence>
      {open && (
        <motion.div
          key="mystic-modal-backdrop"
          initial={reducedMotion ? { opacity: 1 } : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={
            reducedMotion
              ? { opacity: 0, transition: { duration: 0.01 } }
              : { opacity: 0, transition: { duration: 0.15, ease: 'easeOut' } }
          }
          transition={{ duration: 0.18, ease: 'easeOut' }}
          className={cx(
            'fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#060711]/75 backdrop-blur-md',
            !open && 'pointer-events-none'
          )}
          onMouseDown={(event) => {
            backdropPointerDownRef.current = event.target === event.currentTarget;
          }}
          onClick={(event) => {
            if (
              closeOnBackdrop &&
              backdropPointerDownRef.current &&
              event.target === event.currentTarget
            ) {
              onClose();
            }
            backdropPointerDownRef.current = false;
          }}
        >
          <motion.div
            key="mystic-modal-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby={title ? titleId : undefined}
            initial={
              reducedMotion
                ? { opacity: 1, scale: 1, y: 0 }
                : { opacity: 0, scale: 0.94, y: 10 }
            }
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={
              reducedMotion
                ? { opacity: 0, transition: { duration: 0.01 } }
                : {
                    opacity: 0,
                    scale: 0.96,
                    y: 6,
                    transition: { duration: 0.14, ease: 'easeIn' },
                  }
            }
            transition={MODAL_SPRING}
            className={cx(
              'relative w-full max-h-[90vh] flex flex-col rounded-2xl overflow-hidden will-change-transform',
              'mystic-glass-strong mystic-border-glow text-[#f1f5f9]',
              MODAL_SIZE_CLASSES[size],
              className
            )}
          >
            <MysticCornerFiligree tone="gold" prominent />

            {(title || showCloseButton) && (
              <div className="relative z-10 flex items-start justify-between gap-3 px-5 py-4 border-b border-violet-500/25 bg-gradient-to-r from-violet-950/35 via-transparent to-amber-950/20 shrink-0">
                <div className="flex items-start gap-3 min-w-0">
                  {icon && (
                    <div
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-500/15 border border-amber-400/35 text-amber-300 shadow-[0_0_16px_-4px_rgba(245,158,11,0.35)]"
                      aria-hidden="true"
                    >
                      {icon}
                    </div>
                  )}
                  <div className="min-w-0">
                    {title && (
                      <h2
                        id={titleId}
                        className="font-mystic text-lg font-bold text-[#f1f5f9] leading-snug"
                      >
                        {title}
                      </h2>
                    )}
                    {subtitle && (
                      <p className="mt-0.5 text-xs text-[#cbd5e1] leading-relaxed">
                        {subtitle}
                      </p>
                    )}
                  </div>
                </div>
                {showCloseButton && (
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Đóng"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#cbd5e1] bg-white/5 border border-white/10 transition hover:bg-violet-500/20 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            )}

            <div className="relative z-10 flex-1 overflow-y-auto overscroll-contain px-5 py-4">
              {children}
            </div>

            {footer && (
              <div className="relative z-10 flex items-center justify-end gap-2.5 px-5 py-3.5 border-t border-violet-500/20 bg-[#060711]/55 shrink-0">
                {footer}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  if (typeof document !== 'undefined' && document.body) {
    return createPortal(content, document.body);
  }
  return content;
});

// ============================================================================
// MysticConfirmModal
// ============================================================================

export interface MysticConfirmModalProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  title: React.ReactNode;
  description?: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'primary' | 'emerald';
  loading?: boolean;
  icon?: React.ReactNode;
}

export const MysticConfirmModal = React.memo<MysticConfirmModalProps>(
  function MysticConfirmModal({
    open,
    onClose,
    onConfirm,
    title,
    description,
    confirmLabel = 'Xác nhận',
    cancelLabel = 'Hủy',
    variant = 'danger',
    loading = false,
    icon,
  }) {
    const [submitting, setSubmitting] = useState(false);
    const busy = loading || submitting;

    const handleConfirm = useCallback(async () => {
      if (busy) return;
      try {
        setSubmitting(true);
        await onConfirm();
      } finally {
        setSubmitting(false);
      }
    }, [busy, onConfirm]);

    return (
      <MysticModal
        open={open}
        onClose={busy ? () => {} : onClose}
        title={title}
        size="sm"
        closeOnBackdrop={!busy}
        closeOnEscape={!busy}
        showCloseButton={!busy}
        icon={
          icon ?? (
            <AlertTriangle
              className={cx(
                'h-5 w-5',
                variant === 'danger'
                  ? 'text-rose-400'
                  : variant === 'emerald'
                    ? 'text-emerald-400'
                    : 'text-amber-300'
              )}
            />
          )
        }
        footer={
          <>
            <MysticButton
              variant="secondary"
              size="sm"
              onClick={onClose}
              disabled={busy}
            >
              {cancelLabel}
            </MysticButton>
            <MysticButton
              variant={variant}
              size="sm"
              loading={busy}
              onClick={() => void handleConfirm()}
            >
              {confirmLabel}
            </MysticButton>
          </>
        }
      >
        {description && (
          <div className="text-sm text-[#cbd5e1] leading-relaxed">{description}</div>
        )}
      </MysticModal>
    );
  }
);

// ============================================================================
// MysticDrawer — Slide-over panel (GPU spring curve + rAF/24ms WebGL guard)
// ============================================================================

export type MysticDrawerSide = 'left' | 'right';

export interface MysticDrawerProps {
  open: boolean;
  onClose: () => void;
  side?: MysticDrawerSide;
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  icon?: React.ReactNode;
  footer?: React.ReactNode;
  children: React.ReactNode;
  closeOnBackdrop?: boolean;
  closeOnEscape?: boolean;
  showBackdrop?: boolean;
  className?: string;
}

const DRAWER_TRANSITION_MS = 280;

export const MysticDrawer = React.memo<MysticDrawerProps>(function MysticDrawer({
  open,
  onClose,
  side = 'right',
  title,
  subtitle,
  icon,
  footer,
  children,
  closeOnBackdrop = true,
  closeOnEscape = true,
  showBackdrop = true,
  className,
}) {
  const titleId = useId();
  const [shouldRender, setShouldRender] = useState<boolean>(open);
  const [entered, setEntered] = useState<boolean>(open);

  // Single-rAF + 24ms safety fallback guarantees WebGL/SwiftShader never stalls drawer entry
  useEffect(() => {
    if (open) {
      setShouldRender(true);
      let done = false;
      let rafId: number | null = null;
      let fallbackTimerId: number | null = null;

      const triggerEnter = () => {
        if (done) return;
        done = true;
        if (rafId !== null) {
          window.cancelAnimationFrame(rafId);
          rafId = null;
        }
        if (fallbackTimerId !== null) {
          window.clearTimeout(fallbackTimerId);
          fallbackTimerId = null;
        }
        setEntered(true);
      };

      rafId = window.requestAnimationFrame(triggerEnter);
      fallbackTimerId = window.setTimeout(triggerEnter, 24);

      return () => {
        done = true;
        if (rafId !== null) window.cancelAnimationFrame(rafId);
        if (fallbackTimerId !== null) window.clearTimeout(fallbackTimerId);
      };
    }

    setEntered(false);
    const timeoutId = window.setTimeout(() => {
      setShouldRender(false);
    }, DRAWER_TRANSITION_MS);
    return () => window.clearTimeout(timeoutId);
  }, [open]);

  useEffect(() => {
    if (!open || !closeOnEscape) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, closeOnEscape, onClose]);

  if (!shouldRender) return null;

  const hiddenTransform =
    side === 'left' ? '-translate-x-full' : 'translate-x-full';
  const sidePosition =
    side === 'left'
      ? 'left-0 border-r border-violet-500/35'
      : 'right-0 border-l border-violet-500/35';

  const content = (
    <div
      className={cx(
        'fixed inset-0 z-40 flex',
        side === 'left' ? 'justify-start' : 'justify-end',
        !open && 'pointer-events-none'
      )}
    >
      {showBackdrop && (
        <div
          aria-hidden="true"
          onClick={() => {
            if (closeOnBackdrop) onClose();
          }}
          className={cx(
            'fixed inset-0 bg-[#060711]/65 backdrop-blur-sm transition-opacity duration-200 ease-out',
            entered ? 'opacity-100' : 'opacity-0'
          )}
        />
      )}

      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        style={{
          transitionTimingFunction: entered
            ? 'cubic-bezier(0.22, 1.06, 0.34, 1)'
            : 'cubic-bezier(0.4, 0, 1, 1)',
          transitionDuration: entered ? '280ms' : '210ms',
        }}
        className={cx(
          'relative z-10 h-full w-full max-w-[92vw] sm:max-w-[400px] flex flex-col',
          'mystic-glass-strong text-[#f1f5f9] shadow-[0_0_42px_-10px_rgba(6,7,17,0.95),0_0_24px_-8px_rgba(139,92,246,0.35)]',
          'transform-gpu transition-transform will-change-transform',
          sidePosition,
          entered ? 'translate-x-0' : hiddenTransform,
          className
        )}
      >
        <MysticCornerFiligree tone="amethyst" />

        {(title || icon) && (
          <div className="relative z-10 flex items-center justify-between gap-3 px-4 py-3.5 border-b border-violet-500/25 bg-gradient-to-r from-violet-950/35 via-transparent to-amber-950/20 pt-safe shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              {icon && (
                <div
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-500/15 border border-amber-400/35 text-amber-300 shadow-[0_0_14px_-4px_rgba(245,158,11,0.35)]"
                  aria-hidden="true"
                >
                  {icon}
                </div>
              )}
              <div className="min-w-0">
                {title && (
                  <h2
                    id={titleId}
                    className="font-mystic text-base font-bold text-[#f1f5f9] truncate"
                  >
                    {title}
                  </h2>
                )}
                {subtitle && (
                  <p className="text-xs text-[#94a3b8] truncate">{subtitle}</p>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng bảng"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#cbd5e1] bg-white/5 border border-white/10 transition hover:bg-violet-500/20 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        <div className="relative z-10 flex-1 overflow-y-auto overscroll-contain px-4 py-4">
          {children}
        </div>

        {footer && (
          <div className="relative z-10 px-4 py-3 border-t border-violet-500/20 bg-[#060711]/55 pb-safe shrink-0">
            {footer}
          </div>
        )}
      </aside>
    </div>
  );

  if (typeof document !== 'undefined' && document.body) {
    return createPortal(content, document.body);
  }
  return content;
});
