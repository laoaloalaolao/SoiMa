import React, { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal, useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { VRM, VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm';
import {
  createVRMAnimationClip,
  VRMAnimation,
  VRMAnimationLoaderPlugin,
} from '@pixiv/three-vrm-animation';
import type {
  AccessoryStyle,
  AuraEmoteId,
  AuraPoseId,
  CharacterFormIndex,
  CharacterSkinId,
  HatStyle,
  PlayerAppearance,
} from '../../types/game';
import {
  getVrmTargetHeight,
  resolveVrmMotion,
  type VrmExpressionPreset,
} from './vrmAnimeModels';
import {
  getVrmCharacterProfile,
  type EyeRecolor,
  type RecolorTriplet,
  type VrmCharacterProfile,
  type VrmPropMount,
} from './vrmCharacterProfiles';
import { getRigCategory } from './threeRig/faceAndOutfitPainter';
import { ModelErrorBoundary } from './glbModels';
import { deriveScarfColor, useSceneAssets, useSharedColorMaterial } from './sceneAssets';
import { AccessoryMesh, HatMesh } from './ClassicCharacterRig';
import { AuraEffects3D } from './AuraEffects3D';

export interface VrmAvatar3DProps {
  vrmUrl: string;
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
  fallback?: React.ReactNode;
}

const FADE_DURATION = 0.25;
const CAPE_FADE_DURATION = 0.28;
const MAX_POOLED_VRMS = 10;

// Shared ArrayBuffer cache for .vrm files so multiple players sharing a VRM
// download the file once but parse independent VRM skeletons & SpringBones.
const vrmBufferCache = new Map<string, Promise<ArrayBuffer>>();

function fetchVrmBuffer(url: string): Promise<ArrayBuffer> {
  let cached = vrmBufferCache.get(url);
  if (!cached) {
    cached = fetch(url).then((res) => {
      if (!res.ok) {
        vrmBufferCache.delete(url);
        throw new Error(`Failed to fetch VRM ${url}: HTTP ${res.status}`);
      }
      return res.arrayBuffer();
    });
    vrmBufferCache.set(url, cached);
  }
  return cached;
}

interface PooledVrmEntry {
  url: string;
  vrm: VRM;
  rawHeight: number;
  minY: number;
  centerX: number;
  centerZ: number;
  originalMaterials: Map<THREE.Mesh, THREE.Material | THREE.Material[]>;
}

// Bounded LRU pool of parsed idle VRM instances for 0ms instant switching in the Lobby
// while keeping independent skeletons per simultaneous player in-game.
const idleVrmPool = new Map<string, PooledVrmEntry[]>();
const idleVrmLru: PooledVrmEntry[] = [];

function stripStrayVrmProps(root: THREE.Object3D): void {
  const toRemove: THREE.Object3D[] = [];
  root.traverse((obj) => {
    if (obj.userData && obj.userData.__vrmProp) {
      toRemove.push(obj);
    }
  });
  for (const child of toRemove) {
    child.parent?.remove(child);
  }
}

// Reusable scratch math objects (zero per-frame allocations)
const _windWorldQuat = new THREE.Quaternion();
const _windVec = new THREE.Vector3();
const _q1 = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _q3 = new THREE.Quaternion();
const _q4 = new THREE.Quaternion();
const _axis = new THREE.Vector3();

const DEG2RAD = Math.PI / 180;

const PROCEDURAL_VRM_EMOTES = new Set<AuraEmoteId>([
  'swag_walk',
  'piccolo_flex',
  'heartburn_float',
  'monarch_domain',
  'tsundere_stomp',
]);

function clamp01(x: number): number {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}

function lerpNum(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothStep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / Math.max(edge1 - edge0, 1e-6));
  return t * t * (3 - 2 * t);
}

function pulseStep(t: number, t0: number, t1: number, peak = 0.5): number {
  if (t <= t0 || t >= t1) return 0;
  const u = (t - t0) / Math.max(t1 - t0, 1e-6);
  if (u < peak) {
    const s = u / Math.max(peak, 1e-6);
    return s * s * (3 - 2 * s);
  }
  const s = (1 - u) / Math.max(1 - peak, 1e-6);
  return s * s * (3 - 2 * s);
}

interface MikuSecondaryRig {
  leftHair: THREE.Object3D[];
  rightHair: THREE.Object3D[];
  necktie: THREE.Object3D[];
  ahoge: THREE.Object3D[];
}

const mikuSecondaryRigCache = new WeakMap<THREE.Object3D, MikuSecondaryRig>();

function getMikuSecondaryRig(root: THREE.Object3D): MikuSecondaryRig {
  const cached = mikuSecondaryRigCache.get(root);
  if (cached) return cached;

  const leftHair: THREE.Object3D[] = [];
  const rightHair: THREE.Object3D[] = [];
  const necktie: THREE.Object3D[] = [];
  const ahoge: THREE.Object3D[] = [];

  root.traverse((obj) => {
    const name = obj.name || '';
    if (/^左髪[１-９0-9]/.test(name)) leftHair.push(obj);
    else if (/^右髪[１-９0-9]/.test(name)) rightHair.push(obj);
    else if (/^ﾈｸﾀｲ[１-３1-3]/.test(name)) necktie.push(obj);
    else if (/^アホ毛[１-２1-2]/.test(name)) ahoge.push(obj);
  });

  const sortByName = (a: THREE.Object3D, b: THREE.Object3D) =>
    a.name.localeCompare(b.name);
  leftHair.sort(sortByName);
  rightHair.sort(sortByName);
  necktie.sort(sortByName);
  ahoge.sort(sortByName);

  const rig = { leftHair, rightHair, necktie, ahoge };
  mikuSecondaryRigCache.set(root, rig);
  return rig;
}

function resetMikuSecondaryBones(vrm: VRM): void {
  const rig = getMikuSecondaryRig(vrm.scene);
  for (const b of rig.leftHair) b.rotation.set(0, 0, 0);
  for (const b of rig.rightHair) b.rotation.set(0, 0, 0);
  for (const b of rig.necktie) b.rotation.set(0, 0, 0);
  for (const b of rig.ahoge) b.rotation.set(0, 0, 0);
}

function applyMikuSecondaryWind(
  vrm: VRM,
  windAmp: number,
  windSpeed: number,
  spinLag: number,
  t: number,
  reducedMotion: boolean
): void {
  const rig = getMikuSecondaryRig(vrm.scene);
  if (
    rig.leftHair.length === 0 &&
    rig.rightHair.length === 0 &&
    rig.necktie.length === 0
  ) {
    return;
  }

  if (reducedMotion) {
    resetMikuSecondaryBones(vrm);
    return;
  }

  const applyTwinTail = (bones: THREE.Object3D[], sideSign: number) => {
    for (let k = 0; k < bones.length; k++) {
      const taper = Math.max(0.24, 1 - k * 0.085);
      const rippleGain = 0.65 + k * 0.22;
      const wave = Math.sin(t * windSpeed - k * 0.68 + (sideSign < 0 ? 0.55 : 0));
      const gust =
        windAmp *
        (0.58 * Math.sin(t * windSpeed * 1.85 - k * 0.84 + sideSign * 0.45) +
          0.34 * Math.cos(t * windSpeed * 2.75 - k * 1.05));
      // VRM0: -X tilts hair backward (+Z), sideSign*Z flares outward from head
      const backLift = -(
        0.05 +
        windAmp * 0.27 * taper +
        (wave * 0.065 + gust * 0.11) * rippleGain * taper
      );
      const outFlare =
        sideSign *
        (0.04 +
          windAmp * 0.18 * taper +
          Math.abs(spinLag) * 0.18 * taper +
          wave * 0.045 * rippleGain);
      const yawLag = -spinLag * (0.14 + 0.025 * k) * taper;
      bones[k].rotation.set(
        Math.max(-0.56, Math.min(0.18, backLift)),
        yawLag,
        Math.max(-0.48, Math.min(0.48, outFlare))
      );
    }
  };

  applyTwinTail(rig.leftHair, -1);
  applyTwinTail(rig.rightHair, 1);

  for (let k = 0; k < rig.necktie.length; k++) {
    const segGain = 0.75 + k * 0.35;
    const w = Math.sin(t * windSpeed * 1.18 - k * 0.75);
    const w2 = Math.cos(t * windSpeed * 2.15 - k * 0.95);
    const fwdLift = Math.max(
      0.04,
      Math.min(0.54, 0.06 + windAmp * 0.24 * segGain + (0.5 + 0.5 * w) * 0.12 * segGain + w2 * 0.05 * windAmp)
    );
    const sway = Math.max(
      -0.38,
      Math.min(0.38, Math.cos(t * windSpeed * 0.95 - k * 0.6) * 0.11 * windAmp * segGain + spinLag * 0.16)
    );
    rig.necktie[k].rotation.set(fwdLift, 0, sway);
  }

  for (let k = 0; k < rig.ahoge.length; k++) {
    const bounce = Math.sin(t * windSpeed * 1.6 - k * 0.5) * (0.08 + windAmp * 0.14);
    rig.ahoge[k].rotation.set(bounce, 0, Math.cos(t * windSpeed) * 0.06);
  }
}

/**
 * Sets a normalized VRM torso/head bone using intuitive world-relative degrees:
 * `pitchFwdDeg` (+ leans forward), `tiltLeftDeg` (+ tilts toward char-left), `yawLeftDeg` (+ turns char-left).
 */
function setVrmTorsoDeg(
  node: THREE.Object3D | null | undefined,
  s: number,
  pitchFwdDeg: number,
  tiltLeftDeg = 0,
  yawLeftDeg = 0
): void {
  if (!node) return;
  _q1.setFromAxisAngle(_axis.set(1, 0, 0), -s * pitchFwdDeg * DEG2RAD);
  _q2.setFromAxisAngle(_axis.set(0, 1, 0), yawLeftDeg * DEG2RAD);
  _q3.setFromAxisAngle(_axis.set(0, 0, 1), s * tiltLeftDeg * DEG2RAD);
  node.quaternion.copy(_q3).multiply(_q2).multiply(_q1);
}

/**
 * Sets a normalized VRM upperArm bone from T-pose using anatomical degrees:
 * `downDeg` (+ lowers arm from horizontal), `fwdDeg` (+ sweeps arm forward),
 * `twistDeg` (negative twists bent elbow inward across chest), `swingDeg` (+ pendulum forward).
 */
function setVrmArmDeg(
  node: THREE.Object3D | null | undefined,
  s: number,
  side: 'L' | 'R',
  downDeg: number,
  fwdDeg = 0,
  twistDeg = 0,
  swingDeg = 0
): void {
  if (!node) return;
  const sd = side === 'L' ? 1 : -1;
  _q1.setFromAxisAngle(_axis.set(1, 0, 0), s * twistDeg * DEG2RAD);
  _q2.setFromAxisAngle(_axis.set(0, 0, 1), s * sd * downDeg * DEG2RAD);
  _q3.setFromAxisAngle(_axis.set(0, 1, 0), -sd * fwdDeg * DEG2RAD);
  _q4.setFromAxisAngle(_axis.set(1, 0, 0), s * swingDeg * DEG2RAD);
  node.quaternion.copy(_q4).multiply(_q3).multiply(_q2).multiply(_q1);
}

function setVrmElbowDeg(
  node: THREE.Object3D | null | undefined,
  side: 'L' | 'R',
  bendDeg: number
): void {
  if (!node) return;
  const sd = side === 'L' ? 1 : -1;
  node.quaternion.setFromAxisAngle(_axis.set(0, 1, 0), -sd * bendDeg * DEG2RAD);
}

function setVrmLegDeg(
  node: THREE.Object3D | null | undefined,
  s: number,
  side: 'L' | 'R',
  fwdDeg: number,
  outDeg = 0,
  twistDeg = 0
): void {
  if (!node) return;
  const sd = side === 'L' ? 1 : -1;
  _q1.setFromAxisAngle(_axis.set(0, 1, 0), sd * twistDeg * DEG2RAD);
  _q2.setFromAxisAngle(_axis.set(0, 0, 1), -s * sd * outDeg * DEG2RAD);
  _q3.setFromAxisAngle(_axis.set(1, 0, 0), s * fwdDeg * DEG2RAD);
  node.quaternion.copy(_q3).multiply(_q2).multiply(_q1);
}

function setVrmKneeDeg(
  node: THREE.Object3D | null | undefined,
  s: number,
  bendDeg: number
): void {
  if (!node) return;
  node.quaternion.setFromAxisAngle(_axis.set(1, 0, 0), -s * bendDeg * DEG2RAD);
}

function setVrmFootDeg(
  node: THREE.Object3D | null | undefined,
  s: number,
  pitchUpDeg: number
): void {
  if (!node) return;
  node.quaternion.setFromAxisAngle(_axis.set(1, 0, 0), s * pitchUpDeg * DEG2RAD);
}

function setVrmCrossedArms(
  vrm: VRM,
  s: number,
  sway = 0
): void {
  const h = vrm.humanoid;
  if (!h) return;
  setVrmTorsoDeg(h.getNormalizedBoneNode('leftShoulder'), s, 0, 8, 6);
  setVrmTorsoDeg(h.getNormalizedBoneNode('rightShoulder'), s, 0, -8, -6);
  setVrmArmDeg(h.getNormalizedBoneNode('leftUpperArm'), s, 'L', 57, 38, -42, 30 + sway);
  setVrmElbowDeg(h.getNormalizedBoneNode('leftLowerArm'), 'L', 108);
  setVrmArmDeg(h.getNormalizedBoneNode('rightUpperArm'), s, 'R', 64, 38, -44, 26 - sway);
  setVrmElbowDeg(h.getNormalizedBoneNode('rightLowerArm'), 'R', 108);
  setVrmTorsoDeg(h.getNormalizedBoneNode('leftHand'), s, 0, -14, 0);
  setVrmTorsoDeg(h.getNormalizedBoneNode('rightHand'), s, 0, 14, 0);
}

function setVrmHipsOffset(vrm: VRM, dx: number, dy: number, dz: number): void {
  const h = vrm.humanoid;
  if (!h) return;
  const hipsNode = h.getNormalizedBoneNode('hips');
  if (!hipsNode) return;
  const rest = h.normalizedRestPose?.hips?.position;
  const rx = rest?.[0] ?? 0;
  const ry = rest?.[1] ?? 0;
  const rz = rest?.[2] ?? 0;
  hipsNode.position.set(rx + dx, ry + dy, rz + dz);
}

function getChestOrUpperChest(h: NonNullable<VRM['humanoid']>): THREE.Object3D | null {
  return h.getNormalizedBoneNode('chest') ?? h.getNormalizedBoneNode('upperChest');
}

function setEyeGlance(vrm: VRM, s: number, yawDeg: number, pitchUpDeg = 0): void {
  const h = vrm.humanoid;
  if (!h) return;
  const lEye = h.getNormalizedBoneNode('leftEye');
  const rEye = h.getNormalizedBoneNode('rightEye');
  setVrmTorsoDeg(lEye, s, -pitchUpDeg, 0, yawDeg);
  setVrmTorsoDeg(rEye, s, -pitchUpDeg, 0, yawDeg);
}

/**
 * Applies a natural anime standing idle or iconic Aura-Farming pose directly onto
 * VRM normalized humanoid bones so avatars never T-pose or flail arms overhead in idle.
 */
function applyStandingAnimePose(
  vrm: VRM,
  auraPose: AuraPoseId,
  t: number,
  reducedMotion: boolean
): void {
  const h = vrm.humanoid;
  if (!h) return;

  // VRM 0.x normalized bones face -Z (leftArm = -X, rightArm = +X) before rotateVRM0(PI);
  // VRM 1.0 normalized bones face +Z (leftArm = +X, rightArm = -X).
  const s = vrm.meta?.metaVersion === '0' ? 1 : -1;
  const m = reducedMotion ? 0.12 : 1;
  const breath = Math.sin(t * 2.0) * m;
  const sway = Math.sin(t * 1.15) * m;
  const microHeadY = Math.sin(t * 0.72) * 3.8 * m;
  const microHeadX = Math.sin(t * 1.35) * 1.4 * m;

  const hips = h.getNormalizedBoneNode('hips');
  const spine = h.getNormalizedBoneNode('spine');
  const chest = getChestOrUpperChest(h);
  const neck = h.getNormalizedBoneNode('neck');
  const head = h.getNormalizedBoneNode('head');
  const lSh = h.getNormalizedBoneNode('leftShoulder');
  const rSh = h.getNormalizedBoneNode('rightShoulder');
  const lUA = h.getNormalizedBoneNode('leftUpperArm');
  const rUA = h.getNormalizedBoneNode('rightUpperArm');
  const lLA = h.getNormalizedBoneNode('leftLowerArm');
  const rLA = h.getNormalizedBoneNode('rightLowerArm');
  const lHa = h.getNormalizedBoneNode('leftHand');
  const rHa = h.getNormalizedBoneNode('rightHand');
  const lUL = h.getNormalizedBoneNode('leftUpperLeg');
  const rUL = h.getNormalizedBoneNode('rightUpperLeg');
  const lLL = h.getNormalizedBoneNode('leftLowerLeg');
  const rLL = h.getNormalizedBoneNode('rightLowerLeg');
  const lFt = h.getNormalizedBoneNode('leftFoot');
  const rFt = h.getNormalizedBoneNode('rightFoot');

  // Reset core spine/limb defaults cleanly
  setVrmHipsOffset(vrm, 0, 0, 0);
  setVrmTorsoDeg(hips, s, 0, 0, 0);
  if (h.getNormalizedBoneNode('chest') && h.getNormalizedBoneNode('upperChest')) {
    h.getNormalizedBoneNode('upperChest')?.rotation.set(0, 0, 0);
  }
  setVrmTorsoDeg(lSh, s, 0, 0, 0);
  setVrmTorsoDeg(rSh, s, 0, 0, 0);
  setVrmTorsoDeg(lHa, s, 0, 0, 0);
  setVrmTorsoDeg(rHa, s, 0, 0, 0);
  setVrmLegDeg(lUL, s, 'L', 0, 2, 0);
  setVrmLegDeg(rUL, s, 'R', 0, 2, 0);
  setVrmKneeDeg(lLL, s, 0);
  setVrmKneeDeg(rLL, s, 0);
  setVrmFootDeg(lFt, s, 0);
  setVrmFootDeg(rFt, s, 0);
  setEyeGlance(vrm, s, 0, 0);

  if (auraPose === 'piccolo_aura') {
    // Contrapposto Piccolo aura farming: tight non-clipping crossed arms + cold delayed side-eye
    const u = ((t * (reducedMotion ? 0.12 : 1)) % 3.0) / 3.0;
    const glance = smoothStep(0.24, 0.44, u) - smoothStep(0.76, 0.96, u);
    setVrmHipsOffset(vrm, -s * 0.015, 0, 0);
    setVrmTorsoDeg(hips, s, 0, 3.5, -16);
    setVrmTorsoDeg(spine, s, 1, -1.5, 4);
    setVrmTorsoDeg(chest, s, -2 - 0.5 * breath, -2, 8);
    setVrmTorsoDeg(neck, s, -2, -1, lerpNum(-4, 8, glance));
    setVrmTorsoDeg(head, s, -6 - 3 * glance, -2 - 2 * glance, lerpNum(-12, 18, glance));
    setEyeGlance(vrm, s, lerpNum(-3, 5, glance), 1.5);
    setVrmLegDeg(lUL, s, 'L', -10, 10, 8);
    setVrmKneeDeg(lLL, s, 14);
    setVrmFootDeg(lFt, s, -4);
    setVrmLegDeg(rUL, s, 'R', 2, 4, -4);
    setVrmKneeDeg(rLL, s, 4);
    setVrmFootDeg(rFt, s, -2);
    setVrmCrossedArms(vrm, s, 0);
    return;
  }

  if (auraPose === 'monarch_arise') {
    // Sung Jin-Woo sovereign hover + ARISE palm-down right hand
    setVrmHipsOffset(vrm, 0, 0.11 + 0.03 * breath, 0);
    setVrmTorsoDeg(hips, s, 0, 2, -8);
    setVrmTorsoDeg(spine, s, -1.5, 0, 4);
    setVrmTorsoDeg(chest, s, -4 - breath, 0, 8);
    setVrmTorsoDeg(neck, s, 3, 0, -2);
    setVrmTorsoDeg(head, s, 7.5 + breath, -2, -5 + microHeadY * 0.4);
    setVrmLegDeg(lUL, s, 'L', 14, 6, 0);
    setVrmKneeDeg(lLL, s, 26);
    setVrmFootDeg(lFt, s, -24);
    setVrmLegDeg(rUL, s, 'R', -10, 5, 0);
    setVrmKneeDeg(rLL, s, 10);
    setVrmFootDeg(rFt, s, -22);
    setVrmArmDeg(rUA, s, 'R', 34 + 3 * breath, 72, -16, 4);
    setVrmElbowDeg(rLA, 'R', 14);
    setVrmTorsoDeg(rHa, s, 26, 0, 0); // Palm angled clearly downward ("ARISE")
    setVrmArmDeg(lUA, s, 'L', 66 + 1.5 * breath, -16, -6, 0);
    setVrmElbowDeg(lLA, 'L', 22);
    return;
  }

  if (auraPose === 'uchiha_perch') {
    // True Uchiha deep crouch with bent knees, grounded feet, and right forearm atop raised right knee
    const scan = Math.sin(t * 1.45) * m;
    setVrmHipsOffset(vrm, 0, -0.205 + 0.008 * breath, 0);
    setVrmTorsoDeg(hips, s, 6, 0, -10);
    setVrmTorsoDeg(spine, s, 16 + 0.8 * breath, 0, -4);
    setVrmTorsoDeg(chest, s, 18 + breath, 0, -4);
    setVrmTorsoDeg(neck, s, -14, 0, 6 + 2 * scan);
    setVrmTorsoDeg(head, s, -16 + breath, -3, 10 + 5 * scan);
    setEyeGlance(vrm, s, -3 * scan, 2);
    setVrmLegDeg(lUL, s, 'L', -6, 20, 8);
    setVrmKneeDeg(lLL, s, 46);
    setVrmFootDeg(lFt, s, -20);
    setVrmLegDeg(rUL, s, 'R', 72, 6, 4);
    setVrmKneeDeg(rLL, s, 96);
    setVrmFootDeg(rFt, s, -26);
    setVrmTorsoDeg(rSh, s, 0, 4, 12);
    setVrmTorsoDeg(lSh, s, 0, -4, -6);
    setVrmArmDeg(rUA, s, 'R', 78, 22, -12, 52);
    setVrmElbowDeg(rLA, 'R', 18);
    setVrmTorsoDeg(rHa, s, 20, 0, 0);
    setVrmArmDeg(lUA, s, 'L', 58, -26, 8, 0);
    setVrmElbowDeg(lLA, 'L', 40);
    return;
  }

  if (auraPose === 'gargoyle_brood') {
    // Batman wide planted power stance, hunched shoulders, glaring brow, fists beside thighs
    setVrmTorsoDeg(hips, s, 0, 0, -6);
    setVrmTorsoDeg(spine, s, 6, 0, -8);
    setVrmTorsoDeg(chest, s, 8 - 1.2 * breath, 0, -5);
    setVrmTorsoDeg(neck, s, 2, 0, 5);
    setVrmTorsoDeg(head, s, -4 + breath, 0, 10);
    setVrmLegDeg(lUL, s, 'L', 5, 13, 6);
    setVrmKneeDeg(lLL, s, 12);
    setVrmFootDeg(lFt, s, -6);
    setVrmLegDeg(rUL, s, 'R', -5, 13, 6);
    setVrmKneeDeg(rLL, s, 12);
    setVrmFootDeg(rFt, s, -6);
    setVrmTorsoDeg(lSh, s, 8, -4, -8);
    setVrmTorsoDeg(rSh, s, 8, 4, 8);
    setVrmArmDeg(lUA, s, 'L', 60, -10, -14, -10);
    setVrmElbowDeg(lLA, 'L', 34);
    setVrmArmDeg(rUA, s, 'R', 60, -10, -14, -8);
    setVrmElbowDeg(rLA, 'R', 38);
    return;
  }

  if (auraPose === 'infinity_hover') {
    // Gojo Satoru effortless zero-G levitation with tucked left knee & raised Limitless right hand
    setVrmHipsOffset(vrm, 0, 0.18 + 0.045 * breath, 0);
    setVrmTorsoDeg(hips, s, 2, -7, -10);
    setVrmTorsoDeg(spine, s, -3, 3, 4);
    setVrmTorsoDeg(chest, s, -6 + 1.5 * breath, 4, 8);
    setVrmTorsoDeg(neck, s, 2, -2, 2);
    setVrmTorsoDeg(head, s, 4, -3 + 2 * breath, 4 + microHeadY * 0.4);
    setVrmLegDeg(lUL, s, 'L', 42, 12, 0);
    setVrmKneeDeg(lLL, s, 62);
    setVrmFootDeg(lFt, s, -26);
    setVrmLegDeg(rUL, s, 'R', -8, 5, 0);
    setVrmKneeDeg(rLL, s, 14);
    setVrmFootDeg(rFt, s, -28);
    setVrmArmDeg(rUA, s, 'R', -14 + 3 * breath, 56, -16, 10);
    setVrmElbowDeg(rLA, 'R', 26);
    setVrmTorsoDeg(rHa, s, -22, 0, 0);
    setVrmArmDeg(lUA, s, 'L', 58 + 2 * breath, -8, -8, 0);
    setVrmElbowDeg(lLA, 'L', 28);
    return;
  }

  // Default calm, dignified anime standing idle (arms relaxed down at sides, subtle breathing)
  setVrmTorsoDeg(spine, s, breath * 1.1, sway * 0.8, sway * 1.6);
  setVrmTorsoDeg(chest, s, breath * 0.9, 0, sway * 1.1);
  setVrmTorsoDeg(neck, s, -breath * 0.6, 0, microHeadY * 0.4);
  setVrmTorsoDeg(head, s, microHeadX, sway * 0.9, microHeadY);
  setVrmArmDeg(lUA, s, 'L', 66 - breath * 1.2, 4, -6, 0);
  setVrmElbowDeg(lLA, 'L', 14);
  setVrmArmDeg(rUA, s, 'R', 66 - breath * 1.2, 4, -6, 0);
  setVrmElbowDeg(rLA, 'R', 14);
}

const PROCEDURAL_EXPRESSION_KEYS: VrmExpressionPreset[] = [
  'happy',
  'angry',
  'surprised',
  'relaxed',
  'sad',
];

function applyExpressionWeights(
  vrm: VRM,
  weights: Partial<Record<VrmExpressionPreset, number>>
): void {
  const exp = vrm.expressionManager;
  if (!exp) return;
  for (const key of PROCEDURAL_EXPRESSION_KEYS) {
    try {
      exp.setValue(key, weights[key] ?? 0);
    } catch {
      // Ignore missing expression preset
    }
  }
}

/**
 * Drives full procedural VRM choreography + timed VRM facial expressions for the 5
 * viral dance & aura-farming emotes (`swag_walk`, `piccolo_flex`, `heartburn_float`,
 * `monarch_domain`, `tsundere_stomp`) on Hatsune Miku VRM and fallback VRMs.
 */
export function applyProceduralVrmEmote(
  vrm: VRM,
  auraEmote: AuraEmoteId,
  t: number,
  reducedMotion: boolean
): void {
  const h = vrm.humanoid;
  if (!h) return;

  const s = vrm.meta?.metaVersion === '0' ? 1 : -1;
  const effectiveT = reducedMotion ? t * 0.15 : t;

  const hips = h.getNormalizedBoneNode('hips');
  const spine = h.getNormalizedBoneNode('spine');
  const chest = getChestOrUpperChest(h);
  const neck = h.getNormalizedBoneNode('neck');
  const head = h.getNormalizedBoneNode('head');
  const lSh = h.getNormalizedBoneNode('leftShoulder');
  const rSh = h.getNormalizedBoneNode('rightShoulder');
  const lUA = h.getNormalizedBoneNode('leftUpperArm');
  const rUA = h.getNormalizedBoneNode('rightUpperArm');
  const lLA = h.getNormalizedBoneNode('leftLowerArm');
  const rLA = h.getNormalizedBoneNode('rightLowerArm');
  const lHa = h.getNormalizedBoneNode('leftHand');
  const rHa = h.getNormalizedBoneNode('rightHand');
  const lUL = h.getNormalizedBoneNode('leftUpperLeg');
  const rUL = h.getNormalizedBoneNode('rightUpperLeg');
  const lLL = h.getNormalizedBoneNode('leftLowerLeg');
  const rLL = h.getNormalizedBoneNode('rightLowerLeg');
  const lFt = h.getNormalizedBoneNode('leftFoot');
  const rFt = h.getNormalizedBoneNode('rightFoot');

  // Reset base pose cleanly
  setVrmHipsOffset(vrm, 0, 0, 0);
  setVrmTorsoDeg(hips, s, 0, 0, 0);
  if (h.getNormalizedBoneNode('chest') && h.getNormalizedBoneNode('upperChest')) {
    h.getNormalizedBoneNode('upperChest')?.rotation.set(0, 0, 0);
  }
  setVrmTorsoDeg(lSh, s, 0, 0, 0);
  setVrmTorsoDeg(rSh, s, 0, 0, 0);
  setVrmTorsoDeg(lHa, s, 0, 0, 0);
  setVrmTorsoDeg(rHa, s, 0, 0, 0);
  setEyeGlance(vrm, s, 0, 0);

  if (auraEmote === 'swag_walk') {
    // Stoic planted wide contrapposto crossed-arms aura + confident head scan & gale wind (ZERO dancing/stepping)
    const u = (effectiveT % 3.733) / 3.733;
    const ph = u * Math.PI * 2;
    const breath = Math.sin(ph);
    const scan = Math.sin(ph - 0.35);
    const swell = 0.5 - 0.5 * Math.cos(ph);

    setVrmHipsOffset(vrm, -s * (0.016 - 0.003 * breath), 0, 0);
    setVrmTorsoDeg(hips, s, 0, 3.5 + 0.6 * breath, -14);
    setVrmTorsoDeg(spine, s, -0.5 - 1.2 * breath, -1.5, 4.5);
    setVrmTorsoDeg(chest, s, -3 - 2.2 * swell, -2, 8.5);
    setVrmTorsoDeg(neck, s, -1.5 - 0.6 * breath, -1, 4 + 4.5 * scan);
    setVrmTorsoDeg(head, s, -6.5 - 1.5 * swell, -2.5 - 2 * scan, 4 + 13 * scan);
    setEyeGlance(vrm, s, -3 * scan, 1.5);

    setVrmLegDeg(lUL, s, 'L', -8, 12, 9);
    setVrmKneeDeg(lLL, s, 10);
    setVrmFootDeg(lFt, s, -4);
    setVrmLegDeg(rUL, s, 'R', 5, 8, -5);
    setVrmKneeDeg(rLL, s, 4);
    setVrmFootDeg(rFt, s, -2);

    setVrmCrossedArms(vrm, s, 0.7 * breath);

    applyExpressionWeights(vrm, {
      relaxed: 0.62,
      happy: 0.22 + 0.12 * swell,
    });
    vrm.humanoid?.update();
    return;
  }

  if (auraEmote === 'piccolo_flex') {
    // Starts 3/4 turned away (~118 deg) glancing coldly over shoulder with arms ALREADY crossed -> crisp pivot to front contrapposto dominance
    const u = (effectiveT % 3.733) / 3.733;
    const ph = u * Math.PI * 2;
    const coil = pulseStep(u, 0.22, 0.36, 0.55);
    const spinToFront = smoothStep(0.32, 0.45, u);
    const spinToBack = smoothStep(0.86, 0.99, u);
    const frontHold = spinToFront * (1 - spinToBack);
    const breath = Math.sin(ph);
    const yawDeg = lerpNum(118, -14, frontHold) + 7 * coil;

    setVrmHipsOffset(vrm, -s * 0.016 * frontHold, -0.012 * coil, 0);
    setVrmTorsoDeg(hips, s, 2 * coil, 3.2 * frontHold, yawDeg);
    setVrmTorsoDeg(spine, s, 1.5 * coil - 0.5 * frontHold, -1.5 * frontHold, 4.5 * frontHold);
    setVrmTorsoDeg(
      chest,
      s,
      -3.5 * frontHold - breath + 2 * coil,
      -2 * frontHold,
      8.5 * frontHold
    );

    const glare = smoothStep(0.03, 0.22, u) * (1 - smoothStep(0.32, 0.42, u));
    const headYaw = lerpNum(-24 - 38 * glare, 14, frontHold);
    const headPitch = lerpNum(-1 + 3 * glare, -8.5, frontHold);
    const headTilt = lerpNum(3, -3, frontHold);
    setVrmTorsoDeg(neck, s, -frontHold, 0, lerpNum(-10 - 14 * glare, 5, frontHold));
    setVrmTorsoDeg(head, s, headPitch, headTilt, headYaw);
    setEyeGlance(vrm, s, lerpNum(-4 * glare, 3, frontHold), 1.5);

    setVrmLegDeg(lUL, s, 'L', -9 * frontHold - 4 * (1 - frontHold), 12 * frontHold + 7, 9 * frontHold);
    setVrmKneeDeg(lLL, s, 6 + 7 * frontHold + 6 * coil);
    setVrmFootDeg(lFt, s, -3 - 2 * coil);
    setVrmLegDeg(rUL, s, 'R', 4 * frontHold + 2 * (1 - frontHold), 6, -4 * frontHold);
    setVrmKneeDeg(rLL, s, 4 + 6 * coil);
    setVrmFootDeg(rFt, s, -2 - 2 * coil);

    // Arms stay stoically crossed on EVERY frame
    setVrmCrossedArms(vrm, s, 0.5 * breath);

    applyExpressionWeights(vrm, {
      angry: 0.65 + 0.3 * frontHold,
    });
    vrm.humanoid?.update();
    return;
  }

  if (auraEmote === 'heartburn_float') {
    // Slow zero-G crossed-arms levitation + staggered floating legs + updraft
    const u = (effectiveT % 5.2) / 5.2;
    const ph = u * Math.PI * 2;
    const bob = -Math.cos(ph);
    const drift = Math.sin(ph);

    setVrmHipsOffset(vrm, s * 0.016 * drift, 0.22 + 0.055 * bob, 0);
    setVrmTorsoDeg(hips, s, -3.5 - 2 * bob, 2.8 * drift, -9 + 3.5 * drift);
    setVrmTorsoDeg(spine, s, -4.5 - 1.5 * bob, -1.8 * drift, 4);
    setVrmTorsoDeg(chest, s, -6.5 - 2 * bob, -2 * drift, 5.5);
    setVrmTorsoDeg(neck, s, -2.5 - bob, 0, 2.5);
    setVrmTorsoDeg(head, s, -7.5 + 2 * bob, -3.5 * Math.cos(ph), 5 + 4.5 * drift);

    setVrmLegDeg(rUL, s, 'R', 24 + 5 * drift, 7, 0);
    setVrmKneeDeg(rLL, s, 44 + 6 * drift);
    setVrmFootDeg(rFt, s, -28);
    setVrmLegDeg(lUL, s, 'L', -10 + 4 * Math.cos(ph), 6, 0);
    setVrmKneeDeg(lLL, s, 14 + 4 * Math.cos(ph));
    setVrmFootDeg(lFt, s, -24);

    setVrmCrossedArms(vrm, s, 0.7 * drift);

    applyExpressionWeights(vrm, {
      relaxed: 0.82,
    });
    vrm.humanoid?.update();
    return;
  }

  if (auraEmote === 'monarch_domain') {
    // Commanding elevated crossed-arms hover + aura surge chest expansion & downward sovereign gaze
    const u = (effectiveT % 5.2) / 5.2;
    const ph = u * Math.PI * 2;
    const bob = Math.sin(ph);
    const surge = Math.pow(0.5 - 0.5 * Math.cos(ph * 2), 1.35);

    setVrmHipsOffset(vrm, 0, 0.14 + 0.04 * bob, 0);
    setVrmTorsoDeg(hips, s, -2 - 1.5 * surge, 2.5, -10);
    setVrmTorsoDeg(spine, s, -3 - 2.5 * surge, -1, 4.5);
    setVrmTorsoDeg(chest, s, -5.5 - 5 * surge - bob, -1.5, 7.5);
    setVrmTorsoDeg(neck, s, 3.5 + 1.5 * surge, 0, -2);
    setVrmTorsoDeg(head, s, 8 + 3 * surge + bob, -2.5, -3 + 4 * Math.cos(ph));

    setVrmLegDeg(lUL, s, 'L', 16 + 3 * surge, 7, 0);
    setVrmKneeDeg(lLL, s, 28 + 4 * surge);
    setVrmFootDeg(lFt, s, -26);
    setVrmLegDeg(rUL, s, 'R', -10 - 2 * surge, 6, 0);
    setVrmKneeDeg(rLL, s, 12);
    setVrmFootDeg(rFt, s, -24);

    setVrmCrossedArms(vrm, s, 0.45 * surge);

    applyExpressionWeights(vrm, {
      angry: 0.62 + 0.34 * surge,
      relaxed: 0.25 * (1 - surge),
    });
    vrm.humanoid?.update();
    return;
  }

  if (auraEmote === 'tsundere_stomp') {
    // 4 bars / 16 beats @ 155 BPM (6.20s cycle):
    // Bar 1: Flustered double-step (surprised)
    // Bar 2: Akimbo hands-on-hips + R heavy stomp + L counter-stomp (angry)
    // Bar 3: 102° pivot away + crossed arms "HMPH!" (angry)
    // Bar 4: Over-shoulder peek-back (happy/surprised) -> caught hop (surprised)
    const u = (effectiveT % 6.2) / 6.2;
    const ph = u * Math.PI * 2;

    const b1 = 1 - smoothStep(0.24, 0.265, u) + smoothStep(0.955, 1.0, u);
    const b2 = smoothStep(0.24, 0.265, u) * (1 - smoothStep(0.49, 0.515, u));

    const b1Beat = Math.pow(0.5 - 0.5 * Math.cos(16 * ph), 1.6);
    const b1Sway = Math.sin(8 * ph);

    const rKneeUp = pulseStep(u, 0.305, 0.39, 0.72);
    const rStomp = pulseStep(u, 0.382, 0.425, 0.3);
    const lKneeUp = pulseStep(u, 0.42, 0.462, 0.55);
    const lStomp = pulseStep(u, 0.455, 0.495, 0.3);
    const headShake =
      smoothStep(0.38, 0.41, u) *
      (1 - smoothStep(0.48, 0.505, u)) *
      Math.sin(((u - 0.38) / 0.11) * 4 * Math.PI);

    const pivotAway = smoothStep(0.505, 0.565, u);
    const pivotBack = smoothStep(0.845, 0.905, u);
    const awayHold = pivotAway * (1 - pivotBack);

    const peek = smoothStep(0.755, 0.835, u) * (1 - smoothStep(0.855, 0.905, u));
    const hop = pulseStep(u, 0.852, 0.945, 0.45);
    const land = pulseStep(u, 0.935, 0.995, 0.35);

    const rootYaw = 102 * awayHold;

    const lFwd =
      b1 * (16 * Math.max(0, b1Sway)) +
      b2 * (46 * lKneeUp - 4 * rKneeUp) +
      awayHold * -6 +
      hop * 24;
    const rFwd =
      b1 * (16 * Math.max(0, -b1Sway)) +
      b2 * (64 * rKneeUp + 12 * rStomp) +
      awayHold * 2 +
      hop * 24;
    const lOut = 5 + b2 * (5 * rKneeUp) + awayHold * 5;
    const rOut = 5 + b2 * (4 * rKneeUp) + awayHold * 2;
    const lKnee =
      8 +
      b1 * (14 * b1Beat + 20 * Math.max(0, b1Sway)) +
      b2 * (68 * lKneeUp + 18 * lStomp + 14 * rStomp) +
      hop * 36 +
      land * 18;
    const rKnee =
      8 +
      b1 * (14 * b1Beat + 20 * Math.max(0, -b1Sway)) +
      b2 * (94 * rKneeUp + 26 * rStomp + 10 * lStomp) +
      hop * 36 +
      land * 18;
    const lFoot = -lKnee * 0.45 + b2 * (12 * lKneeUp) - hop * 20;
    const rFoot = -rKnee * 0.45 + b2 * (16 * rKneeUp) - hop * 20;

    // Ground hips cleanly during knee bends & stomps, lift on Bar 4 caught hop
    const crouchDrop = -0.028 * (b1 * b1Beat + rStomp + lStomp + land) - 0.015 * b1;
    setVrmHipsOffset(vrm, s * b1 * 0.028 * b1Sway, crouchDrop + 0.065 * hop, 0);

    setVrmTorsoDeg(
      hips,
      s,
      4.5 * (rStomp + lStomp) + 6 * land,
      b1 * (5.5 * b1Sway) + awayHold * 2.5,
      rootYaw + b1 * (-8 * b1Sway) - awayHold * 6
    );
    setVrmTorsoDeg(
      spine,
      s,
      5 * rStomp - 3 * awayHold + 5 * hop,
      -3 * b1 * b1Sway,
      4 * awayHold
    );
    setVrmTorsoDeg(
      chest,
      s,
      7 * rStomp - 4 * awayHold + 6 * hop,
      -4 * b1 * b1Sway,
      b1 * 6 * b1Sway + 4 * awayHold
    );

    const hmphW = awayHold * (1 - peek) * (1 - hop);
    const hdPitch =
      b1 * (-4 + 4 * b1Beat) +
      b2 * (6 * rStomp - 4) +
      hmphW * -20 +
      peek * 5 +
      hop * -6;
    const hdTilt = b1 * (-4 * b1Sway) + hmphW * 4 + peek * 8;
    const hdYaw =
      b1 * (-6 * b1Sway) +
      20 * headShake +
      hmphW * 14 +
      peek * -72 +
      hop * 6;
    setVrmTorsoDeg(neck, s, hdPitch * 0.3, hdTilt * 0.2, hmphW * 5 + peek * -24);
    setVrmTorsoDeg(head, s, hdPitch * 0.7, hdTilt * 0.8, hdYaw);
    setEyeGlance(vrm, s, peek * -4 + hmphW * 3, hmphW * 2);

    setVrmLegDeg(lUL, s, 'L', lFwd, lOut, 3 * awayHold);
    setVrmKneeDeg(lLL, s, lKnee);
    setVrmFootDeg(lFt, s, lFoot);
    setVrmLegDeg(rUL, s, 'R', rFwd, rOut, -3 * awayHold);
    setVrmKneeDeg(rLL, s, rKnee);
    setVrmFootDeg(rFt, s, rFoot);

    const crossW = smoothStep(0.54, 0.59, u) * (1 - smoothStep(0.845, 0.885, u));
    const hipsW = smoothStep(0.245, 0.285, u) * (1 - smoothStep(0.495, 0.545, u));
    const flusterW = pulseStep(u, 0.845, 0.945, 0.38);
    const fistW = Math.max(0, 1 - hipsW - crossW - flusterW);

    if (crossW > 0.95) {
      setVrmCrossedArms(vrm, s, 0);
    } else {
      const pump = Math.sin(16 * ph);
      const lDown =
        (46 - 7 * pump) * fistW + 44 * hipsW + 57 * crossW + 36 * flusterW;
      const rDown =
        (46 + 7 * pump) * fistW + 44 * hipsW + 64 * crossW + 36 * flusterW;
      const fwdA =
        28 * fistW + -14 * hipsW + 38 * crossW + 22 * flusterW;
      const tw =
        -12 * fistW + -65 * hipsW + -42 * crossW + -16 * flusterW;
      const le =
        (94 + 10 * pump) * fistW + 78 * hipsW + 108 * crossW + 76 * flusterW;
      const re =
        (94 - 10 * pump) * fistW + 78 * hipsW + 108 * crossW + 76 * flusterW;

      setVrmTorsoDeg(lSh, s, 0, 8 * crossW - 4 * hipsW, 6 * crossW);
      setVrmTorsoDeg(rSh, s, 0, -8 * crossW + 4 * hipsW, -6 * crossW);
      setVrmArmDeg(
        lUA,
        s,
        'L',
        lDown,
        fwdA,
        tw,
        6 * fistW + 30 * crossW + 10 * flusterW
      );
      setVrmElbowDeg(lLA, 'L', le);
      setVrmArmDeg(
        rUA,
        s,
        'R',
        rDown,
        fwdA,
        tw,
        6 * fistW + 26 * crossW + 10 * flusterW
      );
      setVrmElbowDeg(rLA, 'R', re);
    }

    // Timed VRM facial expressions across all 4 bars
    if (u < 0.25) {
      applyExpressionWeights(vrm, { surprised: 0.8 });
    } else if (u < 0.75) {
      applyExpressionWeights(vrm, { angry: u < 0.5 ? 0.85 : 0.94 });
    } else if (peek > 0.15) {
      applyExpressionWeights(vrm, {
        happy: 0.65 * peek,
        surprised: 0.32 * peek,
        angry: 0.25 * (1 - peek),
      });
    } else if (hop > 0.08) {
      applyExpressionWeights(vrm, {
        surprised: 0.92 * Math.min(1, hop * 1.4),
        happy: 0.25,
      });
    } else {
      applyExpressionWeights(vrm, { happy: 0.45, surprised: 0.4 });
    }

    vrm.humanoid?.update();
    return;
  }

  // Fallback for any other emote if invoked directly
  applyStandingAnimePose(vrm, 'none', t, reducedMotion);
}

function resetVrmEntryToCleanBase(entry: PooledVrmEntry): void {
  stripStrayVrmProps(entry.vrm.scene);

  entry.originalMaterials.forEach((origMat, mesh) => {
    mesh.material = origMat;
    mesh.visible = true;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  });

  try {
    entry.vrm.humanoid?.resetNormalizedPose();
    applyStandingAnimePose(entry.vrm, 'none', 0, true);
    resetMikuSecondaryBones(entry.vrm);
    entry.vrm.humanoid?.update();
  } catch {
    // Ignore on partial rigs
  }

  const exp = entry.vrm.expressionManager;
  if (exp) {
    for (const preset of ['happy', 'angry', 'surprised', 'relaxed', 'sad', 'blink', 'aa', 'oh']) {
      try {
        exp.setValue(preset, 0);
      } catch {
        // Ignore missing preset
      }
    }
  }

  const sbm = entry.vrm.springBoneManager;
  if (sbm) {
    for (const joint of sbm.joints) {
      if (joint.settings?.gravityDir) {
        joint.settings.gravityDir.set(0, -1, 0);
      }
    }
  }
}

function acquirePooledVrm(url: string): PooledVrmEntry | null {
  const bucket = idleVrmPool.get(url);
  if (!bucket || bucket.length === 0) return null;
  const entry = bucket.pop()!;
  if (bucket.length === 0) {
    idleVrmPool.delete(url);
  }
  const lruIdx = idleVrmLru.indexOf(entry);
  if (lruIdx >= 0) {
    idleVrmLru.splice(lruIdx, 1);
  }
  resetVrmEntryToCleanBase(entry);
  return entry;
}

function releasePooledVrm(entry: PooledVrmEntry): void {
  resetVrmEntryToCleanBase(entry);
  let bucket = idleVrmPool.get(entry.url);
  if (!bucket) {
    bucket = [];
    idleVrmPool.set(entry.url, bucket);
  }
  bucket.push(entry);
  idleVrmLru.push(entry);

  while (idleVrmLru.length > MAX_POOLED_VRMS) {
    const oldest = idleVrmLru.shift();
    if (!oldest) break;
    const oldestBucket = idleVrmPool.get(oldest.url);
    if (oldestBucket) {
      const idx = oldestBucket.indexOf(oldest);
      if (idx >= 0) oldestBucket.splice(idx, 1);
      if (oldestBucket.length === 0) idleVrmPool.delete(oldest.url);
    }
    try {
      VRMUtils.deepDispose(oldest.vrm.scene);
    } catch {
      // Ignore disposal errors on context loss
    }
  }
}

async function parseFreshVrmEntry(
  url: string,
  isCancelled?: () => boolean
): Promise<PooledVrmEntry | null> {
  const buf = await fetchVrmBuffer(url);
  // Skip expensive main-thread GLTF parsing if user already clicked another character
  if (isCancelled?.()) return null;

  const loader = new GLTFLoader();
  loader.register((parser) => new VRMLoaderPlugin(parser));

  const gltf = await new Promise<{ userData: Record<string, unknown> }>(
    (resolve, reject) => {
      loader.parse(buf.slice(0), '', resolve, reject);
    }
  );

  const vrm = gltf.userData?.vrm as VRM | undefined;
  if (!vrm) {
    throw new Error(`No VRM extension found in ${url}`);
  }

  // Rotate VRM 0.x models so they face +Z forward toward the camera
  VRMUtils.rotateVRM0(vrm);

  const originalMaterials = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
  vrm.scene.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      originalMaterials.set(mesh, mesh.material);
    }
  });

  vrm.scene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(vrm.scene);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  // Immediately seat natural standing idle pose so frame 0 never shows T-pose
  try {
    applyStandingAnimePose(vrm, 'none', 0, true);
    vrm.humanoid?.update();
  } catch {
    // Ignore on partial rigs
  }

  const rawHeight = Number.isFinite(size.y) && size.y > 0.1 ? size.y : 1.6;
  return {
    url,
    vrm,
    rawHeight,
    minY: box.min.y,
    centerX: center.x,
    centerZ: center.z,
    originalMaterials,
  };
}

