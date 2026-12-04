import * as THREE from 'three';

export type HeadStyle = 'chibi' | 'heroic' | 'stylized';

/**
 * Builds ONE continuous sculpted head mesh with direct front-projected UVs.
 * Completely eliminates the floating cylinder face-sticker seam!
 * Back hemisphere vertices clamp to (0.02, 0.02) (pure base skin corner).
 */
export function createSeamlessHeadGeometry(style: HeadStyle): THREE.BufferGeometry {
  const radius = style === 'chibi' ? 0.242 : style === 'heroic' ? 0.212 : 0.222;
  const geo = new THREE.SphereGeometry(radius, 32, 24);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    if (style === 'chibi') {
      // Soft Nendoroid cheeks + dainty rounded chin + gentle nose contour
      if (y < 0.02 && y > -0.14) {
        x *= 1.035;
      }
      if (y < -0.1) {
        const t = Math.min(1, (-y - 0.1) / 0.14);
        x *= 1 - t * 0.18;
        z *= 1 - t * 0.12;
      }
      if (z > 0) {
        const nx = x / 0.042;
        const ny = (y + 0.035) / 0.036;
        z += 0.012 * Math.exp(-(nx * nx + ny * ny));
      }
      z *= 0.96;
    } else if (style === 'heroic') {
      // Tall chiseled Valorant/Arcane head: brow ridge, angular cheekbones, sharp jaw
      y *= 1.14;
      x *= 0.93;
      if (y < -0.02) {
        const t = Math.min(1, (-y - 0.02) / 0.22);
        x *= 1 - t * 0.28;
        z *= 1 - t * 0.15;
      }
      if (z > 0 && y > 0.04 && y < 0.11) {
        z += 0.012; // Subtle heroic brow ridge
      }
      if (z > 0) {
        const nx = x / 0.032;
        const ny = (y + 0.015) / 0.055;
        z += 0.018 * Math.exp(-(nx * nx + ny * ny));
      }
    } else {
      // Clean balanced stylized villager head
      y *= 1.05;
      if (y < -0.06) {
        const t = Math.min(1, (-y - 0.06) / 0.16);
        x *= 1 - t * 0.16;
      }
      if (z > 0) {
        const nx = x / 0.038;
        const ny = (y + 0.025) / 0.04;
        z += 0.014 * Math.exp(-(nx * nx + ny * ny));
      }
    }

    pos.setXYZ(i, x, y, z);

    // Direct front-projected UVs (viewer's left = -X -> u < 0.5, viewer's right = +X -> u > 0.5)
    if (z > 0.015) {
      const az = Math.atan2(x, z);
      const u = THREE.MathUtils.clamp(0.5 + az / (Math.PI * 0.88), 0.04, 0.96);
      const vScale = style === 'heroic' ? radius * 2.38 : radius * 2.08;
      const v = THREE.MathUtils.clamp(0.5 + y / vScale, 0.04, 0.96);
      uv.setXY(i, u, v);
    } else {
      uv.setXY(i, 0.02, 0.02);
    }
  }

  pos.needsUpdate = true;
  uv.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Curved procedural eyelid shell hugging the front eye band for natural 130ms blinks.
 */
export function createBlinkEyelidsGeometry(style: HeadStyle): THREE.BufferGeometry {
  const r = (style === 'chibi' ? 0.242 : style === 'heroic' ? 0.212 : 0.222) + 0.008;
  return new THREE.CylinderGeometry(
    r,
    r * 0.98,
    style === 'chibi' ? 0.092 : 0.064,
    20,
    1,
    true,
    -Math.PI * 0.34,
    Math.PI * 0.68
  );
}

/**
 * Smooth tapered 3D tube along a CatmullRomCurve3 for silky anime hair locks, twin-tails, ribbons & bunny ears.
 */
