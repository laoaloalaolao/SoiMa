import React, { Suspense, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import type { AuraEmoteId, CharacterSkinId } from '../../types/game';
import { ModelErrorBoundary } from './glbModels';

export interface SkillBoneAnchors {
  rootRef: React.RefObject<THREE.Group | null>;
  rightHand: THREE.Object3D | null;
  leftHand: THREE.Object3D | null;
  head: THREE.Object3D | null;
  upperChest: THREE.Object3D | null;
  targetHeight: number;
}

export interface SignatureSummons3DProps {
  characterSkin?: CharacterSkinId;
  auraEmote?: AuraEmoteId;
  isGhost?: boolean;
  reducedMotion?: boolean;
  skillAnchors?: SkillBoneAnchors;
}

const _tmpAnchorA = new THREE.Vector3();
const _tmpAnchorB = new THREE.Vector3();

function getBoneLocalPos(
  bone: THREE.Object3D | null | undefined,
  rootRef: React.RefObject<THREE.Group | null> | undefined,
  out: THREE.Vector3,
  fbX: number,
  fbY: number,
  fbZ: number
): THREE.Vector3 {
  if (bone && rootRef?.current) {
    bone.getWorldPosition(out);
    rootRef.current.worldToLocal(out);
    if (Number.isFinite(out.x) && Number.isFinite(out.y) && Number.isFinite(out.z)) {
      return out;
    }
  }
  return out.set(fbX, fbY, fbZ);
}

/**
 * Union covering existing AuraEmoteId values plus the 8 heroic/anime signature
 * emotes so this component compiles cleanly both before and after types/game.ts
 * is expanded.
 */
type SignatureEmoteKey =
  | AuraEmoteId
  | 'jotaro_star_platinum'
  | 'sjw_arise_shadow'
  | 'uchiha_susanoo'
  | 'aizen_kurohitsugi'
  | 'gojo_infinite_void'
  | 'piccolo_special_beam'
  | 'gohan_beast_cannon'
  | 'batman_dark_knight';

const SUMMON_GLB_PATHS = {
  star_platinum: '/models/summons/star_platinum.glb',
  shadow_igris: '/models/summons/shadow_igris.glb',
  susanoo_ribcage: '/models/summons/susanoo_ribcage.glb',
  zafkiel_clock: '/models/summons/zafkiel_clock.glb',
  kurohitsugi_coffin: '/models/summons/kurohitsugi_coffin.glb',
  megumin_circle: '/models/summons/megumin_circle.glb',
} as const;

type SummonGlbKey = keyof typeof SUMMON_GLB_PATHS;

function cloneWithGhostOption(
  source: THREE.Object3D,
  isGhost: boolean
): { scene: THREE.Object3D; clonedMaterials: THREE.Material[] } {
  const clone = source.clone(true);
  const clonedMaterials: THREE.Material[] = [];

  if (isGhost) {
    clone.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (!mesh.isMesh || !mesh.material) return;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const nextMats = mats.map((m) => {
        const cm = m.clone();
        cm.transparent = true;
        cm.opacity = Math.min(cm.opacity ?? 1, 0.38);
        cm.depthWrite = false;
        if ('color' in cm && cm.color instanceof THREE.Color) {
          cm.color.lerp(new THREE.Color('#7dd3fc'), 0.45);
        }
        clonedMaterials.push(cm);
        return cm;
      });
      mesh.material = Array.isArray(mesh.material) ? nextMats : nextMats[0];
    });
  }

  return { scene: clone, clonedMaterials };
}

interface SummonGlbInstanceProps {
  glbKey: SummonGlbKey;
  isGhost: boolean;
  onSceneReady?: (root: THREE.Object3D) => void;
}

const SummonGlbInstance: React.FC<SummonGlbInstanceProps> = ({
  glbKey,
  isGhost,
  onSceneReady,
}) => {
  const url = SUMMON_GLB_PATHS[glbKey];
  const gltf = useGLTF(url);

  const { scene, clonedMaterials } = useMemo(
    () => cloneWithGhostOption(gltf.scene, isGhost),
    [gltf.scene, isGhost]
  );

  useEffect(() => {
    onSceneReady?.(scene);
  }, [scene, onSceneReady]);

  useEffect(() => {
    return () => {
      for (const m of clonedMaterials) {
        m.dispose();
      }
    };
  }, [clonedMaterials]);

  return <primitive object={scene} />;
};

function makeGlowMat(
  color: string,
  opacity = 0.85,
  side: THREE.Side = THREE.DoubleSide
): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color,
    transparent: opacity < 1,
    opacity,
    side,
    depthWrite: false,
    toneMapped: false,
  });
}

function makeStandardGlowMat(
  color: string,
  emissive: string,
  emissiveIntensity = 1.6,
  opacity = 0.9
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    emissive,
    emissiveIntensity,
    transparent: opacity < 1,
    opacity,
    roughness: 0.25,
    metalness: 0.2,
    side: THREE.DoubleSide,
    depthWrite: opacity >= 0.99,
  });
}

function disposeResources(
  items: ReadonlyArray<THREE.BufferGeometry | THREE.Material>
): void {
  for (const item of items) {
    item.dispose();
  }
}

/**
 * Builds a tapered cylinder/cone along local +Z from z=0 to z=length
 * so beam origins stay cleanly anchored at the emitter/hand.
 */
function createTaperedBeamGeometry(
  length: number,
  radiusBase: number,
  radiusTip: number,
  radialSegments = 20
): THREE.CylinderGeometry {
  const geo = new THREE.CylinderGeometry(
    radiusTip,
    radiusBase,
    length,
    radialSegments,
    1,
    true
  );
  geo.rotateX(Math.PI / 2);
  geo.translate(0, 0, length * 0.5);
  return geo;
}

/**
 * Builds a continuous 3D tapered helical TubeGeometry spiraling along local +Z.
 */
function createTaperedHelixTubeGeometry(opts: {
  length: number;
  turns: number;
  rStart: number;
  rEnd: number;
  tubeRadius: number;
  phase?: number;
  tubularSegments?: number;
  radialSegments?: number;
}): THREE.TubeGeometry {
  const {
    length,
    turns,
    rStart,
    rEnd,
    tubeRadius,
    phase = 0,
    tubularSegments = 72,
    radialSegments = 6,
  } = opts;
  const pts: THREE.Vector3[] = [];
  const steps = 48;
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const z = 0.03 + u * (length - 0.04);
    const r = rStart + (rEnd - rStart) * Math.pow(u, 0.85);
    const theta = phase + u * turns * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(theta) * r, Math.sin(theta) * r, z));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  return new THREE.TubeGeometry(curve, tubularSegments, tubeRadius, radialSegments, false);
}

/**
 * Builds a deterministic jagged multi-segment 3D lightning fork TubeGeometry.
 */
function createJaggedLightningGeometry(
  seed: number,
  span: number,
  jitter: number,
  segments: number,
  tubeRadius: number
): THREE.TubeGeometry {
  const path = new THREE.CurvePath<THREE.Vector3>();
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= segments; i++) {
    const u = i / segments;
    const envelope = Math.sin(u * Math.PI);
    const sx = Math.sin(seed * 17.3 + i * 29.7) * jitter * envelope;
    const sz = Math.cos(seed * 23.1 + i * 19.3) * jitter * envelope;
    pts.push(new THREE.Vector3(sx, (u - 0.5) * span, sz));
  }
  for (let i = 0; i < pts.length - 1; i++) {
    path.add(new THREE.LineCurve3(pts[i], pts[i + 1]));
  }
  return new THREE.TubeGeometry(path, segments * 2, tubeRadius, 5, false);
}

/**
 * Builds a TorusGeometry crescent arc whose cross-section tapers to sharp blade tips at both ends.
 */
function createTaperedCrescentGeometry(
  arcRadius: number,
  maxTubeRadius: number,
  arcAngle: number,
  tubularSegments = 42,
  radialSegments = 8
): THREE.TorusGeometry {
  const geo = new THREE.TorusGeometry(
    arcRadius,
    maxTubeRadius,
    radialSegments,
    tubularSegments,
    arcAngle
  );
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    let ang = Math.atan2(y, x);
    if (ang < 0) ang += Math.PI * 2;
    const u = Math.min(1, Math.max(0, ang / arcAngle));
    const taper = 0.08 + 0.92 * Math.pow(Math.sin(u * Math.PI), 0.72);
    const cx = Math.cos(ang) * arcRadius;
    const cy = Math.sin(ang) * arcRadius;
    pos.setXYZ(
      i,
      cx + (x - cx) * taper,
      cy + (y - cy) * taper,
      z * taper
    );
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

// ---------------------------------------------------------------------------
// 1-6: GLB-Backed Signature Summons (Lazy-loaded via Suspense + ErrorBoundary)
// ---------------------------------------------------------------------------

interface SummonComponentProps {
  isGhost: boolean;
  reducedMotion: boolean;
  skillAnchors?: SkillBoneAnchors;
}

const StarPlatinumSummon: React.FC<SummonComponentProps> = ({
  isGhost,
  reducedMotion,
}) => {
  const standRef = useRef<THREE.Group>(null);
  const waveRingRef = useRef<THREE.Mesh>(null);
  const waveDiscRef = useRef<THREE.Mesh>(null);
  const glyphsRef = useRef<THREE.Group>(null);
  const tRef = useRef(0);

  const resources = useMemo(() => {
    const waveRingGeo = new THREE.TorusGeometry(0.95, 0.036, 10, 48);
    const waveDiscGeo = new THREE.RingGeometry(0.68, 0.95, 42);
    const glyphGeo = new THREE.OctahedronGeometry(0.085, 0);
    const ringGeo = new THREE.TorusGeometry(0.92, 0.022, 8, 40);
    const waveRingMat = makeGlowMat('#818cf8', isGhost ? 0.1 : 0.26);
    const waveDiscMat = makeGlowMat('#6366f1', isGhost ? 0.06 : 0.16);
    const glyphMat = makeGlowMat('#c084fc', isGhost ? 0.45 : 0.92);
    const ringMat = makeGlowMat('#facc15', isGhost ? 0.35 : 0.72);
    return {
      waveRingGeo,
      waveDiscGeo,
      glyphGeo,
      ringGeo,
      waveRingMat,
      waveDiscMat,
      glyphMat,
      ringMat,
    };
  }, [isGhost]);

  useEffect(() => {
    return () =>
      disposeResources([
        resources.waveRingGeo,
        resources.waveDiscGeo,
        resources.glyphGeo,
        resources.ringGeo,
        resources.waveRingMat,
        resources.waveDiscMat,
        resources.glyphMat,
        resources.ringMat,
      ]);
  }, [resources]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.08);
    const motion = reducedMotion ? 0.2 : 1.0;
    tRef.current += dt * motion;
    const t = tRef.current;
    const enter = Math.min(1, tRef.current / 0.45);
    const ease = 1 - Math.pow(1 - enter, 3);

    if (standRef.current) {
      standRef.current.position.set(
        -0.58,
        0.92 + Math.sin(t * 2.8) * 0.06,
        -0.32 + Math.sin(t * 14) * 0.03 * motion
      );
      standRef.current.scale.setScalar(0.86 * ease);
      standRef.current.rotation.y = 0.24 + Math.sin(t * 1.9) * 0.08;
    }
    // Cap Za Warudo wave as a clean ground-to-mid distortion ring (max radius 1.15m)
    const wave = (t * 0.72) % 1;
    const ringScale = (0.38 + wave * 0.83); // 0.95 * 1.21 <= 1.15m max radius
    const fade = Math.sin(wave * Math.PI);
    if (waveRingRef.current) {
      waveRingRef.current.scale.setScalar(ringScale);
      waveRingRef.current.position.y = 0.14 + wave * 0.56;
      resources.waveRingMat.opacity = fade * (isGhost ? 0.1 : 0.24);
    }
    if (waveDiscRef.current) {
      waveDiscRef.current.scale.setScalar(ringScale);
      waveDiscRef.current.position.y = 0.12 + wave * 0.52;
      resources.waveDiscMat.opacity = fade * (isGhost ? 0.06 : 0.16);
    }
    if (glyphsRef.current) {
      glyphsRef.current.rotation.y = t * 1.35;
      const children = glyphsRef.current.children;
      for (let i = 0; i < children.length; i++) {
        const ang = (i / children.length) * Math.PI * 2;
        children[i].position.set(
          Math.cos(ang) * 0.95,
          0.95 + Math.sin(t * 3.2 + i) * 0.22,
          Math.sin(ang) * 0.95
        );
        children[i].rotation.y = t * 2.4 + i;
      }
    }
  });

  return (
    <group>
      <group ref={standRef} position={[-0.58, 0.92, -0.32]}>
        <ModelErrorBoundary fallback={null}>
          <Suspense fallback={null}>
            <SummonGlbInstance glbKey="star_platinum" isGhost={isGhost} />
          </Suspense>
        </ModelErrorBoundary>
      </group>
      <mesh
        ref={waveRingRef}
        position={[0, 0.22, 0]}
        rotation={[Math.PI / 2, 0, 0]}
        geometry={resources.waveRingGeo}
        material={resources.waveRingMat}
      />
      <mesh
        ref={waveDiscRef}
        position={[0, 0.2, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        geometry={resources.waveDiscGeo}
        material={resources.waveDiscMat}
      />
      <mesh
        position={[0, 0.08, 0]}
        rotation={[Math.PI / 2, 0, 0]}
        geometry={resources.ringGeo}
        material={resources.ringMat}
      />
      <group ref={glyphsRef}>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <mesh
            key={`sp-glyph-${i}`}
            geometry={resources.glyphGeo}
            material={resources.glyphMat}
          />
        ))}
      </group>
    </group>
  );
};

