import * as THREE from 'three';

export interface ClothWindOptions {
  elapsed: number;
  dt: number;
  windIntensity: number;
  angularVelocityY: number;
  seatPhase: number;
  reducedMotion: boolean;
  /** Multiplier for cape billow drama during Aura Farming / Emotes (e.g. 1.85 for Piccolo, 1.25 for other capes). */
  capeDramaBoost?: number;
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
  /** Normalized lateral distance from spine (0 at center, ~1.2 at outer cape wings). */
  outerFactor: number;
  /** Total segments in this cloth chain (for long-cape attenuation & short-cloak boost). */
  chainLength: number;
  /** Precomputed bone-local axis that lifts cape/hair BACKWARD (-Z) or flares skirt OUTWARD. */
  localLiftAxis: THREE.Vector3;
  /** Precomputed bone-local axis that sways hem left/right (character-space +Z). */
  localSwayAxis: THREE.Vector3;
  /** Precomputed bone-local axis that twists around vertical (character-space +Y). */
  localTwistAxis: THREE.Vector3;
  /** True when using unified world-to-local precomputed axes (external models). */
  useLocalAxes: boolean;
  /** Legacy outward flare axis for procedural Blender skirts. */
  outX: number;
  outZ: number;
  /** Clean rest-pose quaternion captured before any AnimationMixer keyframes run. */
  restQuat: THREE.Quaternion;
  /** Base quaternion written by AnimationMixer (or rest pose if unkeyed). */
  lastBaseQuat: THREE.Quaternion;
  /** Final quaternion written by applyRealtimeClothWind on the previous frame. */
  lastFinalQuat: THREE.Quaternion;
  hasApplied: boolean;
}

