import type {
  AuraEmoteId,
  AuraPoseId,
  CharacterFormIndex,
  CharacterSkinId,
} from '../../types/game';
import { getRigCategory } from './threeRig/faceAndOutfitPainter';

export const BLENDER_ANIME_CLIP_NAMES = [
  'AN_Idle',
  'AN_Talk',
  'AN_Walk',
  'AN_Eliminated',
  'AN_Pose_Crossed',
  'AN_Pose_Heroic',
  'AN_Pose_Perch',
  'AN_Pose_Brood',
  'AN_Pose_Hover',
  'AN_Emote_SwagWalk',
  'AN_Emote_PiccoloFlex',
  'AN_Emote_HeartburnFloat',
  'AN_Emote_MonarchDomain',
  'AN_Emote_TsundereStomp',
  'AN_Emote_BunnyHop',
  'AN_Emote_SpinDance',
  'AN_Emote_SwordSlash',
  'AN_Emote_CastSpell',
  'AN_Emote_PowerBurst',
  'AN_Emote_IdolWave',
  'AN_Emote_Transform',
  'AN_Emote_StandPoint',
  'AN_Emote_DomainSeal',
  'AN_Emote_AriseCommand',
  'AN_Emote_AraAraClock',
  'AN_Emote_ExplosionChant',
  'AN_Emote_UltimateSlash',
  'AN_Emote_Excalibur',
] as const;

export type BlenderAnimeClipName = (typeof BLENDER_ANIME_CLIP_NAMES)[number];

/**
 * Fallback map from v2 `AN_*` clip names to v1 legacy clip names so older GLBs
 * still animate cleanly if any are loaded.
 */
export const LEGACY_CLIP_FALLBACKS: Record<BlenderAnimeClipName, string> = {
  AN_Idle: 'Idle',
  AN_Talk: 'Talk',
  AN_Walk: 'Walk',
  AN_Eliminated: 'Eliminated',
  AN_Pose_Crossed: 'Pose_Crossed',
  AN_Pose_Heroic: 'Pose_Heroic',
  AN_Pose_Perch: 'Pose_Brood',
  AN_Pose_Brood: 'Pose_Brood',
  AN_Pose_Hover: 'Pose_Hover',
  AN_Emote_SwagWalk: 'Emote_Dance',
  AN_Emote_PiccoloFlex: 'Emote_Power',
  AN_Emote_HeartburnFloat: 'Emote_Power',
  AN_Emote_MonarchDomain: 'Emote_Power',
  AN_Emote_TsundereStomp: 'Emote_BunnyHop',
  AN_Emote_BunnyHop: 'Emote_BunnyHop',
  AN_Emote_SpinDance: 'Emote_Spin',
  AN_Emote_SwordSlash: 'Emote_Power',
  AN_Emote_CastSpell: 'Emote_Power',
  AN_Emote_PowerBurst: 'Emote_Power',
  AN_Emote_IdolWave: 'Emote_Dance',
  AN_Emote_Transform: 'Emote_Power',
  AN_Emote_StandPoint: 'AN_Emote_PowerBurst',
  AN_Emote_DomainSeal: 'AN_Emote_CastSpell',
  AN_Emote_AriseCommand: 'AN_Pose_Heroic',
  AN_Emote_AraAraClock: 'AN_Emote_SpinDance',
  AN_Emote_ExplosionChant: 'AN_Emote_CastSpell',
  AN_Emote_UltimateSlash: 'AN_Emote_SwordSlash',
  AN_Emote_Excalibur: 'AN_Emote_UltimateSlash',
};

/**
 * Maps all 24 CharacterSkinId + CharacterFormIndex combinations to their
 * Blender-generated anime GLB paths under /models/anime/.
 *
 * Returns null for Rimuru Form 0 (Slime), which stays on ProceduralCharacter3D.
 */
export function getBlenderAnimeModelPath(
  skin: CharacterSkinId | undefined,
  form: CharacterFormIndex = 0
): string | null {
  const resolvedSkin: CharacterSkinId = skin || 'none';

  switch (resolvedSkin) {
    case 'none':
      return '/models/anime/villager_default.glb';
    case 'kurumi_tokisaki':
      return form === 1
        ? '/models/anime/kurumi_tokisaki_1.glb'
        : '/models/anime/kurumi_tokisaki_0.glb';
    case 'rimuru_tempest':
      return form === 1 ? '/models/anime/rimuru_tempest_1.glb' : null;
    case 'nezuko_kamado':
      return form === 1
        ? '/models/anime/nezuko_kamado_1.glb'
        : '/models/anime/nezuko_kamado_0.glb';
    default:
      return `/models/anime/${resolvedSkin}.glb`;
  }
}

