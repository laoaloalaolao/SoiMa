import { describe, it, expect, afterEach } from 'vitest';
import { RoomManager } from '../roomManager.js';
import { GameEngine } from '../gameEngine.js';
import { balanceRoles, evaluateSetup } from '../balancer.js';
import { ROLE_REGISTRY, hasNecromancerInMatch } from '../roles.js';
import { getVisibleVoicePeerIds } from '../socketHandlers.js';
import {
  ALL_ROLE_IDS,
  DEFAULT_RULE_MODIFIERS,
  GAME_EVENTS,
  PHASE_FIXED_DURATIONS,
  createEmptyRoleCounts,
} from '../constants.js';
import type {
  GameEventId,
  ReviveEffectPayload,
  RoleId,
  RoomStateInternal,
  SeerResult,
} from '../types.js';

const activeEngines: Array<{ engine: GameEngine; room: RoomStateInternal }> = [];

afterEach(() => {
  while (activeEngines.length > 0) {
    const item = activeEngines.pop();
    if (item) item.engine.disposeRoom(item.room);
  }
});

function createTestRoom(
  roles: RoleId[],
  options?: {
    setupMode?: 'MANUAL' | 'AUTO' | 'FATE_DRAFT';
    eventsEnabled?: boolean;
    eventRoller?: () => number;
    allBots?: boolean;
  },
) {
  const roomManager = new RoomManager();
  const seerResults: Array<{ socketId: string; result: SeerResult }> = [];
  const reviveEffects: ReviveEffectPayload[] = [];
  const systemMsgs: string[] = [];

  const engine = new GameEngine({
    roomManager,
    fastTestMode: true,
    eventRoller: options?.eventRoller,
    onSeerResult: (socketId, result) => seerResults.push({ socketId, result }),
    onReviveEffect: (_room, effect) => reviveEffects.push(effect),
    onSystemMessage: (_room, msg) => systemMsgs.push(msg),
  });

  const { room } = roomManager.createRoom({ socketId: 'p0', playerName: 'Host' });
  for (let i = 1; i < roles.length; i += 1) {
    roomManager.joinRoom({
      roomCode: room.roomCode,
      socketId: `p${i}`,
      playerName: `Player ${i}`,
    });
  }
  if (options?.allBots) {
    for (const p of room.players) p.isBot = true;
  }

  const counts = createEmptyRoleCounts();
  for (const r of roles) counts[r] += 1;

  roomManager.updateSettings(room.roomCode, 'p0', {
    setupMode: options?.setupMode ?? 'MANUAL',
    roleCounts: counts,
    eventFrequency: options?.eventsEnabled ? 'HIGH' : 'OFF',
    rules: {
      ...DEFAULT_RULE_MODIFIERS,
      eventsEnabled: Boolean(options?.eventsEnabled),
    },
  });

  activeEngines.push({ engine, room });
  return { room, engine, roomManager, seerResults, reviveEffects, systemMsgs };
}

function startWithDeterministicRoles(
  roles: RoleId[],
  options?: { eventsEnabled?: boolean; eventRoller?: () => number },
) {
  const ctx = createTestRoom(roles, { ...options, setupMode: 'MANUAL' });
  ctx.engine.startGame(ctx.room, 'p0');
  ctx.room.players.forEach((p, idx) => {
    p.role = roles[idx];
    p.isAlive = true;
    p.turnedWerewolf = false;
    p.elderLives = roles[idx] === 'ELDER' ? 2 : 1;
    p.necromancerReviveUsed = false;
  });
  return ctx;
}

describe('1. Dual-Axis 3rd-Faction Weight & Threat System', () => {
  it('All 6 Neutral roles have weight === 0 and positive neutralThreat', () => {
    const neutrals: RoleId[] = [
      'TANNER',
      'EXECUTIONER',
      'WHITE_WOLF',
      'SERIAL_KILLER',
      'ARSONIST',
      'PIPER',
    ];
    for (const roleId of neutrals) {
      const def = ROLE_REGISTRY[roleId];
      expect(def.faction).toBe('NEUTRAL');
      expect(def.weight).toBe(0);
      expect(def.neutralThreat).toBeGreaterThan(0);
    }
  });

  it('evaluateSetup computes neutralThreatTotal, neutralThreatBudget, and HIGH_CHAOS warning', () => {
    const counts = createEmptyRoleCounts();
    counts.WEREWOLF = 2;
    counts.SEER = 1;
    counts.SERIAL_KILLER = 1; // threat 6
    counts.ARSONIST = 1; // threat 6 -> total 12 > budget 6 for 10P
    counts.VILLAGER = 5;

    const eval10 = evaluateSetup(counts, 10);
    expect(eval10.neutralThreatTotal).toBe(12);
    expect(eval10.neutralThreatBudget).toBe(6);
    expect(eval10.thirdFactionStatus).toBe('HIGH_CHAOS');
    expect(eval10.warnings.some((w) => w.includes('Phe Thứ 3'))).toBe(true);

    // Balanced 3rd-faction setup (10P, Tanner threat 2 <= budget 6)
    const balancedCounts = createEmptyRoleCounts();
    balancedCounts.WEREWOLF = 2;
    balancedCounts.SEER = 1;
    balancedCounts.TANNER = 1;
    balancedCounts.VILLAGER = 6;
    const evalBal = evaluateSetup(balancedCounts, 10);
    expect(evalBal.neutralThreatTotal).toBe(2);
    expect(evalBal.thirdFactionStatus).toBe('BALANCED');
  });
});

