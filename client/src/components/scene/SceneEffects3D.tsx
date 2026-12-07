import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import type {
  GameEventVisualTheme,
  HunterShotEffect,
  ReviveEffectPayload,
} from '../../types/game';
import { ReviveEffect3D } from './ReviveEffect3D';

export interface SeatedPlayerPos {
  playerId: string;
  position: [number, number, number];
}

export interface SceneEffects3DProps {
  seatedPlayers: SeatedPlayerPos[];
  myPlayerId: string;
  loverId: string | null;
  hunterShotEffect: HunterShotEffect | null;
  reviveEffects?: ReviveEffectPayload[];
  activeEventTheme?: GameEventVisualTheme | null;
  reducedMotion?: boolean;
}

const LOVER_PARTICLE_COUNT = 8;
const EVENT_MOTE_COUNT = 28;
const HUNTER_SHOT_DURATION_MS = 2600;
const UP_AXIS = new THREE.Vector3(0, 1, 0);
const FORWARD_AXIS = new THREE.Vector3(0, 0, 1);

const EVENT_MOTE_COLORS: Record<GameEventVisualTheme, string> = {
  BLOOD_MOON: '#ef4444',
  FOG: '#cbd5e1',
  FULL_MOON: '#bae6fd',
  SILENCE: '#818cf8',
  PEACE: '#34d399',
  JUDGMENT: '#f59e0b',
  BLESSING: '#fde047',
  GHOST: '#c084fc',
  DAWN: '#fb7185',
};

interface LoversTetherProps {
  p1: [number, number, number];
  p2: [number, number, number];
  reducedMotion: boolean;
}

const LoversTether: React.FC<LoversTetherProps> = React.memo(({ p1, p2, reducedMotion }) => {
  const tubeMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const haloMatRef = useRef<THREE.MeshBasicMaterial | null>(null);
  const particleMeshRefs = useRef<(THREE.Mesh | null)[]>([]);
  const particleMatRefs = useRef<(THREE.MeshStandardMaterial | null)[]>([]);

  const p1x = p1[0];
  const p1z = p1[2];
  const p2x = p2[0];
  const p2z = p2[2];

  const { curve, tubeGeometry, haloGeometry, particleGeometry, tempPoint } = useMemo(() => {
    const start = new THREE.Vector3(p1x, 1.35, p1z);
    const mid = new THREE.Vector3((p1x + p2x) / 2, 2.35, (p1z + p2z) / 2);
    const end = new THREE.Vector3(p2x, 1.35, p2z);
    const bezier = new THREE.QuadraticBezierCurve3(start, mid, end);

    const tube = new THREE.TubeGeometry(bezier, 44, 0.024, 8, false);
    const halo = new THREE.TubeGeometry(bezier, 44, 0.055, 8, false);
    const particle = new THREE.OctahedronGeometry(0.065, 0);

    return {
      curve: bezier,
      tubeGeometry: tube,
      haloGeometry: halo,
      particleGeometry: particle,
      tempPoint: new THREE.Vector3(),
    };
  }, [p1x, p1z, p2x, p2z]);

  useEffect(() => {
    return () => {
      tubeGeometry.dispose();
      haloGeometry.dispose();
      particleGeometry.dispose();
    };
  }, [tubeGeometry, haloGeometry, particleGeometry]);

  const particleIndices = useMemo(
    () => Array.from({ length: LOVER_PARTICLE_COUNT }, (_, idx) => idx),
    []
  );

  useFrame(({ clock }) => {
    if (typeof document !== 'undefined' && document.hidden) return;
    const elapsed = clock.getElapsedTime();
    const speedScale = reducedMotion ? 0.25 : 1;

    if (tubeMatRef.current) {
      tubeMatRef.current.opacity = 0.5 + 0.1 * Math.sin(elapsed * 2.4 * speedScale);
      tubeMatRef.current.emissiveIntensity =
        1.45 + 0.35 * Math.sin(elapsed * 2.8 * speedScale);
    }

    if (haloMatRef.current) {
      haloMatRef.current.opacity =
        0.14 + 0.06 * Math.sin(elapsed * 2.4 * speedScale + 0.6);
    }

    for (let i = 0; i < LOVER_PARTICLE_COUNT; i++) {
      const mesh = particleMeshRefs.current[i];
      const mat = particleMatRefs.current[i];
      if (!mesh || !mat) continue;

      const phase = (elapsed * 0.22 * speedScale + i / LOVER_PARTICLE_COUNT) % 1;
      const t = i % 2 === 0 ? phase : 1 - phase;

      curve.getPoint(t, tempPoint);
      const bobY = Math.sin(elapsed * 3.2 * speedScale + i * 1.3) * 0.04 * speedScale;
      mesh.position.set(tempPoint.x, tempPoint.y + bobY, tempPoint.z);

      mesh.rotation.y = elapsed * 1.8 * speedScale + i * 0.85;
      mesh.rotation.z = Math.sin(elapsed * 2.2 * speedScale + i) * 0.28;

      const edgeFade = Math.sin(t * Math.PI);
      const pulse = 0.82 + 0.25 * Math.sin(elapsed * 4.2 * speedScale + i * 1.1);
      const scale = (0.35 + 0.75 * edgeFade) * pulse;

      mesh.scale.set(0.85 * scale, 1.25 * scale, 0.7 * scale);
      mat.opacity =
        0.2 + 0.75 * edgeFade * (0.75 + 0.25 * Math.sin(elapsed * 3.6 * speedScale + i));
    }
  });

  return (
    <group name="lovers-tether-effect">
      <mesh geometry={tubeGeometry}>
        <meshStandardMaterial
          ref={tubeMatRef}
          color="#fda4af"
          emissive="#fb7185"
          emissiveIntensity={1.6}
          opacity={0.55}
          transparent
          roughness={0.25}
          metalness={0.1}
          depthWrite={false}
        />
      </mesh>

      <mesh geometry={haloGeometry}>
        <meshBasicMaterial
          ref={haloMatRef}
          color="#fb7185"
          opacity={0.16}
          transparent
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      {particleIndices.map((idx) => (
        <mesh
          key={idx}
          geometry={particleGeometry}
          ref={(el) => {
            particleMeshRefs.current[idx] = el;
          }}
        >
          <meshStandardMaterial
            ref={(el) => {
              particleMatRefs.current[idx] = el;
            }}
            color={idx % 2 === 0 ? '#fecdd3' : '#f472b6'}
            emissive="#fb7185"
            emissiveIntensity={2.0}
            opacity={0.85}
            transparent
            roughness={0.2}
            depthWrite={false}
          />
        </mesh>
      ))}
    </group>
  );
});

