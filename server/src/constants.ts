import type {
  AccessoryStyle,
  ActiveGameEvent,
  AuraEmoteId,
  AuraPoseId,
  CharacterModelId,
  CharacterSkinId,
  GameEventId,
  GamePhase,
  HatStyle,
  RoleId,
  RolePinState,
  RoomSettings,
  RuleModifiers,
  WolfStyleId,
} from './types.js';

export const MIN_PLAYERS = 5;
export const MAX_PLAYERS = 20;

export const ALL_ROLE_IDS: RoleId[] = [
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
  'DETECTIVE',
  'MEDIUM',
  'NECROMANCER',
  'KNIGHT',
  'WEREWOLF',
  'WOLF_CUB',
  'WOLF_SEER',
  'ALPHA_WOLF',
  'SHADOW_WOLF',
  'WHITE_WOLF',
  'TANNER',
  'EXECUTIONER',
  'SERIAL_KILLER',
  'ARSONIST',
  'PIPER',
];

export const NIGHT_PHASES: GamePhase[] = [
  'NIGHT_CUPID',
  'NIGHT_BODYGUARD',
  'NIGHT_SILENCER',
  'NIGHT_WEREWOLF',
  'NIGHT_ALPHA_WOLF',
  'NIGHT_WHITE_WOLF',
  'NIGHT_WITCH',
  'NIGHT_SERIAL_KILLER',
  'NIGHT_ARSONIST',
  'NIGHT_PIPER',
  'NIGHT_MEDIUM',
  'NIGHT_NECROMANCER',
  'NIGHT_SEER',
  'NIGHT_DETECTIVE',
];

export const PHASE_FIXED_DURATIONS = {
  ROLE_DRAFT_TURN: 15,
  ROLE_REVEAL: 8,
  MORNING_ANNOUNCEMENT: 6,
  VOTE_RESULT: 6,
  HUNTER_SHOT: 15,
  ALPHA_WOLF: 15,
  NIGHT_NECROMANCER: 45,
  DEAD_ROLE_FAKE_DELAY_MIN: 4,
  DEAD_ROLE_FAKE_DELAY_MAX: 7,
} as const;

export const DEFAULT_RULE_MODIFIERS: RuleModifiers = {
  bodyguardCanSelfProtect: false,
  witchCanSelfSaveNight1: false,
  witchCanUseBothPotionsSameNight: false,
  serialKillerImmuneToWolf: true,
  hideExactRoleList: false,
  noFirstNightKill: false,
  anonymousVoting: false,
  eventsEnabled: true,
  allowGhostChat: true,
};

export function createEmptyRoleCounts(): Record<RoleId, number> {
  return {
    VILLAGER: 0,
    BODYGUARD: 0,
    HUNTER: 0,
    WITCH: 0,
    ELDER: 0,
    SILENCER: 0,
    SEER: 0,
    APPRENTICE_SEER: 0,
    CUPID: 0,
    CURSED: 0,
    MAYOR: 0,
    DETECTIVE: 0,
    MEDIUM: 0,
    NECROMANCER: 0,
    KNIGHT: 0,
    WEREWOLF: 0,
    WOLF_CUB: 0,
    WOLF_SEER: 0,
    ALPHA_WOLF: 0,
    SHADOW_WOLF: 0,
    WHITE_WOLF: 0,
    TANNER: 0,
    EXECUTIONER: 0,
    SERIAL_KILLER: 0,
    ARSONIST: 0,
    PIPER: 0,
  };
}

export function createDefaultRolePins(): Record<RoleId, RolePinState> {
  return {
    VILLAGER: 'POOL',
    BODYGUARD: 'POOL',
    HUNTER: 'POOL',
    WITCH: 'POOL',
    ELDER: 'POOL',
    SILENCER: 'POOL',
    SEER: 'POOL',
    APPRENTICE_SEER: 'POOL',
    CUPID: 'POOL',
    CURSED: 'POOL',
    MAYOR: 'POOL',
    DETECTIVE: 'POOL',
    MEDIUM: 'POOL',
    NECROMANCER: 'POOL',
    KNIGHT: 'POOL',
    WEREWOLF: 'POOL',
    WOLF_CUB: 'POOL',
    WOLF_SEER: 'POOL',
    ALPHA_WOLF: 'POOL',
    SHADOW_WOLF: 'POOL',
    WHITE_WOLF: 'POOL',
    TANNER: 'POOL',
    EXECUTIONER: 'POOL',
    SERIAL_KILLER: 'POOL',
    ARSONIST: 'POOL',
    PIPER: 'POOL',
  };
}

