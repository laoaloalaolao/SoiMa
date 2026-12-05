import * as THREE from 'three';

export interface ClothWindOptions {
  elapsed: number;
  dt: number;
  windIntensity: number;
  angularVelocityY: number;
  seatPhase: number;
  reducedMotion: boolean;
}

type ClothBoneKind =
  | 'cape'
  | 'skirt'
  | 'hair_back'
  | 'hair_side'
  | 'twintail'
  | 'bowtail';

interface TrackedClothBone {
  bone: THREE.Object3D;
  kind: ClothBoneKind;
  /** 1-based chain segment index (1 = root near shoulders/waist/head). */
  segment: number;
  /** Column/radial index for phase staggering. */
  columnIndex: number;
  /** +1 for character-left (L), -1 for character-right (R), 0 for center (C). */
  sideSign: number;
  /** Precomputed bone-local outward flare axis (X, 0, Z) for radial skirts. */
  outX: number;
  outZ: number;
  /** Base quaternion written by AnimationMixer (or rest pose if unkeyed). */
  lastBaseQuat: THREE.Quaternion;
  /** Final quaternion written by applyRealtimeClothWind on the previous frame. */
  lastFinalQuat: THREE.Quaternion;
  hasApplied: boolean;
}

interface ClothWindRig {
  bones: TrackedClothBone[];
  /** Damped harmonic spring state for rotational inertia lag from angularVelocityY. */
  lagPos: number;
  lagVel: number;
}

const clothRigCache = new WeakMap<THREE.Object3D, ClothWindRig>();

// Module-level scratch objects (strictly zero per-frame allocations)
const _axisX = new THREE.Vector3(1, 0, 0);
const _axisY = new THREE.Vector3(0, 1, 0);
const _axisZ = new THREE.Vector3(0, 0, 1);
const _axisOut = new THREE.Vector3();
const _qPitch = new THREE.Quaternion();
const _qRoll = new THREE.Quaternion();
const _qYaw = new THREE.Quaternion();
const _qDelta = new THREE.Quaternion();

const SKIRT_OUTWARD_AXES: Record<
  string,
  { idx: number; outX: number; outZ: number }
> = {
  F: { idx: 0, outX: 1.0, outZ: 0.0 },
  FL: { idx: 1, outX: Math.SQRT1_2, outZ: Math.SQRT1_2 },
  L: { idx: 2, outX: 0.0, outZ: 1.0 },
  BL: { idx: 3, outX: -Math.SQRT1_2, outZ: Math.SQRT1_2 },
  B: { idx: 4, outX: -1.0, outZ: 0.0 },
  BR: { idx: 5, outX: -Math.SQRT1_2, outZ: -Math.SQRT1_2 },
  R: { idx: 6, outX: 0.0, outZ: -1.0 },
  FR: { idx: 7, outX: Math.SQRT1_2, outZ: -Math.SQRT1_2 },
};

const CAPE_RE = /^Cape_([LCR])_(\d+)$/;
const SKIRT_RE = /^Skirt_(F|FL|L|BL|B|BR|R|FR)_(\d+)$/;
const HAIR_BACK_RE = /^HairBack_(\d+)$/;
const HAIR_SIDE_RE = /^Hair_?([LR])_(\d+)$/;
const TWINTAIL_RE = /^TwinTail_([LR])_(\d+)$/;
const BOWTAIL_RE = /^BowTail_([LR])_(\d+)$/;
const HAIR_GENERIC_RE = /^Hair[A-Za-z0-9_]*_(\d+)$/;

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function quatAlmostEqual(a: THREE.Quaternion, b: THREE.Quaternion): boolean {
  return (
    Math.abs(a.x - b.x) < 1e-5 &&
    Math.abs(a.y - b.y) < 1e-5 &&
    Math.abs(a.z - b.z) < 1e-5 &&
    Math.abs(a.w - b.w) < 1e-5
  );
}

