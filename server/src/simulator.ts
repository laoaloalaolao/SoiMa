import type {
  AutoStyle,
  BalanceStatus,
  ChatMessage,
  Faction,
  GamePhase,
  RoleId,
  RoomSettings,
  SetupMode,
  TieVoteBehavior,
  WinnerFaction,
} from './types.js';
import {
  ALL_ROLE_IDS,
  DEFAULT_RULE_MODIFIERS,
  createEmptyRoleCounts,
} from './constants.js';
import {
  ROLE_REGISTRY,
  areVillagerPowersDisabled,
  getEffectiveFaction,
  isWolfPackMember,
} from './roles.js';
import { balanceRoles, evaluateSetup } from './balancer.js';
import { RoomManager } from './roomManager.js';
import { GameEngine } from './gameEngine.js';

export interface SimMatchConfig {
  matchId: string;
  playerCount: number;
  style: AutoStyle;
  mode?: SetupMode;
  pinnedRoles?: RoleId[];
  bannedRoles?: RoleId[];
  manualCounts?: Partial<Record<RoleId, number>>;
  eventsEnabled?: boolean;
  eventFrequency?: 'OFF' | 'NORMAL' | 'HIGH';
  revealRoleOnDeath?: boolean;
  tieVoteBehavior?: TieVoteBehavior;
  captureFullLogs?: boolean;
}

export interface SimLogEntry {
  day: number;
  phase: GamePhase;
  type: 'SYSTEM' | 'PUBLIC_CHAT' | 'WOLF_CHAT' | 'NIGHT_ACTION' | 'VOTE_RESULT';
  speakerName?: string;
  speakerRole?: RoleId | null;
  text: string;
}

export interface SimPlayerSummary {
  id: string;
  name: string;
  initialRole: RoleId;
  initialFaction: Faction;
  finalFaction: Faction;
  turnedWerewolf: boolean;
  survived: boolean;
  won: boolean;
  skepticism: number;
  boldness: number;
}

export interface SimBehaviorMetrics {
  wolfFakeSeerClaims: number;
  wolfFakeWitchClaims: number;
  wolfFakeVillagerClaims: number;
  realSeerRevealed: boolean;
  realSeerWolvesFound: number;
  seerClashOccurred: boolean;
  witchSavedCount: number;
  witchDisclosedSave: boolean;
  witchPoisonCount: number;
  witchPoisonHitEvil: boolean;
  villagerTrustStatements: number;
  villagerDoubtStatements: number;
  mayorRevealed: boolean;
  alphaCursed: boolean;
  elderDisabledPowers: boolean;
  tannerLynched: boolean;
  publicChatCount: number;
  wolfChatCount: number;
}

export interface SimMatchResult {
  matchId: string;
  playerCount: number;
  style: AutoStyle;
  roleCounts: Record<RoleId, number>;
  initialWeight: number;
  balanceStatus: BalanceStatus;
  eventsEnabled: boolean;
  revealRoleOnDeath: boolean;
  rounds: number;
  steps: number;
  aborted: boolean;
  winnerFaction: WinnerFaction | 'ABORTED';
  winnerReason: string;
  winnerIds: string[];
  players: SimPlayerSummary[];
  behavior: SimBehaviorMetrics;
  logs: SimLogEntry[];
}

export interface RoleAggregateStats {
  roleId: RoleId;
  name: string;
  faction: Faction;
  weight: number;
  minRecommendedPlayers: number;
  gamesAppeared: number;
  playerInstances: number;
  personalWinRate: number;
  factionWinRateWithRole: number;
  factionWinRateWithoutRole: number;
  marginalLift: number;
  survivalRate: number;
  avgRoundsWhenPresent: number;
}

export interface BucketWinStats {
  label: string;
  games: number;
  villagerWins: number;
  werewolfWins: number;
  neutralWins: number;
  loversWins: number;
  draws: number;
  aborted: number;
  villagerRate: number;
  werewolfRate: number;
  neutralRate: number;
  loversRate: number;
  drawRate: number;
  avgRounds: number;
}

