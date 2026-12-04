import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import type { Role, WolfStyleId } from '../../types/game';
import {
  applyWolfMaterialTint,
  cloneNormalizedGlb,
  findAnimationClip,
  getWolfScaleMultiplier,
  resolveWolfModelPath,
} from './glbModels';
import { useSceneAssets } from './sceneAssets';

export interface WerewolfModel3DProps {
  wolfStyle?: WolfStyleId;
  roleOverride?: Role | null;
  isGhost?: boolean;
  isSelected?: boolean;
  isHovered?: boolean;
  isSpeaking?: boolean;
  isBloodMoon?: boolean;
  reducedMotion?: boolean;
  seatPhase?: number;
  scale?: number;
  position?: [number, number, number];
}

interface WolfActions {
  idle: THREE.AnimationAction | null;
  idle2: THREE.AnimationAction | null;
  headLow: THREE.AnimationAction | null;
  attack: THREE.AnimationAction | null;
}

function getWolfAuraColor(
  roleOverride: Role | null | undefined,
  isBloodMoon: boolean
): string | null {
  if (roleOverride === 'ALPHA_WOLF') return '#dc2626';
  if (roleOverride === 'WHITE_WOLF') return '#38bdf8';
  if (roleOverride === 'WOLF_SEER') return '#d946ef';
  if (roleOverride === 'SHADOW_WOLF') return '#7f1d1d';
  if (isBloodMoon) return '#ef4444';
  return null;
}

