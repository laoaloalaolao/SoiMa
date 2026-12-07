import { useEffect, useLayoutEffect, useState } from 'react';
import * as THREE from 'three';

export interface SceneGeometries {
  // Log seat
  seatLog: THREE.CylinderGeometry;
  seatLogCap: THREE.CylinderGeometry;

  // Articulated body
  hips: THREE.BoxGeometry;
  thigh: THREE.BoxGeometry;
  thighVertical: THREE.BoxGeometry;
  shin: THREE.BoxGeometry;
  bootCuff: THREE.BoxGeometry;
  bootFoot: THREE.BoxGeometry;
  bootSole: THREE.BoxGeometry;
  torso: THREE.CylinderGeometry;
  belt: THREE.CylinderGeometry;
  beltBuckle: THREE.BoxGeometry;
  scarfCollar: THREE.TorusGeometry;
  scarfTail: THREE.BoxGeometry;
  neck: THREE.CylinderGeometry;
  upperArm: THREE.BoxGeometry;
  forearm: THREE.BoxGeometry;
  hand: THREE.IcosahedronGeometry;
  head: THREE.BoxGeometry;
  headPreview: THREE.DodecahedronGeometry;
  eyeSclera: THREE.BoxGeometry;
  eyePupil: THREE.BoxGeometry;
  eyebrow: THREE.BoxGeometry;
  nose: THREE.BoxGeometry;

  // Hats (all 6 styles)
  beanieBrim: THREE.CylinderGeometry;
  beanieDome: THREE.SphereGeometry;
  beaniePom: THREE.IcosahedronGeometry;

  witchBrim: THREE.CylinderGeometry;
  witchBand: THREE.CylinderGeometry;
  witchCone: THREE.ConeGeometry;

  strawBrim: THREE.CylinderGeometry;
  strawBand: THREE.CylinderGeometry;
  strawCrown: THREE.CylinderGeometry;

  crownBand: THREE.CylinderGeometry;
  crownSpike: THREE.ConeGeometry;
  crownGem: THREE.OctahedronGeometry;

  bandanaWrap: THREE.BoxGeometry;
  bandanaTop: THREE.BoxGeometry;
  bandanaKnot: THREE.IcosahedronGeometry;
  bandanaTail: THREE.BoxGeometry;

  // New hats: wolf_hood & horns
  wolfHoodCowl: THREE.BoxGeometry;
  wolfHoodTop: THREE.BoxGeometry;
  wolfHoodEarOuter: THREE.ConeGeometry;
  wolfHoodEarInner: THREE.ConeGeometry;
  wolfHoodSnout: THREE.BoxGeometry;
  wolfHoodNose: THREE.BoxGeometry;

  hornBand: THREE.CylinderGeometry;
  hornBase: THREE.ConeGeometry;
  hornTip: THREE.ConeGeometry;

  // New accessories: lantern, cape, aura_ember, aura_moon
  lanternHook: THREE.TorusGeometry;
  lanternCap: THREE.ConeGeometry;
  lanternBase: THREE.CylinderGeometry;
  lanternPost: THREE.BoxGeometry;
  lanternCore: THREE.OctahedronGeometry;
  lanternGlass: THREE.CylinderGeometry;

  capeClasp: THREE.BoxGeometry;
  capeBody: THREE.BufferGeometry;
  skinCapeBody: THREE.BufferGeometry;
  batCapeBody: THREE.BufferGeometry;

  // Stylized Skin & Aura geometries
  turbanWrap: THREE.TorusGeometry;
  turbanCrown: THREE.SphereGeometry;
  turbanGem: THREE.OctahedronGeometry;
  antenna: THREE.CylinderGeometry;
  pointedEar: THREE.ConeGeometry;
  pauldron: THREE.BoxGeometry;
  pauldronRim: THREE.BoxGeometry;
  headbandBand: THREE.BoxGeometry;
  headbandPlate: THREE.BoxGeometry;
  highCollarBack: THREE.BoxGeometry;
  highCollarSide: THREE.BoxGeometry;
  trenchCoatSkirt: THREE.CylinderGeometry;
  hairSpike: THREE.ConeGeometry;
  hairSpikeTall: THREE.ConeGeometry;
  hairParted: THREE.BoxGeometry;
  hairStrand: THREE.BoxGeometry;
  blindfold: THREE.BoxGeometry;
  cowlMask: THREE.BoxGeometry;
  batEar: THREE.ConeGeometry;
  batCrest: THREE.BoxGeometry;
  utilityBeltPouch: THREE.BoxGeometry;
  peakedCapCrown: THREE.CylinderGeometry;
  peakedCapVisor: THREE.BoxGeometry;
  capEmblem: THREE.OctahedronGeometry;
  goldChainLink: THREE.TorusGeometry;
  eyeSlit: THREE.BoxGeometry;
  chestCore: THREE.OctahedronGeometry;
  sashBand: THREE.CylinderGeometry;

  auraShard: THREE.ConeGeometry;
  auraPillar: THREE.CylinderGeometry;
  auraOrb: THREE.SphereGeometry;
  auraShockwaveRing: THREE.RingGeometry;
  auraSigilHex: THREE.RingGeometry;

  accessoryAuraOuter: THREE.RingGeometry;
  accessoryAuraInner: THREE.RingGeometry;
  accessoryAuraOrb: THREE.OctahedronGeometry;

  hairTop: THREE.BoxGeometry;
  hairBack: THREE.BoxGeometry;
  hairBangs: THREE.BoxGeometry;

  // Role & status visuals
  wolfEarOuter: THREE.ConeGeometry;
  wolfEarInner: THREE.ConeGeometry;
  mayorSash: THREE.BoxGeometry;
  mayorBadge: THREE.OctahedronGeometry;
  padlockTape: THREE.BoxGeometry;
  padlockBody: THREE.BoxGeometry;
  padlockShackle: THREE.TorusGeometry;

  // Rings & indicators
  groundRing: THREE.RingGeometry;
  speakingPulseRing: THREE.RingGeometry;
  auraRing: THREE.RingGeometry;
  dousedDrop: THREE.ConeGeometry;
  dousedDropBase: THREE.SphereGeometry;
  spiritWisp: THREE.OctahedronGeometry;

  // Tombstone (dead players)
  tombstoneBase: THREE.BoxGeometry;
  tombstoneSlab: THREE.BoxGeometry;
  tombstoneCap: THREE.CylinderGeometry;
  tombstoneCrossV: THREE.BoxGeometry;
  tombstoneCrossH: THREE.BoxGeometry;

  // Emote accents
  blushCheek: THREE.BoxGeometry;

  // Anime / Dual-form character geometries
  slimeDome: THREE.SphereGeometry;
  slimeBase: THREE.CylinderGeometry;
  slimeCore: THREE.OctahedronGeometry;
  slimeEye: THREE.BoxGeometry;
  slimeOrbCompanion: THREE.SphereGeometry;

  twinTailLong: THREE.ConeGeometry;
  twinTailShort: THREE.ConeGeometry;
  longHairBack: THREE.BoxGeometry;
  bobHairSide: THREE.BoxGeometry;
  hairRibbon: THREE.BoxGeometry;
  hairBun: THREE.SphereGeometry;
  ahoge: THREE.ConeGeometry;
  hairBraid: THREE.CylinderGeometry;

  maidHeadband: THREE.TorusGeometry;
  eyepatch: THREE.BoxGeometry;
  bambooMuzzle: THREE.CylinderGeometry;
  muzzleStrap: THREE.TorusGeometry;
  elfEar: THREE.ConeGeometry;
  oniHornCrystal: THREE.ConeGeometry;
  demonHornCurved: THREE.ConeGeometry;

  haloRing: THREE.TorusGeometry;
  haloClockHand: THREE.BoxGeometry;
  electroChakraRing: THREE.TorusGeometry;
  electroChakraNode: THREE.OctahedronGeometry;

  wizardBrimWide: THREE.CylinderGeometry;
  wizardConeTall: THREE.ConeGeometry;
  directorHatCrown: THREE.CylinderGeometry;
  directorHatBrim: THREE.CylinderGeometry;
  plumeFlower: THREE.OctahedronGeometry;
  headsetArc: THREE.TorusGeometry;
  headsetCup: THREE.CylinderGeometry;
  roseHeadband: THREE.TorusGeometry;

  pleatedSkirt: THREE.CylinderGeometry;
  flaredDressSkirt: THREE.CylinderGeometry;
  kimonoObi: THREE.CylinderGeometry;
  furCollar: THREE.TorusGeometry;
  shoulderMantle: THREE.CylinderGeometry;