function classifyBone(obj: THREE.Object3D): TrackedClothBone | null {
  if (!(obj as THREE.Bone).isBone) return null;
  const name = obj.name;
  if (!name) return null;

  let m = CAPE_RE.exec(name);
  if (m) {
    const col = m[1];
    const seg = Math.max(1, parseInt(m[2], 10) || 1);
    const colIdx = col === 'L' ? 0 : col === 'C' ? 1 : 2;
    const sideSign = col === 'L' ? 1 : col === 'R' ? -1 : 0;
    return {
      bone: obj,
      kind: 'cape',
      segment: seg,
      columnIndex: colIdx,
      sideSign,
      outX: -1,
      outZ: 0,
      lastBaseQuat: obj.quaternion.clone(),
      lastFinalQuat: obj.quaternion.clone(),
      hasApplied: false,
    };
  }

  m = SKIRT_RE.exec(name);
  if (m) {
    const dir = SKIRT_OUTWARD_AXES[m[1]];
    const seg = Math.max(1, parseInt(m[2], 10) || 1);
    return {
      bone: obj,
      kind: 'skirt',
      segment: seg,
      columnIndex: dir.idx,
      sideSign: dir.outZ > 0.1 ? 1 : dir.outZ < -0.1 ? -1 : 0,
      outX: dir.outX,
      outZ: dir.outZ,
      lastBaseQuat: obj.quaternion.clone(),
      lastFinalQuat: obj.quaternion.clone(),
      hasApplied: false,
    };
  }

  m = TWINTAIL_RE.exec(name);
  if (m) {
    const side = m[1];
    const seg = Math.max(1, parseInt(m[2], 10) || 1);
    return {
      bone: obj,
      kind: 'twintail',
      segment: seg,
      columnIndex: side === 'L' ? 0 : 1,
      sideSign: side === 'L' ? 1 : -1,
      outX: -1,
      outZ: side === 'L' ? 1 : -1,
      lastBaseQuat: obj.quaternion.clone(),
      lastFinalQuat: obj.quaternion.clone(),
      hasApplied: false,
    };
  }

  m = HAIR_BACK_RE.exec(name);
  if (m) {
    const seg = Math.max(1, parseInt(m[1], 10) || 1);
    return {
      bone: obj,
      kind: 'hair_back',
      segment: seg,
      columnIndex: 1,
      sideSign: 0,
      outX: -1,
      outZ: 0,
      lastBaseQuat: obj.quaternion.clone(),
      lastFinalQuat: obj.quaternion.clone(),
      hasApplied: false,
    };
  }

  m = HAIR_SIDE_RE.exec(name);
  if (m) {
    const side = m[1];
    const seg = Math.max(1, parseInt(m[2], 10) || 1);
    return {
      bone: obj,
      kind: 'hair_side',
      segment: seg,
      columnIndex: side === 'L' ? 0 : 2,
      sideSign: side === 'L' ? 1 : -1,
      outX: -1,
      outZ: side === 'L' ? 1 : -1,
      lastBaseQuat: obj.quaternion.clone(),
      lastFinalQuat: obj.quaternion.clone(),
      hasApplied: false,
    };
  }

  m = BOWTAIL_RE.exec(name);
  if (m) {
    const side = m[1];
    const seg = Math.max(1, parseInt(m[2], 10) || 1);
    return {
      bone: obj,
      kind: 'bowtail',
      segment: seg,
      columnIndex: side === 'L' ? 0 : 1,
      sideSign: side === 'L' ? 1 : -1,
      outX: -1,
      outZ: side === 'L' ? 1 : -1,
      lastBaseQuat: obj.quaternion.clone(),
      lastFinalQuat: obj.quaternion.clone(),
      hasApplied: false,
    };
  }

  m = HAIR_GENERIC_RE.exec(name);
  if (m) {
    const seg = Math.max(1, parseInt(m[1], 10) || 1);
    return {
      bone: obj,
      kind: 'hair_back',
      segment: seg,
      columnIndex: 1,
      sideSign: 0,
      outX: -1,
      outZ: 0,
      lastBaseQuat: obj.quaternion.clone(),
      lastFinalQuat: obj.quaternion.clone(),
      hasApplied: false,
    };
  }

  return null;
}

function getOrBuildClothRig(root: THREE.Object3D): ClothWindRig {
  const cached = clothRigCache.get(root);
  if (cached) return cached;

  const bones: TrackedClothBone[] = [];
  root.traverse((obj) => {
    const tracked = classifyBone(obj);
    if (tracked) {
      bones.push(tracked);
    }
  });

  const rig: ClothWindRig = {
    bones,
    lagPos: 0,
    lagVel: 0,
  };
  clothRigCache.set(root, rig);
  return rig;
}

/**
 * Zero-allocation 60fps additive real-time cloth/hair spring-wave solver.
 *
 * Must be invoked immediately AFTER `mixer.update(dt)`. Uses verified Blender->glTF
 * hanging-bone local axes (local +Y down, local -X backward lift away from torso,
 * local +Z swing toward character-left, local +Y twist lag) with strict anti-clipping
 * clamps so capes, skirts, and hair never penetrate the chest or legs.
 */
