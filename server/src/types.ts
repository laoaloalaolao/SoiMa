export type RoleId =
  | 'VILLAGER'
  | 'BODYGUARD'
  | 'HUNTER'
  | 'WITCH'
  | 'ELDER'
  | 'SILENCER'
  | 'SEER'
  | 'CUPID'
  | 'CURSED'
  | 'MAYOR'
  | 'DETECTIVE'
  | 'MEDIUM'
  | 'KNIGHT'
  | 'WEREWOLF'
  | 'WOLF_CUB'
  | 'WOLF_SEER'
  | 'ALPHA_WOLF'
  | 'SHADOW_WOLF'
  | 'WHITE_WOLF'
  | 'TANNER'
  | 'SERIAL_KILLER'
  | 'ARSONIST'
  | 'PIPER';

export type Faction = 'VILLAGER' | 'WEREWOLF' | 'NEUTRAL' | 'LOVERS';

export type GamePhase =
  | 'LOBBY'
  | 'ROLE_REVEAL'
  | 'NIGHT_CUPID'
  | 'NIGHT_BODYGUARD'
  | 'NIGHT_SILENCER'
  | 'NIGHT_WEREWOLF'
  | 'NIGHT_ALPHA_WOLF'
  | 'NIGHT_WHITE_WOLF'
  | 'NIGHT_WITCH'
  | 'NIGHT_SERIAL_KILLER'
  | 'NIGHT_ARSONIST'
  | 'NIGHT_PIPER'
  | 'NIGHT_MEDIUM'
  | 'NIGHT_SEER'
  | 'NIGHT_DETECTIVE'
  | 'HUNTER_SHOT'
  | 'MORNING_ANNOUNCEMENT'
  | 'DAY_DISCUSSION'
  | 'DAY_VOTING'
  | 'VOTE_RESULT'
  | 'GAME_OVER';

export type SetupMode = 'AUTO' | 'HYBRID' | 'MANUAL';
export type AutoStyle = 'BASIC' | 'TACTICAL' | 'CHAOS';
export type PresetId = 'BASIC_6' | 'ADVANCED_9' | 'CHAOS_12';
export type RolePinState = 'POOL' | 'PIN' | 'BAN';
export type TieVoteBehavior = 'NO_LYNCH' | 'RANDOM_TIE';
export type EventFrequency = 'OFF' | 'NORMAL' | 'HIGH';

export type GameEventId =
  | 'BLOOD_MOON'
  | 'FOGGY_NIGHT'
  | 'FULL_MOON_HOWL'
  | 'CURSED_SILENCE'
  | 'PEACE_DAY'
  | 'DOUBLE_VOTE_DAY'
  | 'CAMPFIRE_BLESSING'
  | 'GHOST_WHISPER'
  | 'SILENT_DAWN';

export interface ActiveGameEvent {
  id: GameEventId;
  phaseType: 'NIGHT' | 'DAY';
  title: string;
  description: string;
  visualTheme:
    | 'BLOOD_MOON'
    | 'FOG'
    | 'FULL_MOON'
    | 'SILENCE'
    | 'PEACE'
    | 'JUDGMENT'
    | 'BLESSING'
    | 'GHOST'
    | 'DAWN';
  dayNumber: number;
}

export type HatStyle =
  | 'none'
  | 'beanie'
  | 'witch'
  | 'straw'
  | 'crown'
  | 'bandana'
  | 'wolf_hood'
  | 'horns';

export type CharacterModelId =
  | 'classic'
  | 'farmer'
  | 'medieval'
  | 'witch'
  | 'knight'
  | 'rogue'
  | 'mage'
  | 'barbarian';

export type WolfStyleId = 'timber' | 'crimson' | 'frost' | 'husky' | 'fox';

export type AccessoryStyle =
  | 'none'
  | 'lantern'
  | 'cape'
  | 'aura_ember'
  | 'aura_moon';

export type CharacterFormIndex = 0 | 1;

export type CharacterSkinId =
  | 'none'
  // Existing 8 Aura-Farming skins
  | 'piccolo'
  | 'uchiha'
  | 'sung_jin_woo'
  | 'gohan'
  | 'batman'
  | 'gojo'
  | 'jotaro'
  | 'aizen'
  // 14 New Female / Anime skins
  | 'kurumi_tokisaki'
  | 'rimuru_tempest'
  | 'nezuko_kamado'
  | 'rem'
  | 'zero_two'
  | 'hatsune_miku'
  | 'megumin'
  | 'saber_artoria'
  | 'makima'
  | 'raiden_shogun'
  | 'yor_forger'
  | 'frieren'
  | 'asuna_yuuki'
  | 'hu_tao'
  | 'astolfo';