// Shared parsed VRMAnimation cache for .vrma files
const vrmaCache = new Map<string, Promise<VRMAnimation | null>>();

function loadVrmAnimation(url: string): Promise<VRMAnimation | null> {
  let cached = vrmaCache.get(url);
  if (!cached) {
    const loader = new GLTFLoader();
    loader.register((parser) => new VRMAnimationLoaderPlugin(parser));
    cached = loader
      .loadAsync(url)
      .then((gltf) => {
        const list = gltf.userData?.vrmAnimations as VRMAnimation[] | undefined;
        return list && list.length > 0 ? list[0] : null;
      })
      .catch(() => {
        vrmaCache.delete(url);
        return null;
      });
    vrmaCache.set(url, cached);
  }
  return cached;
}

// Module-level caches for fast LUT-based texture recoloring.
// Static roster textures are naturally bounded by the 26 character profiles;
// dynamic villager (skin='none') textures use an LRU-bounded cache with ref-safe eviction.
const MAX_DYNAMIC_RECOLOR_TEX = 24;
const staticRecoloredTexCache = new Map<string, THREE.CanvasTexture>();
const dynamicRecoloredTexCache = new Map<string, THREE.CanvasTexture>();
const activeRecoloredTexRefs = new Map<THREE.CanvasTexture, number>();
const tripletLutCache = new Map<string, Uint8Array>();

