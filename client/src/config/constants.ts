import type {
  AccessoryStyle,
  AuraEmoteId,
  AuraPoseId,
  CharacterModelId,
  CharacterSkinId,
  EmoteMusicTrackId,
  EventFrequency,
  Faction,
  GameEventId,
  GameEventVisualTheme,
  GamePhase,
  HatStyle,
  Role,
  RolePinState,
  RoomSettings,
  RuleModifiers,
  TieVoteBehavior,
  WolfStyleId,
} from '../types/game';

export const MIN_PLAYERS = 5;
export const MAX_PLAYERS = 20;

export const ALL_ROLES: Role[] = [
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
  'DETECTIVE',
  'MEDIUM',
  'KNIGHT',
  'WEREWOLF',
  'WOLF_CUB',
  'WOLF_SEER',
  'ALPHA_WOLF',
  'SHADOW_WOLF',
  'WHITE_WOLF',
  'TANNER',
  'SERIAL_KILLER',
  'ARSONIST',
  'PIPER',
];

export type RoleIconKey =
  | 'users'
  | 'shield'
  | 'crosshair'
  | 'flask'
  | 'crown'
  | 'volume-x'
  | 'eye'
  | 'heart'
  | 'moon-star'
  | 'award'
  | 'search'
  | 'sparkles'
  | 'sword'
  | 'flame'
  | 'paw'
  | 'scan-eye'
  | 'skull'
  | 'eye-off'
  | 'ghost'
  | 'smile'
  | 'swords'
  | 'fire'
  | 'music';

export interface RoleMetadata {
  id: Role;
  name: string;
  faction: Faction;
  factionLabel: string;
  weight: number;
  maxCount: number;
  minRecommendedPlayers?: number;
  isWolfPack?: boolean;
  iconKey: RoleIconKey;
  color: string;
  badgeClass: string;
  description: string;
  nightInstruction: string;
}