interface HunterShotBeamProps {
  hunterPos: [number, number, number];
  targetPos: [number, number, number];
  triggeredAt: number;
  reducedMotion: boolean;
}

const HunterShotBeam: React.FC<HunterShotBeamProps> = React.memo(
  ({ hunterPos, targetPos, triggeredAt, reducedMotion }) => {
    const rootGroupRef = useRef<THREE.Group | null>(null);
    const coreBeamMeshRef = useRef<THREE.Mesh | null>(null);
    const outerBeamMeshRef = useRef<THREE.Mesh | null>(null);
    const impactMeshRef = useRef<THREE.Mesh | null>(null);
    const chestReticleGroupRef = useRef<THREE.Group | null>(null);
    const groundReticleGroupRef = useRef<THREE.Group | null>(null);

    const coreBeamMatRef = useRef<THREE.MeshBasicMaterial | null>(null);
    const outerBeamMatRef = useRef<THREE.MeshBasicMaterial | null>(null);
    const impactMatRef = useRef<THREE.MeshBasicMaterial | null>(null);
    const chestRingMatRef = useRef<THREE.MeshBasicMaterial | null>(null);
    const chestTorusMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
    const groundOuterMatRef = useRef<THREE.MeshBasicMaterial | null>(null);
    const groundInnerMatRef = useRef<THREE.MeshBasicMaterial | null>(null);

    const hx = hunterPos[0];
    const hz = hunterPos[2];
    const tx = targetPos[0];
    const tz = targetPos[2];

    const {
      midpoint,
      beamQuaternion,
      reticleQuaternion,
      targetChestPos,
      targetGroundPos,
      coreBeamGeo,
      outerBeamGeo,
      impactGeo,
      chestRingGeo,
      chestTorusGeo,
      groundOuterRingGeo,
      groundInnerRingGeo,
    } = useMemo(() => {
      const start = new THREE.Vector3(hx, 1.4, hz);
      const end = new THREE.Vector3(tx, 1.3, tz);
      const diff = end.clone().sub(start);
      const dist = Math.max(diff.length(), 0.01);
      const dir =
        diff.lengthSq() > 1e-6 ? diff.clone().normalize() : FORWARD_AXIS.clone();

      const mid = start.clone().add(end).multiplyScalar(0.5);
      const beamQuat = new THREE.Quaternion().setFromUnitVectors(UP_AXIS, dir);
      const reticleQuat = new THREE.Quaternion().setFromUnitVectors(
        FORWARD_AXIS,
        dir.clone().negate()
      );

      return {
        midpoint: [mid.x, mid.y, mid.z] as [number, number, number],
        beamQuaternion: beamQuat,
        reticleQuaternion: reticleQuat,
        targetChestPos: [tx, 1.3, tz] as [number, number, number],
        targetGroundPos: [tx, 0.06, tz] as [number, number, number],
        coreBeamGeo: new THREE.CylinderGeometry(0.032, 0.048, dist, 12, 1, true),
        outerBeamGeo: new THREE.CylinderGeometry(0.088, 0.125, dist, 14, 1, true),
        impactGeo: new THREE.SphereGeometry(0.18, 16, 16),
        chestRingGeo: new THREE.RingGeometry(0.32, 0.4, 32),
        chestTorusGeo: new THREE.TorusGeometry(0.46, 0.022, 8, 32),
        groundOuterRingGeo: new THREE.RingGeometry(0.56, 0.68, 36),
        groundInnerRingGeo: new THREE.RingGeometry(0.26, 0.33, 32),
      };
    }, [hx, hz, tx, tz]);

    useEffect(() => {
      return () => {
        coreBeamGeo.dispose();
        outerBeamGeo.dispose();
        impactGeo.dispose();
        chestRingGeo.dispose();
        chestTorusGeo.dispose();
        groundOuterRingGeo.dispose();
        groundInnerRingGeo.dispose();
      };
    }, [
      coreBeamGeo,
      outerBeamGeo,
      impactGeo,
      chestRingGeo,
      chestTorusGeo,
      groundOuterRingGeo,
      groundInnerRingGeo,
    ]);

    useFrame((_, delta) => {
      if (typeof document !== 'undefined' && document.hidden) return;
      const group = rootGroupRef.current;
      if (!group) return;

      const elapsedMs = Date.now() - triggeredAt;
      if (elapsedMs < 0 || elapsedMs >= HUNTER_SHOT_DURATION_MS) {
        group.visible = false;
        return;
      }

      group.visible = true;

      const progress = elapsedMs / HUNTER_SHOT_DURATION_MS;
      const attack = Math.min(1, elapsedMs / 110);
      const fadeOut =
        progress < 0.55 ? 1 : Math.pow(1 - (progress - 0.55) / 0.45, 1.6);
      const intensity = attack * fadeOut;
      const flicker = reducedMotion
        ? 0.94
        : 0.85 + 0.15 * Math.sin(elapsedMs * 0.055);
      const pulse = reducedMotion ? 1 : 1 + 0.14 * Math.sin(elapsedMs * 0.018);

      const beamRadiusScale = Math.max(0.05, (0.4 + 0.65 * intensity) * flicker);
      if (coreBeamMeshRef.current) {
        coreBeamMeshRef.current.scale.set(beamRadiusScale, 1, beamRadiusScale);
      }
      if (outerBeamMeshRef.current) {
        outerBeamMeshRef.current.scale.set(
          beamRadiusScale * 1.15,
          1,
          beamRadiusScale * 1.15
        );
      }

      if (coreBeamMatRef.current) {
        coreBeamMatRef.current.opacity = 0.95 * intensity * flicker;
      }
      if (outerBeamMatRef.current) {
        outerBeamMatRef.current.opacity = 0.52 * intensity * flicker;
      }

      if (impactMeshRef.current) {
        const flashScale = (0.7 + 0.9 * (1 - progress * 0.5)) * pulse * attack;
        impactMeshRef.current.scale.setScalar(flashScale);
      }
      if (impactMatRef.current) {
        impactMatRef.current.opacity = 0.85 * intensity;
      }

      const rotSpeed = reducedMotion ? 0.4 : 1;
      if (chestReticleGroupRef.current) {
        chestReticleGroupRef.current.rotation.z += delta * 2.8 * rotSpeed;
        const chestScale = (0.85 + 0.35 * progress) * pulse;
        chestReticleGroupRef.current.scale.setScalar(chestScale);
      }
      if (chestRingMatRef.current) {
        chestRingMatRef.current.opacity = 0.85 * intensity;
      }
      if (chestTorusMatRef.current) {
        chestTorusMatRef.current.opacity = 0.9 * intensity;
        chestTorusMatRef.current.emissiveIntensity = 2.2 * intensity * flicker;
      }

      if (groundReticleGroupRef.current) {
        groundReticleGroupRef.current.rotation.z -= delta * 1.8 * rotSpeed;
        const groundScale =
          (0.9 + 0.3 * progress) *
          (reducedMotion ? 1 : 0.95 + 0.1 * Math.sin(elapsedMs * 0.015));
        groundReticleGroupRef.current.scale.setScalar(groundScale);
      }
      if (groundOuterMatRef.current) {
        groundOuterMatRef.current.opacity = 0.78 * intensity;
      }
      if (groundInnerMatRef.current) {
        groundInnerMatRef.current.opacity = 0.65 * intensity * flicker;
      }
    });

    return (
      <group ref={rootGroupRef} name="hunter-shot-beam-effect">
        <mesh
          ref={coreBeamMeshRef}
          position={midpoint}
          quaternion={beamQuaternion}
          geometry={coreBeamGeo}
        >
          <meshBasicMaterial
            ref={coreBeamMatRef}
            color="#fef08a"
            transparent
            opacity={0.95}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>

        <mesh
          ref={outerBeamMeshRef}
          position={midpoint}
          quaternion={beamQuaternion}
          geometry={outerBeamGeo}
        >
          <meshBasicMaterial
            ref={outerBeamMatRef}
            color="#ef4444"
            transparent
            opacity={0.5}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>

        <mesh ref={impactMeshRef} position={targetChestPos} geometry={impactGeo}>
          <meshBasicMaterial
            ref={impactMatRef}
            color="#fb923c"
            transparent
            opacity={0.85}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>

        <group position={targetChestPos} quaternion={reticleQuaternion}>
          <group ref={chestReticleGroupRef}>
            <mesh geometry={chestRingGeo}>
              <meshBasicMaterial
                ref={chestRingMatRef}
                color="#f97316"
                transparent
                opacity={0.85}
                blending={THREE.AdditiveBlending}
                depthWrite={false}
                side={THREE.DoubleSide}
              />
            </mesh>
            <mesh geometry={chestTorusGeo}>
              <meshStandardMaterial
                ref={chestTorusMatRef}
                color="#fca5a5"
                emissive="#ef4444"
                emissiveIntensity={2.2}
                transparent
                opacity={0.9}
                depthWrite={false}
              />
            </mesh>
          </group>
        </group>

        <group position={targetGroundPos} rotation={[-Math.PI / 2, 0, 0]}>
          <group ref={groundReticleGroupRef}>
            <mesh geometry={groundOuterRingGeo}>
              <meshBasicMaterial
                ref={groundOuterMatRef}
                color="#ef4444"
                transparent
                opacity={0.78}
                blending={THREE.AdditiveBlending}
                depthWrite={false}
                side={THREE.DoubleSide}
              />
            </mesh>
            <mesh geometry={groundInnerRingGeo}>
              <meshBasicMaterial
                ref={groundInnerMatRef}
                color="#f59e0b"
                transparent
                opacity={0.65}
                blending={THREE.AdditiveBlending}
                depthWrite={false}
                side={THREE.DoubleSide}
              />
            </mesh>
          </group>
        </group>
      </group>
    );
  }
);

