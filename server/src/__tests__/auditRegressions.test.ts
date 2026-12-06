import { EventEmitter } from 'node:events';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GameEngine } from '../gameEngine.js';
import { RoomManager } from '../roomManager.js';
import { evaluateWinCondition } from '../roles.js';
import { registerSocketHandlers } from '../socketHandlers.js';
import { createEmptyRoleCounts } from '../constants.js';
import type { RoleId } from '../types.js';

interface MockSocket {
  id: string;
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

  const io = {
    on(event: string, fn: (socket: MockSocket) => void) {
      if (event === 'connection') connectionListeners.push(fn);
    },
    emit() {},
    to(target: string) {
      return {
        emit(event: string, payload: unknown) {
          const direct = socketsById.get(target);
          if (direct) {
            direct.emit(event, payload);
          } else {
            const members = roomSockets.get(target) ?? new Set<string>();
            for (const sid of members) {
              socketsById.get(sid)?.emit(event, payload);
            }
          }
        },
      };
    },
  };

  function connectSocket(id: string): MockSocket {
    const emitter = new EventEmitter();
    const joinedRooms = new Set<string>();
    const socket: MockSocket = {
      id,
      joinedRooms,
      on: emitter.on.bind(emitter),
      join(roomCode: string) {
        joinedRooms.add(roomCode);
        let members = roomSockets.get(roomCode);
        if (!members) {
          members = new Set<string>();
          roomSockets.set(roomCode, members);
        }
        members.add(id);
      },
      leave(roomCode: string) {
        joinedRooms.delete(roomCode);
        roomSockets.get(roomCode)?.delete(id);
      },
      emit() {},
      to() {
        return { emit() {} };
      },
      trigger(event: string, ...args: unknown[]) {
        emitter.emit(event, ...args);
      },
    };
    socketsById.set(id, socket);
    for (const fn of connectionListeners) fn(socket);
    return socket;
  }

  return { io, connectSocket };
}

const activeRooms: Array<{ engine: GameEngine; roomCode: string }> = [];

afterEach(() => {
  vi.useRealTimers();
  while (activeRooms.length > 0) {
    const item = activeRooms.pop();
    if (item) item.engine.disposeRoomByCode(item.roomCode);
  }
});

function setupManualRoom(roles: RoleId[], humanCount = roles.length) {
  const rm = new RoomManager();
  const ge = new GameEngine({ roomManager: rm, fastTestMode: false });

  const { room, player: host } = rm.createRoom({
    socketId: 'sock-1',
    playerName: 'P1',
  });
  activeRooms.push({ engine: ge, roomCode: room.roomCode });

  for (let i = 2; i <= humanCount; i += 1) {
    rm.joinRoom({
      roomCode: room.roomCode,
      socketId: `sock-${i}`,
      playerName: `P${i}`,
    });
  }
  while (room.players.length < roles.length) {
    rm.addBot(room.roomCode, host.id);
  }

  const roleCounts = createEmptyRoleCounts();
  for (const r of roles) roleCounts[r] += 1;

  rm.updateSettings(room.roomCode, host.id, {
    setupMode: 'MANUAL',
    roleCounts,
    eventFrequency: 'OFF',
    rules: { eventsEnabled: false },
  });

  ge.startGame(room, host.id);

  // Assign deterministic roles in seat order for targeted regression tests
  room.players.forEach((p, idx) => {
    p.role = roles[idx];
  });

  return { rm, ge, room, host };
}