export const ROLE_INFO: Record<Role, RoleMetadata> = {
  VILLAGER: {
    id: 'VILLAGER',
    name: 'Dân Làng',
    faction: 'VILLAGER',
    factionLabel: 'Phe Dân Làng',
    weight: 1,
    maxCount: 20,
    iconKey: 'users',
    color: '#38bdf8',
    badgeClass: 'bg-sky-500/20 text-sky-300 border-sky-500/40',
    description:
      'Không có kỹ năng ban đêm, nhưng lá phiếu và khả năng suy luận ban ngày của bạn là vũ khí mạnh nhất.',
    nightInstruction: 'Hãy nhắm mắt ngủ yên và chờ trời sáng.',
  },
  BODYGUARD: {
    id: 'BODYGUARD',
    name: 'Bảo Vệ',
    faction: 'VILLAGER',
    factionLabel: 'Phe Dân Làng',
    weight: 3,
    maxCount: 1,
    iconKey: 'shield',
    color: '#10b981',
    badgeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
    description:
      'Mỗi đêm bảo vệ 1 người khỏi bị Ma Sói (hoặc Sói Trắng) cắn. Không được bảo vệ cùng 1 người 2 đêm liên tiếp.',
    nightInstruction: 'Chọn 1 người chơi để che chở đêm nay.',
  },
  HUNTER: {
    id: 'HUNTER',
    name: 'Thợ Săn',
    faction: 'VILLAGER',
    factionLabel: 'Phe Dân Làng',
    weight: 3,
    maxCount: 1,
    iconKey: 'crosshair',
    color: '#f97316',
    badgeClass: 'bg-orange-500/20 text-orange-300 border-orange-500/40',
    description:
      'Khi bị giết (cắn đêm hoặc treo cổ), bạn có 15 giây để bắn kéo theo 1 người chơi khác.',
    nightInstruction: 'Ngủ yên và luôn giữ súng sẵn sàng nếu bị hại.',
  },
  WITCH: {
    id: 'WITCH',
    name: 'Phù Thủy',
    faction: 'VILLAGER',
    factionLabel: 'Phe Dân Làng',
    weight: 4,
    maxCount: 1,
    iconKey: 'flask',
    color: '#f59e0b',
    badgeClass: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
    description:
      'Sở hữu 1 bình cứu (biết ai bị bầy Sói cắn đêm đó) và 1 bình độc dùng cho cả ván đấu.',
    nightInstruction: 'Chọn dùng Bình Cứu và/hoặc Bình Độc, hoặc bỏ qua.',
  },
  ELDER: {
    id: 'ELDER',
    name: 'Già Làng',
    faction: 'VILLAGER',
    factionLabel: 'Phe Dân Làng',
    weight: 4,
    maxCount: 1,
    minRecommendedPlayers: 8,
    iconKey: 'crown',
    color: '#eab308',
    badgeClass: 'bg-yellow-500/20 text-yellow-200 border-yellow-500/40',
    description:
      'Có 2 mạng trước cú cắn của Ma Sói. Nếu bị Dân treo cổ, Phù Thủy đầu độc hoặc Thợ Săn bắn, toàn bộ phe Dân mất chức năng đặc biệt từ đêm sau.',
    nightInstruction: 'Sức bền của bạn che chở cho ngôi làng.',
  },
  SILENCER: {
    id: 'SILENCER',
    name: 'Pháp Sư Câm',
    faction: 'VILLAGER',
    factionLabel: 'Phe Dân Làng',
    weight: 2,
    maxCount: 1,
    iconKey: 'volume-x',
    color: '#14b8a6',
    badgeClass: 'bg-teal-500/20 text-teal-200 border-teal-500/40',
    description:
      'Mỗi đêm yểm bùa câm 1 người (không trùng 2 đêm liên tiếp). Hôm sau người đó bị khóa chat và mic nhưng vẫn bỏ phiếu được.',
    nightInstruction: 'Chọn 1 người chơi để yểm bùa câm vào ngày mai.',
  },
  SEER: {
    id: 'SEER',
    name: 'Tiên Tri',
    faction: 'VILLAGER',
    factionLabel: 'Phe Dân Làng',
    weight: 7,
    maxCount: 1,
    iconKey: 'eye',
    color: '#a855f7',
    badgeClass: 'bg-purple-500/20 text-purple-300 border-purple-500/40',
    description:
      'Mỗi đêm chọn soi 1 người chơi để biết họ thuộc phe Thiện hay phe Ác (Ma Sói). Lưu ý Sói Ẩn Danh có thể qua mặt Tiên Tri.',
    nightInstruction: 'Chọn 1 người chơi để soi danh tính đêm nay.',
  },
  CUPID: {
    id: 'CUPID',
    name: 'Cupid',
    faction: 'VILLAGER',
    factionLabel: 'Phe Dân / Độc lập',
    weight: -1,
    maxCount: 1,
    iconKey: 'heart',
    color: '#ec4899',
    badgeClass: 'bg-pink-500/20 text-pink-200 border-pink-500/40',
    description:
      'Chỉ thức dậy Đêm 1 để ghép 2 người thành Cặp Đôi (1 người chết thì người kia chết theo). Nếu khác phe, họ tách thành Phe Thứ 3.',
    nightInstruction: 'Chọn 2 người chơi để se duyên thành Cặp Đôi.',
  },
  CURSED: {
    id: 'CURSED',
    name: 'Bán Sói',
    faction: 'VILLAGER',
    factionLabel: 'Dân → Ma Sói',
    weight: -3,
    maxCount: 1,
    iconKey: 'moon-star',
    color: '#6366f1',
    badgeClass: 'bg-indigo-500/20 text-indigo-200 border-indigo-500/40',
    description:
      'Ban đầu là Dân Làng (Tiên Tri soi ra Thiện). Nếu bị bầy Ma Sói cắn ban đêm, bạn không chết mà biến thành Ma Sói từ đêm tiếp theo.',
    nightInstruction: 'Hãy chờ đợi vận mệnh của mình trong bóng tối.',
  },
  MAYOR: {
    id: 'MAYOR',
    name: 'Thị Trưởng',
    faction: 'VILLAGER',
    factionLabel: 'Phe Dân Làng',
    weight: 3,
    maxCount: 1,
    minRecommendedPlayers: 6,
    iconKey: 'award',
    color: '#fbbf24',
    badgeClass: 'bg-amber-400/20 text-amber-200 border-amber-400/40',
    description:
      'Ban ngày có thể công khai danh tính Thị Trưởng 1 lần duy nhất để lá phiếu của bạn được tính x2 quyền lực.',
    nightInstruction: 'Chờ ban ngày để dùng quyền công khai Thị Trưởng khi cần.',
  },
  DETECTIVE: {
    id: 'DETECTIVE',
    name: 'Thám Tử',
    faction: 'VILLAGER',
    factionLabel: 'Phe Dân Làng',
    weight: 5,
    maxCount: 1,
    minRecommendedPlayers: 7,
    iconKey: 'search',
    color: '#0ea5e9',
    badgeClass: 'bg-sky-400/20 text-sky-200 border-sky-400/40',
    description:
      'Mỗi đêm chọn 2 người chơi khác bản thân để kiểm tra xem họ có thuộc CÙNG PHE với nhau hay không.',
    nightInstruction: 'Chọn 2 người chơi khác nhau để đối chiếu phe phái.',
  },
  MEDIUM: {
    id: 'MEDIUM',
    name: 'Cô Đồng',
    faction: 'VILLAGER',
    factionLabel: 'Phe Dân Làng',
    weight: 3,
    maxCount: 1,
    minRecommendedPlayers: 6,
    iconKey: 'sparkles',
    color: '#8b5cf6',
    badgeClass: 'bg-violet-500/20 text-violet-200 border-violet-500/40',
    description:
      'Khi có người đã chết, mỗi đêm được gọi hồn 1 người đã khuất để biết chính xác vai trò và phe thật của họ (kể cả khi tắt lộ vai trò khi chết).',
    nightInstruction: 'Chọn 1 linh hồn đã khuất để thỉnh hỏi danh tính.',
  },
  KNIGHT: {
    id: 'KNIGHT',
    name: 'Kỵ Sĩ',
    faction: 'VILLAGER',
    factionLabel: 'Phe Dân Làng',
    weight: 4,
    maxCount: 1,
    minRecommendedPlayers: 7,
    iconKey: 'sword',
    color: '#22c55e',
    badgeClass: 'bg-green-500/20 text-green-200 border-green-500/40',
    description:
      'Nếu bị bầy Ma Sói cắn chết ban đêm, thanh kiếm của bạn phản đòn kết liễu ngay 1 Ma Sói trong bầy.',
    nightInstruction: 'Thanh kiếm thề nguyện bảo vệ dân làng ngay cả khi gục ngã.',
  },
  WEREWOLF: {
    id: 'WEREWOLF',
    name: 'Ma Sói',
    faction: 'WEREWOLF',
    factionLabel: 'Phe Ma Sói',
    weight: -6,
    maxCount: 20,
    isWolfPack: true,
    iconKey: 'flame',
    color: '#ef4444',
    badgeClass: 'bg-red-500/20 text-red-300 border-red-500/40',
    description:
      'Mỗi đêm cùng đồng đội chọn cắn 1 dân làng. Ban ngày hãy trà trộn và đánh lạc hướng mọi người!',
    nightInstruction: 'Chọn mục tiêu để bỏ phiếu cắn cùng bầy Sói.',
  },
  WOLF_CUB: {
    id: 'WOLF_CUB',
    name: 'Sói Con',
    faction: 'WEREWOLF',
    factionLabel: 'Phe Ma Sói',
    weight: -8,
    maxCount: 1,
    isWolfPack: true,
    iconKey: 'paw',
    color: '#fb7185',
    badgeClass: 'bg-rose-500/20 text-rose-200 border-rose-500/40',
    description:
      'Săn mồi cùng bầy Sói. Nếu bạn chết vì bất kỳ lý do gì, đêm kế tiếp bầy Sói được chọn cắn 2 người.',
    nightInstruction: 'Cùng bầy Sói chọn con mồi đêm nay.',
  },
  WOLF_SEER: {
    id: 'WOLF_SEER',
    name: 'Sói Tiên Tri',
    faction: 'WEREWOLF',
    factionLabel: 'Phe Ma Sói',
    weight: -9,
    maxCount: 1,
    minRecommendedPlayers: 9,
    isWolfPack: true,
    iconKey: 'scan-eye',
    color: '#c026d3',
    badgeClass: 'bg-fuchsia-500/20 text-fuchsia-200 border-fuchsia-500/40',
    description:
      'Vừa cắn cùng bầy Sói, vừa có kỹ năng riêng mỗi đêm soi để biết chính xác vai trò của 1 người chơi.',
    nightInstruction: 'Bỏ phiếu cắn cùng bầy Sói và chọn 1 người để soi vai trò.',
  },
  ALPHA_WOLF: {
    id: 'ALPHA_WOLF',
    name: 'Sói Nguyền',
    faction: 'WEREWOLF',
    factionLabel: 'Phe Ma Sói',
    weight: -9,
    maxCount: 1,
    minRecommendedPlayers: 9,
    isWolfPack: true,
    iconKey: 'skull',
    color: '#b91c1c',
    badgeClass: 'bg-red-700/25 text-red-200 border-red-500/50',
    description:
      'Có 1 quyền duy nhất cả ván: sau khi bầy Sói chốt mục tiêu, có thể Nguyền để biến nạn nhân thành Ma Sói thay vì giết.',
    nightInstruction: 'Cùng bầy Sói chọn mục tiêu, sau đó quyết định có Nguyền không.',
  },
  SHADOW_WOLF: {
    id: 'SHADOW_WOLF',
    name: 'Sói Ẩn Danh',
    faction: 'WEREWOLF',
    factionLabel: 'Phe Ma Sói',
    weight: -8,
    maxCount: 1,
    minRecommendedPlayers: 8,
    isWolfPack: true,
    iconKey: 'eye-off',
    color: '#991b1b',
    badgeClass: 'bg-rose-900/40 text-rose-200 border-rose-500/50',
    description:
      'Hành động cùng bầy Sói nhưng mang áo choàng bóng tối: Tiên Tri soi vào bạn sẽ luôn thấy là người phe Thiện!',
    nightInstruction: 'Săn mồi cùng bầy Sói trong lớp vỏ ngụy trang hoàn hảo.',
  },
  WHITE_WOLF: {
    id: 'WHITE_WOLF',
    name: 'Sói Trắng',
    faction: 'NEUTRAL',
    factionLabel: 'Phe Thứ 3 — Sói Độc Lập',
    weight: -5,
    maxCount: 1,
    minRecommendedPlayers: 9,
    isWolfPack: true,
    iconKey: 'ghost',
    color: '#e2e8f0',
    badgeClass: 'bg-slate-200/15 text-slate-100 border-slate-300/50',
    description:
      'Thức dậy cùng bầy Sói mỗi đêm, nhưng vào các đêm chẵn (Đêm 2, 4, 6...) có thể thức dậy riêng để cắn chết 1 người — kể cả Ma Sói! Chỉ thắng khi sống sót một mình cuối cùng.',
    nightInstruction: 'Săn cùng bầy Sói; vào đêm chẵn có thể phản bội hạ sát thêm 1 người.',
  },
  TANNER: {
    id: 'TANNER',
    name: 'Thằng Ngố',
    faction: 'NEUTRAL',
    factionLabel: 'Phe Thứ 3',
    weight: -1,
    maxCount: 1,
    iconKey: 'smile',
    color: '#facc15',
    badgeClass: 'bg-yellow-400/20 text-yellow-200 border-yellow-400/40',
    description:
      'Thắng ngay lập tức và kết thúc ván nếu bị Dân Làng treo cổ vào ban ngày! Chết ban đêm thì thua.',
    nightInstruction: 'Hãy diễn sao cho ban ngày mọi người treo cổ bạn!',
  },
  SERIAL_KILLER: {
    id: 'SERIAL_KILLER',
    name: 'Sát Nhân',
    faction: 'NEUTRAL',
    factionLabel: 'Phe Thứ 3',
    weight: -4,
    maxCount: 1,
    minRecommendedPlayers: 10,
    iconKey: 'swords',
    color: '#06b6d4',
    badgeClass: 'bg-cyan-500/20 text-cyan-200 border-cyan-500/40',
    description:
      'Hành động độc lập mỗi đêm giết 1 người. Thắng khi trở thành người sống sót cuối cùng.',
    nightInstruction: 'Chọn 1 nạn nhân để hạ sát trong đêm nay.',
  },
  ARSONIST: {
    id: 'ARSONIST',
    name: 'Kẻ Phóng Hỏa',
    faction: 'NEUTRAL',
    factionLabel: 'Phe Thứ 3',
    weight: -4,
    maxCount: 1,
    minRecommendedPlayers: 8,
    iconKey: 'fire',
    color: '#fb923c',
    badgeClass: 'bg-orange-500/20 text-orange-200 border-orange-500/40',
    description:
      'Mỗi đêm có thể Tẩm Xăng 1 người hoặc Châm Lửa thiêu rụi toàn bộ người đã tẩm xăng (xuyên Bảo Vệ). Thắng khi là người sống sót cuối cùng.',
    nightInstruction: 'Chọn Tẩm Xăng 1 mục tiêu mới hoặc Châm Lửa đốt cháy tất cả!',
  },
  PIPER: {
    id: 'PIPER',
    name: 'Người Thổi Sáo',
    faction: 'NEUTRAL',
    factionLabel: 'Phe Thứ 3',
    weight: -3,
    maxCount: 1,
    minRecommendedPlayers: 8,
    iconKey: 'music',
    color: '#d946ef',
    badgeClass: 'bg-fuchsia-500/20 text-fuchsia-200 border-fuchsia-500/40',
    description:
      'Mỗi đêm thôi miên 1-2 người chưa bị mê hoặc. Bạn thắng ngay lập tức nếu còn sống và tất cả người sống khác đều đã bị mê hoặc!',
    nightInstruction: 'Chọn tối đa 2 người chưa bị mê hoặc để thổi sáo quyến rũ.',
  },
};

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
  'NIGHT_SEER',
  'NIGHT_DETECTIVE',
];