const ShadowIgrisSummon: React.FC<SummonComponentProps> = ({
  isGhost,
  reducedMotion,
}) => {
  const igrisRef = useRef<THREE.Group>(null);
  const portalRef = useRef<THREE.Mesh>(null);
  const embersRef = useRef<THREE.Group>(null);
  const tRef = useRef(0);

  const resources = useMemo(() => {
    const portalGeo = new THREE.RingGeometry(0.18, 1.05, 36);
    const outerRingGeo = new THREE.TorusGeometry(1.06, 0.025, 8, 40);
    const emberGeo = new THREE.OctahedronGeometry(0.055, 0);
    const portalMat = makeGlowMat('#4c1d95', isGhost ? 0.35 : 0.72);
    const outerMat = makeGlowMat('#22d3ee', isGhost ? 0.35 : 0.85);
    const emberMat = makeGlowMat('#a855f7', isGhost ? 0.4 : 0.9);
    return { portalGeo, outerRingGeo, emberGeo, portalMat, outerMat, emberMat };
  }, [isGhost]);

  useEffect(() => {
    return () => {
      resources.portalGeo.dispose();
      resources.outerRingGeo.dispose();
      resources.emberGeo.dispose();
      resources.portalMat.dispose();
      resources.outerMat.dispose();
      resources.emberMat.dispose();
    };
  }, [resources]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.08);
    const motion = reducedMotion ? 0.2 : 1.0;
    tRef.current += dt * motion;
    const t = tRef.current;
    const rise = Math.min(1, t / 0.65);
    const ease = 1 - Math.pow(1 - rise, 3);

    if (igrisRef.current) {
      igrisRef.current.position.set(
        0.18,
        -0.55 + ease * 0.96 + Math.sin(t * 2.1) * 0.05,
        -0.58
      );
      igrisRef.current.scale.setScalar(0.95 * (0.65 + 0.35 * ease));
      igrisRef.current.rotation.y = -0.18 + Math.sin(t * 1.4) * 0.06;
    }
    if (portalRef.current) {
      portalRef.current.rotation.z = t * 1.2;
      const pulse = 0.92 + Math.sin(t * 4.0) * 0.08;
      portalRef.current.scale.setScalar(pulse * ease);
    }
    if (embersRef.current) {
      const children = embersRef.current.children;
      for (let i = 0; i < children.length; i++) {
        const phase = (t * 0.75 + i / children.length) % 1;
        const ang = (i / children.length) * Math.PI * 2 + t * 0.9;
        const r = 0.48 + Math.sin(phase * Math.PI) * 0.35;
        children[i].position.set(
          Math.cos(ang) * r,
          phase * 2.1,
          -0.25 + Math.sin(ang) * r
        );
        children[i].scale.setScalar(Math.sin(phase * Math.PI) * 1.1);
      }
    }
  });

  return (
    <group>
      <group ref={igrisRef} position={[0.18, 0.4, -0.58]}>
        <ModelErrorBoundary fallback={null}>
          <Suspense fallback={null}>
            <SummonGlbInstance glbKey="shadow_igris" isGhost={isGhost} />
          </Suspense>
        </ModelErrorBoundary>
      </group>
      <mesh
        ref={portalRef}
        position={[0.1, 0.04, -0.42]}
        rotation={[-Math.PI / 2, 0, 0]}
        geometry={resources.portalGeo}
        material={resources.portalMat}
      />
      <mesh
        position={[0.1, 0.06, -0.42]}
        rotation={[Math.PI / 2, 0, 0]}
        geometry={resources.outerRingGeo}
        material={resources.outerMat}
      />
      <group ref={embersRef}>
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
          <mesh
            key={`sjw-ember-${i}`}
            geometry={resources.emberGeo}
            material={resources.emberMat}
          />
        ))}
      </group>
    </group>
  );
};

const SusanooSummon: React.FC<SummonComponentProps> = ({
  isGhost,
  reducedMotion,
}) => {
  const cageRef = useRef<THREE.Group>(null);
  const sharinganRef = useRef<THREE.Group>(null);
  const tRef = useRef(0);

  const resources = useMemo(() => {
    const outerRingGeo = new THREE.TorusGeometry(0.68, 0.028, 10, 48);
    const innerRingGeo = new THREE.TorusGeometry(0.32, 0.02, 8, 32);
    const bladeGeo = new THREE.ConeGeometry(0.09, 0.34, 4);
    const crimsonMat = makeGlowMat('#ef4444', isGhost ? 0.35 : 0.85);
    const emberMat = makeGlowMat('#fb923c', isGhost ? 0.35 : 0.88);
    return { outerRingGeo, innerRingGeo, bladeGeo, crimsonMat, emberMat };
  }, [isGhost]);

  useEffect(() => {
    return () => {
      resources.outerRingGeo.dispose();
      resources.innerRingGeo.dispose();
      resources.bladeGeo.dispose();
      resources.crimsonMat.dispose();
      resources.emberMat.dispose();
    };
  }, [resources]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.08);
    const motion = reducedMotion ? 0.2 : 1.0;
    tRef.current += dt * motion;
    const t = tRef.current;
    const ease = 1 - Math.pow(1 - Math.min(1, t / 0.45), 3);

    if (cageRef.current) {
      const breathe = 1.0 + Math.sin(t * 3.0) * 0.035;
      cageRef.current.scale.setScalar(ease * breathe);
      cageRef.current.position.y = 0.02 + Math.sin(t * 2.2) * 0.02;
    }
    if (sharinganRef.current) {
      sharinganRef.current.rotation.z = t * 1.65;
      sharinganRef.current.scale.setScalar(ease);
    }
  });

  return (
    <group>
      <group ref={cageRef}>
        <ModelErrorBoundary fallback={null}>
          <Suspense fallback={null}>
            <SummonGlbInstance glbKey="susanoo_ribcage" isGhost={isGhost} />
          </Suspense>
        </ModelErrorBoundary>
      </group>
      <group ref={sharinganRef} position={[0, 1.32, -0.66]}>
        <mesh geometry={resources.outerRingGeo} material={resources.crimsonMat} />
        <mesh geometry={resources.innerRingGeo} material={resources.emberMat} />
        {[0, 1, 2].map((i) => {
          const ang = (i * Math.PI * 2) / 3;
          return (
            <mesh
              key={`ms-tomoe-${i}`}
              position={[Math.cos(ang) * 0.48, Math.sin(ang) * 0.48, 0]}
              rotation={[0, 0, ang - Math.PI / 2]}
              geometry={resources.bladeGeo}
              material={resources.crimsonMat}
            />
          );
        })}
      </group>
    </group>
  );
};

const ZafkielClockSummon: React.FC<SummonComponentProps> = ({
  isGhost,
  reducedMotion,
}) => {
  const clockGroupRef = useRef<THREE.Group>(null);
  const petalsRef = useRef<THREE.Group>(null);
  const partsRef = useRef<{
    gears: THREE.Object3D[];
    hourHand: THREE.Object3D | null;
    minuteHand: THREE.Object3D | null;
  }>({ gears: [], hourHand: null, minuteHand: null });
  const tRef = useRef(0);

  const resources = useMemo(() => {
    const petalGeo = new THREE.PlaneGeometry(0.085, 0.13);
    const petalMat = makeGlowMat('#e11d48', isGhost ? 0.35 : 0.85);
    return { petalGeo, petalMat };
  }, [isGhost]);

  useEffect(() => {
    return () => {
      resources.petalGeo.dispose();
      resources.petalMat.dispose();
    };
  }, [resources]);

  const handleSceneReady = useMemo(
    () => (root: THREE.Object3D) => {
      const gears: THREE.Object3D[] = [];
      let hourHand: THREE.Object3D | null = null;
      let minuteHand: THREE.Object3D | null = null;
      root.traverse((obj) => {
        if (obj.name.startsWith('Zafkiel_Gear')) gears.push(obj);
        if (obj.name === 'Zafkiel_Hand_Hour') hourHand = obj;
        if (obj.name === 'Zafkiel_Hand_Minute') minuteHand = obj;
      });
      partsRef.current = { gears, hourHand, minuteHand };
    },
    []
  );

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.08);
    const motion = reducedMotion ? 0.2 : 1.0;
    tRef.current += dt * motion;
    const t = tRef.current;
    const ease = 1 - Math.pow(1 - Math.min(1, t / 0.5), 3);

    if (clockGroupRef.current) {
      clockGroupRef.current.scale.setScalar(0.95 * ease);
      clockGroupRef.current.position.y = 1.38 + Math.sin(t * 1.8) * 0.035;
    }
    const { gears, hourHand, minuteHand } = partsRef.current;
    for (let i = 0; i < gears.length; i++) {
      gears[i].rotation.z += dt * motion * (i % 2 === 0 ? 1.1 : -1.45);
    }
    if (hourHand) {
      hourHand.rotation.z = -t * 0.45;
    }
    if (minuteHand) {
      minuteHand.rotation.z = -t * 1.8;
    }
    if (petalsRef.current) {
      const children = petalsRef.current.children;
      for (let i = 0; i < children.length; i++) {
        const ang = t * 1.15 + (i / children.length) * Math.PI * 2;
        const r = 0.72 + Math.sin(t * 2.2 + i) * 0.22;
        children[i].position.set(
          Math.cos(ang) * r,
          0.45 + ((t * 0.55 + i * 0.14) % 1.45),
          Math.sin(ang) * r
        );
        children[i].rotation.set(t * 2.4 + i, t * 1.8, i);
      }
    }
  });

  return (
    <group>
      <group ref={clockGroupRef} position={[0, 1.38, -0.6]}>
        <ModelErrorBoundary fallback={null}>
          <Suspense fallback={null}>
            <SummonGlbInstance
              glbKey="zafkiel_clock"
              isGhost={isGhost}
              onSceneReady={handleSceneReady}
            />
          </Suspense>
        </ModelErrorBoundary>
      </group>
      <group ref={petalsRef}>
        {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => (
          <mesh
            key={`zaf-petal-${i}`}
            geometry={resources.petalGeo}
            material={resources.petalMat}
          />
        ))}
      </group>
    </group>
  );
};