  swordBlade: THREE.BoxGeometry;
  swordGuard: THREE.BoxGeometry;
  swordHilt: THREE.CylinderGeometry;
  swordScabbard: THREE.BoxGeometry;
  staffShaft: THREE.CylinderGeometry;
  staffCrescent: THREE.TorusGeometry;
  flailChain: THREE.CylinderGeometry;
  flailBall: THREE.IcosahedronGeometry;
  flailSpike: THREE.ConeGeometry;
  flintlockBody: THREE.BoxGeometry;
  flintlockBarrel: THREE.CylinderGeometry;
  stilettoNeedle: THREE.ConeGeometry;

  ghostBody: THREE.SphereGeometry;
  ghostArm: THREE.ConeGeometry;
  ghostTail: THREE.ConeGeometry;

  // Upgraded Kurumi Tokisaki dual-form geometries
  kurumiHeaddressArch: THREE.TorusGeometry;
  kurumiHeaddressLace: THREE.TorusGeometry;
  kurumiRuffleDot: THREE.SphereGeometry;
  kurumiRibbonTail: THREE.BoxGeometry;
  kurumiBowWing: THREE.ConeGeometry;
  kurumiTwinTailCurve: THREE.CylinderGeometry;
  kurumiSideLock: THREE.BoxGeometry;
  kurumiChoker: THREE.CylinderGeometry;
  kurumiBustRuffle: THREE.CylinderGeometry;
  kurumiCorsetBand: THREE.CylinderGeometry;
  kurumiCorsetButton: THREE.CylinderGeometry;
  kurumiSkirtTierMid: THREE.CylinderGeometry;
  kurumiSkirtTierLow: THREE.CylinderGeometry;
  kurumiSkirtZigzag: THREE.ConeGeometry;
  kurumiPuffSleeve: THREE.SphereGeometry;
  kurumiEyepatchGauze: THREE.BoxGeometry;
  kurumiEyepatchStrap: THREE.TorusGeometry;
  kurumiRosePetal: THREE.DodecahedronGeometry;
  kurumiPockyStick: THREE.CylinderGeometry;
  kurumiPockyTip: THREE.CylinderGeometry;
  kurumiClockPupil: THREE.RingGeometry;
}

export interface SceneMaterials {
  seatLog: THREE.MeshStandardMaterial;
  seatLogCap: THREE.MeshStandardMaterial;
  pants: THREE.MeshStandardMaterial;
  pantsDark: THREE.MeshStandardMaterial;
  bootLeather: THREE.MeshStandardMaterial;
  bootCuff: THREE.MeshStandardMaterial;
  bootSole: THREE.MeshStandardMaterial;
  belt: THREE.MeshStandardMaterial;
  beltBuckle: THREE.MeshStandardMaterial;
  skin: THREE.MeshStandardMaterial;
  nose: THREE.MeshStandardMaterial;
  hair: THREE.MeshStandardMaterial;
  eyeSclera: THREE.MeshStandardMaterial;
  eyePupil: THREE.MeshStandardMaterial;
  eyebrow: THREE.MeshStandardMaterial;
  wolfEye: THREE.MeshStandardMaterial;
  wolfEarOuter: THREE.MeshStandardMaterial;
  wolfEarInner: THREE.MeshStandardMaterial;
  goldMetal: THREE.MeshStandardMaterial;
  witchBand: THREE.MeshStandardMaterial;
  strawBand: THREE.MeshStandardMaterial;
  mayorSash: THREE.MeshStandardMaterial;
  mayorBadge: THREE.MeshStandardMaterial;
  padlockTape: THREE.MeshStandardMaterial;
  padlockBody: THREE.MeshStandardMaterial;
  padlockShackle: THREE.MeshStandardMaterial;
  ghost: THREE.MeshStandardMaterial;
  tombstoneStone: THREE.MeshStandardMaterial;
  tombstoneDark: THREE.MeshStandardMaterial;
  tombstoneEngrave: THREE.MeshStandardMaterial;
  spiritWisp: THREE.MeshStandardMaterial;
  dousedFlame: THREE.MeshStandardMaterial;
  charmedAura: THREE.MeshBasicMaterial;
  dousedAura: THREE.MeshBasicMaterial;

  // New hat & accessory materials
  wolfHoodFur: THREE.MeshStandardMaterial;
  wolfHoodNose: THREE.MeshStandardMaterial;
  hornBand: THREE.MeshStandardMaterial;
  hornMaterial: THREE.MeshStandardMaterial;
  lanternIron: THREE.MeshStandardMaterial;
  lanternGlow: THREE.MeshStandardMaterial;
  lanternGlass: THREE.MeshStandardMaterial;
  auraEmberRing: THREE.MeshBasicMaterial;
  auraEmberOrb: THREE.MeshStandardMaterial;
  auraMoonRing: THREE.MeshBasicMaterial;
  auraMoonOrb: THREE.MeshStandardMaterial;

  // Stylized Skin & Aura materials
  whiteCloth: THREE.MeshStandardMaterial;
  obsidianCloth: THREE.MeshStandardMaterial;
  charcoalArmor: THREE.MeshStandardMaterial;
  purpleGi: THREE.MeshStandardMaterial;
  crimsonTrim: THREE.MeshStandardMaterial;
  navyUniform: THREE.MeshStandardMaterial;
  indigoSash: THREE.MeshStandardMaterial;
  steelMetal: THREE.MeshStandardMaterial;
  ravenHair: THREE.MeshStandardMaterial;
  silverHair: THREE.MeshStandardMaterial;
  snowHair: THREE.MeshStandardMaterial;
  auburnHair: THREE.MeshStandardMaterial;
  piccoloSkin: THREE.MeshStandardMaterial;
  piccoloNose: THREE.MeshStandardMaterial;
  sharinganEye: THREE.MeshStandardMaterial;
  monarchEye: THREE.MeshStandardMaterial;
  batEye: THREE.MeshStandardMaterial;
  amberEye: THREE.MeshStandardMaterial;
  beastEye: THREE.MeshStandardMaterial;
  sixEyesShimmer: THREE.MeshStandardMaterial;
  auraEmeraldRing: THREE.MeshBasicMaterial;
  auraEmeraldShard: THREE.MeshStandardMaterial;
  auraCrimsonRing: THREE.MeshBasicMaterial;
  auraCrimsonShard: THREE.MeshStandardMaterial;
  auraShadowRing: THREE.MeshBasicMaterial;
  auraShadowPillar: THREE.MeshStandardMaterial;
  auraBeastRing: THREE.MeshBasicMaterial;
  auraBeastShard: THREE.MeshStandardMaterial;
  auraBatRing: THREE.MeshBasicMaterial;
  auraBatWisp: THREE.MeshStandardMaterial;
  auraInfinityRing: THREE.MeshBasicMaterial;
  auraRedOrb: THREE.MeshStandardMaterial;
  auraBlueOrb: THREE.MeshStandardMaterial;
  auraJotaroRing: THREE.MeshBasicMaterial;
  auraJotaroShard: THREE.MeshStandardMaterial;
  auraReiatsuRing: THREE.MeshBasicMaterial;
  auraReiatsuPillar: THREE.MeshStandardMaterial;
  tsundereBlush: THREE.MeshStandardMaterial;
  auraPinkSparkle: THREE.MeshStandardMaterial;

  // Anime / Dual-form character & aura materials
  slimeBody: THREE.MeshStandardMaterial;
  slimeCore: THREE.MeshStandardMaterial;
  slimeGoldenEye: THREE.MeshStandardMaterial;

  kurumiCrimson: THREE.MeshStandardMaterial;
  kurumiClockGold: THREE.MeshStandardMaterial;
  rimuruBlueHair: THREE.MeshStandardMaterial;
  rimuruCoat: THREE.MeshStandardMaterial;
  nezukoPink: THREE.MeshStandardMaterial;
  nezukoBamboo: THREE.MeshStandardMaterial;
  nezukoOrangeTip: THREE.MeshStandardMaterial;
  nezukoDemonEye: THREE.MeshStandardMaterial;
  nezukoFlame: THREE.MeshStandardMaterial;

  remBlueHair: THREE.MeshStandardMaterial;
  remCrystalHorn: THREE.MeshStandardMaterial;
  zeroTwoPinkHair: THREE.MeshStandardMaterial;
  zeroTwoRedHorn: THREE.MeshStandardMaterial;
  zeroTwoTealEye: THREE.MeshStandardMaterial;
  mikuCyanHair: THREE.MeshStandardMaterial;
  mikuVestGray: THREE.MeshStandardMaterial;
  meguminChestnutHair: THREE.MeshStandardMaterial;
  meguminCrimsonCloth: THREE.MeshStandardMaterial;
  saberBlondeHair: THREE.MeshStandardMaterial;
  saberRoyalBlue: THREE.MeshStandardMaterial;
  saberEmeraldEye: THREE.MeshStandardMaterial;
  makimaCoralHair: THREE.MeshStandardMaterial;
  makimaSpiralEye: THREE.MeshStandardMaterial;
  raidenVioletHair: THREE.MeshStandardMaterial;
  raidenKimono: THREE.MeshStandardMaterial;
  raidenElectro: THREE.MeshStandardMaterial;
  yorRoseGold: THREE.MeshStandardMaterial;
  frierenSilverHair: THREE.MeshStandardMaterial;
  asunaAmberHair: THREE.MeshStandardMaterial;
  huTaoBrownHair: THREE.MeshStandardMaterial;
  huTaoPlumEye: THREE.MeshStandardMaterial;
  booTaoGhost: THREE.MeshStandardMaterial;

