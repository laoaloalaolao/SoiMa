import { describe, it, expect, afterEach, vi } from 'vitest';
import { EventEmitter } from 'node:events';
import { RoomManager } from '../roomManager.js';
import { GameEngine } from '../gameEngine.js';
import { registerSocketHandlers } from '../socketHandlers.js';
import { isWolfPackMember } from '../roles.js';

interface EmittedEvent {
  event: string;
  payload: unknown;
}

interface MockSocket {
  id: string;
  received: EmittedEvent[];
  joinedRooms: Set<string>;
  on: (event: string, fn: (...args: unknown[]) => void) => EventEmitter;
  join: (roomCode: string) => void;
  leave: (roomCode: string) => void;
  emit: (event: string, payload: unknown) => void;
  to: (roomCode: string) => { emit: (event: string, payload: unknown) => void };
  trigger: (event: string, ...args: unknown[]) => void;
}

function createMockIo() {
  const connectionListeners: Array<(socket: MockSocket) => void> = [];
  const roomSockets = new Map<string, Set<string>>();
  const socketsById = new Map<string, MockSocket>();

  function addToRoom(roomCode: string, socketId: string) {
    let members = roomSockets.get(roomCode);
    if (!members) {
      members = new Set<string>();
      roomSockets.set(roomCode, members);
    }
    members.add(socketId);
  }

  function removeFromRoom(roomCode: string, socketId: string) {
    roomSockets.get(roomCode)?.delete(socketId);
  }

  const io = {
    on(event: string, fn: (socket: MockSocket) => void) {
      if (event === 'connection') {
        connectionListeners.push(fn);
      }
    },
    to(target: string) {
      return {
        emit(event: string, payload: unknown) {
          const direct = socketsById.get(target);
          if (direct) {
            direct.received.push({ event, payload });
          } else {
            const members = roomSockets.get(target) ?? new Set<string>();
            for (const sid of members) {
              socketsById.get(sid)?.received.push({ event, payload });
            }
          }
        },
      };
    },
  };

  function connectSocket(id: string): MockSocket {
    const emitter = new EventEmitter();
    const received: EmittedEvent[] = [];
    const joinedRooms = new Set<string>();
    const socket: MockSocket = {
      id,
      received,
      joinedRooms,
      on: emitter.on.bind(emitter),
      join(roomCode: string) {
        joinedRooms.add(roomCode);
        addToRoom(roomCode, id);
      },
      leave(roomCode: string) {
        joinedRooms.delete(roomCode);
        removeFromRoom(roomCode, id);
      },
      emit(event: string, payload: unknown) {
        received.push({ event, payload });
      },
      to(roomCode: string) {
        return {
          emit(event: string, payload: unknown) {
            const members = roomSockets.get(roomCode) ?? new Set<string>();
            for (const sid of members) {
              if (sid !== id) {
                socketsById.get(sid)?.received.push({ event, payload });
              }
            }
          },
        };
      },
      trigger(event: string, ...args: unknown[]) {
        emitter.emit(event, ...args);
      },
    };
    socketsById.set(id, socket);
    for (const fn of connectionListeners) {
      fn(socket);
    }
    return socket;
  }

  return { io, connectSocket, roomSockets };
}

const activeRooms: Array<{ engine: GameEngine; roomCode: string }> = [];

afterEach(() => {
  vi.useRealTimers();
  while (activeRooms.length > 0) {
    const item = activeRooms.pop();
    if (item) {
      item.engine.disposeRoomByCode(item.roomCode);
    }
  }
});