describe('2. 6 New Balancing Events & Dynamic Underdog Roller', () => {
  it('All 6 new events exist in GAME_EVENTS with favors metadata', () => {
    const newIds: GameEventId[] = [
      'WOLF_ECLIPSE',
      'SHADOW_DECOY',
      'SILVER_LIGHT',
      'WOLF_FRENZY_DAY',
      'TRUTH_LANTERN',
      'VILLAGE_SHIELD_DAY',
    ];
    for (const id of newIds) {
      expect(GAME_EVENTS[id]).toBeTruthy();
      expect(['VILLAGER', 'WEREWOLF', 'NEUTRAL']).toContain(GAME_EVENTS[id].favors);
    }
  });

  it('WOLF_ECLIPSE bypasses Bodyguard protection', () => {
    const { room, engine } = startWithDeterministicRoles([
      'WEREWOLF',
      'BODYGUARD',
      'VILLAGER',
      'VILLAGER',
      'VILLAGER',
    ]);
    const [wolf, bg, v1] = room.players;
    room.forcedEvent = 'WOLF_ECLIPSE';
    engine.startNight(room);
    expect(room.activeEvent?.id).toBe('WOLF_ECLIPSE');
    expect(room.phase).toBe('NIGHT_BODYGUARD');
    engine.handleBodyguardProtect(room, bg.id, v1.id);
    expect(room.phase).toBe('NIGHT_WEREWOLF');
    engine.handleWerewolfVote(room, wolf.id, v1.id);
    // Morning resolved: Bodyguard shield pierced by WOLF_ECLIPSE!
    expect(v1.isAlive).toBe(false);
  });

  it('SHADOW_DECOY causes Seer to inspect decoy Villager as Werewolf', () => {
    const { room, engine } = startWithDeterministicRoles([
      'WEREWOLF',
      'SEER',
      'VILLAGER',
      'VILLAGER',
      'VILLAGER',
    ]);
    const [wolf, seer, v1] = room.players;
    room.forcedEvent = 'SHADOW_DECOY';
    engine.startNight(room);
    expect(room.activeEvent?.id).toBe('SHADOW_DECOY');
    // Force decoy to v1 for deterministic test
    room.nightState!.shadowDecoyPlayerId = v1.id;
    engine.handleWerewolfVote(room, wolf.id, room.players[4].id);
    expect(room.phase).toBe('NIGHT_SEER');
    engine.handleSeerInspect(room, seer.id, v1.id);
    expect(seer.seerHistory).toHaveLength(1);
    expect(seer.seerHistory[0].targetId).toBe(v1.id);
    expect(seer.seerHistory[0].isWerewolf).toBe(true);
  });

  it('SILVER_LIGHT protects blessed Villager from Werewolf bite', () => {
    const { room, engine } = startWithDeterministicRoles([
      'WEREWOLF',
      'SEER',
      'VILLAGER',
      'VILLAGER',
      'VILLAGER',
    ]);
    const [wolf, seer] = room.players;
    room.forcedEvent = 'SILVER_LIGHT';
    engine.startNight(room);
    expect(room.activeEvent?.id).toBe('SILVER_LIGHT');
    room.nightState!.silverLightProtectedId = seer.id;
    engine.handleWerewolfVote(room, wolf.id, seer.id);
    engine.handleSeerInspect(room, seer.id, wolf.id);
    // Seer survived Wolf bite thanks to SILVER_LIGHT!
    expect(seer.isAlive).toBe(true);
  });

  it('TRUTH_LANTERN announces exact living Werewolf count on day start', () => {
    const { room, engine, systemMsgs } = startWithDeterministicRoles([
      'WEREWOLF',
      'WEREWOLF',
      'VILLAGER',
      'VILLAGER',
      'VILLAGER',
      'VILLAGER',
    ]);
    room.forcedEvent = 'TRUTH_LANTERN';
    engine.startDayDiscussion(room);
    expect(room.activeEvent?.id).toBe('TRUTH_LANTERN');
    expect(systemMsgs.some((m) => m.includes('Đèn Lồng Sự Thật') && m.includes('2'))).toBe(true);
  });

  it('WOLF_FRENZY_DAY ignores SKIP majority and lynches top unique candidate', () => {
    const { room, engine } = startWithDeterministicRoles([
      'WEREWOLF',
      'VILLAGER',
      'VILLAGER',
      'VILLAGER',
      'VILLAGER',
    ]);
    room.activeEvent = { ...GAME_EVENTS.WOLF_FRENZY_DAY, dayNumber: 1 };
    room.phase = 'DAY_VOTING';
    room.dayVotes = new Map();
    // 3 SKIPs vs 2 votes on p2 -> normally SKIP wins, but WOLF_FRENZY_DAY lynches p2!
    engine.handleDayVote(room, room.players[0].id, room.players[2].id);
    engine.handleDayVote(room, room.players[1].id, room.players[2].id);
    engine.handleDayVote(room, room.players[2].id, 'SKIP');
    engine.handleDayVote(room, room.players[3].id, 'SKIP');
    engine.handleDayVote(room, room.players[4].id, 'SKIP');
    expect(room.players[2].isAlive).toBe(false);
  });

  it('VILLAGE_SHIELD_DAY blocks lynch when top candidate has < 50% of living players', () => {
    const { room, engine } = startWithDeterministicRoles([
      'WEREWOLF',
      'VILLAGER',
      'VILLAGER',
      'VILLAGER',
      'VILLAGER',
      'VILLAGER',
    ]);
    room.activeEvent = { ...GAME_EVENTS.VILLAGE_SHIELD_DAY, dayNumber: 1 };
    room.phase = 'DAY_VOTING';
    room.dayVotes = new Map();
    // 6 living -> need >= 3 votes. Give p2 only 2 votes, p3 1 vote, rest SKIP -> no lynch!
    engine.handleDayVote(room, room.players[0].id, room.players[2].id);
    engine.handleDayVote(room, room.players[1].id, room.players[2].id);
    engine.handleDayVote(room, room.players[2].id, room.players[3].id);
    engine.handleDayVote(room, room.players[3].id, 'SKIP');
    engine.handleDayVote(room, room.players[4].id, 'SKIP');
    engine.handleDayVote(room, room.players[5].id, 'SKIP');
    expect(room.players[2].isAlive).toBe(true);
  });
});