export type AuraPoseId =
  | 'none'
  | 'piccolo_aura'
  | 'monarch_arise'
  | 'uchiha_perch'
  | 'gargoyle_brood'
  | 'infinity_hover';

export type AuraEmoteId =
  | 'none'
  | 'swag_walk'
  | 'piccolo_flex'
  | 'heartburn_float'
  | 'monarch_domain'
  | 'tsundere_stomp'
  // Dual-form toggle emotes (3)
  | 'kurumi_form_shift'
  | 'rimuru_form_shift'
  | 'nezuko_form_shift'
  // Character-exclusive emotes (15 female/anime)
  | 'kurumi_zafkiel_time'
  | 'rimuru_predator_bounce'
  | 'nezuko_bakketsu_bloom'
  | 'rem_oni_flail'
  | 'zero_two_darling_dance'
  | 'miku_leek_idol'
  | 'megumin_explosion'
  | 'saber_excalibur_oath'
  | 'makima_bang'
  | 'raiden_musou_slash'
  | 'yor_thorn_dance'
  | 'frieren_zoltraak'
  | 'asuna_starburst_flash'
  | 'hu_tao_spirit_march'
  | 'astolfo_bunny_hop'
  // Character-exclusive emotes (8 male aura-farming)
  | 'jotaro_star_platinum'
  | 'gojo_infinite_void'
  | 'sjw_arise_shadow'
  | 'piccolo_special_beam'
  | 'uchiha_susanoo'
  | 'gohan_beast_cannon'
  | 'batman_dark_knight'
  | 'aizen_kurohitsugi';

export type EmoteMusicTrackId =
  | 'swagness'
  | 'heartburn_slowed'
  | 'tsundere_beat'
  // 3 Form-toggle SFX tracks
  | 'kurumi_shift_sfx'
  | 'rimuru_shift_sfx'
  | 'nezuko_shift_sfx'
  // 15 Female/Anime character-exclusive music loops
  | 'kurumi_clockwork_waltz'
  | 'rimuru_slime_groove'
  | 'nezuko_bamboo_shamisen'
  | 'rem_maid_ice_chime'
  | 'zero_two_darling_synth'
  | 'miku_vocaloid_160'
  | 'megumin_explosion_chant'
  | 'saber_avalon_anthem'
  | 'makima_control_pulse'
  | 'raiden_electro_koto'
  | 'yor_assassin_tango'
  | 'frieren_mana_lullaby'
  | 'asuna_sword_step'
  | 'hu_tao_ghost_jig'
  | 'astolfo_bunny_beat'
  // 8 Male Aura-Farming character-exclusive music loops
  | 'jotaro_stardust_theme'
  | 'gojo_hollow_void'
  | 'sjw_shadow_arise'
  | 'piccolo_namek_theme'
  | 'uchiha_susanoo_theme'
  | 'gohan_beast_surge'
  | 'batman_gotham_theme'
  | 'aizen_treachery_theme';

export interface PlayerAppearance {
  shirtColor: string;
  hatStyle: HatStyle;
  hatColor: string;
  characterModel?: CharacterModelId;
  wolfStyle?: WolfStyleId;
  skinColor?: string;
  accessory?: AccessoryStyle;
  characterSkin?: CharacterSkinId;
  characterForm?: CharacterFormIndex;
  auraPose?: AuraPoseId;
  auraEmote?: AuraEmoteId;
}

export interface RuleModifiers {
  bodyguardCanSelfProtect: boolean;
  witchCanSelfSaveNight1: boolean;
  witchCanUseBothPotionsSameNight: boolean;
  serialKillerImmuneToWolf: boolean;
  hideExactRoleList: boolean;
  noFirstNightKill: boolean;
  anonymousVoting: boolean;
  eventsEnabled: boolean;
  allowGhostChat: boolean;
}

export interface RoomSettings {
  setupMode: SetupMode;
  autoStyle: AutoStyle;
  roleCounts: Record<RoleId, number>;
  rolePins: Record<RoleId, RolePinState>;
  rules: RuleModifiers;
  discussionTimeSec: number;
  nightActionTimeSec: number;
  votingTimeSec: number;
  revealRoleOnDeath: boolean;
  tieVoteBehavior: TieVoteBehavior;
  eventFrequency: EventFrequency;
}

export interface FactionCounts {
  VILLAGER: number;
  WEREWOLF: number;
  NEUTRAL: number;
}

export type BalanceStatus = 'WOLF_FAVORED' | 'BALANCED' | 'VILLAGER_FAVORED';

export interface SetupEvaluation {
  totalSlots: number;
  targetPlayers: number;
  totalWeight: number;
  balanceStatus: BalanceStatus;
  factionCounts: FactionCounts;
  warnings: string[];
  isValidToStart: boolean;
}