function driveHumanHostAndBotsToGameOver(ge: GameEngine, room: ReturnType<RoomManager['createRoom']>['room'], hostId: string) {
  const host = room.players.find((p) => p.id === hostId)!;
  let steps = 0;
  while (room.phase !== 'GAME_OVER' && steps < 6000) {
    steps += 1;

    if (room.phase === 'DAY_DISCUSSION' && host.isAlive && !room.skipDiscussionVotes.has(host.id)) {
      if (room.activeEvent?.id !== 'SILENT_DAWN') {
        try {
          ge.skipDiscussion(room, host.id);
        } catch {
          // ignore
        }
      }
    } else if (room.phase === 'DAY_VOTING' && host.isAlive && !room.dayVotes.has(host.id)) {
      const target = room.players.find((p) => p.isAlive && p.id !== host.id);
      ge.handleDayVote(room, host.id, target ? target.id : 'SKIP');
    } else if (room.phase === 'HUNTER_SHOT' && room.pendingHunter?.hunterId === host.id) {
      const target = room.players.find((p) => p.isAlive && p.id !== host.id);
      ge.handleHunterShot(room, host.id, target ? target.id : null);
    } else {
      const prompt = ge.getPrivateState(room, host.id).nightPrompt;
      if (prompt && prompt.active && !prompt.submitted) {
        const livingOthers = room.players.filter((p) => p.isAlive && p.id !== host.id);
        const deadPlayers = room.players.filter((p) => !p.isAlive);
        try {
          if (room.phase === 'NIGHT_CUPID' && livingOthers.length >= 2) {
            ge.handleCupidLink(room, host.id, [livingOthers[0].id, livingOthers[1].id]);
          } else if (room.phase === 'NIGHT_BODYGUARD') {
            const cand = livingOthers.find((p) => p.id !== host.lastProtectedId) ?? livingOthers[0];
            if (cand) ge.handleBodyguardProtect(room, host.id, cand.id);
          } else if (room.phase === 'NIGHT_SILENCER') {
            const cand = livingOthers.find((p) => p.id !== host.lastSilencedId) ?? livingOthers[0];
            if (cand) ge.handleSilencerMute(room, host.id, cand.id);
          } else if (room.phase === 'NIGHT_WEREWOLF') {
            const nonWolf = livingOthers.find((p) => !isWolfPackMember(p));
            if (nonWolf) ge.handleWerewolfVote(room, host.id, nonWolf.id);
          } else if (room.phase === 'NIGHT_ALPHA_WOLF') {
            ge.handleAlphaWolfCurse(room, host.id, false, null);
          } else if (room.phase === 'NIGHT_WHITE_WOLF') {
            ge.handleWhiteWolfBite(room, host.id, livingOthers[0]?.id ?? null);
          } else if (room.phase === 'NIGHT_WITCH') {
            ge.handleWitchAction(room, host.id, { save: false });
          } else if (room.phase === 'NIGHT_SERIAL_KILLER' && livingOthers[0]) {
            ge.handleSerialKillerKill(room, host.id, livingOthers[0].id);
          } else if (room.phase === 'NIGHT_ARSONIST') {
            const undoused = livingOthers.find((p) => !room.dousedPlayerIds.includes(p.id));
            if (undoused) {
              ge.handleArsonistAction(room, host.id, { action: 'DOUSE', targetId: undoused.id });
            } else {
              ge.handleArsonistAction(room, host.id, { action: 'IGNITE' });
            }
          } else if (room.phase === 'NIGHT_PIPER') {
            const uncharmed = livingOthers.filter((p) => !room.charmedPlayerIds.includes(p.id));
            if (uncharmed.length > 0) {
              ge.handlePiperCharm(room, host.id, uncharmed.slice(0, 2).map((p) => p.id));
            }
          } else if (room.phase === 'NIGHT_MEDIUM' && deadPlayers[0]) {
            ge.handleMediumInspect(room, host.id, deadPlayers[0].id);
          } else if (room.phase === 'NIGHT_SEER' && livingOthers[0]) {
            ge.handleSeerInspect(room, host.id, livingOthers[0].id);
          } else if (room.phase === 'NIGHT_DETECTIVE' && livingOthers.length >= 2) {
            ge.handleDetectiveInspect(room, host.id, [livingOthers[0].id, livingOthers[1].id]);
          }
        } catch {
          // fallback to phase timeout
        }
      }
    }

    vi.advanceTimersByTime(500);
  }
  return steps;
}