  ivoryHorn: THREE.MeshStandardMaterial;
  staffWood: THREE.MeshStandardMaterial;

  // Anime Aura Rings & Shards
  auraKurumiRing: THREE.MeshBasicMaterial;
  auraRimuruRing: THREE.MeshBasicMaterial;
  auraRimuruOrb: THREE.MeshStandardMaterial;
  auraNezukoRing: THREE.MeshBasicMaterial;
  auraNezukoPillar: THREE.MeshStandardMaterial;
  auraRemRing: THREE.MeshBasicMaterial;
  auraRemShard: THREE.MeshStandardMaterial;
  auraZeroTwoRing: THREE.MeshBasicMaterial;
  auraMikuRing: THREE.MeshBasicMaterial;
  auraMikuWisp: THREE.MeshStandardMaterial;
  auraMeguminRing: THREE.MeshBasicMaterial;
  auraSaberRing: THREE.MeshBasicMaterial;
  auraRaidenRing: THREE.MeshBasicMaterial;
  auraFrierenRing: THREE.MeshBasicMaterial;
  auraAsunaRing: THREE.MeshBasicMaterial;
  auraHuTaoRing: THREE.MeshBasicMaterial;

  // Upgraded Kurumi Tokisaki dual-form materials
  kurumiAstralFlame: THREE.MeshStandardMaterial;
  kurumiAstralOrange: THREE.MeshStandardMaterial;
  kurumiRoseRed: THREE.MeshStandardMaterial;
  kurumiEyepatchWhite: THREE.MeshStandardMaterial;
  kurumiPockyChoco: THREE.MeshStandardMaterial;
  kurumiPockyBiscuit: THREE.MeshStandardMaterial;
}

export interface SceneAssets {
  geometries: SceneGeometries;
  materials: SceneMaterials;
}

let activeAssets: SceneAssets | null = null;
let assetsRefCount = 0;

interface CachedColorMaterial {
  material: THREE.MeshStandardMaterial;
  refs: number;
}

const colorMaterialCache = new Map<string, CachedColorMaterial>();

function createCapeGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.23, 0);
  shape.lineTo(0.23, 0);
  shape.lineTo(0.41, -0.82);
  shape.lineTo(0, -0.88);
  shape.lineTo(-0.41, -0.82);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.036,
    bevelEnabled: false,
    curveSegments: 2,
  });

  // Add subtle backward drape curve so the cape flows away from the torso/log
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const t = Math.min(1, Math.max(0, -y / 0.88));
    const curveZ = -t * t * 0.22 - t * 0.05;
    pos.setZ(i, pos.getZ(i) + curveZ);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function createSkinCapeGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.27, 0);
  shape.lineTo(0.27, 0);
  shape.lineTo(0.49, -0.96);
  shape.lineTo(0, -1.04);
  shape.lineTo(-0.49, -0.96);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.036,
    bevelEnabled: false,
    curveSegments: 2,
  });

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const t = Math.min(1, Math.max(0, -y / 1.04));
    const curveZ = -t * t * 0.25 - t * 0.06;
    pos.setZ(i, pos.getZ(i) + curveZ);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function createBatCapeGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.28, 0);
  shape.lineTo(0.28, 0);
  shape.lineTo(0.56, -0.98);
  shape.lineTo(0.32, -0.88);
  shape.lineTo(0.14, -1.04);
  shape.lineTo(0, -0.92);
  shape.lineTo(-0.14, -1.04);
  shape.lineTo(-0.32, -0.88);
  shape.lineTo(-0.56, -0.98);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.034,
    bevelEnabled: false,
    curveSegments: 2,
  });

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const t = Math.min(1, Math.max(0, -y / 1.04));
    const curveZ = -t * t * 0.24 - t * 0.06;
    pos.setZ(i, pos.getZ(i) + curveZ);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function createSceneAssets(): SceneAssets {
  const geometries: SceneGeometries = {
    seatLog: new THREE.CylinderGeometry(0.28, 0.3, 1.36, 9),
    seatLogCap: new THREE.CylinderGeometry(0.245, 0.245, 0.025, 9),

    hips: new THREE.BoxGeometry(0.5, 0.18, 0.36),
    thigh: new THREE.BoxGeometry(0.17, 0.17, 0.42),
    thighVertical: new THREE.BoxGeometry(0.17, 0.36, 0.17),
    shin: new THREE.BoxGeometry(0.15, 0.34, 0.15),
    bootCuff: new THREE.BoxGeometry(0.18, 0.075, 0.18),
    bootFoot: new THREE.BoxGeometry(0.175, 0.15, 0.27),
    bootSole: new THREE.BoxGeometry(0.185, 0.035, 0.29),
    torso: new THREE.CylinderGeometry(0.23, 0.3, 0.66, 7),
    belt: new THREE.CylinderGeometry(0.295, 0.305, 0.085, 7),
    beltBuckle: new THREE.BoxGeometry(0.11, 0.095, 0.045),
    scarfCollar: new THREE.TorusGeometry(0.165, 0.055, 6, 12),
    scarfTail: new THREE.BoxGeometry(0.11, 0.24, 0.04),
    neck: new THREE.CylinderGeometry(0.095, 0.115, 0.11, 7),
    upperArm: new THREE.BoxGeometry(0.13, 0.33, 0.13),
    forearm: new THREE.BoxGeometry(0.115, 0.36, 0.115),
    hand: new THREE.IcosahedronGeometry(0.068, 0),
    head: new THREE.BoxGeometry(0.42, 0.42, 0.42),
    headPreview: new THREE.DodecahedronGeometry(0.32, 1),
    eyeSclera: new THREE.BoxGeometry(0.076, 0.076, 0.018),
    eyePupil: new THREE.BoxGeometry(0.044, 0.056, 0.022),
    eyebrow: new THREE.BoxGeometry(0.095, 0.024, 0.024),
    nose: new THREE.BoxGeometry(0.052, 0.052, 0.042),
    blushCheek: new THREE.BoxGeometry(0.082, 0.032, 0.012),

    beanieBrim: new THREE.CylinderGeometry(0.265, 0.275, 0.12, 8),
    beanieDome: new THREE.SphereGeometry(0.255, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.55),
    beaniePom: new THREE.IcosahedronGeometry(0.08, 1),

    witchBrim: new THREE.CylinderGeometry(0.48, 0.5, 0.045, 10),
    witchBand: new THREE.CylinderGeometry(0.23, 0.25, 0.065, 9),
    witchCone: new THREE.ConeGeometry(0.24, 0.62, 8),

    strawBrim: new THREE.CylinderGeometry(0.5, 0.52, 0.04, 12),
    strawBand: new THREE.CylinderGeometry(0.248, 0.255, 0.055, 10),
    strawCrown: new THREE.CylinderGeometry(0.225, 0.245, 0.17, 10),

    crownBand: new THREE.CylinderGeometry(0.25, 0.24, 0.11, 8),
    crownSpike: new THREE.ConeGeometry(0.065, 0.14, 4),
    crownGem: new THREE.OctahedronGeometry(0.045, 0),

    bandanaWrap: new THREE.BoxGeometry(0.455, 0.11, 0.455),
    bandanaTop: new THREE.BoxGeometry(0.43, 0.06, 0.43),
    bandanaKnot: new THREE.IcosahedronGeometry(0.058, 0),
    bandanaTail: new THREE.BoxGeometry(0.045, 0.18, 0.025),

    wolfHoodCowl: new THREE.BoxGeometry(0.475, 0.34, 0.46),
    wolfHoodTop: new THREE.BoxGeometry(0.495, 0.14, 0.48),
    wolfHoodEarOuter: new THREE.ConeGeometry(0.098, 0.25, 4),
    wolfHoodEarInner: new THREE.ConeGeometry(0.054, 0.155, 4),
    wolfHoodSnout: new THREE.BoxGeometry(0.18, 0.085, 0.16),
    wolfHoodNose: new THREE.BoxGeometry(0.072, 0.052, 0.052),

    hornBand: new THREE.CylinderGeometry(0.248, 0.255, 0.065, 10),
    hornBase: new THREE.ConeGeometry(0.068, 0.24, 6),
    hornTip: new THREE.ConeGeometry(0.044, 0.22, 6),

    lanternHook: new THREE.TorusGeometry(0.048, 0.012, 6, 10, Math.PI * 1.35),
    lanternCap: new THREE.ConeGeometry(0.11, 0.085, 6),
    lanternBase: new THREE.CylinderGeometry(0.088, 0.098, 0.045, 6),
    lanternPost: new THREE.BoxGeometry(0.016, 0.19, 0.016),
    lanternCore: new THREE.OctahedronGeometry(0.066, 0),
    lanternGlass: new THREE.CylinderGeometry(0.078, 0.072, 0.175, 6),

    capeClasp: new THREE.BoxGeometry(0.48, 0.075, 0.09),
    capeBody: createCapeGeometry(),
    skinCapeBody: createSkinCapeGeometry(),
    batCapeBody: createBatCapeGeometry(),

    turbanWrap: new THREE.TorusGeometry(0.225, 0.085, 8, 14),
    turbanCrown: new THREE.SphereGeometry(0.235, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.62),
    turbanGem: new THREE.OctahedronGeometry(0.052, 0),
    antenna: new THREE.CylinderGeometry(0.016, 0.024, 0.18, 6),
    pointedEar: new THREE.ConeGeometry(0.055, 0.18, 4),
    pauldron: new THREE.BoxGeometry(0.24, 0.13, 0.34),
    pauldronRim: new THREE.BoxGeometry(0.27, 0.045, 0.37),
    headbandBand: new THREE.BoxGeometry(0.45, 0.08, 0.45),
    headbandPlate: new THREE.BoxGeometry(0.22, 0.065, 0.025),
    highCollarBack: new THREE.BoxGeometry(0.48, 0.24, 0.07),
    highCollarSide: new THREE.BoxGeometry(0.06, 0.22, 0.32),
    trenchCoatSkirt: new THREE.CylinderGeometry(0.30, 0.38, 0.42, 8),
    hairSpike: new THREE.ConeGeometry(0.075, 0.26, 4),
    hairSpikeTall: new THREE.ConeGeometry(0.085, 0.36, 4),
    hairParted: new THREE.BoxGeometry(0.22, 0.09, 0.12),
    hairStrand: new THREE.BoxGeometry(0.036, 0.16, 0.036),
    blindfold: new THREE.BoxGeometry(0.445, 0.115, 0.445),
    cowlMask: new THREE.BoxGeometry(0.445, 0.27, 0.445),
    batEar: new THREE.ConeGeometry(0.055, 0.24, 4),
    batCrest: new THREE.BoxGeometry(0.18, 0.08, 0.025),
    utilityBeltPouch: new THREE.BoxGeometry(0.08, 0.085, 0.06),
    peakedCapCrown: new THREE.CylinderGeometry(0.23, 0.245, 0.14, 8),
    peakedCapVisor: new THREE.BoxGeometry(0.34, 0.032, 0.20),
    capEmblem: new THREE.OctahedronGeometry(0.042, 0),
    goldChainLink: new THREE.TorusGeometry(0.052, 0.014, 5, 8),
    eyeSlit: new THREE.BoxGeometry(0.09, 0.032, 0.022),
    chestCore: new THREE.OctahedronGeometry(0.058, 0),
    sashBand: new THREE.CylinderGeometry(0.308, 0.318, 0.11, 8),

    auraShard: new THREE.ConeGeometry(0.052, 0.28, 4),
    auraPillar: new THREE.CylinderGeometry(0.04, 0.065, 0.95, 6),
    auraOrb: new THREE.SphereGeometry(0.075, 10, 8),
    auraShockwaveRing: new THREE.RingGeometry(0.55, 0.72, 32),
    auraSigilHex: new THREE.RingGeometry(0.76, 0.86, 6),

    accessoryAuraOuter: new THREE.RingGeometry(0.68, 0.78, 28),
    accessoryAuraInner: new THREE.RingGeometry(0.48, 0.55, 6),
    accessoryAuraOrb: new THREE.OctahedronGeometry(0.052, 0),

    hairTop: new THREE.BoxGeometry(0.45, 0.1, 0.44),
    hairBack: new THREE.BoxGeometry(0.44, 0.28, 0.08),
    hairBangs: new THREE.BoxGeometry(0.24, 0.07, 0.06),

    wolfEarOuter: new THREE.ConeGeometry(0.09, 0.22, 4),
    wolfEarInner: new THREE.ConeGeometry(0.05, 0.14, 4),
    mayorSash: new THREE.BoxGeometry(0.62, 0.095, 0.56),
    mayorBadge: new THREE.OctahedronGeometry(0.07, 0),
    padlockTape: new THREE.BoxGeometry(0.28, 0.045, 0.02),
    padlockBody: new THREE.BoxGeometry(0.13, 0.11, 0.05),
    padlockShackle: new THREE.TorusGeometry(0.045, 0.014, 6, 12, Math.PI),

    groundRing: new THREE.RingGeometry(0.78, 0.98, 28),
    speakingPulseRing: new THREE.RingGeometry(0.62, 0.74, 28),
    auraRing: new THREE.RingGeometry(0.98, 1.12, 28),
    dousedDrop: new THREE.ConeGeometry(0.065, 0.14, 6),
    dousedDropBase: new THREE.SphereGeometry(0.065, 6, 6),
    spiritWisp: new THREE.OctahedronGeometry(0.065, 0),

    tombstoneBase: new THREE.BoxGeometry(0.76, 0.14, 0.44),
    tombstoneSlab: new THREE.BoxGeometry(0.56, 0.62, 0.18),
    tombstoneCap: new THREE.CylinderGeometry(0.28, 0.28, 0.18, 10, 1, false, 0, Math.PI),
    tombstoneCrossV: new THREE.BoxGeometry(0.08, 0.34, 0.04),
    tombstoneCrossH: new THREE.BoxGeometry(0.24, 0.08, 0.04),

    // Anime / Dual-form character geometries
    slimeDome: new THREE.SphereGeometry(0.42, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.68),
    slimeBase: new THREE.CylinderGeometry(0.44, 0.5, 0.14, 18),
    slimeCore: new THREE.OctahedronGeometry(0.14, 1),
    slimeEye: new THREE.BoxGeometry(0.085, 0.036, 0.03),
    slimeOrbCompanion: new THREE.SphereGeometry(0.12, 12, 10),

    twinTailLong: new THREE.ConeGeometry(0.095, 0.78, 6),
    twinTailShort: new THREE.ConeGeometry(0.08, 0.44, 6),
    longHairBack: new THREE.BoxGeometry(0.46, 0.72, 0.09),
    bobHairSide: new THREE.BoxGeometry(0.09, 0.34, 0.24),
    hairRibbon: new THREE.BoxGeometry(0.14, 0.06, 0.05),
    hairBun: new THREE.SphereGeometry(0.12, 10, 8),
    ahoge: new THREE.ConeGeometry(0.025, 0.16, 4),
    hairBraid: new THREE.CylinderGeometry(0.048, 0.032, 0.62, 6),

    maidHeadband: new THREE.TorusGeometry(0.23, 0.035, 6, 14, Math.PI),
    eyepatch: new THREE.BoxGeometry(0.11, 0.09, 0.035),
    bambooMuzzle: new THREE.CylinderGeometry(0.045, 0.045, 0.22, 8),
    muzzleStrap: new THREE.TorusGeometry(0.22, 0.014, 6, 14),
    elfEar: new THREE.ConeGeometry(0.042, 0.2, 4),
    oniHornCrystal: new THREE.ConeGeometry(0.038, 0.17, 5),
    demonHornCurved: new THREE.ConeGeometry(0.044, 0.21, 5),

    haloRing: new THREE.TorusGeometry(0.46, 0.025, 8, 24),
    haloClockHand: new THREE.BoxGeometry(0.026, 0.34, 0.02),
    electroChakraRing: new THREE.TorusGeometry(0.44, 0.028, 8, 24),
    electroChakraNode: new THREE.OctahedronGeometry(0.058, 0),

    wizardBrimWide: new THREE.CylinderGeometry(0.56, 0.58, 0.045, 14),
    wizardConeTall: new THREE.ConeGeometry(0.26, 0.72, 10),
    directorHatCrown: new THREE.CylinderGeometry(0.25, 0.26, 0.18, 10),
    directorHatBrim: new THREE.CylinderGeometry(0.38, 0.4, 0.035, 12),
    plumeFlower: new THREE.OctahedronGeometry(0.068, 0),
    headsetArc: new THREE.TorusGeometry(0.235, 0.022, 6, 14, Math.PI),
    headsetCup: new THREE.CylinderGeometry(0.068, 0.068, 0.05, 8),
    roseHeadband: new THREE.TorusGeometry(0.225, 0.026, 6, 14),

    pleatedSkirt: new THREE.CylinderGeometry(0.27, 0.41, 0.38, 12),
    flaredDressSkirt: new THREE.CylinderGeometry(0.26, 0.52, 0.5, 14),
    kimonoObi: new THREE.CylinderGeometry(0.295, 0.31, 0.16, 10),
    furCollar: new THREE.TorusGeometry(0.21, 0.068, 8, 14),
    shoulderMantle: new THREE.CylinderGeometry(0.28, 0.36, 0.22, 10),

    swordBlade: new THREE.BoxGeometry(0.045, 0.88, 0.018),
    swordGuard: new THREE.BoxGeometry(0.18, 0.036, 0.045),
    swordHilt: new THREE.CylinderGeometry(0.022, 0.022, 0.18, 6),
    swordScabbard: new THREE.BoxGeometry(0.055, 0.82, 0.03),
    staffShaft: new THREE.CylinderGeometry(0.022, 0.026, 1.38, 7),
    staffCrescent: new THREE.TorusGeometry(0.14, 0.024, 6, 14, Math.PI * 1.4),
    flailChain: new THREE.CylinderGeometry(0.012, 0.012, 0.34, 5),
    flailBall: new THREE.IcosahedronGeometry(0.11, 0),
    flailSpike: new THREE.ConeGeometry(0.024, 0.08, 4),
    flintlockBody: new THREE.BoxGeometry(0.045, 0.085, 0.22),
    flintlockBarrel: new THREE.CylinderGeometry(0.018, 0.022, 0.32, 6),
    stilettoNeedle: new THREE.ConeGeometry(0.02, 0.34, 5),

    ghostBody: new THREE.SphereGeometry(0.14, 12, 10),
    ghostArm: new THREE.ConeGeometry(0.04, 0.11, 6),
    ghostTail: new THREE.ConeGeometry(0.11, 0.14, 8),

    // Upgraded Kurumi Tokisaki dual-form geometries
    kurumiHeaddressArch: new THREE.TorusGeometry(0.245, 0.048, 7, 16, Math.PI),
    kurumiHeaddressLace: new THREE.TorusGeometry(0.256, 0.017, 6, 16, Math.PI),
    kurumiRuffleDot: new THREE.SphereGeometry(0.036, 6, 5),
    kurumiRibbonTail: new THREE.BoxGeometry(0.045, 0.24, 0.018),
    kurumiBowWing: new THREE.ConeGeometry(0.085, 0.16, 4),
    kurumiTwinTailCurve: new THREE.CylinderGeometry(0.068, 0.024, 0.96, 7),
    kurumiSideLock: new THREE.BoxGeometry(0.062, 0.36, 0.062),
    kurumiChoker: new THREE.CylinderGeometry(0.125, 0.132, 0.048, 10),
    kurumiBustRuffle: new THREE.CylinderGeometry(0.252, 0.248, 0.07, 10),
    kurumiCorsetBand: new THREE.CylinderGeometry(0.268, 0.298, 0.26, 10),
    kurumiCorsetButton: new THREE.CylinderGeometry(0.019, 0.019, 0.018, 8),
    kurumiSkirtTierMid: new THREE.CylinderGeometry(0.31, 0.56, 0.28, 14),
    kurumiSkirtTierLow: new THREE.CylinderGeometry(0.38, 0.62, 0.22, 14),
    kurumiSkirtZigzag: new THREE.ConeGeometry(0.068, 0.14, 4),
    kurumiPuffSleeve: new THREE.SphereGeometry(0.115, 10, 8),
    kurumiEyepatchGauze: new THREE.BoxGeometry(0.128, 0.098, 0.032),
    kurumiEyepatchStrap: new THREE.TorusGeometry(0.224, 0.0085, 5, 18),
    kurumiRosePetal: new THREE.DodecahedronGeometry(0.056, 0),
    kurumiPockyStick: new THREE.CylinderGeometry(0.011, 0.011, 0.11, 6),
    kurumiPockyTip: new THREE.CylinderGeometry(0.0105, 0.0105, 0.042, 6),
    kurumiClockPupil: new THREE.RingGeometry(0.012, 0.029, 12),
  };

  const materials: SceneMaterials = {
    seatLog: new THREE.MeshStandardMaterial({ color: '#5c3a21', roughness: 0.94, flatShading: true }),
    seatLogCap: new THREE.MeshStandardMaterial({ color: '#a47148', roughness: 0.88, flatShading: true }),
    pants: new THREE.MeshStandardMaterial({ color: '#2c3e50', roughness: 0.85, flatShading: true }),
    pantsDark: new THREE.MeshStandardMaterial({ color: '#243342', roughness: 0.86, flatShading: true }),
    bootLeather: new THREE.MeshStandardMaterial({ color: '#29201b', roughness: 0.88, flatShading: true }),
    bootCuff: new THREE.MeshStandardMaterial({ color: '#574134', roughness: 0.9, flatShading: true }),
    bootSole: new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.95, flatShading: true }),
    belt: new THREE.MeshStandardMaterial({ color: '#3b2f2f', roughness: 0.9, flatShading: true }),
    beltBuckle: new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.28, metalness: 0.72, flatShading: true }),
    skin: new THREE.MeshStandardMaterial({ color: '#f5cba7', roughness: 0.78, flatShading: true }),
    nose: new THREE.MeshStandardMaterial({ color: '#e8b48a', roughness: 0.8, flatShading: true }),
    hair: new THREE.MeshStandardMaterial({ color: '#3b2518', roughness: 0.9, flatShading: true }),
    eyeSclera: new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.35, flatShading: true }),
    eyePupil: new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.3, flatShading: true }),
    eyebrow: new THREE.MeshStandardMaterial({ color: '#2d1b12', roughness: 0.85, flatShading: true }),
    wolfEye: new THREE.MeshStandardMaterial({
      color: '#ef4444',
      emissive: '#dc2626',
      emissiveIntensity: 2.2,
      roughness: 0.2,
      flatShading: true,
      toneMapped: false,
    }),
    wolfEarOuter: new THREE.MeshStandardMaterial({ color: '#451a1a', roughness: 0.85, flatShading: true }),
    wolfEarInner: new THREE.MeshStandardMaterial({ color: '#fca5a5', roughness: 0.8, flatShading: true }),
    goldMetal: new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.28, metalness: 0.65, flatShading: true }),
    witchBand: new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.5, metalness: 0.2, flatShading: true }),
    strawBand: new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.75, flatShading: true }),
    mayorSash: new THREE.MeshStandardMaterial({
      color: '#facc15',
      emissive: '#b45309',
      emissiveIntensity: 0.35,
      roughness: 0.4,
      metalness: 0.35,
      flatShading: true,
    }),
    mayorBadge: new THREE.MeshStandardMaterial({
      color: '#fef08a',
      emissive: '#f59e0b',
      emissiveIntensity: 0.8,
      roughness: 0.2,
      metalness: 0.75,
      flatShading: true,
    }),
    padlockTape: new THREE.MeshStandardMaterial({
      color: '#facc15',
      emissive: '#ca8a04',
      emissiveIntensity: 0.6,
      flatShading: true,
    }),
    padlockBody: new THREE.MeshStandardMaterial({
      color: '#14b8a6',
      emissive: '#0d9488',
      emissiveIntensity: 0.7,
      metalness: 0.4,
      roughness: 0.3,
    }),
    padlockShackle: new THREE.MeshStandardMaterial({
      color: '#e2e8f0',
      metalness: 0.7,
      roughness: 0.25,
    }),
    ghost: new THREE.MeshStandardMaterial({
      color: '#7dd3fc',
      emissive: '#38bdf8',
      emissiveIntensity: 0.55,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
      flatShading: true,
      roughness: 0.25,
      metalness: 0.1,
    }),
    tombstoneStone: new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.94, flatShading: true }),
    tombstoneDark: new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.96, flatShading: true }),
    tombstoneEngrave: new THREE.MeshStandardMaterial({
      color: '#cbd5e1',
      emissive: '#38bdf8',
      emissiveIntensity: 0.25,
      roughness: 0.7,
      flatShading: true,
    }),
    spiritWisp: new THREE.MeshStandardMaterial({
      color: '#bae6fd',
      emissive: '#38bdf8',
      emissiveIntensity: 1.8,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
      flatShading: true,
      toneMapped: false,
    }),
    dousedFlame: new THREE.MeshStandardMaterial({
      color: '#fb923c',
      emissive: '#f97316',
      emissiveIntensity: 1.8,
      roughness: 0.25,
      flatShading: true,
      toneMapped: false,
    }),
    charmedAura: new THREE.MeshBasicMaterial({
      color: '#d946ef',
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
    dousedAura: new THREE.MeshBasicMaterial({
      color: '#f97316',
      transparent: true,
      opacity: 0.75,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
    wolfHoodFur: new THREE.MeshStandardMaterial({
      color: '#475569',
      roughness: 0.9,
      flatShading: true,
    }),
    wolfHoodNose: new THREE.MeshStandardMaterial({
      color: '#0f172a',
      roughness: 0.42,
      flatShading: true,
    }),
    hornBand: new THREE.MeshStandardMaterial({
      color: '#1e1b24',
      roughness: 0.5,
      metalness: 0.55,
      flatShading: true,
    }),
    hornMaterial: new THREE.MeshStandardMaterial({
      color: '#7f1d1d',
      emissive: '#450a0a',
      emissiveIntensity: 0.3,
      roughness: 0.42,
      metalness: 0.18,
      flatShading: true,
    }),
    lanternIron: new THREE.MeshStandardMaterial({
      color: '#1e293b',
      roughness: 0.52,
      metalness: 0.62,
      flatShading: true,
    }),
    lanternGlow: new THREE.MeshStandardMaterial({
      color: '#fef08a',
      emissive: '#f59e0b',
      emissiveIntensity: 2.35,
      roughness: 0.2,
      flatShading: true,
      toneMapped: false,
    }),
    lanternGlass: new THREE.MeshStandardMaterial({
      color: '#fde68a',
      emissive: '#f59e0b',
      emissiveIntensity: 0.75,
      transparent: true,
      opacity: 0.46,
      roughness: 0.15,
      flatShading: true,
    }),
    auraEmberRing: new THREE.MeshBasicMaterial({
      color: '#f97316',
      transparent: true,
      opacity: 0.68,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
    auraEmberOrb: new THREE.MeshStandardMaterial({
      color: '#fdba74',
      emissive: '#f97316',
      emissiveIntensity: 2.2,
      roughness: 0.2,
      flatShading: true,
      toneMapped: false,
    }),
    auraMoonRing: new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.68,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
    auraMoonOrb: new THREE.MeshStandardMaterial({
      color: '#bae6fd',
      emissive: '#60a5fa',
      emissiveIntensity: 2.2,
      roughness: 0.2,
      flatShading: true,
      toneMapped: false,
    }),
    tsundereBlush: new THREE.MeshStandardMaterial({
      color: '#fb7185',
      emissive: '#f43f5e',
      emissiveIntensity: 0.65,
      roughness: 0.45,
      flatShading: true,
    }),
    auraPinkSparkle: new THREE.MeshStandardMaterial({
      color: '#f472b6',
      emissive: '#ec4899',
      emissiveIntensity: 1.7,
      roughness: 0.2,
      flatShading: true,
      toneMapped: false,
    }),

    whiteCloth: new THREE.MeshStandardMaterial({
      color: '#f8fafc',
      roughness: 0.75,
      flatShading: true,
    }),
    obsidianCloth: new THREE.MeshStandardMaterial({
      color: '#0f172a',
      roughness: 0.72,
      flatShading: true,
    }),
    charcoalArmor: new THREE.MeshStandardMaterial({
      color: '#1e293b',
      roughness: 0.58,
      metalness: 0.25,
      flatShading: true,
    }),
    purpleGi: new THREE.MeshStandardMaterial({
      color: '#5b21b6',
      roughness: 0.8,
      flatShading: true,
    }),
    crimsonTrim: new THREE.MeshStandardMaterial({
      color: '#dc2626',
      roughness: 0.72,
      flatShading: true,
    }),
    navyUniform: new THREE.MeshStandardMaterial({
      color: '#172554',
      roughness: 0.78,
      flatShading: true,
    }),
    indigoSash: new THREE.MeshStandardMaterial({
      color: '#4c1d95',
      roughness: 0.72,
      flatShading: true,
    }),
    steelMetal: new THREE.MeshStandardMaterial({
      color: '#94a3b8',
      roughness: 0.28,
      metalness: 0.82,
      flatShading: true,
    }),
    ravenHair: new THREE.MeshStandardMaterial({
      color: '#09090b',
      roughness: 0.88,
      flatShading: true,
    }),
    silverHair: new THREE.MeshStandardMaterial({
      color: '#e2e8f0',
      roughness: 0.65,
      flatShading: true,
    }),
    snowHair: new THREE.MeshStandardMaterial({
      color: '#f8fafc',
      roughness: 0.6,
      flatShading: true,
    }),
    auburnHair: new THREE.MeshStandardMaterial({
      color: '#451a03',
      roughness: 0.85,
      flatShading: true,
    }),
    piccoloSkin: new THREE.MeshStandardMaterial({
      color: '#4ade80',
      roughness: 0.76,
      flatShading: true,
    }),
    piccoloNose: new THREE.MeshStandardMaterial({
      color: '#22c55e',
      roughness: 0.78,
      flatShading: true,
    }),
    sharinganEye: new THREE.MeshStandardMaterial({
      color: '#ef4444',
      emissive: '#ef4444',
      emissiveIntensity: 2.2,
      roughness: 0.2,
      flatShading: true,
      toneMapped: false,
    }),
    monarchEye: new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#a855f7',
      emissiveIntensity: 2.1,
      roughness: 0.2,
      flatShading: true,
      toneMapped: false,
    }),
    batEye: new THREE.MeshStandardMaterial({
      color: '#f8fafc',
      emissive: '#e0f2fe',
      emissiveIntensity: 1.9,
      roughness: 0.2,
      flatShading: true,
      toneMapped: false,
    }),
    amberEye: new THREE.MeshStandardMaterial({
      color: '#fbbf24',
      emissive: '#d97706',
      emissiveIntensity: 1.3,
      roughness: 0.25,
      flatShading: true,
      toneMapped: false,
    }),
    beastEye: new THREE.MeshStandardMaterial({
      color: '#f43f5e',
      emissive: '#e11d48',
      emissiveIntensity: 1.8,
      roughness: 0.2,
      flatShading: true,
      toneMapped: false,
    }),
    sixEyesShimmer: new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#0ea5e9',
      emissiveIntensity: 1.6,
      roughness: 0.2,
      transparent: true,
      opacity: 0.75,
      flatShading: true,
      toneMapped: false,
    }),
    auraEmeraldRing: new THREE.MeshBasicMaterial({
      color: '#4ade80',
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
    auraEmeraldShard: new THREE.MeshStandardMaterial({
      color: '#bbf7d0',
      emissive: '#4ade80',
      emissiveIntensity: 1.9,
      transparent: true,
      opacity: 0.85,
      roughness: 0.2,
      flatShading: true,
      toneMapped: false,
    }),
    auraCrimsonRing: new THREE.MeshBasicMaterial({
      color: '#ef4444',
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
    auraCrimsonShard: new THREE.MeshStandardMaterial({
      color: '#18181b',
      emissive: '#dc2626',
      emissiveIntensity: 2.0,
      transparent: true,
      opacity: 0.9,
      roughness: 0.25,
      flatShading: true,
      toneMapped: false,
    }),
    auraShadowRing: new THREE.MeshBasicMaterial({
      color: '#9333ea',
      transparent: true,
      opacity: 0.74,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
    auraShadowPillar: new THREE.MeshStandardMaterial({
      color: '#1e1b4b',
      emissive: '#7e22ce',
      emissiveIntensity: 1.85,
      transparent: true,
      opacity: 0.78,
      roughness: 0.25,
      flatShading: true,
      toneMapped: false,
    }),
    auraBeastRing: new THREE.MeshBasicMaterial({
      color: '#e2e8f0',
      transparent: true,
      opacity: 0.74,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
    auraBeastShard: new THREE.MeshStandardMaterial({
      color: '#f8fafc',
      emissive: '#c084fc',
      emissiveIntensity: 2.2,
      transparent: true,
      opacity: 0.88,
      roughness: 0.15,
      flatShading: true,
      toneMapped: false,
    }),
    auraBatRing: new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.56,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
    auraBatWisp: new THREE.MeshStandardMaterial({
      color: '#0f172a',
      emissive: '#0284c7',
      emissiveIntensity: 1.4,
      transparent: true,
      opacity: 0.85,
      roughness: 0.3,
      flatShading: true,
      toneMapped: false,
    }),
    auraInfinityRing: new THREE.MeshBasicMaterial({
      color: '#22d3ee',
      transparent: true,
      opacity: 0.7,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
    auraRedOrb: new THREE.MeshStandardMaterial({
      color: '#f87171',
      emissive: '#ef4444',
      emissiveIntensity: 2.3,
      roughness: 0.15,
      flatShading: true,
      toneMapped: false,
    }),
    auraBlueOrb: new THREE.MeshStandardMaterial({
      color: '#60a5fa',
      emissive: '#2563eb',
      emissiveIntensity: 2.3,
      roughness: 0.15,
      flatShading: true,
      toneMapped: false,
    }),
    auraJotaroRing: new THREE.MeshBasicMaterial({
      color: '#a855f7',
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
    auraJotaroShard: new THREE.MeshStandardMaterial({
      color: '#c084fc',
      emissive: '#9333ea',
      emissiveIntensity: 2.1,
      transparent: true,
      opacity: 0.9,
      roughness: 0.2,
      flatShading: true,
      toneMapped: false,
    }),
    auraReiatsuRing: new THREE.MeshBasicMaterial({
      color: '#fbbf24',
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
    auraReiatsuPillar: new THREE.MeshStandardMaterial({
      color: '#fde68a',
      emissive: '#f59e0b',
      emissiveIntensity: 1.9,
      transparent: true,
      opacity: 0.74,
      roughness: 0.2,
      flatShading: true,
      toneMapped: false,
    }),

    slimeBody: new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#0284c7',
      emissiveIntensity: 0.45,
      transparent: true,
      opacity: 0.84,
      roughness: 0.18,
      metalness: 0.08,
      flatShading: false,
    }),
    slimeCore: new THREE.MeshStandardMaterial({
      color: '#bae6fd',
      emissive: '#7dd3fc',
      emissiveIntensity: 1.6,
      roughness: 0.2,
      toneMapped: false,
    }),
    slimeGoldenEye: new THREE.MeshStandardMaterial({
      color: '#facc15',
      emissive: '#eab308',
      emissiveIntensity: 1.35,
      roughness: 0.25,
      flatShading: true,
      toneMapped: false,
    }),

    kurumiCrimson: new THREE.MeshStandardMaterial({
      color: '#be123c',
      roughness: 0.65,
      flatShading: true,
    }),
    kurumiClockGold: new THREE.MeshStandardMaterial({
      color: '#fbbf24',
      emissive: '#d97706',
      emissiveIntensity: 1.5,
      roughness: 0.22,
      metalness: 0.75,
      flatShading: true,
      toneMapped: false,
    }),
    kurumiAstralFlame: new THREE.MeshStandardMaterial({
      color: '#ea4c23',
      emissive: '#991b1b',
      emissiveIntensity: 0.22,
      roughness: 0.58,
      flatShading: true,
    }),
    kurumiAstralOrange: new THREE.MeshStandardMaterial({
      color: '#f97316',
      emissive: '#c2410c',
      emissiveIntensity: 0.25,
      roughness: 0.55,
      flatShading: true,
    }),
    kurumiRoseRed: new THREE.MeshStandardMaterial({
      color: '#b91c1c',
      emissive: '#7f1d1d',
      emissiveIntensity: 0.18,
      roughness: 0.52,
      flatShading: true,
    }),
    kurumiEyepatchWhite: new THREE.MeshStandardMaterial({
      color: '#f8fafc',
      roughness: 0.45,
      flatShading: true,
    }),
    kurumiPockyChoco: new THREE.MeshStandardMaterial({
      color: '#3e1f14',
      roughness: 0.42,
      flatShading: true,
    }),
    kurumiPockyBiscuit: new THREE.MeshStandardMaterial({
      color: '#e6be8a',
      roughness: 0.68,
      flatShading: true,
    }),
    rimuruBlueHair: new THREE.MeshStandardMaterial({
      color: '#7dd3fc',
      roughness: 0.58,
      flatShading: true,
    }),
    rimuruCoat: new THREE.MeshStandardMaterial({
      color: '#1e1b4b',
      roughness: 0.7,
      flatShading: true,
    }),
    nezukoPink: new THREE.MeshStandardMaterial({
      color: '#f9a8d4',
      roughness: 0.76,
      flatShading: true,
    }),
    nezukoBamboo: new THREE.MeshStandardMaterial({
      color: '#22c55e',
      roughness: 0.68,
      flatShading: true,
    }),
    nezukoOrangeTip: new THREE.MeshStandardMaterial({
      color: '#fb923c',
      roughness: 0.76,
      flatShading: true,
    }),
    nezukoDemonEye: new THREE.MeshStandardMaterial({
      color: '#f472b6',
      emissive: '#ec4899',
      emissiveIntensity: 2.1,
      roughness: 0.2,
      flatShading: true,
      toneMapped: false,
    }),
    nezukoFlame: new THREE.MeshStandardMaterial({
      color: '#f43f5e',
      emissive: '#ec4899',
      emissiveIntensity: 2.2,
      transparent: true,
      opacity: 0.88,
      roughness: 0.2,
      flatShading: true,
      toneMapped: false,
    }),

    remBlueHair: new THREE.MeshStandardMaterial({
      color: '#60a5fa',
      roughness: 0.64,
      flatShading: true,
    }),
    remCrystalHorn: new THREE.MeshStandardMaterial({
      color: '#e0f2fe',
      emissive: '#93c5fd',
      emissiveIntensity: 1.4,
      roughness: 0.18,
      flatShading: true,
      toneMapped: false,
    }),
    zeroTwoPinkHair: new THREE.MeshStandardMaterial({
      color: '#fbcfe8',
      roughness: 0.66,
      flatShading: true,
    }),
    zeroTwoRedHorn: new THREE.MeshStandardMaterial({
      color: '#e11d48',
      emissive: '#be123c',
      emissiveIntensity: 0.55,
      roughness: 0.35,
      flatShading: true,
    }),
    zeroTwoTealEye: new THREE.MeshStandardMaterial({
      color: '#2dd4bf',
      emissive: '#14b8a6',
      emissiveIntensity: 1.4,
      roughness: 0.25,
      flatShading: true,
      toneMapped: false,
    }),
    mikuCyanHair: new THREE.MeshStandardMaterial({
      color: '#22d3ee',
      roughness: 0.58,
      flatShading: true,
    }),
    mikuVestGray: new THREE.MeshStandardMaterial({
      color: '#cbd5e1',
      roughness: 0.62,
      flatShading: true,
    }),
    meguminChestnutHair: new THREE.MeshStandardMaterial({
      color: '#5c3317',
      roughness: 0.78,
      flatShading: true,
    }),
    meguminCrimsonCloth: new THREE.MeshStandardMaterial({
      color: '#b91c1c',
      roughness: 0.72,
      flatShading: true,
    }),
    saberBlondeHair: new THREE.MeshStandardMaterial({
      color: '#fde047',
      roughness: 0.58,
      flatShading: true,
    }),
    saberRoyalBlue: new THREE.MeshStandardMaterial({
      color: '#1d4ed8',
      roughness: 0.65,
      flatShading: true,
    }),
    saberEmeraldEye: new THREE.MeshStandardMaterial({
      color: '#10b981',
      emissive: '#059669',
      emissiveIntensity: 1.1,
      roughness: 0.25,
      flatShading: true,
    }),
    makimaCoralHair: new THREE.MeshStandardMaterial({
      color: '#fb7185',
      roughness: 0.68,
      flatShading: true,
    }),
    makimaSpiralEye: new THREE.MeshStandardMaterial({
      color: '#f59e0b',
      emissive: '#d97706',
      emissiveIntensity: 2.0,
      roughness: 0.2,
      flatShading: true,
      toneMapped: false,
    }),
    raidenVioletHair: new THREE.MeshStandardMaterial({
      color: '#6d28d9',
      roughness: 0.66,
      flatShading: true,
    }),
    raidenKimono: new THREE.MeshStandardMaterial({
      color: '#a855f7',
      roughness: 0.72,
      flatShading: true,
    }),
    raidenElectro: new THREE.MeshStandardMaterial({
      color: '#e879f9',
      emissive: '#a855f7',
      emissiveIntensity: 2.2,
      roughness: 0.18,
      flatShading: true,
      toneMapped: false,
    }),
    yorRoseGold: new THREE.MeshStandardMaterial({
      color: '#fbbf24',
      roughness: 0.28,
      metalness: 0.72,
      flatShading: true,
    }),
    frierenSilverHair: new THREE.MeshStandardMaterial({
      color: '#f1f5f9',
      roughness: 0.58,
      flatShading: true,
    }),
    asunaAmberHair: new THREE.MeshStandardMaterial({
      color: '#d97706',
      roughness: 0.68,
      flatShading: true,
    }),
    huTaoBrownHair: new THREE.MeshStandardMaterial({
      color: '#451a03',
      roughness: 0.78,
      flatShading: true,
    }),
    huTaoPlumEye: new THREE.MeshStandardMaterial({
      color: '#fb7185',
      emissive: '#ef4444',
      emissiveIntensity: 1.9,
      roughness: 0.22,
      flatShading: true,
      toneMapped: false,
    }),
    booTaoGhost: new THREE.MeshStandardMaterial({
      color: '#ffffff',
      emissive: '#e0f2fe',
      emissiveIntensity: 0.75,
      transparent: true,
      opacity: 0.92,
      roughness: 0.35,
      flatShading: true,
    }),

    ivoryHorn: new THREE.MeshStandardMaterial({
      color: '#fef3c7',
      roughness: 0.45,
      flatShading: true,
    }),
    staffWood: new THREE.MeshStandardMaterial({
      color: '#78350f',
      roughness: 0.85,
      flatShading: true,
    }),

    auraKurumiRing: new THREE.MeshBasicMaterial({
      color: '#dc2626',
      transparent: true,
      opacity: 0.74,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
    auraRimuruRing: new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.74,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
    auraRimuruOrb: new THREE.MeshStandardMaterial({
      color: '#7dd3fc',
      emissive: '#0ea5e9',
      emissiveIntensity: 2.0,
      transparent: true,
      opacity: 0.86,
      roughness: 0.15,
      toneMapped: false,
    }),
    auraNezukoRing: new THREE.MeshBasicMaterial({
      color: '#fb7185',
      transparent: true,
      opacity: 0.74,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
    auraNezukoPillar: new THREE.MeshStandardMaterial({
      color: '#f43f5e',
      emissive: '#ec4899',
      emissiveIntensity: 2.0,
      transparent: true,
      opacity: 0.78,
      roughness: 0.2,
      flatShading: true,
      toneMapped: false,
    }),
    auraRemRing: new THREE.MeshBasicMaterial({
      color: '#60a5fa',
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
    auraRemShard: new THREE.MeshStandardMaterial({
      color: '#e0f2fe',
      emissive: '#60a5fa',
      emissiveIntensity: 2.0,
      transparent: true,
      opacity: 0.88,
      roughness: 0.15,
      flatShading: true,
      toneMapped: false,
    }),
    auraZeroTwoRing: new THREE.MeshBasicMaterial({
      color: '#f43f5e',
      transparent: true,
      opacity: 0.74,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
    auraMikuRing: new THREE.MeshBasicMaterial({
      color: '#22d3ee',
      transparent: true,
      opacity: 0.74,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
    auraMikuWisp: new THREE.MeshStandardMaterial({
      color: '#67e8f9',
      emissive: '#06b6d4',
      emissiveIntensity: 2.0,
      roughness: 0.2,
      flatShading: true,
      toneMapped: false,
    }),
    auraMeguminRing: new THREE.MeshBasicMaterial({
      color: '#f97316',
      transparent: true,
      opacity: 0.76,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
    auraSaberRing: new THREE.MeshBasicMaterial({
      color: '#fbbf24',
      transparent: true,
      opacity: 0.74,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
    auraRaidenRing: new THREE.MeshBasicMaterial({
      color: '#a855f7',
      transparent: true,
      opacity: 0.74,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
    auraFrierenRing: new THREE.MeshBasicMaterial({
      color: '#67e8f9',
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
    auraAsunaRing: new THREE.MeshBasicMaterial({
      color: '#f87171',
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
    auraHuTaoRing: new THREE.MeshBasicMaterial({
      color: '#fb923c',
      transparent: true,
      opacity: 0.74,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  };

  return { geometries, materials };
}

function disposeSceneAssets(assets: SceneAssets): void {
  Object.values(assets.geometries).forEach((geo) => geo.dispose());
  Object.values(assets.materials).forEach((mat) => mat.dispose());
}

/**
 * Acquires the shared 3D geometry & material pool with reference counting.
 * Guarantees shared WebGL resources are created lazily and only disposed when
 * every active consumer releases them (safe across React StrictMode & playAgain).
 */
export function acquireSceneAssets(): SceneAssets {
  if (!activeAssets) {
    activeAssets = createSceneAssets();
  }
  assetsRefCount += 1;
  return activeAssets;
}

/**
 * Releases a reference to the shared 3D pool, disposing GPU resources only when
 * `refCount === 0`.
 */
export function releaseSceneAssets(): void {
  if (assetsRefCount <= 0) {
    assetsRefCount = 0;
    return;
  }
  assetsRefCount -= 1;
  if (assetsRefCount === 0 && activeAssets) {
    disposeSceneAssets(activeAssets);
    activeAssets = null;
  }
}

export function getSceneAssetsRefCount(): number {
  return assetsRefCount;
}

function makeColorKey(color: string, roughness: number, metalness: number): string {
  return `${color.toLowerCase()}|${roughness.toFixed(2)}|${metalness.toFixed(2)}`;
}

export function acquireColorMaterial(
  color: string,
  roughness = 0.82,
  metalness = 0.05
): THREE.MeshStandardMaterial {
  const key = makeColorKey(color, roughness, metalness);
  const existing = colorMaterialCache.get(key);
  if (existing) {
    existing.refs += 1;
    return existing.material;
  }
  const material = new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    flatShading: true,
  });
  colorMaterialCache.set(key, { material, refs: 1 });
  return material;
}

export function releaseColorMaterial(
  color: string,
  roughness = 0.82,
  metalness = 0.05
): void {
  const key = makeColorKey(color, roughness, metalness);
  const existing = colorMaterialCache.get(key);
  if (!existing) return;
  existing.refs -= 1;
  if (existing.refs <= 0) {
    existing.material.dispose();
    colorMaterialCache.delete(key);
  }
}

export function useSceneAssets(): SceneAssets | null {
  const [assets, setAssets] = useState<SceneAssets | null>(null);

  useLayoutEffect(() => {
    const acquired = acquireSceneAssets();
    setAssets(acquired);
    return () => {
      releaseSceneAssets();
    };
  }, []);

  return assets;
}

export function useSharedColorMaterial(
  color: string,
  roughness = 0.82,
  metalness = 0.05
): THREE.MeshStandardMaterial | null {
  const [material, setMaterial] = useState<THREE.MeshStandardMaterial | null>(null);

  useLayoutEffect(() => {
    const mat = acquireColorMaterial(color, roughness, metalness);
    setMaterial(mat);
    return () => {
      releaseColorMaterial(color, roughness, metalness);
    };
  }, [color, roughness, metalness]);

  return material;
}

/**
 * Returns a slightly darker or complementary scarf hex derived from shirt color.
 */
export function deriveScarfColor(shirtHex: string): string {
  const c = new THREE.Color();
  try {
    c.set(shirtHex);
    const hsl = { h: 0, s: 0, l: 0 };
    c.getHSL(hsl);
    const nextH = (hsl.h + 0.08) % 1;
    const nextS = Math.min(0.95, Math.max(0.35, hsl.s * 0.9));
    const nextL = hsl.l > 0.55 ? hsl.l - 0.22 : Math.min(0.75, hsl.l + 0.18);
    c.setHSL(nextH, nextS, nextL);
    return `#${c.getHexString()}`;
  } catch {
    return '#b45309';
  }
}

/**
 * Returns a slightly warmer, darker nose shade derived from custom skin hex.
 */
export function deriveNoseColor(skinHex: string): string {
  const c = new THREE.Color();
  try {
    c.set(skinHex);
    const hsl = { h: 0, s: 0, l: 0 };
    c.getHSL(hsl);
    const nextH = (hsl.h - 0.012 + 1) % 1;
    const nextS = Math.min(0.92, hsl.s + 0.08);
    const nextL = Math.max(0.12, Math.min(0.86, hsl.l - 0.075));
    c.setHSL(nextH, nextS, nextL);
    return `#${c.getHexString()}`;
  } catch {
    return '#e8b48a';
  }
}

function readLiteModeAttribute(): boolean {
  if (typeof document === 'undefined') return false;
  return document.documentElement?.getAttribute('data-lite-mode') === 'true';
}

export function useReducedMotion(): boolean {
  const [osReduced, setOsReduced] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return false;
    }
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  const [liteMode, setLiteMode] = useState<boolean>(readLiteModeAttribute);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setOsReduced(mq.matches);
    onChange();
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', onChange);
      return () => mq.removeEventListener('change', onChange);
    }
    mq.addListener(onChange);
    return () => mq.removeListener(onChange);
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined' || !document.documentElement) {
      return;
    }
    const root = document.documentElement;
    const sync = () => setLiteMode(root.getAttribute('data-lite-mode') === 'true');
    sync();
    if (typeof MutationObserver === 'undefined') {
      return;
    }
    const observer = new MutationObserver(sync);
    observer.observe(root, {
      attributes: true,
      attributeFilter: ['data-lite-mode'],
    });
    return () => observer.disconnect();
  }, []);

  return osReduced || liteMode;
}

export function useDocumentHidden(): boolean {
  const [hidden, setHidden] = useState<boolean>(() =>
    typeof document !== 'undefined' ? Boolean(document.hidden) : false
  );

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onVisibilityChange = () => setHidden(Boolean(document.hidden));
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, []);

  return hidden;
}

export function useCoarseTouch(): boolean {
  const [isCoarseTouch, setIsCoarseTouch] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return false;
    }
    return window.matchMedia('(pointer: coarse)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mq = window.matchMedia('(pointer: coarse)');
    const onChange = () => setIsCoarseTouch(mq.matches);
    onChange();
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', onChange);
      return () => mq.removeEventListener('change', onChange);
    }
    mq.addListener(onChange);
    return () => mq.removeListener(onChange);
  }, []);

  return isCoarseTouch;
}