const KurohitsugiSummon: React.FC<SummonComponentProps> = ({
  isGhost,
  reducedMotion,
}) => {
  const monolithRef = useRef<THREE.Group>(null);
  const shardsRef = useRef<THREE.Group>(null);
  const tRef = useRef(0);

  const resources = useMemo(() => {
    const shardGeo = new THREE.TetrahedronGeometry(0.09, 0);
    const shardMat = makeStandardGlowMat(
      '#1e1b4b',
      '#a855f7',
      1.8,
      isGhost ? 0.35 : 0.85
    );
    return { shardGeo, shardMat };
  }, [isGhost]);

  useEffect(() => {
    return () => {
      resources.shardGeo.dispose();
      resources.shardMat.dispose();
    };
  }, [resources]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.08);
    const motion = reducedMotion ? 0.2 : 1.0;
    tRef.current += dt * motion;
    const t = tRef.current;
    const ease = 1 - Math.pow(1 - Math.min(1, t / 0.55), 3);

    if (monolithRef.current) {
      monolithRef.current.scale.set(ease, ease, ease);
      monolithRef.current.rotation.y = t * 0.32;
    }
    if (shardsRef.current) {
      const children = shardsRef.current.children;
      for (let i = 0; i < children.length; i++) {
        const ang = t * 0.9 + (i / children.length) * Math.PI * 2;
        const r = 1.05 + Math.sin(t * 2.5 + i) * 0.14;
        children[i].position.set(
          Math.cos(ang) * r,
          0.35 + ((t * 0.4 + i * 0.22) % 1.8),
          Math.sin(ang) * r
        );
        children[i].rotation.set(t * 2.2 + i, t * 1.6, i);
      }
    }
  });

  return (
    <group>
      <group ref={monolithRef}>
        <ModelErrorBoundary fallback={null}>
          <Suspense fallback={null}>
            <SummonGlbInstance glbKey="kurohitsugi_coffin" isGhost={isGhost} />
          </Suspense>
        </ModelErrorBoundary>
      </group>
      <group ref={shardsRef}>
        {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => (
          <mesh
            key={`kuro-shard-${i}`}
            geometry={resources.shardGeo}
            material={resources.shardMat}
          />
        ))}
      </group>
    </group>
  );
};

const MeguminExplosionSummon: React.FC<SummonComponentProps> = ({
  isGhost,
  reducedMotion,
}) => {
  const floorCircleRef = useRef<THREE.Group>(null);
  const skyCircleRef = useRef<THREE.Group>(null);
  const pillarRef = useRef<THREE.Mesh>(null);
  const sparksRef = useRef<THREE.Group>(null);
  const tRef = useRef(0);

  const resources = useMemo(() => {
    const pillarGeo = new THREE.CylinderGeometry(0.42, 0.72, 2.8, 16, 1, true);
    const sparkGeo = new THREE.OctahedronGeometry(0.06, 0);
    const pillarMat = makeGlowMat('#f97316', isGhost ? 0.12 : 0.26);
    const sparkMat = makeGlowMat('#fde047', isGhost ? 0.4 : 0.92);
    return { pillarGeo, sparkGeo, pillarMat, sparkMat };
  }, [isGhost]);

  useEffect(() => {
    return () => {
      resources.pillarGeo.dispose();
      resources.sparkGeo.dispose();
      resources.pillarMat.dispose();
      resources.sparkMat.dispose();
    };
  }, [resources]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.08);
    const motion = reducedMotion ? 0.2 : 1.0;
    tRef.current += dt * motion;
    const t = tRef.current;
    const ease = 1 - Math.pow(1 - Math.min(1, t / 0.45), 3);

    if (floorCircleRef.current) {
      floorCircleRef.current.rotation.y = t * 0.95;
      floorCircleRef.current.scale.setScalar(ease * (0.95 + Math.sin(t * 5) * 0.04));
    }
    if (skyCircleRef.current) {
      skyCircleRef.current.rotation.y = -t * 1.45;
      skyCircleRef.current.scale.setScalar(ease * 0.84);
      skyCircleRef.current.position.y = 2.38 + Math.sin(t * 3.2) * 0.05;
    }
    if (pillarRef.current) {
      const pulse = 0.85 + Math.sin(t * 7.5) * 0.2;
      pillarRef.current.scale.set(pulse * ease, 1, pulse * ease);
      pillarRef.current.rotation.y = t * 2.0;
    }
    if (sparksRef.current) {
      const children = sparksRef.current.children;
      for (let i = 0; i < children.length; i++) {
        const phase = (t * 0.95 + i / children.length) % 1;
        const ang = (i / children.length) * Math.PI * 2 + t * 2.4;
        const r = 0.45 + phase * 0.55;
        children[i].position.set(Math.cos(ang) * r, phase * 2.55, Math.sin(ang) * r);
        children[i].scale.setScalar(Math.sin(phase * Math.PI) * 1.15);
      }
    }
  });

  return (
    <group>
      <group ref={floorCircleRef} position={[0, 0.04, 0]}>
        <ModelErrorBoundary fallback={null}>
          <Suspense fallback={null}>
            <SummonGlbInstance glbKey="megumin_circle" isGhost={isGhost} />
          </Suspense>
        </ModelErrorBoundary>
      </group>
      <group ref={skyCircleRef} position={[0, 2.38, 0]} rotation={[Math.PI, 0, 0]}>
        <ModelErrorBoundary fallback={null}>
          <Suspense fallback={null}>
            <SummonGlbInstance glbKey="megumin_circle" isGhost={isGhost} />
          </Suspense>
        </ModelErrorBoundary>
      </group>
      <mesh
        ref={pillarRef}
        position={[0, 1.4, 0]}
        geometry={resources.pillarGeo}
        material={resources.pillarMat}
      />
      <group ref={sparksRef}>
        {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => (
          <mesh
            key={`megu-spark-${i}`}
            geometry={resources.sparkGeo}
            material={resources.sparkMat}
          />
        ))}
      </group>
    </group>
  );
};

// ---------------------------------------------------------------------------
// 7-23: Procedural 3D Signature VFX for all remaining 17 Signature Emotes
// ---------------------------------------------------------------------------

const GojoInfiniteVoidVfx: React.FC<SummonComponentProps> = ({
  isGhost,
  reducedMotion,
  skillAnchors,
}) => {
  const redRef = useRef<THREE.Mesh>(null);
  const blueRef = useRef<THREE.Mesh>(null);
  const purpleRef = useRef<THREE.Mesh>(null);
  const horizonRef = useRef<THREE.Mesh>(null);
  const sparksRef = useRef<THREE.Group>(null);
  const backdropRef = useRef<THREE.Group>(null);
  const tRef = useRef(0);

  const res = useMemo(() => {
    const orbGeo = new THREE.SphereGeometry(0.11, 16, 12);
    const purpleGeo = new THREE.SphereGeometry(0.17, 20, 16);
    const horizonGeo = new THREE.TorusGeometry(0.26, 0.018, 8, 36);
    const sparkGeo = createJaggedLightningGeometry(7, 0.34, 0.055, 5, 0.009);
    const backdropDiscGeo = new THREE.CircleGeometry(0.76, 36);
    const backdropOuterGeo = new THREE.TorusGeometry(0.78, 0.024, 10, 48);
    const backdropInnerGeo = new THREE.TorusGeometry(0.56, 0.016, 8, 40);
    const starGeo = new THREE.OctahedronGeometry(0.036, 0);

    const redMat = makeGlowMat('#ef4444', isGhost ? 0.45 : 0.95);
    const blueMat = makeGlowMat('#3b82f6', isGhost ? 0.45 : 0.95);
    const purpleMat = makeGlowMat('#9333ea', isGhost ? 0.45 : 0.92);
    const horizonMat = makeGlowMat('#e9d5ff', isGhost ? 0.4 : 0.95);
    const backdropDiscMat = makeGlowMat('#1e1b4b', isGhost ? 0.14 : 0.36);
    const backdropOuterMat = makeGlowMat('#6366f1', isGhost ? 0.35 : 0.85);
    const backdropInnerMat = makeGlowMat('#c084fc', isGhost ? 0.3 : 0.78);
    const starMat = makeGlowMat('#e0e7ff', isGhost ? 0.4 : 0.92);

    return {
      orbGeo,
      purpleGeo,
      horizonGeo,
      sparkGeo,
      backdropDiscGeo,
      backdropOuterGeo,
      backdropInnerGeo,
      starGeo,
      redMat,
      blueMat,
      purpleMat,
      horizonMat,
      backdropDiscMat,
      backdropOuterMat,
      backdropInnerMat,
      starMat,
    };
  }, [isGhost]);

  useEffect(() => {
    return () =>
      disposeResources([
        res.orbGeo,
        res.purpleGeo,
        res.horizonGeo,
        res.sparkGeo,
        res.backdropDiscGeo,
        res.backdropOuterGeo,
        res.backdropInnerGeo,
        res.starGeo,
        res.redMat,
        res.blueMat,
        res.purpleMat,
        res.horizonMat,
        res.backdropDiscMat,
        res.backdropOuterMat,
        res.backdropInnerMat,
        res.starMat,
      ]);
  }, [res]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.08);
    tRef.current += dt * (reducedMotion ? 0.2 : 1);
    const t = tRef.current;
    const cycle = (t * 0.52) % 1;
    const converge = Math.max(0, 1 - cycle * 1.45);
    const r = 0.06 + converge * 0.32;
    const ang = t * 3.8;

    // Anchor Hollow Purple singularity cleanly beside Gojo's live raised right hand
    getBoneLocalPos(skillAnchors?.rightHand, skillAnchors?.rootRef, _tmpAnchorA, -0.30, 1.38, 0.36);
    const cx = _tmpAnchorA.x - 0.06;
    const cy = _tmpAnchorA.y + 0.10;
    const cz = _tmpAnchorA.z + 0.16;

    if (redRef.current) {
      redRef.current.position.set(
        cx + Math.cos(ang) * r,
        cy + Math.sin(ang) * r * 0.75,
        cz + Math.sin(ang) * r * 0.35
      );
      redRef.current.scale.setScalar(0.38 + converge * 0.62);
    }
    if (blueRef.current) {
      blueRef.current.position.set(
        cx - Math.cos(ang) * r,
        cy - Math.sin(ang) * r * 0.75,
        cz - Math.sin(ang) * r * 0.35
      );
      blueRef.current.scale.setScalar(0.38 + converge * 0.62);
    }
    const bloom = Math.sin(Math.min(1, cycle * 1.2) * Math.PI);
    const sc = 0.28 + bloom * 0.92;
    if (purpleRef.current && horizonRef.current) {
      purpleRef.current.position.set(cx, cy, cz);
      horizonRef.current.position.set(cx, cy, cz);
      purpleRef.current.scale.setScalar(sc);
      horizonRef.current.scale.setScalar(sc * 1.12);
      horizonRef.current.rotation.set(t * 2.5, t * 1.8, 0);
    }
    if (sparksRef.current) {
      sparksRef.current.position.set(cx, cy, cz);
      sparksRef.current.rotation.set(t * 4.2, t * 3.1, t * 2.7);
      sparksRef.current.scale.setScalar(0.55 + bloom * 0.65);
    }
    if (backdropRef.current) {
      backdropRef.current.rotation.z = t * 0.42;
      const haloPulse = 0.96 + Math.sin(t * 2.4) * 0.04;
      backdropRef.current.scale.setScalar(haloPulse);
    }
  });

  return (
    <group>
      {/* Cosmic Infinite Void halo & orbiting starlight ring cleanly behind Gojo */}
      <group ref={backdropRef} position={[0, 1.32, -0.58]}>
        <mesh geometry={res.backdropDiscGeo} material={res.backdropDiscMat} />
        <mesh geometry={res.backdropOuterGeo} material={res.backdropOuterMat} />
        <mesh geometry={res.backdropInnerGeo} material={res.backdropInnerMat} />
        {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => {
          const phi = (i / 10) * Math.PI * 2;
          const rad = i % 2 === 0 ? 0.88 : 0.67;
          return (
            <mesh
              key={`gojo-star-${i}`}
              position={[Math.cos(phi) * rad, Math.sin(phi) * rad, 0.04]}
              geometry={res.starGeo}
              material={res.starMat}
            />
          );
        })}
      </group>

      {/* Converging Red & Blue orbs fusing into Hollow Purple singularity beside raised hand */}
      <mesh ref={redRef} geometry={res.orbGeo} material={res.redMat} />
      <mesh ref={blueRef} geometry={res.orbGeo} material={res.blueMat} />
      <mesh
        ref={purpleRef}
        position={[-0.36, 1.38, 0.4]}
        geometry={res.purpleGeo}
        material={res.purpleMat}
      />
      <mesh
        ref={horizonRef}
        position={[-0.36, 1.38, 0.4]}
        geometry={res.horizonGeo}
        material={res.horizonMat}
      />
      <group ref={sparksRef} position={[-0.36, 1.38, 0.4]}>
        {[0, 1, 2].map((i) => (
          <mesh
            key={`hp-spark-${i}`}
            rotation={[i * 1.1, i * 0.85, i * 0.7]}
            geometry={res.sparkGeo}
            material={res.horizonMat}
          />
        ))}
      </group>
    </group>
  );
};

