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
  'APPRENTICE_SEER',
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
  'EXECUTIONER',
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
  neutralThreat?: number;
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
    weight: 4,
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
    weight: 4,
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
    weight: 7,
    maxCount: 1,
    minRecommendedPlayers: 6,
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
    weight: 5,
    maxCount: 1,
    minRecommendedPlayers: 9,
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
    weight: 1,
    maxCount: 1,
    minRecommendedPlayers: 8,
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
  APPRENTICE_SEER: {
    id: 'APPRENTICE_SEER',
    name: 'Tập Sự Tiên Tri',
    faction: 'VILLAGER',
    factionLabel: 'Phe Dân Làng',
    weight: 3,
    maxCount: 1,
    minRecommendedPlayers: 8,
    iconKey: 'scan-eye',
    color: '#c084fc',
    badgeClass: 'bg-purple-400/20 text-purple-200 border-purple-400/40',
    description:
      'Ban đầu ngủ yên như Dân Làng. Ngay khi Tiên Tri gốc ngã xuống, bạn kế thừa sức mạnh Tiên Tri và thức dậy soi từ đêm tiếp theo!',
    nightInstruction: 'Chờ đến khi Tiên Tri gốc hy sinh để kế thừa năng lực soi.',
  },
  CUPID: {
    id: 'CUPID',
    name: 'Cupid',
    faction: 'VILLAGER',
    factionLabel: 'Phe Dân / Độc lập',
    weight: -1,
    maxCount: 1,
    minRecommendedPlayers: 8,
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
    minRecommendedPlayers: 8,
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
    weight: 4,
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
    weight: 3,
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
    weight: 4,
    maxCount: 1,
    minRecommendedPlayers: 7,
    iconKey: 'sparkles',
    color: '#8b5cf6',
    badgeClass: 'bg-violet-500/20 text-violet-200 border-violet-500/40',
    description:
      'Khi có người đã chết, mỗi đêm được gọi hồn 1 người đã khuất để biết chính xác vai trò và phe thật của họ (kể cả khi tắt lộ vai trò khi chết).',
    nightInstruction: 'Chọn 1 linh hồn đã khuất để thỉnh hỏi danh tính.',
  },
  NECROMANCER: {
    id: 'NECROMANCER',
    name: 'Chiêu Hồn Sư',
    faction: 'VILLAGER',
    factionLabel: 'Phe Dân Làng',
    weight: 6,
    maxCount: 1,
    minRecommendedPlayers: 8,
    iconKey: 'sparkles',
    color: '#a855f7',
    badgeClass: 'bg-purple-500/20 text-purple-200 border-purple-500/40',
    description:
      'Mỗi đêm có 45 giây chat ẩn danh (Kẻ Chiêu Hồn) với người đã chết để chọn hồi sinh 1 người duy nhất trong cả trận. Khi có Chiêu Hồn Sư, người chết bị khóa nhìn vai trò & thoại ban đêm.',
    nightInstruction: 'Trò chuyện ẩn danh với người chết (45s), rồi chọn 1 người để hồi sinh hoặc bỏ qua.',
  },
  KNIGHT: {
    id: 'KNIGHT',
    name: 'Kỵ Sĩ',
    faction: 'VILLAGER',
    factionLabel: 'Phe Dân Làng',
    weight: 5,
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
    weight: -7,
    maxCount: 1,
    minRecommendedPlayers: 8,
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
    weight: -6,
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
    minRecommendedPlayers: 10,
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
    weight: -6,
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
    weight: 0,
    neutralThreat: 6,
    maxCount: 1,
    minRecommendedPlayers: 11,
    isWolfPack: true,
    iconKey: 'ghost',
    color: '#e2e8f0',
    badgeClass: 'bg-[#EDE1C9] text-[#241C14] border-[#241C14]',
    description:
      'Thức dậy cùng bầy Sói mỗi đêm, nhưng vào các đêm chẵn (Đêm 2, 4, 6...) có thể thức dậy riêng để cắn chết 1 người — kể cả Ma Sói! Chỉ thắng khi sống sót một mình cuối cùng.',
    nightInstruction: 'Săn cùng bầy Sói; vào đêm chẵn có thể phản bội hạ sát thêm 1 người.',
  },
  TANNER: {
    id: 'TANNER',
    name: 'Thằng Ngố',
    faction: 'NEUTRAL',
    factionLabel: 'Phe Thứ 3',
    weight: 0,
    neutralThreat: 2,
    maxCount: 1,
    minRecommendedPlayers: 8,
    iconKey: 'smile',
    color: '#facc15',
    badgeClass: 'bg-yellow-400/20 text-yellow-200 border-yellow-400/40',
    description:
      'Thắng ngay lập tức và kết thúc ván nếu bị Dân Làng treo cổ vào ban ngày! Chết ban đêm thì thua.',
    nightInstruction: 'Hãy diễn sao cho ban ngày mọi người treo cổ bạn!',
  },
  EXECUTIONER: {
    id: 'EXECUTIONER',
    name: 'Đao Phủ',
    faction: 'NEUTRAL',
    factionLabel: 'Phe Thứ 3',
    weight: 0,
    neutralThreat: 3,
    maxCount: 1,
    minRecommendedPlayers: 9,
    iconKey: 'crosshair',
    color: '#f43f5e',
    badgeClass: 'bg-rose-500/20 text-rose-200 border-rose-500/40',
    description:
      'Đầu ván được giao 1 mục tiêu thuộc phe Dân. Bạn thắng ngay lập tức nếu khiến ngôi làng treo cổ đúng mục tiêu đó ban ngày! Nếu mục tiêu chết ban đêm, bạn biến thành Thằng Ngố.',
    nightInstruction: 'Lên kế hoạch vu oan hoặc giả vai để làng treo cổ mục tiêu của bạn!',
  },
  SERIAL_KILLER: {
    id: 'SERIAL_KILLER',
    name: 'Sát Nhân',
    faction: 'NEUTRAL',
    factionLabel: 'Phe Thứ 3',
    weight: 0,
    neutralThreat: 7,
    maxCount: 1,
    minRecommendedPlayers: 12,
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
    weight: 0,
    neutralThreat: 5,
    maxCount: 1,
    minRecommendedPlayers: 9,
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
    weight: 0,
    neutralThreat: 5,
    maxCount: 1,
    minRecommendedPlayers: 10,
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
  'NIGHT_NECROMANCER',
  'NIGHT_SEER',
  'NIGHT_DETECTIVE',
];

