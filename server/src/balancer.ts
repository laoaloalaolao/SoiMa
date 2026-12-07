import { randomInt } from 'node:crypto';
import type {
  AutoStyle,
  BalanceStatus,
  EventFrequency,
  FactionCounts,
  PresetId,
  RoleId,
  RolePinState,
  RoomSettings,
  RuleModifiers,
  SetupEvaluation,
  SetupMode,
  ThirdFactionStatus,
  TieVoteBehavior,
  WinStreakState,
} from './types.js';
import {
  ALL_ROLE_IDS,
  DEFAULT_RULE_MODIFIERS,
  DEFAULT_SETTINGS,
  MAX_PLAYERS,
  MIN_PLAYERS,
  createDefaultRolePins,
  createEmptyRoleCounts,
} from './constants.js';
import { ROLE_REGISTRY } from './roles.js';

export interface BalanceOptions {
  playerCount: number;
  mode?: SetupMode;
  style?: AutoStyle;
  rolePins?: Partial<Record<RoleId, RolePinState>>;
  pinnedRoles?: RoleId[];
  bannedRoles?: RoleId[];
  manualCounts?: Partial<Record<RoleId, number>>;
  previousSignature?: string | null;
  winStreak?: WinStreakState | null;
}

export interface BalanceResult {
  roleCounts: Record<RoleId, number>;
  evaluation: SetupEvaluation;
  signature: string;
  elapsedMs: number;
}

interface ExportedSetupPayload {
  setupMode: SetupMode;
  autoStyle: AutoStyle;
  roleCounts: Record<RoleId, number>;
  rolePins: Record<RoleId, RolePinState>;
  rules: RuleModifiers;
  discussionTimeSec: number;
  nightActionTimeSec: number;
  votingTimeSec: number;
  revealRoleOnDeath: boolean;
  tieVoteBehavior?: TieVoteBehavior;
  eventFrequency?: EventFrequency;
}

const SORTED_ROLE_IDS: readonly RoleId[] = [...ALL_ROLE_IDS].sort();
const VALID_ROLE_ID_SET = new Set<string>(ALL_ROLE_IDS);
const VALID_SETUP_MODES = new Set<string>(['AUTO', 'HYBRID', 'MANUAL', 'FATE_DRAFT']);
const VALID_AUTO_STYLES = new Set<string>(['BASIC', 'TACTICAL', 'CHAOS']);
const VALID_TIE_VOTE_BEHAVIORS = new Set<string>(['NO_LYNCH', 'RANDOM_TIE']);
const VALID_EVENT_FREQUENCIES = new Set<string>(['OFF', 'NORMAL', 'HIGH']);
const DEFAULT_PIN_STATE: RolePinState = createDefaultRolePins().VILLAGER;
const VALID_PIN_STATES = new Set<string>([DEFAULT_PIN_STATE, 'PIN', 'BAN']);
const VALID_RULE_KEYS = new Set<string>(Object.keys(DEFAULT_RULE_MODIFIERS));

const CONFIG_CODE_PREFIX = 'MS3D-';
const MAX_TRIALS = 14;
const MIN_TRIALS_BEFORE_EARLY_EXIT = 3;
const MAX_LOCAL_SWAPS = 4;
const TIME_BUDGET_MS = 1.0;

const INFO_ROLES: readonly RoleId[] = ['SEER', 'DETECTIVE'];
const INFO_ROLE_SET = new Set<RoleId>(INFO_ROLES);
const DEFENSE_ROLES: readonly RoleId[] = ['BODYGUARD', 'WITCH', 'HUNTER', 'KNIGHT'];
const DEFENSE_ROLE_SET = new Set<RoleId>(DEFENSE_ROLES);
const SOLO_THREAT_ROLES = new Set<RoleId>(
  ALL_ROLE_IDS.filter((id) => Boolean(ROLE_REGISTRY[id].isSoloThreat)),
);
const HIGH_IMPACT_WOLF_ROLES = new Set<RoleId>(['ALPHA_WOLF', 'WOLF_SEER', 'WOLF_CUB']);
const ALL_WOLF_ROLE_IDS: readonly RoleId[] = ALL_ROLE_IDS.filter(
  (id) => ROLE_REGISTRY[id].faction === 'WEREWOLF',
);
const ALL_VILLAGER_ROLE_IDS: readonly RoleId[] = ALL_ROLE_IDS.filter(
  (id) => ROLE_REGISTRY[id].faction === 'VILLAGER',
);

let fastRngSeed = (randomInt(1, 0x7fffffff) >>> 0) || 0x6d2b79f5;

function isTownPowerRole(roleId: RoleId): boolean {
  if (roleId === 'VILLAGER') return false;
  const def = ROLE_REGISTRY[roleId];
  return def.faction === 'VILLAGER' && def.weight > 0;
}

const STYLE_POOLS: Record<AutoStyle, readonly RoleId[]> = {
  BASIC: [
    'VILLAGER',
    'BODYGUARD',
    'HUNTER',
    'WITCH',
    'SEER',
    'CUPID',
    'MAYOR',
    'MEDIUM',
    'WEREWOLF',
  ],
  TACTICAL: [
    'VILLAGER',
    'BODYGUARD',
    'HUNTER',
    'WITCH',
    'ELDER',
    'SILENCER',
    'SEER',
    'APPRENTICE_SEER',
    'CUPID',
    'CURSED',
    'MAYOR',
    'MEDIUM',
    'NECROMANCER',
    'DETECTIVE',
    'KNIGHT',
    'WEREWOLF',
    'WOLF_CUB',
    'WOLF_SEER',
    'ALPHA_WOLF',
    'SHADOW_WOLF',
  ],
  CHAOS: [...ALL_ROLE_IDS],
};

function clampInt(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(value)));
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isValidRoleId(value: string): value is RoleId {
  return VALID_ROLE_ID_SET.has(value);
}

function isValidSetupMode(value: unknown): value is SetupMode {
  return typeof value === 'string' && VALID_SETUP_MODES.has(value);
}

function isValidAutoStyle(value: unknown): value is AutoStyle {
  return typeof value === 'string' && VALID_AUTO_STYLES.has(value);
}

function isValidPinState(value: unknown): value is RolePinState {
  return typeof value === 'string' && VALID_PIN_STATES.has(value);
}

function isValidTieVoteBehavior(value: unknown): value is TieVoteBehavior {
  return typeof value === 'string' && VALID_TIE_VOTE_BEHAVIORS.has(value);
}

function isValidEventFrequency(value: unknown): value is EventFrequency {
  return typeof value === 'string' && VALID_EVENT_FREQUENCIES.has(value);
}

function createFastRng(): {
  nextFloat: () => number;
  nextInt: (min: number, maxInclusive: number) => number;
  pick: <T>(items: readonly T[]) => T | undefined;
} {
  fastRngSeed = (fastRngSeed + 0x9e3779b9) >>> 0;
  let state = (fastRngSeed ^ ((Date.now() & 0xffff) << 15)) >>> 0;
  if (state === 0) state = 0x6d2b79f5;

  const nextFloat = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const nextInt = (min: number, maxInclusive: number): number => {
    if (maxInclusive <= min) return min;
    return min + Math.floor(nextFloat() * (maxInclusive - min + 1));
  };

  const pick = <T>(items: readonly T[]): T | undefined => {
    if (items.length === 0) return undefined;
    return items[Math.floor(nextFloat() * items.length)];
  };

  return { nextFloat, nextInt, pick };
}

