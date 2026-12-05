// @ts-ignore Node built-in test runner types are not installed in client devDependencies
import { describe, it } from 'node:test';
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
  AURA_POSE_OPTIONS,
  CHARACTER_SKIN_OPTIONS,
  SHIRT_COLORS,
  isDualFormSkin,
} from '../config/constants';
import {
  CHARACTER_SKIN_GENDER,
  VERIFIED_VRM_GENDER,
  getVrmAnimeModelPath,
  resolveVrmMotion,
} from '../components/scene/vrmAnimeModels';
import { getVrmCharacterProfile } from '../components/scene/vrmCharacterProfiles';
import {
  BLENDER_ANIME_CLIP_NAMES,
  getBlenderAnimeModelPath,
  shouldPreferStandaloneBlenderModel,
} from '../components/scene/blenderAnimeModels';
import type { CharacterFormIndex, CharacterSkinId } from '../types/game';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(__dirname, '../../public');

interface ParsedGlb {
  json: {
    materials?: Array<{ name?: string; doubleSided?: boolean }>;
    meshes?: Array<{ name?: string; primitives?: Array<{ attributes?: Record<string, number> }> }>;
    nodes?: Array<{ name?: string }>;
    skins?: Array<{ joints?: number[] }>;
    bufferViews?: Array<{ byteOffset?: number; byteLength: number }>;
    accessors?: Array<{
      count?: number;
      bufferView?: number;
      byteOffset?: number;
      min?: number[];
      max?: number[];
    }>;
    animations?: Array<{
      name?: string;
      channels?: Array<{ sampler: number; target: { node?: number; path: string } }>;
      samplers?: Array<{ input: number; output: number }>;
    }>;
  };
  bin: Uint8Array;
  byteLength: number;
}

function parseGlb(filePath: string): ParsedGlb {
  const buf = fs.readFileSync(filePath);
  assert.ok(buf.length >= 20, `GLB/VRM too small: ${filePath}`);
  assert.equal(buf.subarray(0, 4).toString('ascii'), 'glTF', `Invalid glTF magic: ${filePath}`);
  const jlen = buf.readUInt32LE(12);
  const json = JSON.parse(buf.subarray(20, 20 + jlen).toString('utf8'));
  const bin = buf.subarray(20 + jlen + 8);
  return { json, bin, byteLength: buf.length };
}

const BANNED_VRM_FILES = new Set([
  '/models/vrm/fem_vroid.vrm',
  '/models/vrm/masc_vroid.vrm',
  '/models/vrm/seed_san.vrm',
  '/models/vrm/hair_sample_female.vrm',
  '/models/vrm/vita.vrm',
  '/models/vrm/avatar_sample_b.vrm',
  '/models/vrm/sendagaya_shibu.vrm',
]);

const EXPECTED_CAPED_CHARACTERS: Array<{ skin: CharacterSkinId; form: CharacterFormIndex; propFile: string }> = [
  { skin: 'piccolo', form: 0, propFile: 'piccolo_armor.glb' },
  { skin: 'uchiha', form: 0, propFile: 'uchiha_cape.glb' },
  { skin: 'sung_jin_woo', form: 0, propFile: 'sjw_cape.glb' },
  { skin: 'gohan', form: 0, propFile: 'gohan_cape.glb' },
  { skin: 'batman', form: 0, propFile: 'batman_chest.glb' },
  { skin: 'jotaro', form: 0, propFile: 'jotaro_chain.glb' },
  { skin: 'aizen', form: 0, propFile: 'aizen_chest.glb' },
  { skin: 'megumin', form: 0, propFile: 'megumin_cape.glb' },
  { skin: 'saber_artoria', form: 0, propFile: 'saber_cape.glb' },
  { skin: 'frieren', form: 0, propFile: 'frieren_cape.glb' },
  { skin: 'asuna_yuuki', form: 0, propFile: 'asuna_cape.glb' },
  { skin: 'astolfo', form: 0, propFile: 'astolfo_cape.glb' },
  { skin: 'nezuko_kamado', form: 0, propFile: 'nezuko_cape.glb' },
  { skin: 'nezuko_kamado', form: 1, propFile: 'nezuko_cape.glb' },
  { skin: 'makima', form: 0, propFile: 'makima_chest.glb' },
];

