import { randomInt } from 'node:crypto';
import type {
  DeathCause,
  DeathEvent,
  DetectiveResult,
  Faction,
  GamePhase,
  MediumResult,
  NightState,
  PlayerState,
  RoleId,
  RoomStateInternal,
  RuleModifiers,
  SeerResult,
  WinnerInfo,
  WolfSeerResult,
} from './types.js';

export interface NightActionPayload {
  targetId?: string | null;
  targetIds?: string[];
  save?: boolean;
  saveTargetId?: string | null;
  poisonTargetId?: string | null;
  curse?: boolean;
  action?: 'DOUSE' | 'IGNITE';
}

export interface RoleActionContext {
  room: RoomStateInternal;
  nightState: NightState;
  rules: RuleModifiers;
  onSeerResult?: (socketId: string, result: SeerResult) => void;
  onWolfSeerResult?: (socketId: string, result: WolfSeerResult) => void;
  onMediumResult?: (socketId: string, result: MediumResult) => void;
  onDetectiveResult?: (socketId: string, result: DetectiveResult) => void;
}

export interface DeathHookContext {
  room: RoomStateInternal;
  rules: RuleModifiers;
  queue: DeathResolutionQueue;
}

export interface DayStartContext {
  room: RoomStateInternal;
  nightState: NightState | null;
  rules: RuleModifiers;
}

export interface WinCheckContext {
  room: RoomStateInternal;
  livingPlayers: PlayerState[];
}

export type RoleBalanceTier =
  | 'CORE_ANCHOR'
  | 'VILLAGER_BUFFER'
  | 'OPTIONAL_TACTICAL'
  | 'SYNERGY_DEPENDENT'
  | 'SOLO_THREAT';

export interface RoleDefinition {
  id: RoleId;
  name: string;
  faction: Faction;
  weight: number;
  /** Independent 3rd-faction threat rating (Axis 2) for NEUTRAL roles */
  neutralThreat?: number;
  tier: RoleBalanceTier;
  requiresRoles?: RoleId[];
  minVanillaVillagers?: number;
  minRegularWolves?: number;
  isSoloThreat?: boolean;
  nightPriority: number | null;
  nightPhase: GamePhase | null;
  onlyFirstNight: boolean;
  maxCount: number;
  minRecommendedPlayers?: number;
  isWolfPack?: boolean;
  onNightAction?(ctx: RoleActionContext, player: PlayerState, payload: NightActionPayload): unknown;
  onDeath?(ctx: DeathHookContext, player: PlayerState, event: DeathEvent): void;
  onDayStart?(ctx: DayStartContext, player: PlayerState): void;
  checkWinCondition?(ctx: WinCheckContext): WinnerInfo | null;
}

export interface DeathDrainResult {
  status: 'COMPLETED' | 'PAUSED_FOR_HUNTER';
  hunterId?: string;
  processedDeaths: DeathEvent[];
}

const ELDER_POWER_LOSS_CAUSES: ReadonlySet<DeathCause> = new Set<DeathCause>([
  'DAY_LYNCH',
  'WITCH_POISON',
  'HUNTER_SHOT',
]);

function findLivingPlayer(room: RoomStateInternal, playerId: string | null | undefined): PlayerState | null {
  if (!playerId) {
    return null;
  }
  return room.players.find((p) => p.id === playerId && p.isAlive) ?? null;
}

export class DeathResolutionQueue {
  private queue: DeathEvent[] = [];
  private pausedHunterId: string | null = null;

  public enqueue(event: DeathEvent): void {
    this.queue.push(event);
  }

  public enqueueMany(events: DeathEvent[]): void {
    for (const event of events) {
      this.queue.push(event);
    }
  }

  public pauseForHunter(hunterId: string): void {
    this.pausedHunterId = hunterId;
  }

  public hasPending(): boolean {
    return this.queue.length > 0;
  }

  public drain(room: RoomStateInternal): DeathDrainResult {
    this.pausedHunterId = null;
    const processedDeaths: DeathEvent[] = [];

    while (this.queue.length > 0) {
      const event = this.queue.shift();
      if (!event) {
        continue;
      }

      const player = room.players.find((p) => p.id === event.playerId);
      if (!player || !player.isAlive) {
        continue;
      }

      player.isAlive = false;
      processedDeaths.push(event);

      if (player.role) {
        ROLE_REGISTRY[player.role].onDeath?.(
          {
            room,
            rules: room.settings.rules,
            queue: this,
          },
          player,
          event,
        );
      }

      // Executioner contract resolution when target dies
      if (room.executionerTargetId && room.executionerTargetId === player.id) {
        const exec = room.players.find(
          (p) => p.isAlive && p.role === 'EXECUTIONER' && !p.turnedWerewolf,
        );
        if (exec) {
          const isLoverOfTarget = Boolean(
            room.lovers &&
              room.lovers.includes(exec.id) &&
              room.lovers.includes(player.id),
          );
          if (event.cause === 'DAY_LYNCH' && !isLoverOfTarget) {
            room.executionerWinnerId = exec.id;
          } else {
            room.executionerTargetId = null;
            exec.privateNotices.push(
              `Mục tiêu của bạn (${player.name}) đã chết không phải do treo cổ — từ giờ bạn trở thành Thằng Ngố và sẽ thắng nếu bị làng treo cổ ban ngày!`,
            );
          }
        }
      }

      if (room.lovers && (room.lovers[0] === player.id || room.lovers[1] === player.id)) {
        const partnerId = room.lovers[0] === player.id ? room.lovers[1] : room.lovers[0];
        const partner = room.players.find((p) => p.id === partnerId);
        if (partner && partner.isAlive) {
          this.enqueue({
            playerId: partnerId,
            cause: 'HEARTBREAK',
            sourceId: player.id,
          });
        }
      }
    }

    if (
      this.pausedHunterId &&
      !areVillagerPowersDisabled(room) &&
      room.tannerWinnerId === null &&
      room.executionerWinnerId === null &&
      room.players.some((p) => p.isAlive && p.id !== this.pausedHunterId)
    ) {
      return {
        status: 'PAUSED_FOR_HUNTER',
        hunterId: this.pausedHunterId,
        processedDeaths,
      };
    }

    return {
      status: 'COMPLETED',
      processedDeaths,
    };
  }
}

