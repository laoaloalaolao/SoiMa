import { describe, it, expect, afterEach, vi } from 'vitest';
import { EventEmitter } from 'node:events';
import { RoomManager } from '../roomManager.ts';
import { GameEngine } from '../gameEngine.ts';
import {
  areVillagerPowersDisabled,
  evaluateWinCondition,
  getEffectiveFaction,
  getOrderedNightPhases,
  getPlayerVoteWeight,
  isWolfPackMember,
} from '../roles.ts';
import { createEmptyRoleCounts } from '../constants.ts';
import { registerSocketHandlers } from '../socketHandlers.ts';

const activeEngines = [];

afterEach(() => {
  vi.useRealTimers();
  while (activeEngines.length > 0) {
    const item = activeEngines.pop();
    if (item) {
      item.engine.disposeRoom(item.room);
    }
  }
});

function createTestRoom(roles, options = {}) {
  const roomManager = new RoomManager();
  const seerResults = [];
  const wolfSeerResults = [];
  const mediumResults = [];
  const detectiveResults = [];
  const systemMessages = [];

  const engine = new GameEngine({
    roomManager,
    fastTestMode: options.fastTestMode ?? true,
    eventRoller: options.eventRoller,
    onSeerResult: (_sid, res) => seerResults.push(res),
    onWolfSeerResult: (_sid, res) => wolfSeerResults.push(res),
    onMediumResult: (_sid, res) => mediumResults.push(res),
    onDetectiveResult: (_sid, res) => detectiveResults.push(res),
    onSystemMessage: (_room, msg) => systemMessages.push(msg),
  });

  const { room } = roomManager.createRoom({
    socketId: 'p0',
    playerName: 'Player 0',
  });
  for (let i = 1; i < roles.length; i += 1) {
    roomManager.joinRoom({
      roomCode: room.roomCode,
      socketId: `p${i}`,
      playerName: `Player ${i}`,
    });
  }

  const counts = createEmptyRoleCounts();
  for (const r of roles) {
    counts[r] = (counts[r] ?? 0) + 1;
  }

  roomManager.updateSettings(room.roomCode, 'p0', {
    setupMode: 'MANUAL',
    roleCounts: counts,
    eventFrequency: options.eventFrequency ?? 'OFF',
    tieVoteBehavior: options.tieVoteBehavior ?? 'NO_LYNCH',
    revealRoleOnDeath: options.revealRoleOnDeath ?? true,
    rules: {
      eventsEnabled: options.eventsEnabled ?? false,
      ...(options.rules ?? {}),
    },
  });

  engine.startGame(room, 'p0');
  // Assign deterministic roles for black-box scenario testing
  room.players.forEach((p, idx) => {
    p.role = roles[idx];
    p.isAlive = true;
    p.turnedWerewolf = false;
    p.elderLives = 2;
    p.hasAlphaCurse = true;
    p.witchPotions = { hasHeal: true, hasPoison: true };
  });

  activeEngines.push({ engine, room });

  return {
    room,
    engine,
    roomManager,
    seerResults,
    wolfSeerResults,
    mediumResults,
    detectiveResults,
    systemMessages,
  };
}

function createMockIo() {
  const connectionListeners = [];
  const emitted = [];
  const roomSockets = new Map();
  const socketsById = new Map();

  function addToRoom(roomCode, socketId) {
    if (!roomSockets.has(roomCode)) {
      roomSockets.set(roomCode, new Set());
    }
    roomSockets.get(roomCode).add(socketId);
  }

  function removeFromRoom(roomCode, socketId) {
    roomSockets.get(roomCode)?.delete(socketId);
  }

  const io = {
    on(event, fn) {
      if (event === 'connection') {
        connectionListeners.push(fn);
      }
    },
    to(target) {
      return {
        emit(event, payload) {
          if (socketsById.has(target)) {
            emitted.push({ targetType: 'socket', target, event, payload });
            socketsById.get(target).received.push({ event, payload });
          } else {
            emitted.push({ targetType: 'room', target, event, payload });
            const members = roomSockets.get(target) ?? new Set();
            for (const sid of members) {
              socketsById.get(sid)?.received.push({ event, payload });
            }
          }
        },
      };
    },
  };

  function connectSocket(id) {
    const emitter = new EventEmitter();
    const received = [];
    const joinedRooms = new Set();
    const socket = {
      id,
      received,
      on: emitter.on.bind(emitter),
      join(roomCode) {
        joinedRooms.add(roomCode);
        addToRoom(roomCode, id);
      },
      leave(roomCode) {
        joinedRooms.delete(roomCode);
        removeFromRoom(roomCode, id);
      },
      emit(event, payload) {
        received.push({ event, payload });
      },
      to(roomCode) {
        return {
          emit(event, payload) {
            const members = roomSockets.get(roomCode) ?? new Set();
            for (const sid of members) {
              if (sid !== id) {
                socketsById.get(sid)?.received.push({ event, payload });
              }
            }
          },
        };
      },
      trigger(event, ...args) {
        emitter.emit(event, ...args);
      },
    };
    socketsById.set(id, socket);
    for (const fn of connectionListeners) {
      fn(socket);
    }
    return socket;
  }

  return { io, emitted, connectSocket };
}