describe('Gate 2 Challenger Regression & Stress Probes', () => {
  it('Stress & Re-entry: 20 consecutive randomized CHAOS + HIGH-event matches (playAgain + disposeRoomByCode) complete without deadlocks or deathQueues leaks', () => {
    vi.useFakeTimers();
    const rm = new RoomManager();
    const ge = new GameEngine({ roomManager: rm, fastTestMode: true });

    // Part A: 10 consecutive playAgain cycles in a 12-player CHAOS + HIGH room
    const { room: persistentRoom, player: host } = rm.createRoom({
      socketId: 'stress_host',
      playerName: 'StressHost',
    });
    activeRooms.push({ engine: ge, roomCode: persistentRoom.roomCode });
    for (let i = 0; i < 11; i += 1) {
      rm.addBot(persistentRoom.roomCode, host.id);
    }

    for (let m = 0; m < 10; m += 1) {
      rm.updateSettings(persistentRoom.roomCode, host.id, {
        setupMode: 'AUTO',
        autoStyle: 'CHAOS',
        eventFrequency: 'HIGH',
        tieVoteBehavior: m % 2 === 0 ? 'RANDOM_TIE' : 'NO_LYNCH',
        rules: {
          eventsEnabled: true,
          noFirstNightKill: m % 3 === 0,
          anonymousVoting: m % 2 === 1,
        },
      });
      ge.startGame(persistentRoom, host.id);
      driveHumanHostAndBotsToGameOver(ge, persistentRoom, host.id);
      expect(persistentRoom.phase).toBe('GAME_OVER');
      expect(persistentRoom.winner).not.toBeNull();
      ge.playAgain(persistentRoom, host.id);
      expect(persistentRoom.phase).toBe('LOBBY');
      expect(persistentRoom.timer).toBeNull();
      expect(persistentRoom.botTimers).toHaveLength(0);
    }

    ge.disposeRoomByCode(persistentRoom.roomCode);
    rm.removePlayer('stress_host');
    expect(rm.getRoomCount()).toBe(0);

    // Part B: 10 fresh rooms across player counts 5..20 with disposeRoomByCode cleanup
    const playerCounts = [5, 6, 7, 8, 9, 10, 12, 15, 18, 20];
    for (let i = 0; i < playerCounts.length; i += 1) {
      const n = playerCounts[i];
      const { room, player } = rm.createRoom({
        socketId: `fresh_h_${i}`,
        playerName: `Host${i}`,
      });
      activeRooms.push({ engine: ge, roomCode: room.roomCode });
      for (let b = 1; b < n; b += 1) {
        rm.addBot(room.roomCode, player.id);
      }
      rm.updateSettings(room.roomCode, player.id, {
        setupMode: 'AUTO',
        autoStyle: 'CHAOS',
        eventFrequency: 'HIGH',
        tieVoteBehavior: 'RANDOM_TIE',
        rules: { eventsEnabled: true },
      });
      ge.startGame(room, player.id);
      driveHumanHostAndBotsToGameOver(ge, room, player.id);
      expect(room.phase).toBe('GAME_OVER');
      expect(room.winner).not.toBeNull();
      rm.removePlayer(`fresh_h_${i}`);
      ge.disposeRoomByCode(room.roomCode);
    }

    expect(rm.getRoomCount()).toBe(0);
    const deathQueuesMap = (ge as unknown as { deathQueues: Map<string, unknown> }).deathQueues;
    expect(deathQueuesMap.size).toBe(0);
  });

  it('REGRESSION: null payloads on chat:send, webrtc:signal, webrtc:mic_state and non-function ack cb must NOT throw uncaught TypeErrors', () => {
    const { io, connectSocket } = createMockIo();
    const rm = new RoomManager();
    const ge = new GameEngine({ roomManager: rm, fastTestMode: true });
    registerSocketHandlers(io as never, rm, ge);

    const s0 = connectSocket('s0');
    let roomCode = '';
    s0.trigger('room:create', { playerName: 'Host' }, (res: { roomCode: string }) => {
      roomCode = res.roomCode;
    });
    activeRooms.push({ engine: ge, roomCode });

    expect(() => s0.trigger('chat:send', null)).not.toThrow();
    expect(() => s0.trigger('webrtc:signal', null)).not.toThrow();
    expect(() => s0.trigger('webrtc:mic_state', null)).not.toThrow();
    expect(() => s0.trigger('room:create', {}, 'not-a-function')).not.toThrow();
  });

  it('REGRESSION: room:rejoin from a socket currently in another room must leave the previous Socket.io room', () => {
    const { io, connectSocket, roomSockets } = createMockIo();
    const rm = new RoomManager();
    const ge = new GameEngine({ roomManager: rm, fastTestMode: true });
    registerSocketHandlers(io as never, rm, ge);

    const s0 = connectSocket('s0');
    const s1 = connectSocket('s1');
    const s2 = connectSocket('s2');

    let roomA = '';
    let guestId = '';
    let guestToken = '';
    s0.trigger('room:create', { playerName: 'A0' }, (res: { roomCode: string }) => {
      roomA = res.roomCode;
    });
    s1.trigger('room:join', { roomCode: roomA, playerName: 'A1' }, (res: { playerId: string; sessionToken: string }) => {
      guestId = res.playerId;
      guestToken = res.sessionToken;
    });
    activeRooms.push({ engine: ge, roomCode: roomA });
    for (let i = 0; i < 3; i += 1) rm.addBot(roomA, 's0');
    ge.startGame(rm.getRoom(roomA)!, 's0');

    // Guest connects on another room C first, then rejoins room A
    let roomC = '';
    s2.trigger('room:create', { playerName: 'C0' }, (res: { roomCode: string }) => {
      roomC = res.roomCode;
    });
    activeRooms.push({ engine: ge, roomCode: roomC });
    s1.trigger('room:join', { roomCode: roomC, playerName: 'C1' });

    // Wait: joining room C in Lobby removed s1 from room A, so create a fresh room B for s2 and rejoin room C?
    // Instead, disconnect s1 while in room A? Wait: s1.trigger('room:join', roomC) removed s1 from room A in-game (marked disconnected!).
    // So s1's player record STILL exists in room A with valid sessionToken!
    let rejoinOk = false;
    s1.trigger(
      'room:rejoin',
      { roomCode: roomA, playerId: guestId, sessionToken: guestToken },
      (res: { ok: boolean }) => {
        rejoinOk = res.ok;
      }
    );
    expect(rejoinOk).toBe(true);
    expect(roomSockets.get(roomC)?.has('s1')).toBe(false);

    s1.received.length = 0;
    s2.trigger('chat:send', { channel: 'PUBLIC', text: 'Room C private chat' });
    expect(s1.received.some((e) => e.event === 'chat:message' && (e.payload as { text?: string } | undefined)?.text === 'Room C private chat')).toBe(false);
  });
});