function isDynamicRecolorKey(cacheKey: string): boolean {
  return cacheKey.includes('_none_');
}

function getCachedRecoloredTex(cacheKey: string): THREE.CanvasTexture | undefined {
  if (isDynamicRecolorKey(cacheKey)) {
    const hit = dynamicRecoloredTexCache.get(cacheKey);
    if (hit) {
      // Refresh LRU recency
      dynamicRecoloredTexCache.delete(cacheKey);
      dynamicRecoloredTexCache.set(cacheKey, hit);
    }
    return hit;
  }
  return staticRecoloredTexCache.get(cacheKey);
}

function setCachedRecoloredTex(cacheKey: string, tex: THREE.CanvasTexture): void {
  if (!isDynamicRecolorKey(cacheKey)) {
    staticRecoloredTexCache.set(cacheKey, tex);
    return;
  }
  dynamicRecoloredTexCache.set(cacheKey, tex);
  if (dynamicRecoloredTexCache.size > MAX_DYNAMIC_RECOLOR_TEX) {
    for (const [oldKey, oldTex] of dynamicRecoloredTexCache) {
      if (dynamicRecoloredTexCache.size <= MAX_DYNAMIC_RECOLOR_TEX) break;
      if (oldKey === cacheKey) continue;
      if ((activeRecoloredTexRefs.get(oldTex) ?? 0) > 0) continue;
      dynamicRecoloredTexCache.delete(oldKey);
      oldTex.dispose();
    }
  }
}