const PiccoloSpecialBeamVfx: React.FC<SummonComponentProps> = ({
  isGhost,
  reducedMotion,
  skillAnchors,
}) => {
  const originRef = useRef<THREE.Group>(null);
  const chargeRef = useRef<THREE.Group>(null);
  const beamGroupRef = useRef<THREE.Group>(null);
  const helixRef = useRef<THREE.Mesh>(null);
  const muzzleRef = useRef<THREE.Mesh>(null);
  const rocksRef = useRef<THREE.Group>(null);
  const tRef = useRef(0);

  const res = useMemo(() => {
    const chargeGeo = new THREE.SphereGeometry(0.11, 14, 12);
    const chargeSparkGeo = createJaggedLightningGeometry(3, 0.34, 0.06, 5, 0.008);
    const coreGeo = createTaperedBeamGeometry(1.45, 0.048, 0.008, 16);
    const outerConeGeo = createTaperedBeamGeometry(1.45, 0.088, 0.014, 18);
    const helixGeo = createTaperedHelixTubeGeometry({
      length: 1.44,
      turns: 4.5,
      rStart: 0.135,
      rEnd: 0.022,
      tubeRadius: 0.016,
      phase: 0,
    });
    const muzzleGeo = new THREE.TorusGeometry(0.15, 0.018, 8, 28);
    const rockGeo = new THREE.DodecahedronGeometry(0.095, 0);

    const coreMat = makeGlowMat('#fef9c3', isGhost ? 0.45 : 0.96);
    const outerMat = makeGlowMat('#facc15', isGhost ? 0.22 : 0.48);
    const spiralMat = makeGlowMat('#c084fc', isGhost ? 0.4 : 0.9);
    const muzzleMat = makeGlowMat('#e9d5ff', isGhost ? 0.35 : 0.85);
    const rockMat = makeStandardGlowMat('#14532d', '#4ade80', 0.55, isGhost ? 0.45 : 0.92);

    return {
      chargeGeo,
      chargeSparkGeo,
      coreGeo,
      outerConeGeo,
      helixGeo,
      muzzleGeo,
      rockGeo,
      coreMat,
      outerMat,
      spiralMat,
      muzzleMat,
      rockMat,
    };
  }, [isGhost]);

  useEffect(() => {
    return () =>
      disposeResources([
        res.chargeGeo,
        res.chargeSparkGeo,
        res.coreGeo,
        res.outerConeGeo,
        res.helixGeo,
        res.muzzleGeo,
        res.rockGeo,
        res.coreMat,
        res.outerMat,
        res.spiralMat,
        res.muzzleMat,
        res.rockMat,
      ]);
  }, [res]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.08);
    tRef.current += dt * (reducedMotion ? 0.2 : 1);
    const t = tRef.current;
    const cycle = (t % 3.2) / 3.2;

    if (originRef.current) {
      getBoneLocalPos(skillAnchors?.rightHand, skillAnchors?.rootRef, _tmpAnchorA, -0.2, 1.44, 0.44);
      originRef.current.position.set(_tmpAnchorA.x, _tmpAnchorA.y + 0.02, _tmpAnchorA.z + 0.10);
    }

    // Phase 1 (0..0.34): Crackling charge orb at forward right hand
    const chargeVis =
      cycle < 0.34 ? Math.sin((cycle / 0.34) * Math.PI * 0.5) : Math.max(0, 1 - (cycle - 0.34) / 0.08);
    if (chargeRef.current) {
      chargeRef.current.visible = chargeVis > 0.02;
      const pulse = 0.65 + 0.55 * chargeVis + Math.sin(t * 28) * 0.12;
      chargeRef.current.scale.setScalar(pulse);
      chargeRef.current.rotation.set(t * 6, t * 8, t * 5);
    }

    // Phase 2 (0.30..0.95): Angled-diagonal Makankosappo beam + continuous 3D spiral
    const fireExt = cycle < 0.3 ? 0 : Math.min(1, (cycle - 0.3) / 0.12);
    const fireFade = cycle > 0.86 ? Math.max(0, 1 - (cycle - 0.86) / 0.14) : 1;
    const beamActive = fireExt * fireFade;
    if (beamGroupRef.current) {
      beamGroupRef.current.visible = beamActive > 0.02;
      beamGroupRef.current.scale.set(
        0.75 + 0.35 * beamActive,
        0.75 + 0.35 * beamActive,
        Math.max(0.05, fireExt)
      );
    }
    if (helixRef.current) {
      helixRef.current.rotation.z = t * 14.5;
    }
    if (muzzleRef.current) {
      const burst = cycle >= 0.3 && cycle < 0.68 ? (cycle - 0.3) / 0.38 : 0;
      muzzleRef.current.visible = burst > 0.01 && burst < 0.99;
      muzzleRef.current.scale.setScalar(0.5 + burst * 1.45);
      res.muzzleMat.opacity = (1 - burst) * (isGhost ? 0.35 : 0.88);
    }
    res.coreMat.opacity = beamActive * (isGhost ? 0.45 : 0.96);
    res.outerMat.opacity = beamActive * (isGhost ? 0.2 : 0.48);
    res.spiralMat.opacity = beamActive * (isGhost ? 0.4 : 0.92);

    if (rocksRef.current) {
      const children = rocksRef.current.children;
      for (let i = 0; i < children.length; i++) {
        const ang = t * 0.8 + (i / children.length) * Math.PI * 2;
        children[i].position.set(
          Math.cos(ang) * 0.86,
          0.32 + (i % 3) * 0.32 + Math.sin(t * 2.5 + i) * 0.14,
          Math.sin(ang) * 0.86
        );
        children[i].rotation.set(t + i, t * 0.7, i);
      }
    }
  });

  return (
    <group>
      <group ref={originRef} position={[-0.2, 1.44, 0.44]}>
        <group ref={chargeRef}>
          <mesh geometry={res.chargeGeo} material={res.coreMat} />
          {[0, 1].map((i) => (
            <mesh
              key={`pic-chg-${i}`}
              rotation={[i * 1.1, i * 0.9, i * 0.7]}
              geometry={res.chargeSparkGeo}
              material={res.spiralMat}
            />
          ))}
        </group>

        <group ref={beamGroupRef} rotation={[-0.04, 0.0, 0]}>
          <mesh geometry={res.coreGeo} material={res.coreMat} />
          <mesh geometry={res.outerConeGeo} material={res.outerMat} />
          <mesh ref={helixRef} geometry={res.helixGeo} material={res.spiralMat} />
          <mesh
            ref={muzzleRef}
            position={[0, 0, 0.04]}
            geometry={res.muzzleGeo}
            material={res.muzzleMat}
          />
        </group>
      </group>

      <group ref={rocksRef}>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <mesh
            key={`pic-rock-${i}`}
            geometry={res.rockGeo}
            material={res.rockMat}
          />
        ))}
      </group>
    </group>
  );
};

