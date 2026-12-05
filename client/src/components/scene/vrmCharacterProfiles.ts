import type { CharacterFormIndex, CharacterSkinId } from '../../types/game';

export interface RecolorTriplet {
  dark: string;
  mid: string;
  light: string;
  tipColor?: string;
}

export interface EyeRecolor {
  color: string;
  rightColor?: string;
  clockRight?: boolean;
}

export type VrmBoneName =
  | 'head'
  | 'chest'
  | 'leftLowerArm'
  | 'rightLowerArm'
  | 'leftHand'
  | 'rightHand';

export interface VrmPropMount {
  url: string;
  bone: VrmBoneName;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number | [number, number, number];
  /** True when the GLB contains skeletal wind/float animation clips (AN_Cape_Flow / AN_Cape_Storm). */
  animated?: boolean;
  /** Optional dynamic hex tint applied to cloth materials (used for Default Villager custom cape). */
  tintColor?: string;
}

export interface VrmCharacterProfile {
  skipRecolor?: boolean;
  /** Hides Hair* meshes cleanly under full head coverings (Piccolo turban, Batman cowl). */
  hideHair?: boolean;
  hair?: RecolorTriplet;
  eye?: EyeRecolor;
  skin?: RecolorTriplet;
  tops?: RecolorTriplet;
  bottoms?: RecolorTriplet;
  shoes?: RecolorTriplet;
  props: VrmPropMount[];
}

function makeTriplet(mid: string, dark: string, light: string, tipColor?: string): RecolorTriplet {
  return tipColor ? { dark, mid, light, tipColor } : { dark, mid, light };
}

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function toHexByte(n: number): string {
  return clampByte(n).toString(16).padStart(2, '0');
}

function parseHexRgb(hex: string): [number, number, number] {
  const cleaned = hex.replace('#', '').trim();
  const full =
    cleaned.length === 3
      ? cleaned
          .split('')
          .map((c) => c + c)
          .join('')
      : cleaned;
  if (full.length !== 6) return [128, 128, 128];
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) {
    return [128, 128, 128];
  }
  return [r, g, b];
}

function deriveDynamicTriplet(
  midHex: string,
  darkScale = 0.52,
  lightLift = 0.34
): RecolorTriplet {
  const [r, g, b] = parseHexRgb(midHex);
  const dark = `#${toHexByte(r * darkScale)}${toHexByte(g * darkScale)}${toHexByte(b * darkScale)}`;
  const light = `#${toHexByte(r + (255 - r) * lightLift)}${toHexByte(g + (255 - g) * lightLift)}${toHexByte(b + (255 - b) * lightLift)}`;
  return { dark, mid: midHex, light };
}

