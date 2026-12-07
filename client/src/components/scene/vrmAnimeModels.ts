import type {
  AuraEmoteId,
  AuraPoseId,
  CharacterFormIndex,
  CharacterSkinId,
} from '../../types/game';
import { getRigCategory } from './threeRig/faceAndOutfitPainter';

export type VrmaClipName =
  | 'Relax'
  | 'LookAround'
  | 'Clapping'
  | 'Jump'
  | 'Angry'
  | 'Blush'
  | 'Goodbye'
  | 'Surprised'
  | 'Thinking'
  | 'Sad'
  | 'Sleepy';

export type VrmExpressionPreset =
  | 'neutral'
  | 'happy'
  | 'angry'
  | 'surprised'
  | 'relaxed'
  | 'sad';

export type VrmOverlayMotion = 'none' | 'hover' | 'spin' | 'stomp';

export type VrmGender = 'female' | 'male';

export interface ResolvedVrmMotion {
  vrmaUrl: string;
  vrmaName: VrmaClipName;
  expression: VrmExpressionPreset;
  overlay: VrmOverlayMotion;
  capeStorm: boolean;
}

/**
 * Visually verified gender & clothed status of the clean VRM pool under /models/vrm/.
 * Excludes broken/unclothed mannequins (fem_vroid, masc_vroid), cyborg Seed-san,
 * cat-ear HairSample_Female, cyber-tattoo Vita, and star-sticker AvatarSample_B.
 */
export const VERIFIED_VRM_GENDER: Readonly<Record<string, VrmGender>> = {
  '/models/vrm/hatsune_miku.vrm': 'female',
  '/models/vrm/sample_anime.vrm': 'female',
  '/models/vrm/victoria_rubin.vrm': 'female',
  '/models/vrm/vivi.vrm': 'female',
  '/models/vrm/sendagaya_shino.vrm': 'female',
  '/models/vrm/darkness_shibu.vrm': 'female',
  '/models/vrm/avatar_sample_a.vrm': 'female',
  '/models/vrm/avatar_sample_c.vrm': 'male',
  '/models/vrm/hair_sample_male.vrm': 'male',
  '/models/vrm/sakurada_fumiriya.vrm': 'male',
};

/**
 * Expected presentation gender for every playable CharacterSkinId.
 * Used by both runtime sanity checks and automated gender-integrity unit tests.
 */
export const CHARACTER_SKIN_GENDER: Readonly<Record<CharacterSkinId, VrmGender>> = {
  // Female / Anime Roster (15)
  hatsune_miku: 'female',
  kurumi_tokisaki: 'female',
  rimuru_tempest: 'female',
  astolfo: 'female',
  nezuko_kamado: 'female',
  rem: 'female',
  zero_two: 'female',
  megumin: 'female',
  saber_artoria: 'female',
  makima: 'female',
  raiden_shogun: 'female',
  yor_forger: 'female',
  frieren: 'female',
  asuna_yuuki: 'female',
  hu_tao: 'female',
  siesta: 'female',
  // Male Aura-Farming Roster (8) + Default Villager (1)
  piccolo: 'male',
  uchiha: 'male',
  sung_jin_woo: 'male',
  gohan: 'male',
  batman: 'male',
  gojo: 'male',
  jotaro: 'male',
  aizen: 'male',
  none: 'male',
};

/**
 * Maps all 24 CharacterSkinId + CharacterFormIndex combinations to visually verified,
 * gender-accurate, fully clothed open-source Anime .vrm models under /models/vrm/.
 *
 * Returns null for Rimuru Form 0 (Slime), which stays on ProceduralCharacter3D.
 */
