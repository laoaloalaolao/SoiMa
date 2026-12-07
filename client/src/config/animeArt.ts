import type { CharacterFormIndex, CharacterSkinId } from '../types/game';

export const ANIME_ART_URLS = {
  heroEclipse: '/images/art/cutscene_tarot_altar.png',
  matchStart: '/images/art/cutscene_match_start.png',
  tarotAltar: '/images/art/cutscene_tarot_altar.png',
} as const;

export type AnimeArtKey = keyof typeof ANIME_ART_URLS;

const PORTRAIT_VERSION = '2d_v1';

export const CHARACTER_PORTRAIT_URLS: Record<CharacterSkinId, string> = {
  none: `/images/portraits/none.png?v=${PORTRAIT_VERSION}`,
  piccolo: `/images/portraits/piccolo.png?v=${PORTRAIT_VERSION}`,
  uchiha: `/images/portraits/uchiha.png?v=${PORTRAIT_VERSION}`,
  sung_jin_woo: `/images/portraits/sung_jin_woo.png?v=${PORTRAIT_VERSION}`,
  gohan: `/images/portraits/gohan.png?v=${PORTRAIT_VERSION}`,
  batman: `/images/portraits/batman.png?v=${PORTRAIT_VERSION}`,
  gojo: `/images/portraits/gojo.png?v=${PORTRAIT_VERSION}`,
  jotaro: `/images/portraits/jotaro.png?v=${PORTRAIT_VERSION}`,
  aizen: `/images/portraits/aizen.png?v=${PORTRAIT_VERSION}`,
  kurumi_tokisaki: `/images/portraits/kurumi_tokisaki.png?v=${PORTRAIT_VERSION}`,
  rimuru_tempest: `/images/portraits/rimuru_tempest.png?v=${PORTRAIT_VERSION}`,
  nezuko_kamado: `/images/portraits/nezuko_kamado.png?v=${PORTRAIT_VERSION}`,
  rem: `/images/portraits/rem.png?v=${PORTRAIT_VERSION}`,
  zero_two: `/images/portraits/zero_two.png?v=${PORTRAIT_VERSION}`,
  hatsune_miku: `/images/portraits/hatsune_miku.png?v=${PORTRAIT_VERSION}`,
  megumin: `/images/portraits/megumin.png?v=${PORTRAIT_VERSION}`,
  saber_artoria: `/images/portraits/saber_artoria.png?v=${PORTRAIT_VERSION}`,
  makima: `/images/portraits/makima.png?v=${PORTRAIT_VERSION}`,
  raiden_shogun: `/images/portraits/raiden_shogun.png?v=${PORTRAIT_VERSION}`,
  yor_forger: `/images/portraits/yor_forger.png?v=${PORTRAIT_VERSION}`,
  frieren: `/images/portraits/frieren.png?v=${PORTRAIT_VERSION}`,
  asuna_yuuki: `/images/portraits/asuna_yuuki.png?v=${PORTRAIT_VERSION}`,
  hu_tao: `/images/portraits/hu_tao.png?v=${PORTRAIT_VERSION}`,
  astolfo: `/images/portraits/astolfo.png?v=${PORTRAIT_VERSION}`,
  siesta: `/images/portraits/siesta.png?v=${PORTRAIT_VERSION}`,
};

export function getCharacterPortraitUrl(
  skin?: CharacterSkinId,
  form?: CharacterFormIndex
): string {
  const resolvedSkin: CharacterSkinId = skin || 'none';
  if (resolvedSkin === 'kurumi_tokisaki' && form === 1) {
    return `/images/portraits/kurumi_tokisaki_1.png?v=${PORTRAIT_VERSION}`;
  }
  if (resolvedSkin === 'nezuko_kamado' && form === 1) {
    return `/images/portraits/nezuko_kamado_1.png?v=${PORTRAIT_VERSION}`;
  }
  return (
    CHARACTER_PORTRAIT_URLS[resolvedSkin] ??
    `/images/portraits/none.png?v=${PORTRAIT_VERSION}`
  );
}