export interface SimulationSummary {
  totalGames: number;
  overall: BucketWinStats;
  byStyle: Record<string, BucketWinStats>;
  byPlayerCount: Record<number, BucketWinStats>;
  roleStats: RoleAggregateStats[];
  behaviorTotals: {
    wolfFakeSeerRate: number;
    seerClashRate: number;
    realSeerRevealRate: number;
    witchSaveRate: number;
    witchDiscloseRate: number;
    witchPoisonAccuracy: number;
    villagerTrustPerGame: number;
    villagerDoubtPerGame: number;
    elderFriendlyFireRate: number;
    alphaCurseRate: number;
    mayorRevealRate: number;
    avgPublicChatsPerGame: number;
    avgWolfChatsPerGame: number;
  };
}

export function simulateMatch(config: SimMatchConfig): SimMatchResult {
  const captureLogs = config.captureFullLogs ?? true;
  const logs: SimLogEntry[] = [];
  const roomManager = new RoomManager();

  const behavior: SimBehaviorMetrics = {
    wolfFakeSeerClaims: 0,
    wolfFakeWitchClaims: 0,
    wolfFakeVillagerClaims: 0,
    realSeerRevealed: false,
    realSeerWolvesFound: 0,
    seerClashOccurred: false,
    witchSavedCount: 0,
    witchDisclosedSave: false,
    witchPoisonCount: 0,
    witchPoisonHitEvil: false,
    villagerTrustStatements: 0,
    villagerDoubtStatements: 0,
    mayorRevealed: false,
    alphaCursed: false,
    elderDisabledPowers: false,
    tannerLynched: false,
    publicChatCount: 0,
    wolfChatCount: 0,
  };

  const engine = new GameEngine({
    roomManager,
    syncSimulationMode: true,
    onSystemMessage: (room, text) => {
      if (captureLogs) {
        logs.push({
          day: room.dayNumber,
          phase: room.phase,
          type: 'SYSTEM',
          text,
        });
      }
    },
    onBotChat: (room, msg: ChatMessage) => {
      const sender = room.players.find((p) => p.id === msg.senderId);
      if (msg.channel === 'PUBLIC') {
        behavior.publicChatCount += 1;
        const lower = msg.text.toLowerCase();
        if (sender && !isWolfPackMember(sender)) {
          if (
            lower.includes('tôi tin') ||
            lower.includes('nghiêng về tin') ||
            lower.includes('theo tiên tri')
          ) {
            behavior.villagerTrustStatements += 1;
          }
          if (
            lower.includes('chưa tin') ||
            lower.includes('cẩn thận sói giả') ||
            lower.includes('chưa tin hẳn') ||
            lower.includes('bẫy sói giả')
          ) {
            behavior.villagerDoubtStatements += 1;
          }
        }
      } else if (msg.channel === 'WEREWOLF') {
        behavior.wolfChatCount += 1;
      }

      if (captureLogs) {
        logs.push({
          day: room.dayNumber,
          phase: room.phase,
          type: msg.channel === 'WEREWOLF' ? 'WOLF_CHAT' : 'PUBLIC_CHAT',
          speakerName: msg.senderName,
          speakerRole: sender?.role ?? null,
          text: msg.text,
        });
      }
    },
  });

  const { room, player: host } = roomManager.createRoom({
    socketId: `sim_host_${config.matchId}`,
    playerName: 'Bot Trưởng Làng',
  });

  for (let i = 1; i < config.playerCount; i += 1) {
    roomManager.addBot(room.roomCode, host.id);
  }

  // Turn host into a bot as well so 100% of seats are driven by BotAI
  host.isBot = true;

  const mode = config.mode ?? (config.manualCounts ? 'MANUAL' : config.pinnedRoles || config.bannedRoles ? 'HYBRID' : 'AUTO');
  let roleCounts: Record<RoleId, number>;
  if (mode === 'MANUAL' && config.manualCounts) {
    roleCounts = { ...createEmptyRoleCounts(), ...config.manualCounts };
  } else {
    const balanced = balanceRoles({
      playerCount: config.playerCount,
      mode,
      style: config.style,
      pinnedRoles: config.pinnedRoles,
      bannedRoles: config.bannedRoles,
    });
    roleCounts = balanced.roleCounts;
  }

  const eventsEnabled = config.eventsEnabled ?? true;
  const eventFrequency = eventsEnabled ? (config.eventFrequency ?? 'NORMAL') : 'OFF';
  const revealRoleOnDeath = config.revealRoleOnDeath ?? false;
  const tieVoteBehavior = config.tieVoteBehavior ?? 'NO_LYNCH';

  const partialSettings: Partial<RoomSettings> = {
    setupMode: 'MANUAL',
    autoStyle: config.style,
    roleCounts,
    revealRoleOnDeath,
    tieVoteBehavior,
    eventFrequency,
    rules: {
      ...DEFAULT_RULE_MODIFIERS,
      eventsEnabled,
    },
  };
  roomManager.updateSettings(room.roomCode, host.id, partialSettings);

  const setupEval = evaluateSetup(room.settings.roleCounts, config.playerCount);
  engine.startGame(room, host.id);

  // Snapshot initial roles & personalities
  const initialRoles = new Map<string, RoleId>();
  const initialFactions = new Map<string, Faction>();
  for (const p of room.players) {
    const r = p.role ?? 'VILLAGER';
    initialRoles.set(p.id, r);
    initialFactions.set(p.id, ROLE_REGISTRY[r].faction);
  }

  let steps = 0;
  let lastLoggedNight = 0;
  let lastLoggedVoteDay = 0;
  const MAX_STEPS = 2000;

  while (room.phase !== 'GAME_OVER' && steps < MAX_STEPS) {
    steps += 1;
    const prevPhase = room.phase;
    const prevDay = room.dayNumber;

    const progressed = engine.stepSimulation(room);

    // Capture compact night resolution summary right when entering MORNING_ANNOUNCEMENT
    if (
      captureLogs &&
      room.phase === 'MORNING_ANNOUNCEMENT' &&
      room.dayNumber !== lastLoggedNight &&
      room.nightState
    ) {
      lastLoggedNight = room.dayNumber;
      const ns = room.nightState;
      const nameOf = (id: string | null | undefined) =>
        id ? (room.players.find((p) => p.id === id)?.name ?? id) : null;
      const parts: string[] = [];
      if (ns.bodyguardTargetId) parts.push(`Bảo Vệ giữ: ${nameOf(ns.bodyguardTargetId)}`);
      if (ns.silencerTargetId) parts.push(`Pháp Sư Câm khóa: ${nameOf(ns.silencerTargetId)}`);
      if (ns.bittenPlayerIds.length > 0) {
        parts.push(`Sói cắn: ${ns.bittenPlayerIds.map((id) => nameOf(id)).join(', ')}`);
      }
      if (ns.alphaCurseUsedTonight && ns.alphaCurseTargetId) {
        parts.push(`Sói Nguyền hóa Sói: ${nameOf(ns.alphaCurseTargetId)}`);
      }
      if (ns.whiteWolfTargetId) parts.push(`Sói Trắng cắn: ${nameOf(ns.whiteWolfTargetId)}`);
      if (ns.witchSavedTargetId) parts.push(`Phù Thủy cứu: ${nameOf(ns.witchSavedTargetId)}`);
      if (ns.witchPoisonTargetId) parts.push(`Phù Thủy độc: ${nameOf(ns.witchPoisonTargetId)}`);
      if (ns.serialKillerTargetId) parts.push(`Sát Nhân giết: ${nameOf(ns.serialKillerTargetId)}`);
      if (ns.arsonistAction === 'DOUSE' && ns.arsonistTargetId) {
        parts.push(`Phóng Hỏa tẩm xăng: ${nameOf(ns.arsonistTargetId)}`);
      } else if (ns.arsonistAction === 'IGNITE') {
        parts.push('Phóng Hỏa CHÂM LỬA!');
      }
      if (ns.piperTargetIds.length > 0) {
        parts.push(`Thổi Sáo mê hoặc: ${ns.piperTargetIds.map((id) => nameOf(id)).join(', ')}`);
      }
      if (parts.length > 0) {
        logs.push({
          day: room.dayNumber,
          phase: 'MORNING_ANNOUNCEMENT',
          type: 'NIGHT_ACTION',
          text: parts.join(' | '),
        });
      }
    }

    // Capture vote summary (both normal VOTE_RESULT and instant GAME_OVER lynches like Tanner/Executioner!)
    const currentPhaseAfterStep = room.phase as GamePhase;
    if (
      captureLogs &&
      (currentPhaseAfterStep === 'VOTE_RESULT' ||
        (currentPhaseAfterStep === 'GAME_OVER' && prevPhase === 'DAY_VOTING')) &&
      room.dayNumber !== lastLoggedVoteDay &&
      room.voteResult
    ) {
      lastLoggedVoteDay = room.dayNumber;
      const tallyStr = Object.entries(room.voteResult.tally)
        .map(([tid, cnt]) => {
          const n = room.players.find((p) => p.id === tid)?.name ?? tid;
          return `${n}: ${cnt}`;
        })
        .join(', ');
      logs.push({
        day: room.dayNumber,
        phase: 'VOTE_RESULT',
        type: 'VOTE_RESULT',
        text: `[Phiếu] ${tallyStr || 'Không ai nhận phiếu'} (Bỏ qua: ${room.voteResult.skipVotes}) => ${room.voteResult.message}`,
      });
    }

    if (!progressed && room.phase === prevPhase && room.dayNumber === prevDay) {
      break;
    }
  }

  // Extract behavioral stats from BotAI memory BEFORE disposing!
  const mem = engine.botAI.getMemory(room);
  for (const [cid, claim] of mem.claims.entries()) {
    const p = room.players.find((pl) => pl.id === cid);
    if (!p) continue;
    const initRole = initialRoles.get(cid);
    const wasWolf = Boolean(initRole && ROLE_REGISTRY[initRole].isWolfPack) || p.turnedWerewolf;
    if (wasWolf) {
      if (claim.role === 'SEER') behavior.wolfFakeSeerClaims += 1;
      else if (claim.role === 'WITCH') behavior.wolfFakeWitchClaims += 1;
      else if (claim.role === 'VILLAGER') behavior.wolfFakeVillagerClaims += 1;
    }
  }

  const seerPlayer = room.players.find((p) => initialRoles.get(p.id) === 'SEER');
  if (seerPlayer) {
    behavior.realSeerRevealed = mem.claims.get(seerPlayer.id)?.role === 'SEER';
    behavior.realSeerWolvesFound = seerPlayer.seerHistory.filter((h) => h.isWerewolf).length;
  }
  const seerClaimants = Array.from(mem.claims.values()).filter((c) => c.role === 'SEER');
  behavior.seerClashOccurred = seerClaimants.length >= 2;

  const witchPlayer = room.players.find((p) => initialRoles.get(p.id) === 'WITCH');
  if (witchPlayer) {
    const witchBrain = mem.brains.get(witchPlayer.id);
    if (witchBrain) {
      behavior.witchSavedCount = witchBrain.witchSavedHistory.length;
      behavior.witchDisclosedSave = mem.witchSaveReports.some(
        (r) => r.speakerId === witchPlayer.id,
      );
      behavior.witchPoisonCount = witchBrain.witchPoisonedHistory.length;
      for (const po of witchBrain.witchPoisonedHistory) {
        const victim = room.players.find((p) => p.id === po.targetId);
        if (victim && getEffectiveFaction(victim) !== 'VILLAGER') {
          behavior.witchPoisonHitEvil = true;
        }
      }
    }
  }

  behavior.mayorRevealed = room.revealedMayorId !== null;
  behavior.alphaCursed = room.players.some(
    (p) => p.turnedWerewolf && initialRoles.get(p.id) !== 'CURSED',
  );
  behavior.elderDisabledPowers =
    room.villagerPowersDisabledFromNight !== null || areVillagerPowersDisabled(room);
  behavior.tannerLynched = room.tannerWinnerId !== null;

  const aborted = room.phase !== 'GAME_OVER' || !room.winner;
  const winnerFaction: WinnerFaction | 'ABORTED' = aborted
    ? 'ABORTED'
    : room.winner!.faction;
  const winnerIds = aborted ? [] : (room.winner!.winnerIds ?? []);
  const winnerIdSet = new Set(winnerIds);

  const playerSummaries: SimPlayerSummary[] = room.players.map((p) => {
    const initRole = initialRoles.get(p.id) ?? 'VILLAGER';
    const initFac = initialFactions.get(p.id) ?? 'VILLAGER';
    const finalFac = getEffectiveFaction(p);
    const brain = mem.brains.get(p.id);
    const won =
      !aborted &&
      winnerFaction !== 'DRAW' &&
      (winnerIdSet.size > 0
        ? winnerIdSet.has(p.id)
        : finalFac === winnerFaction);
    return {
      id: p.id,
      name: p.name,
      initialRole: initRole,
      initialFaction: initFac,
      finalFaction: finalFac,
      turnedWerewolf: p.turnedWerewolf,
      survived: p.isAlive,
      won,
      skepticism: Math.round((brain?.personality.skepticism ?? 0.5) * 100) / 100,
      boldness: Math.round((brain?.personality.boldness ?? 0.5) * 100) / 100,
    };
  });

  const result: SimMatchResult = {
    matchId: config.matchId,
    playerCount: config.playerCount,
    style: config.style,
    roleCounts: { ...room.settings.roleCounts },
    initialWeight: setupEval.totalWeight,
    balanceStatus: setupEval.balanceStatus,
    eventsEnabled,
    revealRoleOnDeath,
    rounds: room.dayNumber,
    steps,
    aborted,
    winnerFaction,
    winnerReason: aborted ? 'ABORTED (MAX_STEPS)' : room.winner!.reason,
    winnerIds,
    players: playerSummaries,
    behavior,
    logs,
  };

  engine.disposeRoom(room);
  roomManager.dispose();

  return result;
}