export const DEFAULT_SETTINGS: RoomSettings = {
  setupMode: 'AUTO',
  autoStyle: 'BASIC',
  roleCounts: {
    ...createEmptyRoleCounts(),
    WEREWOLF: 1,
    SEER: 1,
    BODYGUARD: 1,
    VILLAGER: 2,
  },
  rolePins: createDefaultRolePins(),
  rules: { ...DEFAULT_RULE_MODIFIERS },
  discussionTimeSec: 90,
  nightActionTimeSec: 25,
  votingTimeSec: 45,
  revealRoleOnDeath: false,
  tieVoteBehavior: 'NO_LYNCH',
  eventFrequency: 'NORMAL',
  autoStreakBalance: true,
};

export interface GameEventMeta {
  id: GameEventId;
  phaseType: ActiveGameEvent['phaseType'];
  favors: 'VILLAGER' | 'WEREWOLF' | 'NEUTRAL';
  title: string;
  description: string;
  visualTheme: ActiveGameEvent['visualTheme'];
}

export const GAME_EVENTS: Record<GameEventId, GameEventMeta> = {
  BLOOD_MOON: {
    id: 'BLOOD_MOON',
    phaseType: 'NIGHT',
    favors: 'WEREWOLF',
    title: 'Trăng Máu',
    description: 'Ánh trăng đỏ rực kích thích bầy Sói — đêm nay Ma Sói được chọn cắn tối đa 2 mục tiêu!',
    visualTheme: 'BLOOD_MOON',
  },
  FOGGY_NIGHT: {
    id: 'FOGGY_NIGHT',
    phaseType: 'NIGHT',
    favors: 'WEREWOLF',
    title: 'Đêm Sương Mù',
    description: 'Màn sương dày đặc che phủ tầm nhìn — Tiên Tri, Sói Tiên Tri và Thám Tử mất khả năng soi đêm nay.',
    visualTheme: 'FOG',
  },
  FULL_MOON_HOWL: {
    id: 'FULL_MOON_HOWL',
    phaseType: 'NIGHT',
    favors: 'VILLAGER',
    title: 'Trăng Tròn Chiếu Rọi',
    description: 'Ánh trăng sáng soi rọi ngôi làng — bình minh sẽ tiết lộ danh tính một người không phải Ma Sói.',
    visualTheme: 'FULL_MOON',
  },
  CURSED_SILENCE: {
    id: 'CURSED_SILENCE',
    phaseType: 'NIGHT',
    favors: 'VILLAGER',
    title: 'Đêm Tĩnh Lặng',
    description: 'Lời nguyền im lặng bao trùm — Kênh chat Bầy Sói bị khóa hoàn toàn trong đêm nay!',
    visualTheme: 'SILENCE',
  },
  WOLF_ECLIPSE: {
    id: 'WOLF_ECLIPSE',
    phaseType: 'NIGHT',
    favors: 'WEREWOLF',
    title: 'Nhật Thực Sói',
    description: 'Bóng tối phá vỡ lá chắn — Bảo Vệ không thể chặn cú cắn Ma Sói trong đêm nay!',
    visualTheme: 'BLOOD_MOON',
  },
  SHADOW_DECOY: {
    id: 'SHADOW_DECOY',
    phaseType: 'NIGHT',
    favors: 'WEREWOLF',
    title: 'Ảo Ảnh Đêm Đen',
    description: 'Một người Dân ngẫu nhiên bị ám bóng đêm nay — nếu Tiên Tri soi trúng sẽ hiện là Ma Sói!',
    visualTheme: 'FOG',
  },
  SILVER_LIGHT: {
    id: 'SILVER_LIGHT',
    phaseType: 'NIGHT',
    favors: 'VILLAGER',
    title: 'Ánh Bạc Hộ Mệnh',
    description: 'Ánh bạc linh thiêng bảo vệ ngẫu nhiên 1 vai chức năng phe Dân khỏi cú cắn Ma Sói đêm nay!',
    visualTheme: 'FULL_MOON',
  },
  PEACE_DAY: {
    id: 'PEACE_DAY',
    phaseType: 'DAY',
    favors: 'NEUTRAL',
    title: 'Ngày Hòa Bình',
    description: 'Ngôi làng tạm ngưng đổ máu — hôm nay chỉ thảo luận, không tổ chức bỏ phiếu treo cổ.',
    visualTheme: 'PEACE',
  },
  DOUBLE_VOTE_DAY: {
    id: 'DOUBLE_VOTE_DAY',
    phaseType: 'DAY',
    favors: 'NEUTRAL',
    title: 'Ngày Phán Quyết',
    description: 'Mọi lá phiếu hôm nay được nhân đôi trọng số và phiếu hòa sẽ chọn ngẫu nhiên!',
    visualTheme: 'JUDGMENT',
  },
  CAMPFIRE_BLESSING: {
    id: 'CAMPFIRE_BLESSING',
    phaseType: 'DAY',
    favors: 'VILLAGER',
    title: 'Phước Lành Lửa Trại',
    description: 'Ngọn lửa linh thiêng giải trừ lời nguyền câm lặng và hồi phục bình thuốc cứu cho Phù Thủy.',
    visualTheme: 'BLESSING',
  },
  GHOST_WHISPER: {
    id: 'GHOST_WHISPER',
    phaseType: 'DAY',
    favors: 'VILLAGER',
    title: 'Tiếng Thì Thầm Cõi Âm',
    description: 'Hồn ma gửi về manh mối chỉ ra 2 cái tên có ít nhất 1 người không thuộc phe Dân Làng.',
    visualTheme: 'GHOST',
  },
  SILENT_DAWN: {
    id: 'SILENT_DAWN',
    phaseType: 'DAY',
    favors: 'WEREWOLF',
    title: 'Bình Minh Gấp Rút',
    description: 'Thời gian thảo luận bị rút ngắn một nửa và không thể bỏ qua sớm!',
    visualTheme: 'DAWN',
  },
  WOLF_FRENZY_DAY: {
    id: 'WOLF_FRENZY_DAY',
    phaseType: 'DAY',
    favors: 'WEREWOLF',
    title: 'Áp Lực Bầy Đàn',
    description: 'Phiếu bỏ qua (SKIP) không còn bảo vệ hôm nay — người có nhiều phiếu nhất (duy nhất) vẫn bị treo cổ!',
    visualTheme: 'BLOOD_MOON',
  },
  TRUTH_LANTERN: {
    id: 'TRUTH_LANTERN',
    phaseType: 'DAY',
    favors: 'VILLAGER',
    title: 'Đèn Lồng Sự Thật',
    description: 'Ánh đèn sự thật công bố chính xác số lượng Ma Sói hiện còn sống trong làng!',
    visualTheme: 'BLESSING',
  },
  VILLAGE_SHIELD_DAY: {
    id: 'VILLAGE_SHIELD_DAY',
    phaseType: 'DAY',
    favors: 'VILLAGER',
    title: 'Khiên Đoàn Kết',
    description: 'Hôm nay người bị treo cổ phải đạt tối thiểu 50% số người còn sống bỏ phiếu mới bị hành quyết!',
    visualTheme: 'PEACE',
  },
};

