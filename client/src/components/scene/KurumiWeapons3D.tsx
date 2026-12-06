import React, { Suspense, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { ModelErrorBoundary } from './glbModels';
import { applyFresnelRim, getToonGradientMap } from './threeRig/toonShaders';
import { useSceneAssets } from './sceneAssets';

export type KurumiWeaponKind = 'flintlock' | 'musket';

export interface KurumiWeaponProp3DProps {
  weapon: KurumiWeaponKind;
  isGhost?: boolean;
  reducedMotion?: boolean;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
}

const WEAPON_URLS: Record<KurumiWeaponKind, string> = {
  flintlock: '/models/summons/kurumi_flintlock.glb',
  musket: '/models/summons/kurumi_musket.glb',
};

const KurumiWeaponMeshInner: React.FC<KurumiWeaponProp3DProps> = ({
  weapon,
  isGhost = false,
  reducedMotion = false,
  position = [0.055, 0.025, 0],
  rotation = [0, 0, 0],
  scale = 1,
}) => {
  const gltf = useGLTF(WEAPON_URLS[weapon]);
  const sceneAssets = useSceneAssets();
  const groupRef = useRef<THREE.Group>(null);
  const popRef = useRef(reducedMotion ? 1 : 0.01);

  const { scene, createdMaterials } = useMemo(() => {
    const clone = gltf.scene.clone(true);
    const created: THREE.Material[] = [];
    const ghostMat = sceneAssets?.materials.ghost ?? null;
    const toonGradient = getToonGradientMap();

    clone.traverse((obj) => {
      if (!(obj as THREE.Mesh).isMesh) return;
      const mesh = obj as THREE.Mesh;
      mesh.castShadow = !isGhost;
      mesh.receiveShadow = !isGhost;

      const convert = (srcMat: THREE.Material): THREE.Material => {
        if (isGhost && ghostMat) return ghostMat;
        const std = srcMat as THREE.MeshStandardMaterial;
        const toon = new THREE.MeshToonMaterial({
          name: srcMat.name,
          color: std.color ? std.color.clone() : new THREE.Color('#ffffff'),
          map: std.map ?? null,
          gradientMap: toonGradient,
          emissive: new THREE.Color('#2a1a08'),
          emissiveIntensity: 0.14,
        });
        applyFresnelRim(toon, '#fde68a', 0.26, 3.0);
        created.push(toon);
        return toon;
      };

      if (Array.isArray(mesh.material)) {
        mesh.material = mesh.material.map(convert);
      } else if (mesh.material) {
        mesh.material = convert(mesh.material);
      }
    });

    return { scene: clone, createdMaterials: created };
  }, [gltf.scene, isGhost, sceneAssets]);

  useEffect(() => {
    popRef.current = reducedMotion ? 1 : 0.01;
    return () => {
      for (const m of createdMaterials) m.dispose();
    };
  }, [createdMaterials, reducedMotion]);

  useFrame((_, rawDelta) => {
    if (!groupRef.current) return;
    if (reducedMotion || popRef.current >= 0.999) {
      groupRef.current.scale.setScalar(scale);
      return;
    }
    const dt = Math.min(rawDelta, 0.05);
    popRef.current = Math.min(1, popRef.current + dt / 0.18);
    // Smooth ease-out back pop when drawing Zafkiel's guns
    const t = popRef.current;
    const eased = 1 - Math.pow(1 - t, 3);
    groupRef.current.scale.setScalar(scale * Math.max(0.01, eased));
  });

  return (
    <group
      ref={groupRef}
      position={position}
      rotation={rotation}
      scale={reducedMotion ? scale : 0.01}
    >
      <primitive object={scene} />
    </group>
  );
};

export const KurumiWeaponProp3D: React.FC<KurumiWeaponProp3DProps> = React.memo(
  (props) => (
    <ModelErrorBoundary fallback={null}>
      <Suspense fallback={null}>
        <KurumiWeaponMeshInner {...props} />
      </Suspense>
    </ModelErrorBoundary>
  )
);
