import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type {
  AccessoryStyle,
  AuraEmoteId,
  AuraPoseId,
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

export interface ClassicCharacterRigProps {
  appearance: PlayerAppearance;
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
  const auraPose: AuraPoseId = appearance.auraPose || 'none';
  const auraEmote: AuraEmoteId = appearance.auraEmote || 'none';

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

  const isStandingPose = auraPose !== 'none' || auraEmote === 'heartburn_float';
  const rigZ = !isGhost && isStandingPose ? (previewMode ? 0 : 0.3) : 0;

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
    }

    // Clamp vertical elevation to 0 for ghosts so they never double-stack with PlayerAvatar3D float
    if (isGhost) {
      rigY = 0;
    }

    // 4. Apply transforms with zero allocations
    if (rigGroupRef.current) {
      rigGroupRef.current.position.set(0, rigY, rigZ);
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
      default:
        break;
    }
  }

  const hasHatOverride = hatStyle !== 'none';
  const skinHasCape = SKIN_WITH_CAPE.has(characterSkin);
  const showDefaultScarf = characterSkin === 'none';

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
        {/* Articulated Hips + Legs + Torso */}
        <group ref={hipsGroupRef} position={[0, 0.55, 0]}>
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
              position={[0, 0.33, 0]}
              geometry={g.torso}
              material={effectiveTorsoMat}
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
              characterSkin === 'aizen') && (
              <mesh
                position={[0, -0.12, 0]}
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
              <mesh
                position={[0, -0.155, 0]}
                geometry={g.upperArm}
                material={effectiveArmMat}
                castShadow={castShadow}
              />
              <group ref={leftForearmGroupRef} position={[0, -0.3, 0]}>
                <mesh
                  position={[0, -0.16, 0]}
                  geometry={g.forearm}
                  material={effectiveArmMat}
                  castShadow={castShadow}
                />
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
              </group>
            </group>

            {/* Right Articulated Arm */}
            <group ref={rightArmGroupRef} position={[0.31, 0.56, 0.02]}>
              <mesh
                position={[0, -0.155, 0]}
                geometry={g.upperArm}
                material={effectiveArmMat}
                castShadow={castShadow}
              />
              <group ref={rightForearmGroupRef} position={[0, -0.3, 0]}>
                <mesh
                  position={[0, -0.16, 0]}
                  geometry={g.forearm}
                  material={effectiveArmMat}
                  castShadow={castShadow}
                />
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
              </group>
            </group>

            {/* Head, Face, Skin Headgear & Hat */}
            <group ref={headRef} position={[0, 0.93, 0.01]}>
              <mesh
                geometry={g.head}
                material={skinMat}
                castShadow={castShadow}
              />

              {/* Expressive Eyes (suppressed to ghost material when isGhost === true) */}
              {isWerewolfAlly && !isGhost ? (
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

              {/* Eyebrows (hidden under Gojo blindfold) */}
              {characterSkin !== 'gojo' && (
                <>
                  <mesh
                    position={[-0.095, 0.085, 0.216]}
                    rotation={[
                      0,
                      0,
                      isWerewolfAlly || characterSkin !== 'none' ? -0.22 : 0.06,
                    ]}
                    geometry={g.eyebrow}
                    material={isGhost ? m.ghost : m.eyebrow}
                  />
                  <mesh
                    position={[0.095, 0.085, 0.216]}
                    rotation={[
                      0,
                      0,
                      isWerewolfAlly || characterSkin !== 'none' ? 0.22 : -0.06,
                    ]}
                    geometry={g.eyebrow}
                    material={isGhost ? m.ghost : m.eyebrow}
                  />
                </>
              )}

              {/* Low-poly Nose */}
              <mesh
                position={[0, -0.04, 0.22]}
                geometry={g.nose}
                material={noseMat}
              />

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
      </group>

      {/* Player Cosmetic Accessory (skip double cape if skin already has one) */}
      {!(accessory === 'cape' && skinHasCape) && (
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