/**
 * Returns true when a character skin/form uses a bespoke standalone Blender 5.3 GLB
 * as its primary renderer instead of the shared VRM pool.
 *
 * Returns true for all 25 standalone Full-Anime Blender GLBs, and false ONLY for:
 * - hatsune_miku (stays on verified genuine /models/vrm/hatsune_miku.vrm)
 * - rimuru_tempest form 0 (stays on ProceduralCharacter3D Slime)
 */
export function shouldPreferStandaloneBlenderModel(
  skin: CharacterSkinId | undefined,
  form: CharacterFormIndex = 0
): boolean {
  const resolvedSkin: CharacterSkinId = skin || 'none';
  if (resolvedSkin === 'hatsune_miku') return false;
  if (resolvedSkin === 'rimuru_tempest' && form === 0) return false;
  return true;
}

export function getBlenderTargetHeight(
  skin: CharacterSkinId | undefined,
  _form: CharacterFormIndex = 0
): number {
  const category = getRigCategory(skin || 'none');
  if (category === 'chibi_female') return 1.66;
  if (category === 'heroic_male') return 1.88;
  return 1.72;
}

export const AURA_POSE_TO_CLIP: Record<
  Exclude<AuraPoseId, 'none'>,
  BlenderAnimeClipName
> = {
  piccolo_aura: 'AN_Pose_Crossed',
  monarch_arise: 'AN_Pose_Heroic',
  uchiha_perch: 'AN_Pose_Perch',
  gargoyle_brood: 'AN_Pose_Brood',
  infinity_hover: 'AN_Pose_Hover',
};

export const AURA_EMOTE_TO_CLIP: Record<
  Exclude<AuraEmoteId, 'none'>,
  BlenderAnimeClipName
> = {
  // General emotes (5)
  swag_walk: 'AN_Emote_SwagWalk',
  piccolo_flex: 'AN_Emote_PiccoloFlex',
  heartburn_float: 'AN_Emote_HeartburnFloat',
  monarch_domain: 'AN_Emote_MonarchDomain',
  tsundere_stomp: 'AN_Emote_TsundereStomp',
  // Dual-form toggle emotes (3)
  kurumi_form_shift: 'AN_Emote_Transform',
  rimuru_form_shift: 'AN_Emote_Transform',
  nezuko_form_shift: 'AN_Emote_Transform',
  // Male Heroic Signature Emotes (8)
  jotaro_star_platinum: 'AN_Emote_StandPoint',
  gojo_infinite_void: 'AN_Emote_DomainSeal',
  sjw_arise_shadow: 'AN_Emote_AriseCommand',
  piccolo_special_beam: 'AN_Emote_StandPoint',
  uchiha_susanoo: 'AN_Emote_DomainSeal',
  gohan_beast_cannon: 'AN_Emote_ExplosionChant',
  batman_dark_knight: 'AN_Emote_AriseCommand',
  aizen_kurohitsugi: 'AN_Emote_DomainSeal',
  // Female / Anime Signature Emotes (15)
  kurumi_zafkiel_time: 'AN_Emote_AraAraClock',
  rimuru_predator_bounce: 'AN_Emote_BunnyHop',
  nezuko_bakketsu_bloom: 'AN_Emote_PowerBurst',
  rem_oni_flail: 'AN_Emote_SpinDance',
  zero_two_darling_dance: 'AN_Emote_IdolWave',
  miku_leek_idol: 'AN_Emote_IdolWave',
  megumin_explosion: 'AN_Emote_ExplosionChant',
  saber_excalibur_oath: 'AN_Emote_Excalibur',
  makima_bang: 'AN_Emote_StandPoint',
  raiden_musou_slash: 'AN_Emote_UltimateSlash',
  yor_thorn_dance: 'AN_Emote_SpinDance',
  frieren_zoltraak: 'AN_Emote_CastSpell',
  asuna_starburst_flash: 'AN_Emote_SwordSlash',
  hu_tao_spirit_march: 'AN_Emote_IdolWave',
  astolfo_bunny_hop: 'AN_Emote_BunnyHop',
  siesta_detective_musket: 'AN_Emote_StandPoint',
};

export function resolveBlenderAnimationClip(opts: {
  auraEmote?: AuraEmoteId;
  auraPose?: AuraPoseId;
  isSpeaking?: boolean;
  isGhost?: boolean;
}): BlenderAnimeClipName {
  if (opts.isGhost) {
    return 'AN_Eliminated';
  }
  if (opts.auraEmote && opts.auraEmote !== 'none') {
    return AURA_EMOTE_TO_CLIP[opts.auraEmote] ?? 'AN_Idle';
  }
  if (opts.auraPose && opts.auraPose !== 'none') {
    return AURA_POSE_TO_CLIP[opts.auraPose] ?? 'AN_Idle';
  }
  if (opts.isSpeaking) {
    return 'AN_Talk';
  }
  return 'AN_Idle';
}