function normalizeRoleCounts(
  rawCounts?: Partial<Record<RoleId, number>>,
): Record<RoleId, number> {
  const counts = createEmptyRoleCounts();
  if (!rawCounts) return counts;

  for (const roleId of ALL_ROLE_IDS) {
    const raw = rawCounts[roleId];
    if (typeof raw !== 'number' || !Number.isFinite(raw) || raw <= 0) {
      counts[roleId] = 0;
      continue;
    }
    const maxAllowed = Math.min(ROLE_REGISTRY[roleId].maxCount, MAX_PLAYERS);
    counts[roleId] = Math.max(0, Math.min(maxAllowed, Math.floor(raw)));
  }

  return counts;
}

function normalizeRolePins(
  rawPins?: Partial<Record<RoleId, RolePinState>>,
): Record<RoleId, RolePinState> {
  const pins = createDefaultRolePins();
  if (!rawPins) return pins;

  for (const roleId of ALL_ROLE_IDS) {
    const state = rawPins[roleId];
    if (isValidPinState(state)) {
      pins[roleId] = state;
    }
  }

  return pins;
}

function normalizeRuleModifiers(rawRules?: Partial<RuleModifiers>): RuleModifiers {
  const rules: RuleModifiers = { ...DEFAULT_RULE_MODIFIERS };
  if (!rawRules) return rules;

  const mutableRules = rules as unknown as Record<string, boolean>;
  const source = rawRules as unknown as Record<string, unknown>;
  for (const key of VALID_RULE_KEYS) {
    if (typeof source[key] === 'boolean') {
      mutableRules[key] = source[key];
    }
  }

  return rules;
}

function getPinPriority(roleId: RoleId): number {
  const def = ROLE_REGISTRY[roleId];
  if (def.faction === 'WEREWOLF') {
    return roleId === 'WEREWOLF' ? 1 : 0;
  }
  if (def.faction === 'VILLAGER') {
    return roleId === 'VILLAGER' ? 4 : 2;
  }
  return 3;
}

function ensureExactSlots(
  counts: Record<RoleId, number>,
  targetPlayers: number,
  pinnedSet: ReadonlySet<RoleId>,
  bannedSet: ReadonlySet<RoleId>,
): void {
  let total = 0;
  for (const roleId of ALL_ROLE_IDS) {
    total += counts[roleId];
  }

  while (total < targetPlayers) {
    const fallback =
      !bannedSet.has('VILLAGER') && counts.VILLAGER < ROLE_REGISTRY.VILLAGER.maxCount
        ? 'VILLAGER'
        : ALL_ROLE_IDS.find(
            (id) =>
              ROLE_REGISTRY[id].faction === 'VILLAGER' &&
              !bannedSet.has(id) &&
              counts[id] < ROLE_REGISTRY[id].maxCount,
          ) ?? 'VILLAGER';
    counts[fallback] += 1;
    total += 1;
  }

  while (total > targetPlayers) {
    const removable =
      ALL_ROLE_IDS.find(
        (id) =>
          ROLE_REGISTRY[id].faction !== 'WEREWOLF' &&
          counts[id] > (pinnedSet.has(id) ? 1 : 0),
      ) ??
      ALL_ROLE_IDS.find((id) => counts[id] > (pinnedSet.has(id) ? 1 : 0)) ??
      ALL_ROLE_IDS.find((id) => counts[id] > 0);
    if (!removable) break;
    counts[removable] -= 1;
    total -= 1;
  }
}

export function evaluateSetup(
  roleCounts: Record<RoleId, number>,
  targetPlayers: number,
): SetupEvaluation {
  let totalSlots = 0;
  let totalWeight = 0;
  let villagerWeight = 0;
  let werewolfWeight = 0;
  let neutralThreatTotal = 0;
  const factionCounts: FactionCounts = {
    VILLAGER: 0,
    WEREWOLF: 0,
    NEUTRAL: 0,
  };

  for (const roleId of ALL_ROLE_IDS) {
    const rawCount = roleCounts[roleId] ?? 0;
    const count = Number.isFinite(rawCount) && rawCount > 0 ? Math.floor(rawCount) : 0;
    if (count === 0) continue;

    const def = ROLE_REGISTRY[roleId];
    totalSlots += count;
    totalWeight += count * def.weight;
    if (def.weight > 0) villagerWeight += count * def.weight;
    else if (def.weight < 0) werewolfWeight += count * Math.abs(def.weight);
    if (def.faction === 'NEUTRAL') {
      neutralThreatTotal += count * (def.neutralThreat ?? 2);
    }
    if (def.faction === 'VILLAGER' || def.faction === 'WEREWOLF' || def.faction === 'NEUTRAL') {
      factionCounts[def.faction] += count;
    }
  }

  const neutralThreatBudget =
    targetPlayers < 8
      ? 0
      : targetPlayers <= 9
        ? 3
        : targetPlayers <= 11
          ? 6
          : targetPlayers <= 14
            ? 8
            : targetPlayers <= 17
              ? 11
              : 14;
  const thirdFactionStatus: ThirdFactionStatus =
    neutralThreatTotal === 0
      ? 'NONE'
      : neutralThreatTotal <= neutralThreatBudget
        ? 'BALANCED'
        : 'HIGH_CHAOS';

  let balanceStatus: BalanceStatus = 'BALANCED';
  if (totalWeight < -2) {
    balanceStatus = 'WOLF_FAVORED';
  } else if (totalWeight > 2) {
    balanceStatus = 'VILLAGER_FAVORED';
  }

  const warnings: string[] = [];
  let hasRoleOverLimit = false;
  for (const roleId of ALL_ROLE_IDS) {
    const rawCount = roleCounts[roleId] ?? 0;
    const count = Number.isFinite(rawCount) && rawCount > 0 ? Math.floor(rawCount) : 0;
    const def = ROLE_REGISTRY[roleId];
    if (count > def.maxCount) {
      hasRoleOverLimit = true;
      warnings.push(
        `Vai trò ${def.name} vượt quá số lượng tối đa cho phép (${def.maxCount}).`,
      );
    }
  }
  if (factionCounts.WEREWOLF < 1) {
    warnings.push('Cảnh báo: Chưa có Ma Sói nào trong bàn chơi!');
  }
  if (totalSlots !== targetPlayers) {
    warnings.push(
      `Số lượng vai trò (${totalSlots}) chưa khớp sĩ số phòng (${targetPlayers}).`,
    );
  }
  const heavyImbalanceLimit =
    targetPlayers >= 15 ? 12 : targetPlayers >= 12 ? 8 : 7;
  if (Math.abs(totalWeight) > heavyImbalanceLimit) {
    warnings.push(
      `Cảnh báo mất cân bằng nặng (tổng trọng số ${totalWeight > 0 ? '+' : ''}${totalWeight}).`,
    );
  }
  // Advisory dependency & structural hints (non-blocking for manual setups)
  if (
    totalSlots === targetPlayers &&
    targetPlayers >= 7 &&
    (roleCounts.VILLAGER ?? 0) === 0
  ) {
    warnings.push(
      'Gợi ý cân bằng: Nên có ít nhất 1–2 Dân Làng thường làm vùng đệm bảo vệ vai đặc biệt và tạo không gian giả vai cho Ma Sói.',
    );
  }
  if ((roleCounts.SHADOW_WOLF ?? 0) > 0 && (roleCounts.SEER ?? 0) === 0) {
    warnings.push('Gợi ý cân bằng: Sói Ẩn Danh chỉ phát huy tác dụng khi có Tiên Tri trong bàn.');
  }
  if ((roleCounts.APPRENTICE_SEER ?? 0) > 0 && (roleCounts.SEER ?? 0) === 0) {
    warnings.push('Gợi ý cân bằng: Tập Sự Tiên Tri nên đi cùng Tiên Tri gốc.');
  }
  if ((roleCounts.EXECUTIONER ?? 0) > 0 && (roleCounts.VILLAGER ?? 0) < 2) {
    warnings.push('Gợi ý cân bằng: Đao Phủ nên có ít nhất 2 Dân Làng thường làm mục tiêu hợp đồng công bằng.');
  }
  if ((roleCounts.WHITE_WOLF ?? 0) > 0 && factionCounts.WEREWOLF < 2) {
    warnings.push('Gợi ý cân bằng: Sói Trắng nên chơi cùng ít nhất 2 Ma Sói thường để tránh kết thúc sớm.');
  }
  if (neutralThreatTotal > neutralThreatBudget && factionCounts.NEUTRAL > 0) {
    warnings.push(
      `Cảnh báo Phe Thứ 3: Điểm hiểm họa Phe Thứ 3 (${neutralThreatTotal}) vượt ngân sách khuyến nghị (${neutralThreatBudget}) cho phòng ${targetPlayers} người.`,
    );
  }

  const isValidToStart =
    !hasRoleOverLimit &&
    totalSlots === targetPlayers &&
    factionCounts.WEREWOLF >= 1 &&
    targetPlayers >= MIN_PLAYERS &&
    targetPlayers <= MAX_PLAYERS;

  return {
    totalSlots,
    targetPlayers,
    totalWeight,
    villagerWeight,
    werewolfWeight,
    neutralThreatTotal,
    neutralThreatBudget,
    thirdFactionStatus,
    factionCounts,
    balanceStatus,
    warnings,
    isValidToStart,
  };
}