const STATIC_PROFILES: Record<string, VrmCharacterProfile> = {
  // Hatsune Miku: keep 100% authentic untouched hatsune_miku.vrm (optimized to 3.0 MB)
  hatsune_miku: {
    skipRecolor: true,
    props: [],
  },

  // Kurumi Tokisaki Form 0 (Tinh Linh — Astral Dress, long twintails, Zafkiel clock, dual flintlocks, flowing Astral bustle cape)
  kurumi_tokisaki_0: {
    hair: makeTriplet('#1c1522', '#0b080f', '#3b2d47'),
    eye: { color: '#dc2626', rightColor: '#fbbf24', clockRight: true },
    tops: makeTriplet('#b91c1c', '#180c12', '#f97316'),
    bottoms: makeTriplet('#dc2626', '#1c0b12', '#fb923c'),
    shoes: makeTriplet('#1f1218', '#0d070a', '#451a2b'),
    props: [
      { url: '/models/props/kurumi_f0_head.glb', bone: 'head' },
      { url: '/models/props/kurumi_f0_halo.glb', bone: 'chest' },
      { url: '/models/props/kurumi_f0_cape.glb', bone: 'chest', animated: true },
      { url: '/models/props/kurumi_f0_gun.glb', bone: 'rightHand' },
      { url: '/models/props/kurumi_f0_gun.glb', bone: 'leftHand' },
    ],
  },

  // Kurumi Tokisaki Form 1 (Thường Phục Gothic Maid — white medical eyepatch, hair/chest roses, strictly NO Pocky)
  kurumi_tokisaki_1: {
    hair: makeTriplet('#1c1522', '#0b080f', '#3b2d47'),
    eye: { color: '#dc2626' },
    tops: makeTriplet('#271724', '#120a11', '#5e2d4f'),
    bottoms: makeTriplet('#1f121c', '#0e070c', '#4c1d3d'),
    shoes: makeTriplet('#1c1016', '#0a0508', '#3f1d2e'),
    props: [
      { url: '/models/props/kurumi_f1_head.glb', bone: 'head' },
      { url: '/models/props/kurumi_f1_chest.glb', bone: 'chest' },
    ],
  },

  // Rimuru Tempest Form 1 (Human + Penguin Onesie + floating mini Slime buddy)
  rimuru_tempest_1: {
    hair: makeTriplet('#7dd3fc', '#38bdf8', '#e0f2fe'),
    eye: { color: '#facc15' },
    tops: makeTriplet('#1d4ed8', '#0f172a', '#60a5fa'),
    bottoms: makeTriplet('#1e3a8a', '#0f172a', '#3b82f6'),
    shoes: makeTriplet('#1e293b', '#0f172a', '#475569'),
    props: [
      { url: '/models/props/rimuru_f1_head.glb', bone: 'head' },
      { url: '/models/props/rimuru_f1_buddy.glb', bone: 'chest', animated: true },
    ],
  },

  // Astolfo (Saber — pink hair with white streak, dark-green bunny ears, maid-paladin dress, gauntlets, sword & flowing capelet)
  astolfo: {
    hair: makeTriplet('#f472b6', '#be185d', '#fbcfe8'),
    eye: { color: '#a855f7' },
    tops: makeTriplet('#2e2568', '#141038', '#5247a8'),
    bottoms: makeTriplet('#f8fafc', '#cbd5e1', '#ffffff'),
    shoes: makeTriplet('#1e1b4b', '#0f0d24', '#facc15'),
    props: [
      { url: '/models/props/astolfo_head.glb', bone: 'head' },
      { url: '/models/props/astolfo_cape.glb', bone: 'chest', animated: true },
      { url: '/models/props/astolfo_gauntlet.glb', bone: 'leftLowerArm' },
      { url: '/models/props/astolfo_gauntlet_r.glb', bone: 'rightLowerArm' },
      { url: '/models/props/astolfo_sword.glb', bone: 'rightHand' },
    ],
  },

  // Nezuko Kamado Form 0 (Female — long black hair with orange tips, bamboo muzzle, pink kimono, flowing dark haori cloak)
  nezuko_kamado_0: {
    hair: makeTriplet('#1a141b', '#0b080d', '#332635', '#f97316'),
    eye: { color: '#f472b6' },
    tops: makeTriplet('#f472b6', '#9d174d', '#fbcfe8'),
    bottoms: makeTriplet('#be123c', '#1c1917', '#fda4af'),
    shoes: makeTriplet('#44403c', '#1c1917', '#f472b6'),
    props: [
      { url: '/models/props/nezuko_f0_head.glb', bone: 'head' },
      { url: '/models/props/nezuko_cape.glb', bone: 'chest', animated: true },
    ],
  },

  // Nezuko Kamado Form 1 (Female — Awakened Demon Horn + flowing haori cloak)
  nezuko_kamado_1: {
    hair: makeTriplet('#1a141b', '#0b080d', '#332635', '#f97316'),
    eye: { color: '#fb7185' },
    tops: makeTriplet('#f472b6', '#9d174d', '#fbcfe8'),
    bottoms: makeTriplet('#be123c', '#1c1917', '#fda4af'),
    shoes: makeTriplet('#44403c', '#1c1917', '#f472b6'),
    props: [
      { url: '/models/props/nezuko_f1_head.glb', bone: 'head' },
      { url: '/models/props/nezuko_cape.glb', bone: 'chest', animated: true },
    ],
  },

  // Rem (Sky-blue bob hair, Roswaal maid apron uniform, maid headband, Morning Star flail)
  rem: {
    hair: makeTriplet('#60a5fa', '#2563eb', '#bfdbfe'),
    eye: { color: '#3b82f6' },
    tops: makeTriplet('#231e38', '#0f0d1a', '#524b75'),
    bottoms: makeTriplet('#231e38', '#0f0d1a', '#524b75'),
    shoes: makeTriplet('#18181b', '#09090b', '#3f3f46'),
    props: [
      { url: '/models/props/rem_head.glb', bone: 'head' },
      { url: '/models/props/rem_flail.glb', bone: 'rightHand' },
    ],
  },

  // Zero Two (Long straight pastel-pink hair, teal eyes, crimson Franxx suit, white headband & Klaxosaur horns)
  zero_two: {
    hair: makeTriplet('#f9a8d4', '#db2777', '#fce7f3'),
    eye: { color: '#14b8a6' },
    tops: makeTriplet('#dc2626', '#7f1d1d', '#f8fafc'),
    bottoms: makeTriplet('#b91c1c', '#7f1d1d', '#f87171'),
    shoes: makeTriplet('#f8fafc', '#cbd5e1', '#dc2626'),
    props: [{ url: '/models/props/zero_two_head.glb', bone: 'head' }],
  },

  // Megumin (Short dark brown bob, crimson eyes, Arch-Wizard hat, flowing Crimson Demon cape & Explosion staff)
  megumin: {
    hair: makeTriplet('#451a03', '#1c0a00', '#78350f'),
    eye: { color: '#ef4444' },
    tops: makeTriplet('#b91c1c', '#450a0a', '#facc15'),
    bottoms: makeTriplet('#991b1b', '#450a0a', '#dc2626'),
    shoes: makeTriplet('#451a03', '#1c0a00', '#92400e'),
    props: [
      { url: '/models/props/megumin_head.glb', bone: 'head' },
      { url: '/models/props/megumin_cape.glb', bone: 'chest', animated: true },
      { url: '/models/props/megumin_staff.glb', bone: 'rightHand', rotation: [-0.14, 0, -1.16] },
    ],
  },

  // Saber Artoria (Golden blonde hair, emerald eyes, royal blue knight dress, silver breastplate & flowing King's cape, Excalibur)
  saber_artoria: {
    hair: makeTriplet('#facc15', '#a16207', '#fef08a'),
    eye: { color: '#10b981' },
    tops: makeTriplet('#1d4ed8', '#172554', '#3b82f6'),
    bottoms: makeTriplet('#1d4ed8', '#172554', '#93c5fd'),
    shoes: makeTriplet('#94a3b8', '#475569', '#f8fafc'),
    props: [
      { url: '/models/props/saber_head.glb', bone: 'head' },
      { url: '/models/props/saber_cape.glb', bone: 'chest', animated: true },
      { url: '/models/props/saber_excalibur.glb', bone: 'rightHand', rotation: [-Math.PI / 2, 0, 0] },
    ],
  },

  // Makima (Coral-ginger hair, golden ringed eyes, crisp white Public Safety shirt, black tie & flowing draped black coat)
  makima: {
    hair: makeTriplet('#ea580c', '#9a3412', '#fdba74'),
    eye: { color: '#facc15' },
    tops: makeTriplet('#f8fafc', '#cbd5e1', '#ffffff'),
    bottoms: makeTriplet('#27272a', '#18181b', '#52525b'),
    shoes: makeTriplet('#27272a', '#18181b', '#52525b'),
    props: [{ url: '/models/props/makima_chest.glb', bone: 'chest', animated: true }],
  },

  // Raiden Shogun (Long deep electro-violet hair & Inazuma robe, golden fan hairpin, rotating Chakra Desiderata ring, Musou katana)
  raiden_shogun: {
    hair: makeTriplet('#6d28d9', '#2e1065', '#c4b5fd'),
    eye: { color: '#a855f7' },
    tops: makeTriplet('#5b21b6', '#1e1b4b', '#f472b6'),
    bottoms: makeTriplet('#4c1d95', '#1e1b4b', '#c084fc'),
    shoes: makeTriplet('#2e1065', '#0f0720', '#a855f7'),
    props: [
      { url: '/models/props/raiden_head.glb', bone: 'head' },
      { url: '/models/props/raiden_ring.glb', bone: 'chest', animated: true },
      { url: '/models/props/raiden_katana.glb', bone: 'rightHand', rotation: [-Math.PI / 2, 0, 0] },
    ],
  },

  // Yor Forger (Sleek raven-black hair, ruby eyes, black Thorn Princess gothic evening dress, golden headband & dual stilettos)
  yor_forger: {
    hair: makeTriplet('#27272f', '#14141a', '#52525e'),
    eye: { color: '#ef4444' },
    tops: makeTriplet('#482635', '#1d1018', '#dc2626'),
    bottoms: makeTriplet('#482635', '#1d1018', '#dc2626'),
    shoes: makeTriplet('#27272a', '#141417', '#52525b'),
    props: [
      { url: '/models/props/yor_head.glb', bone: 'head' },
      { url: '/models/props/yor_stiletto.glb', bone: 'leftHand', rotation: [-Math.PI / 2, 0, 0] },
      { url: '/models/props/yor_stiletto.glb', bone: 'rightHand', rotation: [-Math.PI / 2, 0, 0] },
    ],
  },

  // Frieren (Silver-white twintails, emerald eyes, white & gold mage gown, elf ears, flowing mage mantle & striped scarf, archmage staff)
  frieren: {
    hair: makeTriplet('#e2e8f0', '#94a3b8', '#ffffff'),
    eye: { color: '#10b981' },
    tops: makeTriplet('#f8fafc', '#cbd5e1', '#facc15'),
    bottoms: makeTriplet('#f8fafc', '#cbd5e1', '#ffffff'),
    shoes: makeTriplet('#78350f', '#451a03', '#b45309'),
    props: [
      { url: '/models/props/frieren_head.glb', bone: 'head' },
      { url: '/models/props/frieren_cape.glb', bone: 'chest', animated: true },
      { url: '/models/props/frieren_staff.glb', bone: 'rightHand', rotation: [-0.14, 0, -1.16] },
    ],
  },

  // Asuna Yuuki (Female — long chestnut-amber hair, white & crimson KoB tunic, flowing white-red battle cape, Lambent Light rapier)
  asuna_yuuki: {
    hair: makeTriplet('#d97706', '#78350f', '#fcd34d'),
    eye: { color: '#b45309' },
    tops: makeTriplet('#f8fafc', '#dc2626', '#ffffff'),
    bottoms: makeTriplet('#dc2626', '#7f1d1d', '#f8fafc'),
    shoes: makeTriplet('#dc2626', '#7f1d1d', '#f8fafc'),
    props: [
      { url: '/models/props/asuna_cape.glb', bone: 'chest', animated: true },
      { url: '/models/props/asuna_rapier.glb', bone: 'rightHand', rotation: [-Math.PI / 2, 0, 0] },
    ],
  },

  // Hu Tao (Long walnut hair, crimson plum eyes, dark Wangsheng coat, director hat, Staff of Homa & floating Boo Tao ghost)
  hu_tao: {
    hair: makeTriplet('#451a03', '#1c0a00', '#92400e'),
    eye: { color: '#ef4444' },
    tops: makeTriplet('#271c19', '#0f0a09', '#dc2626'),
    bottoms: makeTriplet('#271c19', '#0f0a09', '#991b1b'),
    shoes: makeTriplet('#1c1917', '#0c0a09', '#dc2626'),
    props: [
      { url: '/models/props/hutao_head.glb', bone: 'head' },
      { url: '/models/props/hutao_ghost.glb', bone: 'chest', animated: true },
      { url: '/models/props/hutao_homa.glb', bone: 'rightHand', rotation: [-0.14, 0, -1.16] },
    ],
  },

  // === MALE AURA-FARMING ROSTER ===

  // Piccolo (Male — Namekian emerald skin, hair hidden under white turban, purple gi, pauldrons & flowing animated white cape)
  piccolo: {
    hideHair: true,
    hair: makeTriplet('#4ade80', '#166534', '#86efac'),
    skin: makeTriplet('#4ade80', '#166534', '#86efac'),
    eye: { color: '#18181b' },
    tops: makeTriplet('#6b21a8', '#3b0764', '#a855f7'),
    bottoms: makeTriplet('#6b21a8', '#3b0764', '#9333ea'),
    shoes: makeTriplet('#92400e', '#451a03', '#d97706'),
    props: [
      { url: '/models/props/piccolo_head.glb', bone: 'head' },
      { url: '/models/props/piccolo_armor.glb', bone: 'chest', animated: true },
    ],
  },

  // Uchiha (Male — raven black hair, Sharingan crimson eyes, headband, flowing double-layer obsidian/crimson shinobi cape, katana)
  uchiha: {
    hair: makeTriplet('#272b3a', '#11131d', '#52586e'),
    eye: { color: '#dc2626' },
    tops: makeTriplet('#2d3748', '#141a26', '#64748b'),
    bottoms: makeTriplet('#242b38', '#111622', '#475569'),
    shoes: makeTriplet('#27272a', '#141418', '#52525b'),
    props: [
      { url: '/models/props/uchiha_head.glb', bone: 'head' },
      { url: '/models/props/uchiha_cape.glb', bone: 'chest', animated: true },
      { url: '/models/props/uchiha_katana.glb', bone: 'rightHand' },
    ],
  },

  // Sung Jin-Woo (Male — jet black hair, azure-violet eyes, dark Monarch coat, flowing Shadow Monarch cloak, twin glowing daggers)
  sung_jin_woo: {
    hair: makeTriplet('#242938', '#10131e', '#4b5563'),
    eye: { color: '#38bdf8' },
    tops: makeTriplet('#2d3a5e', '#141a2e', '#6366f1'),
    bottoms: makeTriplet('#27314a', '#121829', '#4b5a82'),
    shoes: makeTriplet('#1e293b', '#0f172a', '#475569'),
    props: [
      { url: '/models/props/sjw_cape.glb', bone: 'chest', animated: true },
      { url: '/models/props/sjw_dagger_l.glb', bone: 'leftHand' },
      { url: '/models/props/sjw_dagger_r.glb', bone: 'rightHand' },
    ],
  },

  // Gohan Beast (Male — towering silver-white Beast hair crest, crimson eyes, purple gi, flowing animated white weighted cape)
  gohan: {
    hair: makeTriplet('#f1f5f9', '#cbd5e1', '#ffffff'),
    eye: { color: '#ef4444' },
    tops: makeTriplet('#6b21a8', '#3b0764', '#a855f7'),
    bottoms: makeTriplet('#7e22ce', '#3b0764', '#c084fc'),
    shoes: makeTriplet('#273347', '#141c2b', '#f8fafc'),
    props: [
      { url: '/models/props/gohan_head.glb', bone: 'head' },
      { url: '/models/props/gohan_cape.glb', bone: 'chest', animated: true },
    ],
  },

  // Batman (Male — hair hidden under Bat-Cowl, Bat-Emblem, gold utility belt, wide scalloped flowing animated Bat-Cape, Batarang)
  batman: {
    hideHair: true,
    hair: makeTriplet('#1f2937', '#0f172a', '#374151'),
    eye: { color: '#f8fafc' },
    tops: makeTriplet('#475569', '#1e293b', '#94a3b8'),
    bottoms: makeTriplet('#334155', '#1e293b', '#64748b'),
    shoes: makeTriplet('#1e293b', '#0f172a', '#334155'),
    props: [
      { url: '/models/props/batman_head.glb', bone: 'head' },
      { url: '/models/props/batman_chest.glb', bone: 'chest', animated: true },
      { url: '/models/props/batman_batarang.glb', bone: 'rightHand' },
    ],
  },

  // Gojo Satoru (Male — snow-white spiky hair, Six Eyes cyan, dark high-collar Jujutsu Tech uniform, black blindfold)
  gojo: {
    hair: makeTriplet('#f8fafc', '#cbd5e1', '#ffffff'),
    eye: { color: '#38bdf8' },
    tops: makeTriplet('#242c3d', '#111622', '#475569'),
    bottoms: makeTriplet('#242c3d', '#111622', '#475569'),
    shoes: makeTriplet('#1e2430', '#0f1219', '#3f4756'),
    props: [{ url: '/models/props/gojo_head.glb', bone: 'head' }],
  },

  // Jotaro Kujo (Male — jet-black hair, teal eyes, dark navy high-collar Stardust long coat, peaked cap, gold collar chain & flowing coat)
  jotaro: {
    hair: makeTriplet('#242936', '#10131c', '#4b5563'),
    eye: { color: '#14b8a6' },
    tops: makeTriplet('#2b4485', '#142047', '#6082d6'),
    bottoms: makeTriplet('#273d78', '#141f42', '#5273c4'),
    shoes: makeTriplet('#1e293b', '#0f172a', '#475569'),
    props: [
      { url: '/models/props/jotaro_head.glb', bone: 'head' },
      { url: '/models/props/jotaro_chain.glb', bone: 'chest', animated: true },
    ],
  },

  // Sosuke Aizen (Male — brown hair, white Captain haori, Hogyoku chest gem, flowing animated white Captain cape, Kyoka Suigetsu)
  aizen: {
    hair: makeTriplet('#573726', '#2b180e', '#8c5a3c'),
    eye: { color: '#78350f' },
    tops: makeTriplet('#f8fafc', '#cbd5e1', '#ffffff'),
    bottoms: makeTriplet('#18181b', '#09090b', '#3f3f46'),
    shoes: makeTriplet('#f8fafc', '#cbd5e1', '#ffffff'),
    props: [
      { url: '/models/props/aizen_chest.glb', bone: 'chest', animated: true },
      { url: '/models/props/aizen_katana.glb', bone: 'rightHand' },
    ],
  },
};

export function getVrmCharacterProfile(
  skin: CharacterSkinId | undefined,
  form: CharacterFormIndex = 0,
  dynamicShirtColor = '#2563eb',
  dynamicSkinColor = '#f5cba7'
): VrmCharacterProfile {
  const resolvedSkin: CharacterSkinId = skin || 'none';

  if (resolvedSkin === 'none') {
    return {
      hair: makeTriplet('#3f2c22', '#1c120d', '#6b4d3c'),
      skin: deriveDynamicTriplet(dynamicSkinColor, 0.56, 0.28),
      tops: deriveDynamicTriplet(dynamicShirtColor, 0.45, 0.36),
      props: [],
    };
  }

  const dualKey = `${resolvedSkin}_${form}`;
  if (STATIC_PROFILES[dualKey]) {
    return STATIC_PROFILES[dualKey];
  }

  if (STATIC_PROFILES[resolvedSkin]) {
    return STATIC_PROFILES[resolvedSkin];
  }

  return { props: [] };
}