const GohanBeastCannonVfx: React.FC<SummonComponentProps> = ({
  isGhost,
  reducedMotion,
  skillAnchors,
}) => {
  const originRef = useRef<THREE.Group>(null);
  const boltsRef = useRef<THREE.Group>(null);
  const chargeRef = useRef<THREE.Mesh>(null);
  const beamGroupRef = useRef<THREE.Group>(null);
  const coilsRef = useRef<THREE.Group>(null);
  const muzzleRef = useRef<THREE.Mesh>(null);
  const tRef = useRef(0);

  const res = useMemo(() => {
    const boltGeos = [
      createJaggedLightningGeometry(1, 0.72, 0.14, 6, 0.013),
      createJaggedLightningGeometry(2, 0.68, 0.13, 6, 0.012),
      createJaggedLightningGeometry(3, 0.75, 0.15, 6, 0.013),
    ];
    const chargeGeo = new THREE.SphereGeometry(0.12, 14, 12);
    const coreGeo = createTaperedBeamGeometry(1.45, 0.048, 0.008, 16);
    const outerGeo = createTaperedBeamGeometry(1.45, 0.098, 0.016, 18);
    const coilCrimsonGeo = createTaperedHelixTubeGeometry({
      length: 1.44,
      turns: 4.2,
      rStart: 0.15,
      rEnd: 0.026,
      tubeRadius: 0.016,
      phase: 0,
    });
    const coilSilverGeo = createTaperedHelixTubeGeometry({
      length: 1.44,
      turns: 4.2,
      rStart: 0.15,
      rEnd: 0.026,
      tubeRadius: 0.014,
      phase: Math.PI,
    });
    const muzzleGeo = new THREE.TorusGeometry(0.18, 0.022, 8, 28);

    const silverMat = makeGlowMat('#f1f5f9', isGhost ? 0.42 : 0.94);
    const crimsonMat = makeGlowMat('#ef4444', isGhost ? 0.42 : 0.92);
    const coreMat = makeGlowMat('#fff1f2', isGhost ? 0.45 : 0.96);
    const muzzleMat = makeGlowMat('#fca5a5', isGhost ? 0.35 : 0.88);

    return {
      boltGeos,
      chargeGeo,
      coreGeo,
      outerGeo,
      coilCrimsonGeo,
      coilSilverGeo,
      muzzleGeo,
      silverMat,
      crimsonMat,
      coreMat,
      muzzleMat,
    };
  }, [isGhost]);

  useEffect(() => {
    return () =>
      disposeResources([
        ...res.boltGeos,
        res.chargeGeo,
        res.coreGeo,
        res.outerGeo,
        res.coilCrimsonGeo,
        res.coilSilverGeo,
        res.muzzleGeo,
        res.silverMat,
        res.crimsonMat,
        res.coreMat,
        res.muzzleMat,
      ]);
  }, [res]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.08);
    tRef.current += dt * (reducedMotion ? 0.2 : 1);
    const t = tRef.current;
    const cycle = (t % 4.0) / 4.0;

    if (originRef.current) {
      if (skillAnchors?.leftHand && skillAnchors?.rightHand && skillAnchors?.rootRef?.current) {
        getBoneLocalPos(skillAnchors.leftHand, skillAnchors.rootRef, _tmpAnchorA, 0.1, 1.34, 0.42);
        getBoneLocalPos(skillAnchors.rightHand, skillAnchors.rootRef, _tmpAnchorB, -0.1, 1.34, 0.42);
        originRef.current.position.set(
          (_tmpAnchorA.x + _tmpAnchorB.x) * 0.5,
          (_tmpAnchorA.y + _tmpAnchorB.y) * 0.5 + 0.02,
          Math.max(_tmpAnchorA.z, _tmpAnchorB.z) + 0.12
        );
      } else {
        getBoneLocalPos(skillAnchors?.rightHand, skillAnchors?.rootRef, _tmpAnchorA, 0, 1.34, 0.46);
        originRef.current.position.set(_tmpAnchorA.x, _tmpAnchorA.y + 0.02, _tmpAnchorA.z + 0.12);
      }
    }

    if (boltsRef.current) {
      const children = boltsRef.current.children;
      for (let i = 0; i < children.length; i++) {
        const ang = t * 3.8 + (i / children.length) * Math.PI * 2;
        children[i].position.set(
          Math.cos(ang) * 0.72,
          0.52 + ((t * 1.9 + i * 0.33) % 1.15),
          Math.sin(ang) * 0.72
        );
        children[i].rotation.set(
          Math.sin(t * 14 + i) * 0.35,
          ang,
          Math.cos(t * 12 + i) * 0.35
        );
      }
    }

    const chargeVis =
      cycle < 0.48 ? Math.sin((cycle / 0.48) * Math.PI * 0.5) : Math.max(0, 1 - (cycle - 0.48) / 0.08);
    if (chargeRef.current) {
      chargeRef.current.visible = chargeVis > 0.02;
      chargeRef.current.scale.setScalar(0.6 + chargeVis * 0.65);
    }

    const fireExt = cycle < 0.46 ? 0 : Math.min(1, (cycle - 0.46) / 0.10);
    const fireFade = cycle > 0.86 ? Math.max(0, 1 - (cycle - 0.86) / 0.14) : 1;
    const beamActive = fireExt * fireFade;
    if (beamGroupRef.current) {
      beamGroupRef.current.visible = beamActive > 0.02;
      beamGroupRef.current.scale.set(
        0.78 + 0.32 * beamActive,
        0.78 + 0.32 * beamActive,
        Math.max(0.05, fireExt)
      );
    }
    if (coilsRef.current) {
      coilsRef.current.rotation.z = t * 15.5;
    }
    if (muzzleRef.current) {
      const burst = cycle >= 0.3 && cycle < 0.68 ? (cycle - 0.3) / 0.38 : 0;
      muzzleRef.current.visible = burst > 0.01 && burst < 0.99;
      muzzleRef.current.scale.setScalar(0.45 + burst * 1.55);
      res.muzzleMat.opacity = (1 - burst) * (isGhost ? 0.35 : 0.9);
    }
    res.coreMat.opacity = beamActive * (isGhost ? 0.45 : 0.96);
    res.crimsonMat.opacity = beamActive * (isGhost ? 0.35 : 0.72);
    res.silverMat.opacity = beamActive * (isGhost ? 0.42 : 0.92);
  });

  return (
    <group>
      <group ref={originRef} position={[0, 1.34, 0.46]}>
        <mesh
          ref={chargeRef}
          geometry={res.chargeGeo}
          material={res.crimsonMat}
        />
        <group ref={beamGroupRef} rotation={[-0.06, 0.0, 0]}>
          <mesh geometry={res.coreGeo} material={res.coreMat} />
          <mesh geometry={res.outerGeo} material={res.crimsonMat} />
          <group ref={coilsRef}>
            <mesh geometry={res.coilCrimsonGeo} material={res.crimsonMat} />
            <mesh geometry={res.coilSilverGeo} material={res.silverMat} />
          </group>
          <mesh
            ref={muzzleRef}
            position={[0, 0, 0.04]}
            geometry={res.muzzleGeo}
            material={res.muzzleMat}
          />
        </group>
      </group>
      <group ref={boltsRef}>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <mesh
            key={`beast-bolt-${i}`}
            geometry={res.boltGeos[i % res.boltGeos.length]}
            material={i % 2 === 0 ? res.crimsonMat : res.silverMat}
          />
        ))}
      </group>
    </group>
  );
};

const BatmanDarkKnightVfx: React.FC<SummonComponentProps> = ({
  isGhost,
  reducedMotion,
}) => {
  const flockRef = useRef<THREE.Group>(null);
  const coneRef = useRef<THREE.Mesh>(null);
  const tRef = useRef(0);

  const res = useMemo(() => {
    const coneGeo = new THREE.CylinderGeometry(0.95, 0.42, 3.2, 24, 1, true);
    const discGeo = new THREE.CircleGeometry(0.45, 24);
    const batGeo = new THREE.ConeGeometry(0.14, 0.24, 3);
    const coneMat = makeGlowMat('#facc15', isGhost ? 0.06 : 0.14);
    const discMat = makeGlowMat('#fde047', isGhost ? 0.2 : 0.45);
    const batMat = makeStandardGlowMat('#0f172a', '#334155', 0.3, isGhost ? 0.4 : 0.95);
    return { coneGeo, discGeo, batGeo, coneMat, discMat, batMat };
  }, [isGhost]);

  useEffect(() => {
    return () => {
      res.coneGeo.dispose();
      res.discGeo.dispose();
      res.batGeo.dispose();
      res.coneMat.dispose();
      res.discMat.dispose();
      res.batMat.dispose();
    };
  }, [res]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.08);
    tRef.current += dt * (reducedMotion ? 0.2 : 1);
    const t = tRef.current;

    if (coneRef.current) {
      res.coneMat.opacity = (isGhost ? 0.06 : 0.13) + Math.sin(t * 3.5) * 0.03;
    }
    if (flockRef.current) {
      const children = flockRef.current.children;
      for (let i = 0; i < children.length; i++) {
        const ang = t * 2.4 + (i / children.length) * Math.PI * 2;
        const r = 0.72 + (i % 2) * 0.24;
        children[i].position.set(
          Math.cos(ang) * r,
          1.15 + Math.sin(t * 4.5 + i) * 0.38,
          Math.sin(ang) * r
        );
        children[i].rotation.set(Math.PI / 2, -ang, Math.sin(t * 16 + i) * 0.5);
      }
    }
  });

  return (
    <group>
      <mesh
        ref={coneRef}
        position={[0, 1.62, -0.15]}
        geometry={res.coneGeo}
        material={res.coneMat}
      />
      <mesh
        position={[0, 0.04, -0.15]}
        rotation={[-Math.PI / 2, 0, 0]}
        geometry={res.discGeo}
        material={res.discMat}
      />
      <group ref={flockRef}>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <mesh
            key={`bat-flock-${i}`}
            scale={[1.4, 0.5, 1.0]}
            geometry={res.batGeo}
            material={res.batMat}
          />
        ))}
      </group>
    </group>
  );
};

const RaidenMusouSlashVfx: React.FC<SummonComponentProps> = ({
  isGhost,
  reducedMotion,
}) => {
  const chakraRef = useRef<THREE.Group>(null);
  const slashGroupRef = useRef<THREE.Group>(null);
  const arcsRef = useRef<THREE.Group>(null);
  const tRef = useRef(0);

  const res = useMemo(() => {
    const chakraGeo = new THREE.TorusGeometry(0.66, 0.025, 8, 42);
    const nodeGeo = new THREE.OctahedronGeometry(0.065, 0);
    const crescentCoreGeo = createTaperedCrescentGeometry(0.84, 0.028, Math.PI * 0.88, 42, 8);
    const crescentAuraGeo = createTaperedCrescentGeometry(0.84, 0.068, Math.PI * 0.94, 42, 8);
    const forkGeo = createJaggedLightningGeometry(11, 0.92, 0.12, 7, 0.011);

    const violetMat = makeGlowMat('#a855f7', isGhost ? 0.42 : 0.88);
    const auraMat = makeGlowMat('#9333ea', isGhost ? 0.2 : 0.45);
    const whiteMat = makeGlowMat('#faf5ff', isGhost ? 0.45 : 0.96);

    return {
      chakraGeo,
      nodeGeo,
      crescentCoreGeo,
      crescentAuraGeo,
      forkGeo,
      violetMat,
      auraMat,
      whiteMat,
    };
  }, [isGhost]);

  useEffect(() => {
    return () =>
      disposeResources([
        res.chakraGeo,
        res.nodeGeo,
        res.crescentCoreGeo,
        res.crescentAuraGeo,
        res.forkGeo,
        res.violetMat,
        res.auraMat,
        res.whiteMat,
      ]);
  }, [res]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.08);
    tRef.current += dt * (reducedMotion ? 0.2 : 1);
    const t = tRef.current;

    if (chakraRef.current) {
      chakraRef.current.rotation.z = t * 1.4;
    }
    const wave = (t * 0.85) % 1;
    const slashPulse = 0.78 + Math.sin(wave * Math.PI) * 0.34;
    if (slashGroupRef.current) {
      slashGroupRef.current.scale.setScalar(slashPulse);
      slashGroupRef.current.rotation.z = -0.52 + Math.sin(t * 2.2) * 0.14;
    }
    if (arcsRef.current) {
      arcsRef.current.rotation.z = t * 5.2;
      const children = arcsRef.current.children;
      for (let i = 0; i < children.length; i++) {
        children[i].scale.y = 0.75 + Math.abs(Math.sin(t * 14 + i)) * 0.45;
      }
    }
  });

  return (
    <group>
      <group ref={chakraRef} position={[0, 1.28, -0.45]}>
        <mesh geometry={res.chakraGeo} material={res.violetMat} />
        {[0, 1, 2, 3, 4, 5].map((i) => {
          const ang = (i * Math.PI * 2) / 6;
          return (
            <mesh
              key={`raiden-node-${i}`}
              position={[Math.cos(ang) * 0.66, Math.sin(ang) * 0.66, 0]}
              geometry={res.nodeGeo}
              material={res.whiteMat}
            />
          );
        })}
      </group>
      <group
        ref={slashGroupRef}
        position={[0.04, 1.22, 0.36]}
        rotation={[0.28, -0.24, -0.52]}
      >
        <mesh
          rotation={[0, 0, -Math.PI * 0.44]}
          geometry={res.crescentAuraGeo}
          material={res.auraMat}
        />
        <mesh
          rotation={[0, 0, -Math.PI * 0.44]}
          geometry={res.crescentCoreGeo}
          material={res.whiteMat}
        />
        <group ref={arcsRef}>
          {[0, 1, 2].map((i) => (
            <mesh
              key={`raiden-fork-${i}`}
              position={[0.42, (i - 1) * 0.28, 0]}
              rotation={[0, i * 0.6, 0.25 - i * 0.25]}
              geometry={res.forkGeo}
              material={i === 1 ? res.whiteMat : res.violetMat}
            />
          ))}
        </group>
      </group>
    </group>
  );
};

