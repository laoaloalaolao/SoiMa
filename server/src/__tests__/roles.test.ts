import { describe, it, expect, afterEach } from 'vitest';
import { RoomManager } from '../roomManager.js';
import { GameEngine } from '../gameEngine.js';
import {
  areVillagerPowersDisabled,
  evaluateWinCondition,
  getEffectiveFaction,
  getPlayerVoteWeight,
  isMixedFactionLovers,
  isWolfPackMember,
} from '../roles.js';
import { DEFAULT_RULE_MODIFIERS, GAME_EVENTS, createEmptyRoleCounts } from '../constants.js';
import type { RoleId, RoomStateInternal, SeerResult } from '../types.js';

function createTestRoom(roles: RoleId[]) {
  const roomManager = new RoomManager();
  const seerResults: SeerResult[] = [];
  const engine = new GameEngine({
    roomManager,
    fastTestMode: true,
    onSeerResult: (_sid, res) => seerResults.push(res),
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
  for (const r of roles) counts[r] += 1;
  roomManager.updateSettings(room.roomCode, 'p0', {
    setupMode: 'MANUAL',
    roleCounts: counts,
    eventFrequency: 'OFF',
    rules: { ...DEFAULT_RULE_MODIFIERS, eventsEnabled: false },
  });

  engine.startGame(room, 'p0');
  // Assign deterministic roles for unit testing
  room.players.forEach((p, idx) => {
    p.role = roles[idx];
    p.isAlive = true;
    p.turnedWerewolf = false;
    p.elderLives = 2;
    p.hasAlphaCurse = true;
  });

  return { room, engine, roomManager, seerResults };
}

const activeEngines: Array<{ engine: GameEngine; room: RoomStateInternal }> = [];

afterEach(() => {
  while (activeEngines.length > 0) {
    const item = activeEngines.pop();
    if (item) item.engine.disposeRoom(item.room);
  }
});

describe('Extended Roles & DeathResolutionQueue', () => {
  it('(a) Ma Sói cắn Bán Sói (CURSED): không chết, chuyển sang phe Ma Sói từ đêm sau & đổi kết quả soi Tiên Tri', () => {
    const { room, engine, seerResults } = createTestRoom([
      'WEREWOLF',
      'CURSED',
      'SEER',
      'VILLAGER',
      'VILLAGER',
    ]);
    activeEngines.push({ engine, room });

    const wolf = room.players[0];
    const cursed = room.players[1];
    const seer = room.players[2];

    // Start Night 1
    engine.startNight(room);
    expect(room.phase).toBe('NIGHT_WEREWOLF');
    expect(getEffectiveFaction(cursed)).toBe('VILLAGER');
    expect(isWolfPackMember(cursed)).toBe(false);

    // Werewolf bites Cursed -> auto advances to NIGHT_SEER in fastTestMode
    engine.handleWerewolfVote(room, wolf.id, cursed.id);
    expect(room.phase).toBe('NIGHT_SEER');

    // Seer inspects Cursed BEFORE night resolves -> still Good (Thiện)
    engine.handleSeerInspect(room, seer.id, cursed.id);
    expect(seerResults[0]?.isWerewolf).toBe(false);

    // Morning resolves: Cursed did NOT die, but turned into Werewolf!
    expect(room.phase).toBe('MORNING_ANNOUNCEMENT');
    expect(cursed.isAlive).toBe(true);
    expect(cursed.turnedWerewolf).toBe(true);
    expect(getEffectiveFaction(cursed)).toBe('WEREWOLF');
    expect(isWolfPackMember(cursed)).toBe(true);
    expect(room.morningAnnouncement?.killedIds).toEqual([]);

    // Night 2: Cursed wakes up with Werewolves and Seer now sees Evil (Ác)
    room.dayNumber = 2;
    engine.startNight(room);
    expect(room.phase).toBe('NIGHT_WEREWOLF');
    engine.handleWerewolfVote(room, wolf.id, room.players[3].id);
    engine.handleWerewolfVote(room, cursed.id, room.players[3].id);
    expect(room.phase).toBe('NIGHT_SEER');

    engine.handleSeerInspect(room, seer.id, cursed.id);
    expect(seerResults[1]?.isWerewolf).toBe(true);
  });

  it('(b) Thợ Săn bị treo cổ -> tạm dừng HUNTER_SHOT -> bắn trúng 1 nửa Cặp Đôi -> nửa kia chết theo (HEARTBREAK)', () => {
    const { room, engine } = createTestRoom([
      'CUPID',
      'HUNTER',
      'WEREWOLF',
      'VILLAGER',
      'VILLAGER',
      'VILLAGER',
    ]);
    activeEngines.push({ engine, room });

    const cupid = room.players[0];
    const hunter = room.players[1];
    const loverA = room.players[3];
    const loverB = room.players[4];

    // Night 1: Cupid links loverA and loverB
    engine.startNight(room);
    expect(room.phase).toBe('NIGHT_CUPID');
    engine.handleCupidLink(room, cupid.id, [loverA.id, loverB.id]);
    expect(room.lovers).toEqual([loverA.id, loverB.id]);

    // Jump to Day 1 Voting and lynch Hunter
    engine.startDayVoting(room);
    for (const p of room.players) {
      engine.handleDayVote(room, p.id, p.id === hunter.id ? 'SKIP' : hunter.id);
    }

    // Queue pauses at HUNTER_SHOT!
    expect(room.phase).toBe('HUNTER_SHOT');
    expect(hunter.isAlive).toBe(false);
    expect(loverA.isAlive).toBe(true);
    expect(loverB.isAlive).toBe(true);

    // Hunter shoots loverA -> DeathResolutionQueue kills loverA AND cascades HEARTBREAK to loverB
    engine.handleHunterShot(room, hunter.id, loverA.id);

    expect(loverA.isAlive).toBe(false);
    expect(loverB.isAlive).toBe(false);
    expect(room.activeHunterShotEffect?.hunterId).toBe(hunter.id);
    expect(room.activeHunterShotEffect?.targetId).toBe(loverA.id);
    expect(room.phase).toBe('VOTE_RESULT');
  });

  it('(c) Thằng Ngố (TANNER) bị treo cổ ban ngày thắng ngay lập tức; chết ban đêm thì không thắng', () => {
    // Case 1: Lynched during day -> immediate win
    const { room: room1, engine: engine1 } = createTestRoom([
      'TANNER',
      'WEREWOLF',
      'VILLAGER',
      'VILLAGER',
      'VILLAGER',
    ]);
    activeEngines.push({ engine: engine1, room: room1 });

    const tanner1 = room1.players[0];
    engine1.startDayVoting(room1);
    for (const p of room1.players) {
      engine1.handleDayVote(room1, p.id, p.id === tanner1.id ? 'SKIP' : tanner1.id);
    }

    expect(tanner1.isAlive).toBe(false);
    expect(room1.phase).toBe('GAME_OVER');
    expect(room1.winner?.faction).toBe('NEUTRAL');
    expect(room1.winner?.winnerIds).toContain(tanner1.id);

    // Case 2: Killed at night -> does NOT win
    const { room: room2, engine: engine2 } = createTestRoom([
      'TANNER',
      'WEREWOLF',
      'VILLAGER',
      'VILLAGER',
      'VILLAGER',
    ]);
    activeEngines.push({ engine: engine2, room: room2 });

    const tanner2 = room2.players[0];
    const wolf2 = room2.players[1];
    engine2.startNight(room2);
    engine2.handleWerewolfVote(room2, wolf2.id, tanner2.id);

    expect(tanner2.isAlive).toBe(false);
    expect(room2.tannerWinnerId).toBeNull();
    expect(room2.phase).toBe('MORNING_ANNOUNCEMENT');
    expect(evaluateWinCondition(room2)).toBeNull();
  });

  it('Già Làng (ELDER) chịu 2 cú cắn Sói & mất kỹ năng phe Dân khi bị Dân treo cổ', () => {
    const { room, engine } = createTestRoom([
      'WEREWOLF',
      'ELDER',
      'BODYGUARD',
      'VILLAGER',
      'VILLAGER',
    ]);
    activeEngines.push({ engine, room });

    const wolf = room.players[0];
    const elder = room.players[1];
    const bg = room.players[2];

    // Night 1: Wolf bites Elder -> survives silently with 1 life left
    room.settings.rules.bodyguardCanSelfProtect = true;
    engine.startNight(room);
    engine.handleBodyguardProtect(room, bg.id, bg.id);
    engine.handleWerewolfVote(room, wolf.id, elder.id);

    expect(elder.isAlive).toBe(true);
    expect(elder.elderLives).toBe(1);

    // Day 1: Village lynches Elder -> Villager powers disabled from Night 2
    engine.startDayVoting(room);
    for (const p of room.players) {
      engine.handleDayVote(room, p.id, p.id === elder.id ? 'SKIP' : elder.id);
    }
    expect(elder.isAlive).toBe(false);
    expect(room.villagerPowersDisabledFromNight).toBe(2);

    room.dayNumber = 2;
    expect(areVillagerPowersDisabled(room)).toBe(true);
  });

  it('Rule Modifiers: Phù Thủy không được dùng cả 2 bình cùng đêm & Bảo Vệ không được tự bảo vệ khi tắt', () => {
    const { room, engine, roomManager } = createTestRoom([
      'BODYGUARD',
      'WEREWOLF',
      'WITCH',
      'VILLAGER',
      'VILLAGER',
    ]);
    activeEngines.push({ engine, room });

    room.settings.rules.bodyguardCanSelfProtect = false;
    room.settings.rules.witchCanUseBothPotionsSameNight = false;

    const bg = room.players[0];
    const wolf = room.players[1];
    const witch = room.players[2];
    const v1 = room.players[3];
    const v2 = room.players[4];

    engine.startNight(room);
    expect(() => engine.handleBodyguardProtect(room, bg.id, bg.id)).toThrow();
    engine.handleBodyguardProtect(room, bg.id, v2.id);
    engine.handleWerewolfVote(room, wolf.id, v1.id);

    expect(room.phase).toBe('NIGHT_WITCH');
    expect(() =>
      engine.handleWitchAction(room, witch.id, {
        save: true,
        saveTargetId: v1.id,
        poisonTargetId: v2.id,
      })
    ).toThrow();
    expect(roomManager.getRoom(room.roomCode)).toBeDefined();
  });

  it('Ưu tiên thắng thua: Cặp Đôi khác phe (1 Sói + 1 Dân) thắng khi là 2 người cuối cùng', () => {
    const { room, engine } = createTestRoom([
      'WEREWOLF',
      'VILLAGER',
      'VILLAGER',
      'VILLAGER',
      'VILLAGER',
    ]);
    activeEngines.push({ engine, room });

    room.lovers = [room.players[0].id, room.players[1].id];
    room.players[2].isAlive = false;
    room.players[3].isAlive = false;
    room.players[4].isAlive = false;

    const winner = evaluateWinCondition(room);
    expect(winner?.faction).toBe('LOVERS');
  });

  it('getPlayerVoteWeight: Thị Trưởng x2, Ngày Phán Quyết x2 (tổng x4), và Già Làng mất quyền ép về x1', () => {
    const { room, engine } = createTestRoom([
      'MAYOR',
      'WEREWOLF',
      'VILLAGER',
      'VILLAGER',
      'VILLAGER',
    ]);
    activeEngines.push({ engine, room });

    const mayor = room.players[0];
    const villager = room.players[2];

    expect(getPlayerVoteWeight(room, mayor)).toBe(1);
    expect(getPlayerVoteWeight(room, villager)).toBe(1);

    room.revealedMayorId = mayor.id;
    expect(getPlayerVoteWeight(room, mayor)).toBe(2);
    expect(getPlayerVoteWeight(room, villager)).toBe(1);

    room.activeEvent = { ...GAME_EVENTS.DOUBLE_VOTE_DAY, dayNumber: 1 };
    expect(getPlayerVoteWeight(room, mayor)).toBe(4);
    expect(getPlayerVoteWeight(room, villager)).toBe(2);

    room.dayNumber = 2;
    room.villagerPowersDisabledFromNight = 2;
    expect(getPlayerVoteWeight(room, mayor)).toBe(2);

    room.activeEvent = null;
    expect(getPlayerVoteWeight(room, mayor)).toBe(1);
  });

  it('isMixedFactionLovers & thứ tự ưu tiên evaluateWinCondition (Sói Trắng chặn thắng phe Sói)', () => {
    const { room, engine } = createTestRoom([
      'WHITE_WOLF',
      'WEREWOLF',
      'SHADOW_WOLF',
      'PIPER',
      'VILLAGER',
    ]);
    activeEngines.push({ engine, room });

    const whiteWolf = room.players[0];
    const wolf = room.players[1];
    const shadowWolf = room.players[2];
    const piper = room.players[3];
    const villager = room.players[4];

    // WHITE_WOLF (NEUTRAL) + WEREWOLF (WEREWOLF) IS mixed-faction lovers
    room.lovers = [whiteWolf.id, wolf.id];
    expect(isMixedFactionLovers(room)).toBe(true);

    // WEREWOLF + SHADOW_WOLF is NOT mixed-faction lovers
    room.lovers = [wolf.id, shadowWolf.id];
    expect(isMixedFactionLovers(room)).toBe(false);
    room.lovers = null;

    // While WHITE_WOLF is alive, WEREWOLF team win NEVER triggers (even if wolves outnumber non-wolves)
    piper.isAlive = false;
    villager.isAlive = false;
    expect(evaluateWinCondition(room)).toBeNull();

    // Even when only WHITE_WOLF + 1 VILLAGER remain, WEREWOLF team win must NOT trigger
    wolf.isAlive = false;
    shadowWolf.isAlive = false;
    villager.isAlive = true;
    expect(evaluateWinCondition(room)).toBeNull();

    // When WHITE_WOLF is sole survivor -> WHITE_WOLF NEUTRAL solo win
    villager.isAlive = false;
    const wwWin = evaluateWinCondition(room);
    expect(wwWin?.faction).toBe('NEUTRAL');
    expect(wwWin?.winnerIds).toEqual([whiteWolf.id]);
  });
});