export type DeathCause =
  | 'WOLF_BITE'
  | 'WITCH_POISON'
  | 'SERIAL_KILLER'
  | 'DAY_LYNCH'
  | 'HUNTER_SHOT'
  | 'HEARTBREAK'
  | 'KNIGHT_COUNTER'
  | 'WHITE_WOLF_BITE'
  | 'ARSONIST_BURN';

export interface DeathEvent {
  playerId: string;
  cause: DeathCause;
  sourceId?: string | null;
}

export interface HunterShotEffect {
  hunterId: string;
  targetId: string;
  triggeredAt: number;
}

export interface SeerResult {
  dayNumber: number;
  targetId: string;
  targetName: string;
  isWerewolf: boolean;
}

export interface WolfSeerResult {
  dayNumber: number;
  targetId: string;
  targetName: string;
  role: RoleId;
  roleName: string;
}

export interface MediumResult {
  dayNumber: number;
  targetId: string;
  targetName: string;
  role: RoleId;
  roleName: string;
  faction: Faction;
}

export interface DetectiveResult {
  dayNumber: number;
  targetIds: [string, string];
  targetNames: [string, string];
  sameFaction: boolean;
}

export interface ChatMessage {
  id: string;
  channel: 'PUBLIC' | 'WEREWOLF' | 'GHOST' | 'SYSTEM';
  senderId: string | null;
  senderName: string;
  text: string;
  timestamp: number;
  isSystem?: boolean;
}

export interface MorningAnnouncement {
  killedIds: string[];
  killedNames: string[];
  message: string;
}

export interface VoteResult {
  lynchedId: string | null;
  lynchedName: string | null;
  lynchedRole: RoleId | null;
  isTie: boolean;
  tally: Record<string, number>;
  skipVotes: number;
  message: string;
}

export interface WinnerInfo {
  faction: Faction;
  reason: string;
  winnerIds?: string[];
}

export interface PlayerState {
  id: string;
  socketId: string | null;
  sessionToken: string;
  name: string;
  seatIndex: number;
  isHost: boolean;
  isBot: boolean;
  isAlive: boolean;
  isConnected: boolean;
  appearance: PlayerAppearance;
  role: RoleId | null;
  turnedWerewolf: boolean;
  elderLives: number;
  hasAlphaCurse: boolean;
  lastProtectedId: string | null;
  lastSilencedId: string | null;
  witchPotions: {
    hasHeal: boolean;
    hasPoison: boolean;
  };
  seerHistory: SeerResult[];
  wolfSeerHistory: WolfSeerResult[];
  mediumHistory: MediumResult[];
  detectiveHistory: DetectiveResult[];
  privateNotices: string[];
}

export interface NightState {
  cupidSubmitted: boolean;
  bodyguardTargetId: string | null;
  bodyguardSubmitted: boolean;
  silencerTargetId: string | null;
  silencerSubmitted: boolean;
  wolfVotes: Map<string, string[]>;
  wolfTargetsComputed?: boolean;
  bittenPlayerIds: string[];
  wolfSeerTargetId: string | null;
  wolfSeerSubmitted: boolean;
  alphaCurseUsedTonight: boolean;
  alphaCurseTargetId: string | null;
  alphaSubmitted: boolean;
  whiteWolfTargetId: string | null;
  whiteWolfSubmitted: boolean;
  witchSavedTargetId: string | null;
  witchPoisonTargetId: string | null;
  witchSubmitted: boolean;
  serialKillerTargetId: string | null;
  serialKillerSubmitted: boolean;
  arsonistAction: 'DOUSE' | 'IGNITE' | null;
  arsonistTargetId: string | null;
  arsonistSubmitted: boolean;
  piperTargetIds: string[];
  piperSubmitted: boolean;
  mediumSubmitted: boolean;
  seerSubmitted: boolean;
  detectiveSubmitted: boolean;
  pendingTurnedNoticeIds: string[];
}

export interface PendingHunterContext {
  hunterId: string;
  resumeFlow: 'MORNING' | 'VOTE_RESULT';
  accumulatedDeaths: DeathEvent[];
}

export interface RoomStateInternal {
  roomCode: string;
  roomName: string;
  isPublic: boolean;
  createdAt: number;
  lastActivityAt?: number;
  hostId: string;
  phase: GamePhase;
  dayNumber: number;
  phaseEndsAt: number | null;
  phaseDurationSec: number;
  settings: RoomSettings;
  players: PlayerState[];
  lovers: [string, string] | null;
  silencedPlayerId: string | null;
  wolfDoubleBiteNight: number | null;
  villagerPowersDisabledFromNight: number | null;
  tannerWinnerId: string | null;
  revealedMayorId: string | null;
  dousedPlayerIds: string[];
  charmedPlayerIds: string[];
  activeEvent: ActiveGameEvent | null;
  forcedEvent: GameEventId | null;
  pendingHunter: PendingHunterContext | null;
  activeHunterShotEffect: HunterShotEffect | null;
  morningAnnouncement: MorningAnnouncement | null;
  voteResult: VoteResult | null;
  skipDiscussionVotes: Set<string>;
  dayVotes: Map<string, string>;
  nightState: NightState | null;
  winner: WinnerInfo | null;
  chatHistory: ChatMessage[];
  lastDeckSignature: string | null;
  voicePeerIds: Set<string>;
  timer: ReturnType<typeof setTimeout> | null;
  botTimers: Array<ReturnType<typeof setTimeout>>;
}

