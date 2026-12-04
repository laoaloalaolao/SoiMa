import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import type {
  AccessoryStyle,
  AuraEmoteId,
  AuraPoseId,
  CharacterFormIndex,
  CharacterModelId,
  CharacterSkinId,
  HatStyle,
} from '../../types/game';
import {
  applyCharacterMaterialTint,
  cloneNormalizedGlb,
  findAnimationClip,
  MODEL_PATHS,
} from './glbModels';
import { AccessoryMesh, HatMesh } from './ClassicCharacterRig';
import { AuraEffects3D } from './AuraEffects3D';
import { useSceneAssets, useSharedColorMaterial } from './sceneAssets';

export interface ModelAvatar3DProps {
  modelId: Exclude<CharacterModelId, 'classic'> | 'skeleton_ghost';
  shirtColor: string;
  skinColor?: string;
  hatStyle?: HatStyle;
  hatColor?: string;
  accessory?: AccessoryStyle;
  characterSkin?: CharacterSkinId;
  characterForm?: CharacterFormIndex;
  auraPose?: AuraPoseId;
  auraEmote?: AuraEmoteId;
  isGhost?: boolean;
  isSelected?: boolean;
  isSpeaking?: boolean;
  isActing?: boolean;
  isRevealedMayor?: boolean;
  isSilenced?: boolean;
  isWerewolfAlly?: boolean;
  reducedMotion?: boolean;
  seatPhase?: number;
  previewMode?: boolean;
}

type ModelFamily = 'kaykit' | 'quaternius_animated' | 'quaternius_procedural';

function getModelFamily(
  modelId: Exclude<CharacterModelId, 'classic'> | 'skeleton_ghost'
): ModelFamily {
  if (
    modelId === 'rogue' ||
    modelId === 'mage' ||
    modelId === 'barbarian' ||
    modelId === 'skeleton_ghost'
  ) {
    return 'kaykit';
  }
  if (modelId === 'knight') {
    return 'quaternius_animated';
  }
  return 'quaternius_procedural';
}

interface ProceduralRigState {
  upperArmL: THREE.Object3D | null;
  upperArmR: THREE.Object3D | null;
  lowerArmL: THREE.Object3D | null;
  lowerArmR: THREE.Object3D | null;
  head: THREE.Object3D | null;
  chest: THREE.Object3D | null;
  baseUpperArmLQuat: THREE.Quaternion;
  baseUpperArmRQuat: THREE.Quaternion;
  baseLowerArmLQuat: THREE.Quaternion;
  baseLowerArmRQuat: THREE.Quaternion;
  baseHeadQuat: THREE.Quaternion;
  baseChestQuat: THREE.Quaternion;
  headLocalXAxis: THREE.Vector3;
  headLocalYAxis: THREE.Vector3;
  chestLocalXAxis: THREE.Vector3;
  chestLocalYAxis: THREE.Vector3;
  armLLocalXAxis: THREE.Vector3;
  armLLocalZAxis: THREE.Vector3;
  armRLocalXAxis: THREE.Vector3;
  armRLocalZAxis: THREE.Vector3;
  lowerArmLLocalXAxis: THREE.Vector3;
  lowerArmLLocalZAxis: THREE.Vector3;
  lowerArmRLocalXAxis: THREE.Vector3;
  lowerArmRLocalZAxis: THREE.Vector3;
}

interface ModelActions {
  idle: THREE.AnimationAction | null;
  sit: THREE.AnimationAction | null;
  cheer: THREE.AnimationAction | null;
  cast: THREE.AnimationAction | null;
  alert: THREE.AnimationAction | null;
}

function findBoneByNames(
  root: THREE.Object3D,
  names: string[]
): THREE.Object3D | null {
  for (const exact of names) {
    const found = root.getObjectByName(exact);
    if (found) return found;
  }
  const norm = (s: string) => s.replace(/[._\-\s]/g, '').toLowerCase();
  const byNormalized = new Map<string, THREE.Object3D>();
  root.traverse((obj) => {
    if (!obj.name) return;
    const key = norm(obj.name);
    if (!key) return;
    const existing = byNormalized.get(key);
    if (
      !existing ||
      ((obj as THREE.Bone).isBone && !(existing as THREE.Bone).isBone)
    ) {
      byNormalized.set(key, obj);
    }
  });
  for (const candidate of names) {
    const hit = byNormalized.get(norm(candidate));
    if (hit) return hit;
  }
  return null;
}

function computeLocalAxisForRootDirection(
  root: THREE.Object3D,
  bone: THREE.Object3D,
  rootDirection: THREE.Vector3
): THREE.Vector3 {
  const rootWorldQuat = new THREE.Quaternion();
  root.getWorldQuaternion(rootWorldQuat);
  const boneWorldQuat = new THREE.Quaternion();
  bone.getWorldQuaternion(boneWorldQuat);
  const boneInRoot = rootWorldQuat.clone().invert().multiply(boneWorldQuat);
  return rootDirection
    .clone()
    .applyQuaternion(boneInRoot.invert())
    .normalize();
}

/**
 * Rotates a bone so the vector from `bone` to `child` aligns with `targetDirRoot`
 * (expressed in `root` local space, where +Y is up, -Y is down, +Z is forward).
 * Completely immune to Blender/Quaternius armature axis-sign quirks.
 */