export const PHASE_INFO: Record<GamePhase, { title: string; subtitle: string }> = {
  LOBBY: {
    title: 'Phòng Chờ',
    subtitle: 'Chuẩn bị quanh đống lửa trại',
  },
  ROLE_DRAFT: {
    title: 'Khế Ước Định Mệnh',
    subtitle: 'Lần lượt chọn 1 trong 3 vai trò bí mật hoặc bấm Ngẫu Nhiên (Ẩn Vai)...',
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
  NIGHT_NECROMANCER: {
    title: 'Ban Đêm — Chiêu Hồn Sư',
    subtitle: 'Chiêu Hồn Sư đang trò chuyện ẩn danh với các linh hồn (45s)...',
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
    badgeClass: 'bg-[#DFF0FC] text-[#194E78] border-[#256FA8]',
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
  WOLF_ECLIPSE: {
    id: 'WOLF_ECLIPSE',
    phaseType: 'NIGHT',
    title: 'Nhật Thực Sói',
    description: 'Bóng tối phá vỡ lá chắn — Bảo Vệ không thể chặn cú cắn Ma Sói trong đêm nay!',
    visualTheme: 'BLOOD_MOON',
    color: '#dc2626',
    badgeClass: 'bg-red-500/20 text-red-200 border-red-400/50',
    iconKey: 'moon',
  },
  SHADOW_DECOY: {
    id: 'SHADOW_DECOY',
    phaseType: 'NIGHT',
    title: 'Ảo Ảnh Đêm Đen',
    description: 'Một người Dân ngẫu nhiên bị ám bóng đêm nay — nếu Tiên Tri soi trúng sẽ hiện là Ma Sói!',
    visualTheme: 'FOG',
    color: '#7c3aed',
    badgeClass: 'bg-violet-500/20 text-violet-200 border-violet-400/50',
    iconKey: 'cloud-fog',
  },
  SILVER_LIGHT: {
    id: 'SILVER_LIGHT',
    phaseType: 'NIGHT',
    title: 'Ánh Bạc Hộ Mệnh',
    description: 'Ánh bạc linh thiêng bảo vệ ngẫu nhiên 1 vai chức năng phe Dân khỏi cú cắn Ma Sói đêm nay!',
    visualTheme: 'FULL_MOON',
    color: '#38bdf8',
    badgeClass: 'bg-sky-500/20 text-sky-200 border-sky-400/50',
    iconKey: 'moon',
  },
  WOLF_FRENZY_DAY: {
    id: 'WOLF_FRENZY_DAY',
    phaseType: 'DAY',
    title: 'Áp Lực Bầy Đàn',
    description: 'Phiếu bỏ qua (SKIP) không còn bảo vệ hôm nay — người có nhiều phiếu nhất (duy nhất) vẫn bị treo cổ!',
    visualTheme: 'BLOOD_MOON',
    color: '#e11d48',
    badgeClass: 'bg-rose-500/20 text-rose-200 border-rose-400/50',
    iconKey: 'scale',
  },
  TRUTH_LANTERN: {
    id: 'TRUTH_LANTERN',
    phaseType: 'DAY',
    title: 'Đèn Lồng Sự Thật',
    description: 'Ánh đèn sự thật công bố chính xác số lượng Ma Sói hiện còn sống trong làng!',
    visualTheme: 'BLESSING',
    color: '#f59e0b',
    badgeClass: 'bg-amber-500/20 text-amber-200 border-amber-400/50',
    iconKey: 'flame',
  },
  VILLAGE_SHIELD_DAY: {
    id: 'VILLAGE_SHIELD_DAY',
    phaseType: 'DAY',
    title: 'Khiên Đoàn Kết',
    description: 'Hôm nay người bị treo cổ phải đạt tối thiểu 50% số người còn sống bỏ phiếu mới bị hành quyết!',
    visualTheme: 'PEACE',
    color: '#10b981',
    badgeClass: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/50',
    iconKey: 'sun',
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

export function createEmptyRoleCounts(): Record<Role, number> {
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

export function createDefaultRolePins(): Record<Role, RolePinState> {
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
  youtubeId?: string;
  youtubeUrl?: string;
  kind?: 'loop' | 'sfx';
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
    kind: 'loop',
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
    kind: 'loop',
    bpm: 92,
    mood: 'Dreamy Slowed + Reverb',
    accentColor: '#a855f7',
  },
  tsundere_beat: {
    id: 'tsundere_beat',
    title: "It's Not Like I Like You!! (Tsundere Beat)",
    artist: 'Static-P feat. Amree (Viral Short)',
    youtubeId: 'wy_VAVdHcQw',
    youtubeUrl: 'https://youtube.com/shorts/wy_VAVdHcQw?si=rzsS19iUS48H9-kd',
    kind: 'loop',
    bpm: 155,
    mood: 'Playful 155 BPM Tsundere Swing',
    accentColor: '#f472b6',
  },
  // 3 Form-toggle SFX tracks (one-shot Web Audio synthesis)
  kurumi_shift_sfx: {
    id: 'kurumi_shift_sfx',
    title: 'Zafkiel Clock Shift SFX',
    artist: 'Web Audio Synth',
    kind: 'sfx',
    bpm: 120,
    mood: 'Clockwork Chime Transformation',
    accentColor: '#dc2626',
  },
  rimuru_shift_sfx: {
    id: 'rimuru_shift_sfx',
    title: 'Tempest Mimicry Shift SFX',
    artist: 'Web Audio Synth',
    kind: 'sfx',
    bpm: 126,
    mood: 'Aqua Bubble Morph Cue',
    accentColor: '#38bdf8',
  },
  nezuko_shift_sfx: {
    id: 'nezuko_shift_sfx',
    title: 'Bakketsu Awakening SFX',
    artist: 'Web Audio Synth',
    kind: 'sfx',
    bpm: 138,
    mood: 'Demon Blood Flame Burst',
    accentColor: '#f43f5e',
  },
  // 14 Female / Anime Character Official OST Themes
  kurumi_clockwork_waltz: {
    id: 'kurumi_clockwork_waltz',
    title: 'Rhapsody (Rage)',
    artist: 'Go Sakabe · Date A Live OST',
    kind: 'loop',
    bpm: 132,
    mood: 'Gothic Violin & Operatic Waltz',
    accentColor: '#dc2626',
  },
  rimuru_slime_groove: {
    id: 'rimuru_slime_groove',
    title: '最盛期 (Prime)',
    artist: 'Elements Garden · Tensura OST',
    kind: 'loop',
    bpm: 124,
    mood: 'Triumphant Choir & Orchestra',
    accentColor: '#38bdf8',
  },
  nezuko_bamboo_shamisen: {
    id: 'nezuko_bamboo_shamisen',
    title: "Nezuko Kamado's Song",
    artist: 'Go Shiina feat. Nami Nakagawa · Kimetsu no Yaiba OST',
    kind: 'loop',
    bpm: 136,
    mood: 'Soaring Vocal & Orchestral Strings',
    accentColor: '#fb7185',
  },
  rem_maid_ice_chime: {
    id: 'rem_maid_ice_chime',
    title: 'Wishing (Instrumental)',
    artist: 'Hige Driver · Re:Zero OST',
    kind: 'loop',
    bpm: 118,
    mood: 'Sparkling Chimes & Lush Strings',
    accentColor: '#60a5fa',
  },
  zero_two_darling_synth: {
    id: 'zero_two_darling_synth',
    title: 'Vanquish',
    artist: 'Asami Tachibana · Darling in the FranXX OST',
    kind: 'loop',
    bpm: 128,
    mood: 'Explosive Orchestral Synth Drop',
    accentColor: '#f43f5e',
  },
  miku_vocaloid_160: {
    id: 'miku_vocaloid_160',
    title: '千本桜 (Senbonzakura)',
    artist: 'WhiteFlame / Kurousa-P feat. Hatsune Miku',
    kind: 'loop',
    bpm: 154,
    mood: 'Iconic High-Energy Vocaloid Chorus',
    accentColor: '#22d3ee',
  },
  megumin_explosion_chant: {
    id: 'megumin_explosion_chant',
    title: 'Explosion',
    artist: 'Masato Koda · KonoSuba OST',
    kind: 'loop',
    bpm: 142,
    mood: 'Dramatic Latin Choir & Organ Climax',
    accentColor: '#f97316',
  },
  saber_avalon_anthem: {
    id: 'saber_avalon_anthem',
    title: 'Yakusoku Sareta Shouri no Ken',
    artist: 'Kenji Kawai · Fate/stay night OST',
    kind: 'loop',
    bpm: 126,
    mood: 'Heroic Excalibur Brass & Choir',
    accentColor: '#fbbf24',
  },
  makima_control_pulse: {
    id: 'makima_control_pulse',
    title: 'sweet dreams',
    artist: 'Kensuke Ushio · Chainsaw Man OST',
    kind: 'loop',
    bpm: 108,
    mood: 'Hypnotic Pulsing Synth & Electric Piano',
    accentColor: '#ef4444',
  },
  raiden_electro_koto: {
    id: 'raiden_electro_koto',
    title: 'Termination of Desires',
    artist: 'HOYO-MiX / Yu-Peng Chen · Genshin Impact OST',
    kind: 'loop',
    bpm: 140,
    mood: 'Electro Koto & Taiko Climax Drop',
    accentColor: '#a855f7',
  },
  yor_assassin_tango: {
    id: 'yor_assassin_tango',
    title: 'Thorn Princess',
    artist: '(K)NoW_NAME · Spy x Family OST',
    kind: 'loop',
    bpm: 122,
    mood: 'Explosive Assassin Tango & Action Strings',
    accentColor: '#e11d48',
  },
  frieren_mana_lullaby: {
    id: 'frieren_mana_lullaby',
    title: 'Zoltraak',
    artist: 'Evan Call · Sousou no Frieren OST',
    kind: 'loop',
    bpm: 132,
    mood: 'Epic Battle Chorus & Celtic Fiddle',
    accentColor: '#67e8f9',
  },
  asuna_sword_step: {
    id: 'asuna_sword_step',
    title: 'Luminous Sword',
    artist: 'Yuki Kajiura · Sword Art Online OST',
    kind: 'loop',
    bpm: 148,
    mood: 'Soprano Choir, Violin & Guitar Climax',
    accentColor: '#f87171',
  },
  hu_tao_ghost_jig: {
    id: 'hu_tao_ghost_jig',
    title: 'Any Last Words? (Let the Living Beware)',
    artist: 'HOYO-MiX / Yu-Peng Chen · Genshin Impact OST',
    kind: 'loop',
    bpm: 134,
    mood: 'Playful Liyue Erhu & Trap Jig',
    accentColor: '#fb923c',
  },
  astolfo_bunny_beat: {
    id: 'astolfo_bunny_beat',
    title: 'No Official Theme',
    artist: 'Voice Line Only',
    kind: 'loop',
    bpm: 150,
    mood: 'Voice & SFX Only',
    accentColor: '#f472b6',
  },
  siesta_detective_waltz: {
    id: 'siesta_detective_waltz',
    title: 'The Detective Is Already Dead',
    artist: 'Yuuyu · Tantei wa Mou, Shindeiru OST',
    kind: 'loop',
    bpm: 118,
    mood: 'Elegant Detective Strings & Piano',
    accentColor: '#38bdf8',
  },
  // 8 Male Aura-Farming Official OST Themes
  jotaro_stardust_theme: {
    id: 'jotaro_stardust_theme',
    title: 'Stardust Crusaders',
    artist: 'Yugo Kanno · JoJo Part 3 OST',
    kind: 'loop',
    bpm: 126,
    mood: 'Iconic Guitar, Sax & Brass Climax',
    accentColor: '#9333ea',
  },
  gojo_hollow_void: {
    id: 'gojo_hollow_void',
    title: 'Hollow Purple',
    artist: 'Alisa Okehazama · Jujutsu Kaisen OST',
    kind: 'loop',
    bpm: 134,
    mood: 'Shimmering Piano, Choir & Bass Drop',
    accentColor: '#a855f7',
  },
  sjw_shadow_arise: {
    id: 'sjw_shadow_arise',
    title: 'DARK ARIA',
    artist: 'Hiroyuki Sawano · Solo Leveling OST',
    kind: 'loop',
    bpm: 130,
    mood: 'Epic Vocal & Orchestral Monarch Chorus',
    accentColor: '#8b5cf6',
  },
  piccolo_namek_theme: {
    id: 'piccolo_namek_theme',
    title: 'Theme Of Piccolo',
    artist: 'Norihito Sumitomo · DBZ Kai OST',
    kind: 'loop',
    bpm: 138,
    mood: 'Heroic Synth Lead, Rock Guitar & Brass',
    accentColor: '#4ade80',
  },
  uchiha_susanoo_theme: {
    id: 'uchiha_susanoo_theme',
    title: 'Black Spot (Kokuten)',
    artist: 'Yasuharu Takanashi · Naruto Shippuden OST',
    kind: 'loop',
    bpm: 140,
    mood: 'Soaring Electric Guitar, Shamisen & Drums',
    accentColor: '#ef4444',
  },
  gohan_beast_surge: {
    id: 'gohan_beast_surge',
    title: 'SUPER HERO',
    artist: 'Naoki Sato · DBS: Super Hero OST',
    kind: 'loop',
    bpm: 152,
    mood: 'Timpani, Brass Fanfare & Beast Climax',
    accentColor: '#e2e8f0',
  },
  batman_gotham_theme: {
    id: 'batman_gotham_theme',
    title: 'The Batman',
    artist: 'Michael Giacchino · The Batman OST',
    kind: 'loop',
    bpm: 104,
    mood: 'Brooding 4-Note Motif & Massive Brass Roar',
    accentColor: '#38bdf8',
  },
  aizen_treachery_theme: {
    id: 'aizen_treachery_theme',
    title: 'Treachery',
    artist: 'Shiro Sagisu · Bleach OST',
    kind: 'loop',
    bpm: 120,
    mood: 'Imperial Choir, Strings & Guitar Climax',
    accentColor: '#fbbf24',
  },
};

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
        description: 'Váy Tinh Linh Elohim họa tiết lửa răng cưa, mũ ren đỏ-đen, bím tóc đôi dài, đồng hồ Zafkiel 12 số La Mã & song súng hỏa mai.',
      },
      {
        id: 'gothic_casual',
        label: 'Thường Phục (Gothic)',
        description: 'Váy Gothic Lolita áo sơ mi trắng nơ hoa hồng đỏ, corset 6 khuy vàng, bịt mắt y tế trắng, mắt đỏ ruby & tóc đen xõa dài cài hoa hồng.',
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
        label: 'Dạng Người (Chim Cánh Cụt)',
        description: 'Tóc xanh bồng bềnh trong bộ đồ liền thân Chim Cánh Cụt xanh đậm bụng trắng, mũ mỏ vàng, tay cánh phồng & bé Slime bay bên vai.',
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

export const EMOTE_CHARACTER_BINDINGS: Partial<Record<AuraEmoteId, CharacterSkinId>> = {
  kurumi_form_shift: 'kurumi_tokisaki',
  rimuru_form_shift: 'rimuru_tempest',
  nezuko_form_shift: 'nezuko_kamado',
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
  // 8 Male Aura-Farming bindings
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

export interface CharacterSkinMetadata {
  value: CharacterSkinId;
  label: string;
  tag: string;
  category?: 'classic' | 'aura_farming' | 'anime_female';
  description: string;
  accentColor: string;
  secondaryColor: string;
  skinColor?: string;
  shirtColor?: string;
  forms?: readonly [
    { id: string; label: string; description: string },
    { id: string; label: string; description: string },
  ];
}

export const CHARACTER_SKIN_OPTIONS: CharacterSkinMetadata[] = [
  {
    value: 'none',
    label: 'Tùy chỉnh (Mặc định)',
    tag: 'Cơ bản',
    category: 'classic',
    description: 'Tự phối màu áo, màu da, mũ và phụ kiện theo ý thích.',
    accentColor: '#94a3b8',
    secondaryColor: '#475569',
  },
  {
    value: 'piccolo',
    label: 'Piccolo (Namek)',
    tag: 'Aura Farming',
    category: 'aura_farming',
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
    category: 'aura_farming',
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
    category: 'aura_farming',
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
    category: 'aura_farming',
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
    category: 'aura_farming',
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
    category: 'aura_farming',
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
    category: 'aura_farming',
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
    category: 'aura_farming',
    description: 'Áo choàng trắng Hueco Mundo, tóc vuốt ngược và linh áp vàng tím.',
    accentColor: '#fbbf24',
    secondaryColor: '#7e22ce',
    skinColor: '#fde2c4',
    shirtColor: '#475569',
  },
  // 14 New Female / Anime skins
  {
    value: 'kurumi_tokisaki',
    label: 'Kurumi Tokisaki',
    tag: '2 Dạng · Tinh Linh',
    category: 'anime_female',
    description: 'Nightmare điều khiển thời gian với 2 hình dạng: Tinh Linh (Zafkiel) & Thường Phục.',
    accentColor: '#dc2626',
    secondaryColor: '#fbbf24',
    skinColor: '#fde2c4',
    shirtColor: '#e11d48',
    forms: DUAL_FORM_SKINS.kurumi_tokisaki.forms,
  },
  {
    value: 'rimuru_tempest',
    label: 'Rimuru Tempest',
    tag: '2 Dạng · Ma Vương',
    category: 'anime_female',
    description: 'Chúa tể Jura Tempest có thể biến đổi linh hoạt giữa Dạng Slime và Dạng Chim Cánh Cụt.',
    accentColor: '#38bdf8',
    secondaryColor: '#fbbf24',
    skinColor: '#fde2c4',
    shirtColor: '#2563eb',
    forms: DUAL_FORM_SKINS.rimuru_tempest.forms,
  },
  {
    value: 'nezuko_kamado',
    label: 'Nezuko Kamado',
    tag: '2 Dạng · Huyết Quỷ',
    category: 'anime_female',
    description: 'Cô gái ống tre với 2 hình dạng: Dạng Thường dịu dàng và Quỷ Thức Tỉnh rực lửa.',
    accentColor: '#fb7185',
    secondaryColor: '#22c55e',
    skinColor: '#fde2c4',
    shirtColor: '#db2777',
    forms: DUAL_FORM_SKINS.nezuko_kamado.forms,
  },
  {
    value: 'rem',
    label: 'Rem',
    tag: 'Oni Hầu Gái',
    category: 'anime_female',
    description: 'Hầu gái tóc xanh da trời với sừng Oni pha lê và chùy gai băng giá.',
    accentColor: '#60a5fa',
    secondaryColor: '#f8fafc',
    skinColor: '#fde2c4',
    shirtColor: '#2563eb',
  },
  {
    value: 'zero_two',
    label: 'Zero Two',
    tag: 'Klaxosaur',
    category: 'anime_female',
    description: 'Cặp sừng đỏ đặc trưng, mái tóc hồng pastel và đồng phục quân đội đỏ thẫm.',
    accentColor: '#f43f5e',
    secondaryColor: '#fda4af',
    skinColor: '#fde2c4',
    shirtColor: '#e11d48',
  },
  {
    value: 'hatsune_miku',
    label: 'Hatsune Miku',
    tag: 'Vocaloid 01',
    category: 'anime_female',
    description: 'Bím tóc ngọc lam dài chấm gót, tai nghe idol và vòng sóng âm kỹ thuật số.',
    accentColor: '#22d3ee',
    secondaryColor: '#ec4899',
    skinColor: '#fde2c4',
    shirtColor: '#0d9488',
  },
  {
    value: 'megumin',
    label: 'Megumin',
    tag: 'Bộc Phá Ma Pháp',
    category: 'anime_female',
    description: 'Mũ phù thủy đỏ đen khổng lồ, áo choàng Crimson Demon và trượng Explosion.',
    accentColor: '#f97316',
    secondaryColor: '#dc2626',
    skinColor: '#fde2c4',
    shirtColor: '#e11d48',
  },
  {
    value: 'saber_artoria',
    label: 'Saber (Artoria)',
    tag: 'Kỵ Sĩ Vương',
    category: 'anime_female',
    description: 'Giáp ngực bạc trên váy xanh hoàng gia và thanh thánh kiếm vàng Excalibur.',
    accentColor: '#fbbf24',
    secondaryColor: '#2563eb',
    skinColor: '#fde2c4',
    shirtColor: '#2563eb',
  },
  {
    value: 'makima',
    label: 'Makima',
    tag: 'Chi Phối',
    category: 'anime_female',
    description: 'Mái tóc đỏ cam thắt bím, đôi mắt xoắn ốc vàng và áo khoác Công An.',
    accentColor: '#ef4444',
    secondaryColor: '#fbbf24',
    skinColor: '#fde2c4',
    shirtColor: '#475569',
  },
  {
    value: 'raiden_shogun',
    label: 'Raiden Shogun',
    tag: 'Lôi Thần',
    category: 'anime_female',
    description: 'Kimono tím Inazuma, thanh kiếm Musou Isshin và vòng Lôi Ấn sau lưng.',
    accentColor: '#a855f7',
    secondaryColor: '#e879f9',
    skinColor: '#fde2c4',
    shirtColor: '#9333ea',
  },
  {
    value: 'yor_forger',
    label: 'Yor Forger',
    tag: 'Thorn Princess',
    category: 'anime_female',
    description: 'Váy sát thủ đen lót đỏ, băng đô hoa hồng vàng và cặp trâm nhọn.',
    accentColor: '#e11d48',
    secondaryColor: '#fbbf24',
    skinColor: '#fde2c4',
    shirtColor: '#475569',
  },
  {
    value: 'frieren',
    label: 'Frieren',
    tag: 'Pháp Sư Bất Tử',
    category: 'anime_female',
    description: 'Tai tiên nhọn, bím tóc trắng bạc, khăn choàng sọc và quyền trượng trăng khuyết.',
    accentColor: '#67e8f9',
    secondaryColor: '#fbbf24',
    skinColor: '#fde2c4',
    shirtColor: '#475569',
  },
  {
    value: 'asuna_yuuki',
    label: 'Asuna Yuuki',
    tag: 'Tia Chớp',
    category: 'anime_female',
    description: 'Đồng phục Huyết Kỵ Sĩ trắng đỏ và thanh liễu kiếm Lambent Light.',
    accentColor: '#f87171',
    secondaryColor: '#f8fafc',
    skinColor: '#fde2c4',
    shirtColor: '#e11d48',
  },
  {
    value: 'hu_tao',
    label: 'Hu Tao',
    tag: 'Vãng Sinh Đường',
    category: 'anime_female',
    description: 'Mũ đường chủ hoa mai, mắt hoa mai đỏ rực và bé ma Boo Tao lơ lửng.',
    accentColor: '#fb923c',
    secondaryColor: '#ef4444',
    skinColor: '#fde2c4',
    shirtColor: '#e11d48',
  },
  {
    value: 'astolfo',
    label: 'Astolfo (Saber)',
    tag: 'Tai Thỏ · Kỵ Sĩ',
    category: 'anime_female',
    description: 'Kỵ Sĩ Tai Thỏ Đen trong váy Maid-Paladin viền vàng, tóc hồng lọn trắng, găng tay giáp sao & kiếm Vulcano Caligorante.',
    accentColor: '#f472b6',
    secondaryColor: '#fde047',
    skinColor: '#fde2c4',
    shirtColor: '#475569',
  },
  {
    value: 'siesta',
    label: 'Siesta',
    tag: 'Thám Tử Lừng Danh',
    category: 'anime_female',
    description: 'Thám tử huyền thoại tóc trắng ánh bạc, mắt xanh sapphire, kẹp tóc đen chữ X, nơ đỏ và đồng phục thám tử trắng đen thanh lịch.',
    accentColor: '#38bdf8',
    secondaryColor: '#e2e8f0',
    skinColor: '#fde2c4',
    shirtColor: '#1e3a5f',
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
  characterSkin?: CharacterSkinId;
  isFormToggle?: boolean;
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
    description: 'Đứng hiên ngang khoanh tay trước ngực theo nhịp 128 BPM, áo choàng và vạt áo tung bay giữa vòng sóng vàng hổ phách.',
    trackId: 'swagness',
    accentColor: '#f59e0b',
  },
  {
    value: 'piccolo_flex',
    label: 'Namekian Power Drop',
    description: 'Xoay mình khoanh tay lạnh lùng nhìn qua vai rồi bung luồng ki ngọc lục bảo, bão gió hất tung áo choàng Namek.',
    trackId: 'swagness',
    accentColor: '#4ade80',
  },
  {
    value: 'heartburn_float',
    label: 'Heartburn Slowed',
    description: 'Lơ lửng không trọng lực 92 BPM với đôi tay khoanh điềm tĩnh, áo choàng và vạt áo dập dờn giữa bụi sao tím lam.',
    trackId: 'heartburn_slowed',
    accentColor: '#a855f7',
  },
  {
    value: 'monarch_domain',
    label: 'Shadow Domain',
    description: 'Khoanh tay ngự trị trên không trung giữa bão linh áp bóng tối tím đỏ, áo choàng cuộn sóng dữ dội đầy uy áp.',
    trackId: 'heartburn_slowed',
    accentColor: '#ec4899',
  },
  {
    value: 'tsundere_stomp',
    label: 'Tsundere Stomp',
    description: 'Nắm chặt tay dậm chân, xoay người rồi khoanh tay quay mặt "Hmph!" theo nhịp 155 BPM.',
    trackId: 'tsundere_beat',
    accentColor: '#f472b6',
  },
  // 3 Dual-Form Toggle Emotes
  {
    value: 'kurumi_form_shift',
    label: 'Đổi Dạng · Zafkiel Shift',
    description: 'Chuyển đổi giữa dạng Tinh Linh (Astral Dress) và Thường Phục (Gothic).',
    trackId: 'kurumi_shift_sfx',
    accentColor: '#dc2626',
    characterSkin: 'kurumi_tokisaki',
    isFormToggle: true,
  },
  {
    value: 'rimuru_form_shift',
    label: 'Đổi Dạng · Mimicry Shift',
    description: 'Biến hình qua lại giữa Dạng Slime và Dạng Người (Ma Vương Tempest).',
    trackId: 'rimuru_shift_sfx',
    accentColor: '#38bdf8',
    characterSkin: 'rimuru_tempest',
    isFormToggle: true,
  },
  {
    value: 'nezuko_form_shift',
    label: 'Đổi Dạng · Huyết Quỷ Thức Tỉnh',
    description: 'Chuyển đổi giữa Dạng Thường (Ống Tre) và trạng thái Quỷ Thức Tỉnh.',
    trackId: 'nezuko_shift_sfx',
    accentColor: '#f43f5e',
    characterSkin: 'nezuko_kamado',
    isFormToggle: true,
  },
  // 14 Character-Exclusive Emotes
  {
    value: 'kurumi_zafkiel_time',
    label: 'Zafkiel Clockwork Waltz',
    description: 'Xoay vòng quý tộc triệu hồi bánh răng thời gian Zafkiel vàng đỏ.',
    trackId: 'kurumi_clockwork_waltz',
    accentColor: '#dc2626',
    characterSkin: 'kurumi_tokisaki',
  },
  {
    value: 'rimuru_predator_bounce',
    label: 'Tempest Slime Groove',
    description: 'Nhún nhảy tưng bừng theo điệu Future Bass cùng bọt nước xanh Jura.',
    trackId: 'rimuru_slime_groove',
    accentColor: '#38bdf8',
    characterSkin: 'rimuru_tempest',
  },
  {
    value: 'nezuko_bakketsu_bloom',
    label: 'Bakketsu Blood Flame',
    description: 'Bùng nổ hoa lửa Huyết Quỷ Thuật hồng đỏ theo điệu shamisen.',
    trackId: 'nezuko_bamboo_shamisen',
    accentColor: '#fb7185',
    characterSkin: 'nezuko_kamado',
  },
  {
    value: 'rem_oni_flail',
    label: 'Oni Maid Starfall',
    description: 'Vung chùy gai pha lê băng giá nhịp nhàng trong điệu celesta.',
    trackId: 'rem_maid_ice_chime',
    accentColor: '#60a5fa',
    characterSkin: 'rem',
  },
  {
    value: 'zero_two_darling_dance',
    label: 'Darling Phonk Sway',
    description: 'Đung đưa hông đầy mê hoặc theo nhịp Darling Electro Swing.',
    trackId: 'zero_two_darling_synth',
    accentColor: '#f43f5e',
    characterSkin: 'zero_two',
  },
  {
    value: 'miku_leek_idol',
    label: 'Idol 160 BPM Stage',
    description: 'Nhún nhảy thần tượng 160 BPM cùng vòng sóng âm ngọc lam rực rỡ.',
    trackId: 'miku_vocaloid_160',
    accentColor: '#22d3ee',
    characterSkin: 'hatsune_miku',
  },
  {
    value: 'megumin_explosion',
    label: 'EX-PLOSION Chant',
    description: 'Giơ cao pháp trượng ngâm chú Bộc Phá Ma Pháp rực lửa cam đỏ!',
    trackId: 'megumin_explosion_chant',
    accentColor: '#f97316',
    characterSkin: 'megumin',
  },
  {
    value: 'saber_excalibur_oath',
    label: 'Excalibur Oath',
    description: 'Nâng thánh kiếm vàng Excalibur tỏa hào quang Avalon chói lòa.',
    trackId: 'saber_avalon_anthem',
    accentColor: '#fbbf24',
    characterSkin: 'saber_artoria',
  },
  {
    value: 'makima_bang',
    label: 'Control Devil "Bang!"',
    description: 'Giơ tay bắn súng chỉ huy đầy uy áp trong vòng hào quang Chi Phối.',
    trackId: 'makima_control_pulse',
    accentColor: '#ef4444',
    characterSkin: 'makima',
  },
  {
    value: 'raiden_musou_slash',
    label: 'Musou no Hitotachi',
    description: 'Vung kiếm Lôi Thần xé toạc không gian giữa vòng Lôi Ấn tím.',
    trackId: 'raiden_electro_koto',
    accentColor: '#a855f7',
    characterSkin: 'raiden_shogun',
  },
  {
    value: 'yor_thorn_dance',
    label: 'Thorn Princess Tango',
    description: 'Múa trâm sát thủ uyển chuyển sắc bén theo điệu Tango đỏ đen.',
    trackId: 'yor_assassin_tango',
    accentColor: '#e11d48',
    characterSkin: 'yor_forger',
  },
  {
    value: 'frieren_zoltraak',
    label: 'Zoltraak Mana Flow',
    description: 'Nâng trượng trăng khuyết giải phóng luồng mana thanh khiết bất tận.',
    trackId: 'frieren_mana_lullaby',
    accentColor: '#67e8f9',
    characterSkin: 'frieren',
  },
  {
    value: 'asuna_starburst_flash',
    label: 'Flash Rapier Combo',
    description: 'Lướt kiếm Tia Chớp liên hoàn với vệt sáng sao trắng đỏ.',
    trackId: 'asuna_sword_step',
    accentColor: '#f87171',
    characterSkin: 'asuna_yuuki',
  },
  {
    value: 'hu_tao_spirit_march',
    label: 'Boo Tao Ghost Jig',
    description: 'Nhảy nhót tinh nghịch cùng bé ma Boo Tao và bướm lửa hoa mai.',
    trackId: 'hu_tao_ghost_jig',
    accentColor: '#fb923c',
    characterSkin: 'hu_tao',
  },
  {
    value: 'astolfo_bunny_hop',
    label: 'Yahoo! Bunny Hop',
    description: 'Giơ 2 tay giả tai thỏ nhún nhảy cực năng lượng giữa vòng sao hồng vàng.',
    trackId: null,
    accentColor: '#f472b6',
    characterSkin: 'astolfo',
  },
  {
    value: 'siesta_detective_musket',
    label: 'Thám Tử Lừng Danh · Musket',
    description: 'Chỉ tay suy luận tuyệt đối, triệu hồi vòng kính lúp sapphire và khai hỏa phát đạn bạc chân lý.',
    trackId: 'siesta_detective_waltz',
    accentColor: '#38bdf8',
    characterSkin: 'siesta',
  },
  // 8 Male Aura-Farming Exclusive Emotes
  {
    value: 'jotaro_star_platinum',
    label: 'Star Platinum · Za Warudo',
    description: 'Chỉ tay dứt khoát triệu hồi Star Platinum và ngưng đọng thời gian trong vòng sóng tím vàng.',
    trackId: 'jotaro_stardust_theme',
    accentColor: '#9333ea',
    characterSkin: 'jotaro',
  },
  {
    value: 'gojo_infinite_void',
    label: 'Vô Lượng Không Xứ · Hư Thức Tử',
    description: 'Kết ấn Lãnh Địa Triển Khai dung hợp Xích & Thanh thành Hư Thức Tử xé toạc không gian.',
    trackId: 'gojo_hollow_void',
    accentColor: '#a855f7',
    characterSkin: 'gojo',
  },
  {
    value: 'sjw_arise_shadow',
    label: 'ARISE · Quân Đoàn Bóng Tối',
    description: 'Giơ tay triệu hồi Kỵ Sĩ Bóng Tối Igris trỗi dậy từ cổng hắc ám cùng tàn lửa tím xanh.',
    trackId: 'sjw_shadow_arise',
    accentColor: '#8b5cf6',
    characterSkin: 'sung_jin_woo',
  },
  {
    value: 'piccolo_special_beam',
    label: 'Ma Quán Quang Sát Pháo',
    description: 'Tụ ki hai ngón tay giữa trán phóng tia xoắn ốc Makankosappo xuyên phá lục bảo.',
    trackId: 'piccolo_namek_theme',
    accentColor: '#4ade80',
    characterSkin: 'piccolo',
  },
  {
    value: 'uchiha_susanoo',
    label: 'Mangekyō · Susanoo',
    description: 'Khai mở Mangekyou Sharingan triệu hồi khung xương giáp lửa đỏ Susanoo bao bọc thân thể.',
    trackId: 'uchiha_susanoo_theme',
    accentColor: '#ef4444',
    characterSkin: 'uchiha',
  },
  {
    value: 'gohan_beast_cannon',
    label: 'Beast · Special Beam Cannon',
    description: 'Bùng nổ tia sét Beast bạc tím phóng luồng Ma Quán Quang Sát Pháo toàn lực.',
    trackId: 'gohan_beast_surge',
    accentColor: '#e2e8f0',
    characterSkin: 'gohan',
  },
  {
    value: 'batman_dark_knight',
    label: 'Dark Knight · Gotham Shadow',
    description: 'Tung áo choàng dơi giữa đàn dơi bóng đêm và chùm đèn Bat-Signal rọi thẳng bầu trời.',
    trackId: 'batman_gotham_theme',
    accentColor: '#38bdf8',
    characterSkin: 'batman',
  },
  {
    value: 'aizen_kurohitsugi',
    label: 'Phá Đạo 90 · Hắc Quan',
    description: 'Thả kính lộ uy áp triệu hồi Hắc Quan Kurohitsugi nghiền nát không gian bằng trọng lực tím.',
    trackId: 'aizen_treachery_theme',
    accentColor: '#fbbf24',
    characterSkin: 'aizen',
  },
];

export type SignatureSfxProfile =
  | 'time_stop'
  | 'clock_gun'
  | 'void_purple'
  | 'shadow_arise'
  | 'beam_charge'
  | 'susanoo_flame'
  | 'beast_lightning'
  | 'bat_swarm'
  | 'coffin_shatter'
  | 'explosion'
  | 'electro_slash'
  | 'excalibur_beam'
  | 'bang_shot'
  | 'slime_vortex'
  | 'blood_flame'
  | 'oni_ice'
  | 'darling_petal'
  | 'idol_stage'
  | 'thorn_slash'
  | 'zoltraak_beam'
  | 'rapier_flash'
  | 'spirit_butterfly'
  | 'paladin_star';

export type SignatureScreenEffect =
  | 'time_stop'
  | 'crimson_flash'
  | 'void_invert'
  | 'shadow_vignette'
  | 'gold_burst'
  | 'electro_flash'
  | 'explosion_shake';

export interface SignatureEmoteSpec {
  emoteId: AuraEmoteId;
  skinId: CharacterSkinId;
  title: string;
  japaneseLine: string;
  romaji: string;
  vietnameseLine: string;
  voiceUrl: string;
  voiceDurationMs: number;
  accentColor: string;
  secondaryColor: string;
  sfxProfile: SignatureSfxProfile;
  screenEffect?: SignatureScreenEffect;
}

export const CHARACTER_SIGNATURE_META: Partial<Record<AuraEmoteId, SignatureEmoteSpec>> = {
  jotaro_star_platinum: {
    emoteId: 'jotaro_star_platinum',
    skinId: 'jotaro',
    title: 'Star Platinum: The World',
    japaneseLine: 'スタープラチナ！ザ・ワールド！',
    romaji: 'Sutā Purachina! Za Wārudo!',
    vietnameseLine: 'Star Platinum! Thế Giới!',
    voiceUrl: '/audio/voices/jotaro_star_platinum.mp3',
    voiceDurationMs: 3970,
    accentColor: '#9333ea',
    secondaryColor: '#fbbf24',
    sfxProfile: 'time_stop',
    screenEffect: 'time_stop',
  },
  kurumi_zafkiel_time: {
    emoteId: 'kurumi_zafkiel_time',
    skinId: 'kurumi_tokisaki',
    title: 'Zafkiel: Emperor of Time',
    japaneseLine: 'あらあら…おいでなさい、ザフキエル！',
    romaji: 'Ara ara… Oide nasai, Zafukieru!',
    vietnameseLine: 'Chà chà… Hãy hiện thân đi, Zafkiel!',
    voiceUrl: '/audio/voices/kurumi_zafkiel_time.mp3',
    voiceDurationMs: 8160,
    accentColor: '#dc2626',
    secondaryColor: '#fbbf24',
    sfxProfile: 'clock_gun',
    screenEffect: 'crimson_flash',
  },
  gojo_infinite_void: {
    emoteId: 'gojo_infinite_void',
    skinId: 'gojo',
    title: 'Muryōkūsho · Infinite Void',
    japaneseLine: '領域展開…無量空処。',
    romaji: 'Ryōiki Tenkai… Muryōkūsho.',
    vietnameseLine: 'Lãnh Địa Triển Khai… Vô Lượng Không Xứ.',
    voiceUrl: '/audio/voices/gojo_infinite_void.mp3',
    voiceDurationMs: 9100,
    accentColor: '#a855f7',
    secondaryColor: '#38bdf8',
    sfxProfile: 'void_purple',
    screenEffect: 'void_invert',
  },
  sjw_arise_shadow: {
    emoteId: 'sjw_arise_shadow',
    skinId: 'sung_jin_woo',
    title: 'Shadow Monarch: ARISE',
    japaneseLine: '起きろ。',
    romaji: 'Okiro.',
    vietnameseLine: 'ARISE! Đứng dậy.',
    voiceUrl: '/audio/voices/sjw_arise_shadow.mp3',
    voiceDurationMs: 890,
    accentColor: '#8b5cf6',
    secondaryColor: '#38bdf8',
    sfxProfile: 'shadow_arise',
    screenEffect: 'shadow_vignette',
  },
  piccolo_special_beam: {
    emoteId: 'piccolo_special_beam',
    skinId: 'piccolo',
    title: 'Makankōsappō',
    japaneseLine: 'いいか…魔貫光殺砲！',
    romaji: 'Ii ka… Makankōsappō!',
    vietnameseLine: 'Sẵn sàng chưa… Ma Quán Quang Sát Pháo!',
    voiceUrl: '/audio/voices/piccolo_special_beam.mp3',
    voiceDurationMs: 8400,
    accentColor: '#4ade80',
    secondaryColor: '#fbbf24',
    sfxProfile: 'beam_charge',
    screenEffect: 'gold_burst',
  },
  uchiha_susanoo: {
    emoteId: 'uchiha_susanoo',
    skinId: 'uchiha',
    title: 'Enton: Susanoo Kagutsuchi',
    japaneseLine: '炎遁・須佐能乎加具土命！',
    romaji: 'Enton: Susanoo Kagutsuchi!',
    vietnameseLine: 'Viêm Độn: Susanoo Gia Cụ Thổ Mệnh!',
    voiceUrl: '/audio/voices/uchiha_susanoo.mp3',
    voiceDurationMs: 3210,
    accentColor: '#ef4444',
    secondaryColor: '#f97316',
    sfxProfile: 'susanoo_flame',
    screenEffect: 'crimson_flash',
  },
  gohan_beast_cannon: {
    emoteId: 'gohan_beast_cannon',
    skinId: 'gohan',
    title: 'Beast Special Beam Cannon',
    japaneseLine: '魔貫光殺砲！！',
    romaji: 'Makankōsappō!!',
    vietnameseLine: 'Ma Quán Quang Sát Pháo!!',
    voiceUrl: '/audio/voices/gohan_beast_cannon.mp3',
    voiceDurationMs: 5200,
    accentColor: '#e2e8f0',
    secondaryColor: '#a855f7',
    sfxProfile: 'beast_lightning',
    screenEffect: 'electro_flash',
  },
  batman_dark_knight: {
    emoteId: 'batman_dark_knight',
    skinId: 'batman',
    title: 'Vengeance of Gotham',
    japaneseLine: 'I am vengeance! I am the night! I am Batman!',
    romaji: 'The Dark Knight — Kevin Conroy',
    vietnameseLine: 'Ta là báo thù! Ta là màn đêm! Ta là Batman!',
    voiceUrl: '/audio/voices/batman_dark_knight.mp3',
    voiceDurationMs: 7850,
    accentColor: '#38bdf8',
    secondaryColor: '#facc15',
    sfxProfile: 'bat_swarm',
    screenEffect: 'shadow_vignette',
  },
  aizen_kurohitsugi: {
    emoteId: 'aizen_kurohitsugi',
    skinId: 'aizen',
    title: 'Hadō #90: Kurohitsugi',
    japaneseLine: '破道の九十…黒棺。',
    romaji: 'Hadō no Kyūjū… Kurohitsugi.',
    vietnameseLine: 'Phá Đạo 90… Hắc Quan.',
    voiceUrl: '/audio/voices/aizen_kurohitsugi.mp3',
    voiceDurationMs: 8930,
    accentColor: '#fbbf24',
    secondaryColor: '#7e22ce',
    sfxProfile: 'coffin_shatter',
    screenEffect: 'void_invert',
  },
  megumin_explosion: {
    emoteId: 'megumin_explosion',
    skinId: 'megumin',
    title: 'Crimson EX-PLOSION!',
    japaneseLine: 'エクスプロージョン！！',
    romaji: 'Ekusupurōjon!!',
    vietnameseLine: 'EX-PLOSION!!',
    voiceUrl: '/audio/voices/megumin_explosion.mp3',
    voiceDurationMs: 3040,
    accentColor: '#f97316',
    secondaryColor: '#dc2626',
    sfxProfile: 'explosion',
    screenEffect: 'explosion_shake',
  },
  raiden_musou_slash: {
    emoteId: 'raiden_musou_slash',
    skinId: 'raiden_shogun',
    title: 'Musou no Hitotachi',
    japaneseLine: '稲光、すなわち永遠なり！',
    romaji: 'Inabikari, sunawachi eien nari!',
    vietnameseLine: 'Tia chớp, chính là vĩnh hằng!',
    voiceUrl: '/audio/voices/raiden_musou_slash.mp3',
    voiceDurationMs: 3200,
    accentColor: '#a855f7',
    secondaryColor: '#e879f9',
    sfxProfile: 'electro_slash',
    screenEffect: 'electro_flash',
  },
  saber_excalibur_oath: {
    emoteId: 'saber_excalibur_oath',
    skinId: 'saber_artoria',
    title: 'Excalibur: Sword of Victory',
    japaneseLine: 'エクス…カリバーー！！',
    romaji: 'Ekusu… KARIBĀ!!',
    vietnameseLine: 'EX… CALIBUR!!',
    voiceUrl: '/audio/voices/saber_excalibur_oath.mp3',
    voiceDurationMs: 6000,
    accentColor: '#fbbf24',
    secondaryColor: '#2563eb',
    sfxProfile: 'excalibur_beam',
    screenEffect: 'gold_burst',
  },
  makima_bang: {
    emoteId: 'makima_bang',
    skinId: 'makima',
    title: 'Control Devil: Obedience',
    japaneseLine: '口答えする犬はいらない。',
    romaji: 'Kuchigotae suru inu wa iranai.',
    vietnameseLine: 'Ta không cần một con chó biết cãi lời.',
    voiceUrl: '/audio/voices/makima_bang.mp3',
    voiceDurationMs: 1900,
    accentColor: '#ef4444',
    secondaryColor: '#fbbf24',
    sfxProfile: 'bang_shot',
    screenEffect: 'crimson_flash',
  },
  rimuru_predator_bounce: {
    emoteId: 'rimuru_predator_bounce',
    skinId: 'rimuru_tempest',
    title: 'Gluttony: Tempest Surge',
    japaneseLine: '食い尽くせ！グラトニー！',
    romaji: 'Kuraitsukuse! Guratonī!',
    vietnameseLine: 'Nuốt chửng tất cả đi! Gluttony!',
    voiceUrl: '/audio/voices/rimuru_predator_bounce.mp3',
    voiceDurationMs: 2900,
    accentColor: '#38bdf8',
    secondaryColor: '#fbbf24',
    sfxProfile: 'slime_vortex',
  },
  nezuko_bakketsu_bloom: {
    emoteId: 'nezuko_bakketsu_bloom',
    skinId: 'nezuko_kamado',
    title: 'Blood Demon Art: Exploding Blood',
    japaneseLine: '血鬼術…爆血！',
    romaji: 'Kekkijutsu… Bakketsu!',
    vietnameseLine: 'Huyết Quỷ Thuật… Bạo Huyết!',
    voiceUrl: '/audio/voices/nezuko_bakketsu_bloom.mp3',
    voiceDurationMs: 5550,
    accentColor: '#fb7185',
    secondaryColor: '#22c55e',
    sfxProfile: 'blood_flame',
    screenEffect: 'crimson_flash',
  },
  rem_oni_flail: {
    emoteId: 'rem_oni_flail',
    skinId: 'rem',
    title: 'Oni Maid: Al Huma',
    japaneseLine: 'レムがまだレムでいられるうちに…アル・ヒューマ！',
    romaji: 'Remu ga mada Remu de irareru uchi ni… Aru Hyūma!',
    vietnameseLine: 'Khi Rem vẫn còn là chính Rem… Al Huma!',
    voiceUrl: '/audio/voices/rem_oni_flail.mp3',
    voiceDurationMs: 4050,
    accentColor: '#60a5fa',
    secondaryColor: '#f8fafc',
    sfxProfile: 'oni_ice',
  },
  zero_two_darling_dance: {
    emoteId: 'zero_two_darling_dance',
    skinId: 'zero_two',
    title: 'Darling!',
    japaneseLine: 'ダーリン！',
    romaji: 'Dārin!',
    vietnameseLine: 'Darling!',
    voiceUrl: '/audio/voices/zero_two_darling_dance.mp3',
    voiceDurationMs: 1290,
    accentColor: '#f43f5e',
    secondaryColor: '#fda4af',
    sfxProfile: 'darling_petal',
  },
  miku_leek_idol: {
    emoteId: 'miku_leek_idol',
    skinId: 'hatsune_miku',
    title: 'Hatsune Miku: Stage 01',
    japaneseLine: 'ミクだよー！',
    romaji: 'Miku da yō~!',
    vietnameseLine: 'Miku đây nè~!',
    voiceUrl: '/audio/voices/miku_leek_idol.mp3',
    voiceDurationMs: 4820,
    accentColor: '#22d3ee',
    secondaryColor: '#ec4899',
    sfxProfile: 'idol_stage',
  },
  yor_thorn_dance: {
    emoteId: 'yor_thorn_dance',
    skinId: 'yor_forger',
    title: 'Thorn Princess Waltz',
    japaneseLine: '失礼。息の根、止めさせていただいてもよろしいでしょうか？',
    romaji: 'Shitsurei. Iki no ne, tomesasete itadaitemo yoroshii deshō ka?',
    vietnameseLine: 'Thất lễ. Tôi có thể lấy mạng ngài được không ạ?',
    voiceUrl: '/audio/voices/yor_thorn_dance.mp3',
    voiceDurationMs: 5200,
    accentColor: '#e11d48',
    secondaryColor: '#fbbf24',
    sfxProfile: 'thorn_slash',
    screenEffect: 'crimson_flash',
  },
  frieren_zoltraak: {
    emoteId: 'frieren_zoltraak',
    skinId: 'frieren',
    title: 'Zoltraak: Thousand-Year Mage',
    japaneseLine: 'ゾルトラーク。',
    romaji: 'Zorutorāku.',
    vietnameseLine: 'Zoltraak.',
    voiceUrl: '/audio/voices/frieren_zoltraak.mp3',
    voiceDurationMs: 4800,
    accentColor: '#67e8f9',
    secondaryColor: '#fbbf24',
    sfxProfile: 'zoltraak_beam',
  },
  asuna_starburst_flash: {
    emoteId: 'asuna_starburst_flash',
    skinId: 'asuna_yuuki',
    title: 'Flash: Mother’s Rosario',
    japaneseLine: '今の私にできること…はぁぁっ！マザーズ・ロザリオ！',
    romaji: 'Ima no watashi ni dekiru koto… Haaa! Mazāzu Rozario!',
    vietnameseLine: 'Điều mà tôi có thể làm lúc này… Haa! Mother’s Rosario!',
    voiceUrl: '/audio/voices/asuna_starburst_flash.mp3',
    voiceDurationMs: 4200,
    accentColor: '#f87171',
    secondaryColor: '#f8fafc',
    sfxProfile: 'rapier_flash',
  },
  hu_tao_spirit_march: {
    emoteId: 'hu_tao_spirit_march',
    skinId: 'hu_tao',
    title: 'Wangsheng Spirit March',
    japaneseLine: 'いってらっしゃーい！',
    romaji: 'Itterasshai!',
    vietnameseLine: 'Thượng lộ bình an nhé!',
    voiceUrl: '/audio/voices/hu_tao_spirit_march.mp3',
    voiceDurationMs: 2070,
    accentColor: '#fb923c',
    secondaryColor: '#ef4444',
    sfxProfile: 'spirit_butterfly',
  },
  astolfo_bunny_hop: {
    emoteId: 'astolfo_bunny_hop',
    skinId: 'astolfo',
    title: 'Yahoo! Paladin Bunny',
    japaneseLine: 'ヤッホー！',
    romaji: 'Yahhō!',
    vietnameseLine: 'Yahoo!',
    voiceUrl: '/audio/voices/astolfo_bunny_hop.mp3',
    voiceDurationMs: 1270,
    accentColor: '#f472b6',
    secondaryColor: '#fde047',
    sfxProfile: 'paladin_star',
  },
  siesta_detective_musket: {
    emoteId: 'siesta_detective_musket',
    skinId: 'siesta',
    title: 'Thám Tử Lừng Danh · Siesta',
    japaneseLine: '私は名探偵、シエスタ。真実は、私が撃ち抜きます。',
    romaji: 'Watashi wa meitantei, Shiesuta. Shinjitsu wa, watashi ga uchinukimasu.',
    vietnameseLine: 'Tôi là thám tử lừng danh — Siesta. Chân lý sẽ do chính tay tôi bắn xuyên.',
    voiceUrl: '/audio/voices/siesta_detective_musket.mp3',
    voiceDurationMs: 4200,
    accentColor: '#38bdf8',
    secondaryColor: '#e2e8f0',
    sfxProfile: 'bang_shot',
  },
};
