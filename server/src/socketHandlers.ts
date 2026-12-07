import { randomUUID } from 'node:crypto';
import type { Server, Socket } from 'socket.io';
import type {
  ChatMessage,
  PlayerAppearance,
  PlayerState,
  PresetId,
  RoomSettings,
  RoomStateInternal,
} from './types.js';
import { NIGHT_PHASES } from './constants.js';
import { hasNecromancerInMatch, isWolfPackMember } from './roles.js';
import type { RoomManager } from './roomManager.js';
import type { GameEngine } from './gameEngine.js';

type AckFn = (res: Record<string, unknown>) => void;

type RateLimitBucket =
  | 'room_lifecycle'
  | 'settings'
  | 'aura'
  | 'chat'
  | 'webrtc_signal'
  | 'game_action'
  | 'public_list';

const RATE_LIMIT_CONFIG: Record<
  RateLimitBucket,
  { capacity: number; refillPerSec: number }
> = {
  room_lifecycle: { capacity: 30, refillPerSec: 5 },
  settings: { capacity: 20, refillPerSec: 5 },
  aura: { capacity: 12, refillPerSec: 4 },
  chat: { capacity: 10, refillPerSec: 3 },
  webrtc_signal: { capacity: 40, refillPerSec: 20 },
  game_action: { capacity: 30, refillPerSec: 10 },
  public_list: { capacity: 15, refillPerSec: 5 },
};

const ALLOWED_WEBRTC_SIGNAL_TYPES = new Set([
  'offer',
  'answer',
  'ice-candidate',
]);
const MAX_WEBRTC_SIGNAL_BYTES = 16 * 1024;
const MAX_IMPORT_CONFIG_LENGTH = 8192;
const SIGNATURE_EMOTE_AUTO_EXPIRE_MS = 9500;
const LOOP_EMOTES = new Set<string>([
  'none',
  'swag_walk',
  'piccolo_flex',
  'heartburn_float',
  'monarch_domain',
  'tsundere_stomp',
]);

function createSocketRateLimiter(): (bucket: RateLimitBucket) => boolean {
  const buckets = new Map<RateLimitBucket, { tokens: number; lastMs: number }>();
  return (bucket: RateLimitBucket): boolean => {
    const cfg = RATE_LIMIT_CONFIG[bucket];
    const now = Date.now();
    let state = buckets.get(bucket);
    if (!state) {
      state = { tokens: cfg.capacity, lastMs: now };
      buckets.set(bucket, state);
    } else {
      const elapsedSec = Math.max(0, (now - state.lastMs) / 1000);
      state.tokens = Math.min(
        cfg.capacity,
        state.tokens + elapsedSec * cfg.refillPerSec
      );
      state.lastMs = now;
    }
    if (state.tokens < 1) {
      return false;
    }
    state.tokens -= 1;
    return true;
  };
}

function safeAck(cb: unknown, res: Record<string, unknown>): void {
  if (typeof cb === 'function') {
    (cb as AckFn)(res);
  }
}

function sendError(socket: Socket, cb: unknown, message: string): void {
  if (typeof cb !== 'function') {
    socket.emit('error:toast', { message });
  }
  safeAck(cb, { ok: false, error: message });
}

export function getVisibleVoicePeerIds(
  room: RoomStateInternal,
  viewer: PlayerState
): string[] {
  const isActiveGame = room.phase !== 'LOBBY' && room.phase !== 'GAME_OVER';
  if (!isActiveGame) {
    return Array.from(room.voicePeerIds);
  }
  // Strict Necromancer lockdown: dead players CANNOT hear/join night voice when Necromancer is in match!
  if (
    hasNecromancerInMatch(room) &&
    !viewer.isAlive &&
    NIGHT_PHASES.includes(room.phase)
  ) {
    return [];
  }
  const playersById = new Map<string, PlayerState>();
  for (const p of room.players) {
    playersById.set(p.id, p);
  }
  return Array.from(room.voicePeerIds).filter((peerId) => {
    const peer = playersById.get(peerId);
    return Boolean(peer && peer.isAlive === viewer.isAlive);
  });
}

export function emitFilteredVoicePeers(
  io: Server,
  room: RoomStateInternal
): void {
  const isActiveGame = room.phase !== 'LOBBY' && room.phase !== 'GAME_OVER';
  if (!isActiveGame) {
    io.to(room.roomCode).emit('webrtc:voice_peers', {
      peerIds: Array.from(room.voicePeerIds),
    });
    return;
  }
  const playersById = new Map<string, PlayerState>();
  for (const p of room.players) {
    playersById.set(p.id, p);
  }
  const livingPeerIds: string[] = [];
  const deadPeerIds: string[] = [];
  for (const peerId of room.voicePeerIds) {
    const peer = playersById.get(peerId);
    if (!peer) continue;
    if (peer.isAlive) {
      livingPeerIds.push(peerId);
    } else {
      deadPeerIds.push(peerId);
    }
  }
  for (const p of room.players) {
    if (!p.isBot && p.socketId) {
      io.to(p.socketId).emit('webrtc:voice_peers', {
        peerIds: p.isAlive ? livingPeerIds : deadPeerIds,
      });
    }
  }
}

function asRecord(payload: unknown): Record<string, unknown> {
  return payload !== null && typeof payload === 'object' && !Array.isArray(payload)
    ? (payload as Record<string, unknown>)
    : {};
}

function asOptionalString(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined;
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : [];
}

function findPlayer(room: RoomStateInternal, playerId: string): PlayerState | null {
  return (
    room.players.find((p) => p.id === playerId || p.socketId === playerId) ?? null
  );
}

function getVisibleChatHistory(
  room: RoomStateInternal,
  player: PlayerState | null
): ChatMessage[] {
  const history = Array.isArray(room.chatHistory) ? room.chatHistory : [];
  const isLobbyOrGameOver =
    room.phase === 'LOBBY' || room.phase === 'GAME_OVER';

  return history.filter((msg) => {
    if (!msg) return false;
    if (msg.channel === 'PUBLIC' || msg.channel === 'SYSTEM') return true;
    if (msg.channel === 'WEREWOLF') {
      return Boolean(
        player && player.isAlive && isWolfPackMember(player) && !isLobbyOrGameOver
      );
    }
    if (msg.channel === 'GHOST') {
      const isNecroTalking = Boolean(
        player &&
          player.isAlive &&
          player.role === 'NECROMANCER' &&
          !player.turnedWerewolf &&
          room.phase === 'NIGHT_NECROMANCER',
      );
      return Boolean(
        player &&
          (!player.isAlive || isNecroTalking) &&
          !isLobbyOrGameOver &&
          room.settings.rules.allowGhostChat,
      );
    }
    return false;
  });
}

