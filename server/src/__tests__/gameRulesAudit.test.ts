import { afterEach, describe, expect, it } from 'vitest';
import { RoomManager } from '../roomManager.js';
import { GameEngine } from '../gameEngine.js';
import { evaluateWinCondition } from '../roles.js';
import { balanceRoles } from '../balancer.js';
import { DEFAULT_RULE_MODIFIERS, createEmptyRoleCounts } from '../constants.js';
import type { AutoStyle, RoleId, RoomStateInternal } from '../types.js';

const activeEngines: Array<{ engine: GameEngine; room: RoomStateInternal }> = [];

afterEach(() => {
  while (activeEngines.length > 0) {
    const item = activeEngines.pop();
    if (item) item.engine.disposeRoom(item.room);
  }
});

function createTestRoom(roles: RoleId[]) {
  const roomManager = new RoomManager();
  const engine = new GameEngine({
    roomManager,
    fastTestMode: true,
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
  room.players.forEach((p, idx) => {
    p.role = roles[idx];
    p.isAlive = true;
    p.turnedWerewolf = false;
    p.elderLives = 2;
    p.hasAlphaCurse = true;
    p.witchPotions = { hasHeal: true, hasPoison: true };
  });

  activeEngines.push({ engine, room });
  return { room, engine, roomManager };
}

describe('Luật Hòa (DRAW) & Điều Kiện Thắng/Thua', () => {
  it('Toàn diệt (0/5 sống sót) qua Thợ Săn bắn Ma Sói cuối cùng -> HÒA (DRAW), không phải Dân Làng thắng', () => {
    const { room, engine } = createTestRoom([
      'WEREWOLF',
      'HUNTER',
      'VILLAGER',
      'VILLAGER',
      'VILLAGER',
    ]);
    const [wolf, hunter, v1, v2, v3] = room.players;
    v1.isAlive = false;
    v2.isAlive = false;
    v3.isAlive = false;

    engine.startNight(room);
    engine.handleWerewolfVote(room, wolf.id, hunter.id);
    expect(room.phase).toBe('HUNTER_SHOT');

    engine.handleHunterShot(room, hunter.id, wolf.id);
    expect(room.players.every((p) => !p.isAlive)).toBe(true);

    engine.afterMorningAnnouncement(room);
    expect(room.phase).toBe('GAME_OVER');
    expect(room.winner?.faction).toBe('DRAW');
    expect(room.winner?.winnerIds).toEqual([]);
  });

  it('Toàn diệt (0/5 sống sót) qua Kỵ Sĩ phản đòn giết Sói cuối cùng -> HÒA (DRAW)', () => {
    const { room, engine } = createTestRoom([
      'WEREWOLF',
      'KNIGHT',
      'VILLAGER',
      'VILLAGER',
      'VILLAGER',
    ]);
    const [wolf, knight, v1, v2, v3] = room.players;
    v1.isAlive = false;
    v2.isAlive = false;
    v3.isAlive = false;

    engine.startNight(room);
    engine.handleWerewolfVote(room, wolf.id, knight.id);
    expect(wolf.isAlive).toBe(false);
    expect(knight.isAlive).toBe(false);

    engine.afterMorningAnnouncement(room);
    expect(room.phase).toBe('GAME_OVER');
    expect(room.winner?.faction).toBe('DRAW');
    expect(room.winner?.winnerIds).toEqual([]);
  });

  it('Toàn diệt (0/5) qua Sói cắn + Phù Thủy đầu độc cùng đêm -> HÒA (DRAW)', () => {
    const { room, engine } = createTestRoom([
      'WEREWOLF',
      'WITCH',
      'VILLAGER',
      'VILLAGER',
      'VILLAGER',
    ]);
    const [wolf, witch, v1, v2, v3] = room.players;
    v1.isAlive = false;
    v2.isAlive = false;
    v3.isAlive = false;

    engine.startNight(room);
    engine.handleWerewolfVote(room, wolf.id, witch.id);
    engine.handleWitchAction(room, witch.id, { save: false, poisonTargetId: wolf.id });

    expect(wolf.isAlive).toBe(false);
    expect(witch.isAlive).toBe(false);
    engine.afterMorningAnnouncement(room);
    expect(room.phase).toBe('GAME_OVER');
    expect(room.winner?.faction).toBe('DRAW');
  });

  it('Chỉ còn duy nhất Thằng Ngố (chưa bị treo cổ) sống sót, 0 Dân & 0 Sói -> HÒA (DRAW), không phải Dân Làng thắng', () => {
    const { room } = createTestRoom([
      'TANNER',
      'WEREWOLF',
      'VILLAGER',
      'VILLAGER',
      'VILLAGER',
    ]);
    room.players[1].isAlive = false;
    room.players[2].isAlive = false;
    room.players[3].isAlive = false;
    room.players[4].isAlive = false;

    const winner = evaluateWinCondition(room);
    expect(winner?.faction).toBe('DRAW');
    expect(winner?.winnerIds).toEqual([]);
  });

  it('Bế tắc 3 vòng liên tiếp không có ai chết hay tiến triển -> HÒA (DRAW); có tiến triển sẽ reset bộ đếm', () => {
    const { room, engine } = createTestRoom([
      'WEREWOLF',
      'BODYGUARD',
      'VILLAGER',
      'VILLAGER',
      'VILLAGER',
    ]);

    // 2 rounds with no progress -> still playing
    engine.startNight(room);
    engine.afterVoteResult(room); // round 1 no progress
    expect(room.noProgressRounds).toBe(1);
    expect(room.phase).not.toBe('GAME_OVER');

    engine.afterVoteResult(room); // round 2 no progress
    expect(room.noProgressRounds).toBe(2);
    expect(room.phase).not.toBe('GAME_OVER');

    // Progress resets counter
    room.roundHadProgress = true;
    engine.afterVoteResult(room);
    expect(room.noProgressRounds).toBe(0);

    // Now 3 consecutive no-progress rounds -> DRAW
    engine.afterVoteResult(room); // 1
    engine.afterVoteResult(room); // 2
    engine.afterVoteResult(room); // 3 -> DRAW
    expect(room.phase).toBe('GAME_OVER');
    expect(room.winner?.faction).toBe('DRAW');
    expect(room.winner?.winnerIds).toEqual([]);
  });
});

describe('Sửa Lỗi Logic Game (Death Queue, Lovers Parity, Alpha/Witch)', () => {
  it('Hàng đợi chết đồng thời: Thợ Săn & nạn nhân khác chết cùng đêm + Cặp Đôi của Thợ Săn chết theo TRƯỚC khi mở HUNTER_SHOT', () => {
    const { room, engine } = createTestRoom([
      'WEREWOLF',
      'HUNTER',
      'WITCH',
      'VILLAGER',
      'VILLAGER',
    ]);
    const [wolf, hunter, witch, loverOfHunter, otherVillager] = room.players;
    room.lovers = [hunter.id, loverOfHunter.id];

    // Night: Wolf bites Hunter, Witch poisons otherVillager
    engine.startNight(room);
    engine.handleWerewolfVote(room, wolf.id, hunter.id);
    engine.handleWitchAction(room, witch.id, {
      save: false,
      poisonTargetId: otherVillager.id,
    });

    // When HUNTER_SHOT opens, BOTH otherVillager AND loverOfHunter must ALREADY be dead!
    expect(room.phase).toBe('HUNTER_SHOT');
    expect(hunter.isAlive).toBe(false);
    expect(otherVillager.isAlive).toBe(false);
    expect(loverOfHunter.isAlive).toBe(false);
    // Hunter cannot waste shot on already-dead victims
    expect(() => engine.handleHunterShot(room, hunter.id, otherVillager.id)).toThrow();
    expect(() => engine.handleHunterShot(room, hunter.id, loverOfHunter.id)).toThrow();
    // Hunter shoots wolf cleanly
    engine.handleHunterShot(room, hunter.id, wolf.id);
    expect(wolf.isAlive).toBe(false);
    expect(witch.isAlive).toBe(true);
  });

  it('Cặp Đôi khác phe (1 Sói + 1 Dân) cùng 1 Sói ngoài (3 người sống): Ma Sói KHÔNG tự động thắng sớm', () => {
    const { room } = createTestRoom([
      'WEREWOLF',
      'WEREWOLF',
      'VILLAGER',
      'VILLAGER',
      'VILLAGER',
    ]);
    const [wolfLover, wolfOutside, villagerLover, dead1, dead2] = room.players;
    dead1.isAlive = false;
    dead2.isAlive = false;
    room.lovers = [wolfLover.id, villagerLover.id];

    // 3 living: wolfLover + villagerLover (can outvote wolfOutside 2-1!) -> must NOT auto-win for WEREWOLF
    expect(evaluateWinCondition(room)).toBeNull();

    // Once wolfOutside is eliminated -> LOVERS win!
    wolfOutside.isAlive = false;
    expect(evaluateWinCondition(room)?.faction).toBe('LOVERS');
  });

  it('Sói Nguyền nguyền nạn nhân bị Phù Thủy đầu độc cùng đêm: nạn nhân chết sạch, Thợ Săn vẫn được bắn & không bị biến thành Sói chết', () => {
    const { room, engine } = createTestRoom([
      'ALPHA_WOLF',
      'HUNTER',
      'WITCH',
      'VILLAGER',
      'VILLAGER',
    ]);
    const [alpha, hunter, witch] = room.players;

    engine.startNight(room);
    engine.handleWerewolfVote(room, alpha.id, hunter.id);
    expect(room.phase).toBe('NIGHT_ALPHA_WOLF');
    engine.handleAlphaWolfCurse(room, alpha.id, true, hunter.id);

    expect(room.phase).toBe('NIGHT_WITCH');
    engine.handleWitchAction(room, witch.id, { save: false, poisonTargetId: hunter.id });

    // Hunter died to Witch Poison, NOT turned into Werewolf -> still gets HUNTER_SHOT!
    expect(hunter.turnedWerewolf).toBe(false);
    expect(hunter.isAlive).toBe(false);
    expect(room.phase).toBe('HUNTER_SHOT');
  });

  it('Phù Thủy không được tự đầu độc chính mình', () => {
    const { room, engine } = createTestRoom([
      'WEREWOLF',
      'WITCH',
      'VILLAGER',
      'VILLAGER',
      'VILLAGER',
    ]);
    const [wolf, witch, v1] = room.players;

    engine.startNight(room);
    engine.handleWerewolfVote(room, wolf.id, v1.id);
    expect(room.phase).toBe('NIGHT_WITCH');
    expect(() =>
      engine.handleWitchAction(room, witch.id, { save: false, poisonTargetId: witch.id })
    ).toThrow();
  });
});

describe('Tối Ưu Auto-Balancer (5..20 người, cả 3 phong cách)', () => {
  it('5–6 người: KHÔNG tự nhét Cupid/Cursed/Tanner/Silencer/WolfCub, LUÔN có Tiên Tri & >= 1 Dân Làng', () => {
    const forbiddenSmall: RoleId[] = ['CUPID', 'CURSED', 'TANNER', 'SILENCER', 'WOLF_CUB'];
    const styles: AutoStyle[] = ['BASIC', 'TACTICAL', 'CHAOS'];

    for (const n of [5, 6]) {
      for (const style of styles) {
        for (let run = 0; run < 5; run += 1) {
          const res = balanceRoles({ playerCount: n, mode: 'AUTO', style });
          expect(res.evaluation.isValidToStart).toBe(true);
          expect(res.roleCounts.SEER).toBe(1);
          expect(res.roleCounts.VILLAGER).toBeGreaterThanOrEqual(1);
          for (const bad of forbiddenSmall) {
            expect(res.roleCounts[bad]).toBe(0);
          }
          expect(res.elapsedMs).toBeLessThan(10);
        }
      }
    }
  });

  it('5..20 người: LUÔN có vai điều tra (SEER/DETECTIVE), không có SHADOW_WOLF thiếu SEER, <= 1 solo killer khi N < 14', () => {
    const styles: AutoStyle[] = ['BASIC', 'TACTICAL', 'CHAOS'];

    for (let n = 5; n <= 20; n += 1) {
      for (const style of styles) {
        const res = balanceRoles({ playerCount: n, mode: 'AUTO', style });
        expect(res.evaluation.isValidToStart).toBe(true);
        expect(res.roleCounts.SEER + res.roleCounts.DETECTIVE).toBeGreaterThanOrEqual(1);
        if (res.roleCounts.SHADOW_WOLF > 0) {
          expect(res.roleCounts.SEER).toBeGreaterThanOrEqual(1);
        }
        if (n < 14) {
          const soloKillers =
            res.roleCounts.SERIAL_KILLER + res.roleCounts.ARSONIST + res.roleCounts.WHITE_WOLF;
          expect(soloKillers).toBeLessThanOrEqual(1);
        }
        expect(res.elapsedMs).toBeLessThan(10);
      }
    }
  });
});

describe('Luật Ẩn Role Khi Chết & Chế Độ Linh Hồn (Dead Spectator Omniscience)', () => {
  it('Mặc định revealRoleOnDeath = false; người sống không thấy role người chết, chỉ người chết thấy toàn bộ role', () => {
    const { room, engine, roomManager } = createTestRoom([
      'WEREWOLF',
      'SEER',
      'VILLAGER',
      'VILLAGER',
      'VILLAGER',
    ]);
    expect(room.settings.revealRoleOnDeath).toBe(false);

    const [wolf, seer, v1, v2] = room.players;
    v1.isAlive = false;
    room.phase = 'DAY_DISCUSSION';

    const pub = roomManager.getPublicRoomState(room);
    const pubV1 = pub.players.find((p) => p.id === v1.id);
    const pubWolf = pub.players.find((p) => p.id === wolf.id);
    expect(pubV1?.revealedRole).toBeNull();
    expect(pubWolf?.revealedRole).toBeNull();

    const alivePriv = engine.getPrivateState(room, v2.id);
    expect(alivePriv.spectatorRoles).toEqual({});

    const deadPriv = engine.getPrivateState(room, v1.id);
    expect(deadPriv.spectatorRoles?.[wolf.id]).toBe('WEREWOLF');
    expect(deadPriv.spectatorRoles?.[seer.id]).toBe('SEER');
    expect(deadPriv.spectatorRoles?.[v1.id]).toBe('VILLAGER');
    expect(deadPriv.spectatorRoles?.[v2.id]).toBe('VILLAGER');

    v1.isAlive = true;
    const revivedPriv = engine.getPrivateState(room, v1.id);
    expect(revivedPriv.spectatorRoles).toEqual({});
  });
});