describe('VRM Gender Accuracy, Size Optimization & Animated Flowing Capes', () => {
  it('maps every single character & dual form to a gender-verified, fully clothed, compact VRM binary', () => {
    const parsedCache = new Map<string, ParsedGlb>();

    for (const skinMeta of CHARACTER_SKIN_OPTIONS) {
      const skin = skinMeta.value;
      const expectedGender = CHARACTER_SKIN_GENDER[skin];
      assert.ok(expectedGender, `Missing CHARACTER_SKIN_GENDER entry for ${skin}`);

      const forms: CharacterFormIndex[] = isDualFormSkin(skin) ? [0, 1] : [0];
      for (const form of forms) {
        const vrmUrl = getVrmAnimeModelPath(skin, form);

        // Rimuru Form 0 (Slime) intentionally returns null to stay on ProceduralCharacter3D
        if (skin === 'rimuru_tempest' && form === 0) {
          assert.equal(vrmUrl, null);
          continue;
        }

        assert.ok(vrmUrl, `Expected non-null VRM path for ${skin} form ${form}`);
        if (!vrmUrl) continue;

        assert.equal(
          BANNED_VRM_FILES.has(vrmUrl),
          false,
          `${skin} form ${form} must NOT use banned/unclothed/mismatched VRM ${vrmUrl}`
        );

        const mappedGender = VERIFIED_VRM_GENDER[vrmUrl];
        assert.equal(
          mappedGender,
          expectedGender,
          `Gender mismatch for ${skin} (form ${form}): expected ${expectedGender}, got ${mappedGender} via ${vrmUrl}`
        );

        const diskPath = path.join(PUBLIC_DIR, vrmUrl.replace(/^\//, ''));
        assert.ok(fs.existsSync(diskPath), `VRM file missing on disk: ${diskPath}`);

        let glb = parsedCache.get(vrmUrl);
        if (!glb) {
          glb = parseGlb(diskPath);
          parsedCache.set(vrmUrl, glb);
        }

        // Performance check: every active VRM must stay <= 4.2 MB (including optimized Hatsune Miku!)
        const sizeMb = glb.byteLength / (1024 * 1024);
        assert.ok(
          sizeMb <= 4.2,
          `VRM ${vrmUrl} is too large (${sizeMb.toFixed(2)} MB > 4.2 MB) and will cause switch lag`
        );

        // Verify actual VRoid binary material prefixes match gender & clothing requirements
        const matNames = (glb.json.materials ?? []).map((m) => m.name ?? '');
        if (vrmUrl !== '/models/vrm/hatsune_miku.vrm') {
          const hasClothing = matNames.some((n) => /tops|cloth|bottoms/i.test(n));
          assert.ok(hasClothing, `VRM ${vrmUrl} appears unclothed (materials: ${matNames.join(', ')})`);

          if (expectedGender === 'male') {
            const hasMaleBody = matNames.some((n) => n.startsWith('M00_') && /body|tops|bottoms/i.test(n));
            const hasFemaleBody = matNames.some((n) => n.startsWith('F00_') && /body|tops|bottoms/i.test(n));
            assert.ok(hasMaleBody, `Male character ${skin} VRM ${vrmUrl} lacks M00_ male body/clothing materials`);
            assert.equal(
              hasFemaleBody,
              false,
              `Male character ${skin} VRM ${vrmUrl} has F00_ female body/clothing materials!`
            );
          } else {
            const hasFemaleBody = matNames.some((n) => n.startsWith('F00_') && /body|tops|bottoms/i.test(n));
            const hasMaleBody = matNames.some((n) => n.startsWith('M00_') && /body|tops|bottoms/i.test(n));
            assert.ok(hasFemaleBody, `Female character ${skin} VRM ${vrmUrl} lacks F00_ female body/clothing materials`);
            assert.equal(
              hasMaleBody,
              false,
              `Female character ${skin} VRM ${vrmUrl} has M00_ male body/clothing materials!`
            );
          }
        }
      }
    }
  });

  it('hides VRM hair cleanly under Piccolo turban and Batman cowl, and omits Pocky on Kurumi Form 1', () => {
    assert.equal(getVrmCharacterProfile('piccolo', 0).hideHair, true);
    assert.equal(getVrmCharacterProfile('batman', 0).hideHair, true);
    assert.notEqual(getVrmCharacterProfile('gojo', 0).hideHair, true);

    const kurumi1 = getVrmCharacterProfile('kurumi_tokisaki', 1);
    for (const prop of kurumi1.props) {
      assert.doesNotMatch(prop.url, /pocky/i);
    }
  });

  it('equips every caped character with a 13-bone rigged animated cape GLB with AN_Cape_Flow & AN_Cape_Storm and zero active scale keyframes', () => {
    for (const { skin, form, propFile } of EXPECTED_CAPED_CHARACTERS) {
      const profile = getVrmCharacterProfile(skin, form);
      const capeMount = profile.props.find((p) => p.url.endsWith('/' + propFile));
      assert.ok(capeMount, `Missing cape prop ${propFile} on ${skin} form ${form}`);
      if (!capeMount) continue;
      assert.equal(capeMount.animated, true, `Cape prop ${propFile} on ${skin} must be marked animated: true`);

      const diskPath = path.join(PUBLIC_DIR, capeMount.url.replace(/^\//, ''));
      assert.ok(fs.existsSync(diskPath), `Cape GLB missing on disk: ${diskPath}`);
      const glb = parseGlb(diskPath);

      assert.ok(
        glb.byteLength <= 150 * 1024,
        `Animated cape ${propFile} too heavy (${(glb.byteLength / 1024).toFixed(1)} KB > 150 KB)`
      );

      const joints = glb.json.skins?.[0]?.joints?.length ?? 0;
      assert.equal(joints, 13, `Cape ${propFile} must have 13 cloth-chain joints, got ${joints}`);

      const anims = glb.json.animations ?? [];
      const flowAnim = anims.find((a) => a.name === 'AN_Cape_Flow');
      const stormAnim = anims.find((a) => a.name === 'AN_Cape_Storm');
      assert.ok(flowAnim, `Cape ${propFile} missing AN_Cape_Flow animation clip`);
      assert.ok(stormAnim, `Cape ${propFile} missing AN_Cape_Storm animation clip`);

      for (const anim of [flowAnim, stormAnim]) {
        if (!anim) continue;
        let activeRotChannels = 0;
        let activeScaleChannels = 0;
        for (const ch of anim.channels ?? []) {
          const sampler = anim.samplers?.[ch.sampler];
          const keyCount = sampler ? (glb.json.accessors?.[sampler.input]?.count ?? 0) : 0;
          if (ch.target.path === 'rotation' && keyCount > 2) activeRotChannels++;
          if (ch.target.path === 'scale' && keyCount > 2) activeScaleChannels++;
        }
        assert.equal(
          activeRotChannels,
          12,
          `${propFile} ${anim.name} expected 12 active cloth rotation channels, got ${activeRotChannels}`
        );
        assert.equal(
          activeScaleChannels,
          0,
          `${propFile} ${anim.name} must have 0 active bone scale keyframes`
        );
      }
    }
  });

  it('verifies all prop GLBs and VRMA clips referenced by profiles and motion resolver exist on disk', () => {
    for (const skinMeta of CHARACTER_SKIN_OPTIONS) {
      const forms: CharacterFormIndex[] = isDualFormSkin(skinMeta.value) ? [0, 1] : [0];
      for (const form of forms) {
        const profile = getVrmCharacterProfile(skinMeta.value, form);
        for (const prop of profile.props) {
          const diskPath = path.join(PUBLIC_DIR, prop.url.replace(/^\//, ''));
          assert.ok(fs.existsSync(diskPath), `Missing prop GLB ${prop.url} for ${skinMeta.value} form ${form}`);
          const glb = parseGlb(diskPath);
          assert.ok(glb.byteLength > 200, `Empty/corrupt prop GLB ${prop.url}`);
        }
      }
    }

    // Idle should NOT trigger storm mode; dramatic Aura Poses SHOULD trigger storm mode
    assert.equal(resolveVrmMotion({}).capeStorm, false);
    assert.equal(resolveVrmMotion({ isSpeaking: true }).capeStorm, false);
    for (const pose of AURA_POSE_OPTIONS) {
      const m = resolveVrmMotion({ auraPose: pose.value });
      const vrmaPath = path.join(PUBLIC_DIR, m.vrmaUrl.replace(/^\//, ''));
      assert.ok(fs.existsSync(vrmaPath), `Missing VRMA file ${m.vrmaUrl}`);
      if (pose.value !== 'none') {
        assert.equal(m.capeStorm, true, `Aura pose ${pose.value} should trigger capeStorm`);
      }
    }
    for (const emote of AURA_EMOTE_OPTIONS) {
      const m = resolveVrmMotion({ auraEmote: emote.value });
      const vrmaPath = path.join(PUBLIC_DIR, m.vrmaUrl.replace(/^\//, ''));
      assert.ok(fs.existsSync(vrmaPath), `Missing VRMA file ${m.vrmaUrl}`);
    }
  });

  it('keeps active VRoid primitives merged (<= 25 per VRM), villager_cape.glb rigged, raiden_ring.glb monotonic 360-deg, and face/arm props calibrated', () => {
    // 1. All active VRMs must have merged primitives (<= 25 total primitives instead of 63-147 unmerged hair strands)
    for (const vrmUrl of Object.keys(VERIFIED_VRM_GENDER)) {
      const diskPath = path.join(PUBLIC_DIR, vrmUrl.replace(/^\//, ''));
      const glb = parseGlb(diskPath);
      const totalPrims = (glb.json.meshes ?? []).reduce(
        (sum, m) => sum + (m.primitives?.length ?? 0),
        0
      );
      assert.ok(
        totalPrims <= 25,
        `VRM ${vrmUrl} has ${totalPrims} primitives (> 25) — merge same-material primitives to prevent switch/render lag`
      );
    }

    // 2. Default Villager animated cape GLB must exist with 13-bone rig & AN_Cape_Flow + AN_Cape_Storm
    const villagerCape = parseGlb(path.join(PUBLIC_DIR, 'models/props/villager_cape.glb'));
    assert.equal(villagerCape.json.skins?.[0]?.joints?.length, 13);
    assert.ok(villagerCape.json.animations?.some((a) => a.name === 'AN_Cape_Flow'));
    assert.ok(villagerCape.json.animations?.some((a) => a.name === 'AN_Cape_Storm'));

    // 3. Raiden Shogun Chakra Desiderata ring must rotate smoothly 360° with zero Euler-wrap snap
    const ring = parseGlb(path.join(PUBLIC_DIR, 'models/props/raiden_ring.glb'));
    const ringAnim = ring.json.animations?.find((a) => a.name === 'AN_Cape_Flow');
    assert.ok(ringAnim, 'raiden_ring.glb missing AN_Cape_Flow');
    const rotCh = ringAnim?.channels?.find(
      (c) => c.target.path === 'rotation' && ring.json.nodes?.[c.target.node ?? -1]?.name === 'Mover'
    );
    assert.ok(rotCh, 'raiden_ring.glb missing Mover rotation channel');
    if (rotCh && ringAnim) {
      const outAcc = ring.json.accessors?.[ringAnim.samplers?.[rotCh.sampler]?.output ?? -1];
      const bv = ring.json.bufferViews?.[outAcc?.bufferView ?? -1];
      assert.ok(outAcc && bv, 'Invalid raiden_ring rotation accessor');
      if (outAcc && bv) {
        const arr = new Float32Array(
          ring.bin.buffer,
          ring.bin.byteOffset + (bv.byteOffset ?? 0) + (outAcc.byteOffset ?? 0),
          (outAcc.count ?? 0) * 4
        );
        for (let i = 0; i < (outAcc.count ?? 0); i++) {
          let deg = (2 * Math.atan2(arr[i * 4 + 2], arr[i * 4 + 3]) * 180) / Math.PI;
          if (deg > 0.01) deg -= 360;
          const expected = -(i / ((outAcc.count ?? 1) - 1)) * 360;
          const err = Math.min(
            Math.abs(deg - expected),
            Math.abs(deg - (expected + 360)),
            Math.abs(deg - (expected - 360))
          );
          assert.ok(err < 1.0, `raiden_ring frame ${i} rotation glitch: got ${deg.toFixed(1)}°, expected ${expected.toFixed(1)}°`);
        }
      }
    }

    // 4. Nezuko bamboo muzzle must sit at mouth height (Y < 0.035 in glTF Y-up), NOT eye height (0.055)
    const nezukoHead = parseGlb(path.join(PUBLIC_DIR, 'models/props/nezuko_f0_head.glb'));
    const bambooMesh = nezukoHead.json.meshes?.find((m) => m.name === 'SM_Bamboo_Tube');
    const bambooPosAcc = nezukoHead.json.accessors?.[bambooMesh?.primitives?.[0]?.attributes?.POSITION ?? -1];
    assert.ok(bambooPosAcc?.min && bambooPosAcc?.max, 'Missing bamboo bounds');
    if (bambooPosAcc?.min && bambooPosAcc?.max) {
      const midY = (bambooPosAcc.min[1] + bambooPosAcc.max[1]) / 2;
      assert.ok(midY < 0.03, `Nezuko bamboo tube too high (Y=${midY.toFixed(3)}m >= 0.03m — covers eyes instead of mouth!)`);
    }

    // 5. Astolfo uses left (+X) & right (-X) forearm-aligned gauntlets (not vertical Z chimneys)
    const astolfo = getVrmCharacterProfile('astolfo', 0);
    assert.ok(astolfo.props.some((p) => p.url.endsWith('/astolfo_gauntlet.glb') && p.bone === 'leftLowerArm'));
    assert.ok(astolfo.props.some((p) => p.url.endsWith('/astolfo_gauntlet_r.glb') && p.bone === 'rightLowerArm'));
    const gauntletL = parseGlb(path.join(PUBLIC_DIR, 'models/props/astolfo_gauntlet.glb'));
    const cuffMesh = gauntletL.json.meshes?.find((m) => m.name === 'SM_Gauntlet_Cuff');
    const cuffAcc = gauntletL.json.accessors?.[cuffMesh?.primitives?.[0]?.attributes?.POSITION ?? -1];
    assert.ok(cuffAcc?.min && cuffAcc?.max);
    if (cuffAcc?.min && cuffAcc?.max) {
      const spanX = cuffAcc.max[0] - cuffAcc.min[0];
      const spanY = cuffAcc.max[1] - cuffAcc.min[1];
      assert.ok(spanX > spanY, `Astolfo gauntlet should extend along forearm X (${spanX.toFixed(3)}) > vertical Y (${spanY.toFixed(3)})`);
    }

    // 6. All CHARACTER_SKIN_OPTIONS shirtColor defaults must be valid server SHIRT_COLORS
    const validShirts = new Set<string>(SHIRT_COLORS);
    for (const skinMeta of CHARACTER_SKIN_OPTIONS) {
      if (skinMeta.shirtColor) {
        assert.ok(
          validShirts.has(skinMeta.shirtColor),
          `Skin ${skinMeta.value} has invalid shirtColor ${skinMeta.shirtColor} not in SHIRT_COLORS`
        );
      }
    }
  });

  it('prunes all banned/legacy VRM binaries from disk and keeps only the 10 verified active VRMs', () => {
    for (const bannedUrl of BANNED_VRM_FILES) {
      const diskPath = path.join(PUBLIC_DIR, bannedUrl.replace(/^\//, ''));
      assert.equal(
        fs.existsSync(diskPath),
        false,
        `Banned/unused VRM binary must not remain on disk: ${diskPath}`
      );
    }

    const vrmDir = path.join(PUBLIC_DIR, 'models/vrm');
    const onDiskVrms = (fs.readdirSync(vrmDir) as string[])
      .filter((name: string) => name.toLowerCase().endsWith('.vrm'))
      .map((name: string) => `/models/vrm/${name}`)
      .sort();

    const expectedVrms = Object.keys(VERIFIED_VRM_GENDER).sort();
    assert.deepEqual(
      onDiskVrms,
      expectedVrms,
      'client/public/models/vrm/ must contain exactly the 10 verified active VRM binaries'
    );
  });

  it('prevents double-layer cape poke-through, aligns +Y hand weapons, and derives monotonic Default Villager dynamic triplets', () => {
    // 1. All 7 double-layer capes must use single-sided cloth materials (outer facing +Y, inner facing -Y)
    const doubleLayerCapes = [
      'uchiha_cape.glb',
      'sjw_cape.glb',
      'jotaro_chain.glb',
      'megumin_cape.glb',
      'astolfo_cape.glb',
      'nezuko_cape.glb',
      'kurumi_f0_cape.glb',
    ];
    for (const file of doubleLayerCapes) {
      const glb = parseGlb(path.join(PUBLIC_DIR, 'models/props', file));
      const clothMats = (glb.json.materials ?? []).filter((m) =>
        /Outer|Inner|Lining|Astral|CapeBlack|CapeCrimson|CapeNavy|CapeWhite|HaoriDark|HaoriPink|Coat|Crimson/i.test(
          m.name ?? ''
        ) && !/Collar|Bow|Shoulder/i.test(m.name ?? '')
      );
      assert.ok(clothMats.length >= 2, `${file} expected >=2 single-sided double-layer cloth materials`);
      for (const m of clothMats) {
        assert.notEqual(
          m.doubleSided,
          true,
          `${file} material ${m.name} must be single-sided to prevent inner/outer poke-through`
        );
      }
    }

    // 2. All 7 +Y-authored hand weapons must mount with corrective rotation so they never pierce legs
    const rotatedWeaponChecks: Array<{ skin: CharacterSkinId; file: string }> = [
      { skin: 'megumin', file: 'megumin_staff.glb' },
      { skin: 'saber_artoria', file: 'saber_excalibur.glb' },
      { skin: 'raiden_shogun', file: 'raiden_katana.glb' },
      { skin: 'yor_forger', file: 'yor_stiletto.glb' },
      { skin: 'frieren', file: 'frieren_staff.glb' },
      { skin: 'asuna_yuuki', file: 'asuna_rapier.glb' },
      { skin: 'hu_tao', file: 'hutao_homa.glb' },
    ];
    for (const { skin, file } of rotatedWeaponChecks) {
      const profile = getVrmCharacterProfile(skin, 0);
      const mounts = profile.props.filter((p) => p.url.endsWith('/' + file));
      assert.ok(mounts.length > 0, `Missing ${file} on ${skin}`);
      for (const mount of mounts) {
        assert.ok(
          mount.rotation && (mount.rotation[0] !== 0 || mount.rotation[2] !== 0),
          `${file} on ${skin} must have corrective hand rotation`
        );
      }
    }

    // 3. Default Villager dynamic triplets must remain monotonic (dark < mid < light) across dark & light skin tones
    const lumOf = (hex: string): number => {
      const h = hex.replace('#', '');
      return 0.299 * parseInt(h.slice(0, 2), 16) + 0.587 * parseInt(h.slice(2, 4), 16) + 0.114 * parseInt(h.slice(4, 6), 16);
    };
    for (const skinHex of ['#fde2c4', '#8d5524', '#5c3824']) {
      for (const shirtHex of ['#e11d48', '#2563eb']) {
        const p = getVrmCharacterProfile('none', 0, shirtHex, skinHex);
        assert.ok(p.hair, 'Default Villager should have a clean natural hair palette');
        assert.ok(p.skin && lumOf(p.skin.dark) < lumOf(p.skin.mid) && lumOf(p.skin.mid) < lumOf(p.skin.light), `Non-monotonic villager skin triplet for ${skinHex}`);
        assert.ok(p.tops && lumOf(p.tops.dark) < lumOf(p.tops.mid) && lumOf(p.tops.mid) < lumOf(p.tops.light), `Non-monotonic villager shirt triplet for ${shirtHex}`);
      }
    }
  });

  it('serves all 25 standalone Full-Anime Blender 5.3 GLBs with all 16 NLA clips, zero active bone scale keyframes, and hybrid exceptions for Miku & Rimuru Slime', () => {
    const standaloneEntries: Array<{ skin: CharacterSkinId; form: CharacterFormIndex; modelUrl: string }> = [];

    for (const skinMeta of CHARACTER_SKIN_OPTIONS) {
      const skin = skinMeta.value;
      const forms: CharacterFormIndex[] = isDualFormSkin(skin) ? [0, 1] : [0];
      for (const form of forms) {
        const isHybridException =
          skin === 'hatsune_miku' || (skin === 'rimuru_tempest' && form === 0);
        const preferBlender = shouldPreferStandaloneBlenderModel(skin, form);

        if (isHybridException) {
          assert.equal(
            preferBlender,
            false,
            `Hybrid exception ${skin} form ${form} must NOT prefer standalone Blender GLB`
          );
          continue;
        }

        assert.equal(
          preferBlender,
          true,
          `${skin} form ${form} must prefer standalone Full-Anime Blender GLB`
        );

        const modelUrl = getBlenderAnimeModelPath(skin, form);
        assert.ok(modelUrl, `Missing Blender GLB path for ${skin} form ${form}`);
        if (modelUrl) {
          standaloneEntries.push({ skin, form, modelUrl });
        }
      }
    }

    assert.equal(
      standaloneEntries.length,
      25,
      `Expected exactly 25 standalone Full-Anime Blender GLBs, got ${standaloneEntries.length}`
    );

    for (const { skin, form, modelUrl } of standaloneEntries) {
      const diskPath = path.join(PUBLIC_DIR, modelUrl.replace(/^\//, ''));
      assert.ok(fs.existsSync(diskPath), `Missing standalone Blender GLB at ${diskPath}`);
      const glb = parseGlb(diskPath);

      const sizeMb = glb.byteLength / (1024 * 1024);
      assert.ok(
        sizeMb <= 4.0,
        `${modelUrl} too heavy (${sizeMb.toFixed(2)} MB > 4.0 MB)`
      );

      const anims = glb.json.animations ?? [];
      for (const clipName of BLENDER_ANIME_CLIP_NAMES) {
        if (clipName === 'AN_Emote_Excalibur' && skin !== 'saber_artoria') {
          continue;
        }
        const anim = anims.find((a) => a.name === clipName);
        assert.ok(anim, `${modelUrl} missing required NLA animation clip ${clipName}`);
        if (!anim) continue;

        let activeScaleChannels = 0;
        for (const ch of anim.channels ?? []) {
          const sampler = anim.samplers?.[ch.sampler];
          const keyCount = sampler ? (glb.json.accessors?.[sampler.input]?.count ?? 0) : 0;
          if (ch.target.path === 'scale' && keyCount > 2) {
            activeScaleChannels++;
          }
        }
        assert.equal(
          activeScaleChannels,
          0,
          `${modelUrl} ${clipName} must have 0 active bone scale keyframes`
        );
      }

      const allNames = [
        ...(glb.json.meshes ?? []).map((m) => m.name ?? ''),
        ...(glb.json.materials ?? []).map((m) => m.name ?? ''),
      ];

      // Kurumi F0: pure huaxu.app Astral Dress — ZERO cape/zafkiel/halo/gun/musket/flintlock
      if (skin === 'kurumi_tokisaki' && form === 0) {
        for (const name of allNames) {
          assert.doesNotMatch(
            name,
            /cape|zafkiel|halo|gun|musket|flintlock/i,
            `Pure huaxu.app Kurumi F0 must not contain unwanted mesh/material: ${name}`
          );
        }
      }

      // Kurumi F1: ZERO pocky
      if (skin === 'kurumi_tokisaki' && form === 1) {
        for (const name of allNames) {
          assert.doesNotMatch(
            name,
            /pocky/i,
            `Kurumi F1 must not contain pocky mesh/material: ${name}`
          );
        }
      }

      // Default Villager: preserves MAT_Shirt & MAT_Skin for runtime dynamic tinting
      if (skin === 'none') {
        const matNames = (glb.json.materials ?? []).map((m) => m.name ?? '');
        assert.ok(
          matNames.some((n) => n === 'MAT_Shirt' || n.toLowerCase().includes('mat_shirt')),
          `villager_default.glb must preserve MAT_Shirt (got: ${matNames.join(', ')})`
        );
        assert.ok(
          matNames.some((n) => n === 'MAT_Skin' || n.toLowerCase().includes('mat_skin')),
          `villager_default.glb must preserve MAT_Skin (got: ${matNames.join(', ')})`
        );
      }
    }
  });
});