const SaberExcaliburVfx: React.FC<SummonComponentProps> = ({
  isGhost,
  reducedMotion,
  skillAnchors,
}) => {
  const pillarRef = useRef<THREE.Group>(null);
  const windRef = useRef<THREE.Group>(null);
  const embersRef = useRef<THREE.Group>(null);
  const waveGroupRef = useRef<THREE.Group>(null);
  const shockRef = useRef<THREE.Mesh>(null);
  const tRef = useRef(0);

  const res = useMemo(() => {
    // Phase 1: Vertical sword-pillar aura & swirling Avalon ribbons + golden embers
    const pillarCoreGeo = new THREE.CylinderGeometry(0.03, 0.14, 1.45, 18, 1, true);
    pillarCoreGeo.translate(0, 0.725, 0);
    const pillarOuterGeo = new THREE.CylinderGeometry(0.08, 0.28, 1.55, 20, 1, true);
    pillarOuterGeo.translate(0, 0.775, 0);
    const windGeo = createTaperedCrescentGeometry(0.66, 0.022, Math.PI * 1.15, 32, 6);
    const emberGeo = new THREE.OctahedronGeometry(0.036, 0);

    // Phase 2: Tapered EX-CALIBUR energy wave (1.55m soft tapered tip) & crescent slash + shockwave
    const waveCoreGeo = createTaperedBeamGeometry(1.55, 0.11, 0.012, 20);
    const waveOuterGeo = createTaperedBeamGeometry(1.55, 0.24, 0.024, 24);
    const waveCrescentGeo = createTaperedCrescentGeometry(0.56, 0.048, Math.PI * 0.95, 36, 8);
    const shockGeo = new THREE.TorusGeometry(0.68, 0.026, 8, 42);

    const whiteGoldMat = makeGlowMat('#fefce8', isGhost ? 0.45 : 0.96);
    const goldConeMat = makeGlowMat('#fbbf24', isGhost ? 0.18 : 0.44);
    const windMat = makeGlowMat('#fde047', isGhost ? 0.36 : 0.86);
    const emberMat = makeGlowMat('#fef08a', isGhost ? 0.42 : 0.94);
    const shockMat = makeGlowMat('#facc15', isGhost ? 0.32 : 0.82);

    return {
      pillarCoreGeo,
      pillarOuterGeo,
      windGeo,
      emberGeo,
      waveCoreGeo,
      waveOuterGeo,
      waveCrescentGeo,
      shockGeo,
      whiteGoldMat,
      goldConeMat,
      windMat,
      emberMat,
      shockMat,
    };
  }, [isGhost]);

  useEffect(() => {
    return () =>
      disposeResources([
        res.pillarCoreGeo,
        res.pillarOuterGeo,
        res.windGeo,
        res.emberGeo,
        res.waveCoreGeo,
        res.waveOuterGeo,
        res.waveCrescentGeo,
        res.shockGeo,
        res.whiteGoldMat,
        res.goldConeMat,
        res.windMat,
        res.emberMat,
        res.shockMat,
      ]);
  }, [res]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.08);
    tRef.current += dt * (reducedMotion ? 0.2 : 1);
    const t = tRef.current;
    // Synced to 3.8s AN_Emote_Excalibur cycle (114 frames @ 30fps)
    const cycle = (t % 3.8) / 3.8;

    // Phase 1 (0.04..0.58): Charge pillar & Avalon wind ribbons
    const chargeIn = cycle < 0.08 ? cycle / 0.08 : 1;
    const chargeOut = cycle > 0.54 ? Math.max(0, 1 - (cycle - 0.54) / 0.12) : 1;
    const chargeAmt = chargeIn * chargeOut;
    if (pillarRef.current) {
      pillarRef.current.visible = chargeAmt > 0.02;
      getBoneLocalPos(skillAnchors?.rightHand, skillAnchors?.rootRef, _tmpAnchorA, 0, 1.48, 0.1);
      pillarRef.current.position.set(_tmpAnchorA.x, _tmpAnchorA.y, _tmpAnchorA.z);
      const shimmer = 0.85 + Math.sin(t * 22) * 0.15;
      pillarRef.current.scale.set(
        (0.55 + 0.55 * chargeAmt) * shimmer,
        0.45 + 0.65 * chargeAmt,
        (0.55 + 0.55 * chargeAmt) * shimmer
      );
      pillarRef.current.rotation.y = t * 3.2;
    }
    if (windRef.current) {
      windRef.current.rotation.y = t * (2.6 + 2.2 * chargeAmt);
    }
    if (embersRef.current) {
      const children = embersRef.current.children;
      for (let i = 0; i < children.length; i++) {
        const phase = (t * 0.68 + i / children.length) % 1;
        const ang = t * 2.2 + (i / children.length) * Math.PI * 2;
        const r = 0.42 + Math.sin(phase * Math.PI) * 0.36;
        children[i].position.set(
          Math.cos(ang) * r,
          0.25 + phase * 2.25,
          Math.sin(ang) * r
        );
        children[i].scale.setScalar(Math.sin(phase * Math.PI) * 1.1);
      }
    }

    // Phase 2 (0.56..1.00): Explosive EX-CALIBUR wave + ground shockwave
    const relExt = cycle < 0.56 ? 0 : Math.min(1, (cycle - 0.56) / 0.14);
    const relFade = cycle > 0.86 ? Math.max(0, 1 - (cycle - 0.86) / 0.14) : 1;
    const relAmt = relExt * relFade;
    if (waveGroupRef.current) {
      waveGroupRef.current.visible = relAmt > 0.02;
      getBoneLocalPos(skillAnchors?.rightHand, skillAnchors?.rootRef, _tmpAnchorA, 0, 1.18, 0.38);
      waveGroupRef.current.position.set(_tmpAnchorA.x, _tmpAnchorA.y, _tmpAnchorA.z + 0.14);
      waveGroupRef.current.scale.set(
        0.72 + 0.38 * relAmt,
        0.72 + 0.38 * relAmt,
        Math.max(0.06, relExt)
      );
    }
    res.whiteGoldMat.opacity = Math.max(chargeAmt * 0.72, relAmt) * (isGhost ? 0.45 : 0.95);
    res.goldConeMat.opacity = Math.max(chargeAmt * 0.35, relAmt) * (isGhost ? 0.18 : 0.44);

    if (shockRef.current) {
      const shockU = cycle >= 0.56 ? Math.min(1, (cycle - 0.56) / 0.4) : 0;
      shockRef.current.visible = shockU > 0.01 && shockU < 0.99;
      shockRef.current.scale.setScalar(0.45 + shockU * 1.38);
      res.shockMat.opacity = (1 - shockU) * (isGhost ? 0.32 : 0.82);
    }
  });

  return (
    <group>
      {/* Phase 1: Vertical golden sword-pillar aura rising from raised hands */}
      <group ref={pillarRef} position={[0, 1.56, 0.1]}>
        <mesh geometry={res.pillarCoreGeo} material={res.whiteGoldMat} />
        <mesh geometry={res.pillarOuterGeo} material={res.goldConeMat} />
      </group>

      {/* Swirling Avalon wind ribbons & rising golden embers */}
      <group ref={windRef} position={[0, 0.92, 0]}>
        {[0, 1, 2].map((i) => (
          <mesh
            key={`avalon-wind-${i}`}
            position={[0, (i - 1) * 0.42, 0]}
            rotation={[Math.PI / 2 + 0.18, 0, i * 2.1]}
            geometry={res.windGeo}
            material={res.windMat}
          />
        ))}
      </group>
      <group ref={embersRef}>
        {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => (
          <mesh
            key={`ex-ember-${i}`}
            geometry={res.emberGeo}
            material={res.emberMat}
          />
        ))}
      </group>

      {/* Phase 2: Tapered EX-CALIBUR wave & crescent slash aimed cleanly forward */}
      <group
        ref={waveGroupRef}
        position={[0, 1.18, 0.38]}
        rotation={[-0.06, 0.0, 0]}
      >
        <mesh geometry={res.waveCoreGeo} material={res.whiteGoldMat} />
        <mesh geometry={res.waveOuterGeo} material={res.goldConeMat} />
        <mesh
          position={[0, 0, 0.65]}
          rotation={[0, Math.PI * 0.5, -Math.PI * 0.48]}
          geometry={res.waveCrescentGeo}
          material={res.windMat}
        />
      </group>

      {/* Expanding ground shockwave on cleave impact */}
      <mesh
        ref={shockRef}
        position={[0, 0.05, 0.24]}
        rotation={[Math.PI / 2, 0, 0]}
        geometry={res.shockGeo}
        material={res.shockMat}
      />
    </group>
  );
};

const MakimaBangVfx: React.FC<SummonComponentProps> = ({
  isGhost,
  reducedMotion,
  skillAnchors,
}) => {
  const originRef = useRef<THREE.Group>(null);
  const chainsRef = useRef<THREE.Group>(null);
  const ripplesRef = useRef<THREE.Group>(null);
  const muzzleRef = useRef<THREE.Mesh>(null);
  const tRef = useRef(0);

  const res = useMemo(() => {
    const chainGeo = new THREE.TorusGeometry(0.088, 0.017, 6, 14);
    const waveGeo = new THREE.RingGeometry(0.16, 0.23, 32);
    const muzzleGeo = new THREE.OctahedronGeometry(0.065, 0);
    const redMat = makeGlowMat('#dc2626', isGhost ? 0.4 : 0.9);
    const shockMats = [
      makeGlowMat('#f87171', isGhost ? 0.35 : 0.9),
      makeGlowMat('#ef4444', isGhost ? 0.35 : 0.85),
      makeGlowMat('#fecaca', isGhost ? 0.35 : 0.92),
    ];
    return { chainGeo, waveGeo, muzzleGeo, redMat, shockMats };
  }, [isGhost]);

  useEffect(() => {
    return () =>
      disposeResources([
        res.chainGeo,
        res.waveGeo,
        res.muzzleGeo,
        res.redMat,
        ...res.shockMats,
      ]);
  }, [res]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.08);
    tRef.current += dt * (reducedMotion ? 0.2 : 1);
    const t = tRef.current;

    if (originRef.current) {
      getBoneLocalPos(skillAnchors?.rightHand, skillAnchors?.rootRef, _tmpAnchorA, -0.18, 1.22, 0.44);
      originRef.current.position.set(_tmpAnchorA.x, _tmpAnchorA.y + 0.02, _tmpAnchorA.z + 0.12);
    }
    if (chainsRef.current) {
      chainsRef.current.rotation.y = t * 0.72;
    }
    if (ripplesRef.current) {
      const children = ripplesRef.current.children;
      for (let i = 0; i < children.length; i++) {
        const w = (t * 0.95 + i / children.length) % 1;
        children[i].scale.setScalar(0.35 + w * 1.55);
        children[i].position.z = w * 0.34;
        res.shockMats[i].opacity = (1 - w) * (isGhost ? 0.35 : 0.88);
      }
    }
    if (muzzleRef.current) {
      const bang = (t * 0.95) % 1;
      const spike = bang < 0.25 ? 1 - bang / 0.25 : 0;
      muzzleRef.current.scale.setScalar(0.35 + spike * 1.15);
      muzzleRef.current.rotation.z = t * 4.5;
    }
  });

  return (
    <group>
      {/* Dark-crimson Control Chains orbiting cleanly behind Makima */}
      <group ref={chainsRef} position={[0, 1.05, -0.24]}>
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
          const ang = (i * Math.PI * 2) / 8;
          return (
            <mesh
              key={`makima-chain-${i}`}
              position={[
                Math.cos(ang) * 0.72,
                Math.sin(i * 1.3) * 0.24,
                -Math.abs(Math.sin(ang)) * 0.36 - 0.12,
              ]}
              rotation={[i, ang, 0]}
              geometry={res.chainGeo}
              material={res.redMat}
            />
          );
        })}
      </group>
      {/* Sharp aimed finger-gun concentric crimson shockwave ripples anchored to live right hand */}
      <group ref={originRef} position={[-0.18, 1.22, 0.44]} rotation={[0, 0, 0]}>
        <mesh
          ref={muzzleRef}
          geometry={res.muzzleGeo}
          material={res.shockMats[2]}
        />
        <group ref={ripplesRef}>
          {[0, 1, 2].map((i) => (
            <mesh
              key={`makima-wave-${i}`}
              geometry={res.waveGeo}
              material={res.shockMats[i]}
            />
          ))}
        </group>
      </group>
    </group>
  );
};