const WerewolfModel3DInner: React.FC<WerewolfModel3DProps> = ({
  wolfStyle = 'timber',
  roleOverride = null,
  isGhost = false,
  isSelected = false,
  isHovered = false,
  isSpeaking = false,
  isBloodMoon = false,
  reducedMotion = false,
  seatPhase = 0,
  scale = 1,
  position = [0, 0, 0],
}) => {
  const assets = useSceneAssets();
  const modelPath = resolveWolfModelPath(wolfStyle, roleOverride);
  const gltf = useGLTF(modelPath);

  const normalized = useMemo(
    () => cloneNormalizedGlb(modelPath, gltf.scene, 1.35),
    [modelPath, gltf.scene]
  );

  const scaleMultiplier = useMemo(
    () => getWolfScaleMultiplier(wolfStyle, roleOverride),
    [wolfStyle, roleOverride]
  );

  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const actionsRef = useRef<WolfActions>({
    idle: null,
    idle2: null,
    headLow: null,
    attack: null,
  });
  const activeActionRef = useRef<THREE.AnimationAction | null>(null);
  const nextIdleToggleRef = useRef<number>(5.5 + (Math.abs(seatPhase) % 4.5));
  const usingIdle2Ref = useRef<boolean>(false);

  const auraRingRef = useRef<THREE.Mesh>(null);
  const auraMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const wolfGroupRef = useRef<THREE.Group>(null);

  // Apply role/style fur & eye glow material tinting cleanly
  useLayoutEffect(() => {
    const result = applyWolfMaterialTint(normalized.scene, {
      wolfStyle,
      roleOverride,
      isGhost,
      ghostMaterial: assets?.materials.ghost,
    });
    return () => {
      result.dispose();
    };
  }, [normalized.scene, wolfStyle, roleOverride, isGhost, assets?.materials.ghost]);

  // Setup AnimationMixer & pre-bind clips
  useEffect(() => {
    const mixer = new THREE.AnimationMixer(normalized.scene);
    mixerRef.current = mixer;

    const clips = gltf.animations ?? [];
    const idleClip = findAnimationClip(clips, [
      'AnimalArmature|Idle',
      'Idle',
    ]);
    const idle2Clip = findAnimationClip(clips, [
      'AnimalArmature|Idle_2',
      'Idle_2',
    ]);
    const headLowClip = findAnimationClip(clips, [
      'AnimalArmature|Idle_2_HeadLow',
      'Idle_2_HeadLow',
      'HeadLow',
    ]);
    const attackClip = findAnimationClip(clips, [
      'AnimalArmature|Attack',
      'Attack',
    ]);

    const idle = idleClip ? mixer.clipAction(idleClip) : null;
    const idle2 = idle2Clip ? mixer.clipAction(idle2Clip) : null;
    const headLow = headLowClip ? mixer.clipAction(headLowClip) : null;
    const attack = attackClip ? mixer.clipAction(attackClip) : null;

    actionsRef.current = { idle, idle2, headLow, attack };
    usingIdle2Ref.current = false;

    if (idle) {
      idle.reset();
      idle.time = (Math.abs(seatPhase) * 0.73) % Math.max(idleClip!.duration, 0.5);
      idle.play();
      activeActionRef.current = idle;
    } else if (headLow) {
      headLow.reset().play();
      activeActionRef.current = headLow;
    }

    return () => {
      mixer.stopAllAction();
      mixer.uncacheRoot(normalized.scene);
      mixerRef.current = null;
      actionsRef.current = { idle: null, idle2: null, headLow: null, attack: null };
      activeActionRef.current = null;
    };
  }, [normalized.scene, gltf.animations, seatPhase]);

  // Transition clip smoothly based on selection/hover/blood-moon/ghost state
  useEffect(() => {
    const actions = actionsRef.current;
    const current = activeActionRef.current;
    let target: THREE.AnimationAction | null = actions.idle;

    if (isGhost) {
      target = actions.idle ?? actions.idle2;
    } else if (isSelected && isBloodMoon && actions.attack) {
      target = actions.attack;
    } else if ((isSelected || isHovered || isBloodMoon) && (actions.headLow || actions.attack)) {
      target = actions.headLow ?? actions.attack;
    } else {
      target = usingIdle2Ref.current && actions.idle2 ? actions.idle2 : actions.idle;
    }

    if (!target || target === current) return;

    target.reset();
    target.setEffectiveWeight(1);
    target.play();
    if (current) {
      current.crossFadeTo(target, 0.35, true);
    }
    activeActionRef.current = target;
  }, [isSelected, isHovered, isBloodMoon, isGhost]);

  useFrame((state, rawDelta) => {
    if (typeof document !== 'undefined' && document.hidden) {
      return;
    }

    const delta = Math.min(rawDelta, 0.1);
    const t = state.clock.elapsedTime;
    const mixer = mixerRef.current;

    if (mixer) {
      if (reducedMotion) {
        mixer.timeScale = 0.25;
      } else if (isGhost) {
        mixer.timeScale = 0.45;
      } else if (isSelected && isBloodMoon) {
        mixer.timeScale = 0.85;
      } else if (isSpeaking) {
        mixer.timeScale = 1.25;
      } else {
        mixer.timeScale = 1.0;
      }

      // Gently alternate Idle <-> Idle_2 during calm alive state for lively movement
      const isCalmAlive = !isGhost && !isSelected && !isHovered && !isBloodMoon && !reducedMotion;
      if (isCalmAlive && t >= nextIdleToggleRef.current) {
        const actions = actionsRef.current;
        if (actions.idle && actions.idle2) {
          const nextUseIdle2 = !usingIdle2Ref.current;
          const nextAction = nextUseIdle2 ? actions.idle2 : actions.idle;
          const curAction = activeActionRef.current;
          if (curAction && curAction !== nextAction) {
            nextAction.reset();
            nextAction.setEffectiveWeight(1);
            nextAction.play();
            curAction.crossFadeTo(nextAction, 0.45, true);
            activeActionRef.current = nextAction;
          }
          usingIdle2Ref.current = nextUseIdle2;
        }
        nextIdleToggleRef.current = t + (usingIdle2Ref.current ? 4.2 : 6.8) + (Math.abs(seatPhase) % 2.4);
      }

      mixer.update(delta);
    }

    // Subtle speaking head-bob / chest swell cue
    if (wolfGroupRef.current) {
      const speakScale =
        !isGhost && isSpeaking && !reducedMotion
          ? 1 + Math.abs(Math.sin(t * 11.5 + seatPhase)) * 0.032
          : 1;
      wolfGroupRef.current.scale.setScalar(scale * scaleMultiplier * speakScale);
    }

    // Role ground mist/aura ring pulse
    if (auraRingRef.current && auraMatRef.current) {
      const motion = reducedMotion ? 0.2 : 1;
      const pulse = 0.5 + 0.5 * Math.sin(t * 2.6 + seatPhase);
      const s = 1 + pulse * 0.09 * motion;
      auraRingRef.current.scale.set(s, s, 1);
      auraRingRef.current.rotation.z = t * 0.28 * motion;
      auraMatRef.current.opacity = 0.28 + pulse * 0.26;
    }
  });

  const auraColor = !isGhost ? getWolfAuraColor(roleOverride, isBloodMoon) : null;
  const finalScale = scale * scaleMultiplier;

  return (
    <group position={position}>
      <group ref={wolfGroupRef} scale={finalScale}>
        <primitive
          object={normalized.scene}
          scale={normalized.scale}
          position={[
            normalized.centerOffsetX,
            normalized.yOffset,
            normalized.centerOffsetZ,
          ]}
        />
      </group>

      {auraColor && assets && (
        <mesh
          ref={auraRingRef}
          position={[0, 0.042, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          geometry={assets.geometries.auraRing}
        >
          <meshBasicMaterial
            ref={auraMatRef}
            color={auraColor}
            transparent
            opacity={0.42}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
      )}
    </group>
  );
};

export const WerewolfModel3D = React.memo(WerewolfModel3DInner);
