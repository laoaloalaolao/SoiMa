import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import {
  clearSessionCredentials,
  emitRejoinRoom,
  getSocket,
  loadSessionCredentials,
  saveSessionCredentials,
} from './services/socket';
import { webrtcService } from './services/webrtcService';
import { soundService } from './services/soundService';
import { emoteMusicService, type EmoteMusicSnapshot } from './services/emoteMusicService';
import { emoteVoiceService } from './services/emoteVoiceService';
import { reviveEffectService } from './services/reviveEffectService';
import { CHARACTER_SIGNATURE_META } from './config/constants';
import type {
  AuraEmoteId,
  AuraPoseId,
  CampfireSceneProps,
  CharacterFormIndex,
  ChatMessage,
  CreateRoomOptions,
  DetectiveResult,
  HunterShotEffect,
  MediumResult,
  PlayerAppearance,
  PresetId,
  PrivatePlayerState,
  PublicRoomSummary,
  ReviveEffectPayload,
  Role,
  RoomSettings,
  RoomState,
  SeerResult,
  SessionJoinAck,
  VoiceAudioSnapshot,
  WebRtcPeerMicStateMessage,
  WebRtcSignalMessage,
  WebRtcVoicePeersMessage,
  WolfSeerResult,
} from './types/game';
import { UiPreferencesProvider } from './stores/uiPreferences';
import {
  GameAppProvider,
  useActionLock,
  type GameAppContextValue,
  type GameCutInState,
} from './stores/gameAppContext';
import { ESC_PRIORITY, useEscapeHandler } from './hooks/useEscapeManager';
import { useMobileViewport } from './hooks/useMobileViewport';
import { GameButton, GamePanel } from './components/ui';
import { SettingsModal } from './components/ui/SettingsModal';
import { PauseMenuModal } from './components/ui/PauseMenuModal';
import { CodexModal } from './components/ui/CodexModal';
import { AnimeCutInOverlay } from './components/ui/AnimeCutInOverlay';
import { ReviveEffectOverlay } from './components/ui/ReviveEffectOverlay';
import { FateDraftOverlay } from './components/game/FateDraftOverlay';
import {
  AnimeIntroCutscene,
  INTRO_SEEN_STORAGE_KEY,
  type AnimeIntroCutsceneMode,
} from './components/ui/AnimeIntroCutscene';

const DebugTrollConsole = React.lazy(() => import('./components/debug/DebugTrollConsole'));
import { NAME_STORAGE_KEY } from './components/lobby/CharacterStudio';
import { LobbyScreen } from './components/lobby/LobbyScreen';
import { CampfireScene } from './components/scene/CampfireScene';
import { GameHUD } from './components/game/GameHUD';
import { RoleCardReveal } from './components/game/RoleCardReveal';
import { GameOverModal } from './components/game/GameOverModal';

interface ToastItem {
  id: string;
  message: string;
  tone: 'error' | 'info' | 'success';
}

const MAX_CHAT_MESSAGES = 200;
const RESULT_FLASH_TTL_MS = 6500;
const TOAST_TTL_MS = 4000;
const TOAST_DEDUP_MS = 320;
const PUBLIC_ROOMS_REFRESH_LOCK_MS = 2500;
const CUT_IN_CLEAR_TTL_MS = 3000;
const SIGNATURE_DEDUP_MS = 600;

function hasSeenIntroInSession(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return window.sessionStorage.getItem(INTRO_SEEN_STORAGE_KEY) === '1';
  } catch {
    return true;
  }
}

const MemoizedCampfireScene = React.memo(
  CampfireScene as React.ComponentType<CampfireSceneProps>
);

function normalizePublicRoomsPayload(payload: unknown): PublicRoomSummary[] {
  if (Array.isArray(payload)) {
    return payload as PublicRoomSummary[];
  }
  if (
    payload !== null &&
    typeof payload === 'object' &&
    Array.isArray((payload as { rooms?: unknown }).rooms)
  ) {
    return (payload as { rooms: PublicRoomSummary[] }).rooms;
  }
  return [];
}