function alignBoneSegmentInRootSpace(
  root: THREE.Object3D,
  bone: THREE.Object3D,
  child: THREE.Object3D,
  targetDirRoot: THREE.Vector3,
  onlyIfHorizontal = false
): void {
  if (!bone.parent) return;
  root.updateMatrixWorld(true);

  const invRootMat = root.matrixWorld.clone().invert();
  const rootWorldQuat = new THREE.Quaternion();
  root.getWorldQuaternion(rootWorldQuat);
  const invRootQuat = rootWorldQuat.clone().invert();

  const pBone = new THREE.Vector3();
  const pChild = new THREE.Vector3();
  bone.getWorldPosition(pBone);
  child.getWorldPosition(pChild);
  pBone.applyMatrix4(invRootMat);
  pChild.applyMatrix4(invRootMat);

  const curDirRoot = pChild.sub(pBone);
  if (curDirRoot.lengthSq() < 1e-8) return;
  curDirRoot.normalize();

  // Only lower T-pose arms when they are actually sticking out horizontally
  if (onlyIfHorizontal && Math.abs(curDirRoot.y) > 0.72) {
    return;
  }

  const desired = targetDirRoot.clone().normalize();
  const deltaRootQuat = new THREE.Quaternion().setFromUnitVectors(
    curDirRoot,
    desired
  );

  const parentWorldQuat = new THREE.Quaternion();
  const boneWorldQuat = new THREE.Quaternion();
  bone.parent.getWorldQuaternion(parentWorldQuat);
  bone.getWorldQuaternion(boneWorldQuat);

  const parentInRoot = invRootQuat.clone().multiply(parentWorldQuat);
  const boneInRoot = invRootQuat.clone().multiply(boneWorldQuat);

  const nextLocalQuat = parentInRoot
    .clone()
    .invert()
    .multiply(deltaRootQuat)
    .multiply(boneInRoot);

  bone.quaternion.copy(nextLocalQuat);
  bone.updateMatrixWorld(true);
}

const _tmpHeadPos = new THREE.Vector3();
const _tmpHeadEndPos = new THREE.Vector3();
const _tmpQuatA = new THREE.Quaternion();
const _tmpQuatB = new THREE.Quaternion();
const _tmpQuatC = new THREE.Quaternion();

const SKIN_WITH_CAPE = new Set<CharacterSkinId>([
  'piccolo',
  'uchiha',
  'sung_jin_woo',
  'gohan',
  'batman',
  'aizen',
]);