export function applyRealtimeClothWind(
  root: THREE.Object3D,
  opts: ClothWindOptions
): void {
  const rig = getOrBuildClothRig(root);
  const bones = rig.bones;
  const count = bones.length;
  if (count === 0) return;

  if (opts.reducedMotion) {
    rig.lagPos = 0;
    rig.lagVel = 0;
    for (let i = 0; i < count; i++) {
      const entry = bones[i];
      if (entry.hasApplied && quatAlmostEqual(entry.bone.quaternion, entry.lastFinalQuat)) {
        entry.bone.quaternion.copy(entry.lastBaseQuat);
      }
      entry.hasApplied = false;
    }
    return;
  }

  const safeDt = clamp(opts.dt, 0.001, 0.05);
  const wind = clamp(opts.windIntensity, 0.0, 1.8);
  const phaseOffset = opts.seatPhase * 1.13;
  const t = opts.elapsed;

  // Critically/lightly-damped spring tracking drag/turn angularVelocityY
  const targetLag = clamp(opts.angularVelocityY * 0.24, -0.85, 0.85);
  const springAccel = (targetLag - rig.lagPos) * 38.0 - rig.lagVel * 9.2;
  rig.lagVel += springAccel * safeDt;
  rig.lagPos = clamp(rig.lagPos + rig.lagVel * safeDt, -0.9, 0.9);

  const lag = rig.lagPos;
  const absLag = Math.abs(lag);
  const waveSpeed = 2.6 + wind * 2.4;

  for (let i = 0; i < count; i++) {
    const entry = bones[i];
    const bone = entry.bone;

    // Preserve clean base quaternion whether the clip keyframed this bone or left it static
    if (entry.hasApplied && quatAlmostEqual(bone.quaternion, entry.lastFinalQuat)) {
      bone.quaternion.copy(entry.lastBaseQuat);
    } else {
      entry.lastBaseQuat.copy(bone.quaternion);
    }

    const k = entry.segment;
    const ci = entry.columnIndex;
    const s = entry.sideSign;

    if (entry.kind === 'cape') {
      const ph = t * waveSpeed - k * 0.92 - ci * 0.58 + phaseOffset;
      const w =
        0.58 * Math.sin(ph) +
        0.30 * Math.sin(ph * 1.83 + 0.42) +
        0.14 * Math.cos(ph * 2.89 - ci * 0.5);
      const ampScale = 0.28 + 0.72 * wind;

      // Local -X lifts cape cleanly BACKWARD off torso (k=1 strictly <= 0 to guarantee zero chest clipping)
      let pitchRad: number;
      if (k === 1) {
        const lift = wind * 0.075 + absLag * 0.11 + (0.5 + 0.5 * w) * 0.032 * ampScale;
        pitchRad = -clamp(lift, 0.0, 0.24);
      } else {
        const segAmp = k === 2 ? 0.058 : k === 3 ? 0.096 : 0.135;
        const raw = -wind * 0.024 - absLag * 0.04 * k + w * segAmp * ampScale;
        pitchRad = clamp(raw, -0.32, 0.15);
      }

      // Local +Z swings hem toward character-left (+X): trails naturally behind drag rotation
      const crossWave = Math.sin(t * (2.1 + wind * 1.4) - k * 0.78 - ci * 0.52 + phaseOffset);
      const rollRad = clamp(
        lag * (0.12 + 0.07 * k) +
          s * (wind * 0.028 * k + absLag * 0.04 * k) +
          crossWave * 0.028 * k * ampScale,
        -0.34,
        0.34
      );

      // Local +Y twist billow
      const yawWave = Math.cos(t * (2.5 + wind * 1.6) - k * 0.85 + ci * 0.65 + phaseOffset);
      const yawRad = clamp(
        lag * (0.09 + 0.045 * k) + yawWave * 0.026 * k * ampScale,
        -0.26,
        0.26
      );

      _qPitch.setFromAxisAngle(_axisX, pitchRad);
      _qRoll.setFromAxisAngle(_axisZ, rollRad);
      _qYaw.setFromAxisAngle(_axisY, yawRad);
      _qDelta.copy(_qYaw).multiply(_qRoll).multiply(_qPitch);
    } else if (entry.kind === 'skirt') {
      const ph = t * (waveSpeed * 0.92) - ci * 0.75 - k * 0.86 + phaseOffset;
      const w =
        0.60 * Math.sin(ph) +
        0.28 * Math.sin(ph * 1.79 - ci * 0.4) +
        0.12 * Math.cos(ph * 2.63);
      const ampScale = 0.25 + 0.65 * wind;
      const segAmp = k === 1 ? 0.026 : k === 2 ? 0.052 : 0.078;

      // Positive rotation around verified radial outward axis (outX, 0, outZ) flares skirt AWAY from legs
      const centrifugal = absLag * (0.055 + 0.035 * k);
      const breezeLift = 0.018 * (0.35 + wind) + (entry.outX < -0.2 ? 0.025 * wind : 0.0);
      const flareRad = clamp(breezeLift + centrifugal + w * segAmp * ampScale, -0.022, 0.22);

      // Rotational inertia swirl around local +Y
      const swirlRad = clamp(
        lag * (0.085 + 0.055 * k) +
          Math.cos(ph) * 0.018 * k * ampScale,
        -0.24,
        0.24
      );

      _axisOut.set(entry.outX, 0, entry.outZ);
      _qPitch.setFromAxisAngle(_axisOut, flareRad);
      _qYaw.setFromAxisAngle(_axisY, swirlRad);
      _qDelta.copy(_qYaw).multiply(_qPitch);
    } else if (entry.kind === 'hair_back') {
      const ph = t * (waveSpeed * 1.05) - k * 0.88 + phaseOffset;
      const w = 0.62 * Math.sin(ph) + 0.32 * Math.sin(ph * 1.9 + 0.3);
      const ampScale = 0.26 + 0.68 * wind;

      let pitchRad: number;
      if (k === 1) {
        pitchRad = -clamp(wind * 0.055 + absLag * 0.08 + (0.5 + 0.5 * w) * 0.024 * ampScale, 0.0, 0.20);
      } else {
        const segAmp = 0.035 + 0.028 * k;
        pitchRad = clamp(-wind * 0.022 + w * segAmp * ampScale, -0.26, 0.09);
      }

      const rollRad = clamp(
        lag * (0.11 + 0.055 * k) + Math.cos(ph * 0.9) * 0.026 * k * ampScale,
        -0.30,
        0.30
      );

      _qPitch.setFromAxisAngle(_axisX, pitchRad);
      _qRoll.setFromAxisAngle(_axisZ, rollRad);
      _qDelta.copy(_qRoll).multiply(_qPitch);
    } else if (entry.kind === 'twintail' || entry.kind === 'hair_side') {
      const sidePhase = s < 0 ? 0.55 : 0.0;
      const ph = t * (waveSpeed * 1.08) - k * 0.84 + sidePhase + phaseOffset;
      const w = 0.60 * Math.sin(ph) + 0.32 * Math.cos(ph * 1.85 - s * 0.4);
      const ampScale = 0.26 + 0.70 * wind;
      const segAmp = entry.kind === 'twintail' ? 0.032 + 0.026 * Math.min(k, 5) : 0.024 + 0.022 * k;

      const pitchRad = clamp(
        -wind * (k === 1 ? 0.05 : 0.02) - absLag * 0.05 + w * segAmp * ampScale,
        -0.26,
        k === 1 ? 0.02 : 0.12
      );
      const outBias = s * (wind * 0.035 + absLag * 0.09) * Math.max(0.35, 1.15 - k * 0.15);
      const rollRad = clamp(
        outBias +
          lag * (0.10 + 0.045 * k) +
          Math.sin(ph * 0.85 - s * 0.4) * 0.028 * Math.min(k, 4) * ampScale,
        -0.32,
        0.32
      );
      const yawRad = clamp(lag * (0.07 + 0.03 * k), -0.22, 0.22);

      _qPitch.setFromAxisAngle(_axisX, pitchRad);
      _qRoll.setFromAxisAngle(_axisZ, rollRad);
      _qYaw.setFromAxisAngle(_axisY, yawRad);
      _qDelta.copy(_qYaw).multiply(_qRoll).multiply(_qPitch);
    } else {
      // bowtail
      const sidePhase = s < 0 ? 0.45 : 0.0;
      const ph = t * (waveSpeed * 1.12) - k * 0.82 + sidePhase + phaseOffset;
      const w = 0.62 * Math.sin(ph) + 0.30 * Math.sin(ph * 1.9);
      const ampScale = 0.28 + 0.70 * wind;

      const pitchRad = clamp(
        -wind * 0.045 + w * (0.045 + 0.035 * k) * ampScale,
        -0.24,
        0.09
      );
      const rollRad = clamp(
        lag * (0.10 + 0.05 * k) + s * wind * 0.035 + Math.cos(ph) * 0.03 * k * ampScale,
        -0.28,
        0.28
      );

      _qPitch.setFromAxisAngle(_axisX, pitchRad);
      _qRoll.setFromAxisAngle(_axisZ, rollRad);
      _qDelta.copy(_qRoll).multiply(_qPitch);
    }

    bone.quaternion.multiply(_qDelta);
    entry.lastFinalQuat.copy(bone.quaternion);
    entry.hasApplied = true;
  }
}
