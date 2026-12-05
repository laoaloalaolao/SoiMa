import React, { Suspense, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type {
  AccessoryStyle,
  CharacterFormIndex,
  HatStyle,
  PlayerAppearance,
} from '../../types/game';
import {
  deriveScarfColor,
  SceneAssets,
  useSharedColorMaterial,
} from './sceneAssets';
import { ModelErrorBoundary } from './glbModels';
import {
  getBlenderAnimeModelPath,
  shouldPreferStandaloneBlenderModel,
} from './blenderAnimeModels';
import { BlenderAvatar3D } from './BlenderAvatar3D';
import { getVrmAnimeModelPath } from './vrmAnimeModels';
import { VrmAvatar3D } from './VrmAvatar3D';
import { ProceduralCharacter3D } from './threeRig/ProceduralCharacter3D';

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
        const w1 = Math.sin(t * 2.4 + seatPhase);
        const w2 = Math.sin(t * 4.1 + seatPhase * 1.3);
        capeRef.current.rotation.x = 0.24 + (w1 * 0.14 + w2 * 0.045) * motion;
        capeRef.current.rotation.z = Math.cos(t * 1.9 + seatPhase) * 0.065 * motion;
        capeRef.current.scale.z = 1 + (w1 * 0.06 + 0.04) * motion;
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

export const ClassicCharacterRig: React.FC<ClassicCharacterRigProps> = React.memo(
  (props) => {
    const characterSkin = props.appearance.characterSkin || 'none';
    const characterForm: CharacterFormIndex =
      props.characterForm ?? props.appearance.characterForm ?? 0;
    const vrmUrl = getVrmAnimeModelPath(characterSkin, characterForm);
    const blenderUrl = getBlenderAnimeModelPath(characterSkin, characterForm);
    const preferStandaloneBlender = shouldPreferStandaloneBlenderModel(
      characterSkin,
      characterForm
    );

    const proceduralFallback = <ProceduralCharacter3D {...props} />;

    if (preferStandaloneBlender && blenderUrl) {
      return (
        <ModelErrorBoundary resetKey={blenderUrl} fallback={proceduralFallback}>
          <Suspense fallback={null}>
            <BlenderAvatar3D {...props} modelUrl={blenderUrl} />
          </Suspense>
        </ModelErrorBoundary>
      );
    }

    if (!vrmUrl || !blenderUrl) {
      return proceduralFallback;
    }

    const blenderFallback = (
      <ModelErrorBoundary key={blenderUrl} fallback={proceduralFallback}>
        <Suspense fallback={proceduralFallback}>
          <BlenderAvatar3D {...props} modelUrl={blenderUrl} />
        </Suspense>
      </ModelErrorBoundary>
    );

    return (
      <ModelErrorBoundary resetKey={vrmUrl} fallback={blenderFallback}>
        <Suspense fallback={null}>
          <VrmAvatar3D {...props} vrmUrl={vrmUrl} fallback={blenderFallback} />
        </Suspense>
      </ModelErrorBoundary>
    );
  }
);