export const NIGHT_EVENT_IDS: GameEventId[] = [
  'BLOOD_MOON',
  'FOGGY_NIGHT',
  'FULL_MOON_HOWL',
  'CURSED_SILENCE',
  'WOLF_ECLIPSE',
  'SHADOW_DECOY',
  'SILVER_LIGHT',
];

export const DAY_EVENT_IDS: GameEventId[] = [
  'PEACE_DAY',
  'DOUBLE_VOTE_DAY',
  'CAMPFIRE_BLESSING',
  'GHOST_WHISPER',
  'SILENT_DAWN',
  'WOLF_FRENZY_DAY',
  'TRUTH_LANTERN',
  'VILLAGE_SHIELD_DAY',
];

export const SHIRT_COLORS: string[] = [
  '#e11d48',
  '#ea580c',
  '#d97706',
  '#16a34a',
  '#0d9488',
  '#2563eb',
  '#4f46e5',
  '#9333ea',
  '#db2777',
  '#475569',
];

export const HAT_STYLES: HatStyle[] = [
  'none',
  'beanie',
  'witch',
  'straw',
  'crown',
  'bandana',
  'wolf_hood',
  'horns',
];

export const HAT_COLORS: string[] = [
  '#1e293b',
  '#b91c1c',
  '#1d4ed8',
  '#15803d',
  '#7e22ce',
  '#b45309',
  '#f59e0b',
  '#e2e8f0',
];

