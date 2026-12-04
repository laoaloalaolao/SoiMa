import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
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
import {
  deriveNoseColor,
  deriveScarfColor,
  SceneAssets,
  useSceneAssets,
  useSharedColorMaterial,
} from './sceneAssets';
import { AuraEffects3D } from './AuraEffects3D';
import { useKurumiAssets } from './kurumiAssets';
import { useChibiAnimeAssets } from './chibiAnimeAssets';
import { useChibiFemaleAssets } from './chibiFemaleRosterAssets';
import { useHeroicMaleAssets } from './heroicMaleAssets';

export interface HatMeshProps {
  hatStyle: HatStyle;
  assets: SceneAssets;
  hatMat: THREE.Material;
  isGhost?: boolean;
  showDefaultHair?: boolean;
}

export const HatMesh: React.FC<HatMeshProps> = React.memo(
  ({ hatStyle, assets, hatMat, isGhost = false, showDefaultHair = true }) => {
    const { geometries: g, materials: m } = assets;
    const castShadow = !isGhost;

    switch (hatStyle) {
      case 'beanie':
        return (
          <group>
            <mesh
              position={[0, 0.17, 0]}
              geometry={g.beanieBrim}
              material={hatMat}
              castShadow={castShadow}
            />
            <mesh
              position={[0, 0.22, 0]}
              geometry={g.beanieDome}
              material={hatMat}
              castShadow={castShadow}
            />
            <mesh
              position={[0, 0.49, 0]}
              geometry={g.beaniePom}
              material={hatMat}
              castShadow={castShadow}
            />
          </group>
        );

      case 'witch':
        return (
          <group>
            <mesh
              position={[0, 0.21, 0]}
              geometry={g.witchBrim}
              material={hatMat}
              castShadow={castShadow}
            />
            <mesh
              position={[0, 0.255, 0]}
              geometry={g.witchBand}
              material={isGhost ? m.ghost : m.witchBand}
              castShadow={castShadow}
            />
            <mesh
              position={[0, 0.54, -0.04]}
              rotation={[-0.14, 0, 0]}
              geometry={g.witchCone}
              material={hatMat}
              castShadow={castShadow}
            />
          </group>
        );

      case 'straw':
        return (
          <group>
            <mesh
              position={[0, 0.2, 0]}
              geometry={g.strawBrim}
              material={hatMat}
              castShadow={castShadow}
            />
            <mesh
              position={[0, 0.245, 0]}
              geometry={g.strawBand}
              material={isGhost ? m.ghost : m.strawBand}
              castShadow={castShadow}
            />
            <mesh
              position={[0, 0.31, 0]}
              geometry={g.strawCrown}
              material={hatMat}
              castShadow={castShadow}
            />
          </group>
        );

      case 'crown':
        return (
          <group>
            <mesh
              position={[0, 0.24, 0]}
              geometry={g.crownBand}
              material={isGhost ? m.ghost : m.goldMetal}
              castShadow={castShadow}
            />
            <mesh
              position={[0, 0.34, 0.21]}
              geometry={g.crownSpike}
              material={isGhost ? m.ghost : m.goldMetal}
              castShadow={castShadow}
            />
            <mesh
              position={[0, 0.34, -0.21]}
              geometry={g.crownSpike}
              material={isGhost ? m.ghost : m.goldMetal}
              castShadow={castShadow}
            />
            <mesh
              position={[0.21, 0.34, 0]}
              geometry={g.crownSpike}
              material={isGhost ? m.ghost : m.goldMetal}
              castShadow={castShadow}
            />
            <mesh
              position={[-0.21, 0.34, 0]}
              geometry={g.crownSpike}
              material={isGhost ? m.ghost : m.goldMetal}
              castShadow={castShadow}
            />
            <mesh
              position={[0, 0.24, 0.245]}
              geometry={g.crownGem}
              material={hatMat}
              castShadow={castShadow}
            />
          </group>
        );

      case 'bandana':
        return (
          <group>
            <mesh
              position={[0, 0.14, 0]}
              geometry={g.bandanaWrap}
              material={hatMat}
              castShadow={castShadow}
            />
            <mesh
              position={[0, 0.21, -0.01]}
              geometry={g.bandanaTop}
              material={hatMat}
              castShadow={castShadow}
            />
            <mesh
              position={[0, 0.14, -0.245]}
              geometry={g.bandanaKnot}
              material={hatMat}
              castShadow={castShadow}
            />
            <mesh
              position={[-0.045, 0.05, -0.28]}
              rotation={[0.25, 0, -0.22]}
              geometry={g.bandanaTail}
              material={hatMat}
              castShadow={castShadow}
            />
            <mesh
              position={[0.045, 0.05, -0.28]}
              rotation={[0.25, 0, 0.22]}
              geometry={g.bandanaTail}
              material={hatMat}
              castShadow={castShadow}
            />
          </group>
        );

      case 'wolf_hood':
        return (
          <group>
            <mesh
              position={[0, 0.07, -0.04]}
              geometry={g.wolfHoodCowl}
              material={hatMat}
              castShadow={castShadow}
            />
            <mesh
              position={[0, 0.22, -0.01]}
              geometry={g.wolfHoodTop}
              material={hatMat}
              castShadow={castShadow}
            />
            <mesh
              position={[0, 0.23, 0.22]}
              geometry={g.wolfHoodSnout}
              material={hatMat}
              castShadow={castShadow}
            />
            <mesh
              position={[0, 0.235, 0.3]}
              geometry={g.wolfHoodNose}
              material={isGhost ? m.ghost : m.wolfHoodNose}
              castShadow={castShadow}
            />
            <group position={[-0.17, 0.36, 0.01]} rotation={[0.12, 0, 0.26]}>
              <mesh
                geometry={g.wolfHoodEarOuter}
                material={hatMat}
                castShadow={castShadow}
              />
              <mesh
                position={[0, -0.015, 0.036]}
                geometry={g.wolfHoodEarInner}
                material={isGhost ? m.ghost : m.wolfEarInner}
              />
            </group>
            <group position={[0.17, 0.36, 0.01]} rotation={[0.12, 0, -0.26]}>
              <mesh
                geometry={g.wolfHoodEarOuter}
                material={hatMat}
                castShadow={castShadow}
              />
              <mesh
                position={[0, -0.015, 0.036]}
                geometry={g.wolfHoodEarInner}
                material={isGhost ? m.ghost : m.wolfEarInner}
              />
            </group>
          </group>
        );

      case 'horns':
        return (
          <group>
            <mesh
              position={[0, 0.165, 0]}
              geometry={g.hornBand}
              material={isGhost ? m.ghost : m.hornBand}
              castShadow={castShadow}
            />
            <group position={[-0.2, 0.25, 0.05]} rotation={[0.2, 0, 0.56]}>
              <mesh
                geometry={g.hornBase}
                material={hatMat}
                castShadow={castShadow}
              />
              <mesh
                position={[-0.04, 0.16, 0.04]}
                rotation={[0.22, 0, -0.45]}
                geometry={g.hornTip}
                material={hatMat}
                castShadow={castShadow}
              />
            </group>
            <group position={[0.2, 0.25, 0.05]} rotation={[0.2, 0, -0.56]}>
              <mesh
                geometry={g.hornBase}
                material={hatMat}
                castShadow={castShadow}
              />
              <mesh
                position={[0.04, 0.16, 0.04]}
                rotation={[0.22, 0, 0.45]}
                geometry={g.hornTip}
                material={hatMat}
                castShadow={castShadow}
              />
            </group>
          </group>
        );

      case 'none':
      default:
        if (!showDefaultHair) return null;
        return (
          <group>
            <mesh
              position={[0, 0.21, -0.01]}
              geometry={g.hairTop}
              material={isGhost ? m.ghost : m.hair}
              castShadow={castShadow}
            />
            <mesh
              position={[0, 0.04, -0.2]}
              geometry={g.hairBack}
              material={isGhost ? m.ghost : m.hair}
              castShadow={castShadow}
            />
            <mesh
              position={[0.08, 0.16, 0.2]}
              geometry={g.hairBangs}
              material={isGhost ? m.ghost : m.hair}
              castShadow={castShadow}
            />
          </group>
        );
    }
  }
);

export interface AccessoryMeshProps {
  accessory?: AccessoryStyle;
  assets: SceneAssets;
  accentColor?: string;
  isGhost?: boolean;
  reducedMotion?: boolean;
  seatPhase?: number;
  variant?: 'seated' | 'standing';
}