describe('3. Automatic Win-Streak Balancer', () => {
  it('balanceRoles applies streakAdjustmentApplied and shifts balance when streak >= 2', () => {
    const res = balanceRoles({
      playerCount: 9,
      mode: 'AUTO',
      style: 'TACTICAL',
      winStreak: { faction: 'VILLAGER', count: 3 },
    });
    expect(res.evaluation.streakAdjustmentApplied).toBeTruthy();
    expect(res.evaluation.streakAdjustmentApplied).toContain('Phe Dân');
    expect(res.evaluation.factionCounts.WEREWOLF).toBeGreaterThanOrEqual(2);
  });
});

describe('4 & 5. NECROMANCER (26th Role) + Strict Dead Lockdown + 1-Time Revival', () => {
  it('NIGHT_NECROMANCER lasts 45s, revives 1 dead player once with valid ReviveEffectPayload, and locks dead spectatorRoles & night voice', () => {
    const { room, engine, reviveEffects } = startWithDeterministicRoles([
      'WEREWOLF',
      'NECROMANCER',
      'SEER',
      'VILLAGER',
      'VILLAGER',
      'VILLAGER',
    ]);
    const [wolf, necro, seer, v1, v2] = room.players;
    expect(ALL_ROLE_IDS).toContain('NECROMANCER');
    expect(hasNecromancerInMatch(room)).toBe(true);

    // Simulate v1 already dead from Day 1
    v1.isAlive = false;
    room.voicePeerIds.add(v1.id);
    room.voicePeerIds.add(v2.id);

    // Dead player spectatorRoles MUST be locked to {} when Necromancer is in match!
    const deadPriv = engine.getPrivateState(room, v1.id);
    expect(Object.keys(deadPriv.spectatorRoles ?? {})).toHaveLength(0);

    // Start Night 2 -> Wolf bites v2 -> NIGHT_NECROMANCER triggers (45s)
    engine.startNight(room);
    // Dead player night voice peers MUST be [] during night phases!
    expect(getVisibleVoicePeerIds(room, v1)).toEqual([]);

    engine.handleWerewolfVote(room, wolf.id, v2.id);
    expect(room.phase).toBe('NIGHT_NECROMANCER');
    expect(room.phaseDurationSec).toBe(PHASE_FIXED_DURATIONS.NIGHT_NECROMANCER);
    expect(PHASE_FIXED_DURATIONS.NIGHT_NECROMANCER).toBe(45);

    // Necromancer revives v1
    engine.handleNecromancerAction(room, necro.id, v1.id);
    expect(room.phase).toBe('NIGHT_SEER');

    // Seer inspects wolf -> morning resolves -> v1 is alive again with original role!
    engine.handleSeerInspect(room, seer.id, wolf.id);
    expect(v1.isAlive).toBe(true);
    expect(v1.role).toBe('VILLAGER');
    expect(necro.necromancerReviveUsed).toBe(true);
    expect(reviveEffects).toHaveLength(1);
    expect(reviveEffects[0].targetPlayerId).toBe(v1.id);
    expect(reviveEffects[0].targetName).toBe(v1.name);
    expect(['monster_reborn', 'totem_of_undying', 'subaru_rbd', 'uno_reverse']).toContain(
      reviveEffects[0].effect,
    );
  });
});