export interface PublicPlayer {
  id: string;
  name: string;
  seatIndex: number;
  isHost: boolean;
  isBot: boolean;
  isAlive: boolean;
  isConnected: boolean;
  appearance: PlayerAppearance;
  revealedRole: RoleId | null;
  isMayorRevealed: boolean;
  hasVoted: boolean;
  votesReceived: number;
  votedForId: string | 'SKIP' | null;
  isSilenced: boolean;
}

export interface PublicRoomState {
  roomCode: string;
  roomName: string;
  isPublic: boolean;
  hostId: string;
  phase: GamePhase;
  dayNumber: number;
  phaseEndsAt: number | null;
  phaseDurationSec: number;
  settings: RoomSettings;
  setupSummary: SetupEvaluation;
  silencedPlayerId: string | null;
  revealedMayorId: string | null;
  pendingHunterId: string | null;
  activeHunterShotEffect: HunterShotEffect | null;
  villagerPowersDisabled: boolean;
  activeEvent: ActiveGameEvent | null;
  morningAnnouncement: MorningAnnouncement | null;
  voteResult: VoteResult | null;
  winner: WinnerInfo | null;
  skipDiscussionVotes: string[];
  voicePeerIds: string[];
  players: PublicPlayer[];
}

export interface NightPrompt {
  active: boolean;
  role: RoleId;
  submitted: boolean;
  maxTargets?: number;
  wolfVotes?: Record<string, string[]>;
  wolfSeerSubmitted?: boolean;
  bittenPlayerId?: string | null;
  bittenPlayerIds?: string[];
  alphaTargetId?: string | null;
  disabledTargetIds?: string[];
  canSelfSave?: boolean;
  canUseBothPotions?: boolean;
  noFirstNightKillActive?: boolean;
  dousedPlayerIds?: string[];
  charmedPlayerIds?: string[];
}

export interface PrivatePlayerState {
  playerId: string;
  role: RoleId | null;
  effectiveFaction: Faction | null;
  isWolfPack: boolean;
  turnedWerewolf: boolean;
  elderLives: number;
  hasAlphaCurse: boolean;
  werewolfTeammateIds: string[];
  loverId: string | null;
  loverName: string | null;
  loversMixedFaction: boolean;
  isSilenced: boolean;
  villagerPowersDisabled: boolean;
  lastProtectedId: string | null;
  lastSilencedId: string | null;
  witchPotions: {
    hasHeal: boolean;
    hasPoison: boolean;
  };
  dousedPlayerIds: string[];
  isCharmed: boolean;
  charmedPeerIds: string[];
  charmedPeerNames: string[];
  seerHistory: SeerResult[];
  wolfSeerHistory: WolfSeerResult[];
  mediumHistory: MediumResult[];
  detectiveHistory: DetectiveResult[];
  nightPrompt: NightPrompt | null;
  canHunterShoot: boolean;
  privateNotices: string[];
}

export interface PublicRoomSummary {
  code: string;
  roomName: string;
  hostName: string;
  playerCount: number;
  maxPlayers: number;
  phase: GamePhase;
  isPublic: boolean;
  createdAt: number;
}

export interface RoomCreatePayload {
  playerName?: string;
  name?: string;
  appearance?: Partial<PlayerAppearance>;
  isPublic?: boolean;
  roomName?: string;
}

export interface RoomUpdateVisibilityPayload {
  isPublic: boolean;
  roomName?: string;
}

export interface PlayerAuraDelta {
  roomCode: string;
  playerId: string;
  auraPose?: AuraPoseId;
  auraEmote?: AuraEmoteId;
  characterForm?: CharacterFormIndex;
}

export interface PublicRoomSocketEvents {
  'room:list_public': (
    payloadOrCb?:
      | Record<string, unknown>
      | ((res: { ok: boolean; rooms: PublicRoomSummary[] }) => void),
    cb?: (res: { ok: boolean; rooms: PublicRoomSummary[] }) => void,
  ) => void;
  'room:public_list': (rooms: PublicRoomSummary[]) => void;
  'room:update_visibility': (
    payload: RoomUpdateVisibilityPayload,
    cb?: (res: Record<string, unknown>) => void,
  ) => void;
}