export const ROLE_REGISTRY: Record<RoleId, RoleDefinition> = {
  VILLAGER: {
    id: 'VILLAGER',
    name: 'Dân Làng',
    faction: 'VILLAGER',
    weight: 1,
    tier: 'VILLAGER_BUFFER',
    nightPriority: null,
    nightPhase: null,
    onlyFirstNight: false,
    maxCount: Infinity,
  },

  BODYGUARD: {
    id: 'BODYGUARD',
    name: 'Bảo Vệ',
    faction: 'VILLAGER',
    weight: 4,
    tier: 'CORE_ANCHOR',
    nightPriority: 20,
    nightPhase: 'NIGHT_BODYGUARD',
    onlyFirstNight: false,
    maxCount: 1,
    onNightAction(ctx, player, payload) {
      const target = findLivingPlayer(ctx.room, payload.targetId);
      if (!target) {
        throw new Error('Mục tiêu bảo vệ không hợp lệ hoặc đã chết.');
      }
      if (!ctx.rules.bodyguardCanSelfProtect && target.id === player.id) {
        throw new Error('Luật phòng không cho phép Bảo Vệ tự bảo vệ bản thân.');
      }
      if (player.lastProtectedId === target.id) {
        throw new Error('Không thể bảo vệ cùng một người trong 2 đêm liên tiếp.');
      }
      ctx.nightState.bodyguardTargetId = target.id;
      ctx.nightState.bodyguardSubmitted = true;
      player.lastProtectedId = target.id;
    },
  },

  HUNTER: {
    id: 'HUNTER',
    name: 'Thợ Săn',
    faction: 'VILLAGER',
    weight: 4,
    tier: 'CORE_ANCHOR',
    nightPriority: null,
    nightPhase: null,
    onlyFirstNight: false,
    maxCount: 1,
    onDeath(ctx, player) {
      if (
        areVillagerPowersDisabled(ctx.room) ||
        ctx.room.tannerWinnerId !== null ||
        ctx.room.executionerWinnerId !== null ||
        player.turnedWerewolf
      ) {
        return;
      }
      const hasOtherLiving = ctx.room.players.some((p) => p.isAlive && p.id !== player.id);
      if (hasOtherLiving) {
        ctx.queue.pauseForHunter(player.id);
      }
    },
  },

  WITCH: {
    id: 'WITCH',
    name: 'Phù Thủy',
    faction: 'VILLAGER',
    weight: 7,
    tier: 'CORE_ANCHOR',
    minVanillaVillagers: 1,
    nightPriority: 50,
    nightPhase: 'NIGHT_WITCH',
    onlyFirstNight: false,
    maxCount: 1,
    minRecommendedPlayers: 6,
    onNightAction(ctx, player, payload) {
      const effectiveSaveTargetId = payload.save
        ? payload.saveTargetId || ctx.nightState.bittenPlayerIds[0] || null
        : null;
      const poisonTargetId = payload.poisonTargetId ?? null;

      if (
        ctx.room.dayNumber === 1 &&
        ctx.rules.noFirstNightKill &&
        (effectiveSaveTargetId || poisonTargetId)
      ) {
        throw new Error('Luật Miễn tử Đêm 1 đang bật — Phù Thủy không thể dùng thuốc trong Đêm 1.');
      }

      if (effectiveSaveTargetId) {
        if (!player.witchPotions.hasHeal) {
          throw new Error('Phù Thủy đã hết bình thuốc cứu.');
        }
        if (!ctx.nightState.bittenPlayerIds.includes(effectiveSaveTargetId)) {
          throw new Error('Mục tiêu cứu không nằm trong danh sách bị Sói cắn đêm nay.');
        }
        if (
          effectiveSaveTargetId === player.id &&
          ctx.room.dayNumber === 1 &&
          !ctx.rules.witchCanSelfSaveNight1
        ) {
          throw new Error('Luật phòng không cho phép Phù Thủy tự cứu mình vào Đêm 1.');
        }
      }

      if (poisonTargetId) {
        if (!player.witchPotions.hasPoison) {
          throw new Error('Phù Thủy đã hết bình thuốc độc.');
        }
        const poisonTarget = findLivingPlayer(ctx.room, poisonTargetId);
        if (!poisonTarget) {
          throw new Error('Mục tiêu đầu độc không hợp lệ hoặc đã chết.');
        }
        if (poisonTarget.id === player.id) {
          throw new Error('Phù Thủy không thể tự đầu độc chính mình.');
        }
      }

      if (
        effectiveSaveTargetId &&
        poisonTargetId &&
        !ctx.rules.witchCanUseBothPotionsSameNight
      ) {
        throw new Error('Luật phòng không cho phép Phù Thủy dùng cả 2 bình trong cùng 1 đêm.');
      }

      if (effectiveSaveTargetId) {
        ctx.nightState.witchSavedTargetId = effectiveSaveTargetId;
        player.witchPotions.hasHeal = false;
      } else {
        ctx.nightState.witchSavedTargetId = null;
      }

      if (poisonTargetId) {
        ctx.nightState.witchPoisonTargetId = poisonTargetId;
        player.witchPotions.hasPoison = false;
      } else {
        ctx.nightState.witchPoisonTargetId = null;
      }

      ctx.nightState.witchSubmitted = true;
    },
  },

  ELDER: {
    id: 'ELDER',
    name: 'Già Làng',
    faction: 'VILLAGER',
    weight: 5,
    tier: 'OPTIONAL_TACTICAL',
    nightPriority: null,
    nightPhase: null,
    onlyFirstNight: false,
    maxCount: 1,
    minRecommendedPlayers: 9,
    onDeath(ctx, _player, event) {
      if (ELDER_POWER_LOSS_CAUSES.has(event.cause)) {
        ctx.room.villagerPowersDisabledFromNight = ctx.room.dayNumber + 1;
      }
    },
  },

  SILENCER: {
    id: 'SILENCER',
    name: 'Pháp Sư Câm',
    faction: 'VILLAGER',
    weight: 1,
    tier: 'OPTIONAL_TACTICAL',
    nightPriority: 30,
    nightPhase: 'NIGHT_SILENCER',
    onlyFirstNight: false,
    maxCount: 1,
    minRecommendedPlayers: 8,
    onNightAction(ctx, player, payload) {
      const target = findLivingPlayer(ctx.room, payload.targetId);
      if (!target) {
        throw new Error('Mục tiêu bị câm không hợp lệ hoặc đã chết.');
      }
      if (target.id === player.lastSilencedId) {
        throw new Error('Không thể làm câm cùng một người trong 2 đêm liên tiếp.');
      }
      ctx.nightState.silencerTargetId = target.id;
      ctx.nightState.silencerSubmitted = true;
      player.lastSilencedId = target.id;
    },
    onDayStart(ctx) {
      const target = findLivingPlayer(ctx.room, ctx.nightState?.silencerTargetId);
      if (target) {
        ctx.room.silencedPlayerId = target.id;
      }
    },
  },

  SEER: {
    id: 'SEER',
    name: 'Tiên Tri',
    faction: 'VILLAGER',
    weight: 7,
    tier: 'CORE_ANCHOR',
    minVanillaVillagers: 1,
    nightPriority: 70,
    nightPhase: 'NIGHT_SEER',
    onlyFirstNight: false,
    maxCount: 1,
    onNightAction(ctx, player, payload) {
      const target = findLivingPlayer(ctx.room, payload.targetId);
      if (!target || target.id === player.id) {
        throw new Error('Mục tiêu soi của Tiên Tri không hợp lệ.');
      }
      const isShadowDecoy = ctx.nightState.shadowDecoyPlayerId === target.id;
      const result: SeerResult = {
        dayNumber: ctx.room.dayNumber,
        targetId: target.id,
        targetName: target.name,
        isWerewolf:
          isShadowDecoy ||
          (isWolfPackMember(target) && target.role !== 'SHADOW_WOLF'),
      };
      player.seerHistory.push(result);
      ctx.nightState.seerSubmitted = true;
      if (!player.isBot && player.socketId) {
        ctx.onSeerResult?.(player.socketId, result);
      }
      return result;
    },
    onDeath(ctx) {
      const apprentice = ctx.room.players.find(
        (p) => p.isAlive && p.role === 'APPRENTICE_SEER' && !p.turnedWerewolf,
      );
      if (apprentice && !ctx.room.apprenticeSeerPromoted) {
        ctx.room.apprenticeSeerPromoted = true;
        apprentice.privateNotices.push(
          'Tiên Tri đã ngã xuống — bạn đã kế thừa sức mạnh Tiên Tri và sẽ thức dậy soi từ đêm tới!',
        );
      }
    },
  },

  APPRENTICE_SEER: {
    id: 'APPRENTICE_SEER',
    name: 'Tập Sự Tiên Tri',
    faction: 'VILLAGER',
    weight: 3,
    tier: 'SYNERGY_DEPENDENT',
    requiresRoles: ['SEER'],
    minVanillaVillagers: 1,
    nightPriority: null,
    nightPhase: null,
    onlyFirstNight: false,
    maxCount: 1,
    minRecommendedPlayers: 8,
    onNightAction(ctx, player, payload) {
      return ROLE_REGISTRY.SEER.onNightAction?.(ctx, player, payload);
    },
  },

  CUPID: {
    id: 'CUPID',
    name: 'Cupid',
    faction: 'VILLAGER',
    weight: -1,
    tier: 'OPTIONAL_TACTICAL',
    nightPriority: 10,
    nightPhase: 'NIGHT_CUPID',
    onlyFirstNight: true,
    maxCount: 1,
    minRecommendedPlayers: 8,
    onNightAction(ctx, _player, payload) {
      const targetIds = payload.targetIds ?? [];
      if (targetIds.length !== 2 || targetIds[0] === targetIds[1]) {
        throw new Error('Cupid phải chọn đúng 2 người chơi khác nhau để ghép đôi.');
      }
      const lover1 = findLivingPlayer(ctx.room, targetIds[0]);
      const lover2 = findLivingPlayer(ctx.room, targetIds[1]);
      if (!lover1 || !lover2) {
        throw new Error('Người chơi được chọn ghép đôi không hợp lệ hoặc đã chết.');
      }
      ctx.room.lovers = [lover1.id, lover2.id];
      ctx.nightState.cupidSubmitted = true;
      lover1.privateNotices.push(
        `Cupid đã se duyên bạn với ${lover2.name}. Nếu một người chết, người kia cũng sẽ chết theo!`,
      );
      lover2.privateNotices.push(
        `Cupid đã se duyên bạn với ${lover1.name}. Nếu một người chết, người kia cũng sẽ chết theo!`,
      );

      // Guard compound interaction: if Cupid links Executioner with their own contract target,
      // reassign Executioner's target to another living Villager (or clear contract if none exists).
      if (ctx.room.executionerTargetId) {
        const execLover =
          lover1.role === 'EXECUTIONER' && !lover1.turnedWerewolf && lover2.id === ctx.room.executionerTargetId
            ? lover1
            : lover2.role === 'EXECUTIONER' && !lover2.turnedWerewolf && lover1.id === ctx.room.executionerTargetId
              ? lover2
              : null;
        if (execLover) {
          const partnerId = execLover.id === lover1.id ? lover2.id : lover1.id;
          const plainVillagers = ctx.room.players.filter(
            (p) => p.isAlive && p.id !== execLover.id && p.id !== partnerId && p.role === 'VILLAGER',
          );
          const nonMayorVillagers = ctx.room.players.filter(
            (p) =>
              p.isAlive &&
              p.id !== execLover.id &&
              p.id !== partnerId &&
              p.role !== null &&
              ROLE_REGISTRY[p.role].faction === 'VILLAGER' &&
              p.role !== 'MAYOR',
          );
          const anyVillagers = ctx.room.players.filter(
            (p) =>
              p.isAlive &&
              p.id !== execLover.id &&
              p.id !== partnerId &&
              p.role !== null &&
              ROLE_REGISTRY[p.role].faction === 'VILLAGER',
          );
          const pool =
            plainVillagers.length > 0
              ? plainVillagers
              : nonMayorVillagers.length > 0
                ? nonMayorVillagers
                : anyVillagers;
          if (pool.length > 0) {
            const newTarget = pool[randomInt(0, pool.length)];
            ctx.room.executionerTargetId = newTarget.id;
            execLover.privateNotices.push(
              `Cupid đã ghép đôi bạn với mục tiêu cũ — hợp đồng Đao Phủ được đổi sang mục tiêu mới: ${newTarget.name}!`,
            );
          } else {
            ctx.room.executionerTargetId = null;
            execLover.privateNotices.push(
              'Cupid đã ghép đôi bạn với mục tiêu cũ và không còn mục tiêu thay thế — hợp đồng Đao Phủ đã bị hủy!',
            );
          }
        }
      }
    },
  },

  CURSED: {
    id: 'CURSED',
    name: 'Bán Sói',
    faction: 'VILLAGER',
    weight: -3,
    tier: 'OPTIONAL_TACTICAL',
    nightPriority: null,
    nightPhase: null,
    onlyFirstNight: false,
    maxCount: 1,
    minRecommendedPlayers: 8,
  },

  MAYOR: {
    id: 'MAYOR',
    name: 'Thị Trưởng',
    faction: 'VILLAGER',
    weight: 4,
    tier: 'OPTIONAL_TACTICAL',
    nightPriority: null,
    nightPhase: null,
    onlyFirstNight: false,
    maxCount: 1,
    minRecommendedPlayers: 6,
  },

  DETECTIVE: {
    id: 'DETECTIVE',
    name: 'Thám Tử',
    faction: 'VILLAGER',
    weight: 3,
    tier: 'OPTIONAL_TACTICAL',
    minVanillaVillagers: 1,
    nightPriority: 72,
    nightPhase: 'NIGHT_DETECTIVE',
    onlyFirstNight: false,
    maxCount: 1,
    minRecommendedPlayers: 7,
    onNightAction(ctx, player, payload) {
      const targetIds = payload.targetIds ?? [];
      if (targetIds.length !== 2 || targetIds[0] === targetIds[1]) {
        throw new Error('Thám Tử phải chọn đúng 2 người chơi còn sống khác nhau.');
      }
      if (targetIds[0] === player.id || targetIds[1] === player.id) {
        throw new Error('Thám Tử không thể tự điều tra bản thân.');
      }
      const t1 = findLivingPlayer(ctx.room, targetIds[0]);
      const t2 = findLivingPlayer(ctx.room, targetIds[1]);
      if (!t1 || !t2) {
        throw new Error('Mục tiêu điều tra của Thám Tử không hợp lệ hoặc đã chết.');
      }
      const f1 = getDetectiveFaction(t1);
      const f2 = getDetectiveFaction(t2);
      const result: DetectiveResult = {
        dayNumber: ctx.room.dayNumber,
        targetIds: [t1.id, t2.id],
        targetNames: [t1.name, t2.name],
        sameFaction: f1 === f2,
      };
      player.detectiveHistory.push(result);
      ctx.nightState.detectiveSubmitted = true;
      if (!player.isBot && player.socketId) {
        ctx.onDetectiveResult?.(player.socketId, result);
      }
      return result;
    },
  },

  MEDIUM: {
    id: 'MEDIUM',
    name: 'Cô Đồng',
    faction: 'VILLAGER',
    weight: 4,
    tier: 'OPTIONAL_TACTICAL',
    nightPriority: 65,
    nightPhase: 'NIGHT_MEDIUM',
    onlyFirstNight: false,
    maxCount: 1,
    minRecommendedPlayers: 7,
    onNightAction(ctx, player, payload) {
      const target = payload.targetId
        ? ctx.room.players.find((p) => p.id === payload.targetId && !p.isAlive) ?? null
        : null;
      if (!target || !target.role) {
        throw new Error('Mục tiêu gọi hồn của Cô Đồng không hợp lệ hoặc còn sống.');
      }
      const result: MediumResult = {
        dayNumber: ctx.room.dayNumber,
        targetId: target.id,
        targetName: target.name,
        role: target.role,
        roleName: ROLE_REGISTRY[target.role].name,
        faction: getEffectiveFaction(target),
      };
      player.mediumHistory.push(result);
      ctx.nightState.mediumSubmitted = true;
      if (!player.isBot && player.socketId) {
        ctx.onMediumResult?.(player.socketId, result);
      }
      return result;
    },
  },

  NECROMANCER: {
    id: 'NECROMANCER',
    name: 'Chiêu Hồn Sư',
    faction: 'VILLAGER',
    weight: 6,
    tier: 'OPTIONAL_TACTICAL',
    nightPriority: 68,
    nightPhase: 'NIGHT_NECROMANCER',
    onlyFirstNight: false,
    maxCount: 1,
    minRecommendedPlayers: 8,
    onNightAction(ctx, player, payload) {
      if (player.necromancerReviveUsed) {
        throw new Error('Bạn đã sử dụng quyền hồi sinh duy nhất trong trận này rồi.');
      }
      if (!payload.targetId) {
        ctx.nightState.necromancerTargetId = null;
        ctx.nightState.necromancerSubmitted = true;
        return { revived: false };
      }
      const target = ctx.room.players.find((p) => p.id === payload.targetId);
      if (!target || target.isAlive) {
        throw new Error('Chỉ có thể chọn hồi sinh một người chơi đã tử vong.');
      }
      ctx.nightState.necromancerTargetId = target.id;
      ctx.nightState.necromancerSubmitted = true;
      return { revived: true, targetId: target.id };
    },
  },

  KNIGHT: {
    id: 'KNIGHT',
    name: 'Kỵ Sĩ',
    faction: 'VILLAGER',
    weight: 5,
    tier: 'OPTIONAL_TACTICAL',
    nightPriority: null,
    nightPhase: null,
    onlyFirstNight: false,
    maxCount: 1,
    minRecommendedPlayers: 7,
    onDeath(ctx, player, event) {
      if (
        event.cause !== 'WOLF_BITE' ||
        areVillagerPowersDisabled(ctx.room) ||
        player.turnedWerewolf
      ) {
        return;
      }
      const livingWolves = ctx.room.players.filter((p) => p.isAlive && isWolfPackMember(p));
      if (livingWolves.length === 0) {
        return;
      }
      const wolfVotes = ctx.room.nightState?.wolfVotes;
      const attackingWolves = wolfVotes
        ? livingWolves.filter((w) => wolfVotes.get(w.id)?.includes(player.id))
        : [];
      const pool = attackingWolves.length > 0 ? attackingWolves : livingWolves;
      const wolfTarget = pool[randomInt(0, pool.length)];
      ctx.queue.enqueue({
        playerId: wolfTarget.id,
        cause: 'KNIGHT_COUNTER',
        sourceId: player.id,
      });
    },
  },

  WEREWOLF: {
    id: 'WEREWOLF',
    name: 'Ma Sói',
    faction: 'WEREWOLF',
    weight: -6,
    tier: 'CORE_ANCHOR',
    nightPriority: 40,
    nightPhase: 'NIGHT_WEREWOLF',
    onlyFirstNight: false,
    maxCount: Infinity,
    isWolfPack: true,
  },

  WOLF_CUB: {
    id: 'WOLF_CUB',
    name: 'Sói Con',
    faction: 'WEREWOLF',
    weight: -7,
    tier: 'OPTIONAL_TACTICAL',
    nightPriority: 40,
    nightPhase: 'NIGHT_WEREWOLF',
    onlyFirstNight: false,
    maxCount: 1,
    minRecommendedPlayers: 8,
    isWolfPack: true,
    onDeath(ctx) {
      ctx.room.wolfDoubleBiteNight = ctx.room.dayNumber + 1;
    },
  },

  WOLF_SEER: {
    id: 'WOLF_SEER',
    name: 'Sói Tiên Tri',
    faction: 'WEREWOLF',
    weight: -6,
    tier: 'OPTIONAL_TACTICAL',
    nightPriority: 40,
    nightPhase: 'NIGHT_WEREWOLF',
    onlyFirstNight: false,
    maxCount: 1,
    minRecommendedPlayers: 9,
    isWolfPack: true,
    onNightAction(ctx, player, payload) {
      const target = findLivingPlayer(ctx.room, payload.targetId);
      if (!target || target.id === player.id) {
        throw new Error('Mục tiêu soi của Sói Tiên Tri không hợp lệ.');
      }
      if (!target.role) {
        throw new Error('Mục tiêu chưa được phân vai.');
      }
      const result: WolfSeerResult = {
        dayNumber: ctx.room.dayNumber,
        targetId: target.id,
        targetName: target.name,
        role: target.role,
        roleName: ROLE_REGISTRY[target.role].name,
      };
      player.wolfSeerHistory.push(result);
      ctx.nightState.wolfSeerTargetId = target.id;
      ctx.nightState.wolfSeerSubmitted = true;
      if (!player.isBot && player.socketId) {
        ctx.onWolfSeerResult?.(player.socketId, result);
      }
      return result;
    },
  },

  ALPHA_WOLF: {
    id: 'ALPHA_WOLF',
    name: 'Sói Nguyền',
    faction: 'WEREWOLF',
    weight: -9,
    tier: 'OPTIONAL_TACTICAL',
    nightPriority: 40,
    nightPhase: 'NIGHT_WEREWOLF',
    onlyFirstNight: false,
    maxCount: 1,
    minRecommendedPlayers: 10,
    isWolfPack: true,
    onNightAction(ctx, player, payload) {
      if (!payload.curse) {
        ctx.nightState.alphaSubmitted = true;
        return;
      }
      if (!player.hasAlphaCurse) {
        throw new Error('Sói Nguyền đã sử dụng hết quyền nguyền rủa.');
      }
      const targetId = payload.targetId ?? null;
      if (!targetId || !ctx.nightState.bittenPlayerIds.includes(targetId)) {
        throw new Error('Chỉ có thể nguyền người vừa bị bầy Sói cắn đêm nay.');
      }
      const target = findLivingPlayer(ctx.room, targetId);
      if (!target) {
        throw new Error('Mục tiêu nguyền rủa không hợp lệ hoặc đã chết.');
      }
      player.hasAlphaCurse = false;
      ctx.nightState.alphaCurseUsedTonight = true;
      ctx.nightState.alphaCurseTargetId = target.id;
      ctx.nightState.alphaSubmitted = true;
      ctx.nightState.bittenPlayerIds = ctx.nightState.bittenPlayerIds.filter(
        (id) => id !== target.id,
      );
      if (!ctx.nightState.pendingTurnedNoticeIds.includes(target.id)) {
        ctx.nightState.pendingTurnedNoticeIds.push(target.id);
      }
    },
  },

  SHADOW_WOLF: {
    id: 'SHADOW_WOLF',
    name: 'Sói Ẩn Danh',
    faction: 'WEREWOLF',
    weight: -6,
    tier: 'SYNERGY_DEPENDENT',
    requiresRoles: ['SEER'],
    nightPriority: 40,
    nightPhase: 'NIGHT_WEREWOLF',
    onlyFirstNight: false,
    maxCount: 1,
    minRecommendedPlayers: 8,
    isWolfPack: true,
  },

  WHITE_WOLF: {
    id: 'WHITE_WOLF',
    name: 'Sói Trắng',
    faction: 'NEUTRAL',
    weight: 0,
    neutralThreat: 6,
    tier: 'SOLO_THREAT',
    minRegularWolves: 2,
    isSoloThreat: true,
    nightPriority: 42,
    nightPhase: 'NIGHT_WHITE_WOLF',
    onlyFirstNight: false,
    maxCount: 1,
    minRecommendedPlayers: 11,
    isWolfPack: true,
    onNightAction(ctx, player, payload) {
      if (payload.targetId === null || payload.targetId === undefined || payload.targetId === '') {
        ctx.nightState.whiteWolfTargetId = null;
        ctx.nightState.whiteWolfSubmitted = true;
        return;
      }
      const target = findLivingPlayer(ctx.room, payload.targetId);
      if (!target || target.id === player.id) {
        throw new Error('Mục tiêu của Sói Trắng không hợp lệ.');
      }
      ctx.nightState.whiteWolfTargetId = target.id;
      ctx.nightState.whiteWolfSubmitted = true;
    },
    checkWinCondition(ctx) {
      if (ctx.livingPlayers.length === 1 && ctx.livingPlayers[0].role === 'WHITE_WOLF') {
        return {
          faction: 'NEUTRAL',
          reason: 'Sói Trắng đã phản bội bầy đàn và trở thành kẻ sống sót cuối cùng!',
          winnerIds: [ctx.livingPlayers[0].id],
        };
      }
      return null;
    },
  },

  TANNER: {
    id: 'TANNER',
    name: 'Thằng Ngố',
    faction: 'NEUTRAL',
    weight: 0,
    neutralThreat: 2,
    tier: 'OPTIONAL_TACTICAL',
    nightPriority: null,
    nightPhase: null,
    onlyFirstNight: false,
    maxCount: 1,
    minRecommendedPlayers: 8,
    onDeath(ctx, player, event) {
      if (event.cause === 'DAY_LYNCH' && !player.turnedWerewolf) {
        ctx.room.tannerWinnerId = player.id;
      }
    },
    checkWinCondition(ctx) {
      if (ctx.room.tannerWinnerId) {
        return {
          faction: 'NEUTRAL',
          reason: 'Thằng Ngố đã bị treo cổ và giành chiến thắng tuyệt đối!',
          winnerIds: [ctx.room.tannerWinnerId],
        };
      }
      return null;
    },
  },

  EXECUTIONER: {
    id: 'EXECUTIONER',
    name: 'Đao Phủ',
    faction: 'NEUTRAL',
    weight: 0,
    neutralThreat: 3,
    tier: 'SYNERGY_DEPENDENT',
    minVanillaVillagers: 2,
    nightPriority: null,
    nightPhase: null,
    onlyFirstNight: false,
    maxCount: 1,
    minRecommendedPlayers: 9,
    onDeath(ctx, player, event) {
      // If Executioner's target already died at night (executionerTargetId === null),
      // Executioner falls back to Tanner behavior and wins if lynched!
      if (
        event.cause === 'DAY_LYNCH' &&
        !player.turnedWerewolf &&
        ctx.room.executionerTargetId === null
      ) {
        ctx.room.tannerWinnerId = player.id;
      }
    },
    checkWinCondition(ctx) {
      if (
        ctx.room.executionerWinnerId &&
        ctx.livingPlayers.some(
          (p) => p.id === ctx.room.executionerWinnerId && !p.turnedWerewolf,
        )
      ) {
        return {
          faction: 'NEUTRAL',
          reason: 'Đao Phủ đã khiến mục tiêu bị treo cổ ban ngày và hoàn thành hợp đồng!',
          winnerIds: [ctx.room.executionerWinnerId],
        };
      }
      return null;
    },
  },

  SERIAL_KILLER: {
    id: 'SERIAL_KILLER',
    name: 'Sát Nhân',
    faction: 'NEUTRAL',
    weight: 0,
    neutralThreat: 7,
    tier: 'SOLO_THREAT',
    isSoloThreat: true,
    nightPriority: 60,
    nightPhase: 'NIGHT_SERIAL_KILLER',
    onlyFirstNight: false,
    maxCount: 1,
    minRecommendedPlayers: 12,
    onNightAction(ctx, player, payload) {
      const target = findLivingPlayer(ctx.room, payload.targetId);
      if (!target || target.id === player.id) {
        throw new Error('Mục tiêu của Sát Nhân không hợp lệ.');
      }
      ctx.nightState.serialKillerTargetId = target.id;
      ctx.nightState.serialKillerSubmitted = true;
    },
    checkWinCondition(ctx) {
      if (
        ctx.livingPlayers.length === 1 &&
        ctx.livingPlayers[0].role === 'SERIAL_KILLER' &&
        !ctx.livingPlayers[0].turnedWerewolf
      ) {
        return {
          faction: 'NEUTRAL',
          reason: 'Sát Nhân Hàng Loạt là kẻ sống sót cuối cùng!',
          winnerIds: [ctx.livingPlayers[0].id],
        };
      }
      return null;
    },
  },

  ARSONIST: {
    id: 'ARSONIST',
    name: 'Kẻ Phóng Hỏa',
    faction: 'NEUTRAL',
    weight: 0,
    neutralThreat: 5,
    tier: 'SOLO_THREAT',
    isSoloThreat: true,
    nightPriority: 62,
    nightPhase: 'NIGHT_ARSONIST',
    onlyFirstNight: false,
    maxCount: 1,
    minRecommendedPlayers: 9,
    onNightAction(ctx, player, payload) {
      if (payload.action === 'IGNITE') {
        const livingDoused = ctx.room.dousedPlayerIds.filter((id) =>
          Boolean(findLivingPlayer(ctx.room, id)),
        );
        if (livingDoused.length === 0) {
          throw new Error('Cần ít nhất 1 người chơi còn sống đã bị tẩm dầu để châm lửa.');
        }
        ctx.nightState.arsonistAction = 'IGNITE';
        ctx.nightState.arsonistTargetId = null;
        ctx.nightState.arsonistSubmitted = true;
        return;
      }

      if (payload.action === 'DOUSE') {
        const target = findLivingPlayer(ctx.room, payload.targetId);
        if (!target || target.id === player.id) {
          throw new Error('Mục tiêu tẩm dầu không hợp lệ.');
        }
        if (ctx.room.dousedPlayerIds.includes(target.id)) {
          throw new Error('Người chơi này đã bị tẩm dầu rồi.');
        }
        ctx.room.dousedPlayerIds.push(target.id);
        ctx.nightState.arsonistAction = 'DOUSE';
        ctx.nightState.arsonistTargetId = target.id;
        ctx.nightState.arsonistSubmitted = true;
        return;
      }

      throw new Error('Hành động của Kẻ Phóng Hỏa không hợp lệ.');
    },
    checkWinCondition(ctx) {
      if (
        ctx.livingPlayers.length === 1 &&
        ctx.livingPlayers[0].role === 'ARSONIST' &&
        !ctx.livingPlayers[0].turnedWerewolf
      ) {
        return {
          faction: 'NEUTRAL',
          reason: 'Kẻ Phóng Hỏa đã thiêu rụi cả ngôi làng và là kẻ sống sót cuối cùng!',
          winnerIds: [ctx.livingPlayers[0].id],
        };
      }
      return null;
    },
  },

  PIPER: {
    id: 'PIPER',
    name: 'Người Thổi Sáo',
    faction: 'NEUTRAL',
    weight: 0,
    neutralThreat: 5,
    tier: 'SOLO_THREAT',
    isSoloThreat: true,
    nightPriority: 64,
    nightPhase: 'NIGHT_PIPER',
    onlyFirstNight: false,
    maxCount: 1,
    minRecommendedPlayers: 10,
    onNightAction(ctx, player, payload) {
      const uniqueIds = Array.from(new Set((payload.targetIds ?? []).filter(Boolean)));
      if (uniqueIds.length < 1 || uniqueIds.length > 2) {
        throw new Error('Người Thổi Sáo phải chọn 1 hoặc 2 người chơi chưa bị thôi miên.');
      }
      const targets: PlayerState[] = [];
      for (const tid of uniqueIds) {
        const target = findLivingPlayer(ctx.room, tid);
        if (!target || target.id === player.id) {
          throw new Error('Mục tiêu thôi miên không hợp lệ.');
        }
        if (ctx.room.charmedPlayerIds.includes(target.id)) {
          throw new Error('Người chơi này đã bị thôi miên trước đó.');
        }
        targets.push(target);
      }

      for (const target of targets) {
        ctx.room.charmedPlayerIds.push(target.id);
        target.privateNotices.push(
          'Bạn đã nghe thấy tiếng sáo ma mị của Người Thổi Sáo và bị thôi miên!',
        );
      }
      ctx.nightState.piperTargetIds = targets.map((t) => t.id);
      ctx.nightState.piperSubmitted = true;
    },
    checkWinCondition(ctx) {
      const piper = ctx.livingPlayers.find((p) => p.role === 'PIPER' && !p.turnedWerewolf);
      if (!piper) {
        return null;
      }
      const others = ctx.livingPlayers.filter((p) => p.id !== piper.id);
      if (others.every((p) => ctx.room.charmedPlayerIds.includes(p.id))) {
        return {
          faction: 'NEUTRAL',
          reason: 'Người Thổi Sáo đã thôi miên toàn bộ những người còn sống trong làng!',
          winnerIds: [piper.id],
        };
      }
      return null;
    },
  },
};

