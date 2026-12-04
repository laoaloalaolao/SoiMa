// @ts-ignore Node built-in test runner types are not installed in client devDependencies
import { afterEach, describe, it } from 'node:test';
// @ts-ignore Node built-in assert types are not installed in client devDependencies
import assert from 'node:assert/strict';
import {
  AURA_EMOTE_OPTIONS,
  CHARACTER_SKIN_OPTIONS,
  DUAL_FORM_SKINS,
  EMOTE_CHARACTER_BINDINGS,
  EMOTE_MUSIC_TRACKS,
  FORM_TOGGLE_EMOTE_TO_SKIN,
  isDualFormSkin,
} from '../config/constants';
import {
  SYNTH_PRESETS,
  emoteMusicService,
  mapEmoteToTrack,
} from '../services/emoteMusicService';
import type { AuraEmoteId, CharacterSkinId } from '../types/game';

const EXPECTED_ANIME_SKINS: CharacterSkinId[] = [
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
];

const NEW_LOOP_EMOTES: AuraEmoteId[] = [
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
];

const FORM_TOGGLE_EMOTES: AuraEmoteId[] = [
  'kurumi_form_shift',
  'rimuru_form_shift',
  'nezuko_form_shift',
];

describe('Client Anime Character Roster, Dual-Form Metadata & Web Audio Mapping', () => {
  afterEach(() => {
    emoteMusicService.stop();
  });

  it('registers >= 12 (14) female/anime characters under anime_female category including dual-form skins', () => {
    const animeFemaleSkins = CHARACTER_SKIN_OPTIONS.filter(
      (skin) => skin.category === 'anime_female',
    );
    assert.ok(
      animeFemaleSkins.length >= 12,
      `Expected >= 12 anime_female skins, got ${animeFemaleSkins.length}`,
    );
    assert.equal(animeFemaleSkins.length, 15);

    for (const skinId of EXPECTED_ANIME_SKINS) {
      const meta = animeFemaleSkins.find((s) => s.value === skinId);
      assert.ok(meta, `Missing anime_female skin metadata for ${skinId}`);
      if (!meta) throw new Error(`Missing anime_female skin metadata for ${skinId}`);
      assert.ok(meta.label.length > 0);
    }

    const kurumi = animeFemaleSkins.find((s) => s.value === 'kurumi_tokisaki');
    assert.ok(kurumi?.forms && kurumi.forms.length === 2);
    if (!kurumi?.forms) throw new Error('Missing kurumi forms');
    assert.match(kurumi.forms[0].label, /Tinh Linh/i);
    assert.match(kurumi.forms[1].label, /Thường Phục/i);

    const rimuru = animeFemaleSkins.find((s) => s.value === 'rimuru_tempest');
    assert.ok(rimuru?.forms && rimuru.forms.length === 2);
    if (!rimuru?.forms) throw new Error('Missing rimuru forms');
    assert.match(rimuru.forms[0].label, /Slime/i);
    assert.match(rimuru.forms[1].label, /Người/i);

    const nezuko = animeFemaleSkins.find((s) => s.value === 'nezuko_kamado');
    assert.ok(nezuko?.forms && nezuko.forms.length === 2);
    if (!nezuko?.forms) throw new Error('Missing nezuko forms');
    assert.match(nezuko.forms[0].label, /Thường/i);
    assert.match(nezuko.forms[1].label, /Thức Tỉnh/i);
  });

  it('identifies dual-form vs single-form/none skins and maps form-toggle emotes cleanly', () => {
    const dualIds: CharacterSkinId[] = ['kurumi_tokisaki', 'rimuru_tempest', 'nezuko_kamado'];
    for (const id of dualIds) {
      assert.equal(isDualFormSkin(id), true);
      const meta = DUAL_FORM_SKINS[id as keyof typeof DUAL_FORM_SKINS];
      assert.equal(meta.forms.length, 2);
      assert.notEqual(meta.forms[0].id, meta.forms[1].id);
      assert.notEqual(meta.forms[0].label, meta.forms[1].label);

      assert.equal(FORM_TOGGLE_EMOTE_TO_SKIN[meta.toggleEmote], id);
      assert.equal(EMOTE_CHARACTER_BINDINGS[meta.toggleEmote], id);

      const toggleOption = AURA_EMOTE_OPTIONS.find((opt) => opt.value === meta.toggleEmote);
      assert.ok(toggleOption, `Missing AURA_EMOTE_OPTIONS entry for ${meta.toggleEmote}`);
      if (!toggleOption) throw new Error(`Missing AURA_EMOTE_OPTIONS entry for ${meta.toggleEmote}`);
      assert.equal(toggleOption.isFormToggle, true);
      assert.equal(toggleOption.characterSkin, id);
    }

    for (const singleId of ['none', 'piccolo', 'gojo', 'rem', 'zero_two', 'hu_tao'] as CharacterSkinId[]) {
      assert.equal(isDualFormSkin(singleId), false);
    }
    assert.equal(isDualFormSkin(undefined), false);
    assert.equal(isDualFormSkin(null), false);
  });

  it('gives every new character >= 1 exclusive emote synchronized with EMOTE_CHARACTER_BINDINGS', () => {
    for (const skinId of EXPECTED_ANIME_SKINS) {
      const exclusiveOptions = AURA_EMOTE_OPTIONS.filter(
        (opt) => opt.characterSkin === skinId && !opt.isFormToggle,
      );
      assert.ok(
        exclusiveOptions.length >= 1,
        `Expected >= 1 exclusive emote for ${skinId}`,
      );
      for (const opt of exclusiveOptions) {
        assert.equal(EMOTE_CHARACTER_BINDINGS[opt.value], skinId);
      }
    }

    // Verify all bound emote options match EMOTE_CHARACTER_BINDINGS symmetrically
    for (const opt of AURA_EMOTE_OPTIONS) {
      if (opt.characterSkin) {
        assert.equal(EMOTE_CHARACTER_BINDINGS[opt.value], opt.characterSkin);
      } else {
        assert.equal(EMOTE_CHARACTER_BINDINGS[opt.value], undefined);
      }
    }
  });

  it('maps every non-none emote to a valid track in EMOTE_MUSIC_TRACKS and SYNTH_PRESETS', () => {
    assert.equal(mapEmoteToTrack('none'), null);

    for (const opt of AURA_EMOTE_OPTIONS) {
      if (opt.value === 'none') {
        assert.equal(opt.trackId, null);
        continue;
      }
      const mapped = mapEmoteToTrack(opt.value);
      assert.ok(mapped, `Expected non-null track for emote ${opt.value}`);
      if (!mapped) throw new Error(`Expected non-null track for emote ${opt.value}`);
      assert.equal(opt.trackId, mapped);
      assert.ok(
        EMOTE_MUSIC_TRACKS[mapped],
        `Missing EMOTE_MUSIC_TRACKS metadata for ${mapped}`,
      );
    }

    for (const emoteId of [...NEW_LOOP_EMOTES, ...FORM_TOGGLE_EMOTES]) {
      const trackId = mapEmoteToTrack(emoteId);
      assert.ok(trackId);
      if (!trackId) throw new Error(`Expected non-null track for ${emoteId}`);
      assert.ok(
        trackId in SYNTH_PRESETS,
        `Missing SYNTH_PRESETS entry for ${trackId}`,
      );
    }
  });

  it('gracefully degrades emoteMusicService.playForEmote() in headless Node and updates snapshots deterministically', async () => {
    const snapshots: Array<{ activeEmoteId: AuraEmoteId; isPlaying: boolean }> = [];
    const unsubscribe = emoteMusicService.subscribe((snap) => {
      snapshots.push({ activeEmoteId: snap.activeEmoteId, isPlaying: snap.isPlaying });
    });

    try {
      for (const emoteId of [...NEW_LOOP_EMOTES, ...FORM_TOGGLE_EMOTES]) {
        await emoteMusicService.playForEmote(emoteId);
        const snap = emoteMusicService.getSnapshot();
        assert.equal(snap.activeEmoteId, emoteId);
        assert.equal(snap.activeTrackId, mapEmoteToTrack(emoteId));
        assert.equal(snap.isPlaying, true);
      }

      // Calling playForEmote('none') stops cleanly
      await emoteMusicService.playForEmote('none');
      let snap = emoteMusicService.getSnapshot();
      assert.equal(snap.activeEmoteId, 'none');
      assert.equal(snap.activeTrackId, null);
      assert.equal(snap.isPlaying, false);

      // Starting a oneshot SFX then calling stop() clears timers and resets state immediately
      await emoteMusicService.playForEmote('kurumi_form_shift');
      assert.equal(emoteMusicService.getSnapshot().isPlaying, true);
      emoteMusicService.stop();
      snap = emoteMusicService.getSnapshot();
      assert.equal(snap.activeEmoteId, 'none');
      assert.equal(snap.activeTrackId, null);
      assert.equal(snap.isPlaying, false);
      assert.ok(snapshots.length > 0);
    } finally {
      unsubscribe();
      emoteMusicService.stop();
    }
  });
});
