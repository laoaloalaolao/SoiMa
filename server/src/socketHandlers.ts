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
import { isWolfPackMember } from './roles.js';
import type { RoomManager } from './roomManager.js';
import type { GameEngine } from './gameEngine.js';

type AckFn = (res: Record<string, unknown>) => void;

function safeAck(cb: unknown, res: Record<string, unknown>): void {
  if (typeof cb === 'function') {
    (cb as AckFn)(res);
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
      return Boolean(
        player &&
          !player.isAlive &&
          !isLobbyOrGameOver &&
          room.settings.rules.allowGhostChat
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
  function emitRoomState(room: RoomStateInternal): void {
    if (room.settings.rules.hideExactRoleList && room.phase !== 'GAME_OVER') {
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
      gameEngine.disposeRoomByCode(result.roomCode);
      if (wasPublicLobby) {
        emitPublicRoomList();
      }
      return;
    }

    emitRoomState(result.room);
    io.to(result.room.roomCode).emit('webrtc:voice_peers', {
      peerIds: Array.from(result.room.voicePeerIds),
    });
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
    socket.on('room:create', (rawPayload?: unknown, cb?: unknown) => {
      try {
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
        socket.emit('error:toast', { message });
        safeAck(cb, { ok: false, error: message });
      }
    });

    socket.on('room:join', (rawPayload?: unknown, cb?: unknown) => {
      try {
        const payload = asRecord(rawPayload);
        handleLeave(socket);
        const { room, player } = roomManager.joinRoom({
          roomCode:
            asOptionalString(payload.roomCode) ??
            asOptionalString(payload.code) ??
            '',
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
        socket.emit('error:toast', { message });
        safeAck(cb, { ok: false, error: message });
      }
    });

    socket.on('room:list_public', (rawPayload?: unknown, maybeCb?: unknown) => {
      const cb = typeof rawPayload === 'function' ? rawPayload : maybeCb;
      try {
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
          socket.emit('error:toast', { message });
          safeAck(cb, { ok: false, error: message });
        }
      }
    );

    socket.on('room:rejoin', (rawPayload?: unknown, cb?: unknown) => {
      try {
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
        const { room, player, prevRoomResult } = roomManager.rejoinRoom({
          roomCode: asOptionalString(payload.roomCode) ?? '',
          playerId: asOptionalString(payload.playerId) ?? '',
          sessionToken: asOptionalString(payload.sessionToken) ?? '',
          socketId: socket.id,
        });

        if (prevRoomResult && prevRoomResult.roomCode) {
          socket.leave(prevRoomResult.roomCode);
          if (prevRoomResult.roomDeleted || !prevRoomResult.room) {
            gameEngine.disposeRoomByCode(prevRoomResult.roomCode);
          } else {
            emitRoomState(prevRoomResult.room);
            io.to(prevRoomResult.room.roomCode).emit('webrtc:voice_peers', {
              peerIds: Array.from(prevRoomResult.room.voicePeerIds),
            });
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
          peerIds: Array.from(room.voicePeerIds),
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
        socket.emit('error:toast', { message });
        safeAck(cb, { ok: false, error: message });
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
          socket.emit('error:toast', { message });
          safeAck(cb, { ok: false, error: message });
        }
      }
    );

    socket.on(
      'room:set_aura_state',
      (rawPayload?: unknown, cb?: unknown) => {
        try {
          const payload = asRecord(rawPayload);
          const { room, player } = requireRoomAndPlayer(socket.id);
          roomManager.updateAuraState(room.roomCode, player.id, {
            auraPose: payload.auraPose,
            auraEmote: payload.auraEmote,
            characterForm: payload.characterForm,
          });
          emitRoomState(room);
          safeAck(cb, { ok: true });
        } catch (err) {
          const message =
            err instanceof Error
              ? err.message
              : 'Không thể cập nhật tư thế / emote.';
          socket.emit('error:toast', { message });
          safeAck(cb, { ok: false, error: message });
        }
      }
    );

    socket.on('room:update_settings', (rawPayload?: unknown, cb?: unknown) => {
      try {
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
        socket.emit('error:toast', { message });
        safeAck(cb, { ok: false, error: message });
      }
    });

    socket.on('room:apply_preset', (rawPayload?: unknown, cb?: unknown) => {
      try {
        const payload = asRecord(rawPayload);
        const { room, player } = requireRoomAndPlayer(socket.id);
        const presetId = asOptionalString(payload.presetId) as
          | PresetId
          | undefined;
        if (!presetId) throw new Error('Thiếu mã preset.');
        roomManager.applyPreset(room.roomCode, player.id, presetId);
        emitRoomState(room);
        safeAck(cb, { ok: true });
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Không thể áp dụng preset.';
        socket.emit('error:toast', { message });
        safeAck(cb, { ok: false, error: message });
      }
    });

    socket.on('room:reroll_roles', (rawPayload?: unknown, maybeCb?: unknown) => {
      const cb = typeof rawPayload === 'function' ? rawPayload : maybeCb;
      try {
        const { room, player } = requireRoomAndPlayer(socket.id);
        roomManager.rerollRoles(room.roomCode, player.id);
        emitRoomState(room);
        safeAck(cb, { ok: true });
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Không thể đổi bộ bài.';
        socket.emit('error:toast', { message });
        safeAck(cb, { ok: false, error: message });
      }
    });

    socket.on(
      'room:autofill_roles',
      (rawPayload?: unknown, maybeCb?: unknown) => {
        const cb = typeof rawPayload === 'function' ? rawPayload : maybeCb;
        try {
          const { room, player } = requireRoomAndPlayer(socket.id);
          roomManager.autoFillHybrid(room.roomCode, player.id);
          emitRoomState(room);
          safeAck(cb, { ok: true });
        } catch (err) {
          const message =
            err instanceof Error
              ? err.message
              : 'Không thể tự động điền và cân bằng.';
          socket.emit('error:toast', { message });
          safeAck(cb, { ok: false, error: message });
        }
      }
    );

    socket.on('room:import_config', (rawPayload?: unknown, cb?: unknown) => {
      try {
        const payload = asRecord(rawPayload);
        const { room, player } = requireRoomAndPlayer(socket.id);
        roomManager.importConfig(
          room.roomCode,
          player.id,
          asOptionalString(payload.raw) ?? ''
        );
        emitRoomState(room);
        safeAck(cb, { ok: true });
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Cấu hình nhập không hợp lệ.';
        socket.emit('error:toast', { message });
        safeAck(cb, { ok: false, error: message });
      }
    });

    socket.on('room:add_bot', (rawPayload?: unknown, maybeCb?: unknown) => {
      const cb = typeof rawPayload === 'function' ? rawPayload : maybeCb;
      try {
        const { room, player } = requireRoomAndPlayer(socket.id);
        roomManager.addBot(room.roomCode, player.id);
        emitRoomState(room);
        if (room.isPublic) {
          emitPublicRoomList();
        }
        safeAck(cb, { ok: true });
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Không thể thêm Bot.';
        socket.emit('error:toast', { message });
        safeAck(cb, { ok: false, error: message });
      }
    });

    socket.on('room:remove_bot', (rawPayload?: unknown, cb?: unknown) => {
      try {
        const payload = asRecord(rawPayload);
        const { room, player } = requireRoomAndPlayer(socket.id);
        roomManager.removeBot(
          room.roomCode,
          player.id,
          asOptionalString(payload.botId) ?? ''
        );
        emitRoomState(room);
        if (room.isPublic) {
          emitPublicRoomList();
        }
        safeAck(cb, { ok: true });
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Không thể xóa Bot.';
        socket.emit('error:toast', { message });
        safeAck(cb, { ok: false, error: message });
      }
    });

    socket.on('game:start', (rawPayload?: unknown, maybeCb?: unknown) => {
      const cb = typeof rawPayload === 'function' ? rawPayload : maybeCb;
      try {
        const { room, player } = requireRoomAndPlayer(socket.id);
        const wasPublicLobby = room.isPublic && room.phase === 'LOBBY';
        gameEngine.startGame(room, player.id);
        if (wasPublicLobby) {
          emitPublicRoomList();
        }
        safeAck(cb, { ok: true });
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Không thể bắt đầu trận đấu.';
        socket.emit('error:toast', { message });
        safeAck(cb, { ok: false, error: message });
      }
    });

    socket.on('game:play_again', (rawPayload?: unknown, maybeCb?: unknown) => {
      const cb = typeof rawPayload === 'function' ? rawPayload : maybeCb;
      try {
        const { room, player } = requireRoomAndPlayer(socket.id);
        gameEngine.playAgain(room, player.id);
        if (room.isPublic && room.phase === 'LOBBY') {
          emitPublicRoomList();
        }
        safeAck(cb, { ok: true });
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Không thể chơi lại.';
        socket.emit('error:toast', { message });
        safeAck(cb, { ok: false, error: message });
      }
    });

    socket.on('night:cupid_link', (rawPayload?: unknown, cb?: unknown) => {
      try {
        const payload = asRecord(rawPayload);
        const { room, player } = requireRoomAndPlayer(socket.id);
        gameEngine.handleCupidLink(
          room,
          player.id,
          asStringArray(payload.targetIds)
        );
        safeAck(cb, { ok: true });
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Hành động Cupid không hợp lệ.';
        socket.emit('error:toast', { message });
        safeAck(cb, { ok: false, error: message });
      }
    });

    socket.on(
      'night:bodyguard_protect',
      (rawPayload?: unknown, cb?: unknown) => {
        try {
          const payload = asRecord(rawPayload);
          const { room, player } = requireRoomAndPlayer(socket.id);
          gameEngine.handleBodyguardProtect(
            room,
            player.id,
            asOptionalString(payload.targetId) ?? ''
          );
          safeAck(cb, { ok: true });
        } catch (err) {
          const message =
            err instanceof Error
              ? err.message
              : 'Hành động Bảo Vệ không hợp lệ.';
          socket.emit('error:toast', { message });
          safeAck(cb, { ok: false, error: message });
        }
      }
    );

    socket.on('night:silencer_mute', (rawPayload?: unknown, cb?: unknown) => {
      try {
        const payload = asRecord(rawPayload);
        const { room, player } = requireRoomAndPlayer(socket.id);
        gameEngine.handleSilencerMute(
          room,
          player.id,
          asOptionalString(payload.targetId) ?? ''
        );
        safeAck(cb, { ok: true });
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Hành động Pháp Sư Câm không hợp lệ.';
        socket.emit('error:toast', { message });
        safeAck(cb, { ok: false, error: message });
      }
    });

    socket.on('night:werewolf_vote', (rawPayload?: unknown, cb?: unknown) => {
      try {
        const payload = asRecord(rawPayload);
        const { room, player } = requireRoomAndPlayer(socket.id);
        const targetIds = asStringArray(payload.targetIds);
        const targetArg =
          targetIds.length > 0
            ? targetIds
            : asOptionalString(payload.targetId) ?? '';
        gameEngine.handleWerewolfVote(room, player.id, targetArg);
        safeAck(cb, { ok: true });
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Lựa chọn của Ma Sói không hợp lệ.';
        socket.emit('error:toast', { message });
        safeAck(cb, { ok: false, error: message });
      }
    });

    socket.on(
      'night:wolf_seer_inspect',
      (rawPayload?: unknown, cb?: unknown) => {
        try {
          const payload = asRecord(rawPayload);
          const { room, player } = requireRoomAndPlayer(socket.id);
          gameEngine.handleWolfSeerInspect(
            room,
            player.id,
            asOptionalString(payload.targetId) ?? ''
          );
          safeAck(cb, { ok: true });
        } catch (err) {
          const message =
            err instanceof Error
              ? err.message
              : 'Hành động Sói Tiên Tri không hợp lệ.';
          socket.emit('error:toast', { message });
          safeAck(cb, { ok: false, error: message });
        }
      }
    );

    socket.on('night:alpha_curse', (rawPayload?: unknown, cb?: unknown) => {
      try {
        const payload = asRecord(rawPayload);
        const { room, player } = requireRoomAndPlayer(socket.id);
        gameEngine.handleAlphaWolfCurse(
          room,
          player.id,
          Boolean(payload.curse),
          asOptionalString(payload.targetId) ?? null
        );
        safeAck(cb, { ok: true });
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Hành động Sói Nguyền không hợp lệ.';
        socket.emit('error:toast', { message });
        safeAck(cb, { ok: false, error: message });
      }
    });

    socket.on('night:white_wolf_bite', (rawPayload?: unknown, cb?: unknown) => {
      try {
        const payload = asRecord(rawPayload);
        const { room, player } = requireRoomAndPlayer(socket.id);
        gameEngine.handleWhiteWolfBite(
          room,
          player.id,
          asOptionalString(payload.targetId) ?? null
        );
        safeAck(cb, { ok: true });
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Hành động Sói Trắng không hợp lệ.';
        socket.emit('error:toast', { message });
        safeAck(cb, { ok: false, error: message });
      }
    });

    socket.on('night:witch_action', (rawPayload?: unknown, cb?: unknown) => {
      try {
        const payload = asRecord(rawPayload);
        const { room, player } = requireRoomAndPlayer(socket.id);
        gameEngine.handleWitchAction(room, player.id, {
          save: Boolean(payload.save),
          saveTargetId: asOptionalString(payload.saveTargetId) ?? null,
          poisonTargetId: asOptionalString(payload.poisonTargetId) ?? null,
        });
        safeAck(cb, { ok: true });
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Hành động Phù Thủy không hợp lệ.';
        socket.emit('error:toast', { message });
        safeAck(cb, { ok: false, error: message });
      }
    });

    socket.on(
      'night:serial_killer_kill',
      (rawPayload?: unknown, cb?: unknown) => {
        try {
          const payload = asRecord(rawPayload);
          const { room, player } = requireRoomAndPlayer(socket.id);
          gameEngine.handleSerialKillerKill(
            room,
            player.id,
            asOptionalString(payload.targetId) ?? ''
          );
          safeAck(cb, { ok: true });
        } catch (err) {
          const message =
            err instanceof Error
              ? err.message
              : 'Hành động Sát Nhân không hợp lệ.';
          socket.emit('error:toast', { message });
          safeAck(cb, { ok: false, error: message });
        }
      }
    );

    socket.on(
      'night:arsonist_action',
      (rawPayload?: unknown, cb?: unknown) => {
        try {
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
          safeAck(cb, { ok: true });
        } catch (err) {
          const message =
            err instanceof Error
              ? err.message
              : 'Hành động Kẻ Phóng Hỏa không hợp lệ.';
          socket.emit('error:toast', { message });
          safeAck(cb, { ok: false, error: message });
        }
      }
    );

    socket.on('night:piper_charm', (rawPayload?: unknown, cb?: unknown) => {
      try {
        const payload = asRecord(rawPayload);
        const { room, player } = requireRoomAndPlayer(socket.id);
        gameEngine.handlePiperCharm(
          room,
          player.id,
          asStringArray(payload.targetIds)
        );
        safeAck(cb, { ok: true });
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Hành động Người Thổi Sáo không hợp lệ.';
        socket.emit('error:toast', { message });
        safeAck(cb, { ok: false, error: message });
      }
    });

    socket.on('night:medium_inspect', (rawPayload?: unknown, cb?: unknown) => {
      try {
        const payload = asRecord(rawPayload);
        const { room, player } = requireRoomAndPlayer(socket.id);
        gameEngine.handleMediumInspect(
          room,
          player.id,
          asOptionalString(payload.targetId) ?? ''
        );
        safeAck(cb, { ok: true });
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Hành động Cô Đồng không hợp lệ.';
        socket.emit('error:toast', { message });
        safeAck(cb, { ok: false, error: message });
      }
    });

    socket.on('night:seer_inspect', (rawPayload?: unknown, cb?: unknown) => {
      try {
        const payload = asRecord(rawPayload);
        const { room, player } = requireRoomAndPlayer(socket.id);
        gameEngine.handleSeerInspect(
          room,
          player.id,
          asOptionalString(payload.targetId) ?? ''
        );
        safeAck(cb, { ok: true });
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Hành động Tiên Tri không hợp lệ.';
        socket.emit('error:toast', { message });
        safeAck(cb, { ok: false, error: message });
      }
    });

    socket.on(
      'night:detective_inspect',
      (rawPayload?: unknown, cb?: unknown) => {
        try {
          const payload = asRecord(rawPayload);
          const { room, player } = requireRoomAndPlayer(socket.id);
          gameEngine.handleDetectiveInspect(
            room,
            player.id,
            asStringArray(payload.targetIds)
          );
          safeAck(cb, { ok: true });
        } catch (err) {
          const message =
            err instanceof Error
              ? err.message
              : 'Hành động Thám Tử không hợp lệ.';
          socket.emit('error:toast', { message });
          safeAck(cb, { ok: false, error: message });
        }
      }
    );

    socket.on('action:hunter_shot', (rawPayload?: unknown, cb?: unknown) => {
      try {
        const payload = asRecord(rawPayload);
        const { room, player } = requireRoomAndPlayer(socket.id);
        gameEngine.handleHunterShot(
          room,
          player.id,
          asOptionalString(payload.targetId) ?? null
        );
        safeAck(cb, { ok: true });
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Phát bắn của Thợ Săn không hợp lệ.';
        socket.emit('error:toast', { message });
        safeAck(cb, { ok: false, error: message });
      }
    });

    socket.on('day:mayor_reveal', (rawPayload?: unknown, maybeCb?: unknown) => {
      const cb = typeof rawPayload === 'function' ? rawPayload : maybeCb;
      try {
        const { room, player } = requireRoomAndPlayer(socket.id);
        gameEngine.handleMayorReveal(room, player.id);
        safeAck(cb, { ok: true });
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Không thể công khai thân phận Thị Trưởng.';
        socket.emit('error:toast', { message });
        safeAck(cb, { ok: false, error: message });
      }
    });

    socket.on(
      'day:skip_discussion',
      (rawPayload?: unknown, maybeCb?: unknown) => {
        const cb = typeof rawPayload === 'function' ? rawPayload : maybeCb;
        try {
          const { room, player } = requireRoomAndPlayer(socket.id);
          gameEngine.skipDiscussion(room, player.id);
          safeAck(cb, { ok: true });
        } catch (err) {
          const message =
            err instanceof Error
              ? err.message
              : 'Không thể bỏ qua thảo luận.';
          socket.emit('error:toast', { message });
          safeAck(cb, { ok: false, error: message });
        }
      }
    );

    socket.on('day:vote', (rawPayload?: unknown, cb?: unknown) => {
      try {
        const payload = asRecord(rawPayload);
        const { room, player } = requireRoomAndPlayer(socket.id);
        gameEngine.handleDayVote(
          room,
          player.id,
          asOptionalString(payload.targetId) ?? 'SKIP'
        );
        safeAck(cb, { ok: true });
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Phiếu bầu không hợp lệ.';
        socket.emit('error:toast', { message });
        safeAck(cb, { ok: false, error: message });
      }
    });

    socket.on('chat:send', (rawPayload?: unknown) => {
      try {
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
              room.phase === 'ROLE_REVEAL'
            ) {
              socket.emit('error:toast', {
                message: 'Không thể chat công khai vào lúc này.',
              });
              return;
            }
          }
          io.to(room.roomCode).emit('chat:message', msg);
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
          if (player.isAlive || isLobbyOrGameOver) {
            socket.emit('error:toast', {
              message:
                'Chỉ hồn ma mới có thể chat ở Kênh Hồn Ma trong khi trận đấu diễn ra.',
            });
            return;
          }
          for (const p of room.players) {
            if (!p.isAlive && p.socketId) {
              io.to(p.socketId).emit('chat:message', msg);
            }
          }
        }

        room.chatHistory.push(msg);
        if (room.chatHistory.length > 150) {
          room.chatHistory.splice(0, room.chatHistory.length - 150);
        }
      } catch {
        // Ignore malformed chat payload
      }
    });

    socket.on('webrtc:join_voice', (rawPayload?: unknown, maybeCb?: unknown) => {
      const cb = typeof rawPayload === 'function' ? rawPayload : maybeCb;
      try {
        const { room, player } = requireRoomAndPlayer(socket.id);
        room.voicePeerIds.add(player.id);
        const peerIds = Array.from(room.voicePeerIds);
        io.to(room.roomCode).emit('webrtc:voice_peers', { peerIds });
        emitRoomState(room);
        safeAck(cb, { ok: true, peerIds });
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Không thể tham gia kênh thoại.';
        socket.emit('error:toast', { message });
        safeAck(cb, { ok: false, error: message });
      }
    });

    socket.on(
      'webrtc:leave_voice',
      (rawPayload?: unknown, maybeCb?: unknown) => {
        const cb = typeof rawPayload === 'function' ? rawPayload : maybeCb;
        try {
          const { room, player } = requireRoomAndPlayer(socket.id);
          room.voicePeerIds.delete(player.id);
          const peerIds = Array.from(room.voicePeerIds);
          io.to(room.roomCode).emit('webrtc:voice_peers', { peerIds });
          emitRoomState(room);
          safeAck(cb, { ok: true, peerIds });
        } catch (err) {
          const message =
            err instanceof Error ? err.message : 'Không thể rời kênh thoại.';
          safeAck(cb, { ok: false, error: message });
        }
      }
    );

    socket.on('webrtc:signal', (rawPayload?: unknown) => {
      try {
        if (!rawPayload || typeof rawPayload !== 'object' || Array.isArray(rawPayload)) {
          return;
        }
        const payload = rawPayload as Record<string, unknown>;
        if (
          typeof payload.toPlayerId !== 'string' ||
          !payload.toPlayerId ||
          typeof payload.type !== 'string' ||
          !payload.type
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
        const payload = asRecord(rawPayload);
        const room = roomManager.getRoomBySocket(socket.id);
        if (!room) return;

        const sender = findPlayer(room, socket.id);
        if (!sender) return;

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
    });
  });
}