export const PHASE_INFO: Record<GamePhase, { title: string; subtitle: string }> = {
  LOBBY: {
    title: 'Phòng Chờ',
    subtitle: 'Chuẩn bị quanh đống lửa trại',
  },
  ROLE_REVEAL: {
    title: 'Phát Bài Vai Trò',
    subtitle: 'Hãy giữ bí mật danh tính của bạn!',
  },
  NIGHT_CUPID: {
    title: 'Ban Đêm — Cupid',
    subtitle: 'Thần Tình Yêu thức dậy se duyên cho 2 người...',
  },
  NIGHT_BODYGUARD: {
    title: 'Ban Đêm — Bảo Vệ',
    subtitle: 'Bảo Vệ thức dậy chọn người che chở...',
  },
  NIGHT_SILENCER: {
    title: 'Ban Đêm — Pháp Sư Câm',
    subtitle: 'Pháp Sư Câm thức dậy yểm bùa im lặng...',
  },
  NIGHT_WEREWOLF: {
    title: 'Ban Đêm — Ma Sói',
    subtitle: 'Bầy Sói thức dậy săn mồi trong bóng tối...',
  },
  NIGHT_ALPHA_WOLF: {
    title: 'Ban Đêm — Sói Nguyền',
    subtitle: 'Sói Nguyền đang cân nhắc lời nguyền bóng tối...',
  },
  NIGHT_WHITE_WOLF: {
    title: 'Ban Đêm — Sói Trắng',
    subtitle: 'Sói Trắng đơn độc rình rập trong đêm chẵn...',
  },
  NIGHT_WITCH: {
    title: 'Ban Đêm — Phù Thủy',
    subtitle: 'Phù Thủy thức dậy pha chế thuốc...',
  },
  NIGHT_SERIAL_KILLER: {
    title: 'Ban Đêm — Sát Nhân',
    subtitle: 'Kẻ sát nhân đơn độc đang rình rập trong đêm...',
  },
  NIGHT_ARSONIST: {
    title: 'Ban Đêm — Kẻ Phóng Hỏa',
    subtitle: 'Mùi xăng dầu thoang thoảng quanh những căn nhà gỗ...',
  },
  NIGHT_PIPER: {
    title: 'Ban Đêm — Người Thổi Sáo',
    subtitle: 'Tiếng sáo mê hoặc vang lên giữa rừng khuya...',
  },
  NIGHT_MEDIUM: {
    title: 'Ban Đêm — Cô Đồng',
    subtitle: 'Cô Đồng đang gọi hồn người đã khuất...',
  },
  NIGHT_SEER: {
    title: 'Ban Đêm — Tiên Tri',
    subtitle: 'Tiên Tri thức dậy nhìn thấu màn đêm...',
  },
  NIGHT_DETECTIVE: {
    title: 'Ban Đêm — Thám Tử',
    subtitle: 'Thám Tử đang đối chiếu manh mối trong bóng tối...',
  },
  HUNTER_SHOT: {
    title: 'Phát Súng Cuối Cùng — Thợ Săn',
    subtitle: 'Thợ Săn đang nhắm bắn 1 người trước khi gục ngã!',
  },
  MORNING_ANNOUNCEMENT: {
    title: 'Trời Sáng',
    subtitle: 'Ngôi làng thức giấc sau một đêm dài...',
  },
  DAY_DISCUSSION: {
    title: 'Thảo Luận Ban Ngày',
    subtitle: 'Tìm ra kẻ ẩn nấp trong ngôi làng!',
  },
  DAY_VOTING: {
    title: 'Bỏ Phiếu Treo Cổ',
    subtitle: 'Chọn nhân vật 3D hoặc tên để bỏ phiếu',
  },
  VOTE_RESULT: {
    title: 'Kết Quả Bỏ Phiếu',
    subtitle: 'Dân làng đã đưa ra phán quyết...',
  },
  GAME_OVER: {
    title: 'Kết Thúc Trận Đấu',
    subtitle: 'Mọi bí mật đã được phơi bày',
  },
};

