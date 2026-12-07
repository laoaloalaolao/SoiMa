import { randomInt, randomUUID } from 'node:crypto';
import type {
  ActiveGameEvent,
  ChatMessage,
  DeathEvent,
  DetectiveResult,
  Faction,
  GameEventId,
  GamePhase,
  HunterShotEffect,
  MediumResult,
  NightPrompt,
  NightState,
  PlayerState,
  PrivatePlayerState,
  PublicRoomState,
  ReviveEffectKind,
  ReviveEffectPayload,
  RoleId,
  RoomStateInternal,
  SeerResult,
  WinnerFaction,
  WinnerInfo,
  WolfSeerResult,
} from './types.js';
import {
  ALL_ROLE_IDS,
  DAY_EVENT_IDS,
  GAME_EVENTS,
  MAX_PLAYERS,
  MIN_PLAYERS,
  NIGHT_EVENT_IDS,
  NIGHT_PHASES,
  PHASE_FIXED_DURATIONS,
  createEmptyRoleCounts,
  isDualFormSkin,
} from './constants.js';
import {
  DeathResolutionQueue,
  ROLE_REGISTRY,
  areVillagerPowersDisabled,
  evaluateWinCondition,
  getEffectiveFaction,
  getOrderedNightPhases,
  getPlayerVoteWeight,
  hasNecromancerInMatch,
  isActiveSeer,
  isMixedFactionLovers,
  isWolfPackMember,
  type RoleActionContext,
} from './roles.js';
import { balanceRoles, evaluateSetup } from './balancer.js';
import { BotAIManager } from './botAI.js';
import type { RoomManager } from './roomManager.js';

export interface GameEngineOptions {
  roomManager?: RoomManager;
  onRoomState?: (room: RoomStateInternal, publicState: PublicRoomState) => void;
  onPrivateState?: (socketId: string, privateState: PrivatePlayerState) => void;
  onSeerResult?: (socketId: string, result: SeerResult) => void;
  onWolfSeerResult?: (socketId: string, result: WolfSeerResult) => void;
  onMediumResult?: (socketId: string, result: MediumResult) => void;
  onDetectiveResult?: (socketId: string, result: DetectiveResult) => void;
  onHunterShotEffect?: (room: RoomStateInternal, effect: HunterShotEffect) => void;
  onReviveEffect?: (room: RoomStateInternal, effect: ReviveEffectPayload) => void;
  onSystemMessage?: (room: RoomStateInternal, message: string) => void;
  onBotChat?: (room: RoomStateInternal, message: ChatMessage) => void;
  fastTestMode?: boolean;
  syncSimulationMode?: boolean;
  eventRoller?: () => number;
}

const NOOP = () => {};

type NightStateInternal = NightState & { wolfTargetsComputed?: boolean };

export class GameEngine {
  private roomManager?: RoomManager;
  private onRoomState: (room: RoomStateInternal, publicState: PublicRoomState) => void;
  private onPrivateState: (socketId: string, privateState: PrivatePlayerState) => void;
  private onSeerResult: (socketId: string, result: SeerResult) => void;
  private onWolfSeerResult: (socketId: string, result: WolfSeerResult) => void;
  private onMediumResult: (socketId: string, result: MediumResult) => void;
  private onDetectiveResult: (socketId: string, result: DetectiveResult) => void;
  private onHunterShotEffect: (room: RoomStateInternal, effect: HunterShotEffect) => void;
  private onReviveEffect: (room: RoomStateInternal, effect: ReviveEffectPayload) => void;
  private onSystemMessage: (room: RoomStateInternal, message: string) => void;
  private onBotChat: (room: RoomStateInternal, message: ChatMessage) => void;
  private fastTestMode: boolean;
  private syncSimulationMode: boolean;
  private eventRoller: () => number;
  private deathQueues = new Map<string, DeathResolutionQueue>();
  private phaseCallbacks = new Map<string, () => void>();
  private simPendingBots = new Map<
    string,
    { phase: GamePhase; day: number; bots: PlayerState[] }
  >();
  public readonly botAI = new BotAIManager();

  constructor(options: GameEngineOptions = {}) {
    this.roomManager = options.roomManager;
    this.onRoomState = options.onRoomState ?? NOOP;
    this.onPrivateState = options.onPrivateState ?? NOOP;
    this.onSeerResult = options.onSeerResult ?? NOOP;
    this.onWolfSeerResult = options.onWolfSeerResult ?? NOOP;
    this.onMediumResult = options.onMediumResult ?? NOOP;
    this.onDetectiveResult = options.onDetectiveResult ?? NOOP;
    this.onHunterShotEffect = options.onHunterShotEffect ?? NOOP;
    this.onReviveEffect = options.onReviveEffect ?? NOOP;
    this.onSystemMessage = options.onSystemMessage ?? NOOP;
    this.onBotChat = options.onBotChat ?? NOOP;
    this.syncSimulationMode = Boolean(options.syncSimulationMode);
    this.fastTestMode = Boolean(options.fastTestMode || options.syncSimulationMode);
    this.eventRoller = options.eventRoller ?? (() => randomInt(0, 10000) / 10000);
  }

  createEmptyNightState(): NightState {
    const ns: NightStateInternal = {
      cupidSubmitted: false,
      bodyguardTargetId: null,
      bodyguardSubmitted: false,
      silencerTargetId: null,
      silencerSubmitted: false,
      wolfVotes: new Map(),
      wolfTargetsComputed: false,
      bittenPlayerIds: [],
      wolfSeerTargetId: null,
      wolfSeerSubmitted: false,
      alphaCurseUsedTonight: false,
      alphaCurseTargetId: null,
      alphaSubmitted: false,
      whiteWolfTargetId: null,
      whiteWolfSubmitted: false,
      witchSavedTargetId: null,
      witchPoisonTargetId: null,
      witchSubmitted: false,
      serialKillerTargetId: null,
      serialKillerSubmitted: false,
      arsonistAction: null,
      arsonistTargetId: null,
      arsonistSubmitted: false,
      piperTargetIds: [],
      piperSubmitted: false,
      mediumSubmitted: false,
      necromancerTargetId: null,
      necromancerSubmitted: false,
      shadowDecoyPlayerId: null,
      silverLightProtectedId: null,
      seerSubmitted: false,
      detectiveSubmitted: false,
      pendingTurnedNoticeIds: [],
    };
    return ns;
  }

  private ensureNightState(room: RoomStateInternal): NightStateInternal {
    if (!room.nightState) {
      room.nightState = this.createEmptyNightState();
    }
    return room.nightState as NightStateInternal;
  }

  private ensureWolfTargetsComputed(room: RoomStateInternal): string[] {
    const ns = this.ensureNightState(room);
    if (!ns.wolfTargetsComputed) {
      ns.bittenPlayerIds = this.computeWolfTargets(room);
      ns.wolfTargetsComputed = true;
    }
    return ns.bittenPlayerIds;
  }

  private buildPlayerMap(room: RoomStateInternal): Map<string, PlayerState> {
    const map = new Map<string, PlayerState>();
    for (const p of room.players) {
      map.set(p.id, p);
    }
    return map;
  }

  private buildActionContext(room: RoomStateInternal): RoleActionContext {
    return {
      room,
      nightState: this.ensureNightState(room),
      rules: room.settings.rules,
      onSeerResult: this.onSeerResult,
      onWolfSeerResult: this.onWolfSeerResult,
      onMediumResult: this.onMediumResult,
      onDetectiveResult: this.onDetectiveResult,
    };
  }

  private getDeathQueue(room: RoomStateInternal): DeathResolutionQueue {
    let q = this.deathQueues.get(room.roomCode);
    if (!q) {
      q = new DeathResolutionQueue();
      this.deathQueues.set(room.roomCode, q);
    }
    return q;
  }

  setForcedEvent(roomCode: string, eventId: GameEventId | null): void {
    const room = this.roomManager?.getRoom(roomCode);
    if (!room) {
      throw new Error('Không tìm thấy phòng để đặt sự kiện.');
    }
    room.forcedEvent = eventId;
  }

  clearRoomTimers(room: RoomStateInternal): void {
    if (room.timer) {
      clearTimeout(room.timer);
      room.timer = null;
    }
    this.phaseCallbacks.delete(room.roomCode);
    this.simPendingBots.delete(room.roomCode);
    for (const t of room.botTimers) {
      clearTimeout(t);
    }
    room.botTimers = [];
  }

  disposeRoom(room: RoomStateInternal): void {
    this.clearRoomTimers(room);
    this.deathQueues.delete(room.roomCode);
    this.phaseCallbacks.delete(room.roomCode);
    this.simPendingBots.delete(room.roomCode);
    this.botAI.disposeRoom(room.roomCode);
  }

  disposeRoomByCode(roomCode: string): void {
    const normalized = roomCode.trim().toUpperCase();
    const room = this.roomManager?.getRoom(normalized);
    if (room) {
      this.clearRoomTimers(room);
    }
    this.deathQueues.delete(normalized);
    this.phaseCallbacks.delete(normalized);
    this.simPendingBots.delete(normalized);
    this.botAI.disposeRoom(normalized);
  }

  private emitSystem(room: RoomStateInternal, message: string): void {
    this.onSystemMessage(room, message);
  }

  private emitBotChat(
    room: RoomStateInternal,
    channel: 'PUBLIC' | 'WEREWOLF',
    sender: PlayerState,
    text: string,
  ): void {
    const cleanText = text.trim().slice(0, 280);
    if (!cleanText) return;
    if (channel === 'PUBLIC' && room.silencedPlayerId === sender.id) return;
    if (channel === 'WEREWOLF' && room.activeEvent?.id === 'CURSED_SILENCE') return;
    const msg: ChatMessage = {
      id: randomUUID(),
      channel,
      senderId: sender.id,
      senderName: sender.name,
      text: cleanText,
      timestamp: Date.now(),
      isSystem: false,
    };
    this.onBotChat(room, msg);
  }

  public onPublicChatMessage(
    room: RoomStateInternal,
    senderId: string,
    text: string,
  ): void {
    if (room.phase === 'LOBBY' || room.phase === 'GAME_OVER') return;
    this.botAI.onPublicChatMessage(room, senderId, text);
    if (room.phase === 'DAY_DISCUSSION') {
      const queued: Array<{ channel: 'PUBLIC' | 'WEREWOLF'; sender: PlayerState; text: string }> = [];
      this.botAI.reactToHumanPublicChat(room, senderId, (_r, ch, sender, msgText) => {
        queued.push({ channel: ch, sender, text: msgText });
      });
      if (queued.length > 0) {
        this.deliverBotChatMessages(room, queued, 450);
      }
    }
  }

  private deliverBotChatMessages(
    room: RoomStateInternal,
    messages: Array<{ channel: 'PUBLIC' | 'WEREWOLF'; sender: PlayerState; text: string }>,
    baseStepMs = 500,
  ): void {
    if (messages.length === 0) return;
    if (this.fastTestMode) {
      for (const m of messages) {
        this.emitBotChat(room, m.channel, m.sender, m.text);
      }
      return;
    }
    const speed = this.getSpeedMultiplier(room);
    const expectedPhase = room.phase;
    const expectedDay = room.dayNumber;
    let cumulativeMs = 0;
    for (let i = 0; i < messages.length; i += 1) {
      const m = messages[i];
      cumulativeMs +=
        i === 0
          ? Math.max(120, Math.round((baseStepMs * 0.6) / speed))
          : Math.max(150, Math.round((baseStepMs + randomInt(0, 350)) / speed));
      const timerId = setTimeout(() => {
        const idx = room.botTimers.indexOf(timerId);
        if (idx !== -1) room.botTimers.splice(idx, 1);
        if (room.phase !== expectedPhase || room.dayNumber !== expectedDay) return;
        this.emitBotChat(room, m.channel, m.sender, m.text);
      }, cumulativeMs);
      room.botTimers.push(timerId);
    }
  }

  /**
   * Synchronous step driver for headless simulation mode (`syncSimulationMode: true`).
   * Executes queued bot actions for the current phase (in shuffled human-like order)
   * or advances the pending phase callback without real wall-clock timers.
   */
  public stepSimulation(room: RoomStateInternal): boolean {
    if (room.phase === 'GAME_OVER' || room.phase === 'LOBBY') {
      return false;
    }
    const startPhase = room.phase;
    const startDay = room.dayNumber;

    const pending = this.simPendingBots.get(room.roomCode);
    if (pending && pending.phase === startPhase && pending.day === startDay) {
      this.simPendingBots.delete(room.roomCode);
      let orderedBots = this.shuffle(pending.bots);
      if (startPhase === 'NIGHT_WEREWOLF') {
        const wolfSeers = orderedBots.filter((b) => b.role === 'WOLF_SEER');
        const otherWolves = orderedBots.filter((b) => b.role !== 'WOLF_SEER');
        orderedBots = [...wolfSeers, ...otherWolves];
      }
      for (const bot of orderedBots) {
        if (room.phase !== startPhase || room.dayNumber !== startDay) {
          return true;
        }
        try {
          this.executeBotAction(room, bot, startPhase);
        } catch {
          // Ignore stale/invalid bot actions
        }
      }
      if (room.phase !== startPhase || room.dayNumber !== startDay) {
        return true;
      }
    }

    const cb = this.phaseCallbacks.get(room.roomCode);
    if (cb) {
      this.phaseCallbacks.delete(room.roomCode);
      cb();
      return true;
    }

    return false;
  }

  broadcastState(room: RoomStateInternal): void {
    if (this.roomManager) {
      this.onRoomState(room, this.roomManager.getPublicRoomState(room));
    }
    const playerMap = this.buildPlayerMap(room);
    for (const player of room.players) {
      if (!player.isBot && player.socketId) {
        this.onPrivateState(
          player.socketId,
          this.getPrivateState(room, player.id, playerMap)
        );
      }
    }
  }

  private getSpeedMultiplier(room: RoomStateInternal): number {
    const raw = room.debugSpeedMultiplier ?? 1;
    return Number.isFinite(raw) ? Math.max(1, Math.min(10, raw)) : 1;
  }

  private setPhase(room: RoomStateInternal, phase: GamePhase, durationSec: number | null): void {
    const speed = this.getSpeedMultiplier(room);
    const effectiveSec =
      durationSec !== null && speed > 1
        ? Math.max(1, Math.round((durationSec / speed) * 10) / 10)
        : durationSec;
    room.phase = phase;
    room.phaseDurationSec = effectiveSec ?? 0;
    room.phaseEndsAt = effectiveSec !== null ? Date.now() + effectiveSec * 1000 : null;
  }

  private schedulePhaseTransition(
    room: RoomStateInternal,
    delayMs: number,
    callback: () => void
  ): void {
    if (room.timer) {
      clearTimeout(room.timer);
      room.timer = null;
    }
    this.phaseCallbacks.set(room.roomCode, callback);
    if (this.syncSimulationMode) {
      return;
    }
    const speed = this.getSpeedMultiplier(room);
    const actualDelay =
      speed > 1 ? Math.max(250, Math.round(delayMs / speed)) : delayMs;
    const expectedPhase = room.phase;
    const expectedDay = room.dayNumber;
    room.timer = setTimeout(() => {
      room.timer = null;
      this.phaseCallbacks.delete(room.roomCode);
      if (room.phase !== expectedPhase || room.dayNumber !== expectedDay) return;
      callback();
    }, actualDelay);
  }

  private scheduleEarlyAdvance(
    room: RoomStateInternal,
    delayMs: number,
    callback: () => void
  ): void {
    const remaining = room.phaseEndsAt ? room.phaseEndsAt - Date.now() : Infinity;
    const actualDelay = Math.max(0, Math.min(delayMs, remaining));
    room.phaseEndsAt = Date.now() + actualDelay;
    this.schedulePhaseTransition(room, actualDelay, callback);
  }

  private getDeadRoleDelaySeconds(): number {
    if (this.fastTestMode) return 1;
    return randomInt(
      PHASE_FIXED_DURATIONS.DEAD_ROLE_FAKE_DELAY_MIN,
      PHASE_FIXED_DURATIONS.DEAD_ROLE_FAKE_DELAY_MAX + 1
    );
  }

  private getLivingPlayers(room: RoomStateInternal): PlayerState[] {
    return room.players.filter((p) => p.isAlive);
  }

  private getLivingPlayersByRole(room: RoomStateInternal, role: RoleId): PlayerState[] {
    const isWolfRole = Boolean(ROLE_REGISTRY[role].isWolfPack);
    return room.players.filter(
      (p) => p.isAlive && p.role === role && (isWolfRole || !p.turnedWerewolf)
    );
  }

  private getLivingWolves(room: RoomStateInternal): PlayerState[] {
    return room.players.filter((p) => p.isAlive && isWolfPackMember(p));
  }

  private getWolfMaxTargets(room: RoomStateInternal): number {
    if (
      room.wolfDoubleBiteNight === room.dayNumber ||
      room.activeEvent?.id === 'BLOOD_MOON'
    ) {
      return 2;
    }
    return 1;
  }

