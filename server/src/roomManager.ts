import crypto from 'node:crypto';
import type {
  AccessoryStyle,
  AuraEmoteId,
  AuraPoseId,
  AutoStyle,
  CharacterFormIndex,
  CharacterModelId,
  CharacterSkinId,
  EventFrequency,
  HatStyle,
  PlayerAppearance,
  PlayerState,
  PresetId,
  PublicPlayer,
  PublicRoomState,
  PublicRoomSummary,
  RoleId,
  RolePinState,
  RoomSettings,
  RoomStateInternal,
  RuleModifiers,
  SetupMode,
  TieVoteBehavior,
  WolfStyleId,
} from './types.js';
import {
  ACCESSORY_STYLES,
  ALL_ROLE_IDS,
  AURA_EMOTES,
  AURA_POSES,
  BOT_NAMES,
  CHARACTER_MODELS,
  CHARACTER_SKINS,
  DEFAULT_RULE_MODIFIERS,
  DEFAULT_SETTINGS,
  EMOTE_CHARACTER_BINDINGS,
  FORM_TOGGLE_EMOTE_TO_SKIN,
  HAT_COLORS,
  HAT_STYLES,
  MAX_PLAYERS,
  MIN_PLAYERS,
  SHIRT_COLORS,
  SKIN_COLORS,
  WOLF_STYLES,
  createDefaultRolePins,
  createEmptyRoleCounts,
  isDualFormSkin,
} from './constants.js';
import { ROLE_REGISTRY, areVillagerPowersDisabled, getPlayerVoteWeight, hasNecromancerInMatch } from './roles.js';
import {
  balanceRoles,
  evaluateSetup,
  getPresetConfig,
  importSetupConfig,
} from './balancer.js';

const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ROOM_CODE_LENGTH = 5;
const MAX_ROOMS = 500;
const STALE_ROOM_GC_INTERVAL_MS = 5 * 60 * 1000;
const STALE_ROOM_IDLE_TTL_MS = 2 * 60 * 60 * 1000;

const ALLOWED_APPEARANCE_KEYS: ReadonlyArray<keyof PlayerAppearance> = [
  'shirtColor',
  'hatStyle',
  'hatColor',
  'characterModel',
  'wolfStyle',
  'skinColor',
  'accessory',
  'characterSkin',
  'characterForm',
  'auraPose',
  'auraEmote',
];

function timingSafeStringEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

export interface CreateRoomParams {
  socketId: string;
  playerName: string;
  appearance?: Partial<PlayerAppearance>;
  isPublic?: boolean;
  roomName?: string;
}

export interface JoinRoomParams {
  roomCode: string;
  socketId: string;
  playerName: string;
  appearance?: Partial<PlayerAppearance>;
}

export interface RejoinRoomParams {
  roomCode: string;
  playerId: string;
  sessionToken: string;
  socketId: string;
}

export interface RemovePlayerResult {
  room: RoomStateInternal | null;
  player: PlayerState | null;
  roomCode: string | null;
  roomDeleted: boolean;
  newHostId: string | null;
}