function buildBucket(label: string, matches: SimMatchResult[]): BucketWinStats {
  const games = matches.length;
  let villagerWins = 0;
  let werewolfWins = 0;
  let neutralWins = 0;
  let loversWins = 0;
  let draws = 0;
  let aborted = 0;
  let totalRounds = 0;

  for (const m of matches) {
    totalRounds += m.rounds;
    if (m.winnerFaction === 'VILLAGER') villagerWins += 1;
    else if (m.winnerFaction === 'WEREWOLF') werewolfWins += 1;
    else if (m.winnerFaction === 'NEUTRAL') neutralWins += 1;
    else if (m.winnerFaction === 'LOVERS') loversWins += 1;
    else if (m.winnerFaction === 'DRAW') draws += 1;
    else aborted += 1;
  }

  const denom = Math.max(1, games);
  const pct = (n: number) => Math.round((n / denom) * 1000) / 10;
  return {
    label,
    games,
    villagerWins,
    werewolfWins,
    neutralWins,
    loversWins,
    draws,
    aborted,
    villagerRate: pct(villagerWins),
    werewolfRate: pct(werewolfWins),
    neutralRate: pct(neutralWins),
    loversRate: pct(loversWins),
    drawRate: pct(draws),
    avgRounds: Math.round((totalRounds / denom) * 100) / 100,
  };
}