interface ClothWindRig {
  bones: TrackedClothBone[];
  /** Damped harmonic spring state for upper-tier rotational inertia lag. */
  lagPos: number;
  lagVel: number;
  /** Softer, trailing lower-hem spring for fluid silk follow-through. */
  lagHemPos: number;
  lagHemVel: number;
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

// Strict exclusion list for external-model auto-detection (never touch core, limbs, face, front bangs, armor)
const EXTERNAL_EXCL_RE =
  /^(Root|J_Bip_)|finger|thumb|index|(?:hand|finger|f_)[_\s-]*middle|middle[_\s-]*finger|^[lr]_?middle_?\d|ring|pinky|little|palm|親指|人指|中指|薬指|小指|eye|brow|jaw|mouth|lip|tongue|tooth|ear|toe|twist|helper|repair|adj|roll|collar|paulder|spaulder|guard|sleeve|袖|肩|腕|ひじ|肘|手|足|膝|ひざ|腰|尻|胸|乳|breast|bust|butt|crotch|groin|front|bang|fhair|hair_f|f_hair|前髪|weapon|sword|pole|staff|unused|knuckle|flappy|hat/i;

const EXTERNAL_CAPE_RE =
  /cape|cloak|coat|mant|マント|コート|topshem|cloth_f|cloth_b|robe/i;
const EXTERNAL_SKIRT_RE =
  /skirt|スカート|dress|apron|ribbon|リボン|^(st|fs)_0_/i;
const EXTERNAL_HAIR_RE =
  /hair|髪|髮|辫|pony|twin|ahoge|あほ毛/i;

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

function parseSafeSegment(rawSeg: string): number | null {
  if (!rawSeg || rawSeg.startsWith('0')) return null;
  const seg = parseInt(rawSeg, 10);
  if (!Number.isFinite(seg) || seg < 1 || seg > 6) return null;
  return seg;
}

function classifyLegacyBone(obj: THREE.Object3D): TrackedClothBone | null {
  if (!(obj as THREE.Bone).isBone) return null;
  const name = obj.name;
  if (!name) return null;
  if (/^HairFront|Bang/i.test(name)) return null;

  const makeLegacy = (
    kind: ClothBoneKind,
    segment: number,
    columnIndex: number,
    sideSign: number,
    outX: number,
    outZ: number
  ): TrackedClothBone => ({
    bone: obj,
    kind,
    segment,
    columnIndex,
    sideSign,
    outerFactor: sideSign !== 0 ? 1.0 : 0.0,
    chainLength: 4,
    localLiftAxis: new THREE.Vector3(1, 0, 0),
    localSwayAxis: new THREE.Vector3(0, 0, 1),
    localTwistAxis: new THREE.Vector3(0, 1, 0),
    useLocalAxes: false,
    outX,
    outZ,
    restQuat: obj.quaternion.clone(),
    lastBaseQuat: obj.quaternion.clone(),
    lastFinalQuat: obj.quaternion.clone(),
    hasApplied: false,
  });

  let m = CAPE_RE.exec(name);
  if (m) {
    const col = m[1];
    const seg = Math.max(1, parseInt(m[2], 10) || 1);
    return makeLegacy('cape', seg, col === 'L' ? 0 : col === 'C' ? 1 : 2, col === 'L' ? 1 : col === 'R' ? -1 : 0, -1, 0);
  }

  m = SKIRT_RE.exec(name);
  if (m) {
    const dir = SKIRT_OUTWARD_AXES[m[1]];
    const seg = Math.max(1, parseInt(m[2], 10) || 1);
    return makeLegacy('skirt', seg, dir.idx, dir.outZ > 0.1 ? 1 : dir.outZ < -0.1 ? -1 : 0, dir.outX, dir.outZ);
  }

  m = TWINTAIL_RE.exec(name);
  if (m) {
    const side = m[1];
    const seg = Math.max(1, parseInt(m[2], 10) || 1);
    return makeLegacy('twintail', seg, side === 'L' ? 0 : 1, side === 'L' ? 1 : -1, -1, side === 'L' ? 1 : -1);
  }

  m = HAIR_BACK_RE.exec(name);
  if (m) {
    const seg = parseSafeSegment(m[1]);
    if (seg === null) return null;
    return makeLegacy('hair_back', seg, 1, 0, -1, 0);
  }

  m = HAIR_SIDE_RE.exec(name);
  if (m) {
    const side = m[1];
    const seg = parseSafeSegment(m[2]);
    if (seg === null) return null;
    return makeLegacy('hair_side', seg, side === 'L' ? 0 : 2, side === 'L' ? 1 : -1, -1, side === 'L' ? 1 : -1);
  }

  m = BOWTAIL_RE.exec(name);
  if (m) {
    const side = m[1];
    const seg = Math.max(1, parseInt(m[2], 10) || 1);
    return makeLegacy('bowtail', seg, side === 'L' ? 0 : 1, side === 'L' ? 1 : -1, -1, side === 'L' ? 1 : -1);
  }

  return null;
}

function getOrBuildClothRig(root: THREE.Object3D): ClothWindRig {
  const cached = clothRigCache.get(root);
  if (cached) return cached;

  root.updateMatrixWorld(true);
  const rootWorldQuat = new THREE.Quaternion();
  root.getWorldQuaternion(rootWorldQuat);
  const rootWorldInv = root.matrixWorld.clone().invert();

  // Locate character hips in root-local space for radial skirt & back-coat classification
  const hipsPos = new THREE.Vector3(0, 0.9, 0);
  root.traverse((obj) => {
    if (obj.name === 'J_Bip_C_Hips') {
      obj.getWorldPosition(hipsPos);
      hipsPos.applyMatrix4(rootWorldInv);
    }
  });

  const bones: TrackedClothBone[] = [];
  const seen = new Set<THREE.Object3D>();

  // 1. Legacy procedural Blender bones (Skirt_F_1, Cape_L_1, HairBack_1, etc.)
  root.traverse((obj) => {
    const tracked = classifyLegacyBone(obj);
    if (tracked) {
      bones.push(tracked);
      seen.add(obj);
    }
  });

  // 2. Universal External Model Cloth / Cape / Coat / Skirt / Back-Hair Chain Detector
  const allExternalCandidates: Array<{
    chain: THREE.Object3D[];
    kind: ClothBoneKind;
    rootX: number;
    rootZ: number;
  }> = [];

  const getExternalKind = (
    bone: THREE.Object3D,
    rootLocalPos: THREE.Vector3
  ): ClothBoneKind | null => {
    const name = bone.name;
    if (!name || EXTERNAL_EXCL_RE.test(name)) return null;
    if (EXTERNAL_CAPE_RE.test(name)) return 'cape';
    if (EXTERNAL_SKIRT_RE.test(name)) {
      // Back coat-tails (e.g. Jotaro/Rimuru/Sasuke back スカート behind hips) billow like capes!
      if (rootLocalPos.z < hipsPos.z - 0.015 && /スカート|coat/i.test(name)) {
        return 'cape';
      }
      return 'skirt';
    }
    if (EXTERNAL_HAIR_RE.test(name)) {
      // Only animate back/long/ponytail/braid hair — never front bangs
      if (
        rootLocalPos.z <= hipsPos.z + 0.03 ||
        /back|bhair|pony|twin|辫|ahoge|あほ毛/i.test(name)
      ) {
        return 'hair_back';
      }
    }
    return null;
  };

  const boneWorldPos = new THREE.Vector3();
  const boneWorldQuat = new THREE.Quaternion();

  const walkSingleChain = (start: THREE.Object3D): THREE.Object3D[] => {
    const chain: THREE.Object3D[] = [start];
    let cur: THREE.Object3D = start;
    while (chain.length < 8) {
      const nextBones = cur.children.filter(
        (c) => (c as THREE.Bone).isBone && !seen.has(c) && !EXTERNAL_EXCL_RE.test(c.name)
      );
      if (nextBones.length === 1) {
        chain.push(nextBones[0]);
        cur = nextBones[0];
      } else {
        break;
      }
    }
    return chain;
  };

  root.traverse((obj) => {
    if (!(obj as THREE.Bone).isBone || seen.has(obj)) return;
    if (!obj.name || EXTERNAL_EXCL_RE.test(obj.name)) return;

    // Must be a chain root: parent is NOT already a matching cloth bone
    const parent = obj.parent;
    if (parent && (parent as THREE.Bone).isBone && !EXTERNAL_EXCL_RE.test(parent.name)) {
      if (
        EXTERNAL_CAPE_RE.test(parent.name) ||
        EXTERNAL_SKIRT_RE.test(parent.name) ||
        EXTERNAL_HAIR_RE.test(parent.name)
      ) {
        return;
      }
    }

    obj.getWorldPosition(boneWorldPos);
    boneWorldPos.applyMatrix4(rootWorldInv);
    const kind = getExternalKind(obj, boneWorldPos);
    if (!kind) return;

    const rootKids = obj.children.filter(
      (c) => (c as THREE.Bone).isBone && !seen.has(c) && !EXTERNAL_EXCL_RE.test(c.name)
    );

    // Handle branching cape roots (e.g. Megumin Cape_002 -> [L, R] 4-segment wings)
    if (kind === 'cape' && rootKids.length >= 2) {
      seen.add(obj);
      for (const kid of rootKids) {
        const branch = walkSingleChain(kid);
        if (branch.length >= 2) {
          kid.getWorldPosition(boneWorldPos);
          boneWorldPos.applyMatrix4(rootWorldInv);
          for (const b of branch) seen.add(b);
          allExternalCandidates.push({
            chain: branch,
            kind: 'cape',
            rootX: boneWorldPos.x,
            rootZ: boneWorldPos.z,
          });
        }
      }
      return;
    }

    const chain = walkSingleChain(obj);
    const allowSinglePanel =
      chain.length === 1 &&
      kind === 'cape' &&
      /^(cape|cloak)(_\d+)?$/i.test(obj.name);
    if (chain.length < 2 && !allowSinglePanel) return;

    for (const b of chain) seen.add(b);
    allExternalCandidates.push({
      chain,
      kind,
      rootX: boneWorldPos.x,
      rootZ: boneWorldPos.z,
    });
  });

  // Sort columns left-to-right by rootX for organic traveling wave stagger
  allExternalCandidates.sort((a, b) => a.rootX - b.rootX);

  allExternalCandidates.forEach((cand, colIdx) => {
    const sideSign = cand.rootX > 0.03 ? 1 : cand.rootX < -0.03 ? -1 : 0;
    const outerFactor = clamp(Math.abs(cand.rootX) / 0.42, 0, 1.25);
    const chainLength = cand.chain.length;
    const dx = cand.rootX - hipsPos.x;
    const dz = cand.rootZ - hipsPos.z;
    const dLen = Math.hypot(dx, dz);
    const outX = dLen > 1e-4 ? dx / dLen : 0;
    const outZ = dLen > 1e-4 ? dz / dLen : -1;

    cand.chain.forEach((bone, idx) => {
      bone.getWorldQuaternion(boneWorldQuat);
      // Transform character-space rotation axes (+X, +Y, +Z) into bone's OWN local space
      const qCharToBone = boneWorldQuat.clone().invert().multiply(rootWorldQuat);

      // For capes/hair: character-space +X lifts hanging (0,-1,0) cleanly BACKWARD (-Z)!
      // For radial skirts: cross((0,-1,0), (outX, 0, outZ)) = (-outZ, 0, outX) flares OUTWARD!
      const worldLift =
        cand.kind === 'skirt'
          ? new THREE.Vector3(-outZ, 0, outX)
          : new THREE.Vector3(1, 0, 0);
      if (worldLift.lengthSq() < 1e-5) worldLift.set(1, 0, 0);
      worldLift.normalize();

      const localLiftAxis = worldLift.applyQuaternion(qCharToBone).normalize();
      const localSwayAxis = new THREE.Vector3(0, 0, 1).applyQuaternion(qCharToBone).normalize();
      const localTwistAxis = new THREE.Vector3(0, 1, 0).applyQuaternion(qCharToBone).normalize();

      bones.push({
        bone,
        kind: cand.kind,
        segment: idx + 1,
        columnIndex: colIdx,
        sideSign,
        outerFactor,
        chainLength,
        localLiftAxis,
        localSwayAxis,
        localTwistAxis,
        useLocalAxes: true,
        outX,
        outZ,
        restQuat: bone.quaternion.clone(),
        lastBaseQuat: bone.quaternion.clone(),
        lastFinalQuat: bone.quaternion.clone(),
        hasApplied: false,
      });
    });
  });

  const rig: ClothWindRig = {
    bones,
    lagPos: 0,
    lagVel: 0,
    lagHemPos: 0,
    lagHemVel: 0,
  };
  clothRigCache.set(root, rig);
  return rig;
}

/**
 * Eagerly captures rest-pose quaternions and character-space cloth axes BEFORE
 * AnimationMixer applies any emote/pose keyframes. Prevents twisted initial axes
 * and lets external capes override baked inward-folding animation keyframes.
 */
export function initClothWindRig(root: THREE.Object3D): void {
  getOrBuildClothRig(root);
}

/**
 * Zero-allocation 60fps additive real-time cloth/cape/hair spring-wave solver.
 *
 * Works universally on both legacy Blender rigs AND all 25 external official models
 * (Piccolo, Batman, Sung Jin-Woo, Aizen, Jotaro, Rimuru, Megumin, Astolfo, Frieren,
 * Saber, Kurumi, Raiden, Hu Tao, Nezuko, Sasuke, Gojo, Rem, Asuna, Zero Two, etc.)
 * via precomputed character-to-bone local axes so capes ALWAYS billow cleanly BACKWARD
 * during Aura Farming with zero torso/leg clipping.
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
    rig.lagHemPos = 0;
    rig.lagHemVel = 0;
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

  // Two-stage spring chain: upper-tier lag + softer trailing lower-hem lag
  const targetLag = clamp(opts.angularVelocityY * 0.24, -0.85, 0.85);
  const springAccel = (targetLag - rig.lagPos) * 38.0 - rig.lagVel * 9.2;
  rig.lagVel += springAccel * safeDt;
  rig.lagPos = clamp(rig.lagPos + rig.lagVel * safeDt, -0.9, 0.9);

  const hemAccel = (rig.lagPos - rig.lagHemPos) * 18.0 - rig.lagHemVel * 5.6;
  rig.lagHemVel += hemAccel * safeDt;
  rig.lagHemPos = clamp(rig.lagHemPos + rig.lagHemVel * safeDt, -0.95, 0.95);

  const lag = rig.lagPos;
  const lagHem = rig.lagHemPos;
  const absLag = Math.abs(lag);
  const drama = clamp(opts.capeDramaBoost ?? 1.0, 0.5, 2.2);
  const isAuraWind = wind >= 0.85;
  const waveSpeed = 3.2 + wind * 2.8;
  const capeWaveSpeed = isAuraWind ? 4.4 + wind * 3.5 : waveSpeed;
  let cumLift = 0;

  for (let i = 0; i < count; i++) {
    const entry = bones[i];
    const bone = entry.bone;

    // Preserve clean base quaternion whether the clip keyframed this bone or left it static.
    // For external capes, always start from clean restQuat so baked Blender clip keyframes
    // (e.g. Piccolo MonarchDomain / PiccoloFlex) never fold or pin cape columns into the legs.
    if (entry.useLocalAxes && entry.kind === 'cape') {
      bone.quaternion.copy(entry.restQuat);
      entry.lastBaseQuat.copy(entry.restQuat);
    } else if (entry.hasApplied && quatAlmostEqual(bone.quaternion, entry.lastFinalQuat)) {
      bone.quaternion.copy(entry.lastBaseQuat);
    } else {
      entry.lastBaseQuat.copy(bone.quaternion);
    }

    const k = entry.segment;
    if (k === 1) cumLift = 0;
    const u = Math.min(k, 6);
    const ci = entry.columnIndex;
    const s = entry.sideSign;

    if (entry.useLocalAxes) {
      // Unified character-space -> bone-local wind solver for external models
      if (entry.kind === 'cape') {
        const chainAtten =
          entry.chainLength > 6
            ? 5.0 / entry.chainLength
            : entry.chainLength <= 2
              ? 1.18
              : 1.0;
        const rippleDrama = Math.min(drama, 1.75);
        const ph = t * capeWaveSpeed - k * 0.88 - ci * 0.52 + phaseOffset;
        const whipHarmonic =
          isAuraWind && k >= 3
            ? 0.24 * Math.sin(ph * 2.25 - ci * 0.65)
            : 0.0;
        const w =
          0.56 * Math.sin(ph) +
          0.28 * Math.sin(ph * 1.87 + 0.45) +
          0.16 * Math.cos(ph * 2.91 - ci * 0.4) +
          whipHarmonic;
        const ampScale = 0.25 + 0.85 * wind;
        const innerFactor = 1 - clamp(entry.outerFactor, 0, 1);
        const innerClearance =
          innerFactor * (isAuraWind ? 0.12 * Math.min(drama, 1.8) : 0.025);

        // Positive rotation around localLiftAxis lifts cape cleanly BACKWARD (-Z)
        let liftRad: number;
        if (k === 1) {
          const baseLift =
            wind * 0.14 * drama +
            innerClearance +
            absLag * 0.12 +
            (0.5 + 0.5 * w) * 0.075 * ampScale * drama;
          liftRad = clamp(baseLift, isAuraWind ? 0.34 : 0.06, 0.56);
          cumLift = liftRad;
        } else {
          const segRipple = (0.064 + 0.025 * Math.min(k - 1, 4)) * chainAtten;
          const meanCarry = wind * 0.048 * chainAtten * (0.75 + 0.25 * drama);
          const raw =
            meanCarry +
            absLag * 0.03 * u +
            w * segRipple * ampScale * rippleDrama;
          liftRad = clamp(raw, -0.10, 0.42);
          // Enforce cumulative backward-lift floor & ceiling so capes NEVER fold forward
          // into legs/calves AND NEVER flip over the character's head during high-drama Aura wind.
          const minCumLift = isAuraWind
            ? 0.36 + innerFactor * 0.14
            : 0.08 + innerFactor * 0.06;
          const maxCumLift = isAuraWind ? 1.18 : 0.55;
          if (cumLift + liftRad < minCumLift) {
            liftRad = minCumLift - cumLift;
          } else if (cumLift + liftRad > maxCumLift) {
            liftRad = maxCumLift - cumLift;
          }
          cumLift += liftRad;
        }

        const tierLag = k <= 2 ? lag : lag * 0.4 + lagHem * 0.6;
        const crossWave =
          Math.sin(
            t * (isAuraWind ? 3.2 + wind * 2.3 : 2.6 + wind * 1.6) -
              k * 0.82 -
              ci * 0.48 +
              phaseOffset
          ) +
          (isAuraWind
            ? 0.34 *
              Math.cos(
                t * (5.4 + wind * 3.0) - k * 1.15 + ci * 0.7 + phaseOffset
              )
            : 0.0);

        // Dragon Ball Super outward wing flare (+s around +Z fans left +X & right -X outward!)
        const flareTier =
          k === 1 ? 0.095 : k === 2 ? 0.055 : k === 3 ? 0.025 : 0.0;
        const outwardFlare = isAuraWind
          ? s * entry.outerFactor * flareTier * wind * drama * chainAtten
          : s * entry.outerFactor * (k === 1 ? 0.024 : 0.012) * wind;

        const swayRad = clamp(
          tierLag * (0.09 + 0.04 * u) +
            outwardFlare +
            s * absLag * 0.025 * u +
            crossWave *
              (0.04 + 0.02 * Math.min(k, 5)) *
              ampScale *
              rippleDrama *
              chainAtten,
          -0.52,
          0.52
        );

        const yawWave = Math.cos(
          t * (isAuraWind ? 3.4 + wind * 2.2 : 2.8 + wind * 1.7) -
            k * 0.85 +
            ci * 0.6 +
            phaseOffset
        );
        // Slight outward wing curl (-s around +Y sweeps backward -Z tails outward in ±X)
        const outwardYaw =
          isAuraWind && k <= 3
            ? -s *
              entry.outerFactor *
              (k === 1 ? 0.055 : 0.032) *
              wind *
              drama *
              chainAtten
            : 0.0;
        const twistRad = clamp(
          tierLag * (0.06 + 0.03 * u) +
            outwardYaw +
            yawWave *
              (0.028 + 0.012 * Math.min(k, 4)) *
              ampScale *
              rippleDrama *
              chainAtten,
          -0.38,
          0.38
        );

        _qPitch.setFromAxisAngle(entry.localLiftAxis, liftRad);
        _qRoll.setFromAxisAngle(entry.localSwayAxis, swayRad);
        _qYaw.setFromAxisAngle(entry.localTwistAxis, twistRad);
        _qDelta.copy(_qYaw).multiply(_qRoll).multiply(_qPitch);
      } else if (entry.kind === 'skirt') {
        const ph = t * (waveSpeed * 0.82) - ci * 0.72 - k * 1.05 + phaseOffset;
        const w =
          0.60 * Math.sin(ph) +
          0.28 * Math.sin(ph * 1.73 - ci * 0.45) +
          0.12 * Math.cos(ph * 2.41 - k * 0.55);
        const ampScale = 0.30 + 0.55 * Math.min(wind, 1.35);
        const segAmp = k === 1 ? 0.015 : 0.032 + 0.016 * Math.min(k - 1, 4);
        const tierLag = k <= 1 ? lag : lag * 0.35 + lagHem * 0.65;

        const flareRad = clamp(
          wind * 0.022 + Math.abs(tierLag) * 0.02 * u + w * segAmp * ampScale,
          -0.06,
          0.14
        );
        const swirlRad = clamp(
          tierLag * (0.05 + 0.035 * u) + Math.cos(ph) * 0.018 * u * ampScale,
          -0.18,
          0.18
        );

        _qPitch.setFromAxisAngle(entry.localLiftAxis, flareRad);
        _qYaw.setFromAxisAngle(entry.localTwistAxis, swirlRad);
        _qDelta.copy(_qYaw).multiply(_qPitch);
      } else {
        // Back / long hair gentle wind flow
        const ph = t * (waveSpeed * 0.92) - k * 0.95 - ci * 0.6 + phaseOffset;
        const w = 0.65 * Math.sin(ph) + 0.35 * Math.cos(ph * 1.75 + ci * 0.5);
        const ampScale = 0.25 + 0.65 * Math.min(wind, 1.4);
        const liftRad = clamp(
          wind * 0.035 + (0.4 + 0.6 * w) * (0.025 + 0.016 * u) * ampScale,
          -0.05,
          0.20
        );
        const swayRad = clamp(
          lag * (0.04 + 0.025 * u) + Math.sin(ph * 1.15) * 0.022 * u * ampScale,
          -0.16,
          0.16
        );
        _qPitch.setFromAxisAngle(entry.localLiftAxis, liftRad);
        _qRoll.setFromAxisAngle(entry.localSwayAxis, swayRad);
        _qDelta.copy(_qRoll).multiply(_qPitch);
      }
    } else if (entry.kind === 'cape') {
      const ph = t * waveSpeed - k * 0.92 - ci * 0.58 + phaseOffset;
      const w =
        0.58 * Math.sin(ph) +
        0.30 * Math.sin(ph * 1.83 + 0.42) +
        0.14 * Math.cos(ph * 2.89 - ci * 0.5);
      const ampScale = 0.28 + 0.72 * wind;

      let pitchRad: number;
      if (k === 1) {
        const lift = wind * 0.11 + absLag * 0.11 + (0.5 + 0.5 * w) * 0.045 * ampScale;
        pitchRad = -clamp(lift, 0.0, 0.32);
      } else {
        const segAmp = k === 2 ? 0.075 : k === 3 ? 0.115 : 0.155;
        const raw = -wind * 0.035 - absLag * 0.04 * k + w * segAmp * ampScale;
        pitchRad = clamp(raw, -0.36, 0.15);
      }

      const tierLag = k <= 2 ? lag : lag * 0.4 + lagHem * 0.6;
      const crossWave = Math.sin(t * (2.1 + wind * 1.4) - k * 0.78 - ci * 0.52 + phaseOffset);
      const rollRad = clamp(
        tierLag * (0.12 + 0.07 * k) +
          s * (wind * 0.032 * k + absLag * 0.04 * k) +
          crossWave * 0.032 * k * ampScale,
        -0.34,
        0.34
      );

      const yawWave = Math.cos(t * (2.5 + wind * 1.6) - k * 0.85 + ci * 0.65 + phaseOffset);
      const yawRad = clamp(
        tierLag * (0.09 + 0.045 * k) + yawWave * 0.028 * k * ampScale,
        -0.26,
        0.26
      );

      _qPitch.setFromAxisAngle(_axisX, pitchRad);
      _qRoll.setFromAxisAngle(_axisZ, rollRad);
      _qYaw.setFromAxisAngle(_axisY, yawRad);
      _qDelta.copy(_qYaw).multiply(_qRoll).multiply(_qPitch);
    } else if (entry.kind === 'skirt') {
      const ph = t * (waveSpeed * 0.82) - ci * 0.78 - k * 1.15 + phaseOffset;
      const w =
        0.60 * Math.sin(ph) +
        0.28 * Math.sin(ph * 1.73 - ci * 0.45) +
        0.12 * Math.cos(ph * 2.41 - k * 0.6);
      const ampScale = 0.35 + 0.55 * Math.min(wind, 1.25);
      const segAmp =
        k === 1 ? 0.008 : k === 2 ? 0.026 : 0.048 + 0.024 * Math.min(k - 2, 3);
      const tierLag = k <= 1 ? lag : lag * 0.35 + lagHem * 0.65;

      const centrifugal = Math.abs(tierLag) * (0.015 + 0.012 * Math.min(k, 5));
      const flareRad = clamp(centrifugal + w * segAmp * ampScale, -0.085, 0.095);

      const swirlRad = clamp(
        tierLag * (0.065 + 0.048 * Math.min(k, 5)) +
          Math.cos(ph) * 0.018 * Math.min(k, 5) * ampScale,
        -0.24,
        0.24
      );

      _axisOut.set(entry.outX, 0, entry.outZ);
      _qPitch.setFromAxisAngle(_axisOut, flareRad);
      _qYaw.setFromAxisAngle(_axisY, swirlRad);
      _qDelta.copy(_qYaw).multiply(_qPitch);
    } else {
      const ph = t * (waveSpeed * 0.94) - k * 1.0 - ci * 0.62 + phaseOffset;
      const w = 0.65 * Math.sin(ph) + 0.35 * Math.cos(ph * 1.78 + ci * 0.45);
      const ampScale = 0.3 + 0.7 * wind;
      const pitchRad = -clamp(
        wind * 0.025 + absLag * 0.03 * u + (0.4 + 0.6 * w) * (0.02 + 0.018 * u) * ampScale,
        -0.08,
        0.22
      );
      const rollRad = clamp(
        lag * (0.05 + 0.03 * u) + Math.sin(ph * 1.1) * 0.025 * u * ampScale,
        -0.2,
        0.2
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