export function getDeckSignature(roleCounts: Record<RoleId, number>): string {
  const parts: string[] = [];
  for (const roleId of SORTED_ROLE_IDS) {
    const count = roleCounts[roleId] ?? 0;
    if (count > 0) {
      parts.push(`${roleId}:${count}`);
    }
  }
  return parts.join('|');
}

export function getPresetConfig(
  presetId: PresetId,
  playerCount: number,
): {
  roleCounts: Record<RoleId, number>;
  autoStyle: AutoStyle;
  rules?: Partial<RuleModifiers>;
} {
  const N = clampInt(playerCount, MIN_PLAYERS, MAX_PLAYERS);

  let autoStyle: AutoStyle;
  switch (presetId) {
    case 'BASIC_6':
      autoStyle = 'BASIC';
      break;
    case 'ADVANCED_9':
      autoStyle = 'TACTICAL';
      break;
    case 'CHAOS_12':
      autoStyle = 'CHAOS';
      break;
    default:
      autoStyle = 'TACTICAL';
      break;
  }

  const result = balanceRoles({
    playerCount: N,
    mode: 'AUTO',
    style: autoStyle,
  });

  return {
    roleCounts: result.roleCounts,
    autoStyle,
    rules: { ...DEFAULT_RULE_MODIFIERS },
  };
}