export interface GameEventMetadata {
  id: GameEventId;
  phaseType: 'NIGHT' | 'DAY';
  title: string;
  description: string;
  visualTheme: GameEventVisualTheme;
  color: string;
  badgeClass: string;
  iconKey: 'moon' | 'cloud-fog' | 'sparkles' | 'volume-x' | 'sun' | 'scale' | 'flame' | 'ghost' | 'clock';
}

export const ALL_GAME_EVENTS: GameEventId[] = [
  'BLOOD_MOON',
  'FOGGY_NIGHT',
  'FULL_MOON_HOWL',
  'CURSED_SILENCE',
  'PEACE_DAY',
  'DOUBLE_VOTE_DAY',
  'CAMPFIRE_BLESSING',
  'GHOST_WHISPER',
  'SILENT_DAWN',
];

export const GAME_EVENTS: Record<GameEventId, GameEventMetadata> = {
  BLOOD_MOON: {
    id: 'BLOOD_MOON',
    phaseType: 'NIGHT',
    title: 'Trăng Máu',
    description: 'Ánh trăng đỏ rực kích động bầy Sói — đêm nay bầy Sói được chọn cắn tối đa 2 nạn nhân!',
    visualTheme: 'BLOOD_MOON',
    color: '#ef4444',
    badgeClass: 'bg-red-500/20 text-red-200 border-red-500/50',
    iconKey: 'moon',
  },
  FOGGY_NIGHT: {
    id: 'FOGGY_NIGHT',
    phaseType: 'NIGHT',
    title: 'Đêm Sương Mù',
    description: 'Sương dày che phủ tầm nhìn — Tiên Tri, Sói Tiên Tri và Thám Tử mất khả năng soi đêm nay.',
    visualTheme: 'FOG',
    color: '#94a3b8',
    badgeClass: 'bg-slate-500/25 text-slate-200 border-slate-400/40',
    iconKey: 'cloud-fog',
  },
  FULL_MOON_HOWL: {
    id: 'FULL_MOON_HOWL',
    phaseType: 'NIGHT',
    title: 'Trăng Tròn Chiếu Rọi',
    description: 'Ánh trăng sáng vằng vặc chứng minh 1 người còn sống không phải thành viên bầy Sói vào sáng mai.',
    visualTheme: 'FULL_MOON',
    color: '#38bdf8',
    badgeClass: 'bg-sky-500/20 text-sky-200 border-sky-400/50',
    iconKey: 'sparkles',
  },
  CURSED_SILENCE: {
    id: 'CURSED_SILENCE',
    phaseType: 'NIGHT',
    title: 'Đêm Tĩnh Lặng',
    description: 'Lời nguyền gió rét khóa chặt kênh liên lạc Ma Sói trong đêm nay!',
    visualTheme: 'SILENCE',
    color: '#6366f1',
    badgeClass: 'bg-indigo-500/20 text-indigo-200 border-indigo-400/50',
    iconKey: 'volume-x',
  },
  PEACE_DAY: {
    id: 'PEACE_DAY',
    phaseType: 'DAY',
    title: 'Ngày Hòa Bình',
    description: 'Ngôi làng tạm ngưng đổ máu — hôm nay bỏ qua giai đoạn bỏ phiếu treo cổ.',
    visualTheme: 'PEACE',
    color: '#10b981',
    badgeClass: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/50',
    iconKey: 'sun',
  },
  DOUBLE_VOTE_DAY: {
    id: 'DOUBLE_VOTE_DAY',
    phaseType: 'DAY',
    title: 'Ngày Phán Quyết',
    description: 'Mọi lá phiếu hôm nay được nhân đôi trọng số! Nếu hòa phiếu, nạn nhân sẽ được chọn ngẫu nhiên.',
    visualTheme: 'JUDGMENT',
    color: '#f59e0b',
    badgeClass: 'bg-amber-500/20 text-amber-200 border-amber-400/50',
    iconKey: 'scale',
  },
  CAMPFIRE_BLESSING: {
    id: 'CAMPFIRE_BLESSING',
    phaseType: 'DAY',
    title: 'Phước Lành Lửa Trại',
    description: 'Ngọn lửa thiêng giải trừ bùa câm trong làng và hồi phục Bình Cứu cho Phù Thủy còn sống.',
    visualTheme: 'BLESSING',
    color: '#fb923c',
    badgeClass: 'bg-orange-500/20 text-orange-200 border-orange-400/50',
    iconKey: 'flame',
  },
  GHOST_WHISPER: {
    id: 'GHOST_WHISPER',
    phaseType: 'DAY',
    title: 'Tiếng Thì Thầm Cõi Âm',
    description: 'Hồn ma gửi về manh mối chỉ điểm 2 người còn sống, trong đó chắc chắn có ít nhất 1 kẻ không thuộc phe Dân!',
    visualTheme: 'GHOST',
    color: '#a855f7',
    badgeClass: 'bg-purple-500/20 text-purple-200 border-purple-400/50',
    iconKey: 'ghost',
  },
  SILENT_DAWN: {
    id: 'SILENT_DAWN',
    phaseType: 'DAY',
    title: 'Bình Minh Gấp Rút',
    description: 'Thời gian thảo luận hôm nay bị rút ngắn một nửa và không thể bỏ qua thảo luận sớm.',
    visualTheme: 'DAWN',
    color: '#f43f5e',
    badgeClass: 'bg-rose-500/20 text-rose-200 border-rose-400/50',
    iconKey: 'clock',
  },
};