describe('Phase 2 Audit Regressions', () => {
  it('invalid handleHunterShot target does NOT clear room.timer or soft-lock room', () => {
    vi.useFakeTimers();
    const { ge, room } = setupManualRoom([
      'HUNTER',
      'WEREWOLF',
      'VILLAGER',
      'VILLAGER',
      'VILLAGER',
    ]);

    const hunter = room.players[0];
    const wolf = room.players[1];

    vi.advanceTimersByTime(8000); // ROLE_REVEAL -> NIGHT_WEREWOLF
    expect(room.phase).toBe('NIGHT_WEREWOLF');

    ge.handleWerewolfVote(room, wolf.id, hunter.id);
    vi.advanceTimersByTime(1300); // -> HUNTER_SHOT
    expect(room.phase).toBe('HUNTER_SHOT');
    expect(room.timer).not.toBeNull();

    // Invalid target throws without destroying the 15s HUNTER_SHOT fallback timer
    expect(() => ge.handleHunterShot(room, hunter.id, 'nonexistent-id')).toThrow();
    expect(room.phase).toBe('HUNTER_SHOT');
    expect(room.timer).not.toBeNull();

    // Self-target also throws without destroying timer
    expect(() => ge.handleHunterShot(room, hunter.id, hunter.id)).toThrow();
    expect(room.timer).not.toBeNull();

    // 15s timeout still fires cleanly and transitions out of HUNTER_SHOT
    vi.advanceTimersByTime(15100);
    expect(room.phase).toBe('MORNING_ANNOUNCEMENT');
  });

  it('villagers do NOT win while a living un-turned PIPER is alive', () => {
    const { room } = setupManualRoom([
      'PIPER',
      'WEREWOLF',
      'VILLAGER',
      'VILLAGER',
      'VILLAGER',
    ]);

    const wolf = room.players[1];
    wolf.isAlive = false; // Last werewolf eliminated; Piper is still alive and hasn't charmed everyone

    expect(evaluateWinCondition(room)).toBeNull();

    // Once Piper also dies, Villagers win
    room.players[0].isAlive = false;
    expect(evaluateWinCondition(room)?.faction).toBe('VILLAGER');
  });

  it('ALPHA_WOLF curse does NOT cause a 2nd wolf kill on a 1-kill night', () => {
    vi.useFakeTimers();
    const { ge, room } = setupManualRoom([
      'ALPHA_WOLF',
      'WEREWOLF',
      'WITCH',
      'VILLAGER',
      'VILLAGER',
    ]);

    const alpha = room.players[0];
    const wolf = room.players[1];
    const witch = room.players[2];
    const victimX = room.players[3];
    const backupY = room.players[4];

    vi.advanceTimersByTime(8000); // -> NIGHT_WEREWOLF
    expect(room.phase).toBe('NIGHT_WEREWOLF');

    // Alpha votes victimX, Wolf votes backupY (victimX wins tie/order as first entry with 1 vote)
    ge.handleWerewolfVote(room, alpha.id, victimX.id);
    ge.handleWerewolfVote(room, wolf.id, backupY.id);
    vi.advanceTimersByTime(1300); // -> NIGHT_ALPHA_WOLF
    expect(room.phase).toBe('NIGHT_ALPHA_WOLF');

    const chosenVictimId = room.nightState!.bittenPlayerIds[0];
    const otherTargetId = chosenVictimId === victimX.id ? backupY.id : victimX.id;

    ge.handleAlphaWolfCurse(room, alpha.id, true, chosenVictimId);
    vi.advanceTimersByTime(700); // -> NIGHT_WITCH
    expect(room.phase).toBe('NIGHT_WITCH');

    // Witch sees no bitten player (victim was cursed instead of eaten) and takes no action
    const witchPriv = ge.getPrivateState(room, witch.id);
    expect(witchPriv.nightPrompt?.bittenPlayerId).toBeNull();
    ge.handleWitchAction(room, witch.id, { save: false, poisonTargetId: null });
    vi.advanceTimersByTime(700); // -> MORNING_ANNOUNCEMENT

    expect(room.phase).toBe('MORNING_ANNOUNCEMENT');
    // Neither victimX nor backupY should have died overnight!
    const chosenPlayer = room.players.find((p) => p.id === chosenVictimId)!;
    const otherPlayer = room.players.find((p) => p.id === otherTargetId)!;
    expect(chosenPlayer.isAlive).toBe(true);
    expect(chosenPlayer.turnedWerewolf).toBe(true);
    expect(otherPlayer.isAlive).toBe(true);
    expect(otherPlayer.turnedWerewolf).toBe(false);
  });

  it('human-only 2/3 skip-discussion re-evaluates cleanly when a living human disconnects mid-discussion', () => {
    vi.useFakeTimers();
    const { io, connectSocket } = createMockIo();
    const rm = new RoomManager();
    const ge = new GameEngine({ roomManager: rm, fastTestMode: false });
    registerSocketHandlers(io as never, rm, ge);

    const s1 = connectSocket('h1');
    const s2 = connectSocket('h2');
    const s3 = connectSocket('h3');

    let roomCode = '';
    s1.trigger('room:create', { playerName: 'H1' }, (res: { roomCode: string }) => {
      roomCode = res.roomCode;
    });
    activeRooms.push({ engine: ge, roomCode });
    s2.trigger('room:join', { roomCode, playerName: 'H2' });
    s3.trigger('room:join', { roomCode, playerName: 'H3' });
    rm.addBot(roomCode, 'h1');
    rm.addBot(roomCode, 'h1');

    const room = rm.getRoom(roomCode)!;
    for (const p of room.players) {
      p.isAlive = true;
      p.role = 'VILLAGER';
    }
    room.dayNumber = 1;
    room.activeEvent = null;
    room.settings.rules.eventsEnabled = false;
    room.settings.eventFrequency = 'OFF';
    ge.startDayDiscussion(room);
    expect(room.phase).toBe('DAY_DISCUSSION');

    // 3 living connected humans -> need ceil(3 * 2 / 3) = 2 votes
    s1.trigger('day:skip_discussion');
    expect(room.phase).toBe('DAY_DISCUSSION');

    // H2 disconnects; remaining 2 living connected humans -> need ceil(2 * 2 / 3) = 2 (still 1/2)
    s2.trigger('disconnect');
    expect(room.phase).toBe('DAY_DISCUSSION');

    // H3 disconnects too -> 1 living connected human remains -> 1/1 met immediately!
    s3.trigger('disconnect');
    expect(room.phase).toBe('DAY_VOTING');
  });

  it('playAgain prunes disconnected human players from the room', () => {
    const { rm, ge, room, host } = setupManualRoom(
      ['WEREWOLF', 'VILLAGER', 'VILLAGER', 'VILLAGER', 'VILLAGER'],
      3,
    );

    const h2 = room.players[1];
    const h3 = room.players[2];

    // H3 disconnects mid-game
    rm.removePlayer(h3.socketId!);
    expect(room.players.find((p) => p.id === h3.id)?.isConnected).toBe(false);

    ge.endGame(room, { faction: 'VILLAGER', reason: 'Test end' });
    ge.playAgain(room, host.id);

    expect(room.phase).toBe('LOBBY');
    expect(room.players.some((p) => p.id === h3.id)).toBe(false);
    expect(room.players.some((p) => p.id === h2.id)).toBe(true);
    expect(room.players).toHaveLength(4); // H1 + H2 + 2 bots
    expect(room.players.map((p) => p.seatIndex)).toEqual([0, 1, 2, 3]);
  });

  it('DAY_VOTING rejects self-vote', () => {
    const { ge, room } = setupManualRoom([
      'WEREWOLF',
      'VILLAGER',
      'VILLAGER',
      'VILLAGER',
      'VILLAGER',
    ]);

    room.phase = 'DAY_VOTING';
    room.dayVotes = new Map();
    const voter = room.players[1];

    expect(() => ge.handleDayVote(room, voter.id, voter.id)).toThrow();
    expect(room.dayVotes.has(voter.id)).toBe(false);
  });

  it('voteResult.lynchedRole is null when revealRoleOnDeath is false', () => {
    vi.useFakeTimers();
    const { rm, ge, room } = setupManualRoom([
      'WEREWOLF',
      'SEER',
      'VILLAGER',
      'VILLAGER',
      'VILLAGER',
    ]);

    room.settings.revealRoleOnDeath = false;
    room.phase = 'DAY_VOTING';
    room.dayVotes = new Map();

    const target = room.players[1]; // SEER
    for (const p of room.players) {
      if (p.id !== target.id) {
        ge.handleDayVote(room, p.id, target.id);
      }
    }
    ge.handleDayVote(room, target.id, 'SKIP');

    vi.advanceTimersByTime(1100); // earlyAdvance -> resolveVoting -> VOTE_RESULT
    expect(room.phase).toBe('VOTE_RESULT');
    expect(room.voteResult?.lynchedId).toBe(target.id);
    expect(room.voteResult?.lynchedRole).toBeNull();
    expect(rm.getPublicRoomState(room).voteResult?.lynchedRole).toBeNull();
  });
});