function retainRecoloredTex(tex: THREE.CanvasTexture): void {
  activeRecoloredTexRefs.set(tex, (activeRecoloredTexRefs.get(tex) ?? 0) + 1);
}

function releaseRecoloredTex(tex: THREE.CanvasTexture): void {
  const next = (activeRecoloredTexRefs.get(tex) ?? 1) - 1;
  if (next <= 0) {
    activeRecoloredTexRefs.delete(tex);
  } else {
    activeRecoloredTexRefs.set(tex, next);
  }
}

function hexToRgb(hex: string): [number, number, number] {
  const c = new THREE.Color(hex);
  return [
    Math.round(c.r * 255),
    Math.round(c.g * 255),
    Math.round(c.b * 255),
  ];
}

function getTripletLut(palette: RecolorTriplet): Uint8Array {
  const key = `${palette.dark}_${palette.mid}_${palette.light}`;
  const cached = tripletLutCache.get(key);
  if (cached) return cached;

  const lut = new Uint8Array(256 * 3);
  const [dr, dg, db] = hexToRgb(palette.dark);
  const [mr, mg, mb] = hexToRgb(palette.mid);
  const [lr, lg, lb] = hexToRgb(palette.light);

  for (let i = 0; i < 256; i++) {
    const lum = i / 255;
    let r: number;
    let g: number;
    let b: number;
    if (lum < 0.5) {
      const t = lum * 2;
      r = dr + (mr - dr) * t;
      g = dg + (mg - dg) * t;
      b = db + (mb - db) * t;
    } else {
      const t = (lum - 0.5) * 2;
      r = mr + (lr - mr) * t;
      g = mg + (lg - mg) * t;
      b = mb + (lb - mb) * t;
    }
    lut[i * 3] = Math.min(255, Math.max(0, Math.round(r)));
    lut[i * 3 + 1] = Math.min(255, Math.max(0, Math.round(g)));
    lut[i * 3 + 2] = Math.min(255, Math.max(0, Math.round(b)));
  }

  tripletLutCache.set(key, lut);
  return lut;
}