export interface RuleOptionMetadata {
  key: keyof RuleModifiers;
  title: string;
  description: string;
  category: 'ROLE' | 'GAMEPLAY';
}

export const RULE_OPTIONS: RuleOptionMetadata[] = [
  {
    key: 'bodyguardCanSelfProtect',
    title: 'Bảo Vệ tự bảo vệ bản thân',
    description: 'Bảo Vệ được tự bảo vệ bản thân (không 2 đêm liên tiếp).',
    category: 'ROLE',
  },
  {
    key: 'witchCanSelfSaveNight1',
    title: 'Phù Thủy tự cứu Đêm 1',
    description: 'Phù Thủy được tự cứu mình vào Đêm 1.',
    category: 'ROLE',
  },
  {
    key: 'witchCanUseBothPotionsSameNight',
    title: 'Phù Thủy dùng 2 bình cùng đêm',
    description: 'Phù Thủy được dùng cả Bình Cứu và Bình Độc trong cùng 1 đêm.',
    category: 'ROLE',
  },
  {
    key: 'serialKillerImmuneToWolf',
    title: 'Sát Nhân miễn nhiễm Ma Sói',
    description: 'Sát Nhân Hàng Loạt miễn nhiễm bị Ma Sói và Sói Trắng cắn.',
    category: 'ROLE',
  },
  {
    key: 'hideExactRoleList',
    title: 'Ẩn danh sách vai trò chi tiết',
    description: 'Ẩn danh sách vai trò chính xác khi bắt đầu (chỉ hiện số lượng từng phe).',
    category: 'GAMEPLAY',
  },
  {
    key: 'noFirstNightKill',
    title: 'Miễn tử Đêm 1',
    description: 'Không ai chết trong Đêm 1; các kỹ năng thông tin, ghép đôi, tẩm xăng, mê hoặc vẫn hoạt động.',
    category: 'GAMEPLAY',
  },
  {
    key: 'anonymousVoting',
    title: 'Bỏ phiếu kín',
    description: 'Ẩn hướng bỏ phiếu và số phiếu trực tiếp khi đang bỏ phiếu; chỉ công bố sau khi chốt kết quả.',
    category: 'GAMEPLAY',
  },
  {
    key: 'eventsEnabled',
    title: 'Sự kiện Ngày / Đêm ngẫu nhiên',
    description: 'Kích hoạt hệ thống 9 sự kiện biến động theo ngày và đêm.',
    category: 'GAMEPLAY',
  },
  {
    key: 'allowGhostChat',
    title: 'Cho phép Kênh Hồn Ma',
    description: 'Người chơi đã chết có thể trò chuyện riêng trong kênh Hồn Ma.',
    category: 'GAMEPLAY',
  },
];

