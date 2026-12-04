import React, { useCallback, useEffect, useRef, useState } from 'react';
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
import type {
  AuraEmoteId,
  AuraPoseId,
  CampfireSceneProps,
  CharacterFormIndex,
  ChatMessage,
  DetectiveResult,
  HunterShotEffect,
  MediumResult,
  PlayerAppearance,
  PresetId,
  PrivatePlayerState,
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
import { LobbyScreen } from './components/lobby/LobbyScreen';
import { CampfireScene } from './components/scene/CampfireScene';
import { GameHUD } from './components/game/GameHUD';
import { ChatPanel } from './components/game/ChatPanel';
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

const TypedCampfireScene = CampfireScene as React.ComponentType<CampfireSceneProps>;

export function App() {
  const [initialRoomCode] = useState<string>(() => {
    const params = new URLSearchParams(window.location.search);
    return (params.get('room') ?? '').trim().toUpperCase();
  });

  const [connected, setConnected] = useState<boolean>(() => getSocket().connected);
  const [room, setRoom] = useState<RoomState | null>(null);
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
  const [chatOpen, setChatOpen] = useState<boolean>(false);
  const [chatUnreadCount, setChatUnreadCount] = useState<number>(0);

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

  useEffect(() => {
    myPlayerIdRef.current = myPlayerId;
  }, [myPlayerId]);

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
      if (!message) return;
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      setToasts((prev) => [...prev.slice(-4), { id, message, tone }]);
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
    setChatOpen(false);
    setChatUnreadCount(0);
    clearSessionCredentials();
    emoteMusicService.stop();
    webrtcService.leaveVoice();
    webrtcService.updateRoomContext(null, '');
    syncUrlRoomCode(null);
  }, [syncUrlRoomCode]);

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

  // Subscribe to emote music playback snapshot and dispose on unmount
  useEffect(() => {
    const unsubscribe = emoteMusicService.subscribe(setEmoteMusicSnapshot);
    return () => {
      unsubscribe();
      emoteMusicService.dispose();
    };
  }, []);

  // Duck emote music during night sleep or active unmuted voice chat
  const me = room && myPlayerId ? room.players.find((p) => p.id === myPlayerId) ?? null : null;
  const isSleeping = Boolean(
    room && room.phase.startsWith('NIGHT_') && me?.isAlive && !privateState?.nightPrompt?.active
  );

  useEffect(() => {
    emoteMusicService.setDucked(
      isSleeping || (voiceSnapshot.voiceActive && !voiceSnapshot.muted)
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
          clearSessionCredentials();
        }
      });
    };

    setConnected(socket.connected);
    if (socket.connected) {
      attemptAutoRejoin();
    } else {
      socket.connect();
    }

    const onConnect = () => {
      setConnected(true);
      attemptAutoRejoin();
    };
    const onDisconnect = () => setConnected(false);

    const onRoomState = (nextRoom: RoomState) => {
      if (
        previousPhaseRef.current !== null &&
        previousPhaseRef.current !== nextRoom.phase
      ) {
        setSelectedTargetIds([]);
        if (previousPhaseRef.current === 'GAME_OVER' && nextRoom.phase === 'LOBBY') {
          emoteMusicService.stop();
          const currentMe = nextRoom.players.find((p) => p.id === myPlayerIdRef.current);
          if (currentMe?.appearance?.auraEmote && currentMe.appearance.auraEmote !== 'none') {
            socket.emit('room:set_aura_state', { auraEmote: 'none' });
          }
        }
        if (nextRoom.phase === 'LOBBY') {
          setMessages([]);
          setSeerFlashResult(null);
          setWolfSeerFlashResult(null);
          setMediumFlashResult(null);
          setDetectiveFlashResult(null);
          setHunterShotEffect(null);
          setChatOpen(false);
          setChatUnreadCount(0);
        }
        soundService.playPhaseCue(nextRoom.phase);
      }
      previousPhaseRef.current = nextRoom.phase;

      const nextEventKey = nextRoom.activeEvent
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
    socket.on('room:state', onRoomState);
    socket.on('game:private_state', onPrivateState);
    socket.on('night:seer_result', onSeerResult);
    socket.on('night:wolf_seer_result', onWolfSeerResult);
    socket.on('night:medium_result', onMediumResult);
    socket.on('night:detective_result', onDetectiveResult);
    socket.on('game:hunter_shot_effect', onHunterShotEffect);
    socket.on('chat:message', onChatMessage);
    socket.on('chat:history', onChatHistory);
    socket.on('webrtc:signal', onWebRtcSignal);
    socket.on('webrtc:voice_peers', onWebRtcVoicePeers);
    socket.on('webrtc:peer_mic_state', onWebRtcPeerMicState);
    socket.on('error:toast', onErrorToast);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('room:state', onRoomState);
      socket.off('game:private_state', onPrivateState);
      socket.off('night:seer_result', onSeerResult);
      socket.off('night:wolf_seer_result', onWolfSeerResult);
      socket.off('night:medium_result', onMediumResult);
      socket.off('night:detective_result', onDetectiveResult);
      socket.off('game:hunter_shot_effect', onHunterShotEffect);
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
    };
  }, [pushToast, syncUrlRoomCode]);

  const handleCreateRoom = useCallback(
    (name: string, appearance: PlayerAppearance) => {
      void soundService.unlock();
      getSocket().emit(
        'room:create',
        { playerName: name, appearance },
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
    [handleAckError, syncUrlRoomCode]
  );

  const handleJoinRoom = useCallback(
    (code: string, name: string, appearance: PlayerAppearance) => {
      void soundService.unlock();
      const normalizedCode = code.trim().toUpperCase();
      getSocket().emit(
        'room:join',
        { roomCode: normalizedCode, playerName: name, appearance },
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
    [handleAckError, syncUrlRoomCode]
  );

  const handleLeaveRoom = useCallback(() => {
    getSocket().emit('room:leave', {}, (res?: SessionJoinAck) => {
      if (res && !res.ok) handleAckError(res, 'Không thể rời phòng');
      resetLocalSession();
    });
  }, [handleAckError, resetLocalSession]);

  const handleUpdateAppearance = useCallback(
    (appearance: PlayerAppearance) => {
      getSocket().emit('room:update_appearance', { appearance }, (res?: SessionJoinAck) => {
        handleAckError(res, 'Không thể cập nhật ngoại hình');
      });
    },
    [handleAckError]
  );

  const handleSelectEmote = useCallback((emoteId: AuraEmoteId) => {
    void emoteMusicService.playForEmote(emoteId);
  }, []);

  const handleSetAuraState = useCallback(
    (state: {
      auraPose?: AuraPoseId;
      auraEmote?: AuraEmoteId;
      characterForm?: CharacterFormIndex;
    }) => {
      if (state.auraEmote !== undefined) {
        void emoteMusicService.playForEmote(state.auraEmote);
      }
      getSocket().emit('room:set_aura_state', state, (res?: SessionJoinAck) => {
        handleAckError(res, 'Không thể cập nhật trạng thái Aura');
      });
    },
    [handleAckError]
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
      getSocket().emit('room:apply_preset', { presetId }, (res?: SessionJoinAck) => {
        handleAckError(res, 'Không thể áp dụng Preset');
      });
    },
    [handleAckError]
  );

  const handleRerollRoles = useCallback(() => {
    getSocket().emit('room:reroll_roles', {}, (res?: SessionJoinAck) => {
      handleAckError(res, 'Không thể đổi bộ bài');
    });
  }, [handleAckError]);

  const handleAutoFillHybrid = useCallback(() => {
    getSocket().emit('room:autofill_roles', {}, (res?: SessionJoinAck) => {
      handleAckError(res, 'Không thể tự động điền và cân bằng');
    });
  }, [handleAckError]);

  const handleImportConfig = useCallback(
    (raw: string) => {
      getSocket().emit('room:import_config', { raw }, (res?: SessionJoinAck) => {
        if (res?.ok) {
          pushToast('Đã nạp cấu hình phòng thành công!', 'success');
        } else {
          handleAckError(res, 'Cấu hình không hợp lệ');
        }
      });
    },
    [handleAckError, pushToast]
  );

  const handleAddBot = useCallback(() => {
    getSocket().emit('room:add_bot', {}, (res?: SessionJoinAck) => {
      handleAckError(res, 'Không thể thêm bot');
    });
  }, [handleAckError]);

  const handleRemoveBot = useCallback(
    (botId: string) => {
      getSocket().emit('room:remove_bot', { botId }, (res?: SessionJoinAck) => {
        handleAckError(res, 'Không thể xóa bot');
      });
    },
    [handleAckError]
  );

  const handleStartGame = useCallback(() => {
    void soundService.unlock();
    getSocket().emit('game:start', {}, (res?: SessionJoinAck) => {
      handleAckError(res, 'Không thể bắt đầu ván chơi');
    });
  }, [handleAckError]);

  const handlePlayAgain = useCallback(() => {
    getSocket().emit('game:play_again', {}, (res?: SessionJoinAck) => {
      handleAckError(res, 'Không thể bắt đầu ván mới');
    });
  }, [handleAckError]);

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
      getSocket().emit('night:cupid_link', { targetIds }, (res?: SessionJoinAck) => {
        handleAckError(res, 'Không thể ghép đôi Cupid');
      });
    },
    [handleAckError]
  );

  const handleSubmitBodyguard = useCallback(
    (targetId: string) => {
      getSocket().emit('night:bodyguard_protect', { targetId }, (res?: SessionJoinAck) => {
        handleAckError(res, 'Không thể gửi lựa chọn Bảo Vệ');
      });
    },
    [handleAckError]
  );

  const handleSubmitSilencer = useCallback(
    (targetId: string) => {
      getSocket().emit('night:silencer_mute', { targetId }, (res?: SessionJoinAck) => {
        handleAckError(res, 'Không thể gửi lựa chọn Pháp Sư Câm');
      });
    },
    [handleAckError]
  );

  const handleSubmitWerewolfVote = useCallback(
    (targetIds: string[]) => {
      getSocket().emit('night:werewolf_vote', { targetIds }, (res?: SessionJoinAck) => {
        handleAckError(res, 'Không thể gửi phiếu cắn của Sói');
      });
    },
    [handleAckError]
  );

  const handleSubmitWolfSeerInspect = useCallback(
    (targetId: string) => {
      getSocket().emit('night:wolf_seer_inspect', { targetId }, (res?: SessionJoinAck) => {
        handleAckError(res, 'Không thể soi của Sói Tiên Tri');
      });
    },
    [handleAckError]
  );

  const handleSubmitAlphaCurse = useCallback(
    (curse: boolean, targetId: string | null) => {
      getSocket().emit('night:alpha_curse', { curse, targetId }, (res?: SessionJoinAck) => {
        handleAckError(res, 'Không thể gửi quyết định Sói Nguyền');
      });
    },
    [handleAckError]
  );

  const handleSubmitWhiteWolfBite = useCallback(
    (targetId: string | null) => {
      getSocket().emit('night:white_wolf_bite', { targetId }, (res?: SessionJoinAck) => {
        handleAckError(res, 'Không thể gửi lựa chọn Sói Trắng');
      });
    },
    [handleAckError]
  );

  const handleSubmitWitchAction = useCallback(
    (save: boolean, saveTargetId: string | null, poisonTargetId: string | null) => {
      getSocket().emit(
        'night:witch_action',
        { save, saveTargetId, poisonTargetId },
        (res?: SessionJoinAck) => {
          handleAckError(res, 'Không thể gửi hành động Phù Thủy');
        }
      );
    },
    [handleAckError]
  );

  const handleSubmitSerialKiller = useCallback(
    (targetId: string) => {
      getSocket().emit('night:serial_killer_kill', { targetId }, (res?: SessionJoinAck) => {
        handleAckError(res, 'Không thể gửi hành động Sát Nhân');
      });
    },
    [handleAckError]
  );

  const handleSubmitArsonistAction = useCallback(
    (action: 'DOUSE' | 'IGNITE', targetId: string | null) => {
      getSocket().emit(
        'night:arsonist_action',
        { action, targetId },
        (res?: SessionJoinAck) => {
          handleAckError(res, 'Không thể gửi hành động Kẻ Phóng Hỏa');
        }
      );
    },
    [handleAckError]
  );

  const handleSubmitPiperCharm = useCallback(
    (targetIds: string[]) => {
      getSocket().emit('night:piper_charm', { targetIds }, (res?: SessionJoinAck) => {
        handleAckError(res, 'Không thể gửi lựa chọn Người Thổi Sáo');
      });
    },
    [handleAckError]
  );

  const handleSubmitMediumInspect = useCallback(
    (targetId: string) => {
      getSocket().emit('night:medium_inspect', { targetId }, (res?: SessionJoinAck) => {
        handleAckError(res, 'Không thể gửi yêu cầu gọi hồn Cô Đồng');
      });
    },
    [handleAckError]
  );

  const handleSubmitSeerInspect = useCallback(
    (targetId: string) => {
      getSocket().emit('night:seer_inspect', { targetId }, (res?: SessionJoinAck) => {
        handleAckError(res, 'Không thể gửi lựa chọn Tiên Tri');
      });
    },
    [handleAckError]
  );

  const handleSubmitDetectiveInspect = useCallback(
    (targetIds: string[]) => {
      getSocket().emit('night:detective_inspect', { targetIds }, (res?: SessionJoinAck) => {
        handleAckError(res, 'Không thể gửi yêu cầu điều tra Thám Tử');
      });
    },
    [handleAckError]
  );

  const handleSubmitHunterShot = useCallback(
    (targetId: string | null) => {
      getSocket().emit('action:hunter_shot', { targetId }, (res?: SessionJoinAck) => {
        handleAckError(res, 'Không thể bắn của Thợ Săn');
      });
    },
    [handleAckError]
  );

  const handleMayorReveal = useCallback(() => {
    getSocket().emit('day:mayor_reveal', {}, (res?: SessionJoinAck) => {
      if (res?.ok) {
        pushToast('Bạn đã công khai danh tính Thị Trưởng (phiếu x2)!', 'success');
      } else {
        handleAckError(res, 'Không thể công khai Thị Trưởng');
      }
    });
  }, [handleAckError, pushToast]);

  const handleSkipDiscussion = useCallback(() => {
    getSocket().emit('day:skip_discussion', {}, (res?: SessionJoinAck) => {
      handleAckError(res, 'Không thể bỏ qua thảo luận');
    });
  }, [handleAckError]);

  const handleSubmitDayVote = useCallback(
    (targetId: string | 'SKIP') => {
      soundService.playVoteCast();
      getSocket().emit('day:vote', { targetId }, (res?: SessionJoinAck) => {
        handleAckError(res, 'Không thể gửi phiếu bầu');
      });
    },
    [handleAckError]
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

  const handleTogglePeerLocalMute = useCallback((playerId: string) => {
    webrtcService.togglePeerLocalMute(playerId);
  }, []);

  const handleCardFlipSound = useCallback(() => {
    soundService.playCardFlip();
  }, []);

  return (
    <>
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
        <div className="relative w-screen h-screen overflow-hidden bg-[#070A14]">
          <TypedCampfireScene
            room={room}
            privateState={privateState}
            myPlayerId={myPlayerId ?? ''}
            selectedTargetIds={selectedTargetIds}
            hunterShotEffect={hunterShotEffect}
            speakingPeers={voiceSnapshot.speakingPeers}
            onSelectPlayer={handleSelectPlayer}
          />
          <GameHUD
            room={room}
            privateState={privateState}
            myPlayerId={myPlayerId ?? ''}
            selectedTargetIds={selectedTargetIds}
            seerFlashResult={seerFlashResult}
            wolfSeerFlashResult={wolfSeerFlashResult}
            mediumFlashResult={mediumFlashResult}
            detectiveFlashResult={detectiveFlashResult}
            voiceSnapshot={voiceSnapshot}
            gameVolume={gameVolume}
            emoteMusicSnapshot={emoteMusicSnapshot}
            chatOpen={chatOpen}
            chatUnreadCount={chatUnreadCount}
            onToggleChat={() => setChatOpen((prev) => !prev)}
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
            onLeaveRoom={handleLeaveRoom}
          />
          <ChatPanel
            room={room}
            privateState={privateState}
            myPlayerId={myPlayerId ?? ''}
            messages={messages}
            isOpen={chatOpen}
            onOpenChange={setChatOpen}
            onUnreadCountChange={setChatUnreadCount}
            onSendMessage={handleSendMessage}
          />
          {room.phase === 'ROLE_REVEAL' && privateState?.role && (
            <RoleCardReveal
              role={privateState.role}
              privateState={privateState}
              werewolfTeammates={room.players.filter((p) =>
                (privateState.werewolfTeammateIds ?? []).includes(p.id)
              )}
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

      {toasts.length > 0 && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 flex flex-col items-center gap-2 w-full max-w-md px-4 pointer-events-none">
          {toasts.map((toast) => {
            const toneClass =
              toast.tone === 'success'
                ? 'bg-emerald-950/[0.92] border-emerald-500/60 text-emerald-100'
                : toast.tone === 'info'
                  ? 'bg-slate-900/[0.92] border-amber-400/50 text-amber-100'
                  : 'bg-rose-950/[0.92] border-rose-500/60 text-rose-100';

            return (
              <div
                key={toast.id}
                role="alert"
                className={`pointer-events-auto flex items-center justify-between gap-3 w-full px-4 py-2.5 rounded-xl border backdrop-blur-md shadow-2xl text-sm font-medium ${toneClass}`}
              >
                <span className="leading-snug">{toast.message}</span>
                <button
                  type="button"
                  onClick={() => dismissToast(toast.id)}
                  aria-label="Đóng thông báo"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-white/10 text-slate-200 transition hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}

export default App;
