import { afterEach, describe, expect, it } from 'vitest';
import express, { type Request } from 'express';
import { createServer, type Server as HttpServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { Server as SocketIOServer } from 'socket.io';
import { RoomManager } from '../roomManager.js';
import { GameEngine } from '../gameEngine.js';
import {
  DEBUG_ADMIN_SECRET,
  isHttpDebugAuthorized,
  isLoopbackRequest,
  registerDebugRoutes,
} from '../debugHandlers.js';
import type { ReviveEffectKind, ReviveEffectPayload } from '../types.js';

function makeMockRequest(opts: {
  remoteAddress?: string;
  ip?: string;
  headers?: Record<string, string>;
}): Request {
  const lowerHeaders: Record<string, string> = {};
  for (const [k, v] of Object.entries(opts.headers ?? {})) {
    lowerHeaders[k.toLowerCase()] = v;
  }
  return {
    socket: { remoteAddress: opts.remoteAddress ?? '127.0.0.1' },
    ip: opts.ip ?? opts.remoteAddress ?? '127.0.0.1',
    get(name: string) {
      return lowerHeaders[name.toLowerCase()];
    },
  } as unknown as Request;
}

function createTestHarness() {
  const roomManager = new RoomManager();
  const emittedRevives: ReviveEffectPayload[] = [];
  const systemMessages: string[] = [];

  const gameEngine = new GameEngine({
    roomManager,
    fastTestMode: true,
    onRoomState: () => {},
    onPrivateState: () => {},
    onSeerResult: () => {},
    onWolfSeerResult: () => {},
    onMediumResult: () => {},
    onDetectiveResult: () => {},
    onHunterShotEffect: () => {},
    onReviveEffect: (_room, payload) => {
      emittedRevives.push(payload);
    },
    onSystemMessage: (_room, text) => {
      systemMessages.push(text);
    },
  });

  return { roomManager, gameEngine, emittedRevives, systemMessages };
}

function createLobbyWithPlayers(roomManager: RoomManager, count = 6) {
  const { room, player: host } = roomManager.createRoom({
    playerName: 'Host',
    socketId: 'sock-host',
  });
  const players = [host];
  for (let i = 1; i < count; i++) {
    const joined = roomManager.joinRoom({
      roomCode: room.roomCode,
      playerName: `Player${i}`,
      socketId: `sock-${i}`,
    });
    players.push(joined.player);
  }
  return { room, host, players };
}

describe('Debug Console Auth & Security', () => {
  let httpServer: HttpServer | null = null;

  afterEach(async () => {
    if (httpServer) {
      await new Promise<void>((resolve) => httpServer!.close(() => resolve()));
      httpServer = null;
    }
  });

  it('enforces strict loopback and timing-safe PIN authorization', () => {
    // Remote IP without PIN -> rejected
    expect(
      isHttpDebugAuthorized(makeMockRequest({ remoteAddress: '192.168.1.42' }))
    ).toBe(false);

    // Remote IP with wrong PIN -> rejected
    expect(
      isHttpDebugAuthorized(
        makeMockRequest({
          remoteAddress: '192.168.1.42',
          headers: { 'x-debug-secret': 'WRONG-PIN' },
        })
      )
    ).toBe(false);

    // Remote IP with valid PIN -> allowed
    expect(
      isHttpDebugAuthorized(
        makeMockRequest({
          remoteAddress: '192.168.1.42',
          headers: { 'x-debug-secret': DEBUG_ADMIN_SECRET },
        })
      )
    ).toBe(true);

    // Pure loopback without X-Forwarded-For -> auto-trusted
    expect(
      isLoopbackRequest(makeMockRequest({ remoteAddress: '127.0.0.1' }))
    ).toBe(true);
    expect(
      isHttpDebugAuthorized(makeMockRequest({ remoteAddress: '127.0.0.1' }))
    ).toBe(true);

    // Loopback with spoofed X-Forwarded-For and no PIN -> rejected
    expect(
      isLoopbackRequest(
        makeMockRequest({
          remoteAddress: '127.0.0.1',
          headers: { 'x-forwarded-for': '203.0.113.9' },
        })
      )
    ).toBe(false);
    expect(
      isHttpDebugAuthorized(
        makeMockRequest({
          remoteAddress: '127.0.0.1',
          headers: { 'x-forwarded-for': '203.0.113.9' },
        })
      )
    ).toBe(false);

    // Loopback with X-Forwarded-For + valid PIN -> allowed
    expect(
      isHttpDebugAuthorized(
        makeMockRequest({
          remoteAddress: '127.0.0.1',
          headers: {
            'x-forwarded-for': '203.0.113.9',
            'x-debug-secret': DEBUG_ADMIN_SECRET,
          },
        })
      )
    ).toBe(true);
  });

  it('HTTP routes return 403 for unauthenticated forwarded requests and 200 for valid PIN / loopback', async () => {
    const { roomManager, gameEngine } = createTestHarness();
    const app = express();
    app.set('trust proxy', 1);
    app.use(express.json());
    const fakeIo = { to: () => ({ emit: () => {} }) } as unknown as SocketIOServer;
    registerDebugRoutes(app, fakeIo, roomManager, gameEngine);

    httpServer = createServer(app);
    await new Promise<void>((resolve) => httpServer!.listen(0, '127.0.0.1', resolve));
    const port = (httpServer.address() as AddressInfo).port;
    const base = `http://127.0.0.1:${port}`;

    // 1. Loopback auth-check -> authorized: true
    const localAuth = await fetch(`${base}/api/debug/auth-check`).then((r) => r.json());
    expect(localAuth).toMatchObject({ ok: true, authorized: true, isLocalhost: true });

    // 2. Forwarded (simulated remote) auth-check without PIN -> authorized: false
    const remoteAuth = await fetch(`${base}/api/debug/auth-check`, {
      headers: { 'x-forwarded-for': '203.0.113.9' },
    }).then((r) => r.json());
    expect(remoteAuth).toMatchObject({ ok: true, authorized: false, isLocalhost: false });

    // 3. Forwarded /api/debug/rooms without PIN -> 403
    const noPinRes = await fetch(`${base}/api/debug/rooms`, {
      headers: { 'x-forwarded-for': '203.0.113.9' },
    });
    expect(noPinRes.status).toBe(403);

    // 4. Forwarded /api/debug/rooms with wrong PIN -> 403
    const wrongPinRes = await fetch(`${base}/api/debug/rooms`, {
      headers: {
        'x-forwarded-for': '203.0.113.9',
        'x-debug-secret': 'NOPE',
      },
    });
    expect(wrongPinRes.status).toBe(403);

    // 5. Forwarded /api/debug/rooms with valid PIN -> 200
    const validPinRes = await fetch(`${base}/api/debug/rooms`, {
      headers: {
        'x-forwarded-for': '203.0.113.9',
        'x-debug-secret': DEBUG_ADMIN_SECRET,
      },
    });
    expect(validPinRes.status).toBe(200);
    const validBody = await validPinRes.json();
    expect(validBody.ok).toBe(true);
    expect(Array.isArray(validBody.rooms)).toBe(true);
  });
});

describe('Debug Console Engine God-Mode Controls', () => {
  it('debugRevivePlayer revives dead players, restores Elder lives, and emits all 4 item effects + random', () => {
    const { roomManager, gameEngine, emittedRevives } = createTestHarness();
    const { room, host, players } = createLobbyWithPlayers(roomManager, 6);
    gameEngine.startGame(room, host.id);

    const target = players[1];
    target.role = 'ELDER';
    target.elderLives = 0;
    target.isAlive = false;

    const explicitEffects: ReviveEffectKind[] = [
      'monster_reborn',
      'totem_of_undying',
      'subaru_rbd',
      'uno_reverse',
    ];

    for (const eff of explicitEffects) {
      target.isAlive = false;
      target.elderLives = 0;
      const res = gameEngine.debugRevivePlayer(room.roomCode, target.id, eff);
      expect(res.ok).toBe(true);
      expect(res.effect).toBe(eff);
      expect(target.isAlive).toBe(true);
      expect(target.elderLives).toBe(2);
    }

    expect(emittedRevives.map((e) => e.effect)).toEqual(explicitEffects);

    // Random choice picks one of the 4 valid effects
    target.isAlive = false;
    const randRes = gameEngine.debugRevivePlayer(room.roomCode, target.id, 'random');
    expect(explicitEffects).toContain(randRes.effect);
    expect(target.isAlive).toBe(true);

    gameEngine.clearRoomTimers(room);
  });

  it('debugSetPlayerRole pins roles in LOBBY and swaps roles + flags mid-game', () => {
    const { roomManager, gameEngine } = createTestHarness();
    const { room, host, players } = createLobbyWithPlayers(roomManager, 6);

    // Pin in LOBBY
    gameEngine.debugSetPlayerRole(room.roomCode, players[0].id, 'SEER');
    gameEngine.debugSetPlayerRole(room.roomCode, players[1].id, 'WITCH');
    gameEngine.startGame(room, host.id);

    expect(players[0].role).toBe('SEER');
    expect(players[1].role).toBe('WITCH');

    // Swap mid-game with turnedWerewolf and refillWitchPotions
    players[1].witchPotions = { hasHeal: false, hasPoison: false };
    gameEngine.debugSetPlayerRole(room.roomCode, players[1].id, 'WITCH', {
      refillWitchPotions: true,
    });
    expect(players[1].witchPotions).toEqual({ hasHeal: true, hasPoison: true });

    gameEngine.debugSetPlayerRole(room.roomCode, players[2].id, 'CURSED', {
      turnedWerewolf: true,
    });
    expect(players[2].role).toBe('CURSED');
    expect(players[2].turnedWerewolf).toBe(true);

    gameEngine.clearRoomTimers(room);
  });

  it('debugSetSpeed, debugSkipPhase, debugKillPlayer, debugSetLovers, debugToggleSilence, and debugForceWin work cleanly', () => {
    const { roomManager, gameEngine } = createTestHarness();
    const { room, host, players } = createLobbyWithPlayers(roomManager, 6);
    gameEngine.startGame(room, host.id);

    // Speed clamping [1, 10]
    expect(gameEngine.debugSetSpeed(room.roomCode, 99).speedMultiplier).toBe(10);
    expect(gameEngine.debugSetSpeed(room.roomCode, 0.2).speedMultiplier).toBe(1);
    expect(gameEngine.debugSetSpeed(room.roomCode, 5).speedMultiplier).toBe(5);

    // Skip phase advances from ROLE_REVEAL
    const beforePhase = room.phase;
    expect(beforePhase).toBe('ROLE_REVEAL');
    gameEngine.debugSkipPhase(room.roomCode);
    expect(room.phase).not.toBe('ROLE_REVEAL');

    // Instant kill
    gameEngine.debugKillPlayer(room.roomCode, players[3].id, false);
    expect(players[3].isAlive).toBe(false);

    // Lovers link & unlink
    gameEngine.debugSetLovers(room.roomCode, players[0].id, players[1].id);
    expect(room.lovers).toEqual([players[0].id, players[1].id]);
    gameEngine.debugSetLovers(room.roomCode, null, null);
    expect(room.lovers).toBeNull();

    // Silence toggle
    gameEngine.debugToggleSilence(room.roomCode, players[2].id);
    expect(room.silencedPlayerId).toBe(players[2].id);
    gameEngine.debugToggleSilence(room.roomCode, players[2].id);
    expect(room.silencedPlayerId).toBeNull();

    // Force win
    gameEngine.debugForceWin(room.roomCode, 'WEREWOLF');
    expect(room.phase).toBe('GAME_OVER');
    expect(room.winner?.faction).toBe('WEREWOLF');

    gameEngine.clearRoomTimers(room);
  });
});