export function getVrmAnimeModelPath(
  skin: CharacterSkinId | undefined,
  form: CharacterFormIndex = 0
): string | null {
  const resolvedSkin: CharacterSkinId = skin || 'none';

  switch (resolvedSkin) {
    // === Female / Anime Roster (100% F00_ verified female clothed VRMs) ===
    case 'hatsune_miku':
      return '/models/vrm/hatsune_miku.vrm';
    case 'kurumi_tokisaki':
      // Form 0: long twintails + ornate fantasy Astral Dress; Form 1: frilly Gothic Lolita dress
      return form === 1
        ? '/models/vrm/victoria_rubin.vrm'
        : '/models/vrm/sample_anime.vrm';
    case 'rimuru_tempest':
      // Form 0: translucent bouncy Slime (ProceduralCharacter3D); Form 1: cute penguin onesie girl/youth
      return form === 1 ? '/models/vrm/vivi.vrm' : null;
    case 'astolfo':
      // Flared maid-paladin dress + stockings + long ribbon hair
      return '/models/vrm/victoria_rubin.vrm';
    case 'nezuko_kamado':
      // Long straight black-to-orange hair + kimono/skirt uniform
      return '/models/vrm/sendagaya_shino.vrm';
    case 'rem':
      // Short bob hair + actual Maid apron dress & lace-up boots
      return '/models/vrm/vivi.vrm';
    case 'zero_two':
      // Long straight pastel-pink flowing hair + Franxx uniform silhouette
      return '/models/vrm/sendagaya_shino.vrm';
    case 'megumin':
      // Short dark bob hair + flared dark Crimson Demon dress
      return '/models/vrm/darkness_shibu.vrm';
    case 'saber_artoria':
      // Golden blonde hair + noble flared knight dress
      return '/models/vrm/victoria_rubin.vrm';
    case 'makima':
      // Clean refined face + crisp white button-up shirt + long tailored black bottom
      return '/models/vrm/avatar_sample_a.vrm';
    case 'raiden_shogun':
      // Long straight violet hair + Inazuma robe silhouette (no cat ears)
      return '/models/vrm/sendagaya_shino.vrm';
    case 'yor_forger':
      // Sleek raven bob + gothic black Thorn Princess evening dress & strapped heels
      return '/models/vrm/darkness_shibu.vrm';
    case 'frieren':
      // Long voluminous twintails + white-gold fantasy mage gown & dark tights
      return '/models/vrm/sample_anime.vrm';
    case 'asuna_yuuki':
      // Long straight chestnut hair + white & crimson KoB tunic & pleated skirt
      return '/models/vrm/sendagaya_shino.vrm';
    case 'hu_tao':
      // Long straight dark hair + Wangsheng director coat & skirt
      return '/models/vrm/sendagaya_shino.vrm';

    // === Male Aura-Farming Roster (100% M00_ verified male clothed VRMs) ===
    case 'piccolo':
      // Athletic male gi tunic + pants (hair hidden under turban via profile.hideHair)
      return '/models/vrm/hair_sample_male.vrm';
    case 'uchiha':
      // Sharp-eyed anime male in high-collar dark coat & shinobi trousers
      return '/models/vrm/avatar_sample_c.vrm';
    case 'sung_jin_woo':
      // Cool sharp-eyed anime male in sleek high-collar Shadow Monarch long trench coat
      return '/models/vrm/avatar_sample_c.vrm';
    case 'gohan':
      // Spiky-haired athletic anime male in purple gi tunic & combat pants
      return '/models/vrm/hair_sample_male.vrm';
    case 'batman':
      // Tall heroic male frame in dark tactical suit (hair hidden under cowl via profile.hideHair)
      return '/models/vrm/avatar_sample_c.vrm';
    case 'gojo':
      // Tall lean anime male in dark high-collar Jujutsu Tech uniform
      return '/models/vrm/avatar_sample_c.vrm';
    case 'jotaro':
      // Tall sharp-eyed anime male in dark navy high-collar Stardust coat & trousers
      return '/models/vrm/avatar_sample_c.vrm';
    case 'aizen':
      // Aristocratic anime male in collared top & dark hakama trousers
      return '/models/vrm/sakurada_fumiriya.vrm';
    case 'none':
    default:
      // Fully clothed anime villager (dynamic shirt & skin recoloring)
      return '/models/vrm/sakurada_fumiriya.vrm';
  }
}

export function getVrmTargetHeight(skin: CharacterSkinId | undefined): number {
  const category = getRigCategory(skin || 'none');
  if (category === 'chibi_female') return 1.64;
  if (category === 'heroic_male') return 1.88;
  return 1.74;
}

const POSE_TO_VRMA: Record<
  Exclude<AuraPoseId, 'none'>,
  {
    vrmaName: VrmaClipName;
    expression: VrmExpressionPreset;
    overlay: VrmOverlayMotion;
    capeStorm: boolean;
  }
> = {
  piccolo_aura: { vrmaName: 'Thinking', expression: 'angry', overlay: 'none', capeStorm: true },
  monarch_arise: { vrmaName: 'Angry', expression: 'angry', overlay: 'hover', capeStorm: true },
  uchiha_perch: { vrmaName: 'LookAround', expression: 'neutral', overlay: 'none', capeStorm: true },
  gargoyle_brood: { vrmaName: 'Thinking', expression: 'sad', overlay: 'none', capeStorm: true },
  infinity_hover: { vrmaName: 'Relax', expression: 'relaxed', overlay: 'hover', capeStorm: true },
};

const EMOTE_TO_VRMA: Record<
  Exclude<AuraEmoteId, 'none'>,
  {
    vrmaName: VrmaClipName;
    expression: VrmExpressionPreset;
    overlay: VrmOverlayMotion;
    capeStorm: boolean;
  }
