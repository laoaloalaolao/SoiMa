import React, { useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import type * as THREE from 'three';
import type { HatStyle, PlayerAppearance } from '../../types/game';
import {
  deriveScarfColor,
  SceneAssets,
  useDocumentHidden,
  useReducedMotion,
  useSceneAssets,
  useSharedColorMaterial,
} from '../scene/sceneAssets';

export interface AvatarPreview3DProps {
  appearance: PlayerAppearance;
  name: string;
}

interface PreviewHatProps {
  style: HatStyle;
  assets: SceneAssets;
  hatMat: THREE.Material;
}

const PreviewHat: React.FC<PreviewHatProps> = React.memo(
  ({ style, assets, hatMat }) => {
    const { geometries: g, materials: m } = assets;

    switch (style) {
      case 'beanie':
        return (
          <group position={[0, 1.58, 0.01]}>
            <mesh position={[0, 0.17, 0]} geometry={g.beanieBrim} material={hatMat} />
            <mesh position={[0, 0.22, 0]} geometry={g.beanieDome} material={hatMat} />
            <mesh position={[0, 0.49, 0]} geometry={g.beaniePom} material={hatMat} />
          </group>
        );

      case 'witch':
        return (
          <group position={[0, 1.58, 0.01]}>
            <mesh position={[0, 0.21, 0]} geometry={g.witchBrim} material={hatMat} />
            <mesh position={[0, 0.255, 0]} geometry={g.witchBand} material={m.witchBand} />
            <mesh
              position={[0, 0.54, -0.04]}
              rotation={[-0.14, 0, 0]}
              geometry={g.witchCone}
              material={hatMat}
            />
          </group>
        );

      case 'straw':
        return (
          <group position={[0, 1.58, 0.01]}>
            <mesh position={[0, 0.2, 0]} geometry={g.strawBrim} material={hatMat} />
            <mesh position={[0, 0.245, 0]} geometry={g.strawBand} material={m.strawBand} />
            <mesh position={[0, 0.31, 0]} geometry={g.strawCrown} material={hatMat} />
          </group>
        );

      case 'crown':
        return (
          <group position={[0, 1.58, 0.01]}>
            <mesh position={[0, 0.24, 0]} geometry={g.crownBand} material={m.goldMetal} />
            <mesh position={[0, 0.34, 0.21]} geometry={g.crownSpike} material={m.goldMetal} />
            <mesh position={[0, 0.34, -0.21]} geometry={g.crownSpike} material={m.goldMetal} />
            <mesh position={[0.21, 0.34, 0]} geometry={g.crownSpike} material={m.goldMetal} />
            <mesh position={[-0.21, 0.34, 0]} geometry={g.crownSpike} material={m.goldMetal} />
            <mesh position={[0, 0.24, 0.245]} geometry={g.crownGem} material={hatMat} />
          </group>
        );

      case 'bandana':
        return (
          <group position={[0, 1.58, 0.01]}>
            <mesh position={[0, 0.14, 0]} geometry={g.bandanaWrap} material={hatMat} />
            <mesh position={[0, 0.21, -0.01]} geometry={g.bandanaTop} material={hatMat} />
            <mesh position={[0, 0.14, -0.245]} geometry={g.bandanaKnot} material={hatMat} />
            <mesh
              position={[-0.045, 0.05, -0.28]}
              rotation={[0.25, 0, -0.22]}
              geometry={g.bandanaTail}
              material={hatMat}
            />
            <mesh
              position={[0.045, 0.05, -0.28]}
              rotation={[0.25, 0, 0.22]}
              geometry={g.bandanaTail}
              material={hatMat}
            />
          </group>
        );

      case 'none':
      default:
        return (
          <group position={[0, 1.58, 0.01]}>
            <mesh position={[0, 0.21, -0.01]} geometry={g.hairTop} material={m.hair} />
            <mesh position={[0, 0.04, -0.2]} geometry={g.hairBack} material={m.hair} />
            <mesh position={[0.08, 0.16, 0.2]} geometry={g.hairBangs} material={m.hair} />
          </group>
        );
    }
  }
);

interface RotatingAvatarSceneProps {
  appearance: PlayerAppearance;
  reducedMotion: boolean;
}

const RotatingAvatarScene: React.FC<RotatingAvatarSceneProps> = React.memo(
  ({ appearance, reducedMotion }) => {
    const assets = useSceneAssets();
    const scarfColor = useMemo(
      () => deriveScarfColor(appearance.shirtColor),
      [appearance.shirtColor]
    );
    const shirtMat = useSharedColorMaterial(appearance.shirtColor, 0.8, 0.05);
    const hatMat = useSharedColorMaterial(appearance.hatColor, 0.85, 0.06);
    const scarfMat = useSharedColorMaterial(scarfColor, 0.88, 0.04);

    const groupRef = useRef<THREE.Group>(null);

    useFrame((state, delta) => {
      if (typeof document !== 'undefined' && document.hidden) return;
      if (!groupRef.current) return;
      if (reducedMotion) {
        groupRef.current.rotation.y = Math.sin(state.clock.elapsedTime * 0.25) * 0.25;
      } else {
        groupRef.current.rotation.y += Math.min(delta, 0.1) * 0.55;
      }
    });

    if (!assets || !shirtMat || !hatMat || !scarfMat) {
      return null;
    }

    const { geometries: g, materials: m } = assets;

    return (
      <group ref={groupRef} position={[0, -0.95, 0]} scale={1.06}>
        {/* Ground shadow disc */}
        <mesh position={[0, 0.005, 0.08]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.92, 16]} />
          <meshBasicMaterial color="#020617" transparent opacity={0.45} />
        </mesh>

        {/* Wooden Log Seat */}
        <group position={[0, 0.28, 0]}>
          <mesh
            rotation={[0, 0, Math.PI / 2]}
            geometry={g.seatLog}
            material={m.seatLog}
          />
          <mesh
            position={[-0.685, 0, 0]}
            rotation={[0, 0, Math.PI / 2]}
            geometry={g.seatLogCap}
            material={m.seatLogCap}
          />
          <mesh
            position={[0.685, 0, 0]}
            rotation={[0, 0, Math.PI / 2]}
            geometry={g.seatLogCap}
            material={m.seatLogCap}
          />
        </group>

        {/* Articulated Seated Character */}
        <group>
          {/* Hips */}
          <mesh position={[0, 0.57, 0.02]} geometry={g.hips} material={m.pants} />

          {/* Left Leg & Cuffed Boot */}
          <mesh position={[-0.15, 0.53, 0.26]} geometry={g.thigh} material={m.pants} />
          <mesh position={[-0.15, 0.32, 0.43]} geometry={g.shin} material={m.pantsDark} />
          <mesh
            position={[-0.15, 0.185, 0.435]}
            geometry={g.bootCuff}
            material={m.bootCuff}
          />
          <mesh
            position={[-0.15, 0.095, 0.49]}
            geometry={g.bootFoot}
            material={m.bootLeather}
          />
          <mesh
            position={[-0.15, 0.02, 0.49]}
            geometry={g.bootSole}
            material={m.bootSole}
          />

          {/* Right Leg & Cuffed Boot */}
          <mesh position={[0.15, 0.53, 0.26]} geometry={g.thigh} material={m.pants} />
          <mesh position={[0.15, 0.32, 0.43]} geometry={g.shin} material={m.pantsDark} />
          <mesh
            position={[0.15, 0.185, 0.435]}
            geometry={g.bootCuff}
            material={m.bootCuff}
          />
          <mesh
            position={[0.15, 0.095, 0.49]}
            geometry={g.bootFoot}
            material={m.bootLeather}
          />
          <mesh
            position={[0.15, 0.02, 0.49]}
            geometry={g.bootSole}
            material={m.bootSole}
          />

          {/* Torso, Belt, Buckle, Scarf */}
          <group position={[0, 0.65, 0]}>
            <mesh position={[0, 0.33, 0]} geometry={g.torso} material={shirtMat} />
            <mesh position={[0, 0.07, 0]} geometry={g.belt} material={m.belt} />
            <mesh
              position={[0, 0.075, 0.295]}
              geometry={g.beltBuckle}
              material={m.beltBuckle}
            />
            <mesh
              position={[0, 0.64, 0.01]}
              rotation={[Math.PI / 2, 0, 0]}
              geometry={g.scarfCollar}
              material={scarfMat}
            />
            <mesh
              position={[0.11, 0.5, 0.22]}
              rotation={[0.25, 0, -0.14]}
              geometry={g.scarfTail}
              material={scarfMat}
            />
            <mesh position={[0, 0.69, 0]} geometry={g.neck} material={m.skin} />

            {/* Left Arm */}
            <mesh
              position={[-0.305, 0.405, 0.07]}
              rotation={[-0.32, 0, -0.08]}
              geometry={g.upperArm}
              material={shirtMat}
            />
            <mesh
              position={[-0.24, 0.14, 0.25]}
              rotation={[-0.82, 0, 0.36]}
              geometry={g.forearm}
              material={shirtMat}
            />
            <mesh position={[-0.16, 0.02, 0.38]} geometry={g.hand} material={m.skin} />

            {/* Right Arm */}
            <mesh
              position={[0.305, 0.405, 0.07]}
              rotation={[-0.32, 0, 0.08]}
              geometry={g.upperArm}
              material={shirtMat}
            />
            <mesh
              position={[0.24, 0.14, 0.25]}
              rotation={[-0.82, 0, -0.36]}
              geometry={g.forearm}
              material={shirtMat}
            />
            <mesh position={[0.16, 0.02, 0.38]} geometry={g.hand} material={m.skin} />
          </group>

          {/* Head & Expressive Face */}
          <group position={[0, 1.58, 0.01]}>
            <mesh geometry={g.head} material={m.skin} />
            <mesh position={[-0.095, 0.02, 0.213]} geometry={g.eyeSclera} material={m.eyeSclera} />
            <mesh position={[-0.095, 0.02, 0.22]} geometry={g.eyePupil} material={m.eyePupil} />
            <mesh position={[0.095, 0.02, 0.213]} geometry={g.eyeSclera} material={m.eyeSclera} />
            <mesh position={[0.095, 0.02, 0.22]} geometry={g.eyePupil} material={m.eyePupil} />
            <mesh
              position={[-0.095, 0.085, 0.216]}
              rotation={[0, 0, 0.06]}
              geometry={g.eyebrow}
              material={m.eyebrow}
            />
            <mesh
              position={[0.095, 0.085, 0.216]}
              rotation={[0, 0, -0.06]}
              geometry={g.eyebrow}
              material={m.eyebrow}
            />
            <mesh position={[0, -0.04, 0.22]} geometry={g.nose} material={m.nose} />
          </group>

          {/* Hat */}
          <PreviewHat style={appearance.hatStyle} assets={assets} hatMat={hatMat} />
        </group>
      </group>
    );
  }
);