export function balanceRoles(options: BalanceOptions): BalanceResult {
  const startTime = performance.now();
  const N = clampInt(options.playerCount, MIN_PLAYERS, MAX_PLAYERS);
  const mode: SetupMode = options.mode ?? 'AUTO';
  const style: AutoStyle = options.style ?? 'TACTICAL';

  if (mode === 'MANUAL' && options.manualCounts) {
    const normalized = normalizeRoleCounts(options.manualCounts);
    return {
      roleCounts: normalized,
      evaluation: evaluateSetup(normalized, N),
      signature: getDeckSignature(normalized),
      elapsedMs: performance.now() - startTime,
    };
  }

  const pinnedSet = new Set<RoleId>();
  const bannedSet = new Set<RoleId>();

  if (options.rolePins) {
    for (const roleId of ALL_ROLE_IDS) {
      const pinState = options.rolePins[roleId];
      if (pinState === 'PIN') {
        pinnedSet.add(roleId);
      } else if (pinState === 'BAN') {
        bannedSet.add(roleId);
      }
    }
  }

  if (options.pinnedRoles) {
    for (const roleId of options.pinnedRoles) {
      if (isValidRoleId(roleId) && ROLE_REGISTRY[roleId].maxCount >= 1) {
        pinnedSet.add(roleId);
      }
    }
  }

  if (options.bannedRoles) {
    for (const roleId of options.bannedRoles) {
      if (isValidRoleId(roleId)) {
        bannedSet.add(roleId);
      }
    }
  }

  // Pinned roles are never banned.
  for (const roleId of pinnedSet) {
    bannedSet.delete(roleId);
  }

  // Truncate excess pins gracefully if host pinned more roles than player count N.
  let pinnedList = Array.from(pinnedSet);
  if (pinnedList.length > N) {
    pinnedList.sort((a, b) => getPinPriority(a) - getPinPriority(b));
    pinnedList = pinnedList.slice(0, N);
    pinnedSet.clear();
    for (const roleId of pinnedList) {
      pinnedSet.add(roleId);
    }
  }

  let pinnedWolfCount = 0;
  let pinnedNeutralCount = 0;
  for (const roleId of pinnedList) {
    const faction = ROLE_REGISTRY[roleId].faction;
    if (faction === 'WEREWOLF') pinnedWolfCount += 1;
    else if (faction === 'NEUTRAL') pinnedNeutralCount += 1;
  }

  const minWolves = Math.max(1, Math.floor(N / 4));
  const maxWolves = Math.max(minWolves, Math.floor(N / 3));
  const maxNeutrals = N < 10 ? 1 : 2;

  const effectiveMaxWolves = Math.max(maxWolves, pinnedWolfCount);
  const effectiveMinWolves = Math.max(minWolves, pinnedWolfCount);
  const effectiveMaxNeutrals = Math.max(maxNeutrals, pinnedNeutralCount);

  const maxPossibleWolves = pinnedWolfCount + (N - pinnedList.length);
  const wolfUpperBound = Math.max(
    pinnedWolfCount,
    Math.min(effectiveMaxWolves, N - 1, maxPossibleWolves),
  );
  const wolfLowerBound = Math.min(effectiveMinWolves, wolfUpperBound);

  const basePool: readonly RoleId[] =
    mode === 'HYBRID' ? ALL_ROLE_IDS : STYLE_POOLS[style] ?? ALL_ROLE_IDS;

  const eligiblePool = basePool.filter(
    (roleId) => isValidRoleId(roleId) && !bannedSet.has(roleId),
  );

  const eligibleWolves = eligiblePool.filter(
    (id) => ROLE_REGISTRY[id].faction === 'WEREWOLF',
  );
  const eligibleNeutrals = eligiblePool.filter(
    (id) => ROLE_REGISTRY[id].faction === 'NEUTRAL',
  );
  const eligibleVillagers = eligiblePool.filter(
    (id) => ROLE_REGISTRY[id].faction === 'VILLAGER',
  );

  const allWolvesFallback = ALL_WOLF_ROLE_IDS.filter((id) => !bannedSet.has(id));
  const allVillagersFallback = ALL_VILLAGER_ROLE_IDS.filter((id) => !bannedSet.has(id));

  const wolfPool =
    eligibleWolves.length > 0
      ? eligibleWolves
      : allWolvesFallback.length > 0
        ? allWolvesFallback
        : (['WEREWOLF'] as RoleId[]);

  const villagerPool =
    eligibleVillagers.length > 0
      ? eligibleVillagers
      : allVillagersFallback.length > 0
        ? allVillagersFallback
        : (['VILLAGER'] as RoleId[]);

  const allowRandomNeutrals =
    N >= 8 && eligibleNeutrals.length > 0 && (mode === 'HYBRID' || style === 'CHAOS');

  const eligibleInfoRoles = INFO_ROLES.filter(
    (id) => villagerPool.includes(id) && N >= (ROLE_REGISTRY[id].minRecommendedPlayers ?? 0),
  );
  const eligibleDefenseRoles = DEFENSE_ROLES.filter(
    (id) => villagerPool.includes(id) && N >= (ROLE_REGISTRY[id].minRecommendedPlayers ?? 0),
  );

  // Ideal vanilla VILLAGER band by player count:
  // Core Town power roles (Seer/Witch/Detective/Bodyguard) require vanilla Villagers as shield/voting core,
  // and Wolves need vanilla claim space (especially in 14-20P lobbies!).
  const [idealVanillaMin, idealVanillaMax] =
    N <= 5
      ? [2, 3]
      : N === 6
        ? [1, 2]
        : N === 7
          ? [2, 3]
          : N === 8
            ? [2, 4]
            : N <= 10
              ? [3, 5]
              : N <= 13
                ? [4, 7]
                : N <= 16
                  ? [7, 10]
                  : [9, 13];

  // Empirical target weight curve calibrated for hidden-death-role & reasoning-balanced play:
  const baseTargetWeight =
    N <= 5
      ? 2
      : N === 6
        ? 2
        : N === 7
          ? 1
          : N === 8
            ? -1
            : N === 9
              ? -2
              : N === 10
                ? -3
                : N <= 13
                  ? -6
                  : N <= 16
                    ? -11
                    : N <= 18
                      ? -14
                      : -16;
  // In 11-20P CHAOS and 15-20P TACTICAL, allow slightly deeper negative target weight so Solo Neutrals
  // (-5..-8) and special Wolves (-7..-11) stay in the deck instead of being swapped out!
  // Apply automatic Win-Streak Adaptive Handicap if a faction has >= 2 consecutive wins
  const streak = options.winStreak;
  const streakFaction = streak && streak.count >= 2 ? streak.faction : null;
  const streakCount = streakFaction ? streak!.count : 0;

  let targetWeight =
    style === 'CHAOS' && N >= 11
      ? baseTargetWeight - 2
      : style === 'TACTICAL' && N >= 15
        ? baseTargetWeight - 1
        : baseTargetWeight;

  if (streakFaction === 'VILLAGER') {
    targetWeight -= streakCount >= 3 ? 5 : 3;
  } else if (streakFaction === 'WEREWOLF') {
    targetWeight += streakCount >= 3 ? 5 : 3;
  }

  // Cap simultaneous unique Town power roles so Town cannot stack uncounterable fortresses!
  let maxTownPowerRoles =
    N <= 7
      ? 2
      : N === 8
        ? style === 'BASIC'
          ? 2
          : 3
        : N <= 14
          ? 3
          : style === 'BASIC'
            ? 2
            : 3;
  if (streakFaction === 'VILLAGER') {
    maxTownPowerRoles = Math.max(1, maxTownPowerRoles - 1);
  } else if (streakFaction === 'WEREWOLF') {
    maxTownPowerRoles = Math.min(4, maxTownPowerRoles + 1);
  }

  const rng = createFastRng();
  const availScratch: RoleId[] = [];
  const recScratch: RoleId[] = [];
  const hasPreviousSig = Boolean(options.previousSignature);

  let bestCounts: Record<RoleId, number> | null = null;
  let bestScore = Number.POSITIVE_INFINITY;

  const meetsRoleDependencies = (
    id: RoleId,
    counts: Record<RoleId, number>,
    currentWolfCount: number,
  ): boolean => {
    const def = ROLE_REGISTRY[id];
    const reqs = def.requiresRoles;
    if (reqs) {
      for (let i = 0; i < reqs.length; i += 1) {
        if (counts[reqs[i]] === 0) return false;
      }
    }
    if (def.minRegularWolves && currentWolfCount < def.minRegularWolves) {
      return false;
    }
    if (def.minVanillaVillagers && !bannedSet.has('VILLAGER')) {
      if (id === 'EXECUTIONER' && idealVanillaMin < def.minVanillaVillagers) {
        return false;
      }
    }
    return true;
  };

  const pickRoleFromPool = (
    pool: readonly RoleId[],
    counts: Record<RoleId, number>,
    preferVanillaRole?: RoleId,
    vanillaBias?: number,
    extraFilter?: (id: RoleId) => boolean,
  ): RoleId | undefined => {
    if (
      preferVanillaRole &&
      vanillaBias &&
      vanillaBias > 0 &&
      pool.includes(preferVanillaRole) &&
      counts[preferVanillaRole] < ROLE_REGISTRY[preferVanillaRole].maxCount &&
      (!extraFilter || extraFilter(preferVanillaRole)) &&
      rng.nextFloat() < vanillaBias
    ) {
      return preferVanillaRole;
    }

    availScratch.length = 0;
    recScratch.length = 0;
    for (let i = 0; i < pool.length; i += 1) {
      const id = pool[i];
      const def = ROLE_REGISTRY[id];
      if (counts[id] < def.maxCount && (!extraFilter || extraFilter(id))) {
        availScratch.push(id);
        if (N >= (def.minRecommendedPlayers ?? 0)) {
          recScratch.push(id);
        }
      }
    }

    if (availScratch.length === 0) return undefined;
    if (recScratch.length > 0) {
      return rng.pick(recScratch);
    }
    return rng.pick(availScratch);
  };

  for (let trial = 0; trial < MAX_TRIALS; trial++) {
    if (trial >= 1 && performance.now() - startTime > TIME_BUDGET_MS) {
      break;
    }

    const counts = createEmptyRoleCounts();
    let currentSlots = 0;
    let currentWeight = 0;
    let wolfCount = 0;
    let specialWolfCount = 0;
    let highImpactWolfCount = 0;
    let neutralCount = 0;
    let soloThreatCount = 0;
    let uniqueTownPowerCount = 0;
    let infoCount = 0;
    let defenseCount = 0;

    const addRole = (roleId: RoleId): void => {
      const def = ROLE_REGISTRY[roleId];
      const wasZero = counts[roleId] === 0;
      counts[roleId] += 1;
      currentSlots += 1;
      currentWeight += def.weight;
      if (def.faction === 'WEREWOLF') {
        wolfCount += 1;
        if (roleId !== 'WEREWOLF') specialWolfCount += 1;
        if (HIGH_IMPACT_WOLF_ROLES.has(roleId)) highImpactWolfCount += 1;
      } else if (def.faction === 'NEUTRAL') {
        neutralCount += 1;
        if (SOLO_THREAT_ROLES.has(roleId)) soloThreatCount += 1;
      } else if (wasZero && isTownPowerRole(roleId)) {
        uniqueTownPowerCount += 1;
      }
      if (INFO_ROLE_SET.has(roleId)) infoCount += 1;
      if (DEFENSE_ROLE_SET.has(roleId)) defenseCount += 1;
    };

    // 1. Place all pinned roles first (count 1 each).
    for (const roleId of pinnedList) {
      addRole(roleId);
    }

    // 1b. If a pinned role requires SEER (e.g. SHADOW_WOLF or APPRENTICE_SEER) and SEER isn't banned, add SEER.
    if (
      (counts.SHADOW_WOLF > 0 || counts.APPRENTICE_SEER > 0) &&
      counts.SEER === 0 &&
      !bannedSet.has('SEER') &&
      currentSlots + Math.max(0, wolfLowerBound - wolfCount) < N
    ) {
      addRole('SEER');
    }

    // 2. Seed core Village archetypes BEFORE wolves/fill so synergy & Town anchors are guaranteed.
    // 2a. Investigative anchor (SEER strongly preferred ~90%, fallback DETECTIVE)
    const hasInfoRole = INFO_ROLES.some((id) => counts[id] > 0);
    if (!hasInfoRole && eligibleInfoRoles.length > 0 && currentSlots + Math.max(0, wolfLowerBound - wolfCount) < N) {
      const infoPick =
        eligibleInfoRoles.includes('SEER') && (eligibleInfoRoles.length === 1 || rng.nextFloat() < 0.9)
          ? 'SEER'
          : rng.pick(eligibleInfoRoles);
      if (infoPick) addRole(infoPick);
    }

    // 2b. Defensive / counterplay anchor (required for N >= 6; ~55% in 5P 1-wolf rooms!)
    const hasDefenseRole = defenseCount > 0;
    const shouldSeedDefense = N >= 6 || (N === 5 && rng.nextFloat() < 0.55);
    if (
      shouldSeedDefense &&
      !hasDefenseRole &&
      eligibleDefenseRoles.length > 0 &&
      currentSlots + Math.max(0, wolfLowerBound - wolfCount) < N
    ) {
      // In 6P with 2 wolves, Witch is the ideal anchor to prevent Day 1 steamrolls!
      const witchSeedProb = N === 6 ? 0.8 : 0;
      const defPick =
        witchSeedProb > 0 && eligibleDefenseRoles.includes('WITCH') && rng.nextFloat() < witchSeedProb
          ? 'WITCH'
          : rng.pick(eligibleDefenseRoles);
      if (defPick) addRole(defPick);
    }

    // 3. Add wolf roles to reach empirically balanced target wolf count (strictly within [wolfLowerBound, wolfUpperBound]).
    let targetWolves = rng.nextInt(wolfLowerBound, wolfUpperBound);
    if (N === 6 && wolfUpperBound >= 2 && wolfLowerBound <= 2) {
      // 6P: 2 Wolves vs Seer + Witch + (Hunter/BG/Villager) hits ~50/50 cleanly!
      targetWolves = 2;
    } else if (N === 7 && wolfUpperBound >= 2 && wolfLowerBound <= 2) {
      // 7P: 2 Wolves vs Seer + Witch/Defense + 2-3 Villagers (+4 weight)
      targetWolves = 2;
    } else if (N === 9 && wolfLowerBound <= 2 && wolfUpperBound >= 3) {
      targetWolves = rng.nextFloat() < 0.35 ? 2 : 3;
    } else if (N === 10 && wolfLowerBound <= 2 && wolfUpperBound >= 3) {
      targetWolves = 3;
    } else if (N >= 12 && wolfUpperBound > wolfLowerBound) {
      // 12-20P: use upper wolf count (4 at 12-14P, 5 at 15-17P, 6 at 18-20P) to match multi-round Town deduction!
      targetWolves = wolfUpperBound;
    }
    if (counts.WHITE_WOLF > 0 && wolfUpperBound >= 2) {
      targetWolves = Math.max(targetWolves, 2);
    }
    // Win-streak >= 3 wolf count adjustment (within safe bounds)
    if (streakFaction === 'VILLAGER' && streakCount >= 3) {
      targetWolves = Math.min(N - 2, Math.max(targetWolves + 1, wolfLowerBound));
    } else if (streakFaction === 'WEREWOLF' && streakCount >= 3) {
      targetWolves = Math.max(1, pinnedWolfCount, targetWolves - 1);
    }

    const maxSpecialWolves = targetWolves <= 2 ? 1 : targetWolves === 3 ? 2 : targetWolves <= 5 ? 3 : 4;
    const maxHighImpactWolves = N < 12 ? 1 : N < 15 ? 2 : 3;

    while (wolfCount < targetWolves && currentSlots < N) {
      const remainingWolvesToAdd = targetWolves - wolfCount;
      const mustPickBaseWolf =
        counts.WEREWOLF === 0 &&
        remainingWolvesToAdd === 1 &&
        wolfPool.includes('WEREWOLF') &&
        counts.WEREWOLF < ROLE_REGISTRY.WEREWOLF.maxCount;
      const allowSpecialWolf = specialWolfCount < maxSpecialWolves && !mustPickBaseWolf;
      // In TACTICAL/CHAOS for N >= 8, guarantee at least 1 special wolf when available so Wolves have real counterplay!
      const forceSpecialWolf =
        style !== 'BASIC' &&
        N >= 8 &&
        targetWolves >= 2 &&
        specialWolfCount === 0 &&
        allowSpecialWolf &&
        remainingWolvesToAdd <= 2;

      const chosen =
        (mustPickBaseWolf
          ? 'WEREWOLF'
          : pickRoleFromPool(
              wolfPool,
              counts,
              forceSpecialWolf ? undefined : 'WEREWOLF',
              forceSpecialWolf ? 0 : style === 'BASIC' ? 0.85 : N >= 14 ? 0.16 : 0.35,
              (id) => {
                if (forceSpecialWolf && id === 'WEREWOLF') return false;
                if (id !== 'WEREWOLF' && !allowSpecialWolf) return false;
                if (HIGH_IMPACT_WOLF_ROLES.has(id) && highImpactWolfCount >= maxHighImpactWolves) {
                  return false;
                }
                return meetsRoleDependencies(id, counts, wolfCount);
              },
            )) ??
        (counts.WEREWOLF < ROLE_REGISTRY.WEREWOLF.maxCount
          ? 'WEREWOLF'
          : allWolvesFallback.find((id) => counts[id] < ROLE_REGISTRY[id].maxCount)) ??
        'WEREWOLF';

      addRole(chosen);
    }

    // 4. Optionally add neutral roles (never auto-picked when N < 8; max 1 solo threat when N < 14).
    if (allowRandomNeutrals && currentSlots < N) {
      const maxAddableNeutrals = Math.min(
        effectiveMaxNeutrals - neutralCount,
        N - currentSlots,
      );
      if (maxAddableNeutrals > 0) {
        let extraNeutrals = rng.nextInt(0, maxAddableNeutrals);
        if (style === 'CHAOS' && neutralCount === 0 && N >= 8 && rng.nextFloat() < 0.72) {
          extraNeutrals = Math.max(1, extraNeutrals);
        }

        for (let i = 0; i < extraNeutrals && currentSlots < N; i++) {
          const chosen = pickRoleFromPool(eligibleNeutrals, counts, undefined, 0, (id) => {
            if (N < 14 && SOLO_THREAT_ROLES.has(id) && soloThreatCount >= 1) return false;
            return meetsRoleDependencies(id, counts, wolfCount);
          });
          if (!chosen) break;
          addRole(chosen);
        }
      }
    }

    // 5. Fill remaining slots with Villager roles (respecting vanilla Villager buffer floor AND Town power cap!).
    const effectiveVanillaMin =
      N === 6 && wolfCount >= 2 ? 1 : idealVanillaMin;
    const villagerBias =
      style === 'BASIC' ? 0.65 : N >= 14 ? 0.72 : style === 'TACTICAL' ? 0.48 : 0.42;

    while (currentSlots < N) {
      const powerAtCap =
        !bannedSet.has('VILLAGER') &&
        villagerPool.includes('VILLAGER') &&
        uniqueTownPowerCount >= maxTownPowerRoles;
      const needVanilla =
        !bannedSet.has('VILLAGER') &&
        villagerPool.includes('VILLAGER') &&
        (counts.VILLAGER < effectiveVanillaMin || powerAtCap);
      const chosen =
        (needVanilla
          ? 'VILLAGER'
          : pickRoleFromPool(villagerPool, counts, 'VILLAGER', villagerBias, (id) => {
              // At N <= 10, if WITCH is already in deck, avoid stacking extra hard-defense roles (BODYGUARD/KNIGHT/ELDER)
              if (
                N <= 10 &&
                counts.WITCH > 0 &&
                (id === 'BODYGUARD' || id === 'KNIGHT' || id === 'ELDER')
              ) {
                return false;
              }
              return meetsRoleDependencies(id, counts, wolfCount);
            })) ??
        (counts.VILLAGER < ROLE_REGISTRY.VILLAGER.maxCount
          ? 'VILLAGER'
          : allVillagersFallback.find(
              (id) => counts[id] < ROLE_REGISTRY[id].maxCount,
            )) ??
        'VILLAGER';

      addRole(chosen);
    }

    // 6. Greedy local swap refinement to minimize |weight - targetWeight| without breaking blueprint.
    for (let swapStep = 0; swapStep < MAX_LOCAL_SWAPS; swapStep++) {
      const currentAbs = Math.abs(currentWeight - targetWeight);
      if (currentAbs === 0) break;

      let bestSwapAbs = currentAbs;
      let bestSwapRecPenalty = Number.POSITIVE_INFINITY;
      const swapChoice: { removeId: RoleId | null; addId: RoleId | null; newWeight: number } = {
        removeId: null,
        addId: null,
        newWeight: currentWeight,
      };
      let tieCount = 0;

      const considerFactionSwaps = (
        removeCandidates: readonly RoleId[],
        pool: readonly RoleId[],
      ): void => {
        if (pool.length === 0) return;
        for (let ri = 0; ri < removeCandidates.length; ri += 1) {
          const removeId = removeCandidates[ri];
          const minKeep = pinnedSet.has(removeId) ? 1 : 0;
          if (counts[removeId] <= minKeep) continue;

          // Never swap out the sole investigative role or SEER when a dependent role needs it
          if (INFO_ROLE_SET.has(removeId) && infoCount <= 1) continue;
          if (
            removeId === 'SEER' &&
            counts.SEER <= 1 &&
            (counts.SHADOW_WOLF > 0 || counts.APPRENTICE_SEER > 0)
          ) {
            continue;
          }
          // Never swap out the sole defense anchor when N >= 7
          if (N >= 7 && DEFENSE_ROLE_SET.has(removeId) && defenseCount <= 1) continue;
          // Never drop below vanilla VILLAGER buffer floor
          if (removeId === 'VILLAGER' && counts.VILLAGER <= effectiveVanillaMin) continue;

          const removeDef = ROLE_REGISTRY[removeId];
          const removesPowerRole = isTownPowerRole(removeId) && counts[removeId] === 1;

          for (let ai = 0; ai < pool.length; ai += 1) {
            const addId = pool[ai];
            if (addId === removeId) continue;
            const addDef = ROLE_REGISTRY[addId];
            if (counts[addId] >= addDef.maxCount) continue;
            if (N < (addDef.minRecommendedPlayers ?? 0)) continue;
            if (!meetsRoleDependencies(addId, counts, wolfCount)) continue;

            // Enforce Town power-role cap inside local swap refinement (fixes 15-20P superhero Town!)
            const addsPowerRole = isTownPowerRole(addId) && counts[addId] === 0;
            if (
              !bannedSet.has('VILLAGER') &&
              addsPowerRole &&
              !removesPowerRole &&
              uniqueTownPowerCount >= maxTownPowerRoles
            ) {
              continue;
            }
            if (
              N < 14 &&
              SOLO_THREAT_ROLES.has(addId) &&
              !SOLO_THREAT_ROLES.has(removeId) &&
              soloThreatCount >= 1
            ) {
              continue;
            }
            if (
              HIGH_IMPACT_WOLF_ROLES.has(addId) &&
              !HIGH_IMPACT_WOLF_ROLES.has(removeId) &&
              highImpactWolfCount >= maxHighImpactWolves
            ) {
              continue;
            }

            const newWeight = currentWeight - removeDef.weight + addDef.weight;
            const newAbs = Math.abs(newWeight - targetWeight);
            if (newAbs >= currentAbs) continue;

            const recPenalty = N < (addDef.minRecommendedPlayers ?? 0) ? 1 : 0;
            if (
              newAbs < bestSwapAbs ||
              (newAbs === bestSwapAbs && recPenalty < bestSwapRecPenalty)
            ) {
              bestSwapAbs = newAbs;
              bestSwapRecPenalty = recPenalty;
              swapChoice.removeId = removeId;
              swapChoice.addId = addId;
              swapChoice.newWeight = newWeight;
              tieCount = 1;
            } else if (newAbs === bestSwapAbs && recPenalty === bestSwapRecPenalty) {
              tieCount += 1;
              if (rng.nextFloat() * tieCount < 1) {
                swapChoice.removeId = removeId;
                swapChoice.addId = addId;
                swapChoice.newWeight = newWeight;
              }
            }
          }
        }
      };

      considerFactionSwaps(ALL_VILLAGER_ROLE_IDS, villagerPool);
      considerFactionSwaps(ALL_WOLF_ROLE_IDS, wolfPool);
      // Note: Do NOT greedily swap Neutrals during local search — otherwise heavy solo threats
      // (SERIAL_KILLER -8, WHITE_WOLF -7, PIPER -5) get systematically replaced by TANNER/EXECUTIONER.

      const remId = swapChoice.removeId;
      const addId = swapChoice.addId;
      if (!remId || !addId) break;

      const remWasOne = counts[remId] === 1;
      const addWasZero = counts[addId] === 0;
      counts[remId] -= 1;
      counts[addId] += 1;
      if (remWasOne && isTownPowerRole(remId)) uniqueTownPowerCount -= 1;
      if (addWasZero && isTownPowerRole(addId)) uniqueTownPowerCount += 1;
      if (INFO_ROLE_SET.has(remId)) infoCount -= 1;
      if (INFO_ROLE_SET.has(addId)) infoCount += 1;
      if (DEFENSE_ROLE_SET.has(remId)) defenseCount -= 1;
      if (DEFENSE_ROLE_SET.has(addId)) defenseCount += 1;
      if (SOLO_THREAT_ROLES.has(remId)) soloThreatCount -= 1;
      if (SOLO_THREAT_ROLES.has(addId)) soloThreatCount += 1;
      if (HIGH_IMPACT_WOLF_ROLES.has(remId)) highImpactWolfCount -= 1;
      if (HIGH_IMPACT_WOLF_ROLES.has(addId)) highImpactWolfCount += 1;
      currentWeight = swapChoice.newWeight;
    }

    // 7. Multi-objective candidate scoring
    const absWeight = Math.abs(currentWeight - targetWeight);
    const isSameAsPrevious =
      hasPreviousSig && getDeckSignature(counts) === options.previousSignature;

    let unrecommendedPenalty = 0;
    let dependencyPenalty = 0;
    for (let i = 0; i < ALL_ROLE_IDS.length; i += 1) {
      const roleId = ALL_ROLE_IDS[i];
      if (counts[roleId] > 0 && !pinnedSet.has(roleId)) {
        const def = ROLE_REGISTRY[roleId];
        const minRec = def.minRecommendedPlayers ?? 0;
        if (N < minRec) {
          unrecommendedPenalty += counts[roleId];
        }
        const reqs = def.requiresRoles;
        if (reqs) {
          for (let r = 0; r < reqs.length; r += 1) {
            if (counts[reqs[r]] === 0) {
              dependencyPenalty += 3000;
              break;
            }
          }
        }
        if (def.minRegularWolves && wolfCount < def.minRegularWolves) {
          dependencyPenalty += 2500;
        }
        if (def.minVanillaVillagers && !bannedSet.has('VILLAGER') && counts.VILLAGER < def.minVanillaVillagers) {
          dependencyPenalty += 1200;
        }
      }
    }

    const missingInfoPenalty = eligibleInfoRoles.length > 0 && infoCount === 0 ? 4000 : 0;
    const missingDefPenalty = N >= 7 && eligibleDefenseRoles.length > 0 && defenseCount === 0 ? 1800 : 0;
    const vanillaPenalty =
      !bannedSet.has('VILLAGER') && counts.VILLAGER === 0
        ? 2500
        : counts.VILLAGER < effectiveVanillaMin
          ? (effectiveVanillaMin - counts.VILLAGER) * 350
          : counts.VILLAGER > idealVanillaMax
            ? (counts.VILLAGER - idealVanillaMax) * 200
            : 0;
    const extraSoloPenalty = N < 14 && soloThreatCount > 1 ? (soloThreatCount - 1) * 3000 : 0;
    const extraHighWolfPenalty =
      highImpactWolfCount > maxHighImpactWolves ? (highImpactWolfCount - maxHighImpactWolves) * 1800 : 0;

    const townPowerBloatPenalty =
      !bannedSet.has('VILLAGER') && uniqueTownPowerCount > maxTownPowerRoles
        ? (uniqueTownPowerCount - maxTownPowerRoles) * 650
        : 0;

    const score =
      absWeight * 500 +
      (isSameAsPrevious ? 400 : 0) +
      unrecommendedPenalty * 5000 +
      dependencyPenalty +
      missingInfoPenalty +
      missingDefPenalty +
      vanillaPenalty +
      extraSoloPenalty +
      extraHighWolfPenalty +
      townPowerBloatPenalty;

    if (score < bestScore) {
      bestScore = score;
      bestCounts = counts;
    }

    // 8. Short-circuit early once we have a well-balanced fresh deck.
    const weightGood = absWeight <= 1 || (style === 'BASIC' && N >= 18 && absWeight <= 3);
    if (
      trial + 1 >= MIN_TRIALS_BEFORE_EARLY_EXIT &&
      weightGood &&
      unrecommendedPenalty === 0 &&
      dependencyPenalty === 0 &&
      missingInfoPenalty === 0 &&
      missingDefPenalty === 0 &&
      extraSoloPenalty === 0 &&
      extraHighWolfPenalty === 0 &&
      !isSameAsPrevious
    ) {
      break;
    }
  }

  const finalCounts = bestCounts ?? createEmptyRoleCounts();
  ensureExactSlots(finalCounts, N, pinnedSet, bannedSet);

  const evaluation = evaluateSetup(finalCounts, N);
  if (streakFaction && streakCount >= 2) {
    const facLabel = streakFaction === 'VILLAGER' ? 'Phe Dân' : 'Phe Sói';
    evaluation.streakAdjustmentApplied = `Chuỗi thắng ${facLabel} (${streakCount} ván): tự động cân bằng bộ bài`;
  }
  const signature = getDeckSignature(finalCounts);

  return {
    roleCounts: finalCounts,
    evaluation,
    signature,
    elapsedMs: performance.now() - startTime,
  };
}

