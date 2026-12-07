import type { UiLanguage } from '../stores/uiPreferences';

export interface UiStrings {
  gameTitle: string;
  gameTagline: string;
  createRoom: string;
  publicRooms: string;
  joinByCode: string;
  characterStudio: string;
  codex: string;
  settings: string;
  replayIntro: string;
  onlineLink: string;
  copied: string;
  connected: string;
  connecting: string;
  unnamed: string;
  // Waiting room
  members: string;
  roles: string;
  roomRules: string;
  startMatch: string;
  leaveRoom: string;
  publicMode: string;
  privateMode: string;
  copyCode: string;
  copyInvite: string;
  addBot: string;
  done: string;
  // HUD
  pause: string;
  resume: string;
  leaveMatch: string;
  confirmLeave: string;
  stay: string;
  players: string;
  chat: string;
  intel: string;
  aura: string;
  eliminated: string;
  alive: string;
  // Settings
  tabAudio: string;
  tabDisplay: string;
  tabControls: string;
  masterVol: string;
  bgmVol: string;
  sfxVol: string;
  voiceVol: string;
  micGain: string;
  testSfx: string;
  animeVoice: string;
  themeLabel: string;
  themeSystem: string;
  themeLight: string;
  themeDark: string;
  uiScaleLabel: string;
  liteMode: string;
  languageLabel: string;
  // Codex
  events: string;
  rules: string;
  // Hotkeys
  hkPause: string;
  hkChat: string;
  hkPlayers: string;
  hkIntel: string;
  hkAura: string;
  hkMic: string;
  hkLeftRail: string;
  hkRightRail: string;
}

const VI_STRINGS: UiStrings = {
  gameTitle: 'MA SÓI 3D',
  gameTagline: '5–20 người · 25 vai · 9 sự kiện · Voice 3D',
  createRoom: 'Tạo phòng',
  publicRooms: 'Phòng công khai',
  joinByCode: 'Vào bằng mã',
  characterStudio: 'Tủ nhân vật',
  codex: 'Cẩm nang',
  settings: 'Cài đặt',
  replayIntro: 'Xem Intro',
  onlineLink: 'Link Online',
  copied: 'Đã chép',
  connected: 'Trực tuyến',
  connecting: 'Đang nối',
  unnamed: 'Chưa đặt tên',
  members: 'Thành viên',
  roles: 'Vai trò',
  roomRules: 'Luật phòng',
  startMatch: 'Bắt đầu',
  leaveRoom: 'Rời phòng',
  publicMode: 'Công khai',
  privateMode: 'Riêng tư',
  copyCode: 'Chép mã',
  copyInvite: 'Link mời',
  addBot: 'Thêm Bot',
  done: 'Xong',
  pause: 'Tạm dừng',
  resume: 'Tiếp tục',
  leaveMatch: 'Rời trận',
  confirmLeave: 'Xác nhận rời',
  stay: 'Ở lại',
  players: 'Người chơi',
  chat: 'Chat',
  intel: 'Tình báo',
  aura: 'Aura',
  eliminated: 'ĐÃ LOẠI',
  alive: 'Còn sống',
  tabAudio: 'Âm thanh',
  tabDisplay: 'Hiển thị',
  tabControls: 'Điều khiển',
  masterVol: 'Âm lượng tổng',
  bgmVol: 'Nhạc nền',
  sfxVol: 'Hiệu ứng SFX',
  voiceVol: 'Âm lượng thoại',
  micGain: 'Độ nhạy Mic',
  testSfx: 'Thử âm',
  animeVoice: 'Thoại Anime',
  themeLabel: 'Giao diện',
  themeSystem: 'Hệ thống',
  themeLight: 'Sáng',
  themeDark: 'Tối',
  uiScaleLabel: 'Tỷ lệ UI',
  liteMode: 'Chế độ nhẹ',
  languageLabel: 'Ngôn ngữ',
  events: 'Sự kiện',
  rules: 'Luật chơi',
  hkPause: 'Tạm dừng / Đóng',
  hkChat: 'Mở Chat',
  hkPlayers: 'Người chơi',
  hkIntel: 'Vai trò & Tình báo',
  hkAura: 'Aura & Emote',
  hkMic: 'Bật / Tắt Mic',
  hkLeftRail: 'Thu gọn trái',
  hkRightRail: 'Thu gọn phải',
};

const EN_STRINGS: UiStrings = {
  gameTitle: 'WEREWOLF 3D',
  gameTagline: '5–20 players · 25 roles · 9 events · 3D Voice',
  createRoom: 'Create Room',
  publicRooms: 'Public Rooms',
  joinByCode: 'Join Code',
  characterStudio: 'Wardrobe',
  codex: 'Codex',
  settings: 'Settings',
  replayIntro: 'Intro',
  onlineLink: 'Online Link',
  copied: 'Copied',
  connected: 'Online',
  connecting: 'Connecting',
  unnamed: 'Unnamed',
  members: 'Members',
  roles: 'Roles',
  roomRules: 'Room Rules',
  startMatch: 'Start Match',
  leaveRoom: 'Leave Room',
  publicMode: 'Public',
  privateMode: 'Private',
  copyCode: 'Copy Code',
  copyInvite: 'Invite Link',
  addBot: 'Add Bot',
  done: 'Done',
  pause: 'Pause',
  resume: 'Resume',
  leaveMatch: 'Leave Match',
  confirmLeave: 'Confirm Leave',
  stay: 'Stay',
  players: 'Players',
  chat: 'Chat',
  intel: 'Intel',
  aura: 'Aura',
  eliminated: 'ELIMINATED',
  alive: 'Alive',
  tabAudio: 'Audio',
  tabDisplay: 'Display',
  tabControls: 'Controls',
  masterVol: 'Master Volume',
  bgmVol: 'Music (BGM)',
  sfxVol: 'Effects (SFX)',
  voiceVol: 'Voice Volume',
  micGain: 'Mic Gain',
  testSfx: 'Test SFX',
  animeVoice: 'Anime Voices',
  themeLabel: 'Theme',
  themeSystem: 'System',
  themeLight: 'Light',
  themeDark: 'Dark',
  uiScaleLabel: 'UI Scale',
  liteMode: 'Lite Mode',
  languageLabel: 'Language',
  events: 'Events',
  rules: 'Rules',
  hkPause: 'Pause / Close',
  hkChat: 'Open Chat',
  hkPlayers: 'Players',
  hkIntel: 'Role & Intel',
  hkAura: 'Aura & Emote',
  hkMic: 'Toggle Mic',
  hkLeftRail: 'Toggle Left Rail',
  hkRightRail: 'Toggle Right Rail',
};

export function getUiStrings(lang: UiLanguage): UiStrings {
  return lang === 'en' ? EN_STRINGS : VI_STRINGS;
}