> = {
  // General emotes (5)
  swag_walk: { vrmaName: 'Clapping', expression: 'happy', overlay: 'none', capeStorm: false },
  piccolo_flex: { vrmaName: 'Angry', expression: 'angry', overlay: 'none', capeStorm: true },
  heartburn_float: { vrmaName: 'Relax', expression: 'relaxed', overlay: 'hover', capeStorm: true },
  monarch_domain: { vrmaName: 'Angry', expression: 'angry', overlay: 'none', capeStorm: true },
  tsundere_stomp: { vrmaName: 'Angry', expression: 'angry', overlay: 'stomp', capeStorm: false },
  // Dual-form toggle emotes (3)
  kurumi_form_shift: { vrmaName: 'Surprised', expression: 'surprised', overlay: 'spin', capeStorm: true },
  rimuru_form_shift: { vrmaName: 'Jump', expression: 'happy', overlay: 'none', capeStorm: true },
  nezuko_form_shift: { vrmaName: 'Angry', expression: 'angry', overlay: 'none', capeStorm: true },
  // Character-exclusive emotes (15)
  kurumi_zafkiel_time: { vrmaName: 'LookAround', expression: 'happy', overlay: 'spin', capeStorm: true },
  rimuru_predator_bounce: { vrmaName: 'Jump', expression: 'happy', overlay: 'stomp', capeStorm: false },
  nezuko_bakketsu_bloom: { vrmaName: 'Angry', expression: 'angry', overlay: 'none', capeStorm: true },
  rem_oni_flail: { vrmaName: 'Clapping', expression: 'happy', overlay: 'spin', capeStorm: false },
  zero_two_darling_dance: { vrmaName: 'Goodbye', expression: 'happy', overlay: 'none', capeStorm: false },
  miku_leek_idol: { vrmaName: 'Clapping', expression: 'happy', overlay: 'none', capeStorm: false },
  megumin_explosion: { vrmaName: 'Surprised', expression: 'surprised', overlay: 'none', capeStorm: true },
  saber_excalibur_oath: { vrmaName: 'Angry', expression: 'angry', overlay: 'none', capeStorm: true },
  makima_bang: { vrmaName: 'Blush', expression: 'relaxed', overlay: 'none', capeStorm: true },
  raiden_musou_slash: { vrmaName: 'Angry', expression: 'angry', overlay: 'none', capeStorm: true },
  yor_thorn_dance: { vrmaName: 'Goodbye', expression: 'happy', overlay: 'spin', capeStorm: false },
  frieren_zoltraak: { vrmaName: 'Thinking', expression: 'relaxed', overlay: 'hover', capeStorm: true },
  asuna_starburst_flash: { vrmaName: 'Jump', expression: 'happy', overlay: 'spin', capeStorm: true },
  hu_tao_spirit_march: { vrmaName: 'Clapping', expression: 'happy', overlay: 'spin', capeStorm: false },
  astolfo_bunny_hop: { vrmaName: 'Jump', expression: 'happy', overlay: 'stomp', capeStorm: true },
  siesta_detective_musket: { vrmaName: 'Thinking', expression: 'relaxed', overlay: 'none', capeStorm: true },
  // Character-exclusive male aura-farming emotes (8)
  jotaro_star_platinum: { vrmaName: 'Angry', expression: 'angry', overlay: 'none', capeStorm: true },
  gojo_infinite_void: { vrmaName: 'Relax', expression: 'relaxed', overlay: 'hover', capeStorm: true },
  sjw_arise_shadow: { vrmaName: 'Angry', expression: 'angry', overlay: 'hover', capeStorm: true },
  piccolo_special_beam: { vrmaName: 'Angry', expression: 'angry', overlay: 'none', capeStorm: true },
  uchiha_susanoo: { vrmaName: 'Angry', expression: 'angry', overlay: 'none', capeStorm: true },
  gohan_beast_cannon: { vrmaName: 'Angry', expression: 'angry', overlay: 'none', capeStorm: true },
  batman_dark_knight: { vrmaName: 'Thinking', expression: 'sad', overlay: 'none', capeStorm: true },
  aizen_kurohitsugi: { vrmaName: 'Thinking', expression: 'relaxed', overlay: 'hover', capeStorm: true },
};

export function resolveVrmMotion(opts: {
  auraEmote?: AuraEmoteId;
  auraPose?: AuraPoseId;
  isSpeaking?: boolean;
}): ResolvedVrmMotion {
  if (opts.auraEmote && opts.auraEmote !== 'none') {
    const cfg = EMOTE_TO_VRMA[opts.auraEmote];
    return {
      vrmaUrl: `/models/vrma/${cfg.vrmaName}.vrma`,
      vrmaName: cfg.vrmaName,
      expression: cfg.expression,
      overlay: cfg.overlay,
      capeStorm: cfg.capeStorm,
    };
  }
  if (opts.auraPose && opts.auraPose !== 'none') {
    const cfg = POSE_TO_VRMA[opts.auraPose];
    return {
      vrmaUrl: `/models/vrma/${cfg.vrmaName}.vrma`,
      vrmaName: cfg.vrmaName,
      expression: cfg.expression,
      overlay: cfg.overlay,
      capeStorm: cfg.capeStorm,
    };
  }
  if (opts.isSpeaking) {
    return {
      vrmaUrl: '/models/vrma/LookAround.vrma',
      vrmaName: 'LookAround',
      expression: 'happy',
      overlay: 'none',
      capeStorm: false,
    };
  }
  return {
    vrmaUrl: '/models/vrma/Relax.vrma',
    vrmaName: 'Relax',
    expression: 'relaxed',
    overlay: 'none',
    capeStorm: false,
  };
}