export function getRoleDefinition(roleId: RoleId): RoleDefinition {
  return ROLE_REGISTRY[roleId];
}

export function isWolfPackMember(player: PlayerState): boolean {
  return Boolean(player.role && (ROLE_REGISTRY[player.role].isWolfPack || player.turnedWerewolf));
}

export function getEffectiveFaction(player: PlayerState): Faction {
  if (player.role === 'WHITE_WOLF') {
    return 'NEUTRAL';
  }
  if (isWolfPackMember(player)) {
    return 'WEREWOLF';
  }
  return player.role ? ROLE_REGISTRY[player.role].faction : 'VILLAGER';
}

export function getDetectiveFaction(player: PlayerState): Faction {
  if (isWolfPackMember(player)) {
    return 'WEREWOLF';
  }
  return player.role ? ROLE_REGISTRY[player.role].faction : 'VILLAGER';
}

export function areVillagerPowersDisabled(room: RoomStateInternal): boolean {
  return (
    room.villagerPowersDisabledFromNight !== null &&
    room.dayNumber >= room.villagerPowersDisabledFromNight
  );
}

export function getPlayerVoteWeight(room: RoomStateInternal, player: PlayerState): number {
  let weight = 1;
  if (
    player.role === 'MAYOR' &&
    !player.turnedWerewolf &&
    room.revealedMayorId === player.id &&
    !areVillagerPowersDisabled(room)
  ) {
    weight = 2;
  }
  if (room.activeEvent?.id === 'DOUBLE_VOTE_DAY') {
    weight *= 2;
  }
  return weight;
}

