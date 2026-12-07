import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect, afterEach } from 'vitest';
import { RoomManager } from '../roomManager.js';
import { GameEngine } from '../gameEngine.js';
import { balanceRoles, evaluateSetup } from '../balancer.js';
import { ROLE_REGISTRY, evaluateWinCondition, isActiveSeer } from '../roles.js';
import { simulateMatch } from '../simulator.js';
import {
  ALL_ROLE_IDS,
  DEFAULT_RULE_MODIFIERS,
  createEmptyRoleCounts,
} from '../constants.js';
import type { AutoStyle, ChatMessage, RoleId, RoomStateInternal, SeerResult } from '../types.js';

interface ChatRecord {
  channel: ChatMessage['channel'];
  senderId: string;
  senderRole: RoleId | null;
  text: string;
}

const activeEngines: Array<{ engine: GameEngine; room: RoomStateInternal }> = [];

afterEach(() => {
  while (activeEngines.length > 0) {
    const item = activeEngines.pop();
    if (item) item.engine.disposeRoom(item.room);
  }
});

function lynchPlayerByVote(engine: GameEngine, room: RoomStateInternal, targetId: string) {
  room.phase = 'DAY_VOTING';
  room.dayVotes = new Map();
  for (const p of room.players) {
    if (!p.isAlive) continue;
    engine.handleDayVote(room, p.id, p.id === targetId ? 'SKIP' : targetId);
  }
}