describe('6 & 7. FATE_DRAFT (Khế Ước Định Mệnh) + Hidden Random Picks', () => {
  it('Assigns secret turn numbers, hides RANDOM picks from PublicRoomState.settings.roleCounts, enforces Wolf quota, and transitions to ROLE_REVEAL', () => {
    const roles: RoleId[] = [
      'WEREWOLF',
      'SEER',
      'WITCH',
      'VILLAGER',
      'VILLAGER',
      'VILLAGER',
    ];
    const { room, engine, roomManager } = createTestRoom(roles, { setupMode: 'FATE_DRAFT' });
    engine.startGame(room, 'p0');

    expect(room.phase).toBe('ROLE_DRAFT');
    expect(room.draftInternal).toBeTruthy();
    const order = room.draftInternal!.turnOrderPlayerIds;
    expect(order).toHaveLength(6);

    // Turn 1 picks an offered card publicly; Turn 2 picks RANDOM (hidden); rest pick offered or RANDOM
    const firstPid = order[0];
    const p1Priv = engine.getPrivateState(room, firstPid);
    expect(p1Priv.myDraftNumber).toBe(1);
    expect(p1Priv.draftPrompt?.isMyTurn).toBe(true);
    expect(p1Priv.draftPrompt?.offeredRoles.length).toBeGreaterThanOrEqual(1);
    expect(p1Priv.draftPrompt?.offeredRoles.length).toBeLessThanOrEqual(3);

    const firstPickedRole = p1Priv.draftPrompt!.offeredRoles[0];
    engine.handleDraftPick(room, firstPid, firstPickedRole);

    // Turn 2 picks RANDOM -> MUST be hidden from PublicRoomState.settings.roleCounts!
    const secondPid = order[1];
    const randRes = engine.handleDraftPick(room, secondPid, 'RANDOM');
    expect(randRes.isRandom).toBe(true);

    const pubMid = roomManager.getPublicRoomState(room);
    expect(pubMid.draftState?.history[0]).toEqual({
      draftNumber: 1,
      pickedRole: firstPickedRole,
      isRandom: false,
    });
    expect(pubMid.draftState?.history[1]).toEqual({
      draftNumber: 2,
      pickedRole: null,
      isRandom: true,
    });
    // Only the 1 public pick should be counted in public roleCounts!
    const totalPublicCount = Object.values(pubMid.settings.roleCounts).reduce((a, b) => a + b, 0);
    expect(totalPublicCount).toBe(1);

    // Complete remaining turns
    for (let i = 2; i < order.length; i += 1) {
      const pid = order[i];
      const priv = engine.getPrivateState(room, pid);
      const offered = priv.draftPrompt?.offeredRoles ?? [];
      engine.handleDraftPick(room, pid, offered[0] ?? 'RANDOM');
    }

    // Should transition cleanly to ROLE_REVEAL and guarantee >= 1 Werewolf!
    expect(room.phase).toBe('ROLE_REVEAL');
    const wolfCount = room.players.filter(
      (p) => p.role && ROLE_REGISTRY[p.role].faction === 'WEREWOLF',
    ).length;
    expect(wolfCount).toBeGreaterThanOrEqual(1);
    expect(room.players.every((p) => p.role !== null)).toBe(true);
  });
});
