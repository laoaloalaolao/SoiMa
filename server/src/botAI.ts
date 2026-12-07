import { randomInt } from 'node:crypto';
import type {
  DeathEvent,
  GamePhase,
  PlayerState,
  RoleId,
  RoomStateInternal,
} from './types.js';
import {
  ROLE_REGISTRY,
  areVillagerPowersDisabled,
  getEffectiveFaction,
  isActiveSeer,
  isMixedFactionLovers,
  isWolfPackMember,
} from './roles.js';

export type BotChatEmitter = (
  room: RoomStateInternal,
  channel: 'PUBLIC' | 'WEREWOLF',
  sender: PlayerState,
  text: string,
) => void;

export interface PublicRoleClaim {
  claimantId: string;
  role: RoleId;
  dayClaimed: number;
  strength: number;
}

export interface SeerPublicReport {
  speakerId: string;
  day: number;
  targetId: string;
  isWerewolf: boolean;
  checkDay: number;
}

export interface WitchSavePublicReport {
  speakerId: string;
  day: number;
  savedTargetId: string;
  saveNight: number;
}

export interface WitchPoisonPublicReport {
  speakerId: string;
  day: number;
  poisonedTargetId: string;
  poisonNight: number;
}

export interface DetectivePublicReport {
  speakerId: string;
  day: number;
  targetIds: [string, string];
  sameFaction: boolean;
  checkDay: number;
}

export interface MediumPublicReport {
  speakerId: string;
  day: number;
  deadTargetId: string;
  role: RoleId;
  isWolf: boolean;
}

export interface BodyguardPublicReport {
  speakerId: string;
  day: number;
  protectedTargetId: string;
  night: number;
}

export interface VoteRecord {
  day: number;
  votes: Record<string, string>;
  lynchedId: string | null;
  lynchedRole: RoleId | null;
}

export interface BotPersonality {
  skepticism: number; // 0.15 (trusting) -> 0.85 (very skeptical)
  boldness: number; // 0.15 (cautious/hidden) -> 0.85 (aggressive/vocal)
  analytical: number; // 0.45 -> 1.0
  biasSeed: Map<string, number>; // small per-player gut variance (-6..+6)
}

export interface BotBrain {
  playerId: string;
  personality: BotPersonality;
  suspicion: Map<string, number>; // -100 (confirmed town) .. +100 (confirmed evil)
  trustInClaimant: Map<string, number>; // 0 .. 1
  plannedFakeRole: RoleId;
  hasRevealedRole: boolean;
  disclosedKeys: Set<string>;
  witchSavedHistory: Array<{ night: number; targetId: string }>;
  witchBittenHistory: Array<{ night: number; targetIds: string[] }>;
  witchPoisonedHistory: Array<{ night: number; targetId: string }>;
  bgProtectHistory: Array<{ night: number; targetId: string }>;
  fakeSeerHistory: Array<{ day: number; targetId: string; isWerewolf: boolean }>;
  tannerAggroTargetId: string | null;
}

export interface WolfPackMemory {
  knownRoles: Map<string, RoleId>;
  suspectedImmuneIds: Set<string>;
  fakeSeerWolfId: string | null;
  fakeWitchWolfId: string | null;
  coordinatedTargets: string[];
  coordinatedNight: number;
}

export interface RoomAIMemory {
  roomCode: string;
  brains: Map<string, BotBrain>;
  claims: Map<string, PublicRoleClaim>;
  seerReports: SeerPublicReport[];
  witchSaveReports: WitchSavePublicReport[];
  witchPoisonReports: WitchPoisonPublicReport[];
  detectiveReports: DetectivePublicReport[];
  mediumReports: MediumPublicReport[];
  bodyguardReports: BodyguardPublicReport[];
  accusationsToday: Map<string, string[]>; // targetId -> accuserIds
  moonClearedIds: Set<string>;
  ghostWhisperPairs: Array<[string, string]>;
  nightDeathsByNight: Map<number, string[]>;
  peacefulNights: Set<number>;
  foggyNights: Set<number>;
  neutralKillerLoose: boolean;
  voteHistory: VoteRecord[];
  revealedDeadRoles: Map<string, RoleId>;
  revealedDeadDay: Map<string, number>;
  charmedExposedIds: Set<string>;
  piperAlertActive: boolean;
  wolfPack: WolfPackMemory;
  lastProcessedDiscussionDay: number;
  humanReactDay: number;
  humanReactCountToday: number;
}