export const DEFAULT_RULE_MODIFIERS: RuleModifiers = {
  bodyguardCanSelfProtect: true,
  witchCanSelfSaveNight1: true,
  witchCanUseBothPotionsSameNight: false,
  serialKillerImmuneToWolf: true,
  hideExactRoleList: false,
  noFirstNightKill: false,
  anonymousVoting: false,
  eventsEnabled: true,
  allowGhostChat: true,
};

export function createEmptyRoleCounts(): Record<Role, number> {
  return {
    VILLAGER: 0,
    BODYGUARD: 0,
    HUNTER: 0,
    WITCH: 0,
    ELDER: 0,
    SILENCER: 0,
    SEER: 0,
    CUPID: 0,
    CURSED: 0,
    MAYOR: 0,
    DETECTIVE: 0,
    MEDIUM: 0,
    KNIGHT: 0,
    WEREWOLF: 0,
    WOLF_CUB: 0,
    WOLF_SEER: 0,
    ALPHA_WOLF: 0,
    SHADOW_WOLF: 0,
    WHITE_WOLF: 0,
    TANNER: 0,
    SERIAL_KILLER: 0,
    ARSONIST: 0,
    PIPER: 0,
  };
}

export function createDefaultRolePins(): Record<Role, RolePinState> {
  return {
    VILLAGER: 'POOL',
    BODYGUARD: 'POOL',
    HUNTER: 'POOL',
    WITCH: 'POOL',
    ELDER: 'POOL',
    SILENCER: 'POOL',
    SEER: 'POOL',
    CUPID: 'POOL',
    CURSED: 'POOL',
    MAYOR: 'POOL',
    DETECTIVE: 'POOL',
    MEDIUM: 'POOL',
    KNIGHT: 'POOL',
    WEREWOLF: 'POOL',
    WOLF_CUB: 'POOL',
    WOLF_SEER: 'POOL',
    ALPHA_WOLF: 'POOL',
    SHADOW_WOLF: 'POOL',
    WHITE_WOLF: 'POOL',
    TANNER: 'POOL',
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
  revealRoleOnDeath: true,
  tieVoteBehavior: 'NO_LYNCH',
  eventFrequency: 'NORMAL',
};

export const TIE_VOTE_BEHAVIOR_OPTIONS: Array<{
  value: TieVoteBehavior;
  label: string;
  description: string;
}> = [
  {
    value: 'NO_LYNCH',
    label: 'Hòa phiếu — Không treo cổ',
    description: 'Không ai bị treo cổ khi có nhiều người bằng phiếu cao nhất.',
  },
  {
    value: 'RANDOM_TIE',
    label: 'Hòa phiếu — Bốc ngẫu nhiên',
    description: 'Chọn ngẫu nhiên 1 người trong nhóm đồng hạng phiếu cao nhất.',
  },
];

export const EVENT_FREQUENCY_OPTIONS: Array<{
  value: EventFrequency;
  label: string;
  description: string;
}> = [
  {
    value: 'OFF',
    label: 'Tắt (0%)',
    description: 'Không kích hoạt sự kiện ngẫu nhiên.',
  },
  {
    value: 'NORMAL',
    label: 'Thường (55%)',
    description: 'Cơ hội vừa phải để mỗi ngày/đêm thêm kịch tính.',
  },
  {
    value: 'HIGH',
    label: 'Liên tục (100%)',
    description: 'Mỗi ngày và mỗi đêm đều có một sự kiện đặc biệt.',
  },
];

export const TIMER_BOUNDS = {
  discussionTimeSec: { min: 30, max: 300, default: 90 },
  nightActionTimeSec: { min: 10, max: 90, default: 25 },
  votingTimeSec: { min: 15, max: 120, default: 45 },
} as const;

export const SHIRT_COLORS = [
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

export const HAT_STYLES: Array<{ value: HatStyle; label: string }> = [
  { value: 'none', label: 'Không mũ' },
  { value: 'beanie', label: 'Mũ len' },
  { value: 'witch', label: 'Mũ phù thủy' },
  { value: 'straw', label: 'Nón rơm' },
  { value: 'crown', label: 'Vương miện' },
  { value: 'bandana', label: 'Khăn buộc' },
  { value: 'wolf_hood', label: 'Mũ Tai Sói' },
  { value: 'horns', label: 'Sừng Quỷ' },
];

export const HAT_COLORS = [
  '#1e293b',
  '#b91c1c',
  '#1d4ed8',
  '#15803d',
  '#7e22ce',
  '#b45309',
  '#f59e0b',
  '#e2e8f0',
];

export const SKIN_COLORS: string[] = [
  '#fde2c4',
  '#f5cba7',
  '#e0ac69',
  '#c68642',
  '#8d5524',
  '#5c3824',
];

export const CHARACTER_MODEL_OPTIONS: Array<{
  value: CharacterModelId;
  label: string;
  tag: string;
  tintable: boolean;
}> = [
  { value: 'classic', label: 'Cổ điển', tag: 'Tùy biến', tintable: true },
  { value: 'farmer', label: 'Nông dân', tag: 'Dân làng', tintable: true },
  { value: 'medieval', label: 'Trung cổ', tag: 'Dân làng', tintable: true },
  { value: 'witch', label: 'Phù thủy', tag: 'Huyền bí', tintable: true },
  { value: 'knight', label: 'Kỵ sĩ', tag: 'Hiệp sĩ', tintable: true },
  { value: 'rogue', label: 'Sát thủ', tag: 'Bóng tối', tintable: false },
  { value: 'mage', label: 'Pháp sư', tag: 'Phép thuật', tintable: false },
  { value: 'barbarian', label: 'Chiến binh', tag: 'Dũng mãnh', tintable: false },
];

export const WOLF_STYLE_OPTIONS: Array<{
  value: WolfStyleId;
  label: string;
  description: string;
  accentColor: string;
}> = [
  {
    value: 'timber',
    label: 'Sói Xám',
    description: 'Bộ lông xám rừng cổ điển, ánh mắt vàng săn mồi trong đêm.',
    accentColor: '#94a3b8',
  },
  {
    value: 'crimson',
    label: 'Sói Huyết Nguyệt',
    description: 'Bộ lông đen ánh đỏ máu, tỏa sát khí dưới đêm Trăng Máu.',
    accentColor: '#ef4444',
  },
  {
    value: 'frost',
    label: 'Sói Băng',
    description: 'Bộ lông trắng xanh băng giá với đôi mắt lam lạnh lẽo.',
    accentColor: '#38bdf8',
  },
  {
    value: 'husky',
    label: 'Sói Bắc Cực',
    description: 'Sói tuyết hoang dã khoang đen trắng, nhanh nhẹn và bền bỉ.',
    accentColor: '#e2e8f0',
  },
  {
    value: 'fox',
    label: 'Hồ Ly Đêm',
    description: 'Linh hồ lông cam đỏ ranh mãnh, ẩn hiện ma mị giữa rừng khuya.',
    accentColor: '#f97316',
  },
];

export const ACCESSORY_OPTIONS: Array<{
  value: AccessoryStyle;
  label: string;
}> = [
  { value: 'none', label: 'Không' },
  { value: 'lantern', label: 'Đèn lồng' },
  { value: 'cape', label: 'Áo choàng' },
  { value: 'aura_ember', label: 'Hào quang Lửa' },
  { value: 'aura_moon', label: 'Hào quang Trăng' },
];

export interface EmoteMusicTrackMeta {
  id: EmoteMusicTrackId;
  title: string;
  artist: string;
  youtubeId: string;
  youtubeUrl: string;
  bpm: number;
  mood: string;
  accentColor: string;
}

export const EMOTE_MUSIC_TRACKS: Record<EmoteMusicTrackId, EmoteMusicTrackMeta> = {
  swagness: {
    id: 'swagness',
    title: 'Swagness (TikTok Dance Beat)',
    artist: 'fss',
    youtubeId: '9ootZ6TDdeE',
    youtubeUrl: 'https://youtu.be/9ootZ6TDdeE?si=ADZjtanvbSPuV5gT',
    bpm: 128,
    mood: 'Phonk / Viral Aura Beat',
    accentColor: '#f59e0b',
  },
  heartburn_slowed: {
    id: 'heartburn_slowed',
    title: 'Heartburn (Slowed + Reverb)',
    artist: 'Tenseoh',
    youtubeId: 'FQoyuGNkVpQ',
    youtubeUrl: 'https://youtu.be/FQoyuGNkVpQ?si=T9kz4YIwKRHikgSS',
    bpm: 92,
    mood: 'Dreamy Slowed + Reverb',
    accentColor: '#a855f7',
  },
};

export interface CharacterSkinMetadata {
  value: CharacterSkinId;
  label: string;
  tag: string;
  description: string;
  accentColor: string;
  secondaryColor: string;
  skinColor?: string;
  shirtColor?: string;
}

export const CHARACTER_SKIN_OPTIONS: CharacterSkinMetadata[] = [
  {
    value: 'none',
    label: 'Tùy chỉnh (Mặc định)',
    tag: 'Cơ bản',
    description: 'Tự phối màu áo, màu da, mũ và phụ kiện theo ý thích.',
    accentColor: '#94a3b8',
    secondaryColor: '#475569',
  },
  {
    value: 'piccolo',
    label: 'Piccolo (Namek)',
    tag: 'Aura Farming',
    description: 'Khăn xếp trắng, giáp vai nặng, áo choàng gió bay và khí ki lục bảo.',
    accentColor: '#4ade80',
    secondaryColor: '#f8fafc',
    skinColor: '#c68642',
    shirtColor: '#9333ea',
  },
  {
    value: 'uchiha',
    label: 'Uchiha (Sharingan)',
    tag: 'Huyễn Thuật',
    description: 'Mắt Sharingan đỏ rực, băng trán shinobi và áo choàng hắc hỏa.',
    accentColor: '#ef4444',
    secondaryColor: '#1e293b',
    skinColor: '#fde2c4',
    shirtColor: '#475569',
  },
  {
    value: 'sung_jin_woo',
    label: 'Sung Jin-Woo',
    tag: 'Shadow Monarch',
    description: 'Áo khoác thợ săn cổ cao, mắt lam tím và trụ bóng tối ARISE.',
    accentColor: '#a855f7',
    secondaryColor: '#38bdf8',
    skinColor: '#fde2c4',
    shirtColor: '#475569',
  },
  {
    value: 'gohan',
    label: 'Gohan (Beast)',
    tag: 'Siêu Thần',
    description: 'Tóc bạc dựng đứng sắc bén, võ phục tím và tia sét ki bùng nổ.',
    accentColor: '#e2e8f0',
    secondaryColor: '#a855f7',
    skinColor: '#f5cba7',
    shirtColor: '#4f46e5',
  },
  {
    value: 'batman',
    label: 'Batman (Dark Knight)',
    tag: 'Kỵ Sĩ Đêm',
    description: 'Mặt nạ dơi mắt trắng, thắt lưng vàng, huy hiệu ngực và áo choàng đen.',
    accentColor: '#38bdf8',
    secondaryColor: '#facc15',
    skinColor: '#f5cba7',
    shirtColor: '#475569',
  },
  {
    value: 'gojo',
    label: 'Satoru Gojo',
    tag: 'Vô Hạn',
    description: 'Bịt mắt đen, tóc tuyết trắng và quỹ đạo Hư Thức Tử hội tụ.',
    accentColor: '#38bdf8',
    secondaryColor: '#ef4444',
    skinColor: '#fde2c4',
    shirtColor: '#475569',
  },
  {
    value: 'jotaro',
    label: 'Jotaro Kujo',
    tag: 'Stardust',
    description: 'Mũ lưỡi trai liền tóc, dây xích cổ vàng và hào quang ゴゴゴ.',
    accentColor: '#9333ea',
    secondaryColor: '#fbbf24',
    skinColor: '#e0ac69',
    shirtColor: '#4f46e5',
  },
  {
    value: 'aizen',
    label: 'Sosuke Aizen',
    tag: 'Chủ Tể',
    description: 'Áo choàng trắng Hueco Mundo, tóc vuốt ngược và linh áp vàng tím.',
    accentColor: '#fbbf24',
    secondaryColor: '#7e22ce',
    skinColor: '#fde2c4',
    shirtColor: '#475569',
  },
];

export interface AuraPoseMetadata {
  value: AuraPoseId;
  label: string;
  tag: string;
  description: string;
  accentColor: string;
}

export const AURA_POSE_OPTIONS: AuraPoseMetadata[] = [
  {
    value: 'none',
    label: 'Tự nhiên (Mặc định)',
    tag: 'Ngồi gỗ',
    description: 'Tư thế ngồi tự nhiên quanh đống lửa trại.',
    accentColor: '#94a3b8',
  },
  {
    value: 'piccolo_aura',
    label: 'Piccolo Khoanh Tay',
    tag: 'Kinh điển',
    description: 'Đứng hiên ngang khoanh tay trước ngực, mắt liếc lạnh lùng, áo choàng tung bay.',
    accentColor: '#4ade80',
  },
  {
    value: 'monarch_arise',
    label: 'Bá Chủ (Arise)',
    tag: 'Lơ lửng',
    description: 'Lơ lửng triệu hồi bóng tối bằng bàn tay úp xuống đầy uy áp.',
    accentColor: '#a855f7',
  },
  {
    value: 'uchiha_perch',
    label: 'Án Ngữ (Uchiha)',
    tag: 'Rình rập',
    description: 'Tư thế cúi thấp dồn lực, một tay tỳ gối, ánh nhìn sắc lẹm.',
    accentColor: '#ef4444',
  },
  {
    value: 'gargoyle_brood',
    label: 'Kỵ Sĩ Đêm (Brood)',
    tag: 'Uy nghiêm',
    description: 'Đứng rộng chân vững chãi, vai gồng lực, cằm thu sau cổ áo.',
    accentColor: '#38bdf8',
  },
  {
    value: 'infinity_hover',
    label: 'Vô Hạn Lơ Lửng',
    tag: 'Thần thái',
    description: 'Lơ lửng không trọng lực trên không trung, một tay giơ cao tụ năng lượng.',
    accentColor: '#06b6d4',
  },
];

export interface AuraEmoteMetadata {
  value: AuraEmoteId;
  label: string;
  description: string;
  trackId: EmoteMusicTrackId | null;
  accentColor: string;
}

export const AURA_EMOTE_OPTIONS: AuraEmoteMetadata[] = [
  {
    value: 'none',
    label: 'Tắt Emote',
    description: 'Dừng biểu cảm và tắt nhạc nền emote.',
    trackId: null,
    accentColor: '#64748b',
  },
  {
    value: 'swag_walk',
    label: 'Swagness Aura',
    description: 'Nhún vai theo nhịp 128 BPM cùng vòng sóng năng lượng vàng hổ phách.',
    trackId: 'swagness',
    accentColor: '#f59e0b',
  },
  {
    value: 'piccolo_flex',
    label: 'Namekian Power Drop',
    description: 'Bùng nổ luồng ki ngọc lục bảo và hất áo choàng theo nhịp drop.',
    trackId: 'swagness',
    accentColor: '#4ade80',
  },
  {
    value: 'heartburn_float',
    label: 'Heartburn Slowed',
    description: 'Lơ lửng chậm rãi mơ màng giữa vòng bụi sao tím lam 92 BPM.',
    trackId: 'heartburn_slowed',
    accentColor: '#a855f7',
  },
  {
    value: 'monarch_domain',
    label: 'Shadow Domain',
    description: 'Mở rộng lãnh địa bóng tối tím đỏ cùng các trụ linh áp dâng trào.',
    trackId: 'heartburn_slowed',
    accentColor: '#ec4899',
  },
];