  private shuffle<T>(arr: T[]): T[] {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = randomInt(0, i + 1);
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  private rollEventForPhase(
    room: RoomStateInternal,
    phaseType: 'NIGHT' | 'DAY'
  ): ActiveGameEvent | null {
    if (room.forcedEvent) {
      const forcedMeta = GAME_EVENTS[room.forcedEvent];
      if (forcedMeta && forcedMeta.phaseType === phaseType) {
        room.forcedEvent = null;
        return {
          ...forcedMeta,
          dayNumber: room.dayNumber,
        };
      }
    }

    if (!room.settings.rules.eventsEnabled || room.settings.eventFrequency === 'OFF') {
      return null;
    }

    const threshold = room.settings.eventFrequency === 'HIGH' ? 1.0 : 0.55;
    const roll = this.eventRoller();
    if (roll >= threshold) {
      return null;
    }

    let eligible: GameEventId[];
    if (phaseType === 'NIGHT') {
      const livingCount = this.getLivingPlayers(room).length;
      eligible = NIGHT_EVENT_IDS.filter(
        (id) =>
          !(
            id === 'BLOOD_MOON' &&
            (room.dayNumber === 1 ||
              livingCount < 8 ||
              room.wolfDoubleBiteNight === room.dayNumber ||
              room.settings.rules.noFirstNightKill)
          )
      );
    } else {
      const deadPlayers = room.players.filter((p) => !p.isAlive);
      const livingPlayers = this.getLivingPlayers(room);
      const ghostEligible =
        !hasNecromancerInMatch(room) &&
        deadPlayers.length >= 1 &&
        livingPlayers.length >= 2 &&
        livingPlayers.some((p) => getEffectiveFaction(p) !== 'VILLAGER');
      eligible = DAY_EVENT_IDS.filter(
        (id) => id !== 'GHOST_WHISPER' || ghostEligible
      );
    }

    if (eligible.length === 0) {
      return null;
    }

    // Dynamic weight-compensating event selection (initial deck delta + live survival advantage)
    let liveAdvantage = 0;
    for (const p of this.getLivingPlayers(room)) {
      if (!p.role) continue;
      const w = ROLE_REGISTRY[p.role].weight;
      if (isWolfPackMember(p)) {
        liveAdvantage -= Math.abs(w > 0 ? -6 : w);
      } else if (getEffectiveFaction(p) === 'VILLAGER') {
        liveAdvantage += Math.max(1, w);
      }
    }
    const combinedAdvantage = (room.initialDeckBalanceDelta ?? 0) * 0.4 + liveAdvantage * 0.6;
    const weights = eligible.map((id) => {
      const fav = GAME_EVENTS[id].favors;
      if (combinedAdvantage > 2) {
        return fav === 'WEREWOLF' ? 3.0 : fav === 'VILLAGER' ? 0.5 : 1.0;
      }
      if (combinedAdvantage < -2) {
        return fav === 'VILLAGER' ? 3.0 : fav === 'WEREWOLF' ? 0.5 : 1.0;
      }
      return 1.0;
    });
    const totalW = weights.reduce((a, b) => a + b, 0);
    let pickRoll = Math.max(0, Math.min(0.999999, this.eventRoller())) * totalW;
    let pickedId = eligible[eligible.length - 1];
    for (let i = 0; i < eligible.length; i += 1) {
      pickRoll -= weights[i];
      if (pickRoll <= 0) {
        pickedId = eligible[i];
        break;
      }
    }
    return {
      ...GAME_EVENTS[pickedId],
      dayNumber: room.dayNumber,
    };
  }

  startGame(room: RoomStateInternal, hostId: string): { ok: true } {
    if (room.hostId !== hostId) {
      throw new Error('Chỉ chủ phòng mới có thể bắt đầu trò chơi.');
    }
    if (room.phase !== 'LOBBY') {
      throw new Error('Trò chơi đã bắt đầu hoặc chưa quay về phòng chờ.');
    }

    const playerCount = room.players.length;
    if (playerCount < MIN_PLAYERS || playerCount > MAX_PLAYERS) {
      throw new Error(
        `Số lượng người chơi phải từ ${MIN_PLAYERS} đến ${MAX_PLAYERS} người để bắt đầu.`
      );
    }

    if (
      (room.settings.setupMode === 'AUTO' ||
        room.settings.setupMode === 'FATE_DRAFT' ||
        (room.settings.setupMode === 'HYBRID' && room.settings.autoStreakBalance && (room.winStreak?.count ?? 0) >= 2)) &&
      (!evaluateSetup(room.settings.roleCounts, playerCount).isValidToStart ||
        (room.settings.autoStreakBalance && (room.winStreak?.count ?? 0) >= 2))
    ) {
      const balanced = balanceRoles({
        playerCount,
        mode: room.settings.setupMode === 'HYBRID' ? 'HYBRID' : 'AUTO',
        style: room.settings.autoStyle,
        rolePins: room.settings.setupMode === 'HYBRID' ? room.settings.rolePins : undefined,
        winStreak: room.settings.autoStreakBalance ? (room.winStreak ?? null) : null,
      });
      room.settings.roleCounts = balanced.roleCounts;
      room.lastDeckSignature = balanced.signature;
      if (room.settings.autoStreakBalance && room.winStreak && room.winStreak.count >= 2 && room.winStreak.faction) {
        const facLabel = room.winStreak.faction === 'VILLAGER' ? 'Phe Dân' : 'Phe Sói';
        this.emitSystem(
          room,
          `⚖️ Tự cân bằng chuỗi thắng: ${facLabel} đã thắng ${room.winStreak.count} ván liên tiếp — bộ bài đã được tự động điều chỉnh để cân bằng lại!`,
        );
      }
    }

    const evalRes = evaluateSetup(room.settings.roleCounts, playerCount);
    if (!evalRes.isValidToStart) {
      throw new Error(evalRes.warnings[0] ?? 'Cấu hình vai trò không hợp lệ.');
    }
    room.initialDeckBalanceDelta = evalRes.totalWeight;
    room.draftInternal = null;

    if (room.settings.setupMode === 'FATE_DRAFT') {
      return this.startFateDraft(room);
    }

    const rolePool: RoleId[] = [];
    for (const roleId of ALL_ROLE_IDS) {
      const count = room.settings.roleCounts[roleId] ?? 0;
      for (let i = 0; i < count; i += 1) {
        rolePool.push(roleId);
      }
    }

    // Reserve debugPinnedRoles without accidentally overwriting the room's only Werewolf
    const pinnedAssignments = new Map<string, RoleId>();
    if (room.debugPinnedRoles && room.debugPinnedRoles.size > 0) {
      for (const p of room.players) {
        const pinned = room.debugPinnedRoles.get(p.id);
        if (!pinned) continue;
        pinnedAssignments.set(p.id, pinned);
        const exactIdx = rolePool.indexOf(pinned);
        if (exactIdx !== -1) {
          rolePool.splice(exactIdx, 1);
        } else {
          const villagerIdx = rolePool.indexOf('VILLAGER');
          const nonWolfIdx =
            villagerIdx !== -1
              ? villagerIdx
              : rolePool.findIndex((r) => !ROLE_REGISTRY[r].isWolfPack);
          if (nonWolfIdx !== -1) {
            rolePool.splice(nonWolfIdx, 1);
          } else if (rolePool.length > 0) {
            rolePool.pop();
          }
        }
      }
    }

    const shuffled = this.shuffle(rolePool);
    let poolCursor = 0;
    this.clearRoomTimers(room);
    this.deathQueues.delete(room.roomCode);

    room.players.forEach((p) => {
      const pinned = pinnedAssignments.get(p.id);
      p.role = pinned ?? shuffled[poolCursor++] ?? 'VILLAGER';
      p.isAlive = true;
      p.turnedWerewolf = false;
      p.elderLives = 2;
      p.hasAlphaCurse = true;
      p.lastProtectedId = null;
      p.lastSilencedId = null;
      p.witchPotions = { hasHeal: true, hasPoison: true };
      p.necromancerReviveUsed = false;
      p.seerHistory = [];
      p.wolfSeerHistory = [];
      p.mediumHistory = [];
      p.detectiveHistory = [];
      p.privateNotices = [];
      if (isDualFormSkin(p.appearance.characterSkin)) {
        p.appearance.characterForm = p.appearance.characterForm === 1 ? 1 : 0;
      }
    });

    room.dayNumber = 1;
    room.lovers = null;
    room.silencedPlayerId = null;
    room.wolfDoubleBiteNight = null;
    room.villagerPowersDisabledFromNight = null;
    room.tannerWinnerId = null;
    room.executionerTargetId = null;
    room.executionerWinnerId = null;
    room.apprenticeSeerPromoted = false;
    room.revealedMayorId = null;

    // Assign Executioner contract target (preferring plain Villager, avoiding Mayor/Wolves)
    const executioner = room.players.find((p) => p.role === 'EXECUTIONER');
    if (executioner) {
      const plainVillagers = room.players.filter(
        (p) => p.id !== executioner.id && p.role === 'VILLAGER',
      );
      const nonMayorVillagers = room.players.filter(
        (p) =>
          p.id !== executioner.id &&
          p.role !== null &&
          ROLE_REGISTRY[p.role].faction === 'VILLAGER' &&
          p.role !== 'MAYOR',
      );
      const anyVillagers = room.players.filter(
        (p) =>
          p.id !== executioner.id &&
          p.role !== null &&
          ROLE_REGISTRY[p.role].faction === 'VILLAGER',
      );
      const targetPool =
        plainVillagers.length > 0
          ? plainVillagers
          : nonMayorVillagers.length > 0
            ? nonMayorVillagers
            : anyVillagers;
      if (targetPool.length > 0) {
        const chosenTarget = targetPool[randomInt(0, targetPool.length)];
        room.executionerTargetId = chosenTarget.id;
        executioner.privateNotices.push(
          `Hợp đồng Đao Phủ: Mục tiêu của bạn là ${chosenTarget.name}! Hãy khiến ngôi làng treo cổ họ vào ban ngày để thắng ngay lập tức!`,
        );
      }
    }
    room.dousedPlayerIds = [];
    room.charmedPlayerIds = [];
    room.activeEvent = null;
    room.forcedEvent = null;
    room.pendingHunter = null;
    room.activeHunterShotEffect = null;
    room.winner = null;
    room.morningAnnouncement = null;
    room.voteResult = null;
    room.nightState = this.createEmptyNightState();
    room.dayVotes = new Map();
    room.skipDiscussionVotes = new Set();
    room.noProgressRounds = 0;
    room.roundHadProgress = false;
    this.botAI.initRoom(room);

    const revealSec = PHASE_FIXED_DURATIONS.ROLE_REVEAL;
    this.setPhase(room, 'ROLE_REVEAL', revealSec);
    this.emitSystem(room, 'Trò chơi bắt đầu! Hãy xem vai trò bí mật của bạn.');
    this.broadcastState(room);

    this.schedulePhaseTransition(room, revealSec * 1000, () => {
      this.startNight(room);
    });

    return { ok: true };
  }

  private startFateDraft(room: RoomStateInternal): { ok: true } {
    this.clearRoomTimers(room);
    this.deathQueues.delete(room.roomCode);

    const remainingPool: RoleId[] = [];
    for (const roleId of ALL_ROLE_IDS) {
      const count = room.settings.roleCounts[roleId] ?? 0;
      for (let i = 0; i < count; i += 1) remainingPool.push(roleId);
    }

    // Shuffle players into a SECRET turn order (draftNumber 1..N)
    const turnOrderPlayerIds = room.players.map((p) => p.id);
    for (let i = turnOrderPlayerIds.length - 1; i > 0; i -= 1) {
      const j = randomInt(0, i + 1);
      [turnOrderPlayerIds[i], turnOrderPlayerIds[j]] = [
        turnOrderPlayerIds[j],
        turnOrderPlayerIds[i],
      ];
    }

    for (const p of room.players) {
      p.isAlive = true;
      p.role = null;
      p.turnedWerewolf = false;
      p.elderLives = 1;
      p.hasAlphaCurse = true;
      p.lastProtectedId = null;
      p.lastSilencedId = null;
      p.witchPotions = { hasHeal: true, hasPoison: true };
      p.necromancerReviveUsed = false;
      p.seerHistory = [];
      p.wolfSeerHistory = [];
      p.mediumHistory = [];
      p.detectiveHistory = [];
      p.privateNotices = [];
    }

    room.dayNumber = 1;
    room.lovers = null;
    room.silencedPlayerId = null;
    room.wolfDoubleBiteNight = null;
    room.villagerPowersDisabledFromNight = null;
    room.tannerWinnerId = null;
    room.executionerTargetId = null;
    room.executionerWinnerId = null;
    room.apprenticeSeerPromoted = false;
    room.revealedMayorId = null;
    room.dousedPlayerIds = [];
    room.charmedPlayerIds = [];
    room.activeEvent = null;
    room.forcedEvent = null;
    room.pendingHunter = null;
    room.activeHunterShotEffect = null;
    room.winner = null;
    room.morningAnnouncement = null;
    room.voteResult = null;
    room.nightState = this.createEmptyNightState();
    room.dayVotes = new Map();
    room.skipDiscussionVotes = new Set();
    room.noProgressRounds = 0;
    room.roundHadProgress = false;

    room.draftInternal = {
      turnOrderPlayerIds,
      remainingPool,
      currentIndex: 0,
      currentOffered: [],
      history: [],
      publicDraftedCounts: createEmptyRoleCounts(),
      hiddenRandomCount: 0,
      turnEndsAt: null,
    };

    this.emitSystem(
      room,
      '📜 Chế độ Khế Ước Định Mệnh bắt đầu! Mỗi người nhận 1 số thứ tự bí mật (#1..#N) và lần lượt chọn 1 trong 3 vai hoặc bấm Ngẫu Nhiên (Ẩn Vai).',
    );
    this.beginDraftTurn(room);
    return { ok: true };
  }

  private getEligibleDraftPool(room: RoomStateInternal): RoleId[] {
    const d = room.draftInternal;
    if (!d) return [];
    const turnsLeft = d.turnOrderPlayerIds.length - d.currentIndex;
    const wolvesLeft = d.remainingPool.filter(
      (r) => ROLE_REGISTRY[r].faction === 'WEREWOLF',
    );
    // Wolf Quota Safety Guard: if remaining turns <= remaining wolves, lock pool to wolves!
    if (wolvesLeft.length > 0 && turnsLeft <= wolvesLeft.length) {
      return wolvesLeft;
    }
    return d.remainingPool;
  }

  private beginDraftTurn(room: RoomStateInternal): void {
    const d = room.draftInternal;
    if (!d) return;
    if (d.currentIndex >= d.turnOrderPlayerIds.length) {
      this.finishFateDraft(room);
      return;
    }

    const eligible = this.getEligibleDraftPool(room);
    const uniqueEligible = Array.from(new Set(eligible));
    // Shuffle uniqueEligible and pick up to 3 offered roles
    for (let i = uniqueEligible.length - 1; i > 0; i -= 1) {
      const j = randomInt(0, i + 1);
      [uniqueEligible[i], uniqueEligible[j]] = [uniqueEligible[j], uniqueEligible[i]];
    }
    d.currentOffered = uniqueEligible.slice(0, 3);

    const turnSec = PHASE_FIXED_DURATIONS.ROLE_DRAFT_TURN;
    this.setPhase(room, 'ROLE_DRAFT', turnSec);
    d.turnEndsAt = room.phaseEndsAt;
    this.broadcastState(room);

    const activePlayerId = d.turnOrderPlayerIds[d.currentIndex];
    const activePlayer = room.players.find((p) => p.id === activePlayerId);

    if (activePlayer?.isBot) {
      const pickBotDraft = () => {
        if (room.phase !== 'ROLE_DRAFT' || !room.draftInternal) return;
        if (room.draftInternal.turnOrderPlayerIds[room.draftInternal.currentIndex] !== activePlayer.id) return;
        const chooseRandom = randomInt(0, 100) < 25 || room.draftInternal.currentOffered.length === 0;
        const choice: RoleId | 'RANDOM' = chooseRandom
          ? 'RANDOM'
          : room.draftInternal.currentOffered[randomInt(0, room.draftInternal.currentOffered.length)];
        this.handleDraftPick(room, activePlayer.id, choice);
      };
      if (this.syncSimulationMode) {
        pickBotDraft();
        return;
      }
      const t = setTimeout(pickBotDraft, 1000 + randomInt(0, 600));
      room.botTimers.push(t);
    }

    this.schedulePhaseTransition(room, turnSec * 1000, () => {
      if (room.phase === 'ROLE_DRAFT' && room.draftInternal) {
        const pid = room.draftInternal.turnOrderPlayerIds[room.draftInternal.currentIndex];
        if (pid) {
          this.handleDraftPick(room, pid, 'RANDOM');
        }
      }
    });
  }

  handleDraftPick(
    room: RoomStateInternal,
    playerId: string,
    choice: RoleId | 'RANDOM',
  ): { ok: true; assignedRole: RoleId; isRandom: boolean } {
    if (room.phase !== 'ROLE_DRAFT' || !room.draftInternal) {
      throw new Error('Hiện không ở giai đoạn chọn vai Khế Ước Định Mệnh.');
    }
    const d = room.draftInternal;
    const expectedId = d.turnOrderPlayerIds[d.currentIndex];
    if (expectedId !== playerId) {
      throw new Error('Chưa đến lượt chọn vai của bạn.');
    }
    const player = room.players.find((p) => p.id === playerId);
    if (!player) {
      throw new Error('Không tìm thấy người chơi.');
    }

    const eligible = this.getEligibleDraftPool(room);
    let assignedRole: RoleId;
    let isRandom = false;

    if (choice === 'RANDOM') {
      isRandom = true;
      assignedRole = eligible[randomInt(0, eligible.length)] ?? 'VILLAGER';
    } else {
      if (!d.currentOffered.includes(choice)) {
        throw new Error('Vai trò bạn chọn không nằm trong 3 lá bài được phát.');
      }
      assignedRole = choice;
    }

    // Remove 1 copy of assignedRole from remainingPool
    const poolIdx = d.remainingPool.indexOf(assignedRole);
    if (poolIdx >= 0) {
      d.remainingPool.splice(poolIdx, 1);
    }

    player.role = assignedRole;
    player.elderLives = assignedRole === 'ELDER' ? 2 : 1;

    const draftNumber = d.currentIndex + 1;
    if (isRandom) {
      d.hiddenRandomCount += 1;
      d.history.push({ draftNumber, pickedRole: null, isRandom: true });
      this.emitSystem(
        room,
        `🎲 Số #${draftNumber} đã chọn: ❓ Ngẫu Nhiên (Ẩn hoàn toàn khỏi bảng vai trò)!`,
      );
    } else {
      d.publicDraftedCounts[assignedRole] = (d.publicDraftedCounts[assignedRole] ?? 0) + 1;
      d.history.push({ draftNumber, pickedRole: assignedRole, isRandom: false });
      this.emitSystem(
        room,
        `🃏 Số #${draftNumber} đã chọn vai trò: ${ROLE_REGISTRY[assignedRole].name}!`,
      );
    }

    d.currentIndex += 1;
    this.clearRoomTimers(room);
    this.beginDraftTurn(room);
    return { ok: true, assignedRole, isRandom };
  }

  private finishFateDraft(room: RoomStateInternal): void {
    // Assign Executioner target if Executioner entered via draft
    const executioner = room.players.find((p) => p.role === 'EXECUTIONER');
    if (executioner) {
      const plainVillagers = room.players.filter(
        (p) => p.id !== executioner.id && p.role === 'VILLAGER',
      );
      const anyVillagers = room.players.filter(
        (p) =>
          p.id !== executioner.id &&
          p.role !== null &&
          ROLE_REGISTRY[p.role].faction === 'VILLAGER',
      );
      const targetPool = plainVillagers.length > 0 ? plainVillagers : anyVillagers;
      if (targetPool.length > 0) {
        const chosenTarget = targetPool[randomInt(0, targetPool.length)];
        room.executionerTargetId = chosenTarget.id;
        executioner.privateNotices.push(
          `Hợp đồng Đao Phủ: Mục tiêu của bạn là ${chosenTarget.name}! Hãy khiến ngôi làng treo cổ họ vào ban ngày để thắng ngay lập tức!`,
        );
      }
    }

    this.botAI.initRoom(room);
    const revealSec = PHASE_FIXED_DURATIONS.ROLE_REVEAL;
    this.setPhase(room, 'ROLE_REVEAL', revealSec);
    this.emitSystem(room, 'Hoàn tất Khế Ước Định Mệnh! Hãy kiểm tra vai trò bí mật của bạn.');
    this.broadcastState(room);

    this.schedulePhaseTransition(room, revealSec * 1000, () => {
      this.startNight(room);
    });
  }

  startNight(room: RoomStateInternal): void {
    this.clearRoomTimers(room);
    room.silencedPlayerId = null;
    room.activeHunterShotEffect = null;
    room.activeEvent = null;
    room.nightState = this.createEmptyNightState();
    room.dayVotes = new Map();
    room.voteResult = null;
    room.skipDiscussionVotes = new Set();
    room.roundHadProgress = false;

    const nightEvent = this.rollEventForPhase(room, 'NIGHT');
    room.activeEvent = nightEvent;
    if (nightEvent) {
      this.emitSystem(
        room,
        `[Sự Kiện Đêm ${room.dayNumber}] ${nightEvent.title}: ${nightEvent.description}`
      );
      if (nightEvent.id === 'SHADOW_DECOY') {
        const nonWolves = this.getLivingPlayers(room).filter((p) => !isWolfPackMember(p));
        if (nonWolves.length > 0) {
          room.nightState.shadowDecoyPlayerId = nonWolves[randomInt(0, nonWolves.length)].id;
        }
      } else if (nightEvent.id === 'SILVER_LIGHT') {
        const townPowers = this.getLivingPlayers(room).filter(
          (p) => p.role && p.role !== 'VILLAGER' && getEffectiveFaction(p) === 'VILLAGER',
        );
        const pool = townPowers.length > 0
          ? townPowers
          : this.getLivingPlayers(room).filter((p) => getEffectiveFaction(p) === 'VILLAGER');
        if (pool.length > 0) {
          room.nightState.silverLightProtectedId = pool[randomInt(0, pool.length)].id;
        }
      }
    }

    const ordered = getOrderedNightPhases(room.dayNumber);
    this.enterNightPhase(room, ordered, 0);
  }

  private advanceNightFrom(room: RoomStateInternal, currentPhase: GamePhase): void {
    const ordered = getOrderedNightPhases(room.dayNumber);
    const idx = ordered.indexOf(currentPhase);
    if (idx === -1 || idx + 1 >= ordered.length) {
      this.resolveNight(room);
      return;
    }
    this.enterNightPhase(room, ordered, idx + 1);
  }

  private enterNightPhase(
    room: RoomStateInternal,
    ordered: GamePhase[],
    index: number
  ): void {
    if (index >= ordered.length) {
      this.resolveNight(room);
      return;
    }

    this.clearRoomTimers(room);
    const phase = ordered[index];
    const ns = this.ensureNightState(room);
    const villagerDisabled = areVillagerPowersDisabled(room);
    const isFoggyNight = room.activeEvent?.id === 'FOGGY_NIGHT';

    // Pre-hooks before entering specific phases
    if (phase === 'NIGHT_ALPHA_WOLF') {
      this.ensureWolfTargetsComputed(room);
      const isNoFirstNightKill =
        room.dayNumber === 1 && room.settings.rules.noFirstNightKill;
      if (
        isNoFirstNightKill ||
        !room.players.some((p) => p.role === 'ALPHA_WOLF') ||
        ns.bittenPlayerIds.length === 0
      ) {
        this.enterNightPhase(room, ordered, index + 1);
        return;
      }
      const activeAlpha = this.getLivingPlayersByRole(room, 'ALPHA_WOLF').find(
        (p) => p.hasAlphaCurse
      );
      const advertisedDur = PHASE_FIXED_DURATIONS.ALPHA_WOLF;
      const actualDur = activeAlpha
        ? advertisedDur
        : this.getDeadRoleDelaySeconds();
      this.setPhase(room, 'NIGHT_ALPHA_WOLF', advertisedDur);
      this.emitSystem(room, 'Sói Nguyền thức dậy cân nhắc lời nguyền bóng tối...');
      this.broadcastState(room);
      this.schedulePhaseTransition(room, actualDur * 1000, () => {
        this.enterNightPhase(room, ordered, index + 1);
      });
      if (activeAlpha) {
        this.scheduleBotActionsForPhase(room, 'NIGHT_ALPHA_WOLF');
      }
      return;
    }

    if (phase === 'NIGHT_WITCH') {
      this.ensureWolfTargetsComputed(room);
    }

    const roleHasAnyoneInGame = (role: RoleId) =>
      room.players.some((p) => p.role === role);

    if (phase === 'NIGHT_CUPID') {
      if (!roleHasAnyoneInGame('CUPID')) {
        this.enterNightPhase(room, ordered, index + 1);
        return;
      }
      const alive = this.getLivingPlayersByRole(room, 'CUPID');
      return this.runStandardNightPhase(
        room,
        phase,
        alive.length > 0,
        'Đêm đầu tiên... Cupid hãy thức dậy và se duyên cho 2 người chơi.',
        () => this.enterNightPhase(room, ordered, index + 1)
      );
    }

    if (phase === 'NIGHT_BODYGUARD') {
      if (!roleHasAnyoneInGame('BODYGUARD')) {
        this.enterNightPhase(room, ordered, index + 1);
        return;
      }
      const alive = this.getLivingPlayersByRole(room, 'BODYGUARD');
      return this.runStandardNightPhase(
        room,
        phase,
        alive.length > 0 && !villagerDisabled,
        `Đêm thứ ${room.dayNumber} buông xuống... Bảo Vệ hãy thức dậy.`,
        () => {
          if (!ns.bodyguardSubmitted) {
            for (const p of alive) p.lastProtectedId = null;
          }
          this.enterNightPhase(room, ordered, index + 1);
        }
      );
    }

    if (phase === 'NIGHT_SILENCER') {
      if (!roleHasAnyoneInGame('SILENCER')) {
        this.enterNightPhase(room, ordered, index + 1);
        return;
      }
      const alive = this.getLivingPlayersByRole(room, 'SILENCER');
      return this.runStandardNightPhase(
        room,
        phase,
        alive.length > 0 && !villagerDisabled,
        'Pháp Sư Câm hãy thức dậy và chọn người bị khóa miệng vào ngày mai.',
        () => {
          if (!ns.silencerSubmitted) {
            for (const p of alive) p.lastSilencedId = null;
          }
          this.enterNightPhase(room, ordered, index + 1);
        }
      );
    }

    if (phase === 'NIGHT_WEREWOLF') {
      const aliveWolves = this.getLivingWolves(room);
      const maxTargets = this.getWolfMaxTargets(room);
      const wolfPromptMsg =
        maxTargets >= 2
          ? room.activeEvent?.id === 'BLOOD_MOON'
            ? 'Trăng Máu rực đỏ! Bầy Ma Sói đêm nay được chọn cắn tối đa 2 mục tiêu!'
            : 'Bầy Ma Sói phẫn nộ (Sói Con đã ngã xuống) — đêm nay được chọn cắn 2 người!'
          : 'Ma Sói hãy thức dậy và chọn con mồi cho đêm nay.';
      return this.runStandardNightPhase(
        room,
        phase,
        aliveWolves.length > 0,
        wolfPromptMsg,
        () => this.enterNightPhase(room, ordered, index + 1)
      );
    }

    if (phase === 'NIGHT_WHITE_WOLF') {
      if (!roleHasAnyoneInGame('WHITE_WOLF') || room.dayNumber % 2 !== 0) {
        this.enterNightPhase(room, ordered, index + 1);
        return;
      }
      const alive = this.getLivingPlayersByRole(room, 'WHITE_WOLF');
      return this.runStandardNightPhase(
        room,
        phase,
        alive.length > 0,
        'Đêm chẵn buông xuống... Sói Trắng lặng lẽ thức dậy với toan tính riêng.',
        () => this.enterNightPhase(room, ordered, index + 1)
      );
    }

    if (phase === 'NIGHT_WITCH') {
      if (!roleHasAnyoneInGame('WITCH')) {
        this.enterNightPhase(room, ordered, index + 1);
        return;
      }
      const alive = this.getLivingPlayersByRole(room, 'WITCH');
      return this.runStandardNightPhase(
        room,
        phase,
        alive.length > 0 && !villagerDisabled,
        'Phù Thủy hãy thức dậy và quyết định dùng bình thuốc của mình.',
        () => this.enterNightPhase(room, ordered, index + 1)
      );
    }

    if (phase === 'NIGHT_SERIAL_KILLER') {
      if (!roleHasAnyoneInGame('SERIAL_KILLER')) {
        this.enterNightPhase(room, ordered, index + 1);
        return;
      }
      const alive = this.getLivingPlayersByRole(room, 'SERIAL_KILLER');
      return this.runStandardNightPhase(
        room,
        phase,
        alive.length > 0,
        'Sát Nhân Hàng Loạt thức dậy tìm kiếm mục tiêu trong bóng tối...',
        () => this.enterNightPhase(room, ordered, index + 1)
      );
    }

    if (phase === 'NIGHT_ARSONIST') {
      if (!roleHasAnyoneInGame('ARSONIST')) {
        this.enterNightPhase(room, ordered, index + 1);
        return;
      }
      const alive = this.getLivingPlayersByRole(room, 'ARSONIST');
      return this.runStandardNightPhase(
        room,
        phase,
        alive.length > 0,
        'Kẻ Phóng Hỏa lặng lẽ bước ra trong đêm với can dầu và bao diêm...',
        () => this.enterNightPhase(room, ordered, index + 1)
      );
    }

    if (phase === 'NIGHT_PIPER') {
      if (!roleHasAnyoneInGame('PIPER')) {
        this.enterNightPhase(room, ordered, index + 1);
        return;
      }
      const alive = this.getLivingPlayersByRole(room, 'PIPER');
      const uncharmedTargets =
        alive.length > 0
          ? this.getLivingPlayers(room).filter(
              (p) => p.id !== alive[0].id && !room.charmedPlayerIds.includes(p.id)
            )
          : [];
      return this.runStandardNightPhase(
        room,
        phase,
        alive.length > 0 && uncharmedTargets.length > 0,
        'Tiếng sáo ma mị vang vọng... Người Thổi Sáo đang chọn con mồi thôi miên.',
        () => this.enterNightPhase(room, ordered, index + 1)
      );
    }

    if (phase === 'NIGHT_MEDIUM') {
      const deadPlayers = room.players.filter((p) => !p.isAlive);
      if (!roleHasAnyoneInGame('MEDIUM') || deadPlayers.length === 0) {
        this.enterNightPhase(room, ordered, index + 1);
        return;
      }
      const alive = this.getLivingPlayersByRole(room, 'MEDIUM');
      return this.runStandardNightPhase(
        room,
        phase,
        alive.length > 0 && !villagerDisabled,
        'Cô Đồng thắp nến giao cảm với linh hồn người đã khuất...',
        () => this.enterNightPhase(room, ordered, index + 1)
      );
    }

    if (phase === 'NIGHT_NECROMANCER') {
      const deadPlayers = room.players.filter((p) => !p.isAlive);
      const necro = room.players.find(
        (p) =>
          p.isAlive &&
          p.role === 'NECROMANCER' &&
          !p.turnedWerewolf &&
          !p.necromancerReviveUsed,
      );
      if (!necro || deadPlayers.length === 0 || areVillagerPowersDisabled(room)) {
        this.enterNightPhase(room, ordered, index + 1);
        return;
      }
      const necroDur = PHASE_FIXED_DURATIONS.NIGHT_NECROMANCER;
      this.emitSystem(room, '🕯️ Chiêu Hồn Sư đang lặng lẽ giao cảm với các linh hồn trong bóng tối...');
      this.setPhase(room, 'NIGHT_NECROMANCER', necroDur);
      this.broadcastState(room);
      this.scheduleBotActionsForPhase(room, 'NIGHT_NECROMANCER');
      this.schedulePhaseTransition(room, necroDur * 1000, () => {
        this.enterNightPhase(room, ordered, index + 1);
      });
      return;
    }

    if (phase === 'NIGHT_SEER') {
      if (!roleHasAnyoneInGame('SEER') && !roleHasAnyoneInGame('APPRENTICE_SEER')) {
        this.enterNightPhase(room, ordered, index + 1);
        return;
      }
      const activeSeers = room.players.filter((p) => isActiveSeer(room, p));
      return this.runStandardNightPhase(
        room,
        phase,
        activeSeers.length > 0 && !villagerDisabled && !isFoggyNight,
        isFoggyNight
          ? 'Sương mù dày đặc bao phủ — Tiên Tri không thể nhìn thấu màn đêm.'
          : 'Tiên Tri hãy thức dậy và soi danh tính một người chơi.',
        () => this.enterNightPhase(room, ordered, index + 1)
      );
    }

    if (phase === 'NIGHT_DETECTIVE') {
      if (!roleHasAnyoneInGame('DETECTIVE')) {
        this.enterNightPhase(room, ordered, index + 1);
        return;
      }
      const alive = this.getLivingPlayersByRole(room, 'DETECTIVE');
      const livingCount = this.getLivingPlayers(room).length;
      return this.runStandardNightPhase(
        room,
        phase,
        alive.length > 0 && !villagerDisabled && !isFoggyNight && livingCount >= 3,
        isFoggyNight
          ? 'Sương mù dày đặc bao phủ — Thám Tử không thể điều tra đêm nay.'
          : 'Thám Tử thức dậy đối chiếu manh mối giữa 2 người chơi.',
        () => this.enterNightPhase(room, ordered, index + 1)
      );
    }

    this.enterNightPhase(room, ordered, index + 1);
  }

  private runStandardNightPhase(
    room: RoomStateInternal,
    phase: GamePhase,
    hasActiveRole: boolean,
    announcement: string,
    onDone: () => void
  ): void {
    this.emitSystem(room, announcement);
    const advertisedSec = room.settings.nightActionTimeSec || 25;
    const actualSec = hasActiveRole
      ? advertisedSec
      : this.getDeadRoleDelaySeconds();

    this.setPhase(room, phase, advertisedSec);
    this.broadcastState(room);
    this.schedulePhaseTransition(room, actualSec * 1000, onDone);
    if (hasActiveRole) {
      this.scheduleBotActionsForPhase(room, phase);
    }
  }

  computeWolfTargets(room: RoomStateInternal): string[] {
    const ns = this.ensureNightState(room);
    const maxTargets = this.getWolfMaxTargets(room);
    const counts = new Map<string, number>();
    const playerMap = this.buildPlayerMap(room);

    for (const [wolfId, targetIds] of ns.wolfVotes.entries()) {
      const wolf = playerMap.get(wolfId);
      if (!wolf || !wolf.isAlive || !isWolfPackMember(wolf)) continue;
      for (const tid of targetIds.slice(0, maxTargets)) {
        const target = playerMap.get(tid);
        if (!target || !target.isAlive || isWolfPackMember(target)) continue;
        counts.set(tid, (counts.get(tid) ?? 0) + 1);
      }
    }

    if (counts.size === 0) return [];

    // Break vote ties randomly instead of favoring insertion order
    const tieBreakers = new Map<string, number>();
    for (const id of counts.keys()) {
      tieBreakers.set(id, randomInt(0, 1_000_000));
    }
    const sorted = Array.from(counts.entries()).sort((a, b) => {
      if (b[1] !== a[1]) return b[1] - a[1];
      return (tieBreakers.get(b[0]) ?? 0) - (tieBreakers.get(a[0]) ?? 0);
    });
    return sorted.slice(0, maxTargets).map(([id]) => id);
  }

  handleCupidLink(room: RoomStateInternal, playerId: string, targetIds: string[]): { ok: true } {
    if (room.phase !== 'NIGHT_CUPID') {
      throw new Error('Hiện không phải lượt của Cupid.');
    }
    const player = room.players.find((p) => p.id === playerId);
    if (!player || !player.isAlive || player.role !== 'CUPID') {
      throw new Error('Bạn không có quyền sử dụng kỹ năng Cupid.');
    }
    const ns = this.ensureNightState(room);
    if (ns.cupidSubmitted) {
      throw new Error('Cupid đã ghép đôi rồi.');
    }
    ROLE_REGISTRY.CUPID.onNightAction?.(this.buildActionContext(room), player, {
      targetIds,
    });
    this.broadcastState(room);
    if (this.fastTestMode) {
      this.advanceNightFrom(room, 'NIGHT_CUPID');
    } else {
      this.scheduleEarlyAdvance(room, 600, () =>
        this.advanceNightFrom(room, 'NIGHT_CUPID')
      );
    }
    return { ok: true };
  }

  handleBodyguardProtect(
    room: RoomStateInternal,
    playerId: string,
    targetId: string
  ): { ok: true } {
    if (room.phase !== 'NIGHT_BODYGUARD') {
      throw new Error('Hiện không phải lượt hành động của Bảo Vệ.');
    }
    if (areVillagerPowersDisabled(room)) {
      throw new Error('Chức năng phe Dân đã bị vô hiệu hóa do Già Làng bị hại.');
    }
    const player = room.players.find((p) => p.id === playerId);
    if (!player || !player.isAlive || player.role !== 'BODYGUARD' || player.turnedWerewolf) {
      throw new Error('Bạn không có quyền sử dụng kỹ năng Bảo Vệ.');
    }
    const ns = this.ensureNightState(room);
    if (ns.bodyguardSubmitted) {
      throw new Error('Bạn đã chọn người bảo vệ trong đêm nay rồi.');
    }
    ROLE_REGISTRY.BODYGUARD.onNightAction?.(this.buildActionContext(room), player, {
      targetId,
    });
    this.broadcastState(room);
    if (this.fastTestMode) {
      this.advanceNightFrom(room, 'NIGHT_BODYGUARD');
    } else {
      this.scheduleEarlyAdvance(room, 600, () =>
        this.advanceNightFrom(room, 'NIGHT_BODYGUARD')
      );
    }
    return { ok: true };
  }

  handleSilencerMute(
    room: RoomStateInternal,
    playerId: string,
    targetId: string
  ): { ok: true } {
    if (room.phase !== 'NIGHT_SILENCER') {
      throw new Error('Hiện không phải lượt của Pháp Sư Câm.');
    }
    if (areVillagerPowersDisabled(room)) {
      throw new Error('Chức năng phe Dân đã bị vô hiệu hóa do Già Làng bị hại.');
    }
    const player = room.players.find((p) => p.id === playerId);
    if (!player || !player.isAlive || player.role !== 'SILENCER' || player.turnedWerewolf) {
      throw new Error('Bạn không có quyền sử dụng kỹ năng Pháp Sư Câm.');
    }
    const ns = this.ensureNightState(room);
    if (ns.silencerSubmitted) {
      throw new Error('Bạn đã chọn người bị câm trong đêm nay rồi.');
    }
    ROLE_REGISTRY.SILENCER.onNightAction?.(this.buildActionContext(room), player, {
      targetId,
    });
    this.broadcastState(room);
    if (this.fastTestMode) {
      this.advanceNightFrom(room, 'NIGHT_SILENCER');
    } else {
      this.scheduleEarlyAdvance(room, 600, () =>
        this.advanceNightFrom(room, 'NIGHT_SILENCER')
      );
    }
    return { ok: true };
  }

  handleWerewolfVote(
    room: RoomStateInternal,
    playerId: string,
    targetOrTargets: string | string[]
  ): { ok: true } {
    if (room.phase !== 'NIGHT_WEREWOLF') {
      throw new Error('Hiện không phải lượt săn mồi của Ma Sói.');
    }
    const player = room.players.find((p) => p.id === playerId);
    if (!player || !player.isAlive || !isWolfPackMember(player)) {
      throw new Error('Bạn không có quyền bỏ phiếu cắn người.');
    }

    const maxTargets = this.getWolfMaxTargets(room);
    const rawList = Array.isArray(targetOrTargets)
      ? targetOrTargets
      : [targetOrTargets];
    const uniqueTargets = Array.from(new Set(rawList.filter(Boolean))).slice(
      0,
      maxTargets
    );
    if (uniqueTargets.length === 0) {
      throw new Error('Vui lòng chọn mục tiêu hợp lệ.');
    }

    for (const tid of uniqueTargets) {
      const target = room.players.find((p) => p.id === tid);
      if (!target || !target.isAlive || isWolfPackMember(target)) {
        throw new Error(
          'Mục tiêu không hợp lệ — Ma Sói chỉ có thể chọn người còn sống không phải đồng đội.'
        );
      }
    }

    const ns = this.ensureNightState(room);
    ns.wolfVotes.set(playerId, uniqueTargets);
    this.broadcastState(room);

    this.checkWerewolfPhaseCompletion(room);
    return { ok: true };
  }

  handleWolfSeerInspect(
    room: RoomStateInternal,
    playerId: string,
    targetId: string
  ): { ok: true } {
    if (room.phase !== 'NIGHT_WEREWOLF') {
      throw new Error('Sói Tiên Tri chỉ có thể soi trong lượt Ma Sói.');
    }
    if (room.activeEvent?.id === 'FOGGY_NIGHT') {
      throw new Error('Đêm Sương Mù đang diễn ra — Sói Tiên Tri không thể soi đêm nay.');
    }
    const player = room.players.find((p) => p.id === playerId);
    if (!player || !player.isAlive || player.role !== 'WOLF_SEER') {
      throw new Error('Bạn không phải Sói Tiên Tri.');
    }
    const ns = this.ensureNightState(room);
    if (ns.wolfSeerSubmitted) {
      throw new Error('Bạn đã soi một người chơi trong đêm nay rồi.');
    }
    ROLE_REGISTRY.WOLF_SEER.onNightAction?.(this.buildActionContext(room), player, {
      targetId,
    });
    this.broadcastState(room);
    this.checkWerewolfPhaseCompletion(room);
    return { ok: true };
  }

  private checkWerewolfPhaseCompletion(room: RoomStateInternal): void {
    const ns = this.ensureNightState(room);
    const livingWolves = this.getLivingWolves(room);
    const allVoted =
      livingWolves.length > 0 &&
      livingWolves.every((w) => ns.wolfVotes.has(w.id));
    const livingWolfSeer = this.getLivingPlayersByRole(room, 'WOLF_SEER');
    const isFoggy = room.activeEvent?.id === 'FOGGY_NIGHT';
    const wolfSeerDone =
      livingWolfSeer.length === 0 || ns.wolfSeerSubmitted || isFoggy;

    if (allVoted && wolfSeerDone) {
      if (this.fastTestMode) {
        this.advanceNightFrom(room, 'NIGHT_WEREWOLF');
      } else {
        this.scheduleEarlyAdvance(room, 1200, () =>
          this.advanceNightFrom(room, 'NIGHT_WEREWOLF')
        );
      }
    }
  }

  handleAlphaWolfCurse(
    room: RoomStateInternal,
    playerId: string,
    curse: boolean,
    targetId: string | null = null
  ): { ok: true } {
    if (room.phase !== 'NIGHT_ALPHA_WOLF') {
      throw new Error('Hiện không phải lượt của Sói Nguyền.');
    }
    const player = room.players.find((p) => p.id === playerId);
    if (!player || !player.isAlive || player.role !== 'ALPHA_WOLF') {
      throw new Error('Bạn không phải Sói Nguyền.');
    }
    const ns = this.ensureNightState(room);
    if (ns.alphaSubmitted) {
      throw new Error('Sói Nguyền đã quyết định đêm nay rồi.');
    }

    const chosenTarget = targetId ?? ns.bittenPlayerIds[0] ?? null;
    if (curse) {
      if (room.dayNumber === 1 && room.settings.rules.noFirstNightKill) {
        throw new Error('Luật Miễn tử Đêm 1 đang bật — Sói Nguyền không thể nguyền trong Đêm 1.');
      }
      if (!player.hasAlphaCurse) {
        throw new Error('Sói Nguyền đã sử dụng hết quyền nguyền rủa.');
      }
      if (!chosenTarget || !ns.bittenPlayerIds.includes(chosenTarget)) {
        throw new Error('Chỉ có thể nguyền người vừa bị bầy Sói cắn đêm nay.');
      }
      const target = room.players.find((p) => p.id === chosenTarget && p.isAlive);
      if (!target) {
        throw new Error('Mục tiêu nguyền rủa không hợp lệ hoặc đã chết.');
      }
      const blockedBySkImmunity =
        target.role === 'SERIAL_KILLER' && room.settings.rules.serialKillerImmuneToWolf;
      if (chosenTarget === ns.bodyguardTargetId || blockedBySkImmunity) {
        player.hasAlphaCurse = false;
        ns.alphaSubmitted = true;
      } else {
        ROLE_REGISTRY.ALPHA_WOLF.onNightAction?.(
          this.buildActionContext(room),
          player,
          { curse, targetId: chosenTarget }
        );
      }
    } else {
      ROLE_REGISTRY.ALPHA_WOLF.onNightAction?.(
        this.buildActionContext(room),
        player,
        { curse: false, targetId: chosenTarget }
      );
    }

    this.broadcastState(room);
    if (this.fastTestMode) {
      this.advanceNightFrom(room, 'NIGHT_ALPHA_WOLF');
    } else {
      this.scheduleEarlyAdvance(room, 600, () =>
        this.advanceNightFrom(room, 'NIGHT_ALPHA_WOLF')
      );
    }
    return { ok: true };
  }

  handleWhiteWolfBite(
    room: RoomStateInternal,
    playerId: string,
    targetId: string | null
  ): { ok: true } {
    if (room.phase !== 'NIGHT_WHITE_WOLF') {
      throw new Error('Hiện không phải lượt của Sói Trắng.');
    }
    const player = room.players.find((p) => p.id === playerId);
    if (!player || !player.isAlive || player.role !== 'WHITE_WOLF') {
      throw new Error('Bạn không phải Sói Trắng.');
    }
    const ns = this.ensureNightState(room);
    if (ns.whiteWolfSubmitted) {
      throw new Error('Sói Trắng đã hành động trong đêm nay rồi.');
    }

    ROLE_REGISTRY.WHITE_WOLF.onNightAction?.(
      this.buildActionContext(room),
      player,
      { targetId: targetId ?? null }
    );

    this.broadcastState(room);
    if (this.fastTestMode) {
      this.advanceNightFrom(room, 'NIGHT_WHITE_WOLF');
    } else {
      this.scheduleEarlyAdvance(room, 600, () =>
        this.advanceNightFrom(room, 'NIGHT_WHITE_WOLF')
      );
    }
    return { ok: true };
  }

  handleWitchAction(
    room: RoomStateInternal,
    playerId: string,
    payload: {
      save?: boolean;
      saveTargetId?: string | null;
      poisonTargetId?: string | null;
    } = {}
  ): { ok: true } {
    if (room.phase !== 'NIGHT_WITCH') {
      throw new Error('Hiện không phải lượt hành động của Phù Thủy.');
    }
    if (areVillagerPowersDisabled(room)) {
      throw new Error('Chức năng phe Dân đã bị vô hiệu hóa do Già Làng bị hại.');
    }
    const player = room.players.find((p) => p.id === playerId);
    if (!player || !player.isAlive || player.role !== 'WITCH' || player.turnedWerewolf) {
      throw new Error('Bạn không có quyền sử dụng kỹ năng Phù Thủy.');
    }
    const ns = this.ensureNightState(room);
    if (ns.witchSubmitted) {
      throw new Error('Bạn đã hoàn thành lượt hành động trong đêm nay rồi.');
    }

    ROLE_REGISTRY.WITCH.onNightAction?.(this.buildActionContext(room), player, {
      save: Boolean(payload.save),
      saveTargetId: payload.saveTargetId ?? null,
      poisonTargetId: payload.poisonTargetId ?? null,
    });

    this.broadcastState(room);
    if (this.fastTestMode) {
      this.advanceNightFrom(room, 'NIGHT_WITCH');
    } else {
      this.scheduleEarlyAdvance(room, 600, () =>
        this.advanceNightFrom(room, 'NIGHT_WITCH')
      );
    }
    return { ok: true };
  }

  handleSerialKillerKill(
    room: RoomStateInternal,
    playerId: string,
    targetId: string
  ): { ok: true } {
    if (room.phase !== 'NIGHT_SERIAL_KILLER') {
      throw new Error('Hiện không phải lượt của Sát Nhân Hàng Loạt.');
    }
    const player = room.players.find((p) => p.id === playerId);
    if (!player || !player.isAlive || player.role !== 'SERIAL_KILLER' || player.turnedWerewolf) {
      throw new Error('Bạn không có quyền sử dụng kỹ năng Sát Nhân.');
    }
    const ns = this.ensureNightState(room);
    if (ns.serialKillerSubmitted) {
      throw new Error('Bạn đã chọn mục tiêu đêm nay rồi.');
    }

    ROLE_REGISTRY.SERIAL_KILLER.onNightAction?.(
      this.buildActionContext(room),
      player,
      { targetId }
    );

    this.broadcastState(room);
    if (this.fastTestMode) {
      this.advanceNightFrom(room, 'NIGHT_SERIAL_KILLER');
    } else {
      this.scheduleEarlyAdvance(room, 600, () =>
        this.advanceNightFrom(room, 'NIGHT_SERIAL_KILLER')
      );
    }
    return { ok: true };
  }

  handleArsonistAction(
    room: RoomStateInternal,
    playerId: string,
    payload: { action?: 'DOUSE' | 'IGNITE'; targetId?: string | null } = {}
  ): { ok: true } {
    if (room.phase !== 'NIGHT_ARSONIST') {
      throw new Error('Hiện không phải lượt của Kẻ Phóng Hỏa.');
    }
    const player = room.players.find((p) => p.id === playerId);
    if (!player || !player.isAlive || player.role !== 'ARSONIST' || player.turnedWerewolf) {
      throw new Error('Bạn không có quyền sử dụng kỹ năng Kẻ Phóng Hỏa.');
    }
    const ns = this.ensureNightState(room);
    if (ns.arsonistSubmitted) {
      throw new Error('Bạn đã hành động trong đêm nay rồi.');
    }

    ROLE_REGISTRY.ARSONIST.onNightAction?.(this.buildActionContext(room), player, {
      action: payload.action,
      targetId: payload.targetId ?? null,
    });

    this.broadcastState(room);
    if (this.fastTestMode) {
      this.advanceNightFrom(room, 'NIGHT_ARSONIST');
    } else {
      this.scheduleEarlyAdvance(room, 600, () =>
        this.advanceNightFrom(room, 'NIGHT_ARSONIST')
      );
    }
    return { ok: true };
  }

  handlePiperCharm(
    room: RoomStateInternal,
    playerId: string,
    targetIds: string[]
  ): { ok: true } {
    if (room.phase !== 'NIGHT_PIPER') {
      throw new Error('Hiện không phải lượt của Người Thổi Sáo.');
    }
    const player = room.players.find((p) => p.id === playerId);
    if (!player || !player.isAlive || player.role !== 'PIPER' || player.turnedWerewolf) {
      throw new Error('Bạn không có quyền sử dụng kỹ năng Người Thổi Sáo.');
    }
    const ns = this.ensureNightState(room);
    if (ns.piperSubmitted) {
      throw new Error('Bạn đã thổi sáo trong đêm nay rồi.');
    }

    ROLE_REGISTRY.PIPER.onNightAction?.(this.buildActionContext(room), player, {
      targetIds,
    });

    this.broadcastState(room);
    if (this.fastTestMode) {
      this.advanceNightFrom(room, 'NIGHT_PIPER');
    } else {
      this.scheduleEarlyAdvance(room, 600, () =>
        this.advanceNightFrom(room, 'NIGHT_PIPER')
      );
    }
    return { ok: true };
  }

  handleMediumInspect(
    room: RoomStateInternal,
    playerId: string,
    targetId: string
  ): { ok: true } {
    if (room.phase !== 'NIGHT_MEDIUM') {
      throw new Error('Hiện không phải lượt của Cô Đồng.');
    }
    if (areVillagerPowersDisabled(room)) {
      throw new Error('Chức năng phe Dân đã bị vô hiệu hóa do Già Làng bị hại.');
    }
    const player = room.players.find((p) => p.id === playerId);
    if (!player || !player.isAlive || player.role !== 'MEDIUM' || player.turnedWerewolf) {
      throw new Error('Bạn không có quyền sử dụng kỹ năng Cô Đồng.');
    }
    const ns = this.ensureNightState(room);
    if (ns.mediumSubmitted) {
      throw new Error('Bạn đã gọi hồn trong đêm nay rồi.');
    }

    ROLE_REGISTRY.MEDIUM.onNightAction?.(this.buildActionContext(room), player, {
      targetId,
    });

    this.broadcastState(room);
    if (this.fastTestMode) {
      this.advanceNightFrom(room, 'NIGHT_MEDIUM');
    } else {
      this.scheduleEarlyAdvance(room, 1400, () =>
        this.advanceNightFrom(room, 'NIGHT_MEDIUM')
      );
    }
    return { ok: true };
  }

  handleNecromancerAction(
    room: RoomStateInternal,
    playerId: string,
    targetId: string | null,
  ): { ok: true } {
    if (room.phase !== 'NIGHT_NECROMANCER') {
      throw new Error('Hiện không phải lượt của Chiêu Hồn Sư.');
    }
    if (areVillagerPowersDisabled(room)) {
      throw new Error('Chức năng phe Dân đã bị vô hiệu hóa do Già Làng bị hại.');
    }
    const player = room.players.find((p) => p.id === playerId);
    if (!player || !player.isAlive || player.role !== 'NECROMANCER' || player.turnedWerewolf) {
      throw new Error('Chỉ Chiêu Hồn Sư còn sống mới có thể thực hiện hành động này.');
    }
    if (player.necromancerReviveUsed) {
      throw new Error('Bạn đã sử dụng quyền hồi sinh duy nhất trong trận này rồi.');
    }
    if (!room.nightState) {
      throw new Error('Trạng thái đêm không hợp lệ.');
    }
    ROLE_REGISTRY.NECROMANCER.onNightAction?.(
      {
        room,
        nightState: room.nightState,
        rules: room.settings.rules,
      },
      player,
      { targetId },
    );
    this.broadcastState(room);
    if (this.fastTestMode) {
      this.advanceNightFrom(room, 'NIGHT_NECROMANCER');
    } else {
      this.scheduleEarlyAdvance(room, 1400, () =>
        this.advanceNightFrom(room, 'NIGHT_NECROMANCER'),
      );
    }
    return { ok: true };
  }

  handleSeerInspect(
    room: RoomStateInternal,
    playerId: string,
    targetId: string
  ): { ok: true } {
    if (room.phase !== 'NIGHT_SEER') {
      throw new Error('Hiện không phải lượt soi của Tiên Tri.');
    }
    if (room.activeEvent?.id === 'FOGGY_NIGHT') {
      throw new Error('Đêm Sương Mù đang diễn ra — Tiên Tri không thể soi đêm nay.');
    }
    if (areVillagerPowersDisabled(room)) {
      throw new Error('Chức năng phe Dân đã bị vô hiệu hóa do Già Làng bị hại.');
    }
    const player = room.players.find((p) => p.id === playerId);
    if (!player || !isActiveSeer(room, player)) {
      throw new Error('Bạn không có quyền sử dụng kỹ năng Tiên Tri.');
    }
    const ns = this.ensureNightState(room);
    if (ns.seerSubmitted) {
      throw new Error('Bạn đã soi một người chơi trong đêm nay rồi.');
    }

    ROLE_REGISTRY.SEER.onNightAction?.(this.buildActionContext(room), player, {
      targetId,
    });

    this.broadcastState(room);
    if (this.fastTestMode) {
      this.advanceNightFrom(room, 'NIGHT_SEER');
    } else {
      this.scheduleEarlyAdvance(room, 1800, () =>
        this.advanceNightFrom(room, 'NIGHT_SEER')
      );
    }
    return { ok: true };
  }

  handleDetectiveInspect(
    room: RoomStateInternal,
    playerId: string,
    targetIds: string[]
  ): { ok: true } {
    if (room.phase !== 'NIGHT_DETECTIVE') {
      throw new Error('Hiện không phải lượt điều tra của Thám Tử.');
    }
    if (room.activeEvent?.id === 'FOGGY_NIGHT') {
      throw new Error('Đêm Sương Mù đang diễn ra — Thám Tử không thể điều tra đêm nay.');
    }
    if (areVillagerPowersDisabled(room)) {
      throw new Error('Chức năng phe Dân đã bị vô hiệu hóa do Già Làng bị hại.');
    }
    if (this.getLivingPlayers(room).length < 3) {
      throw new Error('Không đủ người chơi còn sống để Thám Tử điều tra.');
    }
    const player = room.players.find((p) => p.id === playerId);
    if (!player || !player.isAlive || player.role !== 'DETECTIVE' || player.turnedWerewolf) {
      throw new Error('Bạn không có quyền sử dụng kỹ năng Thám Tử.');
    }
    const ns = this.ensureNightState(room);
    if (ns.detectiveSubmitted) {
      throw new Error('Bạn đã điều tra trong đêm nay rồi.');
    }

    ROLE_REGISTRY.DETECTIVE.onNightAction?.(
      this.buildActionContext(room),
      player,
      { targetIds }
    );

    this.broadcastState(room);
    if (this.fastTestMode) {
      this.advanceNightFrom(room, 'NIGHT_DETECTIVE');
    } else {
      this.scheduleEarlyAdvance(room, 1800, () =>
        this.advanceNightFrom(room, 'NIGHT_DETECTIVE')
      );
    }
    return { ok: true };
  }

  handleMayorReveal(room: RoomStateInternal, playerId: string): { ok: true } {
    if (room.phase !== 'DAY_DISCUSSION' && room.phase !== 'DAY_VOTING') {
      throw new Error('Thị Trưởng chỉ có thể công khai thân phận vào ban ngày.');
    }
    if (areVillagerPowersDisabled(room)) {
      throw new Error('Chức năng phe Dân đã bị vô hiệu hóa do Già Làng bị hại.');
    }
    const player = room.players.find((p) => p.id === playerId && p.isAlive);
    if (!player || player.role !== 'MAYOR' || player.turnedWerewolf) {
      throw new Error('Chỉ Thị Trưởng còn sống mới có thể công khai thân phận.');
    }
    if (room.revealedMayorId !== null) {
      throw new Error('Thị Trưởng đã công khai thân phận rồi.');
    }

    room.revealedMayorId = player.id;
    this.emitSystem(
      room,
      `Thị Trưởng ${player.name} đã công khai thân phận! Lá phiếu của họ từ nay có trọng số x2!`
    );
    this.broadcastState(room);
    return { ok: true };
  }

  resolveNight(room: RoomStateInternal): void {
    this.clearRoomTimers(room);
    const ns = this.ensureNightState(room);
    const playerMap = this.buildPlayerMap(room);
    const isNoFirstNightKill =
      room.dayNumber === 1 && room.settings.rules.noFirstNightKill;

    const bittenIds = this.ensureWolfTargetsComputed(room);

    const initialDeaths: DeathEvent[] = [];

    for (const bittenId of bittenIds) {
      const isEclipse = room.activeEvent?.id === 'WOLF_ECLIPSE';
      if (
        (!isEclipse && bittenId === ns.bodyguardTargetId) ||
        bittenId === ns.witchSavedTargetId ||
        bittenId === ns.silverLightProtectedId
      ) {
        continue;
      }
      const victim = playerMap.get(bittenId);
      if (!victim || !victim.isAlive) continue;

      if (
        victim.role === 'SERIAL_KILLER' &&
        room.settings.rules.serialKillerImmuneToWolf
      ) {
        continue;
      }

      if (isNoFirstNightKill) {
        continue;
      }

      if (victim.role === 'CURSED' && !victim.turnedWerewolf) {
        victim.turnedWerewolf = true;
        room.roundHadProgress = true;
        victim.privateNotices.push(
          'Bạn đã bị Ma Sói cắn nhưng không chết — bạn đã thức tỉnh và gia nhập phe Ma Sói từ đêm tới!'
        );
        continue;
      }

      if (victim.role === 'ELDER' && victim.elderLives > 1) {
        victim.elderLives -= 1;
        continue;
      }

      initialDeaths.push({ playerId: bittenId, cause: 'WOLF_BITE' });
    }

    // White Wolf Bite (even nights; never triggers Knight counter or Cursed turn; blocked by Bodyguard & SK immunity)
    if (
      ns.whiteWolfTargetId &&
      !isNoFirstNightKill &&
      ns.whiteWolfTargetId !== ns.bodyguardTargetId
    ) {
      const whiteWolfVictim = playerMap.get(ns.whiteWolfTargetId);
      if (whiteWolfVictim && whiteWolfVictim.isAlive) {
        const skBlocked =
          whiteWolfVictim.role === 'SERIAL_KILLER' &&
          room.settings.rules.serialKillerImmuneToWolf;
        if (!skBlocked) {
          if (
            whiteWolfVictim.role === 'ELDER' &&
            whiteWolfVictim.elderLives > 1
          ) {
            whiteWolfVictim.elderLives -= 1;
          } else {
            const whiteWolf = room.players.find((p) => p.role === 'WHITE_WOLF');
            initialDeaths.push({
              playerId: whiteWolfVictim.id,
              cause: 'WHITE_WOLF_BITE',
              sourceId: whiteWolf?.id ?? null,
            });
          }
        }
      }
    }

    // Necromancer Revival (1-time per match; keeps original role & faction, triggers epic revive effect!)
    if (ns.necromancerTargetId) {
      const necro = room.players.find(
        (p) => p.isAlive && p.role === 'NECROMANCER' && !p.turnedWerewolf && !p.necromancerReviveUsed,
      );
      const revived = playerMap.get(ns.necromancerTargetId);
      if (necro && revived && !revived.isAlive) {
        necro.necromancerReviveUsed = true;
        revived.isAlive = true;
        if (revived.role === 'ELDER') {
          revived.elderLives = 2;
        }
        room.roundHadProgress = true;
        const effects: ReviveEffectKind[] = [
          'monster_reborn',
          'totem_of_undying',
          'subaru_rbd',
          'uno_reverse',
        ];
        const effectKind = effects[randomInt(0, effects.length)];
        this.onReviveEffect(room, {
          id: randomUUID(),
          roomCode: room.roomCode,
          targetPlayerId: revived.id,
          targetName: revived.name,
          effect: effectKind,
          timestamp: Date.now(),
        });
        this.emitSystem(
          room,
          `✨ Một linh hồn đã được Chiêu Hồn Sư triệu hồi trở lại dương gian: ${revived.name} đã hồi sinh!`,
        );
      }
    }

    if (ns.witchPoisonTargetId && !isNoFirstNightKill) {
      initialDeaths.push({
        playerId: ns.witchPoisonTargetId,
        cause: 'WITCH_POISON',
      });
    }

    if (ns.serialKillerTargetId && !isNoFirstNightKill) {
      initialDeaths.push({
        playerId: ns.serialKillerTargetId,
        cause: 'SERIAL_KILLER',
      });
    }

    // Arsonist Ignite (bypasses Bodyguard; suppressed on Night 1 if noFirstNightKill)
    if (ns.arsonistAction === 'IGNITE' && !isNoFirstNightKill) {
      const arsonist = room.players.find((p) => p.role === 'ARSONIST');
      const burnedIds = new Set<string>();
      for (const dousedId of room.dousedPlayerIds) {
        const victim = playerMap.get(dousedId);
        if (victim && victim.isAlive) {
          burnedIds.add(victim.id);
          initialDeaths.push({
            playerId: victim.id,
            cause: 'ARSONIST_BURN',
            sourceId: arsonist?.id ?? null,
          });
        }
      }
      room.dousedPlayerIds = room.dousedPlayerIds.filter(
        (id) => !burnedIds.has(id)
      );
    }

    // Track non-lethal night progress (Arsonist douse, Piper charm) for stalemate draw detection
    if (ns.arsonistAction === 'DOUSE' || ns.piperTargetIds.length > 0) {
      room.roundHadProgress = true;
    }

    // Apply deferred Alpha Wolf turn at night resolution ONLY if target is not already dying to another lethal effect tonight
    const dyingTonightIds = new Set(initialDeaths.map((d) => d.playerId));
    if (
      ns.alphaCurseUsedTonight &&
      ns.alphaCurseTargetId &&
      !isNoFirstNightKill &&
      !dyingTonightIds.has(ns.alphaCurseTargetId)
    ) {
      const turnedTarget = playerMap.get(ns.alphaCurseTargetId);
      if (turnedTarget && turnedTarget.isAlive) {
        turnedTarget.turnedWerewolf = true;
        room.roundHadProgress = true;
        // If original SEER is converted to Werewolf, promote living Apprentice Seer!
        if (turnedTarget.role === 'SEER' && !room.apprenticeSeerPromoted) {
          const apprentice = room.players.find(
            (p) => p.isAlive && p.role === 'APPRENTICE_SEER' && !p.turnedWerewolf,
          );
          if (apprentice) {
            room.apprenticeSeerPromoted = true;
            apprentice.privateNotices.push(
              'Tiên Tri gốc đã sa ngã — bạn đã kế thừa sức mạnh Tiên Tri và sẽ thức dậy soi từ đêm tới!',
            );
          }
        }
      }
    }

    for (const turnedId of ns.pendingTurnedNoticeIds) {
      if (dyingTonightIds.has(turnedId)) continue;
      const p = playerMap.get(turnedId);
      if (p) {
        p.privateNotices.push(
          'Bạn đã bị Sói Nguyền biến thành Ma Sói! Từ đêm sau bạn sẽ hành động cùng bầy Sói.'
        );
      }
    }

    this.drainDeathQueue(room, 'MORNING', initialDeaths);
  }

  private drainDeathQueue(
    room: RoomStateInternal,
    resumeFlow: 'MORNING' | 'VOTE_RESULT',
    newEvents: DeathEvent[] = []
  ): void {
    const queue = this.getDeathQueue(room);
    if (newEvents.length > 0) {
      queue.enqueueMany(newEvents);
    }

    const accumulated = room.pendingHunter?.accumulatedDeaths
      ? [...room.pendingHunter.accumulatedDeaths]
      : [];

    const result = queue.drain(room);
    accumulated.push(...result.processedDeaths);
    if (accumulated.length > 0) {
      room.roundHadProgress = true;
    }

    const playerMap = this.buildPlayerMap(room);

    if (result.status === 'PAUSED_FOR_HUNTER' && result.hunterId) {
      room.pendingHunter = {
        hunterId: result.hunterId,
        resumeFlow,
        accumulatedDeaths: accumulated,
      };
      const hunter = playerMap.get(result.hunterId);
      const dur = PHASE_FIXED_DURATIONS.HUNTER_SHOT;
      this.setPhase(room, 'HUNTER_SHOT', dur);
      this.emitSystem(
        room,
        `Thợ Săn ${hunter?.name ?? ''} đã gục ngã! Có ${dur} giây để bắn phát súng cuối cùng!`
      );
      this.broadcastState(room);

      this.schedulePhaseTransition(room, dur * 1000, () => {
        this.handleHunterShot(room, result.hunterId!, null);
      });
      this.scheduleBotActionsForPhase(room, 'HUNTER_SHOT');
      return;
    }

    room.pendingHunter = null;

    if (resumeFlow === 'MORNING') {
      // Run onDayStart hooks (e.g., Silencer) AFTER all night/hunter deaths so dead players are never silenced
      const ns = room.nightState;
      for (const p of room.players) {
        if (p.isAlive && p.role && !p.turnedWerewolf) {
          ROLE_REGISTRY[p.role].onDayStart?.(
            { room, nightState: ns, rules: room.settings.rules },
            p
          );
        }
      }
      if (room.silencedPlayerId) {
        const silenced = playerMap.get(room.silencedPlayerId);
        if (!silenced || !silenced.isAlive) {
          room.silencedPlayerId = null;
        }
      }

      const killedIds = accumulated.map((e) => e.playerId);
      const killedNames = killedIds
        .map((id) => playerMap.get(id)?.name)
        .filter((n): n is string => Boolean(n));

      let message =
        killedNames.length === 0
          ? 'Đêm qua là một đêm bình yên, không ai bị hại!'
          : `Đêm qua, ${killedNames.join(', ')} đã tử nạn!`;

      if (room.activeEvent?.id === 'FULL_MOON_HOWL') {
        const innocentPool = this.getLivingPlayers(room).filter(
          (p) => !isWolfPackMember(p)
        );
        if (innocentPool.length > 0) {
          const revealed = innocentPool[randomInt(0, innocentPool.length)];
          this.botAI.onMoonRevealedInnocent(room, revealed.id);
          const moonNote = `Trăng Tròn Chiếu Rọi: Ánh trăng xác nhận ${revealed.name} KHÔNG thuộc phe Ma Sói!`;
          message += ` ${moonNote}`;
        }
      }

      room.morningAnnouncement = { killedIds, killedNames, message };
      this.botAI.onMorningResolved(room, accumulated);

      const dur = PHASE_FIXED_DURATIONS.MORNING_ANNOUNCEMENT;
      this.setPhase(room, 'MORNING_ANNOUNCEMENT', dur);
      this.emitSystem(room, message);
      this.broadcastState(room);

      this.schedulePhaseTransition(room, dur * 1000, () => {
        this.afterMorningAnnouncement(room);
      });
      return;
    }

    // resumeFlow === 'VOTE_RESULT'
    if (room.tannerWinnerId || room.executionerWinnerId) {
      this.botAI.onVoteResolved(room);
      if (room.voteResult?.message) {
        this.emitSystem(room, room.voteResult.message);
      }
      const winner = evaluateWinCondition(room);
      if (winner) {
        this.endGame(room, winner);
        return;
      }
    }

    const extraDeaths = accumulated.filter((e) => e.cause !== 'DAY_LYNCH');
    if (extraDeaths.length > 0 && room.voteResult) {
      const extraNames = extraDeaths
        .map((e) => playerMap.get(e.playerId)?.name)
        .filter((n): n is string => Boolean(n));
      if (extraNames.length > 0) {
        room.voteResult.message += ` Kéo theo: ${extraNames.join(', ')} cũng đã ra đi!`;
      }
    }

    const dur = PHASE_FIXED_DURATIONS.VOTE_RESULT;
    this.setPhase(room, 'VOTE_RESULT', dur);
    this.botAI.onVoteResolved(room);
    if (room.voteResult?.message) {
      this.emitSystem(room, room.voteResult.message);
    }
    this.broadcastState(room);

    this.schedulePhaseTransition(room, dur * 1000, () => {
      this.afterVoteResult(room);
    });
  }

  handleHunterShot(
    room: RoomStateInternal,
    playerId: string,
    targetId: string | null
  ): { ok: true } {
    if (room.phase !== 'HUNTER_SHOT' || !room.pendingHunter) {
      throw new Error('Hiện không phải lượt bắn của Thợ Săn.');
    }
    if (room.pendingHunter.hunterId !== playerId) {
      throw new Error('Chỉ Thợ Săn vừa bị hạ mới có thể bắn.');
    }

    let target: PlayerState | null = null;
    if (targetId) {
      target =
        room.players.find(
          (p) => p.id === targetId && p.isAlive && p.id !== playerId
        ) ?? null;
      if (!target) {
        throw new Error('Mục tiêu bắn của Thợ Săn không hợp lệ.');
      }
    }

    const resumeFlow = room.pendingHunter.resumeFlow;
    this.clearRoomTimers(room);

    const newEvents: DeathEvent[] = [];
    if (target) {
      const effect: HunterShotEffect = {
        hunterId: playerId,
        targetId: target.id,
        triggeredAt: Date.now(),
      };
      room.activeHunterShotEffect = effect;
      this.onHunterShotEffect(room, effect);
      this.emitSystem(room, `ĐOÀNG! Thợ Săn đã bắn hạ ${target.name}!`);
      newEvents.push({
        playerId: target.id,
        cause: 'HUNTER_SHOT',
        sourceId: playerId,
      });
    } else {
      this.emitSystem(room, 'Thợ Săn đã không nổ súng.');
    }

    this.drainDeathQueue(room, resumeFlow, newEvents);
    return { ok: true };
  }

  afterMorningAnnouncement(room: RoomStateInternal): void {
    const winner = evaluateWinCondition(room);
    if (winner) {
      this.endGame(room, winner);
      return;
    }
    this.startDayDiscussion(room);
  }

  startDayDiscussion(room: RoomStateInternal): void {
    this.clearRoomTimers(room);
    room.skipDiscussionVotes = new Set();
    room.dayVotes = new Map();
    room.voteResult = null;
    room.activeEvent = null;

    const dayEvent = this.rollEventForPhase(room, 'DAY');
    room.activeEvent = dayEvent;

    if (dayEvent?.id === 'CAMPFIRE_BLESSING') {
      room.silencedPlayerId = null;
      for (const p of room.players) {
        if (p.isAlive && p.role === 'WITCH') {
          p.witchPotions.hasHeal = true;
        }
      }
    } else if (dayEvent?.id === 'TRUTH_LANTERN') {
      const aliveWolves = this.getLivingPlayers(room).filter((p) => isWolfPackMember(p)).length;
      this.emitSystem(
        room,
        `🏮 Đèn Lồng Sự Thật chiếu sáng: Hiện còn đúng ${aliveWolves} Ma Sói đang ẩn náu trong làng!`,
      );
    }

    const baseDur = room.settings.discussionTimeSec || 90;
    const dur =
      dayEvent?.id === 'SILENT_DAWN'
        ? Math.max(20, Math.floor(baseDur / 2))
        : baseDur;

    const livingHumans = this.getLivingHumanPlayers(room);
    const autoSkipMs = this.fastTestMode ? 50 : 2000;
    if (livingHumans.length === 0) {
      this.setPhase(room, 'DAY_DISCUSSION', Math.ceil(autoSkipMs / 1000));
      room.phaseEndsAt = Date.now() + autoSkipMs;
    } else {
      this.setPhase(room, 'DAY_DISCUSSION', dur);
    }

    this.emitSystem(
      room,
      `Ngày thứ ${room.dayNumber} bắt đầu! Hãy thảo luận để tìm ra Ma Sói.`
    );

    if (dayEvent) {
      this.emitSystem(
        room,
        `[Sự Kiện Ngày ${room.dayNumber}] ${dayEvent.title}: ${dayEvent.description}`
      );
    }

    if (dayEvent?.id === 'GHOST_WHISPER') {
      const deadPlayers = room.players.filter((p) => !p.isAlive);
      const livingPlayers = this.getLivingPlayers(room);
      const nonVillagers = livingPlayers.filter(
        (p) => getEffectiveFaction(p) !== 'VILLAGER'
      );
      if (
        deadPlayers.length >= 1 &&
        livingPlayers.length >= 2 &&
        nonVillagers.length >= 1
      ) {
        const culprit = nonVillagers[randomInt(0, nonVillagers.length)];
        const decoys = livingPlayers.filter((p) => p.id !== culprit.id);
        const decoy = decoys[randomInt(0, decoys.length)];
        const pair = this.shuffle([culprit, decoy]);
        this.botAI.onGhostWhisperPair(room, [pair[0].id, pair[1].id]);
        this.emitSystem(
          room,
          `Tiếng Thì Thầm Cõi Âm: Hồn ma tiết lộ một trong hai người [${pair[0].name}] hoặc [${pair[1].name}] không phải Dân Làng!`
        );
      }
    }

    this.broadcastState(room);

    // Clear stale day accusations immediately on day start (prevents skipDiscussion race!)
    this.botAI.onDayDiscussionStarted(room);

    // Run human-like Bot AI social discussion (claims, disclosures, bluffs, trust/doubt reactions)
    const runBotDiscussion = (immediate = false) => {
      if (room.phase !== 'DAY_DISCUSSION') return;
      const queued: Array<{ channel: 'PUBLIC' | 'WEREWOLF'; sender: PlayerState; text: string }> = [];
      this.botAI.runDayDiscussion(room, (_r, ch, sender, text) => {
        if (this.fastTestMode || immediate) {
          this.emitBotChat(room, ch, sender, text);
        } else {
          queued.push({ channel: ch, sender, text });
        }
      });
      if (!this.fastTestMode && !immediate && queued.length > 0) {
        this.deliverBotChatMessages(room, queued, 450);
      }
    };

    if (this.fastTestMode) {
      runBotDiscussion(true);
    } else {
      const speed = this.getSpeedMultiplier(room);
      const discussionDelay =
        livingHumans.length === 0
          ? Math.max(150, Math.round(450 / speed))
          : Math.max(400, Math.round(1400 / speed));
      const expectedDay = room.dayNumber;
      const timerId = setTimeout(() => {
        const idx = room.botTimers.indexOf(timerId);
        if (idx !== -1) room.botTimers.splice(idx, 1);
        if (room.phase !== 'DAY_DISCUSSION' || room.dayNumber !== expectedDay) return;
        runBotDiscussion(false);
      }, discussionDelay);
      room.botTimers.push(timerId);
    }

    if (livingHumans.length === 0) {
      this.schedulePhaseTransition(room, autoSkipMs, () => {
        this.emitSystem(
          room,
          room.activeEvent?.id === 'PEACE_DAY'
            ? 'Không còn người chơi thật nào còn sống — tự động kết thúc ngày hòa bình.'
            : 'Không còn người chơi thật nào còn sống — tự động chuyển sang giai đoạn bỏ phiếu.'
        );
        this.advanceFromDayDiscussion(room);
      });
    } else {
      this.schedulePhaseTransition(room, dur * 1000, () => {
        this.advanceFromDayDiscussion(room);
      });
    }
  }

  private getLivingHumanPlayers(room: RoomStateInternal): PlayerState[] {
    return room.players.filter((p) => p.isAlive && !p.isBot && p.isConnected);
  }

  private getRequiredSkipDiscussionVotes(livingHumanCount: number): number {
    return livingHumanCount <= 0 ? 0 : Math.ceil((livingHumanCount * 2) / 3);
  }

  private advanceFromDayDiscussion(room: RoomStateInternal): void {
    if (room.phase !== 'DAY_DISCUSSION') return;
    // Ensure Bot AI still runs social deduction / claims even if humans skipped discussion early!
    this.botAI.runDayDiscussion(room, (r, ch, sender, text) =>
      this.emitBotChat(r, ch, sender, text),
    );
    if (room.activeEvent?.id === 'PEACE_DAY') {
      this.emitSystem(
        room,
        'Ngày Hòa Bình: Hôm nay làng không tổ chức bỏ phiếu treo cổ!'
      );
      this.afterVoteResult(room);
    } else {
      this.startDayVoting(room);
    }
  }

  skipDiscussion(room: RoomStateInternal, playerId: string): { ok: true } {
    if (room.phase !== 'DAY_DISCUSSION') {
      throw new Error('Hiện không phải giai đoạn thảo luận ban ngày.');
    }
    if (room.activeEvent?.id === 'SILENT_DAWN') {
      throw new Error(
        'Không thể bỏ qua thảo luận khi sự kiện Bình Minh Gấp Rút đang diễn ra.'
      );
    }
    const player = room.players.find(
      (p) => p.id === playerId && p.isAlive && !p.isBot && p.isConnected
    );
    if (!player) {
      throw new Error(
        'Chỉ người chơi thật còn sống mới có thể bỏ qua thảo luận.'
      );
    }
    if (room.skipDiscussionVotes.has(playerId)) {
      room.skipDiscussionVotes.delete(playerId);
    } else {
      room.skipDiscussionVotes.add(playerId);
    }

    const livingHumans = this.getLivingHumanPlayers(room);
    const livingHumanIds = new Set(livingHumans.map((p) => p.id));
    for (const id of Array.from(room.skipDiscussionVotes)) {
      if (!livingHumanIds.has(id)) {
        room.skipDiscussionVotes.delete(id);
      }
    }

    const requiredVotes = this.getRequiredSkipDiscussionVotes(
      livingHumans.length
    );
    this.broadcastState(room);
    if (
      livingHumans.length > 0 &&
      room.skipDiscussionVotes.size >= requiredVotes
    ) {
      this.advanceFromDayDiscussion(room);
    }
    return { ok: true };
  }

  onPlayerDisconnected(room: RoomStateInternal, playerId: string): void {
    room.skipDiscussionVotes.delete(playerId);

    if (room.phase !== 'DAY_DISCUSSION') {
      return;
    }

    const livingHumans = this.getLivingHumanPlayers(room);
    const livingHumanIds = new Set(livingHumans.map((p) => p.id));
    for (const id of Array.from(room.skipDiscussionVotes)) {
      if (!livingHumanIds.has(id)) {
        room.skipDiscussionVotes.delete(id);
      }
    }

    if (livingHumans.length === 0) {
      const autoSkipMs = this.fastTestMode ? 50 : 2000;
      this.scheduleEarlyAdvance(room, autoSkipMs, () => {
        this.emitSystem(
          room,
          room.activeEvent?.id === 'PEACE_DAY'
            ? 'Không còn người chơi thật nào còn sống — tự động kết thúc ngày hòa bình.'
            : 'Không còn người chơi thật nào còn sống — tự động chuyển sang giai đoạn bỏ phiếu.'
        );
        this.advanceFromDayDiscussion(room);
      });
      this.broadcastState(room);
      return;
    }

    if (room.activeEvent?.id !== 'SILENT_DAWN') {
      const requiredVotes = this.getRequiredSkipDiscussionVotes(
        livingHumans.length
      );
      if (room.skipDiscussionVotes.size >= requiredVotes) {
        this.broadcastState(room);
        this.advanceFromDayDiscussion(room);
        return;
      }
    }

    this.broadcastState(room);
  }

  startDayVoting(room: RoomStateInternal): void {
    this.clearRoomTimers(room);
    room.dayVotes = new Map();

    const dur = room.settings.votingTimeSec || 45;
    this.setPhase(room, 'DAY_VOTING', dur);
    this.emitSystem(
      room,
      'Đã hết giờ thảo luận! Hãy bỏ phiếu treo cổ người khả nghi hoặc chọn bỏ qua.'
    );
    this.broadcastState(room);

    this.schedulePhaseTransition(room, dur * 1000, () => {
      this.resolveVoting(room);
    });
    this.scheduleBotActionsForPhase(room, 'DAY_VOTING');
  }

  handleDayVote(
    room: RoomStateInternal,
    playerId: string,
    targetId: string
  ): { ok: true } {
    if (room.phase !== 'DAY_VOTING') {
      throw new Error('Hiện không phải giai đoạn bỏ phiếu.');
    }
    const player = room.players.find((p) => p.id === playerId && p.isAlive);
    if (!player) {
      throw new Error('Chỉ người chơi còn sống mới có thể bỏ phiếu.');
    }
    if (targetId !== 'SKIP') {
      if (targetId === playerId) {
        throw new Error('Bạn không thể tự bỏ phiếu treo cổ chính mình.');
      }
      const target = room.players.find((p) => p.id === targetId && p.isAlive);
      if (!target) {
        throw new Error('Người chơi được bỏ phiếu không hợp lệ hoặc đã chết.');
      }
    }

    room.dayVotes.set(playerId, targetId);
    this.broadcastState(room);

    const living = this.getLivingPlayers(room);
    const allVoted =
      living.length > 0 && living.every((p) => room.dayVotes.has(p.id));
    if (allVoted) {
      if (this.fastTestMode) {
        this.resolveVoting(room);
      } else {
        this.scheduleEarlyAdvance(room, 1000, () => this.resolveVoting(room));
      }
    }
    return { ok: true };
  }

  resolveVoting(room: RoomStateInternal): void {
    this.clearRoomTimers(room);

    const playerMap = this.buildPlayerMap(room);
    const tally: Record<string, number> = {};
    let skipVotes = 0;

    for (const [voterId, targetId] of room.dayVotes.entries()) {
      const voter = playerMap.get(voterId);
      if (!voter || !voter.isAlive) continue;
      const weight = getPlayerVoteWeight(room, voter);
      if (targetId === 'SKIP') {
        skipVotes += weight;
      } else {
        const target = playerMap.get(targetId);
        if (target && target.isAlive) {
          tally[targetId] = (tally[targetId] ?? 0) + weight;
        }
      }
    }

    let maxVotes = 0;
    let topCandidates: string[] = [];
    for (const [cid, count] of Object.entries(tally)) {
      if (count > maxVotes) {
        maxVotes = count;
        topCandidates = [cid];
      } else if (count === maxVotes) {
        topCandidates.push(cid);
      }
    }

    const effectiveTieBehavior =
      room.activeEvent?.id === 'DOUBLE_VOTE_DAY'
        ? 'RANDOM_TIE'
        : room.settings.tieVoteBehavior;

    let chosenVictimId: string | null = null;
    let wasRandomTie = false;

    const isWolfFrenzyDay = room.activeEvent?.id === 'WOLF_FRENZY_DAY';
    const isVillageShieldDay = room.activeEvent?.id === 'VILLAGE_SHIELD_DAY';
    const livingCount = this.getLivingPlayers(room).length;
    const minVotesRequired = isVillageShieldDay ? Math.ceil(livingCount / 2) : 1;

    if (
      maxVotes >= minVotesRequired &&
      (isWolfFrenzyDay || maxVotes > skipVotes)
    ) {
      if (topCandidates.length === 1) {
        chosenVictimId = topCandidates[0];
      } else if (
        topCandidates.length > 1 &&
        effectiveTieBehavior === 'RANDOM_TIE'
      ) {
        chosenVictimId = topCandidates[randomInt(0, topCandidates.length)];
        wasRandomTie = true;
      }
    }

    if (chosenVictimId) {
      const victim = playerMap.get(chosenVictimId);
      if (victim && victim.isAlive) {
        const roleName = victim.role ? ROLE_REGISTRY[victim.role].name : '';
        const tiePrefix = wasRandomTie ? 'Hòa phiếu — chọn ngẫu nhiên: ' : '';
        room.voteResult = {
          lynchedId: victim.id,
          lynchedName: victim.name,
          lynchedRole: room.settings.revealRoleOnDeath ? victim.role : null,
          isTie: false,
          tally,
          skipVotes,
          message: room.settings.revealRoleOnDeath
            ? `${tiePrefix}${victim.name} đã bị treo cổ với ${maxVotes} điểm phiếu! (Vai trò: ${roleName})`
            : `${tiePrefix}${victim.name} đã bị treo cổ với ${maxVotes} điểm phiếu!`,
        };
        this.drainDeathQueue(room, 'VOTE_RESULT', [
          { playerId: victim.id, cause: 'DAY_LYNCH' },
        ]);
        return;
      }
    }

    room.voteResult = {
      lynchedId: null,
      lynchedName: null,
      lynchedRole: null,
      isTie: true,
      tally,
      skipVotes,
      message: 'Phiếu bầu hòa hoặc đa số bỏ qua — hôm nay không ai bị treo cổ!',
    };

    const dur = PHASE_FIXED_DURATIONS.VOTE_RESULT;
    this.setPhase(room, 'VOTE_RESULT', dur);
    this.botAI.onVoteResolved(room);
    this.emitSystem(room, room.voteResult.message);
    this.broadcastState(room);

    this.schedulePhaseTransition(room, dur * 1000, () => {
      this.afterVoteResult(room);
    });
  }

  afterVoteResult(room: RoomStateInternal): void {
    const winner = evaluateWinCondition(room);
    if (winner) {
      this.endGame(room, winner);
      return;
    }
    if (room.roundHadProgress) {
      room.noProgressRounds = 0;
    } else {
      room.noProgressRounds = (room.noProgressRounds ?? 0) + 1;
      if (room.noProgressRounds >= 3) {
        this.endGame(room, {
          faction: 'DRAW',
          reason:
            'Trải qua 3 vòng liên tiếp không có ai bị loại hay tiến triển mới — Trận đấu kết thúc với kết quả HÒA!',
          winnerIds: [],
        });
        return;
      }
    }
    room.dayNumber += 1;
    this.startNight(room);
  }

  endGame(room: RoomStateInternal, winner: WinnerInfo): void {
    this.clearRoomTimers(room);
    room.winner = winner;
    if (winner.faction === 'VILLAGER' || winner.faction === 'WEREWOLF') {
      if (room.winStreak?.faction === winner.faction) {
        room.winStreak = { faction: winner.faction, count: room.winStreak.count + 1 };
      } else {
        room.winStreak = { faction: winner.faction, count: 1 };
      }
    } else {
      room.winStreak = { faction: null, count: 0 };
    }
    this.setPhase(room, 'GAME_OVER', null);
    this.emitSystem(room, `Trò chơi kết thúc! ${winner.reason}`);
    this.broadcastState(room);
  }

  playAgain(room: RoomStateInternal, hostId: string): { ok: true } {
    if (room.hostId !== hostId) {
      throw new Error('Chỉ chủ phòng mới có thể bắt đầu ván mới.');
    }
    if (room.phase !== 'GAME_OVER') {
      throw new Error('Chỉ có thể chơi lại khi ván đấu đã kết thúc.');
    }

    this.clearRoomTimers(room);
    this.deathQueues.delete(room.roomCode);
    this.botAI.disposeRoom(room.roomCode);

    const removedIds = new Set<string>();
    room.players = room.players.filter((p) => {
      if (!p.isBot && !p.isConnected) {
        removedIds.add(p.id);
        return false;
      }
      return true;
    });
    for (const id of removedIds) {
      room.voicePeerIds.delete(id);
    }

    room.phase = 'LOBBY';
    room.phaseEndsAt = null;
    room.phaseDurationSec = 0;
    room.dayNumber = 0;
    room.lovers = null;
    room.silencedPlayerId = null;
    room.wolfDoubleBiteNight = null;
    room.villagerPowersDisabledFromNight = null;
    room.tannerWinnerId = null;
    room.executionerTargetId = null;
    room.executionerWinnerId = null;
    room.apprenticeSeerPromoted = false;
    room.revealedMayorId = null;
    room.dousedPlayerIds = [];
    room.charmedPlayerIds = [];
    room.activeEvent = null;
    room.forcedEvent = null;
    room.pendingHunter = null;
    room.activeHunterShotEffect = null;
    room.winner = null;
    room.morningAnnouncement = null;
    room.voteResult = null;
    room.chatHistory = [];
    room.nightState = null;
    room.dayVotes = new Map();
    room.skipDiscussionVotes = new Set();
    room.noProgressRounds = 0;
    room.roundHadProgress = false;

    room.players.forEach((p, idx) => {
      p.seatIndex = idx;
      p.isAlive = true;
      p.role = null;
      p.turnedWerewolf = false;
      p.elderLives = 2;
      p.hasAlphaCurse = true;
      p.lastProtectedId = null;
      p.lastSilencedId = null;
      p.witchPotions = { hasHeal: true, hasPoison: true };
      p.necromancerReviveUsed = false;
      p.seerHistory = [];
      p.wolfSeerHistory = [];
      p.mediumHistory = [];
      p.detectiveHistory = [];
      p.privateNotices = [];
      p.appearance.auraEmote = 'none';
      if (isDualFormSkin(p.appearance.characterSkin)) {
        p.appearance.characterForm = 0;
      } else {
        delete p.appearance.characterForm;
      }
    });

    if (removedIds.size > 0) {
      this.roomManager?.rebalanceIfAuto(room);
    }

    this.emitSystem(room, 'Phòng đã trở lại sảnh chờ. Sẵn sàng cho ván mới!');
    this.broadcastState(room);
    return { ok: true };
  }

  getPrivateState(
    room: RoomStateInternal,
    playerId: string,
    existingPlayerMap?: Map<string, PlayerState>
  ): PrivatePlayerState {
    const playerMap = existingPlayerMap ?? this.buildPlayerMap(room);
    const player = playerMap.get(playerId);
    if (!player) {
      throw new Error('Không tìm thấy người chơi.');
    }

    const isWolfPack = isWolfPackMember(player);
    const werewolfTeammateIds = isWolfPack
      ? room.players
          .filter((p) => isWolfPackMember(p) && p.id !== playerId)
          .map((p) => p.id)
      : [];

    let loverId: string | null = null;
    let loverName: string | null = null;
    if (room.lovers && (room.lovers[0] === playerId || room.lovers[1] === playerId)) {
      loverId = room.lovers[0] === playerId ? room.lovers[1] : room.lovers[0];
      loverName = playerMap.get(loverId)?.name ?? null;
    }

    const isCharmed = room.charmedPlayerIds.includes(playerId);
    const canSeeCharmedPeers = isCharmed || (player.role === 'PIPER' && !player.turnedWerewolf);
    const charmedPeerIds = canSeeCharmedPeers
      ? room.charmedPlayerIds.filter((id) => id !== playerId)
      : [];
    const charmedPeerNames = canSeeCharmedPeers
      ? charmedPeerIds
          .map((id) => playerMap.get(id)?.name)
          .filter((n): n is string => Boolean(n))
      : [];

    return {
      playerId,
      role: player.role,
      effectiveFaction: player.role ? getEffectiveFaction(player) : null,
      isWolfPack,
      turnedWerewolf: player.turnedWerewolf,
      elderLives: player.elderLives,
      hasAlphaCurse: player.hasAlphaCurse,
      werewolfTeammateIds,
      loverId,
      loverName,
      loversMixedFaction: loverId ? isMixedFactionLovers(room) : false,
      isSilenced: room.silencedPlayerId === playerId,
      villagerPowersDisabled: areVillagerPowersDisabled(room),
      lastProtectedId: player.role === 'BODYGUARD' ? player.lastProtectedId : null,
      lastSilencedId: player.role === 'SILENCER' ? player.lastSilencedId : null,
      witchPotions:
        player.role === 'WITCH'
          ? { ...player.witchPotions }
          : { hasHeal: false, hasPoison: false },
      dousedPlayerIds:
        player.role === 'ARSONIST' ? [...room.dousedPlayerIds] : [],
      isCharmed,
      charmedPeerIds,
      charmedPeerNames,
      seerHistory:
        player.role === 'SEER' || player.role === 'APPRENTICE_SEER'
          ? [...player.seerHistory]
          : [],
      wolfSeerHistory:
        player.role === 'WOLF_SEER' ? [...player.wolfSeerHistory] : [],
      mediumHistory: player.role === 'MEDIUM' ? [...player.mediumHistory] : [],
      detectiveHistory:
        player.role === 'DETECTIVE' ? [...player.detectiveHistory] : [],
      executionerTargetId:
        player.role === 'EXECUTIONER' && !player.turnedWerewolf
          ? room.executionerTargetId
          : null,
      executionerTargetName:
        player.role === 'EXECUTIONER' && !player.turnedWerewolf && room.executionerTargetId
          ? (playerMap.get(room.executionerTargetId)?.name ?? null)
          : null,
      isApprenticePromoted:
        player.role === 'APPRENTICE_SEER' ? isActiveSeer(room, player) : false,
      nightPrompt: this.buildNightPrompt(room, player),
      canHunterShoot:
        room.phase === 'HUNTER_SHOT' &&
        room.pendingHunter?.hunterId === playerId,
      privateNotices: [...player.privateNotices],
      spectatorRoles:
        !player.isAlive && room.phase !== 'LOBBY' && !hasNecromancerInMatch(room)
          ? Object.fromEntries(
              room.players
                .filter((p): p is PlayerState & { role: RoleId } => Boolean(p.role))
                .map((p) => [p.id, p.role])
            )
          : {},
      necromancerReviveUsed: Boolean(player.necromancerReviveUsed),
      myDraftNumber: room.draftInternal
        ? (() => {
            const idx = room.draftInternal.turnOrderPlayerIds.indexOf(playerId);
            return idx >= 0 ? idx + 1 : null;
          })()
        : null,
      draftPrompt:
        room.phase === 'ROLE_DRAFT' && room.draftInternal
          ? (() => {
              const d = room.draftInternal;
              const myIdx = d.turnOrderPlayerIds.indexOf(playerId);
              const isMyTurn = d.currentIndex === myIdx;
              return {
                draftNumber: myIdx >= 0 ? myIdx + 1 : 0,
                isMyTurn,
                offeredRoles: isMyTurn ? [...d.currentOffered] : [],
                canPickRandom: isMyTurn,
                turnEndsAt: d.turnEndsAt,
              };
            })()
          : null,
    };
  }

  private buildNightPrompt(
    room: RoomStateInternal,
    player: PlayerState
  ): NightPrompt | null {
    if (!NIGHT_PHASES.includes(room.phase) || !player.isAlive || !player.role) {
      return null;
    }

    const ns = this.ensureNightState(room);
    const villagerDisabled = areVillagerPowersDisabled(room);
    const isFoggyNight = room.activeEvent?.id === 'FOGGY_NIGHT';

    if (room.phase === 'NIGHT_CUPID' && player.role === 'CUPID') {
      return {
        active: true,
        role: 'CUPID',
        submitted: ns.cupidSubmitted,
        maxTargets: 2,
        disabledTargetIds: [],
      };
    }

    if (
      room.phase === 'NIGHT_BODYGUARD' &&
      player.role === 'BODYGUARD' &&
      !player.turnedWerewolf &&
      !villagerDisabled
    ) {
      const disabled: string[] = [];
      if (player.lastProtectedId) disabled.push(player.lastProtectedId);
      if (!room.settings.rules.bodyguardCanSelfProtect) disabled.push(player.id);
      return {
        active: true,
        role: 'BODYGUARD',
        submitted: ns.bodyguardSubmitted,
        maxTargets: 1,
        disabledTargetIds: disabled,
      };
    }

    if (
      room.phase === 'NIGHT_SILENCER' &&
      player.role === 'SILENCER' &&
      !player.turnedWerewolf &&
      !villagerDisabled
    ) {
      return {
        active: true,
        role: 'SILENCER',
        submitted: ns.silencerSubmitted,
        maxTargets: 1,
        disabledTargetIds: player.lastSilencedId ? [player.lastSilencedId] : [],
      };
    }

    if (room.phase === 'NIGHT_WEREWOLF' && isWolfPackMember(player)) {
      const maxTargets = this.getWolfMaxTargets(room);
      const wolfVotesObj: Record<string, string[]> = {};
      for (const [k, v] of ns.wolfVotes.entries()) {
        wolfVotesObj[k] = v;
      }
      return {
        active: true,
        role: player.role,
        submitted: ns.wolfVotes.has(player.id),
        maxTargets,
        wolfVotes: wolfVotesObj,
        wolfSeerSubmitted: ns.wolfSeerSubmitted || isFoggyNight,
        disabledTargetIds: room.players
          .filter((p) => isWolfPackMember(p))
          .map((p) => p.id),
      };
    }

    if (
      room.phase === 'NIGHT_ALPHA_WOLF' &&
      player.role === 'ALPHA_WOLF' &&
      player.hasAlphaCurse
    ) {
      return {
        active: true,
        role: 'ALPHA_WOLF',
        submitted: ns.alphaSubmitted,
        alphaTargetId: ns.bittenPlayerIds[0] ?? null,
        bittenPlayerIds: [...ns.bittenPlayerIds],
      };
    }

    if (room.phase === 'NIGHT_WHITE_WOLF' && player.role === 'WHITE_WOLF') {
      return {
        active: true,
        role: 'WHITE_WOLF',
        submitted: ns.whiteWolfSubmitted,
        maxTargets: 1,
        disabledTargetIds: [player.id],
      };
    }

    if (
      room.phase === 'NIGHT_WITCH' &&
      player.role === 'WITCH' &&
      !player.turnedWerewolf &&
      !villagerDisabled
    ) {
      const noFirstNightKillActive =
        room.dayNumber === 1 && room.settings.rules.noFirstNightKill;
      const hasHeal = player.witchPotions.hasHeal && !noFirstNightKillActive;
      return {
        active: true,
        role: 'WITCH',
        submitted: ns.witchSubmitted,
        bittenPlayerId: hasHeal ? (ns.bittenPlayerIds[0] ?? null) : null,
        bittenPlayerIds: hasHeal ? [...ns.bittenPlayerIds] : [],
        canSelfSave:
          !noFirstNightKillActive &&
          (room.dayNumber > 1 || room.settings.rules.witchCanSelfSaveNight1),
        canUseBothPotions: room.settings.rules.witchCanUseBothPotionsSameNight,
        noFirstNightKillActive,
        disabledTargetIds: [],
      };
    }

    if (
      room.phase === 'NIGHT_SERIAL_KILLER' &&
      player.role === 'SERIAL_KILLER' &&
      !player.turnedWerewolf
    ) {
      return {
        active: true,
        role: 'SERIAL_KILLER',
        submitted: ns.serialKillerSubmitted,
        maxTargets: 1,
        disabledTargetIds: [player.id],
      };
    }

    if (
      room.phase === 'NIGHT_ARSONIST' &&
      player.role === 'ARSONIST' &&
      !player.turnedWerewolf
    ) {
      return {
        active: true,
        role: 'ARSONIST',
        submitted: ns.arsonistSubmitted,
        maxTargets: 1,
        disabledTargetIds: [player.id, ...room.dousedPlayerIds],
        dousedPlayerIds: [...room.dousedPlayerIds],
      };
    }

    if (
      room.phase === 'NIGHT_PIPER' &&
      player.role === 'PIPER' &&
      !player.turnedWerewolf
    ) {
      const uncharmed = this.getLivingPlayers(room).filter(
        (p) => p.id !== player.id && !room.charmedPlayerIds.includes(p.id)
      );
      if (uncharmed.length === 0) {
        return null;
      }
      return {
        active: true,
        role: 'PIPER',
        submitted: ns.piperSubmitted,
        maxTargets: Math.min(2, uncharmed.length),
        disabledTargetIds: [player.id, ...room.charmedPlayerIds],
        charmedPlayerIds: [...room.charmedPlayerIds],
      };
    }

    if (
      room.phase === 'NIGHT_MEDIUM' &&
      player.role === 'MEDIUM' &&
      !player.turnedWerewolf &&
      !villagerDisabled &&
      room.players.some((p) => !p.isAlive)
    ) {
      return {
        active: true,
        role: 'MEDIUM',
        submitted: ns.mediumSubmitted,
        maxTargets: 1,
        disabledTargetIds: this.getLivingPlayers(room).map((p) => p.id),
      };
    }

    if (
      room.phase === 'NIGHT_NECROMANCER' &&
      player.role === 'NECROMANCER' &&
      !player.turnedWerewolf &&
      !player.necromancerReviveUsed &&
      !villagerDisabled &&
      room.players.some((p) => !p.isAlive)
    ) {
      return {
        active: true,
        role: 'NECROMANCER',
        submitted: Boolean(ns.necromancerSubmitted),
        maxTargets: 1,
      };
    }

    if (
      room.phase === 'NIGHT_SEER' &&
      isActiveSeer(room, player) &&
      !villagerDisabled &&
      !isFoggyNight
    ) {
      return {
        active: true,
        role: 'SEER',
        submitted: ns.seerSubmitted,
        maxTargets: 1,
        disabledTargetIds: [player.id],
      };
    }

    if (
      room.phase === 'NIGHT_DETECTIVE' &&
      player.role === 'DETECTIVE' &&
      !player.turnedWerewolf &&
      !villagerDisabled &&
      !isFoggyNight &&
      this.getLivingPlayers(room).length >= 3
    ) {
      return {
        active: true,
        role: 'DETECTIVE',
        submitted: ns.detectiveSubmitted,
        maxTargets: 2,
        disabledTargetIds: [player.id],
      };
    }

    return null;
  }

  private scheduleBotActionsForPhase(
    room: RoomStateInternal,
    phase: GamePhase
  ): void {
    const expectedDay = room.dayNumber;
    const bots = room.players.filter((p) => p.isBot);
    const villagerDisabled = areVillagerPowersDisabled(room);
    const isFoggy = room.activeEvent?.id === 'FOGGY_NIGHT';

    for (const bot of bots) {
      let shouldAct = false;
      if (phase === 'HUNTER_SHOT') {
        shouldAct = room.pendingHunter?.hunterId === bot.id;
      } else if (!bot.isAlive) {
        shouldAct = false;
      } else if (phase === 'NIGHT_CUPID' && bot.role === 'CUPID') {
        shouldAct = true;
      } else if (
        phase === 'NIGHT_BODYGUARD' &&
        bot.role === 'BODYGUARD' &&
        !bot.turnedWerewolf &&
        !villagerDisabled
      ) {
        shouldAct = true;
      } else if (
        phase === 'NIGHT_SILENCER' &&
        bot.role === 'SILENCER' &&
        !bot.turnedWerewolf &&
        !villagerDisabled
      ) {
        shouldAct = true;
      } else if (phase === 'NIGHT_WEREWOLF' && isWolfPackMember(bot)) {
        shouldAct = true;
      } else if (
        phase === 'NIGHT_ALPHA_WOLF' &&
        bot.role === 'ALPHA_WOLF' &&
        bot.hasAlphaCurse
      ) {
        shouldAct = true;
      } else if (phase === 'NIGHT_WHITE_WOLF' && bot.role === 'WHITE_WOLF') {
        shouldAct = true;
      } else if (
        phase === 'NIGHT_WITCH' &&
        bot.role === 'WITCH' &&
        !bot.turnedWerewolf &&
        !villagerDisabled
      ) {
        shouldAct = true;
      } else if (
        phase === 'NIGHT_SERIAL_KILLER' &&
        bot.role === 'SERIAL_KILLER' &&
        !bot.turnedWerewolf
      ) {
        shouldAct = true;
      } else if (
        phase === 'NIGHT_ARSONIST' &&
        bot.role === 'ARSONIST' &&
        !bot.turnedWerewolf
      ) {
        shouldAct = true;
      } else if (
        phase === 'NIGHT_PIPER' &&
        bot.role === 'PIPER' &&
        !bot.turnedWerewolf
      ) {
        const uncharmed = this.getLivingPlayers(room).filter(
          (p) => p.id !== bot.id && !room.charmedPlayerIds.includes(p.id)
        );
        shouldAct = uncharmed.length > 0;
      } else if (
        phase === 'NIGHT_MEDIUM' &&
        bot.role === 'MEDIUM' &&
        !bot.turnedWerewolf &&
        !villagerDisabled &&
        room.players.some((p) => !p.isAlive)
      ) {
        shouldAct = true;
      } else if (
        phase === 'NIGHT_NECROMANCER' &&
        bot.role === 'NECROMANCER' &&
        !bot.turnedWerewolf &&
        !bot.necromancerReviveUsed &&
        !villagerDisabled &&
        room.players.some((p) => !p.isAlive)
      ) {
        shouldAct = true;
      } else if (
        phase === 'NIGHT_SEER' &&
        isActiveSeer(room, bot) &&
        !villagerDisabled &&
        !isFoggy
      ) {
        shouldAct = true;
      } else if (
        phase === 'NIGHT_DETECTIVE' &&
        bot.role === 'DETECTIVE' &&
        !bot.turnedWerewolf &&
        !villagerDisabled &&
        !isFoggy &&
        this.getLivingPlayers(room).length >= 3
      ) {
        shouldAct = true;
      } else if (phase === 'DAY_VOTING') {
        shouldAct = true;
      }

      if (!shouldAct) continue;

      if (this.syncSimulationMode) {
        let entry = this.simPendingBots.get(room.roomCode);
        if (!entry || entry.phase !== phase || entry.day !== expectedDay) {
          entry = { phase, day: expectedDay, bots: [] };
          this.simPendingBots.set(room.roomCode, entry);
        }
        // In NIGHT_WEREWOLF, put WOLF_SEER at the front so pack benefits from inspection
        if (phase === 'NIGHT_WEREWOLF' && bot.role === 'WOLF_SEER') {
          entry.bots.unshift(bot);
        } else {
          entry.bots.push(bot);
        }
        continue;
      }

      const speed = this.getSpeedMultiplier(room);
      const baseDelayMs = this.fastTestMode
        ? bot.role === 'WOLF_SEER' && phase === 'NIGHT_WEREWOLF'
          ? 20
          : 40
        : bot.role === 'WOLF_SEER' && phase === 'NIGHT_WEREWOLF'
          ? randomInt(500, 900)
          : randomInt(900, 2200);
      const delayMs = speed > 1 ? Math.max(20, Math.round(baseDelayMs / speed)) : baseDelayMs;
      const timerId = setTimeout(() => {
        const timerIdx = room.botTimers.indexOf(timerId);
        if (timerIdx !== -1) {
          room.botTimers.splice(timerIdx, 1);
        }
        if (room.phase !== phase || room.dayNumber !== expectedDay) return;
        try {
          this.executeBotAction(room, bot, phase);
        } catch {
          // Ignore stale bot actions
        }
      }, delayMs);
      room.botTimers.push(timerId);
    }
  }

  private executeBotAction(
    room: RoomStateInternal,
    bot: PlayerState,
    phase: GamePhase
  ): void {
    const living = this.getLivingPlayers(room);
    const ns = this.ensureNightState(room);
    const emitChat = (
      r: RoomStateInternal,
      ch: 'PUBLIC' | 'WEREWOLF',
      sender: PlayerState,
      text: string,
    ) => this.emitBotChat(r, ch, sender, text);

    if (phase === 'NIGHT_CUPID' && living.length >= 2) {
      const pair = this.botAI.chooseCupidTargets(room, bot);
      if (pair) {
        this.handleCupidLink(room, bot.id, pair);
      }
      return;
    }

    if (phase === 'NIGHT_BODYGUARD') {
      const targetId = this.botAI.chooseBodyguardTarget(room, bot);
      if (targetId) {
        this.handleBodyguardProtect(room, bot.id, targetId);
      }
      return;
    }

    if (phase === 'NIGHT_SILENCER') {
      const targetId = this.botAI.chooseSilencerTarget(room, bot);
      if (targetId) {
        this.handleSilencerMute(room, bot.id, targetId);
      }
      return;
    }

    if (phase === 'NIGHT_WEREWOLF') {
      if (
        bot.role === 'WOLF_SEER' &&
        !ns.wolfSeerSubmitted &&
        room.activeEvent?.id !== 'FOGGY_NIGHT'
      ) {
        const inspectTargetId = this.botAI.chooseWolfSeerInspectTarget(room, bot);
        if (inspectTargetId) {
          this.handleWolfSeerInspect(room, bot.id, inspectTargetId);
          const latest = bot.wolfSeerHistory[bot.wolfSeerHistory.length - 1];
          if (latest) {
            this.botAI.onWolfSeerResultRecorded(
              room,
              bot,
              latest.targetId,
              latest.role,
              emitChat,
            );
          }
        }
      }
      const maxTargets = this.getWolfMaxTargets(room);
      const picked = this.botAI.chooseWolfTargets(room, bot, maxTargets, emitChat);
      if (picked.length > 0 && room.phase === 'NIGHT_WEREWOLF') {
        this.handleWerewolfVote(room, bot.id, picked);
      }
      return;
    }

    if (phase === 'NIGHT_ALPHA_WOLF') {
      const decision = this.botAI.chooseAlphaCurseDecision(
        room,
        bot,
        ns.bittenPlayerIds,
      );
      this.handleAlphaWolfCurse(
        room,
        bot.id,
        decision.curse,
        decision.targetId,
      );
      return;
    }

    if (phase === 'NIGHT_WHITE_WOLF') {
      const targetId = this.botAI.chooseWhiteWolfTarget(room, bot);
      this.handleWhiteWolfBite(room, bot.id, targetId);
      return;
    }

    if (phase === 'NIGHT_WITCH') {
      // Zero-cheating invariant: Bot Witch ONLY sees bittenPlayerIds while heal potion is still available
      // (strictly matching what buildNightPrompt reveals to human Witch players!)
      const visibleBittenIds = bot.witchPotions.hasHeal ? ns.bittenPlayerIds : [];
      const decision = this.botAI.chooseWitchAction(
        room,
        bot,
        visibleBittenIds,
      );
      this.handleWitchAction(room, bot.id, decision);
      return;
    }

    if (phase === 'NIGHT_SERIAL_KILLER') {
      const targetId = this.botAI.chooseSerialKillerTarget(room, bot);
      if (targetId) {
        this.handleSerialKillerKill(room, bot.id, targetId);
      }
      return;
    }

    if (phase === 'NIGHT_ARSONIST') {
      const decision = this.botAI.chooseArsonistAction(room, bot);
      if (decision) {
        this.handleArsonistAction(room, bot.id, decision);
      }
      return;
    }

    if (phase === 'NIGHT_PIPER') {
      const picked = this.botAI.choosePiperTargets(room, bot, 2);
      if (picked.length > 0) {
        this.handlePiperCharm(room, bot.id, picked);
      }
      return;
    }

    if (phase === 'NIGHT_MEDIUM') {
      const targetId = this.botAI.chooseMediumTarget(room, bot);
      if (targetId) {
        this.handleMediumInspect(room, bot.id, targetId);
      }
      return;
    }

    if (phase === 'NIGHT_NECROMANCER') {
      const deadPlayers = room.players.filter((p) => !p.isAlive);
      const target = deadPlayers.length > 0 ? deadPlayers[randomInt(0, deadPlayers.length)] : null;
      this.handleNecromancerAction(room, bot.id, target ? target.id : null);
      return;
    }

    if (phase === 'NIGHT_SEER') {
      const targetId = this.botAI.chooseSeerTarget(room, bot);
      if (targetId) {
        this.handleSeerInspect(room, bot.id, targetId);
      }
      return;
    }

    if (phase === 'NIGHT_DETECTIVE') {
      const pair = this.botAI.chooseDetectiveTargets(room, bot);
      if (pair) {
        this.handleDetectiveInspect(room, bot.id, pair);
      }
      return;
    }

    if (phase === 'HUNTER_SHOT') {
      const targetId = this.botAI.chooseHunterShotTarget(room, bot);
      this.handleHunterShot(room, bot.id, targetId);
      return;
    }

    if (phase === 'DAY_VOTING') {
      if (this.botAI.shouldMayorReveal(room, bot)) {
        this.handleMayorReveal(room, bot.id);
      }
      const voteTarget = this.botAI.chooseDayVote(room, bot);
      this.handleDayVote(room, bot.id, voteTarget);
    }
  }

  // =========================================================================
  // GOD-MODE DEBUG & TROLL ENGINE HOOKS (Server-Auth Protected)
  // =========================================================================

  private requireDebugRoom(roomCode: string): RoomStateInternal {
    const normalized = roomCode.trim().toUpperCase();
    const room = this.roomManager?.getRoom(normalized);
    if (!room) {
      throw new Error(`Không tìm thấy phòng ${normalized}.`);
    }
    return room;
  }

  debugSetSpeed(roomCode: string, multiplier: number): { ok: true; speedMultiplier: number } {
    const room = this.requireDebugRoom(roomCode);
    const clamped = Math.max(1, Math.min(10, Math.round(multiplier)));
    const prev = this.getSpeedMultiplier(room);
    room.debugSpeedMultiplier = clamped;

    // Rescale currently running phase timer proportionally
    const cb = this.phaseCallbacks.get(room.roomCode);
    if (room.timer && cb && room.phaseEndsAt) {
      const remainingMs = Math.max(250, room.phaseEndsAt - Date.now());
      const rescaledMs = Math.max(250, Math.round((remainingMs * prev) / clamped));
      room.phaseEndsAt = Date.now() + rescaledMs;
      clearTimeout(room.timer);
      const expectedPhase = room.phase;
      const expectedDay = room.dayNumber;
      room.timer = setTimeout(() => {
        room.timer = null;
        this.phaseCallbacks.delete(room.roomCode);
        if (room.phase !== expectedPhase || room.dayNumber !== expectedDay) return;
        cb();
      }, rescaledMs);
    }

    this.broadcastState(room);
    return { ok: true, speedMultiplier: clamped };
  }

  debugSkipPhase(roomCode: string): { ok: true; phase: GamePhase } {
    const room = this.requireDebugRoom(roomCode);
    if (room.phase === 'LOBBY' || room.phase === 'GAME_OVER') {
      throw new Error('Chỉ có thể nhảy phase khi trận đấu đang diễn ra.');
    }
    const cb = this.phaseCallbacks.get(room.roomCode);
    this.clearRoomTimers(room);
    if (cb) {
      cb();
    } else if (room.phase === 'DAY_DISCUSSION') {
      this.advanceFromDayDiscussion(room);
    } else if (room.phase === 'DAY_VOTING') {
      this.resolveVoting(room);
    } else {
      this.startDayDiscussion(room);
    }
    return { ok: true, phase: room.phase };
  }

  debugRevivePlayer(
    roomCode: string,
    targetPlayerId: string,
    effectChoice: 'random' | ReviveEffectKind = 'random',
    silentChat = false
  ): { ok: true; effect: ReviveEffectKind; targetName: string } {
    const room = this.requireDebugRoom(roomCode);
    const player = room.players.find((p) => p.id === targetPlayerId);
    if (!player) {
      throw new Error('Không tìm thấy người chơi để hồi sinh.');
    }

    player.isAlive = true;
    if (player.role === 'ELDER' && player.elderLives <= 0) {
      player.elderLives = 2;
    }

    const allEffects: ReviveEffectKind[] = [
      'monster_reborn',
      'totem_of_undying',
      'subaru_rbd',
      'uno_reverse',
    ];
    const effect: ReviveEffectKind =
      effectChoice === 'random'
        ? allEffects[randomInt(0, allEffects.length)]
        : allEffects.includes(effectChoice)
          ? effectChoice
          : allEffects[randomInt(0, allEffects.length)];

    const payload: ReviveEffectPayload = {
      id: randomUUID(),
      roomCode: room.roomCode,
      targetPlayerId: player.id,
      targetName: player.name,
      effect,
      timestamp: Date.now(),
    };
    this.onReviveEffect(room, payload);

    if (!silentChat) {
      const flavorMap: Record<ReviveEffectKind, string> = {
        monster_reborn: `🃏 [MONSTER REBORN] "${player.name}" vừa kích hoạt lá bài hồi sinh từ cõi chết!`,
        totem_of_undying: `🗿 [TOTEM OF UNDYING] "${player.name}" nổ Totem vàng bất tử trở về từ cõi chết!`,
        subaru_rbd: `👁️ [RETURN BY DEATH] Thời gian đảo ngược — "${player.name}" hồi sinh từ cõi chết!`,
        uno_reverse: `🔄 [UNO REVERSE] "${player.name}" quăng thẻ đảo ngược cái chết và sống lại!`,
      };
      this.emitSystem(room, flavorMap[effect]);
    }

    this.broadcastState(room);
    return { ok: true, effect, targetName: player.name };
  }

  debugKillPlayer(
    roomCode: string,
    targetPlayerId: string,
    triggerHooks = false
  ): { ok: true; targetName: string } {
    const room = this.requireDebugRoom(roomCode);
    const player = room.players.find((p) => p.id === targetPlayerId);
    if (!player) {
      throw new Error('Không tìm thấy người chơi.');
    }
    if (!player.isAlive) {
      return { ok: true, targetName: player.name };
    }

    if (triggerHooks && room.phase !== 'LOBBY' && room.phase !== 'GAME_OVER') {
      const q = this.getDeathQueue(room);
      q.enqueue({ playerId: player.id, cause: 'WOLF_BITE' });
      this.drainDeathQueue(room, 'MORNING');
    } else {
      player.isAlive = false;
      this.broadcastState(room);
    }
    return { ok: true, targetName: player.name };
  }

  debugSetPlayerRole(
    roomCode: string,
    targetPlayerId: string,
    role: RoleId,
    opts?: {
      turnedWerewolf?: boolean;
      refillWitchPotions?: boolean;
      elderLives?: number;
    }
  ): { ok: true; role: RoleId } {
    const room = this.requireDebugRoom(roomCode);
    if (!ALL_ROLE_IDS.includes(role)) {
      throw new Error('Vai trò không hợp lệ.');
    }
    const player = room.players.find((p) => p.id === targetPlayerId);
    if (!player) {
      throw new Error('Không tìm thấy người chơi.');
    }

    if (room.phase === 'LOBBY') {
      if (!room.debugPinnedRoles) {
        room.debugPinnedRoles = new Map();
      }
      room.debugPinnedRoles.set(player.id, role);
    } else {
      player.role = role;
      if (typeof opts?.turnedWerewolf === 'boolean') {
        player.turnedWerewolf = opts.turnedWerewolf;
      }
      if (opts?.refillWitchPotions || role === 'WITCH') {
        player.witchPotions = { hasHeal: true, hasPoison: true };
      }
      if (typeof opts?.elderLives === 'number') {
        player.elderLives = Math.max(0, Math.min(2, opts.elderLives));
      } else if (role === 'ELDER' && player.elderLives <= 0) {
        player.elderLives = 2;
      }
      if (role === 'ALPHA_WOLF') {
        player.hasAlphaCurse = true;
      }
      if (role === 'EXECUTIONER' && !room.executionerTargetId) {
        const loverId =
          room.lovers && room.lovers.includes(player.id)
            ? room.lovers[0] === player.id
              ? room.lovers[1]
              : room.lovers[0]
            : null;
        const pool = room.players.filter(
          (p) =>
            p.isAlive &&
            p.id !== player.id &&
            p.id !== loverId &&
            p.role !== null &&
            ROLE_REGISTRY[p.role].faction === 'VILLAGER',
        );
        if (pool.length > 0) {
          const picked = pool[randomInt(0, pool.length)];
          room.executionerTargetId = picked.id;
          player.privateNotices.push(
            `Hợp đồng Đao Phủ: Mục tiêu của bạn là ${picked.name}!`,
          );
        }
      }
      this.broadcastState(room);
    }
    return { ok: true, role };
  }

  debugSetLovers(
    roomCode: string,
    playerIdA: string | null,
    playerIdB: string | null
  ): { ok: true; lovers: [string, string] | null } {
    const room = this.requireDebugRoom(roomCode);
    if (!playerIdA || !playerIdB || playerIdA === playerIdB) {
      room.lovers = null;
    } else {
      const a = room.players.find((p) => p.id === playerIdA);
      const b = room.players.find((p) => p.id === playerIdB);
      if (!a || !b) {
        throw new Error('Không tìm thấy cặp người chơi để ghép đôi.');
      }
      room.lovers = [a.id, b.id];
    }
    this.broadcastState(room);
    return { ok: true, lovers: room.lovers };
  }

  debugToggleSilence(
    roomCode: string,
    targetPlayerId: string
  ): { ok: true; silencedPlayerId: string | null } {
    const room = this.requireDebugRoom(roomCode);
    const player = room.players.find((p) => p.id === targetPlayerId);
    if (!player) {
      throw new Error('Không tìm thấy người chơi.');
    }
    room.silencedPlayerId =
      room.silencedPlayerId === player.id ? null : player.id;
    this.broadcastState(room);
    return { ok: true, silencedPlayerId: room.silencedPlayerId };
  }

  debugForceWin(roomCode: string, faction: WinnerFaction): { ok: true } {
    const room = this.requireDebugRoom(roomCode);
    if (faction === 'DRAW') {
      this.endGame(room, {
        faction: 'DRAW',
        reason: 'Trận đấu kết thúc với kết quả HÒA (Debug Force Win)!',
        winnerIds: [],
      });
      return { ok: true };
    }
    const labels: Record<Faction, string> = {
      VILLAGER: 'Dân Làng',
      WEREWOLF: 'Ma Sói',
      LOVERS: 'Cặp Đôi',
      NEUTRAL: 'Phe Trung Lập',
    };
    const label = labels[faction] ?? faction;
    this.endGame(room, {
      faction,
      reason: `Phe ${label} giành chiến thắng (Debug Force Win)!`,
    });
    return { ok: true };
  }

  debugBroadcastTrollMessage(roomCode: string, text: string): { ok: true } {
    const room = this.requireDebugRoom(roomCode);
    const clean = text.trim().slice(0, 240);
    if (!clean) {
      throw new Error('Nội dung thông báo không được trống.');
    }
    this.emitSystem(room, clean);
    return { ok: true };
  }

  debugGetRoomSnapshot(roomCode: string): Record<string, unknown> {
    const room = this.requireDebugRoom(roomCode);
    return {
      roomCode: room.roomCode,
      roomName: room.roomName,
      phase: room.phase,
      dayNumber: room.dayNumber,
      phaseDurationSec: room.phaseDurationSec,
      phaseEndsAt: room.phaseEndsAt,
      speedMultiplier: this.getSpeedMultiplier(room),
      activeEvent: room.activeEvent,
      forcedEvent: room.forcedEvent,
      lovers: room.lovers,
      silencedPlayerId: room.silencedPlayerId,
      revealedMayorId: room.revealedMayorId,
      dousedPlayerIds: room.dousedPlayerIds,
      charmedPlayerIds: room.charmedPlayerIds,
      skipDiscussionVotes: Array.from(room.skipDiscussionVotes),
      dayVotes: Object.fromEntries(room.dayVotes.entries()),
      nightState: room.nightState
        ? {
            bittenPlayerIds: room.nightState.bittenPlayerIds,
            bodyguardTargetId: room.nightState.bodyguardTargetId,
            silencerTargetId: room.nightState.silencerTargetId,
            witchSavedTargetId: room.nightState.witchSavedTargetId,
            witchPoisonTargetId: room.nightState.witchPoisonTargetId,
            serialKillerTargetId: room.nightState.serialKillerTargetId,
          }
        : null,
      players: room.players.map((p) => ({
        id: p.id,
        name: p.name,
        seatIndex: p.seatIndex,
        isHost: p.isHost,
        isBot: p.isBot,
        isConnected: p.isConnected,
        isAlive: p.isAlive,
        role: p.role,
        pinnedRole: room.debugPinnedRoles?.get(p.id) ?? null,
        turnedWerewolf: p.turnedWerewolf,
        elderLives: p.elderLives,
        hasAlphaCurse: p.hasAlphaCurse,
        isMayorRevealed: room.revealedMayorId === p.id,
        witchPotions: p.witchPotions,
        characterSkin: p.appearance.characterSkin,
        auraEmote: p.appearance.auraEmote,
      })),
    };
  }
}