export function isMixedFactionLovers(room: RoomStateInternal): boolean {
  if (!room.lovers) {
    return false;
  }
  const [id1, id2] = room.lovers;
  const p1 = room.players.find((p) => p.id === id1);
  const p2 = room.players.find((p) => p.id === id2);
  if (!p1 || !p2) {
    return false;
  }
  return getEffectiveFaction(p1) !== getEffectiveFaction(p2);
}

export function getOrderedNightPhases(dayNumber: number): GamePhase[] {
  const candidates = Object.values(ROLE_REGISTRY)
    .filter(
      (def): def is RoleDefinition & { nightPriority: number; nightPhase: GamePhase } =>
        def.nightPriority !== null &&
        def.nightPhase !== null &&
        (!def.onlyFirstNight || dayNumber === 1) &&
        (def.nightPhase !== 'NIGHT_WHITE_WOLF' || dayNumber % 2 === 0),
    )
    .sort((a, b) => a.nightPriority - b.nightPriority);

  const phases: GamePhase[] = [];
  const seen = new Set<GamePhase>();

  for (const def of candidates) {
    if (seen.has(def.nightPhase)) {
      continue;
    }
    seen.add(def.nightPhase);
    phases.push(def.nightPhase);
    if (def.nightPhase === 'NIGHT_WEREWOLF' && !seen.has('NIGHT_ALPHA_WOLF')) {
      seen.add('NIGHT_ALPHA_WOLF');
      phases.push('NIGHT_ALPHA_WOLF');
    }
  }

  return phases;
}