export function createTaperedTube(
  points: THREE.Vector3[],
  radiusStart: number,
  radiusEnd: number,
  tubularSegments = 18,
  radialSegments = 8,
  bulgeMid = 1.0
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const vertex = new THREE.Vector3();
  const normal = new THREE.Vector3();

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    const p = curve.getPointAt(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    const r =
      THREE.MathUtils.lerp(radiusStart, radiusEnd, Math.pow(t, 0.85)) *
      (1 + (bulgeMid - 1) * Math.sin(Math.PI * t));
    for (let j = 0; j <= radialSegments; j++) {
      const v = (j / radialSegments) * Math.PI * 2;
      const sin = Math.sin(v);
      const cos = -Math.cos(v);
      normal.x = cos * N.x + sin * B.x;
      normal.y = cos * N.y + sin * B.y;
      normal.z = cos * N.z + sin * B.z;
      normal.normalize();
      vertex.x = p.x + r * normal.x;
      vertex.y = p.y + r * normal.y;
      vertex.z = p.z + r * normal.z;
      positions.push(vertex.x, vertex.y, vertex.z);
      uvs.push(j / radialSegments, t);
    }
  }
  for (let j = 1; j <= tubularSegments; j++) {
    for (let i = 1; i <= radialSegments; i++) {
      const a = (radialSegments + 1) * (j - 1) + (i - 1);
      const b = (radialSegments + 1) * j + (i - 1);
      const c = (radialSegments + 1) * j + i;
      const d = (radialSegments + 1) * (j - 1) + i;
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setIndex(indices);
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

export interface RigGeometryAtlas {
  // Seamless sculpted heads & blink lids
  headChibi: THREE.BufferGeometry;
  headHeroic: THREE.BufferGeometry;
  headStylized: THREE.BufferGeometry;
  blinkChibi: THREE.BufferGeometry;
  blinkHeroic: THREE.BufferGeometry;
  blinkStylized: THREE.BufferGeometry;

  // Sculpted torsos
  torsoChibi: THREE.LatheGeometry;
  torsoPenguin: THREE.LatheGeometry;
  torsoHeroic: THREE.LatheGeometry;
  torsoVillager: THREE.LatheGeometry;
  neckSmooth: THREE.CylinderGeometry;

  // 100% Capsule & sculpted anatomical limbs (ZERO boxes!)
  armUpperChibi: THREE.CapsuleGeometry;
  armForeChibi: THREE.CapsuleGeometry;
  handChibi: THREE.SphereGeometry;
  legThighChibi: THREE.CapsuleGeometry;
  legShinChibi: THREE.CapsuleGeometry;
  shoeChibi: THREE.CapsuleGeometry;

  shoulderCapHeroic: THREE.DodecahedronGeometry;
  armUpperHeroic: THREE.CapsuleGeometry;
  armForeHeroic: THREE.CylinderGeometry;
  fistHeroic: THREE.DodecahedronGeometry;
  legThighHeroic: THREE.CapsuleGeometry;
  legShinHeroic: THREE.CapsuleGeometry;
  bootHeroic: THREE.CylinderGeometry;
  bootToeHeroic: THREE.SphereGeometry;

  // Skirts, dresses & coats
  skirtBell: THREE.LatheGeometry;
  skirtPleated: THREE.LatheGeometry;
  skirtKimono: THREE.LatheGeometry;
  coatLower: THREE.LatheGeometry;
  petticoat: THREE.LatheGeometry;
  astralOverskirt: THREE.LatheGeometry;

  // Curved 3D Hair Atlas (ZERO boxes!)
  hairCapChibi: THREE.SphereGeometry;
  hairCapHeroic: THREE.SphereGeometry;
  bangCenter: THREE.BufferGeometry;
  bangLeft: THREE.BufferGeometry;
  bangRight: THREE.BufferGeometry;
  bangOuterL: THREE.BufferGeometry;
  bangOuterR: THREE.BufferGeometry;
  sideLockL: THREE.BufferGeometry;
  sideLockR: THREE.BufferGeometry;
  remAsymBangR: THREE.BufferGeometry;
  bobCurtain: THREE.LatheGeometry;
  longWaveCurtain: THREE.LatheGeometry;
  twintailSweepL: THREE.BufferGeometry;
  twintailSweepR: THREE.BufferGeometry;
  twintailUltraL: THREE.BufferGeometry;
  twintailUltraR: THREE.BufferGeometry;
  twintailMidL: THREE.BufferGeometry;
  twintailMidR: THREE.BufferGeometry;
  braidLong: THREE.BufferGeometry;
  saberBun: THREE.SphereGeometry;
  saberAhoge: THREE.BufferGeometry;
  astolfoWhiteStreak: THREE.BufferGeometry;
  astolfoBunnyEarL: THREE.BufferGeometry;
  astolfoBunnyEarR: THREE.BufferGeometry;

  // Sculpted Heroic Male Hair & Headgear
  heroicSpikeCenter: THREE.BufferGeometry;
  heroicSpikeSideL: THREE.BufferGeometry;
  heroicSpikeSideR: THREE.BufferGeometry;
  heroicPartedBangL: THREE.BufferGeometry;
  heroicPartedBangR: THREE.BufferGeometry;
  aizenForeheadStrand: THREE.BufferGeometry;

  // Rimuru Penguin Kigurumi
  penguinHoodDome: THREE.SphereGeometry;
  penguinHoodRim: THREE.TorusGeometry;
  penguinBeak: THREE.ConeGeometry;
  penguinEyeRing: THREE.SphereGeometry;
  penguinEyePupil: THREE.SphereGeometry;
  penguinBlush: THREE.SphereGeometry;
  penguinFlipper: THREE.LatheGeometry;

  // Kurumi / Astolfo / Female Accessories & Weapons
  roseCupOuter: THREE.LatheGeometry;
  roseCupMid: THREE.LatheGeometry;
  roseBudCore: THREE.SphereGeometry;
  headdressArch: THREE.TorusGeometry;
  headdressLattice: THREE.TorusGeometry;
  headdressRibbonL: THREE.BufferGeometry;
  headdressRibbonR: THREE.BufferGeometry;
  zafkielHaloDisc: THREE.CircleGeometry;
  astolfoGauntlet: THREE.LatheGeometry;
  astolfoStarFin: THREE.ConeGeometry;
  mikuLeekStalk: THREE.CylinderGeometry;
  mikuLeekLeaf: THREE.ConeGeometry;

  // Heroic Weapons
  daggerBlade: THREE.ConeGeometry;
  daggerGuard: THREE.BoxGeometry;
  daggerHilt: THREE.CylinderGeometry;
  katanaBlade: THREE.BoxGeometry;
  katanaGuard: THREE.CylinderGeometry;
  katanaHilt: THREE.CylinderGeometry;
  batarangWing: THREE.BoxGeometry;
}

export function createRigGeometryAtlas(): RigGeometryAtlas {
  const chibiTorsoPts = [
    new THREE.Vector2(0.18, 0.0),
    new THREE.Vector2(0.14, 0.12),
    new THREE.Vector2(0.145, 0.22),
    new THREE.Vector2(0.185, 0.34),
    new THREE.Vector2(0.165, 0.43),
    new THREE.Vector2(0.088, 0.48),
  ];
  const penguinPts = [
    new THREE.Vector2(0.25, -0.04),
    new THREE.Vector2(0.28, 0.12),
    new THREE.Vector2(0.26, 0.28),
    new THREE.Vector2(0.22, 0.42),
    new THREE.Vector2(0.13, 0.5),
  ];
  const heroicTorsoPts = [
    new THREE.Vector2(0.21, 0.0),
    new THREE.Vector2(0.175, 0.16),
    new THREE.Vector2(0.215, 0.34),
    new THREE.Vector2(0.285, 0.52),
    new THREE.Vector2(0.295, 0.64),
    new THREE.Vector2(0.14, 0.72),
  ];
  const villagerTorsoPts = [
    new THREE.Vector2(0.23, 0.0),
    new THREE.Vector2(0.21, 0.2),
    new THREE.Vector2(0.235, 0.46),
    new THREE.Vector2(0.22, 0.58),
    new THREE.Vector2(0.125, 0.66),
  ];

  const bellPts = [
    new THREE.Vector2(0.46, -0.34),
    new THREE.Vector2(0.42, -0.2),
    new THREE.Vector2(0.34, -0.06),
    new THREE.Vector2(0.21, 0.03),
    new THREE.Vector2(0.15, 0.08),
  ];
  const pleatedPts = [
    new THREE.Vector2(0.42, -0.28),
    new THREE.Vector2(0.36, -0.15),
    new THREE.Vector2(0.25, -0.02),
    new THREE.Vector2(0.15, 0.08),
  ];
  const kimonoPts = [
    new THREE.Vector2(0.38, -0.34),
    new THREE.Vector2(0.34, -0.18),
    new THREE.Vector2(0.24, -0.01),
    new THREE.Vector2(0.16, 0.08),
  ];
  const coatPts = [
    new THREE.Vector2(0.38, -0.36),
    new THREE.Vector2(0.34, -0.18),
    new THREE.Vector2(0.24, -0.01),
    new THREE.Vector2(0.17, 0.08),
  ];
  const pettiPts = [
    new THREE.Vector2(0.51, -0.44),
    new THREE.Vector2(0.45, -0.34),
    new THREE.Vector2(0.38, -0.24),
  ];
  const overskirtPts = [
    new THREE.Vector2(0.41, -0.14),
    new THREE.Vector2(0.35, -0.03),
    new THREE.Vector2(0.24, 0.07),
    new THREE.Vector2(0.185, 0.12),
  ];
  const bobPts = [
    new THREE.Vector2(0.27, -0.22),
    new THREE.Vector2(0.285, -0.08),
    new THREE.Vector2(0.265, 0.08),
  ];
  const longPts = [
    new THREE.Vector2(0.34, -0.76),
    new THREE.Vector2(0.32, -0.46),
    new THREE.Vector2(0.28, -0.16),
    new THREE.Vector2(0.26, 0.06),
  ];
  const flipperPts = [
    new THREE.Vector2(0.02, -0.44),
    new THREE.Vector2(0.085, -0.34),
    new THREE.Vector2(0.115, -0.18),
    new THREE.Vector2(0.095, -0.02),
    new THREE.Vector2(0.07, 0.04),
  ];
  const roseOuterPts = [
    new THREE.Vector2(0.015, 0.0),
    new THREE.Vector2(0.058, 0.018),
    new THREE.Vector2(0.064, 0.042),
    new THREE.Vector2(0.048, 0.05),
  ];
  const roseMidPts = [
    new THREE.Vector2(0.01, 0.01),
    new THREE.Vector2(0.038, 0.028),
    new THREE.Vector2(0.042, 0.052),
    new THREE.Vector2(0.028, 0.058),
  ];
  const gauntletPts = [
    new THREE.Vector2(0.052, -0.3),
    new THREE.Vector2(0.06, -0.18),
    new THREE.Vector2(0.092, -0.05),
    new THREE.Vector2(0.115, 0.02),
  ];

  const makeTwinTail = (side: -1 | 1, len: number, sweepOut: number) =>
    createTaperedTube(
      [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(side * sweepOut * 0.5, 0.04, -0.05),
        new THREE.Vector3(side * sweepOut, -len * 0.44, -0.1),
        new THREE.Vector3(side * sweepOut * 0.78, -len, -0.04),
      ],
      0.064,
      0.012,
      20,
      8,
      1.16
    );

  const makeRibbon = (side: -1 | 1) =>
    createTaperedTube(
      [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(side * 0.05, -0.09, 0.01),
        new THREE.Vector3(side * 0.09, -0.22, 0.02),
        new THREE.Vector3(side * 0.06, -0.34, 0.01),
      ],
      0.018,
      0.022,
      12,
      5
    );

  const makeBunnyEar = (side: -1 | 1) =>
    createTaperedTube(
      [
        new THREE.Vector3(side * 0.04, 0, 0),
        new THREE.Vector3(side * 0.09, 0.14, -0.02),
        new THREE.Vector3(side * 0.14, 0.3, -0.04),
        new THREE.Vector3(side * 0.16, 0.42, -0.03),
      ],
      0.036,
      0.022,
      14,
      7,
      1.35
    );

  return {
    headChibi: createSeamlessHeadGeometry('chibi'),
    headHeroic: createSeamlessHeadGeometry('heroic'),
    headStylized: createSeamlessHeadGeometry('stylized'),
    blinkChibi: createBlinkEyelidsGeometry('chibi'),
    blinkHeroic: createBlinkEyelidsGeometry('heroic'),
    blinkStylized: createBlinkEyelidsGeometry('stylized'),

    torsoChibi: new THREE.LatheGeometry(chibiTorsoPts, 20),
    torsoPenguin: new THREE.LatheGeometry(penguinPts, 22),
    torsoHeroic: new THREE.LatheGeometry(heroicTorsoPts, 12),
    torsoVillager: new THREE.LatheGeometry(villagerTorsoPts, 16),
    neckSmooth: new THREE.CylinderGeometry(0.072, 0.088, 0.11, 12),

    armUpperChibi: new THREE.CapsuleGeometry(0.044, 0.16, 6, 12),
    armForeChibi: new THREE.CapsuleGeometry(0.038, 0.16, 6, 12),
    handChibi: new THREE.SphereGeometry(0.046, 10, 8),
    legThighChibi: new THREE.CapsuleGeometry(0.054, 0.17, 6, 12),
    legShinChibi: new THREE.CapsuleGeometry(0.046, 0.17, 6, 12),
    shoeChibi: new THREE.CapsuleGeometry(0.056, 0.09, 6, 10),

    shoulderCapHeroic: new THREE.DodecahedronGeometry(0.112, 0),
    armUpperHeroic: new THREE.CapsuleGeometry(0.066, 0.22, 6, 10),
    armForeHeroic: new THREE.CylinderGeometry(0.062, 0.048, 0.3, 10),
    fistHeroic: new THREE.DodecahedronGeometry(0.068, 0),
    legThighHeroic: new THREE.CapsuleGeometry(0.082, 0.26, 6, 10),
    legShinHeroic: new THREE.CapsuleGeometry(0.064, 0.24, 6, 10),
    bootHeroic: new THREE.CylinderGeometry(0.078, 0.07, 0.22, 10),
    bootToeHeroic: new THREE.SphereGeometry(0.084, 10, 8),

    skirtBell: new THREE.LatheGeometry(bellPts, 26),
    skirtPleated: new THREE.LatheGeometry(pleatedPts, 24),
    skirtKimono: new THREE.LatheGeometry(kimonoPts, 24),
    coatLower: new THREE.LatheGeometry(coatPts, 20),
    petticoat: new THREE.LatheGeometry(pettiPts, 22),
    astralOverskirt: new THREE.LatheGeometry(overskirtPts, 22),

    hairCapChibi: new THREE.SphereGeometry(0.264, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.58).rotateX(-0.58),
    hairCapHeroic: new THREE.SphereGeometry(0.232, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.58).rotateX(-0.58),
    bangCenter: createTaperedTube(
      [new THREE.Vector3(0, 0.23, 0.14), new THREE.Vector3(0, 0.16, 0.245), new THREE.Vector3(-0.01, 0.085, 0.256)],
      0.042, 0.008, 10, 6
    ),
    bangLeft: createTaperedTube(
      [new THREE.Vector3(-0.085, 0.22, 0.13), new THREE.Vector3(-0.1, 0.15, 0.236), new THREE.Vector3(-0.11, 0.08, 0.246)],
      0.04, 0.008, 10, 6
    ),
    bangRight: createTaperedTube(
      [new THREE.Vector3(0.085, 0.22, 0.13), new THREE.Vector3(0.1, 0.15, 0.236), new THREE.Vector3(0.11, 0.08, 0.246)],
      0.04, 0.008, 10, 6
    ),
    bangOuterL: createTaperedTube(
      [new THREE.Vector3(-0.15, 0.2, 0.1), new THREE.Vector3(-0.185, 0.12, 0.195), new THREE.Vector3(-0.195, 0.02, 0.21)],
      0.038, 0.008, 10, 6
    ),
    bangOuterR: createTaperedTube(
      [new THREE.Vector3(0.15, 0.2, 0.1), new THREE.Vector3(0.185, 0.12, 0.195), new THREE.Vector3(0.195, 0.02, 0.21)],
      0.038, 0.008, 10, 6
    ),
    sideLockL: createTaperedTube(
      [new THREE.Vector3(-0.21, 0.14, 0.09), new THREE.Vector3(-0.235, -0.02, 0.14), new THREE.Vector3(-0.215, -0.25, 0.12)],
      0.046, 0.01, 12, 6
    ),
    sideLockR: createTaperedTube(
      [new THREE.Vector3(0.21, 0.14, 0.09), new THREE.Vector3(0.235, -0.02, 0.14), new THREE.Vector3(0.215, -0.25, 0.12)],
      0.046, 0.01, 12, 6
    ),
    remAsymBangR: createTaperedTube(
      [new THREE.Vector3(0.04, 0.22, 0.16), new THREE.Vector3(0.1, 0.08, 0.252), new THREE.Vector3(0.14, -0.09, 0.238)],
      0.062, 0.014, 12, 6
    ),
    bobCurtain: new THREE.LatheGeometry(bobPts, 18, Math.PI * 0.52, Math.PI * 0.96),
    longWaveCurtain: new THREE.LatheGeometry(longPts, 18, Math.PI * 0.56, Math.PI * 0.88),
    twintailSweepL: makeTwinTail(-1, 0.84, 0.34),
    twintailSweepR: makeTwinTail(1, 0.84, 0.34),
    twintailUltraL: makeTwinTail(-1, 1.08, 0.32),
    twintailUltraR: makeTwinTail(1, 1.08, 0.32),
    twintailMidL: makeTwinTail(-1, 0.72, 0.28),
    twintailMidR: makeTwinTail(1, 0.72, 0.28),
    braidLong: createTaperedTube(
      [new THREE.Vector3(0, 0.04, -0.22), new THREE.Vector3(0.02, -0.28, -0.26), new THREE.Vector3(-0.02, -0.68, -0.22)],
      0.068, 0.02, 16, 7
    ),
    saberBun: new THREE.SphereGeometry(0.115, 12, 10),
    saberAhoge: createTaperedTube(
      [new THREE.Vector3(0, 0.24, 0.04), new THREE.Vector3(0.03, 0.36, 0.08), new THREE.Vector3(0.08, 0.34, 0.14)],
      0.022, 0.005, 10, 5
    ),
    astolfoWhiteStreak: createTaperedTube(
      [new THREE.Vector3(0.18, 0.2, 0.08), new THREE.Vector3(0.255, 0.08, 0.13), new THREE.Vector3(0.28, -0.08, 0.12)],
      0.044, 0.01, 12, 6
    ),
    astolfoBunnyEarL: makeBunnyEar(-1),
    astolfoBunnyEarR: makeBunnyEar(1),

    heroicSpikeCenter: createTaperedTube(
      [new THREE.Vector3(0, 0.2, -0.02), new THREE.Vector3(0, 0.36, -0.04), new THREE.Vector3(0, 0.48, -0.08)],
      0.072, 0.008, 10, 6
    ),
    heroicSpikeSideL: createTaperedTube(
      [new THREE.Vector3(-0.1, 0.19, -0.02), new THREE.Vector3(-0.18, 0.32, -0.05), new THREE.Vector3(-0.24, 0.4, -0.1)],
      0.062, 0.008, 10, 6
    ),
    heroicSpikeSideR: createTaperedTube(
      [new THREE.Vector3(0.1, 0.19, -0.02), new THREE.Vector3(0.18, 0.32, -0.05), new THREE.Vector3(0.24, 0.4, -0.1)],
      0.062, 0.008, 10, 6
    ),
    heroicPartedBangL: createTaperedTube(
      [new THREE.Vector3(-0.04, 0.22, 0.14), new THREE.Vector3(-0.12, 0.14, 0.21), new THREE.Vector3(-0.15, 0.04, 0.2)],
      0.042, 0.008, 10, 6
    ),
    heroicPartedBangR: createTaperedTube(
      [new THREE.Vector3(0.04, 0.22, 0.14), new THREE.Vector3(0.12, 0.14, 0.21), new THREE.Vector3(0.15, 0.04, 0.2)],
      0.042, 0.008, 10, 6
    ),
    aizenForeheadStrand: createTaperedTube(
      [new THREE.Vector3(0.02, 0.22, 0.15), new THREE.Vector3(0.05, 0.14, 0.225), new THREE.Vector3(0.02, 0.05, 0.228)],
      0.022, 0.006, 10, 5
    ),

    penguinHoodDome: new THREE.SphereGeometry(0.32, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.62).rotateX(-0.54),
    penguinHoodRim: new THREE.TorusGeometry(0.268, 0.05, 10, 24),
    penguinBeak: new THREE.ConeGeometry(0.088, 0.13, 4),
    penguinEyeRing: new THREE.SphereGeometry(0.044, 10, 8),
    penguinEyePupil: new THREE.SphereGeometry(0.032, 10, 8),
    penguinBlush: new THREE.SphereGeometry(0.026, 8, 6),
    penguinFlipper: new THREE.LatheGeometry(flipperPts, 14),

    roseCupOuter: new THREE.LatheGeometry(roseOuterPts, 10),
    roseCupMid: new THREE.LatheGeometry(roseMidPts, 8),
    roseBudCore: new THREE.SphereGeometry(0.022, 8, 6),
    headdressArch: new THREE.TorusGeometry(0.262, 0.044, 10, 24, Math.PI),
    headdressLattice: new THREE.TorusGeometry(0.272, 0.014, 8, 24, Math.PI),
    headdressRibbonL: makeRibbon(-1),
    headdressRibbonR: makeRibbon(1),
    zafkielHaloDisc: new THREE.CircleGeometry(0.56, 32),
    astolfoGauntlet: new THREE.LatheGeometry(gauntletPts, 14),
    astolfoStarFin: new THREE.ConeGeometry(0.048, 0.16, 4),
    mikuLeekStalk: new THREE.CylinderGeometry(0.022, 0.026, 0.42, 8),
    mikuLeekLeaf: new THREE.ConeGeometry(0.036, 0.22, 6),

    daggerBlade: new THREE.ConeGeometry(0.036, 0.38, 4),
    daggerGuard: new THREE.BoxGeometry(0.11, 0.025, 0.035),
    daggerHilt: new THREE.CylinderGeometry(0.018, 0.018, 0.14, 6),
    katanaBlade: new THREE.BoxGeometry(0.032, 0.94, 0.014),
    katanaGuard: new THREE.CylinderGeometry(0.055, 0.055, 0.018, 8),
    katanaHilt: new THREE.CylinderGeometry(0.02, 0.02, 0.22, 6),
    batarangWing: new THREE.BoxGeometry(0.28, 0.08, 0.016),
  };
}