export function exportSetupConfig(settings: RoomSettings): { json: string; code: string } {
  const payload: ExportedSetupPayload = {
    setupMode: settings.setupMode,
    autoStyle: settings.autoStyle,
    roleCounts: normalizeRoleCounts(settings.roleCounts),
    rolePins: normalizeRolePins(settings.rolePins),
    rules: normalizeRuleModifiers(settings.rules),
    discussionTimeSec: clampInt(settings.discussionTimeSec, 30, 300),
    nightActionTimeSec: clampInt(settings.nightActionTimeSec, 10, 90),
    votingTimeSec: clampInt(settings.votingTimeSec, 15, 120),
    revealRoleOnDeath: Boolean(settings.revealRoleOnDeath),
    tieVoteBehavior: isValidTieVoteBehavior(settings.tieVoteBehavior)
      ? settings.tieVoteBehavior
      : DEFAULT_SETTINGS.tieVoteBehavior,
    eventFrequency: isValidEventFrequency(settings.eventFrequency)
      ? settings.eventFrequency
      : DEFAULT_SETTINGS.eventFrequency,
  };

  const json = JSON.stringify(payload, null, 2);
  const compactJson = JSON.stringify(payload);
  const code = `${CONFIG_CODE_PREFIX}${Buffer.from(compactJson, 'utf8').toString('base64url')}`;

  return { json, code };
}