export class RoomManager {
  public rooms = new Map<string, RoomStateInternal>();
  public socketToRoom = new Map<string, string>();
  private gcTimer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    this.gcTimer = setInterval(() => {
      this.sweepStaleRooms();
    }, STALE_ROOM_GC_INTERVAL_MS);
    this.gcTimer.unref?.();
  }

  public dispose(): void {
    if (this.gcTimer) {
      clearInterval(this.gcTimer);
      this.gcTimer = null;
    }
  }

  public touchRoom(room: RoomStateInternal): void {
    room.lastActivityAt = Date.now();
  }

  public sweepStaleRooms(
    now = Date.now(),
    idleTtlMs = STALE_ROOM_IDLE_TTL_MS,
  ): string[] {
    const deleted: string[] = [];
    for (const [code, room] of this.rooms.entries()) {
      if (room.phase !== 'LOBBY' && room.phase !== 'GAME_OVER') {
        continue;
      }
      const lastActive = room.lastActivityAt ?? room.createdAt;
      if (now - lastActive < idleTtlMs) {
        continue;
      }
      if (room.timer) {
        clearTimeout(room.timer);
        room.timer = null;
      }
      for (const t of room.botTimers) {
        clearTimeout(t);
      }
      room.botTimers = [];
      room.voicePeerIds.clear();
      for (const p of room.players) {
        if (p.socketId) {
          this.socketToRoom.delete(p.socketId);
        }
      }
      this.rooms.delete(code);
      deleted.push(code);
    }
    return deleted;
  }

  public generateRoomCode(): string {
    let code = '';
    do {
      code = '';
      for (let i = 0; i < ROOM_CODE_LENGTH; i += 1) {
        const index = crypto.randomInt(ROOM_CODE_ALPHABET.length);
        code += ROOM_CODE_ALPHABET[index];
      }
    } while (this.rooms.has(code));

    return code;
  }

  public sanitizeAppearance(appearance?: Partial<PlayerAppearance>): PlayerAppearance {
    const shirtColors = SHIRT_COLORS as readonly string[];
    const hatStyles = HAT_STYLES as readonly string[];
    const hatColors = HAT_COLORS as readonly string[];
    const characterModels = CHARACTER_MODELS as readonly string[];
    const wolfStyles = WOLF_STYLES as readonly string[];
    const skinColors = SKIN_COLORS as readonly string[];
    const accessoryStyles = ACCESSORY_STYLES as readonly string[];
    const characterSkins = CHARACTER_SKINS as readonly string[];
    const auraPoses = AURA_POSES as readonly string[];
    const auraEmotes = AURA_EMOTES as readonly string[];

    const shirtColor =
      typeof appearance?.shirtColor === 'string' && shirtColors.includes(appearance.shirtColor)
        ? appearance.shirtColor
        : SHIRT_COLORS[crypto.randomInt(SHIRT_COLORS.length)];

    const hatStyle =
      typeof appearance?.hatStyle === 'string' && hatStyles.includes(appearance.hatStyle)
        ? (appearance.hatStyle as HatStyle)
        : HAT_STYLES[crypto.randomInt(HAT_STYLES.length)];

    const hatColor =
      typeof appearance?.hatColor === 'string' && hatColors.includes(appearance.hatColor)
        ? appearance.hatColor
        : HAT_COLORS[crypto.randomInt(HAT_COLORS.length)];

    const characterModel =
      typeof appearance?.characterModel === 'string' &&
      characterModels.includes(appearance.characterModel)
        ? (appearance.characterModel as CharacterModelId)
        : CHARACTER_MODELS[crypto.randomInt(CHARACTER_MODELS.length)];

    const wolfStyle =
      typeof appearance?.wolfStyle === 'string' && wolfStyles.includes(appearance.wolfStyle)
        ? (appearance.wolfStyle as WolfStyleId)
        : WOLF_STYLES[crypto.randomInt(WOLF_STYLES.length)];

    const skinColor =
      typeof appearance?.skinColor === 'string' && skinColors.includes(appearance.skinColor)
        ? appearance.skinColor
        : SKIN_COLORS[crypto.randomInt(SKIN_COLORS.length)];

    const accessory =
      typeof appearance?.accessory === 'string' && accessoryStyles.includes(appearance.accessory)
        ? (appearance.accessory as AccessoryStyle)
        : ACCESSORY_STYLES[crypto.randomInt(ACCESSORY_STYLES.length)];

    const characterSkin: CharacterSkinId =
      typeof appearance?.characterSkin === 'string' &&
      characterSkins.includes(appearance.characterSkin)
        ? (appearance.characterSkin as CharacterSkinId)
        : 'none';

    const auraPose: AuraPoseId =
      typeof appearance?.auraPose === 'string' && auraPoses.includes(appearance.auraPose)
        ? (appearance.auraPose as AuraPoseId)
        : 'none';

    let auraEmote: AuraEmoteId =
      typeof appearance?.auraEmote === 'string' && auraEmotes.includes(appearance.auraEmote)
        ? (appearance.auraEmote as AuraEmoteId)
        : 'none';

    const boundSkin = EMOTE_CHARACTER_BINDINGS[auraEmote];
    if (boundSkin && boundSkin !== characterSkin) {
      auraEmote = 'none';
    }

    const sanitized: PlayerAppearance = {
      shirtColor,
      hatStyle,
      hatColor,
      characterModel,
      wolfStyle,
      skinColor,
      accessory,
      characterSkin,
      auraPose,
      auraEmote,
    };

    if (isDualFormSkin(characterSkin)) {
      sanitized.characterForm = appearance?.characterForm === 1 ? 1 : 0;
    }

    return sanitized;
  }

  public rebalanceIfAuto(room: RoomStateInternal, avoidPrevious = false): void {
    if (
      room.phase !== 'LOBBY' ||
      (room.settings.setupMode !== 'AUTO' && room.settings.setupMode !== 'FATE_DRAFT')
    ) {
      return;
    }

    const targetCount = Math.max(MIN_PLAYERS, Math.min(MAX_PLAYERS, room.players.length));
    const result = balanceRoles({
      playerCount: targetCount,
      mode: 'AUTO',
      style: room.settings.autoStyle,
      previousSignature: avoidPrevious ? room.lastDeckSignature : null,
      winStreak: room.settings.autoStreakBalance ? (room.winStreak ?? null) : null,
    });

    room.settings.roleCounts = {
      ...createEmptyRoleCounts(),
      ...result.roleCounts,
    };
    room.lastDeckSignature = result.signature;
  }

  public createRoom({
    socketId,
    playerName,
    appearance,
    isPublic = false,
    roomName,
  }: CreateRoomParams): { room: RoomStateInternal; player: PlayerState } {
    if (this.rooms.size >= MAX_ROOMS && !this.socketToRoom.has(socketId)) {
      throw new Error('Máy chủ đã đạt giới hạn số lượng phòng tối đa.');
    }

    if (this.socketToRoom.has(socketId)) {
      this.removePlayer(socketId);
    }

    const now = Date.now();
    const roomCode = this.generateRoomCode();
    const sanitizedPlayerName = this.sanitizePlayerName(playerName, 'Chủ phòng');
    const player = this.createPlayerState({
      socketId,
      name: sanitizedPlayerName,
      isHost: true,
      isBot: false,
      seatIndex: 0,
      appearance,
    });

    const room: RoomStateInternal = {
      roomCode,
      roomName: this.sanitizeRoomName(roomName, sanitizedPlayerName),
      isPublic: isPublic === true,
      createdAt: now,
      lastActivityAt: now,
      hostId: player.id,
      phase: 'LOBBY',
      dayNumber: 0,
      phaseEndsAt: null,
      phaseDurationSec: 0,
      players: [player],
      settings: this.cloneDefaultSettings(),
      lovers: null,
      silencedPlayerId: null,
      wolfDoubleBiteNight: null,
      villagerPowersDisabledFromNight: null,
      tannerWinnerId: null,
      executionerTargetId: null,
      executionerWinnerId: null,
      apprenticeSeerPromoted: false,
      revealedMayorId: null,
      dousedPlayerIds: [],
      charmedPlayerIds: [],
      activeEvent: null,
      forcedEvent: null,
      pendingHunter: null,
      activeHunterShotEffect: null,
      morningAnnouncement: null,
      voteResult: null,
      skipDiscussionVotes: new Set(),
      dayVotes: new Map(),
      nightState: null,
      winner: null,
      chatHistory: [],
      lastDeckSignature: null,
      voicePeerIds: new Set(),
      timer: null,
      botTimers: [],
    };

    this.rebalanceIfAuto(room);

    this.rooms.set(roomCode, room);
    this.socketToRoom.set(socketId, roomCode);

    return { room, player };
  }

  public assertCanJoinRoom(roomCode: string, socketId: string): RoomStateInternal {
    const normalizedCode = roomCode.trim().toUpperCase();
    const room = this.rooms.get(normalizedCode);

    if (!room) {
      throw new Error('Không tìm thấy phòng với mã này.');
    }

    if (room.phase !== 'LOBBY') {
      throw new Error('Phòng đã bắt đầu trò chơi.');
    }

    const existingInRoom = room.players.find((p) => p.socketId === socketId);
    if (!existingInRoom && room.players.length >= MAX_PLAYERS) {
      throw new Error(`Phòng đã đầy (tối đa ${MAX_PLAYERS} người chơi).`);
    }

    return room;
  }

  public joinRoom({
    roomCode,
    socketId,
    playerName,
    appearance,
  }: JoinRoomParams): { room: RoomStateInternal; player: PlayerState } {
    const room = this.assertCanJoinRoom(roomCode, socketId);

    const existingInRoom = room.players.find((p) => p.socketId === socketId);
    if (existingInRoom) {
      this.touchRoom(room);
      return { room, player: existingInRoom };
    }

    if (this.socketToRoom.has(socketId)) {
      this.removePlayer(socketId);
    }

    const baseName = this.sanitizePlayerName(playerName, 'Người chơi');
    const uniqueName = this.deduplicateName(room, baseName);

    const player = this.createPlayerState({
      socketId,
      name: uniqueName,
      isHost: false,
      isBot: false,
      seatIndex: room.players.length,
      appearance,
    });

    room.players.push(player);
    this.socketToRoom.set(socketId, room.roomCode);

    this.rebalanceIfAuto(room);
    this.touchRoom(room);

    return { room, player };
  }

  public rejoinRoom({
    roomCode,
    playerId,
    sessionToken,
    socketId,
  }: RejoinRoomParams): {
    room: RoomStateInternal;
    player: PlayerState;
    prevRoomResult: RemovePlayerResult | null;
    prevSocketId: string | null;
  } {
    const normalizedCode = roomCode.trim().toUpperCase();
    const room = this.rooms.get(normalizedCode);

    if (!room) {
      throw new Error('Phòng không tồn tại hoặc đã đóng.');
    }

    const player = room.players.find((p) => p.id === playerId && !p.isBot);
    if (
      !player ||
      !sessionToken ||
      !timingSafeStringEqual(player.sessionToken, sessionToken)
    ) {
      throw new Error('Phiên kết nối lại không hợp lệ.');
    }

    let prevRoomResult: RemovePlayerResult | null = null;
    const prevRoomCode = this.socketToRoom.get(socketId);
    if (prevRoomCode && prevRoomCode !== room.roomCode) {
      prevRoomResult = this.removePlayer(socketId);
    }

    const prevSocketId =
      player.socketId && player.socketId !== socketId ? player.socketId : null;
    if (prevSocketId) {
      this.socketToRoom.delete(prevSocketId);
    }

    player.socketId = socketId;
    player.isConnected = true;
    this.socketToRoom.set(socketId, room.roomCode);
    this.touchRoom(room);

    return { room, player, prevRoomResult, prevSocketId };
  }

  public removePlayer(socketId: string): RemovePlayerResult {
    const roomCode = this.socketToRoom.get(socketId) ?? null;
    this.socketToRoom.delete(socketId);

    if (!roomCode) {
      return { room: null, player: null, roomCode: null, roomDeleted: false, newHostId: null };
    }

    const room = this.rooms.get(roomCode);
    if (!room) {
      return { room: null, player: null, roomCode, roomDeleted: false, newHostId: null };
    }

    const playerIndex = room.players.findIndex((p) => p.socketId === socketId);
    if (playerIndex === -1) {
      return { room, player: null, roomCode: room.roomCode, roomDeleted: false, newHostId: null };
    }

    const player = room.players[playerIndex];
    room.voicePeerIds.delete(player.id);

    if (room.phase === 'LOBBY') {
      room.players.splice(playerIndex, 1);
      this.reindexSeats(room);
    } else {
      player.isConnected = false;
      player.socketId = null;
    }

    const connectedHumans = room.players.filter((p) => !p.isBot && p.isConnected);
    if (connectedHumans.length === 0) {
      if (room.timer) {
        clearTimeout(room.timer);
        room.timer = null;
      }
      for (const t of room.botTimers) {
        clearTimeout(t);
      }
      room.botTimers = [];
      room.voicePeerIds.clear();
      for (const p of room.players) {
        if (p.socketId) {
          this.socketToRoom.delete(p.socketId);
        }
      }
      this.rooms.delete(room.roomCode);
      return { room: null, player, roomCode: room.roomCode, roomDeleted: true, newHostId: null };
    }

    let newHostId: string | null = null;
    if (room.hostId === player.id) {
      for (const p of room.players) {
        p.isHost = false;
      }
      const nextHost = connectedHumans[0];
      nextHost.isHost = true;
      room.hostId = nextHost.id;
      newHostId = nextHost.id;
    }

    if (room.phase === 'LOBBY') {
      this.rebalanceIfAuto(room);
    }

    return { room, player, roomCode: room.roomCode, roomDeleted: false, newHostId };
  }

  public updateAppearance(
    roomCode: string,
    playerId: string,
    appearance: Partial<PlayerAppearance>,
  ): RoomStateInternal {
    const room = this.requireRoom(roomCode);
    const player = room.players.find((p) => p.id === playerId);

    if (!player) {
      throw new Error('Không tìm thấy người chơi trong phòng.');
    }

    const prevSkin = player.appearance.characterSkin ?? 'none';
    const merged: Partial<PlayerAppearance> = { ...player.appearance };
    if (appearance && typeof appearance === 'object') {
      const source = appearance as Record<string, unknown>;
      for (const key of ALLOWED_APPEARANCE_KEYS) {
        if (
          Object.prototype.hasOwnProperty.call(source, key) &&
          source[key] !== undefined
        ) {
          (merged as Record<string, unknown>)[key] = source[key];
        }
      }
    }

    const nextSkinCandidate =
      typeof merged.characterSkin === 'string' ? merged.characterSkin : 'none';
    const hasExplicitCharacterForm =
      appearance !== null &&
      typeof appearance === 'object' &&
      Object.prototype.hasOwnProperty.call(appearance, 'characterForm') &&
      appearance.characterForm !== undefined;

    if (nextSkinCandidate !== prevSkin && !hasExplicitCharacterForm) {
      delete merged.characterForm;
    }

    player.appearance = this.sanitizeAppearance(merged);
    this.touchRoom(room);

    return room;
  }

  public updateAuraState(
    roomCode: string,
    playerId: string,
    state: { auraPose?: unknown; auraEmote?: unknown; characterForm?: unknown },
  ): RoomStateInternal {
    const room = this.requireRoom(roomCode);
    const player = room.players.find((p) => p.id === playerId);

    if (!player) {
      throw new Error('Không tìm thấy người chơi trong phòng.');
    }

    const auraPoses = AURA_POSES as readonly string[];
    const auraEmotes = AURA_EMOTES as readonly string[];
    const playerSkin: CharacterSkinId = player.appearance.characterSkin ?? 'none';
    const isDual = isDualFormSkin(playerSkin);

    const nextAuraPose: AuraPoseId =
      state?.auraPose === undefined
        ? player.appearance.auraPose ?? 'none'
        : typeof state.auraPose === 'string' && auraPoses.includes(state.auraPose)
          ? (state.auraPose as AuraPoseId)
          : 'none';

    let nextAuraEmote: AuraEmoteId = player.appearance.auraEmote ?? 'none';
    let nextCharacterForm: CharacterFormIndex | undefined = isDual
      ? player.appearance.characterForm === 1
        ? 1
        : 0
      : undefined;
    let toggledFormThisCall = false;

    if (state?.auraEmote !== undefined) {
      if (typeof state.auraEmote !== 'string' || !auraEmotes.includes(state.auraEmote)) {
        nextAuraEmote = 'none';
      } else {
        const candidateEmote = state.auraEmote as AuraEmoteId;
        const boundSkin = EMOTE_CHARACTER_BINDINGS[candidateEmote];
        if (boundSkin && boundSkin !== playerSkin) {
          nextAuraEmote = 'none';
        } else if (isDual && FORM_TOGGLE_EMOTE_TO_SKIN[candidateEmote] === playerSkin) {
          const currentForm: CharacterFormIndex =
            player.appearance.characterForm === 1 ? 1 : 0;
          nextCharacterForm = currentForm === 0 ? 1 : 0;
          nextAuraEmote = 'none';
          toggledFormThisCall = true;
        } else {
          nextAuraEmote = candidateEmote;
        }
      }
    }

    if (
      !toggledFormThisCall &&
      isDual &&
      (state?.characterForm === 0 || state?.characterForm === 1)
    ) {
      nextCharacterForm = state.characterForm;
    }

    const nextAppearance: PlayerAppearance = {
      ...player.appearance,
      auraPose: nextAuraPose,
      auraEmote: nextAuraEmote,
    };

    if (isDual) {
      nextAppearance.characterForm = nextCharacterForm ?? 0;
    } else {
      delete nextAppearance.characterForm;
    }

    player.appearance = nextAppearance;
    this.touchRoom(room);

    return room;
  }

  public updateSettings(
    roomCode: string,
    hostId: string,
    partialSettings: Omit<Partial<RoomSettings>, 'rules' | 'roleCounts' | 'rolePins'> & {
      rules?: Partial<RuleModifiers>;
      roleCounts?: Partial<Record<RoleId, number>>;
      rolePins?: Partial<Record<RoleId, RolePinState>>;
    },
  ): RoomStateInternal {
    const room = this.requireHostInLobby(roomCode, hostId);

    if (
      partialSettings.setupMode !== undefined &&
      this.isValidSetupMode(partialSettings.setupMode)
    ) {
      room.settings.setupMode = partialSettings.setupMode;
    }

    if (
      partialSettings.autoStyle !== undefined &&
      this.isValidAutoStyle(partialSettings.autoStyle)
    ) {
      room.settings.autoStyle = partialSettings.autoStyle;
    }

    if (partialSettings.roleCounts && typeof partialSettings.roleCounts === 'object') {
      const nextRoleCounts: Record<RoleId, number> = {
        ...createEmptyRoleCounts(),
        ...room.settings.roleCounts,
      };

      for (const roleId of ALL_ROLE_IDS) {
        const rawValue = partialSettings.roleCounts[roleId];
        if (rawValue !== undefined) {
          const parsed = Math.floor(Number(rawValue));
          const maxAllowed = Math.min(ROLE_REGISTRY[roleId].maxCount, MAX_PLAYERS);
          nextRoleCounts[roleId] =
            Number.isFinite(parsed) && parsed >= 0
              ? Math.min(parsed, maxAllowed)
              : 0;
        }
      }

      room.settings.roleCounts = nextRoleCounts;
    }

    if (partialSettings.rolePins && typeof partialSettings.rolePins === 'object') {
      const nextRolePins: Record<RoleId, RolePinState> = {
        ...createDefaultRolePins(),
        ...room.settings.rolePins,
      };

      for (const roleId of ALL_ROLE_IDS) {
        const rawPin = partialSettings.rolePins[roleId];
        if (this.isValidRolePin(rawPin)) {
          nextRolePins[roleId] = rawPin;
        }
      }

      room.settings.rolePins = nextRolePins;
    }

    if (partialSettings.rules && typeof partialSettings.rules === 'object') {
      const nextRules: RuleModifiers = {
        ...DEFAULT_RULE_MODIFIERS,
        ...room.settings.rules,
      };

      for (const key of Object.keys(DEFAULT_RULE_MODIFIERS) as Array<keyof RuleModifiers>) {
        const rawRule = partialSettings.rules[key];
        if (typeof rawRule === 'boolean') {
          nextRules[key] = rawRule;
        }
      }

      room.settings.rules = nextRules;
    }

    if (partialSettings.discussionTimeSec !== undefined) {
      room.settings.discussionTimeSec = this.clampInt(
        partialSettings.discussionTimeSec,
        30,
        300,
        room.settings.discussionTimeSec,
      );
    }

    if (partialSettings.nightActionTimeSec !== undefined) {
      room.settings.nightActionTimeSec = this.clampInt(
        partialSettings.nightActionTimeSec,
        10,
        90,
        room.settings.nightActionTimeSec,
      );
    }

    if (partialSettings.votingTimeSec !== undefined) {
      room.settings.votingTimeSec = this.clampInt(
        partialSettings.votingTimeSec,
        15,
        120,
        room.settings.votingTimeSec,
      );
    }

    if (typeof partialSettings.revealRoleOnDeath === 'boolean') {
      room.settings.revealRoleOnDeath = partialSettings.revealRoleOnDeath;
    }

    if (typeof partialSettings.autoStreakBalance === 'boolean') {
      room.settings.autoStreakBalance = partialSettings.autoStreakBalance;
    }

    if (
      partialSettings.tieVoteBehavior !== undefined &&
      this.isValidTieVoteBehavior(partialSettings.tieVoteBehavior)
    ) {
      room.settings.tieVoteBehavior = partialSettings.tieVoteBehavior;
    }

    if (
      partialSettings.eventFrequency !== undefined &&
      this.isValidEventFrequency(partialSettings.eventFrequency)
    ) {
      room.settings.eventFrequency = partialSettings.eventFrequency;
    }

    if (
      (room.settings.setupMode === 'AUTO' || room.settings.setupMode === 'FATE_DRAFT') &&
      (partialSettings.setupMode === 'AUTO' ||
        partialSettings.setupMode === 'FATE_DRAFT' ||
        partialSettings.autoStyle !== undefined)
    ) {
      this.rebalanceIfAuto(room);
    }

    this.touchRoom(room);
    return room;
  }

  public applyPreset(
    roomCode: string,
    hostId: string,
    presetId: PresetId,
  ): RoomStateInternal {
    const room = this.requireHostInLobby(roomCode, hostId);
    const targetCount = Math.max(MIN_PLAYERS, Math.min(MAX_PLAYERS, room.players.length));
    const preset = getPresetConfig(presetId, targetCount);

    room.settings.setupMode = 'AUTO';
    room.settings.autoStyle = preset.autoStyle;
    room.settings.roleCounts = {
      ...createEmptyRoleCounts(),
      ...preset.roleCounts,
    };

    if (preset.rules) {
      room.settings.rules = {
        ...DEFAULT_RULE_MODIFIERS,
        ...room.settings.rules,
        ...preset.rules,
      };
    }

    room.lastDeckSignature = null;

    return room;
  }

  public rerollRoles(roomCode: string, hostId: string): RoomStateInternal {
    const room = this.requireHostInLobby(roomCode, hostId);
    const targetCount = Math.max(MIN_PLAYERS, Math.min(MAX_PLAYERS, room.players.length));
    const mode: 'AUTO' | 'HYBRID' =
      room.settings.setupMode === 'HYBRID' ? 'HYBRID' : 'AUTO';

    const result = balanceRoles({
      playerCount: targetCount,
      mode,
      style: room.settings.autoStyle,
      rolePins: mode === 'HYBRID' ? room.settings.rolePins : undefined,
      previousSignature: room.lastDeckSignature,
    });

    room.settings.roleCounts = {
      ...createEmptyRoleCounts(),
      ...result.roleCounts,
    };
    room.lastDeckSignature = result.signature;

    return room;
  }

  public autoFillHybrid(roomCode: string, hostId: string): RoomStateInternal {
    const room = this.requireHostInLobby(roomCode, hostId);
    const targetCount = Math.max(MIN_PLAYERS, Math.min(MAX_PLAYERS, room.players.length));

    room.settings.setupMode = 'HYBRID';

    const result = balanceRoles({
      playerCount: targetCount,
      mode: 'HYBRID',
      style: room.settings.autoStyle,
      rolePins: room.settings.rolePins,
    });

    room.settings.roleCounts = {
      ...createEmptyRoleCounts(),
      ...result.roleCounts,
    };
    room.lastDeckSignature = result.signature;

    return room;
  }

  public importConfig(
    roomCode: string,
    hostId: string,
    rawConfig: string,
  ): RoomStateInternal {
    const room = this.requireHostInLobby(roomCode, hostId);
    const imported = importSetupConfig(rawConfig);
    return this.updateSettings(room.roomCode, hostId, imported);
  }

  public addBot(roomCode: string, hostId: string): RoomStateInternal {
    const room = this.requireHostInLobby(roomCode, hostId);

    if (room.players.length >= MAX_PLAYERS) {
      throw new Error(`Phòng đã đạt tối đa ${MAX_PLAYERS} người chơi.`);
    }

    const usedNames = new Set(room.players.map((p) => p.name.toLowerCase()));
    const availableBotNames = BOT_NAMES.filter((name) => !usedNames.has(name.toLowerCase()));
    const baseBotName =
      availableBotNames.length > 0
        ? availableBotNames[crypto.randomInt(availableBotNames.length)]
        : `Bot ${room.players.length + 1}`;
    const botName = this.deduplicateName(room, baseBotName);

    const stylizedSkins = CHARACTER_SKINS.filter((s) => s !== 'none');
    const stylizedPoses = AURA_POSES.filter((p) => p !== 'none');
    const useStylizedSkin = crypto.randomInt(100) < 45;
    const characterSkin: CharacterSkinId = useStylizedSkin
      ? stylizedSkins[crypto.randomInt(stylizedSkins.length)]
      : 'none';
    const auraPose: AuraPoseId =
      crypto.randomInt(100) < 45
        ? stylizedPoses[crypto.randomInt(stylizedPoses.length)]
        : 'none';

    const botAppearance: Partial<PlayerAppearance> = {
      shirtColor: SHIRT_COLORS[crypto.randomInt(SHIRT_COLORS.length)],
      hatStyle: useStylizedSkin
        ? 'none'
        : HAT_STYLES[crypto.randomInt(HAT_STYLES.length)],
      hatColor: HAT_COLORS[crypto.randomInt(HAT_COLORS.length)],
      characterModel: useStylizedSkin
        ? 'classic'
        : CHARACTER_MODELS[crypto.randomInt(CHARACTER_MODELS.length)],
      wolfStyle: WOLF_STYLES[crypto.randomInt(WOLF_STYLES.length)],
      skinColor: SKIN_COLORS[crypto.randomInt(SKIN_COLORS.length)],
      accessory: ACCESSORY_STYLES[crypto.randomInt(ACCESSORY_STYLES.length)],
      characterSkin,
      auraPose,
      auraEmote: 'none',
    };

    const bot = this.createPlayerState({
      socketId: null,
      name: botName,
      isHost: false,
      isBot: true,
      seatIndex: room.players.length,
      appearance: botAppearance,
    });

    room.players.push(bot);
    this.rebalanceIfAuto(room);

    return room;
  }

  public removeBot(roomCode: string, hostId: string, botId: string): RoomStateInternal {
    const room = this.requireHostInLobby(roomCode, hostId);
    const botIndex = room.players.findIndex((p) => p.id === botId && p.isBot);

    if (botIndex === -1) {
      throw new Error('Không tìm thấy Bot trong phòng.');
    }

    room.players.splice(botIndex, 1);
    this.reindexSeats(room);
    this.rebalanceIfAuto(room);

    return room;
  }

  public getRoom(roomCode: string): RoomStateInternal | undefined {
    return this.rooms.get(roomCode.trim().toUpperCase());
  }

  public getRoomBySocket(socketId: string): RoomStateInternal | undefined {
    const roomCode = this.socketToRoom.get(socketId);
    return roomCode ? this.rooms.get(roomCode) : undefined;
  }

  public getRoomCount(): number {
    return this.rooms.size;
  }

  public getAllRooms(): RoomStateInternal[] {
    return Array.from(this.rooms.values());
  }

  /** Updates a lobby room's public visibility and optional display name (host-only). */
  public setRoomVisibility(
    roomCode: string,
    hostId: string,
    isPublic: boolean,
    roomName?: string,
  ): RoomStateInternal {
    if (typeof isPublic !== 'boolean') {
      throw new Error('Trạng thái công khai không hợp lệ.');
    }
    const room = this.requireHostInLobby(roomCode, hostId);
    room.isPublic = isPublic;
    if (roomName !== undefined) {
      const host = room.players.find((p) => p.id === room.hostId);
      room.roomName = this.sanitizeRoomName(roomName, host?.name ?? 'Chủ phòng');
    }
    return room;
  }

  /** Lists all public lobby rooms sorted newest-first, never exposing private rooms. */
  public listPublicRooms(): PublicRoomSummary[] {
    const summaries: PublicRoomSummary[] = [];
    for (const room of this.rooms.values()) {
      if (room.isPublic !== true || room.phase !== 'LOBBY') {
        continue;
      }
      const host = room.players.find((p) => p.id === room.hostId) ?? room.players[0];
      summaries.push({
        code: room.roomCode,
        roomName: room.roomName,
        hostName: host?.name ?? 'Chủ phòng',
        playerCount: room.players.length,
        maxPlayers: MAX_PLAYERS,
        phase: room.phase,
        isPublic: true,
        createdAt: room.createdAt,
      });
    }
    summaries.sort((a, b) => b.createdAt - a.createdAt);
    return summaries;
  }

  public getPublicRoomState(
    room: RoomStateInternal,
    viewerPlayerId?: string,
  ): PublicRoomState {
    const evaluationCount =
      room.players.length >= MIN_PLAYERS ? room.players.length : MIN_PLAYERS;
    const setupSummary = evaluateSetup(room.settings.roleCounts, evaluationCount);
    const isActiveGame = room.phase !== 'LOBBY' && room.phase !== 'GAME_OVER';

    const shouldMaskRoleList = Boolean(
      room.settings.rules.hideExactRoleList &&
        room.phase !== 'GAME_OVER' &&
        (isActiveGame || (viewerPlayerId && viewerPlayerId !== room.hostId)),
    );

    const isFateDraftActive =
      room.settings.setupMode === 'FATE_DRAFT' &&
      isActiveGame &&
      Boolean(room.draftInternal);

    const publicSettings: RoomSettings = {
      ...room.settings,
      roleCounts: shouldMaskRoleList
        ? createEmptyRoleCounts()
        : isFateDraftActive && room.draftInternal
          ? { ...room.draftInternal.publicDraftedCounts }
          : { ...room.settings.roleCounts },
      rolePins: shouldMaskRoleList
        ? ({} as RoomSettings['rolePins'])
        : { ...room.settings.rolePins },
      rules: { ...room.settings.rules },
    };

    const publicSetupSummary = shouldMaskRoleList
      ? {
          ...setupSummary,
          totalWeight: 0,
          balanceStatus: 'BALANCED' as const,
          factionCounts: { VILLAGER: 0, WEREWOLF: 0, NEUTRAL: 0 },
          warnings: [],
        }
      : setupSummary;

    const playersById = new Map<string, PlayerState>();
    for (const p of room.players) {
      playersById.set(p.id, p);
    }

    const showVotes = room.phase === 'DAY_VOTING' || room.phase === 'VOTE_RESULT';
    const isAnonymousVoting = room.settings.rules.anonymousVoting;
    const isAnonymousLiveVoting = isAnonymousVoting && room.phase === 'DAY_VOTING';
    const voteCounts = new Map<string, number>();
    if (showVotes && !isAnonymousLiveVoting && room.dayVotes instanceof Map) {
      for (const [voterId, targetId] of room.dayVotes.entries()) {
        if (targetId && targetId !== 'SKIP') {
          const voter = playersById.get(voterId);
          const weight =
            voter && voter.isAlive ? getPlayerVoteWeight(room, voter) : 1;
          voteCounts.set(targetId, (voteCounts.get(targetId) ?? 0) + weight);
        }
      }
    }

    const publicPlayers: PublicPlayer[] = room.players.map((p) => {
      const hasVoted = showVotes && room.dayVotes instanceof Map ? room.dayVotes.has(p.id) : false;
      const isMayorRevealed = p.role === 'MAYOR' && room.revealedMayorId === p.id;
      return {
        id: p.id,
        name: p.name,
        isHost: p.isHost,
        isBot: p.isBot,
        isConnected: p.isConnected,
        isAlive: p.isAlive,
        isSilenced: p.id === room.silencedPlayerId,
        seatIndex: p.seatIndex,
        appearance: { ...p.appearance },
        revealedRole:
          room.phase === 'GAME_OVER' ||
          (!p.isAlive && room.settings.revealRoleOnDeath) ||
          isMayorRevealed
            ? p.role
            : null,
        isMayorRevealed,
        hasVoted,
        votesReceived: showVotes && !isAnonymousLiveVoting ? voteCounts.get(p.id) ?? 0 : 0,
        votedForId:
          hasVoted && !isAnonymousVoting ? (room.dayVotes.get(p.id) ?? null) : null,
      };
    });

    const viewer = viewerPlayerId ? playersById.get(viewerPlayerId) ?? null : null;
    const visibleVoicePeerIds =
      isActiveGame && viewer
        ? Array.from(room.voicePeerIds).filter((peerId) => {
            const peer = playersById.get(peerId);
            return Boolean(peer && peer.isAlive === viewer.isAlive);
          })
        : Array.from(room.voicePeerIds);

    const publicVoteResult = room.voteResult
      ? {
          ...room.voteResult,
          lynchedRole:
            room.settings.revealRoleOnDeath || room.phase === 'GAME_OVER'
              ? room.voteResult.lynchedRole
              : null,
        }
      : null;

    const necromancerLockdownActive = hasNecromancerInMatch(room);
    if (
      room.settings.autoStreakBalance &&
      room.winStreak &&
      room.winStreak.count >= 2 &&
      room.winStreak.faction &&
      !publicSetupSummary.streakAdjustmentApplied
    ) {
      const facLabel = room.winStreak.faction === 'VILLAGER' ? 'Phe Dân' : 'Phe Sói';
      publicSetupSummary.streakAdjustmentApplied = `Chuỗi thắng ${facLabel} (${room.winStreak.count} ván): tự động cân bằng bộ bài`;
    }
    const publicDraftState =
      room.draftInternal && (isActiveGame || room.phase === 'ROLE_DRAFT')
        ? {
            active: room.phase === 'ROLE_DRAFT',
            currentTurnNumber: Math.min(
              room.draftInternal.currentIndex + 1,
              room.draftInternal.turnOrderPlayerIds.length,
            ),
            totalPlayers: room.draftInternal.turnOrderPlayerIds.length,
            history: [...room.draftInternal.history],
            turnEndsAt: room.draftInternal.turnEndsAt,
          }
        : null;

    return {
      roomCode: room.roomCode,
      roomName: room.roomName,
      isPublic: room.isPublic,
      hostId: room.hostId,
      phase: room.phase,
      dayNumber: room.dayNumber,
      phaseEndsAt: room.phaseEndsAt,
      phaseDurationSec: room.phaseDurationSec,
      players: publicPlayers,
      settings: publicSettings,
      morningAnnouncement: room.morningAnnouncement,
      voteResult: publicVoteResult,
      skipDiscussionVotes: Array.from(room.skipDiscussionVotes),
      winner: room.winner,
      silencedPlayerId: room.silencedPlayerId,
      revealedMayorId: room.revealedMayorId,
      pendingHunterId: room.pendingHunter?.hunterId ?? null,
      winStreak: room.winStreak ? { ...room.winStreak } : { faction: null, count: 0 },
      necromancerLockdownActive,
      draftState: publicDraftState,
      activeHunterShotEffect: room.activeHunterShotEffect,
      villagerPowersDisabled: areVillagerPowersDisabled(room),
      activeEvent: room.activeEvent,
      voicePeerIds: visibleVoicePeerIds,
      setupSummary: publicSetupSummary,
    };
  }

  private createPlayerState(params: {
    socketId: string | null;
    name: string;
    isHost: boolean;
    isBot: boolean;
    seatIndex: number;
    appearance?: Partial<PlayerAppearance>;
  }): PlayerState {
    return {
      id: params.socketId ?? `bot_${crypto.randomUUID().slice(0, 8)}`,
      socketId: params.socketId,
      sessionToken: crypto.randomUUID(),
      name: params.name,
      isHost: params.isHost,
      isBot: params.isBot,
      isConnected: true,
      isAlive: true,
      role: null,
      seatIndex: params.seatIndex,
      appearance: this.sanitizeAppearance(params.appearance),
      turnedWerewolf: false,
      elderLives: 2,
      hasAlphaCurse: true,
      lastProtectedId: null,
      lastSilencedId: null,
      witchPotions: { hasHeal: true, hasPoison: true },
      seerHistory: [],
      wolfSeerHistory: [],
      mediumHistory: [],
      detectiveHistory: [],
      privateNotices: [],
    };
  }

  private cloneDefaultSettings(): RoomSettings {
    return {
      ...DEFAULT_SETTINGS,
      roleCounts: {
        ...createEmptyRoleCounts(),
        ...DEFAULT_SETTINGS.roleCounts,
      },
      rolePins: {
        ...createDefaultRolePins(),
        ...DEFAULT_SETTINGS.rolePins,
      },
      rules: {
        ...DEFAULT_RULE_MODIFIERS,
        ...DEFAULT_SETTINGS.rules,
      },
    };
  }

  private requireRoom(roomCode: string): RoomStateInternal {
    const room = this.getRoom(roomCode);
    if (!room) {
      throw new Error('Phòng không tồn tại.');
    }
    return room;
  }

  private requireHostInLobby(roomCode: string, hostId: string): RoomStateInternal {
    const room = this.requireRoom(roomCode);
    if (room.hostId !== hostId) {
      throw new Error('Chỉ chủ phòng mới có quyền thực hiện thao tác này.');
    }
    if (room.phase !== 'LOBBY') {
      throw new Error('Chỉ có thể thay đổi thiết lập khi đang ở phòng chờ.');
    }
    return room;
  }

  private sanitizePlayerName(rawName: string, fallback: string): string {
    const trimmed = rawName.trim().replace(/\s+/g, ' ').slice(0, 20);
    return trimmed.length > 0 ? trimmed : fallback;
  }

  private sanitizeRoomName(rawName: unknown, hostName: string): string {
    if (typeof rawName === 'string') {
      const trimmed = rawName.trim().replace(/\s+/g, ' ').slice(0, 40).trim();
      if (trimmed.length > 0) {
        return trimmed;
      }
    }
    return `Phòng của ${hostName}`.slice(0, 40);
  }

  private deduplicateName(room: RoomStateInternal, baseName: string): string {
    const existing = new Set(room.players.map((p) => p.name.toLowerCase()));
    if (!existing.has(baseName.toLowerCase())) {
      return baseName;
    }

    let suffix = 2;
    while (existing.has(`${baseName} (${suffix})`.toLowerCase())) {
      suffix += 1;
    }
    return `${baseName} (${suffix})`;
  }

  private reindexSeats(room: RoomStateInternal): void {
    room.players.forEach((player, index) => {
      player.seatIndex = index;
    });
  }

  private isValidSetupMode(value: unknown): value is SetupMode {
    return value === 'AUTO' || value === 'HYBRID' || value === 'MANUAL' || value === 'FATE_DRAFT';
  }

  private isValidAutoStyle(value: unknown): value is AutoStyle {
    return value === 'BASIC' || value === 'TACTICAL' || value === 'CHAOS';
  }

  private isValidRolePin(value: unknown): value is RolePinState {
    return value === 'POOL' || value === 'PIN' || value === 'BAN';
  }

  private isValidTieVoteBehavior(value: unknown): value is TieVoteBehavior {
    return value === 'NO_LYNCH' || value === 'RANDOM_TIE';
  }

  private isValidEventFrequency(value: unknown): value is EventFrequency {
    return value === 'OFF' || value === 'NORMAL' || value === 'HIGH';
  }

  private clampInt(value: unknown, min: number, max: number, fallback: number): number {
    const parsed = Math.floor(Number(value));
    if (!Number.isFinite(parsed)) {
      return fallback;
    }
    return Math.max(min, Math.min(max, parsed));
  }
}