const FrierenZoltraakVfx: React.FC<SummonComponentProps> = ({
  isGhost,
  reducedMotion,
  skillAnchors,
}) => {
  const circlesRef = useRef<THREE.Group>(null);
  const beamsRef = useRef<Array<THREE.Group | null>>([]);
  const tRef = useRef(0);

  const res = useMemo(() => {
    const outerHexGeo = new THREE.RingGeometry(0.24, 0.3, 6);
    const innerHexGeo = new THREE.RingGeometry(0.14, 0.18, 6);
    const muzzleRingGeo = new THREE.TorusGeometry(0.28, 0.014, 6, 6);
    const coreBeamGeo = createTaperedBeamGeometry(1.25, 0.03, 0.004, 14);
    const outerBeamGeo = createTaperedBeamGeometry(1.25, 0.068, 0.011, 16);

    const cyanMat = makeGlowMat('#67e8f9', isGhost ? 0.42 : 0.92);
    const outerConeMat = makeGlowMat('#22d3ee', isGhost ? 0.2 : 0.44);
    const whiteMat = makeGlowMat('#ecfeff', isGhost ? 0.45 : 0.96);

    return {
      outerHexGeo,
      innerHexGeo,
      muzzleRingGeo,
      coreBeamGeo,
      outerBeamGeo,
      cyanMat,
      outerConeMat,
      whiteMat,
    };
  }, [isGhost]);

  useEffect(() => {
    return () =>
      disposeResources([
        res.outerHexGeo,
        res.innerHexGeo,
        res.muzzleRingGeo,
        res.coreBeamGeo,
        res.outerBeamGeo,
        res.cyanMat,
        res.outerConeMat,
        res.whiteMat,
      ]);
  }, [res]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.08);
    tRef.current += dt * (reducedMotion ? 0.2 : 1);
    const t = tRef.current;

    if (circlesRef.current) {
      const children = circlesRef.current.children;
      for (let i = 0; i < children.length; i++) {
        const ringGroup = children[i].children[0];
        if (ringGroup) {
          ringGroup.rotation.z = t * (i % 2 === 0 ? 1.5 : -1.9);
        }
      }
    }
    for (let i = 0; i < beamsRef.current.length; i++) {
      const b = beamsRef.current[i];
      if (!b) continue;
      const pulse = 0.68 + 0.38 * Math.abs(Math.sin(t * 3.4 + i * 1.1));
      b.scale.set(pulse, pulse, 0.86 + 0.14 * Math.sin(t * 3.4 + i * 1.1));
    }
  });

  const hScale = (skillAnchors?.targetHeight ?? 1.66) / 1.88;
  const emitters: ReadonlyArray<{
    pos: [number, number, number];
    rot: [number, number, number];
  }> = [
    { pos: [-0.52, 1.32 * hScale, 0.28], rot: [-0.14, -0.22, 0] },
    { pos: [0.52, 1.38 * hScale, 0.28], rot: [-0.14, 0.22, 0] },
    { pos: [0, 1.72 * hScale, 0.18], rot: [-0.12, 0, 0] },
  ];

  return (
    <group ref={circlesRef}>
      {emitters.map((em, i) => (
        <group key={`zol-hex-${i}`} position={em.pos} rotation={em.rot}>
          <group>
            <mesh geometry={res.outerHexGeo} material={res.cyanMat} />
            <mesh
              rotation={[0, 0, Math.PI / 6]}
              geometry={res.innerHexGeo}
              material={res.whiteMat}
            />
            <mesh geometry={res.muzzleRingGeo} material={res.cyanMat} />
          </group>
          <group
            ref={(el) => {
              beamsRef.current[i] = el;
            }}
          >
            <mesh geometry={res.outerBeamGeo} material={res.outerConeMat} />
            <mesh geometry={res.coreBeamGeo} material={res.whiteMat} />
          </group>
        </group>
      ))}
    </group>
  );
};

const AsunaStarburstVfx: React.FC<SummonComponentProps> = ({
  isGhost,
  reducedMotion,
}) => {
  const arcsRef = useRef<THREE.Group>(null);
  const tRef = useRef(0);

  const res = useMemo(() => {
    const streakGeo = new THREE.BoxGeometry(1.35, 0.032, 0.032);
    const roseMat = makeGlowMat('#fb7185', isGhost ? 0.42 : 0.92);
    const whiteMat = makeGlowMat('#fff1f2', isGhost ? 0.42 : 0.96);
    return { streakGeo, roseMat, whiteMat };
  }, [isGhost]);

  useEffect(() => {
    return () => {
      res.streakGeo.dispose();
      res.roseMat.dispose();
      res.whiteMat.dispose();
    };
  }, [res]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.08);
    tRef.current += dt * (reducedMotion ? 0.2 : 1);
    const t = tRef.current;

    if (arcsRef.current) {
      arcsRef.current.rotation.y = t * 4.2;
      const children = arcsRef.current.children;
      for (let i = 0; i < children.length; i++) {
        children[i].scale.x = 0.6 + Math.abs(Math.sin(t * 8 + i)) * 0.7;
      }
    }
  });

  return (
    <group ref={arcsRef} position={[0, 1.12, 0.25]}>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <mesh
          key={`asuna-streak-${i}`}
          rotation={[i * 0.55, i * 0.9, i * 0.7]}
          geometry={res.streakGeo}
          material={i % 2 === 0 ? res.roseMat : res.whiteMat}
        />
      ))}
    </group>
  );
};

const HuTaoSpiritVfx: React.FC<SummonComponentProps> = ({
  isGhost,
  reducedMotion,
}) => {
  const butterfliesRef = useRef<THREE.Group>(null);
  const tRef = useRef(0);

  const res = useMemo(() => {
    const wingGeo = new THREE.PlaneGeometry(0.14, 0.1);
    const flameMat = makeGlowMat('#fb923c', isGhost ? 0.42 : 0.92);
    const crimsonMat = makeGlowMat('#ef4444', isGhost ? 0.42 : 0.9);
    return { wingGeo, flameMat, crimsonMat };
  }, [isGhost]);

  useEffect(() => {
    return () => {
      res.wingGeo.dispose();
      res.flameMat.dispose();
      res.crimsonMat.dispose();
    };
  }, [res]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.08);
    tRef.current += dt * (reducedMotion ? 0.2 : 1);
    const t = tRef.current;
    if (butterfliesRef.current) {
      const children = butterfliesRef.current.children;
      for (let i = 0; i < children.length; i++) {
        const ang = t * 1.9 + (i / children.length) * Math.PI * 2;
        const r = 0.72 + Math.sin(t * 2.5 + i) * 0.14;
        children[i].position.set(
          Math.cos(ang) * r,
          0.65 + (i % 3) * 0.35 + Math.sin(t * 3.8 + i) * 0.16,
          Math.sin(ang) * r
        );
        children[i].rotation.y = -ang;
        const flap = 0.45 + Math.abs(Math.sin(t * 14 + i)) * 0.85;
        children[i].scale.set(flap, 1, 1);
      }
    }
  });

  return (
    <group ref={butterfliesRef}>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <mesh
          key={`hutao-bf-${i}`}
          geometry={res.wingGeo}
          material={i % 2 === 0 ? res.flameMat : res.crimsonMat}
        />
      ))}
    </group>
  );
};

const MikuEqualizerVfx: React.FC<SummonComponentProps> = ({
  isGhost,
  reducedMotion,
}) => {
  const barsRef = useRef<THREE.Group>(null);
  const tRef = useRef(0);

  const res = useMemo(() => {
    const barGeo = new THREE.BoxGeometry(0.065, 0.55, 0.04);
    const cyanMat = makeGlowMat('#22d3ee', isGhost ? 0.4 : 0.88);
    const pinkMat = makeGlowMat('#f472b6', isGhost ? 0.4 : 0.88);
    return { barGeo, cyanMat, pinkMat };
  }, [isGhost]);

  useEffect(() => {
    return () => {
      res.barGeo.dispose();
      res.cyanMat.dispose();
      res.pinkMat.dispose();
    };
  }, [res]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.08);
    tRef.current += dt * (reducedMotion ? 0.2 : 1);
    const t = tRef.current;
    if (barsRef.current) {
      barsRef.current.rotation.y = t * 0.65;
      const children = barsRef.current.children;
      for (let i = 0; i < children.length; i++) {
        const beat = 0.3 + Math.abs(Math.sin(t * 8.4 + i * 0.65)) * 1.15;
        children[i].scale.y = beat;
        children[i].position.y = 0.1 + beat * 0.22;
      }
    }
  });

  return (
    <group ref={barsRef}>
      {Array.from({ length: 16 }, (_, i) => {
        const ang = (i / 16) * Math.PI * 2;
        return (
          <mesh
            key={`miku-eq-${i}`}
            position={[Math.cos(ang) * 0.98, 0.35, Math.sin(ang) * 0.98]}
            rotation={[0, -ang + Math.PI / 2, 0]}
            geometry={res.barGeo}
            material={i % 2 === 0 ? res.cyanMat : res.pinkMat}
          />
        );
      })}
    </group>
  );
};

interface OrbitingRibbonVfxProps extends SummonComponentProps {
  primaryColor: string;
  secondaryColor: string;
  orbitSpeed?: number;
  count?: number;
  shape?: 'diamond' | 'ring' | 'petal';
}