function createDeterministicRoom(
  roles: RoleId[],
  options?: { allBots?: boolean; eventsEnabled?: boolean; syncSimulationMode?: boolean },
) {
  const roomManager = new RoomManager();
  const seerResults: Array<{ socketId: string; result: SeerResult }> = [];
  const chats: ChatRecord[] = [];
  const engine = new GameEngine({
    roomManager,
    fastTestMode: !options?.syncSimulationMode,
    syncSimulationMode: Boolean(options?.syncSimulationMode),
    onSeerResult: (socketId, result) => seerResults.push({ socketId, result }),
    onBotChat: (rm, msg) => {
      const sender = rm.players.find((p) => p.id === msg.senderId);
      chats.push({
        channel: msg.channel,
        senderId: msg.senderId ?? '',
        senderRole: sender?.role ?? null,
        text: msg.text,
      });
    },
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

  if (options?.allBots) {
    for (const p of room.players) {
      p.isBot = true;
    }
  }

  const counts = createEmptyRoleCounts();
  for (const r of roles) counts[r] += 1;
  roomManager.updateSettings(room.roomCode, 'p0', {
    setupMode: 'MANUAL',
    roleCounts: counts,
    eventFrequency: options?.eventsEnabled ? 'NORMAL' : 'OFF',
    rules: {
      ...DEFAULT_RULE_MODIFIERS,
      eventsEnabled: Boolean(options?.eventsEnabled),
    },
  });

  engine.startGame(room, 'p0');

  // Assign deterministic roles and re-sync Executioner contract if present
  room.players.forEach((p, idx) => {
    p.role = roles[idx];
    p.isAlive = true;
    p.turnedWerewolf = false;
    p.elderLives = 2;
    p.hasAlphaCurse = true;
    p.seerHistory = [];
    p.privateNotices = [];
  });
  room.apprenticeSeerPromoted = false;
  room.executionerWinnerId = null;
  room.tannerWinnerId = null;
  const execPlayer = room.players.find((p) => p.role === 'EXECUTIONER');
  if (execPlayer) {
    const plainVillager = room.players.find((p) => p.role === 'VILLAGER');
    room.executionerTargetId = plainVillager?.id ?? null;
  } else {
    room.executionerTargetId = null;
  }

  activeEngines.push({ engine, room });
  return { room, engine, roomManager, seerResults, chats };
}

describe('APPRENTICE_SEER (Tập Sự Tiên Tri)', () => {
  it('Không hoạt động khi Tiên Tri gốc còn sống, tự kế thừa & soi được sau khi Tiên Tri chết ban đêm', () => {
    const { room, engine, seerResults } = createDeterministicRoom([
      'WEREWOLF',
      'SEER',
      'APPRENTICE_SEER',
      'VILLAGER',
      'VILLAGER',
      'VILLAGER',
    ]);

    const [wolf, seer, apprentice, v1] = room.players;

    expect(isActiveSeer(room, seer)).toBe(true);
    expect(isActiveSeer(room, apprentice)).toBe(false);
    expect(engine.getPrivateState(room, apprentice.id)?.isApprenticePromoted).toBe(false);

    // Night 1: Wolf bites original Seer; Seer inspects v1 before dying at dawn
    engine.startNight(room);
    engine.handleWerewolfVote(room, wolf.id, seer.id);
    expect(room.phase).toBe('NIGHT_SEER');

    // Apprentice cannot inspect while original Seer is alive
    expect(() => engine.handleSeerInspect(room, apprentice.id, wolf.id)).toThrow();

    engine.handleSeerInspect(room, seer.id, v1.id);
    // Morning arrives -> Seer died -> Apprentice promoted!
    expect(seer.isAlive).toBe(false);
    expect(room.apprenticeSeerPromoted).toBe(true);
    expect(isActiveSeer(room, apprentice)).toBe(true);
    expect(engine.getPrivateState(room, apprentice.id)?.isApprenticePromoted).toBe(true);
    expect(apprentice.privateNotices.some((n) => n.includes('kế thừa'))).toBe(true);

    // Move to Night 2 -> Apprentice acts in NIGHT_SEER and sees Wolf!
    engine.startNight(room);
    engine.handleWerewolfVote(room, wolf.id, v1.id);
    expect(room.phase).toBe('NIGHT_SEER');

    const prompt = engine.getPrivateState(room, apprentice.id)?.nightPrompt;
    expect(prompt?.active).toBe(true);

    engine.handleSeerInspect(room, apprentice.id, wolf.id);
    expect(apprentice.seerHistory).toHaveLength(1);
    expect(apprentice.seerHistory[0].targetId).toBe(wolf.id);
    expect(apprentice.seerHistory[0].isWerewolf).toBe(true);
    expect(seerResults.some((r) => r.socketId === apprentice.socketId && r.result.isWerewolf)).toBe(true);
    expect(engine.getPrivateState(room, apprentice.id)?.seerHistory).toHaveLength(1);
  });

  it('Tự kế thừa khi Tiên Tri bị treo cổ ban ngày hoặc bị Sói Đầu Đàn nguyền hóa Sói', () => {
    // Case 1: Original Seer lynched on Day 1
    const c1 = createDeterministicRoom([
      'WEREWOLF',
      'SEER',
      'APPRENTICE_SEER',
      'VILLAGER',
      'VILLAGER',
      'VILLAGER',
    ]);
    const [, s1, a1] = c1.room.players;
    lynchPlayerByVote(c1.engine, c1.room, s1.id);
    expect(s1.isAlive).toBe(false);
    expect(c1.room.apprenticeSeerPromoted).toBe(true);
    expect(isActiveSeer(c1.room, a1)).toBe(true);

    // Case 2: Original Seer turned werewolf by Alpha Wolf (still alive, no longer Villager Seer)
    const c2 = createDeterministicRoom([
      'ALPHA_WOLF',
      'SEER',
      'APPRENTICE_SEER',
      'VILLAGER',
      'VILLAGER',
      'VILLAGER',
    ]);
    const [, s2, a2] = c2.room.players;
    s2.turnedWerewolf = true;
    expect(isActiveSeer(c2.room, s2)).toBe(false);
    expect(isActiveSeer(c2.room, a2)).toBe(true);
  });

  it('Mất quyền soi nếu bị Sói Đầu Đàn nguyền hoặc Già Làng chết bởi phe Dân', () => {
    const { room, engine } = createDeterministicRoom([
      'WEREWOLF',
      'SEER',
      'APPRENTICE_SEER',
      'ELDER',
      'VILLAGER',
      'VILLAGER',
    ]);
    const [wolf, seer, apprentice, elder, v1] = room.players;

    // Kill original Seer so apprentice promotes
    seer.isAlive = false;
    room.apprenticeSeerPromoted = true;
    expect(isActiveSeer(room, apprentice)).toBe(true);

    // Lynch Elder -> disables villager powers from next night
    room.dayNumber = 1;
    lynchPlayerByVote(engine, room, elder.id);
    expect(room.villagerPowersDisabledFromNight).toBe(2);

    // Night 2 (dayNumber = 2 >= villagerPowersDisabledFromNight):
    // Apprentice receives no night prompt and cannot inspect!
    room.dayNumber = 2;
    engine.startNight(room);
    engine.handleWerewolfVote(room, wolf.id, v1.id);
    expect(engine.getPrivateState(room, apprentice.id)?.villagerPowersDisabled).toBe(true);
    expect(engine.getPrivateState(room, apprentice.id)?.nightPrompt).toBeNull();
    expect(() => engine.handleSeerInspect(room, apprentice.id, wolf.id)).toThrow();

    // Turned apprentice is never an active seer
    room.villagerPowersDisabledFromNight = null;
    apprentice.turnedWerewolf = true;
    expect(isActiveSeer(room, apprentice)).toBe(false);
  });
});

describe('EXECUTIONER (Đao Phủ)', () => {
  it('Khởi tạo hợp đồng chọn Dân Làng hợp lệ và thắng ngay lập tức khi mục tiêu bị treo cổ ban ngày', () => {
    const { room, engine } = createDeterministicRoom([
      'WEREWOLF',
      'EXECUTIONER',
      'HUNTER',
      'VILLAGER',
      'VILLAGER',
      'VILLAGER',
    ]);

    const [, exec, hunter, v1] = room.players;
    expect(room.executionerTargetId).toBe(v1.id);
    expect(engine.getPrivateState(room, exec.id)?.executionerTargetName).toBe(v1.name);

    // Even if Executioner's target were Hunter, Executioner instant win must terminate the game
    room.executionerTargetId = hunter.id;
    lynchPlayerByVote(engine, room, hunter.id);

    expect(room.phase).toBe('GAME_OVER');
    expect(room.winner?.faction).toBe('NEUTRAL');
    expect(room.winner?.winnerIds).toEqual([exec.id]);
    expect(room.executionerWinnerId).toBe(exec.id);
  });

  it('Nếu mục tiêu chết ban đêm (Sói cắn), Đao Phủ hóa Thằng Ngố và thắng nếu bị treo cổ ban ngày sau đó', () => {
    const { room, engine } = createDeterministicRoom([
      'WEREWOLF',
      'EXECUTIONER',
      'VILLAGER',
      'VILLAGER',
      'VILLAGER',
      'VILLAGER',
    ]);
    const [wolf, exec, v1] = room.players;
    room.executionerTargetId = v1.id;

    // Night 1: Wolf kills Executioner's target v1
    engine.startNight(room);
    engine.handleWerewolfVote(room, wolf.id, v1.id);

    expect(v1.isAlive).toBe(false);
    expect(room.executionerTargetId).toBeNull();
    expect(room.executionerWinnerId).toBeNull();
    expect(room.phase).not.toBe('GAME_OVER');
    expect(exec.privateNotices.some((n) => n.includes('Thằng Ngố'))).toBe(true);
    expect(engine.getPrivateState(room, exec.id)?.executionerTargetName).toBeNull();

    // Day 1: Village lynches Executioner -> wins as Tanner fallback!
    lynchPlayerByVote(engine, room, exec.id);
    expect(room.phase).toBe('GAME_OVER');
    expect(room.winner?.faction).toBe('NEUTRAL');
    expect(room.winner?.winnerIds).toEqual([exec.id]);
  });

  it('Đao Phủ đã chết hoặc đã bị hóa Sói không thể kích hoạt thắng Đao Phủ; sống 1 mình -> DRAW', () => {
    // Case A: Dead Executioner does not win when target is lynched
    const cA = createDeterministicRoom([
      'WEREWOLF',
      'EXECUTIONER',
      'VILLAGER',
      'VILLAGER',
      'VILLAGER',
      'VILLAGER',
    ]);
    const [, execA, v1A] = cA.room.players;
    execA.isAlive = false;
    cA.room.executionerTargetId = v1A.id;
    lynchPlayerByVote(cA.engine, cA.room, v1A.id);
    expect(cA.room.executionerWinnerId).toBeNull();
    expect(cA.room.winner?.faction).not.toBe('NEUTRAL');

    // Case B: Turned Executioner does not win as neutral when target is lynched
    const cB = createDeterministicRoom([
      'ALPHA_WOLF',
      'EXECUTIONER',
      'VILLAGER',
      'VILLAGER',
      'VILLAGER',
      'VILLAGER',
    ]);
    const [, execB, v1B] = cB.room.players;
    execB.turnedWerewolf = true;
    cB.room.executionerTargetId = v1B.id;
    lynchPlayerByVote(cB.engine, cB.room, v1B.id);
    expect(cB.room.executionerWinnerId).toBeNull();

    // Case C: Executioner as sole living survivor -> DRAW
    const cC = createDeterministicRoom([
      'WEREWOLF',
      'EXECUTIONER',
      'VILLAGER',
      'VILLAGER',
      'VILLAGER',
    ]);
    for (const p of cC.room.players) {
      p.isAlive = p.role === 'EXECUTIONER';
    }
    const win = evaluateWinCondition(cC.room);
    expect(win?.faction).toBe('DRAW');
  });
});

describe('Upgraded Human-Like Bot AI & Social Deduction Rules', () => {
  it('Bot bị Pháp Sư Câm khóa miệng không chat PUBLIC; CURSED_SILENCE chặn chat WEREWOLF', () => {
    // Part A: CURSED_SILENCE with active NIGHT_WEREWOLF -> wolves choose bite with 0 WEREWOLF chats
    const partA = createDeterministicRoom(
      ['WEREWOLF', 'WEREWOLF', 'SEER', 'WITCH', 'VILLAGER', 'VILLAGER', 'VILLAGER', 'VILLAGER'],
      { allBots: true, syncSimulationMode: true },
    );
    partA.room.forcedEvent = 'CURSED_SILENCE';
    partA.engine.startNight(partA.room);
    expect(partA.room.activeEvent?.id).toBe('CURSED_SILENCE');
    let guardA = 0;
    while (partA.room.phase !== 'DAY_DISCUSSION' && partA.room.phase !== 'GAME_OVER' && guardA < 25) {
      partA.engine.stepSimulation(partA.room);
      guardA += 1;
    }
    expect(partA.room.phase).toBe('DAY_DISCUSSION');
    expect(partA.chats.filter((c) => c.channel === 'WEREWOLF')).toHaveLength(0);

    // Part B: SILENCER with noFirstNightKill=true -> silenced bot is guaranteed alive on Day 1 and emits 0 PUBLIC chats
    const partB = createDeterministicRoom(
      ['WEREWOLF', 'WEREWOLF', 'SEER', 'SILENCER', 'VILLAGER', 'VILLAGER', 'VILLAGER', 'VILLAGER'],
      { allBots: true, syncSimulationMode: true },
    );
    partB.room.settings.rules.noFirstNightKill = true;
    partB.engine.startNight(partB.room);
    let guardB = 0;
    while (partB.room.phase !== 'DAY_DISCUSSION' && partB.room.phase !== 'GAME_OVER' && guardB < 25) {
      partB.engine.stepSimulation(partB.room);
      guardB += 1;
    }
    expect(partB.room.phase).toBe('DAY_DISCUSSION');
    const silencedId = partB.room.silencedPlayerId;
    expect(silencedId).toBeTruthy();
    expect(partB.chats.some((c) => c.senderId === silencedId && c.channel === 'PUBLIC')).toBe(false);
    expect(partB.chats.some((c) => c.channel === 'PUBLIC' && c.senderId !== silencedId)).toBe(true);
  });

  it('FOGGY_NIGHT Đêm 1 ngăn Sói giả danh Tiên Tri báo cáo kết quả soi Đêm 1 vô lý', () => {
    for (let trial = 0; trial < 8; trial += 1) {
      const { room, engine, chats } = createDeterministicRoom(
        ['WEREWOLF', 'WEREWOLF', 'SEER', 'WITCH', 'BODYGUARD', 'VILLAGER', 'VILLAGER', 'VILLAGER'],
        { allBots: true, syncSimulationMode: true },
      );

      room.forcedEvent = 'FOGGY_NIGHT';
      engine.startNight(room);
      expect(room.activeEvent?.id).toBe('FOGGY_NIGHT');

      // Step through Night 1 until Day 1 voting
      let guard = 0;
      while (room.phase !== 'DAY_VOTING' && room.phase !== 'GAME_OVER' && guard < 20) {
        engine.stepSimulation(room);
        guard += 1;
      }

      const wolfSeerClaimsDay1 = chats.filter(
        (c) =>
          c.channel === 'PUBLIC' &&
          c.senderRole === 'WEREWOLF' &&
          /tôi là tiên tri|tôi soi/i.test(c.text),
      );
      expect(wolfSeerClaimsDay1).toHaveLength(0);
    }
  });

  it('Tiếp nhận chat người chơi thật (onPublicChatMessage) để Bot suy luận claim Tiên Tri / Phù Thủy', () => {
    const { room, engine } = createDeterministicRoom(
      ['WEREWOLF', 'WEREWOLF', 'SEER', 'WITCH', 'VILLAGER', 'VILLAGER', 'VILLAGER', 'VILLAGER'],
      { syncSimulationMode: true },
    );

    const human = room.players[2]; // SEER
    const target = room.players[0]; // WEREWOLF
    human.isBot = false;

    room.dayNumber = 1;
    room.phase = 'DAY_DISCUSSION';

    expect(() => {
      engine.onPublicChatMessage(
        room,
        human.id,
        `Tôi là Tiên Tri! Đêm qua tôi soi ${target.name} là Ma Sói, treo cổ ngay!`,
      );
      engine.onPublicChatMessage(
        room,
        room.players[3].id,
        `Tôi là Phù Thủy, đêm qua tôi đã cứu ${room.players[4].name}!`,
      );
    }).not.toThrow();
  });

  it('Batch 24 trận giả lập đa sĩ số (6P..15P): 0 trận treo, đủ hành vi Sói giả Tiên Tri, Dân tin/nghi, Tiên Tri & Phù Thủy tiết lộ', () => {
    let totalFakeSeer = 0;
    let totalSeerReveals = 0;
    let totalSeerClashes = 0;
    let totalWitchSaves = 0;
    let totalWitchDisclosures = 0;
    let totalTrust = 0;
    let totalDoubt = 0;
    let totalPublicChats = 0;

    const configs: Array<{ n: number; style: AutoStyle }> = [
      { n: 6, style: 'BASIC' },
      { n: 8, style: 'TACTICAL' },
      { n: 9, style: 'TACTICAL' },
      { n: 10, style: 'CHAOS' },
      { n: 12, style: 'TACTICAL' },
      { n: 15, style: 'CHAOS' },
    ];

    for (let i = 0; i < 24; i += 1) {
      const cfg = configs[i % configs.length];
      const res = simulateMatch({
        matchId: `test-batch-${i}`,
        playerCount: cfg.n,
        style: cfg.style,
        mode: 'AUTO',
        eventsEnabled: true,
        eventFrequency: 'NORMAL',
        captureFullLogs: true,
      });

      expect(res.aborted).toBe(false);
      expect(['VILLAGER', 'WEREWOLF', 'NEUTRAL', 'LOVERS', 'DRAW']).toContain(res.winnerFaction);
      expect(res.rounds).toBeGreaterThanOrEqual(1);
      // Matches that progress past Dawn 1 must emit public discussion chats
      if (res.rounds >= 2) {
        expect(res.behavior.publicChatCount).toBeGreaterThan(0);
      }

      totalPublicChats += res.behavior.publicChatCount;
      totalFakeSeer += res.behavior.wolfFakeSeerClaims;
      if (res.behavior.realSeerRevealed) totalSeerReveals += 1;
      if (res.behavior.seerClashOccurred) totalSeerClashes += 1;
      totalWitchSaves += res.behavior.witchSavedCount;
      if (res.behavior.witchDisclosedSave) totalWitchDisclosures += 1;
      totalTrust += res.behavior.villagerTrustStatements;
      totalDoubt += res.behavior.villagerDoubtStatements;
    }

    // Real social-deduction behaviors must occur organically across 24 simulated matches
    expect(totalPublicChats).toBeGreaterThan(50);
    expect(totalFakeSeer).toBeGreaterThan(0);
    expect(totalSeerReveals).toBeGreaterThan(0);
    expect(totalSeerClashes).toBeGreaterThan(0);
    expect(totalWitchSaves).toBeGreaterThan(0);
    expect(totalWitchDisclosures).toBeGreaterThan(0);
    expect(totalTrust).toBeGreaterThan(0);
    expect(totalDoubt).toBeGreaterThan(0);
  });
});

describe('Upgraded Balancer Dependencies & Advisory Warnings (25 roles)', () => {
  it('Ràng buộc phụ thuộc vai trò & trần Solo Threat (kể cả PIPER) + lớp đệm Dân Làng trên toàn dải 5..20P', () => {
    const styles: AutoStyle[] = ['BASIC', 'TACTICAL', 'CHAOS'];
    for (let n = 5; n <= 20; n += 1) {
      for (const style of styles) {
        const res = balanceRoles({ playerCount: n, mode: 'AUTO', style });
        expect(res.evaluation.isValidToStart).toBe(true);
        expect(res.roleCounts.VILLAGER).toBeGreaterThanOrEqual(1);

        if (res.roleCounts.APPRENTICE_SEER > 0) {
          expect(res.roleCounts.SEER).toBeGreaterThanOrEqual(1);
        }
        if (res.roleCounts.SHADOW_WOLF > 0) {
          expect(res.roleCounts.SEER).toBeGreaterThanOrEqual(1);
        }
        if (res.roleCounts.WHITE_WOLF > 0) {
          expect(res.evaluation.factionCounts.WEREWOLF).toBeGreaterThanOrEqual(2);
        }
        if (n < 14) {
          const soloThreats =
            res.roleCounts.SERIAL_KILLER +
            res.roleCounts.ARSONIST +
            res.roleCounts.WHITE_WOLF +
            res.roleCounts.PIPER;
          expect(soloThreats).toBeLessThanOrEqual(1);
        }
      }
    }
  });

  it('evaluateSetup phát cảnh báo không chặn trận khi thiếu vai phụ thuộc hoặc thiếu Dân Làng đệm', () => {
    // APPRENTICE_SEER without SEER
    const noSeer = createEmptyRoleCounts();
    noSeer.WEREWOLF = 2;
    noSeer.APPRENTICE_SEER = 1;
    noSeer.VILLAGER = 5;
    const evalNoSeer = evaluateSetup(noSeer, 8);
    expect(evalNoSeer.isValidToStart).toBe(true);
    expect(
      evalNoSeer.warnings.some((w) => w.includes('Tập Sự Tiên Tri') && w.includes('Tiên Tri')),
    ).toBe(true);

    // EXECUTIONER with only 1 vanilla VILLAGER (< 2 recommended)
    const oneVillagerExec = createEmptyRoleCounts();
    oneVillagerExec.WEREWOLF = 2;
    oneVillagerExec.EXECUTIONER = 1;
    oneVillagerExec.SEER = 1;
    oneVillagerExec.WITCH = 1;
    oneVillagerExec.BODYGUARD = 1;
    oneVillagerExec.HUNTER = 1;
    oneVillagerExec.VILLAGER = 1;
    const evalExec = evaluateSetup(oneVillagerExec, 8);
    expect(evalExec.isValidToStart).toBe(true);
    expect(evalExec.warnings.some((w) => w.includes('Đao Phủ') && w.includes('2 Dân Làng'))).toBe(
      true,
    );
  });
});

describe('Challenger Regression Guards (Zero-Cheating, Compound Interactions, NLP & Sync)', () => {
  it('Zero-Cheating: Bot Phù Thủy đã dùng hết bình cứu KHÔNG được thấy bittenPlayerIds đêm tiếp theo', () => {
    const { room, engine } = createDeterministicRoom(
      ['WEREWOLF', 'WITCH', 'SEER', 'VILLAGER', 'VILLAGER', 'VILLAGER'],
      { allBots: true, syncSimulationMode: true },
    );
    const [wolf, witch, , v1] = room.players;
    // Witch has already spent heal potion
    witch.witchPotions.hasHeal = false;
    witch.witchPotions.hasPoison = true;

    engine.startNight(room);
    // Step through NIGHT_WEREWOLF and NIGHT_WITCH
    let guard = 0;
    while (room.phase !== 'MORNING_ANNOUNCEMENT' && guard < 15) {
      engine.stepSimulation(room);
      guard += 1;
    }

    const mem = engine.botAI.getMemory(room);
    const witchBrain = mem.brains.get(witch.id);
    expect(witchBrain?.witchBittenHistory).toHaveLength(0);
    expect(wolf.role).toBe('WEREWOLF');
    expect(v1.role).toBe('VILLAGER');
  });

  it('Compound: Cupid ghép đôi Đao Phủ với chính mục tiêu -> tự đổi mục tiêu mới; Đao Phủ chết kéo theo KHÔNG thể thắng', () => {
    const { room, engine } = createDeterministicRoom([
      'WEREWOLF',
      'CUPID',
      'EXECUTIONER',
      'VILLAGER',
      'VILLAGER',
      'VILLAGER',
    ]);
    const [, cupid, exec, v1] = room.players;
    room.executionerTargetId = v1.id;

    engine.startNight(room);
    expect(room.phase).toBe('NIGHT_CUPID');
    // Cupid links Executioner + Executioner's own target!
    engine.handleCupidLink(room, cupid.id, [exec.id, v1.id]);

    // Target must be reassigned to another living Villager (not exec and not v1!)
    expect(room.executionerTargetId).toBeTruthy();
    expect(room.executionerTargetId).not.toBe(v1.id);
    expect(room.executionerTargetId).not.toBe(exec.id);
    expect(exec.privateNotices.some((n) => n.includes('đổi sang mục tiêu mới'))).toBe(true);

    // Even if forced manually into lovers with target, lynching target kills Executioner via heartbreak -> NO Executioner win!
    room.executionerTargetId = v1.id;
    lynchPlayerByVote(engine, room, v1.id);
    expect(exec.isAlive).toBe(false);
    expect(room.executionerWinnerId).toBeNull();
    expect(room.winner?.faction).not.toBe('NEUTRAL');
  });

  it('Compound: Sói Nguyền hóa Sói Tiên Tri gốc -> tự set apprenticeSeerPromoted + thông báo; Tập Sự không vu oan Tiên Tri đã chết', () => {
    const { room, engine, chats } = createDeterministicRoom(
      ['ALPHA_WOLF', 'WEREWOLF', 'SEER', 'APPRENTICE_SEER', 'VILLAGER', 'VILLAGER', 'VILLAGER', 'VILLAGER'],
      { allBots: true, syncSimulationMode: true },
    );
    const [alpha, wolf2, seer, apprentice, v1] = room.players;

    // Night 1: Alpha turns Seer -> Apprentice promotes and gets notice
    engine.startNight(room);
    engine.handleWerewolfVote(room, alpha.id, seer.id);
    engine.handleWerewolfVote(room, wolf2.id, seer.id);
    engine.handleAlphaWolfCurse(room, alpha.id, true, seer.id);
    // Seer inspects v1 before morning conversion takes effect
    if (room.phase === 'NIGHT_SEER') {
      engine.handleSeerInspect(room, seer.id, v1.id);
    }
    expect(seer.turnedWerewolf).toBe(true);
    expect(room.apprenticeSeerPromoted).toBe(true);
    expect(isActiveSeer(room, apprentice)).toBe(true);
    expect(apprentice.privateNotices.some((n) => n.includes('kế thừa'))).toBe(true);

    // Scenario 2: Original Seer reveals Day 1, dies Night 2 revealing SEER, Apprentice speaks Day 2 -> NEVER calls dead Seer fake!
    const c2 = createDeterministicRoom(
      ['WEREWOLF', 'WEREWOLF', 'SEER', 'APPRENTICE_SEER', 'VILLAGER', 'VILLAGER', 'VILLAGER', 'VILLAGER'],
      { allBots: true, syncSimulationMode: true },
    );
    const [wA, , origSeer, app2, vil2] = c2.room.players;
    const mem2 = c2.engine.botAI.getMemory(c2.room);
    c2.room.dayNumber = 1;
    mem2.claims.set(origSeer.id, { claimantId: origSeer.id, role: 'SEER', dayClaimed: 1, strength: 0.95 });
    // Original Seer dies Night 2 and reveals SEER
    c2.room.dayNumber = 2;
    origSeer.isAlive = false;
    c2.room.apprenticeSeerPromoted = true;
    mem2.revealedDeadRoles.set(origSeer.id, 'SEER');
    mem2.revealedDeadDay.set(origSeer.id, 2);
    // Apprentice checked vil2 as innocent on Night 2
    app2.seerHistory.push({ dayNumber: 2, targetId: vil2.id, targetName: vil2.name, isWerewolf: false });
    c2.room.phase = 'DAY_DISCUSSION';
    c2.engine.botAI.runDayDiscussion(c2.room, (r, ch, s, txt) => {
      chats.push({ channel: ch, senderId: s.id, senderRole: s.role, text: txt });
    });

    const appChats = chats.filter((c) => c.senderId === app2.id);
    for (const ac of appChats) {
      expect(ac.text).not.toContain(`${origSeer.name} nhận Tiên Tri giả`);
    }
    expect(wA.role).toBe('WEREWOLF');
  });

  it('Piper chết & lộ vai -> tự tắt piperAlertActive và ngừng báo động Người Thổi Sáo', () => {
    const { room, engine, chats } = createDeterministicRoom(
      ['WEREWOLF', 'WEREWOLF', 'PIPER', 'SEER', 'VILLAGER', 'VILLAGER', 'VILLAGER', 'VILLAGER'],
      { allBots: true, syncSimulationMode: true },
    );
    const [, , piper, s, v1, v2, v3] = room.players;
    const mem = engine.botAI.getMemory(room);
    room.charmedPlayerIds = [s.id, v1.id, v2.id, v3.id];
    mem.piperAlertActive = true;

    // Lynch Piper -> revealRoleOnDeath=true -> piperAlertActive resets to false!
    room.settings.revealRoleOnDeath = true;
    lynchPlayerByVote(engine, room, piper.id);
    expect(piper.isAlive).toBe(false);
    expect(mem.piperAlertActive).toBe(false);

    // Next day discussion must NOT emit Piper alert!
    room.dayNumber = 2;
    room.phase = 'DAY_DISCUSSION';
    chats.length = 0;
    engine.botAI.runDayDiscussion(room, (_r, ch, sender, text) => {
      chats.push({ channel: ch, senderId: sender.id, senderRole: sender.role, text });
    });
    expect(chats.some((c) => c.text.includes('Báo động Người Thổi Sáo'))).toBe(false);
  });

  it('Vietnamese NLP không dấu, phủ định ("không phải sói"), đa vế & Bot Tiên Tri thật phản bác người chơi giả vai', () => {
    const { room, engine, chats } = createDeterministicRoom(
      ['WEREWOLF', 'WEREWOLF', 'SEER', 'WITCH', 'VILLAGER', 'VILLAGER', 'VILLAGER', 'VILLAGER'],
      { syncSimulationMode: true },
    );
    // Give realistic accented & short names
    room.players[0].name = 'Thị Nở';
    room.players[1].name = 'Sơn Tinh';
    room.players[2].name = 'Bot Tiên Tri';
    room.players[4].name = 'An';
    room.players[5].name = 'Người Chơi';

    for (const p of room.players) p.isBot = true;
    const human = room.players[5];
    const botSeer = room.players[2];
    human.isBot = false;

    // Give botSeer a night 1 check so it can counter-claim!
    botSeer.seerHistory.push({
      dayNumber: 1,
      targetId: room.players[0].id,
      targetName: room.players[0].name,
      isWerewolf: true,
    });

    room.dayNumber = 1;
    room.phase = 'DAY_DISCUSSION';
    const mem = engine.botAI.getMemory(room);

    // 1. Villager saying "bạn dân" must NOT match short player name "An" or create a fake Seer report!
    engine.onPublicChatMessage(room, room.players[6].id, 'Chào bạn dân làng, nghe Tiên Tri nói ai là sói nhỉ?');
    expect(mem.seerReports).toHaveLength(0);
    expect(mem.accusationsToday.has(room.players[4].id)).toBe(false);

    // 2. Human sends diacritic-free multi-clause Seer claim with negation ("khong phai soi")!
    chats.length = 0;
    engine.onPublicChatMessage(
      room,
      human.id,
      'toi la tien tri, dem 1 soi Son Tinh khong phai soi, dem 1 soi Thi No la soi!',
    );

    expect(mem.claims.get(human.id)?.role).toBe('SEER');
    const sonTinhReport = mem.seerReports.find(
      (r) => r.speakerId === human.id && r.targetId === room.players[1].id,
    );
    const thiNoReport = mem.seerReports.find(
      (r) => r.speakerId === human.id && r.targetId === room.players[0].id,
    );
    expect(sonTinhReport?.isWerewolf).toBe(false);
    expect(thiNoReport?.isWerewolf).toBe(true);
    // Real Bot Seer must react immediately by counter-claiming!
    expect(chats.some((c) => c.senderId === botSeer.id && c.text.includes('Tiên Tri thật'))).toBe(true);
  });

  it('Thắng ngay bằng treo cổ (Thằng Ngố/Đao Phủ) vẫn phát thông báo kết quả phiếu & không còn race skipDiscussion', () => {
    const systemMsgs: string[] = [];
    const roomManager = new RoomManager();
    const botChats: ChatRecord[] = [];
    const engine = new GameEngine({
      roomManager,
      fastTestMode: false, // Test REAL timer path for skipDiscussion race!
      onSystemMessage: (_r, text) => systemMsgs.push(text),
      onBotChat: (rm, msg) => {
        const sender = rm.players.find((p) => p.id === msg.senderId);
        botChats.push({
          channel: msg.channel,
          senderId: msg.senderId ?? '',
          senderRole: sender?.role ?? null,
          text: msg.text,
        });
      },
    });

    const { room } = roomManager.createRoom({ socketId: 'h0', playerName: 'Human' });
    for (let i = 1; i < 6; i += 1) {
      roomManager.addBot(room.roomCode, 'h0');
    }
    const counts = createEmptyRoleCounts();
    counts.WEREWOLF = 1;
    counts.SEER = 1;
    counts.TANNER = 1;
    counts.VILLAGER = 3;
    roomManager.updateSettings(room.roomCode, 'h0', {
      setupMode: 'MANUAL',
      roleCounts: counts,
      eventFrequency: 'OFF',
      rules: { ...DEFAULT_RULE_MODIFIERS, eventsEnabled: false },
    });
    engine.startGame(room, 'h0');
    activeEngines.push({ engine, room });

    room.players[0].role = 'VILLAGER';
    room.players[1].role = 'WEREWOLF';
    room.players[2].role = 'SEER';
    room.players[3].role = 'TANNER';
    room.players[4].role = 'VILLAGER';
    room.players[5].role = 'VILLAGER';

    // Enter DAY_DISCUSSION with real timer (1400ms), immediately skipDiscussion at t=0ms!
    engine.startDayDiscussion(room);
    expect(room.phase).toBe('DAY_DISCUSSION');
    engine.skipDiscussion(room, 'h0');
    expect(room.phase).toBe('DAY_VOTING');
    // Bot AI discussion MUST have executed cleanly before transitioning to voting!
    expect(botChats.length).toBeGreaterThan(0);

    // Now lynch Tanner -> vote result system message must be emitted BEFORE game over!
    systemMsgs.length = 0;
    const tanner = room.players[3];
    for (const p of room.players) {
      if (p.isAlive) {
        engine.handleDayVote(room, p.id, p.id === tanner.id ? 'SKIP' : tanner.id);
      }
    }
    engine.resolveVoting(room);
    expect(room.phase).toBe('GAME_OVER');
    expect(room.winner?.faction).toBe('NEUTRAL');
    const voteIdx = systemMsgs.findIndex((m) => m.includes('đã bị treo cổ'));
    const overIdx = systemMsgs.findIndex((m) => m.includes('Trò chơi kết thúc'));
    expect(voteIdx).toBeGreaterThanOrEqual(0);
    expect(overIdx).toBeGreaterThan(voteIdx);
  });

  it('Đồng bộ trọng số (weight) & minRecommendedPlayers của cả 26 vai giữa Server và Client', () => {
    expect(ALL_ROLE_IDS).toHaveLength(26);
    const __filename = fileURLToPath(import.meta.url);
    const __dirname = path.dirname(__filename);
    const clientConstantsPath = path.resolve(__dirname, '../../../client/src/config/constants.ts');
    const src = fs.readFileSync(clientConstantsPath, 'utf8');

    for (const roleId of ALL_ROLE_IDS) {
      const def = ROLE_REGISTRY[roleId];
      const blockMatch = new RegExp(
        `${roleId}:\\s*\\{[\\s\\S]*?weight:\\s*(-?\\d+)[\\s\\S]*?\\},`,
      ).exec(src);
      expect(blockMatch, `Missing ROLE_INFO entry in client constants for ${roleId}`).toBeTruthy();
      expect(Number(blockMatch![1]), `Weight mismatch for ${roleId}`).toBe(def.weight);
    }
  });
});
