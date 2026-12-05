import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { createPortal, useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import type {
  AccessoryStyle,
  AuraEmoteId,
  AuraPoseId,
  CharacterFormIndex,
  CharacterSkinId,
  HatStyle,
  PlayerAppearance,
} from '../../types/game';
import { cloneNormalizedGlb } from './glbModels';
import {
  getBlenderTargetHeight,
  LEGACY_CLIP_FALLBACKS,
  resolveBlenderAnimationClip,
  type BlenderAnimeClipName,
} from './blenderAnimeModels';
import { getRigCategory } from './threeRig/faceAndOutfitPainter';
import { applyFresnelRim, getToonGradientMap } from './threeRig/toonShaders';
import { deriveScarfColor, useSceneAssets } from './sceneAssets';
import { AccessoryMesh } from './ClassicCharacterRig';
import {
  BlenderAccessory3D,
  resolveBodyAccessoryId,
  resolveHatAccessoryId,
} from './BlenderAccessories3D';
import { AuraEffects3D } from './AuraEffects3D';
import { applyRealtimeClothWind } from './clothWindPhysics';

export interface BlenderAvatar3DProps {
  modelUrl: string;
  appearance: PlayerAppearance;
  characterForm?: CharacterFormIndex;
  isGhost?: boolean;
  isWerewolfAlly?: boolean;
  isRevealedMayor?: boolean;
  isSilenced?: boolean;
  isSpeaking?: boolean;
  reducedMotion?: boolean;
  seatPhase?: number;
  previewMode?: boolean;
}

const FADE_DURATION = 0.22;

// Module-level scratch math objects for zero-allocation world angularVelocityY tracking
const _avatarWorldQuat = new THREE.Quaternion();
const _avatarWorldFwd = new THREE.Vector3();

const GALE_WIND_EMOTES = new Set<string>([
  'piccolo_flex',
  'monarch_domain',
  'sjw_arise_shadow',
  'batman_dark_knight',
  'megumin_explosion',
  'gohan_beast_cannon',
  'raiden_musou_slash',
  'saber_excalibur_oath',
  'jotaro_star_platinum',
  'piccolo_special_beam',
]);

const STRONG_WIND_EMOTES = new Set<string>([
  'swag_walk',
  'heartburn_float',
  'gojo_infinite_void',
  'uchiha_susanoo',
  'aizen_kurohitsugi',
  'frieren_zoltraak',
  'kurumi_zafkiel_time',
  'makima_bang',
  'asuna_starburst_flash',
  'yor_thorn_dance',
  'nezuko_bakketsu_bloom',
  'kurumi_form_shift',
  'rimuru_form_shift',
  'nezuko_form_shift',
]);

function resolveClothWindIntensity(
  auraEmote: AuraEmoteId,
  auraPose: AuraPoseId,
  isGhost: boolean
): number {
  if (isGhost) return 0.42;
  if (auraEmote && auraEmote !== 'none') {
    if (GALE_WIND_EMOTES.has(auraEmote)) return 1.25;
    if (STRONG_WIND_EMOTES.has(auraEmote)) return 1.0;
    return 0.55;
  }
  if (auraPose && auraPose !== 'none') {
    return auraPose === 'piccolo_aura' || auraPose === 'monarch_arise'
      ? 1.05
      : 0.85;
  }
  return 0.28;
}

function isOutlineMeshOrMaterial(
  mesh: THREE.Mesh,
  mat: THREE.Material
): boolean {
  const meshName = mesh.name.toLowerCase();
  const matName = mat.name.toLowerCase();
  return (
    mat.side === THREE.BackSide ||
    meshName.includes('outline') ||
    matName.includes('outline')
  );
}

function isTransparentHaloMeshOrMaterial(
  mesh: THREE.Mesh,
  mat: THREE.Material
): boolean {
  const combined = `${mesh.name} ${mat.name}`.toLowerCase();
  return (
    combined.includes('zafkiel') ||
    combined.includes('halo') ||
    combined.includes('chakra') ||
    combined.includes('backring') ||
    combined.includes('bootao')
  );
}

function findMatchingClip(
  animations: THREE.AnimationClip[],
  targetName: BlenderAnimeClipName,
  isEmoteActive = false
): THREE.AnimationClip | null {
  if (!animations || animations.length === 0) return null;
  const exact = animations.find((c) => c.name === targetName);
  if (exact) return exact;

  const lower = targetName.toLowerCase();
  const ci = animations.find((c) => c.name.toLowerCase() === lower);
  if (ci) return ci;

  let fallbackKey: string | undefined = LEGACY_CLIP_FALLBACKS[targetName];
  for (let hop = 0; hop < 2 && fallbackKey; hop++) {
    const legacyExact = animations.find((c) => c.name === fallbackKey);
    if (legacyExact) return legacyExact;
    const legacyLower = fallbackKey.toLowerCase();
    const legacyCi = animations.find(
      (c) => c.name.toLowerCase() === legacyLower
    );
    if (legacyCi) return legacyCi;
    fallbackKey = LEGACY_CLIP_FALLBACKS[fallbackKey as BlenderAnimeClipName];
  }

  // Graceful fallback for standalone 5-clip GLBs when an emote is triggered
  if (isEmoteActive) {
    const spin = animations.find(
      (c) =>
        c.name === 'AN_Emote_SpinDance' ||
        c.name.toLowerCase() === 'an_emote_spindance'
    );
    if (spin) return spin;
  }

  const idle = animations.find(
    (c) =>
      c.name === 'AN_Idle' ||
      c.name.toLowerCase() === 'an_idle' ||
      c.name.toLowerCase() === 'idle'
  );
  return idle ?? animations[0] ?? null;
}

export const BlenderAvatar3D: React.FC<BlenderAvatar3DProps> = React.memo(
  ({
    modelUrl,
    appearance,
    characterForm: propCharacterForm,
    isGhost = false,
    isWerewolfAlly = false,
    isRevealedMayor = false,
    isSilenced = false,
    isSpeaking = false,
    reducedMotion = false,
    seatPhase = 0,
  }) => {
    const gltf = useGLTF(modelUrl);
    const sceneAssets = useSceneAssets();

    const shirtColor = appearance.shirtColor || '#2563eb';
    const hatStyle: HatStyle = appearance.hatStyle || 'none';
    const hatColor = appearance.hatColor || '#1e293b';
    const skinColor = appearance.skinColor || '#f5cba7';
    const accessory: AccessoryStyle = appearance.accessory || 'none';
    const characterSkin: CharacterSkinId = appearance.characterSkin || 'none';
    const characterForm: CharacterFormIndex =
      propCharacterForm ?? appearance.characterForm ?? 0;
    const auraPose: AuraPoseId = appearance.auraPose || 'none';
    const auraEmote: AuraEmoteId = appearance.auraEmote || 'none';

    const category = getRigCategory(characterSkin);
    const isChibi = category === 'chibi_female';
    const isHeroic = category === 'heroic_male';
    const isVillager = category === 'stylized_villager';

    const targetHeight = useMemo(
      () => getBlenderTargetHeight(characterSkin, characterForm),
      [characterSkin, characterForm]
    );

    const normalized = useMemo(
      () => cloneNormalizedGlb(modelUrl, gltf.scene, targetHeight),
      [modelUrl, gltf.scene, targetHeight]
    );

    // Cache attachment bones for bone-parented Blender accessories via createPortal
    const { headBone, upperChestBone } = useMemo(() => {
      let head: THREE.Object3D | null = null;
      let upperChest: THREE.Object3D | null = null;
      normalized.scene.traverse((obj) => {
        if (!head && obj.name === 'J_Bip_C_Head') {
          head = obj;
        } else if (!upperChest && obj.name === 'J_Bip_C_UpperChest') {
          upperChest = obj;
        }
      });
      return { headBone: head, upperChestBone: upperChest };
    }, [normalized.scene]);

    const capeColor = useMemo(() => deriveScarfColor(shirtColor), [shirtColor]);
    const hatAccessoryId = resolveHatAccessoryId(hatStyle);
    const bodyAccessoryId = resolveBodyAccessoryId(accessory);
    const rimColor = isChibi
      ? '#fff1f2'
      : isHeroic
        ? '#bae6fd'
        : '#fef3c7';
    const crownHeadOffsetY = isVillager ? 0 : isChibi ? 0.025 : 0.065;
    const wolfEarsHeadOffsetY = isVillager ? 0 : isChibi ? 0.02 : 0.06;

    // Upgrade materials for 3-band Anime Cel-Shading (Chibi), Semi-Toon PBR Fresnel (Heroic),
    // dynamic villager tinting (MAT_Shirt / MAT_Skin), and ghost mode.
    useLayoutEffect(() => {
      const createdMaterials: THREE.Material[] = [];
      const originalMaterials = new Map<
        THREE.Mesh,
        THREE.Material | THREE.Material[]
      >();
      const ghostMat = sceneAssets?.materials.ghost ?? null;
      const toonGradient = getToonGradientMap();

      const processMaterial = (
        mesh: THREE.Mesh,
        srcMat: THREE.Material
      ): THREE.Material => {
        if (isGhost && ghostMat) {
          return ghostMat;
        }
        if (isOutlineMeshOrMaterial(mesh, srcMat)) {
          return srcMat;
        }

        const std = srcMat as THREE.MeshStandardMaterial;

        // Keep transparent halos (e.g. Kurumi Zafkiel clock) as unlit glowing MeshBasicMaterial
        if (isTransparentHaloMeshOrMaterial(mesh, srcMat)) {
          const haloMat = new THREE.MeshBasicMaterial({
            name: srcMat.name,
            color: std.color ? std.color.clone() : new THREE.Color('#ffffff'),
            map: std.map ?? null,
            transparent: true,
            opacity: std.opacity ?? 1,
            side: THREE.DoubleSide,
            depthWrite: false,
            toneMapped: false,
          });
          createdMaterials.push(haloMat);
          return haloMat;
        }

        const matName = srcMat.name || '';
        const isShirtMat =
          isVillager &&
          (matName === 'MAT_Shirt' || matName.toLowerCase().includes('mat_shirt'));
        const isSkinMat =
          isVillager &&
          (matName === 'MAT_Skin' || matName.toLowerCase().includes('mat_skin'));

        // Cohesive 3-band Anime Cel-Shading (MeshToonMaterial + controlled Fresnel Rim)
        // for Chibi, Heroic Male, and Stylized Villager non-outline meshes.
        const baseColor = isShirtMat
          ? new THREE.Color(shirtColor)
          : isSkinMat
            ? new THREE.Color(skinColor)
            : std.color
              ? std.color.clone()
              : new THREE.Color('#ffffff');

        const isAnimeFaceOrSkin =
          !isVillager &&
          /_face_00_skin|_skin|_face$/i.test(matName) &&
          !/eyelash|eyeline|brow|mouth|eyewhite|eyeiris|eyehighlight/i.test(
            matName
          );
        const hasAlphaCutout = (std.alphaTest ?? 0) > 0;

        const toon = new THREE.MeshToonMaterial({
          name: srcMat.name,
          color: baseColor,
          map: std.map ?? null,
          gradientMap: toonGradient,
          emissive: isAnimeFaceOrSkin
            ? new THREE.Color('#201614')
            : std.emissive
              ? std.emissive.clone()
              : new THREE.Color('#000000'),
          emissiveIntensity: isAnimeFaceOrSkin
            ? 0.2
            : (std.emissiveIntensity ?? 0),
          transparent: std.transparent ?? false,
          opacity: std.opacity ?? 1,
          alphaTest: hasAlphaCutout ? std.alphaTest : 0,
          side: hasAlphaCutout
            ? THREE.DoubleSide
            : (std.side ?? THREE.FrontSide),
        });

        const rimColor = isChibi
          ? '#fff1f2'
          : isHeroic
            ? '#bae6fd'
            : '#fef3c7';
        const rimStrength = hasAlphaCutout
          ? 0
          : isAnimeFaceOrSkin
            ? 0.08
            : isChibi
              ? 0.2
              : isHeroic
                ? 0.22
                : 0.18;
        if (rimStrength > 0) {
          applyFresnelRim(toon, rimColor, rimStrength, 3.2);
        }
        createdMaterials.push(toon);
        return toon;
      };

      normalized.scene.traverse((obj) => {
        if (!(obj as THREE.Mesh).isMesh) return;
        const mesh = obj as THREE.Mesh;
        originalMaterials.set(mesh, mesh.material);
        mesh.castShadow = !isGhost;
        mesh.receiveShadow = !isGhost;

        if (Array.isArray(mesh.material)) {
          mesh.material = mesh.material.map((m) => processMaterial(mesh, m));
        } else if (mesh.material) {
          mesh.material = processMaterial(mesh, mesh.material);
        }
      });

      return () => {
        originalMaterials.forEach((mat, mesh) => {
          mesh.material = mat;
        });
        for (const mat of createdMaterials) {
          mat.dispose();
        }
      };
    }, [
      normalized.scene,
      isGhost,
      isChibi,
      isHeroic,
      isVillager,
      shirtColor,
      skinColor,
      sceneAssets,
    ]);

    // AnimationMixer lifecycle + real-time cloth/wind angular velocity tracking
    const rootGroupRef = useRef<THREE.Group>(null);
    const prevYawRef = useRef<number | null>(null);
    const mixerRef = useRef<THREE.AnimationMixer | null>(null);
    const activeActionRef = useRef<THREE.AnimationAction | null>(null);
    const activeClipNameRef = useRef<string | null>(null);

    useEffect(() => {
      const mixer = new THREE.AnimationMixer(normalized.scene);
      mixerRef.current = mixer;
      activeActionRef.current = null;
      activeClipNameRef.current = null;
      prevYawRef.current = null;

      return () => {
        mixer.stopAllAction();
        mixer.uncacheRoot(normalized.scene);
        mixerRef.current = null;
        activeActionRef.current = null;
        activeClipNameRef.current = null;
        prevYawRef.current = null;
      };
    }, [normalized.scene]);

    const targetClipName = useMemo(
      () =>
        resolveBlenderAnimationClip({
          auraEmote,
          auraPose,
          isSpeaking,
          isGhost,
        }),
      [auraEmote, auraPose, isSpeaking, isGhost]
    );

    // Smooth crossfade between clips
    useEffect(() => {
      const mixer = mixerRef.current;
      if (!mixer) return;

      const clip = findMatchingClip(
        gltf.animations,
        targetClipName,
        auraEmote !== 'none'
      );
      if (!clip) return;

      if (activeClipNameRef.current === clip.name && activeActionRef.current) {
        return;
      }

      const nextAction = mixer.clipAction(clip);
      nextAction.reset();
      nextAction.setLoop(THREE.LoopRepeat, Infinity);
      nextAction.clampWhenFinished = false;
      nextAction.enabled = true;

      const isEmoteActive = auraEmote !== 'none';
      const isIdleOrTalk =
        !isEmoteActive &&
        (clip.name === 'AN_Idle' || clip.name === 'AN_Talk');
      const fadeDuration = isEmoteActive ? 0.14 : FADE_DURATION;

      const prevAction = activeActionRef.current;
      if (prevAction && prevAction !== nextAction) {
        prevAction.fadeOut(fadeDuration);
        if (isEmoteActive) {
          nextAction.time = 0;
        }
        nextAction.fadeIn(fadeDuration).play();
      } else {
        // Apply seatPhase stagger ONLY to Idle/Talk; beat-synced emotes & poses start cleanly at beat 0
        nextAction.time = isIdleOrTalk
          ? (seatPhase * 0.37) % Math.max(clip.duration, 0.1)
          : 0;
        nextAction.play();
      }

      if (reducedMotion) {
        // Evaluate pose immediately even when reducedMotion pauses playback
        mixer.update(0.001);
      }

      activeActionRef.current = nextAction;
      activeClipNameRef.current = clip.name;
    }, [gltf.animations, targetClipName, auraEmote, seatPhase, reducedMotion]);

    const clothWindIntensity = useMemo(
      () => resolveClothWindIntensity(auraEmote, auraPose, isGhost),
      [auraEmote, auraPose, isGhost]
    );

    useFrame((state, rawDelta) => {
      if (typeof document !== 'undefined' && document.hidden) return;
      const mixer = mixerRef.current;
      if (!mixer) return;
      const dt = Math.min(rawDelta, 0.05);
      if (reducedMotion) {
        // Slow down cleanly in reducedMotion mode
        mixer.update(dt * 0.12);
      } else {
        mixer.update(dt);
      }

      // Compute world-space Y angular velocity so dragging/spinning sweeps capes & hair smoothly
      let angularVelocityY = 0;
      if (rootGroupRef.current) {
        rootGroupRef.current.getWorldQuaternion(_avatarWorldQuat);
        _avatarWorldFwd.set(0, 0, 1).applyQuaternion(_avatarWorldQuat);
        const yaw = Math.atan2(_avatarWorldFwd.x, _avatarWorldFwd.z);
        if (prevYawRef.current !== null && dt > 1e-4) {
          let dyaw = yaw - prevYawRef.current;
          if (dyaw > Math.PI) dyaw -= Math.PI * 2;
          else if (dyaw < -Math.PI) dyaw += Math.PI * 2;
          angularVelocityY = dyaw / dt;
        }
        prevYawRef.current = yaw;
      }

      applyRealtimeClothWind(normalized.scene, {
        elapsed: state.clock.elapsedTime,
        dt,
        windIntensity: clothWindIntensity,
        angularVelocityY,
        seatPhase,
        reducedMotion,
      });
    });

    return (
      <group ref={rootGroupRef}>
        <group
          position={[
            normalized.centerOffsetX,
            normalized.yOffset,
            normalized.centerOffsetZ,
          ]}
          scale={normalized.scale}
        >
          <primitive object={normalized.scene} />
        </group>

        {/* Villager Hat (bone-parented to J_Bip_C_Head) */}
        {isVillager &&
          hatAccessoryId &&
          headBone &&
          createPortal(
            <BlenderAccessory3D
              accessoryId={hatAccessoryId}
              primaryColor={
                hatStyle === 'crown' && hatColor === '#1e293b'
                  ? '#f59e0b'
                  : hatColor
              }
              isGhost={isGhost}
              reducedMotion={reducedMotion}
              seatPhase={seatPhase}
              rimColor={rimColor}
            />,
            headBone
          )}

        {/* Villager Cape / Lantern (bone-parented to J_Bip_C_UpperChest) */}
        {isVillager &&
          bodyAccessoryId &&
          upperChestBone &&
          createPortal(
            <BlenderAccessory3D
              accessoryId={bodyAccessoryId}
              primaryColor={
                bodyAccessoryId === 'acc_cape' ? capeColor : '#27272a'
              }
              isGhost={isGhost}
              reducedMotion={reducedMotion}
              seatPhase={seatPhase}
              rimColor={rimColor}
            />,
            upperChestBone
          )}

        {/* Ground Aura Accessories (ember / moon rings stay on floor y=0) */}
        {sceneAssets &&
          (accessory === 'aura_ember' || accessory === 'aura_moon') && (
            <AccessoryMesh
              accessory={accessory}
              assets={sceneAssets}
              accentColor={shirtColor}
              isGhost={isGhost}
              reducedMotion={reducedMotion}
              seatPhase={seatPhase}
              variant="standing"
            />
          )}

        {/* Revealed Mayor Crown (bone-parented to J_Bip_C_Head) */}
        {isRevealedMayor &&
          !(isVillager && hatStyle === 'crown') &&
          headBone &&
          createPortal(
            <BlenderAccessory3D
              accessoryId="hat_crown"
              primaryColor="#f59e0b"
              isGhost={isGhost}
              reducedMotion={reducedMotion}
              seatPhase={seatPhase}
              rimColor={rimColor}
              position={[0, crownHeadOffsetY, 0]}
            />,
            headBone
          )}

        {/* Werewolf Ally Ears (bone-parented to J_Bip_C_Head) */}
        {isWerewolfAlly &&
          headBone &&
          createPortal(
            <BlenderAccessory3D
              accessoryId="status_wolf_ears"
              primaryColor="#3b2f2f"
              isGhost={isGhost}
              reducedMotion={reducedMotion}
              seatPhase={seatPhase}
              rimColor={rimColor}
              position={[0, wolfEarsHeadOffsetY, 0]}
            />,
            headBone
          )}

        {/* Silenced Padlock (bone-parented to J_Bip_C_Head at mouth level) */}
        {isSilenced &&
          headBone &&
          createPortal(
            <BlenderAccessory3D
              accessoryId="status_padlock"
              primaryColor="#f59e0b"
              isGhost={isGhost}
              reducedMotion={reducedMotion}
              seatPhase={seatPhase}
              rimColor={rimColor}
            />,
            headBone
          )}

        {/* Aura & Cinematic 1.1s Transformation FX (suppressed in Idle for pure huaxu.app Kurumi F0) */}
        {!(
          characterSkin === 'kurumi_tokisaki' &&
          characterForm === 0 &&
          auraPose === 'none' &&
          auraEmote === 'none'
        ) && (
          <AuraEffects3D
            characterSkin={characterSkin}
            characterForm={characterForm}
            auraPose={auraPose}
            auraEmote={auraEmote}
            isGhost={isGhost}
            reducedMotion={reducedMotion}
            seatPhase={seatPhase}
            mode="classic"
            showSkinCape={false}
          />
        )}
      </group>
    );
  }
);