interface EventAtmosphereParticlesProps {
  theme: GameEventVisualTheme;
  reducedMotion: boolean;
}

const EventAtmosphereParticles: React.FC<EventAtmosphereParticlesProps> = React.memo(
  ({ theme, reducedMotion }) => {
    const meshRef = useRef<THREE.InstancedMesh>(null);
    const dummy = useMemo(() => new THREE.Object3D(), []);
    const geo = useMemo(() => new THREE.OctahedronGeometry(0.08, 0), []);
    const mat = useMemo(
      () =>
        new THREE.MeshBasicMaterial({
          color: EVENT_MOTE_COLORS[theme],
          transparent: true,
          opacity: 0.62,
          depthWrite: false,
        }),
      []
    );

    useEffect(() => {
      mat.color.set(EVENT_MOTE_COLORS[theme]);
    }, [mat, theme]);

    useEffect(() => {
      return () => {
        geo.dispose();
        mat.dispose();
      };
    }, [geo, mat]);

    const seeds = useMemo(
      () =>
        Array.from({ length: EVENT_MOTE_COUNT }, (_, i) => ({
          angle: (i / EVENT_MOTE_COUNT) * Math.PI * 2,
          radius: 3.2 + ((i * 37) % 100) * 0.065,
          speed: 0.18 + ((i * 19) % 10) * 0.03,
          yOffset: ((i * 53) % 100) * 0.04,
          scale: 0.6 + ((i * 29) % 10) * 0.08,
        })),
      []
    );

    useFrame(({ clock }) => {
      if (typeof document !== 'undefined' && document.hidden) return;
      const mesh = meshRef.current;
      if (!mesh) return;

      const t = clock.getElapsedTime();
      const motionScale = reducedMotion ? 0.2 : 1;

      for (let i = 0; i < EVENT_MOTE_COUNT; i++) {
        const s = seeds[i];
        const a = s.angle + t * s.speed * motionScale;
        const y =
          theme === 'BLESSING'
            ? 0.4 + ((s.yOffset + t * 0.7 * motionScale) % 4.5)
            : 0.6 +
              s.yOffset * 0.8 +
              Math.sin(t * 1.1 * motionScale + i) * 0.45 * motionScale;

        dummy.position.set(Math.cos(a) * s.radius, y, Math.sin(a) * s.radius);
        dummy.rotation.set(t * 0.8 * motionScale + i, t * 1.2 * motionScale, 0);
        const pulse = s.scale * (0.75 + 0.25 * Math.sin(t * 2.3 + i));
        dummy.scale.setScalar(pulse);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    });

    return (
      <instancedMesh
        ref={meshRef}
        args={[geo, mat, EVENT_MOTE_COUNT]}
        frustumCulled={false}
      />
    );
  }
);

const SceneEffects3DInner: React.FC<SceneEffects3DProps> = ({
  seatedPlayers,
  myPlayerId,
  loverId,
  hunterShotEffect,
  reviveEffects = [],
  activeEventTheme = null,
  reducedMotion = false,
}) => {
  const playerPositionMap = useMemo(() => {
    const map = new Map<string, [number, number, number]>();
    for (const seated of seatedPlayers) {
      map.set(seated.playerId, seated.position);
    }
    return map;
  }, [seatedPlayers]);

  const myPos = playerPositionMap.get(myPlayerId);
  const loverPos =
    loverId && loverId !== myPlayerId ? playerPositionMap.get(loverId) : undefined;

  const isHunterShotActive =
    hunterShotEffect !== null &&
    Date.now() - hunterShotEffect.triggeredAt < HUNTER_SHOT_DURATION_MS;
  const hunterPos = isHunterShotActive
    ? playerPositionMap.get(hunterShotEffect.hunterId)
    : undefined;
  const targetPos = isHunterShotActive
    ? playerPositionMap.get(hunterShotEffect.targetId)
    : undefined;

  return (
    <group name="scene-effects-3d">
      {myPos && loverPos && (
        <LoversTether p1={myPos} p2={loverPos} reducedMotion={reducedMotion} />
      )}

      {isHunterShotActive && hunterShotEffect && hunterPos && targetPos && (
        <HunterShotBeam
          key={hunterShotEffect.triggeredAt}
          hunterPos={hunterPos}
          targetPos={targetPos}
          triggeredAt={hunterShotEffect.triggeredAt}
          reducedMotion={reducedMotion}
        />
      )}

      {activeEventTheme && (
        <EventAtmosphereParticles
          theme={activeEventTheme}
          reducedMotion={reducedMotion}
        />
      )}

      {reviveEffects.map((revive) => {
        const seatPos = playerPositionMap.get(revive.targetPlayerId);
        if (!seatPos) return null;
        return (
          <ReviveEffect3D
            key={revive.id}
            effect={revive}
            position={[seatPos[0], 0, seatPos[2]]}
            reducedMotion={reducedMotion}
          />
        );
      })}
    </group>
  );
};

export const SceneEffects3D = React.memo(SceneEffects3DInner);

export default SceneEffects3D;
