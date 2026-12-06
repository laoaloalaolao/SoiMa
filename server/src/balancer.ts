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
  TieVoteBehavior,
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
const VALID_SETUP_MODES = new Set<string>(['AUTO', 'HYBRID', 'MANUAL']);
const VALID_AUTO_STYLES = new Set<string>(['BASIC', 'TACTICAL', 'CHAOS']);
const VALID_TIE_VOTE_BEHAVIORS = new Set<string>(['NO_LYNCH', 'RANDOM_TIE']);
const VALID_EVENT_FREQUENCIES = new Set<string>(['OFF', 'NORMAL', 'HIGH']);
const DEFAULT_PIN_STATE: RolePinState = createDefaultRolePins().VILLAGER;
const VALID_PIN_STATES = new Set<string>([DEFAULT_PIN_STATE, 'PIN', 'BAN']);
const VALID_RULE_KEYS = new Set<string>(Object.keys(DEFAULT_RULE_MODIFIERS));

const CONFIG_CODE_PREFIX = 'MS3D-';
const MAX_TRIALS = 160;
const MIN_TRIALS_BEFORE_EARLY_EXIT = 15;
const MAX_LOCAL_SWAPS = 12;
const TIME_BUDGET_MS = 7.5;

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
    'CUPID',
    'CURSED',
    'MAYOR',
    'MEDIUM',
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
  let state = (randomInt(1, 0x7fffffff) ^ (Date.now() & 0x7fffffff)) >>> 0;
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
    if (def.faction === 'VILLAGER' || def.faction === 'WEREWOLF' || def.faction === 'NEUTRAL') {
      factionCounts[def.faction] += count;
    }
  }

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
  if (Math.abs(totalWeight) > 5) {
    warnings.push(
      `Cảnh báo mất cân bằng nặng (tổng trọng số ${totalWeight > 0 ? '+' : ''}${totalWeight}).`,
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

  const allWolvesFallback = ALL_ROLE_IDS.filter(
    (id) => ROLE_REGISTRY[id].faction === 'WEREWOLF' && !bannedSet.has(id),
  );
  const allVillagersFallback = ALL_ROLE_IDS.filter(
    (id) => ROLE_REGISTRY[id].faction === 'VILLAGER' && !bannedSet.has(id),
  );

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
    eligibleNeutrals.length > 0 && (mode === 'HYBRID' || style === 'CHAOS');

  const rng = createFastRng();

  let bestCounts: Record<RoleId, number> | null = null;
  let bestScore = Number.POSITIVE_INFINITY;

  const pickRoleFromPool = (
    pool: readonly RoleId[],
    counts: Record<RoleId, number>,
    preferVanillaRole?: RoleId,
    vanillaBias?: number,
  ): RoleId | undefined => {
    if (
      preferVanillaRole &&
      vanillaBias &&
      vanillaBias > 0 &&
      pool.includes(preferVanillaRole) &&
      counts[preferVanillaRole] < ROLE_REGISTRY[preferVanillaRole].maxCount &&
      rng.nextFloat() < vanillaBias
    ) {
      return preferVanillaRole;
    }

    const available: RoleId[] = [];
    const recommended: RoleId[] = [];
    for (const id of pool) {
      const def = ROLE_REGISTRY[id];
      if (counts[id] < def.maxCount) {
        available.push(id);
        if (N >= (def.minRecommendedPlayers ?? 0)) {
          recommended.push(id);
        }
      }
    }

    if (available.length === 0) return undefined;
    if (recommended.length > 0 && (recommended.length >= 2 || rng.nextFloat() < 0.85)) {
      return rng.pick(recommended);
    }
    return rng.pick(available);
  };

  for (let trial = 0; trial < MAX_TRIALS; trial++) {
    if (trial >= 40 && performance.now() - startTime > TIME_BUDGET_MS) {
      break;
    }

    const counts = createEmptyRoleCounts();
    let currentSlots = 0;
    let currentWeight = 0;
    let wolfCount = 0;
    let neutralCount = 0;

    // 1. Place all pinned roles first (count 1 each).
    for (const roleId of pinnedList) {
      const def = ROLE_REGISTRY[roleId];
      counts[roleId] += 1;
      currentSlots += 1;
      currentWeight += def.weight;
      if (def.faction === 'WEREWOLF') wolfCount += 1;
      else if (def.faction === 'NEUTRAL') neutralCount += 1;
    }

    // 2. Add wolf roles to reach target wolf count.
    const targetWolves = rng.nextInt(wolfLowerBound, wolfUpperBound);
    while (wolfCount < targetWolves && currentSlots < N) {
      const chosen =
        pickRoleFromPool(wolfPool, counts) ??
        (counts.WEREWOLF < ROLE_REGISTRY.WEREWOLF.maxCount
          ? 'WEREWOLF'
          : allWolvesFallback.find((id) => counts[id] < ROLE_REGISTRY[id].maxCount)) ??
        'WEREWOLF';

      counts[chosen] += 1;
      currentSlots += 1;
      wolfCount += 1;
      currentWeight += ROLE_REGISTRY[chosen].weight;
    }

    // 3. Optionally add neutral roles.
    if (allowRandomNeutrals && currentSlots < N) {
      const maxAddableNeutrals = Math.min(
        effectiveMaxNeutrals - neutralCount,
        N - currentSlots,
      );
      if (maxAddableNeutrals > 0) {
        let extraNeutrals = rng.nextInt(0, maxAddableNeutrals);
        if (style === 'CHAOS' && neutralCount === 0 && N >= 8 && rng.nextFloat() < 0.7) {
          extraNeutrals = Math.max(1, extraNeutrals);
        }

        for (let i = 0; i < extraNeutrals && currentSlots < N; i++) {
          const chosen = pickRoleFromPool(eligibleNeutrals, counts);
          if (!chosen) break;
          counts[chosen] += 1;
          currentSlots += 1;
          neutralCount += 1;
          currentWeight += ROLE_REGISTRY[chosen].weight;
        }
      }
    }

    // 4. Fill remaining slots with Villager roles.
    const villagerBias = style === 'BASIC' ? 0.35 : 0.2;
    while (currentSlots < N) {
      const chosen =
        pickRoleFromPool(villagerPool, counts, 'VILLAGER', villagerBias) ??
        (counts.VILLAGER < ROLE_REGISTRY.VILLAGER.maxCount
          ? 'VILLAGER'
          : allVillagersFallback.find(
              (id) => counts[id] < ROLE_REGISTRY[id].maxCount,
            )) ??
        'VILLAGER';

      counts[chosen] += 1;
      currentSlots += 1;
      currentWeight += ROLE_REGISTRY[chosen].weight;
    }

    // 5. Greedy local swap refinement (up to 12 swaps) to minimize |weight|.
    for (let swapStep = 0; swapStep < MAX_LOCAL_SWAPS; swapStep++) {
      const currentAbs = Math.abs(currentWeight);
      if (currentAbs === 0) break;

      let bestSwapAbs = currentAbs;
      let bestSwapRecPenalty = Number.POSITIVE_INFINITY;
      const bestSwaps: Array<{ removeId: RoleId; addId: RoleId; newWeight: number }> = [];

      const considerFactionSwaps = (pool: readonly RoleId[]): void => {
        for (const removeId of ALL_ROLE_IDS) {
          const minKeep = pinnedSet.has(removeId) ? 1 : 0;
          if (counts[removeId] <= minKeep) continue;

          const removeDef = ROLE_REGISTRY[removeId];
          if (pool.length === 0 || ROLE_REGISTRY[pool[0]!]?.faction !== removeDef.faction) {
            continue;
          }

          for (const addId of pool) {
            if (addId === removeId) continue;
            const addDef = ROLE_REGISTRY[addId];
            if (counts[addId] >= addDef.maxCount) continue;

            const newWeight = currentWeight - removeDef.weight + addDef.weight;
            const newAbs = Math.abs(newWeight);
            if (newAbs >= currentAbs) continue;

            const recPenalty = N < (addDef.minRecommendedPlayers ?? 0) ? 1 : 0;
            if (
              newAbs < bestSwapAbs ||
              (newAbs === bestSwapAbs && recPenalty < bestSwapRecPenalty)
            ) {
              bestSwapAbs = newAbs;
              bestSwapRecPenalty = recPenalty;
              bestSwaps.length = 0;
              bestSwaps.push({ removeId, addId, newWeight });
            } else if (newAbs === bestSwapAbs && recPenalty === bestSwapRecPenalty) {
              bestSwaps.push({ removeId, addId, newWeight });
            }
          }
        }
      };

      considerFactionSwaps(villagerPool);
      considerFactionSwaps(wolfPool);
      if (allowRandomNeutrals && eligibleNeutrals.length > 1) {
        considerFactionSwaps(eligibleNeutrals);
      }

      const selectedSwap = rng.pick(bestSwaps);
      if (!selectedSwap) break;

      counts[selectedSwap.removeId] -= 1;
      counts[selectedSwap.addId] += 1;
      currentWeight = selectedSwap.newWeight;
    }

    // 6. Score candidate: primary = |weight|, secondary = repeat penalty, tertiary = minRecommendedPlayers.
    const signature = getDeckSignature(counts);
    const absWeight = Math.abs(currentWeight);
    const isSameAsPrevious =
      Boolean(options.previousSignature) && signature === options.previousSignature;

    let unrecommendedPenalty = 0;
    for (const roleId of ALL_ROLE_IDS) {
      if (counts[roleId] > 0 && !pinnedSet.has(roleId)) {
        const minRec = ROLE_REGISTRY[roleId].minRecommendedPlayers ?? 0;
        if (N < minRec) {
          unrecommendedPenalty += counts[roleId];
        }
      }
    }

    const score =
      absWeight * 1000 + (isSameAsPrevious ? 500 : 0) + unrecommendedPenalty * 10;

    if (score < bestScore) {
      bestScore = score;
      bestCounts = counts;
    }

    // 7. Short-circuit early once we have a perfectly balanced fresh deck.
    if (
      trial + 1 >= MIN_TRIALS_BEFORE_EARLY_EXIT &&
      absWeight === 0 &&
      !isSameAsPrevious
    ) {
      break;
    }
  }

  const finalCounts = bestCounts ?? createEmptyRoleCounts();
  ensureExactSlots(finalCounts, N, pinnedSet, bannedSet);

  const evaluation = evaluateSetup(finalCounts, N);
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