function recolorTextureLuminance(
  srcTex: THREE.Texture,
  palette: RecolorTriplet,
  cacheKey: string
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const cached = getCachedRecoloredTex(cacheKey);
  if (cached) return cached;

  const img = srcTex.image as HTMLImageElement | HTMLCanvasElement | ImageBitmap | undefined;
  if (!img) return null;

  const rawW = (img as HTMLImageElement).naturalWidth || img.width || 256;
  const rawH = (img as HTMLImageElement).naturalHeight || img.height || 256;
  // 256px max keeps cel-shaded anime textures crisp while running 4x faster on CPU
  const maxDim = 256;
  const scale = Math.min(1, maxDim / Math.max(rawW, rawH));
  const w = Math.max(1, Math.round(rawW * scale));
  const h = Math.max(1, Math.round(rawH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  try {
    ctx.drawImage(img as CanvasImageSource, 0, 0, w, h);
    const imgData = ctx.getImageData(0, 0, w, h);
    const d = imgData.data;

    const lut = getTripletLut(palette);
    const tipRgb = palette.tipColor ? hexToRgb(palette.tipColor) : null;
    const tipStartY = h * 0.65;
    const tipInvSpan = 1 / (h * 0.28);

    for (let y = 0; y < h; y++) {
      const tipBlend = tipRgb && y > tipStartY ? Math.min(1, (y - tipStartY) * tipInvSpan) : 0;
      const rowOff = y * w * 4;
      for (let x = 0; x < w; x++) {
        const idx = rowOff + (x << 2);
        if (d[idx + 3] === 0) continue;

        const lumIdx = (77 * d[idx] + 150 * d[idx + 1] + 29 * d[idx + 2]) >> 8;
        const lutBase = lumIdx * 3;
        let r = lut[lutBase];
        let g = lut[lutBase + 1];
        let b = lut[lutBase + 2];

        if (tipRgb && tipBlend > 0) {
          r = Math.round(r + (tipRgb[0] - r) * tipBlend);
          g = Math.round(g + (tipRgb[1] - g) * tipBlend);
          b = Math.round(b + (tipRgb[2] - b) * tipBlend);
        }

        d[idx] = r;
        d[idx + 1] = g;
        d[idx + 2] = b;
      }
    }
    ctx.putImageData(imgData, 0, 0);
  } catch {
    return null;
  }

  const out = new THREE.CanvasTexture(canvas);
  out.colorSpace = THREE.SRGBColorSpace;
  out.flipY = srcTex.flipY;
  out.wrapS = srcTex.wrapS;
  out.wrapT = srcTex.wrapT;
  out.needsUpdate = true;
  setCachedRecoloredTex(cacheKey, out);
  return out;
}

function recolorEyeTexture(
  srcTex: THREE.Texture,
  eye: EyeRecolor,
  cacheKey: string
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const cached = getCachedRecoloredTex(cacheKey);
  if (cached) return cached;

  const img = srcTex.image as HTMLImageElement | HTMLCanvasElement | ImageBitmap | undefined;
  if (!img) return null;

  const rawW = (img as HTMLImageElement).naturalWidth || img.width || 256;
  const rawH = (img as HTMLImageElement).naturalHeight || img.height || 256;
  const maxDim = 256;
  const scale = Math.min(1, maxDim / Math.max(rawW, rawH));
  const w = Math.max(1, Math.round(rawW * scale));
  const h = Math.max(1, Math.round(rawH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  try {
    ctx.drawImage(img as CanvasImageSource, 0, 0, w, h);
    const imgData = ctx.getImageData(0, 0, w, h);
    const d = imgData.data;

    const [lr, lg, lb] = hexToRgb(eye.color);
    const [rr, rg, rb] = hexToRgb(eye.rightColor ?? eye.color);
    const halfW = w * 0.5;
    const hasRight = Boolean(eye.rightColor);

    let rMinX = w;
    let rMaxX = 0;
    let rMinY = h;
    let rMaxY = 0;

    for (let y = 0; y < h; y++) {
      const rowOff = y * w * 4;
      for (let x = 0; x < w; x++) {
        const idx = rowOff + (x << 2);
        const alpha = d[idx + 3];
        if (alpha === 0) continue;

        const useRight = hasRight && x >= halfW;
        if (useRight && alpha > 128) {
          if (x < rMinX) rMinX = x;
          if (x > rMaxX) rMaxX = x;
          if (y < rMinY) rMinY = y;
          if (y > rMaxY) rMaxY = y;
        }

        const pr = d[idx];
        const pg = d[idx + 1];
        const pb = d[idx + 2];
        const lum = (77 * pr + 150 * pg + 29 * pb) / 65280;
        const maxC = Math.max(pr, pg, pb);
        const minC = Math.min(pr, pg, pb);
        const sat = maxC > 0 ? (maxC - minC) / maxC : 0;

        // Preserve bright neutral white catchlights and deep black pupils
        if ((lum > 0.88 && sat < 0.22) || lum < 0.08) continue;

        const tr = useRight ? rr : lr;
        const tg = useRight ? rg : lg;
        const tb = useRight ? rb : lb;

        // Smooth lifted luminance mapping so dark VRoid irises still render vivid target eye colors
        const normLum = Math.min(1, Math.max(0, (lum - 0.08) / 0.8));
        const intensity = eye.clockRight && useRight
          ? 0.58 + normLum * 0.62
          : 0.44 + normLum * 0.72;
        d[idx] = Math.min(255, Math.round(tr * intensity));
        d[idx + 1] = Math.min(255, Math.round(tg * intensity));
        d[idx + 2] = Math.min(255, Math.round(tb * intensity));
      }
    }
    ctx.putImageData(imgData, 0, 0);

    if (eye.clockRight) {
      // Paint Kurumi's golden Zafkiel clock dial centered on the measured right-half iris bounds
      const hasBounds = rMaxX > rMinX && rMaxY > rMinY;
      const cx = hasBounds ? (rMinX + rMaxX) * 0.5 : w * 0.75;
      const cy = hasBounds ? (rMinY + rMaxY) * 0.52 : h * 0.5;
      const rad = hasBounds
        ? Math.min(rMaxX - rMinX, rMaxY - rMinY) * 0.36
        : Math.min(w, h) * 0.14;

      ctx.save();
      // Luminous golden dial ring & 12 clock ticks
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = Math.max(1.5, rad * 0.11);
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.stroke();

      ctx.lineWidth = Math.max(1, rad * 0.08);
      for (let i = 0; i < 12; i++) {
        const ang = (i / 12) * Math.PI * 2;
        const innerR = i % 3 === 0 ? rad * 0.68 : rad * 0.78;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * innerR, cy + Math.sin(ang) * innerR);
        ctx.lineTo(cx + Math.cos(ang) * rad * 0.96, cy + Math.sin(ang) * rad * 0.96);
        ctx.stroke();
      }

      // Iconic clock hands (10:10) + center pin
      ctx.strokeStyle = '#451a03';
      ctx.lineCap = 'round';
      ctx.lineWidth = Math.max(2, rad * 0.14);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx - rad * 0.52, cy - rad * 0.36);
      ctx.stroke();

      ctx.lineWidth = Math.max(1.5, rad * 0.10);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + rad * 0.68, cy - rad * 0.44);
      ctx.stroke();

      ctx.fillStyle = '#451a03';
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(1.5, rad * 0.13), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } catch {
    return null;
  }

  const out = new THREE.CanvasTexture(canvas);
  out.colorSpace = THREE.SRGBColorSpace;
  out.flipY = srcTex.flipY;
  out.wrapS = srcTex.wrapS;
  out.wrapT = srcTex.wrapT;
  out.needsUpdate = true;
  setCachedRecoloredTex(cacheKey, out);
  return out;
}

function isHairMeshName(meshName: string): boolean {
  const lower = (meshName || '').toLowerCase();
  return lower.includes('hair');
}

function applyVrmProfileRecolor(
  entry: PooledVrmEntry,
  profile: VrmCharacterProfile,
  profileKey: string
): { clonedMaterials: THREE.Material[]; retainedTextures: THREE.CanvasTexture[] } {
  const clonedMaterials: THREE.Material[] = [];
  const retainedTextures: THREE.CanvasTexture[] = [];

  // Hide hair meshes cleanly under full head coverings (Piccolo turban, Batman cowl)
  if (profile.hideHair) {
    entry.vrm.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh && isHairMeshName(obj.name)) {
        obj.visible = false;
      }
    });
  }

  if (profile.skipRecolor) return { clonedMaterials, retainedTextures };

  // Deduplicate clones by source material so multi-primitive meshes share 1 cloned MToonMaterial
  const clonedBySrc = new Map<THREE.Material, THREE.Material>();

  const matchAndRecolor = (srcMat: THREE.Material): THREE.Material => {
    const existing = clonedBySrc.get(srcMat);
    if (existing) return existing;

    const name = (srcMat.name || '').toLowerCase();
    const std = srcMat as THREE.MeshStandardMaterial & {
      shadeColorFactor?: THREE.Color;
    };

    let triplet: RecolorTriplet | undefined;
    let isEye = false;
    let slot = '';

    if (name.includes('eyeiris') || name.includes('iris')) {
      if (profile.eye) {
        isEye = true;
        slot = 'eye';
      }
    } else if (name.includes('hair') || name.includes('facebrow') || name.includes('brow')) {
      triplet = profile.hair;
      slot = 'hair';
    } else if (
      name.includes('face_00_skin') ||
      name.includes('body_00_skin') ||
      name.includes('skin')
    ) {
      triplet = profile.skin;
      slot = 'skin';
    } else if (
      name.includes('tops') ||
      name.includes('onepiece') ||
      name.includes('jacket') ||
      name.includes('coat') ||
      name.includes('shirt')
    ) {
      triplet = profile.tops;
      slot = 'tops';
    } else if (name.includes('accessoryneck') || name.includes('neck')) {
      triplet = profile.bottoms ?? profile.tops;
      slot = 'neck';
    } else if (name.includes('bottoms') || name.includes('skirt') || name.includes('pants')) {
      triplet = profile.bottoms;
      slot = 'bottoms';
    } else if (name.includes('shoes') || name.includes('boots')) {
      triplet = profile.shoes;
      slot = 'shoes';
    }

    if (!isEye && !triplet) return srcMat;

    const cloned = srcMat.clone() as THREE.MeshStandardMaterial & {
      shadeColorFactor?: THREE.Color;
      shadeMultiplyTexture?: THREE.Texture | null;
      outlineColorFactor?: THREE.Color;
      uniformsNeedUpdate?: boolean;
    };
    clonedMaterials.push(cloned);

    if (isEye && profile.eye) {
      if (std.map) {
        const tex = recolorEyeTexture(
          std.map,
          profile.eye,
          `${profileKey}_eye_${srcMat.name}`
        );
        if (tex) {
          retainRecoloredTex(tex);
          retainedTextures.push(tex);
          cloned.map = tex;
          if ('shadeMultiplyTexture' in cloned && cloned.shadeMultiplyTexture) {
            cloned.shadeMultiplyTexture = tex;
          }
          if (cloned.color) cloned.color.set('#ffffff');
          if (cloned.shadeColorFactor && cloned.shadeColorFactor instanceof THREE.Color) {
            cloned.shadeColorFactor.set('#d2d2dc');
          }
        }
      } else if (cloned.color) {
        cloned.color.set(profile.eye.color);
      }
    } else if (triplet) {
      let replacedShadeTex = false;
      if (std.map) {
        const tex = recolorTextureLuminance(
          std.map,
          triplet,
          `${profileKey}_${slot}_${srcMat.name}`
        );
        if (tex) {
          retainRecoloredTex(tex);
          retainedTextures.push(tex);
          cloned.map = tex;
          if ('shadeMultiplyTexture' in cloned && cloned.shadeMultiplyTexture) {
            cloned.shadeMultiplyTexture = tex;
            replacedShadeTex = true;
          }
          if (cloned.color) cloned.color.set('#ffffff');
        }
      } else if (cloned.color) {
        cloned.color.set(triplet.mid);
      }
      if (cloned.shadeColorFactor && cloned.shadeColorFactor instanceof THREE.Color) {
        // When shadeMultiplyTexture already holds the LUT-recolored palette, use a clean cel-shadow factor
        // so shaded folds keep the character's true hue instead of crushing to pitch black.
        cloned.shadeColorFactor.set(replacedShadeTex ? '#b4b4c4' : triplet.dark);
      }
      // Retint VRoid's baked donor hair/cloth emissive highlight (_EmissionColor) so donor orange/yellow/blonde
      // emission never bleeds through recolored hair (e.g. Aizen, Yor, Kurumi F1, Rem, Astolfo).
      if (cloned.emissive && cloned.emissive instanceof THREE.Color) {
        const emMax = Math.max(cloned.emissive.r, cloned.emissive.g, cloned.emissive.b);
        if (emMax > 0.01) {
          if (slot === 'hair') {
            cloned.emissive.set(triplet.light).multiplyScalar(Math.min(0.24, emMax * 0.28));
          } else {
            cloned.emissive.setRGB(0, 0, 0);
          }
        }
      }
      // Align MToon outline color with the target character's dark tone (prevents donor maroon hems on dark coats).
      if (cloned.outlineColorFactor && cloned.outlineColorFactor instanceof THREE.Color) {
        cloned.outlineColorFactor.set(triplet.dark);
      }
    }

    if ('uniformsNeedUpdate' in cloned) {
      cloned.uniformsNeedUpdate = true;
    }
    cloned.needsUpdate = true;
    clonedBySrc.set(srcMat, cloned);
    return cloned;
  };

  entry.originalMaterials.forEach((origMat, mesh) => {
    if (!mesh.visible) return;
    if (Array.isArray(origMat)) {
      mesh.material = origMat.map(matchAndRecolor);
    } else if (origMat) {
      mesh.material = matchAndRecolor(origMat);
    }
  });

  return { clonedMaterials, retainedTextures };
}