const ModelAvatar3DInner: React.FC<ModelAvatar3DProps> = ({
  modelId,
  shirtColor,
  skinColor = '#f5cba7',
  hatStyle = 'none',
  hatColor = '#1e293b',
  accessory = 'none',
  characterSkin = 'none',
  characterForm = 0,
  auraPose = 'none',
  auraEmote = 'none',
  isGhost = false,
  isSelected = false,
  isSpeaking = false,
  isActing = false,
  isRevealedMayor = false,
  isSilenced = false,
  isWerewolfAlly = false,
  reducedMotion = false,
  seatPhase = 0,
  previewMode = false,
}) => {
  const assets = useSceneAssets();
  const hatDynamicMat = useSharedColorMaterial(hatColor, 0.85, 0.06);

  const family = getModelFamily(modelId);
  const modelPath = MODEL_PATHS[modelId];
  const targetHeight = family === 'quaternius_procedural' ? 1.88 : 1.85;

  const gltf = useGLTF(modelPath);

  const normalized = useMemo(
    () => cloneNormalizedGlb(modelPath, gltf.scene, targetHeight),
    [modelPath, gltf.scene, targetHeight]
  );

  const hasSitClip = useMemo(() => {
    if (family !== 'kaykit') return false;
    return Boolean(findAnimationClip(gltf.animations ?? [], ['Sit_Chair_Idle']));
  }, [family, gltf.animations]);

  const isPosingOrFloating =
    auraPose !== 'none' ||
    auraEmote !== 'none';
  const isSeated =
    family === 'kaykit' &&
    !previewMode &&
    !isPosingOrFloating &&
    modelId !== 'skeleton_ghost' &&
    hasSitClip;

  const overlayRootRef = useRef<THREE.Group>(null);
  const modelMotionRef = useRef<THREE.Group>(null);
  const headOverlayRef = useRef<THREE.Group>(null);
  const headBoneRef = useRef<THREE.Object3D | null>(null);
  const headEndBoneRef = useRef<THREE.Object3D | null>(null);

  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const actionsRef = useRef<ModelActions>({
    idle: null,
    sit: null,
    cheer: null,
    cast: null,
    alert: null,
  });
  const activeActionRef = useRef<THREE.AnimationAction | null>(null);
  const proceduralRigRef = useRef<ProceduralRigState | null>(null);

  // Apply material tinting (or shared ghost material) & dispose cloned mats cleanly
  useLayoutEffect(() => {
    const result = applyCharacterMaterialTint(normalized.scene, {
      modelId,
      shirtColor,
      skinColor,
      isGhost,
      ghostMaterial: assets?.materials.ghost,
    });
    return () => {
      result.dispose();
    };
  }, [
    normalized.scene,
    modelId,
    shirtColor,
    skinColor,
    isGhost,
    assets?.materials.ghost,
  ]);

  // Locate head bones for accurate overlay tracking + relax T-pose on Quaternius Modular rigs
  useLayoutEffect(() => {
    const root = normalized.scene;
    headBoneRef.current = findBoneByNames(root, ['Head', 'head']);
    headEndBoneRef.current = findBoneByNames(root, ['Head_end', 'head_end']);

    if (family !== 'quaternius_procedural') {
      proceduralRigRef.current = null;
      return;
    }

    // Idempotent across React StrictMode double-invocations on the same clone
    if (root.userData.__proceduralRig) {
      proceduralRigRef.current = root.userData.__proceduralRig as ProceduralRigState;
      return;
    }

    const upperArmL = findBoneByNames(root, ['UpperArm.L', 'UpperArm_L', 'upperarm.l']);
    const upperArmR = findBoneByNames(root, ['UpperArm.R', 'UpperArm_R', 'upperarm.r']);
    const lowerArmL = findBoneByNames(root, ['LowerArm.L', 'LowerArm_L', 'lowerarm.l']);
    const lowerArmR = findBoneByNames(root, ['LowerArm.R', 'LowerArm_R', 'lowerarm.r']);
    const handL =
      findBoneByNames(root, ['Hand.L', 'Wrist.L', 'LowerArm.L_end', 'Hand_L', 'hand.l']) ??
      lowerArmL?.children[0] ??
      null;
    const handR =
      findBoneByNames(root, ['Hand.R', 'Wrist.R', 'LowerArm.R_end', 'Hand_R', 'hand.r']) ??
      lowerArmR?.children[0] ??
      null;
    const head = headBoneRef.current;
    const chest = findBoneByNames(root, ['Chest', 'Torso', 'Spine', 'chest', 'spine']);

    // Programmatically relax T-pose arms downward (-Y) & slightly forward (+Z)
    if (upperArmL && lowerArmL) {
      root.updateMatrixWorld(true);
      const invRoot = root.matrixWorld.clone().invert();
      const pU = new THREE.Vector3();
      const pL = new THREE.Vector3();
      upperArmL.getWorldPosition(pU);
      lowerArmL.getWorldPosition(pL);
      pU.applyMatrix4(invRoot);
      pL.applyMatrix4(invRoot);
      const sideL = pL.x - pU.x >= 0 ? 1 : -1;

      alignBoneSegmentInRootSpace(
        root,
        upperArmL,
        lowerArmL,
        new THREE.Vector3(sideL * 0.18, -0.97, 0.1),
        true
      );
      if (handL) {
        alignBoneSegmentInRootSpace(
          root,
          lowerArmL,
          handL,
          new THREE.Vector3(sideL * 0.1, -0.92, 0.36),
          false
        );
      }
    }

    if (upperArmR && lowerArmR) {
      root.updateMatrixWorld(true);
      const invRoot = root.matrixWorld.clone().invert();
      const pU = new THREE.Vector3();
      const pL = new THREE.Vector3();
      upperArmR.getWorldPosition(pU);
      lowerArmR.getWorldPosition(pL);
      pU.applyMatrix4(invRoot);
      pL.applyMatrix4(invRoot);
      const sideR = pL.x - pU.x >= 0 ? 1 : -1;

      alignBoneSegmentInRootSpace(
        root,
        upperArmR,
        lowerArmR,
        new THREE.Vector3(sideR * 0.18, -0.97, 0.1),
        true
      );
      if (handR) {
        alignBoneSegmentInRootSpace(
          root,
          lowerArmR,
          handR,
          new THREE.Vector3(sideR * 0.1, -0.92, 0.36),
          false
        );
      }
    }

    root.updateMatrixWorld(true);

    const rootX = new THREE.Vector3(1, 0, 0);
    const rootY = new THREE.Vector3(0, 1, 0);
    const rootZ = new THREE.Vector3(0, 0, 1);

    const rigState: ProceduralRigState = {
      upperArmL,
      upperArmR,
      lowerArmL,
      lowerArmR,
      head,
      chest,
      baseUpperArmLQuat: upperArmL
        ? upperArmL.quaternion.clone()
        : new THREE.Quaternion(),
      baseUpperArmRQuat: upperArmR
        ? upperArmR.quaternion.clone()
        : new THREE.Quaternion(),
      baseLowerArmLQuat: lowerArmL
        ? lowerArmL.quaternion.clone()
        : new THREE.Quaternion(),
      baseLowerArmRQuat: lowerArmR
        ? lowerArmR.quaternion.clone()
        : new THREE.Quaternion(),
      baseHeadQuat: head ? head.quaternion.clone() : new THREE.Quaternion(),
      baseChestQuat: chest ? chest.quaternion.clone() : new THREE.Quaternion(),
      headLocalXAxis: head
        ? computeLocalAxisForRootDirection(root, head, rootX)
        : new THREE.Vector3(1, 0, 0),
      headLocalYAxis: head
        ? computeLocalAxisForRootDirection(root, head, rootY)
        : new THREE.Vector3(0, 1, 0),
      chestLocalXAxis: chest
        ? computeLocalAxisForRootDirection(root, chest, rootX)
        : new THREE.Vector3(1, 0, 0),
      chestLocalYAxis: chest
        ? computeLocalAxisForRootDirection(root, chest, rootY)
        : new THREE.Vector3(0, 1, 0),
      armLLocalXAxis: upperArmL
        ? computeLocalAxisForRootDirection(root, upperArmL, rootX)
        : new THREE.Vector3(1, 0, 0),
      armLLocalZAxis: upperArmL
        ? computeLocalAxisForRootDirection(root, upperArmL, rootZ)
        : new THREE.Vector3(0, 0, 1),
      armRLocalXAxis: upperArmR
        ? computeLocalAxisForRootDirection(root, upperArmR, rootX)
        : new THREE.Vector3(1, 0, 0),
      armRLocalZAxis: upperArmR
        ? computeLocalAxisForRootDirection(root, upperArmR, rootZ)
        : new THREE.Vector3(0, 0, 1),
      lowerArmLLocalXAxis: lowerArmL
        ? computeLocalAxisForRootDirection(root, lowerArmL, rootX)
        : new THREE.Vector3(1, 0, 0),
      lowerArmLLocalZAxis: lowerArmL
        ? computeLocalAxisForRootDirection(root, lowerArmL, rootZ)
        : new THREE.Vector3(0, 0, 1),
      lowerArmRLocalXAxis: lowerArmR
        ? computeLocalAxisForRootDirection(root, lowerArmR, rootX)
        : new THREE.Vector3(1, 0, 0),
      lowerArmRLocalZAxis: lowerArmR
        ? computeLocalAxisForRootDirection(root, lowerArmR, rootZ)
        : new THREE.Vector3(0, 0, 1),
    };
    root.userData.__proceduralRig = rigState;
    proceduralRigRef.current = rigState;
  }, [normalized.scene, family]);

  // Setup AnimationMixer for KayKit & Quaternius Animated models
  useEffect(() => {
    const clips = gltf.animations ?? [];
    if (family === 'quaternius_procedural' || clips.length === 0) {
      mixerRef.current = null;
      actionsRef.current = {
        idle: null,
        sit: null,
        cheer: null,
        cast: null,
        alert: null,
      };
      activeActionRef.current = null;
      return;
    }

    const mixer = new THREE.AnimationMixer(normalized.scene);
    mixerRef.current = mixer;

    const idleClip = findAnimationClip(clips, [
      'HumanArmature|Idle',
      'Idle',
      'Idle_A',
    ]);
    const sitClip = findAnimationClip(clips, [
      'Sit_Chair_Idle',
      'Sit_Floor_Idle',
    ]);
    const cheerClip = findAnimationClip(clips, ['Cheer', 'Wave', 'Interact']);
    const castClip = findAnimationClip(clips, [
      'Spellcast_Long',
      'Spellcast_Raise',
      'HumanArmature|Idle_swordRight',
    ]);
    const alertClip = findAnimationClip(clips, [
      'HumanArmature|Idle_swordRight',
      'HumanArmature|Idle_swordLeft',
    ]);

    const idle = idleClip ? mixer.clipAction(idleClip) : null;
    const sit = sitClip ? mixer.clipAction(sitClip) : null;
    const cheer = cheerClip ? mixer.clipAction(cheerClip) : null;
    const cast = castClip ? mixer.clipAction(castClip) : null;
    const alert = alertClip ? mixer.clipAction(alertClip) : null;

    actionsRef.current = { idle, sit, cheer, cast, alert };

    const initialAction = isSeated ? (sit ?? idle) : (idle ?? sit);
    const initialClip = isSeated ? (sitClip ?? idleClip) : (idleClip ?? sitClip);
    if (initialAction && initialClip) {
      initialAction.reset();
      initialAction.time =
        (Math.abs(seatPhase) * 0.67) % Math.max(initialClip.duration, 0.5);
      initialAction.play();
      activeActionRef.current = initialAction;
    }

    return () => {
      mixer.stopAllAction();
      mixer.uncacheRoot(normalized.scene);
      mixerRef.current = null;
      actionsRef.current = {
        idle: null,
        sit: null,
        cheer: null,
        cast: null,
        alert: null,
      };
      activeActionRef.current = null;
    };
  }, [normalized.scene, gltf.animations, family, isSeated, seatPhase]);

  // Smooth animation clip transitions for speaking / acting / selecting / sitting
  useEffect(() => {
    const actions = actionsRef.current;
    const current = activeActionRef.current;
    if (!mixerRef.current) return;

    let target: THREE.AnimationAction | null = isSeated
      ? (actions.sit ?? actions.idle)
      : (actions.idle ?? actions.sit);

    if (!isGhost) {
      if (isActing && actions.cast) {
        target = actions.cast;
      } else if (
        (auraPose === 'infinity_hover' || auraPose === 'monarch_arise') &&
        actions.cast
      ) {
        target = actions.cast;
      } else if (
        (auraPose === 'piccolo_aura' || auraPose === 'gargoyle_brood') &&
        actions.alert
      ) {
        target = actions.alert;
      } else if (isSpeaking && actions.cheer) {
        target = actions.cheer;
      } else if (isSelected && family === 'quaternius_animated' && actions.alert) {
        target = actions.alert;
      }
    }

    if (!target || target === current) return;

    target.reset();
    target.setEffectiveWeight(1);
    target.play();
    if (current) {
      current.crossFadeTo(target, 0.3, true);
    }
    activeActionRef.current = target;
  }, [isSeated, isSpeaking, isActing, isSelected, isGhost, family, auraPose]);

  useFrame((state, rawDelta) => {
    if (typeof document !== 'undefined' && document.hidden) {
      return;
    }

    const delta = Math.min(rawDelta, 0.1);
    const t = state.clock.elapsedTime;
    const motion = reducedMotion ? 0.2 : 1;

    // 1. Update AnimationMixer for KayKit & Quaternius Animated
    const mixer = mixerRef.current;
    if (mixer) {
      if (reducedMotion) {
        mixer.timeScale = 0.25;
      } else if (isGhost) {
        mixer.timeScale = 0.45;
      } else if (isSpeaking && actionsRef.current.cheer === activeActionRef.current) {
        mixer.timeScale = 0.72;
      } else {
        mixer.timeScale = 1.0;
      }
      mixer.update(delta);
    }

    // 2. Model-wide pose levitation, 3/4 yaw & emote groove/bounce
    let levitationY = 0;
    let bodyYaw = 0;
    let bodyRoll = 0;

    if (!isGhost) {
      if (auraPose === 'piccolo_aura') {
        levitationY = 0.24 + Math.sin(t * 2.1 + seatPhase) * 0.042 * motion;
        bodyYaw = 0.24;
      } else if (auraPose === 'monarch_arise') {
        levitationY = 0.22 + Math.sin(t * 1.6 + seatPhase) * 0.055 * motion;
        bodyYaw = -0.18;
      } else if (auraPose === 'infinity_hover') {
        levitationY = 0.36 + Math.sin(t * 1.6 + seatPhase) * 0.07 * motion;
        bodyYaw = -0.12;
      } else if (auraPose === 'uchiha_perch') {
        levitationY = 0.02;
        bodyYaw = 0.12;
      } else if (auraPose === 'gargoyle_brood') {
        levitationY = 0.04;
      }
    }

    if (auraEmote === 'swag_walk') {
      const beat = t * (128 / 60) * Math.PI + seatPhase;
      levitationY += !isGhost ? Math.abs(Math.sin(beat)) * 0.04 * motion : 0;
      bodyYaw += Math.sin(beat) * 0.08 * motion;
      bodyRoll += Math.sin(beat) * 0.055 * motion;
    } else if (auraEmote === 'piccolo_flex') {
      const flare = Math.pow(
        Math.max(0, Math.sin(t * (128 / 60) * Math.PI * 0.5 + seatPhase)),
        6
      );
      levitationY += !isGhost ? flare * 0.05 * motion : 0;
    } else if (auraEmote === 'heartburn_float') {
      if (!isGhost) {
        levitationY = Math.min(
          0.42,
          (levitationY || 0.28) + Math.sin(t * 1.3 + seatPhase) * 0.065 * motion
        );
      }
      bodyRoll += Math.sin(t * 0.8 + seatPhase) * 0.045 * motion;
    } else if (auraEmote === 'tsundere_stomp') {
      const beat = t * (155 / 60) * Math.PI + seatPhase;
      const bounce = Math.abs(Math.sin(beat)) * motion;
      const cycle = ((t * (155 / 60)) / 16 + seatPhase * 0.05) % 1;
      if (cycle < 0.32) {
        levitationY += !isGhost ? bounce * 0.025 : 0;
        bodyRoll += Math.sin(beat) * 0.04 * motion;
      } else if (cycle < 0.54) {
        levitationY += !isGhost ? bounce * 0.055 : 0;
        bodyRoll += Math.sin(beat) * 0.09 * motion;
      } else if (cycle < 0.68) {
        const u = (cycle - 0.54) / 0.14;
        const eased = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
        bodyYaw += eased * Math.PI * 2 * motion;
        levitationY += !isGhost ? Math.sin(u * Math.PI) * 0.07 * motion : 0;
      } else {
        levitationY += !isGhost ? bounce * 0.02 : 0;
        bodyYaw += 0.24 * motion;
      }
    } else if (auraEmote === 'kurumi_zafkiel_time') {
      const beat = t * (132 / 60) * Math.PI + seatPhase;
      levitationY += !isGhost ? Math.abs(Math.sin(beat)) * 0.04 * motion : 0;
      bodyYaw += (t * 1.15 * motion) % (Math.PI * 2);
    } else if (auraEmote === 'rimuru_predator_bounce') {
      const beat = t * (124 / 60) * Math.PI + seatPhase;
      levitationY += !isGhost ? Math.abs(Math.sin(beat)) * 0.16 * motion : 0;
      bodyRoll += Math.sin(beat * 0.5) * 0.06 * motion;
    } else if (auraEmote === 'nezuko_bakketsu_bloom') {
      const beat = t * (136 / 60) * Math.PI + seatPhase;
      levitationY += !isGhost ? Math.abs(Math.sin(beat)) * 0.05 * motion : 0;
      bodyYaw += Math.sin(beat * 0.5) * 0.22 * motion;
    } else if (auraEmote === 'rem_oni_flail') {
      const beat = t * (118 / 60) * Math.PI + seatPhase;
      levitationY += !isGhost ? Math.abs(Math.sin(beat)) * 0.03 * motion : 0;
      bodyYaw += Math.sin(beat * 0.5) * 0.26 * motion;
    } else if (auraEmote === 'zero_two_darling_dance') {
      const beat = t * (128 / 60) * Math.PI + seatPhase;
      const sway = Math.sin(beat) * motion;
      levitationY += !isGhost ? Math.abs(Math.cos(beat)) * 0.04 * motion : 0;
      bodyYaw += sway * 0.16;
      bodyRoll += sway * 0.08;
    } else if (auraEmote === 'miku_leek_idol') {
      const beat = t * (160 / 60) * Math.PI + seatPhase;
      levitationY += !isGhost ? Math.abs(Math.sin(beat)) * 0.065 * motion : 0;
      bodyRoll += Math.sin(beat) * 0.07 * motion;
    } else if (auraEmote === 'megumin_explosion') {
      const beat = t * (142 / 60) * Math.PI + seatPhase;
      levitationY += !isGhost ? Math.abs(Math.sin(beat * 0.5)) * 0.03 * motion : 0;
      bodyYaw += 0.2 * motion;
    } else if (auraEmote === 'saber_excalibur_oath') {
      const beat = t * (126 / 60) * Math.PI + seatPhase;
      levitationY += !isGhost ? Math.max(0, Math.sin(beat * 0.5)) * 0.04 * motion : 0;
    } else if (auraEmote === 'makima_bang') {
      bodyYaw -= 0.18 * motion;
    } else if (auraEmote === 'raiden_musou_slash') {
      const beat = t * (140 / 60) * Math.PI + seatPhase;
      bodyYaw += Math.sin(beat * 0.5) * 0.42 * motion;
    } else if (auraEmote === 'yor_thorn_dance') {
      const beat = t * (122 / 60) * Math.PI + seatPhase;
      levitationY += !isGhost ? Math.abs(Math.sin(beat)) * 0.04 * motion : 0;
      bodyYaw += Math.sin(t * 0.9 + seatPhase) * 0.65 * motion;
      bodyRoll += Math.sin(beat * 0.5) * 0.08 * motion;
    } else if (auraEmote === 'frieren_zoltraak') {
      levitationY += !isGhost ? 0.14 + Math.sin(t * 1.5 + seatPhase) * 0.05 * motion : 0;
    } else if (auraEmote === 'asuna_starburst_flash') {
      const beat = t * (148 / 60) * Math.PI + seatPhase;
      levitationY += !isGhost ? Math.abs(Math.sin(beat)) * 0.035 * motion : 0;
      bodyYaw += -0.26 + Math.sin(beat * 2) * 0.16 * motion;
    } else if (auraEmote === 'hu_tao_spirit_march') {
      const beat = t * (134 / 60) * Math.PI + seatPhase;
      levitationY += !isGhost ? Math.abs(Math.sin(beat)) * 0.065 * motion : 0;
      bodyRoll += Math.sin(beat) * 0.08 * motion;
    } else if (auraEmote === 'astolfo_bunny_hop') {
      const beat = t * (150 / 60) * Math.PI + seatPhase;
      levitationY += !isGhost ? Math.abs(Math.sin(beat)) * 0.12 * motion : 0;
      bodyRoll += Math.sin(beat) * 0.1 * motion;
      bodyYaw += Math.sin(beat * 0.5) * 0.2 * motion;
    }

    if (isGhost) {
      levitationY = 0;
    }

    if (modelMotionRef.current) {
      modelMotionRef.current.position.y = levitationY;
      modelMotionRef.current.rotation.set(0, bodyYaw, bodyRoll);
    }

    // 3. Procedural breathing, pose articulation & emote motion for Quaternius Modular rigs
    const rig = proceduralRigRef.current;
    if (rig) {
      const breath = Math.sin(t * 2.0 + seatPhase) * motion;
      let chestPitch = breath * 0.032;
      let chestYaw = 0;
      let headYaw =
        (Math.sin(t * 0.72 + seatPhase) * 0.14 +
          Math.sin(t * 0.33 + seatPhase * 1.6) * 0.06) *
        motion;
      const speakNod =
        isSpeaking && !isGhost && !reducedMotion
          ? Math.sin(t * 11.5 + seatPhase) * 0.11
          : 0;
      let headPitch = Math.sin(t * 1.1 + seatPhase) * 0.035 * motion + speakNod;

      const armSwing = Math.sin(t * 1.45 + seatPhase) * 0.045 * motion;
      let upperArmLX = armSwing;
      let upperArmLZ = 0;
      let upperArmRX = -armSwing;
      let upperArmRZ = 0;
      let lowerArmLX = 0;
      let lowerArmLZ = 0;
      let lowerArmRX = 0;
      let lowerArmRZ = 0;

      if (auraPose === 'piccolo_aura') {
        chestYaw = 0.14;
        headYaw = -0.24 + Math.sin(t * 0.5 + seatPhase) * 0.04 * motion;
        headPitch = 0.09 + speakNod;
        upperArmLX = -0.72;
        upperArmLZ = 0.42;
        lowerArmLX = -0.45;
        lowerArmLZ = 1.05;
        upperArmRX = -0.78;
        upperArmRZ = -0.42;
        lowerArmRX = -0.45;
        lowerArmRZ = -1.05;
      } else if (auraPose === 'monarch_arise') {
        chestYaw = -0.1;
        headPitch = 0.12 + speakNod;
        headYaw = 0.16;
        upperArmRX = -0.95;
        upperArmRZ = -0.15;
        upperArmLX = 0.32;
        upperArmLZ = -0.22;
      } else if (auraPose === 'uchiha_perch') {
        chestPitch += 0.24;
        headPitch = -0.14 + speakNod;
        upperArmLX = -0.62;
        lowerArmLX = -0.65;
        upperArmRX = 0.48;
      } else if (auraPose === 'gargoyle_brood') {
        chestPitch += 0.1;
        headPitch = 0.16 + speakNod;
        upperArmLX = -0.46;
        upperArmLZ = -0.22;
        lowerArmLX = -0.82;
        upperArmRX = -0.46;
        upperArmRZ = 0.22;
        lowerArmRX = -0.82;
      } else if (auraPose === 'infinity_hover') {
        chestPitch -= 0.06;
        headPitch = -0.08 + speakNod;
        upperArmRX = -2.15;
        upperArmRZ = 0.18;
        upperArmLX = 0.08;
        upperArmLZ = -0.18;
      }

      if (auraEmote === 'swag_walk') {
        const beat = t * (128 / 60) * Math.PI + seatPhase;
        headPitch += Math.abs(Math.sin(beat)) * 0.12 * motion;
      } else if (auraEmote === 'heartburn_float') {
        headYaw += Math.sin(t * 0.65 + seatPhase) * 0.24 * motion;
      } else if (auraEmote === 'tsundere_stomp') {
        const beat = t * (155 / 60) * Math.PI + seatPhase;
        const cycle = ((t * (155 / 60)) / 16 + seatPhase * 0.05) % 1;
        if (cycle < 0.54) {
          chestPitch += 0.12 * motion;
          headPitch += Math.abs(Math.sin(beat)) * 0.09 * motion;
          upperArmLX = -0.32;
          upperArmLZ = -0.24;
          lowerArmLX = -0.45;
          upperArmRX = -0.32;
          upperArmRZ = 0.24;
          lowerArmRX = -0.45;
        } else if (cycle >= 0.68) {
          chestYaw += 0.18 * motion;
          headYaw = -0.52 * motion;
          headPitch = -0.1 * motion + speakNod;
          upperArmLX = -0.72;
          upperArmLZ = 0.42;
          lowerArmLX = -0.45;
          lowerArmLZ = 1.05;
          upperArmRX = -0.78;
          upperArmRZ = -0.42;
          lowerArmRX = -0.45;
          lowerArmRZ = -1.05;
        }
      } else if (auraEmote === 'megumin_explosion' || auraEmote === 'saber_excalibur_oath') {
        upperArmRX = -2.15;
        upperArmRZ = 0.14;
        upperArmLX = auraEmote === 'saber_excalibur_oath' ? -1.95 : -0.55;
        headPitch = -0.1 + speakNod;
      } else if (auraEmote === 'makima_bang') {
        upperArmRX = -1.5;
        headPitch = 0.04 + speakNod;
      } else if (auraEmote === 'miku_leek_idol' || auraEmote === 'hu_tao_spirit_march') {
        const beat = t * ((auraEmote === 'miku_leek_idol' ? 160 : 134) / 60) * Math.PI + seatPhase;
        const alt = Math.sin(beat) * motion;
        upperArmLX = -1.1 - Math.max(0, alt) * 0.55;
        upperArmRX = -1.1 - Math.max(0, -alt) * 0.55;
        headPitch += Math.abs(alt) * 0.1;
      } else if (auraEmote === 'raiden_musou_slash' || auraEmote === 'asuna_starburst_flash') {
        const beat = t * (144 / 60) * Math.PI + seatPhase;
        upperArmRX = -1.4 + Math.sin(beat * 0.5) * 0.5 * motion;
      } else if (auraEmote !== 'none') {
        const beat = t * (128 / 60) * Math.PI + seatPhase;
        headPitch += Math.abs(Math.sin(beat)) * 0.09 * motion;
      }

      if (rig.chest) {
        _tmpQuatA.setFromAxisAngle(rig.chestLocalXAxis, chestPitch);
        _tmpQuatB.setFromAxisAngle(rig.chestLocalYAxis, chestYaw);
        rig.chest.quaternion
          .copy(rig.baseChestQuat)
          .multiply(_tmpQuatB)
          .multiply(_tmpQuatA);
      }

      if (rig.head) {
        _tmpQuatA.setFromAxisAngle(rig.headLocalYAxis, headYaw);
        _tmpQuatB.setFromAxisAngle(rig.headLocalXAxis, headPitch);
        rig.head.quaternion
          .copy(rig.baseHeadQuat)
          .multiply(_tmpQuatA)
          .multiply(_tmpQuatB);
      }

      if (rig.upperArmL) {
        _tmpQuatA.setFromAxisAngle(rig.armLLocalXAxis, upperArmLX);
        _tmpQuatB.setFromAxisAngle(rig.armLLocalZAxis, upperArmLZ);
        rig.upperArmL.quaternion
          .copy(rig.baseUpperArmLQuat)
          .multiply(_tmpQuatA)
          .multiply(_tmpQuatB);
      }
      if (rig.upperArmR) {
        _tmpQuatA.setFromAxisAngle(rig.armRLocalXAxis, upperArmRX);
        _tmpQuatB.setFromAxisAngle(rig.armRLocalZAxis, upperArmRZ);
        rig.upperArmR.quaternion
          .copy(rig.baseUpperArmRQuat)
          .multiply(_tmpQuatA)
          .multiply(_tmpQuatB);
      }
      if (rig.lowerArmL) {
        _tmpQuatA.setFromAxisAngle(rig.lowerArmLLocalXAxis, lowerArmLX);
        _tmpQuatC.setFromAxisAngle(rig.lowerArmLLocalZAxis, lowerArmLZ);
        rig.lowerArmL.quaternion
          .copy(rig.baseLowerArmLQuat)
          .multiply(_tmpQuatA)
          .multiply(_tmpQuatC);
      }
      if (rig.lowerArmR) {
        _tmpQuatA.setFromAxisAngle(rig.lowerArmRLocalXAxis, lowerArmRX);
        _tmpQuatC.setFromAxisAngle(rig.lowerArmRLocalZAxis, lowerArmRZ);
        rig.lowerArmR.quaternion
          .copy(rig.baseLowerArmRQuat)
          .multiply(_tmpQuatA)
          .multiply(_tmpQuatC);
      }
    }

    // 3. Keep head overlays (hat, wolf ears, silencer padlock) anchored cleanly to the head
    if (headOverlayRef.current && overlayRootRef.current && headBoneRef.current) {
      headBoneRef.current.getWorldPosition(_tmpHeadPos);
      overlayRootRef.current.worldToLocal(_tmpHeadPos);

      if (headEndBoneRef.current) {
        headEndBoneRef.current.getWorldPosition(_tmpHeadEndPos);
        overlayRootRef.current.worldToLocal(_tmpHeadEndPos);
        _tmpHeadPos.lerp(_tmpHeadEndPos, 0.52);
      } else {
        // KayKit 'head' bone sits near neck base — offset up to head center
        _tmpHeadPos.y += 0.25;
      }

      if (
        Number.isFinite(_tmpHeadPos.x) &&
        Number.isFinite(_tmpHeadPos.y) &&
        Number.isFinite(_tmpHeadPos.z)
      ) {
        headOverlayRef.current.position.set(
          THREE.MathUtils.clamp(_tmpHeadPos.x, -0.5, 0.5),
          THREE.MathUtils.clamp(_tmpHeadPos.y, 0.85, 1.95),
          THREE.MathUtils.clamp(_tmpHeadPos.z, -0.5, 0.7)
        );
      }
    }
  });

  // Clean seating/standing position relative to the log seat
  const modelPosition: [number, number, number] = previewMode
    ? [0, 0, 0]
    : isSeated
      ? [0, 0.08, 0.14]
      : family === 'quaternius_animated'
        ? [0, 0, 0.32]
        : [0, 0, 0.3];

  const showHatOverlay =
    Boolean(hatStyle && hatStyle !== 'none') &&
    !(modelId === 'witch' && hatStyle === 'witch');

  const fallbackHeadY = isSeated ? 1.38 : 1.62;
  const fallbackHeadZ = previewMode ? 0.02 : isSeated ? 0.16 : 0.32;
  const mayorBadgeY = isSeated ? 1.02 : 1.24;
  const mayorBadgeZ = previewMode ? 0.24 : isSeated ? 0.38 : 0.54;

  const hatMat = assets
    ? isGhost
      ? assets.materials.ghost
      : hatDynamicMat ?? assets.materials.hair
    : null;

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

  const skinHasCape = SKIN_WITH_CAPE.has(characterSkin);

  return (
    <group ref={overlayRootRef}>
      <group position={modelPosition}>
        <group ref={modelMotionRef}>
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
      </group>

      {/* Head-anchored overlays: optional Hat, Day Wolf Ears, Silencer Padlock */}
      {assets && (
        <group
          ref={headOverlayRef}
          position={[0, fallbackHeadY, fallbackHeadZ]}
          scale={0.94}
        >
          {showHatOverlay && hatMat && (
            <HatMesh
              hatStyle={hatStyle}
              assets={assets}
              hatMat={hatMat}
              isGhost={isGhost}
              showDefaultHair={false}
            />
          )}

          {isWerewolfAlly && !isGhost && hatStyle !== 'wolf_hood' && (
            <group position={[0, 0.28, -0.02]}>
              <group position={[-0.19, 0, 0]} rotation={[0.1, 0, 0.34]}>
                <mesh
                  geometry={assets.geometries.wolfEarOuter}
                  material={assets.materials.wolfEarOuter}
                  castShadow
                />
                <mesh
                  position={[0, -0.01, 0.032]}
                  geometry={assets.geometries.wolfEarInner}
                  material={assets.materials.wolfEarInner}
                />
              </group>
              <group position={[0.19, 0, 0]} rotation={[0.1, 0, -0.34]}>
                <mesh
                  geometry={assets.geometries.wolfEarOuter}
                  material={assets.materials.wolfEarOuter}
                  castShadow
                />
                <mesh
                  position={[0, -0.01, 0.032]}
                  geometry={assets.geometries.wolfEarInner}
                  material={assets.materials.wolfEarInner}
                />
              </group>
            </group>
          )}

          {isSilenced && !isGhost && (
            <group position={[0, -0.07, 0.34]}>
              <mesh
                rotation={[0, 0, Math.PI / 4]}
                geometry={assets.geometries.padlockTape}
                material={assets.materials.padlockTape}
              />
              <mesh
                rotation={[0, 0, -Math.PI / 4]}
                geometry={assets.geometries.padlockTape}
                material={assets.materials.padlockTape}
              />
              <mesh
                position={[0, -0.02, 0.03]}
                geometry={assets.geometries.padlockBody}
                material={assets.materials.padlockBody}
              />
              <mesh
                position={[0, 0.055, 0.03]}
                geometry={assets.geometries.padlockShackle}
                material={assets.materials.padlockShackle}
              />
            </group>
          )}
        </group>
      )}

      {/* Mayor Golden Chest Badge & Crown Seal */}
      {assets && isRevealedMayor && !isGhost && (
        <group position={[0.14, mayorBadgeY, mayorBadgeZ]}>
          <mesh
            geometry={assets.geometries.mayorBadge}
            material={assets.materials.mayorBadge}
            scale={1.25}
          />
        </group>
      )}

      {/* Cosmetic Accessory (lantern, cape, aura_ember, aura_moon) */}
      {assets && !(accessory === 'cape' && skinHasCape) && (
        <group position={[0, 0, modelPosition[2]]}>
          <AccessoryMesh
            accessory={accessory}
            assets={assets}
            accentColor={shirtColor}
            isGhost={isGhost}
            reducedMotion={reducedMotion}
            seatPhase={seatPhase}
            variant={isSeated ? 'seated' : 'standing'}
          />
        </group>
      )}

      {/* Compatible AuraEffects3D Overlays ONLY (ground rings, wisps/shards, back cape — never skin head/torso armor) */}
      {assets && (
        <AuraEffects3D
          characterSkin={characterSkin}
          characterForm={characterForm}
          auraPose={auraPose}
          auraEmote={auraEmote}
          isGhost={isGhost}
          reducedMotion={reducedMotion}
          seatPhase={seatPhase}
          mode={isSeated ? 'seated_glb' : 'standing_glb'}
          showSkinCape={characterSkin !== 'none' && skinHasCape}
          centerZ={modelPosition[2]}
          bodyOffsetY={auraElevation}
        />
      )}
    </group>
  );
};

export const ModelAvatar3D = React.memo(ModelAvatar3DInner);
