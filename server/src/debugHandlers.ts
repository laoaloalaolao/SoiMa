import type { Express, Request, Response } from 'express';
import { timingSafeEqual } from 'node:crypto';
import type { Server } from 'socket.io';
import type { GameEngine } from './gameEngine.js';
import type { RoomManager } from './roomManager.js';
import type {
  AuraEmoteId,
  AuraPoseId,
  GameEventId,
  ReviveEffectKind,
  RoleId,
  WinnerFaction,
} from './types.js';

export const DEBUG_ADMIN_SECRET = (
  process.env.DEBUG_ADMIN_SECRET || 'lao'
).trim();

function timingSafeSecretEqual(provided: string, expected: string): boolean {
  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

function isLoopbackAddress(addr: string | undefined): boolean {
  if (!addr) return false;
  return addr === '127.0.0.1' || addr === '::1' || addr === '::ffff:127.0.0.1';
}

export function isLoopbackRequest(req: Request): boolean {
  const hasForwarded = Boolean(req.get('x-forwarded-for'));
  if (hasForwarded) return false;
  const remote = req.socket?.remoteAddress || '';
  const clientIp = req.ip || '';
  return isLoopbackAddress(remote) && isLoopbackAddress(clientIp);
}

export function isHttpDebugAuthorized(req: Request): boolean {
  const authHeader = req.get('authorization') || '';
  const bearer = authHeader.toLowerCase().startsWith('bearer ')
    ? authHeader.slice(7).trim()
    : '';
  const headerSecret = (req.get('x-debug-secret') || '').trim();
  const provided = bearer || headerSecret;

  if (provided && timingSafeSecretEqual(provided, DEBUG_ADMIN_SECRET)) {
    return true;
  }

  // Auto-trust strict localhost (host machine without reverse proxy forwarding)
  if (!provided && isLoopbackRequest(req)) {
    return true;
  }

  return false;
}

function requireDebugAuth(req: Request, res: Response): boolean {
  if (!isHttpDebugAuthorized(req)) {
    res.status(403).json({
      ok: false,
      error: 'Không có quyền truy cập Debug Console (sai mã PIN hoặc không phải localhost).',
    });
    return false;
  }
  return true;
}

export function registerDebugRoutes(
  app: Express,
  io: Server,
  roomManager: RoomManager,
  gameEngine: GameEngine
): void {
  if (!process.env.VITEST) {
    console.log(
      `[Debug Console] /debug active (localhost auto-trusted; remote PIN: ${DEBUG_ADMIN_SECRET})`
    );
  }

  app.get('/api/debug/auth-check', (req, res) => {
    res.status(200).json({
      ok: true,
      authorized: isHttpDebugAuthorized(req),
      isLocalhost: isLoopbackRequest(req),
    });
  });

  app.get('/api/debug/rooms', (req, res) => {
    if (!requireDebugAuth(req, res)) return;
    const rooms = roomManager.getAllRooms().map((r) => ({
      roomCode: r.roomCode,
      roomName: r.roomName,
      phase: r.phase,
      dayNumber: r.dayNumber,
      playerCount: r.players.length,
      livingCount: r.players.filter((p) => p.isAlive).length,
      humanCount: r.players.filter((p) => !p.isBot).length,
      speedMultiplier: r.debugSpeedMultiplier ?? 1,
    }));
    res.status(200).json({ ok: true, rooms });
  });

  app.get('/api/debug/rooms/:roomCode', (req, res) => {
    if (!requireDebugAuth(req, res)) return;
    try {
      const snapshot = gameEngine.debugGetRoomSnapshot(req.params.roomCode);
      res.status(200).json({ ok: true, room: snapshot });
    } catch (err) {
      res.status(404).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Không tìm thấy phòng.',
      });
    }
  });

  app.post('/api/debug/rooms/:roomCode/revive', (req, res) => {
    if (!requireDebugAuth(req, res)) return;
    try {
      const targetPlayerId = String(req.body?.targetPlayerId || '');
      const effect = (req.body?.effect || 'random') as 'random' | ReviveEffectKind;
      const silentChat = Boolean(req.body?.silentChat);
      const result = gameEngine.debugRevivePlayer(
        req.params.roomCode,
        targetPlayerId,
        effect,
        silentChat
      );
      res.status(200).json(result);
    } catch (err) {
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Không thể hồi sinh.',
      });
    }
  });

  app.post('/api/debug/rooms/:roomCode/kill', (req, res) => {
    if (!requireDebugAuth(req, res)) return;
    try {
      const targetPlayerId = String(req.body?.targetPlayerId || '');
      const triggerHooks = Boolean(req.body?.triggerHooks);
      const result = gameEngine.debugKillPlayer(
        req.params.roomCode,
        targetPlayerId,
        triggerHooks
      );
      res.status(200).json(result);
    } catch (err) {
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Không thể kết liễu.',
      });
    }
  });

  app.post('/api/debug/rooms/:roomCode/set-role', (req, res) => {
    if (!requireDebugAuth(req, res)) return;
    try {
      const targetPlayerId = String(req.body?.targetPlayerId || '');
      const role = String(req.body?.role || '') as RoleId;
      const result = gameEngine.debugSetPlayerRole(
        req.params.roomCode,
        targetPlayerId,
        role,
        {
          turnedWerewolf:
            typeof req.body?.turnedWerewolf === 'boolean'
              ? req.body.turnedWerewolf
              : undefined,
          refillWitchPotions: Boolean(req.body?.refillWitchPotions),
        }
      );
      res.status(200).json(result);
    } catch (err) {
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Không thể đổi vai trò.',
      });
    }
  });

  app.post('/api/debug/rooms/:roomCode/set-lovers', (req, res) => {
    if (!requireDebugAuth(req, res)) return;
    try {
      const playerIdA = req.body?.playerIdA ? String(req.body.playerIdA) : null;
      const playerIdB = req.body?.playerIdB ? String(req.body.playerIdB) : null;
      const result = gameEngine.debugSetLovers(
        req.params.roomCode,
        playerIdA,
        playerIdB
      );
      res.status(200).json(result);
    } catch (err) {
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Không thể ghép cặp đôi.',
      });
    }
  });

  app.post('/api/debug/rooms/:roomCode/toggle-silence', (req, res) => {
    if (!requireDebugAuth(req, res)) return;
    try {
      const targetPlayerId = String(req.body?.targetPlayerId || '');
      const result = gameEngine.debugToggleSilence(
        req.params.roomCode,
        targetPlayerId
      );
      res.status(200).json(result);
    } catch (err) {
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Không thể đổi trạng thái câm.',
      });
    }
  });

  app.post('/api/debug/rooms/:roomCode/speed', (req, res) => {
    if (!requireDebugAuth(req, res)) return;
    try {
      const multiplier = Number(req.body?.multiplier ?? 1);
      const result = gameEngine.debugSetSpeed(req.params.roomCode, multiplier);
      res.status(200).json(result);
    } catch (err) {
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Không thể chỉnh tốc độ.',
      });
    }
  });

  app.post('/api/debug/rooms/:roomCode/skip-phase', (req, res) => {
    if (!requireDebugAuth(req, res)) return;
    try {
      const result = gameEngine.debugSkipPhase(req.params.roomCode);
      res.status(200).json(result);
    } catch (err) {
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Không thể nhảy phase.',
      });
    }
  });

  app.post('/api/debug/rooms/:roomCode/force-event', (req, res) => {
    if (!requireDebugAuth(req, res)) return;
    try {
      const eventId = req.body?.eventId
        ? (String(req.body.eventId) as GameEventId)
        : null;
      gameEngine.setForcedEvent(req.params.roomCode, eventId);
      res.status(200).json({ ok: true, forcedEvent: eventId });
    } catch (err) {
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Không thể ép sự kiện.',
      });
    }
  });

  app.post('/api/debug/rooms/:roomCode/force-emote', (req, res) => {
    if (!requireDebugAuth(req, res)) return;
    try {
      const room = roomManager.getRoom(req.params.roomCode);
      if (!room) throw new Error('Không tìm thấy phòng.');
      const targetPlayerId = String(req.body?.targetPlayerId || '');
      const player = room.players.find((p) => p.id === targetPlayerId);
      if (!player) throw new Error('Không tìm thấy người chơi.');
      if (typeof req.body?.auraEmote === 'string') {
        player.appearance.auraEmote = req.body.auraEmote as AuraEmoteId;
      }
      if (typeof req.body?.auraPose === 'string') {
        player.appearance.auraPose = req.body.auraPose as AuraPoseId;
      }
      io.to(room.roomCode).emit('room:player_aura', {
        roomCode: room.roomCode,
        playerId: player.id,
        auraPose: player.appearance.auraPose,
        auraEmote: player.appearance.auraEmote,
        characterForm: player.appearance.characterForm,
      });
      res.status(200).json({ ok: true });
    } catch (err) {
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Không thể ép emote.',
      });
    }
  });

  app.post('/api/debug/rooms/:roomCode/troll-message', (req, res) => {
    if (!requireDebugAuth(req, res)) return;
    try {
      const text = String(req.body?.text || '');
      const result = gameEngine.debugBroadcastTrollMessage(
        req.params.roomCode,
        text
      );
      res.status(200).json(result);
    } catch (err) {
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Không thể gửi thông báo.',
      });
    }
  });

  app.post('/api/debug/rooms/:roomCode/force-win', (req, res) => {
    if (!requireDebugAuth(req, res)) return;
    try {
      const faction = String(req.body?.faction || 'VILLAGER') as WinnerFaction;
      const result = gameEngine.debugForceWin(req.params.roomCode, faction);
      res.status(200).json(result);
    } catch (err) {
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Không thể ép kết thúc.',
      });
    }
  });

  app.post('/api/debug/rooms/:roomCode/play-again', (req, res) => {
    if (!requireDebugAuth(req, res)) return;
    try {
      const room = roomManager.getRoom(req.params.roomCode);
      if (!room) throw new Error('Không tìm thấy phòng.');
      if (room.phase === 'LOBBY') {
        res.status(200).json({ ok: true });
        return;
      }
      room.phase = 'GAME_OVER';
      gameEngine.playAgain(room, room.hostId);
      res.status(200).json({ ok: true });
    } catch (err) {
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Không thể reset phòng.',
      });
    }
  });
}