export function hasNecromancerInMatch(room: RoomStateInternal): boolean {
  if (room.phase === 'LOBBY' || room.phase === 'GAME_OVER') return false;
  return room.players.some((p) => p.role === 'NECROMANCER');
}

export function isActiveSeer(room: RoomStateInternal, player: PlayerState): boolean {
  if (!player.isAlive || player.turnedWerewolf) return false;
  if (player.role === 'SEER') return true;
  if (player.role === 'APPRENTICE_SEER') {
    const hasLivingOriginalSeer = room.players.some(
      (p) => p.isAlive && p.role === 'SEER' && !p.turnedWerewolf,
    );
    return room.apprenticeSeerPromoted || !hasLivingOriginalSeer;
  }
  return false;
}

export function evaluateWinCondition(room: RoomStateInternal): WinnerInfo | null {
  const livingPlayers = room.players.filter((p) => p.isAlive);
  const winCtx: WinCheckContext = { room, livingPlayers };

  // 1. Tanner
  const tannerWin = ROLE_REGISTRY.TANNER.checkWinCondition?.(winCtx);
  if (tannerWin) {
    return tannerWin;
  }

  // 1.2. Executioner
  const execWin = ROLE_REGISTRY.EXECUTIONER.checkWinCondition?.(winCtx);
  if (execWin) {
    return execWin;
  }

  // 1.5. Mutual Annihilation DRAW (0 survivors)
  if (livingPlayers.length === 0) {
    return {
      faction: 'DRAW',
      reason: 'Không còn ai sống sót trong ngôi làng! Trận đấu kết thúc với kết quả HÒA!',
      winnerIds: [],
    };
  }

  // 2. Mixed-Faction Lovers
  const hasLivingMixedLovers = Boolean(
    room.lovers &&
      room.lovers.every((id) => livingPlayers.some((p) => p.id === id)) &&
      isMixedFactionLovers(room),
  );
  if (livingPlayers.length === 2 && hasLivingMixedLovers && room.lovers) {
    return {
      faction: 'LOVERS',
      reason: 'Cặp Đôi khác phe đã vượt qua mọi thử thách và là 2 người sống sót cuối cùng!',
      winnerIds: [...room.lovers],
    };
  }

  // 3. Piper
  const piperWin = ROLE_REGISTRY.PIPER.checkWinCondition?.(winCtx);
  if (piperWin) {
    return piperWin;
  }

  // 4. Serial Killer
  const skWin = ROLE_REGISTRY.SERIAL_KILLER.checkWinCondition?.(winCtx);
  if (skWin) {
    return skWin;
  }

  // 5. Arsonist
  const arsonistWin = ROLE_REGISTRY.ARSONIST.checkWinCondition?.(winCtx);
  if (arsonistWin) {
    return arsonistWin;
  }

  // 6. White Wolf
  const whiteWolfWin = ROLE_REGISTRY.WHITE_WOLF.checkWinCondition?.(winCtx);
  if (whiteWolfWin) {
    return whiteWolfWin;
  }

  // 7. Werewolves (never triggers while White Wolf is alive; a Wolf in living Mixed Lovers does not count toward pack parity)
  const livingWhiteWolf = livingPlayers.some((p) => p.role === 'WHITE_WOLF');
  const livingWolves = livingPlayers.filter(isWolfPackMember).length;
  const loyalLivingWolves = livingPlayers.filter(
    (p) => isWolfPackMember(p) && !(hasLivingMixedLovers && room.lovers?.includes(p.id)),
  ).length;
  const livingSoloKillers = livingPlayers.filter(
    (p) =>
      !p.turnedWerewolf &&
      (p.role === 'SERIAL_KILLER' || p.role === 'ARSONIST'),
  ).length;
  const livingPiper = livingPlayers.some(
    (p) => p.role === 'PIPER' && !p.turnedWerewolf,
  );
  const nonLoyalCount = livingPlayers.length - loyalLivingWolves;

  if (
    !livingWhiteWolf &&
    loyalLivingWolves > 0 &&
    ((loyalLivingWolves >= nonLoyalCount && livingSoloKillers === 0 && !hasLivingMixedLovers) ||
      nonLoyalCount === 0)
  ) {
    return {
      faction: 'WEREWOLF',
      reason: 'Bầy Ma Sói đã áp đảo hoàn toàn ngôi làng!',
      winnerIds: room.players
        .filter((p) => isWolfPackMember(p) && p.role !== 'WHITE_WOLF')
        .map((p) => p.id),
    };
  }

  // 8. Villagers vs Lone Non-Winning Neutral DRAW
  if (livingWolves === 0 && livingSoloKillers === 0 && !livingPiper) {
    const livingVillagers = livingPlayers.filter(
      (p) => getEffectiveFaction(p) === 'VILLAGER',
    ).length;
    if (livingVillagers === 0) {
      return {
        faction: 'DRAW',
        reason: 'Không còn Dân Làng hay thế lực săn mồi nào sống sót! Trận đấu kết thúc với kết quả HÒA!',
        winnerIds: [],
      };
    }
    return {
      faction: 'VILLAGER',
      reason: 'Tất cả thế lực hắc ám đã bị tiêu diệt! Dân Làng chiến thắng!',
      winnerIds: room.players
        .filter((p) => getEffectiveFaction(p) === 'VILLAGER')
        .map((p) => p.id),
    };
  }

  return null;
}