const OrbitingSignatureVfx: React.FC<OrbitingRibbonVfxProps> = ({
  isGhost,
  reducedMotion,
  primaryColor,
  secondaryColor,
  orbitSpeed = 1.9,
  count = 8,
  shape = 'diamond',
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const tRef = useRef(0);

  const res = useMemo(() => {
    const itemGeo =
      shape === 'petal'
        ? new THREE.PlaneGeometry(0.11, 0.15)
        : shape === 'ring'
          ? new THREE.TorusGeometry(0.085, 0.02, 6, 16)
          : new THREE.OctahedronGeometry(0.085, 0);
    const ringGeo = new THREE.TorusGeometry(0.86, 0.022, 8, 40);
    const primaryMat = makeGlowMat(primaryColor, isGhost ? 0.4 : 0.9);
    const secondaryMat = makeGlowMat(secondaryColor, isGhost ? 0.36 : 0.85);
    return { itemGeo, ringGeo, primaryMat, secondaryMat };
  }, [isGhost, primaryColor, secondaryColor, shape]);

  useEffect(() => {
    return () => {
      res.itemGeo.dispose();
      res.ringGeo.dispose();
      res.primaryMat.dispose();
      res.secondaryMat.dispose();
    };
  }, [res]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.08);
    tRef.current += dt * (reducedMotion ? 0.2 : 1);
    const t = tRef.current;

    if (groupRef.current) {
      const children = groupRef.current.children;
      for (let i = 0; i < children.length; i++) {
        const ang = t * orbitSpeed + (i / children.length) * Math.PI * 2;
        const r = 0.74 + Math.sin(t * 2.4 + i) * 0.14;
        children[i].position.set(
          Math.cos(ang) * r,
          0.48 + (i % 3) * 0.32 + Math.sin(t * 3.1 + i) * 0.15,
          Math.sin(ang) * r
        );
        children[i].rotation.set(t * 2.2 + i, t * 1.6, i);
      }
    }
    if (ringRef.current) {
      ringRef.current.rotation.z = t * orbitSpeed * 0.8;
      ringRef.current.scale.setScalar(0.92 + Math.sin(t * 4) * 0.08);
    }
  });

  return (
    <group>
      <mesh
        ref={ringRef}
        position={[0, 0.06, 0]}
        rotation={[Math.PI / 2, 0, 0]}
        geometry={res.ringGeo}
        material={res.secondaryMat}
      />
      <group ref={groupRef}>
        {Array.from({ length: count }, (_, i) => (
          <mesh
            key={`sig-orb-${i}`}
            geometry={res.itemGeo}
            material={i % 2 === 0 ? res.primaryMat : res.secondaryMat}
          />
        ))}
      </group>
    </group>
  );
};

const SiestaDetectiveMusketVfx: React.FC<{
  isGhost: boolean;
  reducedMotion: boolean;
  skillAnchors?: SkillBoneAnchors;
}> = ({ isGhost, reducedMotion, skillAnchors }) => {
  const anchorGroupRef = useRef<THREE.Group>(null);
  const reticleRef = useRef<THREE.Group>(null);
  const beamRef = useRef<THREE.Mesh>(null);
  const flashRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    if (typeof document !== 'undefined' && document.hidden) return;
    const t = clock.getElapsedTime();
    const speed = reducedMotion ? 0.35 : 1;

    if (anchorGroupRef.current) {
      const pos = getBoneLocalPos(
        skillAnchors?.rightHand,
        skillAnchors?.rootRef,
        _tmpAnchorA,
        -0.18,
        1.18,
        0.52
      );
      anchorGroupRef.current.position.set(pos.x, pos.y, pos.z + 0.14);
    }

    if (reticleRef.current) {
      reticleRef.current.rotation.z = t * 2.4 * speed;
      const pulse = 1.0 + Math.sin(t * 6.0 * speed) * 0.08;
      reticleRef.current.scale.setScalar(pulse);
    }

    const cycle = (t * 1.45 * speed) % 1;
    const fireIntensity = cycle < 0.22 ? Math.sin((cycle / 0.22) * Math.PI) : 0.16;

    if (beamRef.current) {
      beamRef.current.scale.set(
        0.55 + fireIntensity * 1.35,
        1.0,
        0.55 + fireIntensity * 1.35
      );
      const mat = beamRef.current.material as THREE.MeshBasicMaterial;
      mat.opacity = (isGhost ? 0.3 : 0.72) * (0.35 + fireIntensity * 0.65);
    }

    if (flashRef.current) {
      flashRef.current.scale.setScalar(0.6 + fireIntensity * 1.1);
      const mat = flashRef.current.material as THREE.MeshBasicMaterial;
      mat.opacity = (isGhost ? 0.25 : 0.85) * fireIntensity;
    }
  });

  return (
    <group>
      <group ref={anchorGroupRef} position={[-0.18, 1.18, 0.66]}>
        {/* Sapphire Detective Crosshair Reticle */}
        <group ref={reticleRef}>
          <mesh>
            <ringGeometry args={[0.24, 0.29, 32]} />
            <meshBasicMaterial
              color="#38bdf8"
              transparent
              opacity={isGhost ? 0.35 : 0.88}
              side={THREE.DoubleSide}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
            />
          </mesh>
          <mesh>
            <ringGeometry args={[0.12, 0.15, 24]} />
            <meshBasicMaterial
              color="#e2e8f0"
              transparent
              opacity={isGhost ? 0.3 : 0.85}
              side={THREE.DoubleSide}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
            />
          </mesh>
          <mesh>
            <boxGeometry args={[0.64, 0.018, 0.01]} />
            <meshBasicMaterial
              color="#7dd3fc"
              transparent
              opacity={isGhost ? 0.3 : 0.82}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
            />
          </mesh>
          <mesh>
            <boxGeometry args={[0.018, 0.64, 0.01]} />
            <meshBasicMaterial
              color="#7dd3fc"
              transparent
              opacity={isGhost ? 0.3 : 0.82}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
            />
          </mesh>
        </group>

        {/* Muzzle Star Flash */}
        <mesh ref={flashRef}>
          <octahedronGeometry args={[0.13, 0]} />
          <meshBasicMaterial
            color="#f8fafc"
            transparent
            opacity={0.75}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>

        {/* Silver-Sapphire Musket Truth Beam shooting forward (+Z) */}
        <mesh ref={beamRef} position={[0, 0, 1.25]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.028, 0.052, 2.4, 16, 1, true]} />
          <meshBasicMaterial
            color="#38bdf8"
            transparent
            opacity={0.68}
            side={THREE.DoubleSide}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
      </group>

      {/* Orbiting Sapphire & Silver Deduction Shards */}
      <OrbitingSignatureVfx
        isGhost={isGhost}
        reducedMotion={reducedMotion}
        primaryColor="#38bdf8"
        secondaryColor="#e2e8f0"
        orbitSpeed={1.9}
        count={6}
        shape="diamond"
      />
    </group>
  );
};

// ---------------------------------------------------------------------------
// Main SignatureSummons3D Export
// ---------------------------------------------------------------------------

const SignatureSummons3DInner: React.FC<SignatureSummons3DProps> = ({
  auraEmote = 'none',
  isGhost = false,
  reducedMotion = false,
  skillAnchors,
}) => {
  const emote = (auraEmote ?? 'none') as SignatureEmoteKey;

  if (!emote || emote === 'none') {
    return null;
  }

  switch (emote) {
    // 6 Blender-sculpted GLB Signature Summons (lazy-loaded only on match)
    case 'jotaro_star_platinum':
      return (
        <StarPlatinumSummon isGhost={isGhost} reducedMotion={reducedMotion} />
      );
    case 'sjw_arise_shadow':
      return (
        <ShadowIgrisSummon isGhost={isGhost} reducedMotion={reducedMotion} />
      );
    case 'uchiha_susanoo':
      return <SusanooSummon isGhost={isGhost} reducedMotion={reducedMotion} />;
    case 'kurumi_zafkiel_time':
      return (
        <ZafkielClockSummon isGhost={isGhost} reducedMotion={reducedMotion} />
      );
    case 'aizen_kurohitsugi':
      return (
        <KurohitsugiSummon isGhost={isGhost} reducedMotion={reducedMotion} />
      );
    case 'megumin_explosion':
      return (
        <MeguminExplosionSummon
          isGhost={isGhost}
          reducedMotion={reducedMotion}
        />
      );

    // 17 Procedural 3D Signature Emote VFX
    case 'gojo_infinite_void':
      return (
        <GojoInfiniteVoidVfx
          isGhost={isGhost}
          reducedMotion={reducedMotion}
          skillAnchors={skillAnchors}
        />
      );
    case 'piccolo_special_beam':
      return (
        <PiccoloSpecialBeamVfx
          isGhost={isGhost}
          reducedMotion={reducedMotion}
          skillAnchors={skillAnchors}
        />
      );
    case 'gohan_beast_cannon':
      return (
        <GohanBeastCannonVfx
          isGhost={isGhost}
          reducedMotion={reducedMotion}
          skillAnchors={skillAnchors}
        />
      );
    case 'batman_dark_knight':
      return (
        <BatmanDarkKnightVfx isGhost={isGhost} reducedMotion={reducedMotion} />
      );
    case 'raiden_musou_slash':
      return (
        <RaidenMusouSlashVfx isGhost={isGhost} reducedMotion={reducedMotion} />
      );
    case 'saber_excalibur_oath':
      return (
        <SaberExcaliburVfx
          isGhost={isGhost}
          reducedMotion={reducedMotion}
          skillAnchors={skillAnchors}
        />
      );
    case 'makima_bang':
      return (
        <MakimaBangVfx
          isGhost={isGhost}
          reducedMotion={reducedMotion}
          skillAnchors={skillAnchors}
        />
      );
    case 'frieren_zoltraak':
      return (
        <FrierenZoltraakVfx
          isGhost={isGhost}
          reducedMotion={reducedMotion}
          skillAnchors={skillAnchors}
        />
      );
    case 'asuna_starburst_flash':
      return (
        <AsunaStarburstVfx isGhost={isGhost} reducedMotion={reducedMotion} />
      );
    case 'hu_tao_spirit_march':
      return (
        <HuTaoSpiritVfx isGhost={isGhost} reducedMotion={reducedMotion} />
      );
    case 'miku_leek_idol':
      return (
        <MikuEqualizerVfx isGhost={isGhost} reducedMotion={reducedMotion} />
      );
    case 'yor_thorn_dance':
      return (
        <OrbitingSignatureVfx
          isGhost={isGhost}
          reducedMotion={reducedMotion}
          primaryColor="#e11d48"
          secondaryColor="#fbbf24"
          orbitSpeed={2.3}
          count={10}
          shape="petal"
        />
      );
    case 'zero_two_darling_dance':
      return (
        <OrbitingSignatureVfx
          isGhost={isGhost}
          reducedMotion={reducedMotion}
          primaryColor="#f43f5e"
          secondaryColor="#38bdf8"
          orbitSpeed={1.8}
          count={8}
          shape="diamond"
        />
      );
    case 'rem_oni_flail':
      return (
        <OrbitingSignatureVfx
          isGhost={isGhost}
          reducedMotion={reducedMotion}
          primaryColor="#60a5fa"
          secondaryColor="#e0f2fe"
          orbitSpeed={2.5}
          count={8}
          shape="ring"
        />
      );
    case 'nezuko_bakketsu_bloom':
      return (
        <OrbitingSignatureVfx
          isGhost={isGhost}
          reducedMotion={reducedMotion}
          primaryColor="#fb7185"
          secondaryColor="#dc2626"
          orbitSpeed={2.1}
          count={10}
          shape="petal"
        />
      );
    case 'rimuru_predator_bounce':
      return (
        <OrbitingSignatureVfx
          isGhost={isGhost}
          reducedMotion={reducedMotion}
          primaryColor="#38bdf8"
          secondaryColor="#7c3aed"
          orbitSpeed={1.9}
          count={8}
          shape="ring"
        />
      );
    case 'astolfo_bunny_hop':
      return (
        <OrbitingSignatureVfx
          isGhost={isGhost}
          reducedMotion={reducedMotion}
          primaryColor="#f472b6"
          secondaryColor="#fde047"
          orbitSpeed={2.4}
          count={8}
          shape="diamond"
        />
      );
    case 'siesta_detective_musket':
      return (
        <SiestaDetectiveMusketVfx
          isGhost={isGhost}
          reducedMotion={reducedMotion}
          skillAnchors={skillAnchors}
        />
      );
    default:
      return null;
  }
};

export const SignatureSummons3D = React.memo(SignatureSummons3DInner);
export default SignatureSummons3D;
