// @ts-ignore Node built-in test runner types are not installed in client devDependencies
import { afterEach, describe, it } from 'node:test';
// @ts-ignore Node built-in assert types are not installed in client devDependencies
import assert from 'node:assert/strict';
// @ts-ignore Node built-in fs types are not installed in client devDependencies
import fs from 'node:fs';
// @ts-ignore Node built-in path types are not installed in client devDependencies
import path from 'node:path';
// @ts-ignore Node built-in url types are not installed in client devDependencies
import { fileURLToPath } from 'node:url';
import {
  AURA_EMOTE_OPTIONS,
  CHARACTER_SIGNATURE_META,
  CHARACTER_SKIN_OPTIONS,
  DUAL_FORM_SKINS,
  EMOTE_CHARACTER_BINDINGS,
  EMOTE_MUSIC_TRACKS,
  FORM_TOGGLE_EMOTE_TO_SKIN,
  isDualFormSkin,
} from '../config/constants';
import {
  ORIGINAL_AUDIO_URLS,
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
  'siesta',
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
  'siesta_detective_musket',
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
    assert.equal(animeFemaleSkins.length, 16);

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

  it('maps every emote to its verified real audio track (or null if omitted) with zero loop synth remakes', () => {
    assert.equal(mapEmoteToTrack('none'), null);
    assert.equal(mapEmoteToTrack('astolfo_bunny_hop'), null);

    // SYNTH_PRESETS must contain ONLY the 3 one-shot form-shift SFX cues (zero loop music remakes)
    const synthEntries = Object.entries(SYNTH_PRESETS);
    assert.equal(synthEntries.length, 3, `Expected only 3 oneshot form-shift SFX presets, got ${synthEntries.length}`);
    for (const [trackId, preset] of synthEntries) {
      assert.equal(preset.mode, 'oneshot', `Synthetic loop music remake forbidden for ${trackId}`);
    }

    for (const opt of AURA_EMOTE_OPTIONS) {
      const mapped = mapEmoteToTrack(opt.value);
      assert.equal(opt.trackId, mapped, `AURA_EMOTE_OPTIONS.trackId mismatch for ${opt.value}`);
      if (!mapped) continue;

      assert.ok(
        EMOTE_MUSIC_TRACKS[mapped],
        `Missing EMOTE_MUSIC_TRACKS metadata for ${mapped}`,
      );
      if (!(mapped in SYNTH_PRESETS)) {
        assert.ok(
          ORIGINAL_AUDIO_URLS[mapped],
          `Non-oneshot track ${mapped} must be backed by a real file in ORIGINAL_AUDIO_URLS (no synth remake)`,
        );
      }
    }

    for (const emoteId of FORM_TOGGLE_EMOTES) {
      const trackId = mapEmoteToTrack(emoteId);
      assert.ok(trackId);
      if (!trackId) throw new Error(`Expected non-null track for ${emoteId}`);
      assert.ok(
        trackId in SYNTH_PRESETS,
        `Missing oneshot SYNTH_PRESETS entry for ${trackId}`,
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
        const expectedTrack = mapEmoteToTrack(emoteId);
        if (expectedTrack === null) {
          assert.equal(snap.activeEmoteId, 'none');
          assert.equal(snap.activeTrackId, null);
          assert.equal(snap.isPlaying, false);
        } else {
          assert.equal(snap.activeEmoteId, emoteId);
          assert.equal(snap.activeTrackId, expectedTrack);
          assert.equal(snap.isPlaying, true);
        }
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

  it('backs every entry in ORIGINAL_AUDIO_URLS (3 viral + 22 official OST themes) with valid non-empty audio files on disk', () => {
    const __dirname = path.dirname(fileURLToPath(import.meta.url));
    const publicDir = path.resolve(__dirname, '../../public');
    const audioEntries = Object.entries(ORIGINAL_AUDIO_URLS).filter(
      (pair): pair is [string, string] => Boolean(pair[1]),
    );
    assert.equal(audioEntries.length, 25, `Expected 25 real audio tracks (3 viral + 22 OST), got ${audioEntries.length}`);

    for (const [trackId, url] of audioEntries) {
      assert.ok(
        url.startsWith('/audio/'),
        `Expected ${trackId} URL to start with /audio/, got ${url}`,
      );

      const filePath = path.join(publicDir, url.replace(/^\//, ''));
      assert.ok(
        fs.existsSync(filePath),
        `Expected original audio file to exist at ${filePath}`,
      );
      const buf = fs.readFileSync(filePath);
      assert.ok(
        buf.length >= 30000,
        `Expected original audio file ${filePath} to be >= 30KB, got ${buf.length} bytes`,
      );
      if (url.endsWith('.mp3')) {
        const isId3 = buf[0] === 0x49 && buf[1] === 0x44 && buf[2] === 0x33;
        const isMpegSync = buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0;
        assert.ok(
          isId3 || isMpegSync,
          `Theme MP3 ${trackId} does not start with valid ID3 or MPEG sync header`,
        );
      } else if (url.endsWith('.m4a')) {
        const box = buf.subarray(4, 8).toString('ascii');
        assert.equal(box, 'ftyp', `M4A ${trackId} missing MP4 ftyp box`);
      }
    }
  });

  it('provides valid MP3 voice files and complete subtitles for all 23 anime signature emotes', () => {
    const __dirname = path.dirname(fileURLToPath(import.meta.url));
    const publicDir = path.resolve(__dirname, '../../public');
    const animeSkins = CHARACTER_SKIN_OPTIONS.filter(
      (skin) => skin.category === 'aura_farming' || skin.category === 'anime_female',
    );
    assert.equal(animeSkins.length, 23, `Expected 23 anime skins, got ${animeSkins.length}`);

    const entries = Object.values(CHARACTER_SIGNATURE_META).filter(
      (spec): spec is NonNullable<typeof spec> => Boolean(spec),
    );
    assert.equal(entries.length, 23, `Expected 23 CHARACTER_SIGNATURE_META entries, got ${entries.length}`);

    const coveredSkins = new Set(entries.map((entry) => entry.skinId));
    for (const skin of animeSkins) {
      assert.ok(
        coveredSkins.has(skin.value),
        `Missing CHARACTER_SIGNATURE_META entry for anime skin ${skin.value}`,
      );
    }

    for (const spec of entries) {
      assert.ok(spec.japaneseLine.trim().length > 0, `Empty japaneseLine for ${spec.emoteId}`);
      assert.ok(spec.romaji.trim().length > 0, `Empty romaji for ${spec.emoteId}`);
      assert.ok(spec.vietnameseLine.trim().length > 0, `Empty vietnameseLine for ${spec.emoteId}`);
      assert.ok(
        Number.isFinite(spec.voiceDurationMs) && spec.voiceDurationMs >= 500 && spec.voiceDurationMs <= 12500,
        `Invalid voiceDurationMs for ${spec.emoteId}: ${spec.voiceDurationMs}`,
      );
      assert.ok(
        spec.voiceUrl.startsWith('/audio/voices/') && spec.voiceUrl.endsWith('.mp3'),
        `Unexpected voiceUrl for ${spec.emoteId}: ${spec.voiceUrl}`,
      );

      const filePath = path.join(publicDir, spec.voiceUrl.replace(/^\//, ''));
      assert.ok(fs.existsSync(filePath), `Missing voice MP3 file at ${filePath}`);
      const buf = fs.readFileSync(filePath);
      assert.ok(
        buf.length >= 6000,
        `Voice MP3 ${spec.emoteId} is suspiciously small (${buf.length} bytes)`,
      );
      const isId3 = buf[0] === 0x49 && buf[1] === 0x44 && buf[2] === 0x33;
      const isMpegSync = buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0;
      assert.ok(
        isId3 || isMpegSync,
        `Voice MP3 ${spec.emoteId} does not start with valid ID3 or MPEG sync header`,
      );
    }
  });

  it('isolates voice_line and app ducking reasons so App.tsx never clobbers voice-line ducking', () => {
    emoteMusicService.setDucked(false, 'voice_line');
    emoteMusicService.setDucked(false, 'app');
    assert.equal(emoteMusicService.getSnapshot().ducked, false);

    emoteMusicService.setDucked(true, 'voice_line');
    assert.equal(emoteMusicService.getSnapshot().ducked, true);

    // App clearing its own duck reason must NOT unduck while voice_line is speaking
    emoteMusicService.setDucked(false, 'app');
    assert.equal(emoteMusicService.getSnapshot().ducked, true);

    // Releasing voice_line cleanly unducks when no other reason is active
    emoteMusicService.setDucked(false, 'voice_line');
    assert.equal(emoteMusicService.getSnapshot().ducked, false);
  });
});