export function App() {
  const [initialRoomCode] = useState<string>(() => {
    const params = new URLSearchParams(window.location.search);
    return (params.get('room') ?? '').trim().toUpperCase();
  });

  const [connected, setConnected] = useState<boolean>(() => getSocket().connected);
  const [room, setRoom] = useState<RoomState | null>(null);
  const [publicRooms, setPublicRooms] = useState<PublicRoomSummary[]>([]);
  const [privateState, setPrivateState] = useState<PrivatePlayerState | null>(null);
  const [myPlayerId, setMyPlayerId] = useState<string | null>(null);
  const [selectedTargetIds, setSelectedTargetIds] = useState<string[]>([]);
  const [seerFlashResult, setSeerFlashResult] = useState<SeerResult | null>(null);
  const [wolfSeerFlashResult, setWolfSeerFlashResult] = useState<WolfSeerResult | null>(null);
  const [mediumFlashResult, setMediumFlashResult] = useState<MediumResult | null>(null);
  const [detectiveFlashResult, setDetectiveFlashResult] = useState<DetectiveResult | null>(null);
  const [hunterShotEffect, setHunterShotEffect] = useState<HunterShotEffect | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [voiceSnapshot, setVoiceSnapshot] = useState<VoiceAudioSnapshot>(() =>
    webrtcService.getSnapshot()
  );
  const [emoteMusicSnapshot, setEmoteMusicSnapshot] = useState<EmoteMusicSnapshot>(() =>
    emoteMusicService.getSnapshot()
  );
  const [gameVolume, setGameVolume] = useState<number>(() => soundService.getVolume());
  const [emoteMusicVolume, setEmoteMusicVolume] = useState<number>(() =>
    emoteMusicService.getVolume()
  );
  const [activeCutscene, setActiveCutscene] = useState<AnimeIntroCutsceneMode | null>(
    () => (hasSeenIntroInSession() ? null : 'launch')
  );
  const [focusedPlayerId, setFocusedPlayerId] = useState<string | null>(null);
  const [activeCutIn, setActiveCutIn] = useState<GameCutInState | null>(null);
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [codexOpen, setCodexOpen] = useState<boolean>(false);
  const [pauseMenuOpen, setPauseMenuOpen] = useState<boolean>(false);
  const [voiceLinesEnabled, setVoiceLinesEnabled] = useState<boolean>(() =>
    emoteVoiceService.isVoiceEnabled()
  );

  const {
    isMobileTouch,
    isMobileLandscape,
    isFullscreen,
    canFullscreen,
    toggleFullscreen,
  } = useMobileViewport();

  const {
    pendingActions,
    isLocked: isActionPending,
    lock: lockAction,
    unlock: unlockAction,
    unlockAll: unlockAllActions,
    runLocked,
  } = useActionLock(8000);

  const previousPhaseRef = useRef<RoomState['phase'] | null>(null);
  const previousEventKeyRef = useRef<string | null>(null);
  const myPlayerIdRef = useRef<string | null>(null);
  const silencedNotifiedRef = useRef<boolean>(false);
  const seerTimerRef = useRef<number | null>(null);
  const wolfSeerTimerRef = useRef<number | null>(null);
  const mediumTimerRef = useRef<number | null>(null);
  const detectiveTimerRef = useRef<number | null>(null);
  const hunterEffectTimerRef = useRef<number | null>(null);
  const toastTimersRef = useRef<Map<string, number>>(new Map());
  const recentToastAtRef = useRef<Map<string, number>>(new Map());
  const stableSpeakingPeersRef = useRef<Record<string, boolean>>({});
  const cutInCounterRef = useRef<number>(0);
  const cutInTimerRef = useRef<number | null>(null);
  const prevRoomCodeForEmotesRef = useRef<string | null>(null);
  const prevPlayerEmotesRef = useRef<Map<string, AuraEmoteId>>(new Map());
  const lastSigTriggerRef = useRef<{ emoteId: AuraEmoteId; key: string; at: number } | null>(
    null
  );
  const localEmoteTriggerRef = useRef<{ emoteId: AuraEmoteId; at: number } | null>(null);
  const localSpectacleUntilRef = useRef<number>(0);
  const lastRemoteSpectacleAtRef = useRef<number>(0);
  const myPlayerNameRef = useRef<string>('Bạn');
  const myCharacterFormRef = useRef<CharacterFormIndex | undefined>(undefined);
  const activeCutsceneRef = useRef<AnimeIntroCutsceneMode | null>(activeCutscene);
  const [activeReviveEffects, setActiveReviveEffects] = useState<ReviveEffectPayload[]>([]);
  const reviveTimersRef = useRef<Map<string, number>>(new Map());
  const [debugDrawerOpen, setDebugDrawerOpen] = useState<boolean>(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && (e.key === 'D' || e.key === 'd')) {
        e.preventDefault();
        setDebugDrawerOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    activeCutsceneRef.current = activeCutscene;
  }, [activeCutscene]);

  useEffect(() => {
    myPlayerIdRef.current = myPlayerId;
  }, [myPlayerId]);

  const resolveLocalPlayerName = useCallback((): string => {
    const inRoomName = myPlayerNameRef.current?.trim();
    if (inRoomName && inRoomName !== 'Bạn') {
      return inRoomName;
    }
    try {
      const stored = window.localStorage.getItem(NAME_STORAGE_KEY)?.trim();
      if (stored) return stored;
    } catch {
      // Ignore storage access restrictions
    }
    return inRoomName || 'Bạn';
  }, []);

  const triggerCutIn = useCallback(
    (emoteId: AuraEmoteId, playerName: string, characterForm?: CharacterFormIndex) => {
      if (!emoteId || emoteId === 'none' || !CHARACTER_SIGNATURE_META[emoteId]) {
        return;
      }
      const normalizedName = playerName?.trim() || 'Người chơi';
      const now = Date.now();
      const last = lastSigTriggerRef.current;
      if (
        last &&
        last.emoteId === emoteId &&
        last.key === normalizedName &&
        now - last.at < SIGNATURE_DEDUP_MS
      ) {
        return;
      }
      lastSigTriggerRef.current = {
        emoteId,
        key: normalizedName,
        at: now,
      };

      cutInCounterRef.current += 1;
      const triggerId = now * 100 + (cutInCounterRef.current % 100);
      setActiveCutIn({
        emoteId,
        playerName: normalizedName,
        triggerId,
        characterForm,
      });
      if (cutInTimerRef.current !== null) {
        window.clearTimeout(cutInTimerRef.current);
      }
      const spec = CHARACTER_SIGNATURE_META[emoteId];
      const clearTtlMs = Math.max(
        CUT_IN_CLEAR_TTL_MS,
        Math.min(10000, (spec?.voiceDurationMs ?? CUT_IN_CLEAR_TTL_MS) + 550)
      );
      cutInTimerRef.current = window.setTimeout(() => {
        setActiveCutIn((prev) => (prev?.triggerId === triggerId ? null : prev));
        cutInTimerRef.current = null;
      }, clearTtlMs);
    },
    []
  );

  const fireSignatureSpectacle = useCallback(
    (
      emoteId: AuraEmoteId,
      playerName: string,
      isLocalActor = false,
      characterForm?: CharacterFormIndex
    ) => {
      const spec = emoteId && emoteId !== 'none' ? CHARACTER_SIGNATURE_META[emoteId] : undefined;
      if (!spec) {
        return;
      }
      const normalizedName = playerName?.trim() || 'Người chơi';
      const now = Date.now();
      const last = lastSigTriggerRef.current;
      if (
        last &&
        last.emoteId === emoteId &&
        now - last.at < SIGNATURE_DEDUP_MS &&
        (isLocalActor || last.key === normalizedName)
      ) {
        return;
      }

      if (isLocalActor) {
        localSpectacleUntilRef.current = now + 4500;
        void emoteVoiceService.playSignatureEmote(emoteId, { duckMusic: true });
        triggerCutIn(emoteId, normalizedName, characterForm);
        return;
      }

      // Remote player spectacle: never interrupt local player's active Cut-In/voice,
      // and enforce a 3.5s global cooldown so 5-16 simultaneous remote skills don't flash/stutter.
      if (now < localSpectacleUntilRef.current) {
        return;
      }
      if (now - lastRemoteSpectacleAtRef.current < 3500) {
        return;
      }
      lastRemoteSpectacleAtRef.current = now;
      void emoteVoiceService.playSignatureEmote(emoteId, { duckMusic: false });
      triggerCutIn(emoteId, normalizedName, characterForm);
    },
    [triggerCutIn]
  );

  const handleToggleVoiceLines = useCallback(() => {
    emoteVoiceService.setVoiceEnabled(!emoteVoiceService.isVoiceEnabled());
  }, []);

  const handleCompleteCutscene = useCallback(() => {
    if (activeCutsceneRef.current === 'launch') {
      try {
        window.sessionStorage.setItem(INTRO_SEEN_STORAGE_KEY, '1');
      } catch {
        // Ignore storage restrictions
      }
    }
    setActiveCutscene(null);
  }, []);

  const handleReplayIntroCutscene = useCallback(() => {
    setActiveCutscene('launch');
  }, []);

  const handleFocusPlayer = useCallback((playerId: string | null) => {
    setFocusedPlayerId(playerId);
  }, []);

  const dismissToast = useCallback((id: string) => {
    const timer = toastTimersRef.current.get(id);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      toastTimersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushToast = useCallback(
    (message: string, tone: ToastItem['tone'] = 'error') => {
      const normalized = message?.trim();
      if (!normalized) return;
      const now = Date.now();
      const lastAt = recentToastAtRef.current.get(normalized);
      if (lastAt !== undefined && now - lastAt < TOAST_DEDUP_MS) {
        return;
      }
      recentToastAtRef.current.set(normalized, now);
      if (recentToastAtRef.current.size > 32) {
        recentToastAtRef.current.forEach((ts, key) => {
          if (now - ts >= TOAST_DEDUP_MS) {
            recentToastAtRef.current.delete(key);
          }
        });
      }

      const id = `${now}-${Math.random().toString(36).slice(2, 8)}`;
      setToasts((prev) => [...prev.slice(-4), { id, message: normalized, tone }]);
      soundService.playToastTone(tone);
      const timer = window.setTimeout(() => {
        toastTimersRef.current.delete(id);
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, TOAST_TTL_MS);
      toastTimersRef.current.set(id, timer);
    },
    []
  );

  const handleAckError = useCallback(
    (res?: SessionJoinAck, fallback = 'Không thể thực hiện thao tác') => {
      if (res && !res.ok) {
        pushToast(res.error || res.message || fallback, 'error');
      }
    },
    [pushToast]
  );

  const emitLockedAction = useCallback(
    (
      actionKey: string,
      event: string,
      payload: Record<string, unknown>,
      fallbackError: string,
      onAck?: (res?: SessionJoinAck) => void,
      timeoutMs?: number
    ): boolean => {
      if (!lockAction(actionKey, timeoutMs)) {
        return false;
      }
      getSocket().emit(event, payload, (res?: SessionJoinAck) => {
        unlockAction(actionKey);
        if (onAck) {
          onAck(res);
        } else {
          handleAckError(res, fallbackError);
        }
      });
      return true;
    },
    [handleAckError, lockAction, unlockAction]
  );

  const requestPublicRooms = useCallback(
    (withLock: boolean) => {
      const socket = getSocket();
      if (!socket.connected) return;
      if (withLock && !lockAction('refreshPublicRooms', PUBLIC_ROOMS_REFRESH_LOCK_MS)) {
        return;
      }
      socket.emit('room:list_public', {}, (res?: unknown) => {
        if (
          Array.isArray(res) ||
          (res !== null && typeof res === 'object' && 'rooms' in (res as Record<string, unknown>))
        ) {
          setPublicRooms(normalizePublicRoomsPayload(res));
        }
        if (withLock) {
          unlockAction('refreshPublicRooms');
        }
      });
    },
    [lockAction, unlockAction]
  );

  const handleRefreshPublicRooms = useCallback(() => {
    requestPublicRooms(true);
  }, [requestPublicRooms]);

  const syncUrlRoomCode = useCallback((code: string | null) => {
    const url = new URL(window.location.href);
    if (code) {
      url.searchParams.set('room', code);
    } else {
      url.searchParams.delete('room');
    }
    window.history.replaceState({}, '', url.toString());
  }, []);

  const resetLocalSession = useCallback(() => {
    previousPhaseRef.current = null;
    previousEventKeyRef.current = null;
    silencedNotifiedRef.current = false;
    unlockAllActions();
    setRoom(null);
    setPrivateState(null);
    setMyPlayerId(null);
    setSelectedTargetIds([]);
    setSeerFlashResult(null);
    setWolfSeerFlashResult(null);
    setMediumFlashResult(null);
    setDetectiveFlashResult(null);
    setHunterShotEffect(null);
    setMessages([]);
    setFocusedPlayerId(null);
    setPauseMenuOpen(false);
    setActiveCutIn(null);
    if (activeCutsceneRef.current === 'match_start') {
      setActiveCutscene(null);
    }
    prevRoomCodeForEmotesRef.current = null;
    prevPlayerEmotesRef.current.clear();
    clearSessionCredentials();
    emoteMusicService.stop();
    emoteVoiceService.stop();
    webrtcService.leaveVoice();
    webrtcService.updateRoomContext(null, '');
    syncUrlRoomCode(null);
    requestPublicRooms(false);
  }, [requestPublicRooms, syncUrlRoomCode, unlockAllActions]);

  // Unlock Web Audio on first user interaction
  useEffect(() => {
    const unlock = () => {
      void soundService.unlock();
      void webrtcService.unlockAudio();
      void emoteMusicService.unlock();
    };
    window.addEventListener('pointerdown', unlock, { once: true, passive: true });
    window.addEventListener('keydown', unlock, { once: true, passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  // Subscribe to WebRTC voice snapshot
  useEffect(() => {
    return webrtcService.subscribe(setVoiceSnapshot);
  }, []);

  // Subscribe to game SFX volume updates (synced with UiPreferencesProvider)
  useEffect(() => {
    setGameVolume(soundService.getVolume());
    return soundService.onVolumeChange(setGameVolume);
  }, []);

  // Subscribe to emote music playback snapshot and independent volume updates
  useEffect(() => {
    const unsubscribeSnapshot = emoteMusicService.subscribe(setEmoteMusicSnapshot);
    const unsubscribeVolume = emoteMusicService.onVolumeChange(setEmoteMusicVolume);
    return () => {
      unsubscribeSnapshot();
      unsubscribeVolume();
      emoteMusicService.dispose();
    };
  }, []);

  // Sync anime voice lines toggle with emoteVoiceService
  useEffect(() => {
    const unsubscribe = emoteVoiceService.subscribe(setVoiceLinesEnabled);
    return () => {
      unsubscribe();
      emoteVoiceService.dispose();
      if (cutInTimerRef.current !== null) {
        window.clearTimeout(cutInTimerRef.current);
        cutInTimerRef.current = null;
      }
    };
  }, []);

  // Duck emote music during night sleep or active unmuted voice chat
  const me = room && myPlayerId ? room.players.find((p) => p.id === myPlayerId) ?? null : null;
  const isSleeping = Boolean(
    room && room.phase.startsWith('NIGHT_') && me?.isAlive && !privateState?.nightPrompt?.active
  );

  useEffect(() => {
    myPlayerNameRef.current = me?.name?.trim() || 'Bạn';
    myCharacterFormRef.current = me?.appearance?.characterForm;
  }, [me?.name, me?.appearance?.characterForm]);

  // Reset player close-up focus when sleeping, leaving room, returning to lobby, or player leaves
  useEffect(() => {
    if (isSleeping || !room || room.phase === 'LOBBY') {
      setFocusedPlayerId(null);
      return;
    }
    if (focusedPlayerId && !room.players.some((p) => p.id === focusedPlayerId)) {
      setFocusedPlayerId(null);
    }
  }, [isSleeping, room, focusedPlayerId]);

  // Watch room.players auraEmote transitions to fire signature voice + SFX + Cut-In for all players
  useEffect(() => {
    if (!room) {
      prevRoomCodeForEmotesRef.current = null;
      prevPlayerEmotesRef.current.clear();
      return;
    }

    const nextMap = new Map<string, AuraEmoteId>();
    const isSameRoom = prevRoomCodeForEmotesRef.current === room.roomCode;

    for (const player of room.players) {
      const nextEmote: AuraEmoteId = player.appearance?.auraEmote ?? 'none';
      nextMap.set(player.id, nextEmote);

      if (isSameRoom) {
        const prevEmote = prevPlayerEmotesRef.current.get(player.id);
        if (
          prevEmote !== undefined &&
          prevEmote !== nextEmote &&
          nextEmote !== 'none' &&
          Boolean(CHARACTER_SIGNATURE_META[nextEmote])
        ) {
          const isMe = player.id === myPlayerIdRef.current;
          const localTrig = localEmoteTriggerRef.current;
          if (isMe && localTrig && localTrig.emoteId === nextEmote && Date.now() - localTrig.at < 15000) {
            continue;
          }
          fireSignatureSpectacle(
            nextEmote,
            player.name,
            isMe,
            player.appearance?.characterForm
          );
        }
      }
    }

    prevRoomCodeForEmotesRef.current = room.roomCode;
    prevPlayerEmotesRef.current = nextMap;
  }, [room, fireSignatureSpectacle]);

  useEffect(() => {
    emoteMusicService.setDucked(
      isSleeping || (voiceSnapshot.voiceActive && !voiceSnapshot.muted),
      'app'
    );
  }, [isSleeping, voiceSnapshot.voiceActive, voiceSnapshot.muted]);

  // Keep WebRTC service synced with room & player context
  useEffect(() => {
    webrtcService.updateRoomContext(room, myPlayerId);
  }, [room, myPlayerId]);

  // Notify once when silenced during day
  useEffect(() => {
    if (privateState?.isSilenced && !silencedNotifiedRef.current) {
      silencedNotifiedRef.current = true;
      pushToast('Bạn bị Pháp Sư Câm yểm bùa — micro đã tự động tắt!', 'info');
    } else if (!privateState?.isSilenced) {
      silencedNotifiedRef.current = false;
    }
  }, [privateState?.isSilenced, pushToast]);

  // Main Socket.io & Reconnect lifecycle
  useEffect(() => {
    const socket = getSocket();
    webrtcService.setSocket(socket);

    const attemptAutoRejoin = () => {
      const creds = loadSessionCredentials();
      if (!creds) return;
      emitRejoinRoom(creds, (res) => {
        if (res?.ok) {
          const resolvedId = res.playerId ?? creds.playerId;
          const resolvedCode = res.roomCode ?? creds.roomCode;
          const resolvedToken = res.sessionToken ?? creds.sessionToken;
          setMyPlayerId(resolvedId);
          webrtcService.updateRoomContext(null, resolvedId);
          saveSessionCredentials({
            roomCode: resolvedCode,
            playerId: resolvedId,
            sessionToken: resolvedToken,
          });
          syncUrlRoomCode(resolvedCode);
        } else {
          resetLocalSession();
          pushToast(
            res?.error || res?.message || 'Phòng đã đóng hoặc phiên kết nối đã hết hạn.',
            'info'
          );
        }
      });
    };

    const fetchPublicRoomsOnConnect = () => {
      socket.emit('room:list_public', {}, (res?: unknown) => {
        if (
          Array.isArray(res) ||
          (res !== null && typeof res === 'object' && 'rooms' in (res as Record<string, unknown>))
        ) {
          setPublicRooms(normalizePublicRoomsPayload(res));
        }
      });
    };

    setConnected(socket.connected);
    if (socket.connected) {
      attemptAutoRejoin();
      fetchPublicRoomsOnConnect();
    } else {
      socket.connect();
    }

    const onConnect = () => {
      setConnected(true);
      attemptAutoRejoin();
      fetchPublicRoomsOnConnect();
    };
    const onDisconnect = () => {
      setConnected(false);
      unlockAllActions();
    };

    const onPublicRoomsList = (payload: unknown) => {
      setPublicRooms(normalizePublicRoomsPayload(payload));
      unlockAction('refreshPublicRooms');
    };

    const onPlayerAura = (delta: {
      roomCode?: string;
      playerId?: string;
      auraPose?: AuraPoseId;
      auraEmote?: AuraEmoteId;
      characterForm?: CharacterFormIndex;
    }) => {
      if (!delta?.playerId) return;
      setRoom((prev) => {
        if (!prev || (delta.roomCode && prev.roomCode !== delta.roomCode)) {
          return prev;
        }
        let changed = false;
        const nextPlayers = prev.players.map((p) => {
          if (p.id !== delta.playerId) return p;
          changed = true;
          return {
            ...p,
            appearance: {
              ...p.appearance,
              ...(delta.auraPose !== undefined ? { auraPose: delta.auraPose } : {}),
              ...(delta.auraEmote !== undefined ? { auraEmote: delta.auraEmote } : {}),
              ...(delta.characterForm !== undefined
                ? { characterForm: delta.characterForm }
                : {}),
            },
          };
        });
        return changed ? { ...prev, players: nextPlayers } : prev;
      });
    };

    const onRoomState = (nextRoom: RoomState) => {
      if (
        previousPhaseRef.current !== null &&
        previousPhaseRef.current !== nextRoom.phase
      ) {
        setSelectedTargetIds([]);
        if (previousPhaseRef.current === 'LOBBY' && nextRoom.phase === 'ROLE_REVEAL') {
          if (activeCutsceneRef.current === 'launch') {
            try {
              window.sessionStorage.setItem(INTRO_SEEN_STORAGE_KEY, '1');
            } catch {
              // Ignore storage restrictions
            }
          }
          setActiveCutscene('match_start');
        } else if (
          nextRoom.phase !== 'ROLE_REVEAL' &&
          activeCutsceneRef.current === 'match_start'
        ) {
          setActiveCutscene(null);
        }
        if (previousPhaseRef.current === 'GAME_OVER' && nextRoom.phase === 'LOBBY') {
          emoteMusicService.stop();
          emoteVoiceService.stop();
          setActiveCutIn(null);
          const currentMe = nextRoom.players.find((p) => p.id === myPlayerIdRef.current);
          if (currentMe?.appearance?.auraEmote && currentMe.appearance.auraEmote !== 'none') {
            socket.emit('room:set_aura_state', { auraEmote: 'none' });
          }
        }
        if (nextRoom.phase === 'LOBBY') {
          const now = Date.now();
          setMessages((prev) =>
            prev.filter((msg) => msg.isSystem && now - msg.timestamp < 2500).slice(-1)
          );
          previousEventKeyRef.current = null;
          setSeerFlashResult(null);
          setWolfSeerFlashResult(null);
          setMediumFlashResult(null);
          setDetectiveFlashResult(null);
          setHunterShotEffect(null);
          setFocusedPlayerId(null);
        }
        soundService.playPhaseCue(nextRoom.phase);
      }
      previousPhaseRef.current = nextRoom.phase;

      const nextEventKey =
        nextRoom.phase !== 'LOBBY' && nextRoom.activeEvent
          ? `${nextRoom.activeEvent.id}:${nextRoom.activeEvent.dayNumber}`
          : null;
      if (nextEventKey && nextEventKey !== previousEventKeyRef.current) {
        soundService.playEventAlert();
      }
      previousEventKeyRef.current = nextEventKey;

      setRoom(nextRoom);
      if (nextRoom.roomCode) {
        syncUrlRoomCode(nextRoom.roomCode);
      }
    };

    const onPrivateState = (nextPrivateState: PrivatePlayerState) => {
      setPrivateState(nextPrivateState);
      if (nextPrivateState.playerId && !myPlayerIdRef.current) {
        setMyPlayerId(nextPrivateState.playerId);
      }
    };

    const onSeerResult = (result: SeerResult) => {
      setSeerFlashResult(result);
      if (seerTimerRef.current !== null) window.clearTimeout(seerTimerRef.current);
      seerTimerRef.current = window.setTimeout(() => {
        setSeerFlashResult(null);
        seerTimerRef.current = null;
      }, RESULT_FLASH_TTL_MS);
    };

    const onWolfSeerResult = (result: WolfSeerResult) => {
      setWolfSeerFlashResult(result);
      if (wolfSeerTimerRef.current !== null) window.clearTimeout(wolfSeerTimerRef.current);
      wolfSeerTimerRef.current = window.setTimeout(() => {
        setWolfSeerFlashResult(null);
        wolfSeerTimerRef.current = null;
      }, RESULT_FLASH_TTL_MS);
    };

    const onMediumResult = (result: MediumResult) => {
      setMediumFlashResult(result);
      if (mediumTimerRef.current !== null) window.clearTimeout(mediumTimerRef.current);
      mediumTimerRef.current = window.setTimeout(() => {
        setMediumFlashResult(null);
        mediumTimerRef.current = null;
      }, RESULT_FLASH_TTL_MS);
    };

    const onDetectiveResult = (result: DetectiveResult) => {
      setDetectiveFlashResult(result);
      if (detectiveTimerRef.current !== null) window.clearTimeout(detectiveTimerRef.current);
      detectiveTimerRef.current = window.setTimeout(() => {
        setDetectiveFlashResult(null);
        detectiveTimerRef.current = null;
      }, RESULT_FLASH_TTL_MS);
    };

    const onHunterShotEffect = (effect: HunterShotEffect) => {
      setHunterShotEffect(effect);
      soundService.playHunterShot();
      if (hunterEffectTimerRef.current !== null) {
        window.clearTimeout(hunterEffectTimerRef.current);
      }
      hunterEffectTimerRef.current = window.setTimeout(() => {
        setHunterShotEffect(null);
        hunterEffectTimerRef.current = null;
      }, 2800);
    };

    const onReviveEffect = (payload: ReviveEffectPayload) => {
      if (!payload || !payload.id) return;
      reviveEffectService.play(payload.effect);
      setActiveReviveEffects((prev) => [...prev.slice(-3), payload]);
      const existing = reviveTimersRef.current.get(payload.id);
      if (existing !== undefined) {
        window.clearTimeout(existing);
      }
      const timer = window.setTimeout(() => {
        reviveTimersRef.current.delete(payload.id);
        setActiveReviveEffects((prev) => prev.filter((item) => item.id !== payload.id));
      }, 4600);
      reviveTimersRef.current.set(payload.id, timer);
    };

    const onChatMessage = (message: ChatMessage) => {
      setMessages((prev) => {
        const next = [...prev, message];
        return next.length > MAX_CHAT_MESSAGES
          ? next.slice(next.length - MAX_CHAT_MESSAGES)
          : next;
      });
    };

    const onChatHistory = (history: ChatMessage[]) => {
      const normalized = Array.isArray(history) ? history : [];
      setMessages(
        normalized.length > MAX_CHAT_MESSAGES
          ? normalized.slice(normalized.length - MAX_CHAT_MESSAGES)
          : normalized
      );
    };

    const onWebRtcSignal = (data: WebRtcSignalMessage) => {
      void webrtcService.handleSignal(data.fromPlayerId, data.type, data.payload);
    };

    const onWebRtcVoicePeers = (data: WebRtcVoicePeersMessage) => {
      webrtcService.connectToPeers(Array.isArray(data?.peerIds) ? data.peerIds : []);
    };

    const onWebRtcPeerMicState = (data: WebRtcPeerMicStateMessage) => {
      webrtcService.updatePeerMicState(data.playerId, data.muted);
    };

    const onErrorToast = (payload: string | { message?: string; error?: string }) => {
      const text =
        typeof payload === 'string'
          ? payload
          : payload?.message || payload?.error || 'Đã xảy ra lỗi';
      pushToast(text, 'error');
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('room:public_list', onPublicRoomsList);
    socket.on('room:player_aura', onPlayerAura);
    socket.on('room:state', onRoomState);
    socket.on('game:private_state', onPrivateState);
    socket.on('night:seer_result', onSeerResult);
    socket.on('night:wolf_seer_result', onWolfSeerResult);
    socket.on('night:medium_result', onMediumResult);
    socket.on('night:detective_result', onDetectiveResult);
    socket.on('game:hunter_shot_effect', onHunterShotEffect);
    socket.on('game:revive_effect', onReviveEffect);
    socket.on('chat:message', onChatMessage);
    socket.on('chat:history', onChatHistory);
    socket.on('webrtc:signal', onWebRtcSignal);
    socket.on('webrtc:voice_peers', onWebRtcVoicePeers);
    socket.on('webrtc:peer_mic_state', onWebRtcPeerMicState);
    socket.on('error:toast', onErrorToast);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('room:public_list', onPublicRoomsList);
      socket.off('room:player_aura', onPlayerAura);
      socket.off('room:state', onRoomState);
      socket.off('game:private_state', onPrivateState);
      socket.off('night:seer_result', onSeerResult);
      socket.off('night:wolf_seer_result', onWolfSeerResult);
      socket.off('night:medium_result', onMediumResult);
      socket.off('night:detective_result', onDetectiveResult);
      socket.off('game:hunter_shot_effect', onHunterShotEffect);
      socket.off('game:revive_effect', onReviveEffect);
      socket.off('chat:message', onChatMessage);
      socket.off('chat:history', onChatHistory);
      socket.off('webrtc:signal', onWebRtcSignal);
      socket.off('webrtc:voice_peers', onWebRtcVoicePeers);
      socket.off('webrtc:peer_mic_state', onWebRtcPeerMicState);
      socket.off('error:toast', onErrorToast);

      webrtcService.dispose();
      toastTimersRef.current.forEach((timer) => window.clearTimeout(timer));
      toastTimersRef.current.clear();
      if (seerTimerRef.current !== null) window.clearTimeout(seerTimerRef.current);
      if (wolfSeerTimerRef.current !== null) window.clearTimeout(wolfSeerTimerRef.current);
      if (mediumTimerRef.current !== null) window.clearTimeout(mediumTimerRef.current);
      if (detectiveTimerRef.current !== null) window.clearTimeout(detectiveTimerRef.current);
      if (hunterEffectTimerRef.current !== null) window.clearTimeout(hunterEffectTimerRef.current);
      reviveTimersRef.current.forEach((timer) => window.clearTimeout(timer));
      reviveTimersRef.current.clear();
    };
  }, [pushToast, resetLocalSession, syncUrlRoomCode, unlockAction, unlockAllActions]);

  const handleCreateRoom = useCallback(
    (
      name: string,
      appearance: PlayerAppearance,
      isPublic?: boolean,
      roomName?: string
    ) => {
      void soundService.unlock();
      const payload: Record<string, unknown> = {
        playerName: name,
        appearance,
      };
      if (typeof isPublic === 'boolean') {
        payload.isPublic = isPublic;
      }
      if (typeof roomName === 'string' && roomName.trim()) {
        payload.roomName = roomName.trim();
      }

      emitLockedAction(
        'createRoom',
        'room:create',
        payload,
        'Không thể tạo phòng',
        (res?: SessionJoinAck) => {
          if (!res?.ok) {
            handleAckError(res, 'Không thể tạo phòng');
            return;
          }
          if (res.playerId) {
            setMyPlayerId(res.playerId);
            webrtcService.updateRoomContext(null, res.playerId);
          }
          if (res.roomCode) syncUrlRoomCode(res.roomCode);
          if (res.roomCode && res.playerId && res.sessionToken) {
            saveSessionCredentials({
              roomCode: res.roomCode,
              playerId: res.playerId,
              sessionToken: res.sessionToken,
            });
          }
        }
      );
    },
    [emitLockedAction, handleAckError, syncUrlRoomCode]
  );

  const handleCreateRoomWithOptions = useCallback(
    (
      name: string,
      appearance: PlayerAppearance,
      options?: CreateRoomOptions
    ) => {
      handleCreateRoom(name, appearance, options?.isPublic, options?.roomName);
    },
    [handleCreateRoom]
  );

  const handleJoinRoom = useCallback(
    (code: string, name: string, appearance: PlayerAppearance) => {
      void soundService.unlock();
      const normalizedCode = code.trim().toUpperCase();
      emitLockedAction(
        'joinRoom',
        'room:join',
        { roomCode: normalizedCode, playerName: name, appearance },
        'Không thể tham gia phòng',
        (res?: SessionJoinAck) => {
          if (!res?.ok) {
            handleAckError(res, 'Không thể tham gia phòng');
            return;
          }
          const resolvedCode = res.roomCode || normalizedCode;
          if (res.playerId) {
            setMyPlayerId(res.playerId);
            webrtcService.updateRoomContext(null, res.playerId);
          }
          syncUrlRoomCode(resolvedCode);
          if (res.playerId && res.sessionToken) {
            saveSessionCredentials({
              roomCode: resolvedCode,
              playerId: res.playerId,
              sessionToken: res.sessionToken,
            });
          }
        }
      );
    },
    [emitLockedAction, handleAckError, syncUrlRoomCode]
  );

  const handleLeaveRoom = useCallback(() => {
    const socket = getSocket();
    if (!socket.connected) {
      resetLocalSession();
      return;
    }
    emitLockedAction(
      'leaveRoom',
      'room:leave',
      {},
      'Không thể rời phòng',
      (res?: SessionJoinAck) => {
        if (res && !res.ok) handleAckError(res, 'Không thể rời phòng');
        resetLocalSession();
      }
    );
  }, [emitLockedAction, handleAckError, resetLocalSession]);

  const handleUpdateVisibility = useCallback(
    (isPublic: boolean, roomName?: string) => {
      const payload: Record<string, unknown> = { isPublic };
      if (roomName !== undefined) {
        payload.roomName = roomName.trim();
      }
      emitLockedAction(
        'updateVisibility',
        'room:update_visibility',
        payload,
        'Không thể cập nhật chế độ phòng',
        (res?: SessionJoinAck) => {
          if (res?.ok) {
            pushToast(
              isPublic
                ? 'Phòng đã chuyển sang Công khai'
                : 'Phòng đã chuyển sang Riêng tư',
              'success'
            );
          } else {
            handleAckError(res, 'Không thể cập nhật chế độ phòng');
          }
        }
      );
    },
    [emitLockedAction, handleAckError, pushToast]
  );

  const handleUpdateAppearance = useCallback(
    (appearance: PlayerAppearance) => {
      getSocket().emit('room:update_appearance', { appearance }, (res?: SessionJoinAck) => {
        handleAckError(res, 'Không thể cập nhật ngoại hình');
      });
    },
    [handleAckError]
  );

  const handleSelectEmote = useCallback(
    (emoteId: AuraEmoteId) => {
      void emoteMusicService.playForEmote(emoteId);
      if (emoteId === 'none') {
        localEmoteTriggerRef.current = null;
        localSpectacleUntilRef.current = 0;
        emoteVoiceService.stop();
      } else if (CHARACTER_SIGNATURE_META[emoteId]) {
        localEmoteTriggerRef.current = { emoteId, at: Date.now() };
        fireSignatureSpectacle(
          emoteId,
          resolveLocalPlayerName(),
          true,
          myCharacterFormRef.current
        );
      }
    },
    [fireSignatureSpectacle, resolveLocalPlayerName]
  );

  const handleSetAuraState = useCallback(
    (state: {
      auraPose?: AuraPoseId;
      auraEmote?: AuraEmoteId;
      characterForm?: CharacterFormIndex;
    }) => {
      if (state.auraEmote !== undefined) {
        void emoteMusicService.playForEmote(state.auraEmote);
        if (state.auraEmote === 'none') {
          localEmoteTriggerRef.current = null;
          localSpectacleUntilRef.current = 0;
          emoteVoiceService.stop();
        } else if (CHARACTER_SIGNATURE_META[state.auraEmote]) {
          localEmoteTriggerRef.current = { emoteId: state.auraEmote, at: Date.now() };
          fireSignatureSpectacle(
            state.auraEmote,
            resolveLocalPlayerName(),
            true,
            state.characterForm ?? myCharacterFormRef.current
          );
        }
      }
      getSocket().emit('room:set_aura_state', state, (res?: SessionJoinAck) => {
        handleAckError(res, 'Không thể cập nhật trạng thái Aura');
      });
    },
    [fireSignatureSpectacle, handleAckError, resolveLocalPlayerName]
  );

  const handleUpdateSettings = useCallback(
    (settings: Partial<RoomSettings>) => {
      getSocket().emit('room:update_settings', { settings }, (res?: SessionJoinAck) => {
        handleAckError(res, 'Không thể cập nhật cài đặt phòng');
      });
    },
    [handleAckError]
  );

  const handleApplyPreset = useCallback(
    (presetId: PresetId) => {
      emitLockedAction(
        'applyPreset',
        'room:apply_preset',
        { presetId },
        'Không thể áp dụng Preset'
      );
    },
    [emitLockedAction]
  );

  const handleRerollRoles = useCallback(() => {
    emitLockedAction(
      'rerollRoles',
      'room:reroll_roles',
      {},
      'Không thể đổi bộ bài'
    );
  }, [emitLockedAction]);

  const handleAutoFillHybrid = useCallback(() => {
    emitLockedAction(
      'autoFillHybrid',
      'room:autofill_roles',
      {},
      'Không thể tự động điền và cân bằng'
    );
  }, [emitLockedAction]);

  const handleImportConfig = useCallback(
    (raw: string) => {
      emitLockedAction(
        'importConfig',
        'room:import_config',
        { raw },
        'Cấu hình không hợp lệ',
        (res?: SessionJoinAck) => {
          if (res?.ok) {
            pushToast('Đã nạp cấu hình phòng thành công!', 'success');
          } else {
            handleAckError(res, 'Cấu hình không hợp lệ');
          }
        }
      );
    },
    [emitLockedAction, handleAckError, pushToast]
  );

  const handleAddBot = useCallback(() => {
    emitLockedAction('addBot', 'room:add_bot', {}, 'Không thể thêm bot');
  }, [emitLockedAction]);

  const handleRemoveBot = useCallback(
    (botId: string) => {
      emitLockedAction(
        'removeBot',
        'room:remove_bot',
        { botId },
        'Không thể xóa bot'
      );
    },
    [emitLockedAction]
  );

  const handleStartGame = useCallback(() => {
    void soundService.unlock();
    emitLockedAction(
      'startGame',
      'game:start',
      {},
      'Không thể bắt đầu ván chơi'
    );
  }, [emitLockedAction]);

  const handlePlayAgain = useCallback(() => {
    emitLockedAction(
      'playAgain',
      'game:play_again',
      {},
      'Không thể bắt đầu ván mới'
    );
  }, [emitLockedAction]);

  const maxSelectCount = privateState?.nightPrompt?.maxTargets ?? 1;

  const handleSelectPlayer = useCallback(
    (playerId: string | null) => {
      if (!playerId) {
        setSelectedTargetIds([]);
        return;
      }
      setSelectedTargetIds((prev) => {
        if (prev.includes(playerId)) {
          return prev.filter((id) => id !== playerId);
        }
        if (maxSelectCount <= 1) {
          return [playerId];
        }
        if (prev.length >= maxSelectCount) {
          return [...prev.slice(1), playerId];
        }
        return [...prev, playerId];
      });
    },
    [maxSelectCount]
  );

  const handleSubmitCupidLink = useCallback(
    (targetIds: string[]) => {
      emitLockedAction(
        'nightAction',
        'night:cupid_link',
        { targetIds },
        'Không thể ghép đôi Cupid'
      );
    },
    [emitLockedAction]
  );

  const handleSubmitBodyguard = useCallback(
    (targetId: string) => {
      emitLockedAction(
        'nightAction',
        'night:bodyguard_protect',
        { targetId },
        'Không thể gửi lựa chọn Bảo Vệ'
      );
    },
    [emitLockedAction]
  );

  const handleSubmitSilencer = useCallback(
    (targetId: string) => {
      emitLockedAction(
        'nightAction',
        'night:silencer_mute',
        { targetId },
        'Không thể gửi lựa chọn Pháp Sư Câm'
      );
    },
    [emitLockedAction]
  );

  const handleSubmitWerewolfVote = useCallback(
    (targetIds: string[]) => {
      emitLockedAction(
        'nightAction',
        'night:werewolf_vote',
        { targetIds },
        'Không thể gửi phiếu cắn của Sói'
      );
    },
    [emitLockedAction]
  );

  const handleSubmitWolfSeerInspect = useCallback(
    (targetId: string) => {
      emitLockedAction(
        'wolfSeerAction',
        'night:wolf_seer_inspect',
        { targetId },
        'Không thể soi của Sói Tiên Tri'
      );
    },
    [emitLockedAction]
  );

  const handleSubmitAlphaCurse = useCallback(
    (curse: boolean, targetId: string | null) => {
      emitLockedAction(
        'nightAction',
        'night:alpha_curse',
        { curse, targetId },
        'Không thể gửi quyết định Sói Nguyền'
      );
    },
    [emitLockedAction]
  );

  const handleSubmitWhiteWolfBite = useCallback(
    (targetId: string | null) => {
      emitLockedAction(
        'nightAction',
        'night:white_wolf_bite',
        { targetId },
        'Không thể gửi lựa chọn Sói Trắng'
      );
    },
    [emitLockedAction]
  );

  const handleSubmitWitchAction = useCallback(
    (save: boolean, saveTargetId: string | null, poisonTargetId: string | null) => {
      emitLockedAction(
        'nightAction',
        'night:witch_action',
        { save, saveTargetId, poisonTargetId },
        'Không thể gửi hành động Phù Thủy'
      );
    },
    [emitLockedAction]
  );

  const handleSubmitSerialKiller = useCallback(
    (targetId: string) => {
      emitLockedAction(
        'nightAction',
        'night:serial_killer_kill',
        { targetId },
        'Không thể gửi hành động Sát Nhân'
      );
    },
    [emitLockedAction]
  );

  const handleSubmitArsonistAction = useCallback(
    (action: 'DOUSE' | 'IGNITE', targetId: string | null) => {
      emitLockedAction(
        'nightAction',
        'night:arsonist_action',
        { action, targetId },
        'Không thể gửi hành động Kẻ Phóng Hỏa'
      );
    },
    [emitLockedAction]
  );

  const handleSubmitPiperCharm = useCallback(
    (targetIds: string[]) => {
      emitLockedAction(
        'nightAction',
        'night:piper_charm',
        { targetIds },
        'Không thể gửi lựa chọn Người Thổi Sáo'
      );
    },
    [emitLockedAction]
  );

  const handleSubmitMediumInspect = useCallback(
    (targetId: string) => {
      emitLockedAction(
        'nightAction',
        'night:medium_inspect',
        { targetId },
        'Không thể gửi yêu cầu gọi hồn Cô Đồng'
      );
    },
    [emitLockedAction]
  );

  const handleSubmitSeerInspect = useCallback(
    (targetId: string) => {
      emitLockedAction(
        'nightAction',
        'night:seer_inspect',
        { targetId },
        'Không thể gửi lựa chọn Tiên Tri'
      );
    },
    [emitLockedAction]
  );

  const handleSubmitDetectiveInspect = useCallback(
    (targetIds: string[]) => {
      emitLockedAction(
        'nightAction',
        'night:detective_inspect',
        { targetIds },
        'Không thể gửi yêu cầu điều tra Thám Tử'
      );
    },
    [emitLockedAction]
  );

  const handleSubmitNecromancerAction = useCallback(
    (targetId: string | null) => {
      emitLockedAction(
        'nightAction',
        'game:necromancer_action',
        { targetId },
        'Không thể thực hiện hành động Chiêu Hồn Sư'
      );
    },
    [emitLockedAction]
  );

  const handlePickDraft = useCallback(
    (choice: Role | 'RANDOM') => {
      emitLockedAction(
        'draftPick',
        'game:draft_pick',
        { choice },
        'Không thể chọn vai trò'
      );
    },
    [emitLockedAction]
  );

  const handleSubmitHunterShot = useCallback(
    (targetId: string | null) => {
      emitLockedAction(
        'hunterShot',
        'action:hunter_shot',
        { targetId },
        'Không thể bắn của Thợ Săn'
      );
    },
    [emitLockedAction]
  );

  const handleMayorReveal = useCallback(() => {
    emitLockedAction(
      'mayorReveal',
      'day:mayor_reveal',
      {},
      'Không thể công khai Thị Trưởng',
      (res?: SessionJoinAck) => {
        if (res?.ok) {
          pushToast('Bạn đã công khai danh tính Thị Trưởng (phiếu x2)!', 'success');
        } else {
          handleAckError(res, 'Không thể công khai Thị Trưởng');
        }
      }
    );
  }, [emitLockedAction, handleAckError, pushToast]);

  const handleSkipDiscussion = useCallback(() => {
    emitLockedAction(
      'skipDiscussion',
      'day:skip_discussion',
      {},
      'Không thể bỏ qua thảo luận'
    );
  }, [emitLockedAction]);

  const handleSubmitDayVote = useCallback(
    (targetId: string | 'SKIP') => {
      const acquired = emitLockedAction(
        'vote',
        'day:vote',
        { targetId },
        'Không thể gửi phiếu bầu'
      );
      if (acquired) {
        soundService.playVoteCast();
      }
    },
    [emitLockedAction]
  );

  const handleSendMessage = useCallback(
    (channel: 'PUBLIC' | 'WEREWOLF' | 'GHOST', text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      getSocket().emit('chat:send', { text: trimmed, channel });
    },
    []
  );

  const handleToggleMic = useCallback(async () => {
    void soundService.unlock();
    if (privateState?.isSilenced) {
      pushToast('Bạn đang bị Pháp Sư Câm yểm bùa, không thể bật micro!', 'error');
      return;
    }
    const wasActive = voiceSnapshot.voiceActive;
    const res = await webrtcService.toggleMic();
    if (res.error) {
      pushToast(res.error, 'info');
    } else if (!wasActive && res.enabled) {
      pushToast('Đã kết nối kênh thoại WebRTC', 'success');
    }
  }, [privateState?.isSilenced, pushToast, voiceSnapshot.voiceActive]);

  const handleSelectDevice = useCallback(
    async (deviceId: string) => {
      const res = await webrtcService.selectDevice(deviceId);
      if (!res.ok && res.error) {
        pushToast(res.error, 'error');
      }
    },
    [pushToast]
  );

  const handleChangeMicGain = useCallback((gain: number) => {
    webrtcService.setMicGain(gain);
  }, []);

  const handleChangeVoiceVolume = useCallback((volume: number) => {
    webrtcService.setVoiceVolume(volume);
  }, []);

  const handleChangeGameVolume = useCallback((volume: number) => {
    soundService.setVolume(volume);
    setGameVolume(soundService.getVolume());
  }, []);

  const handleChangeEmoteMusicVolume = useCallback((volume: number) => {
    emoteMusicService.setVolume(volume);
    setEmoteMusicVolume(emoteMusicService.getVolume());
  }, []);

  const handleTogglePeerLocalMute = useCallback((playerId: string) => {
    webrtcService.togglePeerLocalMute(playerId);
  }, []);

  const handleCardFlipSound = useCallback(() => {
    soundService.playCardFlip();
  }, []);

  const handleOpenSettings = useCallback(() => {
    setSettingsOpen(true);
  }, []);

  const handleOpenCodex = useCallback(() => {
    setCodexOpen(true);
  }, []);

  const handleOpenPauseMenu = useCallback(() => {
    setPauseMenuOpen(true);
  }, []);

  const handleToggleFullscreen = useCallback(() => {
    void toggleFullscreen().then((result) => {
      if (result === 'ios_pwa_hint') {
        pushToast(
          'Trên iPhone, chọn Chia sẻ → Thêm vào MH chính để chơi toàn màn hình.',
          'info'
        );
      }
    });
  }, [pushToast, toggleFullscreen]);

  // Value-stabilize speakingPeers so high-frequency micLevel ticks do not re-render CampfireScene
  const stableSpeakingPeers = useMemo(() => {
    const next = voiceSnapshot.speakingPeers;
    const prev = stableSpeakingPeersRef.current;
    const nextKeys = Object.keys(next);
    const prevKeys = Object.keys(prev);
    if (
      nextKeys.length === prevKeys.length &&
      nextKeys.every((key) => prev[key] === next[key])
    ) {
      return prev;
    }
    stableSpeakingPeersRef.current = next;
    return next;
  }, [voiceSnapshot.speakingPeers]);

  const werewolfTeammates = useMemo(() => {
    if (!room || !privateState?.werewolfTeammateIds?.length) return [];
    const teammateSet = new Set(privateState.werewolfTeammateIds);
    return room.players.filter((p) => teammateSet.has(p.id));
  }, [room, privateState?.werewolfTeammateIds]);

  const isActiveMatch = Boolean(room && room.phase !== 'LOBBY' && room.phase !== 'GAME_OVER');

  useEscapeHandler(
    isActiveMatch && !pauseMenuOpen && !settingsOpen && !codexOpen && !activeCutscene,
    ESC_PRIORITY.PAUSE,
    () => {
      if (focusedPlayerId) {
        setFocusedPlayerId(null);
      } else {
        setPauseMenuOpen(true);
      }
    }
  );

  const gameAppContextValue = useMemo<GameAppContextValue>(
    () => ({
      publicRooms,
      isRefreshingPublicRooms: Boolean(pendingActions.refreshPublicRooms),
      onRefreshPublicRooms: handleRefreshPublicRooms,
      onCreateRoomWithOptions: handleCreateRoomWithOptions,
      onUpdateVisibility: handleUpdateVisibility,
      pendingActions,
      isActionPending,
      runLocked,
      activeCutIn,
      triggerCutIn,
      voiceLinesEnabled,
      onToggleVoiceLines: handleToggleVoiceLines,
      emoteMusicVolume,
      onChangeEmoteMusicVolume: handleChangeEmoteMusicVolume,
      onReplayIntroCutscene: handleReplayIntroCutscene,
      openSettings: handleOpenSettings,
      openCodex: handleOpenCodex,
      openPauseMenu: handleOpenPauseMenu,
      isMobileTouch,
      isMobileLandscape,
      isFullscreen,
      canFullscreen,
      onToggleFullscreen: handleToggleFullscreen,
    }),
    [
      publicRooms,
      pendingActions,
      handleRefreshPublicRooms,
      handleCreateRoomWithOptions,
      handleUpdateVisibility,
      isActionPending,
      runLocked,
      activeCutIn,
      triggerCutIn,
      voiceLinesEnabled,
      handleToggleVoiceLines,
      emoteMusicVolume,
      handleChangeEmoteMusicVolume,
      handleReplayIntroCutscene,
      handleOpenSettings,
      handleOpenCodex,
      handleOpenPauseMenu,
      isMobileTouch,
      isMobileLandscape,
      isFullscreen,
      canFullscreen,
      handleToggleFullscreen,
    ]
  );

  return (
    <UiPreferencesProvider>
      <GameAppProvider value={gameAppContextValue}>
        {!room || room.phase === 'LOBBY' ? (
          <LobbyScreen
            room={room}
            myPlayerId={myPlayerId}
            connected={connected}
            initialRoomCode={initialRoomCode}
            voiceSnapshot={voiceSnapshot}
            gameVolume={gameVolume}
            emoteMusicSnapshot={emoteMusicSnapshot}
            onSelectEmote={handleSelectEmote}
            onCreateRoom={handleCreateRoom}
            onJoinRoom={handleJoinRoom}
            onLeaveRoom={handleLeaveRoom}
            onUpdateAppearance={handleUpdateAppearance}
            onUpdateSettings={handleUpdateSettings}
            onApplyPreset={handleApplyPreset}
            onRerollRoles={handleRerollRoles}
            onAutoFillHybrid={handleAutoFillHybrid}
            onImportConfig={handleImportConfig}
            onAddBot={handleAddBot}
            onRemoveBot={handleRemoveBot}
            onStartGame={handleStartGame}
            onToggleMic={handleToggleMic}
            onSelectDevice={handleSelectDevice}
            onChangeMicGain={handleChangeMicGain}
            onChangeVoiceVolume={handleChangeVoiceVolume}
            onChangeGameVolume={handleChangeGameVolume}
            onTogglePeerLocalMute={handleTogglePeerLocalMute}
          />
        ) : (
          <div className="relative h-[var(--app-height,100dvh)] w-full overflow-hidden bg-[var(--bg-lacquer-deep)]">
            <GameHUD
              room={room}
              privateState={privateState}
              myPlayerId={myPlayerId ?? ''}
              messages={messages}
              onSendMessage={handleSendMessage}
              selectedTargetIds={selectedTargetIds}
              seerFlashResult={seerFlashResult}
              wolfSeerFlashResult={wolfSeerFlashResult}
              mediumFlashResult={mediumFlashResult}
              detectiveFlashResult={detectiveFlashResult}
              voiceSnapshot={voiceSnapshot}
              gameVolume={gameVolume}
              emoteMusicSnapshot={emoteMusicSnapshot}
              onOpenPauseMenu={handleOpenPauseMenu}
              onSetAuraState={handleSetAuraState}
              onSelectTarget={handleSelectPlayer}
              onSubmitCupidLink={handleSubmitCupidLink}
              onSubmitBodyguard={handleSubmitBodyguard}
              onSubmitSilencer={handleSubmitSilencer}
              onSubmitWerewolfVote={handleSubmitWerewolfVote}
              onSubmitWolfSeerInspect={handleSubmitWolfSeerInspect}
              onSubmitAlphaCurse={handleSubmitAlphaCurse}
              onSubmitWhiteWolfBite={handleSubmitWhiteWolfBite}
              onSubmitWitchAction={handleSubmitWitchAction}
              onSubmitSerialKiller={handleSubmitSerialKiller}
              onSubmitArsonistAction={handleSubmitArsonistAction}
              onSubmitPiperCharm={handleSubmitPiperCharm}
              onSubmitMediumInspect={handleSubmitMediumInspect}
              onSubmitSeerInspect={handleSubmitSeerInspect}
              onSubmitDetectiveInspect={handleSubmitDetectiveInspect}
              onSubmitNecromancerAction={handleSubmitNecromancerAction}
              onSubmitHunterShot={handleSubmitHunterShot}
              onMayorReveal={handleMayorReveal}
              onSkipDiscussion={handleSkipDiscussion}
              onSubmitDayVote={handleSubmitDayVote}
              onToggleMic={handleToggleMic}
              onSelectDevice={handleSelectDevice}
              onChangeMicGain={handleChangeMicGain}
              onChangeVoiceVolume={handleChangeVoiceVolume}
              onChangeGameVolume={handleChangeGameVolume}
              onTogglePeerLocalMute={handleTogglePeerLocalMute}
              focusedPlayerId={focusedPlayerId}
              onFocusPlayer={handleFocusPlayer}
            >
              <MemoizedCampfireScene
                room={room}
                privateState={privateState}
                myPlayerId={myPlayerId ?? ''}
                selectedTargetIds={selectedTargetIds}
                hunterShotEffect={hunterShotEffect}
                reviveEffects={activeReviveEffects}
                speakingPeers={stableSpeakingPeers}
                onSelectPlayer={handleSelectPlayer}
                focusedPlayerId={focusedPlayerId}
                onFocusPlayer={handleFocusPlayer}
              />
            </GameHUD>

            {room.phase === 'ROLE_DRAFT' && (
              <FateDraftOverlay
                room={room}
                privateState={privateState}
                onPickDraft={handlePickDraft}
              />
            )}

            {room.phase === 'ROLE_REVEAL' &&
              privateState?.role &&
              activeCutscene !== 'match_start' && (
                <RoleCardReveal
                  role={privateState.role}
                  privateState={privateState}
                  werewolfTeammates={werewolfTeammates}
                  phaseEndsAt={room.phaseEndsAt}
                  phaseDurationSec={room.phaseDurationSec}
                  onCardFlip={handleCardFlipSound}
                />
              )}

            {room.phase === 'GAME_OVER' && (
              <GameOverModal
                room={room}
                privateState={privateState}
                myPlayerId={myPlayerId ?? ''}
                onPlayAgain={handlePlayAgain}
                onLeaveRoom={handleLeaveRoom}
              />
            )}
          </div>
        )}

        {/* Global System Modals */}
        <PauseMenuModal
          open={pauseMenuOpen}
          onClose={() => setPauseMenuOpen(false)}
          room={room}
          privateState={privateState}
          onOpenSettings={() => {
            setPauseMenuOpen(false);
            setSettingsOpen(true);
          }}
          onOpenCodex={() => {
            setPauseMenuOpen(false);
            setCodexOpen(true);
          }}
          onLeaveRoom={handleLeaveRoom}
          leaving={isActionPending('leaveRoom')}
        />

        <SettingsModal
          open={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          voiceSnapshot={voiceSnapshot}
          onChangeVoiceVolume={handleChangeVoiceVolume}
          onChangeMicGain={handleChangeMicGain}
        />

        <CodexModal open={codexOpen} onClose={() => setCodexOpen(false)} />

        {/* Root Anime Cut-In Overlay (z-[55], pointer-events-none) */}
        <AnimeCutInOverlay />

        {/* Revival Item Dramatic Overlay (z-[56], pointer-events-none) */}
        <ReviveEffectOverlay
          effect={activeReviveEffects[activeReviveEffects.length - 1] ?? null}
        />

        {/* Secret In-Game Debug & Troll Console Drawer (Ctrl+Shift+D) */}
        {debugDrawerOpen && (
          <React.Suspense fallback={null}>
            <DebugTrollConsole
              mode="drawer"
              initialRoomCode={room?.roomCode ?? null}
              onClose={() => setDebugDrawerOpen(false)}
            />
          </React.Suspense>
        )}

        {/* Theatrical Launch & Match-Start Anime Cutscene (z-[58]) */}
        {activeCutscene && (
          <AnimeIntroCutscene
            key={activeCutscene}
            mode={activeCutscene}
            playerCount={room?.players.length}
            onComplete={handleCompleteCutscene}
          />
        )}

        {toasts.length > 0 && (
          <div className="fixed top-2 left-1/2 -translate-x-1/2 z-[60] flex flex-col items-center gap-2 w-full max-w-md pt-safe px-safe pointer-events-none">
            {toasts.map((toast) => {
              const panelVariant =
                toast.tone === 'success'
                  ? 'jade'
                  : toast.tone === 'info'
                    ? 'gilded'
                    : 'vermilion';

              return (
                <GamePanel
                  key={toast.id}
                  variant={panelVariant}
                  padding="sm"
                  role="alert"
                  className="pointer-events-auto animate-panel-in flex items-center justify-between gap-3 w-full px-3.5 py-2 text-xs sm:text-sm font-extrabold"
                >
                  <span className="leading-snug">{toast.message}</span>
                  <GameButton
                    size="icon"
                    variant="lacquer"
                    onClick={() => dismissToast(toast.id)}
                    aria-label="Đóng thông báo"
                  >
                    <X className="h-3.5 w-3.5" />
                  </GameButton>
                </GamePanel>
              );
            })}
          </div>
        )}
      </GameAppProvider>
    </UiPreferencesProvider>
  );
}

export default App;