export const AccessoryMesh: React.FC<AccessoryMeshProps> = React.memo(
  ({
    accessory = 'none',
    assets,
    accentColor = '#b91c1c',
    isGhost = false,
    reducedMotion = false,
    seatPhase = 0,
    variant = 'seated',
  }) => {
    const capeColor = useMemo(() => deriveScarfColor(accentColor), [accentColor]);
    const capeDynamicMat = useSharedColorMaterial(capeColor, 0.86, 0.06);

    const lanternRef = useRef<THREE.Group>(null);
    const capeRef = useRef<THREE.Group>(null);
    const auraOuterRef = useRef<THREE.Mesh>(null);
    const auraInnerRef = useRef<THREE.Mesh>(null);
    const orbGroupRef = useRef<THREE.Group>(null);

    useFrame((state) => {
      if (typeof document !== 'undefined' && document.hidden) return;
      const t = state.clock.elapsedTime;
      const motion = reducedMotion ? 0.2 : 1;

      if (lanternRef.current) {
        const baseY = variant === 'standing' ? 1.12 : 0.96;
        lanternRef.current.position.y =
          baseY + Math.sin(t * 2.2 + seatPhase) * 0.055 * motion;
        lanternRef.current.rotation.z =
          Math.sin(t * 1.6 + seatPhase) * 0.1 * motion;
        lanternRef.current.rotation.x =
          Math.cos(t * 1.2 + seatPhase) * 0.06 * motion;
      }

      if (capeRef.current) {
        capeRef.current.rotation.x =
          0.12 + Math.sin(t * 1.85 + seatPhase) * 0.055 * motion;
      }

      if (auraOuterRef.current) {
        auraOuterRef.current.rotation.z = t * 0.35 * motion + seatPhase;
      }

      if (auraInnerRef.current) {
        auraInnerRef.current.rotation.z = -t * 0.65 * motion - seatPhase;
      }

      if (orbGroupRef.current) {
        orbGroupRef.current.rotation.y = t * 1.05 * motion + seatPhase;
        orbGroupRef.current.position.y =
          0.55 + Math.sin(t * 2.1 + seatPhase) * 0.1 * motion;
      }
    });

    if (!accessory || accessory === 'none') {
      return null;
    }

    const { geometries: g, materials: m } = assets;
    const castShadow = !isGhost;

    if (accessory === 'lantern') {
      const lx = variant === 'standing' ? 0.56 : 0.52;
      const ly = variant === 'standing' ? 1.12 : 0.96;
      const lz = variant === 'standing' ? 0.28 : 0.24;
      const ironMat = isGhost ? m.ghost : m.lanternIron;
      const glowMat = isGhost ? m.ghost : m.lanternGlow;
      const glassMat = isGhost ? m.ghost : m.lanternGlass;

      return (
        <group ref={lanternRef} position={[lx, ly, lz]}>
          <mesh
            position={[0, 0.18, 0]}
            geometry={g.lanternHook}
            material={ironMat}
          />
          <mesh
            position={[0, 0.12, 0]}
            geometry={g.lanternCap}
            material={ironMat}
            castShadow={castShadow}
          />
          <mesh
            position={[0, -0.095, 0]}
            geometry={g.lanternBase}
            material={ironMat}
            castShadow={castShadow}
          />
          <mesh position={[-0.065, 0.01, -0.065]} geometry={g.lanternPost} material={ironMat} />
          <mesh position={[0.065, 0.01, -0.065]} geometry={g.lanternPost} material={ironMat} />
          <mesh position={[-0.065, 0.01, 0.065]} geometry={g.lanternPost} material={ironMat} />
          <mesh position={[0.065, 0.01, 0.065]} geometry={g.lanternPost} material={ironMat} />
          <mesh
            position={[0, 0.005, 0]}
            geometry={g.lanternCore}
            material={glowMat}
          />
          <mesh
            position={[0, 0.005, 0]}
            geometry={g.lanternGlass}
            material={glassMat}
          />
        </group>
      );
    }

    if (accessory === 'cape') {
      if (!capeDynamicMat) return null;
      const cloakMat = isGhost ? m.ghost : capeDynamicMat;
      const claspMat = isGhost ? m.ghost : m.goldMetal;
      const cy = variant === 'standing' ? 1.38 : 1.24;
      const cz = variant === 'standing' ? -0.16 : -0.22;

      return (
        <group position={[0, cy, cz]}>
          <mesh
            position={[0, 0.02, 0.02]}
            geometry={g.capeClasp}
            material={claspMat}
            castShadow={castShadow}
          />
          <group ref={capeRef} rotation={[0.12, 0, 0]}>
            <mesh
              geometry={g.capeBody}
              material={cloakMat}
              castShadow={castShadow}
              receiveShadow={!isGhost}
            />
          </group>
        </group>
      );
    }

    if (accessory === 'aura_ember' || accessory === 'aura_moon') {
      const isEmber = accessory === 'aura_ember';
      const ringMat = isGhost
        ? m.ghost
        : isEmber
          ? m.auraEmberRing
          : m.auraMoonRing;
      const orbMat = isGhost
        ? m.ghost
        : isEmber
          ? m.auraEmberOrb
          : m.auraMoonOrb;
      const centerZ = variant === 'standing' ? 0.02 : 0.12;

      return (
        <group position={[0, 0, centerZ]}>
          <mesh
            ref={auraOuterRef}
            position={[0, 0.048, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
            geometry={g.accessoryAuraOuter}
            material={ringMat}
          />
          <mesh
            ref={auraInnerRef}
            position={[0, 0.052, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
            geometry={g.accessoryAuraInner}
            material={ringMat}
          />
          <group ref={orbGroupRef} position={[0, 0.55, 0]}>
            <mesh
              position={[0.62, 0.12, 0]}
              geometry={g.accessoryAuraOrb}
              material={orbMat}
            />
            <mesh
              position={[-0.31, 0.34, 0.54]}
              geometry={g.accessoryAuraOrb}
              material={orbMat}
            />
            <mesh
              position={[-0.31, -0.06, -0.54]}
              geometry={g.accessoryAuraOrb}
              material={orbMat}
            />
          </group>
        </group>
      );
    }

    return null;
  }
);

const SKIN_WITH_CAPE = new Set<CharacterSkinId>([
  'piccolo',
  'uchiha',
  'sung_jin_woo',
  'gohan',
  'batman',
  'aizen',
]);

const SKIN_WITH_BUILT_IN_CLOAK = new Set<CharacterSkinId>([
  'piccolo',
  'uchiha',
  'sung_jin_woo',
  'gohan',
  'batman',
  'aizen',
  'megumin',
  'makima',
  'frieren',
  'asuna_yuuki',
]);

export interface ClassicCharacterRigProps {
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

const ClassicCharacterRigInner: React.FC<ClassicCharacterRigProps> = ({
  appearance,
  characterForm: propCharacterForm,
  isGhost = false,
  isWerewolfAlly = false,
  isRevealedMayor = false,
  isSilenced = false,
  isSpeaking = false,
  reducedMotion = false,
  seatPhase = 0,
  previewMode = false,
}) => {
  const assets = useSceneAssets();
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

  const isSlimeForm =
    characterSkin === 'rimuru_tempest' && characterForm === 0;
  const kurumiAssets = useKurumiAssets(characterSkin === 'kurumi_tokisaki');
  const chibiAssets = useChibiAnimeAssets(
    (characterSkin === 'rimuru_tempest' && characterForm === 1) ||
      characterSkin === 'astolfo'
  );
  const femaleRosterAssets = useChibiFemaleAssets(characterSkin, characterForm);
  const heroicMaleAssets = useHeroicMaleAssets(characterSkin);
  const isKurumiChibi = characterSkin === 'kurumi_tokisaki' && Boolean(kurumiAssets);
  const isRimuruPenguinChibi =
    characterSkin === 'rimuru_tempest' && characterForm === 1 && Boolean(chibiAssets);
  const isAstolfoChibi = characterSkin === 'astolfo' && Boolean(chibiAssets);
  const isFemaleRosterChibi = Boolean(femaleRosterAssets);
  const isHeroicMale = Boolean(heroicMaleAssets);
  const isCustomChibiHead =
    isKurumiChibi ||
    isRimuruPenguinChibi ||
    isAstolfoChibi ||
    isFemaleRosterChibi ||
    isHeroicMale;
  const isKurumiPreviewStanding =
    previewMode && !isGhost && characterSkin !== 'none' && !isSlimeForm;

  const scarfColor = useMemo(() => deriveScarfColor(shirtColor), [shirtColor]);
  const noseColor = useMemo(() => deriveNoseColor(skinColor), [skinColor]);

  const shirtDynamicMat = useSharedColorMaterial(shirtColor, 0.82, 0.05);
  const hatDynamicMat = useSharedColorMaterial(hatColor, 0.85, 0.06);
  const scarfDynamicMat = useSharedColorMaterial(scarfColor, 0.88, 0.04);
  const skinDynamicMat = useSharedColorMaterial(skinColor, 0.78, 0.02);
  const noseDynamicMat = useSharedColorMaterial(noseColor, 0.8, 0.02);

  const rigGroupRef = useRef<THREE.Group>(null);
  const hipsGroupRef = useRef<THREE.Group>(null);
  const leftLegGroupRef = useRef<THREE.Group>(null);
  const rightLegGroupRef = useRef<THREE.Group>(null);
  const leftKneeGroupRef = useRef<THREE.Group>(null);
  const rightKneeGroupRef = useRef<THREE.Group>(null);
  const torsoRef = useRef<THREE.Group>(null);
  const leftArmGroupRef = useRef<THREE.Group>(null);
  const rightArmGroupRef = useRef<THREE.Group>(null);
  const leftForearmGroupRef = useRef<THREE.Group>(null);
  const rightForearmGroupRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const capeRef = useRef<THREE.Group>(null);
  const slimeGroupRef = useRef<THREE.Group>(null);
  const haloRef = useRef<THREE.Group>(null);
  const companionRef = useRef<THREE.Group>(null);
  const kurumiTwinTailLRef = useRef<THREE.Group>(null);
  const kurumiTwinTailRRef = useRef<THREE.Group>(null);
  const kurumiLooseHairRef = useRef<THREE.Group>(null);
  const astolfoTailLRef = useRef<THREE.Group>(null);
  const astolfoTailRRef = useRef<THREE.Group>(null);
  const astolfoBunnyEarsRef = useRef<THREE.Group>(null);

  const isStandingPose =
    auraPose !== 'none' || auraEmote !== 'none' || isSlimeForm || isKurumiPreviewStanding;
  const rigZ = !isGhost && isStandingPose ? (previewMode ? 0 : 0.32) : 0;

  useFrame((state) => {
    if (typeof document !== 'undefined' && document.hidden) {
      return;
    }

    const t = state.clock.elapsedTime;
    const motion = reducedMotion ? 0.2 : 1;

    // 1. Base pose kinematics
    let rigY = 0;
    let hipsY = isStandingPose ? 0.84 : 0.55;

    let legLX = isStandingPose ? 0.03 : -1.42;
    let legLY = 0;
    let legLZ = isStandingPose ? -0.05 : 0;
    let kneeLX = isStandingPose ? 0.04 : 1.42;

    let legRX = isStandingPose ? 0.03 : -1.42;
    let legRY = 0;
    let legRZ = isStandingPose ? 0.05 : 0;
    let kneeRX = isStandingPose ? 0.04 : 1.42;

    let torsoRotX = 0;
    let torsoRotY = 0;
    let torsoRotZ = 0;
    let torsoScaleX = 1;
    let torsoScaleY = 1;
    let torsoScaleZ = 1;

    let armLX = -0.32;
    let armLY = 0;
    let armLZ = -0.08;
    let forearmLX = -0.5;
    let forearmLY = 0;
    let forearmLZ = 0.44;

    let armRX = -0.32;
    let armRY = 0;
    let armRZ = 0.08;
    let forearmRX = -0.5;
    let forearmRY = 0;
    let forearmRZ = -0.44;

    let headRotX = 0;
    let headRotY = 0;
    let headRotZ = 0;
    let headY = 0.93;

    let capeRotX = 0.14 + Math.sin(t * 1.85 + seatPhase) * 0.05 * motion;
    let capeRotZ = 0;

    // Graceful default standing showcase poses in Lobby 3D Studio (Kurumi, Rimuru Penguin, Astolfo)
    if (auraPose === 'none' && auraEmote === 'none' && isStandingPose) {
      if (characterSkin === 'kurumi_tokisaki') {
        if (characterForm === 0) {
          torsoRotY = 0.08;
          headRotY = -0.06;
          headRotZ = 0.04;
          armLX = -0.38;
          armLZ = -0.22;
          forearmLX = -0.35;
          forearmLZ = 0.14;
          armRX = -0.48;
          armRZ = 0.24;
          forearmRX = -0.42;
          forearmRZ = -0.14;
        } else {
          torsoRotY = 0.04;
          headRotY = -0.04;
          headRotZ = -0.03;
          armLX = 0.12;
          armLZ = -0.2;
          forearmLX = -0.18;
          forearmLZ = 0.08;
          armRX = 0.12;
          armRZ = 0.2;
          forearmRX = -0.18;
          forearmRZ = -0.08;
        }
      } else if (characterSkin === 'rimuru_tempest' && characterForm === 1) {
        // Adorable shy penguin flipper wave (Image 1)
        headRotZ = 0.08;
        armLX = -0.62;
        armLZ = -0.68;
        forearmLX = -0.55;
        forearmLZ = 0.15;
        armRX = -0.1;
        armRZ = 0.2;
        forearmRX = -0.18;
      } else if (characterSkin === 'astolfo') {
        // Cheerful energetic Saber Maid-Knight stance
        torsoRotY = 0.06;
        headRotZ = -0.06;
        armLX = -0.3;
        armLZ = -0.34;
        forearmLX = -0.45;
        armRX = -0.3;
        armRZ = 0.34;
        forearmRX = -0.45;
      } else if (isFemaleRosterChibi) {
        // Graceful feminine Chibi showcase pose
        torsoRotY = 0.05;
        headRotZ = -0.04;
        armLX = -0.14;
        armLZ = -0.22;
        forearmLX = -0.26;
        armRX = -0.28;
        armRZ = 0.24;
        forearmRX = -0.38;
      } else if (isHeroicMale) {
        // Commanding Heroic Action-Figure stance (broad shoulders, weapons poised)
        torsoRotY = 0.14;
        headRotY = -0.1;
        legLZ = -0.08;
        legRZ = 0.08;
        armLX = -0.22;
        armLZ = -0.26;
        forearmLX = -0.42;
        armRX = -0.36;
        armRZ = 0.26;
        forearmRX = -0.48;
      }
    }

    switch (auraPose) {
      case 'piccolo_aura': {
        rigY = isGhost ? 0 : 0.24 + Math.sin(t * 2.1 + seatPhase) * 0.042 * motion;
        hipsY = 0.84;
        legLX = 0.04;
        legLZ = -0.06;
        kneeLX = 0.05;
        legRX = 0.04;
        legRZ = 0.06;
        kneeRX = 0.05;

        torsoRotY = 0.24;
        torsoRotX = -0.04;

        // Tightly crossed arms across chest
        armLX = -0.72;
        armLY = 0.42;
        armLZ = 0.44;
        forearmLX = -0.48;
        forearmLY = 0.28;
        forearmLZ = 1.15;

        armRX = -0.82;
        armRY = -0.42;
        armRZ = -0.44;
        forearmRX = -0.48;
        forearmRY = -0.28;
        forearmRZ = -1.15;

        // Stoic downward chin + side-glare
        headRotY = -0.24 + Math.sin(t * 0.55 + seatPhase) * 0.04 * motion;
        headRotX = 0.08;
        capeRotX = 0.42 + Math.sin(t * 5.2 + seatPhase) * 0.12 * motion;
        capeRotZ = Math.sin(t * 3.8 + seatPhase) * 0.07 * motion;
        break;
      }

      case 'monarch_arise': {
        rigY = isGhost ? 0 : 0.22 + Math.sin(t * 1.6 + seatPhase) * 0.055 * motion;
        hipsY = 0.84;
        legLX = 0.06;
        legLZ = -0.06;
        kneeLX = 0.06;
        legRX = 0.02;
        legRZ = 0.06;
        kneeRX = 0.06;

        torsoRotY = -0.18;
        torsoRotX = -0.04;

        // Right arm outstretched forward palm-down summoning shadows; left angled back
        armRX = -0.95;
        armRY = -0.14;
        armRZ = -0.16;
        forearmRX = -0.24;
        forearmRZ = 0;

        armLX = 0.38;
        armLY = 0;
        armLZ = -0.24;
        forearmLX = -0.22;
        forearmLZ = 0;

        headRotX = 0.12;
        headRotY = 0.16;
        capeRotX = 0.32 + Math.sin(t * 3.2 + seatPhase) * 0.09 * motion;
        break;
      }

      case 'uchiha_perch': {
        rigY = isGhost ? 0 : 0.06;
        hipsY = 0.62;
        legLX = -0.95;
        legLY = 0.14;
        legLZ = -0.16;
        kneeLX = 1.35;

        legRX = -0.62;
        legRY = -0.22;
        legRZ = 0.22;
        kneeRX = 0.85;

        torsoRotX = 0.26;
        torsoRotY = 0.12;

        // Left forearm braced across knee, right arm tucked back
        armLX = -0.68;
        armLY = 0.18;
        armLZ = 0.22;
        forearmLX = -0.72;
        forearmLZ = 0.34;

        armRX = 0.56;
        armRY = 0;
        armRZ = 0.2;
        forearmRX = -0.4;
        forearmRZ = 0;

        headRotX = -0.14;
        headRotY = -0.1;
        capeRotX = 0.48 + Math.sin(t * 3.4 + seatPhase) * 0.08 * motion;
        break;
      }

      case 'gargoyle_brood': {
        rigY = isGhost ? 0 : 0.08;
        hipsY = 0.78;
        legLX = -0.1;
        legLY = 0.08;
        legLZ = -0.2;
        kneeLX = 0.16;

        legRX = -0.1;
        legRY = -0.08;
        legRZ = 0.2;
        kneeRX = 0.16;

        torsoRotX = 0.1;
        torsoRotY = 0;

        armLX = -0.52;
        armLY = 0.18;
        armLZ = -0.24;
        forearmLX = -0.92;
        forearmLZ = 0.36;

        armRX = -0.52;
        armRY = -0.18;
        armRZ = 0.24;
        forearmRX = -0.92;
        forearmRZ = -0.36;

        headRotX = 0.16;
        headRotY = Math.sin(t * 0.45 + seatPhase) * 0.06 * motion;
        capeRotX = 0.2 + Math.sin(t * 2.1 + seatPhase) * 0.045 * motion;
        break;
      }

      case 'infinity_hover': {
        rigY = isGhost ? 0 : 0.36 + Math.sin(t * 1.6 + seatPhase) * 0.07 * motion;
        hipsY = 0.84;
        legLX = 0.08;
        legLZ = -0.06;
        kneeLX = 0.06;

        legRX = -0.35;
        legRZ = 0.08;
        kneeRX = 0.65;

        torsoRotX = -0.06;
        torsoRotY = -0.12;

        // Right arm raised skyward channeling Limitless orb/sign
        armRX = -2.2;
        armRY = 0;
        armRZ = 0.18;
        forearmRX = -0.24;
        forearmRZ = -0.12;

        armLX = 0.08;
        armLY = 0;
        armLZ = -0.2;
        forearmLX = -0.18;
        forearmLZ = 0;

        headRotZ = 0.12;
        headRotX = -0.08;
        capeRotX = 0.28 + Math.sin(t * 2.4 + seatPhase) * 0.07 * motion;
        break;
      }

      case 'none':
      default: {
        if (auraEmote === 'heartburn_float') {
          rigY = isGhost ? 0 : 0.28 + Math.sin(t * 1.3 + seatPhase) * 0.075 * motion;
          hipsY = 0.82;
          legLX = 0.14;
          legLZ = -0.06;
          kneeLX = 0.24;
          legRX = -0.1;
          legRZ = 0.06;
          kneeRX = 0.36;

          armLX = -0.18;
          armLZ = -0.28;
          forearmLX = -0.32;
          forearmLZ = 0.1;
          armRX = -0.18;
          armRZ = 0.28;
          forearmRX = -0.32;
          forearmRZ = -0.1;
        } else if (auraEmote !== 'none') {
          // All active emotes stand clear of the log seat
          rigY = 0;
          hipsY = 0.8;
          legLX = 0.02;
          legLZ = -0.06;
          kneeLX = 0.06;
          legRX = 0.02;
          legRZ = 0.06;
          kneeRX = 0.06;
        } else {
          rigY = 0;
          hipsY = 0.55;
          headRotY =
            (Math.sin(t * 0.75 + seatPhase) * 0.16 +
              Math.sin(t * 0.31 + seatPhase * 1.7) * 0.08) *
            motion;
          headRotZ = Math.sin(t * 0.55 + seatPhase) * 0.05 * motion;
          headRotX = Math.sin(t * 1.05 + seatPhase) * 0.04 * motion;
        }
        break;
      }
    }

    // 2. Breathing & Speaking
    if (!isGhost) {
      const breath = Math.sin(t * 2.1 + seatPhase) * motion;
      torsoScaleX = 1 + breath * 0.018;
      torsoScaleY = 1 + breath * 0.024;
      torsoScaleZ = 1 + breath * 0.018;

      if (isSpeaking && !reducedMotion) {
        headY += Math.abs(Math.sin(t * 14.5 + seatPhase)) * 0.042;
        headRotX += Math.sin(t * 11.2 + seatPhase) * 0.08;
      }
    } else {
      headRotY = Math.sin(t * 0.85 + seatPhase) * 0.1 * motion;
      headRotZ = Math.sin(t * 1.05 + seatPhase) * 0.06 * motion;
      headRotX += 0.08;
    }

    // 3. Emote animation overlays (layered harmoniously on top of pose)
    let rigRotY = 0;
    if (auraEmote === 'swag_walk') {
      const beat = t * (128 / 60) * Math.PI + seatPhase;
      const bounce = Math.abs(Math.sin(beat)) * motion;
      const groove = Math.sin(beat) * motion;
      hipsY += bounce * 0.038;
      torsoRotZ += groove * 0.095;
      torsoRotY += groove * 0.08;
      headRotX += bounce * 0.12;
      headRotZ -= groove * 0.06;
      if (auraPose === 'none') {
        armLX += groove * 0.18;
        armRX -= groove * 0.18;
      }
    } else if (auraEmote === 'piccolo_flex') {
      const beatCycle = Math.sin(t * (128 / 60) * Math.PI * 0.5 + seatPhase);
      const flare = Math.pow(Math.max(0, beatCycle), 6) * motion;
      torsoScaleX += flare * 0.065;
      torsoScaleY += flare * 0.055;
      torsoScaleZ += flare * 0.065;
      capeRotX += 0.22 * motion + flare * 0.36;
      headRotX -= flare * 0.08;
    } else if (auraEmote === 'heartburn_float') {
      if (auraPose !== 'none' && !isGhost) {
        rigY = Math.min(0.42, rigY + 0.08 + Math.sin(t * 1.3 + seatPhase) * 0.04 * motion);
      }
      headRotY += Math.sin(t * 0.65 + seatPhase) * 0.26 * motion;
      headRotX -= 0.06 * motion;
      torsoRotZ += Math.sin(t * 0.8 + seatPhase) * 0.05 * motion;
      capeRotX += Math.sin(t * 1.4 + seatPhase) * 0.08 * motion;
    } else if (auraEmote === 'monarch_domain') {
      const slowPulse = Math.sin(t * (92 / 60) * Math.PI * 0.5 + seatPhase) * motion;
      torsoScaleX += Math.max(0, slowPulse) * 0.035;
      torsoScaleZ += Math.max(0, slowPulse) * 0.035;
      capeRotX += 0.18 * motion + Math.max(0, slowPulse) * 0.16;
      headRotX += 0.05 * motion;
    } else if (auraEmote === 'tsundere_stomp') {
      const beat = t * (155 / 60) * Math.PI + seatPhase;
      const bounce = Math.abs(Math.sin(beat)) * motion;
      const cycle = ((t * (155 / 60)) / 16 + seatPhase * 0.05) % 1;

      if (cycle < 0.32) {
        // Phase 1: Pouty clenched-fist staredown (matches Natsuki thumbnail)
        torsoRotX += 0.14 * motion;
        torsoRotZ += Math.sin(beat) * 0.05 * motion;
        hipsY += bounce * 0.025;
        headRotX += 0.08 * motion;
        headRotZ += Math.sin(beat * 0.5) * 0.1 * motion;
        armLX = -0.26;
        armLZ = -0.34;
        forearmLX = -0.38;
        forearmLZ = 0.08;
        armRX = -0.26;
        armRZ = 0.34;
        forearmRX = -0.38;
        forearmRZ = -0.08;
      } else if (cycle < 0.54) {
        // Phase 2: Sharp alternating Tsundere Stomp on 155 BPM beat
        const stompWave = Math.sin(beat) * motion;
        hipsY += bounce * 0.055;
        torsoRotZ += stompWave * 0.12;
        if (auraPose === 'none') {
          const leftLift = Math.max(0, stompWave);
          const rightLift = Math.max(0, -stompWave);
          legLX = -0.05 - leftLift * 0.58;
          kneeLX = 0.1 + leftLift * 0.85;
          legRX = -0.05 - rightLift * 0.58;
          kneeRX = 0.1 + rightLift * 0.85;
        }
        armLX = -0.32 + stompWave * 0.25;
        armLZ = -0.28;
        forearmLX = -0.52;
        armRX = -0.32 - stompWave * 0.25;
        armRZ = 0.28;
        forearmRX = -0.52;
        headRotZ -= stompWave * 0.1;
      } else if (cycle < 0.68) {
        // Phase 3: Snappy 360° pivot spin
        const u = (cycle - 0.54) / 0.14;
        const eased = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
        rigRotY = eased * Math.PI * 2 * motion;
        hipsY += Math.sin(u * Math.PI) * 0.08 * motion;
        armLX = -0.2;
        armLZ = -0.45;
        armRX = -0.2;
        armRZ = 0.45;
        capeRotX += 0.32 * motion;
      } else {
        // Phase 4: Classic "Hmph!" crossed arms & head turned away
        hipsY += bounce * 0.022;
        torsoRotY += 0.22 * motion;
        armLX = -0.82;
        armLY = 0.22;
        armLZ = 0.45;
        forearmLX = -0.78;
        forearmLZ = 1.05;
        armRX = -0.82;
        armRY = -0.22;
        armRZ = -0.45;
        forearmRX = -0.78;
        forearmRZ = -1.05;
        headRotY = -0.58 * motion;
        headRotX = -0.14 * motion;
        headRotZ = 0.1 * motion;
      }
    } else if (auraEmote === 'kurumi_zafkiel_time') {
      const beat = t * (132 / 60) * Math.PI + seatPhase;
      rigRotY = (t * 1.15 * motion) % (Math.PI * 2);
      hipsY += Math.abs(Math.sin(beat)) * 0.04 * motion;
      armRX = -1.42 + Math.sin(beat) * 0.12 * motion;
      armRZ = 0.15;
      forearmRX = -0.15;
      armLX = -0.45;
      armLZ = -0.35;
      forearmLX = -0.85;
      headRotZ = 0.14 * motion;
    } else if (auraEmote === 'rimuru_predator_bounce') {
      const beat = t * (124 / 60) * Math.PI + seatPhase;
      const bounce = Math.abs(Math.sin(beat)) * motion;
      rigY += isGhost ? 0 : bounce * 0.16;
      torsoRotZ += Math.sin(beat * 0.5) * 0.08 * motion;
      armLX = -0.6 - bounce * 0.35;
      armLZ = -0.42;
      armRX = -0.6 - bounce * 0.35;
      armRZ = 0.42;
      headRotZ = Math.sin(beat * 0.5) * 0.1 * motion;
    } else if (auraEmote === 'nezuko_bakketsu_bloom') {
      const beat = t * (136 / 60) * Math.PI + seatPhase;
      const hop = Math.abs(Math.sin(beat)) * motion;
      hipsY += hop * 0.05;
      torsoRotY = Math.sin(beat * 0.5) * 0.25 * motion;
      armLX = -1.15;
      armLZ = -0.22;
      forearmLX = -0.45;
      armRX = -1.15;
      armRZ = 0.22;
      forearmRX = -0.45;
      headRotX = -0.1 * motion;
    } else if (auraEmote === 'rem_oni_flail') {
      const beat = t * (118 / 60) * Math.PI + seatPhase;
      hipsY += Math.abs(Math.sin(beat)) * 0.03 * motion;
      torsoRotY = Math.sin(beat * 0.5) * 0.3 * motion;
      armRX = -1.1 + Math.sin(beat) * 0.55 * motion;
      armRZ = 0.28 + Math.cos(beat) * 0.2 * motion;
      forearmRX = -0.35;
      armLX = -0.35;
      armLZ = -0.25;
      headRotZ = -0.1 * motion;
    } else if (auraEmote === 'zero_two_darling_dance') {
      const beat = t * (128 / 60) * Math.PI + seatPhase;
      const sway = Math.sin(beat) * motion;
      hipsY += Math.abs(Math.cos(beat)) * 0.04 * motion;
      torsoRotZ = sway * 0.16;
      torsoRotY = sway * 0.18;
      armLX = -1.45;
      armLZ = -0.25 - sway * 0.2;
      forearmLX = -0.65;
      armRX = -1.45;
      armRZ = 0.25 + sway * 0.2;
      forearmRX = -0.65;
      headRotZ = -sway * 0.14;
    } else if (auraEmote === 'miku_leek_idol') {
      const beat = t * (160 / 60) * Math.PI + seatPhase;
      const bounce = Math.abs(Math.sin(beat)) * motion;
      const alt = Math.sin(beat) * motion;
      hipsY += bounce * 0.065;
      torsoRotZ = alt * 0.09;
      armLX = -1.25 - Math.max(0, alt) * 0.7;
      armLZ = -0.35;
      forearmLX = -0.3;
      armRX = -1.25 - Math.max(0, -alt) * 0.7;
      armRZ = 0.35;
      forearmRX = -0.3;
      if (auraPose === 'none') {
        legLX = -Math.max(0, alt) * 0.35;
        kneeLX = Math.max(0, alt) * 0.55;
        legRX = -Math.max(0, -alt) * 0.35;
        kneeRX = Math.max(0, -alt) * 0.55;
      }
      headRotZ = -alt * 0.1;
    } else if (auraEmote === 'megumin_explosion') {
      const beat = t * (142 / 60) * Math.PI + seatPhase;
      const chant = Math.sin(beat * 0.5) * motion;
      torsoRotX = -0.14 * motion;
      torsoRotY = 0.2 * motion;
      armRX = -2.35 + chant * 0.12;
      armRZ = 0.18;
      forearmRX = -0.18;
      armLX = -0.65;
      armLZ = -0.32;
      forearmLX = -0.75;
      headRotX = -0.16 * motion;
      capeRotX += 0.32 * motion;
    } else if (auraEmote === 'saber_excalibur_oath') {
      const beat = t * (126 / 60) * Math.PI + seatPhase;
      const glowPulse = Math.sin(beat * 0.5) * motion;
      torsoRotX = -0.06 * motion;
      armRX = -2.1 + glowPulse * 0.14;
      armRZ = -0.18;
      forearmRX = -0.15;
      armLX = -1.95 + glowPulse * 0.14;
      armLZ = 0.18;
      forearmLX = -0.15;
      headRotX = -0.08 * motion;
    } else if (auraEmote === 'makima_bang') {
      const beat = t * (108 / 60) * Math.PI + seatPhase;
      const cycle = ((t * (108 / 60)) / 4 + seatPhase * 0.1) % 1;
      const recoil = cycle > 0.72 && cycle < 0.88 ? Math.sin(((cycle - 0.72) / 0.16) * Math.PI) : 0;
      armRX = -1.52 - recoil * 0.28 * motion;
      armRZ = 0.02;
      forearmRX = -0.06;
      armLX = 0.14;
      armLZ = -0.14;
      headRotZ = 0.1 * motion + Math.sin(beat * 0.25) * 0.04 * motion;
      torsoRotY = -0.18 * motion;
    } else if (auraEmote === 'raiden_musou_slash') {
      const beat = t * (140 / 60) * Math.PI + seatPhase;
      const slash = Math.sin(beat * 0.5) * motion;
      torsoRotY = slash * 0.48;
      armRX = -1.45 + slash * 0.75;
      armRZ = 0.25 - slash * 0.35;
      forearmRX = -0.22;
      armLX = -0.4;
      armLZ = -0.35;
      headRotY = -slash * 0.22;
    } else if (auraEmote === 'yor_thorn_dance') {
      const beat = t * (122 / 60) * Math.PI + seatPhase;
      const spin = Math.sin(beat * 0.5) * motion;
      rigRotY = Math.sin(t * 0.9 + seatPhase) * 0.65 * motion;
      hipsY += Math.abs(Math.sin(beat)) * 0.04 * motion;
      torsoRotZ = spin * 0.12;
      armLX = -1.2 + spin * 0.45;
      armLZ = -0.45;
      forearmLX = -0.4;
      armRX = -1.2 - spin * 0.45;
      armRZ = 0.45;
      forearmRX = -0.4;
    } else if (auraEmote === 'frieren_zoltraak') {
      const beat = t * (96 / 60) * Math.PI + seatPhase;
      rigY += isGhost ? 0 : 0.14 + Math.sin(t * 1.5 + seatPhase) * 0.05 * motion;
      armRX = -1.55 + Math.sin(beat * 0.5) * 0.08 * motion;
      armRZ = 0.12;
      forearmRX = -0.18;
      armLX = -0.24;
      armLZ = -0.22;
      headRotX = -0.05 * motion;
    } else if (auraEmote === 'asuna_starburst_flash') {
      const beat = t * (148 / 60) * Math.PI + seatPhase;
      const thrust = Math.sin(beat * 2) * motion;
      torsoRotY = -0.28 + thrust * 0.18;
      armRX = -1.45;
      armRZ = 0.08;
      forearmRX = -0.25 + thrust * 0.32;
      armLX = 0.22;
      armLZ = -0.28;
      hipsY += Math.abs(Math.sin(beat)) * 0.035 * motion;
    } else if (auraEmote === 'hu_tao_spirit_march') {
      const beat = t * (134 / 60) * Math.PI + seatPhase;
      const hop = Math.abs(Math.sin(beat)) * motion;
      const sway = Math.sin(beat) * motion;
      hipsY += hop * 0.065;
      torsoRotZ = sway * 0.1;
      armLX = -0.9 + sway * 0.35;
      armLZ = -0.25;
      forearmLX = -0.85;
      armRX = -0.9 - sway * 0.35;
      armRZ = 0.25;
      forearmRX = -0.85;
      headRotZ = -sway * 0.14;
    } else if (auraEmote === 'astolfo_bunny_hop') {
      // Exact Image-2 Yahoo! Bunny Hop: both hands raised beside black bunny ears, joyful 150 BPM bounce!
      const beat = t * (150 / 60) * Math.PI + seatPhase;
      const hop = Math.abs(Math.sin(beat)) * motion;
      const sway = Math.sin(beat * 0.5) * motion;
      hipsY += hop * 0.13;
      torsoRotZ = sway * 0.12;
      headRotZ = -sway * 0.14;
      armLX = -2.42 + Math.sin(beat) * 0.16 * motion;
      armLZ = -0.36;
      forearmLX = -0.45;
      forearmLZ = 0.22;
      armRX = -2.42 - Math.sin(beat) * 0.16 * motion;
      armRZ = 0.36;
      forearmRX = -0.45;
      forearmRZ = -0.22;
    }

    // Slime Form 0 squash-and-stretch idle & emote bounce
    if (slimeGroupRef.current && isSlimeForm) {
      const isBouncingEmote =
        auraEmote === 'rimuru_predator_bounce' || auraEmote !== 'none';
      const freq = isBouncingEmote ? (124 / 60) * Math.PI : 2.8;
      const phase = t * freq + seatPhase;
      const hop = Math.abs(Math.sin(phase)) * (isBouncingEmote ? 0.2 : 0.075) * motion;
      const squash = Math.sin(phase * 2) * (isBouncingEmote ? 0.12 : 0.055) * motion;
      slimeGroupRef.current.position.y = isGhost ? 0 : hop;
      slimeGroupRef.current.scale.set(
        1 - squash * 0.65,
        1 + squash,
        1 - squash * 0.65
      );
      if (isSpeaking && !reducedMotion && !isGhost) {
        slimeGroupRef.current.scale.y += Math.abs(Math.sin(t * 14)) * 0.08;
      }
    }

    // Zafkiel Clock Halo / Raiden Electro Chakra Ring rotation
    if (haloRef.current) {
      haloRef.current.rotation.z = t * 0.55 * motion + seatPhase;
    }

    // Animated Kurumi sweeping twin-tails (Form 0) & flowing loose hair (Form 1)
    if (kurumiTwinTailLRef.current) {
      kurumiTwinTailLRef.current.rotation.z = Math.sin(t * 2.1 + seatPhase) * 0.07 * motion;
      kurumiTwinTailLRef.current.rotation.x = Math.cos(t * 1.6 + seatPhase) * 0.05 * motion;
    }
    if (kurumiTwinTailRRef.current) {
      kurumiTwinTailRRef.current.rotation.z = -Math.sin(t * 2.1 + seatPhase + 0.5) * 0.07 * motion;
      kurumiTwinTailRRef.current.rotation.x = Math.cos(t * 1.6 + seatPhase + 0.5) * 0.05 * motion;
    }
    if (kurumiLooseHairRef.current) {
      kurumiLooseHairRef.current.rotation.x = 0.06 + Math.sin(t * 1.7 + seatPhase) * 0.045 * motion;
      kurumiLooseHairRef.current.rotation.z = Math.sin(t * 1.15 + seatPhase) * 0.03 * motion;
    }
    if (astolfoTailLRef.current) {
      astolfoTailLRef.current.rotation.z = Math.sin(t * 2.4 + seatPhase) * 0.08 * motion;
    }
    if (astolfoTailRRef.current) {
      astolfoTailRRef.current.rotation.z = -Math.sin(t * 2.4 + seatPhase + 0.4) * 0.08 * motion;
    }
    if (astolfoBunnyEarsRef.current) {
      astolfoBunnyEarsRef.current.rotation.z = Math.sin(t * 3.2 + seatPhase) * 0.06 * motion;
    }

    // Rimuru Form 1 Slime Orb / Hu Tao Boo Tao Ghost companion hover
    if (companionRef.current) {
      companionRef.current.position.y =
        0.92 + Math.sin(t * 2.4 + seatPhase) * 0.11 * motion;
      companionRef.current.rotation.y = Math.sin(t * 1.2 + seatPhase) * 0.28 * motion;
    }

    // Clamp vertical elevation to 0 for ghosts so they never double-stack with PlayerAvatar3D float
    if (isGhost) {
      rigY = 0;
    }

    // 4. Apply transforms with zero allocations
    if (rigGroupRef.current) {
      rigGroupRef.current.position.set(0, rigY, rigZ);
      rigGroupRef.current.rotation.y = rigRotY;
    }
    if (hipsGroupRef.current) {
      hipsGroupRef.current.position.set(0, hipsY, 0);
    }
    if (leftLegGroupRef.current) {
      leftLegGroupRef.current.rotation.set(legLX, legLY, legLZ);
    }
    if (rightLegGroupRef.current) {
      rightLegGroupRef.current.rotation.set(legRX, legRY, legRZ);
    }
    if (leftKneeGroupRef.current) {
      leftKneeGroupRef.current.rotation.set(kneeLX, 0, 0);
    }
    if (rightKneeGroupRef.current) {
      rightKneeGroupRef.current.rotation.set(kneeRX, 0, 0);
    }
    if (torsoRef.current) {
      torsoRef.current.rotation.set(torsoRotX, torsoRotY, torsoRotZ);
      torsoRef.current.scale.set(torsoScaleX, torsoScaleY, torsoScaleZ);
    }
    if (leftArmGroupRef.current) {
      leftArmGroupRef.current.rotation.set(armLX, armLY, armLZ);
    }
    if (rightArmGroupRef.current) {
      rightArmGroupRef.current.rotation.set(armRX, armRY, armRZ);
    }
    if (leftForearmGroupRef.current) {
      leftForearmGroupRef.current.rotation.set(forearmLX, forearmLY, forearmLZ);
    }
    if (rightForearmGroupRef.current) {
      rightForearmGroupRef.current.rotation.set(forearmRX, forearmRY, forearmRZ);
    }
    if (headRef.current) {
      headRef.current.position.y = headY;
      headRef.current.rotation.set(headRotX, headRotY, headRotZ);
    }
    if (capeRef.current) {
      capeRef.current.rotation.set(capeRotX, 0, capeRotZ);
    }
  });

  if (
    !assets ||
    !shirtDynamicMat ||
    !hatDynamicMat ||
    !scarfDynamicMat ||
    !skinDynamicMat ||
    !noseDynamicMat
  ) {
    return null;
  }

  const { geometries: g, materials: m } = assets;
  const castShadow = !isGhost;

  // Base materials (all overridden to m.ghost when isGhost === true)
  const shirtMat = isGhost ? m.ghost : shirtDynamicMat;
  const hatMat = isGhost ? m.ghost : hatDynamicMat;
  const scarfMat = isGhost ? m.ghost : scarfDynamicMat;
  const skinMat = isGhost
    ? m.ghost
    : characterSkin === 'piccolo'
      ? m.piccoloSkin
      : skinDynamicMat;
  const noseMat = isGhost
    ? m.ghost
    : characterSkin === 'piccolo'
      ? m.piccoloNose
      : noseDynamicMat;
  const pantsMat = isGhost ? m.ghost : m.pants;
  const pantsDarkMat = isGhost ? m.ghost : m.pantsDark;
  const bootMat = isGhost ? m.ghost : m.bootLeather;
  const bootCuffMat = isGhost ? m.ghost : m.bootCuff;
  const bootSoleMat = isGhost ? m.ghost : m.bootSole;
  const beltMat = isGhost ? m.ghost : m.belt;
  const buckleMat = isGhost ? m.ghost : m.beltBuckle;

  // Skin-specific outfit materials
  let effectiveTorsoMat: THREE.Material = shirtMat;
  let effectiveArmMat: THREE.Material = shirtMat;
  let effectivePantsMat: THREE.Material = pantsMat;
  let effectivePantsDarkMat: THREE.Material = pantsDarkMat;
  let effectiveBeltMat: THREE.Material = beltMat;
  let effectiveBuckleMat: THREE.Material = buckleMat;

  if (!isGhost) {
    switch (characterSkin) {
      case 'piccolo':
        effectiveTorsoMat = m.purpleGi;
        effectiveArmMat = m.purpleGi;
        effectivePantsMat = m.purpleGi;
        effectivePantsDarkMat = m.purpleGi;
        effectiveBeltMat = m.crimsonTrim;
        break;
      case 'uchiha':
        effectiveTorsoMat = m.obsidianCloth;
        effectiveArmMat = m.obsidianCloth;
        effectivePantsMat = m.obsidianCloth;
        effectivePantsDarkMat = m.obsidianCloth;
        effectiveBeltMat = m.crimsonTrim;
        break;
      case 'sung_jin_woo':
        effectiveTorsoMat = m.charcoalArmor;
        effectiveArmMat = m.charcoalArmor;
        effectivePantsMat = m.obsidianCloth;
        effectivePantsDarkMat = m.obsidianCloth;
        effectiveBeltMat = m.obsidianCloth;
        break;
      case 'gohan':
        effectiveTorsoMat = m.purpleGi;
        effectiveArmMat = m.purpleGi;
        effectivePantsMat = m.purpleGi;
        effectivePantsDarkMat = m.purpleGi;
        effectiveBeltMat = m.crimsonTrim;
        break;
      case 'batman':
        effectiveTorsoMat = m.charcoalArmor;
        effectiveArmMat = m.charcoalArmor;
        effectivePantsMat = m.charcoalArmor;
        effectivePantsDarkMat = m.obsidianCloth;
        effectiveBeltMat = m.goldMetal;
        effectiveBuckleMat = m.goldMetal;
        break;
      case 'gojo':
        effectiveTorsoMat = m.navyUniform;
        effectiveArmMat = m.navyUniform;
        effectivePantsMat = m.navyUniform;
        effectivePantsDarkMat = m.obsidianCloth;
        break;
      case 'jotaro':
        effectiveTorsoMat = m.navyUniform;
        effectiveArmMat = m.navyUniform;
        effectivePantsMat = m.navyUniform;
        effectivePantsDarkMat = m.obsidianCloth;
        effectiveBeltMat = m.crimsonTrim;
        break;
      case 'aizen':
        effectiveTorsoMat = m.whiteCloth;
        effectiveArmMat = m.charcoalArmor;
        effectivePantsMat = m.charcoalArmor;
        effectivePantsDarkMat = m.obsidianCloth;
        effectiveBeltMat = m.indigoSash;
        break;
      case 'kurumi_tokisaki':
        if (characterForm === 0) {
          effectiveTorsoMat = m.obsidianCloth;
          effectiveArmMat = m.obsidianCloth;
          effectivePantsMat = m.obsidianCloth;
          effectivePantsDarkMat = m.obsidianCloth;
          effectiveBeltMat = m.kurumiAstralFlame;
        } else {
          effectiveTorsoMat = m.whiteCloth;
          effectiveArmMat = m.obsidianCloth;
          effectivePantsMat = m.obsidianCloth;
          effectivePantsDarkMat = m.obsidianCloth;
          effectiveBeltMat = m.obsidianCloth;
        }
        break;
      case 'rimuru_tempest':
        effectiveTorsoMat = m.rimuruCoat;
        effectiveArmMat = m.rimuruCoat;
        effectivePantsMat = m.obsidianCloth;
        effectivePantsDarkMat = m.obsidianCloth;
        effectiveBeltMat = m.goldMetal;
        break;
      case 'nezuko_kamado':
        effectiveTorsoMat = m.nezukoPink;
        effectiveArmMat = m.obsidianCloth;
        effectivePantsMat = m.nezukoPink;
        effectivePantsDarkMat = m.obsidianCloth;
        effectiveBeltMat = m.crimsonTrim;
        break;
      case 'rem':
        effectiveTorsoMat = m.obsidianCloth;
        effectiveArmMat = m.obsidianCloth;
        effectivePantsMat = m.whiteCloth;
        effectivePantsDarkMat = m.obsidianCloth;
        effectiveBeltMat = m.whiteCloth;
        break;
      case 'zero_two':
        effectiveTorsoMat = m.kurumiCrimson;
        effectiveArmMat = m.kurumiCrimson;
        effectivePantsMat = m.kurumiCrimson;
        effectivePantsDarkMat = m.obsidianCloth;
        effectiveBeltMat = m.goldMetal;
        break;
      case 'hatsune_miku':
        effectiveTorsoMat = m.mikuVestGray;
        effectiveArmMat = m.obsidianCloth;
        effectivePantsMat = m.obsidianCloth;
        effectivePantsDarkMat = m.obsidianCloth;
        effectiveBeltMat = m.mikuCyanHair;
        break;
      case 'megumin':
        effectiveTorsoMat = m.meguminCrimsonCloth;
        effectiveArmMat = m.meguminCrimsonCloth;
        effectivePantsMat = m.obsidianCloth;
        effectivePantsDarkMat = m.obsidianCloth;
        effectiveBeltMat = m.goldMetal;
        break;
      case 'saber_artoria':
        effectiveTorsoMat = m.saberRoyalBlue;
        effectiveArmMat = m.steelMetal;
        effectivePantsMat = m.saberRoyalBlue;
        effectivePantsDarkMat = m.steelMetal;
        effectiveBeltMat = m.goldMetal;
        break;
      case 'makima':
        effectiveTorsoMat = m.whiteCloth;
        effectiveArmMat = m.obsidianCloth;
        effectivePantsMat = m.obsidianCloth;
        effectivePantsDarkMat = m.obsidianCloth;
        effectiveBeltMat = m.obsidianCloth;
        break;
      case 'raiden_shogun':
        effectiveTorsoMat = m.raidenKimono;
        effectiveArmMat = m.raidenVioletHair;
        effectivePantsMat = m.raidenVioletHair;
        effectivePantsDarkMat = m.obsidianCloth;
        effectiveBeltMat = m.kurumiCrimson;
        break;
      case 'yor_forger':
        effectiveTorsoMat = m.obsidianCloth;
        effectiveArmMat = skinMat;
        effectivePantsMat = m.obsidianCloth;
        effectivePantsDarkMat = m.obsidianCloth;
        effectiveBeltMat = m.kurumiCrimson;
        break;
      case 'frieren':
        effectiveTorsoMat = m.whiteCloth;
        effectiveArmMat = m.whiteCloth;
        effectivePantsMat = m.whiteCloth;
        effectivePantsDarkMat = m.obsidianCloth;
        effectiveBeltMat = m.goldMetal;
        break;
      case 'asuna_yuuki':
        effectiveTorsoMat = m.whiteCloth;
        effectiveArmMat = m.whiteCloth;
        effectivePantsMat = m.whiteCloth;
        effectivePantsDarkMat = m.kurumiCrimson;
        effectiveBeltMat = m.kurumiCrimson;
        break;
      case 'hu_tao':
        effectiveTorsoMat = m.obsidianCloth;
        effectiveArmMat = m.obsidianCloth;
        effectivePantsMat = m.obsidianCloth;
        effectivePantsDarkMat = m.obsidianCloth;
        effectiveBeltMat = m.kurumiCrimson;
        break;
      case 'astolfo':
        effectiveTorsoMat = m.obsidianCloth;
        effectiveArmMat = m.obsidianCloth;
        effectivePantsMat = m.obsidianCloth;
        effectivePantsDarkMat = m.obsidianCloth;
        effectiveBeltMat = m.goldMetal;
        break;
      default:
        break;
    }
  }

  const hasHatOverride = hatStyle !== 'none';
  const effectiveForearmMat =
    characterSkin === 'kurumi_tokisaki' && characterForm === 1 ? skinMat : effectiveArmMat;
  const skinHasCape = SKIN_WITH_CAPE.has(characterSkin);
  const skinHasBuiltInCloak = SKIN_WITH_BUILT_IN_CLOAK.has(characterSkin);
  const showDefaultScarf = characterSkin === 'none';

  const skirtScale: [number, number, number] = isStandingPose
    ? [1, 1, 1]
    : [1.02, 0.44, 1.05];
  const skirtPos: [number, number, number] = isStandingPose
    ? [0, -0.14, 0]
    : [0, -0.02, 0.06];

  const auraElevation =
    isGhost
      ? 0
      : auraPose === 'infinity_hover'
        ? 0.36
        : auraPose === 'piccolo_aura'
          ? 0.24
          : auraPose === 'monarch_arise'
            ? 0.22
            : auraEmote === 'heartburn_float'
              ? 0.28
              : 0;

  return (
    <group>
      <group ref={rigGroupRef} position={[0, 0, rigZ]}>
        {/* Rimuru Tempest Form 0: Squishy Slime Rig (hides humanoid limbs/torso/head) */}
        {isSlimeForm ? (
          <group ref={slimeGroupRef}>
            <mesh
              position={[0, 0.08, 0]}
              geometry={g.slimeBase}
              material={isGhost ? m.ghost : m.slimeBody}
              castShadow={castShadow}
              receiveShadow={!isGhost}
            />
            <mesh
              position={[0, 0.11, 0]}
              geometry={g.slimeDome}
              material={isGhost ? m.ghost : m.slimeBody}
              castShadow={castShadow}
              receiveShadow={!isGhost}
            />
            <mesh
              position={[0, 0.25, 0]}
              geometry={g.slimeCore}
              material={isGhost ? m.ghost : m.slimeCore}
            />
            {/* Cute curved golden-amber slime eyes */}
            <mesh
              position={[-0.13, 0.28, 0.36]}
              rotation={[0, -0.26, 0.22]}
              geometry={g.slimeEye}
              material={isGhost ? m.ghost : m.slimeGoldenEye}
            />
            <mesh
              position={[0.13, 0.28, 0.36]}
              rotation={[0, 0.26, -0.22]}
              geometry={g.slimeEye}
              material={isGhost ? m.ghost : m.slimeGoldenEye}
            />
            {!isGhost && (
              <>
                <mesh
                  position={[-0.2, 0.21, 0.34]}
                  geometry={g.blushCheek}
                  material={m.tsundereBlush}
                />
                <mesh
                  position={[0.2, 0.21, 0.34]}
                  geometry={g.blushCheek}
                  material={m.tsundereBlush}
                />
              </>
            )}
            {isSilenced && !isGhost && (
              <group position={[0, 0.22, 0.44]}>
                <mesh
                  rotation={[0, 0, Math.PI / 4]}
                  geometry={g.padlockTape}
                  material={m.padlockTape}
                />
                <mesh
                  rotation={[0, 0, -Math.PI / 4]}
                  geometry={g.padlockTape}
                  material={m.padlockTape}
                />
                <mesh
                  position={[0, -0.02, 0.03]}
                  geometry={g.padlockBody}
                  material={m.padlockBody}
                />
                <mesh
                  position={[0, 0.055, 0.03]}
                  geometry={g.padlockShackle}
                  material={m.padlockShackle}
                />
              </group>
            )}
          </group>
        ) : (
        /* Articulated Hips + Legs + Torso */
        <group
          ref={hipsGroupRef}
          position={[0, 0.55, 0]}
          scale={isHeroicMale ? [1.05, 1.06, 1.05] : [1, 1, 1]}
        >
          <mesh
            position={[0, 0.02, 0.02]}
            geometry={g.hips}
            material={effectivePantsMat}
            castShadow={castShadow}
            receiveShadow={!isGhost}
          />

          {/* Left Leg Pivot */}
          <group ref={leftLegGroupRef} position={[-0.15, -0.02, 0.04]}>
            <mesh
              position={[0, -0.17, 0]}
              geometry={g.thighVertical}
              material={effectivePantsMat}
              castShadow={castShadow}
            />
            <group ref={leftKneeGroupRef} position={[0, -0.34, 0]}>
              <mesh
                position={[0, -0.16, 0]}
                geometry={g.shin}
                material={effectivePantsDarkMat}
                castShadow={castShadow}
              />
              <mesh
                position={[0, -0.295, 0.005]}
                geometry={g.bootCuff}
                material={bootCuffMat}
                castShadow={castShadow}
              />
              <mesh
                position={[0, -0.385, 0.06]}
                geometry={g.bootFoot}
                material={bootMat}
                castShadow={castShadow}
              />
              <mesh
                position={[0, -0.46, 0.06]}
                geometry={g.bootSole}
                material={bootSoleMat}
              />
            </group>
          </group>

          {/* Right Leg Pivot */}
          <group ref={rightLegGroupRef} position={[0.15, -0.02, 0.04]}>
            <mesh
              position={[0, -0.17, 0]}
              geometry={g.thighVertical}
              material={effectivePantsMat}
              castShadow={castShadow}
            />
            <group ref={rightKneeGroupRef} position={[0, -0.34, 0]}>
              <mesh
                position={[0, -0.16, 0]}
                geometry={g.shin}
                material={effectivePantsDarkMat}
                castShadow={castShadow}
              />
              <mesh
                position={[0, -0.295, 0.005]}
                geometry={g.bootCuff}
                material={bootCuffMat}
                castShadow={castShadow}
              />
              <mesh
                position={[0, -0.385, 0.06]}
                geometry={g.bootFoot}
                material={bootMat}
                castShadow={castShadow}
              />
              <mesh
                position={[0, -0.46, 0.06]}
                geometry={g.bootSole}
                material={bootSoleMat}
              />
            </group>
          </group>

          {/* Torso, Arms, Cape & Head */}
          <group ref={torsoRef} position={[0, 0.08, 0]}>
            {/* Tunic / Suit */}
            <mesh
              position={isCustomChibiHead ? [0, 0, 0] : [0, 0.33, 0]}
              rotation={
                isRimuruPenguinChibi || isFemaleRosterChibi || isHeroicMale
                  ? [0, Math.PI, 0]
                  : [0, 0, 0]
              }
              geometry={
                isKurumiChibi && kurumiAssets
                  ? kurumiAssets.geometries.chibiTorso
                  : isRimuruPenguinChibi && chibiAssets
                    ? chibiAssets.geometries.rimuruOnesieTorso
                    : isAstolfoChibi && chibiAssets
                      ? chibiAssets.geometries.astolfoTorso
                      : isFemaleRosterChibi && femaleRosterAssets
                        ? femaleRosterAssets.base.geometries.chibiTorso
                        : isHeroicMale && heroicMaleAssets
                          ? heroicMaleAssets.base.geometries.heroicTorso
                          : g.torso
              }
              material={
                isGhost
                  ? m.ghost
                  : isKurumiChibi && kurumiAssets
                    ? characterForm === 0
                      ? kurumiAssets.materials.astralBodiceMat
                      : kurumiAssets.materials.casualWhiteLace
                    : isRimuruPenguinChibi && chibiAssets
                      ? chibiAssets.materials.rimuruPenguinTorsoMat
                      : isAstolfoChibi && chibiAssets
                        ? chibiAssets.materials.astolfoBodiceMat
                        : isFemaleRosterChibi && femaleRosterAssets
                          ? femaleRosterAssets.pack.torsoMat
                          : isHeroicMale && heroicMaleAssets
                            ? heroicMaleAssets.pack.torsoMat
                            : effectiveTorsoMat
              }
              castShadow={castShadow}
            />

            {/* Waist Belt / Sash */}
            <mesh
              position={[0, 0.07, 0]}
              geometry={characterSkin === 'none' || characterSkin === 'batman' ? g.belt : g.sashBand}
              material={effectiveBeltMat}
              castShadow={castShadow}
            />
            {(characterSkin === 'none' || characterSkin === 'batman') && (
              <mesh
                position={[0, 0.075, 0.295]}
                geometry={g.beltBuckle}
                material={effectiveBuckleMat}
                castShadow={castShadow}
              />
            )}

            {/* Default Scarf Collar & Tail (only when characterSkin === 'none') */}
            {showDefaultScarf && (
              <>
                <mesh
                  position={[0, 0.64, 0.01]}
                  rotation={[Math.PI / 2, 0, 0]}
                  geometry={g.scarfCollar}
                  material={scarfMat}
                  castShadow={castShadow}
                />
                <mesh
                  position={[0.11, 0.5, 0.22]}
                  rotation={[0.25, 0, -0.14]}
                  geometry={g.scarfTail}
                  material={scarfMat}
                  castShadow={castShadow}
                />
              </>
            )}

            {/* Skin-Specific Torso & Cape Attachments */}
            {characterSkin === 'piccolo' && (
              <>
                {/* Broad white weighted shoulder pauldrons */}
                <mesh
                  position={[-0.31, 0.63, 0]}
                  rotation={[0, 0, 0.14]}
                  geometry={g.pauldron}
                  material={isGhost ? m.ghost : m.whiteCloth}
                  castShadow={castShadow}
                />
                <mesh
                  position={[0.31, 0.63, 0]}
                  rotation={[0, 0, -0.14]}
                  geometry={g.pauldron}
                  material={isGhost ? m.ghost : m.whiteCloth}
                  castShadow={castShadow}
                />
                <mesh
                  position={[0, 0.65, 0]}
                  geometry={g.capeClasp}
                  material={isGhost ? m.ghost : m.whiteCloth}
                  castShadow={castShadow}
                />
              </>
            )}

            {(characterSkin === 'uchiha' ||
              characterSkin === 'sung_jin_woo' ||
              characterSkin === 'gojo' ||
              characterSkin === 'jotaro') && (
              <group>
                {/* Flared High Collar */}
                <mesh
                  position={[0, 0.67, -0.18]}
                  rotation={[-0.14, 0, 0]}
                  geometry={g.highCollarBack}
                  material={
                    isGhost
                      ? m.ghost
                      : characterSkin === 'gojo' || characterSkin === 'jotaro'
                        ? m.navyUniform
                        : characterSkin === 'sung_jin_woo'
                          ? m.charcoalArmor
                          : m.obsidianCloth
                  }
                  castShadow={castShadow}
                />
                <mesh
                  position={[-0.22, 0.66, -0.03]}
                  geometry={g.highCollarSide}
                  material={
                    isGhost
                      ? m.ghost
                      : characterSkin === 'gojo' || characterSkin === 'jotaro'
                        ? m.navyUniform
                        : characterSkin === 'sung_jin_woo'
                          ? m.charcoalArmor
                          : m.obsidianCloth
                  }
                  castShadow={castShadow}
                />
                <mesh
                  position={[0.22, 0.66, -0.03]}
                  geometry={g.highCollarSide}
                  material={
                    isGhost
                      ? m.ghost
                      : characterSkin === 'gojo' || characterSkin === 'jotaro'
                        ? m.navyUniform
                        : characterSkin === 'sung_jin_woo'
                          ? m.charcoalArmor
                          : m.obsidianCloth
                  }
                  castShadow={castShadow}
                />
              </group>
            )}

            {(characterSkin === 'uchiha' ||
              characterSkin === 'sung_jin_woo' ||
              characterSkin === 'jotaro' ||
              characterSkin === 'aizen' ||
              characterSkin === 'makima') && (
              <mesh
                position={skirtPos}
                scale={skirtScale}
                geometry={g.trenchCoatSkirt}
                material={
                  isGhost
                    ? m.ghost
                    : characterSkin === 'aizen'
                      ? m.whiteCloth
                      : characterSkin === 'jotaro'
                        ? m.navyUniform
                        : characterSkin === 'sung_jin_woo'
                          ? m.charcoalArmor
                          : m.obsidianCloth
                }
                castShadow={castShadow}
              />
            )}

            {/* Flared / Pleated Chibi Skirts & Kimono Bases for the 12 Female Chibi Skins */}
            {isFemaleRosterChibi && femaleRosterAssets && (
              <group position={skirtPos} scale={skirtScale} rotation={[0, Math.PI, 0]}>
                <mesh
                  geometry={
                    characterSkin === 'nezuko_kamado' || characterSkin === 'raiden_shogun'
                      ? femaleRosterAssets.base.geometries.kimonoLower
                      : characterSkin === 'makima' || characterSkin === 'frieren' || characterSkin === 'hu_tao'
                        ? femaleRosterAssets.base.geometries.trenchCoatLower
                        : characterSkin === 'hatsune_miku' || characterSkin === 'zero_two' || characterSkin === 'asuna_yuuki'
                          ? femaleRosterAssets.base.geometries.skirtPleatedShort
                          : femaleRosterAssets.base.geometries.skirtFlaredBell
                  }
                  material={isGhost ? m.ghost : femaleRosterAssets.pack.skirtMat}
                  castShadow={castShadow}
                />
                {(characterSkin === 'rem' || characterSkin === 'saber_artoria' || characterSkin === 'megumin') && (
                  <mesh
                    geometry={femaleRosterAssets.base.geometries.petticoatWhite}
                    material={isGhost ? m.ghost : femaleRosterAssets.base.whiteLaceMat}
                  />
                )}
              </group>
            )}

            {/* Kurumi Tokisaki Nendoroid-Chibi Form 0 (Tinh Linh) & Form 1 (Thường Phục) */}
            {isKurumiChibi && kurumiAssets && characterForm === 0 && (
              <>
                {/* Black gothic neck choker */}
                <mesh
                  position={[0, 0.66, 0]}
                  geometry={g.kurumiChoker}
                  material={isGhost ? m.ghost : kurumiAssets.materials.astralBlackVelvet}
                />
                {/* Ruffled black bust bodice + crimson trim */}
                <mesh
                  position={[0, 0.54, 0]}
                  scale={[0.88, 0.85, 0.88]}
                  geometry={g.kurumiBustRuffle}
                  material={isGhost ? m.ghost : kurumiAssets.materials.astralBlackVelvet}
                  castShadow={castShadow}
                />
                <mesh
                  position={[0, 0.505, 0]}
                  scale={[0.9, 0.4, 0.9]}
                  geometry={g.kurumiBustRuffle}
                  material={isGhost ? m.ghost : m.kurumiAstralFlame}
                />
                {/* Front crimson-and-black waist bow */}
                <group position={[0, 0.16, 0.21]}>
                  <mesh
                    position={[-0.08, 0, 0]}
                    rotation={[0, 0, -Math.PI / 2 - 0.1]}
                    scale={[0.95, 1.1, 0.6]}
                    geometry={g.kurumiBowWing}
                    material={isGhost ? m.ghost : m.kurumiAstralFlame}
                  />
                  <mesh
                    position={[0.08, 0, 0]}
                    rotation={[0, 0, Math.PI / 2 + 0.1]}
                    scale={[0.95, 1.1, 0.6]}
                    geometry={g.kurumiBowWing}
                    material={isGhost ? m.ghost : m.kurumiAstralFlame}
                  />
                  <mesh
                    position={[0, 0, 0.02]}
                    scale={[0.65, 0.65, 0.65]}
                    geometry={g.kurumiRuffleDot}
                    material={isGhost ? m.ghost : kurumiAssets.materials.astralBlackVelvet}
                  />
                  <mesh
                    position={[-0.045, -0.1, 0.005]}
                    rotation={[0, 0, 0.18]}
                    scale={[0.75, 0.8, 1]}
                    geometry={g.kurumiRibbonTail}
                    material={isGhost ? m.ghost : m.kurumiAstralFlame}
                  />
                  <mesh
                    position={[0.045, -0.1, 0.005]}
                    rotation={[0, 0, -0.18]}
                    scale={[0.75, 0.8, 1]}
                    geometry={g.kurumiRibbonTail}
                    material={isGhost ? m.ghost : m.kurumiAstralFlame}
                  />
                </group>
                {/* Bell-flared painted flame-zigzag Astral Dress skirt + gothic overskirt */}
                <group position={skirtPos} scale={skirtScale}>
                  <mesh
                    geometry={kurumiAssets.geometries.astralSkirtBell}
                    material={isGhost ? m.ghost : kurumiAssets.materials.astralSkirtMat}
                    castShadow={castShadow}
                  />
                  <mesh
                    position={[0, 0.02, 0]}
                    geometry={kurumiAssets.geometries.astralOverskirt}
                    material={isGhost ? m.ghost : kurumiAssets.materials.astralBlackVelvet}
                    castShadow={castShadow}
                  />
                  <mesh
                    position={[0.31, -0.02, 0.15]}
                    rotation={[0, 0.5, 0]}
                    geometry={g.goldChainLink}
                    material={isGhost ? m.ghost : m.steelMetal}
                  />
                  <mesh
                    geometry={kurumiAssets.geometries.petticoatRuffle}
                    material={isGhost ? m.ghost : kurumiAssets.materials.astralBlackVelvet}
                  />
                </group>
                {/* Ornate 12-Roman-Numeral Zafkiel Golden Clock Halo behind back */}
                <group ref={haloRef} position={[0, 0.56, -0.36]}>
                  <mesh
                    geometry={kurumiAssets.geometries.zafkielHaloDisc}
                    material={isGhost ? m.ghost : kurumiAssets.materials.zafkielHaloMat}
                  />
                  <mesh
                    position={[0, 0.16, 0.015]}
                    geometry={g.haloClockHand}
                    material={isGhost ? m.ghost : m.kurumiClockGold}
                  />
                  <mesh
                    position={[0.11, -0.06, 0.015]}
                    rotation={[0, 0, -1.1]}
                    scale={[0.8, 0.72, 1]}
                    geometry={g.haloClockHand}
                    material={isGhost ? m.ghost : m.kurumiClockGold}
                  />
                </group>
              </>
            )}
            {isKurumiChibi && kurumiAssets && characterForm === 1 && (
              <>
                {/* Crisp white Peter-Pan collar + vertical ruffled blouse placket */}
                <mesh
                  position={[0, 0.61, 0.01]}
                  scale={[0.78, 0.6, 0.78]}
                  geometry={g.kurumiBustRuffle}
                  material={isGhost ? m.ghost : kurumiAssets.materials.casualWhiteLace}
                />
                {/* Oversized pleated black neck bow + sculpted 3D crimson rose brooch */}
                <group position={[0, 0.5, 0.215]}>
                  <mesh
                    position={[-0.1, 0, 0]}
                    rotation={[0, 0, -Math.PI / 2 - 0.14]}
                    scale={[1.25, 1.35, 0.65]}
                    geometry={g.kurumiBowWing}
                    material={isGhost ? m.ghost : kurumiAssets.materials.astralBlackVelvet}
                    castShadow={castShadow}
                  />
                  <mesh
                    position={[0.1, 0, 0]}
                    rotation={[0, 0, Math.PI / 2 + 0.14]}
                    scale={[1.25, 1.35, 0.65]}
                    geometry={g.kurumiBowWing}
                    material={isGhost ? m.ghost : kurumiAssets.materials.astralBlackVelvet}
                    castShadow={castShadow}
                  />
                  <mesh
                    position={[-0.055, -0.1, 0.005]}
                    rotation={[0, 0, 0.16]}
                    geometry={g.kurumiRibbonTail}
                    material={isGhost ? m.ghost : kurumiAssets.materials.astralBlackVelvet}
                  />
                  <mesh
                    position={[0.055, -0.1, 0.005]}
                    rotation={[0, 0, -0.16]}
                    geometry={g.kurumiRibbonTail}
                    material={isGhost ? m.ghost : kurumiAssets.materials.astralBlackVelvet}
                  />
                  {/* Multi-layered sculpted crimson rose brooch */}
                  <group position={[0, 0, 0.032]} rotation={[Math.PI / 2, 0, 0]}>
                    <mesh
                      geometry={kurumiAssets.geometries.roseCupOuter}
                      material={isGhost ? m.ghost : kurumiAssets.materials.roseVelvetOuter}
                    />
                    <mesh
                      geometry={kurumiAssets.geometries.roseCupMid}
                      material={isGhost ? m.ghost : kurumiAssets.materials.roseVelvetInner}
                    />
                    <mesh
                      position={[0, 0.036, 0]}
                      geometry={kurumiAssets.geometries.roseBudCore}
                      material={isGhost ? m.ghost : kurumiAssets.materials.roseVelvetInner}
                    />
                  </group>
                </group>
                {/* High-waisted black corset with 6 gleaming gold buttons */}
                <mesh
                  position={[0, 0.21, 0]}
                  scale={[0.74, 1.0, 0.74]}
                  geometry={g.kurumiCorsetBand}
                  material={isGhost ? m.ghost : kurumiAssets.materials.astralBlackVelvet}
                  castShadow={castShadow}
                />
                {[0.28, 0.21, 0.14].map((by, rowIdx) => (
                  <group key={`kurumi-corset-row-${rowIdx}`}>
                    <mesh
                      position={[-0.06, by, 0.215]}
                      rotation={[Math.PI / 2, 0, 0]}
                      geometry={g.kurumiCorsetButton}
                      material={isGhost ? m.ghost : kurumiAssets.materials.gunBrassGold}
                    />
                    <mesh
                      position={[0.06, by, 0.215]}
                      rotation={[Math.PI / 2, 0, 0]}
                      geometry={g.kurumiCorsetButton}
                      material={isGhost ? m.ghost : kurumiAssets.materials.gunBrassGold}
                    />
                  </group>
                ))}
                {/* Bell-shaped black Gothic Lolita skirt with crisp white scalloped lace petticoat */}
                <group position={skirtPos} scale={skirtScale}>
                  <mesh
                    geometry={kurumiAssets.geometries.casualSkirtBell}
                    material={isGhost ? m.ghost : kurumiAssets.materials.casualSkirtMat}
                    castShadow={castShadow}
                  />
                  <mesh
                    geometry={kurumiAssets.geometries.petticoatRuffle}
                    material={isGhost ? m.ghost : kurumiAssets.materials.casualWhiteLace}
                  />
                </group>
              </>
            )}

            {/* Rimuru Tempest Form 1 (Penguin Kigurumi Onesie + Floating Slime Companion) */}
            {isRimuruPenguinChibi && chibiAssets && (
              <>
                {/* Floating tiny blue Slime companion orb */}
                <group ref={companionRef} position={[-0.56, 0.92, 0.14]}>
                  <mesh
                    geometry={g.slimeOrbCompanion}
                    material={isGhost ? m.ghost : m.slimeBody}
                  />
                </group>
              </>
            )}

            {/* Astolfo (Saber Maid-Knight: Bow tie, 4 gold apron buttons, bell skirt & Vulcano Caligorante sword) */}
            {isAstolfoChibi && chibiAssets && (
              <>
                {/* Crisp white ruffled collar & dark-green bow tie */}
                <mesh
                  position={[0, 0.61, 0.01]}
                  scale={[0.78, 0.58, 0.78]}
                  geometry={g.kurumiBustRuffle}
                  material={isGhost ? m.ghost : chibiAssets.materials.astolfoWhiteArmor}
                />
                <group position={[0, 0.56, 0.2]}>
                  <mesh
                    position={[-0.048, 0, 0]}
                    rotation={[0, 0, -Math.PI / 2]}
                    scale={[0.52, 0.62, 0.45]}
                    geometry={g.kurumiBowWing}
                    material={isGhost ? m.ghost : chibiAssets.materials.astolfoBowGreen}
                  />
                  <mesh
                    position={[0.048, 0, 0]}
                    rotation={[0, 0, Math.PI / 2]}
                    scale={[0.52, 0.62, 0.45]}
                    geometry={g.kurumiBowWing}
                    material={isGhost ? m.ghost : chibiAssets.materials.astolfoBowGreen}
                  />
                </group>
                {/* 4 Gleaming Gold Apron Bib Buttons (2x2) */}
                {[0.32, 0.21].map((by, rIdx) => (
                  <group key={`astolfo-btn-row-${rIdx}`}>
                    <mesh
                      position={[-0.065, by, 0.21]}
                      rotation={[Math.PI / 2, 0, 0]}
                      geometry={g.kurumiCorsetButton}
                      material={isGhost ? m.ghost : chibiAssets.materials.astolfoGoldTrim}
                    />
                    <mesh
                      position={[0.065, by, 0.21]}
                      rotation={[Math.PI / 2, 0, 0]}
                      geometry={g.kurumiCorsetButton}
                      material={isGhost ? m.ghost : chibiAssets.materials.astolfoGoldTrim}
                    />
                  </group>
                ))}
                {/* Flared Paladin-Maid Skirt + White Ruffled Petticoat */}
                <group position={skirtPos} scale={skirtScale}>
                  <mesh
                    geometry={chibiAssets.geometries.astolfoSkirtBell}
                    material={isGhost ? m.ghost : chibiAssets.materials.astolfoSkirtMat}
                    castShadow={castShadow}
                  />
                  <mesh
                    geometry={chibiAssets.geometries.astolfoPetticoat}
                    material={isGhost ? m.ghost : chibiAssets.materials.astolfoWhiteArmor}
                  />
                </group>
                {/* Vulcano Caligorante Sword slung diagonally across back */}
                <group position={[0.04, 0.3, -0.26]} rotation={[0.08, 0, -0.78]}>
                  <mesh
                    position={[0, -0.1, 0]}
                    geometry={chibiAssets.geometries.astolfoSwordBlade}
                    material={isGhost ? m.ghost : chibiAssets.materials.astolfoSwordSilver}
                    castShadow={castShadow}
                  />
                  <mesh
                    position={[0, 0.36, 0]}
                    geometry={chibiAssets.geometries.astolfoSwordGuard}
                    material={isGhost ? m.ghost : chibiAssets.materials.astolfoSwordBlue}
                  />
                  <mesh
                    position={[0, 0.48, 0]}
                    geometry={chibiAssets.geometries.astolfoSwordHilt}
                    material={isGhost ? m.ghost : chibiAssets.materials.astolfoSwordBlue}
                  />
                </group>
              </>
            )}

            {/* Nezuko Kamado Form 0 & Form 1 */}
            {characterSkin === 'nezuko_kamado' && (
              <>
                <mesh
                  position={[0, 0.54, -0.03]}
                  geometry={g.shoulderMantle}
                  material={isGhost ? m.ghost : m.obsidianCloth}
                  castShadow={castShadow}
                />
                <mesh
                  position={[0, 0.11, 0]}
                  geometry={g.kimonoObi}
                  material={isGhost ? m.ghost : m.crimsonTrim}
                />
                <mesh
                  position={[0, 0.11, 0.31]}
                  geometry={g.hairRibbon}
                  material={isGhost ? m.ghost : m.whiteCloth}
                />
                {characterForm === 1 && !isGhost && (
                  <>
                    <mesh
                      position={[-0.32, 0.48, -0.25]}
                      rotation={[-0.4, 0, 0.4]}
                      geometry={g.auraShard}
                      material={m.nezukoFlame}
                    />
                    <mesh
                      position={[0.32, 0.48, -0.25]}
                      rotation={[-0.4, 0, -0.4]}
                      geometry={g.auraShard}
                      material={m.nezukoFlame}
                    />
                  </>
                )}
              </>
            )}

            {/* Rem Maid Apron & Bow */}
            {characterSkin === 'rem' && (
              <>
                <mesh
                  position={[0, 0.25, 0.24]}
                  scale={[0.85, 1.3, 0.45]}
                  geometry={g.hairParted}
                  material={isGhost ? m.ghost : m.whiteCloth}
                />
                <mesh
                  position={[0, 0.56, 0.23]}
                  geometry={g.hairRibbon}
                  material={isGhost ? m.ghost : m.remBlueHair}
                />
              </>
            )}

            {/* Zero Two Collar & Gold Shoulder Trim */}
            {characterSkin === 'zero_two' && (
              <>
                <mesh
                  position={[0, 0.62, 0.02]}
                  rotation={[Math.PI / 2, 0, 0]}
                  geometry={g.scarfCollar}
                  material={isGhost ? m.ghost : m.whiteCloth}
                />
                <mesh
                  position={[-0.29, 0.61, 0]}
                  scale={[0.75, 0.6, 0.75]}
                  geometry={g.pauldron}
                  material={isGhost ? m.ghost : m.goldMetal}
                />
                <mesh
                  position={[0.29, 0.61, 0]}
                  scale={[0.75, 0.6, 0.75]}
                  geometry={g.pauldron}
                  material={isGhost ? m.ghost : m.goldMetal}
                />
              </>
            )}

            {/* Hatsune Miku Cyan Tie & Skirt Trim */}
            {characterSkin === 'hatsune_miku' && (
              <>
                <mesh
                  position={[0, 0.44, 0.25]}
                  scale={[1.4, 1.4, 1]}
                  geometry={g.hairStrand}
                  material={isGhost ? m.ghost : m.mikuCyanHair}
                />
                <mesh
                  position={[0, 0.07, 0]}
                  geometry={g.belt}
                  material={isGhost ? m.ghost : m.mikuCyanHair}
                />
              </>
            )}

            {/* Megumin Black-Gold Mantle Cloak */}
            {characterSkin === 'megumin' && (
              <>
                <mesh
                  position={[0, 0.55, -0.02]}
                  geometry={g.shoulderMantle}
                  material={isGhost ? m.ghost : m.obsidianCloth}
                  castShadow={castShadow}
                />
                <mesh
                  position={[0, 0.58, 0.24]}
                  geometry={g.capEmblem}
                  material={isGhost ? m.ghost : m.goldMetal}
                />
              </>
            )}

            {/* Saber Silver Chestplate & White Tabard */}
            {characterSkin === 'saber_artoria' && (
              <>
                <mesh
                  position={[0, 0.45, 0.23]}
                  scale={[1.35, 1.4, 0.55]}
                  geometry={g.pauldron}
                  material={isGhost ? m.ghost : m.steelMetal}
                  castShadow={castShadow}
                />
                <mesh
                  position={[0, 0.16, 0.27]}
                  scale={[0.85, 1.45, 0.6]}
                  geometry={g.hairParted}
                  material={isGhost ? m.ghost : m.whiteCloth}
                />
              </>
            )}

            {/* Makima Tie & Draped Trench Coat Mantle */}
            {characterSkin === 'makima' && (
              <>
                <mesh
                  position={[0, 0.45, 0.24]}
                  scale={[1.25, 1.35, 1]}
                  geometry={g.hairStrand}
                  material={isGhost ? m.ghost : m.obsidianCloth}
                />
                <mesh
                  position={[0, 0.56, -0.04]}
                  geometry={g.shoulderMantle}
                  material={isGhost ? m.ghost : m.obsidianCloth}
                  castShadow={castShadow}
                />
              </>
            )}

            {/* Raiden Shogun Obi & Floating Electro Chakra Ring */}
            {characterSkin === 'raiden_shogun' && (
              <>
                <mesh
                  position={[0, 0.11, 0]}
                  geometry={g.kimonoObi}
                  material={isGhost ? m.ghost : m.kurumiCrimson}
                />
                <mesh
                  position={[0, 0.11, 0.31]}
                  geometry={g.capEmblem}
                  material={isGhost ? m.ghost : m.goldMetal}
                />
                <group ref={haloRef} position={[0, 0.58, -0.34]}>
                  <mesh
                    geometry={g.electroChakraRing}
                    material={isGhost ? m.ghost : m.raidenElectro}
                  />
                  <mesh
                    position={[0, 0.44, 0]}
                    geometry={g.electroChakraNode}
                    material={isGhost ? m.ghost : m.raidenElectro}
                  />
                  <mesh
                    position={[0.44, 0, 0]}
                    geometry={g.electroChakraNode}
                    material={isGhost ? m.ghost : m.raidenElectro}
                  />
                  <mesh
                    position={[-0.44, 0, 0]}
                    geometry={g.electroChakraNode}
                    material={isGhost ? m.ghost : m.raidenElectro}
                  />
                  <mesh
                    position={[0, -0.44, 0]}
                    geometry={g.electroChakraNode}
                    material={isGhost ? m.ghost : m.raidenElectro}
                  />
                </group>
              </>
            )}

            {/* Yor Forger Crimson Collar Trim */}
            {characterSkin === 'yor_forger' && (
              <mesh
                position={[0, 0.56, 0.22]}
                geometry={g.hairRibbon}
                material={isGhost ? m.ghost : m.kurumiCrimson}
              />
            )}

            {/* Frieren Gold-Trimmed Mage Mantle & Striped Scarf */}
            {characterSkin === 'frieren' && (
              <>
                <mesh
                  position={[0, 0.55, -0.02]}
                  geometry={g.shoulderMantle}
                  material={isGhost ? m.ghost : m.whiteCloth}
                  castShadow={castShadow}
                />
                <mesh
                  position={[0, 0.64, 0.01]}
                  rotation={[Math.PI / 2, 0, 0]}
                  geometry={g.scarfCollar}
                  material={isGhost ? m.ghost : m.steelMetal}
                />
                <mesh
                  position={[0.11, 0.5, 0.23]}
                  rotation={[0.22, 0, -0.14]}
                  geometry={g.scarfTail}
                  material={isGhost ? m.ghost : m.steelMetal}
                />
              </>
            )}

            {/* Asuna Knights of the Blood Oath Capelet */}
            {characterSkin === 'asuna_yuuki' && (
              <>
                <mesh
                  position={[0, 0.55, -0.02]}
                  geometry={g.shoulderMantle}
                  material={isGhost ? m.ghost : m.kurumiCrimson}
                  castShadow={castShadow}
                />
                <mesh
                  position={[0, 0.58, 0.24]}
                  geometry={g.hairRibbon}
                  material={isGhost ? m.ghost : m.whiteCloth}
                />
              </>
            )}

            {/* Hu Tao Crimson Coat Collar & Floating Boo Tao Ghost */}
            {characterSkin === 'hu_tao' && (
              <>
                <mesh
                  position={[0, 0.62, 0.02]}
                  rotation={[Math.PI / 2, 0, 0]}
                  geometry={g.scarfCollar}
                  material={isGhost ? m.ghost : m.kurumiCrimson}
                />
                <group ref={companionRef} position={[0.56, 0.92, 0.14]}>
                  <mesh
                    geometry={g.ghostBody}
                    material={isGhost ? m.ghost : m.booTaoGhost}
                  />
                  <mesh
                    position={[0, -0.14, 0]}
                    rotation={[Math.PI, 0, 0]}
                    geometry={g.ghostTail}
                    material={isGhost ? m.ghost : m.booTaoGhost}
                  />
                  <mesh
                    position={[-0.14, -0.02, 0.02]}
                    rotation={[0, 0, 0.8]}
                    geometry={g.ghostArm}
                    material={isGhost ? m.ghost : m.booTaoGhost}
                  />
                  <mesh
                    position={[0.14, -0.02, 0.02]}
                    rotation={[0, 0, -0.8]}
                    geometry={g.ghostArm}
                    material={isGhost ? m.ghost : m.booTaoGhost}
                  />
                  {!isGhost && (
                    <>
                      <mesh
                        position={[-0.045, 0.03, 0.13]}
                        scale={[0.55, 0.55, 0.5]}
                        geometry={g.eyePupil}
                        material={m.eyePupil}
                      />
                      <mesh
                        position={[0.045, 0.03, 0.13]}
                        scale={[0.55, 0.55, 0.5]}
                        geometry={g.eyePupil}
                        material={m.eyePupil}
                      />
                    </>
                  )}
                </group>
              </>
            )}

            {characterSkin === 'sung_jin_woo' && (
              <mesh
                position={[0, 0.45, 0.25]}
                geometry={g.chestCore}
                material={isGhost ? m.ghost : m.monarchEye}
              />
            )}

            {characterSkin === 'gojo' && (
              <mesh
                position={[0, 0.56, 0.23]}
                geometry={g.capEmblem}
                material={isGhost ? m.ghost : m.goldMetal}
              />
            )}

            {characterSkin === 'jotaro' && (
              <>
                <mesh
                  position={[0, 0.44, 0.25]}
                  rotation={[0, 0, Math.PI / 2]}
                  geometry={g.batCrest}
                  material={isGhost ? m.ghost : m.crimsonTrim}
                />
                <mesh
                  position={[-0.08, 0.57, 0.23]}
                  rotation={[0.2, 0.2, 0]}
                  geometry={g.goldChainLink}
                  material={isGhost ? m.ghost : m.goldMetal}
                />
                <mesh
                  position={[0, 0.55, 0.24]}
                  rotation={[0.2, 0, 0]}
                  geometry={g.goldChainLink}
                  material={isGhost ? m.ghost : m.goldMetal}
                />
                <mesh
                  position={[0.08, 0.57, 0.23]}
                  rotation={[0.2, -0.2, 0]}
                  geometry={g.goldChainLink}
                  material={isGhost ? m.ghost : m.goldMetal}
                />
              </>
            )}

            {characterSkin === 'batman' && (
              <>
                {/* Gold-trimmed bat chest emblem */}
                <mesh
                  position={[0, 0.45, 0.25]}
                  geometry={g.batCrest}
                  material={isGhost ? m.ghost : m.goldMetal}
                />
                <mesh
                  position={[0, 0.45, 0.26]}
                  scale={[0.78, 0.72, 1]}
                  geometry={g.batCrest}
                  material={isGhost ? m.ghost : m.obsidianCloth}
                />
                {/* Utility belt pouches */}
                <mesh
                  position={[-0.2, 0.075, 0.24]}
                  geometry={g.utilityBeltPouch}
                  material={isGhost ? m.ghost : m.goldMetal}
                />
                <mesh
                  position={[0.2, 0.075, 0.24]}
                  geometry={g.utilityBeltPouch}
                  material={isGhost ? m.ghost : m.goldMetal}
                />
              </>
            )}

            {characterSkin === 'aizen' && (
              <>
                <mesh
                  position={[0, 0.42, 0.25]}
                  rotation={[0, 0, Math.PI / 2]}
                  geometry={g.batCrest}
                  material={isGhost ? m.ghost : m.charcoalArmor}
                />
                <mesh
                  position={[0, 0.66, -0.17]}
                  geometry={g.highCollarBack}
                  material={isGhost ? m.ghost : m.whiteCloth}
                  castShadow={castShadow}
                />
              </>
            )}

            {/* Articulated Skin Cape Pivot */}
            <group ref={capeRef} position={[0, 0.61, -0.21]}>
              {skinHasCape && (
                <mesh
                  geometry={
                    characterSkin === 'batman' ? g.batCapeBody : g.skinCapeBody
                  }
                  scale={
                    characterSkin === 'gohan'
                      ? [0.88, 0.62, 1]
                      : characterSkin === 'batman'
                        ? [1.12, 1.04, 1]
                        : [1, 1, 1]
                  }
                  material={
                    isGhost
                      ? m.ghost
                      : characterSkin === 'piccolo' ||
                          characterSkin === 'gohan' ||
                          characterSkin === 'aizen'
                        ? m.whiteCloth
                        : characterSkin === 'batman' || characterSkin === 'uchiha'
                          ? m.obsidianCloth
                          : m.charcoalArmor
                  }
                  castShadow={castShadow}
                  receiveShadow={!isGhost}
                />
              )}
            </group>

            {/* Mayor Golden Sash & Chest Badge */}
            {isRevealedMayor && !isGhost && (
              <group>
                <mesh
                  position={[0, 0.34, 0.02]}
                  rotation={[0, 0, -0.62]}
                  geometry={g.mayorSash}
                  material={m.mayorSash}
                  castShadow
                />
                <mesh
                  position={[0.12, 0.44, 0.26]}
                  geometry={g.mayorBadge}
                  material={m.mayorBadge}
                />
              </group>
            )}

            {/* Neck */}
            <mesh
              position={[0, 0.69, 0]}
              geometry={g.neck}
              material={skinMat}
              castShadow={castShadow}
            />

            {/* Left Articulated Arm */}
            <group ref={leftArmGroupRef} position={[-0.31, 0.56, 0.02]}>
              {isRimuruPenguinChibi && chibiAssets ? (
                <mesh
                  position={[0, -0.05, 0]}
                  geometry={chibiAssets.geometries.penguinFlipperSleeve}
                  material={isGhost ? m.ghost : chibiAssets.materials.penguinNavy}
                  castShadow={castShadow}
                />
              ) : (
                <>
                  <mesh
                    position={[0, -0.155, 0]}
                    geometry={
                      isHeroicMale && heroicMaleAssets
                        ? heroicMaleAssets.base.geometries.heroicUpperArm
                        : g.upperArm
                    }
                    material={
                      isHeroicMale && heroicMaleAssets
                        ? isGhost
                          ? m.ghost
                          : heroicMaleAssets.pack.armMat
                        : effectiveArmMat
                    }
                    castShadow={castShadow}
                  />
                  {isHeroicMale && heroicMaleAssets && (
                    <mesh
                      position={[0, -0.02, 0]}
                      geometry={heroicMaleAssets.base.geometries.heroicShoulderCap}
                      material={isGhost ? m.ghost : heroicMaleAssets.pack.armMat}
                      castShadow={castShadow}
                    />
                  )}
                  {isAstolfoChibi && chibiAssets && (
                    <mesh
                      position={[0, -0.22, 0]}
                      geometry={chibiAssets.geometries.astolfoArmBand}
                      material={isGhost ? m.ghost : chibiAssets.materials.astolfoCrimsonBand}
                    />
                  )}
                </>
              )}
              {characterSkin === 'kurumi_tokisaki' && characterForm === 1 && (
                <>
                  <mesh
                    position={[0, -0.09, 0]}
                    geometry={g.kurumiPuffSleeve}
                    material={isGhost ? m.ghost : m.obsidianCloth}
                    castShadow={castShadow}
                  />
                  <mesh
                    position={[0, -0.21, 0]}
                    scale={[0.46, 0.48, 0.46]}
                    geometry={g.kurumiBustRuffle}
                    material={isGhost ? m.ghost : m.whiteCloth}
                  />
                </>
              )}
              <group ref={leftForearmGroupRef} position={[0, -0.3, 0]}>
                {!isRimuruPenguinChibi && (
                  <mesh
                    position={[0, -0.16, 0]}
                    geometry={g.forearm}
                    material={
                      isAstolfoChibi && chibiAssets
                        ? isGhost
                          ? m.ghost
                          : chibiAssets.materials.astolfoWhiteArmor
                        : effectiveForearmMat
                    }
                    castShadow={castShadow}
                  />
                )}
                {isAstolfoChibi && chibiAssets && (
                  <>
                    <mesh
                      position={[0, -0.02, 0]}
                      geometry={chibiAssets.geometries.astolfoGauntletCuff}
                      material={isGhost ? m.ghost : chibiAssets.materials.astolfoWhiteArmor}
                    />
                    <mesh
                      position={[-0.08, 0.0, 0]}
                      rotation={[0, 0, 0.85]}
                      geometry={chibiAssets.geometries.astolfoStarFin}
                      material={isGhost ? m.ghost : chibiAssets.materials.astolfoGoldTrim}
                    />
                  </>
                )}
                {characterSkin === 'kurumi_tokisaki' && characterForm === 0 && (
                  <>
                    <mesh
                      position={[0, -0.24, 0]}
                      scale={[0.48, 0.65, 0.48]}
                      geometry={g.kurumiBustRuffle}
                      material={isGhost ? m.ghost : m.kurumiAstralFlame}
                    />
                    <mesh
                      position={[0, -0.32, -0.06]}
                      scale={[0.55, 0.55, 1]}
                      geometry={g.kurumiRibbonTail}
                      material={isGhost ? m.ghost : m.kurumiAstralFlame}
                    />
                  </>
                )}
                {characterSkin === 'gohan' && (
                  <mesh
                    position={[0, -0.25, 0]}
                    scale={[1.18, 0.24, 1.18]}
                    geometry={g.forearm}
                    material={isGhost ? m.ghost : m.crimsonTrim}
                  />
                )}
                <mesh
                  position={[0, -0.34, 0]}
                  geometry={g.hand}
                  material={skinMat}
                  castShadow={castShadow}
                />
                {/* Left-hand weapons: Kurumi Flintlock, Sung Jin-Woo Kasaka Dagger, Yor Forger Stiletto */}
                {isHeroicMale && heroicMaleAssets && characterSkin === 'sung_jin_woo' && (
                  <group position={[0, -0.36, 0.16]} rotation={[Math.PI / 2, 0, 0]}>
                    <mesh
                      position={[0, 0.22, 0]}
                      geometry={heroicMaleAssets.base.geometries.daggerBlade}
                      material={isGhost ? m.ghost : heroicMaleAssets.base.daggerKasakaMat}
                      castShadow={castShadow}
                    />
                    <mesh
                      position={[0, 0.02, 0]}
                      geometry={heroicMaleAssets.base.geometries.daggerGuard}
                      material={isGhost ? m.ghost : m.obsidianCloth}
                    />
                    <mesh
                      position={[0, -0.06, 0]}
                      geometry={heroicMaleAssets.base.geometries.daggerHilt}
                      material={isGhost ? m.ghost : m.obsidianCloth}
                    />
                  </group>
                )}
                {isKurumiChibi && kurumiAssets && characterForm === 0 && (
                  <group position={[0, -0.35, 0.15]}>
                    <mesh
                      geometry={kurumiAssets.geometries.flintlockStock}
                      material={isGhost ? m.ghost : kurumiAssets.materials.gunWoodDark}
                      castShadow={castShadow}
                    />
                    <mesh
                      position={[0, 0.025, 0.18]}
                      rotation={[Math.PI / 2, 0, 0]}
                      geometry={kurumiAssets.geometries.flintlockBarrel}
                      material={isGhost ? m.ghost : kurumiAssets.materials.gunBrassGold}
                      castShadow={castShadow}
                    />
                    <mesh
                      position={[0, 0.025, 0.35]}
                      rotation={[Math.PI / 2, 0, 0]}
                      geometry={kurumiAssets.geometries.flintlockMuzzle}
                      material={isGhost ? m.ghost : kurumiAssets.materials.gunBrassGold}
                    />
                    <mesh
                      position={[0, 0.05, 0.02]}
                      rotation={[-0.3, 0, 0]}
                      geometry={kurumiAssets.geometries.flintlockHammer}
                      material={isGhost ? m.ghost : kurumiAssets.materials.gunBrassGold}
                    />
                  </group>
                )}
                {characterSkin === 'yor_forger' && (
                  <mesh
                    position={[0, -0.38, 0.14]}
                    rotation={[Math.PI / 2, 0, 0]}
                    geometry={g.stilettoNeedle}
                    material={isGhost ? m.ghost : m.yorRoseGold}
                    castShadow={castShadow}
                  />
                )}
              </group>
            </group>

            {/* Right Articulated Arm */}
            <group ref={rightArmGroupRef} position={[0.31, 0.56, 0.02]}>
              {isRimuruPenguinChibi && chibiAssets ? (
                <mesh
                  position={[0, -0.05, 0]}
                  geometry={chibiAssets.geometries.penguinFlipperSleeve}
                  material={isGhost ? m.ghost : chibiAssets.materials.penguinNavy}
                  castShadow={castShadow}
                />
              ) : (
                <>
                  <mesh
                    position={[0, -0.155, 0]}
                    geometry={
                      isHeroicMale && heroicMaleAssets
                        ? heroicMaleAssets.base.geometries.heroicUpperArm
                        : g.upperArm
                    }
                    material={
                      isHeroicMale && heroicMaleAssets
                        ? isGhost
                          ? m.ghost
                          : heroicMaleAssets.pack.armMat
                        : effectiveArmMat
                    }
                    castShadow={castShadow}
                  />
                  {isHeroicMale && heroicMaleAssets && (
                    <mesh
                      position={[0, -0.02, 0]}
                      geometry={heroicMaleAssets.base.geometries.heroicShoulderCap}
                      material={isGhost ? m.ghost : heroicMaleAssets.pack.armMat}
                      castShadow={castShadow}
                    />
                  )}
                  {isAstolfoChibi && chibiAssets && (
                    <mesh
                      position={[0, -0.22, 0]}
                      geometry={chibiAssets.geometries.astolfoArmBand}
                      material={isGhost ? m.ghost : chibiAssets.materials.astolfoCrimsonBand}
                    />
                  )}
                </>
              )}
              {characterSkin === 'kurumi_tokisaki' && characterForm === 1 && (
                <>
                  <mesh
                    position={[0, -0.09, 0]}
                    geometry={g.kurumiPuffSleeve}
                    material={isGhost ? m.ghost : m.obsidianCloth}
                    castShadow={castShadow}
                  />
                  <mesh
                    position={[0, -0.21, 0]}
                    scale={[0.46, 0.48, 0.46]}
                    geometry={g.kurumiBustRuffle}
                    material={isGhost ? m.ghost : m.whiteCloth}
                  />
                </>
              )}
              <group ref={rightForearmGroupRef} position={[0, -0.3, 0]}>
                {!isRimuruPenguinChibi && (
                  <mesh
                    position={[0, -0.16, 0]}
                    geometry={g.forearm}
                    material={
                      isAstolfoChibi && chibiAssets
                        ? isGhost
                          ? m.ghost
                          : chibiAssets.materials.astolfoWhiteArmor
                        : effectiveForearmMat
                    }
                    castShadow={castShadow}
                  />
                )}
                {isAstolfoChibi && chibiAssets && (
                  <>
                    <mesh
                      position={[0, -0.02, 0]}
                      geometry={chibiAssets.geometries.astolfoGauntletCuff}
                      material={isGhost ? m.ghost : chibiAssets.materials.astolfoWhiteArmor}
                    />
                    <mesh
                      position={[0.08, 0.0, 0]}
                      rotation={[0, 0, -0.85]}
                      geometry={chibiAssets.geometries.astolfoStarFin}
                      material={isGhost ? m.ghost : chibiAssets.materials.astolfoGoldTrim}
                    />
                  </>
                )}
                {characterSkin === 'kurumi_tokisaki' && characterForm === 0 && (
                  <>
                    <mesh
                      position={[0, -0.24, 0]}
                      scale={[0.48, 0.65, 0.48]}
                      geometry={g.kurumiBustRuffle}
                      material={isGhost ? m.ghost : m.kurumiAstralFlame}
                    />
                    <mesh
                      position={[0, -0.32, -0.06]}
                      scale={[0.55, 0.55, 1]}
                      geometry={g.kurumiRibbonTail}
                      material={isGhost ? m.ghost : m.kurumiAstralFlame}
                    />
                  </>
                )}
                {characterSkin === 'gohan' && (
                  <mesh
                    position={[0, -0.25, 0]}
                    scale={[1.18, 0.24, 1.18]}
                    geometry={g.forearm}
                    material={isGhost ? m.ghost : m.crimsonTrim}
                  />
                )}
                <mesh
                  position={[0, -0.34, 0]}
                  geometry={g.hand}
                  material={skinMat}
                  castShadow={castShadow}
                />
                {/* Right-hand weapons / staffs */}
                {isHeroicMale && heroicMaleAssets && characterSkin === 'sung_jin_woo' && (
                  <group position={[0, -0.36, 0.16]} rotation={[Math.PI / 2, 0, 0]}>
                    <mesh
                      position={[0, 0.22, 0]}
                      geometry={heroicMaleAssets.base.geometries.daggerBlade}
                      material={isGhost ? m.ghost : heroicMaleAssets.base.daggerKnightMat}
                      castShadow={castShadow}
                    />
                    <mesh
                      position={[0, 0.02, 0]}
                      geometry={heroicMaleAssets.base.geometries.daggerGuard}
                      material={isGhost ? m.ghost : m.obsidianCloth}
                    />
                    <mesh
                      position={[0, -0.06, 0]}
                      geometry={heroicMaleAssets.base.geometries.daggerHilt}
                      material={isGhost ? m.ghost : m.obsidianCloth}
                    />
                  </group>
                )}
                {isHeroicMale &&
                  heroicMaleAssets &&
                  (characterSkin === 'uchiha' || characterSkin === 'aizen') && (
                    <group position={[0, -0.36, 0.34]} rotation={[Math.PI / 2.08, 0, 0]}>
                      <mesh
                        position={[0, 0.44, 0]}
                        geometry={heroicMaleAssets.base.geometries.katanaBlade}
                        material={isGhost ? m.ghost : heroicMaleAssets.base.katanaSteelMat}
                        castShadow={castShadow}
                      />
                      <mesh
                        position={[0, -0.02, 0]}
                        geometry={heroicMaleAssets.base.geometries.katanaGuard}
                        material={isGhost ? m.ghost : m.goldMetal}
                      />
                      <mesh
                        position={[0, -0.14, 0]}
                        geometry={heroicMaleAssets.base.geometries.katanaHilt}
                        material={isGhost ? m.ghost : m.obsidianCloth}
                      />
                    </group>
                  )}
                {isHeroicMale && heroicMaleAssets && characterSkin === 'batman' && (
                  <mesh
                    position={[0, -0.35, 0.14]}
                    rotation={[0.2, 0.4, 0.35]}
                    geometry={heroicMaleAssets.base.geometries.batarangWing}
                    material={isGhost ? m.ghost : heroicMaleAssets.base.batarangMat}
                    castShadow={castShadow}
                  />
                )}
                {isFemaleRosterChibi && femaleRosterAssets && characterSkin === 'hatsune_miku' && (
                  <group position={[0, -0.36, 0.14]} rotation={[0.5, 0, -0.2]}>
                    <mesh
                      geometry={femaleRosterAssets.base.geometries.mikuLeekStalk}
                      material={isGhost ? m.ghost : femaleRosterAssets.base.mikuLeekWhiteMat}
                    />
                    <mesh
                      position={[0, 0.28, 0]}
                      geometry={femaleRosterAssets.base.geometries.mikuLeekLeaf}
                      material={isGhost ? m.ghost : femaleRosterAssets.base.mikuLeekGreenMat}
                    />
                  </group>
                )}
                {isKurumiChibi && kurumiAssets && characterForm === 0 && (
                  <group position={[0, -0.35, 0.24]}>
                    {/* Long Antique Zafkiel Musket */}
                    <mesh
                      geometry={kurumiAssets.geometries.musketStock}
                      material={isGhost ? m.ghost : kurumiAssets.materials.gunWoodDark}
                      castShadow={castShadow}
                    />
                    <mesh
                      position={[0, 0.028, 0.32]}
                      rotation={[Math.PI / 2, 0, 0]}
                      geometry={kurumiAssets.geometries.musketBarrel}
                      material={isGhost ? m.ghost : kurumiAssets.materials.gunBrassGold}
                      castShadow={castShadow}
                    />
                    <mesh
                      position={[0, 0.028, 0.72]}
                      rotation={[Math.PI / 2, 0, 0]}
                      geometry={kurumiAssets.geometries.musketMuzzle}
                      material={isGhost ? m.ghost : kurumiAssets.materials.gunBrassGold}
                    />
                    <mesh
                      position={[0, 0.028, 0.18]}
                      rotation={[Math.PI / 2, 0, 0]}
                      geometry={kurumiAssets.geometries.musketBand}
                      material={isGhost ? m.ghost : kurumiAssets.materials.gunBrassGold}
                    />
                    <mesh
                      position={[0, 0.028, 0.45]}
                      rotation={[Math.PI / 2, 0, 0]}
                      geometry={kurumiAssets.geometries.musketBand}
                      material={isGhost ? m.ghost : kurumiAssets.materials.gunBrassGold}
                    />
                  </group>
                )}
                {characterSkin === 'rem' && (
                  <group position={[0, -0.48, 0.06]}>
                    <mesh
                      geometry={g.flailChain}
                      material={isGhost ? m.ghost : m.steelMetal}
                    />
                    <mesh
                      position={[0, -0.2, 0]}
                      geometry={g.flailBall}
                      material={isGhost ? m.ghost : m.steelMetal}
                      castShadow={castShadow}
                    />
                    <mesh
                      position={[0, -0.32, 0]}
                      rotation={[Math.PI, 0, 0]}
                      geometry={g.flailSpike}
                      material={isGhost ? m.ghost : m.steelMetal}
                    />
                    <mesh
                      position={[0.12, -0.2, 0]}
                      rotation={[0, 0, -Math.PI / 2]}
                      geometry={g.flailSpike}
                      material={isGhost ? m.ghost : m.steelMetal}
                    />
                    <mesh
                      position={[-0.12, -0.2, 0]}
                      rotation={[0, 0, Math.PI / 2]}
                      geometry={g.flailSpike}
                      material={isGhost ? m.ghost : m.steelMetal}
                    />
                  </group>
                )}
                {characterSkin === 'megumin' && (
                  <group position={[0, -0.26, 0.14]} rotation={[0.22, 0, 0]}>
                    <mesh
                      geometry={g.staffShaft}
                      material={isGhost ? m.ghost : m.staffWood}
                      castShadow={castShadow}
                    />
                    <mesh
                      position={[0, 0.72, 0]}
                      geometry={g.staffCrescent}
                      material={isGhost ? m.ghost : m.goldMetal}
                    />
                    <mesh
                      position={[0, 0.72, 0]}
                      geometry={g.auraOrb}
                      material={isGhost ? m.ghost : m.auraRedOrb}
                    />
                  </group>
                )}
                {characterSkin === 'frieren' && (
                  <group position={[0, -0.26, 0.14]} rotation={[0.2, 0, 0]}>
                    <mesh
                      geometry={g.staffShaft}
                      material={isGhost ? m.ghost : m.goldMetal}
                      castShadow={castShadow}
                    />
                    <mesh
                      position={[0, 0.72, 0]}
                      geometry={g.staffCrescent}
                      material={isGhost ? m.ghost : m.goldMetal}
                    />
                    <mesh
                      position={[0, 0.72, 0]}
                      scale={0.78}
                      geometry={g.auraOrb}
                      material={isGhost ? m.ghost : m.auraRedOrb}
                    />
                  </group>
                )}
                {characterSkin === 'saber_artoria' && (
                  <group position={[0, -0.36, 0.36]} rotation={[Math.PI / 2.2, 0, 0]}>
                    <mesh
                      position={[0, 0.44, 0]}
                      geometry={g.swordBlade}
                      material={isGhost ? m.ghost : m.goldMetal}
                      castShadow={castShadow}
                    />
                    <mesh
                      position={[0, 0.02, 0]}
                      geometry={g.swordGuard}
                      material={isGhost ? m.ghost : m.goldMetal}
                    />
                    <mesh
                      position={[0, -0.09, 0]}
                      geometry={g.swordHilt}
                      material={isGhost ? m.ghost : m.saberRoyalBlue}
                    />
                  </group>
                )}
                {characterSkin === 'raiden_shogun' && (
                  <group position={[0, -0.36, 0.36]} rotation={[Math.PI / 2.2, 0, 0]}>
                    <mesh
                      position={[0, 0.44, 0]}
                      geometry={g.swordBlade}
                      material={isGhost ? m.ghost : m.raidenElectro}
                      castShadow={castShadow}
                    />
                    <mesh
                      position={[0, 0.02, 0]}
                      geometry={g.swordGuard}
                      material={isGhost ? m.ghost : m.goldMetal}
                    />
                    <mesh
                      position={[0, -0.09, 0]}
                      geometry={g.swordHilt}
                      material={isGhost ? m.ghost : m.raidenVioletHair}
                    />
                  </group>
                )}
                {characterSkin === 'asuna_yuuki' && (
                  <group position={[0, -0.36, 0.38]} rotation={[Math.PI / 2.1, 0, 0]}>
                    <mesh
                      position={[0, 0.44, 0]}
                      scale={[0.68, 1.08, 0.75]}
                      geometry={g.swordBlade}
                      material={isGhost ? m.ghost : m.steelMetal}
                      castShadow={castShadow}
                    />
                    <mesh
                      position={[0, 0.02, 0]}
                      geometry={g.swordGuard}
                      material={isGhost ? m.ghost : m.mikuCyanHair}
                    />
                    <mesh
                      position={[0, -0.09, 0]}
                      geometry={g.swordHilt}
                      material={isGhost ? m.ghost : m.whiteCloth}
                    />
                  </group>
                )}
                {characterSkin === 'yor_forger' && (
                  <mesh
                    position={[0, -0.38, 0.14]}
                    rotation={[Math.PI / 2, 0, 0]}
                    geometry={g.stilettoNeedle}
                    material={isGhost ? m.ghost : m.yorRoseGold}
                    castShadow={castShadow}
                  />
                )}
              </group>
            </group>

            {/* Head, Face, Skin Headgear & Hat */}
            <group ref={headRef} position={[0, 0.93, 0.01]}>
              {isKurumiChibi && kurumiAssets ? (
                <>
                  {/* Smooth Nendoroid-Chibi Anime Head + Painted High-Res Anime Face Patch */}
                  <mesh
                    scale={[1.02, 0.98, 0.95]}
                    geometry={kurumiAssets.geometries.headBase}
                    material={isGhost ? m.ghost : kurumiAssets.materials.skinSmooth}
                    castShadow={castShadow}
                  />
                  {!isGhost && (
                    <mesh
                      position={[0, -0.01, -0.005]}
                      geometry={kurumiAssets.geometries.facePatch}
                      material={
                        characterForm === 0
                          ? kurumiAssets.materials.faceSpiritMat
                          : kurumiAssets.materials.faceCasualMat
                      }
                    />
                  )}
                  {/* Form 1: 3D White Medical Eyepatch Straps wrapping cleanly around the back of the rounded head */}
                  {characterForm === 1 && !isGhost && (
                    <>
                      <mesh
                        position={[0, 0.045, -0.005]}
                        rotation={[Math.PI / 2, 0, 0]}
                        scale={[1.09, 1.04, 1.0]}
                        geometry={g.kurumiEyepatchStrap}
                        material={kurumiAssets.materials.eyepatchWhite}
                      />
                      <mesh
                        position={[0, -0.025, -0.005]}
                        rotation={[Math.PI / 2 - 0.18, 0.04, -0.18]}
                        scale={[1.08, 1.03, 1.0]}
                        geometry={g.kurumiEyepatchStrap}
                        material={kurumiAssets.materials.eyepatchWhite}
                      />
                    </>
                  )}
                </>
              ) : isRimuruPenguinChibi && chibiAssets ? (
                <>
                  {/* Rimuru Penguin Onesie Smooth Chibi Head + Shy Golden Eyes & Sweatdrop Face */}
                  <mesh
                    scale={[1.02, 0.98, 0.95]}
                    geometry={chibiAssets.geometries.headBase}
                    material={isGhost ? m.ghost : chibiAssets.materials.skinSmooth}
                    castShadow={castShadow}
                  />
                  {!isGhost && (
                    <mesh
                      position={[0, -0.01, -0.005]}
                      geometry={chibiAssets.geometries.facePatch}
                      material={chibiAssets.materials.rimuruPenguinFaceMat}
                    />
                  )}
                </>
              ) : isAstolfoChibi && chibiAssets ? (
                <>
                  {/* Astolfo Smooth Chibi Head + Winking Violet-Eye Fang Grin Face */}
                  <mesh
                    scale={[1.02, 0.98, 0.95]}
                    geometry={chibiAssets.geometries.headBase}
                    material={isGhost ? m.ghost : chibiAssets.materials.skinSmooth}
                    castShadow={castShadow}
                  />
                  {!isGhost && (
                    <mesh
                      position={[0, -0.01, -0.005]}
                      geometry={chibiAssets.geometries.facePatch}
                      material={chibiAssets.materials.astolfoFaceMat}
                    />
                  )}
                </>
              ) : isFemaleRosterChibi && femaleRosterAssets ? (
                <>
                  {/* 12 Female Anime Skins: Smooth Nendoroid-Chibi Head + Painted 512x512 Anime Face */}
                  <mesh
                    scale={[1.02, 0.98, 0.95]}
                    geometry={femaleRosterAssets.base.geometries.headBase}
                    material={isGhost ? m.ghost : femaleRosterAssets.base.skinSmooth}
                    castShadow={castShadow}
                  />
                  {!isGhost && (
                    <mesh
                      position={[0, -0.01, -0.005]}
                      geometry={femaleRosterAssets.base.geometries.facePatch}
                      material={femaleRosterAssets.pack.faceMat}
                    />
                  )}
                  {/* Nezuko Form 0: Green bamboo muzzle with red strap */}
                  {characterSkin === 'nezuko_kamado' && characterForm === 0 && (
                    <>
                      <mesh
                        position={[0, -0.088, 0.255]}
                        rotation={[0, 0, Math.PI / 2]}
                        geometry={g.bambooMuzzle}
                        material={isGhost ? m.ghost : m.nezukoBamboo}
                        castShadow={castShadow}
                      />
                      <mesh
                        position={[0, -0.088, 0.01]}
                        rotation={[Math.PI / 2, 0, 0]}
                        scale={[1.12, 1.12, 1]}
                        geometry={g.muzzleStrap}
                        material={isGhost ? m.ghost : m.crimsonTrim}
                      />
                    </>
                  )}
                </>
              ) : isHeroicMale && heroicMaleAssets ? (
                <>
                  {/* 8 Male Aura-Farming Skins: Chiseled Angular Heroic Head + Sharp 512x512 Stoic Face */}
                  <mesh
                    geometry={heroicMaleAssets.base.geometries.heroicHead}
                    material={isGhost ? m.ghost : heroicMaleAssets.pack.skinMat}
                    castShadow={castShadow}
                  />
                  {!isGhost && (
                    <mesh
                      position={[0, 0.0, 0.004]}
                      geometry={heroicMaleAssets.base.geometries.heroicFacePatch}
                      material={heroicMaleAssets.pack.faceMat}
                    />
                  )}
                </>
              ) : (
                <mesh
                  geometry={g.head}
                  material={skinMat}
                  castShadow={castShadow}
                />
              )}

              {/* Expressive Eyes (suppressed on custom Nendoroid-Chibi painted faces) */}
              {isCustomChibiHead ? null : isWerewolfAlly && !isGhost ? (
                <>
                  <mesh
                    position={[-0.095, 0.02, 0.215]}
                    geometry={g.eyeSclera}
                    material={m.wolfEye}
                  />
                  <mesh
                    position={[0.095, 0.02, 0.215]}
                    geometry={g.eyeSclera}
                    material={m.wolfEye}
                  />
                </>
              ) : characterSkin === 'gojo' ? (
                <>
                  {/* Sleek Black Blindfold + subtle Six-Eyes shimmer */}
                  <mesh
                    position={[0, 0.025, 0]}
                    geometry={g.blindfold}
                    material={isGhost ? m.ghost : m.obsidianCloth}
                    castShadow={castShadow}
                  />
                  {!isGhost && (
                    <mesh
                      position={[0, 0.025, 0.218]}
                      scale={[2.6, 0.35, 1]}
                      geometry={g.eyeSlit}
                      material={m.sixEyesShimmer}
                    />
                  )}
                </>
              ) : characterSkin === 'batman' ? (
                <>
                  <mesh
                    position={[-0.095, 0.022, 0.218]}
                    rotation={[0, 0, -0.14]}
                    geometry={g.eyeSlit}
                    material={isGhost ? m.ghost : m.batEye}
                  />
                  <mesh
                    position={[0.095, 0.022, 0.218]}
                    rotation={[0, 0, 0.14]}
                    geometry={g.eyeSlit}
                    material={isGhost ? m.ghost : m.batEye}
                  />
                </>
              ) : characterSkin === 'uchiha' ? (
                <>
                  <mesh
                    position={[-0.095, 0.02, 0.214]}
                    geometry={g.eyeSclera}
                    material={isGhost ? m.ghost : m.sharinganEye}
                  />
                  <mesh
                    position={[-0.095, 0.02, 0.221]}
                    geometry={g.eyePupil}
                    material={isGhost ? m.ghost : m.eyePupil}
                  />
                  <mesh
                    position={[0.095, 0.02, 0.214]}
                    geometry={g.eyeSclera}
                    material={isGhost ? m.ghost : m.sharinganEye}
                  />
                  <mesh
                    position={[0.095, 0.02, 0.221]}
                    geometry={g.eyePupil}
                    material={isGhost ? m.ghost : m.eyePupil}
                  />
                </>
              ) : characterSkin === 'sung_jin_woo' ? (
                <>
                  <mesh
                    position={[-0.095, 0.02, 0.215]}
                    geometry={g.eyeSlit}
                    material={isGhost ? m.ghost : m.monarchEye}
                  />
                  <mesh
                    position={[0.095, 0.02, 0.215]}
                    geometry={g.eyeSlit}
                    material={isGhost ? m.ghost : m.monarchEye}
                  />
                </>
              ) : characterSkin === 'gohan' ? (
                <>
                  <mesh
                    position={[-0.095, 0.02, 0.214]}
                    geometry={g.eyeSclera}
                    material={isGhost ? m.ghost : m.beastEye}
                  />
                  <mesh
                    position={[-0.095, 0.02, 0.22]}
                    geometry={g.eyePupil}
                    material={isGhost ? m.ghost : m.eyePupil}
                  />
                  <mesh
                    position={[0.095, 0.02, 0.214]}
                    geometry={g.eyeSclera}
                    material={isGhost ? m.ghost : m.beastEye}
                  />
                  <mesh
                    position={[0.095, 0.02, 0.22]}
                    geometry={g.eyePupil}
                    material={isGhost ? m.ghost : m.eyePupil}
                  />
                </>
              ) : characterSkin === 'aizen' ? (
                <>
                  <mesh
                    position={[-0.095, 0.02, 0.213]}
                    geometry={g.eyeSclera}
                    material={isGhost ? m.ghost : m.eyeSclera}
                  />
                  <mesh
                    position={[-0.095, 0.02, 0.22]}
                    geometry={g.eyePupil}
                    material={isGhost ? m.ghost : m.amberEye}
                  />
                  <mesh
                    position={[0.095, 0.02, 0.213]}
                    geometry={g.eyeSclera}
                    material={isGhost ? m.ghost : m.eyeSclera}
                  />
                  <mesh
                    position={[0.095, 0.02, 0.22]}
                    geometry={g.eyePupil}
                    material={isGhost ? m.ghost : m.amberEye}
                  />
                </>
              ) : characterSkin === 'piccolo' ? (
                <>
                  <mesh
                    position={[-0.095, 0.02, 0.215]}
                    geometry={g.eyeSlit}
                    material={isGhost ? m.ghost : m.eyeSclera}
                  />
                  <mesh
                    position={[-0.095, 0.02, 0.221]}
                    scale={[0.7, 0.7, 1]}
                    geometry={g.eyePupil}
                    material={isGhost ? m.ghost : m.eyePupil}
                  />
                  <mesh
                    position={[0.095, 0.02, 0.215]}
                    geometry={g.eyeSlit}
                    material={isGhost ? m.ghost : m.eyeSclera}
                  />
                  <mesh
                    position={[0.095, 0.02, 0.221]}
                    scale={[0.7, 0.7, 1]}
                    geometry={g.eyePupil}
                    material={isGhost ? m.ghost : m.eyePupil}
                  />
                </>
              ) : characterSkin === 'kurumi_tokisaki' ? (
                characterForm === 0 ? (
                  <>
                    {/* Right eye (viewer's left, -X): deep crimson ruby eye */}
                    <mesh
                      position={[-0.095, 0.02, 0.214]}
                      geometry={g.eyeSclera}
                      material={isGhost ? m.ghost : m.sharinganEye}
                    />
                    <mesh
                      position={[-0.095, 0.02, 0.22]}
                      geometry={g.eyePupil}
                      material={isGhost ? m.ghost : m.eyePupil}
                    />
                    {/* Left eye (viewer's right, +X): luminous golden Zafkiel clock eye */}
                    <mesh
                      position={[0.095, 0.02, 0.214]}
                      geometry={g.eyeSclera}
                      material={isGhost ? m.ghost : m.kurumiClockGold}
                    />
                    <mesh
                      position={[0.095, 0.02, 0.223]}
                      geometry={g.kurumiClockPupil}
                      material={isGhost ? m.ghost : m.eyePupil}
                    />
                    <mesh
                      position={[0.095, 0.024, 0.224]}
                      scale={[0.35, 0.78, 1]}
                      geometry={g.eyePupil}
                      material={isGhost ? m.ghost : m.eyePupil}
                    />
                    {/* Mischievous playful Spirit smirk */}
                    {!isGhost && (
                      <mesh
                        position={[0, -0.105, 0.216]}
                        rotation={[0, 0, 0.06]}
                        scale={[0.75, 0.6, 0.8]}
                        geometry={g.eyebrow}
                        material={m.eyePupil}
                      />
                    )}
                  </>
                ) : (
                  <>
                    {/* Form 1: Cute curved winking right eye (viewer's left, -X) */}
                    <mesh
                      position={[-0.095, 0.024, 0.218]}
                      rotation={[0, 0, 0.14]}
                      scale={[1.05, 0.75, 1]}
                      geometry={g.eyeSlit}
                      material={isGhost ? m.ghost : m.eyePupil}
                    />
                    <mesh
                      position={[-0.132, 0.016, 0.218]}
                      rotation={[0, 0, -0.28]}
                      scale={[0.45, 0.65, 1]}
                      geometry={g.eyeSlit}
                      material={isGhost ? m.ghost : m.eyePupil}
                    />
                    {/* White medical eyepatch over left eye (viewer's right, +X) with criss-cross white straps */}
                    <mesh
                      position={[0.095, 0.022, 0.219]}
                      geometry={g.kurumiEyepatchGauze}
                      material={isGhost ? m.ghost : m.kurumiEyepatchWhite}
                    />
                    <mesh
                      position={[0.095, 0.022, 0.222]}
                      scale={[0.78, 0.72, 1.12]}
                      geometry={g.kurumiEyepatchGauze}
                      material={isGhost ? m.ghost : m.whiteCloth}
                    />
                    <mesh
                      position={[0, 0.068, 0]}
                      rotation={[Math.PI / 2, 0, 0]}
                      geometry={g.kurumiEyepatchStrap}
                      material={isGhost ? m.ghost : m.kurumiEyepatchWhite}
                    />
                    <mesh
                      position={[0, -0.005, 0]}
                      rotation={[Math.PI / 2 - 0.25, 0.05, -0.22]}
                      geometry={g.kurumiEyepatchStrap}
                      material={isGhost ? m.ghost : m.kurumiEyepatchWhite}
                    />
                    {/* Signature chocolate Pocky stick in mouth */}
                    {!isGhost && (
                      <group position={[0, -0.092, 0.27]} rotation={[Math.PI / 2 + 0.16, 0, 0]}>
                        <mesh
                          geometry={g.kurumiPockyStick}
                          material={m.kurumiPockyChoco}
                        />
                        <mesh
                          position={[0, 0.072, 0]}
                          geometry={g.kurumiPockyTip}
                          material={m.kurumiPockyBiscuit}
                        />
                      </group>
                    )}
                  </>
                )
              ) : characterSkin === 'rimuru_tempest' ? (
                <>
                  <mesh
                    position={[-0.095, 0.02, 0.214]}
                    geometry={g.eyeSclera}
                    material={isGhost ? m.ghost : m.slimeGoldenEye}
                  />
                  <mesh
                    position={[-0.095, 0.02, 0.22]}
                    geometry={g.eyePupil}
                    material={isGhost ? m.ghost : m.eyePupil}
                  />
                  <mesh
                    position={[0.095, 0.02, 0.214]}
                    geometry={g.eyeSclera}
                    material={isGhost ? m.ghost : m.slimeGoldenEye}
                  />
                  <mesh
                    position={[0.095, 0.02, 0.22]}
                    geometry={g.eyePupil}
                    material={isGhost ? m.ghost : m.eyePupil}
                  />
                </>
              ) : characterSkin === 'nezuko_kamado' ? (
                characterForm === 1 ? (
                  <>
                    <mesh
                      position={[-0.095, 0.02, 0.216]}
                      geometry={g.eyeSlit}
                      material={isGhost ? m.ghost : m.nezukoDemonEye}
                    />
                    <mesh
                      position={[0.095, 0.02, 0.216]}
                      geometry={g.eyeSlit}
                      material={isGhost ? m.ghost : m.nezukoDemonEye}
                    />
                    {/* Dark crimson demon vine marks */}
                    {!isGhost && (
                      <>
                        <mesh
                          position={[-0.14, 0.1, 0.216]}
                          rotation={[0, 0, -0.4]}
                          scale={[0.45, 0.55, 0.5]}
                          geometry={g.hairStrand}
                          material={m.kurumiCrimson}
                        />
                        <mesh
                          position={[0.14, -0.05, 0.216]}
                          rotation={[0, 0, 0.4]}
                          scale={[0.45, 0.55, 0.5]}
                          geometry={g.hairStrand}
                          material={m.kurumiCrimson}
                        />
                      </>
                    )}
                  </>
                ) : (
                  <>
                    <mesh
                      position={[-0.095, 0.02, 0.214]}
                      geometry={g.eyeSclera}
                      material={isGhost ? m.ghost : m.nezukoPink}
                    />
                    <mesh
                      position={[-0.095, 0.02, 0.22]}
                      geometry={g.eyePupil}
                      material={isGhost ? m.ghost : m.eyePupil}
                    />
                    <mesh
                      position={[0.095, 0.02, 0.214]}
                      geometry={g.eyeSclera}
                      material={isGhost ? m.ghost : m.nezukoPink}
                    />
                    <mesh
                      position={[0.095, 0.02, 0.22]}
                      geometry={g.eyePupil}
                      material={isGhost ? m.ghost : m.eyePupil}
                    />
                    {/* Green bamboo muzzle with red strap */}
                    <mesh
                      position={[0, -0.085, 0.23]}
                      rotation={[0, 0, Math.PI / 2]}
                      geometry={g.bambooMuzzle}
                      material={isGhost ? m.ghost : m.nezukoBamboo}
                      castShadow={castShadow}
                    />
                    <mesh
                      position={[0, -0.085, 0.01]}
                      rotation={[Math.PI / 2, 0, 0]}
                      geometry={g.muzzleStrap}
                      material={isGhost ? m.ghost : m.crimsonTrim}
                    />
                  </>
                )
              ) : characterSkin === 'zero_two' ? (
                <>
                  <mesh
                    position={[-0.095, 0.02, 0.214]}
                    geometry={g.eyeSclera}
                    material={isGhost ? m.ghost : m.zeroTwoTealEye}
                  />
                  <mesh
                    position={[-0.095, 0.02, 0.22]}
                    geometry={g.eyePupil}
                    material={isGhost ? m.ghost : m.eyePupil}
                  />
                  <mesh
                    position={[0.095, 0.02, 0.214]}
                    geometry={g.eyeSclera}
                    material={isGhost ? m.ghost : m.zeroTwoTealEye}
                  />
                  <mesh
                    position={[0.095, 0.02, 0.22]}
                    geometry={g.eyePupil}
                    material={isGhost ? m.ghost : m.eyePupil}
                  />
                  {!isGhost && (
                    <>
                      <mesh
                        position={[-0.145, 0.022, 0.216]}
                        scale={[0.6, 0.65, 1]}
                        geometry={g.blushCheek}
                        material={m.kurumiCrimson}
                      />
                      <mesh
                        position={[0.145, 0.022, 0.216]}
                        scale={[0.6, 0.65, 1]}
                        geometry={g.blushCheek}
                        material={m.kurumiCrimson}
                      />
                    </>
                  )}
                </>
              ) : characterSkin === 'megumin' ? (
                <>
                  <mesh
                    position={[-0.095, 0.02, 0.214]}
                    geometry={g.eyeSclera}
                    material={isGhost ? m.ghost : m.sharinganEye}
                  />
                  <mesh
                    position={[-0.095, 0.02, 0.22]}
                    geometry={g.eyePupil}
                    material={isGhost ? m.ghost : m.eyePupil}
                  />
                  <mesh
                    position={[0.095, 0.02, 0.214]}
                    geometry={g.eyeSclera}
                    material={isGhost ? m.ghost : m.sharinganEye}
                  />
                  <mesh
                    position={[0.095, 0.02, 0.22]}
                    geometry={g.eyePupil}
                    material={isGhost ? m.ghost : m.eyePupil}
                  />
                </>
              ) : characterSkin === 'saber_artoria' || characterSkin === 'frieren' ? (
                <>
                  <mesh
                    position={[-0.095, 0.02, 0.214]}
                    geometry={g.eyeSclera}
                    material={isGhost ? m.ghost : m.saberEmeraldEye}
                  />
                  <mesh
                    position={[-0.095, 0.02, 0.22]}
                    geometry={g.eyePupil}
                    material={isGhost ? m.ghost : m.eyePupil}
                  />
                  <mesh
                    position={[0.095, 0.02, 0.214]}
                    geometry={g.eyeSclera}
                    material={isGhost ? m.ghost : m.saberEmeraldEye}
                  />
                  <mesh
                    position={[0.095, 0.02, 0.22]}
                    geometry={g.eyePupil}
                    material={isGhost ? m.ghost : m.eyePupil}
                  />
                </>
              ) : characterSkin === 'makima' ? (
                <>
                  <mesh
                    position={[-0.095, 0.02, 0.214]}
                    geometry={g.eyeSclera}
                    material={isGhost ? m.ghost : m.makimaSpiralEye}
                  />
                  <mesh
                    position={[-0.095, 0.02, 0.22]}
                    scale={[0.55, 0.55, 1]}
                    geometry={g.eyePupil}
                    material={isGhost ? m.ghost : m.crimsonTrim}
                  />
                  <mesh
                    position={[0.095, 0.02, 0.214]}
                    geometry={g.eyeSclera}
                    material={isGhost ? m.ghost : m.makimaSpiralEye}
                  />
                  <mesh
                    position={[0.095, 0.02, 0.22]}
                    scale={[0.55, 0.55, 1]}
                    geometry={g.eyePupil}
                    material={isGhost ? m.ghost : m.crimsonTrim}
                  />
                </>
              ) : characterSkin === 'raiden_shogun' ? (
                <>
                  <mesh
                    position={[-0.095, 0.02, 0.214]}
                    geometry={g.eyeSclera}
                    material={isGhost ? m.ghost : m.raidenElectro}
                  />
                  <mesh
                    position={[-0.095, 0.02, 0.22]}
                    geometry={g.eyePupil}
                    material={isGhost ? m.ghost : m.eyePupil}
                  />
                  <mesh
                    position={[0.095, 0.02, 0.214]}
                    geometry={g.eyeSclera}
                    material={isGhost ? m.ghost : m.raidenElectro}
                  />
                  <mesh
                    position={[0.095, 0.02, 0.22]}
                    geometry={g.eyePupil}
                    material={isGhost ? m.ghost : m.eyePupil}
                  />
                </>
              ) : characterSkin === 'hu_tao' ? (
                <>
                  <mesh
                    position={[-0.095, 0.02, 0.214]}
                    geometry={g.eyeSclera}
                    material={isGhost ? m.ghost : m.huTaoPlumEye}
                  />
                  <mesh
                    position={[-0.095, 0.02, 0.22]}
                    scale={[0.65, 0.65, 1]}
                    geometry={g.plumeFlower}
                    material={isGhost ? m.ghost : m.kurumiClockGold}
                  />
                  <mesh
                    position={[0.095, 0.02, 0.214]}
                    geometry={g.eyeSclera}
                    material={isGhost ? m.ghost : m.huTaoPlumEye}
                  />
                  <mesh
                    position={[0.095, 0.02, 0.22]}
                    scale={[0.65, 0.65, 1]}
                    geometry={g.plumeFlower}
                    material={isGhost ? m.ghost : m.kurumiClockGold}
                  />
                </>
              ) : (
                <>
                  <mesh
                    position={[-0.095, 0.02, 0.213]}
                    geometry={g.eyeSclera}
                    material={isGhost ? m.ghost : m.eyeSclera}
                  />
                  <mesh
                    position={[-0.095, 0.02, 0.22]}
                    geometry={g.eyePupil}
                    material={isGhost ? m.ghost : m.eyePupil}
                  />
                  <mesh
                    position={[0.095, 0.02, 0.213]}
                    geometry={g.eyeSclera}
                    material={isGhost ? m.ghost : m.eyeSclera}
                  />
                  <mesh
                    position={[0.095, 0.02, 0.22]}
                    geometry={g.eyePupil}
                    material={isGhost ? m.ghost : m.eyePupil}
                  />
                </>
              )}

              {/* Eyebrows (hidden under Gojo blindfold and custom Chibi painted faces) */}
              {characterSkin !== 'gojo' && !isCustomChibiHead && (
                <>
                  <mesh
                    position={[-0.095, 0.085, 0.216]}
                    rotation={[
                      0,
                      0,
                      isWerewolfAlly ||
                      characterSkin !== 'none' ||
                      auraEmote === 'tsundere_stomp'
                        ? -0.22
                        : 0.06,
                    ]}
                    geometry={g.eyebrow}
                    material={isGhost ? m.ghost : m.eyebrow}
                  />
                  <mesh
                    position={[0.095, 0.085, 0.216]}
                    rotation={[
                      0,
                      0,
                      isWerewolfAlly ||
                      characterSkin !== 'none' ||
                      auraEmote === 'tsundere_stomp'
                        ? 0.22
                        : -0.06,
                    ]}
                    geometry={g.eyebrow}
                    material={isGhost ? m.ghost : m.eyebrow}
                  />
                </>
              )}

              {/* Cute Blush Cheek Bars (Tsundere Stomp only; custom Chibi has painted blush) */}
              {auraEmote === 'tsundere_stomp' &&
                !isGhost &&
                characterSkin !== 'batman' &&
                !isCustomChibiHead && (
                  <>
                    <mesh
                      position={[-0.118, -0.042, 0.215]}
                      geometry={g.blushCheek}
                      material={m.tsundereBlush}
                    />
                    <mesh
                      position={[0.118, -0.042, 0.215]}
                      geometry={g.blushCheek}
                      material={m.tsundereBlush}
                    />
                  </>
                )}

              {/* Low-poly Nose (suppressed on custom Chibi painted faces) */}
              {!isCustomChibiHead && (
                <mesh
                  position={[0, -0.04, 0.22]}
                  geometry={g.nose}
                  material={noseMat}
                />
              )}

              {/* Piccolo Pointed Namekian Ears (always kept even with Hat) */}
              {characterSkin === 'piccolo' && (
                <>
                  <mesh
                    position={[-0.24, 0.02, -0.02]}
                    rotation={[0, 0, 1.15]}
                    geometry={g.pointedEar}
                    material={skinMat}
                    castShadow={castShadow}
                  />
                  <mesh
                    position={[0.24, 0.02, -0.02]}
                    rotation={[0, 0, -1.15]}
                    geometry={g.pointedEar}
                    material={skinMat}
                    castShadow={castShadow}
                  />
                </>
              )}

              {/* Skin Headgear / Hair (hidden when HatMesh has head-slot precedence) */}
              {!hasHatOverride && characterSkin === 'piccolo' && (
                <group>
                  <mesh
                    position={[0, 0.21, 0]}
                    rotation={[Math.PI / 2, 0, 0]}
                    geometry={g.turbanWrap}
                    material={isGhost ? m.ghost : m.whiteCloth}
                    castShadow={castShadow}
                  />
                  <mesh
                    position={[0, 0.24, 0]}
                    geometry={g.turbanCrown}
                    material={isGhost ? m.ghost : m.whiteCloth}
                    castShadow={castShadow}
                  />
                  <mesh
                    position={[0, 0.24, 0.23]}
                    geometry={g.turbanGem}
                    material={isGhost ? m.ghost : m.purpleGi}
                  />
                  <mesh
                    position={[-0.08, 0.21, 0.23]}
                    rotation={[0.95, 0, 0.22]}
                    geometry={g.antenna}
                    material={skinMat}
                  />
                  <mesh
                    position={[0.08, 0.21, 0.23]}
                    rotation={[0.95, 0, -0.22]}
                    geometry={g.antenna}
                    material={skinMat}
                  />
                </group>
              )}

              {!hasHatOverride && characterSkin === 'uchiha' && (
                <group>
                  <mesh
                    position={[0, 0.145, 0]}
                    geometry={g.headbandBand}
                    material={isGhost ? m.ghost : m.obsidianCloth}
                    castShadow={castShadow}
                  />
                  <mesh
                    position={[0, 0.145, 0.226]}
                    geometry={g.headbandPlate}
                    material={isGhost ? m.ghost : m.steelMetal}
                  />
                  <mesh
                    position={[0, 0.22, -0.01]}
                    geometry={g.hairTop}
                    material={isGhost ? m.ghost : m.ravenHair}
                    castShadow={castShadow}
                  />
                  <mesh
                    position={[0, 0.04, -0.2]}
                    geometry={g.hairBack}
                    material={isGhost ? m.ghost : m.ravenHair}
                    castShadow={castShadow}
                  />
                  <mesh
                    position={[-0.14, 0.31, -0.06]}
                    rotation={[-0.35, 0, 0.42]}
                    geometry={g.hairSpike}
                    material={isGhost ? m.ghost : m.ravenHair}
                  />
                  <mesh
                    position={[0.14, 0.31, -0.06]}
                    rotation={[-0.35, 0, -0.42]}
                    geometry={g.hairSpike}
                    material={isGhost ? m.ghost : m.ravenHair}
                  />
                  <mesh
                    position={[0, 0.33, -0.14]}
                    rotation={[-0.65, 0, 0]}
                    geometry={g.hairSpike}
                    material={isGhost ? m.ghost : m.ravenHair}
                  />
                </group>
              )}

              {!hasHatOverride && characterSkin === 'sung_jin_woo' && (
                <group>
                  <mesh
                    position={[0, 0.21, -0.01]}
                    geometry={g.hairTop}
                    material={isGhost ? m.ghost : m.ravenHair}
                    castShadow={castShadow}
                  />
                  <mesh
                    position={[0, 0.04, -0.2]}
                    geometry={g.hairBack}
                    material={isGhost ? m.ghost : m.ravenHair}
                    castShadow={castShadow}
                  />
                  <mesh
                    position={[-0.11, 0.14, 0.19]}
                    rotation={[0.2, 0, 0.28]}
                    geometry={g.hairParted}
                    material={isGhost ? m.ghost : m.ravenHair}
                  />
                  <mesh
                    position={[0.11, 0.15, 0.19]}
                    rotation={[0.2, 0, -0.22]}
                    geometry={g.hairParted}
                    material={isGhost ? m.ghost : m.ravenHair}
                  />
                </group>
              )}

              {!hasHatOverride && characterSkin === 'gohan' && (
                <group>
                  <mesh
                    position={[0, 0.21, -0.02]}
                    geometry={g.hairTop}
                    material={isGhost ? m.ghost : m.silverHair}
                    castShadow={castShadow}
                  />
                  <mesh
                    position={[0, 0.39, -0.04]}
                    rotation={[-0.18, 0, 0]}
                    geometry={g.hairSpikeTall}
                    material={isGhost ? m.ghost : m.silverHair}
                    castShadow={castShadow}
                  />
                  <mesh
                    position={[-0.13, 0.36, -0.02]}
                    rotation={[-0.2, 0, 0.32]}
                    geometry={g.hairSpikeTall}
                    material={isGhost ? m.ghost : m.silverHair}
                    castShadow={castShadow}
                  />
                  <mesh
                    position={[0.13, 0.36, -0.02]}
                    rotation={[-0.2, 0, -0.32]}
                    geometry={g.hairSpikeTall}
                    material={isGhost ? m.ghost : m.silverHair}
                    castShadow={castShadow}
                  />
                  <mesh
                    position={[0, 0.32, -0.17]}
                    rotation={[-0.65, 0, 0]}
                    geometry={g.hairSpikeTall}
                    material={isGhost ? m.ghost : m.silverHair}
                  />
                  <mesh
                    position={[0.06, 0.17, 0.22]}
                    rotation={[0.55, 0, -0.18]}
                    geometry={g.hairSpike}
                    material={isGhost ? m.ghost : m.silverHair}
                  />
                </group>
              )}

              {!hasHatOverride && characterSkin === 'batman' && (
                <group>
                  <mesh
                    position={[0, 0.085, 0]}
                    geometry={g.cowlMask}
                    material={isGhost ? m.ghost : m.obsidianCloth}
                    castShadow={castShadow}
                  />
                  <mesh
                    position={[-0.17, 0.31, 0.02]}
                    rotation={[-0.08, 0, 0.08]}
                    geometry={g.batEar}
                    material={isGhost ? m.ghost : m.obsidianCloth}
                    castShadow={castShadow}
                  />
                  <mesh
                    position={[0.17, 0.31, 0.02]}
                    rotation={[-0.08, 0, -0.08]}
                    geometry={g.batEar}
                    material={isGhost ? m.ghost : m.obsidianCloth}
                    castShadow={castShadow}
                  />
                </group>
              )}

              {!hasHatOverride && characterSkin === 'gojo' && (
                <group>
                  <mesh
                    position={[0, 0.22, -0.01]}
                    geometry={g.hairTop}
                    material={isGhost ? m.ghost : m.snowHair}
                    castShadow={castShadow}
                  />
                  <mesh
                    position={[0, 0.4, 0.01]}
                    geometry={g.hairSpikeTall}
                    material={isGhost ? m.ghost : m.snowHair}
                    castShadow={castShadow}
                  />
                  <mesh
                    position={[-0.13, 0.37, 0.02]}
                    rotation={[0.08, 0, 0.24]}
                    geometry={g.hairSpikeTall}
                    material={isGhost ? m.ghost : m.snowHair}
                    castShadow={castShadow}
                  />
                  <mesh
                    position={[0.13, 0.37, 0.02]}
                    rotation={[0.08, 0, -0.24]}
                    geometry={g.hairSpikeTall}
                    material={isGhost ? m.ghost : m.snowHair}
                    castShadow={castShadow}
                  />
                  <mesh
                    position={[-0.07, 0.35, -0.14]}
                    rotation={[-0.38, 0, 0.16]}
                    geometry={g.hairSpike}
                    material={isGhost ? m.ghost : m.snowHair}
                  />
                  <mesh
                    position={[0.07, 0.35, -0.14]}
                    rotation={[-0.38, 0, -0.16]}
                    geometry={g.hairSpike}
                    material={isGhost ? m.ghost : m.snowHair}
                  />
                </group>
              )}

              {!hasHatOverride && characterSkin === 'jotaro' && (
                <group>
                  <mesh
                    position={[0, 0.22, -0.01]}
                    geometry={g.peakedCapCrown}
                    material={isGhost ? m.ghost : m.navyUniform}
                    castShadow={castShadow}
                  />
                  <mesh
                    position={[0, 0.15, 0.22]}
                    rotation={[0.22, 0, 0]}
                    geometry={g.peakedCapVisor}
                    material={isGhost ? m.ghost : m.navyUniform}
                    castShadow={castShadow}
                  />
                  <mesh
                    position={[0.06, 0.22, 0.23]}
                    geometry={g.capEmblem}
                    material={isGhost ? m.ghost : m.goldMetal}
                  />
                  <mesh
                    position={[0, 0.06, -0.2]}
                    geometry={g.hairBack}
                    material={isGhost ? m.ghost : m.ravenHair}
                    castShadow={castShadow}
                  />
                </group>
              )}

              {!hasHatOverride && characterSkin === 'aizen' && (
                <group>
                  <mesh
                    position={[0, 0.21, -0.02]}
                    geometry={g.hairTop}
                    material={isGhost ? m.ghost : m.auburnHair}
                    castShadow={castShadow}
                  />
                  <mesh
                    position={[0, 0.04, -0.2]}
                    geometry={g.hairBack}
                    material={isGhost ? m.ghost : m.auburnHair}
                    castShadow={castShadow}
                  />
                  <mesh
                    position={[0.04, 0.11, 0.22]}
                    rotation={[0.14, 0, -0.16]}
                    geometry={g.hairStrand}
                    material={isGhost ? m.ghost : m.auburnHair}
                  />
                </group>
              )}

              {/* 14 Anime Female / Dual-Form Hair & Headgear */}
              {!hasHatOverride && isKurumiChibi && kurumiAssets && (
                <group>
                  {/* Smooth enveloping glossy jet-black anime hair cap + wispy curved bangs + hime sidelocks */}
                  <mesh
                    position={[0, 0.02, -0.025]}
                    rotation={[-0.22, 0, 0]}
                    geometry={kurumiAssets.geometries.hairCap}
                    material={isGhost ? m.ghost : kurumiAssets.materials.hairGlossy}
                    castShadow={castShadow}
                  />
                  <mesh
                    geometry={kurumiAssets.geometries.bangCenter}
                    material={isGhost ? m.ghost : kurumiAssets.materials.hairGlossy}
                  />
                  <mesh
                    geometry={kurumiAssets.geometries.bangLeft}
                    material={isGhost ? m.ghost : kurumiAssets.materials.hairGlossy}
                  />
                  <mesh
                    geometry={kurumiAssets.geometries.bangRight}
                    material={isGhost ? m.ghost : kurumiAssets.materials.hairGlossy}
                  />
                  <mesh
                    geometry={kurumiAssets.geometries.bangOuterL}
                    material={isGhost ? m.ghost : kurumiAssets.materials.hairGlossy}
                  />
                  <mesh
                    geometry={kurumiAssets.geometries.bangOuterR}
                    material={isGhost ? m.ghost : kurumiAssets.materials.hairGlossy}
                  />
                  <mesh
                    geometry={kurumiAssets.geometries.sideLockL}
                    material={isGhost ? m.ghost : kurumiAssets.materials.hairGlossy}
                  />
                  <mesh
                    geometry={kurumiAssets.geometries.sideLockR}
                    material={isGhost ? m.ghost : kurumiAssets.materials.hairGlossy}
                  />
                  {characterForm === 0 ? (
                    <>
                      {/* Form 0: Sweeping animated twin-tails cascading outward & downward */}
                      <group ref={kurumiTwinTailLRef} position={[-0.24, 0.14, -0.05]}>
                        <mesh
                          geometry={kurumiAssets.geometries.twinTailMainL}
                          material={isGhost ? m.ghost : kurumiAssets.materials.hairGlossy}
                          castShadow={castShadow}
                        />
                        <mesh
                          geometry={kurumiAssets.geometries.twinTailSecondaryL}
                          material={isGhost ? m.ghost : kurumiAssets.materials.hairGlossy}
                          castShadow={castShadow}
                        />
                        <mesh
                          geometry={kurumiAssets.geometries.twinTailWispL}
                          material={isGhost ? m.ghost : kurumiAssets.materials.hairGlossy}
                        />
                      </group>
                      <group ref={kurumiTwinTailRRef} position={[0.24, 0.14, -0.05]}>
                        <mesh
                          geometry={kurumiAssets.geometries.twinTailMainR}
                          material={isGhost ? m.ghost : kurumiAssets.materials.hairGlossy}
                          castShadow={castShadow}
                        />
                        <mesh
                          geometry={kurumiAssets.geometries.twinTailSecondaryR}
                          material={isGhost ? m.ghost : kurumiAssets.materials.hairGlossy}
                          castShadow={castShadow}
                        />
                        <mesh
                          geometry={kurumiAssets.geometries.twinTailWispR}
                          material={isGhost ? m.ghost : kurumiAssets.materials.hairGlossy}
                        />
                      </group>
                      {/* Iconic crimson-orange ruffled gothic headdress + black lattice + flowing side ribbons */}
                      <mesh
                        position={[0, 0.08, 0.03]}
                        geometry={kurumiAssets.geometries.headdressArch}
                        material={isGhost ? m.ghost : m.kurumiAstralFlame}
                        castShadow={castShadow}
                      />
                      <mesh
                        position={[0, 0.088, 0.042]}
                        geometry={kurumiAssets.geometries.headdressLattice}
                        material={isGhost ? m.ghost : kurumiAssets.materials.astralBlackVelvet}
                      />
                      {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((idx) => {
                        const a = 0.12 * Math.PI + (idx / 8) * 0.76 * Math.PI;
                        return (
                          <mesh
                            key={`kurumi-hd-ruffle-${idx}`}
                            position={[Math.cos(a) * 0.295, 0.08 + Math.sin(a) * 0.295, 0.025]}
                            scale={[0.85, 0.85, 0.85]}
                            geometry={g.kurumiRuffleDot}
                            material={isGhost ? m.ghost : m.kurumiAstralOrange}
                          />
                        );
                      })}
                      {/* Twin side crimson bows & sweeping curved ribbon tails */}
                      <group position={[-0.26, 0.13, 0.02]}>
                        <mesh
                          rotation={[0, 0, -0.55]}
                          scale={[0.75, 0.82, 0.6]}
                          geometry={g.kurumiBowWing}
                          material={isGhost ? m.ghost : m.kurumiAstralFlame}
                        />
                        <mesh
                          geometry={kurumiAssets.geometries.headdressRibbonL}
                          material={isGhost ? m.ghost : m.kurumiAstralFlame}
                        />
                      </group>
                      <group position={[0.26, 0.13, 0.02]}>
                        <mesh
                          rotation={[0, 0, 0.55]}
                          scale={[0.75, 0.82, 0.6]}
                          geometry={g.kurumiBowWing}
                          material={isGhost ? m.ghost : m.kurumiAstralFlame}
                        />
                        <mesh
                          geometry={kurumiAssets.geometries.headdressRibbonR}
                          material={isGhost ? m.ghost : m.kurumiAstralFlame}
                        />
                      </group>
                    </>
                  ) : (
                    <>
                      {/* Form 1: Silky long flowing loose straight jet-black hair (no twin-tails) */}
                      <group ref={kurumiLooseHairRef} position={[0, 0.06, -0.02]}>
                        <mesh
                          geometry={kurumiAssets.geometries.looseHairCurtain}
                          material={isGhost ? m.ghost : kurumiAssets.materials.hairGlossy}
                          castShadow={castShadow}
                        />
                        <mesh
                          geometry={kurumiAssets.geometries.looseHairLock0}
                          material={isGhost ? m.ghost : kurumiAssets.materials.hairGlossy}
                          castShadow={castShadow}
                        />
                        <mesh
                          geometry={kurumiAssets.geometries.looseHairLock1}
                          material={isGhost ? m.ghost : kurumiAssets.materials.hairGlossy}
                          castShadow={castShadow}
                        />
                        <mesh
                          geometry={kurumiAssets.geometries.looseHairLock2}
                          material={isGhost ? m.ghost : kurumiAssets.materials.hairGlossy}
                          castShadow={castShadow}
                        />
                        <mesh
                          geometry={kurumiAssets.geometries.looseHairLock3}
                          material={isGhost ? m.ghost : kurumiAssets.materials.hairGlossy}
                          castShadow={castShadow}
                        />
                        <mesh
                          geometry={kurumiAssets.geometries.looseHairLock4}
                          material={isGhost ? m.ghost : kurumiAssets.materials.hairGlossy}
                          castShadow={castShadow}
                        />
                      </group>
                      {/* 3 Sculpted Multi-Petal Crimson Roses & Black Ribbon Hairpiece on viewer's right (+X) */}
                      {(
                        [
                          { pos: [0.175, 0.225, 0.08], rot: [0.4, 0.2, -0.55], sc: 1.15 },
                          { pos: [0.24, 0.165, 0.07], rot: [0.35, 0.25, -0.95], sc: 1.0 },
                          { pos: [0.265, 0.095, 0.055], rot: [0.3, 0.25, -1.2], sc: 0.82 },
                        ] as const
                      ).map((rose, idx) => (
                        <group
                          key={`kurumi-hair-rose-${idx}`}
                          position={[rose.pos[0], rose.pos[1], rose.pos[2]]}
                          rotation={[rose.rot[0], rose.rot[1], rose.rot[2]]}
                          scale={[rose.sc, rose.sc, rose.sc]}
                        >
                          <mesh
                            geometry={kurumiAssets.geometries.roseCupOuter}
                            material={isGhost ? m.ghost : kurumiAssets.materials.roseVelvetOuter}
                            castShadow={castShadow}
                          />
                          <mesh
                            geometry={kurumiAssets.geometries.roseCupMid}
                            material={isGhost ? m.ghost : kurumiAssets.materials.roseVelvetInner}
                          />
                          <mesh
                            position={[0, 0.036, 0]}
                            geometry={kurumiAssets.geometries.roseBudCore}
                            material={isGhost ? m.ghost : kurumiAssets.materials.roseVelvetInner}
                          />
                        </group>
                      ))}
                      {/* Flowing black ribbon bow & curved tails beneath the roses */}
                      <group position={[0.265, 0.035, 0.03]}>
                        <mesh
                          rotation={[0, 0, -0.5]}
                          scale={[0.85, 0.9, 0.6]}
                          geometry={g.kurumiBowWing}
                          material={isGhost ? m.ghost : kurumiAssets.materials.astralBlackVelvet}
                        />
                        <mesh
                          geometry={kurumiAssets.geometries.headdressRibbonR}
                          material={isGhost ? m.ghost : kurumiAssets.materials.astralBlackVelvet}
                        />
                      </group>
                    </>
                  )}
                </group>
              )}

              {!hasHatOverride && isRimuruPenguinChibi && chibiAssets && (
                <group>
                  {/* Cozy oversized navy-blue Penguin Hood framing Rimuru's sky-blue hair */}
                  <mesh
                    position={[0, 0.05, -0.09]}
                    rotation={[-0.32, 0, 0]}
                    geometry={chibiAssets.geometries.penguinHoodDome}
                    material={isGhost ? m.ghost : chibiAssets.materials.penguinNavy}
                    castShadow={castShadow}
                  />
                  <mesh
                    position={[0, 0.02, 0.06]}
                    geometry={chibiAssets.geometries.penguinHoodRim}
                    material={isGhost ? m.ghost : chibiAssets.materials.penguinNavy}
                  />
                  {/* Golden-yellow Penguin Beak on top-center of hood */}
                  <mesh
                    position={[0, 0.285, 0.24]}
                    rotation={[Math.PI / 2 + 0.35, 0, 0]}
                    scale={[1.15, 1.0, 0.55]}
                    geometry={chibiAssets.geometries.penguinBeak}
                    material={isGhost ? m.ghost : chibiAssets.materials.penguinYellow}
                  />
                  {/* Penguin Hood Eyes (black with crisp white ring) + pink hood cheeks */}
                  {([-1, 1] as const).map((side) => (
                    <group key={`penguin-hood-eye-${side}`}>
                      <mesh
                        position={[side * 0.135, 0.31, 0.195]}
                        geometry={chibiAssets.geometries.penguinHoodEyeRing}
                        material={isGhost ? m.ghost : chibiAssets.materials.penguinWhite}
                      />
                      <mesh
                        position={[side * 0.138, 0.31, 0.215]}
                        geometry={chibiAssets.geometries.penguinHoodEyePupil}
                        material={isGhost ? m.ghost : chibiAssets.materials.penguinEyeBlack}
                      />
                      <mesh
                        position={[side * 0.195, 0.265, 0.18]}
                        scale={[1.2, 0.6, 0.6]}
                        geometry={chibiAssets.geometries.penguinHoodBlush}
                        material={isGhost ? m.ghost : chibiAssets.materials.penguinBlushPink}
                      />
                    </group>
                  ))}
                  {/* Fluffy sky-blue Rimuru bangs & shoulder-length locks peeking out of hood */}
                  <mesh
                    geometry={chibiAssets.geometries.rimuruBangCenter}
                    material={isGhost ? m.ghost : chibiAssets.materials.rimuruSkyHair}
                  />
                  <mesh
                    geometry={chibiAssets.geometries.rimuruBangL}
                    material={isGhost ? m.ghost : chibiAssets.materials.rimuruSkyHair}
                  />
                  <mesh
                    geometry={chibiAssets.geometries.rimuruBangR}
                    material={isGhost ? m.ghost : chibiAssets.materials.rimuruSkyHair}
                  />
                  <mesh
                    geometry={chibiAssets.geometries.rimuruSideLockL}
                    material={isGhost ? m.ghost : chibiAssets.materials.rimuruSkyHair}
                  />
                  <mesh
                    geometry={chibiAssets.geometries.rimuruSideLockR}
                    material={isGhost ? m.ghost : chibiAssets.materials.rimuruSkyHair}
                  />
                </group>
              )}

              {!hasHatOverride && isAstolfoChibi && chibiAssets && (
                <group>
                  {/* Fluffy bubblegum-pink hair dome + choppy bangs + crisp white side streak (+X) */}
                  <mesh
                    position={[0, 0.02, -0.025]}
                    rotation={[-0.22, 0, 0]}
                    geometry={chibiAssets.geometries.astolfoHairCap}
                    material={isGhost ? m.ghost : chibiAssets.materials.astolfoPinkHair}
                    castShadow={castShadow}
                  />
                  <mesh
                    geometry={chibiAssets.geometries.astolfoBang0}
                    material={isGhost ? m.ghost : chibiAssets.materials.astolfoPinkHair}
                  />
                  <mesh
                    geometry={chibiAssets.geometries.astolfoBang1}
                    material={isGhost ? m.ghost : chibiAssets.materials.astolfoPinkHair}
                  />
                  <mesh
                    geometry={chibiAssets.geometries.astolfoBang2}
                    material={isGhost ? m.ghost : chibiAssets.materials.astolfoPinkHair}
                  />
                  <mesh
                    geometry={chibiAssets.geometries.astolfoBang3}
                    material={isGhost ? m.ghost : chibiAssets.materials.astolfoPinkHair}
                  />
                  <mesh
                    geometry={chibiAssets.geometries.astolfoSideL}
                    material={isGhost ? m.ghost : chibiAssets.materials.astolfoPinkHair}
                  />
                  <mesh
                    geometry={chibiAssets.geometries.astolfoSideR}
                    material={isGhost ? m.ghost : chibiAssets.materials.astolfoPinkHair}
                  />
                  <mesh
                    geometry={chibiAssets.geometries.astolfoWhiteStreak}
                    material={isGhost ? m.ghost : chibiAssets.materials.astolfoWhiteStreakMat}
                  />
                  {/* Sweeping long bubblegum-pink twin-tails */}
                  <group ref={astolfoTailLRef} position={[-0.22, 0.1, -0.08]}>
                    <mesh
                      geometry={chibiAssets.geometries.astolfoTwinTailL}
                      material={isGhost ? m.ghost : chibiAssets.materials.astolfoPinkHair}
                      castShadow={castShadow}
                    />
                    <mesh
                      geometry={chibiAssets.geometries.astolfoTwinTailSubL}
                      material={isGhost ? m.ghost : chibiAssets.materials.astolfoPinkHair}
                    />
                  </group>
                  <group ref={astolfoTailRRef} position={[0.22, 0.1, -0.08]}>
                    <mesh
                      geometry={chibiAssets.geometries.astolfoTwinTailR}
                      material={isGhost ? m.ghost : chibiAssets.materials.astolfoPinkHair}
                      castShadow={castShadow}
                    />
                    <mesh
                      geometry={chibiAssets.geometries.astolfoTwinTailSubR}
                      material={isGhost ? m.ghost : chibiAssets.materials.astolfoPinkHair}
                    />
                  </group>
                  {/* Tall upright black bunny-ear ribbon bow on top of head */}
                  <group ref={astolfoBunnyEarsRef} position={[0, 0.24, -0.02]}>
                    <mesh
                      geometry={chibiAssets.geometries.astolfoBunnyEarL}
                      material={isGhost ? m.ghost : chibiAssets.materials.astolfoBunnyBlack}
                      castShadow={castShadow}
                    />
                    <mesh
                      geometry={chibiAssets.geometries.astolfoBunnyEarR}
                      material={isGhost ? m.ghost : chibiAssets.materials.astolfoBunnyBlack}
                      castShadow={castShadow}
                    />
                  </group>
                </group>
              )}

              {!hasHatOverride && characterSkin === 'nezuko_kamado' && (
                <group>
                  <mesh
                    position={[0, 0.21, -0.01]}
                    geometry={g.hairTop}
                    material={isGhost ? m.ghost : m.ravenHair}
                    castShadow={castShadow}
                  />
                  <mesh
                    position={[0, -0.14, -0.22]}
                    geometry={g.longHairBack}
                    material={isGhost ? m.ghost : m.ravenHair}
                    castShadow={castShadow}
                  />
                  <mesh
                    position={[0, -0.44, -0.22]}
                    scale={[1, 0.3, 1.04]}
                    geometry={g.longHairBack}
                    material={isGhost ? m.ghost : m.nezukoOrangeTip}
                  />
                  <mesh
                    position={[-0.18, 0.24, 0.08]}
                    geometry={g.hairRibbon}
                    material={isGhost ? m.ghost : m.nezukoPink}
                  />
                  {characterForm === 1 && (
                    <mesh
                      position={[0.14, 0.28, 0.16]}
                      rotation={[0.3, 0, -0.35]}
                      geometry={g.demonHornCurved}
                      material={isGhost ? m.ghost : m.ivoryHorn}
                      castShadow={castShadow}
                    />
                  )}
                </group>
              )}

              {!hasHatOverride && characterSkin === 'rem' && (
                <group>
                  <mesh
                    position={[0, 0.21, -0.01]}
                    geometry={g.hairTop}
                    material={isGhost ? m.ghost : m.remBlueHair}
                    castShadow={castShadow}
                  />
                  <mesh
                    position={[0, 0.04, -0.2]}
                    geometry={g.hairBack}
                    material={isGhost ? m.ghost : m.remBlueHair}
                    castShadow={castShadow}
                  />
                  <mesh
                    position={[-0.22, 0.04, 0.02]}
                    geometry={g.bobHairSide}
                    material={isGhost ? m.ghost : m.remBlueHair}
                  />
                  <mesh
                    position={[0.22, 0.04, 0.02]}
                    geometry={g.bobHairSide}
                    material={isGhost ? m.ghost : m.remBlueHair}
                  />
                  {/* Bangs covering right eye */}
                  <mesh
                    position={[0.09, 0.11, 0.21]}
                    rotation={[0.15, 0, -0.24]}
                    geometry={g.hairParted}
                    material={isGhost ? m.ghost : m.remBlueHair}
                  />
                  <mesh
                    position={[0, 0.22, 0.02]}
                    geometry={g.maidHeadband}
                    material={isGhost ? m.ghost : m.whiteCloth}
                  />
                  <mesh
                    position={[0, 0.3, 0.18]}
                    rotation={[0.35, 0, 0]}
                    geometry={g.oniHornCrystal}
                    material={isGhost ? m.ghost : m.remCrystalHorn}
                  />
                </group>
              )}

              {!hasHatOverride && characterSkin === 'zero_two' && (
                <group>
                  <mesh
                    position={[0, 0.21, -0.01]}
                    geometry={g.hairTop}
                    material={isGhost ? m.ghost : m.zeroTwoPinkHair}
                    castShadow={castShadow}
                  />
                  <mesh
                    position={[0, -0.16, -0.22]}
                    geometry={g.longHairBack}
                    material={isGhost ? m.ghost : m.zeroTwoPinkHair}
                    castShadow={castShadow}
                  />
                  <mesh
                    position={[0, 0.16, 0]}
                    geometry={g.headbandBand}
                    material={isGhost ? m.ghost : m.whiteCloth}
                  />
                  <mesh
                    position={[-0.15, 0.32, 0.06]}
                    rotation={[0.25, 0, 0.32]}
                    geometry={g.demonHornCurved}
                    material={isGhost ? m.ghost : m.zeroTwoRedHorn}
                    castShadow={castShadow}
                  />
                  <mesh
                    position={[0.15, 0.32, 0.06]}
                    rotation={[0.25, 0, -0.32]}
                    geometry={g.demonHornCurved}
                    material={isGhost ? m.ghost : m.zeroTwoRedHorn}
                    castShadow={castShadow}
                  />
                </group>
              )}

              {!hasHatOverride && characterSkin === 'hatsune_miku' && (
                <group>
                  <mesh
                    position={[0, 0.21, -0.01]}
                    geometry={g.hairTop}
                    material={isGhost ? m.ghost : m.mikuCyanHair}
                    castShadow={castShadow}
                  />
                  <mesh
                    position={[0, 0.04, -0.2]}
                    geometry={g.hairBack}
                    material={isGhost ? m.ghost : m.mikuCyanHair}
                  />
                  <mesh
                    position={[-0.31, -0.14, -0.06]}
                    rotation={[0.08, 0, 0.2]}
                    geometry={g.twinTailLong}
                    material={isGhost ? m.ghost : m.mikuCyanHair}
                    castShadow={castShadow}
                  />
                  <mesh
                    position={[0.31, -0.14, -0.06]}
                    rotation={[0.08, 0, -0.2]}
                    geometry={g.twinTailLong}
                    material={isGhost ? m.ghost : m.mikuCyanHair}
                    castShadow={castShadow}
                  />
                  <mesh
                    position={[-0.25, 0.16, -0.05]}
                    geometry={g.hairRibbon}
                    material={isGhost ? m.ghost : m.auraPinkSparkle}
                  />
                  <mesh
                    position={[0.25, 0.16, -0.05]}
                    geometry={g.hairRibbon}
                    material={isGhost ? m.ghost : m.auraPinkSparkle}
                  />
                  {/* Vocaloid Headset */}
                  <mesh
                    position={[0, 0.21, 0]}
                    geometry={g.headsetArc}
                    material={isGhost ? m.ghost : m.obsidianCloth}
                  />
                  <mesh
                    position={[-0.23, 0.04, 0.02]}
                    rotation={[0, 0, Math.PI / 2]}
                    geometry={g.headsetCup}
                    material={isGhost ? m.ghost : m.mikuCyanHair}
                  />
                  <mesh
                    position={[0.23, 0.04, 0.02]}
                    rotation={[0, 0, Math.PI / 2]}
                    geometry={g.headsetCup}
                    material={isGhost ? m.ghost : m.mikuCyanHair}
                  />
                </group>
              )}

              {!hasHatOverride && characterSkin === 'megumin' && (
                <group>
                  <mesh
                    position={[0, 0.2, -0.01]}
                    geometry={g.hairTop}
                    material={isGhost ? m.ghost : m.meguminChestnutHair}
                  />
                  <mesh
                    position={[-0.21, 0.04, 0.02]}
                    geometry={g.bobHairSide}
                    material={isGhost ? m.ghost : m.meguminChestnutHair}
                  />
                  <mesh
                    position={[0.21, 0.04, 0.02]}
                    geometry={g.bobHairSide}
                    material={isGhost ? m.ghost : m.meguminChestnutHair}
                  />
                  {/* Oversized crimson-black wizard hat */}
                  <mesh
                    position={[0, 0.23, 0]}
                    geometry={g.wizardBrimWide}
                    material={isGhost ? m.ghost : m.meguminCrimsonCloth}
                    castShadow={castShadow}
                  />
                  <mesh
                    position={[0, 0.58, -0.04]}
                    rotation={[-0.14, 0, 0]}
                    geometry={g.wizardConeTall}
                    material={isGhost ? m.ghost : m.obsidianCloth}
                    castShadow={castShadow}
                  />
                  <mesh
                    position={[0, 0.34, 0.23]}
                    geometry={g.turbanGem}
                    material={isGhost ? m.ghost : m.goldMetal}
                  />
                </group>
              )}

              {!hasHatOverride && characterSkin === 'saber_artoria' && (
                <group>
                  <mesh
                    position={[0, 0.21, -0.01]}
                    geometry={g.hairTop}
                    material={isGhost ? m.ghost : m.saberBlondeHair}
                    castShadow={castShadow}
                  />
                  <mesh
                    position={[0, 0.04, -0.2]}
                    geometry={g.hairBack}
                    material={isGhost ? m.ghost : m.saberBlondeHair}
                  />
                  <mesh
                    position={[0, 0.24, -0.24]}
                    geometry={g.hairBun}
                    material={isGhost ? m.ghost : m.saberBlondeHair}
                    castShadow={castShadow}
                  />
                  <mesh
                    position={[0, 0.22, -0.18]}
                    geometry={g.hairRibbon}
                    material={isGhost ? m.ghost : m.saberRoyalBlue}
                  />
                  <mesh
                    position={[0.04, 0.32, 0.06]}
                    rotation={[0.25, 0, -0.2]}
                    geometry={g.ahoge}
                    material={isGhost ? m.ghost : m.saberBlondeHair}
                  />
                </group>
              )}

              {!hasHatOverride && characterSkin === 'makima' && (
                <group>
                  <mesh
                    position={[0, 0.21, -0.01]}
                    geometry={g.hairTop}
                    material={isGhost ? m.ghost : m.makimaCoralHair}
                    castShadow={castShadow}
                  />
                  <mesh
                    position={[0, 0.04, -0.2]}
                    geometry={g.hairBack}
                    material={isGhost ? m.ghost : m.makimaCoralHair}
                  />
                  <mesh
                    position={[0, -0.22, -0.24]}
                    geometry={g.hairBraid}
                    material={isGhost ? m.ghost : m.makimaCoralHair}
                    castShadow={castShadow}
                  />
                </group>
              )}

              {!hasHatOverride && characterSkin === 'raiden_shogun' && (
                <group>
                  <mesh
                    position={[0, 0.21, -0.01]}
                    geometry={g.hairTop}
                    material={isGhost ? m.ghost : m.raidenVioletHair}
                    castShadow={castShadow}
                  />
                  <mesh
                    position={[0, -0.2, -0.24]}
                    geometry={g.hairBraid}
                    material={isGhost ? m.ghost : m.raidenVioletHair}
                    castShadow={castShadow}
                  />
                  <mesh
                    position={[0.22, 0.2, -0.04]}
                    geometry={g.plumeFlower}
                    material={isGhost ? m.ghost : m.goldMetal}
                  />
                </group>
              )}

              {!hasHatOverride && characterSkin === 'yor_forger' && (
                <group>
                  <mesh
                    position={[0, 0.21, -0.01]}
                    geometry={g.hairTop}
                    material={isGhost ? m.ghost : m.ravenHair}
                    castShadow={castShadow}
                  />
                  <mesh
                    position={[0, -0.14, -0.22]}
                    geometry={g.longHairBack}
                    material={isGhost ? m.ghost : m.ravenHair}
                    castShadow={castShadow}
                  />
                  <mesh
                    position={[0, 0.22, 0]}
                    rotation={[Math.PI / 2, 0, 0]}
                    geometry={g.roseHeadband}
                    material={isGhost ? m.ghost : m.yorRoseGold}
                  />
                  <mesh
                    position={[-0.22, 0.2, 0.04]}
                    geometry={g.plumeFlower}
                    material={isGhost ? m.ghost : m.yorRoseGold}
                  />
                  <mesh
                    position={[0.22, 0.2, 0.04]}
                    geometry={g.plumeFlower}
                    material={isGhost ? m.ghost : m.yorRoseGold}
                  />
                </group>
              )}

              {!hasHatOverride && characterSkin === 'frieren' && (
                <group>
                  <mesh
                    position={[0, 0.21, -0.01]}
                    geometry={g.hairTop}
                    material={isGhost ? m.ghost : m.frierenSilverHair}
                    castShadow={castShadow}
                  />
                  <mesh
                    position={[-0.27, -0.08, -0.06]}
                    rotation={[0.08, 0, 0.2]}
                    geometry={g.twinTailLong}
                    material={isGhost ? m.ghost : m.frierenSilverHair}
                    castShadow={castShadow}
                  />
                  <mesh
                    position={[0.27, -0.08, -0.06]}
                    rotation={[0.08, 0, -0.2]}
                    geometry={g.twinTailLong}
                    material={isGhost ? m.ghost : m.frierenSilverHair}
                    castShadow={castShadow}
                  />
                  {/* Pointed Elf Ears */}
                  <mesh
                    position={[-0.26, 0.02, 0]}
                    rotation={[0, 0, 1.32]}
                    geometry={g.elfEar}
                    material={skinMat}
                  />
                  <mesh
                    position={[0.26, 0.02, 0]}
                    rotation={[0, 0, -1.32]}
                    geometry={g.elfEar}
                    material={skinMat}
                  />
                </group>
              )}

              {!hasHatOverride && characterSkin === 'asuna_yuuki' && (
                <group>
                  <mesh
                    position={[0, 0.21, -0.01]}
                    geometry={g.hairTop}
                    material={isGhost ? m.ghost : m.asunaAmberHair}
                    castShadow={castShadow}
                  />
                  <mesh
                    position={[0, -0.16, -0.22]}
                    geometry={g.longHairBack}
                    material={isGhost ? m.ghost : m.asunaAmberHair}
                    castShadow={castShadow}
                  />
                  <mesh
                    position={[0, 0.22, 0]}
                    rotation={[Math.PI / 2, 0, 0]}
                    geometry={g.roseHeadband}
                    material={isGhost ? m.ghost : m.asunaAmberHair}
                  />
                </group>
              )}

              {!hasHatOverride && characterSkin === 'hu_tao' && (
                <group>
                  <mesh
                    position={[0, 0.21, -0.01]}
                    geometry={g.hairTop}
                    material={isGhost ? m.ghost : m.huTaoBrownHair}
                    castShadow={castShadow}
                  />
                  <mesh
                    position={[-0.27, -0.08, -0.06]}
                    rotation={[0.08, 0, 0.22]}
                    geometry={g.twinTailLong}
                    material={isGhost ? m.ghost : m.huTaoBrownHair}
                    castShadow={castShadow}
                  />
                  <mesh
                    position={[0.27, -0.08, -0.06]}
                    rotation={[0.08, 0, -0.22]}
                    geometry={g.twinTailLong}
                    material={isGhost ? m.ghost : m.huTaoBrownHair}
                    castShadow={castShadow}
                  />
                  {/* Wangsheng black director hat + plum-blossom crest & red tassel */}
                  <mesh
                    position={[0, 0.22, 0]}
                    geometry={g.directorHatBrim}
                    material={isGhost ? m.ghost : m.obsidianCloth}
                    castShadow={castShadow}
                  />
                  <mesh
                    position={[0, 0.31, 0]}
                    geometry={g.directorHatCrown}
                    material={isGhost ? m.ghost : m.obsidianCloth}
                    castShadow={castShadow}
                  />
                  <mesh
                    position={[0, 0.31, 0.26]}
                    geometry={g.plumeFlower}
                    material={isGhost ? m.ghost : m.kurumiCrimson}
                  />
                  <mesh
                    position={[-0.24, 0.2, 0.16]}
                    geometry={g.hairStrand}
                    material={isGhost ? m.ghost : m.kurumiCrimson}
                  />
                </group>
              )}

              {/* Hat Precedence & Default Hair Suppression */}
              <HatMesh
                hatStyle={hatStyle}
                assets={assets}
                hatMat={hatMat}
                isGhost={isGhost}
                showDefaultHair={characterSkin === 'none'}
              />

              {/* Werewolf Ally Low-Poly Wolf Ears */}
              {isWerewolfAlly && !isGhost && hatStyle !== 'wolf_hood' && (
                <group position={[0, 0.27, -0.02]}>
                  <group position={[-0.19, 0, 0]} rotation={[0.1, 0, 0.34]}>
                    <mesh
                      geometry={g.wolfEarOuter}
                      material={m.wolfEarOuter}
                      castShadow
                    />
                    <mesh
                      position={[0, -0.01, 0.032]}
                      geometry={g.wolfEarInner}
                      material={m.wolfEarInner}
                    />
                  </group>
                  <group position={[0.19, 0, 0]} rotation={[0.1, 0, -0.34]}>
                    <mesh
                      geometry={g.wolfEarOuter}
                      material={m.wolfEarOuter}
                      castShadow
                    />
                    <mesh
                      position={[0, -0.01, 0.032]}
                      geometry={g.wolfEarInner}
                      material={m.wolfEarInner}
                    />
                  </group>
                </group>
              )}

              {/* Silencer 3D Padlock & Crossed Tape Seal */}
              {isSilenced && !isGhost && (
                <group position={[0, -0.08, 0.36]}>
                  <mesh
                    rotation={[0, 0, Math.PI / 4]}
                    geometry={g.padlockTape}
                    material={m.padlockTape}
                  />
                  <mesh
                    rotation={[0, 0, -Math.PI / 4]}
                    geometry={g.padlockTape}
                    material={m.padlockTape}
                  />
                  <mesh
                    position={[0, -0.02, 0.03]}
                    geometry={g.padlockBody}
                    material={m.padlockBody}
                  />
                  <mesh
                    position={[0, 0.055, 0.03]}
                    geometry={g.padlockShackle}
                    material={m.padlockShackle}
                  />
                </group>
              )}
            </group>
          </group>
        </group>
        )}
      </group>

      {/* Player Cosmetic Accessory (skip double cape if skin already has one or slime form) */}
      {!isSlimeForm && !(accessory === 'cape' && (skinHasCape || skinHasBuiltInCloak)) && (
        <group position={[0, 0, rigZ]}>
          <AccessoryMesh
            accessory={accessory}
            assets={assets}
            accentColor={shirtColor}
            isGhost={isGhost}
            reducedMotion={reducedMotion}
            seatPhase={seatPhase}
            variant={!isGhost && isStandingPose ? 'standing' : 'seated'}
          />
        </group>
      )}

      {/* Stylized Skin Aura Rings / Shards / Pillars & Emote Visual Pulses */}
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
        centerZ={rigZ}
        bodyOffsetY={auraElevation}
      />
    </group>
  );
};

export const ClassicCharacterRig = React.memo(ClassicCharacterRigInner);
