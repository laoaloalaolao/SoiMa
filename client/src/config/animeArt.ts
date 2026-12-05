import type { CharacterFormIndex, CharacterSkinId } from '../types/game';

export const ANIME_ART_URLS = {
  heroEclipse: '/images/art/hero_eclipse_village.png',
  matchStart: '/images/art/cutscene_match_start.png',
  tarotAltar: '/images/art/cutscene_tarot_altar.png',
} as const;

export type AnimeArtKey = keyof typeof ANIME_ART_URLS;

export const CHARACTER_PORTRAIT_URLS: Record<CharacterSkinId, string> = {
  none: '/images/portraits/none.png',
  piccolo: '/images/portraits/piccolo.png',
  uchiha: '/images/portraits/uchiha.png',
  sung_jin_woo: '/images/portraits/sung_jin_woo.png',
  gohan: '/images/portraits/gohan.png',
  batman: '/images/portraits/batman.png',
  gojo: '/images/portraits/gojo.png',
  jotaro: '/images/portraits/jotaro.png',
  aizen: '/images/portraits/aizen.png',
  kurumi_tokisaki: '/images/portraits/kurumi_tokisaki.png',
  rimuru_tempest: '/images/portraits/rimuru_tempest.png',
  nezuko_kamado: '/images/portraits/nezuko_kamado.png',
  rem: '/images/portraits/rem.png',
  zero_two: '/images/portraits/zero_two.png',
  hatsune_miku: '/images/portraits/hatsune_miku.png',
  megumin: '/images/portraits/megumin.png',
  saber_artoria: '/images/portraits/saber_artoria.png',
  makima: '/images/portraits/makima.png',
  raiden_shogun: '/images/portraits/raiden_shogun.png',
  yor_forger: '/images/portraits/yor_forger.png',
  frieren: '/images/portraits/frieren.png',
  asuna_yuuki: '/images/portraits/asuna_yuuki.png',
  hu_tao: '/images/portraits/hu_tao.png',
  astolfo: '/images/portraits/astolfo.png',
};

export function getCharacterPortraitUrl(
  skin?: CharacterSkinId,
  form?: CharacterFormIndex
): string {
  const resolvedSkin: CharacterSkinId = skin || 'none';
  if (resolvedSkin === 'kurumi_tokisaki' && form === 1) {
    return '/images/portraits/kurumi_tokisaki_1.png';
  }
  if (resolvedSkin === 'nezuko_kamado' && form === 1) {
    return '/images/portraits/nezuko_kamado_1.png';
  }
  return CHARACTER_PORTRAIT_URLS[resolvedSkin] ?? '/images/portraits/none.png';
}