/**
 * Lightweight zero-GLB loading placeholder rendered briefly ONLY on cold VRM fetch.
 * Never flashes the old low-poly Blender or procedural models during switching.
 */
const VrmLoadingPlaceholder: React.FC<{ reducedMotion?: boolean }> = React.memo(
  ({ reducedMotion = false }) => {
    const ringRef = useRef<THREE.Mesh>(null);
    useFrame((state) => {
      if (reducedMotion || !ringRef.current) return;
      ringRef.current.rotation.z = state.clock.elapsedTime * 2.4;
    });
    return (
      <group position={[0, 0.04, 0]}>
        <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.38, 0.46, 28]} />
          <meshBasicMaterial
            color="#38bdf8"
            transparent
            opacity={0.55}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
      </group>
    );
  }
);

interface VrmBonePropProps {
  vrm: VRM;
  prop: VrmPropMount;
  isGhost: boolean;
  capeStorm: boolean;
  reducedMotion: boolean;
  seatPhase: number;
}

function findCapeClip(
  clips: THREE.AnimationClip[],
  preferStorm: boolean
): THREE.AnimationClip | null {
  if (!clips || clips.length === 0) return null;
  if (preferStorm) {
    const storm = clips.find((c) => c.name === 'AN_Cape_Storm');
    if (storm) return storm;
  }
  const flow = clips.find((c) => c.name === 'AN_Cape_Flow');
  return flow ?? clips[0] ?? null;
}

const VrmBonePropInner: React.FC<VrmBonePropProps> = React.memo(
  ({ vrm, prop, isGhost, capeStorm, reducedMotion, seatPhase }) => {
    const gltf = useGLTF(prop.url);
    const sceneAssets = useSceneAssets();

    const boneNode = useMemo(() => {
      return (
        vrm.humanoid?.getNormalizedBoneNode(prop.bone) ??
        vrm.humanoid?.getRawBoneNode(prop.bone) ??
        null
      );
    }, [vrm, prop.bone]);

    // Clone once per gltf.scene so AnimationMixer never resets when sceneAssets resolves
    const { clonedScene, origPropMaterials } = useMemo(() => {
      const clone = SkeletonUtils.clone(gltf.scene);
      clone.userData.__vrmProp = true;
      const origMats = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
      clone.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          mesh.frustumCulled = false;
          origMats.set(mesh, mesh.material);
        }
      });
      return { clonedScene: clone, origPropMaterials: origMats };
    }, [gltf.scene]);

    // Toggle ghost override or dynamic cloth tint (e.g. Default Villager cape) synchronously before paint
    useLayoutEffect(() => {
      const ghostMat = isGhost ? sceneAssets?.materials.ghost ?? null : null;
      const createdTints: THREE.Material[] = [];

      const resolveMat = (mat: THREE.Material): THREE.Material => {
        if (ghostMat) return ghostMat;
        if (prop.tintColor && /cloth|cape/i.test(mat.name || '') && !/clasp|gold|metal/i.test(mat.name || '')) {
          const cloned = mat.clone();
          if ('color' in cloned && cloned.color instanceof THREE.Color) {
            cloned.color.set(prop.tintColor);
          }
          cloned.needsUpdate = true;
          createdTints.push(cloned);
          return cloned;
        }
        return mat;
      };

      origPropMaterials.forEach((origMat, mesh) => {
        mesh.material = Array.isArray(origMat)
          ? origMat.map(resolveMat)
          : resolveMat(origMat);
        mesh.castShadow = !isGhost;
        mesh.receiveShadow = !isGhost;
      });

      return () => {
        for (const m of createdTints) {
          m.dispose();
        }
      };
    }, [origPropMaterials, isGhost, sceneAssets, prop.tintColor]);

    // Drive skeletal cape / floating prop animations (AN_Cape_Flow <-> AN_Cape_Storm)
    const mixerRef = useRef<THREE.AnimationMixer | null>(null);
    const activeActionRef = useRef<THREE.AnimationAction | null>(null);
    const activeClipNameRef = useRef<string | null>(null);

    const animations = gltf.animations;

    useEffect(() => {
      if (!animations || animations.length === 0) {
        mixerRef.current = null;
        activeActionRef.current = null;
        activeClipNameRef.current = null;
        return;
      }

      const mixer = new THREE.AnimationMixer(clonedScene);
      mixerRef.current = mixer;
      activeActionRef.current = null;
      activeClipNameRef.current = null;

      return () => {
        mixer.stopAllAction();
        mixer.uncacheRoot(clonedScene);
        mixerRef.current = null;
        activeActionRef.current = null;
        activeClipNameRef.current = null;
      };
    }, [clonedScene, animations]);

    useEffect(() => {
      const mixer = mixerRef.current;
      if (!mixer || !animations || animations.length === 0) return;

      const clip = findCapeClip(animations, capeStorm);
      if (!clip) return;
      if (activeClipNameRef.current === clip.name && activeActionRef.current) {
        return;
      }

      const nextAction = mixer.clipAction(clip);
      nextAction.reset();
      nextAction.setLoop(THREE.LoopRepeat, Infinity);
      nextAction.enabled = true;

      const prevAction = activeActionRef.current;
      if (prevAction && prevAction !== nextAction) {
        prevAction.fadeOut(CAPE_FADE_DURATION);
        nextAction.fadeIn(CAPE_FADE_DURATION).play();
      } else {
        nextAction.time = (Math.abs(seatPhase) * 0.53) % Math.max(clip.duration, 0.1);
        nextAction.play();
      }

      // Immediately evaluate frame 0 so the cape is already billowing on the very first rendered frame
      mixer.update(0.016);

      activeActionRef.current = nextAction;
      activeClipNameRef.current = clip.name;
    }, [clonedScene, animations, capeStorm, seatPhase, reducedMotion]);

    useFrame((_state, rawDelta) => {
      if (typeof document !== 'undefined' && document.hidden) return;
      const mixer = mixerRef.current;
      if (!mixer) return;
      const dt = Math.min(rawDelta, 0.05);
      mixer.update(reducedMotion ? dt * 0.15 : dt);
    });

    if (!boneNode) return null;

    // VRM 0.x models are rotated by PI on vrm.scene via VRMUtils.rotateVRM0(vrm),
    // so props attached to bones inside vrm.scene need a PI Y-rotation to face +Z world forward.
    const isVrm0 = vrm.meta?.metaVersion === '0';
    const baseRot = prop.rotation ?? [0, 0, 0];
    const finalRot: [number, number, number] = [
      baseRot[0],
      baseRot[1] + (isVrm0 ? Math.PI : 0),
      baseRot[2],
    ];

    return createPortal(
      <group
        userData={{ __vrmProp: true }}
        position={prop.position ?? [0, 0, 0]}
        rotation={finalRot}
        scale={prop.scale ?? 1}
      >
        <primitive object={clonedScene} />
      </group>,
      boneNode
    );
  }
);