export const CHARACTER_MODELS: CharacterModelId[] = [
  'classic',
  'farmer',
  'medieval',
  'witch',
  'knight',
  'rogue',
  'mage',
  'barbarian',
];

export const WOLF_STYLES: WolfStyleId[] = [
  'timber',
  'crimson',
  'frost',
  'husky',
  'fox',
];

export const SKIN_COLORS: string[] = [
  '#fde2c4',
  '#f5cba7',
  '#e0ac69',
  '#c68642',
  '#8d5524',
  '#5c3824',
];

export const ACCESSORY_STYLES: AccessoryStyle[] = [
  'none',
  'lantern',
  'cape',
  'aura_ember',
  'aura_moon',
];

export const CHARACTER_SKINS: CharacterSkinId[] = [
  'none',
  // Existing 8 Aura-Farming skins
  'piccolo',
  'uchiha',
  'sung_jin_woo',
  'gohan',
  'batman',
  'gojo',
  'jotaro',
  'aizen',
  // 14 New Female / Anime skins
  'kurumi_tokisaki',
  'rimuru_tempest',
  'nezuko_kamado',
  'rem',
  'zero_two',
  'hatsune_miku',
  'megumin',
  'saber_artoria',
  'makima',
  'raiden_shogun',
  'yor_forger',
  'frieren',
  'asuna_yuuki',
  'hu_tao',
  'astolfo',
  'siesta',
];

export type DualFormSkinId = 'kurumi_tokisaki' | 'rimuru_tempest' | 'nezuko_kamado';

export interface DualFormSkinMeta {
  toggleEmote: AuraEmoteId;
  forms: readonly [
    { id: string; label: string; description: string },
    { id: string; label: string; description: string },
  ];
}

export const DUAL_FORM_SKINS: Record<DualFormSkinId, DualFormSkinMeta> = {
  kurumi_tokisaki: {
    toggleEmote: 'kurumi_form_shift',
    forms: [
      {
        id: 'astral_dress',
        label: 'Tinh Linh (Astral Dress)',
        description: 'Váy Tinh Linh đỏ đen Elohim cùng đồng hồ Zafkiel và súng hỏa mai.',
      },
      {
        id: 'gothic_casual',
        label: 'Thường Phục (Gothic)',
        description: 'Blazer đen thanh lịch, bịt mắt gothic và bím tóc đôi cân đối.',
      },
    ],
  },
  rimuru_tempest: {
    toggleEmote: 'rimuru_form_shift',
    forms: [
      {
        id: 'slime',
        label: 'Dạng Slime',
        description: 'Slime xanh trong suốt nảy tưng bừng với đôi mắt vàng đáng yêu.',
      },
      {
        id: 'human_demon_lord',
        label: 'Dạng Người (Ma Vương)',
        description: 'Tóc xanh bạc dài, áo choàng Ma Vương Tempest viền lông trắng và kiếm.',
      },
    ],
  },
  nezuko_kamado: {
    toggleEmote: 'nezuko_form_shift',
    forms: [
      {
        id: 'normal_bamboo',
        label: 'Dạng Thường (Ống Tre)',
        description: 'Kimono hồng sakura, ống tre xanh đặc trưng và haori đen.',
      },
      {
        id: 'awakened_demon',
        label: 'Quỷ Thức Tỉnh',
        description: 'Sừng quỷ ngà, dây leo huyết văn và Huyết Quỷ Thuật Bakketsu rực cháy.',
      },
    ],
  },
};

export function isDualFormSkin(
  skin: CharacterSkinId | undefined | null,
): skin is DualFormSkinId {
  return Boolean(skin && Object.prototype.hasOwnProperty.call(DUAL_FORM_SKINS, skin));
}