function normalizeVi(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase();
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function findMentionedPlayers(
  rawText: string,
  candidates: readonly PlayerState[],
): PlayerState[] {
  const normText = normalizeVi(rawText);
  // Match longest names first with word-boundary checks so short names (e.g. "An") never match "ban"/"dan"
  const sorted = [...candidates].sort((a, b) => b.name.length - a.name.length);
  const found: Array<{ player: PlayerState; idx: number }> = [];
  for (const p of sorted) {
    const normName = normalizeVi(p.name).trim();
    if (!normName) continue;
    const regex = new RegExp(`(^|[^a-z0-9])${escapeRegExp(normName)}($|[^a-z0-9])`);
    const match = regex.exec(normText);
    if (match) {
      found.push({ player: p, idx: match.index });
    }
  }
  found.sort((a, b) => a.idx - b.idx);
  return found.map((x) => x.player);
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function randFloat(min = 0, max = 1): number {
  return min + (randomInt(0, 10000) / 10000) * (max - min);
}

function pickRandom<T>(arr: readonly T[]): T | undefined {
  if (arr.length === 0) return undefined;
  return arr[randomInt(0, arr.length)];
}

function shuffleArray<T>(arr: readonly T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = randomInt(0, i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function getLoverPartnerId(room: RoomStateInternal, playerId: string): string | null {
  if (!room.lovers) return null;
  if (room.lovers[0] === playerId) return room.lovers[1];
  if (room.lovers[1] === playerId) return room.lovers[0];
  return null;
}

function isInMixedLovers(room: RoomStateInternal, playerId: string): boolean {
  if (!room.lovers || !room.lovers.includes(playerId)) return false;
  return isMixedFactionLovers(room);
}

function roleExistsInDeck(room: RoomStateInternal, role: RoleId): boolean {
  if (room.settings.rules.hideExactRoleList) return true;
  return (room.settings.roleCounts[role] ?? 0) > 0;
}

function getLiving(room: RoomStateInternal): PlayerState[] {
  return room.players.filter((p) => p.isAlive);
}

function getPlayerById(room: RoomStateInternal, id: string | null | undefined): PlayerState | null {
  if (!id) return null;
  return room.players.find((p) => p.id === id) ?? null;
}

export class BotAIManager {
  private memories = new Map<string, RoomAIMemory>();

  public disposeRoom(roomCode: string): void {
    this.memories.delete(roomCode.trim().toUpperCase());
  }

  public initRoom(room: RoomStateInternal): RoomAIMemory {
    const brains = new Map<string, BotBrain>();
    const livingWolves = room.players.filter((p) => isWolfPackMember(p));

    // Pick at most 1 wolf to potentially fake-claim Seer (if Seer exists in deck)
    let fakeSeerWolfId: string | null = null;
    if (livingWolves.length > 0 && roleExistsInDeck(room, 'SEER')) {
      // Prefer WOLF_SEER or SHADOW_WOLF or a random regular wolf (not WHITE_WOLF unless sole candidate)
      const packCandidates = livingWolves.filter((w) => w.role !== 'WHITE_WOLF');
      const preferred =
        packCandidates.find((w) => w.role === 'WOLF_SEER') ??
        packCandidates.find((w) => w.role === 'SHADOW_WOLF') ??
        pickRandom(packCandidates);
      if (preferred) {
        fakeSeerWolfId = preferred.id;
      }
    }

    for (const p of room.players) {
      const biasSeed = new Map<string, number>();
      for (const other of room.players) {
        if (other.id !== p.id) {
          biasSeed.set(other.id, randFloat(-6, 6));
        }
      }
      const personality: BotPersonality = {
        skepticism: randFloat(0.18, 0.85),
        boldness: randFloat(0.2, 0.85),
        analytical: randFloat(0.55, 1.0),
        biasSeed,
      };

      const plannedFakeRole = this.chooseInitialFakeRole(room, p, fakeSeerWolfId);
      brains.set(p.id, {
        playerId: p.id,
        personality,
        suspicion: new Map(),
        trustInClaimant: new Map(),
        plannedFakeRole,
        hasRevealedRole: false,
        disclosedKeys: new Set(),
        witchSavedHistory: [],
        witchBittenHistory: [],
        witchPoisonedHistory: [],
        bgProtectHistory: [],
        fakeSeerHistory: [],
        tannerAggroTargetId: null,
      });
    }

    const mem: RoomAIMemory = {
      roomCode: room.roomCode,
      brains,
      claims: new Map(),
      seerReports: [],
      witchSaveReports: [],
      witchPoisonReports: [],
      detectiveReports: [],
      mediumReports: [],
      bodyguardReports: [],
      accusationsToday: new Map(),
      moonClearedIds: new Set(),
      ghostWhisperPairs: [],
      nightDeathsByNight: new Map(),
      peacefulNights: new Set(),
      foggyNights: new Set(),
      neutralKillerLoose: false,
      voteHistory: [],
      revealedDeadRoles: new Map(),
      revealedDeadDay: new Map(),
      charmedExposedIds: new Set(),
      piperAlertActive: false,
      wolfPack: {
        knownRoles: new Map(),
        suspectedImmuneIds: new Set(),
        fakeSeerWolfId,
        fakeWitchWolfId: null,
        coordinatedTargets: [],
        coordinatedNight: 0,
      },
      lastProcessedDiscussionDay: 0,
      humanReactDay: 0,
      humanReactCountToday: 0,
    };

    this.memories.set(room.roomCode.trim().toUpperCase(), mem);
    return mem;
  }

  public getMemory(room: RoomStateInternal): RoomAIMemory {
    const key = room.roomCode.trim().toUpperCase();
    const existing = this.memories.get(key);
    if (existing) {
      // Ensure any dynamically added players have a brain
      for (const p of room.players) {
        if (!existing.brains.has(p.id)) {
          existing.brains.set(p.id, {
            playerId: p.id,
            personality: {
              skepticism: randFloat(0.2, 0.8),
              boldness: randFloat(0.25, 0.8),
              analytical: randFloat(0.6, 1.0),
              biasSeed: new Map(),
            },
            suspicion: new Map(),
            trustInClaimant: new Map(),
            plannedFakeRole: 'VILLAGER',
            hasRevealedRole: false,
            disclosedKeys: new Set(),
            witchSavedHistory: [],
            witchBittenHistory: [],
            witchPoisonedHistory: [],
            bgProtectHistory: [],
            fakeSeerHistory: [],
            tannerAggroTargetId: null,
          });
        }
      }
      return existing;
    }
    return this.initRoom(room);
  }

  private chooseInitialFakeRole(
    room: RoomStateInternal,
    player: PlayerState,
    fakeSeerWolfId: string | null,
  ): RoleId {
    if (!player.role) return 'VILLAGER';
    if (isWolfPackMember(player)) {
      if (player.id === fakeSeerWolfId && randFloat() < 0.65) {
        return 'SEER';
      }
      const plausibleCovers: RoleId[] = [];
      if (roleExistsInDeck(room, 'VILLAGER')) plausibleCovers.push('VILLAGER', 'VILLAGER', 'VILLAGER');
      if (roleExistsInDeck(room, 'BODYGUARD')) plausibleCovers.push('BODYGUARD');
      if (roleExistsInDeck(room, 'MEDIUM')) plausibleCovers.push('MEDIUM');
      if (roleExistsInDeck(room, 'HUNTER')) plausibleCovers.push('HUNTER');
      return pickRandom(plausibleCovers) ?? 'VILLAGER';
    }
    if (getEffectiveFaction(player) === 'NEUTRAL') {
      if (player.role === 'TANNER') {
        return roleExistsInDeck(room, 'VILLAGER') ? 'VILLAGER' : 'HUNTER';
      }
      const covers: RoleId[] = ['VILLAGER', 'VILLAGER'];
      if (roleExistsInDeck(room, 'BODYGUARD')) covers.push('BODYGUARD');
      if (roleExistsInDeck(room, 'MEDIUM')) covers.push('MEDIUM');
      return pickRandom(covers) ?? 'VILLAGER';
    }
    if (player.role === 'CURSED') {
      return 'VILLAGER';
    }
    return player.role;
  }

  private refreshThreatFlags(room: RoomStateInternal, mem: RoomAIMemory): void {
    if (mem.piperAlertActive && this.deadRoleRevealed(mem, 'PIPER')) {
      mem.piperAlertActive = false;
    }
    if (mem.neutralKillerLoose) {
      const skPossible = roleExistsInDeck(room, 'SERIAL_KILLER') && !this.deadRoleRevealed(mem, 'SERIAL_KILLER');
      const arsPossible = roleExistsInDeck(room, 'ARSONIST') && !this.deadRoleRevealed(mem, 'ARSONIST');
      if (!skPossible && !arsPossible) {
        mem.neutralKillerLoose = false;
      }
    }
  }

  public onDayDiscussionStarted(room: RoomStateInternal): void {
    const mem = this.getMemory(room);
    mem.accusationsToday.clear();
    mem.humanReactDay = room.dayNumber;
    mem.humanReactCountToday = 0;
    this.refreshThreatFlags(room, mem);
  }

  // =========================================================================
  // GAME ENGINE EVENT HOOKS (Strict Public Information Ingestion)
  // =========================================================================

  public onMoonRevealedInnocent(room: RoomStateInternal, playerId: string): void {
    const mem = this.getMemory(room);
    mem.moonClearedIds.add(playerId);
  }

  public onGhostWhisperPair(room: RoomStateInternal, pair: [string, string]): void {
    const mem = this.getMemory(room);
    mem.ghostWhisperPairs.push(pair);
  }

  public onMorningResolved(room: RoomStateInternal, deaths: DeathEvent[]): void {
    const mem = this.getMemory(room);
    const deadIds = deaths.map((d) => d.playerId);
    mem.nightDeathsByNight.set(room.dayNumber, deadIds);
    if (deadIds.length === 0) {
      mem.peacefulNights.add(room.dayNumber);
    }
    if (room.activeEvent?.id === 'FOGGY_NIGHT') {
      mem.foggyNights.add(room.dayNumber);
    }

    // Wolves deduce immune bite target (Serial Killer / Elder / Cursed) if bitten target survived without death!
    const ns = room.nightState;
    if (ns && ns.bittenPlayerIds.length > 0 && !(room.dayNumber === 1 && room.settings.rules.noFirstNightKill)) {
      for (const bittenId of ns.bittenPlayerIds) {
        const victim = getPlayerById(room, bittenId);
        if (
          victim &&
          victim.isAlive &&
          !isWolfPackMember(victim) &&
          !deadIds.includes(bittenId) &&
          bittenId !== ns.alphaCurseTargetId
        ) {
          // Could be BG/Witch save OR Serial Killer immunity OR Elder 2nd life -> track for wolves!
          mem.wolfPack.suspectedImmuneIds.add(bittenId);
        }
      }
    }

    // Detect if a solo neutral killer (SK / Arsonist) is loose when unexplained multi-kills happen
    if (
      deadIds.length >= 2 &&
      room.activeEvent?.id !== 'BLOOD_MOON' &&
      room.wolfDoubleBiteNight !== room.dayNumber &&
      (roleExistsInDeck(room, 'SERIAL_KILLER') || roleExistsInDeck(room, 'ARSONIST'))
    ) {
      mem.neutralKillerLoose = true;
    }

    if (room.settings.revealRoleOnDeath) {
      for (const d of deaths) {
        const p = getPlayerById(room, d.playerId);
        if (p?.role) {
          mem.revealedDeadRoles.set(p.id, p.role);
          mem.revealedDeadDay.set(p.id, room.dayNumber);
        }
      }
    }

    this.refreshThreatFlags(room, mem);
    this.recomputeAllSuspicion(room, mem);
  }

  public onVoteResolved(room: RoomStateInternal): void {
    const mem = this.getMemory(room);
    const votesObj: Record<string, string> = {};
    if (!room.settings.rules.anonymousVoting) {
      for (const [voterId, targetId] of room.dayVotes.entries()) {
        votesObj[voterId] = targetId;
      }
    }

    const lynchedId = room.voteResult?.lynchedId ?? null;
    const lynchedPlayer = getPlayerById(room, lynchedId);
    const revealedRole =
      lynchedPlayer && room.settings.revealRoleOnDeath ? lynchedPlayer.role : null;

    if (lynchedId && revealedRole) {
      mem.revealedDeadRoles.set(lynchedId, revealedRole);
      mem.revealedDeadDay.set(lynchedId, room.dayNumber);
    }

    mem.voteHistory.push({
      day: room.dayNumber,
      votes: votesObj,
      lynchedId,
      lynchedRole: revealedRole,
    });

    this.refreshThreatFlags(room, mem);
    this.recomputeAllSuspicion(room, mem);
  }

  public onPublicChatMessage(
    room: RoomStateInternal,
    speakerId: string,
    text: string,
  ): void {
    const mem = this.getMemory(room);
    const norm = normalizeVi(text);
    const otherPlayers = room.players.filter((p) => p.id !== speakerId);
    const mentioned = findMentionedPlayers(text, otherPlayers);

    // Diacritic-insensitive Vietnamese + English self-claim detector
    const hasSelfClaimCue =
      /\b(toi la|minh la|mk la|tao la|em la|t la|nhan|lo vai|i am|im)\b/.test(norm);

    const isSeerSelfClaim =
      hasSelfClaimCue && /\b(tien tri|seer|tt|tap su tien tri)\b/.test(norm) && !/\b(khong phai|ko phai|k phai)\s+(tien tri|seer)\b/.test(norm);
    const isWitchSelfClaim =
      hasSelfClaimCue && /\b(phu thuy|witch)\b/.test(norm) && !/\b(khong phai|ko phai|k phai)\s+(phu thuy|witch)\b/.test(norm);
    const isBgSelfClaim =
      hasSelfClaimCue && /\b(bao ve|bodyguard|bg)\b/.test(norm);
    const isDetSelfClaim =
      hasSelfClaimCue && /\b(tham tu|detective)\b/.test(norm);
    const isMedSelfClaim =
      hasSelfClaimCue && /\b(co dong|medium)\b/.test(norm);
    const isHunterSelfClaim =
      hasSelfClaimCue && /\b(tho san|hunter)\b/.test(norm);
    const isElderSelfClaim =
      hasSelfClaimCue && /\b(gia lang|elder)\b/.test(norm);
    const isVillagerSelfClaim =
      hasSelfClaimCue && /\b(dan lang|dan thuong|dan vo toi|villager)\b/.test(norm);

    if (isSeerSelfClaim) {
      this.registerClaim(mem, speakerId, 'SEER', room.dayNumber, 0.85);
    } else if (isWitchSelfClaim) {
      this.registerClaim(mem, speakerId, 'WITCH', room.dayNumber, 0.85);
    } else if (isBgSelfClaim) {
      this.registerClaim(mem, speakerId, 'BODYGUARD', room.dayNumber, 0.78);
    } else if (isDetSelfClaim) {
      this.registerClaim(mem, speakerId, 'DETECTIVE', room.dayNumber, 0.78);
    } else if (isMedSelfClaim) {
      this.registerClaim(mem, speakerId, 'MEDIUM', room.dayNumber, 0.78);
    } else if (isHunterSelfClaim) {
      this.registerClaim(mem, speakerId, 'HUNTER', room.dayNumber, 0.78);
    } else if (isElderSelfClaim) {
      this.registerClaim(mem, speakerId, 'ELDER', room.dayNumber, 0.8);
    } else if (isVillagerSelfClaim) {
      this.registerClaim(mem, speakerId, 'VILLAGER', room.dayNumber, 0.5);
    }

    const speakerClaimRole = mem.claims.get(speakerId)?.role;

    // Parse Seer inspection reports ONLY when speaker has actually claimed SEER!
    // Split clauses so multi-target disclosures ("dem 1 soi A la dan, dem 2 soi B la soi") parse accurately.
    if (speakerClaimRole === 'SEER' && mentioned.length > 0) {
      const clauses = text
        .split(/[,;.\n!?]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      for (const clause of clauses) {
        const clauseNorm = normalizeVi(clause);
        const clauseTargets = findMentionedPlayers(clause, otherPlayers);
        if (clauseTargets.length === 0) continue;

        const negatesWolf = /\b(khong|ko|k|chua)\s+(phai\s+)?(la\s+)?(ma\s+)?soi\b/.test(clauseNorm);
        const saysGood =
          negatesWolf ||
          /\b(la dan|phe thien|nguoi tot|dan thien|vo toi|thien|good|innocent)\b/.test(clauseNorm);
        const saysWolf =
          !negatesWolf &&
          /\b(la soi|la ma soi|ma soi|phe ac|wolf|werewolf)\b/.test(clauseNorm);

        if (saysWolf || saysGood) {
          const dayMatch = /\bdem\s*(\d+)\b/.exec(clauseNorm);
          const checkDay = dayMatch ? Math.max(1, Math.min(room.dayNumber, Number(dayMatch[1]))) : room.dayNumber;
          const target = clauseTargets[0];
          const alreadyLogged = mem.seerReports.some(
            (r) => r.speakerId === speakerId && r.targetId === target.id && r.checkDay === checkDay,
          );
          if (!alreadyLogged) {
            mem.seerReports.push({
              speakerId,
              day: room.dayNumber,
              targetId: target.id,
              isWerewolf: saysWolf,
              checkDay,
            });
          }
          if (saysWolf) {
            const list = mem.accusationsToday.get(target.id) ?? [];
            if (!list.includes(speakerId)) {
              list.push(speakerId);
              mem.accusationsToday.set(target.id, list);
            }
          }
        }
      }
    }

    // Parse Witch save / poison disclosures ONLY when speaker claimed WITCH!
    if (speakerClaimRole === 'WITCH') {
      const clauses = text.split(/[,;.\n!?]+/).map((s) => s.trim()).filter(Boolean);
      for (const clause of clauses) {
        const clauseNorm = normalizeVi(clause);
        const clauseTargets = findMentionedPlayers(clause, otherPlayers);
        const dayMatch = /\bdem\s*(\d+)\b/.exec(clauseNorm);
        const nightNum = dayMatch ? Math.max(1, Math.min(room.dayNumber, Number(dayMatch[1]))) : room.dayNumber;
        if (/\b(cuu|binh cuu|tu cuu|heal|save)\b/.test(clauseNorm)) {
          const savedId = /\b(tu cuu|cuu minh|cuu toi)\b/.test(clauseNorm)
            ? speakerId
            : clauseTargets[0]?.id;
          if (
            savedId &&
            !mem.witchSaveReports.some(
              (r) => r.speakerId === speakerId && r.savedTargetId === savedId && r.saveNight === nightNum,
            )
          ) {
            mem.witchSaveReports.push({
              speakerId,
              day: room.dayNumber,
              savedTargetId: savedId,
              saveNight: nightNum,
            });
          }
        }
        if (/\b(dau doc|doc|thuoc doc|binh doc|poison)\b/.test(clauseNorm) && clauseTargets.length > 0) {
          const poisonedId = clauseTargets[0].id;
          if (
            !mem.witchPoisonReports.some(
              (r) => r.speakerId === speakerId && r.poisonedTargetId === poisonedId && r.poisonNight === nightNum,
            )
          ) {
            mem.witchPoisonReports.push({
              speakerId,
              day: room.dayNumber,
              poisonedTargetId: poisonedId,
              poisonNight: nightNum,
            });
          }
        }
      }
    }

    // Independent accusation detection (not blocked by role mentions!)
    if (
      mentioned.length > 0 &&
      /\b(treo|nghi|vote|giet|ban|day|la soi|la ma soi)\b/.test(norm) &&
      !/\b(dung treo|khong treo|ko treo|dung vote|khong vote|dung nghi|khong phai soi|ko phai soi)\b/.test(norm)
    ) {
      const tid = mentioned[0].id;
      const list = mem.accusationsToday.get(tid) ?? [];
      if (!list.includes(speakerId)) {
        list.push(speakerId);
        mem.accusationsToday.set(tid, list);
      }
    }

    this.recomputeAllSuspicion(room, mem);
  }

  public reactToHumanPublicChat(
    room: RoomStateInternal,
    speakerId: string,
    emitChat: BotChatEmitter,
  ): void {
    const mem = this.getMemory(room);
    const speaker = getPlayerById(room, speakerId);
    if (!speaker || speaker.isBot || !speaker.isAlive) return;
    if (mem.humanReactDay !== room.dayNumber) {
      mem.humanReactDay = room.dayNumber;
      mem.humanReactCountToday = 0;
    }
    if (mem.humanReactCountToday >= 2) return;

    const livingBots = getLiving(room).filter(
      (p) => p.isBot && room.silencedPlayerId !== p.id,
    );
    if (livingBots.length === 0) return;

    const speakerClaim = mem.claims.get(speakerId);
    const trackedEmit: BotChatEmitter = (r, ch, sender, msgText) => {
      mem.humanReactCountToday += 1;
      emitChat(r, ch, sender, msgText);
    };

    // 1. If human claimed SEER -> Real Bot Seer counter-claims immediately (if hidden)!
    if (speakerClaim?.role === 'SEER') {
      const realSeerBot = livingBots.find((b) => isActiveSeer(room, b));
      if (realSeerBot) {
        const brain = mem.brains.get(realSeerBot.id);
        if (brain && !brain.hasRevealedRole) {
          this.maybeSpeakAsRealSeer(room, mem, realSeerBot, brain, trackedEmit, true);
          this.recomputeAllSuspicion(room, mem);
        }
      }
      // Or wolf counter-claims if human Seer accused a wolf!
      if (mem.humanReactCountToday < 2) {
        for (const w of shuffleArray(livingBots.filter((b) => isWolfPackMember(b)))) {
          if (mem.humanReactCountToday >= 2) break;
          const brain = mem.brains.get(w.id);
          if (!brain) continue;
          this.maybeSpeakAsWolfBluff(room, mem, w, brain, trackedEmit, true);
        }
        this.recomputeAllSuspicion(room, mem);
      }
    }

    // 2. If human claimed WITCH -> Real Bot Witch counter-claims immediately!
    if (speakerClaim?.role === 'WITCH' && mem.humanReactCountToday < 2) {
      const realWitchBot = livingBots.find((b) => b.role === 'WITCH' && !b.turnedWerewolf);
      if (realWitchBot) {
        const brain = mem.brains.get(realWitchBot.id);
        if (brain && !brain.hasRevealedRole) {
          this.maybeSpeakAsRealWitch(room, mem, realWitchBot, brain, trackedEmit, true);
          this.recomputeAllSuspicion(room, mem);
        }
      }
    }

    // 3. Up to 1 villager reacts with natural trust or doubt to a human power claim!
    if (speakerClaim && speakerClaim.role !== 'VILLAGER' && mem.humanReactCountToday < 2) {
      const villager = shuffleArray(
        livingBots.filter((b) => !isWolfPackMember(b) && mem.claims.get(b.id)?.role !== speakerClaim.role),
      )[0];
      if (villager) {
        const brain = mem.brains.get(villager.id);
        if (brain) {
          const cred = brain.trustInClaimant.get(speakerId) ?? 0.5;
          const roleName = ROLE_REGISTRY[speakerClaim.role].name;
          if (cred >= 0.6) {
            trackedEmit(
              room,
              'PUBLIC',
              villager,
              `Tôi tạm tin ${speaker.name} là ${roleName}, mọi người thử phân tích theo hướng đó xem!`,
            );
          } else {
            trackedEmit(
              room,
              'PUBLIC',
              villager,
              `Tôi chưa tin ${speaker.name} là ${roleName} ngay đâu, cẩn thận Sói giả vai nhé!`,
            );
          }
        }
      }
    }
  }

  private registerClaim(
    mem: RoomAIMemory,
    claimantId: string,
    role: RoleId,
    day: number,
    strength = 0.8,
  ): void {
    const existing = mem.claims.get(claimantId);
    // Keep specific power role claim over generic VILLAGER unless upgrading
    if (existing && existing.role !== 'VILLAGER' && role === 'VILLAGER') {
      return;
    }
    mem.claims.set(claimantId, {
      claimantId,
      role,
      dayClaimed: day,
      strength,
    });
  }

  // =========================================================================
  // BELIEF, TRUST & SUSPICION ENGINE (Zero-Cheating Social Deduction)
  // =========================================================================

  private isConfirmedTownPublicly(
    room: RoomStateInternal,
    mem: RoomAIMemory,
    playerId: string,
  ): boolean {
    if (room.revealedMayorId === playerId) return true;
    const revealedDead = mem.revealedDeadRoles.get(playerId);
    if (revealedDead && ROLE_REGISTRY[revealedDead].faction === 'VILLAGER') return true;
    return false;
  }

  private isConfirmedWolfPublicly(mem: RoomAIMemory, playerId: string): boolean {
    const revealedDead = mem.revealedDeadRoles.get(playerId);
    if (!revealedDead) return false;
    return Boolean(ROLE_REGISTRY[revealedDead].isWolfPack);
  }

  private getClaimantsOfRole(mem: RoomAIMemory, role: RoleId): PublicRoleClaim[] {
    const out: PublicRoleClaim[] = [];
    for (const c of mem.claims.values()) {
      if (c.role === role) out.push(c);
    }
    return out;
  }

  private evaluateClaimCredibility(
    room: RoomStateInternal,
    mem: RoomAIMemory,
    observer: PlayerState,
    brain: BotBrain,
    claim: PublicRoleClaim,
  ): number {
    const cid = claim.claimantId;
    if (cid === observer.id) return 1.0;

    // If observer holds the exact same unique role (or is the active promoted Apprentice Seer!),
    // any living counter-claimant of that unique role is 100% FAKE!
    if (claim.role === 'SEER' && isActiveSeer(room, observer)) {
      const claimDeadRole = mem.revealedDeadRoles.get(cid);
      if (claimDeadRole !== 'SEER') {
        return 0.02;
      }
    }
    if (
      observer.role === claim.role &&
      ROLE_REGISTRY[claim.role].maxCount === 1 &&
      !observer.turnedWerewolf
    ) {
      return 0.02;
    }

    // If claimant is dead and revealed, we know ground truth!
    const deadRole = mem.revealedDeadRoles.get(cid);
    if (deadRole) {
      if (claim.role === 'SEER' && deadRole === 'APPRENTICE_SEER') {
        return 0.99;
      }
      return deadRole === claim.role ? 0.99 : 0.02;
    }

    // If another dead player ALREADY revealed as this unique role, claimant is 100% FAKE!
    // Exception: SEER can be legitimately inherited by APPRENTICE_SEER ONLY AFTER original Seer died!
    let deadOriginalSeerId: string | null = null;
    if (ROLE_REGISTRY[claim.role].maxCount === 1) {
      for (const [deadId, role] of mem.revealedDeadRoles.entries()) {
        if (deadId !== cid && role === claim.role) {
          if (claim.role === 'SEER' && roleExistsInDeck(room, 'APPRENTICE_SEER')) {
            const deadDay = mem.revealedDeadDay.get(deadId) ?? 0;
            // If claimant claimed SEER BEFORE/ON the day original Seer died -> exposed FAKE!
            if (claim.dayClaimed <= deadDay) {
              return 0.03;
            }
            deadOriginalSeerId = deadId;
            continue;
          }
          return 0.03;
        }
      }
    }

    // If role is not even in the deck (when role list is public), instant fake!
    if (!roleExistsInDeck(room, claim.role)) {
      return 0.03;
    }

    // Base credibility modulated by observer's skepticism ("Dân thì có thể tin có thể ko")
    // Exclude dead revealed original SEER from counter-claimants when evaluating a post-death Apprentice Seer!
    const sameRoleClaimants = this.getClaimantsOfRole(mem, claim.role).filter(
      (c) => c.claimantId !== deadOriginalSeerId,
    );
    const hasCounterClaim =
      ROLE_REGISTRY[claim.role].maxCount === 1 && sameRoleClaimants.length > 1;

    let cred = hasCounterClaim
      ? 0.48 - (brain.personality.skepticism - 0.5) * 0.12
      : 0.72 - brain.personality.skepticism * 0.35;

    // Earlier claimer gets a slight credibility nudge in counter-claim battles
    if (hasCounterClaim) {
      const earliestDay = Math.min(...sameRoleClaimants.map((c) => c.dayClaimed));
      if (claim.dayClaimed === earliestDay) cred += 0.05;
    }

    // Moon-cleared claimant is guaranteed NOT a werewolf!
    if (mem.moonClearedIds.has(cid)) {
      cred += 0.25;
    }

    // Credibly Witch-saved claimant on a peaceful night is almost certainly NOT a werewolf!
    const peacefulWitchSavedIds = new Set<string>();
    for (const ws of mem.witchSaveReports) {
      if (
        mem.peacefulNights.has(ws.saveNight) &&
        !mem.nightDeathsByNight.get(ws.saveNight)?.includes(ws.savedTargetId)
      ) {
        const witchDead = mem.revealedDeadRoles.get(ws.speakerId);
        if (!witchDead || witchDead === 'WITCH') {
          peacefulWitchSavedIds.add(ws.savedTargetId);
        }
      }
    }
    if (peacefulWitchSavedIds.has(cid)) {
      cred += 0.22;
    }

    // Hidden-death-role deduction (zero-cheating, using ONLY public night death counts & claims!):
    if (!room.settings.revealRoleOnDeath && claim.role === 'SEER') {
      const diedOnSingleDeathNight = (pid: string): boolean => {
        for (const arr of mem.nightDeathsByNight.values()) {
          if (arr.length === 1 && arr.includes(pid)) return true;
        }
        return false;
      };
      if (diedOnSingleDeathNight(cid)) {
        // Wolves almost certainly bit the real Seer on a single-death night!
        cred += 0.34;
      } else if (hasCounterClaim) {
        const rivalMartyred = sameRoleClaimants.some(
          (c) => c.claimantId !== cid && diedOnSingleDeathNight(c.claimantId),
        );
        if (rivalMartyred) {
          // Competing Seer got bitten by Wolves while this claimant survived -> almost certainly FAKE!
          cred -= 0.42;
        }
      }
    }

    // Evaluate Seer report consistency!
    if (claim.role === 'SEER') {
      const reports = mem.seerReports.filter((r) => r.speakerId === cid);
      let hasCorroboration = false;
      for (const r of reports) {
        // Claiming an inspection on a FOGGY_NIGHT is an impossible lie!
        if (mem.foggyNights.has(r.checkDay)) {
          cred -= 0.72;
        }
        if (!room.settings.revealRoleOnDeath) {
          for (const [nightNum, arr] of mem.nightDeathsByNight.entries()) {
            if (!arr.includes(r.targetId)) continue;
            if (r.isWerewolf && arr.length === 1) {
              // Target died on a single-death night (Wolf bite) -> calling them a Wolf is a contradiction!
              cred -= 0.36;
            } else if (
              r.isWerewolf &&
              arr.length >= 2 &&
              nightNum > r.checkDay &&
              roleExistsInDeck(room, 'WITCH')
            ) {
              // Accused target died on a multi-death night after Seer accusation -> likely Witch poisoned!
              cred += 0.22;
              hasCorroboration = true;
            }
          }
        }
        const targetDeadRole = mem.revealedDeadRoles.get(r.targetId);
        if (targetDeadRole) {
          const targetWasWolf =
            Boolean(ROLE_REGISTRY[targetDeadRole].isWolfPack) &&
            targetDeadRole !== 'SHADOW_WOLF';
          if (r.isWerewolf && targetWasWolf) {
            cred += 0.38; // Caught a real wolf! Huge trust boost!
            hasCorroboration = true;
          } else if (r.isWerewolf && !targetWasWolf) {
            // Cursed or Alpha-turned villager still reveals original role on death -> softer penalty!
            if (targetDeadRole === 'CURSED') {
              cred -= 0.12;
            } else if (roleExistsInDeck(room, 'ALPHA_WOLF')) {
              cred -= 0.35;
            } else {
              cred -= 0.58; // Framed a real Villager/Neutral as Wolf -> exposed fake!
            }
          } else if (!r.isWerewolf && targetWasWolf) {
            cred -= 0.48; // Cleared a real non-Shadow Wolf -> fake Seer!
          } else if (!r.isWerewolf && !targetWasWolf) {
            cred += 0.08;
          }
        }
        // Calling a Moon-cleared player or Revealed Mayor a Werewolf -> instant fake!
        if (
          r.isWerewolf &&
          (mem.moonClearedIds.has(r.targetId) || room.revealedMayorId === r.targetId)
        ) {
          cred -= 0.65;
        }
        // Calling a Witch peaceful-night-saved victim a Werewolf -> strong contradiction!
        if (r.isWerewolf && peacefulWitchSavedIds.has(r.targetId) && r.speakerId !== observer.id) {
          cred -= 0.42;
        }
        // Calling observer (when observer knows they are Villager) a Werewolf -> instant fake!
        if (
          r.isWerewolf &&
          r.targetId === observer.id &&
          !isWolfPackMember(observer)
        ) {
          cred -= 0.75;
        }
      }
      // Executioner caution: on Day 1-2 when Executioner is in deck, uncorroborated lone wolf pushes draw extra skepticism
      if (
        roleExistsInDeck(room, 'EXECUTIONER') &&
        room.dayNumber <= 2 &&
        !hasCorroboration &&
        reports.length === 1 &&
        reports[0].isWerewolf
      ) {
        cred -= 0.1;
      }
    }

    // Evaluate Witch report consistency!
    if (claim.role === 'WITCH') {
      const saves = mem.witchSaveReports.filter((r) => r.speakerId === cid);
      for (const s of saves) {
        if (mem.peacefulNights.has(s.saveNight)) {
          cred += 0.22; // Corroborated by actual peaceful night!
        }
        // If the saved person died that very night, claim is contradictory!
        if (mem.nightDeathsByNight.get(s.saveNight)?.includes(s.savedTargetId)) {
          cred -= 0.45;
        }
      }
      const poisons = mem.witchPoisonReports.filter((r) => r.speakerId === cid);
      for (const p of poisons) {
        if (mem.nightDeathsByNight.get(p.poisonNight)?.includes(p.poisonedTargetId)) {
          cred += 0.22;
        } else {
          cred -= 0.35;
        }
      }
    }

    // Evaluate Medium report consistency!
    if (claim.role === 'MEDIUM') {
      const medReports = mem.mediumReports.filter((r) => r.speakerId === cid);
      for (const m of medReports) {
        const revealed = mem.revealedDeadRoles.get(m.deadTargetId);
        if (revealed) {
          cred += revealed === m.role ? 0.25 : -0.6;
        }
      }
    }

    // Evaluate Detective report consistency!
    if (claim.role === 'DETECTIVE') {
      const detReports = mem.detectiveReports.filter((r) => r.speakerId === cid);
      for (const d of detReports) {
        const r1 = mem.revealedDeadRoles.get(d.targetIds[0]);
        const r2 = mem.revealedDeadRoles.get(d.targetIds[1]);
        if (r1 && r2) {
          const f1 = ROLE_REGISTRY[r1].isWolfPack ? 'WEREWOLF' : ROLE_REGISTRY[r1].faction;
          const f2 = ROLE_REGISTRY[r2].isWolfPack ? 'WEREWOLF' : ROLE_REGISTRY[r2].faction;
          const actualSame = f1 === f2;
          cred += actualSame === d.sameFaction ? 0.3 : -0.55;
        }
      }
    }

    // Small personal bias so different villagers can genuinely disagree on close 50/50 claims
    const gutBias = (brain.personality.biasSeed.get(cid) ?? 0) * 0.015;
    cred += gutBias;

    return clamp(cred, 0.02, 0.98);
  }

  private recomputeAllSuspicion(room: RoomStateInternal, mem: RoomAIMemory): void {
    for (const bot of room.players) {
      if (!bot.isBot) continue;
      const brain = mem.brains.get(bot.id);
      if (!brain) continue;
      this.recomputeSuspicionForBot(room, mem, bot, brain);
    }
  }

  private recomputeSuspicionForBot(
    room: RoomStateInternal,
    mem: RoomAIMemory,
    bot: PlayerState,
    brain: BotBrain,
  ): void {
    const scores = new Map<string, number>();
    const partnerId = getLoverPartnerId(room, bot.id);

    for (const p of room.players) {
      if (p.id === bot.id) {
        scores.set(p.id, -100);
        continue;
      }
      const gut = brain.personality.biasSeed.get(p.id) ?? 0;
      scores.set(p.id, gut);
    }

    const addSus = (id: string, delta: number) => {
      if (id === bot.id) return;
      scores.set(id, clamp((scores.get(id) ?? 0) + delta, -100, 100));
    };

    // 1. Publicly known hard facts
    if (room.revealedMayorId && room.revealedMayorId !== bot.id) {
      addSus(room.revealedMayorId, -85);
    }
    for (const moonId of mem.moonClearedIds) {
      addSus(moonId, -50); // Not a wolf (could still be neutral, so -50 not -100)
    }

    // 2. Bot's OWN private knowledge (strictly private!)
    // Note: if a Neutral Killer (SK/Arsonist) is loose, Seer's "not-a-wolf" result is only a mild clear (-18)
    // because Seer sees SK/Arsonist as GOOD!
    const neutralLoose =
      mem.neutralKillerLoose &&
      (roleExistsInDeck(room, 'SERIAL_KILLER') || roleExistsInDeck(room, 'ARSONIST'));
    const seerGoodClear = neutralLoose ? -16 : -70;

    if ((bot.role === 'SEER' || bot.role === 'APPRENTICE_SEER') && !bot.turnedWerewolf) {
      for (const h of bot.seerHistory) {
        addSus(h.targetId, h.isWerewolf ? 95 : seerGoodClear);
      }
    }

    // 2b. Piper charmed alert counterplay (charmed players CANNOT be the Piper; stops once Piper dies!)
    if (mem.piperAlertActive && !this.deadRoleRevealed(mem, 'PIPER') && bot.role !== 'PIPER') {
      for (const p of room.players) {
        if (!p.isAlive || p.id === bot.id) continue;
        if (mem.charmedExposedIds.has(p.id)) {
          // Charmed players are cleared of being Piper
          addSus(p.id, -18);
        } else if (room.revealedMayorId !== p.id) {
          // Uncharmed players become primary Piper hunt suspects for BOTH Town and Wolves!
          addSus(p.id, 44);
        }
      }
    }

    if (bot.role === 'DETECTIVE' && !bot.turnedWerewolf) {
      // 2-pass pair chaining: infer town/evil across linked pairs ([A,B] SAME + [B,C] DIFF)!
      const detTown = new Set<string>();
      const detEvil = new Set<string>();
      for (const p of room.players) {
        if (this.isConfirmedTownPublicly(room, mem, p.id) || mem.moonClearedIds.has(p.id)) {
          detTown.add(p.id);
        }
        if (this.isConfirmedWolfPublicly(mem, p.id)) {
          detEvil.add(p.id);
        }
      }
      for (let pass = 0; pass < 2; pass += 1) {
        for (const h of bot.detectiveHistory) {
          const [a, b] = h.targetIds;
          const aT = detTown.has(a);
          const bT = detTown.has(b);
          const aE = detEvil.has(a);
          const bE = detEvil.has(b);
          if (!h.sameFaction) {
            if (aT) detEvil.add(b);
            else if (bT) detEvil.add(a);
            else if (aE) detTown.add(b);
            else if (bE) detTown.add(a);
          } else {
            if (aE) detEvil.add(b);
            else if (bE) detEvil.add(a);
            else if (aT) detTown.add(b);
            else if (bT) detTown.add(a);
          }
        }
      }
      for (const h of bot.detectiveHistory) {
        const [a, b] = h.targetIds;
        if (!h.sameFaction) {
          if (detTown.has(a)) addSus(b, 80);
          else if (detTown.has(b)) addSus(a, 80);
          else if (detEvil.has(a)) addSus(b, -45);
          else if (detEvil.has(b)) addSus(a, -45);
          else {
            addSus(a, 24);
            addSus(b, 24);
          }
        } else {
          if (detEvil.has(a)) addSus(b, 85);
          else if (detEvil.has(b)) addSus(a, 85);
          else if (detTown.has(a)) addSus(b, -45);
          else if (detTown.has(b)) addSus(a, -45);
        }
      }
    }

    if (bot.role === 'WITCH' && !bot.turnedWerewolf) {
      for (const saved of brain.witchSavedHistory) {
        addSus(saved.targetId, -55); // Bitten by wolves -> almost certainly not a wolf
      }
    }

    if (bot.role === 'BODYGUARD' && !bot.turnedWerewolf) {
      for (const g of brain.bgProtectHistory) {
        if (mem.peacefulNights.has(g.night)) {
          addSus(g.targetId, -22);
        }
      }
    }

    if (bot.role === 'MEDIUM' && !bot.turnedWerewolf) {
      for (const m of bot.mediumHistory) {
        // Medium knows exact role of dead player -> retroactively audit their claims!
        const deadClaim = mem.claims.get(m.targetId);
        if (deadClaim && deadClaim.role === 'SEER') {
          const wasRealSeer = m.role === 'SEER' || m.role === 'APPRENTICE_SEER';
          for (const r of mem.seerReports.filter((sr) => sr.speakerId === m.targetId)) {
            if (wasRealSeer) {
              addSus(r.targetId, r.isWerewolf ? 90 : -65);
            } else {
              addSus(r.targetId, r.isWerewolf ? -35 : 35);
            }
          }
        }
      }
    }

    // 3. Evaluate credibility of every public claim
    brain.trustInClaimant.clear();
    for (const [cid, claim] of mem.claims.entries()) {
      const cred = this.evaluateClaimCredibility(room, mem, bot, brain, claim);
      brain.trustInClaimant.set(cid, cred);

      // Counter-claimed unique role or low-credibility claimant becomes suspicious
      if (claim.role !== 'VILLAGER') {
        if (cred < 0.25) {
          addSus(cid, 65);
        } else if (cred < 0.45) {
          addSus(cid, 22);
        } else if (cred > 0.72) {
          addSus(cid, -32);
        }
      }
    }

    // 4. Process public Seer reports weighted by credibility
    for (const r of mem.seerReports) {
      const claim = mem.claims.get(r.speakerId);
      const cred =
        claim?.role === 'SEER'
          ? (brain.trustInClaimant.get(r.speakerId) ?? 0.5)
          : 0.35;

      if (cred >= 0.52) {
        const weight = (cred - 0.35) * 1.45; // 0.25 .. 0.91
        const goodClear = neutralLoose ? -14 : -58;
        addSus(r.targetId, r.isWerewolf ? 85 * weight : goodClear * weight);
      } else if (cred <= 0.2) {
        // Exposed fake Seer: reverse their reports!
        addSus(r.speakerId, 45);
        addSus(r.targetId, r.isWerewolf ? -30 : 32);
      }
    }

    // 5. Process public Witch save disclosures weighted by credibility
    for (const ws of mem.witchSaveReports) {
      const cred = brain.trustInClaimant.get(ws.speakerId) ?? 0.55;
      if (cred >= 0.45) {
        addSus(ws.savedTargetId, -50 * cred);
      } else if (cred <= 0.2) {
        addSus(ws.speakerId, 38);
      }
    }

    // 6. Process public Detective reports weighted by credibility
    for (const dr of mem.detectiveReports) {
      const cred = brain.trustInClaimant.get(dr.speakerId) ?? 0.55;
      if (cred < 0.42) continue;
      const [a, b] = dr.targetIds;
      const aSus = scores.get(a) ?? 0;
      const bSus = scores.get(b) ?? 0;
      if (!dr.sameFaction) {
        if (aSus < -35) addSus(b, 55 * cred);
        else if (bSus < -35) addSus(a, 55 * cred);
        else {
          addSus(a, 15 * cred);
          addSus(b, 15 * cred);
        }
      } else {
        if (aSus > 45) addSus(b, 48 * cred);
        else if (bSus > 45) addSus(a, 48 * cred);
      }
    }

    // 7. Process public Medium reports weighted by credibility
    for (const mr of mem.mediumReports) {
      const cred = brain.trustInClaimant.get(mr.speakerId) ?? 0.55;
      if (cred < 0.45) continue;
      const deadSeerReports = mem.seerReports.filter((sr) => sr.speakerId === mr.deadTargetId);
      if (deadSeerReports.length > 0) {
        const wasReal = mr.role === 'SEER' || mr.role === 'APPRENTICE_SEER';
        for (const sr of deadSeerReports) {
          addSus(sr.targetId, wasReal ? (sr.isWerewolf ? 70 * cred : -50 * cred) : (sr.isWerewolf ? -25 * cred : 30 * cred));
        }
      }
    }

    // 8. Process Ghost Whisper pairs (public event: at least 1 is non-Villager!)
    for (const [a, b] of mem.ghostWhisperPairs) {
      const aTown =
        this.isConfirmedTownPublicly(room, mem, a) ||
        (scores.get(a) ?? 0) < -45 ||
        a === bot.id;
      const bTown =
        this.isConfirmedTownPublicly(room, mem, b) ||
        (scores.get(b) ?? 0) < -45 ||
        b === bot.id;
      if (aTown && !bTown) addSus(b, 58);
      else if (bTown && !aTown) addSus(a, 58);
      else {
        addSus(a, 22);
        addSus(b, 22);
      }
    }

    // 9. Voting history analysis (human-like memory decay: recent votes weigh more than ancient Day 1 votes!)
    const analytical = brain.personality.analytical;
    for (const vh of mem.voteHistory) {
      if (!vh.lynchedId || !vh.lynchedRole) continue;
      const age = Math.max(0, room.dayNumber - vh.day);
      const decay = age <= 2 ? 1.0 : age <= 4 ? 0.65 : 0.4;
      const lynchedWasEvil =
        Boolean(ROLE_REGISTRY[vh.lynchedRole].isWolfPack) ||
        vh.lynchedRole === 'SERIAL_KILLER' ||
        vh.lynchedRole === 'ARSONIST' ||
        vh.lynchedRole === 'PIPER';
      const lynchedWasTown = ROLE_REGISTRY[vh.lynchedRole].faction === 'VILLAGER';

      for (const [voterId, targetId] of Object.entries(vh.votes)) {
        if (voterId === bot.id) continue;
        if (lynchedWasEvil) {
          if (targetId === vh.lynchedId) {
            addSus(voterId, -10 * analytical * decay);
          } else if (targetId === 'SKIP') {
            addSus(voterId, 6 * analytical * decay);
          } else {
            addSus(voterId, 8 * analytical * decay);
          }
        } else if (lynchedWasTown) {
          if (targetId === vh.lynchedId) {
            addSus(voterId, 7 * analytical * decay);
          }
        }
      }
    }

    // 9b. Neutral Killer vigilance: when a Serial Killer / Arsonist is loose on Day 3+,
    // unverified silent players who were never cleared draw mild suspicion from Town/Witch!
    if (neutralLoose && room.dayNumber >= 3 && !isWolfPackMember(bot) && getEffectiveFaction(bot) === 'VILLAGER') {
      for (const p of room.players) {
        if (
          p.isAlive &&
          p.id !== bot.id &&
          !mem.claims.has(p.id) &&
          !mem.moonClearedIds.has(p.id) &&
          room.revealedMayorId !== p.id &&
          (scores.get(p.id) ?? 0) > -20
        ) {
          addSus(p.id, 10);
        }
      }
    }

    // 10. Wolf pack knows teammates! (Wolves don't treat fellow wolves as town suspects)
    if (isWolfPackMember(bot)) {
      for (const p of room.players) {
        if (p.id !== bot.id && isWolfPackMember(p)) {
          scores.set(p.id, bot.role === 'WHITE_WOLF' ? 10 : -90);
        }
      }
    }

    // 11. Lover protection
    if (partnerId) {
      scores.set(partnerId, -100);
    }

    brain.suspicion = scores;
  }

  // =========================================================================
  // DAY DISCUSSION: CLAIMS, DISCLOSURES, BLUFFS, TRUST & SKEPTICISM
  // =========================================================================

  public runDayDiscussion(
    room: RoomStateInternal,
    emitChat: BotChatEmitter,
  ): void {
    const mem = this.getMemory(room);
    if (mem.lastProcessedDiscussionDay === room.dayNumber) {
      return;
    }
    mem.lastProcessedDiscussionDay = room.dayNumber;
    mem.accusationsToday.clear();

    this.recomputeAllSuspicion(room, mem);

    const livingBots = getLiving(room).filter(
      (p) => p.isBot && room.silencedPlayerId !== p.id,
    );
    if (livingBots.length === 0) return;

    const spokenToday = new Set<string>();
    const trackedEmit: BotChatEmitter = (r, ch, sender, text) => {
      if (ch === 'PUBLIC') spokenToday.add(sender.id);
      emitChat(r, ch, sender, text);
    };

    // -----------------------------------------------------------------------
    // PHASE A0: Piper Charmed Alert (Real human counterplay when Piper nears win! Never fires after Piper dies!)
    // -----------------------------------------------------------------------
    const livingAll = getLiving(room);
    const livingCharmed = livingAll.filter((p) => room.charmedPlayerIds.includes(p.id));
    if (
      !this.deadRoleRevealed(mem, 'PIPER') &&
      livingCharmed.length >= Math.max(3, Math.ceil(livingAll.length * 0.45))
    ) {
      const whistleblower = livingBots.find(
        (b) => room.charmedPlayerIds.includes(b.id) && b.role !== 'PIPER',
      );
      if (whistleblower) {
        mem.piperAlertActive = true;
        for (const cp of livingCharmed) {
          mem.charmedExposedIds.add(cp.id);
        }
        const uncharmedNames = livingAll
          .filter((p) => !room.charmedPlayerIds.includes(p.id))
          .map((p) => p.name);
        if (uncharmedNames.length > 0 && uncharmedNames.length <= 5) {
          trackedEmit(
            room,
            'PUBLIC',
            whistleblower,
            `Báo động Người Thổi Sáo! Tôi và ${livingCharmed.length - 1} người khác đã bị thôi miên — Người Thổi Sáo chắc chắn là một trong nhóm chưa bị mê hoặc: ${uncharmedNames.join(', ')}!`,
          );
        }
      }
    }

    // -----------------------------------------------------------------------
    // PHASE A: Real Info/Support Disclosures & Proactive Wolf / Executioner Fake Claims
    // -----------------------------------------------------------------------
    const phaseASpeakers = shuffleArray(livingBots);
    for (const bot of phaseASpeakers) {
      if (spokenToday.has(bot.id)) continue;
      const brain = mem.brains.get(bot.id);
      if (!brain) continue;

      if (isActiveSeer(room, bot)) {
        this.maybeSpeakAsRealSeer(room, mem, bot, brain, trackedEmit);
      } else if (bot.role === 'WITCH' && !bot.turnedWerewolf) {
        this.maybeSpeakAsRealWitch(room, mem, bot, brain, trackedEmit);
      } else if (bot.role === 'DETECTIVE' && !bot.turnedWerewolf) {
        this.maybeSpeakAsRealDetective(room, mem, bot, brain, trackedEmit);
      } else if (bot.role === 'MEDIUM' && !bot.turnedWerewolf) {
        this.maybeSpeakAsRealMedium(room, mem, bot, brain, trackedEmit);
      } else if (bot.role === 'BODYGUARD' && !bot.turnedWerewolf) {
        this.maybeSpeakAsRealBodyguard(room, mem, bot, brain, trackedEmit);
      } else if (isWolfPackMember(bot)) {
        this.maybeSpeakAsWolfBluff(room, mem, bot, brain, trackedEmit, false);
      } else if (bot.role === 'EXECUTIONER' && !bot.turnedWerewolf) {
        this.maybeSpeakAsExecutioner(room, mem, bot, brain, trackedEmit);
      } else if (bot.role === 'TANNER' && !bot.turnedWerewolf) {
        this.maybeSpeakAsTanner(room, mem, bot, brain, trackedEmit);
      }
    }

    // Recompute beliefs after Round 1 disclosures
    this.recomputeAllSuspicion(room, mem);

    // -----------------------------------------------------------------------
    // PHASE B: Counter-Claims (Real Seer/Witch reacts to fakes, Wolves react to real Seer)
    // -----------------------------------------------------------------------
    for (const bot of shuffleArray(livingBots)) {
      if (spokenToday.has(bot.id)) continue;
      const brain = mem.brains.get(bot.id);
      if (!brain) continue;

      // Real Seer (or promoted Apprentice Seer) ALWAYS counter-claims if someone else faked Seer!
      if (isActiveSeer(room, bot) && !brain.hasRevealedRole) {
        const fakeSeerExists = this.getClaimantsOfRole(mem, 'SEER').some(
          (c) => c.claimantId !== bot.id && getPlayerById(room, c.claimantId)?.isAlive,
        );
        if (fakeSeerExists) {
          this.maybeSpeakAsRealSeer(room, mem, bot, brain, trackedEmit, true);
        }
      }

      // Real Witch counter-claims if someone faked Witch OR if their saved person is being accused!
      if (bot.role === 'WITCH' && !bot.turnedWerewolf && !brain.hasRevealedRole) {
        const fakeWitchExists = this.getClaimantsOfRole(mem, 'WITCH').some(
          (c) => c.claimantId !== bot.id && getPlayerById(room, c.claimantId)?.isAlive,
        );
        const savedUnderFire = brain.witchSavedHistory.some(
          (s) => (mem.accusationsToday.get(s.targetId)?.length ?? 0) > 0,
        );
        if (fakeWitchExists || savedUnderFire) {
          this.maybeSpeakAsRealWitch(room, mem, bot, brain, trackedEmit, true);
        }
      }

      // Wolf counter-claims Seer if real Seer accused a wolf or claimed Seer!
      if (isWolfPackMember(bot)) {
        this.maybeSpeakAsWolfBluff(room, mem, bot, brain, trackedEmit, true);
      }
    }

    this.recomputeAllSuspicion(room, mem);

    // -----------------------------------------------------------------------
    // PHASE C: Villager & Neutral Reactions (Trust / Skepticism / Accusations / Defense)
    // -----------------------------------------------------------------------
    const maxReactorMessages = Math.min(livingBots.length, Math.max(3, Math.ceil(livingBots.length * 0.55)));
    let reactionCount = 0;

    for (const bot of shuffleArray(livingBots)) {
      if (reactionCount >= maxReactorMessages) break;
      if (spokenToday.has(bot.id)) continue; // Never double-speak or contradict own earlier claim today!
      const brain = mem.brains.get(bot.id);
      if (!brain) continue;

      const spoke = this.speakReactionOrDefense(room, mem, bot, brain, trackedEmit);
      if (spoke) reactionCount += 1;
    }

    // -----------------------------------------------------------------------
    // PHASE D: Human-Like Table Ice-Breaker (if nobody had strong claims/info yet,
    // e.g. Foggy Night 1 or Seer staying hidden, 1-2 players still open discussion)
    // -----------------------------------------------------------------------
    if (spokenToday.size === 0 && livingBots.length >= 2) {
      const speakers = shuffleArray(livingBots).slice(0, Math.min(2, livingBots.length));
      const wasFoggy = mem.foggyNights.has(room.dayNumber);
      const seerStillExpected =
        this.getClaimantsOfRole(mem, 'SEER').length === 0 &&
        ((roleExistsInDeck(room, 'SEER') && !this.deadRoleRevealed(mem, 'SEER')) ||
          (roleExistsInDeck(room, 'APPRENTICE_SEER') && !this.deadRoleRevealed(mem, 'APPRENTICE_SEER')));
      const witchStillExpected =
        this.getClaimantsOfRole(mem, 'WITCH').length === 0 &&
        roleExistsInDeck(room, 'WITCH') &&
        !this.deadRoleRevealed(mem, 'WITCH');
      for (let i = 0; i < speakers.length; i += 1) {
        const bot = speakers[i];
        const brain = mem.brains.get(bot.id);
        if (!brain) continue;
        if (i === 0) {
          if (wasFoggy && seerStillExpected) {
            trackedEmit(
              room,
              'PUBLIC',
              bot,
              'Đêm qua sương mù nên Tiên Tri không soi được, hôm nay mọi người thấy ai đáng nghi hay tạm quan sát?',
            );
          } else if (seerStillExpected || witchStillExpected) {
            const roleLabel =
              seerStillExpected && witchStillExpected
                ? 'Tiên Tri hay Phù Thủy'
                : seerStillExpected
                  ? 'Tiên Tri'
                  : 'Phù Thủy';
            trackedEmit(
              room,
              'PUBLIC',
              bot,
              `Chưa thấy ${roleLabel} lên tiếng nhỉ — ai có manh mối gì thì chia sẻ để làng cùng phân tích!`,
            );
          } else {
            trackedEmit(
              room,
              'PUBLIC',
              bot,
              'Tình hình bắt đầu căng rồi, hôm nay mọi người nhìn lịch sử bỏ phiếu xem ai có dấu hiệu che chắn cho Sói nào!',
            );
          }
        } else {
          const mildSuspect = this.getMostSuspiciousTarget(room, mem, bot, brain, true);
          if (isWolfPackMember(bot) && !mem.claims.has(bot.id)) {
            this.registerClaim(mem, bot.id, 'VILLAGER', room.dayNumber, 0.42);
            trackedEmit(
              room,
              'PUBLIC',
              bot,
              mildSuspect
                ? `Tôi là Dân thường chưa có thông tin gì, tạm để ý ${mildSuspect.player.name} xem phản ứng sao.`
                : 'Tôi là Dân thường, chưa có đủ bằng chứng thì đừng vội treo nhầm người nhé.',
            );
          } else {
            trackedEmit(
              room,
              'PUBLIC',
              bot,
              mildSuspect
                ? `Thông tin còn ít quá, tôi tạm nghiêng mắt sang ${mildSuspect.player.name} nhưng vẫn chờ thêm phản biện.`
                : 'Chưa đủ dữ kiện thì cứ nghe thêm phản ứng của từng người đã.',
            );
          }
        }
      }
    }

    this.recomputeAllSuspicion(room, mem);
  }

  private maybeSpeakAsRealSeer(
    room: RoomStateInternal,
    mem: RoomAIMemory,
    bot: PlayerState,
    brain: BotBrain,
    emitChat: BotChatEmitter,
    forceReveal = false,
  ): void {
    const living = getLiving(room);
    const livingIds = new Set(living.map((p) => p.id));
    const foundLivingWolf = bot.seerHistory.find(
      (h) => h.isWerewolf && livingIds.has(h.targetId),
    );
    // Only treat LIVING (or non-original-Seer) other claimants as fake Seers!
    // Prevents promoted APPRENTICE_SEER from accusing the dead revealed original SEER of being fake!
    const livingFakeSeers = this.getClaimantsOfRole(mem, 'SEER').filter(
      (c) =>
        c.claimantId !== bot.id &&
        getPlayerById(room, c.claimantId)?.isAlive &&
        mem.revealedDeadRoles.get(c.claimantId) !== 'SEER',
    );
    const fakeSeerClaimed = livingFakeSeers.length > 0;
    const underFire = (mem.accusationsToday.get(bot.id)?.length ?? 0) >= 1;

    let shouldReveal = forceReveal || brain.hasRevealedRole || fakeSeerClaimed || underFire;
    if (!shouldReveal) {
      if (foundLivingWolf) {
        // Almost always reveals when finding a living wolf (small chance of waiting if super cautious on Day 1)
        shouldReveal = randFloat() < (room.dayNumber === 1 ? 0.86 : 0.96);
      } else if (bot.seerHistory.length >= 2 && room.dayNumber >= 2) {
        shouldReveal = randFloat() < (0.45 + brain.personality.boldness * 0.45);
      } else if (living.length <= 6 && bot.seerHistory.length >= 1) {
        shouldReveal = randFloat() < 0.8;
      } else if (bot.seerHistory.length >= 1) {
        // Day 1 with only 1 innocent check -> often hides ("giấu bài") to survive night!
        shouldReveal = randFloat() < (brain.personality.boldness * 0.35);
      }
    }

    if (!shouldReveal || bot.seerHistory.length === 0) return;

    const newChecks = bot.seerHistory.filter(
      (h) => !brain.disclosedKeys.has(`seer:${h.dayNumber}:${h.targetId}`),
    );
    if (newChecks.length === 0 && brain.hasRevealedRole && !foundLivingWolf) {
      return;
    }

    const wasAlreadyRevealed = brain.hasRevealedRole;
    brain.hasRevealedRole = true;
    this.registerClaim(mem, bot.id, 'SEER', room.dayNumber, 0.95);

    const reportsToShare = newChecks.length > 0 ? newChecks : bot.seerHistory.slice(-2);
    const parts: string[] = [];

    for (const check of reportsToShare) {
      brain.disclosedKeys.add(`seer:${check.dayNumber}:${check.targetId}`);
      mem.seerReports.push({
        speakerId: bot.id,
        day: room.dayNumber,
        targetId: check.targetId,
        isWerewolf: check.isWerewolf,
        checkDay: check.dayNumber,
      });
      if (check.isWerewolf) {
        const acc = mem.accusationsToday.get(check.targetId) ?? [];
        if (!acc.includes(bot.id)) {
          acc.push(bot.id);
          mem.accusationsToday.set(check.targetId, acc);
        }
        parts.push(`đêm ${check.dayNumber} soi ${check.targetName} là MA SÓI`);
      } else {
        parts.push(`đêm ${check.dayNumber} soi ${check.targetName} là phe Thiện`);
      }
    }

    const isApprentice = bot.role === 'APPRENTICE_SEER';
    let prefix = wasAlreadyRevealed
      ? 'Cập nhật kết quả Tiên Tri:'
      : isApprentice
        ? 'Tiên Tri trước đã mất — tôi là Tập Sự Tiên Tri kế thừa!'
        : fakeSeerClaimed
          ? 'Khoan đã! Tôi mới là Tiên Tri thật!'
          : 'Tôi quyết định lộ vai Tiên Tri!';
    let suffix = '';
    if (foundLivingWolf) {
      suffix = ` Mọi người tin tôi thì treo ${foundLivingWolf.targetName} hôm nay!`;
    } else if (fakeSeerClaimed) {
      const fake = livingFakeSeers[0];
      const fakeName = getPlayerById(room, fake?.claimantId)?.name;
      if (fakeName) {
        suffix = ` ${fakeName} nhận Tiên Tri giả là Sói chắc luôn!`;
      }
    }

    emitChat(room, 'PUBLIC', bot, `${prefix} ${parts.join('; ')}.${suffix}`);
  }

  private maybeSpeakAsRealWitch(
    room: RoomStateInternal,
    mem: RoomAIMemory,
    bot: PlayerState,
    brain: BotBrain,
    emitChat: BotChatEmitter,
    forceReveal = false,
  ): void {
    const lastNightSave = brain.witchSavedHistory.find(
      (s) => s.night === room.dayNumber,
    );
    const anySave = brain.witchSavedHistory[brain.witchSavedHistory.length - 1];
    const lastNightPoison = brain.witchPoisonedHistory.find(
      (p) => p.night === room.dayNumber,
    );

    const fakeWitchClaimed = this.getClaimantsOfRole(mem, 'WITCH').some(
      (c) => c.claimantId !== bot.id && getPlayerById(room, c.claimantId)?.isAlive,
    );
    const savedPlayerUnderFire = anySave
      ? (mem.accusationsToday.get(anySave.targetId)?.length ?? 0) > 0
      : false;
    const selfUnderFire = (mem.accusationsToday.get(bot.id)?.length ?? 0) >= 1;

    let shouldDisclose =
      forceReveal ||
      fakeWitchClaimed ||
      savedPlayerUnderFire ||
      selfUnderFire;

    if (!shouldDisclose) {
      if (lastNightSave) {
        // Witch decides whether to reveal who was bitten & saved!
        // More willing to reveal if bold or Day >= 2 or heal already spent
        const revealChance =
          room.dayNumber === 1
            ? 0.42 + brain.personality.boldness * 0.35
            : 0.6 + brain.personality.boldness * 0.3;
        shouldDisclose = randFloat() < revealChance;
      } else if (lastNightPoison) {
        shouldDisclose = randFloat() < (0.45 + brain.personality.boldness * 0.35);
      }
    }

    if (!shouldDisclose) return;

    const saveToReport = lastNightSave ?? anySave;
    const keySave = saveToReport
      ? `witch_save:${saveToReport.night}:${saveToReport.targetId}`
      : null;
    const keyPoison = lastNightPoison
      ? `witch_poison:${lastNightPoison.night}:${lastNightPoison.targetId}`
      : null;

    if (
      (!keySave || brain.disclosedKeys.has(keySave)) &&
      (!keyPoison || brain.disclosedKeys.has(keyPoison)) &&
      brain.hasRevealedRole &&
      !fakeWitchClaimed
    ) {
      return;
    }

    brain.hasRevealedRole = true;
    this.registerClaim(mem, bot.id, 'WITCH', room.dayNumber, 0.9);

    const statements: string[] = [];
    if (saveToReport && keySave && !brain.disclosedKeys.has(keySave)) {
      brain.disclosedKeys.add(keySave);
      mem.witchSaveReports.push({
        speakerId: bot.id,
        day: room.dayNumber,
        savedTargetId: saveToReport.targetId,
        saveNight: saveToReport.night,
      });
      const savedName = getPlayerById(room, saveToReport.targetId)?.name ?? 'người đó';
      const selfSaved = saveToReport.targetId === bot.id;
      statements.push(
        selfSaved
          ? `đêm ${saveToReport.night} Sói cắn tôi nên tôi đã tự cứu mình`
          : `đêm ${saveToReport.night} ${savedName} bị Sói cắn và tôi đã dùng bình cứu cứu ${savedName} (họ không phải Sói)`,
      );
    }

    if (lastNightPoison && keyPoison && !brain.disclosedKeys.has(keyPoison)) {
      brain.disclosedKeys.add(keyPoison);
      mem.witchPoisonReports.push({
        speakerId: bot.id,
        day: room.dayNumber,
        poisonedTargetId: lastNightPoison.targetId,
        poisonNight: lastNightPoison.night,
      });
      const poisonedName = getPlayerById(room, lastNightPoison.targetId)?.name ?? 'người đó';
      statements.push(`đêm qua tôi đã đầu độc ${poisonedName}`);
    }

    if (statements.length === 0) {
      if (fakeWitchClaimed) {
        statements.push('tôi mới là Phù Thủy thật, kẻ nhận Phù Thủy kia là giả mạo');
      } else if (selfUnderFire) {
        statements.push('đừng treo tôi, tôi là Phù Thủy vẫn đang giữ thuốc hỗ trợ làng');
      } else {
        return;
      }
    }

    const intro = fakeWitchClaimed
      ? 'Khoan! Tôi mới là Phù Thủy thật:'
      : 'Tôi là Phù Thủy xin báo thông tin:';
    emitChat(room, 'PUBLIC', bot, `${intro} ${statements.join('; ')}.`);
  }

  private maybeSpeakAsRealDetective(
    room: RoomStateInternal,
    mem: RoomAIMemory,
    bot: PlayerState,
    brain: BotBrain,
    emitChat: BotChatEmitter,
  ): void {
    if (bot.detectiveHistory.length === 0) return;
    const latest = bot.detectiveHistory[bot.detectiveHistory.length - 1];
    const key = `det:${latest.dayNumber}:${latest.targetIds.join(',')}`;
    if (brain.disclosedKeys.has(key)) return;

    const fakeDet = this.getClaimantsOfRole(mem, 'DETECTIVE').some(
      (c) => c.claimantId !== bot.id,
    );
    const [tA, tB] = latest.targetIds;
    const actionablePair =
      !latest.sameFaction &&
      (this.isConfirmedTownPublicly(room, mem, tA) ||
        this.isConfirmedTownPublicly(room, mem, tB) ||
        mem.moonClearedIds.has(tA) ||
        mem.moonClearedIds.has(tB) ||
        this.isConfirmedWolfPublicly(mem, tA) ||
        this.isConfirmedWolfPublicly(mem, tB));
    // Smart Detective timing: avoid exposing self on Day 1 for an unactionable pair;
    // reveal immediately when actionable, counter-claiming, or on Day 2+ with multiple checks!
    const shouldReveal =
      brain.hasRevealedRole ||
      fakeDet ||
      actionablePair ||
      (room.dayNumber >= 2 &&
        (bot.detectiveHistory.length >= 2 ||
          !latest.sameFaction ||
          randFloat() < 0.55 + brain.personality.boldness * 0.3));

    if (!shouldReveal) return;

    brain.hasRevealedRole = true;
    brain.disclosedKeys.add(key);
    this.registerClaim(mem, bot.id, 'DETECTIVE', room.dayNumber, 0.88);
    mem.detectiveReports.push({
      speakerId: bot.id,
      day: room.dayNumber,
      targetIds: latest.targetIds,
      sameFaction: latest.sameFaction,
      checkDay: latest.dayNumber,
    });

    const verdict = latest.sameFaction
      ? `CÙNG PHE`
      : `KHÁC PHE (ít nhất 1 người không phải Dân)`;
    emitChat(
      room,
      'PUBLIC',
      bot,
      `Tôi là Thám Tử: đêm ${latest.dayNumber} tôi đối chiếu ${latest.targetNames[0]} và ${latest.targetNames[1]} -> họ ${verdict}!`,
    );
  }

  private maybeSpeakAsRealMedium(
    room: RoomStateInternal,
    mem: RoomAIMemory,
    bot: PlayerState,
    brain: BotBrain,
    emitChat: BotChatEmitter,
  ): void {
    if (bot.mediumHistory.length === 0) return;
    const latest = bot.mediumHistory[bot.mediumHistory.length - 1];
    const key = `med:${latest.dayNumber}:${latest.targetId}`;
    if (brain.disclosedKeys.has(key)) return;

    const useful =
      !room.settings.revealRoleOnDeath ||
      mem.claims.has(latest.targetId) ||
      randFloat() < 0.5;
    if (!useful) return;

    brain.hasRevealedRole = true;
    brain.disclosedKeys.add(key);
    this.registerClaim(mem, bot.id, 'MEDIUM', room.dayNumber, 0.85);
    mem.mediumReports.push({
      speakerId: bot.id,
      day: room.dayNumber,
      deadTargetId: latest.targetId,
      role: latest.role,
      isWolf: Boolean(ROLE_REGISTRY[latest.role].isWolfPack),
    });

    emitChat(
      room,
      'PUBLIC',
      bot,
      `Tôi là Cô Đồng: đêm qua gọi hồn ${latest.targetName}, họ thật sự là ${latest.roleName}!`,
    );
  }

  private maybeSpeakAsRealBodyguard(
    room: RoomStateInternal,
    mem: RoomAIMemory,
    bot: PlayerState,
    brain: BotBrain,
    emitChat: BotChatEmitter,
  ): void {
    const lastGuard = brain.bgProtectHistory.find((g) => g.night === room.dayNumber);
    const underFire = (mem.accusationsToday.get(bot.id)?.length ?? 0) >= 1;
    const peacefulLastNight = mem.peacefulNights.has(room.dayNumber);
    const witchClaimedSaveTonight = mem.witchSaveReports.some(
      (r) => r.saveNight === room.dayNumber,
    );

    if (
      lastGuard &&
      peacefulLastNight &&
      !witchClaimedSaveTonight &&
      (underFire || randFloat() < 0.25 + brain.personality.boldness * 0.25)
    ) {
      const key = `bg:${lastGuard.night}:${lastGuard.targetId}`;
      if (brain.disclosedKeys.has(key)) return;
      brain.hasRevealedRole = true;
      brain.disclosedKeys.add(key);
      this.registerClaim(mem, bot.id, 'BODYGUARD', room.dayNumber, 0.8);
      mem.bodyguardReports.push({
        speakerId: bot.id,
        day: room.dayNumber,
        protectedTargetId: lastGuard.targetId,
        night: lastGuard.night,
      });
      const targetName = getPlayerById(room, lastGuard.targetId)?.name ?? 'người đó';
      const selfProtected = lastGuard.targetId === bot.id;
      emitChat(
        room,
        'PUBLIC',
        bot,
        selfProtected
          ? 'Đêm qua không ai chết vì tôi là Bảo Vệ đã tự che chở cho bản thân!'
          : `Đêm qua không ai chết vì tôi là Bảo Vệ đã che chở cho ${targetName}!`,
      );
    }
  }

  private maybeSpeakAsWolfBluff(
    room: RoomStateInternal,
    mem: RoomAIMemory,
    bot: PlayerState,
    brain: BotBrain,
    emitChat: BotChatEmitter,
    isCounterPhase: boolean,
  ): void {
    const living = getLiving(room);
    const seerClaimants = this.getClaimantsOfRole(mem, 'SEER');
    const realSeerClaimed = seerClaimants.some((c) => c.claimantId !== bot.id);
    const wolfAccusedBySeer = mem.seerReports.some(
      (r) =>
        r.day === room.dayNumber &&
        r.isWerewolf &&
        Boolean(getPlayerById(room, r.targetId)) &&
        isWolfPackMember(getPlayerById(room, r.targetId)!),
    );
    const selfAccused = (mem.accusationsToday.get(bot.id)?.length ?? 0) >= 1;

    // 1. Fake Seer Strategy (Proactive or Counter-Claim!)
    const isDesignatedFakeSeer =
      mem.wolfPack.fakeSeerWolfId === bot.id ||
      (mem.wolfPack.fakeSeerWolfId !== null &&
        !getPlayerById(room, mem.wolfPack.fakeSeerWolfId)?.isAlive &&
        selfAccused);

    const alreadyFakeSeer = mem.claims.get(bot.id)?.role === 'SEER';

    const shouldFakeSeer =
      roleExistsInDeck(room, 'SEER') &&
      !this.deadRoleRevealed(mem, 'SEER') &&
      !mem.foggyNights.has(room.dayNumber) &&
      (alreadyFakeSeer ||
        (!isCounterPhase &&
          isDesignatedFakeSeer &&
          brain.plannedFakeRole === 'SEER' &&
          (room.dayNumber === 1
            ? randFloat() < 0.42
            : randFloat() < 0.65)) ||
        (isCounterPhase &&
          realSeerClaimed &&
          !seerClaimants.some((c) => {
            const p = getPlayerById(room, c.claimantId);
            return p && isWolfPackMember(p);
          }) &&
          (isDesignatedFakeSeer || selfAccused) &&
          (wolfAccusedBySeer ? randFloat() < 0.78 : randFloat() < 0.45)));

    if (shouldFakeSeer) {
      // Avoid posting twice on the same day
      const alreadyReportedToday = mem.seerReports.some(
        (r) => r.speakerId === bot.id && r.day === room.dayNumber,
      );
      if (alreadyReportedToday) return;

      mem.wolfPack.fakeSeerWolfId = bot.id;
      this.registerClaim(mem, bot.id, 'SEER', room.dayNumber, 0.85);

      const checkedIds = new Set(brain.fakeSeerHistory.map((h) => h.targetId));
      const witchClearedIds = new Set<string>(
        mem.witchSaveReports
          .filter((ws) => mem.peacefulNights.has(ws.saveNight))
          .map((ws) => ws.savedTargetId),
      );
      const nonWolves = living.filter(
        (p) =>
          p.id !== bot.id &&
          !isWolfPackMember(p) &&
          !checkedIds.has(p.id) &&
          !mem.moonClearedIds.has(p.id) &&
          !witchClearedIds.has(p.id) &&
          room.revealedMayorId !== p.id,
      );
      const fellowWolves = living.filter(
        (p) => p.id !== bot.id && isWolfPackMember(p) && !checkedIds.has(p.id),
      );

      // Decide whether to frame a wolf-immune SK / real Seer / villager as WOLF or clear a packmate/villager!
      const rivalSeer = seerClaimants
        .map((c) => getPlayerById(room, c.claimantId))
        .find((p): p is PlayerState =>
          Boolean(
            p &&
              p.isAlive &&
              p.id !== bot.id &&
              !checkedIds.has(p.id) &&
              !witchClearedIds.has(p.id),
          ),
        );
      const immuneSuspect = nonWolves.find(
        (p) =>
          (mem.wolfPack.suspectedImmuneIds.has(p.id) &&
            !mem.witchSaveReports.some((r) => r.savedTargetId === p.id) &&
            !mem.bodyguardReports.some((r) => r.protectedTargetId === p.id)) ||
          mem.wolfPack.knownRoles.get(p.id) === 'SERIAL_KILLER' ||
          mem.wolfPack.knownRoles.get(p.id) === 'PIPER' ||
          mem.wolfPack.knownRoles.get(p.id) === 'ARSONIST',
      );

      let target: PlayerState | undefined;
      let reportWolf = true;

      if (immuneSuspect) {
        // Smart Wolf counterplay: frame wolf-immune Serial Killer / Solo Threat as Wolf so Town lynches them!
        target = immuneSuspect;
        reportWolf = true;
      } else if (rivalSeer && !mem.moonClearedIds.has(rivalSeer.id) && randFloat() < 0.72) {
        target = rivalSeer;
        reportWolf = true;
      } else if (
        nonWolves.length > 0 &&
        (wolfAccusedBySeer || room.dayNumber >= 2 || randFloat() < 0.58)
      ) {
        // Prefer framing a vocal/known non-wolf (avoiding Hunter/Elder/Tanner if Wolf Seer knows!)
        const safeFramePool = nonWolves.filter((p) => {
          const known = mem.wolfPack.knownRoles.get(p.id);
          return known !== 'HUNTER' && known !== 'ELDER' && known !== 'TANNER';
        });
        target = pickRandom(safeFramePool.length > 0 ? safeFramePool : nonWolves);
        reportWolf = true;
      } else if (fellowWolves.length > 0 && randFloat() < 0.45) {
        // Clear a packmate to build wolf-pocket alliance
        target = pickRandom(fellowWolves);
        reportWolf = false;
      } else {
        // Clear a random villager to look credible!
        target = pickRandom(nonWolves);
        reportWolf = false;
      }

      if (target) {
        brain.fakeSeerHistory.push({
          day: room.dayNumber,
          targetId: target.id,
          isWerewolf: reportWolf,
        });
        mem.seerReports.push({
          speakerId: bot.id,
          day: room.dayNumber,
          targetId: target.id,
          isWerewolf: reportWolf,
          checkDay: room.dayNumber,
        });
        if (reportWolf) {
          const acc = mem.accusationsToday.get(target.id) ?? [];
          if (!acc.includes(bot.id)) {
            acc.push(bot.id);
            mem.accusationsToday.set(target.id, acc);
          }
        }

        const msg = alreadyFakeSeer
          ? reportWolf
            ? `Đêm ${room.dayNumber} tôi soi tiếp ${target.name} -> ra MA SÓI! Treo ${target.name} ngay!`
            : `Đêm ${room.dayNumber} tôi soi ${target.name} -> là Dân thiện nhé mọi người.`
          : realSeerClaimed
            ? reportWolf
              ? `Đừng tin kẻ kia! Tôi mới là Tiên Tri thật — đêm qua tôi soi ${target.name} chính là MA SÓI!`
              : `Khoan! Tôi mới là Tiên Tri thật, đêm qua tôi soi ${target.name} là phe Thiện!`
            : reportWolf
              ? `Tôi nhận Tiên Tri luôn: đêm qua tôi soi ${target.name} là MA SÓI! Đề nghị cả làng treo ${target.name}!`
              : `Tôi là Tiên Tri, báo sớm cho làng biết đêm qua tôi soi ${target.name} là Dân thiện.`;

        emitChat(room, 'PUBLIC', bot, msg);
        return;
      }
    }

    // 2. Occasional Fake Witch on peaceful night if real Witch hasn't spoken!
    if (
      isCounterPhase &&
      mem.peacefulNights.has(room.dayNumber) &&
      roleExistsInDeck(room, 'WITCH') &&
      !this.deadRoleRevealed(mem, 'WITCH') &&
      this.getClaimantsOfRole(mem, 'WITCH').length === 0 &&
      mem.wolfPack.fakeWitchWolfId === null &&
      bot.id !== mem.wolfPack.fakeSeerWolfId &&
      randFloat() < 0.16
    ) {
      const pocketCandidate =
        living.find((p) => p.id !== bot.id && isWolfPackMember(p)) ??
        living.find((p) => p.id !== bot.id);
      if (pocketCandidate) {
        mem.wolfPack.fakeWitchWolfId = bot.id;
        this.registerClaim(mem, bot.id, 'WITCH', room.dayNumber, 0.72);
        mem.witchSaveReports.push({
          speakerId: bot.id,
          day: room.dayNumber,
          savedTargetId: pocketCandidate.id,
          saveNight: room.dayNumber,
        });
        emitChat(
          room,
          'PUBLIC',
          bot,
          `Đêm qua không ai chết vì tôi là Phù Thủy đã cứu ${pocketCandidate.name}! Mọi người đừng nghi ${pocketCandidate.name}.`,
        );
        return;
      }
    }

    // 3. Fake Villager / Cover claim if under accusation
    if (isCounterPhase && selfAccused && !mem.claims.has(bot.id)) {
      const cover =
        brain.plannedFakeRole === 'SEER' || brain.plannedFakeRole === 'CURSED'
          ? 'VILLAGER'
          : brain.plannedFakeRole;
      this.registerClaim(mem, bot.id, cover, room.dayNumber, 0.5);
      const coverName = ROLE_REGISTRY[cover].name;
      emitChat(
        room,
        'PUBLIC',
        bot,
        `Oan quá! Tôi chỉ là ${coverName} thôi, đừng nghe lời vu khống vô căn cứ!`,
      );
    }
  }

  private maybeSpeakAsExecutioner(
    room: RoomStateInternal,
    mem: RoomAIMemory,
    bot: PlayerState,
    brain: BotBrain,
    emitChat: BotChatEmitter,
  ): void {
    // Mixed-faction Lovers prioritize couple survival over Executioner contract!
    if (isInMixedLovers(room, bot.id)) {
      return;
    }
    const partnerId = getLoverPartnerId(room, bot.id);
    // If target already died at night -> act as Tanner!
    if (!room.executionerTargetId || room.executionerTargetId === partnerId) {
      this.maybeSpeakAsTanner(room, mem, bot, brain, emitChat);
      return;
    }
    const target = getPlayerById(room, room.executionerTargetId);
    if (!target || !target.isAlive) {
      this.maybeSpeakAsTanner(room, mem, bot, brain, emitChat);
      return;
    }

    const alreadyClaimedSeer = mem.claims.get(bot.id)?.role === 'SEER';
    // On Day 1, Executioner waits ~55% of the time so Town/Wolves don't immediately treat an unprovoked push as obvious Exe
    if (room.dayNumber === 1 && !alreadyClaimedSeer && randFloat() < 0.55) {
      return;
    }
    const targetCleared =
      mem.moonClearedIds.has(target.id) ||
      room.revealedMayorId === target.id ||
      mem.witchSaveReports.some((w) => w.savedTargetId === target.id && mem.peacefulNights.has(w.saveNight));

    // Executioner fake-claims Seer (~22%) when target isn't hard-cleared and night wasn't Foggy, or pushes as Villager!
    if (
      !targetCleared &&
      !mem.foggyNights.has(room.dayNumber) &&
      (alreadyClaimedSeer ||
        (roleExistsInDeck(room, 'SEER') &&
          !this.deadRoleRevealed(mem, 'SEER') &&
          randFloat() < 0.22)) &&
      !mem.seerReports.some((r) => r.speakerId === bot.id && r.targetId === target.id)
    ) {
      this.registerClaim(mem, bot.id, 'SEER', room.dayNumber, 0.85);
      mem.seerReports.push({
        speakerId: bot.id,
        day: room.dayNumber,
        targetId: target.id,
        isWerewolf: true,
        checkDay: room.dayNumber,
      });
      const acc = mem.accusationsToday.get(target.id) ?? [];
      if (!acc.includes(bot.id)) {
        acc.push(bot.id);
        mem.accusationsToday.set(target.id, acc);
      }
      emitChat(
        room,
        'PUBLIC',
        bot,
        `Tôi nhận Tiên Tri luôn! Đêm qua tôi soi ${target.name} chính là MA SÓI! Cả làng treo ${target.name} ngay hôm nay đi!`,
      );
      return;
    }

    const acc = mem.accusationsToday.get(target.id) ?? [];
    if (!acc.includes(bot.id)) {
      acc.push(bot.id);
      mem.accusationsToday.set(target.id, acc);
    }
    const exeLines = [
      `Tôi theo dõi từ đầu ván thấy ${target.name} cực kỳ khả nghi, hôm nay đề nghị dồn phiếu treo ${target.name}!`,
      `Ánh mắt và thái độ của ${target.name} rất giống Sói trà trộn, mọi người vote ${target.name} đi!`,
      `Nếu chưa có hướng khác thì hôm nay tôi đề xuất treo ${target.name} để lấy dữ kiện!`,
    ];
    emitChat(room, 'PUBLIC', bot, pickRandom(exeLines) ?? exeLines[0]);
  }

  private maybeSpeakAsTanner(
    room: RoomStateInternal,
    mem: RoomAIMemory,
    bot: PlayerState,
    brain: BotBrain,
    emitChat: BotChatEmitter,
  ): void {
    // Tanner subtly baits suspicion without shouting "I am Tanner!"
    if (randFloat() > 0.65) return;
    const living = getLiving(room).filter((p) => p.id !== bot.id);
    if (living.length === 0) return;

    // Pick a trusted/innocent player to weakly accuse or claim a contested role!
    const trusted =
      living.find(
        (p) =>
          room.revealedMayorId === p.id ||
          mem.moonClearedIds.has(p.id) ||
          mem.claims.get(p.id)?.role === 'SEER',
      ) ?? pickRandom(living);

    if (!trusted) return;
    brain.tannerAggroTargetId = trusted.id;
    const acc = mem.accusationsToday.get(trusted.id) ?? [];
    if (!acc.includes(bot.id)) {
      acc.push(bot.id);
      mem.accusationsToday.set(trusted.id, acc);
    }

    const lines = [
      `Tôi thấy ${trusted.name} nói chuyện rất đáng ngờ, cứ treo ${trusted.name} trước đi!`,
      `Đừng tin ${trusted.name}, tôi cảm giác ${trusted.name} là Sói rõ mồn một!`,
      `Hôm nay tôi không cần bằng chứng nhiều, cứ vote ${trusted.name} đi!`,
    ];
    emitChat(room, 'PUBLIC', bot, pickRandom(lines) ?? lines[0]);
  }

  private speakReactionOrDefense(
    room: RoomStateInternal,
    mem: RoomAIMemory,
    bot: PlayerState,
    brain: BotBrain,
    emitChat: BotChatEmitter,
  ): boolean {
    const living = getLiving(room);
    const livingOthers = living.filter((p) => p.id !== bot.id);
    if (livingOthers.length === 0) return false;

    const myAccusers = mem.accusationsToday.get(bot.id) ?? [];
    // 1. Defend self if accused!
    if (myAccusers.length > 0) {
      if (bot.role === 'HUNTER' && !bot.turnedWerewolf && randFloat() < 0.78) {
        this.registerClaim(mem, bot.id, 'HUNTER', room.dayNumber, 0.8);
        emitChat(
          room,
          'PUBLIC',
          bot,
          'Cẩn thận nhé! Tôi là Thợ Săn — nếu làng treo nhầm tôi, tôi sẽ kéo theo kẻ nghi nhất đấy!',
        );
        return true;
      }
      if (bot.role === 'ELDER' && !bot.turnedWerewolf && randFloat() < 0.85) {
        this.registerClaim(mem, bot.id, 'ELDER', room.dayNumber, 0.85);
        emitChat(
          room,
          'PUBLIC',
          bot,
          'Khoan dừng lại! Tôi là Già Làng — treo tôi là toàn bộ chức năng phe Dân mất sạch đấy!',
        );
        return true;
      }
      if (!isWolfPackMember(bot) && !mem.claims.has(bot.id)) {
        this.registerClaim(mem, bot.id, 'VILLAGER', room.dayNumber, 0.55);
        emitChat(
          room,
          'PUBLIC',
          bot,
          'Tôi là Dân Làng vô tội, mọi người xem kỹ lại logic trước khi vote nhé!',
        );
        return true;
      }
    }

    // 2. React to Seer claims (Express belief OR skepticism! "Dân thì có thể tin có thể ko")
    const partnerId = getLoverPartnerId(room, bot.id);
    const seerClaimants = this.getClaimantsOfRole(mem, 'SEER').filter(
      (c) => getPlayerById(room, c.claimantId)?.isAlive,
    );
    const botIsSeerClaimant = seerClaimants.some((c) => c.claimantId === bot.id);

    // Never talk about yourself in 3rd person if YOU are one of the Seer claimants!
    if (seerClaimants.length >= 2 && !isWolfPackMember(bot) && !botIsSeerClaimant) {
      const sorted = [...seerClaimants].sort(
        (a, b) =>
          (brain.trustInClaimant.get(b.claimantId) ?? 0.5) -
          (brain.trustInClaimant.get(a.claimantId) ?? 0.5),
      );
      const fav = getPlayerById(room, sorted[0].claimantId);
      const doubted = getPlayerById(room, sorted[1].claimantId);
      if (fav && doubted) {
        // Never advocate lynching your own Lover!
        if (partnerId && doubted.id === partnerId) {
          emitChat(
            room,
            'PUBLIC',
            bot,
            `Khoan đã! Hai Tiên Tri đấu nhau nhưng tôi thấy ${doubted.name} nói hợp lý hơn ${fav.name}!`,
          );
          return true;
        }
        const favCred = brain.trustInClaimant.get(fav.id) ?? 0.5;
        if (favCred >= 0.52) {
          const trustClashLines = [
            `Có 2 Tiên Tri là ${fav.name} và ${doubted.name}! Tôi nghiêng về tin ${fav.name} hơn, nghi ${doubted.name} là Sói giả Tiên Tri.`,
            `Giữa ${fav.name} với ${doubted.name} thì tôi tin ${fav.name} hơn, đề nghị kiểm tra ${doubted.name}!`,
            `Phân tích logic tôi nghiêng về tin ${fav.name}, khả năng cao ${doubted.name} đang giả Tiên Tri.`,
          ];
          emitChat(room, 'PUBLIC', bot, pickRandom(trustClashLines) ?? trustClashLines[0]);
        } else {
          const doubtClashLines = [
            `Hai Tiên Tri ${fav.name} và ${doubted.name} đấu nhau khó đoán quá, tôi vẫn chưa tin hẳn ai cả!`,
            `Cả ${fav.name} lẫn ${doubted.name} đều chưa có đủ bằng chứng, tôi chưa tin ai trong 2 người này đâu!`,
            `Kèo 2 Tiên Tri ${fav.name} vs ${doubted.name} căng quá, tôi tạm chưa tin hẳn bên nào.`,
          ];
          emitChat(room, 'PUBLIC', bot, pickRandom(doubtClashLines) ?? doubtClashLines[0]);
        }
        return true;
      }
    } else if (seerClaimants.length === 1 && seerClaimants[0].claimantId !== bot.id && !botIsSeerClaimant) {
      const seerClaimant = getPlayerById(room, seerClaimants[0].claimantId);
      const latestReport = [...mem.seerReports]
        .reverse()
        .find((r) => r.speakerId === seerClaimants[0].claimantId);
      if (seerClaimant && latestReport) {
        const cred = brain.trustInClaimant.get(seerClaimant.id) ?? 0.5;
        const target = getPlayerById(room, latestReport.targetId);

        // Protect Lover from Seer accusations!
        if (partnerId && target && target.id === partnerId && latestReport.isWerewolf) {
          emitChat(
            room,
            'PUBLIC',
            bot,
            `Khoan đã, tôi không tin ${seerClaimant.name} là Tiên Tri thật đâu, đừng vội treo ${target.name}!`,
          );
          return true;
        }

        if (isWolfPackMember(bot)) {
          // Wolf either sows doubt on real Seer OR supports fake-Seer packmate (NEVER talk about self in 3rd person!)
          if (isWolfPackMember(seerClaimant) && target && target.isAlive) {
            if (target.id === bot.id) {
              emitChat(
                room,
                'PUBLIC',
                bot,
                latestReport.isWerewolf
                  ? `Khoan! ${seerClaimant.name} nhìn nhầm rồi, tôi không phải Sói đâu!`
                  : `Cảm ơn ${seerClaimant.name} đã soi minh oan cho tôi, cả làng yên tâm giữ tôi lại nhé!`,
              );
              return true;
            }
            emitChat(
              room,
              'PUBLIC',
              bot,
              latestReport.isWerewolf
                ? `Tôi thấy ${seerClaimant.name} nói có lý, treo ${target.name} kiểm chứng đi!`
                : `Đồng ý tin ${seerClaimant.name}, vậy tạm giữ ${target.name} lại.`,
            );
            return true;
          }
          // Sow doubt against real Seer
          if (target && target.isAlive && isWolfPackMember(target) && randFloat() < 0.72) {
            emitChat(
              room,
              'PUBLIC',
              bot,
              target.id === bot.id
                ? `Khoan đã, chắc gì ${seerClaimant.name} là Tiên Tri thật? Tự dưng vu khống tôi là Sói!`
                : `Khoan đã, chắc gì ${seerClaimant.name} là Tiên Tri thật? Nhỡ Sói giả danh đẩy ${target.name} thì sao!`,
            );
            return true;
          }
        } else if (target && target.isAlive) {
          // Never agree to lynch yourself in 3rd person!
          if (target.id === bot.id && latestReport.isWerewolf) {
            emitChat(
              room,
              'PUBLIC',
              bot,
              `Tôi bị vu oan! Tôi không phải Ma Sói, ${seerClaimant.name} chắc chắn là Tiên Tri giả!`,
            );
            return true;
          }
          if (target.id === bot.id && !latestReport.isWerewolf) {
            emitChat(
              room,
              'PUBLIC',
              bot,
              `Cảm ơn ${seerClaimant.name} đã soi tôi là phe Thiện, tôi tạm tin ${seerClaimant.name}!`,
            );
            return true;
          }
          // Villager decides to trust OR doubt based on credibility & skepticism!
          if (cred >= 0.62 && latestReport.isWerewolf) {
            const trustLines = [
              `Tôi tin ${seerClaimant.name}, hôm nay theo Tiên Tri vote ${target.name}!`,
              `Lập luận của ${seerClaimant.name} khá thuyết phục, tôi tin và theo kèo treo ${target.name}!`,
              `Tôi tin ${seerClaimant.name} lần này, dồn phiếu kiểm chứng ${target.name} đi mọi người!`,
            ];
            emitChat(room, 'PUBLIC', bot, pickRandom(trustLines) ?? trustLines[0]);
            return true;
          } else if (cred < 0.52) {
            const doubtLines = [
              `Tôi chưa tin ${seerClaimant.name} lắm đâu, cẩn thận Sói giả Tiên Tri dẫn dắt làng!`,
              `Khoan vội nghe theo ${seerClaimant.name}, tôi chưa tin hẳn đâu — coi chừng bẫy Sói giả Tiên Tri!`,
              `Thông tin của ${seerClaimant.name} chưa kiểm chứng được, tôi chưa tin đâu mọi người cứ bình tĩnh!`,
            ];
            emitChat(room, 'PUBLIC', bot, pickRandom(doubtLines) ?? doubtLines[0]);
            return true;
          }
        }
      }
    }

    // 2b. Wolves subtly expose a wolf-immune Serial Killer / Solo Threat in chat so Town helps lynch them!
    if (isWolfPackMember(bot) && bot.role !== 'WHITE_WOLF') {
      const immuneTarget = livingOthers.find(
        (p) =>
          p.id !== partnerId &&
          !isWolfPackMember(p) &&
          mem.wolfPack.suspectedImmuneIds.has(p.id) &&
          !mem.witchSaveReports.some((r) => r.savedTargetId === p.id) &&
          !mem.bodyguardReports.some((r) => r.protectedTargetId === p.id) &&
          roleExistsInDeck(room, 'SERIAL_KILLER'),
      );
      if (immuneTarget) {
        const acc = mem.accusationsToday.get(immuneTarget.id) ?? [];
        if (!acc.includes(bot.id)) {
          acc.push(bot.id);
          mem.accusationsToday.set(immuneTarget.id, acc);
        }
        const skPushLines = [
          `Cả làng cẩn thận có Sát Nhân ẩn mình, tôi thấy ${immuneTarget.name} im ắng bất thường — đề nghị vote ${immuneTarget.name}!`,
          `Đêm qua có nhiều dấu hiệu phe Thứ 3 nguy hiểm, tôi nghi ${immuneTarget.name} nhất, thử treo ${immuneTarget.name} xem sao!`,
        ];
        emitChat(room, 'PUBLIC', bot, pickRandom(skPushLines) ?? skPushLines[0]);
        return true;
      }
    }

    // 3. Generic Villager/Wolf suspicion push (STAY IN CHARACTER: never claim "Dân thường" if already claimed SEER/WITCH!)
    const topSuspect = this.getMostSuspiciousTarget(room, mem, bot, brain, true);
    if (topSuspect && topSuspect.score >= 22) {
      const acc = mem.accusationsToday.get(topSuspect.player.id) ?? [];
      if (!acc.includes(bot.id)) {
        acc.push(bot.id);
        mem.accusationsToday.set(topSuspect.player.id, acc);
      }
      const existingClaim = mem.claims.get(bot.id)?.role;
      const alreadyClaimedPower = Boolean(existingClaim && existingClaim !== 'VILLAGER');
      const susName = topSuspect.player.name;
      const wolfPushLines = [
        `Tôi chỉ là Dân thường, nhưng thấy ${susName} khá mờ ám, mọi người nghĩ sao?`,
        `Tôi là Dân thôi, quan sát từ nãy giờ thấy ${susName} có nhiều điểm bất thường, đáng để vote!`,
        `Mình là Dân thường chưa có tin gì, nhưng thấy ${susName} đáng nghi nhất bàn lúc này.`,
      ];
      const townPushLines = [
        `Phân tích từ đầu ván tới giờ tôi nghi ${susName} nhất, đề xuất vote ${susName}.`,
        `Xâu chuỗi lại các lời khai với phiếu bầu thì ${susName} lộ nhiều sơ hở nhất, tôi vote ${susName}!`,
        `Mọi người để ý ${susName} xem, tôi thấy khả năng cao ${susName} thuộc phe ác — hôm nay treo ${susName} nhé!`,
        `Tôi đặt dấu hỏi lớn lên ${susName}, nếu không ai có chứng cứ minh oan thì tôi bỏ phiếu ${susName}.`,
      ];
      const msg =
        isWolfPackMember(bot) && !alreadyClaimedPower
          ? (pickRandom(wolfPushLines) ?? wolfPushLines[0])
          : (pickRandom(townPushLines) ?? townPushLines[0]);
      if (isWolfPackMember(bot) && !mem.claims.has(bot.id)) {
        this.registerClaim(mem, bot.id, 'VILLAGER', room.dayNumber, 0.45);
      }
      emitChat(room, 'PUBLIC', bot, msg);
      return true;
    }

    return false;
  }

  private deadRoleRevealed(mem: RoomAIMemory, role: RoleId): boolean {
    for (const r of mem.revealedDeadRoles.values()) {
      if (r === role) return true;
    }
    return false;
  }

  // =========================================================================
  // TARGET SELECTION HELPERS
  // =========================================================================

  private getMostSuspiciousTarget(
    room: RoomStateInternal,
    mem: RoomAIMemory,
    bot: PlayerState,
    brain: BotBrain,
    excludePartner = true,
  ): { player: PlayerState; score: number } | null {
    const partnerId = excludePartner ? getLoverPartnerId(room, bot.id) : null;
    const candidates = getLiving(room).filter(
      (p) => p.id !== bot.id && p.id !== partnerId,
    );
    if (candidates.length === 0) return null;

    let best: PlayerState = candidates[0];
    let bestScore = -Infinity;
    for (const c of candidates) {
      let score = brain.suspicion.get(c.id) ?? 0;
      // Wolves avoid suspecting fellow wolves (except White Wolf in late game or bussing)
      if (isWolfPackMember(bot) && bot.role !== 'WHITE_WOLF' && isWolfPackMember(c)) {
        score = -95;
      }
      if (score > bestScore) {
        bestScore = score;
        best = c;
      }
    }
    return { player: best, score: bestScore };
  }

  private getMostTrustedTownie(
    room: RoomStateInternal,
    mem: RoomAIMemory,
    bot: PlayerState,
    brain: BotBrain,
    candidates: PlayerState[],
  ): PlayerState | null {
    if (candidates.length === 0) return null;
    let best = candidates[0];
    let bestPriority = -Infinity;

    for (const c of candidates) {
      let priority = -(brain.suspicion.get(c.id) ?? 0);
      const claim = mem.claims.get(c.id);
      const cred = brain.trustInClaimant.get(c.id) ?? 0.5;

      if (claim?.role === 'SEER' && cred >= 0.55) priority += 90 * cred;
      else if (claim?.role === 'WITCH' && cred >= 0.55) priority += 65 * cred;
      else if (claim?.role === 'DETECTIVE' && cred >= 0.55) priority += 60 * cred;
      else if (room.revealedMayorId === c.id) priority += 70;
      else if (mem.moonClearedIds.has(c.id)) priority += 35;

      if (priority > bestPriority) {
        bestPriority = priority;
        best = c;
      }
    }
    return best;
  }

  // =========================================================================
  // NIGHT ACTION DECISIONS (Smart, Coordinated, Zero-Cheating)
  // =========================================================================

  public chooseCupidTargets(
    room: RoomStateInternal,
    bot: PlayerState,
  ): [string, string] | null {
    const living = getLiving(room);
    if (living.length < 2) return null;
    const shuffled = shuffleArray(living);
    // 25% chance Cupid links self with another, 75% links 2 others
    if (randFloat() < 0.25) {
      const other = shuffled.find((p) => p.id !== bot.id);
      if (other) return [bot.id, other.id];
    }
    const others = shuffled.filter((p) => p.id !== bot.id);
    if (others.length >= 2) return [others[0].id, others[1].id];
    return [shuffled[0].id, shuffled[1].id];
  }

  public chooseBodyguardTarget(
    room: RoomStateInternal,
    bot: PlayerState,
  ): string | null {
    const mem = this.getMemory(room);
    const brain = mem.brains.get(bot.id);
    const living = getLiving(room);
    const candidates = living.filter(
      (p) =>
        p.id !== bot.lastProtectedId &&
        (room.settings.rules.bodyguardCanSelfProtect || p.id !== bot.id),
    );
    if (candidates.length === 0) return null;

    if (!brain) return pickRandom(candidates)?.id ?? null;

    // Prioritize protecting Lover if in mixed lovers
    const partnerId = getLoverPartnerId(room, bot.id);
    if (partnerId && candidates.some((c) => c.id === partnerId) && randFloat() < 0.8) {
      brain.bgProtectHistory.push({ night: room.dayNumber, targetId: partnerId });
      return partnerId;
    }

    // Night 1: protect self (if allowed, 35%) or random
    if (room.dayNumber === 1) {
      const selfCand = candidates.find((c) => c.id === bot.id);
      const chosen = selfCand && randFloat() < 0.35 ? selfCand : pickRandom(candidates);
      if (chosen) {
        brain.bgProtectHistory.push({ night: room.dayNumber, targetId: chosen.id });
        return chosen.id;
      }
    }

    // Day 2+: protect highest-priority trusted power role (revealed Seer > Witch > Mayor > Detective)
    const best = this.getMostTrustedTownie(room, mem, bot, brain, candidates);
    const chosen = best && randFloat() < 0.85 ? best : pickRandom(candidates);
    if (chosen) {
      brain.bgProtectHistory.push({ night: room.dayNumber, targetId: chosen.id });
      return chosen.id;
    }
    return null;
  }

  public chooseSilencerTarget(
    room: RoomStateInternal,
    bot: PlayerState,
  ): string | null {
    const mem = this.getMemory(room);
    const brain = mem.brains.get(bot.id);
    const living = getLiving(room);
    const candidates = living.filter(
      (p) => p.id !== bot.lastSilencedId && p.id !== bot.id,
    );
    if (candidates.length === 0) {
      const fallback = living.filter((p) => p.id !== bot.lastSilencedId);
      return pickRandom(fallback)?.id ?? null;
    }
    if (!brain) return pickRandom(candidates)?.id ?? null;

    // Never mute confirmed Seer/Mayor/Witch; mute most suspicious player!
    const scored = candidates
      .map((c) => ({
        p: c,
        s:
          (brain.suspicion.get(c.id) ?? 0) -
          (room.revealedMayorId === c.id ? 90 : 0) -
          (mem.claims.get(c.id)?.role === 'SEER' &&
          (brain.trustInClaimant.get(c.id) ?? 0) > 0.65
            ? 80
            : 0),
      }))
      .sort((a, b) => b.s - a.s);

    return scored[0]?.p.id ?? candidates[0].id;
  }

  public chooseWolfSeerInspectTarget(
    room: RoomStateInternal,
    bot: PlayerState,
  ): string | null {
    const mem = this.getMemory(room);
    const living = getLiving(room);
    const inspected = new Set(bot.wolfSeerHistory.map((h) => h.targetId));
    // Never inspect packmates or already inspected targets!
    const uninspectedNonWolves = living.filter(
      (p) => !isWolfPackMember(p) && !inspected.has(p.id),
    );
    const pool =
      uninspectedNonWolves.length > 0
        ? uninspectedNonWolves
        : living.filter((p) => p.id !== bot.id && !inspected.has(p.id));
    if (pool.length === 0) {
      const anyOther = living.filter((p) => p.id !== bot.id);
      return pickRandom(anyOther)?.id ?? null;
    }

    // Prioritize unrevealed quiet players or players making claims!
    const claimedUnknown = pool.filter(
      (p) => mem.claims.has(p.id) && !mem.wolfPack.knownRoles.has(p.id),
    );
    const chosen =
      claimedUnknown.length > 0 && randFloat() < 0.7
        ? pickRandom(claimedUnknown)
        : pickRandom(pool);
    return chosen?.id ?? null;
  }

  public onWolfSeerResultRecorded(
    room: RoomStateInternal,
    bot: PlayerState,
    targetId: string,
    role: RoleId,
    emitChat: BotChatEmitter,
  ): void {
    const mem = this.getMemory(room);
    mem.wolfPack.knownRoles.set(targetId, role);

    if (room.activeEvent?.id !== 'CURSED_SILENCE') {
      const targetName = getPlayerById(room, targetId)?.name ?? 'người đó';
      const roleName = ROLE_REGISTRY[role].name;
      emitChat(
        room,
        'WEREWOLF',
        bot,
        `[Sói Tiên Tri] Đêm nay tôi soi ${targetName} ra vai ${roleName}!`,
      );
    }
  }

  public chooseWolfTargets(
    room: RoomStateInternal,
    bot: PlayerState,
    maxTargets: number,
    emitChat: BotChatEmitter,
  ): string[] {
    const mem = this.getMemory(room);
    const living = getLiving(room);
    const partnerId = getLoverPartnerId(room, bot.id);
    const nonWolfCandidates = living.filter((p) => !isWolfPackMember(p));
    if (nonWolfCandidates.length === 0) return [];

    // Avoid biting mixed-lover partner unless no other target exists
    const safeForSelf = partnerId
      ? nonWolfCandidates.filter((p) => p.id !== partnerId)
      : nonWolfCandidates;
    const pool = safeForSelf.length > 0 ? safeForSelf : nonWolfCandidates;

    // Coordinate wolf pack target once per night so wolves don't scatter votes!
    if (mem.wolfPack.coordinatedNight !== room.dayNumber) {
      const scored = nonWolfCandidates.map((c) => {
        let priority = randFloat(0, 12);
        const knownRole = mem.wolfPack.knownRoles.get(c.id);
        const claim = mem.claims.get(c.id);

        // Known roles from Wolf Seer!
        if (knownRole === 'SEER') priority += 95;
        else if (knownRole === 'PIPER') priority += 88;
        else if (knownRole === 'WITCH') priority += 72;
        else if (knownRole === 'BODYGUARD') priority += 68;
        else if (knownRole === 'DETECTIVE') priority += 66;
        else if (knownRole === 'MAYOR') priority += 55;
        else if (knownRole === 'APPRENTICE_SEER') priority += 48;
        else if (knownRole === 'ARSONIST') priority += 55;
        else if (knownRole === 'KNIGHT') priority -= 85; // NEVER bite known Knight!
        else if (knownRole === 'ELDER') priority -= 35; // Takes 2 bites!
        else if (knownRole === 'SERIAL_KILLER' && room.settings.rules.serialKillerImmuneToWolf) {
          priority -= 90; // Immune to wolf bite!
        } else if (knownRole === 'TANNER') {
          priority -= 20;
        }

        // Avoid wasting repeat bites on targets that survived an earlier wolf bite without Witch/BG claim (likely SK or Elder!)
        if (
          mem.wolfPack.suspectedImmuneIds.has(c.id) &&
          !mem.witchSaveReports.some((r) => r.savedTargetId === c.id) &&
          !mem.bodyguardReports.some((r) => r.protectedTargetId === c.id)
        ) {
          priority -= 55;
        }

        // If Piper alert is active (and Piper is alive), Wolves urgently hunt uncharmed non-wolves!
        if (
          mem.piperAlertActive &&
          !this.deadRoleRevealed(mem, 'PIPER') &&
          !mem.charmedExposedIds.has(c.id)
        ) {
          priority += 60;
        }

        // Public claims (high value town roles)
        if (claim?.role === 'SEER') {
          // If Bodyguard is likely alive, sometimes bait/pivot to Bodyguard/Witch instead of hitting protected Seer!
          const bgLikelyAlive =
            roleExistsInDeck(room, 'BODYGUARD') &&
            !this.deadRoleRevealed(mem, 'BODYGUARD');
          priority += bgLikelyAlive && randFloat() < 0.35 ? 35 : 85;
        } else if (claim?.role === 'WITCH') priority += 65;
        else if (claim?.role === 'BODYGUARD') priority += 70;
        else if (claim?.role === 'DETECTIVE') priority += 60;
        else if (claim?.role === 'MEDIUM') priority += 35;
        else if (claim?.role === 'ELDER') priority -= 40;
        else if (claim?.role === 'HUNTER') priority -= 25;

        if (room.revealedMayorId === c.id) priority += 58;
        if (mem.moonClearedIds.has(c.id)) priority += 28; // Hard to lynch moon-cleared -> bite them!

        return { p: c, priority };
      });

      scored.sort((a, b) => b.priority - a.priority);
      mem.wolfPack.coordinatedTargets = scored.slice(0, maxTargets).map((x) => x.p.id);
      mem.wolfPack.coordinatedNight = room.dayNumber;

      // Post brief wolf coordination in WEREWOLF chat (unless CURSED_SILENCE)
      if (
        room.activeEvent?.id !== 'CURSED_SILENCE' &&
        mem.wolfPack.coordinatedTargets.length > 0
      ) {
        const names = mem.wolfPack.coordinatedTargets
          .map((id) => getPlayerById(room, id)?.name ?? '')
          .filter(Boolean)
          .join(' và ');
        if (names) {
          emitChat(
            room,
            'WEREWOLF',
            bot,
            `Đêm ${room.dayNumber} cả bầy thống nhất cắn ${names} nhé!`,
          );
        }
      }
    }

    // Follow pack coordination unless it hits bot's own Lover!
    const validCoord = mem.wolfPack.coordinatedTargets.filter((tid) =>
      pool.some((p) => p.id === tid),
    );
    if (validCoord.length >= maxTargets) {
      return validCoord.slice(0, maxTargets);
    }

    const picked = [...validCoord];
    for (const cand of shuffleArray(pool)) {
      if (picked.length >= maxTargets) break;
      if (!picked.includes(cand.id)) picked.push(cand.id);
    }
    return picked;
  }

  public chooseAlphaCurseDecision(
    room: RoomStateInternal,
    _bot: PlayerState,
    bittenPlayerIds: string[],
  ): { curse: boolean; targetId: string | null } {
    if (bittenPlayerIds.length === 0) return { curse: false, targetId: null };
    if (room.dayNumber === 1 && room.settings.rules.noFirstNightKill) {
      return { curse: false, targetId: null };
    }

    const mem = this.getMemory(room);
    const living = getLiving(room);
    const livingWolves = living.filter((p) => isWolfPackMember(p)).length;

    // Pick best target among bitten players to convert
    let bestTargetId: string | null = null;
    let bestValue = -Infinity;

    for (const tid of bittenPlayerIds) {
      const known = mem.wolfPack.knownRoles.get(tid);
      if (known === 'SERIAL_KILLER' && room.settings.rules.serialKillerImmuneToWolf) {
        continue; // Cannot curse immune SK!
      }
      let value = 20;
      const claim = mem.claims.get(tid);
      if (room.revealedMayorId === tid) value += 65; // Confirmed townie turned wolf is devastating!
      if (mem.moonClearedIds.has(tid)) value += 55;
      if (claim?.role === 'SEER' || known === 'SEER') value += 50;
      if (claim?.role === 'WITCH' || known === 'WITCH') value += 40;
      if (claim?.role === 'BODYGUARD' || known === 'BODYGUARD') value += 35;

      if (value > bestValue) {
        bestValue = value;
        bestTargetId = tid;
      }
    }

    if (!bestTargetId) return { curse: false, targetId: null };

    // Selective curse: high-value cleared townies or late urgency (avoids auto-curbing every Night 1)
    const urgent = livingWolves <= 1 || living.length <= 7;
    const curseProb =
      bestValue >= 65
        ? 0.78
        : urgent
          ? 0.65
          : room.dayNumber === 1
            ? 0.24
            : 0.5;

    return {
      curse: randFloat() < curseProb,
      targetId: bestTargetId,
    };
  }

  public chooseWhiteWolfTarget(
    room: RoomStateInternal,
    bot: PlayerState,
  ): string | null {
    const living = getLiving(room);
    const partnerId = getLoverPartnerId(room, bot.id);
    const others = living.filter((p) => p.id !== bot.id && p.id !== partnerId);
    if (others.length === 0) return null;

    const otherWolves = others.filter((p) => isWolfPackMember(p));
    const nonWolves = others.filter((p) => !isWolfPackMember(p));

    // White Wolf MUST thin fellow wolves so they don't dominate votes & White Wolf reaches solo endgame!
    // Early even night with >=2 other wolves or late game -> bite a fellow wolf!
    if (otherWolves.length >= 2 || (otherWolves.length >= 1 && living.length <= 6)) {
      return pickRandom(otherWolves)?.id ?? null;
    }
    if (otherWolves.length === 1 && nonWolves.length <= 2) {
      return otherWolves[0].id;
    }
    if (otherWolves.length > 0 && randFloat() < 0.65) {
      return pickRandom(otherWolves)?.id ?? null;
    }
    // Otherwise eliminate a dangerous villager threat
    const mem = this.getMemory(room);
    const threat = nonWolves.find(
      (p) => mem.claims.get(p.id)?.role === 'SEER' || mem.claims.get(p.id)?.role === 'WITCH',
    );
    return threat?.id ?? pickRandom(others)?.id ?? null;
  }

  public chooseWitchAction(
    room: RoomStateInternal,
    bot: PlayerState,
    bittenPlayerIds: string[],
  ): { save: boolean; saveTargetId: string | null; poisonTargetId: string | null } {
    if (room.dayNumber === 1 && room.settings.rules.noFirstNightKill) {
      return { save: false, saveTargetId: null, poisonTargetId: null };
    }

    const mem = this.getMemory(room);
    const brain = mem.brains.get(bot.id);
    const living = getLiving(room);
    const partnerId = getLoverPartnerId(room, bot.id);

    if (brain && bittenPlayerIds.length > 0) {
      brain.witchBittenHistory.push({
        night: room.dayNumber,
        targetIds: [...bittenPlayerIds],
      });
    }

    const canSelfSave =
      room.dayNumber > 1 || room.settings.rules.witchCanSelfSaveNight1;

    let saveTargetId: string | null = null;
    if (bot.witchPotions.hasHeal && bittenPlayerIds.length > 0) {
      const validBitten = bittenPlayerIds.filter(
        (id) => id !== bot.id || canSelfSave,
      );

      // Priority: Self > Lover > Confirmed/Claimed Seer/Mayor/Detective > Low-suspicion victim
      const scoredBitten = validBitten.map((id) => {
        let val = 25;
        if (id === bot.id) val += 100;
        if (id === partnerId) val += 95;
        if (room.revealedMayorId === id) val += 75;
        const claim = mem.claims.get(id);
        const cred = brain?.trustInClaimant.get(id) ?? 0.5;
        if (claim?.role === 'SEER' && cred >= 0.5) val += 85;
        if (claim?.role === 'DETECTIVE' && cred >= 0.5) val += 55;
        if (claim?.role === 'BODYGUARD' && cred >= 0.5) val += 50;
        const sus = brain?.suspicion.get(id) ?? 0;
        val -= sus * 0.6;
        return { id, val };
      });
      scoredBitten.sort((a, b) => b.val - a.val);

      const top = scoredBitten[0];
      if (top) {
        let shouldSave = false;
        if (top.id === bot.id || top.id === partnerId) {
          shouldSave = randFloat() < 0.94;
        } else if (top.val >= 65) {
          shouldSave = randFloat() < 0.9;
        } else if (room.dayNumber === 1) {
          // Classic Werewolf meta: frequently save Night 1 to preserve town numbers & confirm an innocent!
          shouldSave = randFloat() < 0.68;
        } else if (top.val >= 15) {
          shouldSave = randFloat() < 0.62;
        }

        if (shouldSave) {
          saveTargetId = top.id;
        }
      }
    }

    let poisonTargetId: string | null = null;
    const canPoisonTonight =
      bot.witchPotions.hasPoison &&
      (!saveTargetId || room.settings.rules.witchCanUseBothPotionsSameNight);

    if (canPoisonTonight && brain) {
      const poisonCandidates = living.filter(
        (p) =>
          p.id !== bot.id &&
          p.id !== partnerId &&
          p.id !== saveTargetId &&
          !bittenPlayerIds.includes(p.id),
      );
      if (poisonCandidates.length > 0) {
        const scored = poisonCandidates
          .map((p) => {
            let sus = brain.suspicion.get(p.id) ?? 0;
            // NEVER carelessly poison revealed Mayor or credible Elder (disables all villager powers!)
            if (room.revealedMayorId === p.id) sus -= 100;
            if (
              mem.claims.get(p.id)?.role === 'ELDER' &&
              (brain.trustInClaimant.get(p.id) ?? 0.5) >= 0.45
            ) {
              sus -= 65;
            }
            return { p, sus };
          })
          .sort((a, b) => b.sus - a.sus);

        const topSus = scored[0];
        if (topSus) {
          // Human-like poison threshold: bold Witches occasionally take calculated Day 2 shots instead of waiting for 100% proof!
          const boldnessAdjust = (brain.personality.boldness - 0.5) * 14;
          const threshold =
            living.length <= 5
              ? 18
              : room.dayNumber >= 3
                ? Math.max(20, 28 - boldnessAdjust)
                : Math.max(24, 34 - boldnessAdjust);
          if (room.dayNumber >= 2 && topSus.sus >= threshold) {
            poisonTargetId = topSus.p.id;
          }
        }
      }
    }

    if (brain && saveTargetId) {
      brain.witchSavedHistory.push({ night: room.dayNumber, targetId: saveTargetId });
    }
    if (brain && poisonTargetId) {
      brain.witchPoisonedHistory.push({ night: room.dayNumber, targetId: poisonTargetId });
    }

    return {
      save: Boolean(saveTargetId),
      saveTargetId,
      poisonTargetId,
    };
  }

  public chooseSerialKillerTarget(
    room: RoomStateInternal,
    bot: PlayerState,
  ): string | null {
    const mem = this.getMemory(room);
    const partnerId = getLoverPartnerId(room, bot.id);
    const living = getLiving(room).filter((p) => p.id !== bot.id && p.id !== partnerId);
    if (living.length === 0) return null;

    // Prioritize Seer/Witch/Detective/Bodyguard/Revealed Mayor early, and suspicious wolves later
    const scored = living.map((p) => {
      let score = randFloat(0, 15);
      const claim = mem.claims.get(p.id);
      if (claim?.role === 'SEER') score += 65;
      else if (claim?.role === 'WITCH') score += 50;
      else if (claim?.role === 'DETECTIVE') score += 45;
      else if (claim?.role === 'HUNTER') score -= 30; // Don't get shot by Hunter!
      if (room.revealedMayorId === p.id) score += 45;
      return { p, score };
    });
    scored.sort((a, b) => b.score - a.score);
    return scored[0]?.p.id ?? living[0].id;
  }

  public chooseArsonistAction(
    room: RoomStateInternal,
    bot: PlayerState,
  ): { action: 'DOUSE' | 'IGNITE'; targetId: string | null } | null {
    const living = getLiving(room);
    const partnerId = getLoverPartnerId(room, bot.id);
    const livingDoused = room.dousedPlayerIds.filter((id) =>
      living.some((p) => p.id === id),
    );
    const undoused = living.filter(
      (p) => p.id !== bot.id && p.id !== partnerId && !room.dousedPlayerIds.includes(p.id),
    );
    const canIgnite =
      livingDoused.length > 0 &&
      !(room.dayNumber === 1 && room.settings.rules.noFirstNightKill);

    const othersCount = living.length - 1;
    // Ignite immediately if it wins the game OR wipes >= 50% of remaining players (min 3, or 2 in small endgame)!
    const lethalWin = canIgnite && livingDoused.length >= othersCount;
    const bigSweep =
      canIgnite &&
      (livingDoused.length >= 3 || (othersCount <= 4 && livingDoused.length >= 2));

    if (lethalWin || (canIgnite && undoused.length === 0) || (bigSweep && randFloat() < 0.78)) {
      return { action: 'IGNITE', targetId: null };
    }
    if (undoused.length > 0) {
      // Douse players likely to survive (confirmed townies / quiet players) so oil isn't wasted on night-killed targets!
      const mem = this.getMemory(room);
      const sorted = [...undoused].sort((a, b) => {
        const aScore =
          (room.revealedMayorId === a.id ? 25 : 0) +
          (mem.moonClearedIds.has(a.id) ? 20 : 0) +
          randFloat(0, 20);
        const bScore =
          (room.revealedMayorId === b.id ? 25 : 0) +
          (mem.moonClearedIds.has(b.id) ? 20 : 0) +
          randFloat(0, 20);
        return bScore - aScore;
      });
      return { action: 'DOUSE', targetId: sorted[0].id };
    }
    if (canIgnite) {
      return { action: 'IGNITE', targetId: null };
    }
    return null;
  }

  public choosePiperTargets(
    room: RoomStateInternal,
    bot: PlayerState,
    maxTargets = 2,
  ): string[] {
    const living = getLiving(room);
    const uncharmed = living.filter(
      (p) => p.id !== bot.id && !room.charmedPlayerIds.includes(p.id),
    );
    if (uncharmed.length === 0) return [];
    // Charm players most likely to survive (confirmed townies / quiet players)
    const mem = this.getMemory(room);
    const scored = uncharmed.map((p) => ({
      p,
      s:
        (room.revealedMayorId === p.id ? 25 : 0) +
        (mem.moonClearedIds.has(p.id) ? 15 : 0) +
        randFloat(0, 20),
    }));
    scored.sort((a, b) => b.s - a.s);
    return scored.slice(0, Math.min(maxTargets, scored.length)).map((x) => x.p.id);
  }

  public chooseMediumTarget(room: RoomStateInternal, bot: PlayerState): string | null {
    const mem = this.getMemory(room);
    const checked = new Set(bot.mediumHistory.map((h) => h.targetId));
    const deadPool = room.players.filter((p) => !p.isAlive);
    if (deadPool.length === 0) return null;

    const unchecked = deadPool.filter((p) => !checked.has(p.id));
    const pool = unchecked.length > 0 ? unchecked : deadPool;

    // Prefer dead players who claimed Seer/Witch/Detective or whose role wasn't publicly revealed
    const priority = pool.find(
      (p) => mem.claims.has(p.id) || !mem.revealedDeadRoles.has(p.id),
    );
    return priority?.id ?? pickRandom(pool)?.id ?? null;
  }

  public chooseSeerTarget(room: RoomStateInternal, bot: PlayerState): string | null {
    const mem = this.getMemory(room);
    const brain = mem.brains.get(bot.id);
    const living = getLiving(room);
    const checked = new Set(bot.seerHistory.map((h) => h.targetId));

    // NEVER re-check already checked players, revealed Mayor, or Moon-cleared innocents!
    const pool = living.filter(
      (p) =>
        p.id !== bot.id &&
        !checked.has(p.id) &&
        room.revealedMayorId !== p.id &&
        !mem.moonClearedIds.has(p.id),
    );
    const fallback = living.filter((p) => p.id !== bot.id && !checked.has(p.id));
    const finalPool =
      pool.length > 0
        ? pool
        : fallback.length > 0
          ? fallback
          : living.filter((p) => p.id !== bot.id);

    if (finalPool.length === 0) return null;
    if (!brain || room.dayNumber === 1) {
      return pickRandom(finalPool)?.id ?? null;
    }

    // Prioritize inspecting moderately suspicious or unverified vocal players (e.g. rival claimants)
    const scored = finalPool.map((p) => {
      let score = Math.abs(brain.suspicion.get(p.id) ?? 0) * 0.35 + (brain.suspicion.get(p.id) ?? 0) * 0.65;
      if (mem.claims.get(p.id)?.role === 'SEER') score += 50; // Confirm fake Seer!
      if (mem.claims.get(p.id)?.role === 'WITCH') score += 20;
      score += randFloat(0, 15);
      return { p, score };
    });
    scored.sort((a, b) => b.score - a.score);
    return scored[0].p.id;
  }

  public chooseDetectiveTargets(
    room: RoomStateInternal,
    bot: PlayerState,
  ): [string, string] | null {
    const mem = this.getMemory(room);
    const brain = mem.brains.get(bot.id);
    const living = getLiving(room).filter((p) => p.id !== bot.id);
    if (living.length < 2) return null;

    const pastPairs = new Set(
      bot.detectiveHistory.map((h) => [...h.targetIds].sort().join('|')),
    );

    // Best Detective play: pair a known/trusted Town anchor with an unchecked suspect!
    const anchor = living.find(
      (p) =>
        room.revealedMayorId === p.id ||
        mem.moonClearedIds.has(p.id) ||
        (brain && (brain.suspicion.get(p.id) ?? 0) < -45),
    );

    if (anchor) {
      const others = living
        .filter((p) => p.id !== anchor.id)
        .sort((a, b) => (brain?.suspicion.get(b.id) ?? 0) - (brain?.suspicion.get(a.id) ?? 0));
      for (const candidate of others) {
        const key = [anchor.id, candidate.id].sort().join('|');
        if (!pastPairs.has(key)) {
          return [anchor.id, candidate.id];
        }
      }
    }

    // Otherwise pick 2 unchecked living players
    const shuffled = shuffleArray(living);
    for (let i = 0; i < shuffled.length; i += 1) {
      for (let j = i + 1; j < shuffled.length; j += 1) {
        const key = [shuffled[i].id, shuffled[j].id].sort().join('|');
        if (!pastPairs.has(key)) {
          return [shuffled[i].id, shuffled[j].id];
        }
      }
    }

    return [shuffled[0].id, shuffled[1].id];
  }

  public chooseHunterShotTarget(
    room: RoomStateInternal,
    bot: PlayerState,
  ): string | null {
    const mem = this.getMemory(room);
    const brain = mem.brains.get(bot.id);
    const partnerId = getLoverPartnerId(room, bot.id);
    const living = getLiving(room).filter((p) => p.id !== bot.id);
    const safePool = partnerId ? living.filter((p) => p.id !== partnerId) : living;
    const pool = safePool.length > 0 ? safePool : living;
    if (pool.length === 0) return null;
    if (!brain) return pickRandom(pool)?.id ?? null;

    this.recomputeSuspicionForBot(room, mem, bot, brain);

    // Shoot highest suspicion target (avoiding confirmed Mayor / credible Seer / credible Elder!)
    const scored = pool.map((p) => {
      let score = brain.suspicion.get(p.id) ?? 0;
      if (room.revealedMayorId === p.id) score -= 95;
      if (mem.moonClearedIds.has(p.id)) score -= 40;
      if (
        mem.claims.get(p.id)?.role === 'ELDER' &&
        (brain.trustInClaimant.get(p.id) ?? 0.5) >= 0.5
      ) {
        score -= 70;
      }
      return { p, score };
    });
    scored.sort((a, b) => b.score - a.score);

    // If everyone looks very innocent (score < -25), Hunter can choose not to shoot!
    if (scored[0].score < -35) return null;
    return scored[0].p.id;
  }

  // =========================================================================
  // DAY VOTING & MAYOR REVEAL (Strategic Deduction, Bandwagons, Bussing)
  // =========================================================================

  public shouldMayorReveal(room: RoomStateInternal, bot: PlayerState): boolean {
    if (
      bot.role !== 'MAYOR' ||
      bot.turnedWerewolf ||
      room.revealedMayorId !== null ||
      areVillagerPowersDisabled(room)
    ) {
      return false;
    }
    const mem = this.getMemory(room);
    const underFire = (mem.accusationsToday.get(bot.id)?.length ?? 0) >= 1;
    if (underFire) return true; // Reveal immediately to avoid mislynch!
    const livingCount = getLiving(room).length;
    if (livingCount <= 6) return randFloat() < 0.85;
    if (room.dayNumber >= 3) return randFloat() < 0.65;
    if (room.dayNumber === 2 && livingCount <= 8) return randFloat() < 0.45;
    return false;
  }

  public chooseDayVote(room: RoomStateInternal, bot: PlayerState): string {
    const mem = this.getMemory(room);
    const brain = mem.brains.get(bot.id);
    const living = getLiving(room);
    const partnerId = getLoverPartnerId(room, bot.id);
    const others = living.filter((p) => p.id !== bot.id && p.id !== partnerId);

    if (others.length === 0) return 'SKIP';
    if (!brain) return pickRandom(others)?.id ?? 'SKIP';

    this.recomputeSuspicionForBot(room, mem, bot, brain);

    // Count existing live votes (if not anonymous voting) for bandwagon / bussing awareness
    const liveVoteTally = new Map<string, number>();
    if (!room.settings.rules.anonymousVoting) {
      for (const targetId of room.dayVotes.values()) {
        if (targetId !== 'SKIP') {
          liveVoteTally.set(targetId, (liveVoteTally.get(targetId) ?? 0) + 1);
        }
      }
    }

    // Special case: Mixed-faction Lovers coordinate to eliminate biggest threat to the couple!
    if (isInMixedLovers(room, bot.id)) {
      const threat = others.sort(
        (a, b) => (liveVoteTally.get(b.id) ?? 0) - (liveVoteTally.get(a.id) ?? 0),
      )[0];
      return threat?.id ?? 'SKIP';
    }

    // Special case: Executioner ALWAYS pushes to lynch their contract target (or acts as Tanner if target died at night!)
    if (bot.role === 'EXECUTIONER' && !bot.turnedWerewolf) {
      if (
        room.executionerTargetId &&
        others.some((p) => p.id === room.executionerTargetId)
      ) {
        return room.executionerTargetId;
      }
      if (brain.tannerAggroTargetId && others.some((p) => p.id === brain.tannerAggroTargetId)) {
        return brain.tannerAggroTargetId;
      }
      return pickRandom(others)?.id ?? 'SKIP';
    }

    // Special case: Tanner wants to look suspicious, votes a popular townie or joins random push
    if (bot.role === 'TANNER' && !bot.turnedWerewolf) {
      if (brain.tannerAggroTargetId && others.some((p) => p.id === brain.tannerAggroTargetId)) {
        return brain.tannerAggroTargetId;
      }
      return pickRandom(others)?.id ?? 'SKIP';
    }

    // Special case: Werewolf Pack voting strategy (Push framed target / Defend pack / Strategic bussing / Hunt Piper!)
    if (isWolfPackMember(bot) && bot.role !== 'WHITE_WOLF') {
      const nonWolves = others.filter((p) => !isWolfPackMember(p));
      const fellowWolves = others.filter((p) => isWolfPackMember(p));

      // If Piper alert is active (and Piper is still alive!) Wolves also vote Piper threat!
      if (mem.piperAlertActive && !this.deadRoleRevealed(mem, 'PIPER')) {
        const uncharmedNonWolf = nonWolves.find(
          (p) => !mem.charmedExposedIds.has(p.id) && room.revealedMayorId !== p.id,
        );
        if (uncharmedNonWolf && randFloat() < 0.72) {
          return uncharmedNonWolf.id;
        }
      }

      // Strategic bussing: if a fellow wolf is clearly exposed (caught by Seer or >= 3 live votes / >= 32% living),
      // bold wolves bus them to keep their own voting record clean in larger lobbies!
      const busVoteThreshold = Math.min(3, Math.max(2, Math.ceil(living.length * 0.3)));
      const doomedWolf = fellowWolves.find(
        (w) =>
          (liveVoteTally.get(w.id) ?? 0) >= busVoteThreshold ||
          mem.seerReports.some(
            (r) =>
              r.isWerewolf &&
              r.targetId === w.id &&
              !isWolfPackMember(getPlayerById(room, r.speakerId) ?? bot) &&
              (liveVoteTally.get(w.id) ?? 0) >= 2,
          ),
      );
      if (doomedWolf && randFloat() < 0.35 + brain.personality.boldness * 0.4) {
        return doomedWolf.id;
      }

      // If our fake Seer framed a living non-wolf today -> pile onto that framed target!
      const fakeSeerId = mem.wolfPack.fakeSeerWolfId;
      if (fakeSeerId) {
        const framed = [...mem.seerReports]
          .reverse()
          .find(
            (r) =>
              r.speakerId === fakeSeerId &&
              r.isWerewolf &&
              nonWolves.some((p) => p.id === r.targetId),
          );
        if (framed) {
          return framed.targetId;
        }
      }

      // If Wolves hit an immune bite target (suspected Serial Killer!) push to lynch them!
      // When EXECUTIONER is in deck on Day 1-2, Wolves avoid blindly following random uncorroborated pushes (could hand Exe instant win!)
      const exeCaution = room.dayNumber <= 2 && roleExistsInDeck(room, 'EXECUTIONER');
      if (nonWolves.length > 0) {
        const scoredNonWolves = nonWolves.map((p) => {
          let score = (liveVoteTally.get(p.id) ?? 0) * (exeCaution ? 6 : 16);
          score += (mem.accusationsToday.get(p.id)?.length ?? 0) * (exeCaution ? 2 : 10);
          if (
            mem.wolfPack.suspectedImmuneIds.has(p.id) &&
            !mem.witchSaveReports.some((r) => r.savedTargetId === p.id) &&
            !mem.bodyguardReports.some((r) => r.protectedTargetId === p.id) &&
            roleExistsInDeck(room, 'SERIAL_KILLER')
          ) {
            score += 62; // Urgent push to lynch suspected wolf-immune Serial Killer!
          }
          if (mem.claims.get(p.id)?.role === 'SEER') score += 32;
          if (mem.wolfPack.knownRoles.get(p.id) === 'SEER') score += 26;
          if (mem.wolfPack.knownRoles.get(p.id) === 'SERIAL_KILLER') score += 55;
          if (mem.wolfPack.knownRoles.get(p.id) === 'TANNER') score -= 60; // Don't hand Tanner the win!
          score += randFloat(0, 10);
          return { p, score };
        });
        scoredNonWolves.sort((a, b) => b.score - a.score);
        return scoredNonWolves[0].p.id;
      }
      return 'SKIP';
    }

    // Special case: Solo Neutrals (SK, Arsonist, Piper, White Wolf) vote to survive & balance threats
    if (getEffectiveFaction(bot) === 'NEUTRAL') {
      const scored = others.map((p) => {
        let score = (liveVoteTally.get(p.id) ?? 0) * 15;
        score += (brain.suspicion.get(p.id) ?? 0) * 0.5;
        if (bot.role === 'WHITE_WOLF' && isWolfPackMember(p) && living.length <= 6) {
          score += 25;
        }
        if (bot.role === 'ARSONIST' && room.dousedPlayerIds.includes(p.id)) {
          score -= 18; // Prefer keeping doused targets for big burn!
        }
        if (bot.role === 'PIPER' && room.charmedPlayerIds.includes(p.id)) {
          score -= 22; // Prefer lynching UNCHARMED players to win faster!
        }
        score += randFloat(0, 12);
        return { p, score };
      });
      scored.sort((a, b) => b.score - a.score);
      if (scored[0].score < 8 && randFloat() < 0.2) return 'SKIP';
      return scored[0].p.id;
    }

    // Villager faction voting: deduction + trust-consistent Seer clash + bounded bandwagon + Elder/Mayor caution!
    const livingSeerClaimants = this.getClaimantsOfRole(mem, 'SEER').filter((c) =>
      living.some((p) => p.id === c.claimantId),
    );
    let trustedSeerId: string | null = null;
    let doubtedSeerId: string | null = null;
    if (livingSeerClaimants.length >= 2) {
      const sortedSeers = [...livingSeerClaimants].sort(
        (a, b) =>
          (brain.trustInClaimant.get(b.claimantId) ?? 0.5) -
          (brain.trustInClaimant.get(a.claimantId) ?? 0.5),
      );
      if ((brain.trustInClaimant.get(sortedSeers[0].claimantId) ?? 0.5) >= 0.52) {
        trustedSeerId = sortedSeers[0].claimantId;
        doubtedSeerId = sortedSeers[1].claimantId;
      }
    }

    const scored = others.map((p) => {
      let score = brain.suspicion.get(p.id) ?? 0;

      // Stay consistent with your own Seer-clash judgment!
      if (trustedSeerId && p.id === trustedSeerId) score -= 28;
      if (doubtedSeerId && p.id === doubtedSeerId) score += 26;

      // Avoid lynching credible Elder!
      if (
        mem.claims.get(p.id)?.role === 'ELDER' &&
        (brain.trustInClaimant.get(p.id) ?? 0.5) >= 0.5 &&
        score < 60
      ) {
        score -= 45;
      }

      // Avoid lynching confirmed Mayor!
      if (room.revealedMayorId === p.id) {
        score -= 90;
      }

      // Bounded bandwagon effect: helps town consolidate votes without letting 2 wolves or Executioner hijack votes!
      const exeVoteCaution = room.dayNumber <= 2 && roleExistsInDeck(room, 'EXECUTIONER');
      const liveVotes = liveVoteTally.get(p.id) ?? 0;
      if (liveVotes > 0 && score >= -5 && p.id !== trustedSeerId) {
        const perVote = (exeVoteCaution ? 2.2 : 3.5) + (1 - brain.personality.skepticism) * 2.2;
        score += Math.min(exeVoteCaution ? 9 : 14, liveVotes * perVote);
      }

      // Accusations today nudge (discounted when Executioner is in deck on Day 1-2!)
      const accCount = mem.accusationsToday.get(p.id)?.length ?? 0;
      if (accCount > 0 && score >= -10 && p.id !== trustedSeerId) {
        score += Math.min(exeVoteCaution ? 5 : 10, accCount * (exeVoteCaution ? 1.5 : 3));
      }

      // Mild noise so townies don't move in 100% robotic lockstep
      score += randFloat(-4, 4);
      return { p, score };
    });

    scored.sort((a, b) => b.score - a.score);
    const best = scored[0];

    // If Day 1 has zero real leads (top score is weak), sometimes SKIP (~25% on Day 1, ~8% later)
    if (best.score < 14) {
      const skipChance = room.dayNumber === 1 ? 0.24 : 0.08;
      if (randFloat() < skipChance) {
        return 'SKIP';
      }
    }

    // Never lynch someone deeply trusted (score < -35)
    if (best.score < -35) {
      return 'SKIP';
    }

    return best.p.id;
  }
}