const EXPRESSION_PRESETS: VrmExpressionPreset[] = [
  'happy',
  'angry',
  'surprised',
  'relaxed',
  'sad',
];

export const VrmAvatar3D: React.FC<VrmAvatar3DProps> = React.memo(
  ({
    vrmUrl,
    appearance,
    characterForm: propCharacterForm,
    isGhost = false,
    isWerewolfAlly = false,
    isRevealedMayor = false,
    isSilenced = false,
    isSpeaking = false,
    reducedMotion = false,
    seatPhase = 0,
    fallback = null,
  }) => {
    const sceneAssets = useSceneAssets();

    const shirtColor = appearance.shirtColor || '#2563eb';
    const skinColor = appearance.skinColor || '#f5cba7';
    const hatStyle: HatStyle = appearance.hatStyle || 'none';
    const hatColor = appearance.hatColor || '#1e293b';
    const accessory: AccessoryStyle = appearance.accessory || 'none';
    const characterSkin: CharacterSkinId = appearance.characterSkin || 'none';
    const characterForm: CharacterFormIndex =
      propCharacterForm ?? appearance.characterForm ?? 0;
    const auraPose: AuraPoseId = appearance.auraPose || 'none';
    const auraEmote: AuraEmoteId = appearance.auraEmote || 'none';

    const category = getRigCategory(characterSkin);
    const isVillager = category === 'stylized_villager';

    const targetHeight = useMemo(
      () => getVrmTargetHeight(characterSkin),
      [characterSkin]
    );
    const hatMat = useSharedColorMaterial(hatColor, 0.72, 0.05);

    const profile = useMemo(
      () =>
        getVrmCharacterProfile(
          characterSkin,
          characterForm,
          shirtColor,
          skinColor
        ),
      [characterSkin, characterForm, shirtColor, skinColor]
    );

    const profileKey = `${vrmUrl}_${characterSkin}_${characterForm}_${
      isVillager ? `${shirtColor}_${skinColor}` : 'static'
    }`;

    const effectiveProps = useMemo<VrmPropMount[]>(() => {
      if (isVillager && accessory === 'cape') {
        return [
          ...profile.props,
          {
            url: '/models/props/villager_cape.glb',
            bone: 'chest',
            animated: true,
            tintColor: deriveScarfColor(shirtColor),
          },
        ];
      }
      return profile.props;
    }, [profile.props, isVillager, accessory, shirtColor]);

    // Preload current character's signature props & animated capes in parallel with VRM fetch/parse
    useEffect(() => {
      for (const prop of effectiveProps) {
        useGLTF.preload(prop.url);
      }
    }, [effectiveProps]);

    const [loaded, setLoaded] = useState<PooledVrmEntry | null>(null);
    const [loadFailed, setLoadFailed] = useState(false);

    // Acquire VRM from bounded LRU pool synchronously before paint (0ms, zero placeholder flash!)
    // or parse fresh from shared ArrayBuffer cache (aborting before GLTFLoader.parse if superseded).
    useLayoutEffect(() => {
      let cancelled = false;
      let ownedEntry: PooledVrmEntry | null = null;
      setLoadFailed(false);

      const pooled = acquirePooledVrm(vrmUrl);
      if (pooled) {
        ownedEntry = pooled;
        setLoaded(pooled);
      } else {
        // Immediately clear previous VRM so the old model never lingers during cold fetch
        setLoaded(null);
        void parseFreshVrmEntry(vrmUrl, () => cancelled)
          .then((fresh) => {
            if (!fresh) return;
            if (cancelled) {
              releasePooledVrm(fresh);
              return;
            }
            ownedEntry = fresh;
            setLoaded(fresh);
          })
          .catch(() => {
            if (!cancelled) {
              setLoaded(null);
              setLoadFailed(true);
            }
          });
      }

      return () => {
        cancelled = true;
        if (ownedEntry) {
          releasePooledVrm(ownedEntry);
          ownedEntry = null;
        }
      };
    }, [vrmUrl]);

    // Never render or mutate a stale VRM from the previous vrmUrl even for a single frame
    const activeLoaded = loaded && loaded.url === vrmUrl ? loaded : null;

    // Compute normalized ground placement dynamically without re-parsing VRM
    const transform = useMemo(() => {
      if (!activeLoaded) return null;
      const scale = targetHeight / activeLoaded.rawHeight;
      return {
        scale,
        yOffset: -activeLoaded.minY * scale,
        centerOffsetX: -activeLoaded.centerX * scale,
        centerOffsetZ: -activeLoaded.centerZ * scale,
      };
    }, [activeLoaded, targetHeight]);

    // Apply fast LUT-based MToon texture recoloring, hideHair, & ghost override synchronously before paint
    // so pooled VRM switches and same-VRM character switches never flash 1 frame of donor/stale materials.
    useLayoutEffect(() => {
      if (!activeLoaded) return;
      const ghostMat = sceneAssets?.materials.ghost ?? null;

      // Always reset meshes cleanly to base before applying new profile
      activeLoaded.originalMaterials.forEach((origMat, mesh) => {
        mesh.material = origMat;
        mesh.visible = true;
        mesh.castShadow = !isGhost;
        mesh.receiveShadow = !isGhost;
      });

      let clonedMats: THREE.Material[] = [];
      let retainedTexs: THREE.CanvasTexture[] = [];

      if (isGhost && ghostMat) {
        if (profile.hideHair) {
          activeLoaded.vrm.scene.traverse((obj) => {
            if ((obj as THREE.Mesh).isMesh && isHairMeshName(obj.name)) {
              obj.visible = false;
            }
          });
        }
        activeLoaded.originalMaterials.forEach((origMat, mesh) => {
          if (!mesh.visible) return;
          mesh.material = Array.isArray(origMat)
            ? origMat.map(() => ghostMat)
            : ghostMat;
          mesh.castShadow = false;
          mesh.receiveShadow = false;
        });
      } else {
        const res = applyVrmProfileRecolor(activeLoaded, profile, profileKey);
        clonedMats = res.clonedMaterials;
        retainedTexs = res.retainedTextures;
      }

      return () => {
        activeLoaded.originalMaterials.forEach((origMat, mesh) => {
          mesh.material = origMat;
          mesh.visible = true;
          mesh.castShadow = true;
          mesh.receiveShadow = true;
        });
        for (const mat of clonedMats) {
          mat.dispose();
        }
        for (const tex of retainedTexs) {
          releaseRecoloredTex(tex);
        }
      };
    }, [activeLoaded, isGhost, sceneAssets, profile, profileKey]);

    // AnimationMixer + VRMA retargeting (used for Emotes & Speaking; natural standing & Aura Poses drive humanoid bones directly)
    const mixerRef = useRef<THREE.AnimationMixer | null>(null);
    const activeActionRef = useRef<THREE.AnimationAction | null>(null);
    const activeVrmaUrlRef = useRef<string | null>(null);
    const overlayGroupRef = useRef<THREE.Group>(null);
    const blinkStateRef = useRef({
      nextBlink: 3.5 + (seatPhase % 1.5),
      timer: 0,
    });
    const emoteTimeRef = useRef<number>(0);
    const prevEmoteRef = useRef<AuraEmoteId>(auraEmote);

    useEffect(() => {
      if (prevEmoteRef.current !== auraEmote) {
        emoteTimeRef.current = 0;
        prevEmoteRef.current = auraEmote;
      }
    }, [auraEmote]);

    useEffect(() => {
      if (!activeLoaded) return;
      const mixer = new THREE.AnimationMixer(activeLoaded.vrm.scene);
      mixerRef.current = mixer;
      activeActionRef.current = null;
      activeVrmaUrlRef.current = null;

      return () => {
        mixer.stopAllAction();
        mixer.uncacheRoot(activeLoaded.vrm.scene);
        mixerRef.current = null;
        activeActionRef.current = null;
        activeVrmaUrlRef.current = null;
      };
    }, [activeLoaded]);

    const motion = useMemo(
      () =>
        resolveVrmMotion({
          auraEmote,
          auraPose,
          isSpeaking,
        }),
      [auraEmote, auraPose, isSpeaking]
    );

    const isProceduralEmote = PROCEDURAL_VRM_EMOTES.has(auraEmote);
    const useVrmaClip = !isProceduralEmote && (auraEmote !== 'none' || isSpeaking);

    useEffect(() => {
      if (!activeLoaded) return;
      const mixer = mixerRef.current;
      if (!mixer) return;

      if (!useVrmaClip) {
        if (activeActionRef.current) {
          mixer.stopAllAction();
          activeActionRef.current = null;
          activeVrmaUrlRef.current = null;
          try {
            activeLoaded.vrm.humanoid?.resetNormalizedPose();
            if (isProceduralEmote) {
              applyProceduralVrmEmote(activeLoaded.vrm, auraEmote, 0, reducedMotion);
            } else {
              applyStandingAnimePose(activeLoaded.vrm, auraPose, 0, reducedMotion);
            }
            activeLoaded.vrm.humanoid?.update();
          } catch {
            // Ignore on partial rigs
          }
        }
        return;
      }

      if (activeVrmaUrlRef.current === motion.vrmaUrl && activeActionRef.current) {
        return;
      }

      let cancelled = false;
      void loadVrmAnimation(motion.vrmaUrl).then((vrmAnim) => {
        if (cancelled || !vrmAnim || mixerRef.current !== mixer) return;
        try {
          const clip = createVRMAnimationClip(vrmAnim, activeLoaded.vrm);
          const nextAction = mixer.clipAction(clip);
          nextAction.reset();
          nextAction.setLoop(THREE.LoopRepeat, Infinity);
          nextAction.enabled = true;

          const prevAction = activeActionRef.current;
          if (prevAction && prevAction !== nextAction) {
            prevAction.fadeOut(FADE_DURATION);
            nextAction.fadeIn(FADE_DURATION).play();
          } else {
            nextAction.time =
              auraEmote !== 'none'
                ? 0
                : (seatPhase * 0.41) % Math.max(clip.duration, 0.1);
            nextAction.play();
          }

          if (reducedMotion) {
            mixer.update(0.001);
          }

          activeActionRef.current = nextAction;
          activeVrmaUrlRef.current = motion.vrmaUrl;
        } catch {
          // Ignore retargeting errors on incompatible clips
        }
      });

      return () => {
        cancelled = true;
      };
    }, [
      activeLoaded,
      useVrmaClip,
      isProceduralEmote,
      auraEmote,
      auraPose,
      motion.vrmaUrl,
      seatPhase,
      reducedMotion,
    ]);

    // Per-frame standing/Aura poses, procedural/VRMA emote playback, SpringBone & Miku twin-tail wind gusts, blinking, lip-sync & overlays
    useFrame((state, rawDelta) => {
      if (typeof document !== 'undefined' && document.hidden) return;
      if (!activeLoaded) return;

      const dt = Math.min(rawDelta, 0.05);
      const t = state.clock.elapsedTime + seatPhase * 0.73;

      if (isProceduralEmote) {
        emoteTimeRef.current += dt;
        applyProceduralVrmEmote(
          activeLoaded.vrm,
          auraEmote,
          emoteTimeRef.current,
          reducedMotion
        );
      } else if (useVrmaClip && activeActionRef.current && mixerRef.current) {
        mixerRef.current.update(reducedMotion ? dt * 0.12 : dt);
      } else {
        applyStandingAnimePose(activeLoaded.vrm, auraPose, t, reducedMotion);
      }

      const exp = activeLoaded.vrm.expressionManager;
      if (exp) {
        if (!isProceduralEmote) {
          for (const preset of EXPRESSION_PRESETS) {
            exp.setValue(preset, motion.expression === preset ? 0.72 : 0);
          }
        }

        // Natural eye blink every 3.5-5s
        const blink = blinkStateRef.current;
        blink.timer += dt;
        let blinkVal = 0;
        if (blink.timer >= blink.nextBlink) {
          const elapsed = blink.timer - blink.nextBlink;
          if (elapsed < 0.14) {
            blinkVal = Math.sin((elapsed / 0.14) * Math.PI);
          } else {
            blink.timer = 0;
            blink.nextBlink = 3.5 + (Math.sin(t * 1.7) * 0.5 + 0.5) * 1.5;
          }
        }
        exp.setValue('blink', blinkVal);

        // Live WebRTC voice-chat lip-sync
        if (isSpeaking && !isSilenced) {
          const aa = Math.max(0, Math.sin(t * 15.5) * 0.55 + 0.25);
          const oh = Math.max(0, Math.cos(t * 11.2) * 0.35);
          exp.setValue('aa', aa);
          exp.setValue('oh', oh);
        } else {
          exp.setValue('aa', 0);
          exp.setValue('oh', 0);
        }
      }

      // Dynamic wind gusts & whip-lag for SpringBones and Hatsune Miku's twin-tail bone chains
      const emT = emoteTimeRef.current;
      let windAmp = motion.capeStorm ? 0.45 : 0.16;
      let windSpeed = motion.capeStorm ? 3.6 : 1.7;
      let windUpdraft = 0;
      let spinLag = 0;

      if (auraEmote === 'piccolo_flex') {
        const u = (emT % 3.733) / 3.733;
        const dropSurge = smoothStep(0.32, 0.46, u) * (1 - smoothStep(0.85, 0.99, u));
        windAmp = 0.85 + 0.60 * dropSurge;
        windSpeed = 5.8;
        windUpdraft = 0.22 + 0.26 * dropSurge;
        spinLag = -pulseStep(u, 0.31, 0.58, 0.35) * 1.25 + pulseStep(u, 0.85, 0.99, 0.45) * 0.85;
      } else if (auraEmote === 'swag_walk') {
        windAmp = 1.05 + 0.16 * Math.sin(emT * 3.4);
        windSpeed = 5.0;
        windUpdraft = 0.26;
      } else if (auraEmote === 'heartburn_float') {
        windAmp = 1.15;
        windSpeed = 3.8;
        windUpdraft = 0.42;
      } else if (auraEmote === 'monarch_domain') {
        const u = (emT % 5.2) / 5.2;
        const surge = Math.pow(0.5 - 0.5 * Math.cos(u * Math.PI * 4), 1.35);
        windAmp = 1.18 + 0.32 * surge;
        windSpeed = 5.8;
        windUpdraft = 0.34 + 0.16 * surge;
      } else if (auraEmote === 'tsundere_stomp') {
        const u = (emT % 6.2) / 6.2;
        spinLag = pulseStep(u, 0.505, 0.65, 0.35) - pulseStep(u, 0.845, 0.945, 0.45);
        windAmp = 0.28 + 0.58 * Math.abs(spinLag);
        windSpeed = 4.8;
      } else if (auraPose === 'piccolo_aura') {
        windAmp = 0.82;
        windSpeed = 5.2;
        windUpdraft = 0.24;
      } else if (auraPose === 'monarch_arise' || auraPose === 'infinity_hover') {
        windAmp = 0.56;
        windSpeed = 3.8;
        windUpdraft = 0.22;
      }

      // World-space-aligned backward wind drift on VRM SpringBone hair & skirts
      const sbm = activeLoaded.vrm.springBoneManager;
      if (sbm) {
        if (reducedMotion) {
          for (const joint of sbm.joints) {
            if (joint.settings?.gravityDir) {
              joint.settings.gravityDir.set(0, -1, 0);
            }
          }
        } else {
          const wt = isProceduralEmote ? emT : t;
          const wx = Math.sin(wt * windSpeed) * windAmp * 0.58 + spinLag * 0.35;
          const wy = -1 + windUpdraft;
          const wz = -(
            0.28 * windAmp +
            (Math.cos(wt * windSpeed * 0.85) * 0.5 + 0.5) * windAmp * 0.58
          );
          _windVec.set(wx, wy, wz).normalize();
          if (overlayGroupRef.current) {
            overlayGroupRef.current.getWorldQuaternion(_windWorldQuat);
            _windVec.applyQuaternion(_windWorldQuat);
          }
          for (const joint of sbm.joints) {
            if (joint.settings?.gravityDir) {
              joint.settings.gravityDir.copy(_windVec);
            }
          }
        }
      }

      // Direct twin-tail/necktie wind animation for Miku VRM (whose SpringBone Set is empty)
      if (!sbm || sbm.joints.size === 0) {
        applyMikuSecondaryWind(
          activeLoaded.vrm,
          windAmp,
          windSpeed,
          spinLag,
          isProceduralEmote ? emT : t,
          reducedMotion
        );
      }

      // Real SpringBone hair/ribbon/skirt physics update
      activeLoaded.vrm.update(dt);

      // Optional overlay motion ONLY for legacy VRMA emotes (procedural poses & emotes drive hips directly)
      if (overlayGroupRef.current) {
        const m = reducedMotion ? 0.15 : 1;
        if (!isProceduralEmote && useVrmaClip) {
          if (motion.overlay === 'hover') {
            overlayGroupRef.current.position.y = 0.22 + Math.sin(t * 2.4 * m) * 0.07;
            overlayGroupRef.current.rotation.y = 0;
          } else if (motion.overlay === 'spin') {
            overlayGroupRef.current.position.y = Math.abs(Math.sin(t * 4.2 * m)) * 0.06;
            overlayGroupRef.current.rotation.y = (t * 2.6 * m) % (Math.PI * 2);
          } else if (motion.overlay === 'stomp') {
            overlayGroupRef.current.position.y = Math.abs(Math.sin(t * 6.4 * m)) * 0.14;
            overlayGroupRef.current.rotation.y = 0;
          } else {
            overlayGroupRef.current.position.y = 0;
            overlayGroupRef.current.rotation.y = 0;
          }
        } else {
          overlayGroupRef.current.position.y = 0;
          overlayGroupRef.current.rotation.y = 0;
        }
      }
    });

    if (loadFailed) {
      return <>{fallback}</>;
    }

    if (!activeLoaded || !transform) {
      return <VrmLoadingPlaceholder reducedMotion={reducedMotion} />;
    }

    const headTopY = targetHeight * 0.94;
    const mouthY = targetHeight * 0.8;
    const hatY = targetHeight * 0.9;

    return (
      <group>
        <group ref={overlayGroupRef}>
          <group
            position={[
              transform.centerOffsetX,
              transform.yOffset,
              transform.centerOffsetZ,
            ]}
            scale={transform.scale}
          >
            <primitive object={activeLoaded.vrm.scene} />
          </group>

          {/* Blender Signature Character Props & Animated Flowing Capes mounted on VRM Humanoid Bones */}
          {effectiveProps.map((prop, idx) => (
            <ModelErrorBoundary
              key={`${characterSkin}_${characterForm}_${prop.url}_${prop.bone}_${idx}`}
              fallback={null}
            >
              <Suspense fallback={null}>
                <VrmBonePropInner
                  vrm={activeLoaded.vrm}
                  prop={prop}
                  isGhost={isGhost}
                  capeStorm={motion.capeStorm}
                  reducedMotion={reducedMotion}
                  seatPhase={seatPhase}
                />
              </Suspense>
            </ModelErrorBoundary>
          ))}

          {/* Default Villager Hat */}
          {sceneAssets && isVillager && hatStyle !== 'none' && hatMat && (
            <group position={[0, hatY, 0]}>
              <HatMesh
                hatStyle={hatStyle}
                assets={sceneAssets}
                hatMat={hatMat}
                isGhost={isGhost}
                showDefaultHair={false}
              />
            </group>
          )}

          {/* Revealed Mayor Crown */}
          {sceneAssets && isRevealedMayor && (
            <group position={[0, headTopY + 0.04, 0]} scale={0.9}>
              <HatMesh
                hatStyle="crown"
                assets={sceneAssets}
                hatMat={sceneAssets.materials.goldMetal}
                isGhost={isGhost}
                showDefaultHair={false}
              />
            </group>
          )}

          {/* Werewolf Ally Ears */}
          {sceneAssets && isWerewolfAlly && (
            <group position={[0, headTopY, 0]}>
              <mesh
                position={[-0.14, 0.08, 0]}
                rotation={[0, 0, 0.2]}
                geometry={sceneAssets.geometries.wolfEarOuter}
                material={
                  isGhost
                    ? sceneAssets.materials.ghost
                    : sceneAssets.materials.wolfEarOuter
                }
              />
              <mesh
                position={[0.14, 0.08, 0]}
                rotation={[0, 0, -0.2]}
                geometry={sceneAssets.geometries.wolfEarOuter}
                material={
                  isGhost
                    ? sceneAssets.materials.ghost
                    : sceneAssets.materials.wolfEarOuter
                }
              />
            </group>
          )}

          {/* Silenced Padlock */}
          {sceneAssets && isSilenced && (
            <group position={[0, mouthY, 0.3]}>
              <mesh
                geometry={sceneAssets.geometries.padlockBody}
                material={sceneAssets.materials.goldMetal}
              />
              <mesh
                position={[0, 0.06, 0]}
                geometry={sceneAssets.geometries.padlockShackle}
                material={sceneAssets.materials.lanternIron}
              />
            </group>
          )}
        </group>

        {/* Villager Non-Cape Accessories (custom 'cape' uses real 13-bone animated villager_cape.glb above) */}
        {sceneAssets && isVillager && accessory !== 'none' && accessory !== 'cape' && (
          <AccessoryMesh
            accessory={accessory}
            assets={sceneAssets}
            accentColor={shirtColor}
            isGhost={isGhost}
            reducedMotion={reducedMotion}
            seatPhase={seatPhase}
            variant="standing"
          />
        )}

        {/* Aura & Cinematic 1.1s Transformation FX */}
        <AuraEffects3D
          characterSkin={characterSkin}
          characterForm={characterForm}
          auraPose={auraPose}
          auraEmote={auraEmote}
          isGhost={isGhost}
          reducedMotion={reducedMotion}
          seatPhase={seatPhase}
          mode="classic"
          showSkinCape={false}
          hideProceduralBoo
        />
      </group>
    );
  }
);