export const AURA_POSES: AuraPoseId[] = [
  'none',
  'piccolo_aura',
  'monarch_arise',
  'uchiha_perch',
  'gargoyle_brood',
  'infinity_hover',
];

export const AURA_EMOTES: AuraEmoteId[] = [
  'none',
  'swag_walk',
  'piccolo_flex',
  'heartburn_float',
  'monarch_domain',
  'tsundere_stomp',
  // Dual-form toggle emotes (3)
  'kurumi_form_shift',
  'rimuru_form_shift',
  'nezuko_form_shift',
  // Character-exclusive emotes (15 female/anime)
  'kurumi_zafkiel_time',
  'rimuru_predator_bounce',
  'nezuko_bakketsu_bloom',
  'rem_oni_flail',
  'zero_two_darling_dance',
  'miku_leek_idol',
  'megumin_explosion',
  'saber_excalibur_oath',
  'makima_bang',
  'raiden_musou_slash',
  'yor_thorn_dance',
  'frieren_zoltraak',
  'asuna_starburst_flash',
  'hu_tao_spirit_march',
  'astolfo_bunny_hop',
  'siesta_detective_musket',
  // Character-exclusive emotes (8 male aura-farming)
  'jotaro_star_platinum',
  'gojo_infinite_void',
  'sjw_arise_shadow',
  'piccolo_special_beam',
  'uchiha_susanoo',
  'gohan_beast_cannon',
  'batman_dark_knight',
  'aizen_kurohitsugi',
];

export const EMOTE_CHARACTER_BINDINGS: Partial<Record<AuraEmoteId, CharacterSkinId>> = {
  // Form-toggle emotes (3)
  kurumi_form_shift: 'kurumi_tokisaki',
  rimuru_form_shift: 'rimuru_tempest',
  nezuko_form_shift: 'nezuko_kamado',
  // Character-exclusive emotes (15 female/anime)
  kurumi_zafkiel_time: 'kurumi_tokisaki',
  rimuru_predator_bounce: 'rimuru_tempest',
  nezuko_bakketsu_bloom: 'nezuko_kamado',
  rem_oni_flail: 'rem',
  zero_two_darling_dance: 'zero_two',
  miku_leek_idol: 'hatsune_miku',
  megumin_explosion: 'megumin',
  saber_excalibur_oath: 'saber_artoria',
  makima_bang: 'makima',
  raiden_musou_slash: 'raiden_shogun',
  yor_thorn_dance: 'yor_forger',
  frieren_zoltraak: 'frieren',
  asuna_starburst_flash: 'asuna_yuuki',
  hu_tao_spirit_march: 'hu_tao',
  astolfo_bunny_hop: 'astolfo',
  siesta_detective_musket: 'siesta',
  // Character-exclusive emotes (8 male aura-farming)
  jotaro_star_platinum: 'jotaro',
  gojo_infinite_void: 'gojo',
  sjw_arise_shadow: 'sung_jin_woo',
  piccolo_special_beam: 'piccolo',
  uchiha_susanoo: 'uchiha',
  gohan_beast_cannon: 'gohan',
  batman_dark_knight: 'batman',
  aizen_kurohitsugi: 'aizen',
};

export const FORM_TOGGLE_EMOTE_TO_SKIN: Partial<Record<AuraEmoteId, CharacterSkinId>> = {
  kurumi_form_shift: 'kurumi_tokisaki',
  rimuru_form_shift: 'rimuru_tempest',
  nezuko_form_shift: 'nezuko_kamado',
};

export const BOT_NAMES: string[] = [
  'Bác Ba Phi',
  'Chị Dậu',
  'Cậu Vàng',
  'Lão Hạc',
  'Thị Nở',
  'Chí Phèo',
  'Cô Tấm',
  'Thạch Sanh',
  'Cuội Trăng',
  'Sơn Tinh',
  'Thủy Tinh',
  'Trạng Quỳnh',
  'Mỵ Châu',
  'Trọng Thủy',
  'Thánh Gióng',
  'Lý Thông',
  'Bờm Quạt Mo',
  'Ông Bụt',
  'Cô Cám',
  'Chú Cuội',
];