export function registerSocketHandlers(
  io: Server,
  roomManager: RoomManager,
  gameEngine: GameEngine
): void {
  const activeSockets = new Map<string, Socket>();

  function emitRoomState(room: RoomStateInternal): void {
    const isActiveGame = room.phase !== 'LOBBY' && room.phase !== 'GAME_OVER';
    const needsPerViewerState =
      (room.settings.rules.hideExactRoleList && room.phase !== 'GAME_OVER') ||
      (room.voicePeerIds.size > 0 && isActiveGame);
    if (needsPerViewerState) {
      for (const p of room.players) {
        if (!p.isBot && p.socketId) {
          io.to(p.socketId).emit(
            'room:state',
            roomManager.getPublicRoomState(room, p.id)
          );
        }
      }
      return;
    }
    io.to(room.roomCode).emit('room:state', roomManager.getPublicRoomState(room));
  }

  const auraExpireTimers = new Map<string, Map<string, NodeJS.Timeout>>();

  function clearPlayerAuraTimer(roomCode: string, playerId: string): void {
    const roomTimers = auraExpireTimers.get(roomCode);
    if (!roomTimers) return;
    const timer = roomTimers.get(playerId);
    if (timer) {
      clearTimeout(timer);
      roomTimers.delete(playerId);
    }
    if (roomTimers.size === 0) {
      auraExpireTimers.delete(roomCode);
    }
  }

  function clearRoomAuraTimers(roomCode: string): void {
    const roomTimers = auraExpireTimers.get(roomCode);
    if (!roomTimers) return;
    for (const timer of roomTimers.values()) {
      clearTimeout(timer);
    }
    roomTimers.clear();
    auraExpireTimers.delete(roomCode);
  }

  function scheduleSignatureEmoteAutoExpire(
    roomCode: string,
    playerId: string,
    emoteId: string
  ): void {
    clearPlayerAuraTimer(roomCode, playerId);
    if (!emoteId || LOOP_EMOTES.has(emoteId)) return;

    let roomTimers = auraExpireTimers.get(roomCode);
    if (!roomTimers) {
      roomTimers = new Map();
      auraExpireTimers.set(roomCode, roomTimers);
    }
    const timer = setTimeout(() => {
      clearPlayerAuraTimer(roomCode, playerId);
      const liveRoom = roomManager.getRoom(roomCode);
      if (!liveRoom) return;
      const livePlayer = liveRoom.players.find((p) => p.id === playerId);
      if (!livePlayer || livePlayer.appearance.auraEmote !== emoteId) return;
      livePlayer.appearance.auraEmote = 'none';
      io.to(liveRoom.roomCode).emit('room:player_aura', {
        roomCode: liveRoom.roomCode,
        playerId: livePlayer.id,
        auraPose: livePlayer.appearance.auraPose,
        auraEmote: 'none',
        characterForm: livePlayer.appearance.characterForm,
      });
    }, SIGNATURE_EMOTE_AUTO_EXPIRE_MS);
    if (typeof timer.unref === 'function') {
      timer.unref();
    }
    roomTimers.set(playerId, timer);
  }

  function emitPublicRoomList(): void {
    if (typeof (io as unknown as { emit?: unknown }).emit === 'function') {
      io.emit('room:public_list', roomManager.listPublicRooms());
    }
  }

  function handleLeave(socket: Socket): void {
    const prevRoom = roomManager.getRoomBySocket(socket.id);
    const wasPublicLobby = Boolean(
      prevRoom && prevRoom.isPublic && prevRoom.phase === 'LOBBY'
    );
    const result = roomManager.removePlayer(socket.id);
    if (!result || !result.roomCode) return;

    socket.leave(result.roomCode);

    if (result.roomDeleted || !result.room) {
      clearRoomAuraTimers(result.roomCode);
      gameEngine.disposeRoomByCode(result.roomCode);
      if (wasPublicLobby) {
        emitPublicRoomList();
      }
      return;
    }

    roomManager.touchRoom(result.room);
    if (result.player) {
      clearPlayerAuraTimer(result.roomCode, result.player.id);
      (
        gameEngine as unknown as {
          onPlayerDisconnected?: (
            room: RoomStateInternal,
            playerId: string
          ) => void;
        }
      ).onPlayerDisconnected?.(result.room, result.player.id);
    }

    emitRoomState(result.room);
    emitFilteredVoicePeers(io, result.room);
    if (wasPublicLobby) {
      emitPublicRoomList();
    }
  }

  function requireRoomAndPlayer(socketId: string): {
    room: RoomStateInternal;
    player: PlayerState;
  } {
    const room = roomManager.getRoomBySocket(socketId);
    if (!room) throw new Error('Không tìm thấy phòng.');
    const player = findPlayer(room, socketId);
    if (!player) throw new Error('Không tìm thấy người chơi trong phòng.');
    return { room, player };
  }

  io.on('connection', (socket: Socket) => {
    activeSockets.set(socket.id, socket);
    const allowRequest = createSocketRateLimiter();

    socket.on('room:create', (rawPayload?: unknown, cb?: unknown) => {
      try {
        if (!allowRequest('room_lifecycle')) {
          throw new Error('Thao tác quá nhanh, vui lòng thử lại sau.');
        }
        const payload = asRecord(rawPayload);
        handleLeave(socket);
        const { room, player } = roomManager.createRoom({
          socketId: socket.id,
          playerName:
            asOptionalString(payload.playerName) ??
            asOptionalString(payload.name) ??
            'Người chơi',
          appearance: asRecord(payload.appearance) as Partial<PlayerAppearance>,
          isPublic: payload.isPublic === true,
          roomName: asOptionalString(payload.roomName),
        });
        socket.join(room.roomCode);
        emitRoomState(room);
        socket.emit('chat:history', getVisibleChatHistory(room, player));
        if (room.isPublic) {
          emitPublicRoomList();
        }
        safeAck(cb, {
          ok: true,
          roomCode: room.roomCode,
          playerId: player.id,
          sessionToken: player.sessionToken,
        });
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Không thể tạo phòng.';
        sendError(socket, cb, message);
      }
    });

    socket.on('room:join', (rawPayload?: unknown, cb?: unknown) => {
      try {
        if (!allowRequest('room_lifecycle')) {
          throw new Error('Thao tác quá nhanh, vui lòng thử lại sau.');
        }
        const payload = asRecord(rawPayload);
        const targetCode =
          asOptionalString(payload.roomCode) ??
          asOptionalString(payload.code) ??
          '';
        const targetRoom = roomManager.assertCanJoinRoom(targetCode, socket.id);
        const currentRoom = roomManager.getRoomBySocket(socket.id);
        if (currentRoom && currentRoom.roomCode !== targetRoom.roomCode) {
          handleLeave(socket);
        }
        const { room, player } = roomManager.joinRoom({
          roomCode: targetCode,
          socketId: socket.id,
          playerName:
            asOptionalString(payload.playerName) ??
            asOptionalString(payload.name) ??
            'Người chơi',
          appearance: asRecord(payload.appearance) as Partial<PlayerAppearance>,
        });
        socket.join(room.roomCode);
        emitRoomState(room);
        socket.emit('chat:history', getVisibleChatHistory(room, player));
        if (room.isPublic) {
          emitPublicRoomList();
        }
        safeAck(cb, {
          ok: true,
          roomCode: room.roomCode,
          playerId: player.id,
          sessionToken: player.sessionToken,
        });
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Không thể tham gia phòng.';
        sendError(socket, cb, message);
      }
    });

    socket.on('room:list_public', (rawPayload?: unknown, maybeCb?: unknown) => {
      const cb = typeof rawPayload === 'function' ? rawPayload : maybeCb;
      try {
        if (!allowRequest('public_list')) {
          throw new Error('Thao tác quá nhanh, vui lòng thử lại sau.');
        }
        const rooms = roomManager.listPublicRooms();
        socket.emit('room:public_list', rooms);
        safeAck(cb, { ok: true, rooms });
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Không thể tải danh sách phòng công khai.';
        safeAck(cb, { ok: false, error: message, rooms: [] });
      }
    });

    socket.on(
      'room:update_visibility',
      (rawPayload?: unknown, cb?: unknown) => {
        try {
          if (!allowRequest('settings')) {
            throw new Error('Thao tác quá nhanh, vui lòng thử lại sau.');
          }
          const payload = asRecord(rawPayload);
          if (typeof payload.isPublic !== 'boolean') {
            throw new Error('Trạng thái công khai không hợp lệ.');
          }
          const { room, player } = requireRoomAndPlayer(socket.id);
          roomManager.setRoomVisibility(
            room.roomCode,
            player.id,
            payload.isPublic,
            asOptionalString(payload.roomName)
          );
          roomManager.touchRoom(room);
          emitRoomState(room);
          emitPublicRoomList();
          safeAck(cb, {
            ok: true,
            isPublic: room.isPublic,
            roomName: room.roomName,
          });
        } catch (err) {
          const message =
            err instanceof Error
              ? err.message
              : 'Không thể cập nhật chế độ hiển thị phòng.';
          sendError(socket, cb, message);
        }
      }
    );

    socket.on('room:rejoin', (rawPayload?: unknown, cb?: unknown) => {
      try {
        if (!allowRequest('room_lifecycle')) {
          throw new Error('Thao tác quá nhanh, vui lòng thử lại sau.');
        }
        const payload = asRecord(rawPayload);
        const targetCode = (asOptionalString(payload.roomCode) ?? '')
          .trim()
          .toUpperCase();
        const prevRoom = roomManager.getRoomBySocket(socket.id);
        const prevWasPublicLobby = Boolean(
          prevRoom &&
            prevRoom.roomCode !== targetCode &&
            prevRoom.isPublic &&
            prevRoom.phase === 'LOBBY'
        );
        const { room, player, prevRoomResult, prevSocketId } =
          roomManager.rejoinRoom({
            roomCode: asOptionalString(payload.roomCode) ?? '',
            playerId: asOptionalString(payload.playerId) ?? '',
            sessionToken: asOptionalString(payload.sessionToken) ?? '',
            socketId: socket.id,
          });

        if (prevSocketId && prevSocketId !== socket.id) {
          const ioSocketsMap = (
            io as unknown as { sockets?: { sockets?: Map<string, Socket> } }
          ).sockets?.sockets;
          const prevSocket =
            activeSockets.get(prevSocketId) ?? ioSocketsMap?.get(prevSocketId);
          prevSocket?.leave(room.roomCode);
        }

        if (prevRoomResult && prevRoomResult.roomCode) {
          socket.leave(prevRoomResult.roomCode);
          if (prevRoomResult.roomDeleted || !prevRoomResult.room) {
            gameEngine.disposeRoomByCode(prevRoomResult.roomCode);
          } else {
            emitRoomState(prevRoomResult.room);
            emitFilteredVoicePeers(io, prevRoomResult.room);
          }
          if (prevWasPublicLobby) {
            emitPublicRoomList();
          }
        }

        socket.join(room.roomCode);
        emitRoomState(room);
        socket.emit(
          'game:private_state',
          gameEngine.getPrivateState(room, player.id)
        );
        socket.emit('chat:history', getVisibleChatHistory(room, player));
        socket.emit('webrtc:voice_peers', {
          peerIds: getVisibleVoicePeerIds(room, player),
        });
        safeAck(cb, {
          ok: true,
          roomCode: room.roomCode,
          playerId: player.id,
          sessionToken: player.sessionToken,
        });
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Không thể kết nối lại vào phòng.';
        sendError(socket, cb, message);
      }
    });

    socket.on('room:leave', (rawPayload?: unknown, maybeCb?: unknown) => {
      const cb = typeof rawPayload === 'function' ? rawPayload : maybeCb;
      try {
        handleLeave(socket);
        safeAck(cb, { ok: true });
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Không thể rời phòng.';
        safeAck(cb, { ok: false, error: message });
      }
    });

    socket.on(
      'room:update_appearance',
      (rawPayload?: unknown, cb?: unknown) => {
        try {
          if (!allowRequest('settings')) {
            throw new Error('Thao tác quá nhanh, vui lòng thử lại sau.');
          }
          const payload = asRecord(rawPayload);
          const { room, player } = requireRoomAndPlayer(socket.id);
          if (room.phase !== 'LOBBY') {
            throw new Error('Chỉ có thể thay đổi ngoại hình trong sảnh chờ.');
          }
          roomManager.updateAppearance(
            room.roomCode,
            player.id,
            asRecord(payload.appearance) as Partial<PlayerAppearance>
          );
          emitRoomState(room);
          safeAck(cb, { ok: true });
        } catch (err) {
          const message =
            err instanceof Error
              ? err.message
              : 'Không thể cập nhật ngoại hình.';
          sendError(socket, cb, message);
        }
      }
    );

    socket.on(
      'room:set_aura_state',
      (rawPayload?: unknown, cb?: unknown) => {
        try {
          if (!allowRequest('aura')) {
            throw new Error('Thao tác quá nhanh, vui lòng thử lại sau.');
          }
          const payload = asRecord(rawPayload);
          const { room, player } = requireRoomAndPlayer(socket.id);
          const isActiveGame =
            room.phase !== 'LOBBY' && room.phase !== 'GAME_OVER';
          if (isActiveGame) {
            if (!player.isAlive) {
              throw new Error(
                'Người chơi đã chết không thể thay đổi tư thế / emote.'
              );
            }
            if (room.silencedPlayerId === player.id) {
              throw new Error(
                'Bạn đang bị Pháp Sư Câm yểm bùa, không thể dùng emote!'
              );
            }
            if (NIGHT_PHASES.includes(room.phase)) {
              throw new Error(
                'Không thể thay đổi tư thế / emote vào ban đêm.'
              );
            }
          }
          roomManager.updateAuraState(room.roomCode, player.id, {
            auraPose: payload.auraPose,
            auraEmote: payload.auraEmote,
            characterForm: payload.characterForm,
          });
          if (payload.auraEmote !== undefined) {
            scheduleSignatureEmoteAutoExpire(
              room.roomCode,
              player.id,
              player.appearance.auraEmote ?? 'none'
            );
          }
          io.to(room.roomCode).emit('room:player_aura', {
            roomCode: room.roomCode,
            playerId: player.id,
            auraPose: player.appearance.auraPose,
            auraEmote: player.appearance.auraEmote,
            characterForm: player.appearance.characterForm,
          });
          safeAck(cb, { ok: true });
        } catch (err) {
          const message =
            err instanceof Error
              ? err.message
              : 'Không thể cập nhật tư thế / emote.';
          sendError(socket, cb, message);
        }
      }
    );

    socket.on('room:update_settings', (rawPayload?: unknown, cb?: unknown) => {
      try {
        if (!allowRequest('settings')) {
          throw new Error('Thao tác quá nhanh, vui lòng thử lại sau.');
        }
        const payload = asRecord(rawPayload);
        const { room, player } = requireRoomAndPlayer(socket.id);
        if (room.phase !== 'LOBBY') {
          throw new Error('Chỉ có thể thay đổi cài đặt trong sảnh chờ.');
        }
        roomManager.updateSettings(
          room.roomCode,
          player.id,
          asRecord(payload.settings) as Partial<RoomSettings>
        );
        emitRoomState(room);
        safeAck(cb, { ok: true });
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Không thể cập nhật cài đặt.';
        sendError(socket, cb, message);
      }
    });

    socket.on('room:apply_preset', (rawPayload?: unknown, cb?: unknown) => {
      try {
        if (!allowRequest('settings')) {
          throw new Error('Thao tác quá nhanh, vui lòng thử lại sau.');
        }
        const payload = asRecord(rawPayload);
        const { room, player } = requireRoomAndPlayer(socket.id);
        const presetId = asOptionalString(payload.presetId) as
          | PresetId
          | undefined;
        if (!presetId) throw new Error('Thiếu mã preset.');
        roomManager.applyPreset(room.roomCode, player.id, presetId);
        roomManager.touchRoom(room);
        emitRoomState(room);
        safeAck(cb, { ok: true });
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Không thể áp dụng preset.';
        sendError(socket, cb, message);
      }
    });

    socket.on('room:reroll_roles', (rawPayload?: unknown, maybeCb?: unknown) => {
      const cb = typeof rawPayload === 'function' ? rawPayload : maybeCb;
      try {
        if (!allowRequest('settings')) {
          throw new Error('Thao tác quá nhanh, vui lòng thử lại sau.');
        }
        const { room, player } = requireRoomAndPlayer(socket.id);
        roomManager.rerollRoles(room.roomCode, player.id);
        roomManager.touchRoom(room);
        emitRoomState(room);
        safeAck(cb, { ok: true });
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Không thể đổi bộ bài.';
        sendError(socket, cb, message);
      }
    });

    socket.on(
      'room:autofill_roles',
      (rawPayload?: unknown, maybeCb?: unknown) => {
        const cb = typeof rawPayload === 'function' ? rawPayload : maybeCb;
        try {
          if (!allowRequest('settings')) {
            throw new Error('Thao tác quá nhanh, vui lòng thử lại sau.');
          }
          const { room, player } = requireRoomAndPlayer(socket.id);
          roomManager.autoFillHybrid(room.roomCode, player.id);
          roomManager.touchRoom(room);
          emitRoomState(room);
          safeAck(cb, { ok: true });
        } catch (err) {
          const message =
            err instanceof Error
              ? err.message
              : 'Không thể tự động điền và cân bằng.';
          sendError(socket, cb, message);
        }
      }
    );

    socket.on('room:import_config', (rawPayload?: unknown, cb?: unknown) => {
      try {
        if (!allowRequest('settings')) {
          throw new Error('Thao tác quá nhanh, vui lòng thử lại sau.');
        }
        const payload = asRecord(rawPayload);
        const rawConfig = asOptionalString(payload.raw) ?? '';
        if (rawConfig.length > MAX_IMPORT_CONFIG_LENGTH) {
          throw new Error('Dữ liệu cấu hình quá lớn.');
        }
        const { room, player } = requireRoomAndPlayer(socket.id);
        roomManager.importConfig(room.roomCode, player.id, rawConfig);
        emitRoomState(room);
        safeAck(cb, { ok: true });
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Cấu hình nhập không hợp lệ.';
        sendError(socket, cb, message);
      }
    });

    socket.on('room:add_bot', (rawPayload?: unknown, maybeCb?: unknown) => {
      const cb = typeof rawPayload === 'function' ? rawPayload : maybeCb;
      try {
        if (!allowRequest('room_lifecycle')) {
          throw new Error('Thao tác quá nhanh, vui lòng thử lại sau.');
        }
        const { room, player } = requireRoomAndPlayer(socket.id);
        roomManager.addBot(room.roomCode, player.id);
        roomManager.touchRoom(room);
        emitRoomState(room);
        if (room.isPublic) {
          emitPublicRoomList();
        }
        safeAck(cb, { ok: true });
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Không thể thêm Bot.';
        sendError(socket, cb, message);
      }
    });

    socket.on('room:remove_bot', (rawPayload?: unknown, cb?: unknown) => {
      try {
        if (!allowRequest('room_lifecycle')) {
          throw new Error('Thao tác quá nhanh, vui lòng thử lại sau.');
        }
        const payload = asRecord(rawPayload);
        const { room, player } = requireRoomAndPlayer(socket.id);
        roomManager.removeBot(
          room.roomCode,
          player.id,
          asOptionalString(payload.botId) ?? ''
        );
        roomManager.touchRoom(room);
        emitRoomState(room);
        if (room.isPublic) {
          emitPublicRoomList();
        }
        safeAck(cb, { ok: true });
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Không thể xóa Bot.';
        sendError(socket, cb, message);
      }
    });

    socket.on('game:start', (rawPayload?: unknown, maybeCb?: unknown) => {
      const cb = typeof rawPayload === 'function' ? rawPayload : maybeCb;
      try {
        if (!allowRequest('game_action')) {
          throw new Error('Thao tác quá nhanh, vui lòng thử lại sau.');
        }
        const { room, player } = requireRoomAndPlayer(socket.id);
        const wasPublicLobby = room.isPublic && room.phase === 'LOBBY';
        gameEngine.startGame(room, player.id);
        roomManager.touchRoom(room);
        if (wasPublicLobby) {
          emitPublicRoomList();
        }
        safeAck(cb, { ok: true });
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Không thể bắt đầu trận đấu.';
        sendError(socket, cb, message);
      }
    });

    socket.on('game:play_again', (rawPayload?: unknown, maybeCb?: unknown) => {
      const cb = typeof rawPayload === 'function' ? rawPayload : maybeCb;
      try {
        if (!allowRequest('game_action')) {
          throw new Error('Thao tác quá nhanh, vui lòng thử lại sau.');
        }
        const { room, player } = requireRoomAndPlayer(socket.id);
        gameEngine.playAgain(room, player.id);
        roomManager.touchRoom(room);
        if (room.voicePeerIds.size > 0) {
          emitFilteredVoicePeers(io, room);
        }
        if (room.isPublic && room.phase === 'LOBBY') {
          emitPublicRoomList();
        }
        safeAck(cb, { ok: true });
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Không thể chơi lại.';
        sendError(socket, cb, message);
      }
    });

    socket.on('night:cupid_link', (rawPayload?: unknown, cb?: unknown) => {
      try {
        if (!allowRequest('game_action')) {
          throw new Error('Thao tác quá nhanh, vui lòng thử lại sau.');
        }
        const payload = asRecord(rawPayload);
        const { room, player } = requireRoomAndPlayer(socket.id);
        gameEngine.handleCupidLink(
          room,
          player.id,
          asStringArray(payload.targetIds)
        );
        roomManager.touchRoom(room);
        safeAck(cb, { ok: true });
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Hành động Cupid không hợp lệ.';
        sendError(socket, cb, message);
      }
    });

    socket.on(
      'night:bodyguard_protect',
      (rawPayload?: unknown, cb?: unknown) => {
        try {
          if (!allowRequest('game_action')) {
            throw new Error('Thao tác quá nhanh, vui lòng thử lại sau.');
          }
          const payload = asRecord(rawPayload);
          const { room, player } = requireRoomAndPlayer(socket.id);
          gameEngine.handleBodyguardProtect(
            room,
            player.id,
            asOptionalString(payload.targetId) ?? ''
          );
          roomManager.touchRoom(room);
          safeAck(cb, { ok: true });
        } catch (err) {
          const message =
            err instanceof Error
              ? err.message
              : 'Hành động Bảo Vệ không hợp lệ.';
          sendError(socket, cb, message);
        }
      }
    );

    socket.on('night:silencer_mute', (rawPayload?: unknown, cb?: unknown) => {
      try {
        if (!allowRequest('game_action')) {
          throw new Error('Thao tác quá nhanh, vui lòng thử lại sau.');
        }
        const payload = asRecord(rawPayload);
        const { room, player } = requireRoomAndPlayer(socket.id);
        gameEngine.handleSilencerMute(
          room,
          player.id,
          asOptionalString(payload.targetId) ?? ''
        );
        roomManager.touchRoom(room);
        safeAck(cb, { ok: true });
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Hành động Pháp Sư Câm không hợp lệ.';
        sendError(socket, cb, message);
      }
    });

    socket.on('night:werewolf_vote', (rawPayload?: unknown, cb?: unknown) => {
      try {
        if (!allowRequest('game_action')) {
          throw new Error('Thao tác quá nhanh, vui lòng thử lại sau.');
        }
        const payload = asRecord(rawPayload);
        const { room, player } = requireRoomAndPlayer(socket.id);
        const targetIds = asStringArray(payload.targetIds);
        const targetArg =
          targetIds.length > 0
            ? targetIds
            : asOptionalString(payload.targetId) ?? '';
        gameEngine.handleWerewolfVote(room, player.id, targetArg);
        roomManager.touchRoom(room);
        safeAck(cb, { ok: true });
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Lựa chọn của Ma Sói không hợp lệ.';
        sendError(socket, cb, message);
      }
    });

    socket.on(
      'night:wolf_seer_inspect',
      (rawPayload?: unknown, cb?: unknown) => {
        try {
          if (!allowRequest('game_action')) {
            throw new Error('Thao tác quá nhanh, vui lòng thử lại sau.');
          }
          const payload = asRecord(rawPayload);
          const { room, player } = requireRoomAndPlayer(socket.id);
          gameEngine.handleWolfSeerInspect(
            room,
            player.id,
            asOptionalString(payload.targetId) ?? ''
          );
          roomManager.touchRoom(room);
          safeAck(cb, { ok: true });
        } catch (err) {
          const message =
            err instanceof Error
              ? err.message
              : 'Hành động Sói Tiên Tri không hợp lệ.';
          sendError(socket, cb, message);
        }
      }
    );

    socket.on('night:alpha_curse', (rawPayload?: unknown, cb?: unknown) => {
      try {
        if (!allowRequest('game_action')) {
          throw new Error('Thao tác quá nhanh, vui lòng thử lại sau.');
        }
        const payload = asRecord(rawPayload);
        const { room, player } = requireRoomAndPlayer(socket.id);
        gameEngine.handleAlphaWolfCurse(
          room,
          player.id,
          Boolean(payload.curse),
          asOptionalString(payload.targetId) ?? null
        );
        roomManager.touchRoom(room);
        safeAck(cb, { ok: true });
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Hành động Sói Nguyền không hợp lệ.';
        sendError(socket, cb, message);
      }
    });

    socket.on('night:white_wolf_bite', (rawPayload?: unknown, cb?: unknown) => {
      try {
        if (!allowRequest('game_action')) {
          throw new Error('Thao tác quá nhanh, vui lòng thử lại sau.');
        }
        const payload = asRecord(rawPayload);
        const { room, player } = requireRoomAndPlayer(socket.id);
        gameEngine.handleWhiteWolfBite(
          room,
          player.id,
          asOptionalString(payload.targetId) ?? null
        );
        roomManager.touchRoom(room);
        safeAck(cb, { ok: true });
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Hành động Sói Trắng không hợp lệ.';
        sendError(socket, cb, message);
      }
    });

    socket.on('night:witch_action', (rawPayload?: unknown, cb?: unknown) => {
      try {
        if (!allowRequest('game_action')) {
          throw new Error('Thao tác quá nhanh, vui lòng thử lại sau.');
        }
        const payload = asRecord(rawPayload);
        const { room, player } = requireRoomAndPlayer(socket.id);
        gameEngine.handleWitchAction(room, player.id, {
          save: Boolean(payload.save),
          saveTargetId: asOptionalString(payload.saveTargetId) ?? null,
          poisonTargetId: asOptionalString(payload.poisonTargetId) ?? null,
        });
        roomManager.touchRoom(room);
        safeAck(cb, { ok: true });
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Hành động Phù Thủy không hợp lệ.';
        sendError(socket, cb, message);
      }
    });

    socket.on(
      'night:serial_killer_kill',
      (rawPayload?: unknown, cb?: unknown) => {
        try {
          if (!allowRequest('game_action')) {
            throw new Error('Thao tác quá nhanh, vui lòng thử lại sau.');
          }
          const payload = asRecord(rawPayload);
          const { room, player } = requireRoomAndPlayer(socket.id);
          gameEngine.handleSerialKillerKill(
            room,
            player.id,
            asOptionalString(payload.targetId) ?? ''
          );
          roomManager.touchRoom(room);
          safeAck(cb, { ok: true });
        } catch (err) {
          const message =
            err instanceof Error
              ? err.message
              : 'Hành động Sát Nhân không hợp lệ.';
          sendError(socket, cb, message);
        }
      }
    );

    socket.on(
      'night:arsonist_action',
      (rawPayload?: unknown, cb?: unknown) => {
        try {
          if (!allowRequest('game_action')) {
            throw new Error('Thao tác quá nhanh, vui lòng thử lại sau.');
          }
          const payload = asRecord(rawPayload);
          const { room, player } = requireRoomAndPlayer(socket.id);
          const action =
            payload.action === 'DOUSE' || payload.action === 'IGNITE'
              ? payload.action
              : undefined;
          gameEngine.handleArsonistAction(room, player.id, {
            action,
            targetId: asOptionalString(payload.targetId) ?? null,
          });
          roomManager.touchRoom(room);
          safeAck(cb, { ok: true });
        } catch (err) {
          const message =
            err instanceof Error
              ? err.message
              : 'Hành động Kẻ Phóng Hỏa không hợp lệ.';
          sendError(socket, cb, message);
        }
      }
    );

    socket.on('night:piper_charm', (rawPayload?: unknown, cb?: unknown) => {
      try {
        if (!allowRequest('game_action')) {
          throw new Error('Thao tác quá nhanh, vui lòng thử lại sau.');
        }
        const payload = asRecord(rawPayload);
        const { room, player } = requireRoomAndPlayer(socket.id);
        gameEngine.handlePiperCharm(
          room,
          player.id,
          asStringArray(payload.targetIds)
        );
        roomManager.touchRoom(room);
        safeAck(cb, { ok: true });
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Hành động Người Thổi Sáo không hợp lệ.';
        sendError(socket, cb, message);
      }
    });

    socket.on('night:medium_inspect', (rawPayload?: unknown, cb?: unknown) => {
      try {
        if (!allowRequest('game_action')) {
          throw new Error('Thao tác quá nhanh, vui lòng thử lại sau.');
        }
        const payload = asRecord(rawPayload);
        const { room, player } = requireRoomAndPlayer(socket.id);
        gameEngine.handleMediumInspect(
          room,
          player.id,
          asOptionalString(payload.targetId) ?? ''
        );
        roomManager.touchRoom(room);
        safeAck(cb, { ok: true });
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Hành động Cô Đồng không hợp lệ.';
        sendError(socket, cb, message);
      }
    });

    socket.on('night:seer_inspect', (rawPayload?: unknown, cb?: unknown) => {
      try {
        if (!allowRequest('game_action')) {
          throw new Error('Thao tác quá nhanh, vui lòng thử lại sau.');
        }
        const payload = asRecord(rawPayload);
        const { room, player } = requireRoomAndPlayer(socket.id);
        gameEngine.handleSeerInspect(
          room,
          player.id,
          asOptionalString(payload.targetId) ?? ''
        );
        roomManager.touchRoom(room);
        safeAck(cb, { ok: true });
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Hành động Tiên Tri không hợp lệ.';
        sendError(socket, cb, message);
      }
    });

    socket.on(
      'night:detective_inspect',
      (rawPayload?: unknown, cb?: unknown) => {
        try {
          if (!allowRequest('game_action')) {
            throw new Error('Thao tác quá nhanh, vui lòng thử lại sau.');
          }
          const payload = asRecord(rawPayload);
          const { room, player } = requireRoomAndPlayer(socket.id);
          gameEngine.handleDetectiveInspect(
            room,
            player.id,
            asStringArray(payload.targetIds)
          );
          roomManager.touchRoom(room);
          safeAck(cb, { ok: true });
        } catch (err) {
          const message =
            err instanceof Error
              ? err.message
              : 'Hành động Thám Tử không hợp lệ.';
          sendError(socket, cb, message);
        }
      }
    );

    socket.on('action:hunter_shot', (rawPayload?: unknown, cb?: unknown) => {
      try {
        if (!allowRequest('game_action')) {
          throw new Error('Thao tác quá nhanh, vui lòng thử lại sau.');
        }
        const payload = asRecord(rawPayload);
        const { room, player } = requireRoomAndPlayer(socket.id);
        gameEngine.handleHunterShot(
          room,
          player.id,
          asOptionalString(payload.targetId) ?? null
        );
        roomManager.touchRoom(room);
        safeAck(cb, { ok: true });
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Phát bắn của Thợ Săn không hợp lệ.';
        sendError(socket, cb, message);
      }
    });

    socket.on('day:mayor_reveal', (rawPayload?: unknown, maybeCb?: unknown) => {
      const cb = typeof rawPayload === 'function' ? rawPayload : maybeCb;
      try {
        if (!allowRequest('game_action')) {
          throw new Error('Thao tác quá nhanh, vui lòng thử lại sau.');
        }
        const { room, player } = requireRoomAndPlayer(socket.id);
        gameEngine.handleMayorReveal(room, player.id);
        roomManager.touchRoom(room);
        safeAck(cb, { ok: true });
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Không thể công khai thân phận Thị Trưởng.';
        sendError(socket, cb, message);
      }
    });

    socket.on(
      'day:skip_discussion',
      (rawPayload?: unknown, maybeCb?: unknown) => {
        const cb = typeof rawPayload === 'function' ? rawPayload : maybeCb;
        try {
          if (!allowRequest('game_action')) {
            throw new Error('Thao tác quá nhanh, vui lòng thử lại sau.');
          }
          const { room, player } = requireRoomAndPlayer(socket.id);
          gameEngine.skipDiscussion(room, player.id);
          roomManager.touchRoom(room);
          safeAck(cb, { ok: true });
        } catch (err) {
          const message =
            err instanceof Error
              ? err.message
              : 'Không thể bỏ qua thảo luận.';
          sendError(socket, cb, message);
        }
      }
    );

    socket.on('day:vote', (rawPayload?: unknown, cb?: unknown) => {
      try {
        if (!allowRequest('game_action')) {
          throw new Error('Thao tác quá nhanh, vui lòng thử lại sau.');
        }
        const payload = asRecord(rawPayload);
        const { room, player } = requireRoomAndPlayer(socket.id);
        gameEngine.handleDayVote(
          room,
          player.id,
          asOptionalString(payload.targetId) ?? 'SKIP'
        );
        roomManager.touchRoom(room);
        safeAck(cb, { ok: true });
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Phiếu bầu không hợp lệ.';
        sendError(socket, cb, message);
      }
    });

    socket.on('chat:send', (rawPayload?: unknown) => {
      try {
        if (!allowRequest('chat')) {
          socket.emit('error:toast', {
            message: 'Bạn đang gửi tin nhắn quá nhanh!',
          });
          return;
        }
        if (!rawPayload || typeof rawPayload !== 'object' || Array.isArray(rawPayload)) {
          return;
        }
        const payload = rawPayload as Record<string, unknown>;
        if (typeof payload.text !== 'string') return;
        const cleanText = payload.text.trim().slice(0, 300);
        if (!cleanText) return;

        const room = roomManager.getRoomBySocket(socket.id);
        if (!room) return;

        const player = findPlayer(room, socket.id);
        if (!player) return;

        const rawChannel = payload.channel;
        const channel =
          rawChannel === undefined ? 'PUBLIC' : rawChannel;
        if (
          channel !== 'PUBLIC' &&
          channel !== 'WEREWOLF' &&
          channel !== 'GHOST'
        ) {
          return;
        }

        const isLobbyOrGameOver =
          room.phase === 'LOBBY' || room.phase === 'GAME_OVER';

        const msg: ChatMessage = {
          id: randomUUID(),
          channel,
          senderId: player.id,
          senderName: player.name,
          text: cleanText,
          timestamp: Date.now(),
          isSystem: false,
        };

        if (channel === 'PUBLIC') {
          if (!isLobbyOrGameOver) {
            if (!player.isAlive) {
              socket.emit('error:toast', {
                message:
                  'Hồn ma không thể chat với người sống! Hãy dùng Kênh Hồn Ma.',
              });
              return;
            }
            if (room.silencedPlayerId === player.id) {
              socket.emit('error:toast', {
                message:
                  'Bạn đang bị Pháp Sư Câm yểm bùa, không thể trò chuyện hôm nay!',
              });
              return;
            }
            if (
              NIGHT_PHASES.includes(room.phase) ||
              room.phase === 'ROLE_REVEAL' ||
              room.phase === 'HUNTER_SHOT'
            ) {
              socket.emit('error:toast', {
                message: 'Không thể chat công khai vào lúc này.',
              });
              return;
            }
          }
          io.to(room.roomCode).emit('chat:message', msg);
          if (!isLobbyOrGameOver) {
            gameEngine.onPublicChatMessage(room, player.id, cleanText);
          }
        } else if (channel === 'WEREWOLF') {
          if (room.activeEvent?.id === 'CURSED_SILENCE') {
            socket.emit('error:toast', {
              message:
                'Sự kiện Đêm Tĩnh Lặng đang diễn ra — Kênh Bầy Sói bị khóa đêm nay!',
            });
            return;
          }
          if (
            !player.isAlive ||
            !isWolfPackMember(player) ||
            !NIGHT_PHASES.includes(room.phase)
          ) {
            socket.emit('error:toast', {
              message:
                'Chỉ phe Ma Sói còn sống mới có thể chat ở Kênh Ma Sói vào ban đêm.',
            });
            return;
          }
          for (const wolf of room.players) {
            if (wolf.isAlive && isWolfPackMember(wolf) && wolf.socketId) {
              io.to(wolf.socketId).emit('chat:message', msg);
            }
          }
        } else if (channel === 'GHOST') {
          if (!room.settings.rules.allowGhostChat) {
            socket.emit('error:toast', {
              message: 'Chủ phòng đã tắt Kênh Hồn Ma trong ván đấu này.',
            });
            return;
          }
          const isNecroNightChat = Boolean(
            player.isAlive &&
              player.role === 'NECROMANCER' &&
              !player.turnedWerewolf &&
              room.phase === 'NIGHT_NECROMANCER',
          );
          if ((player.isAlive && !isNecroNightChat) || isLobbyOrGameOver) {
            socket.emit('error:toast', {
              message:
                'Chỉ hồn ma (hoặc Chiêu Hồn Sư trong pha đêm của mình) mới có thể chat ở Kênh Hồn Ma.',
            });
            return;
          }
          // Anonymize Necromancer's identity when chatting with the dead!
          if (isNecroNightChat) {
            msg.senderId = 'necromancer_anon';
            msg.senderName = 'Kẻ Chiêu Hồn 🕯️';
          }
          for (const p of room.players) {
            const canReceive =
              !p.isAlive ||
              (p.isAlive &&
                p.role === 'NECROMANCER' &&
                !p.turnedWerewolf &&
                room.phase === 'NIGHT_NECROMANCER');
            if (canReceive && p.socketId) {
              io.to(p.socketId).emit('chat:message', msg);
            }
          }
        }

        room.chatHistory.push(msg);
        if (room.chatHistory.length > 150) {
          room.chatHistory.splice(0, room.chatHistory.length - 150);
        }
        roomManager.touchRoom(room);
      } catch {
        // Ignore malformed chat payload
      }
    });

    socket.on('webrtc:join_voice', (rawPayload?: unknown, maybeCb?: unknown) => {
      const cb = typeof rawPayload === 'function' ? rawPayload : maybeCb;
      try {
        if (!allowRequest('webrtc_signal')) {
          throw new Error('Thao tác quá nhanh, vui lòng thử lại sau.');
        }
        const { room, player } = requireRoomAndPlayer(socket.id);
        room.voicePeerIds.add(player.id);
        roomManager.touchRoom(room);
        emitFilteredVoicePeers(io, room);
        emitRoomState(room);
        safeAck(cb, { ok: true, peerIds: getVisibleVoicePeerIds(room, player) });
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Không thể tham gia kênh thoại.';
        sendError(socket, cb, message);
      }
    });

    socket.on('game:necromancer_action', (rawPayload?: unknown, maybeCb?: unknown) => {
      const cb = typeof rawPayload === 'function' ? rawPayload : maybeCb;
      try {
        const { room, player } = requireRoomAndPlayer(socket.id);
        const payload = (rawPayload && typeof rawPayload === 'object' ? rawPayload : {}) as Record<string, unknown>;
        const targetId = typeof payload.targetId === 'string' && payload.targetId.trim() ? payload.targetId.trim() : null;
        gameEngine.handleNecromancerAction(room, player.id, targetId);
        safeAck(cb, { ok: true });
      } catch (err) {
        sendError(socket, cb, err instanceof Error ? err.message : 'Không thể thực hiện chiêu hồn.');
      }
    });

    socket.on('game:draft_pick', (rawPayload?: unknown, maybeCb?: unknown) => {
      const cb = typeof rawPayload === 'function' ? rawPayload : maybeCb;
      try {
        const { room, player } = requireRoomAndPlayer(socket.id);
        const payload = (rawPayload && typeof rawPayload === 'object' ? rawPayload : {}) as Record<string, unknown>;
        const choice = typeof payload.choice === 'string' ? (payload.choice as any) : 'RANDOM';
        const res = gameEngine.handleDraftPick(room, player.id, choice);
        safeAck(cb, res);
      } catch (err) {
        sendError(socket, cb, err instanceof Error ? err.message : 'Không thể chọn vai trò.');
      }
    });

    socket.on(
      'webrtc:leave_voice',
      (rawPayload?: unknown, maybeCb?: unknown) => {
        const cb = typeof rawPayload === 'function' ? rawPayload : maybeCb;
        try {
          if (!allowRequest('webrtc_signal')) {
            throw new Error('Thao tác quá nhanh, vui lòng thử lại sau.');
          }
          const { room, player } = requireRoomAndPlayer(socket.id);
          room.voicePeerIds.delete(player.id);
          roomManager.touchRoom(room);
          emitFilteredVoicePeers(io, room);
          emitRoomState(room);
          safeAck(cb, {
            ok: true,
            peerIds: getVisibleVoicePeerIds(room, player),
          });
        } catch (err) {
          const message =
            err instanceof Error ? err.message : 'Không thể rời kênh thoại.';
          safeAck(cb, { ok: false, error: message });
        }
      }
    );

    socket.on('webrtc:signal', (rawPayload?: unknown) => {
      try {
        if (!allowRequest('webrtc_signal')) return;
        if (!rawPayload || typeof rawPayload !== 'object' || Array.isArray(rawPayload)) {
          return;
        }
        const payload = rawPayload as Record<string, unknown>;
        if (
          typeof payload.toPlayerId !== 'string' ||
          !payload.toPlayerId ||
          typeof payload.type !== 'string' ||
          !ALLOWED_WEBRTC_SIGNAL_TYPES.has(payload.type) ||
          !payload.payload ||
          typeof payload.payload !== 'object' ||
          Array.isArray(payload.payload)
        ) {
          return;
        }
        const serializedPayload = JSON.stringify(payload.payload);
        if (
          !serializedPayload ||
          Buffer.byteLength(serializedPayload, 'utf8') > MAX_WEBRTC_SIGNAL_BYTES
        ) {
          return;
        }
        const room = roomManager.getRoomBySocket(socket.id);
        if (!room) return;

        const sender = findPlayer(room, socket.id);
        const target = findPlayer(room, payload.toPlayerId);
        if (
          !sender ||
          !target ||
          !target.socketId ||
          target.id === sender.id
        ) {
          return;
        }
        if (
          !room.voicePeerIds.has(sender.id) ||
          !room.voicePeerIds.has(target.id)
        ) {
          return;
        }
        const isActiveGame =
          room.phase !== 'LOBBY' && room.phase !== 'GAME_OVER';
        if (isActiveGame && sender.isAlive !== target.isAlive) {
          return;
        }
        if (
          isActiveGame &&
          hasNecromancerInMatch(room) &&
          NIGHT_PHASES.includes(room.phase) &&
          (!sender.isAlive || !target.isAlive)
        ) {
          return;
        }

        io.to(target.socketId).emit('webrtc:signal', {
          fromPlayerId: sender.id,
          type: payload.type,
          payload: payload.payload,
        });
      } catch {
        // Ignore malformed WebRTC signal payload
      }
    });

    socket.on('webrtc:mic_state', (rawPayload?: unknown) => {
      try {
        if (!allowRequest('webrtc_signal')) return;
        const payload = asRecord(rawPayload);
        const room = roomManager.getRoomBySocket(socket.id);
        if (!room) return;

        const sender = findPlayer(room, socket.id);
        if (!sender || !room.voicePeerIds.has(sender.id)) return;

        const isActiveGame =
          room.phase !== 'LOBBY' && room.phase !== 'GAME_OVER';
        if (isActiveGame && !sender.isAlive) return;

        const forceMuted = room.silencedPlayerId === sender.id;
        socket.to(room.roomCode).emit('webrtc:peer_mic_state', {
          playerId: sender.id,
          muted: forceMuted ? true : Boolean(payload.muted),
        });
      } catch {
        // Ignore malformed mic state payload
      }
    });

    socket.on('disconnect', () => {
      handleLeave(socket);
      activeSockets.delete(socket.id);
    });
  });
}