export function aggregateSimulations(matches: SimMatchResult[]): SimulationSummary {
  const overall = buildBucket('OVERALL', matches);

  const byStyle: Record<string, BucketWinStats> = {};
  for (const style of ['BASIC', 'TACTICAL', 'CHAOS'] as const) {
    const subset = matches.filter((m) => m.style === style);
    if (subset.length > 0) {
      byStyle[style] = buildBucket(style, subset);
    }
  }

  const byPlayerCount: Record<number, BucketWinStats> = {};
  const counts = Array.from(new Set(matches.map((m) => m.playerCount))).sort((a, b) => a - b);
  for (const n of counts) {
    byPlayerCount[n] = buildBucket(`${n}P`, matches.filter((m) => m.playerCount === n));
  }

  const roleStats: RoleAggregateStats[] = ALL_ROLE_IDS.map((roleId) => {
    const def = ROLE_REGISTRY[roleId];
    const gamesWith = matches.filter((m) => (m.roleCounts[roleId] ?? 0) > 0);
    const minRec = def.minRecommendedPlayers ?? 5;
    // Compare against eligible games of >= minRec players so marginal lift is fair!
    const eligibleWithout = matches.filter(
      (m) => (m.roleCounts[roleId] ?? 0) === 0 && m.playerCount >= minRec,
    );

    let playerInstances = 0;
    let personalWins = 0;
    let survivedCount = 0;
    let factionWinsWith = 0;
    let totalRoundsWith = 0;

    for (const m of gamesWith) {
      totalRoundsWith += m.rounds;
      if (m.winnerFaction === def.faction) {
        factionWinsWith += 1;
      }
      for (const p of m.players) {
        if (p.initialRole === roleId) {
          playerInstances += 1;
          if (p.won) personalWins += 1;
          if (p.survived) survivedCount += 1;
        }
      }
    }

    let factionWinsWithout = 0;
    for (const m of eligibleWithout) {
      if (m.winnerFaction === def.faction) {
        factionWinsWithout += 1;
      }
    }

    const gw = Math.max(1, gamesWith.length);
    const gwo = Math.max(1, eligibleWithout.length);
    const pi = Math.max(1, playerInstances);
    const fwWith = gamesWith.length > 0 ? Math.round((factionWinsWith / gw) * 1000) / 10 : 0;
    const fwWithout =
      eligibleWithout.length > 0 ? Math.round((factionWinsWithout / gwo) * 1000) / 10 : 0;

    return {
      roleId,
      name: def.name,
      faction: def.faction,
      weight: def.weight,
      minRecommendedPlayers: minRec,
      gamesAppeared: gamesWith.length,
      playerInstances,
      personalWinRate: playerInstances > 0 ? Math.round((personalWins / pi) * 1000) / 10 : 0,
      factionWinRateWithRole: fwWith,
      factionWinRateWithoutRole: fwWithout,
      marginalLift: Math.round((fwWith - fwWithout) * 10) / 10,
      survivalRate: playerInstances > 0 ? Math.round((survivedCount / pi) * 1000) / 10 : 0,
      avgRoundsWhenPresent: gamesWith.length > 0 ? Math.round((totalRoundsWith / gw) * 100) / 100 : 0,
    };
  });

  // Behavior averages
  const n = Math.max(1, matches.length);
  const seerGames = matches.filter((m) => (m.roleCounts.SEER ?? 0) > 0);
  const witchGames = matches.filter((m) => (m.roleCounts.WITCH ?? 0) > 0);
  const elderGames = matches.filter((m) => (m.roleCounts.ELDER ?? 0) > 0);
  const alphaGames = matches.filter((m) => (m.roleCounts.ALPHA_WOLF ?? 0) > 0);
  const mayorGames = matches.filter((m) => (m.roleCounts.MAYOR ?? 0) > 0);
  const witchSavedGames = witchGames.filter((m) => m.behavior.witchSavedCount > 0);
  const witchPoisonedGames = witchGames.filter((m) => m.behavior.witchPoisonCount > 0);

  const pctOf = (num: number, den: number) =>
    den > 0 ? Math.round((num / den) * 1000) / 10 : 0;

  return {
    totalGames: matches.length,
    overall,
    byStyle,
    byPlayerCount,
    roleStats,
    behaviorTotals: {
      wolfFakeSeerRate: pctOf(
        seerGames.filter((m) => m.behavior.wolfFakeSeerClaims > 0).length,
        seerGames.length,
      ),
      seerClashRate: pctOf(
        seerGames.filter((m) => m.behavior.seerClashOccurred).length,
        seerGames.length,
      ),
      realSeerRevealRate: pctOf(
        seerGames.filter((m) => m.behavior.realSeerRevealed).length,
        seerGames.length,
      ),
      witchSaveRate: pctOf(witchSavedGames.length, witchGames.length),
      witchDiscloseRate: pctOf(
        witchSavedGames.filter((m) => m.behavior.witchDisclosedSave).length,
        witchSavedGames.length,
      ),
      witchPoisonAccuracy: pctOf(
        witchPoisonedGames.filter((m) => m.behavior.witchPoisonHitEvil).length,
        witchPoisonedGames.length,
      ),
      villagerTrustPerGame:
        Math.round(
          (matches.reduce((s, m) => s + m.behavior.villagerTrustStatements, 0) / n) * 100,
        ) / 100,
      villagerDoubtPerGame:
        Math.round(
          (matches.reduce((s, m) => s + m.behavior.villagerDoubtStatements, 0) / n) * 100,
        ) / 100,
      elderFriendlyFireRate: pctOf(
        elderGames.filter((m) => m.behavior.elderDisabledPowers).length,
        elderGames.length,
      ),
      alphaCurseRate: pctOf(
        alphaGames.filter((m) => m.behavior.alphaCursed).length,
        alphaGames.length,
      ),
      mayorRevealRate: pctOf(
        mayorGames.filter((m) => m.behavior.mayorRevealed).length,
        mayorGames.length,
      ),
      avgPublicChatsPerGame:
        Math.round(
          (matches.reduce((s, m) => s + m.behavior.publicChatCount, 0) / n) * 100,
        ) / 100,
      avgWolfChatsPerGame:
        Math.round(
          (matches.reduce((s, m) => s + m.behavior.wolfChatCount, 0) / n) * 100,
        ) / 100,
    },
  };
}