export const AvatarPreview3D: React.FC<AvatarPreview3DProps> = React.memo(
  ({ appearance, name }) => {
    const displayName = name.trim() || 'Người chơi';
    const reducedMotion = useReducedMotion();
    const isPageHidden = useDocumentHidden();

    return (
      <div className="relative w-full h-56 sm:h-64 rounded-2xl overflow-hidden border border-slate-700/60 bg-gradient-to-b from-slate-900 to-slate-950">
        <Canvas
          frameloop={isPageHidden ? 'never' : 'always'}
          dpr={[1, 1.5]}
          camera={{ fov: 40, position: [0, 1.8, 4.2] }}
        >
          <ambientLight intensity={0.48} color="#cbd5e1" />
          <pointLight
            position={[1.8, 1.4, 2.4]}
            intensity={3.2}
            distance={9}
            decay={1.6}
            color="#fb923c"
          />
          <directionalLight position={[-2.6, 3.2, -2.5]} intensity={1.15} color="#60a5fa" />
          <RotatingAvatarScene appearance={appearance} reducedMotion={reducedMotion} />
        </Canvas>

        <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center px-3">
          <span className="max-w-[85%] truncate rounded-full border border-slate-700/70 bg-slate-950/75 px-3.5 py-1 text-xs font-semibold tracking-wide text-slate-100 shadow-lg backdrop-blur-sm">
            {displayName}
          </span>
        </div>
      </div>
    );
  }
);