export function importSetupConfig(raw: string): Partial<RoomSettings> {
  if (typeof raw !== 'string') {
    throw new Error('Dữ liệu cấu hình không hợp lệ. Vui lòng nhập chuỗi JSON hoặc mã MS3D.');
  }

  const trimmed = raw.trim();
  if (!trimmed) {
    throw new Error('Dữ liệu cấu hình trống. Vui lòng dán mã MS3D hoặc JSON hợp lệ.');
  }

  let parsed: unknown;
  if (trimmed.startsWith(CONFIG_CODE_PREFIX)) {
    const encoded = trimmed.slice(CONFIG_CODE_PREFIX.length).trim();
    if (!encoded || !/^[A-Za-z0-9_-]+$/.test(encoded)) {
      throw new Error('Mã cấu hình MS3D không đúng định dạng base64url.');
    }
    try {
      const decoded = Buffer.from(encoded, 'base64url').toString('utf8');
      parsed = JSON.parse(decoded);
    } catch {
      throw new Error('Không thể giải mã mã cấu hình MS3D. Dữ liệu có thể đã bị hỏng.');
    }
  } else {
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      throw new Error('JSON cấu hình không hợp lệ. Vui lòng kiểm tra lại cú pháp.');
    }
  }

  if (!isPlainObject(parsed)) {
    throw new Error('Cấu trúc dữ liệu cấu hình phải là một đối tượng JSON hợp lệ.');
  }

  const imported: Partial<RoomSettings> = {};
  let validFieldCount = 0;

  if ('setupMode' in parsed && parsed.setupMode !== undefined) {
    if (!isValidSetupMode(parsed.setupMode)) {
      throw new Error('Chế độ thiết lập (setupMode) không hợp lệ.');
    }
    imported.setupMode = parsed.setupMode;
    validFieldCount += 1;
  }

  if ('autoStyle' in parsed && parsed.autoStyle !== undefined) {
    if (!isValidAutoStyle(parsed.autoStyle)) {
      throw new Error('Phong cách tự động (autoStyle) không hợp lệ.');
    }
    imported.autoStyle = parsed.autoStyle;
    validFieldCount += 1;
  }

  if ('roleCounts' in parsed && parsed.roleCounts !== undefined) {
    if (!isPlainObject(parsed.roleCounts)) {
      throw new Error('Danh sách số lượng vai trò (roleCounts) không hợp lệ.');
    }
    const counts = createEmptyRoleCounts();
    for (const [key, val] of Object.entries(parsed.roleCounts)) {
      if (!isValidRoleId(key)) {
        throw new Error(`Mã vai trò không hợp lệ trong roleCounts: "${key}".`);
      }
      if (typeof val !== 'number' || !Number.isFinite(val)) {
        throw new Error(`Số lượng không hợp lệ cho vai trò "${key}".`);
      }
      const maxAllowed = Math.min(ROLE_REGISTRY[key].maxCount, MAX_PLAYERS);
      counts[key] = Math.max(0, Math.min(maxAllowed, Math.floor(val)));
    }
    imported.roleCounts = counts;
    validFieldCount += 1;
  }

  if ('rolePins' in parsed && parsed.rolePins !== undefined) {
    if (!isPlainObject(parsed.rolePins)) {
      throw new Error('Danh sách ghim/cấm vai trò (rolePins) không hợp lệ.');
    }
    const pins = createDefaultRolePins();
    for (const [key, val] of Object.entries(parsed.rolePins)) {
      if (!isValidRoleId(key)) {
        throw new Error(`Mã vai trò không hợp lệ trong rolePins: "${key}".`);
      }
      if (!isValidPinState(val)) {
        throw new Error(`Trạng thái ghim/cấm không hợp lệ cho vai trò "${key}".`);
      }
      pins[key] = val;
    }
    imported.rolePins = pins;
    validFieldCount += 1;
  }

  if ('rules' in parsed && parsed.rules !== undefined) {
    if (!isPlainObject(parsed.rules)) {
      throw new Error('Tùy chỉnh luật chơi (rules) không hợp lệ.');
    }
    const rules: RuleModifiers = { ...DEFAULT_RULE_MODIFIERS };
    const mutableRules = rules as unknown as Record<string, boolean>;
    for (const [key, val] of Object.entries(parsed.rules)) {
      if (!VALID_RULE_KEYS.has(key)) {
        throw new Error(`Luật chơi không tồn tại trong rules: "${key}".`);
      }
      if (typeof val !== 'boolean') {
        throw new Error(`Giá trị của luật "${key}" phải là true hoặc false.`);
      }
      mutableRules[key] = val;
    }
    imported.rules = rules;
    validFieldCount += 1;
  }

  if ('discussionTimeSec' in parsed && parsed.discussionTimeSec !== undefined) {
    if (
      typeof parsed.discussionTimeSec !== 'number' ||
      !Number.isFinite(parsed.discussionTimeSec)
    ) {
      throw new Error('Thời gian thảo luận (discussionTimeSec) phải là một số hợp lệ.');
    }
    imported.discussionTimeSec = clampInt(parsed.discussionTimeSec, 30, 300);
    validFieldCount += 1;
  }

  if ('nightActionTimeSec' in parsed && parsed.nightActionTimeSec !== undefined) {
    if (
      typeof parsed.nightActionTimeSec !== 'number' ||
      !Number.isFinite(parsed.nightActionTimeSec)
    ) {
      throw new Error('Thời gian hành động đêm (nightActionTimeSec) phải là một số hợp lệ.');
    }
    imported.nightActionTimeSec = clampInt(parsed.nightActionTimeSec, 10, 90);
    validFieldCount += 1;
  }

  if ('votingTimeSec' in parsed && parsed.votingTimeSec !== undefined) {
    if (
      typeof parsed.votingTimeSec !== 'number' ||
      !Number.isFinite(parsed.votingTimeSec)
    ) {
      throw new Error('Thời gian bỏ phiếu (votingTimeSec) phải là một số hợp lệ.');
    }
    imported.votingTimeSec = clampInt(parsed.votingTimeSec, 15, 120);
    validFieldCount += 1;
  }

  if ('revealRoleOnDeath' in parsed && parsed.revealRoleOnDeath !== undefined) {
    if (typeof parsed.revealRoleOnDeath !== 'boolean') {
      throw new Error('Tùy chọn hiện vai trò khi chết (revealRoleOnDeath) phải là true hoặc false.');
    }
    imported.revealRoleOnDeath = parsed.revealRoleOnDeath;
    validFieldCount += 1;
  }

  if ('tieVoteBehavior' in parsed && parsed.tieVoteBehavior !== undefined) {
    if (!isValidTieVoteBehavior(parsed.tieVoteBehavior)) {
      throw new Error('Cách xử lý hòa phiếu (tieVoteBehavior) không hợp lệ.');
    }
    imported.tieVoteBehavior = parsed.tieVoteBehavior;
    validFieldCount += 1;
  }

  if ('eventFrequency' in parsed && parsed.eventFrequency !== undefined) {
    if (!isValidEventFrequency(parsed.eventFrequency)) {
      throw new Error('Tần suất sự kiện (eventFrequency) không hợp lệ.');
    }
    imported.eventFrequency = parsed.eventFrequency;
    validFieldCount += 1;
  }

  if (validFieldCount === 0) {
    throw new Error('Không tìm thấy trường cấu hình hợp lệ nào trong dữ liệu đã nhập.');
  }

  imported.tieVoteBehavior ??= DEFAULT_SETTINGS.tieVoteBehavior;
  imported.eventFrequency ??= DEFAULT_SETTINGS.eventFrequency;

  return imported;
}