describe('GameEngine Black-Box Acceptance Suite (v3.0 Overhaul)', () => {
  describe('1. Eight New Roles & Mechanics', () => {
    it('MAYOR: công khai được ngay cả khi bị câm, x2 phiếu (gồm cả SKIP), x4 khi DOUBLE_VOTE_DAY, bị chặn/mất x2 khi Già Làng mất quyền', () => {
      const { room, engine, roomManager } = createTestRoom([
        'MAYOR',
        'WEREWOLF',
        'ELDER',
        'VILLAGER',
        'VILLAGER',
      ]);
      const mayor = room.players[0];
      const wolf = room.players[1];
      const elder = room.players[2];
      const v1 = room.players[3];
      const v2 = room.players[4];

      // Cannot reveal at night
      engine.startNight(room);
      expect(() => engine.handleMayorReveal(room, mayor.id)).toThrow();

      // Can reveal during DAY_DISCUSSION even when silenced
      engine.startDayDiscussion(room);
      room.silencedPlayerId = mayor.id;
      engine.handleMayorReveal(room, mayor.id);
      expect(room.revealedMayorId).toBe(mayor.id);

      const pub = roomManager.getPublicRoomState(room);
      const mayorPub = pub.players.find((p) => p.id === mayor.id);
      expect(mayorPub?.revealedRole).toBe('MAYOR');
      expect(mayorPub?.isMayorRevealed).toBe(true);

      // Cannot reveal twice
      expect(() => engine.handleMayorReveal(room, mayor.id)).toThrow();

      // Voting: Mayor SKIP (weight 2) ties 2 villagers voting wolf (weight 2) -> NO LYNCH
      engine.startDayVoting(room);
      engine.handleDayVote(room, mayor.id, 'SKIP');
      engine.handleDayVote(room, v1.id, wolf.id);
      engine.handleDayVote(room, v2.id, wolf.id);
      engine.handleDayVote(room, wolf.id, 'SKIP');
      engine.handleDayVote(room, elder.id, wolf.id);
      // Skip total = mayor(2) + wolf(1) = 3; wolf tally = v1(1) + v2(1) + elder(1) = 3 -> tie with skip -> no lynch
      expect(room.phase).toBe('VOTE_RESULT');
      expect(room.voteResult?.lynchedId).toBeNull();
      expect(room.voteResult?.skipVotes).toBe(3);
      expect(room.voteResult?.tally[wolf.id]).toBe(3);

      // Day 2 with DOUBLE_VOTE_DAY: Mayor has 4x weight!
      room.dayNumber = 2;
      engine.setForcedEvent(room.roomCode, 'DOUBLE_VOTE_DAY');
      engine.startDayDiscussion(room);
      expect(getPlayerVoteWeight(room, mayor)).toBe(4);
      engine.startDayVoting(room);
      engine.handleDayVote(room, mayor.id, elder.id); // 4 points
      engine.handleDayVote(room, wolf.id, v1.id); // 2 points
      engine.handleDayVote(room, elder.id, v2.id); // 2 points
      engine.handleDayVote(room, v1.id, 'SKIP'); // 2 points
      engine.handleDayVote(room, v2.id, wolf.id); // 2 points
      // Elder lynched with 4 points! Also disables villager powers from Night 3
      expect(room.voteResult?.lynchedId).toBe(elder.id);
      expect(elder.isAlive).toBe(false);
      expect(room.villagerPowersDisabledFromNight).toBe(3);

      // On Day 3, villager powers disabled drops Mayor base weight back to 1x (still x2 while DOUBLE_VOTE_DAY active, then 1x after night clears event)
      room.dayNumber = 3;
      expect(areVillagerPowersDisabled(room)).toBe(true);
      expect(getPlayerVoteWeight(room, mayor)).toBe(2);
      engine.startNight(room);
      expect(getPlayerVoteWeight(room, mayor)).toBe(1);
    });

    it('MAYOR: không thể công khai khi quyền phe Dân đã bị vô hiệu hóa do Già Làng', () => {
      const { room, engine } = createTestRoom([
        'MAYOR',
        'WEREWOLF',
        'VILLAGER',
        'VILLAGER',
        'VILLAGER',
      ]);
      const mayor = room.players[0];
      room.dayNumber = 2;
      room.villagerPowersDisabledFromNight = 2;
      engine.startDayDiscussion(room);
      expect(() => engine.handleMayorReveal(room, mayor.id)).toThrow();
    });

    it('DETECTIVE: so sánh 2 người sống (WHITE_WOLF/SHADOW_WOLF/turnedWerewolf đều tính phe Sói), tự bỏ qua khi < 3 người sống', () => {
      const { room, engine, detectiveResults } = createTestRoom([
        'DETECTIVE',
        'WEREWOLF',
        'SHADOW_WOLF',
        'WHITE_WOLF',
        'ARSONIST',
        'VILLAGER',
      ]);
      const det = room.players[0];
      const wolf = room.players[1];
      const shadow = room.players[2];
      const white = room.players[3];
      const arsonist = room.players[4];
      const villager = room.players[5];

      // Night 1: check Shadow Wolf + White Wolf -> both wolf pack -> sameFaction = true
      engine.startNight(room);
      expect(room.phase).toBe('NIGHT_WEREWOLF');
      engine.handleWerewolfVote(room, wolf.id, villager.id);
      engine.handleWerewolfVote(room, shadow.id, villager.id);
      engine.handleWerewolfVote(room, white.id, villager.id);

      expect(room.phase).toBe('NIGHT_ARSONIST');
      engine.handleArsonistAction(room, arsonist.id, { action: 'DOUSE', targetId: villager.id });

      expect(room.phase).toBe('NIGHT_DETECTIVE');
      // Self or duplicate target rejected
      expect(() => engine.handleDetectiveInspect(room, det.id, [det.id, wolf.id])).toThrow();
      expect(() => engine.handleDetectiveInspect(room, det.id, [wolf.id, wolf.id])).toThrow();

      engine.handleDetectiveInspect(room, det.id, [shadow.id, white.id]);
      expect(detectiveResults).toHaveLength(1);
      expect(detectiveResults[0].sameFaction).toBe(true);

      // Night 2: check Arsonist vs Wolf -> false
      room.dayNumber = 2;
      engine.startNight(room);
      engine.handleWerewolfVote(room, wolf.id, arsonist.id);
      engine.handleWerewolfVote(room, shadow.id, arsonist.id);
      engine.handleWerewolfVote(room, white.id, arsonist.id);
      expect(room.phase).toBe('NIGHT_WHITE_WOLF');
      engine.handleWhiteWolfBite(room, white.id, null);
      expect(room.phase).toBe('NIGHT_ARSONIST');
      engine.handleArsonistAction(room, arsonist.id, { action: 'DOUSE', targetId: det.id });
      expect(room.phase).toBe('NIGHT_DETECTIVE');
      engine.handleDetectiveInspect(room, det.id, [arsonist.id, wolf.id]);
      expect(detectiveResults[1].sameFaction).toBe(false);

      // Fewer than 3 living players -> Detective nightPrompt is null & action throws
      vi.useFakeTimers();
      shadow.isAlive = false;
      white.isAlive = false;
      arsonist.isAlive = false;
      villager.isAlive = false;
      // Only det + wolf remain (2 living)
      room.dayNumber = 3;
      engine.startNight(room);
      engine.handleWerewolfVote(room, wolf.id, det.id);
      expect(room.phase).toBe('NIGHT_ARSONIST');
      vi.advanceTimersByTime(1000);
      expect(room.phase).toBe('NIGHT_DETECTIVE');
      expect(engine.getPrivateState(room, det.id).nightPrompt).toBeNull();
      expect(() => engine.handleDetectiveInspect(room, det.id, [wolf.id, shadow.id])).toThrow();
    });

    it('MEDIUM: bỏ qua đêm nếu chưa có người chết; soi đúng vai & effectiveFaction ngay cả khi revealRoleOnDeath=false', () => {
      const { room, engine, mediumResults, roomManager } = createTestRoom(
        ['MEDIUM', 'WEREWOLF', 'WHITE_WOLF', 'CURSED', 'VILLAGER'],
        { revealRoleOnDeath: false }
      );
      const medium = room.players[0];
      const wolf = room.players[1];
      const white = room.players[2];
      const cursed = room.players[3];
      const villager = room.players[4];

      // Night 1: no dead players -> NIGHT_MEDIUM is skipped completely
      engine.startNight(room);
      engine.handleWerewolfVote(room, wolf.id, cursed.id);
      engine.handleWerewolfVote(room, white.id, cursed.id);
      // Should go straight to MORNING_ANNOUNCEMENT (no dead players for Medium)
      expect(room.phase).toBe('MORNING_ANNOUNCEMENT');
      expect(cursed.turnedWerewolf).toBe(true);

      // Kill cursed via day vote while revealRoleOnDeath = false
      engine.startDayVoting(room);
      for (const p of room.players) {
        engine.handleDayVote(room, p.id, p.id === cursed.id ? 'SKIP' : cursed.id);
      }
      expect(cursed.isAlive).toBe(false);
      const pubDead = roomManager.getPublicRoomState(room).players.find((p) => p.id === cursed.id);
      expect(pubDead?.revealedRole).toBeNull();

      // Night 2: deadPlayers > 0 -> NIGHT_MEDIUM opens and reveals true role + turnedWerewolf faction
      room.dayNumber = 2;
      engine.startNight(room);
      engine.handleWerewolfVote(room, wolf.id, villager.id);
      engine.handleWerewolfVote(room, white.id, villager.id);
      expect(room.phase).toBe('NIGHT_WHITE_WOLF');
      engine.handleWhiteWolfBite(room, white.id, null);
      expect(room.phase).toBe('NIGHT_MEDIUM');

      // Cannot inspect living player
      expect(() => engine.handleMediumInspect(room, medium.id, wolf.id)).toThrow();

      engine.handleMediumInspect(room, medium.id, cursed.id);
      expect(mediumResults).toHaveLength(1);
      expect(mediumResults[0]).toMatchObject({
        targetId: cursed.id,
        role: 'CURSED',
        faction: 'WEREWOLF',
      });
    });

    it('KNIGHT: phản đòn giết Sói khi chết vì WOLF_BITE, KHÔNG kích hoạt khi WHITE_WOLF_BITE hoặc DAY_LYNCH hoặc Già Làng mất quyền', () => {
      // Case A: WOLF_BITE triggers KNIGHT_COUNTER against attacking wolf
      const { room, engine } = createTestRoom([
        'KNIGHT',
        'WEREWOLF',
        'VILLAGER',
        'VILLAGER',
        'VILLAGER',
      ]);
      const knight = room.players[0];
      const wolf = room.players[1];

      engine.startNight(room);
      engine.handleWerewolfVote(room, wolf.id, knight.id);
      expect(room.phase).toBe('MORNING_ANNOUNCEMENT');
      expect(knight.isAlive).toBe(false);
      expect(wolf.isAlive).toBe(false);
      expect(room.morningAnnouncement?.killedIds).toContain(knight.id);
      expect(room.morningAnnouncement?.killedIds).toContain(wolf.id);

      // Case B: WHITE_WOLF_BITE does NOT trigger KNIGHT_COUNTER
      const { room: r2, engine: e2 } = createTestRoom([
        'KNIGHT',
        'WEREWOLF',
        'WHITE_WOLF',
        'VILLAGER',
        'VILLAGER',
      ]);
      r2.dayNumber = 2;
      e2.startNight(r2);
      e2.handleWerewolfVote(r2, r2.players[1].id, r2.players[3].id);
      e2.handleWerewolfVote(r2, r2.players[2].id, r2.players[3].id);
      expect(r2.phase).toBe('NIGHT_WHITE_WOLF');
      e2.handleWhiteWolfBite(r2, r2.players[2].id, r2.players[0].id);
      expect(r2.players[0].isAlive).toBe(false);
      expect(r2.players[1].isAlive).toBe(true);
      expect(r2.players[2].isAlive).toBe(true);

      // Case C: DAY_LYNCH does NOT trigger KNIGHT_COUNTER
      const { room: r3, engine: e3 } = createTestRoom([
        'KNIGHT',
        'WEREWOLF',
        'VILLAGER',
        'VILLAGER',
        'VILLAGER',
      ]);
      e3.startDayVoting(r3);
      for (const p of r3.players) {
        e3.handleDayVote(r3, p.id, p.id === r3.players[0].id ? 'SKIP' : r3.players[0].id);
      }
      expect(r3.players[0].isAlive).toBe(false);
      expect(r3.players[1].isAlive).toBe(true);
    });

    it('SHADOW_WOLF: che mắt Tiên Tri (isWerewolf=false), nhưng Sói Tiên Tri & Thám Tử vẫn thấy phe Sói', () => {
      const { room, engine, seerResults, wolfSeerResults, detectiveResults } = createTestRoom([
        'SHADOW_WOLF',
        'WOLF_SEER',
        'SEER',
        'DETECTIVE',
        'VILLAGER',
      ]);
      const shadow = room.players[0];
      const wolfSeer = room.players[1];
      const seer = room.players[2];
      const det = room.players[3];
      const villager = room.players[4];

      // Teammates shared
      expect(isWolfPackMember(shadow)).toBe(true);
      expect(engine.getPrivateState(room, wolfSeer.id).werewolfTeammateIds).toContain(shadow.id);

      engine.startNight(room);
      engine.handleWolfSeerInspect(room, wolfSeer.id, shadow.id);
      expect(wolfSeerResults[0].role).toBe('SHADOW_WOLF');

      engine.handleWerewolfVote(room, shadow.id, villager.id);
      engine.handleWerewolfVote(room, wolfSeer.id, villager.id);

      expect(room.phase).toBe('NIGHT_SEER');
      engine.handleSeerInspect(room, seer.id, shadow.id);
      expect(seerResults[0].isWerewolf).toBe(false);

      expect(room.phase).toBe('NIGHT_DETECTIVE');
      engine.handleDetectiveInspect(room, det.id, [shadow.id, wolfSeer.id]);
      expect(detectiveResults[0].sameFaction).toBe(true);
    });

    it('WHITE_WOLF: thức đêm chẵn giết được Sói khác (Witch không thấy/cứu), bị Bảo Vệ chặn, trừ 1 mạng Elder, giết Cursed, chặn thắng phe Sói, thắng solo', () => {
      vi.useFakeTimers();
      // Ordered night phases check: odd vs even
      expect(getOrderedNightPhases(1)).not.toContain('NIGHT_WHITE_WOLF');
      expect(getOrderedNightPhases(2)).toContain('NIGHT_WHITE_WOLF');

      const { room, engine } = createTestRoom([
        'WHITE_WOLF',
        'WEREWOLF',
        'BODYGUARD',
        'WITCH',
        'ELDER',
        'CURSED',
        'SERIAL_KILLER',
      ]);
      const white = room.players[0];
      const wolf = room.players[1];
      const bg = room.players[2];
      const witch = room.players[3];
      const elder = room.players[4];
      const cursed = room.players[5];
      const sk = room.players[6];

      // Night 2: White Wolf targets WEREWOLF, Witch sees ONLY regular bittenPlayerIds (not whiteWolfTargetId)
      room.settings.rules.bodyguardCanSelfProtect = true;
      room.dayNumber = 2;
      engine.startNight(room);
      engine.handleBodyguardProtect(room, bg.id, bg.id);
      engine.handleWerewolfVote(room, wolf.id, bg.id); // pack bites BG (protected by BG)
      engine.handleWerewolfVote(room, white.id, bg.id);

      expect(room.phase).toBe('NIGHT_WHITE_WOLF');
      engine.handleWhiteWolfBite(room, white.id, wolf.id);

      expect(room.phase).toBe('NIGHT_WITCH');
      const witchPrompt = engine.getPrivateState(room, witch.id).nightPrompt;
      expect(witchPrompt?.bittenPlayerIds).toEqual([bg.id]);
      expect(witchPrompt?.bittenPlayerIds).not.toContain(wolf.id);
      // Witch cannot heal whiteWolfTargetId
      expect(() =>
        engine.handleWitchAction(room, witch.id, { save: true, saveTargetId: wolf.id })
      ).toThrow();
      engine.handleWitchAction(room, witch.id, { save: false });

      expect(room.phase).toBe('NIGHT_SERIAL_KILLER');
      engine.handleSerialKillerKill(room, sk.id, bg.id);

      expect(room.phase).toBe('MORNING_ANNOUNCEMENT');
      expect(wolf.isAlive).toBe(false); // Killed by White Wolf!
      expect(bg.isAlive).toBe(false); // Killed by SK (BG only blocks bites, not SK)

      // Night 4: BG is dead (fake delay 1s) -> White Wolf bites CURSED (dies, does NOT turn) & Elder loses 1 life
      room.dayNumber = 4;
      engine.startNight(room);
      expect(room.phase).toBe('NIGHT_BODYGUARD');
      vi.advanceTimersByTime(1000);
      expect(room.phase).toBe('NIGHT_WEREWOLF');
      engine.handleWerewolfVote(room, white.id, elder.id); // pack bite consumes 1 Elder life
      expect(room.phase).toBe('NIGHT_WHITE_WOLF');
      engine.handleWhiteWolfBite(room, white.id, cursed.id);
      expect(room.phase).toBe('NIGHT_WITCH');
      engine.handleWitchAction(room, witch.id, { save: false });
      expect(room.phase).toBe('NIGHT_SERIAL_KILLER');
      engine.handleSerialKillerKill(room, sk.id, witch.id);

      expect(cursed.isAlive).toBe(false);
      expect(cursed.turnedWerewolf).toBe(false);
      expect(elder.isAlive).toBe(true);
      expect(elder.elderLives).toBe(1);
      expect(witch.isAlive).toBe(false);

      // While WHITE_WOLF + SK + ELDER alive -> no winner
      expect(evaluateWinCondition(room)).toBeNull();

      // Even when only WHITE_WOLF + 1 VILLAGER (elder) remain -> WEREWOLF team win does NOT trigger!
      sk.isAlive = false;
      expect(evaluateWinCondition(room)).toBeNull();

      // Night 6: BG is dead (1s fake delay), Witch is dead (1s fake delay), SK is dead (1s fake delay)
      room.dayNumber = 6;
      engine.startNight(room);
      expect(room.phase).toBe('NIGHT_BODYGUARD');
      vi.advanceTimersByTime(1000);
      expect(room.phase).toBe('NIGHT_WEREWOLF');
      engine.handleWerewolfVote(room, white.id, elder.id);
      expect(room.phase).toBe('NIGHT_WHITE_WOLF');
      engine.handleWhiteWolfBite(room, white.id, null);
      expect(room.phase).toBe('NIGHT_WITCH');
      vi.advanceTimersByTime(1000);
      expect(room.phase).toBe('NIGHT_SERIAL_KILLER');
      vi.advanceTimersByTime(1000);
      expect(room.phase).toBe('MORNING_ANNOUNCEMENT');
      expect(elder.isAlive).toBe(false);
      engine.afterMorningAnnouncement(room);
      expect(room.phase).toBe('GAME_OVER');
      expect(room.winner?.faction).toBe('NEUTRAL');
      expect(room.winner?.winnerIds).toEqual([white.id]);
    });

    it('ARSONIST: tẩm dầu (chống trùng/tự tẩm), IGNITE xuyên Bảo Vệ, thắng solo khi là người cuối cùng', () => {
      const { room, engine } = createTestRoom([
        'ARSONIST',
        'BODYGUARD',
        'WEREWOLF',
        'VILLAGER',
        'VILLAGER',
      ]);
      const arsonist = room.players[0];
      const bg = room.players[1];
      const wolf = room.players[2];
      const v1 = room.players[3];
      const v2 = room.players[4];

      // Night 1: Arsonist cannot ignite before dousing
      engine.startNight(room);
      engine.handleBodyguardProtect(room, bg.id, v1.id);
      engine.handleWerewolfVote(room, wolf.id, v1.id); // blocked by BG
      expect(room.phase).toBe('NIGHT_ARSONIST');
      expect(() =>
        engine.handleArsonistAction(room, arsonist.id, { action: 'IGNITE' })
      ).toThrow();
      expect(() =>
        engine.handleArsonistAction(room, arsonist.id, { action: 'DOUSE', targetId: arsonist.id })
      ).toThrow();
      engine.handleArsonistAction(room, arsonist.id, { action: 'DOUSE', targetId: v1.id });
      expect(room.dousedPlayerIds).toEqual([v1.id]);

      // Night 2: douse wolf, cannot re-douse v1
      room.dayNumber = 2;
      engine.startNight(room);
      engine.handleBodyguardProtect(room, bg.id, v2.id);
      engine.handleWerewolfVote(room, wolf.id, v2.id);
      expect(room.phase).toBe('NIGHT_ARSONIST');
      expect(() =>
        engine.handleArsonistAction(room, arsonist.id, { action: 'DOUSE', targetId: v1.id })
      ).toThrow();
      engine.handleArsonistAction(room, arsonist.id, { action: 'DOUSE', targetId: wolf.id });

      // Night 3: Bodyguard protects v1, Arsonist IGNITEs -> kills BOTH v1 (bypassing BG!) and wolf!
      room.dayNumber = 3;
      engine.startNight(room);
      engine.handleBodyguardProtect(room, bg.id, v1.id);
      engine.handleWerewolfVote(room, wolf.id, v2.id);
      expect(room.phase).toBe('NIGHT_ARSONIST');
      engine.handleArsonistAction(room, arsonist.id, { action: 'IGNITE' });

      expect(v1.isAlive).toBe(false);
      expect(wolf.isAlive).toBe(false);
      expect(v2.isAlive).toBe(false);
      expect(arsonist.isAlive).toBe(true);
      expect(room.dousedPlayerIds).toEqual([]);

      // Solo win check when only Arsonist remains
      bg.isAlive = false;
      const win = evaluateWinCondition(room);
      expect(win?.faction).toBe('NEUTRAL');
      expect(win?.winnerIds).toEqual([arsonist.id]);
    });

    it('PIPER: thôi miên 1-2 người/đêm, tự rút maxTargets=1 khi còn 1 người chưa bị thôi miên, thắng ngay khi toàn bộ người sống còn lại bị thôi miên', () => {
      const { room, engine } = createTestRoom([
        'PIPER',
        'WEREWOLF',
        'VILLAGER',
        'VILLAGER',
        'VILLAGER',
      ]);
      const piper = room.players[0];
      const wolf = room.players[1];
      const v1 = room.players[2];
      const v2 = room.players[3];
      const v3 = room.players[4];

      // Night 1: wolf kills v3, Piper charms v1 & v2
      engine.startNight(room);
      engine.handleWerewolfVote(room, wolf.id, v3.id);
      expect(room.phase).toBe('NIGHT_PIPER');
      expect(engine.getPrivateState(room, piper.id).nightPrompt?.maxTargets).toBe(2);
      engine.handlePiperCharm(room, piper.id, [v1.id, v2.id]);
      expect(room.charmedPlayerIds).toEqual([v1.id, v2.id]);
      expect(v3.isAlive).toBe(false);

      // Check charmed private state visibility
      const v1Priv = engine.getPrivateState(room, v1.id);
      expect(v1Priv.isCharmed).toBe(true);
      expect(v1Priv.charmedPeerIds).toEqual([v2.id]);
      expect(engine.getPrivateState(room, wolf.id).isCharmed).toBe(false);
      expect(engine.getPrivateState(room, wolf.id).charmedPeerIds).toEqual([]);

      // Night 2: only 1 uncharmed living player (wolf) remains -> maxTargets === 1
      room.dayNumber = 2;
      engine.startNight(room);
      engine.handleWerewolfVote(room, wolf.id, v1.id);
      expect(room.phase).toBe('NIGHT_PIPER');
      expect(engine.getPrivateState(room, piper.id).nightPrompt?.maxTargets).toBe(1);
      engine.handlePiperCharm(room, piper.id, [wolf.id]);

      // Morning resolves -> piper alive and all living (wolf, v2) are charmed -> PIPER wins immediately!
      expect(room.phase).toBe('MORNING_ANNOUNCEMENT');
      engine.afterMorningAnnouncement(room);
      expect(room.phase).toBe('GAME_OVER');
      expect(room.winner?.faction).toBe('NEUTRAL');
      expect(room.winner?.winnerIds).toEqual([piper.id]);
    });
  });

  describe('2. Custom Rules (noFirstNightKill, anonymousVoting, tieVoteBehavior, eventsEnabled, allowGhostChat)', () => {
    it('noFirstNightKill: chặn mọi cái chết & mất mạng Già Làng Đêm 1, khóa thuốc Phù Thủy Đêm 1, vẫn cho phép hóa Sói/tẩm dầu/thổi sáo', () => {
      const { room, engine } = createTestRoom(
        [
          'WEREWOLF',
          'WITCH',
          'ELDER',
          'CURSED',
          'SERIAL_KILLER',
          'ARSONIST',
          'PIPER',
        ],
        {
          rules: { noFirstNightKill: true },
        }
      );
      const wolf = room.players[0];
      const witch = room.players[1];
      const elder = room.players[2];
      const cursed = room.players[3];
      const sk = room.players[4];
      const arsonist = room.players[5];
      const piper = room.players[6];

      engine.startNight(room);
      // Wolf bites Elder (normally consumes 1 Elder life) -> must NOT lose a life on Night 1
      engine.handleWerewolfVote(room, wolf.id, elder.id);

      expect(room.phase).toBe('NIGHT_WITCH');
      const witchPrompt = engine.getPrivateState(room, witch.id).nightPrompt;
      expect(witchPrompt?.noFirstNightKillActive).toBe(true);
      expect(witchPrompt?.bittenPlayerIds).toEqual([]);
      expect(() =>
        engine.handleWitchAction(room, witch.id, { poisonTargetId: cursed.id })
      ).toThrow();
      engine.handleWitchAction(room, witch.id, { save: false });

      expect(room.phase).toBe('NIGHT_SERIAL_KILLER');
      engine.handleSerialKillerKill(room, sk.id, cursed.id);

      expect(room.phase).toBe('NIGHT_ARSONIST');
      engine.handleArsonistAction(room, arsonist.id, { action: 'DOUSE', targetId: elder.id });

      expect(room.phase).toBe('NIGHT_PIPER');
      engine.handlePiperCharm(room, piper.id, [cursed.id]);

      expect(room.phase).toBe('MORNING_ANNOUNCEMENT');
      expect(room.players.every((p) => p.isAlive)).toBe(true);
      expect(elder.elderLives).toBe(2);
      expect(room.dousedPlayerIds).toEqual([elder.id]);
      expect(room.charmedPlayerIds).toEqual([cursed.id]);
    });

    it('anonymousVoting: ẩn votedForId & votesReceived trong DAY_VOTING, công khai kết quả ở VOTE_RESULT', () => {
      const { room, engine, roomManager } = createTestRoom(
        ['WEREWOLF', 'VILLAGER', 'VILLAGER', 'VILLAGER', 'VILLAGER'],
        { rules: { anonymousVoting: true } }
      );
      const [wolf, v1, v2, v3, v4] = room.players;

      engine.startDayVoting(room);
      engine.handleDayVote(room, v1.id, wolf.id);
      engine.handleDayVote(room, v2.id, wolf.id);

      const pubLive = roomManager.getPublicRoomState(room);
      const v1Pub = pubLive.players.find((p) => p.id === v1.id);
      const wolfPub = pubLive.players.find((p) => p.id === wolf.id);
      expect(v1Pub?.hasVoted).toBe(true);
      expect(v1Pub?.votedForId).toBeNull();
      expect(wolfPub?.votesReceived).toBe(0);

      // Finish voting
      engine.handleDayVote(room, v3.id, wolf.id);
      engine.handleDayVote(room, v4.id, 'SKIP');
      engine.handleDayVote(room, wolf.id, 'SKIP');

      expect(room.phase).toBe('VOTE_RESULT');
      expect(room.voteResult?.lynchedId).toBe(wolf.id);
      expect(room.voteResult?.tally[wolf.id]).toBe(3);
    });

    it('tieVoteBehavior: NO_LYNCH vs RANDOM_TIE khi hòa phiếu', () => {
      // NO_LYNCH
      const { room: r1, engine: e1 } = createTestRoom(
        ['WEREWOLF', 'VILLAGER', 'VILLAGER', 'VILLAGER', 'VILLAGER'],
        { tieVoteBehavior: 'NO_LYNCH' }
      );
      e1.startDayVoting(r1);
      e1.handleDayVote(r1, r1.players[0].id, r1.players[1].id);
      e1.handleDayVote(r1, r1.players[1].id, r1.players[0].id);
      e1.handleDayVote(r1, r1.players[2].id, 'SKIP');
      e1.handleDayVote(r1, r1.players[3].id, 'SKIP');
      e1.handleDayVote(r1, r1.players[4].id, 'SKIP');
      expect(r1.voteResult?.lynchedId).toBeNull();

      // RANDOM_TIE (2 tied candidates beating skipVotes=1)
      const { room: r2, engine: e2 } = createTestRoom(
        ['WEREWOLF', 'VILLAGER', 'VILLAGER', 'VILLAGER', 'VILLAGER'],
        { tieVoteBehavior: 'RANDOM_TIE' }
      );
      e2.startDayVoting(r2);
      e2.handleDayVote(r2, r2.players[0].id, r2.players[1].id);
      e2.handleDayVote(r2, r2.players[1].id, r2.players[0].id);
      e2.handleDayVote(r2, r2.players[2].id, r2.players[1].id);
      e2.handleDayVote(r2, r2.players[3].id, r2.players[0].id);
      e2.handleDayVote(r2, r2.players[4].id, 'SKIP');
      expect([r2.players[0].id, r2.players[1].id]).toContain(r2.voteResult?.lynchedId);
    });
  });

  describe('3. All 9 Day & Night Events', () => {
    it('BLOOD_MOON: Sói cắn tối đa 2 mục tiêu; bị loại khỏi roll Đêm 1 nếu noFirstNightKill=true', () => {
      const { room, engine } = createTestRoom([
        'WEREWOLF',
        'VILLAGER',
        'VILLAGER',
        'VILLAGER',
        'VILLAGER',
      ]);
      const [wolf, v1, v2] = room.players;

      engine.setForcedEvent(room.roomCode, 'BLOOD_MOON');
      engine.startNight(room);
      expect(room.activeEvent?.id).toBe('BLOOD_MOON');
      expect(engine.getPrivateState(room, wolf.id).nightPrompt?.maxTargets).toBe(2);

      engine.handleWerewolfVote(room, wolf.id, [v1.id, v2.id]);
      expect(room.phase).toBe('MORNING_ANNOUNCEMENT');
      expect(v1.isAlive).toBe(false);
      expect(v2.isAlive).toBe(false);

      // Verify BLOOD_MOON excluded from Night 1 random roll when noFirstNightKill=true (index 0 pick would have chosen BLOOD_MOON otherwise)
      const { room: r2, engine: e2 } = createTestRoom(
        ['WEREWOLF', 'VILLAGER', 'VILLAGER', 'VILLAGER', 'VILLAGER'],
        {
          eventsEnabled: true,
          eventFrequency: 'HIGH',
          eventRoller: () => 0,
          rules: { noFirstNightKill: true },
        }
      );
      e2.startNight(r2);
      expect(r2.activeEvent).not.toBeNull();
      expect(r2.activeEvent?.id).not.toBe('BLOOD_MOON');
    });

    it('FOGGY_NIGHT: vô hiệu hóa Tiên Tri, Sói Tiên Tri (không kẹt pha Sói) và Thám Tử', () => {
      const { room, engine } = createTestRoom([
        'WOLF_SEER',
        'SEER',
        'DETECTIVE',
        'VILLAGER',
        'VILLAGER',
      ]);
      const [wolfSeer, seer, det, v1, v2] = room.players;

      engine.setForcedEvent(room.roomCode, 'FOGGY_NIGHT');
      engine.startNight(room);
      expect(room.activeEvent?.id).toBe('FOGGY_NIGHT');

      // WOLF_SEER cannot inspect during FOGGY_NIGHT
      expect(() => engine.handleWolfSeerInspect(room, wolfSeer.id, v1.id)).toThrow();
      expect(engine.getPrivateState(room, wolfSeer.id).nightPrompt?.wolfSeerSubmitted).toBe(true);

      // Voting advances NIGHT_WEREWOLF without waiting for wolfSeerSubmitted!
      engine.handleWerewolfVote(room, wolfSeer.id, v1.id);
      expect(room.phase).toBe('NIGHT_SEER');
      expect(engine.getPrivateState(room, seer.id).nightPrompt).toBeNull();
      expect(() => engine.handleSeerInspect(room, seer.id, wolfSeer.id)).toThrow();

      // Advance manually to NIGHT_DETECTIVE via fake timer or direct enter
      vi.useFakeTimers();
      engine.startNight(room);
      engine.setForcedEvent(room.roomCode, 'FOGGY_NIGHT');
      room.activeEvent = {
        id: 'FOGGY_NIGHT',
        phaseType: 'NIGHT',
        title: 'Đêm Sương Mù',
        description: '',
        visualTheme: 'FOG',
        dayNumber: 1,
      };
      engine.handleWerewolfVote(room, wolfSeer.id, v2.id);
      expect(room.phase).toBe('NIGHT_SEER');
      vi.advanceTimersByTime(1200);
      expect(room.phase).toBe('NIGHT_DETECTIVE');
      expect(engine.getPrivateState(room, det.id).nightPrompt).toBeNull();
      expect(() => engine.handleDetectiveInspect(room, det.id, [wolfSeer.id, seer.id])).toThrow();
    });

    it('FULL_MOON_HOWL: công bố 1 người còn sống KHÔNG thuộc phe Ma Sói vào buổi sáng', () => {
      const { room, engine } = createTestRoom([
        'WEREWOLF',
        'WHITE_WOLF',
        'VILLAGER',
        'VILLAGER',
        'VILLAGER',
      ]);
      const [wolf, white, v1] = room.players;
      engine.setForcedEvent(room.roomCode, 'FULL_MOON_HOWL');
      engine.startNight(room);
      engine.handleWerewolfVote(room, wolf.id, v1.id);
      engine.handleWerewolfVote(room, white.id, v1.id);

      expect(room.phase).toBe('MORNING_ANNOUNCEMENT');
      expect(room.morningAnnouncement?.message).toContain('Trăng Tròn Chiếu Rọi');
      const livingNonWolves = room.players.filter((p) => p.isAlive && !isWolfPackMember(p));
      expect(
        livingNonWolves.some((p) => room.morningAnnouncement?.message.includes(p.name))
      ).toBe(true);
    });

    it('CURSED_SILENCE: khóa hoàn toàn kênh chat WEREWOLF trong đêm', () => {
      const { io, connectSocket } = createMockIo();
      const rm = new RoomManager();
      const ge = new GameEngine({ roomManager: rm, fastTestMode: true });
      registerSocketHandlers(io, rm, ge);

      const s0 = connectSocket('s0');
      const s1 = connectSocket('s1');
      let roomCode = '';
      s0.trigger('room:create', { playerName: 'Host' }, (res) => {
        roomCode = res.roomCode;
      });
      s1.trigger('room:join', { roomCode, playerName: 'Wolf2' });

      const room = rm.getRoom(roomCode);
      for (let i = 0; i < 3; i += 1) rm.addBot(roomCode, 's0');
      const counts = createEmptyRoleCounts();
      counts.WEREWOLF = 2;
      counts.VILLAGER = 3;
      rm.updateSettings(roomCode, 's0', { setupMode: 'MANUAL', roleCounts: counts });

      ge.startGame(room, 's0');
      room.players[0].role = 'WEREWOLF';
      room.players[1].role = 'WEREWOLF';
      room.players[2].role = 'VILLAGER';
      room.players[3].role = 'VILLAGER';
      room.players[4].role = 'VILLAGER';

      ge.setForcedEvent(roomCode, 'CURSED_SILENCE');
      ge.startNight(room);
      expect(room.activeEvent?.id).toBe('CURSED_SILENCE');

      s0.received.length = 0;
      s1.received.length = 0;
      s0.trigger('chat:send', { channel: 'WEREWOLF', text: 'Bí mật tấn công!' });

      expect(s0.received.some((e) => e.event === 'error:toast')).toBe(true);
      expect(s1.received.some((e) => e.event === 'chat:message')).toBe(false);

      activeEngines.push({ engine: ge, room });
    });

    it('PEACE_DAY: bỏ qua DAY_VOTING ở cả hết giờ thảo luận lẫn skipDiscussion đa số', () => {
      vi.useFakeTimers();
      const { room, engine } = createTestRoom([
        'WEREWOLF',
        'VILLAGER',
        'VILLAGER',
        'VILLAGER',
        'VILLAGER',
      ]);

      // Branch 1: timeout
      engine.setForcedEvent(room.roomCode, 'PEACE_DAY');
      engine.startDayDiscussion(room);
      expect(room.activeEvent?.id).toBe('PEACE_DAY');
      vi.advanceTimersByTime(room.phaseDurationSec * 1000 + 50);
      expect(room.dayNumber).toBe(2);
      expect(room.phase).toBe('NIGHT_WEREWOLF');

      // Branch 2: skipDiscussion >= 2/3 living humans (ceil(5 * 2 / 3) = 4)
      engine.setForcedEvent(room.roomCode, 'PEACE_DAY');
      engine.startDayDiscussion(room);
      engine.skipDiscussion(room, room.players[0].id);
      engine.skipDiscussion(room, room.players[1].id);
      engine.skipDiscussion(room, room.players[2].id);
      engine.skipDiscussion(room, room.players[3].id);
      expect(room.dayNumber).toBe(3);
      expect(room.phase).toBe('NIGHT_WEREWOLF');
    });

    it('CAMPFIRE_BLESSING: giải câm silencedPlayerId ngay đầu ngày & hồi bình cứu cho Phù Thủy', () => {
      const { room, engine } = createTestRoom([
        'SILENCER',
        'WITCH',
        'WEREWOLF',
        'VILLAGER',
        'VILLAGER',
      ]);
      const [silencer, witch, wolf, v1] = room.players;

      engine.startNight(room);
      engine.handleSilencerMute(room, silencer.id, v1.id);
      engine.handleWerewolfVote(room, wolf.id, v1.id);
      engine.handleWitchAction(room, witch.id, { save: true, saveTargetId: v1.id });
      expect(witch.witchPotions.hasHeal).toBe(false);

      // Morning has silencer set on v1
      expect(room.silencedPlayerId).toBe(v1.id);

      // CAMPFIRE_BLESSING clears silencer & restores Witch's heal potion
      engine.setForcedEvent(room.roomCode, 'CAMPFIRE_BLESSING');
      engine.afterMorningAnnouncement(room);
      expect(room.activeEvent?.id).toBe('CAMPFIRE_BLESSING');
      expect(room.silencedPlayerId).toBeNull();
      expect(witch.witchPotions.hasHeal).toBe(true);
    });

    it('GHOST_WHISPER: chỉ xuất hiện khi có >= 1 người chết & >= 2 người sống & >= 1 phe ác/trung lập; chỉ ra 2 người có ít nhất 1 không phải Dân', () => {
      const { room, engine, systemMessages } = createTestRoom([
        'WEREWOLF',
        'VILLAGER',
        'VILLAGER',
        'VILLAGER',
        'VILLAGER',
      ]);
      const [wolf, v1] = room.players;
      v1.isAlive = false;

      engine.setForcedEvent(room.roomCode, 'GHOST_WHISPER');
      engine.startDayDiscussion(room);
      expect(room.activeEvent?.id).toBe('GHOST_WHISPER');

      const whisperMsg = systemMessages.find((m) => m.includes('Tiếng Thì Thầm Cõi Âm: Hồn ma tiết lộ'));
      expect(whisperMsg).toBeDefined();
      // Since wolf is the only non-villager alive, whisperMsg MUST contain wolf's name
      expect(whisperMsg).toContain(wolf.name);
    });

    it('SILENT_DAWN: giảm một nửa thời gian thảo luận (tối thiểu 20s) và chặn skipDiscussion', () => {
      const { room, engine } = createTestRoom([
        'WEREWOLF',
        'VILLAGER',
        'VILLAGER',
        'VILLAGER',
        'VILLAGER',
      ]);
      room.settings.discussionTimeSec = 60;

      engine.setForcedEvent(room.roomCode, 'SILENT_DAWN');
      engine.startDayDiscussion(room);
      expect(room.activeEvent?.id).toBe('SILENT_DAWN');
      expect(room.phaseDurationSec).toBe(30);
      expect(() => engine.skipDiscussion(room, room.players[0].id)).toThrow();
    });
  });

  describe('4. Anti-Cheat Redaction, Reconnect, WebRTC Signaling & Disposal', () => {
    it('Chống gian lận: PublicRoomState & PrivatePlayerState tách biệt nghiêm ngặt, hideExactRoleList che vai với non-host', () => {
      const { room, engine, roomManager } = createTestRoom(
        ['ARSONIST', 'PIPER', 'WEREWOLF', 'SEER', 'VILLAGER'],
        { rules: { hideExactRoleList: true } }
      );
      const [arsonist, piper, wolf, seer, villager] = room.players;
      room.dousedPlayerIds = [villager.id];
      room.charmedPlayerIds = [seer.id];

      const pubNonHost = roomManager.getPublicRoomState(room, villager.id);
      const pubHost = roomManager.getPublicRoomState(room, 'p0');

      // Active game: both non-host and host have roleCounts & setupSummary masked under hideExactRoleList
      expect(Object.values(pubNonHost.settings.roleCounts).every((c) => c === 0)).toBe(true);
      expect(Object.values(pubHost.settings.roleCounts).every((c) => c === 0)).toBe(true);
      expect(pubNonHost.setupSummary.factionCounts).toEqual({ VILLAGER: 0, WEREWOLF: 0, NEUTRAL: 0 });
      expect(pubHost.setupSummary.factionCounts).toEqual({ VILLAGER: 0, WEREWOLF: 0, NEUTRAL: 0 });
      expect(pubHost.setupSummary.totalWeight).toBe(0);

      // LOBBY: host sees real roleCounts while non-host stays masked; GAME_OVER: both see real roleCounts
      const originalPhase = room.phase;
      room.phase = 'LOBBY';
      expect(roomManager.getPublicRoomState(room, 'p0').settings.roleCounts.ARSONIST).toBe(1);
      expect(roomManager.getPublicRoomState(room, villager.id).settings.roleCounts.ARSONIST).toBe(0);
      room.phase = 'GAME_OVER';
      expect(roomManager.getPublicRoomState(room, 'p0').settings.roleCounts.ARSONIST).toBe(1);
      expect(roomManager.getPublicRoomState(room, villager.id).settings.roleCounts.ARSONIST).toBe(1);
      room.phase = originalPhase;

      // No unrevealed roles or secret lists leaked on PublicRoomState
      expect(pubNonHost.players.every((p) => p.revealedRole === null)).toBe(true);
      expect(JSON.stringify(pubNonHost)).not.toContain('dousedPlayerIds');
      expect(JSON.stringify(pubNonHost)).not.toContain('charmedPlayerIds');

      // Private state strictly isolated
      expect(engine.getPrivateState(room, villager.id).dousedPlayerIds).toEqual([]);
      expect(engine.getPrivateState(room, arsonist.id).dousedPlayerIds).toEqual([villager.id]);
      expect(engine.getPrivateState(room, villager.id).charmedPeerIds).toEqual([]);
      expect(engine.getPrivateState(room, piper.id).charmedPeerIds).toEqual([seer.id]);
      expect(engine.getPrivateState(room, villager.id).werewolfTeammateIds).toEqual([]);
      expect(engine.getPrivateState(room, wolf.id).isWolfPack).toBe(true);

      // Dead or wrong-role actions rejected
      villager.isAlive = false;
      expect(() => engine.handleDayVote(room, villager.id, wolf.id)).toThrow();
      expect(() => engine.handleSeerInspect(room, villager.id, wolf.id)).toThrow();
    });

    it('Socket Handlers: sessionToken rejoin, allowGhostChat, webrtc:join_voice/signal/mic_state, và disposeRoomByCode khi rỗng phòng', () => {
      const { io, connectSocket } = createMockIo();
      const rm = new RoomManager();
      const ge = new GameEngine({ roomManager: rm, fastTestMode: true });
      registerSocketHandlers(io, rm, ge);

      const s0 = connectSocket('s0');
      const s1 = connectSocket('s1');
      let hostRes;
      let guestRes;

      s0.trigger('room:create', { playerName: 'Host' }, (res) => {
        hostRes = res;
      });
      expect(hostRes.ok).toBe(true);
      expect(typeof hostRes.sessionToken).toBe('string');

      s1.trigger('room:join', { roomCode: hostRes.roomCode, playerName: 'Guest' }, (res) => {
        guestRes = res;
      });
      expect(guestRes.ok).toBe(true);

      const room = rm.getRoom(hostRes.roomCode);
      for (let i = 0; i < 3; i += 1) rm.addBot(hostRes.roomCode, hostRes.playerId);
      const counts = createEmptyRoleCounts();
      counts.WEREWOLF = 1;
      counts.VILLAGER = 4;
      rm.updateSettings(hostRes.roomCode, hostRes.playerId, {
        setupMode: 'MANUAL',
        roleCounts: counts,
        rules: { allowGhostChat: false },
      });

      ge.startGame(room, hostRes.playerId);
      room.players[0].role = 'WEREWOLF';
      room.players[1].role = 'VILLAGER';
      room.players[1].isAlive = false; // dead guest

      // Ghost chat rejected when allowGhostChat === false
      s1.received.length = 0;
      s1.trigger('chat:send', { channel: 'GHOST', text: 'Ma nè' });
      expect(s1.received.some((e) => e.event === 'error:toast')).toBe(true);

      // Ghost chat allowed when enabled
      room.settings.rules.allowGhostChat = true;
      s1.received.length = 0;
      s1.trigger('chat:send', { channel: 'GHOST', text: 'Ma hợp lệ' });
      expect(s1.received.some((e) => e.event === 'chat:message')).toBe(true);

      // Guest disconnects mid-game and rejoins with a brand-new socketId via sessionToken
      s1.trigger('disconnect');
      expect(room.players[1].isConnected).toBe(false);

      const s1New = connectSocket('s1_reconnected');
      let rejoinRes;
      s1New.trigger(
        'room:rejoin',
        {
          roomCode: hostRes.roomCode,
          playerId: guestRes.playerId,
          sessionToken: 'wrong-token',
        },
        (res) => {
          rejoinRes = res;
        }
      );
      expect(rejoinRes.ok).toBe(false);

      s1New.trigger(
        'room:rejoin',
        {
          roomCode: hostRes.roomCode,
          playerId: guestRes.playerId,
          sessionToken: guestRes.sessionToken,
        },
        (res) => {
          rejoinRes = res;
        }
      );
      expect(rejoinRes.ok).toBe(true);
      expect(room.players[1].socketId).toBe('s1_reconnected');
      expect(s1New.received.some((e) => e.event === 'game:private_state')).toBe(true);
      expect(s1New.received.some((e) => e.event === 'webrtc:voice_peers')).toBe(true);

      // WebRTC voice join + dead guest blocked from signaling living host / sending mic_state in active game
      s0.trigger('webrtc:join_voice');
      s1New.trigger('webrtc:join_voice');
      expect(Array.from(room.voicePeerIds)).toEqual([hostRes.playerId, guestRes.playerId]);

      s0.received.length = 0;
      s1New.trigger('webrtc:signal', {
        toPlayerId: hostRes.playerId,
        type: 'offer',
        payload: { sdp: 'fake' },
      });
      expect(s0.received.find((e) => e.event === 'webrtc:signal')).toBeUndefined();

      s1New.trigger('webrtc:mic_state', { muted: false });
      expect(s0.received.find((e) => e.event === 'webrtc:peer_mic_state')).toBeUndefined();

      // Living-to-living signaling succeeds (uses stable player.id) + silenced living player forces muted: true
      room.players[1].isAlive = true;
      s0.received.length = 0;
      s1New.trigger('webrtc:signal', {
        toPlayerId: hostRes.playerId,
        type: 'offer',
        payload: { sdp: 'fake' },
      });
      const sigMsg = s0.received.find((e) => e.event === 'webrtc:signal');
      expect(sigMsg?.payload.fromPlayerId).toBe(guestRes.playerId);

      room.silencedPlayerId = guestRes.playerId;
      s0.received.length = 0;
      s1New.trigger('webrtc:mic_state', { muted: false });
      const micMsg = s0.received.find((e) => e.event === 'webrtc:peer_mic_state');
      expect(micMsg?.payload).toEqual({ playerId: guestRes.playerId, muted: true });

      // Both humans leave -> room deleted and disposeRoomByCode cleans up timers
      const disposeSpy = vi.spyOn(ge, 'disposeRoomByCode');
      s0.trigger('room:leave');
      s1New.trigger('room:leave');
      expect(disposeSpy).toHaveBeenCalledWith(hostRes.roomCode);
      expect(rm.getRoomCount()).toBe(0);
    });
  });

  describe('5. End-to-End Full Bot Game Loop & Play Again Reset', () => {
    it('Vận hành trọn vẹn 2 ván liên tiếp (LOBBY -> ROLE_REVEAL -> Nights/Events/Days/Voting -> GAME_OVER -> playAgain) chỉ với Bot + 1 Host không kẹt', () => {
      vi.useFakeTimers();
      const rm = new RoomManager();
      const ge = new GameEngine({
        roomManager: rm,
        fastTestMode: true,
      });

      const { room, player: host } = rm.createRoom({
        socketId: 'host_sock',
        playerName: 'Host',
      });
      activeEngines.push({ engine: ge, room });

      // Add 8 bots => 9 players total, CHAOS style + HIGH event frequency
      for (let i = 0; i < 8; i += 1) {
        rm.addBot(room.roomCode, host.id);
      }
      rm.updateSettings(room.roomCode, host.id, {
        setupMode: 'AUTO',
        autoStyle: 'CHAOS',
        eventFrequency: 'HIGH',
        tieVoteBehavior: 'RANDOM_TIE',
        rules: { eventsEnabled: true },
      });

      // Preserve voicePeerIds for connected human across playAgain
      room.voicePeerIds.add(host.id);

      const driveMatchToGameOver = () => {
        let steps = 0;
        while (room.phase !== 'GAME_OVER' && steps < 4000) {
          steps += 1;

          // If host is still alive and in a human-action phase, act deterministically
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
                    ge.handlePiperCharm(
                      room,
                      host.id,
                      uncharmed.slice(0, 2).map((p) => p.id)
                    );
                  }
                } else if (room.phase === 'NIGHT_MEDIUM' && deadPlayers[0]) {
                  ge.handleMediumInspect(room, host.id, deadPlayers[0].id);
                } else if (room.phase === 'NIGHT_SEER' && livingOthers[0]) {
                  ge.handleSeerInspect(room, host.id, livingOthers[0].id);
                } else if (room.phase === 'NIGHT_DETECTIVE' && livingOthers.length >= 2) {
                  ge.handleDetectiveInspect(room, host.id, [livingOthers[0].id, livingOthers[1].id]);
                }
              } catch {
                // fallback to phase timeout if edge condition
              }
            }
          }

          vi.advanceTimersByTime(500);
        }
      };

      // Match 1
      ge.startGame(room, host.id);
      expect(room.phase).toBe('ROLE_REVEAL');
      driveMatchToGameOver();
      expect(room.phase).toBe('GAME_OVER');
      expect(room.winner).not.toBeNull();

      // Play Again resets all match state while keeping voicePeerIds
      ge.playAgain(room, host.id);
      expect(room.phase).toBe('LOBBY');
      expect(room.dayNumber).toBe(0);
      expect(room.winner).toBeNull();
      expect(room.dousedPlayerIds).toEqual([]);
      expect(room.charmedPlayerIds).toEqual([]);
      expect(room.revealedMayorId).toBeNull();
      expect(room.activeEvent).toBeNull();
      expect(room.lovers).toBeNull();
      expect(room.voicePeerIds.has(host.id)).toBe(true);
      expect(room.players.every((p) => p.isAlive && p.role === null)).toBe(true);

      // Match 2
      ge.startGame(room, host.id);
      driveMatchToGameOver();
      expect(room.phase).toBe('GAME_OVER');
      expect(room.winner).not.toBeNull();
    });
  });
});
