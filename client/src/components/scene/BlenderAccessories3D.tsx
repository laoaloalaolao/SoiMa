import React, { Suspense, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import type { AccessoryStyle, HatStyle } from '../../types/game';
import { ModelErrorBoundary } from './glbModels';
import { useSceneAssets } from './sceneAssets';
import { applyFresnelRim, getToonGradientMap } from './threeRig/toonShaders';

export type BlenderAccessoryId =
  | 'hat_beanie'
  | 'hat_witch'
  | 'hat_straw'
  | 'hat_crown'
  | 'hat_bandana'
  | 'hat_wolf_hood'
  | 'hat_horns'
  | 'acc_cape'
  | 'acc_lantern'
  | 'status_wolf_ears'
  | 'status_padlock';

export const ACCESSORY_GLB_PATHS: Record<BlenderAccessoryId, string> = {
  hat_beanie: '/models/accessories/hat_beanie.glb',
  hat_witch: '/models/accessories/hat_witch.glb',
  hat_straw: '/models/accessories/hat_straw.glb',
  hat_crown: '/models/accessories/hat_crown.glb',
  hat_bandana: '/models/accessories/hat_bandana.glb',
  hat_wolf_hood: '/models/accessories/hat_wolf_hood.glb',
  hat_horns: '/models/accessories/hat_horns.glb',
  acc_cape: '/models/accessories/acc_cape.glb',
  acc_lantern: '/models/accessories/acc_lantern.glb',
  status_wolf_ears: '/models/accessories/status_wolf_ears.glb',
  status_padlock: '/models/accessories/status_padlock.glb',
};

const HAT_STYLE_TO_GLB: Partial<Record<HatStyle, BlenderAccessoryId>> = {
  beanie: 'hat_beanie',
  witch: 'hat_witch',
  straw: 'hat_straw',
  crown: 'hat_crown',
  bandana: 'hat_bandana',
  wolf_hood: 'hat_wolf_hood',
  horns: 'hat_horns',
};

const BODY_ACCESSORY_TO_GLB: Partial<Record<AccessoryStyle, BlenderAccessoryId>> = {
  cape: 'acc_cape',
  lantern: 'acc_lantern',
};

export function resolveHatAccessoryId(
  hatStyle: HatStyle | undefined
): BlenderAccessoryId | null {
  if (!hatStyle || hatStyle === 'none') return null;
  return HAT_STYLE_TO_GLB[hatStyle] ?? null;
}

export function resolveBodyAccessoryId(
  accessory: AccessoryStyle | undefined
): BlenderAccessoryId | null {
  if (!accessory || accessory === 'none') return null;
  return BODY_ACCESSORY_TO_GLB[accessory] ?? null;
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

export interface BlenderAccessory3DProps {
  accessoryId: BlenderAccessoryId;
  primaryColor?: string;
  isGhost?: boolean;
  reducedMotion?: boolean;
  seatPhase?: number;
  rimColor?: string;
  position?: [number, number, number];
  scale?: number | [number, number, number];
  fallback?: React.ReactNode;
}

const BlenderAccessoryInstance: React.FC<
  Omit<BlenderAccessory3DProps, 'fallback'>
> = ({
  accessoryId,
  primaryColor,
  isGhost = false,
  reducedMotion = false,
  seatPhase = 0,
  rimColor = '#fef3c7',
  position = [0, 0, 0],
  scale = 1,
}) => {
  const url = ACCESSORY_GLB_PATHS[accessoryId];
  const gltf = useGLTF(url);
  const sceneAssets = useSceneAssets();
  const groupRef = useRef<THREE.Group>(null);

  const clonedScene = useMemo(() => gltf.scene.clone(true), [gltf.scene]);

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
      const matName = srcMat.name || '';
      const lower = matName.toLowerCase();

      if (lower.includes('mat_acc_glow')) {
        const glowCol = std.emissive && std.emissive.getHex() !== 0
          ? std.emissive.clone()
          : std.color
            ? std.color.clone()
            : new THREE.Color('#38bdf8');
        const glowMat = new THREE.MeshBasicMaterial({
          name: matName,
          color: glowCol,
          toneMapped: false,
        });
        createdMaterials.push(glowMat);
        return glowMat;
      }

      const isPrimary =
        matName === 'MAT_Acc_Primary' || lower.startsWith('mat_acc_primary');
      const baseColor =
        isPrimary && primaryColor
          ? new THREE.Color(primaryColor)
          : std.color
            ? std.color.clone()
            : new THREE.Color('#ffffff');

      const toon = new THREE.MeshToonMaterial({
        name: matName,
        color: baseColor,
        map: std.map ?? null,
        gradientMap: toonGradient,
        emissive: std.emissive ? std.emissive.clone() : new THREE.Color('#000000'),
        emissiveIntensity: std.emissiveIntensity ?? 0,
        side: std.side ?? THREE.FrontSide,
      });

      applyFresnelRim(toon, rimColor, 0.2, 3.2);
      createdMaterials.push(toon);
      return toon;
    };

    clonedScene.traverse((obj) => {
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
  }, [clonedScene, primaryColor, isGhost, rimColor, sceneAssets]);

  const baseX = position[0];
  const baseY = position[1];
  const baseZ = position[2];

  useFrame((state) => {
    const grp = groupRef.current;
    if (!grp) return;
    if (typeof document !== 'undefined' && document.hidden) return;
    const t = state.clock.elapsedTime;
    const motion = reducedMotion ? 0.2 : 1;

    if (accessoryId === 'acc_lantern') {
      grp.position.set(
        baseX + Math.cos(t * 1.45 + seatPhase) * 0.01 * motion,
        baseY + Math.sin(t * 2.2 + seatPhase) * 0.028 * motion,
        baseZ
      );
      grp.rotation.set(
        Math.cos(t * 1.25 + seatPhase) * 0.025 * motion,
        0,
        Math.sin(t * 1.65 + seatPhase) * 0.03 * motion
      );
    } else if (accessoryId === 'acc_cape') {
      const w1 = Math.sin(t * 2.2 + seatPhase);
      const w2 = Math.sin(t * 3.9 + seatPhase * 1.3);
      grp.rotation.set(
        0.04 + (w1 * 0.045 + w2 * 0.018) * motion,
        0,
        Math.cos(t * 1.7 + seatPhase) * 0.024 * motion
      );
    }
  });

  return (
    <group ref={groupRef} position={position} scale={scale}>
      <primitive object={clonedScene} />
    </group>
  );
};

export const BlenderAccessory3D: React.FC<BlenderAccessory3DProps> = React.memo(
  ({ fallback = null, ...rest }) => {
    const url = ACCESSORY_GLB_PATHS[rest.accessoryId];
    return (
      <ModelErrorBoundary resetKey={url} fallback={fallback}>
        <Suspense fallback={null}>
          <BlenderAccessoryInstance {...rest} />
        </Suspense>
      </ModelErrorBoundary>
    );
  }
);
