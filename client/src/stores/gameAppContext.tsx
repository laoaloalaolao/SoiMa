import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type {
  AuraEmoteId,
  CharacterFormIndex,
  CreateRoomOptions,
  PlayerAppearance,
  PublicRoomSummary,
} from '../types/game';
import {
  DEFAULT_EMOTE_MUSIC_VOLUME,
  emoteMusicService,
} from '../services/emoteMusicService';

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
      if (lockedRef.current.has(key)) return false;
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
      if (!lock(key, customTimeoutMs)) return undefined;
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

export interface GameCutInState {
  emoteId: AuraEmoteId;
  playerName: string;
  triggerId: number;
  characterForm?: CharacterFormIndex;
}

export interface GameAppContextValue {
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
  activeCutIn?: GameCutInState | null;
  triggerCutIn?: (
    emoteId: AuraEmoteId,
    playerName: string,
    characterForm?: CharacterFormIndex
  ) => void;
  voiceLinesEnabled?: boolean;
  onToggleVoiceLines?: () => void;
  emoteMusicVolume?: number;
  onChangeEmoteMusicVolume?: (volume: number) => void;
  onReplayIntroCutscene?: () => void;
  openSettings?: () => void;
  openCodex?: () => void;
  openPauseMenu?: () => void;
  isMobileTouch?: boolean;
  isMobileLandscape?: boolean;
  isFullscreen?: boolean;
  canFullscreen?: boolean;
  onToggleFullscreen?: () => void;
}

export interface GameAppResolvedContextValue
  extends Required<
      Pick<
        GameAppContextValue,
        | 'activeCutIn'
        | 'triggerCutIn'
        | 'voiceLinesEnabled'
        | 'onToggleVoiceLines'
        | 'emoteMusicVolume'
        | 'onChangeEmoteMusicVolume'
        | 'onReplayIntroCutscene'
        | 'openSettings'
        | 'openCodex'
        | 'openPauseMenu'
        | 'isMobileTouch'
        | 'isMobileLandscape'
        | 'isFullscreen'
        | 'canFullscreen'
        | 'onToggleFullscreen'
      >
    >,
    Omit<
      GameAppContextValue,
      | 'activeCutIn'
      | 'triggerCutIn'
      | 'voiceLinesEnabled'
      | 'onToggleVoiceLines'
      | 'emoteMusicVolume'
      | 'onChangeEmoteMusicVolume'
      | 'onReplayIntroCutscene'
      | 'openSettings'
      | 'openCodex'
      | 'openPauseMenu'
      | 'isMobileTouch'
      | 'isMobileLandscape'
      | 'isFullscreen'
      | 'canFullscreen'
      | 'onToggleFullscreen'
    > {}

const DEFAULT_GAME_APP_CONTEXT: GameAppResolvedContextValue = {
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
  openSettings: () => {},
  openCodex: () => {},
  openPauseMenu: () => {},
  isMobileTouch: false,
  isMobileLandscape: false,
  isFullscreen: false,
  canFullscreen: false,
  onToggleFullscreen: () => {},
};

const GameAppContext = createContext<GameAppResolvedContextValue>(DEFAULT_GAME_APP_CONTEXT);

export const GameAppProvider: React.FC<{
  value: GameAppContextValue;
  children: React.ReactNode;
}> = ({ value, children }) => {
  const [fallbackCutIn, setFallbackCutIn] = useState<GameCutInState | null>(null);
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
    (emoteId: AuraEmoteId, playerName: string, characterForm?: CharacterFormIndex) => {
      if (!emoteId || emoteId === 'none') return;
      cutInCounterRef.current += 1;
      const triggerId = Date.now() * 100 + (cutInCounterRef.current % 100);
      setFallbackCutIn({
        emoteId,
        playerName: playerName || 'Người chơi',
        triggerId,
        characterForm,
      });
      if (cutInTimerRef.current !== null) window.clearTimeout(cutInTimerRef.current);
      if (typeof window !== 'undefined') {
        cutInTimerRef.current = window.setTimeout(() => {
          setFallbackCutIn((prev) => (prev?.triggerId === triggerId ? null : prev));
          cutInTimerRef.current = null;
        }, 2900);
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
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const fallbackChangeEmoteMusicVolume = useCallback((volume: number) => {
    emoteMusicService.setVolume(volume);
    setFallbackEmoteMusicVolume(emoteMusicService.getVolume());
  }, []);

  const noop = useCallback(() => {}, []);

  const resolvedValue = useMemo<GameAppResolvedContextValue>(
    () => ({
      ...value,
      activeCutIn: value.activeCutIn !== undefined ? value.activeCutIn : fallbackCutIn,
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
      onReplayIntroCutscene: value.onReplayIntroCutscene ?? noop,
      openSettings: value.openSettings ?? noop,
      openCodex: value.openCodex ?? noop,
      openPauseMenu: value.openPauseMenu ?? noop,
      isMobileTouch: value.isMobileTouch ?? false,
      isMobileLandscape: value.isMobileLandscape ?? false,
      isFullscreen: value.isFullscreen ?? false,
      canFullscreen: value.canFullscreen ?? false,
      onToggleFullscreen: value.onToggleFullscreen ?? noop,
    }),
    [
      value,
      fallbackCutIn,
      fallbackTriggerCutIn,
      fallbackVoiceEnabled,
      fallbackToggleVoiceLines,
      fallbackEmoteMusicVolume,
      fallbackChangeEmoteMusicVolume,
      noop,
    ]
  );

  return <GameAppContext.Provider value={resolvedValue}>{children}</GameAppContext.Provider>;
};

export function useGameApp(): GameAppResolvedContextValue {
  return useContext(GameAppContext);
}
