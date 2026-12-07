import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useLoader } from '@react-three/fiber';
import type { ReviveEffectPayload } from '../../types/game';

export interface ReviveEffect3DProps {
  effect: ReviveEffectPayload;
  position: [number, number, number];
  reducedMotion?: boolean;
}

const REVIVE_DURATION_SEC = 4.5;
const TOTEM_CUBE_COUNT = 22;

const MonsterReborn3D: React.FC<{ reducedMotion: boolean }> = ({ reducedMotion }) => {
  const texture = useLoader(THREE.TextureLoader, '/images/revive/monster_reborn_card.png');
  const cardRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const pillarRef = useRef<THREE.Mesh>(null);
  const startRef = useRef<number | null>(null);

  useEffect(() => {
    texture.colorSpace = THREE.SRGBColorSpace;
  }, [texture]);

  useFrame(({ clock }) => {
    if (startRef.current === null) startRef.current = clock.getElapsedTime();
    const age = clock.getElapsedTime() - startRef.current;
    const t = Math.min(1, age / REVIVE_DURATION_SEC);
    const fade = t < 0.12 ? t / 0.12 : t > 0.82 ? Math.max(0, (1 - t) / 0.18) : 1;

    if (cardRef.current) {
      cardRef.current.position.y = 2.42 + Math.sin(age * 3.2) * (reducedMotion ? 0.03 : 0.12);
      cardRef.current.rotation.y = reducedMotion ? 0 : age * 2.1;
      const pop = t < 0.1 ? 0.2 + (t / 0.1) * 0.95 : 1.0 + Math.sin(age * 4) * 0.04;
      cardRef.current.scale.setScalar(pop * fade);
    }
    if (ringRef.current) {
      ringRef.current.rotation.z = age * 2.4;
      ringRef.current.scale.setScalar(0.85 + Math.sin(age * 4) * 0.12);
      (ringRef.current.material as THREE.MeshBasicMaterial).opacity = 0.72 * fade;
    }
    if (pillarRef.current) {
      (pillarRef.current.material as THREE.MeshBasicMaterial).opacity = 0.28 * fade;
    }
  });

  return (
    <group>
      {/* Floating double-sided Monster Reborn Trap Card above player's head */}
      <group ref={cardRef} position={[0, 2.45, 0]}>
        <mesh>
          <planeGeometry args={[0.78, 1.14]} />
          <meshBasicMaterial map={texture} side={THREE.DoubleSide} transparent toneMapped={false} />
        </mesh>
        <mesh position={[0, 0, -0.012]}>
          <planeGeometry args={[0.84, 1.2]} />
          <meshBasicMaterial
            color="#d946ef"
            side={THREE.DoubleSide}
            transparent
            opacity={0.45}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
      </group>
      {/* Ascending purple-magenta Trap Card light pillar */}
      <mesh ref={pillarRef} position={[0, 1.4, 0]}>
        <cylinderGeometry args={[0.42, 0.78, 2.8, 24, 1, true]} />
        <meshBasicMaterial
          color="#a855f7"
          transparent
          opacity={0.26}
          side={THREE.DoubleSide}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>
      {/* Ground summoning rune ring */}
      <mesh ref={ringRef} position={[0, 0.08, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.72, 0.95, 32]} />
        <meshBasicMaterial
          color="#fde047"
          transparent
          opacity={0.7}
          side={THREE.DoubleSide}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
};

const TotemUndying3D: React.FC<{ reducedMotion: boolean }> = ({ reducedMotion }) => {
  const texture = useLoader(THREE.TextureLoader, '/images/revive/totem_of_undying.png');
  const totemRef = useRef<THREE.Mesh>(null);
  const cubesRef = useRef<(THREE.Mesh | null)[]>([]);
  const startRef = useRef<number | null>(null);

  useEffect(() => {
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.magFilter = THREE.NearestFilter;
  }, [texture]);

  const particles = useMemo(() => {
    return Array.from({ length: TOTEM_CUBE_COUNT }, (_, i) => {
      const ang = (i / TOTEM_CUBE_COUNT) * Math.PI * 2 + (i % 3) * 0.25;
      const spd = 0.7 + (i % 5) * 0.24;
      const vy = 1.4 + (i % 4) * 0.45;
      return {
        vx: Math.cos(ang) * spd,
        vz: Math.sin(ang) * spd,
        vy,
        isEmerald: i % 2 === 0,
      };
    });
  }, []);

  useFrame(({ clock }) => {
    if (startRef.current === null) startRef.current = clock.getElapsedTime();
    const age = clock.getElapsedTime() - startRef.current;
    const t = Math.min(1, age / REVIVE_DURATION_SEC);
    const fade = t < 0.08 ? t / 0.08 : t > 0.78 ? Math.max(0, (1 - t) / 0.22) : 1;

    if (totemRef.current) {
      totemRef.current.position.y = 2.25 + Math.sin(age * 4.5) * 0.1;
      totemRef.current.rotation.y = reducedMotion ? 0 : age * 4.2;
      const s = (t < 0.14 ? 0.3 + (t / 0.14) * 0.95 : 1.05) * fade;
      totemRef.current.scale.setScalar(s);
    }

    for (let i = 0; i < TOTEM_CUBE_COUNT; i++) {
      const m = cubesRef.current[i];
      if (!m) continue;
      const p = particles[i];
      const dt = Math.min(age, 2.2);
      m.position.set(
        p.vx * dt,
        Math.max(0.1, 1.4 + p.vy * dt - 1.5 * dt * dt),
        p.vz * dt
      );
      m.rotation.set(age * 3 + i, age * 2.5, i);
      const cFade = Math.max(0, 1 - age / 2.2);
      m.scale.setScalar(Math.max(0.001, cFade * 0.11));
    }
  });

  return (
    <group>
      <mesh ref={totemRef} position={[0, 2.25, 0]}>
        <planeGeometry args={[0.92, 0.92]} />
        <meshBasicMaterial map={texture} transparent side={THREE.DoubleSide} toneMapped={false} />
      </mesh>
      {particles.map((p, idx) => (
        <mesh
          key={idx}
          ref={(el) => {
            cubesRef.current[idx] = el;
          }}
        >
          <boxGeometry args={[1, 1, 1]} />
          <meshBasicMaterial
            color={p.isEmerald ? '#22c55e' : '#facc15'}
            toneMapped={false}
          />
        </mesh>
      ))}
    </group>
  );
};

const SubaruRbd3D: React.FC<{ reducedMotion: boolean }> = ({ reducedMotion }) => {
  const ringRefs = useRef<(THREE.Mesh | null)[]>([]);
  const startRef = useRef<number | null>(null);

  useFrame(({ clock }) => {
    if (startRef.current === null) startRef.current = clock.getElapsedTime();
    const age = clock.getElapsedTime() - startRef.current;
    const t = Math.min(1, age / REVIVE_DURATION_SEC);
    const fade = t < 0.15 ? t / 0.15 : t > 0.78 ? Math.max(0, (1 - t) / 0.22) : 1;

    ringRefs.current.forEach((mesh, idx) => {
      if (!mesh) return;
      const speed = reducedMotion ? 0.4 : 2.2 + idx * 0.55;
      mesh.position.y = 0.35 + ((age * 0.65 + idx * 0.55) % 2.1);
      mesh.rotation.z = age * speed * (idx % 2 === 0 ? 1 : -1);
      const mat = mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = 0.68 * fade;
    });
  });

  return (
    <group>
      {[0, 1, 2, 3].map((idx) => (
        <mesh
          key={idx}
          ref={(el) => {
            ringRefs.current[idx] = el;
          }}
          position={[0, 0.4 + idx * 0.5, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <ringGeometry args={[0.55 + idx * 0.08, 0.78 + idx * 0.1, 28]} />
          <meshBasicMaterial
            color={idx % 2 === 0 ? '#7e22ce' : '#be123c'}
            transparent
            opacity={0.65}
            side={THREE.DoubleSide}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
      ))}
    </group>
  );
};

const UnoReverse3D: React.FC<{ reducedMotion: boolean }> = ({ reducedMotion }) => {
  const texture = useLoader(THREE.TextureLoader, '/images/revive/uno_reverse_card.png');
  const cardRef = useRef<THREE.Mesh>(null);
  const waveRef = useRef<THREE.Mesh>(null);
  const startRef = useRef<number | null>(null);

  useEffect(() => {
    texture.colorSpace = THREE.SRGBColorSpace;
  }, [texture]);

  useFrame(({ clock }) => {
    if (startRef.current === null) startRef.current = clock.getElapsedTime();
    const age = clock.getElapsedTime() - startRef.current;
    const t = Math.min(1, age / REVIVE_DURATION_SEC);
    const fade = t < 0.08 ? t / 0.08 : t > 0.8 ? Math.max(0, (1 - t) / 0.2) : 1;

    if (cardRef.current) {
      cardRef.current.position.y = 2.45 + Math.sin(age * 4) * 0.08;
      // Snappy 720-degree flip slam in first 0.55s, then gentle float spin
      const spin =
        reducedMotion
          ? 0
          : age < 0.55
            ? (age / 0.55) * Math.PI * 4
            : Math.PI * 4 + (age - 0.55) * 1.4;
      cardRef.current.rotation.y = spin;
      cardRef.current.rotation.z = Math.sin(age * 3) * 0.12;
      cardRef.current.scale.setScalar((t < 0.12 ? 0.35 + (t / 0.12) * 0.85 : 1.0) * fade);
    }
    if (waveRef.current) {
      const expand = 0.6 + Math.min(1.6, age * 1.8);
      waveRef.current.scale.setScalar(expand);
      (waveRef.current.material as THREE.MeshBasicMaterial).opacity =
        Math.max(0, 0.75 * (1 - age / 1.4));
    }
  });

  return (
    <group>
      <mesh ref={cardRef} position={[0, 2.45, 0]}>
        <planeGeometry args={[0.76, 1.12]} />
        <meshBasicMaterial map={texture} side={THREE.DoubleSide} transparent toneMapped={false} />
      </mesh>
      <mesh ref={waveRef} position={[0, 0.1, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.7, 0.92, 32]} />
        <meshBasicMaterial
          color="#ef4444"
          transparent
          opacity={0.7}
          side={THREE.DoubleSide}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
};

export const ReviveEffect3D: React.FC<ReviveEffect3DProps> = React.memo(
  ({ effect, position, reducedMotion = false }) => {
    return (
      <group position={position}>
        <React.Suspense fallback={null}>
          {effect.effect === 'monster_reborn' && (
            <MonsterReborn3D reducedMotion={reducedMotion} />
          )}
          {effect.effect === 'totem_of_undying' && (
            <TotemUndying3D reducedMotion={reducedMotion} />
          )}
          {effect.effect === 'subaru_rbd' && (
            <SubaruRbd3D reducedMotion={reducedMotion} />
          )}
          {effect.effect === 'uno_reverse' && (
            <UnoReverse3D reducedMotion={reducedMotion} />
          )}
        </React.Suspense>
      </group>
    );
  }
);
